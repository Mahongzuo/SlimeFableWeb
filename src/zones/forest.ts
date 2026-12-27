import {activeAnimal} from '../home/ecology/seasons';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {lodgeTrim,stumpCrown,lanternTrim} from '../home/island-craft';
import {riverStone,shrub,turned} from '../home/island-art';
import {forageModels,woodlandScatter} from '../home/forage-art';
import {homeSurfaceMaterial, nativeBuildingMaterial} from '../home/architecture-surfaces';
import {L, tx} from '../i18n/locale';
import {playCue} from '../audio/effects';
import {addItem, record, takeItem} from '../life/state';
import {ITEMS} from '../life/catalog';
import {grantBuff} from '../life/cooking';
import {changeShells} from '../life/shell-wallet';
import {addHomeXp} from '../life/unlocks';
import {approachWear} from '../home/preserve-trails';
import {slopedWaterLevel,valleyWater} from './lake-water';
import {pathDistance} from '../world/map';
import {getNativeTreeSpots} from '../home/garden-regions';
import {signpost, trees, tufts, windy} from './kit';
import {createLeafCardMaterial, getSharedPineBoughGeometry, buildBroadleafCanopyGeometry, buildBroadleafBranchGeometry, buildTaperedLimbGeometry} from '../home/foliage/tree-ism';
import type {Box} from '../slime/types';
import {stoneBoxes} from '../home/stone-contact';
import type {ZoneBuilder} from './types';
import {critterField} from './critter-field';
import {orchardGeometry} from '../home/foliage/orchard-trees';

