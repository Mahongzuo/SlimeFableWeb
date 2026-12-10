import { writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { PlanetSurface, Walker, planets, V } from '../src/star/world';
import { GroundIndex } from '../src/star/ground-index';
import { buildTerrain } from '../src/star/bake';
import { BodySurface, samplePatch, WaterContact } from '../src/star/contact';
import { SlimeSolver } from '../src/slime/solver.ts';
import { SurfaceBuilder } from '../src/slime/surface.ts';
import { createWorld } from '../src/slime/world.ts';
import { idlePose } from '../src/slime/types.ts';
function sim(speed: number, wet: boolean, spread = 0) {
  let s = new SlimeSolver(
    [0, 0, 0],
    createWorld({
      boxes: [{ min: [-8, -1, -8], max: [8, 0, 8], name: 'planet-chamber-floor' }],
      surfaces: [],
      bounds: { min: [-10, -10, -10], max: [10, 10, 10] },
    }),
  );
  for (let i = 0; i < 90; i++)
    s.step(1 / 60, {
      anchor: [0, 0, 0],
      velocity: [0, 0, speed],
      forward: [0, 0, 1],
      spread,
      grounded: !wet,
      recalling: false,
      impact: 0,
      pose: idlePose(),
      dt: 1 / 60,
      quality: 'balanced',
      commands: [],
      generation: 1,
      shapeBlend: 1,
      glideAmount: 0,
      submerged: wet,
      jumpStretch: 0,
      ridePlane: null,
    });
  let f = new SurfaceBuilder().build(s, 'balanced');
  return f;
}

const standing = sim(0, false),
  sheet = sim(0, false, 1),
  swim = sim(5.056, true);
const out = 'qa/evidence/star-contact';
mkdirSync(out, { recursive: true });
const report = [];
for (const p of planets) {
  const g = new PlanetSurface(p),
    w = new Walker(g),
    geo = buildTerrain(g, false);
  const index = (g.meshGround = new GroundIndex(geo, g.r));
  const a = geo.attributes.position,
    ids = geo.index!.array,
    n = new V(),
    u = new V(),
    normal = new V();
  let samples = 0,
    miss = 0,
    before = -Infinity,
    after = 0,
    penetration = 0,
    interior = 0;
  const worst = new V(),
    points = new Map<string, InstanceType<typeof V>>();
  for (let i = 0; i < ids.length; i += 51) {
    n.set(0, 0, 0);
    for (let k = 0; k < 3; k++) n.add(u.fromBufferAttribute(a, ids[i + k]));
    const h = n.length() / 3 - g.r;
    n.normalize();
    const mesh = index.height(n, normal);
    if (mesh === undefined) {
      miss++;
      continue;
    }
    after = Math.max(after, Math.abs(mesh - h));
    if (Math.abs(h) < 0.04 && !points.has('shore') && !g.blocked(n)) points.set('shore', n.clone());
    if (h < 0.12 || g.blocked(n) || g.bridgeHeight(n) > h) continue;
    const old = g.height(n);
    samples++;
    if (old > 0.05 && h - old > before) {
      before = h - old;
      worst.copy(n);
    }
    const slope = n.dot(normal);
    for (const [label, ok] of [
      ['flat', slope > 0.99],
      ['hill', slope > 0.75 && slope < 0.9],
      ['steep', slope < 0.68],
      ['north', n.y > 0.2],
      ['south', n.y < -0.2],
    ] as const)
      if (ok && !points.has(label)) points.set(label, n.clone());
  }
  points.set('worst', worst);
  for (const d of [new V(1, 1, 1), new V(1, -1, 0.48), new V(0, -1, 0), new V(0, 1, 0)])
    assert.ok(index.height(d.normalize()) !== undefined, p.id);
  for (const dir of points.values()) {
    w.reset(dir);
    if (!w.grounded) continue;
    for (const f of [standing, sheet]) {
      const surface = new BodySurface(),
        pos = f.positions.slice(),
        patch = samplePatch(w, f.spread);
      surface.capture(pos, f.normals, f.count);
      surface.fit(w, patch, pos, f.normals.slice(), f.slots, f.count, f.spread);
      const foot = g.point(w.n, w.alt),
        v = new V(),
        c = new V();
      const depth = (v: InstanceType<typeof V>) => {
        const h = v.length() - g.r;
        return g.floor(v.normalize()) - h;
      };
      for (let i = 0; i < f.count; i++) {
        v.fromArray(pos, 3 * i)
          .applyQuaternion(w.q)
          .add(foot);
        c.add(v);
        penetration = Math.max(penetration, depth(v));
        if (i % 3 === 2) {
          interior = Math.max(interior, depth(c.multiplyScalar(1 / 3)));
          c.set(0, 0, 0);
        }
      }
    }
  }
  w.reset(g.at(11, -18));
  const contact = new WaterContact();
  for (let i = 0; i < 90; i++) {
    w.step(1 / 60, 0, i < 18 ? 1 : 0, true, false, false, false);
    contact.measure(w, swim.positions, swim.slots, swim.count, 1 / 60);
  }
  const exposed = contact.exposed;
  assert.ok(contact.touching && exposed >= 0.55 && exposed <= 0.65, p.id);
  for (let i = 0; i < 30; i++) w.step(1 / 60, 0, 0, false, false, true, false);
  contact.measure(w, swim.positions, swim.slots, swim.count, 1 / 60);
  assert.ok(contact.submerged && !contact.touching, p.id);
  // Find a reachable beach from the guaranteed basin, then run straight
  // back into the lake without any dive input at 30 Hz.
  let bank = -1;
  for (let a = 0; a < 24 && bank < 0; a++) {
    w.reset(g.at(11, -18));
    const x = Math.cos((a * Math.PI) / 12),
      z = Math.sin((a * Math.PI) / 12);
    let steps = 0;
    while (steps < 210 && !(w.grounded && w.alt > 0.32)) {
      w.step(1 / 30, x, z, true, false, false, false);
      steps++;
    }
    if (steps === 210) continue;
    for (let k = 0; k < steps; k++) w.step(1 / 30, -x, -z, true, false, false, false);
    if (w.wet && w.alt > -0.4) bank = a;
  }
  assert.ok(bank >= 0, p.id + ' shore');
  report.push({
    bank,
    id: p.id,
    name: p.name,
    samples,
    miss,
    before,
    after,
    penetration,
    interior,
    exposed,
    points: Object.fromEntries([...points].map(([k, v]) => [k, v.toArray()])),
  });
  console.log(p.id, { miss, after, penetration, interior, exposed });
  geo.dispose();
}
writeFileSync(out + '/measure.json', JSON.stringify(report, null, 2));
assert.ok(report.every((x) => !x.miss && x.after < 0.01 && x.penetration < 0.03 && x.interior < 0.03));
