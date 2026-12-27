import assert from 'node:assert/strict';
import test from 'node:test';
import { AtlasPedestrians, type Walker } from '../src/world-atlas/collision/pedestrians';
import { AtlasVehicles, type VehiclePose } from '../src/world-atlas/collision/vehicles';
import { escapePath } from '../src/world-atlas/collision/reactions';

function makeCtx(i = 0, heightFn = (_x: number, _z: number) => 3) {
  return {
    i,
    c: 1,
    s: 0,
    rot: 0,
    dir: { x: 1, z: 0 },
    h: heightFn,
    X: (x: number, _z: number) => x,
    Z: (_x: number, z: number) => z,
  };
}

function linePath(x0: number, z0: number, x1: number, z1: number, y = 3, closed = false) {
  const dx = x1 - x0, dz = z1 - z0;
  const length = Math.hypot(dx, dz);
  const ux = dx / length, uz = dz / length;
  return {
    length,
    closed,
    at(s: number, out: any, lateral = 0) {
      let d = 1;
      let u = closed ? ((s % length) + length) % length : ((s % (2 * length)) + 2 * length) % (2 * length);
      if (!closed && u > length) {
        u = 2 * length - u;
        d = -1;
      }
      const hx = ux * d, hz = uz * d;
      out.x = x0 + ux * u - hz * lateral;
      out.y = y;
      out.z = z0 + uz * u + hx * lateral;
      out.hx = hx;
      out.hz = hz;
      out.pitch = 0;
      out.yaw = Math.atan2(-hz, hx);
      return out;
    },
  };
}

function makeWorld(movers: any[], sets = new Map<string, any>(), heightFn = (_x: number, _z: number) => 3) {
  const ctx = makeCtx(0, heightFn);
  const world: any = {
    ctx: [ctx],
    wedges: [{ group: { children: [] } }],
    sets,
    models: { overrides: undefined as any, disabledMeshes: new Set() },
    life: {
      movers,
      levels: (_cat: string, kind: string) => [
        {
          geometry: {
            boundingBox:
              kind === 'bus'
                ? { min: { x: -5.5, y: 0, z: -1.25 }, max: { x: 5.5, y: 3.2, z: 1.25 } }
                : kind === 'bike'
                  ? { min: { x: -0.9, y: 0, z: -0.35 }, max: { x: 0.9, y: 1.6, z: 0.35 } }
                  : kind === 'tractor'
                    ? { min: { x: -4.5, y: 0, z: -1.25 }, max: { x: 4.5, y: 3.5, z: 1.25 } }
                    : kind === 'trailer'
                      ? { min: { x: -6.0, y: 0, z: -1.25 }, max: { x: 6.0, y: 3.8, z: 1.25 } }
                      : { min: { x: -2.3, y: 0, z: -0.92 }, max: { x: 2.3, y: 1.55, z: 0.92 } },
          },
        },
      ],
    },
  };
  return { world, ctx };
}

test('static standing crowd relaxation separates overlapping spawns while preserving seated poses and cliffs', () => {
  const data = [
    // Two overlapping standing people (act=0)
    10, 3, 10, 0, 1, 1, 1, 0.11, 1, 1, 1, 0,
    10.05, 3, 10.02, 0, 1, 1, 1, 0.22, 1, 1, 1, 0,
    // Seated person (act=3 => w=48) right next to another seated person: must NOT move
    20, 3, 20, 0, 1, 1, 1, 0.33, 1, 1, 1, 48,
    20.2, 3, 20, 0, 1, 1, 1, 0.44, 1, 1, 1, 48,
  ];
  const sets = new Map<string, any>([['p:woman', { data }]]);
  const { world } = makeWorld([], sets, (x) => (x < 9.5 ? 0 : 3));
  const peds = new AtlasPedestrians(world);
  peds.relaxStatic();

  const standingDist = Math.hypot(data[12] - data[0], data[14] - data[2]);
  assert.ok(standingDist >= 0.62, `expected standing pair separated >= 0.62m, got ${standingDist.toFixed(3)}m`);
  // Seated people must remain at exact coordinates
  assert.equal(data[24], 20);
  assert.equal(data[36], 20.2);
});