/** Mixed woodland; repeated scenery is batched and decorative names skip collision baking. */
export const forest: ZoneBuilder = z => {
  const {T} = z, P = z.ctx.P, root = new T.Group();
  type Pose = [number, number, number, number, number, number, number?, number?, number?];
  const batch = (name: string, geometry: any, color: number, poses: Pose[]) => {
    const mesh = new T.InstancedMesh(geometry, nativeBuildingMaterial(z, name, color, /foliage/.test(name) ? {noCache: true} : {}), poses.length);
    mesh.name = name;
    const matrix = new T.Matrix4(), rotation = new T.Quaternion(), tint = new T.Color();
    poses.forEach(([x, y, zz, sx, sy, sz, yaw = 0, pitch = 0, roll = 0], i) => {
      rotation.setFromEuler(new T.Euler(pitch, yaw, roll));
      matrix.compose(new T.Vector3(x, y, zz), rotation, new T.Vector3(sx, sy, sz));
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, tint.setScalar(.95 + z.rand() * .1));
    });
    mesh.castShadow = !/water|fx|leaf/.test(name); mesh.receiveShadow = true;
    if (/foliage/.test(name)) windy(z, mesh.material, .025);
    root.add(mesh); return mesh;
  };
  const box = new T.BoxGeometry(1, 1, 1);
  const beam = (name: string, color: number, poses: Pose[]) => batch(name, box, color, poses);

  // The southern meander crosses the existing path at (-81, 101).
  const curve = new T.CatmullRomCurve3([
    [-104, 120], [-96, 117], [-90, 106], [-81, 101],
    [-72, 109], [-77, 124], [-62, 132], [-50, 130], [-40, 136],
  ].map(([x, zz]) => new T.Vector3(x, 0, zz)));
  const samples = curve.getSpacedPoints(420);
  const creekDistance = (x: number, zz: number) => Math.min(...samples.map((p: any) => Math.hypot(x - p.x, zz - p.z)));
  const vertices: number[] = [], indices: number[] = [], pebbles: Pose[] = [];
  samples.forEach((p: any, i: number) => {
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / length, nz = (b.x - a.x) / length;
    for (const side of [-1, 1]) {
      const x = p.x + nx * .72 * side, zz = p.z + nz * .72 * side;
      vertices.push(x, z.ground(x, zz) + .03, zz);
      if (i % 5 === 0 && pathDistance(x, zz) > 2.6) {
        const px = p.x + nx * (1 + z.rand() * .35) * side, pz = p.z + nz * (1 + z.rand() * .35) * side;
        pebbles.push([px, z.ground(px, pz) + .08, pz, .16 + z.rand() * .2, .12, .22, z.rand() * 6]);
      }
    }
    if (i > 0) { const k = i * 2; indices.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const waterGeometry = new T.BufferGeometry();
  waterGeometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3)); waterGeometry.setIndex(indices); waterGeometry.computeVertexNormals();
  // The creek follows the hills. Resolve its local interface on the same triangles the camera sees.
  const water=valleyWater(z.ctx,waterGeometry,0,0,0,.07,.81,{levelAt:slopedWaterLevel(vertices,indices),calm:.44,shoreFoam:.025});
  water.name='forest-water';root.add(water);
  const looseRockSpots:Pose[]=[[-87,103,.82],[-85,104,.61],[-76,112,.75]].map(([x,zz,r])=>[x,z.ground(x,zz)+r*.45,zz,r*1.18,r*.84,r,zz*1.3]) as Pose[];
  const looseRocks=batch('wild-loose-rocks',riverStone(4),0x8d938a,looseRockSpots);
  looseRocks.material=homeSurfaceMaterial('stone',0x849082,{vertexColors:true,mapping:'box'});
  looseRocks.userData.skipHeightBake=true;
  const creekStones=batch('creek-pebbles-fx', riverStone(2), 0x929185, pebbles);

  const spots: [number, number, number][] = [];
  for (let tries = 0; spots.length < 190 && tries < 6000; tries++) {
    const x = -103 + z.rand() * 70, zz = 34 + z.rand() * 104, s = 1.1 + z.rand() * .65;
    const campClearing = Math.hypot(x + 54, zz - 75) < 6 || Math.hypot(x + 92, zz - 102) < 5;
    const treehouseVista = zz > 84 && zz < 96 && x > -71 && x < -58;
    if (campClearing || treehouseVista || pathDistance(x, zz) < 3.6 || creekDistance(x, zz) < 2.8 || Math.hypot(x + 70, zz - 95) < 7 || Math.hypot(x + 89, zz - 77) < 6) continue;
    if (spots.some(([px, pz]) => Math.hypot(px - x, pz - zz) < 2.9)) continue;
    spots.push([x, zz, s]);
  }
  for(let i=spots.length-1;i>=0;i--)if(approachWear(spots[i][0],spots[i][1])>.04)spots.splice(i,1);
  const pineCount = Math.round((spots.length + 1) * .6), pines = spots.slice(0, pineCount);
  const broadleaf=spots.slice(pineCount);
  const edgeTrees=broadleaf.filter(([x,zz])=>pathDistance(x,zz)<13 && pathDistance(x,zz)>4.7).slice(0,14);
  root.add(trees(z,broadleaf.filter(p=>!edgeTrees.includes(p)),[0x386844,0x487647,0x527a48,0x315c40]));
  const groveBoxes:Box[]=[...stoneBoxes(looseRocks,'wild-loose-rock'),...stoneBoxes(creekStones,'creek-pebble')];
  const shrubs:Pose[]=[];
  for(const [kind,k] of [['oak',0],['poplar',1]] as const){
    for(const variant of [0,1] as const){
      const shape=orchardGeometry(kind,variant),poses:Pose[]=[];
      for(let i=2*variant+k;i<edgeTrees.length;i+=4){
        const [x,zz,size]=edgeTrees[i],y=z.ground(x,zz),scale=size*(kind==='oak'?.53:.61),r=scale*(kind==='oak'?.51:.29);
        poses.push([x,y,zz,scale,scale,scale,i*1.63]);
        groveBoxes.push({name:'meadow-'+kind+'-trunk-'+i,min:[x-r,y-.12,zz-r],max:[x+r,y+3*scale,zz+r],camera:true,climbable:false});
        const cx=x+1.3,cz=zz+.7;
        if(pathDistance(cx,cz)>4 && creekDistance(cx,cz)>2.5){
          for(let b=0;b<7;b++){
            const turn=b*2.3999+i,reach=b===0?0:.72;
            const bx=cx+Math.sin(turn)*reach,bz=cz+Math.cos(turn)*reach;
            shrubs.push([bx,z.ground(bx,bz)+.30,bz,.65,.42+(b%3)*.12,.64,turn]);
          }
        }
      }
      if(!poses.length)continue;
      const bark=batch('meadow-'+kind+'-bark',shape.trunk,0xffffff,poses);
      bark.material=homeSurfaceMaterial('bark', 0xffffff, {vertexColors:true,mapping:'vertical'});bark.userData.walkThrough=true;
      const foliage=batch('meadow-'+kind+'-leaf',shape.canopy,0xffffff,poses);
      foliage.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide});
      windy(z,foliage.material,.011);
    }
  }
  const foliage=shrub();
  const bushes=batch('meadow-shrub-foliage',foliage,0xffffff,shrubs);
  bushes.material=windy(z,new T.MeshStandardMaterial({color:0xa1d989,vertexColors:true,side:T.DoubleSide,roughness:.9}),.025);
  batch('pine-trunks', new T.CylinderGeometry(.18, .28, 1, 16).translate(0, .5, 0), 0x685039,
    pines.map(([x, zz, s]) => [x, z.ground(x, zz), zz, s, s * 4.5, s]));
  // Long limbs and flattened needle clusters leave sightlines under mature pines.
  const limbs: Pose[] = [], shaded: Pose[] = [], tips: Pose[] = [];
  for (const [x, zz, size] of pines) {
    const baseY = z.ground(x, zz), turn = z.rand() * Math.PI * 2;
    for (let tier = 0; tier < 4; tier++) {
      const angle = turn + tier * 2.4, reach = (1.25 - tier * .22) * size;
      const dx = Math.cos(angle) * reach, dz = -Math.sin(angle) * reach;
      const y = baseY + (2.8 + tier * .48) * size;
      limbs.push([x + dx * .5, y, zz + dz * .5, reach, size * .12, size * .13, angle, 0, .18]);
      const width = (1.18 - tier * .13) * size;
      shaded.push([x + dx, y + .15 * size, zz + dz, width * 1.28, size * .48, width, angle]);
      tips.push([x + dx * 1.12, y + .38 * size, zz + dz * 1.12, width * 1.08, size * .37, width * .92, angle]);
    }
  }
  const pineBranches = batch('pine-branches', buildTaperedLimbGeometry(), 0x6b5946, limbs);
  pineBranches.userData.walkThrough = true;
  pineBranches.userData.skipHeightBake = true;
  const needles = getSharedPineBoughGeometry();
  const pineLeafMat = createLeafCardMaterial(z, 0.045, true);
  const pineShadow = batch('pine-foliage-shadow', needles, 0x3b664b, shaded);
  pineShadow.material = pineLeafMat;
  const pineTips = batch('pine-foliage-tips', needles, 0x56825c, tips);
  pineTips.material = pineLeafMat;

  const zoneBoxes: Box[] = groveBoxes;
  const base = z.ground(-70, 95), deck = base + 4;
  batch('treehouse-trunk', new T.CylinderGeometry(.65, .95, 8.5, 24).translate(0, 4.25, 0), 0x624832, [[-70, base, 95, 1, 1, 1]]);
  const thCanopy = batch('treehouse-foliage', buildBroadleafCanopyGeometry(), 0x3f6e44, [[-70, base + 1.4, 95, 2.5, 2.3, 2.5]]);
  thCanopy.material = pineLeafMat;
  const thBranches = batch('treehouse-branches', buildBroadleafBranchGeometry(), 0x624832, [[-70, base + 1.4, 95, 2.5, 2.3, 2.5]]);
  thBranches.material = homeSurfaceMaterial('bark', 0x624832, {mapping: 'vertical', vertexColors: true});
  const thDeck = beam('treehouse-platform', 0x94704a, [[-70, deck - .16, 95, 6, .32, 5.6]]);
  thDeck.userData.skipHeightBake = true;
  zoneBoxes.push({name: 'treehouse-deck', min: [-73, deck - .32, 92.2], max: [-67, deck, 97.8], camera: false,
    ladder:{x:-70,z:91.76,out:-1,halfWidth:.48,bottom:z.ground(-70,91.5),top:deck,landingZ:92.62}});
  beam('treehouse-supports', 0x624832, [-72.5, -67.5].flatMap(x => [92.7, 97.3].map(zz => {
    const ground = z.ground(x, zz);
    zoneBoxes.push({name: `treehouse-sup-${x}-${zz}`, min: [x - .11, ground, zz - .11], max: [x + .11, deck, zz + .11], camera: true});
    return [x, (ground + deck) / 2, zz, .22, deck - ground, .22] as Pose;
  })));
  // Small cabin at the back: open doorway faces the ladder and viewing deck.
  const thCabin = beam('treehouse-cabin', 0x80613f, [
    [-70, deck + 1.2, 97.4, 3.2, 2.4, .16], [-71.6, deck + 1.2, 96.4, .16, 2.4, 2],
    [-68.4, deck + 1.2, 96.4, .16, 2.4, 2], [-71.15, deck + 1.2, 95.4, .9, 2.4, .16],
    [-68.85, deck + 1.2, 95.4, .9, 2.4, .16], [-70, deck + 2.2, 95.4, 1.4, .4, .16],
    [-70, deck + 2.5, 96.4, 3.7, .24, 2.6],
  ]);
  thCabin.userData.skipHeightBake = true;
  zoneBoxes.push(
    {name: 'th-wall-back', min: [-71.6, deck, 97.32], max: [-68.4, deck + 2.4, 97.48], camera: true},
    {name: 'th-wall-l', min: [-71.68, deck, 95.4], max: [-71.52, deck + 2.4, 97.4], camera: true},
    {name: 'th-wall-r', min: [-68.48, deck, 95.4], max: [-68.32, deck + 2.4, 97.4], camera: true},
    {name: 'th-wall-fl', min: [-71.6, deck, 95.32], max: [-70.7, deck + 2.4, 95.48], camera: true},
    {name: 'th-wall-fr', min: [-69.3, deck, 95.32], max: [-68.4, deck + 2.4, 95.48], camera: true},
    {name: 'th-lintel', min: [-70.7, deck + 2.0, 95.32], max: [-69.3, deck + 2.4, 95.48], camera: true},
    {name: 'th-roof', min: [-71.85, deck + 2.38, 95.1], max: [-68.15, deck + 2.62, 97.7], camera: true},
  );
  const railing: Pose[] = [];
  for (const x of [-72.85, -67.15]) {
    railing.push([x, deck + .85, 95, .12, .12, 5.5]);
    for (const zz of [92.3, 95, 97.7]) railing.push([x, deck + .45, zz, .13, .9, .13]);
  }
  for (const x of [-72, -68]) railing.push([x, deck + .85, 92.3, 1.7, .12, .12]);
  railing.push([-70, deck + .85, 97.7, 5.7, .12, .12]);
  // Round bamboo rails with visible nodes, including the open ladder entrance.
  const bambooNodes: Pose[] = [];
  for (const pose of railing) {
    const [x, y, zz, sx, sy, sz] = pose;
    for (let t = -.4; t <= .41; t += .2) bambooNodes.push([x + (sx > 1 ? sx * t : 0), y + (sy > .5 ? sy * t : 0), zz + (sz > 1 ? sz * t : 0), sx > 1 ? .045 : .17, sy > .5 ? .045 : .17, sz > 1 ? .045 : .17]);
  }
  batch('treehouse-bamboo-rails', new T.CylinderGeometry(.075, .075, 1, 8), P.rope, railing.map(([x,y,zz,sx,sy,sz]) => [x,y,zz,1,Math.max(sx,sy,sz),1,0,sz > 1 ? Math.PI / 2 : 0,sx > 1 ? Math.PI / 2 : 0]));
  beam('bamboo-nodes-fx', P.sand, bambooNodes);
  const ladderBase = z.ground(-70, 92), ladderHeight = deck - ladderBase;
  beam('treehouse-ladder-rails', 0x6c5035, [-70.55, -69.45].map(x => [x, ladderBase + (ladderHeight + .8) / 2, 92, .14, ladderHeight + .8, .18]));
  const rungs: Pose[] = [];
  for (let h = .2; h < ladderHeight + .1; h += .3) {
    rungs.push([-70, ladderBase + h, 91.9, 1.15, .16, .28]);
    zoneBoxes.push({name: `th-rung-${rungs.length}`, min: [-70.58, ladderBase + h - .08, 91.76], max: [-69.42, ladderBase + h + .08, 92.04], camera: false});
  }
  const rungMesh = beam('treehouse-ladder-rungs', 0xaf8858, rungs);
  rungMesh.userData.skipHeightBake = true;
  let lastPlayer: any = null;
  let fireflyGlideActive = 0, fireflyRingsCleared = 0, overlookTimer = 0;

  // 5 Nighttime Firefly Aerial Glide Rings descending from Treehouse (-70, deck, 93) toward Mirror Lake
  const glideGroup = new T.Group();
  glideGroup.name = 'forest-firefly-glide-fx';
  glideGroup.visible = false;
  root.add(glideGroup);
  const glideRingGeo = new T.TorusGeometry(1.45, 0.09, 8, 26);
  const glideRingCoords: [number, number, number][] = [
    [-64, deck + 0.5, 96],
    [-57, deck - 0.6, 100],
    [-50, deck - 1.5, 104],
    [-43, deck - 2.2, 108],
    [-36, deck - 2.6, 111],
  ];
  const glideRings = glideRingCoords.map(([rx, ry, rz]) => {
    const mat = new T.MeshStandardMaterial({color: 0xffe97d, emissive: 0xffd23f, emissiveIntensity: 1.1, roughness: 0.25});
    const m = new T.Mesh(glideRingGeo, mat);
    m.position.set(rx, ry, rz);
    m.rotation.y = Math.atan2(34, 15);
    m.userData.walkThrough = true;
    glideGroup.add(m);
    return {x: rx, y: ry, z: rz, mesh: m, mat, hit: false};
  });

  z.interact({
    id: 'forest-treehouse',
    position: [-70, deck + .25, 93.5],
    radius: 2.2,
    prompt: () => {
      const night = (z.ctx.U?.uSun?.value ?? 1) < 0.25;
      return night
        ? {title: tx(L('✨ 点亮树屋萤火滑翔道', '✨ Light Firefly Glide Course')), sub: tx(L('从树屋起跳展开滑翔伞，穿越 5 道夜萤光环直抵镜湖！', 'Glide from the treehouse through 5 firefly rings toward Mirror Lake!'))}
        : {title: tx(L('🌲 树屋林海眺望', '🌲 Treehouse Forest Overlook')), sub: tx(L('眺望松果林标记今日珍稀山珍，获「林海视野」稀兽祝福', 'Spot today’s forest forage sites & gain Rare Encounter buff'))};
    },
    act: () => {
      const night = (z.ctx.U?.uSun?.value ?? 1) < 0.25;
      const dayKey = z.dayKey?.() ?? new Date().toISOString().slice(0, 10);
      if (night) {
        fireflyGlideActive = 35;
        fireflyRingsCleared = 0;
        glideGroup.visible = true;
        for (const r of glideRings) { r.hit = false; r.mesh.visible = true; }
        playCue('harvest');
        lastPlayer?.mood('Happy', 1.4);
        lastPlayer?.toast(tx(L('✨ 树屋石灯点亮！从平台纵身跃出展开滑翔伞，穿过 5 道萤火环！', '✨ Lanterns lit! Jump off the deck and glide through all 5 firefly rings!')), 3600);
      } else {
        overlookTimer = 25;
        grantBuff(z.life, 'rare_encounter', '🌲 林海视野', 5 * 60_000, 'forest-treehouse', Date.now());
        const key = 'forest-overlook-' + dayKey;
        let bonus = '';
        if (!z.life.records[key]) {
          z.life.records[key] = 1;
          changeShells(z.life, 5, 'earn', 'ecology');
          addHomeXp(z.life, 8);
          bonus = ' +5🐚';
        }
        z.save();
        playCue('harvest');
        lastPlayer?.mood('Happy', 1.3);
        lastPlayer?.toast(tx(L(`🌲 林海眺望！已用金色光柱标出松果林 6 处山珍点位，并获 5 分钟稀兽祝福${bonus}`, `🌲 Overlook complete! Highlighted 6 forest forage spots & +5m Rare Encounter buff${bonus}`)), 3600);
      }
    },
  });

  // Low stepped planks follow the path's slope; the full walking width stays open.
  const bridge: Pose[] = [], bridgeYaw = Math.atan2(-1, 3);
  for (let i = 0; i <= 20; i++) {
    const t = -4 + i * .4, x = -81 - t / Math.sqrt(10), zz = 101 + 3 * t / Math.sqrt(10);
    bridge.push([x, z.ground(x, zz) + .12, zz, 4.8, .18, .43, bridgeYaw]);
  }
  beam('creek-stone-bridge', P.concrete, bridge);

  const clear = (x: number, zz: number, radius: number) => pathDistance(x, zz) > 3 + radius && creekDistance(x, zz) > 1.5 + radius && Math.hypot(x + 70, zz - 95) > 7 + radius && Math.hypot(x + 89, zz - 77) > 6 + radius && spots.every(([tx, tz]) => Math.hypot(tx - x, tz - zz) > radius + .6);
  const used: [number, number, number][] = [];
  const scatter = (count: number, radius: number, place: (x: number, zz: number) => void) => {
    for (let tries = 0, n = 0; n < count && tries < 20000; tries++) {
      const x = -102 + radius + z.rand() * (68 - radius * 2), zz = 35 + radius + z.rand() * (103 - radius * 2);
      if (!clear(x, zz, radius) || used.some(([px, pz, r]) => Math.hypot(px - x, pz - zz) < r + radius)) continue;
      used.push([x, zz, radius]); place(x, zz); n++;
    }
  };
  const logs: Pose[] = [], ends: Pose[] = [], stumps: Pose[] = [], leaves: Pose[] = [], stems: Pose[] = [], caps: Pose[] = [];
  scatter(6, 2.3, (x, zz) => {
    const yaw = z.rand() * Math.PI, y = Math.max(z.ground(x, zz), z.ground(x + Math.cos(yaw) * 2, zz - Math.sin(yaw) * 2), z.ground(x - Math.cos(yaw) * 2, zz + Math.sin(yaw) * 2)) + .38;
    logs.push([x, y, zz, 1, 1, 1, yaw]);
    for (const sign of [-1, 1]) ends.push([x + Math.cos(yaw) * 2.01 * sign, y, zz - Math.sin(yaw) * 2.01 * sign, 1, 1, 1, yaw]);
  });
  batch('fallen-logs', new T.CylinderGeometry(.38, .48, 4, 20).rotateZ(Math.PI / 2), 0x60462f, logs);
  batch('log-end-grain', new T.CylinderGeometry(.33, .33, .025, 20).rotateZ(Math.PI / 2), 0xbd9966, ends);
  scatter(10, .65, (x, zz) => stumps.push([x, z.ground(x, zz) + .3, zz, 1, 1, 1, z.rand() * 6]));
  const stumpBase=batch('forest-stumps', new T.CylinderGeometry(.42, .58, .6, 22), 0x8c6944, stumps);
  const crown=new T.InstancedMesh(stumpCrown(),new T.MeshStandardMaterial({vertexColors:true}),stumps.length);
  crown.name='stump-growth-rings-fx';crown.receiveShadow=true;
  crown.instanceMatrix.copy(stumpBase.instanceMatrix);root.add(crown);
  scatter(3, 1.9, (x, zz) => {
    for (let i = 0; i < 11; i++) {
      const a = i * Math.PI * 2 / 11, px = x + Math.cos(a) * 1.55, pz = zz + Math.sin(a) * 1.55, y = z.ground(px, pz), s = .75 + z.rand() * .5;
      stems.push([px, y + .14 * s, pz, s, s, s]); caps.push([px, y + .29 * s, pz, s, s, s]);
    }
  });
  batch('mushroom-stems-fx', turned([[0,-.14],[.058,-.14],[.075,-.083],[.057,.032],[.041,.14],[0,.14]],14), 0xe4d6af, stems);
  // Strictly bottom-to-top LatheGeometry points so forest mushroom caps face outward (never inverted)
  const fCapPts = [new T.Vector2(.001, -.012), new T.Vector2(.15, -.018), new T.Vector2(.19, 0), new T.Vector2(.17, .095), new T.Vector2(.10, .165), new T.Vector2(.001, .19)];
  const fCapGeo = new T.LatheGeometry(fCapPts, 28);
  fCapGeo.computeVertexNormals();
  batch('mushroom-caps-fx', fCapGeo, 0xb87a49, caps);
  scatter(500, .25, (x, zz) => leaves.push([x, z.ground(x, zz) + .06, zz, .6 + z.rand() * .5, .12, .4 + z.rand() * .4, z.rand() * 6]));
  const leafScatter=batch('forest-leaf-piles',woodlandScatter(false),0xffffff,leaves);
  leafScatter.material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83});

  // Solid ranger cabin: separate stacked timbers make the walls and filled interior.
  const cabinY = z.ground(-89, 77), timber: Pose[] = [], stone: Pose[] = [], tiles: Pose[] = [];
  for (let row = 0; row < 12; row++) for (let lane = 0; lane < 9; lane++) {
    timber.push([-89, cabinY + .38 + row * .2, 75.4 + lane * .4, 4.4, .2, .4]);
  }
  for (const x of [-91, -87]) for (const zz of [75.4, 78.6]) {
    const foot=Math.min(cabinY-.29,z.ground(x,zz)-.24);
    stone.push([x,(cabinY+.27+foot)/2,zz,.65,cabinY+.27-foot,.65]);
  }
  const lodge=lodgeTrim(false),loft=lodgeTrim(true);
  lodge.position.set(-89,cabinY,77);loft.position.set(-70,deck,96.4);root.add(lodge,loft);
  // Split roofs into contiguous courses below a capped ridge.
  for (const [cx, cy, cz, half, depth] of [[-89, cabinY + 2.9, 77, 2.6, 4.4], [-70, deck + 2.8, 96.4, 2.1, 2.8]]) {
    for (const side of [-1, 1]) for (let row = 0; row < 7; row++) for (let col = 0; col < Math.ceil(depth / .28); col++) {
      const d = (row + .5) * half / 7;
      tiles.push([cx + side * d, cy + .75 - d * .36, cz - depth / 2 + col * .28, half / 7 * Math.hypot(1,.36), .18, .28, 0, 0, -side * Math.atan(.36)]);
    }
    tiles.push([cx, cy + .8, cz, .3, .23, depth + .2]);
  }
  beam('ranger-cabin-timbers', P.wood, timber);
  beam('cabin-and-post-footings', P.gravel, stone);
  beam('blue-tile-roofs', 0x596568, tiles);
  const trim: Pose[] = [], dark: Pose[] = [];
  dark.push([-89, cabinY + 1.1, 75.16, 1.1, 1.9, .18]);
  for (const x of [-90.5, -87.5]) {
    dark.push([x, cabinY + 1.65, 75.15, .85, .8, .18]);
    for (let k = -1; k <= 1; k++) trim.push([x + k * .25, cabinY + 1.65, 75.02, .055, .85, .055]);
    trim.push([x, cabinY + 1.65, 75.02, .9, .06, .06]);
  }
  beam('cabin-door-and-window-insets', 0x493d32, dark);
  beam('cabin-window-lattice', P.rope, trim);
  beam('cabin-doorstep', P.concrete, [[-89, cabinY - .06, 74.65, 1.5, .52, .7]]);
  const firewood: Pose[] = [], cutEnds: Pose[] = [], cones: Pose[] = [], moss: Pose[] = [];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 6 - row; col++) {
    const x = -92 + col * .25 + row * .125, y = z.ground(x, 79.7) + .15 + row * .23;
    firewood.push([x, y, 79.7, .12, .12, .65]); cutEnds.push([x, y, 79.03, .105, .105, .025]);
  }
  batch('stacked-firewood', new T.CylinderGeometry(1, 1, 2, 16).rotateX(Math.PI / 2), P.wood, firewood);
  batch('firewood-cut-ends', new T.CylinderGeometry(1, 1, 1, 16).rotateX(Math.PI / 2), P.sand, cutEnds);
  for (const [x,y,zz,,,,yaw = 0] of logs) for (let k = 0; k < 9; k++) {
    const d = -1.6 + k * .4;
    moss.push([x + Math.cos(yaw) * d, y + .35, zz - Math.sin(yaw) * d, .32, .09, .25, yaw]);
  }
  batch('fallen-log-moss-foliage',foliage,0xffffff,moss).material=bushes.material;
  scatter(150, .3, (x, zz) => {
    for (let i = 0; i < 5; i++) {
      const px = x + (z.rand() - .5) * .45, pz = zz + (z.rand() - .5) * .45;
      cones.push([px, z.ground(px, pz) + .1, pz, .09, .15, .09, z.rand() * 6]);
    }
  });
  const coneScatter=batch('pinecone-piles-fx',woodlandScatter(true),0xffffff,cones);
  coneScatter.material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83});

  // A small undershot wheel sits beside the creek, leaving the stone crossing clear.
  const wheel = new T.Group(); wheel.name = 'creek-wheel-fx';
  const wx = -88, wz = 104.7, wy = z.ground(wx, wz) + 1.05;
  wheel.position.set(wx, wy, wz); root.add(wheel);
  let wheelBoost = 0;
  z.interact({
    id: 'forest-waterwheel',
    position: [wx, wy - 0.4, wz - 1.5],
    radius: 2.8,
    prompt: () => {
      if (wheelBoost > 0) {
        const hasPine = (z.life.bag['forage-pine-nut'] ?? 0) >= 2;
        const hasWheat = (z.life.bag['crop-wheat'] ?? 0) >= 2;
        return {
          title: tx(L(`⚙️ 溪畔水车运转中 (${Math.ceil(wheelBoost)}s)`, `⚙️ Creek Mill Running (${Math.ceil(wheelBoost)}s)`)),
          sub: hasPine
            ? tx(L('按 F 免费速榨：2×松子仁 → 水车松子油', 'Press F to mill: 2× Pine Nuts → Pine Oil'))
            : hasWheat
              ? tx(L('按 F 免费速磨：2×黄金小麦 → 细磨面粉', 'Press F to mill: 2× Wheat → Flour'))
              : tx(L('带上 2 份松子仁或小麦可免费速磨！下游鱼群正活跃', 'Bring 2 Pine Nuts or Wheat for instant free milling!')),
        };
      }
      return {
        title: tx(L('⚙️ 清理并驱动溪畔水车', '⚙️ Clear & Spin Creek Waterwheel')),
        sub: tx(L('按 F 清理枯枝（切水/风属性可让水车高速运转 60 秒并速磨山珍）', 'Press F to clear twigs (Water/Wind supercharges for 60s instant milling)')),
      };
    },
    act: () => {
      const p = lastPlayer;
      if (wheelBoost > 0) {
        if ((z.life.bag['forage-pine-nut'] ?? 0) >= 2) {
          takeItem(z.life, 'forage-pine-nut', 2);
          addItem(z.life, 'art-pine-oil', 1);
          record(z.life, 'art-pine-oil', 1);
          z.ctx?.neighborEvent?.('oil');
          addHomeXp(z.life, 10);
          z.save();
          playCue('harvest');
          p?.toast(tx(L('🫒 水车鲜榨出「水车松子油」×1（38🐚）！', '🫒 Freshly pressed Pine Oil ×1!')), 2800);
          return;
        }
        if ((z.life.bag['crop-wheat'] ?? 0) >= 2) {
          takeItem(z.life, 'crop-wheat', 2);
          addItem(z.life, 'art-flour', 1);
          record(z.life, 'art-flour', 1);
          z.ctx?.neighborEvent?.('meal');
          addHomeXp(z.life, 8);
          z.save();
          playCue('harvest');
          p?.toast(tx(L('🌾 水车石磨出「细磨面粉」×1！', '🌾 Milled Flour ×1!')), 2600);
          return;
        }
        p?.toast(tx(L('水车正全速运转！去林间拾 2 份松子仁或带 2 份小麦即可免费速磨', 'Waterwheel spinning! Bring 2 Pine Nuts or 2 Wheat to mill instantly.')), 2800);
        return;
      }
      const elBoost = p?.element === 0 || p?.element === 1;
      wheelBoost = elBoost ? 60 : 30;
      z.ctx?.neighborEvent?.('wheel');
      grantBuff(z.life, 'fishing_bar', '💧 溪轮活水', 4 * 60_000, 'forest-waterwheel', Date.now());
      z.save();
      playCue('harvest');
      p?.mood('Happy', 1.3);
      p?.toast(tx(L(
        elBoost ? '💧⚙️ 水/风元素注入！水车高速运转 60 秒，可免费速磨松子油/面粉并获垂钓活水祝福！' : '⚙️ 清开枯枝！水车轻快转动 30 秒，获垂钓祝福并可免费速磨！',
        elBoost ? '💧⚙️ Water/Wind surge! Mill supercharged for 60s + Fishing buff!' : '⚙️ Cleared twigs! Waterwheel running for 30s + Fishing buff!',
      )), 3400);
    },
  });

  // 6 Daily Forageable Forest Spots (Matsutake, Pine Nuts, Moss Dew) + Beacon Glow during Overlook
  const forageSpecs: {id: string; x: number; z: number; item: string; label: ReturnType<typeof L>}[] = [
    {id: 'f-matsutake-1', x: -78, z: 82, item: 'forage-matsutake', label: L('松果松茸', 'Forest Matsutake')},
    {id: 'f-matsutake-2', x: -58, z: 112, item: 'forage-matsutake', label: L('菌环鲜松茸', 'Ring Matsutake')},
    {id: 'f-pinenut-1', x: -86, z: 72, item: 'forage-pine-nut', label: L('饱满松子堆', 'Pine Nut Pile')},
    {id: 'f-pinenut-2', x: -62, z: 68, item: 'forage-pine-nut', label: L('林径松子', 'Trail Pine Nuts')},
    {id: 'f-moss-1', x: -82, z: 96, item: 'forage-moss-dew', label: L('溪畔青苔灵露', 'Creek Moss Dew')},
    {id: 'f-moss-2', x: -48, z: 86, item: 'forage-moss-dew', label: L('倒木青苔灵露', 'Fallen-Log Dew')},
  ];
  const forageGroup = new T.Group();
  forageGroup.name = 'forest-forage-fx';
  root.add(forageGroup);
  const beaconGeo = new T.CylinderGeometry(.085, .18, 9.5, 24, 1, true);
  const beaconMat = new T.MeshBasicMaterial({color: 0xffe478, transparent: true, opacity: 0.36, depthWrite: false});
  const models=forageModels();
  forageGroup.userData.skipHeightBake=true;
  const forageNodes = forageSpecs.map(sp => {
    const fy = z.ground(sp.x, sp.z);
    const g = new T.Group();
    g.position.set(sp.x, fy, sp.z);
    const harvest=models.get(sp.item)!.clone();
    harvest.name=sp.id;
    harvest.rotation.y=sp.id.endsWith('2')?2.27:0;
    const dew=harvest.getObjectByName('forest-dew-fx');
    const sparkle=new T.Mesh(new T.SphereGeometry(.021,10,8),
      new T.MeshBasicMaterial({color:0xfff6bc}));
    sparkle.name='forage-glint-fx';
    harvest.add(sparkle);
    const beacon = new T.Mesh(beaconGeo, beaconMat);
    beacon.position.y = 5.0;
    beacon.visible = false;
    beacon.userData.walkThrough = true;
    g.add(harvest, beacon);
    forageGroup.add(g);
    const isClaimed = () => (z.life.records['forage-' + sp.id + '-' + (z.dayKey?.() ?? new Date().toISOString().slice(0, 10))] ?? 0) > 0;
    z.interact({
      id: 'forest-' + sp.id,
      position: [sp.x, fy, sp.z],
      promptAnchor: () => [sp.x,fy+.89,sp.z],
      radius: 2.1,
      prompt: () => isClaimed() ? null : {
        title: `${ITEMS[sp.item]?.icon ?? '🍄'} ${tx(L('采集', 'Forage '))}${tx(sp.label)}`,
        sub: tx(L('雨天或清晨采集有双倍丰收！可入小厨烹饪或水车榨油', 'Double yield in rain/dawn! Use in cooking or creek mill')),
      },
      act: () => {
        if (isClaimed()) return;
        const dayKey = z.dayKey?.() ?? new Date().toISOString().slice(0, 10);
        z.life.records['forage-' + sp.id + '-' + dayKey] = 1;
        const rain = (z.ctx.U?.uRain?.value ?? 0) > 0.25;
        const hour = z.ctx.anglingHour ? z.ctx.anglingHour() : new Date().getHours();
        const bonus = (rain || (hour >= 5 && hour <= 8)) ? 2 : 1;
        const count = sp.item === 'forage-pine-nut' ? 2 * bonus : bonus;
        addItem(z.life, sp.item, count);
        record(z.life, sp.item, count);
        addHomeXp(z.life, 6);
        z.save();
        playCue('harvest');
        lastPlayer?.mood('Happy', 1.2);
        lastPlayer?.toast(`${ITEMS[sp.item]?.icon ?? '🍄'} ${tx(L(`采集到 ${ITEMS[sp.item]?.name ?? ''} ×${count}`, `Foraged ${ITEMS[sp.item]?.name ?? ''} ×${count}`))}${bonus > 1 ? tx(L('（雨晨双倍！）', ' (Rain/Dawn 2×!)')) : ''}`, 2600);
      },
    });
    return {sp, g, dew, sparkle, beacon, isClaimed};
  });
  const wheelParts: Pose[] = [];
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    wheelParts.push([Math.cos(a) * .92, Math.sin(a) * .92, 0, .22, .25, .7, 0, 0, a]);
    wheelParts.push([Math.cos(a) * .47, Math.sin(a) * .47, 0, .94, .09, .16, 0, 0, a]);
  }
  wheel.add(beam('waterwheel-paddles-fx', P.wood, wheelParts));
  const rims = batch('waterwheel-rims-fx', new T.TorusGeometry(.92, .065, 10, 44), P.rope, [[0,0,-.29,1,1,1],[0,0,.29,1,1,1]]); wheel.add(rims);
  beam('waterwheel-stone-bearings', P.concrete, [-.6,.6].map(d => [wx, wy - .6, wz + d, .45, 1.1, .35]));
  batch('waterwheel-axle-fx', new T.CylinderGeometry(.11,.11,1.6,8).rotateX(Math.PI / 2), P.wood, [[wx,wy,wz,1,1,1]]);

  // Low square Chinese stone lanterns mark the firefly glade beside the treehouse.
  const lanterns: Pose[] = [], glow: Pose[] = [];
  for (const [x,zz] of [[-75,91],[-65,98]]) {
    const y = z.ground(x,zz);
    lanterns.push([x,y+.12,zz,.75,.24,.75], [x,y+.4,zz,.3,.4,.3], [x,y+.65,zz,.6,.16,.6], [x,y+1.08,zz,.8,.18,.8], [x,y+1.2,zz,.5,.15,.5]);
    for (const dx of [-.23,.23]) for (const dz of [-.23,.23]) lanterns.push([x+dx,y+.86,zz+dz,.12,.3,.12]);
    const frame=lanternTrim(.165);frame.scale.y=.78;frame.position.set(x,y+.856,zz);
    root.add(frame);
    glow.push([x,y+.85,zz,.281,.24,.281]);
  }
  batch('glade-stone-lanterns',new RoundedBoxGeometry(1,1,1,2,.085),P.concrete,lanterns);
  const lights = batch('lantern-glow-fx',new T.CylinderGeometry(.5,.5,1,20),P.safetyYellow,glow);
  lights.material = z.toon(P.safetyYellow, {emissive: P.safetyYellow, emissiveIntensity: 1.2});
  root.add(signpost(z, -86, 73, 0, '护林小屋'));
  root.add(signpost(z, -62, 96, -.6, '凝露港 · 东'));

  const forestNativeTrees = getNativeTreeSpots('forest');
  root.add(signpost(z, -33, 53, -Math.PI / 2, '松果林'));
  root.add(tufts(z, 7000, {min: [-106, 30], max: [-30, 142]}, (x, zz) => pathDistance(x, zz) < 2.4
    || creekDistance(x, zz) < 1
    || forageSpecs.some(sp=>(sp.x-x)**2+(sp.z-zz)**2<.83**2)
    || Math.hypot(x + 70, zz - 95) < 1.65 // giant treehouse trunk
    || (Math.abs(x + 89) < 2.6 && Math.abs(zz - 77) < 2.2) // ranger cabin footprint
    || spots.some(([tx, tz, ts]) => Math.hypot(x - tx, zz - tz) < Math.max(0.80, ts * 0.56 + 0.36))
    || forestNativeTrees.some(([tx, tz, r]) => Math.hypot(x - tx, zz - tz) < r),
    [0x5c814c, 0xa69a56, 0xc98fb8, 0xe3dcc0]));
  // kit signposts use identical edge materials and the same texture on both faces.
  root.traverse((node: any) => {
    if (node.parent?.name !== 'signpost' || !Array.isArray(node.material)) return;
    node.geometry.clearGroups(); node.geometry.addGroup(0, 24, 0); node.geometry.addGroup(24, 12, 4);
  });
  const fireflyPoses: Pose[] = [];
  for (let i = 0; i < 48; i++) {
    const x = -76 + z.rand() * 12, zz = 89 + z.rand() * 12;
    fireflyPoses.push([x, z.ground(x, zz) + .6 + z.rand() * 1.5, zz, .035, .035, .035]);
  }
  const fireflies = batch('glade-fireflies-fx', new T.IcosahedronGeometry(1, 0), P.safetyYellow, fireflyPoses);
  fireflies.material = lights.material;
  const homes: [number, number][] = [];
  for (let i = 0; i < 28; i++) { const x = -100 + z.rand() * 64, zz = 36 + z.rand() * 100; homes.push([x, zz]); }
  const updateCritters = critterField(z, root, 'forest', homes);
  // Keep the original simulation nodes, batch their display by geometry/material.
  const critters = root.getObjectByName('critters-fx');
  const groups = new Map<string, {source: any; nodes: any[]; mesh?: any}>();
  critters?.traverse((node: any) => {
    if (!node.isMesh) return;
    const mat = node.material;
    const key = JSON.stringify([node.geometry.type, node.geometry.parameters, mat.type, mat.color?.getHex(), mat.emissive?.getHex(), mat.emissiveIntensity, mat.transparent, mat.opacity, mat.side]);
    let group = groups.get(key);
    if (!group) { group = {source: node, nodes: []}; groups.set(key, group); }
    group.nodes.push(node); node.visible = false;
  });
  for (const group of groups.values()) {
    group.mesh = new T.InstancedMesh(group.source.geometry, group.source.material, group.nodes.length);
    group.mesh.name = 'forest-critter-display-fx'; group.mesh.frustumCulled = false;
    group.mesh.castShadow = true; root.add(group.mesh);
  }
  const critterMatrix = new T.Matrix4();
  return {root, boxes: zoneBoxes, update(t, dt, player) {
    lastPlayer = player;
    updateCritters(t, dt, player);
    if (wheelBoost > 0) wheelBoost = Math.max(0, wheelBoost - dt);
    wheel.rotation.z -= dt * (wheelBoost > 0 ? 1.85 : 0.22);
    if (overlookTimer > 0) overlookTimer = Math.max(0, overlookTimer - dt);
    for (const fn of forageNodes) {
      const open = !fn.isClaimed();
      fn.g.visible = open;
      if (open) {
        const phase=t*2.4+fn.sp.x;
        if(fn.dew)fn.dew.position.y=.015*Math.sin(phase);
        fn.sparkle.position.set(.18*Math.sin(phase*.5),.62+.08*Math.sin(phase),.13*Math.cos(phase*.5));
        fn.sparkle.scale.setScalar(.5+.5*Math.cos(phase));
        fn.beacon.visible = overlookTimer > 0;
      }
    }
    if (fireflyGlideActive > 0) {
      fireflyGlideActive = Math.max(0, fireflyGlideActive - dt);
      glideGroup.visible = fireflyGlideActive > 0;
      const [px, py, pz] = player.position;
      for (const r of glideRings) {
        if (r.hit) continue;
        r.mesh.rotation.z = t * 1.4;
        if (Math.hypot(px - r.x, py + 0.35 - r.y, pz - r.z) < 2.15) {
          r.hit = true;
          r.mesh.visible = false;
          fireflyRingsCleared++;
          playCue('harvest');
          player.mood('Happy', 1.4);
          const dayKey = z.dayKey?.() ?? new Date().toISOString().slice(0, 10);
          const gKey = 'forest-glide-daily-' + dayKey;
          const cap = z.life.records[gKey] ?? 0;
          const allDone = fireflyRingsCleared >= glideRings.length;
          let bonus = '';
          if (cap < 5) {
            const gain = allDone ? 12 : 4;
            z.life.records[gKey] = cap + 1;
            changeShells(z.life, gain, 'earn', 'sport');
            addHomeXp(z.life, allDone ? 14 : 5);
            bonus = ` +${gain}🐚`;
          }
          z.life.records['forest-glide-best'] = Math.max(z.life.records['forest-glide-best'] ?? 0, fireflyRingsCleared);
          z.save();
          player.toast(tx(L(
            `✨ 穿过夜萤环 ${fireflyRingsCleared}/${glideRings.length}！${allDone ? '完美穿林滑翔！' : ''}${bonus}`,
            `✨ Firefly Ring ${fireflyRingsCleared}/${glideRings.length}!${allDone ? ' Forest Glide Clear!' : ''}${bonus}`,
          )), 2600);
          if (allDone) fireflyGlideActive = 0;
        }
      }
    }
    const night = (z.ctx.U.uSun?.value ?? 1) < .2;
    lights.visible = night;
    fireflies.visible = night && activeAnimal('firefly');
    if (fireflies.visible) {
      for (let i = 0; i < fireflyPoses.length; i++) {
        const [x, y, zz] = fireflyPoses[i], phase = t * .65 + i * 2.4;
        const size = .025 + .012 * (1 + Math.sin(t * 2 + i));
        critterMatrix.makeScale(size, size, size);
        critterMatrix.setPosition(x + Math.sin(phase) * .35, y + Math.sin(phase * 1.3) * .2, zz + Math.cos(phase) * .35);
        fireflies.setMatrixAt(i, critterMatrix);
      }
      fireflies.instanceMatrix.needsUpdate = true;
    }
    for (const group of groups.values()) {
      let count = 0;
      for (const node of group.nodes) {
        if (!node.parent.visible) continue;
        node.parent.updateMatrix(); node.updateMatrix();
        critterMatrix.multiplyMatrices(node.parent.matrix, node.matrix);
        group.mesh.setMatrixAt(count++, critterMatrix);
      }
      group.mesh.count = count; group.mesh.instanceMatrix.needsUpdate = true;
    }
  }};
};