test('head-on and overtaking pedestrians automatically pass without overlapping', () => {
  const path = linePath(0, 0, 40, 0, 3, false);
  const { world, ctx } = makeWorld([]);
  const makeWalker = (s0: number, speed: number, seed: number): Walker => ({
    type: 0,
    name: 'p:woman',
    ctx,
    path,
    speed,
    s0,
    lane: 0,
    yOff: 0,
    perM: 4.1,
    act: 1,
    scale: 1,
    seed,
  });
  // Two head-on walkers (one going +X from s=10, one going -X on return half s=60 => x=20)
  // Plus a fast walker starting behind a slow walker
  const wA = makeWalker(10, 1.35, 0.11);
  const wB = makeWalker(60, 1.35, 0.22); // open path length=40: s=60 is x=20 moving -X!
  const wSlow = makeWalker(26, 0.7, 0.33);
  const wFast = makeWalker(23, 1.5, 0.44);
  world.life.movers.push(wA, wB, wSlow, wFast);

  const peds = new AtlasPedestrians(world);
  const cam = { position: { x: 18, y: 6, z: 12 } };
  let minPairDist = Infinity;
  const poses = [wA, wB, wSlow, wFast].map(() => ({ x: 0, y: 0, z: 0, yaw: 0, hx: 0, hz: 0, phase: 0, act: 0, hidden: false }));

  for (let step = 0; step <= 180; step++) {
    const t = step * 0.05; // 9 seconds
    peds.step(t, cam, 0);
    for (let i = 0; i < 4; i++) peds.sample(world.life.movers[i], t, poses[i]);
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        const d = Math.hypot(poses[i].x - poses[j].x, poses[i].z - poses[j].z);
        if (d < minPairDist) minPairDist = d;
      }
    }
  }
  assert.ok(minPairDist >= 0.60, `expected pedestrian min separation >= 0.60m, got ${minPairDist.toFixed(3)}m`);
  // Confirm head-on walkers actually passed each other (A moved past B)
  assert.ok(poses[0].x > poses[1].x + 2, `expected head-on walkers to pass each other, A.x=${poses[0].x.toFixed(2)}, B.x=${poses[1].x.toFixed(2)}`);
});

test('pedestrians steer around external fixed actors and player without clipping', () => {
  const path = linePath(0, 0, 30, 0, 3, false);
  const { world, ctx } = makeWorld([]);
  const walker: Walker = {
    type: 0,
    name: 'p:man',
    ctx,
    path,
    speed: 1.3,
    s0: 4,
    lane: 0,
    yOff: 0,
    perM: 4.1,
    act: 1,
    scale: 1,
    seed: 0.5,
  };
  world.life.movers.push(walker);
  const peds = new AtlasPedestrians(world);
  peds.setExternalActors(0, [{ x: 10, y: 3, z: 0, radius: 0.52, player: true }]);
  const cam = { position: { x: 10, y: 6, z: 10 } };
  const pose = { x: 0, y: 0, z: 0, yaw: 0, hx: 0, hz: 0, phase: 0, act: 0, hidden: false };
  let minDist = Infinity;
  for (let step = 0; step <= 180; step++) {
    const t = step * 0.05;
    peds.step(t, cam, 0);
    peds.sample(walker, t, pose);
    minDist = Math.min(minDist, Math.hypot(pose.x - 10, pose.z - 0));
  }
  assert.ok(minDist >= 0.72, `expected walker to avoid player by >= 0.72m, got ${minDist.toFixed(3)}m`);
  assert.ok(pose.x > 13, `expected walker to walk past player, ended at x=${pose.x.toFixed(2)}`);
});

test('walkers bypass a short obstruction, reverse at a sealed wall and climb consecutive steps', () => {
  for (const mode of ['bypass','wall','stairs']) {
    const {world,ctx}=makeWorld([],new Map(),(x,z)=>{
      if(mode==='stairs')return 3+Math.min(7,Math.max(0,Math.floor((x-6)/.48)))*.16;
      return x>=6 && x<=8 && (mode==='wall'||Math.abs(z)<.82) ? 5 : 3;
    });
    const m:Walker={type:0,name:'p:man',ctx,path:linePath(0,0,25,0),speed:1.2,s0:3,lane:0,yOff:0,perM:4,act:1,scale:1,seed:.4};
    world.life.movers.push(m);
    const nav=new AtlasPedestrians(world), p=Object.create(null);
    let max=0, changes=0;
    for(let tick=0;tick<180;tick++){
      const {x,z,act}=p;
      nav.step(tick/20);
      nav.sample(m,tick/20,p);
      assert.ok(!p.hidden);
      if(tick){
        assert.ok(Math.hypot(p.x-x,p.z-z)<.125);
        if(act!==p.act)changes++;
      }
      if(mode!=='stairs')assert.ok(p.y<4);
      max=Math.max(max,p.x);
    }
    assert.ok(changes<=2,mode+' changes '+changes);
    if(mode==='wall')assert.ok(max>5.8 && max<6 && p.x<2);
    else assert.ok(p.x>10,mode+' stopped at '+p.x);
    if(mode==='stairs')assert.ok(p.y>4);
  }
});


test('a thin raised edge cannot send a walker sideways in a loop', () => {
  for(const fps of [20,60]){
    const {world,ctx}=makeWorld([],new Map(),(x,z)=>x>=5 && x<5.13 && Math.abs(z)<1 ? 4 : 3);
    const m:Walker={type:0,name:'p:woman',ctx,path:linePath(0,0,20,0),speed:1.25,s0:3.5,lane:0,yOff:0,perM:4,act:1,scale:1,seed:.25};
    world.life.movers.push(m);
    const nav=new AtlasPedestrians(world), p=Object.create(null);
    let lateralTravel=0;
    for(let i=0;i<=fps*6;i++){
      const z=p.z;
      nav.step(i/fps);
      nav.sample(m,i/fps,p);
      if(i)lateralTravel+=Math.abs(z-p.z);
      assert.ok(p.x<5 || p.x>=5.13 || Math.abs(p.z)>=1);
    }
    assert.ok(p.x>9 && lateralTravel<2.6,JSON.stringify({fps,x:p.x,lateralTravel}));
  }
});


test('same-lane vehicles with different speeds follow safely without rear-ending', () => {
  const road = linePath(0, 0, 300, 0, 3, false);
  const { world, ctx } = makeWorld([]);
  // Mirrors China vol3 cars(): speeds 9, 10, 11 on the exact same lane!
  const lead = { type: 1, name: 'v:car', ctx, path: road, speed: 9, s0: 40, lane: 2.2, yOff: 0, scale: 1, seed: 0.1 };
  const mid = { type: 1, name: 'v:bus', ctx, path: road, speed: 10, s0: 25, lane: 2.2, yOff: 0, scale: 1, seed: 0.2 };
  const fast = { type: 1, name: 'v:taxi', ctx, path: road, speed: 11, s0: 10, lane: 2.2, yOff: 0, scale: 1, seed: 0.3 };
  world.life.movers.push(lead, mid, fast);

  const vehicles = new AtlasVehicles(world);
  const cam = { position: { x: 90, y: 12, z: 20 } };
  const pLead: VehiclePose = { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, s: 0 };
  const pMid: VehiclePose = { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, s: 0 };
  const pFast: VehiclePose = { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, s: 0 };

  let minGapLeadMid = Infinity;
  let minGapMidFast = Infinity;
  for (let step = 0; step <= 320; step++) {
    const t = step * 0.05; // 16s: without avoidance fast overtakes lead in ~15s
    vehicles.step(t, cam, 0);
    vehicles.sample(lead, t, pLead);
    vehicles.sample(mid, t, pMid);
    vehicles.sample(fast, t, pFast);
    const gapLM = pLead.x - pMid.x - (2.3 + 5.5);
    const gapMF = pMid.x - pFast.x - (5.5 + 2.3);
    minGapLeadMid = Math.min(minGapLeadMid, gapLM);
    minGapMidFast = Math.min(minGapMidFast, gapMF);
  }
  assert.ok(minGapLeadMid >= 0.9, `expected bumper gap lead-mid >= 0.9m, got ${minGapLeadMid.toFixed(2)}m`);
  assert.ok(minGapMidFast >= 0.9, `expected bumper gap mid-fast >= 0.9m, got ${minGapMidFast.toFixed(2)}m`);
});

test('crossing vehicles yield cleanly at intersections without overlapping or deadlocking', () => {
  const eastWest = linePath(0, 50, 120, 50, 3, false);
  const northSouth = linePath(50, 0, 50, 120, 3, false);
  const { world, ctx } = makeWorld([]);
  const carA = { type: 1, name: 'v:car', ctx, path: eastWest, speed: 8, s0: 25, lane: 0, yOff: 0, scale: 1, seed: 0.1 };
  const carB = { type: 1, name: 'v:taxi', ctx, path: northSouth, speed: 8, s0: 25, lane: 0, yOff: 0, scale: 1, seed: 0.2 };
  world.life.movers.push(carA, carB);

  const vehicles = new AtlasVehicles(world);
  const cam = { position: { x: 50, y: 15, z: 50 } };
  const pA: VehiclePose = { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, s: 0 };
  const pB: VehiclePose = { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, s: 0 };

  let overlapped = false;
  for (let step = 0; step <= 220; step++) {
    const t = step * 0.05; // 11s
    vehicles.step(t, cam, 0);
    vehicles.sample(carA, t, pA);
    vehicles.sample(carB, t, pB);
    // Check 2D OBB overlap (carA aligned with X, carB aligned with Z)
    if (Math.abs(pA.x - pB.x) < 2.3 + 0.92 && Math.abs(pA.z - pB.z) < 0.92 + 2.3) {
      overlapped = true;
    }
  }
  assert.equal(overlapped, false, 'crossing cars must not overlap in the intersection');
  assert.ok(pA.x > 65 && pB.z > 65, `both cars should clear the intersection without deadlock: A.x=${pA.x.toFixed(1)}, B.z=${pB.z.toFixed(1)}`);
});

test('vehicles brake smoothly for player/pedestrians and resume when clear, and ignore destroyed cars', () => {
  const road = linePath(0, 0, 200, 0, 3, false);
  const { world, ctx } = makeWorld([]);
  const frontCar = { type: 1, name: 'v:car', ctx, path: road, speed: 0, s0: 25, lane: 0, yOff: 0, scale: 1, seed: 0.1 };
  const rearCar = { type: 1, name: 'v:taxi', ctx, path: road, speed: 8, s0: 5, lane: 0, yOff: 0, scale: 1, seed: 0.2 };
  world.life.movers.push(frontCar, rearCar);

  const vehicles = new AtlasVehicles(world);
  const cam = { position: { x: 25, y: 10, z: 10 } };
  const pRear: VehiclePose = { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, s: 0 };

  // Phase 1: frontCar is stopped at x=25 -> rearCar must stop before x=25 - 4.6 = 20.4
  for (let step = 0; step <= 100; step++) {
    vehicles.step(step * 0.05, cam, 0);
    vehicles.sample(rearCar, step * 0.05, pRear);
  }
  assert.ok(pRear.x < 19.6, `rearCar should stop behind stalled frontCar, got x=${pRear.x.toFixed(2)}`);

  // Phase 2: destroy frontCar via StreetReactions override -> rearCar drives past x=25, then brakes for player at x=45
  world.models.overrides = new Map([['v:car', new Map([[Math.fround(0.1), null]])]]);
  vehicles.setPlayer(0, 45, 3, 0, 0.52);
  for (let step = 101; step <= 260; step++) {
    vehicles.step(step * 0.05, cam, 0);
    vehicles.sample(rearCar, step * 0.05, pRear);
  }
  assert.ok(pRear.x > 26 && pRear.x < 42.2, `rearCar should pass destroyed car and stop before player at 45, got x=${pRear.x.toFixed(2)}`);

  // Phase 3: player steps out of lane -> rearCar resumes past x=50
  vehicles.setPlayer(0, 45, 3, 6, 0.52);
  for (let step = 261; step <= 340; step++) {
    vehicles.step(step * 0.05, cam, 0);
    vehicles.sample(rearCar, step * 0.05, pRear);
  }
  assert.ok(pRear.x > 52, `rearCar should resume after player leaves lane, got x=${pRear.x.toFixed(2)}`);
});

test('coupled tractor and trailer maintain exact spacing even when tractor brakes', () => {
  const road = linePath(0, 0, 300, 0, 3, false);
  const { world, ctx } = makeWorld([]);
  const tractor = { type: 1, name: 'v:tractor', ctx, path: road, speed: 10, s0: 40, lane: 0, yOff: 0, scale: 1, seed: 0.1 };
  const trailer = { type: 1, name: 'v:trailer', ctx, path: road, speed: 10, s0: 30.4, lane: 0, yOff: 0, scale: 1, seed: 0.2 };
  world.life.movers.push(tractor, trailer);

  const vehicles = new AtlasVehicles(world);
  vehicles.setPlayer(0, 65, 3, 0, 0.52);
  const cam = { position: { x: 50, y: 12, z: 15 } };
  const pT: VehiclePose = { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, s: 0 };
  const pTr: VehiclePose = { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, s: 0 };

  for (let step = 0; step <= 120; step++) {
    const t = step * 0.05;
    vehicles.step(t, cam, 0);
    vehicles.sample(tractor, t, pT);
    vehicles.sample(trailer, t, pTr);
    assert.ok(Math.abs((pT.x - pTr.x) - 9.6) < 0.05, `trailer spacing drifted: ${(pT.x - pTr.x).toFixed(3)}`);
  }
});

test('vol5-style registered roadMesh obeys car-following and pedestrian braking', () => {
  const { world, ctx } = makeWorld([]);
  const vehicles = new AtlasVehicles(world);
  const makeRoadCar = (id: number, startParam: number, rate: number) => {
    const mesh = { position: { x: 0, y: 3, z: 0 }, visible: true };
    return vehicles.registerRoadMesh({
      ctx,
      mesh,
      id,
      halfL: 2.3,
      halfW: 0.95,
      height: 1.6,
      baseRate: rate,
      period: 4,
      initialParam: (t) => startParam + t * rate,
      apply: (v, out) => {
        const x = v * 100;
        mesh.position.x = x;
        out.x = x;
        out.y = 3;
        out.z = 0;
        out.hx = 1;
        out.hz = 0;
        out.speedScale = 1;
      },
    });
  };
  const slow = makeRoadCar(101, 0.2, 0.05); // 5 m/s
  const fast = makeRoadCar(102, 0.05, 0.12); // 12 m/s catching up
  const cam = { position: { x: 30, y: 10, z: 15 } };
  let minGap = Infinity;
  for (let step = 0; step <= 160; step++) {
    vehicles.step(step * 0.05, cam, 0);
    minGap = Math.min(minGap, slow.pose.x - fast.pose.x - 4.6);
  }
  assert.ok(minGap >= 0.9, `expected registered roadMesh bumper gap >= 0.9m, got ${minGap.toFixed(2)}m`);
});

test('escapePath steers fleeing pedestrians around blocking vehicles', () => {
  const p = { x: 0, y: 3, z: 0, yaw: 0 };
  // Block direct +X escape (x in [1.5, 4.5], |z| < 1.5) with a parked car
  const path = escapePath(
    p,
    [-2, 3, 0],
    0.5,
    () => 3,
    (x, _y, z) => !(x >= 1.5 && x <= 4.5 && Math.abs(z) <= 1.5),
  );
  assert.ok(path.length > 6, `expected alternative escape route around vehicle, got length ${path.length}`);
  assert.ok(path.every((pt) => !(pt.x >= 1.5 && pt.x <= 4.5 && Math.abs(pt.z) <= 1.5)));
});
