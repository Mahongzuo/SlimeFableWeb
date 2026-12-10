import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { PlanetSurface, Walker, planets, V } from '../src/star/world';
import { buildTerrain } from '../src/star/bake';
import { GroundIndex } from '../src/star/ground-index';
import { GroundWorks } from '../src/star/grading';
import { BodySurface, samplePatch, WaterContact } from '../src/star/contact';
import { constrainRim, patchHeight } from '../src/slime/support-patch';

test('final terrain index agrees with independent raycasts at poles, seams and edited pads', () => {
  const g = new PlanetSurface(planets[0]),
    root = new T.Group(),
    mesh = new T.Mesh(buildTerrain(g, false), new T.MeshBasicMaterial({ side: T.DoubleSide }));
  mesh.name = '星球地表';
  root.add(mesh);
  const works = new GroundWorks(g, root);
  const n = g.at(0, 4);
  let previous: GroundIndex | undefined;
  for (const sites of [[], [{ kind: '农田', n: n.toArray(), width: 4, depth: 4 }], []]) {
    works.apply(sites as any);
    assert.ok(g.meshGround && g.meshGround !== previous);
    previous = g.meshGround;
    for (const dir of [
      n,
      g.at(1.5, 5),
      new V(0, -1, 0),
      new V(1, 1, -1).normalize(),
      new V(-1, 0.32, -1).normalize(),
    ]) {
      const hits = new T.Raycaster(new V(), dir).intersectObject(mesh, false);
      const normal = new V(),
        height = g.meshGround.height(dir, normal);
      assert.ok(height !== undefined && normal.dot(dir) > 0);
      if (hits.length) assert.ok(Math.abs(hits[0].distance - g.r - height) < 1e-5);
    }
  }
  works.dispose();
  assert.equal(g.meshGround, undefined);
});
test('all planets float, dive on purpose, surface and clear stale swim state', () => {
  for (const p of planets) {
    const g = new PlanetSurface(p),
      w = new Walker(g);
    w.reset(g.at(11, -18));
    for (let i = 0; i < 60; i++) w.step(1 / 60, 0, i < 15 ? 1 : 0, true, false, false, false);
    assert.ok(w.wet && Math.abs(w.alt + 0.155) < 0.015, p.id);
    for (let i = 0; i < 30; i++) w.step(1 / 60, 0, 0, false, false, true, false);
    assert.ok(w.alt < -0.8, p.id);
    for (let i = 0; i < 90; i++) w.step(1 / 60, 0, 0, false, false, false, false);
    assert.ok(Math.abs(w.alt + 0.155) < 0.015, p.id);
    w.reset();
    assert.ok(!w.wet && w.grounded);
  }
});
test('a held flatten crossing the bank does not dive, and dashes cannot step through a cliff', () => {
  const g = new PlanetSurface(planets[0]),
    w = new Walker(g);
  w.step(1 / 60, 0, 0, false, false, true, true);
  w.n.copy(g.at(11, -18));
  w.alt = 0;
  for (let i = 0; i < 60; i++) w.step(1 / 60, 0, 0, false, false, true, false);
  assert.ok(w.wet && w.alt > -0.2);
  w.reset();
  const x = w.n.x;
  g.landHeight = (n) => (n.x > x + 0.01 ? 8 : 1);
  g.blocked = () => false;
  w.alt = 1;
  w.advance(1, 0);
  assert.ok(w.n.x <= x + 0.01);
});
test('contact measures only the main mesh, tracks its trailing edge and stops underwater', () => {
  const w = new Walker(new PlanetSurface(planets[0]));
  w.reset(w.ground.at(11, -18));
  const c = new WaterContact(),
    p = new Float32Array([-0.2, 0, -0.2, 0.2, 0, -0.2, 0, 0.45, 0.2, 0, 9, 0, 1, 9, 1, 0, 9, 1]);
  const slots = new Float32Array([0, 0, 0, 1, 1, 1]);
  c.measure(w, p, slots, 6, 0.016);
  assert.ok(c.touching && !c.submerged && c.high < 0.31 && c.radius > 0.05);
  w.alt = -1;
  c.measure(w, p, slots, 6, 0.016);
  assert.ok(!c.touching && c.submerged);
  w.alt = 0.5;
  c.measure(w, p, slots, 6, 0.016);
  assert.ok(!c.touching && !c.submerged);
});
test('support bends a spread rim and reprojects the original mesh without drift', () => {
  const g = new PlanetSurface(planets[0]),
    w = new Walker(g);
  g.floor = (n) => 1 + n.x * g.r * 0.5;
  w.alt = g.floor(w.n);
  const p = samplePatch(w, 1),
    surface = new BodySurface(),
    pos = new Float32Array([1, 0, 0, -1, 0, 0, 0, 0.2, 0]),
    norm = new Float32Array(9),
    slots = new Float32Array(3);
  surface.capture(pos, norm, 3);
  surface.fit(w, p, pos, norm, slots, 3, 1);
  assert.ok(pos[1] > 0.4 && pos[4] < -0.4);
  const once = pos.slice();
  surface.fit(w, p, pos, norm, slots, 3, 1);
  assert.deepEqual(pos, once);
  const rim = [1, 0, 0];
  constrainRim(p, rim, 0);
  assert.ok(patchHeight(p, rim[0], 0) <= 0.19);
});

test('a ridge between clear vertices is caught without pulling the whole body up', () => {
  const g = new PlanetSurface(planets[0]),
    w = new Walker(g);
  w.reset(new V(0, 1, 0));
  w.alt = 1;
  g.floor = (n) => 1 + 0.16 * Math.max(0, 1 - Math.abs(n.x * (g.r + 1) - 0.2) / 0.07);
  const surface = new BodySurface(),
    pos = new Float32Array([0.1, 0, 0, 0.3, 0, 0, 0.1, 0, 0.12]),
    norm = new Float32Array(9);
  surface.capture(pos, norm, 3);
  surface.fit(w, samplePatch(w, 0), pos, norm, new Float32Array(3), 3, 0);
  const midpoint = new V().fromArray(pos).lerp(new V().fromArray(pos, 3), 0.5);
  midpoint.y += g.r + w.alt;
  const height = midpoint.length() - g.r;
  assert.ok(g.floor(midpoint.normalize()) - height < 0.03);
  assert.ok(pos[1] < 0.04);
});
test('low-rate water entry arrests a fall, and holding rise settles at the surface', () => {
  for (const hz of [20, 30, 60, 120]) {
    const w = new Walker(new PlanetSurface(planets[2]));
    w.reset(w.ground.at(11, -18));
    w.alt = 4;
    w.wet = w.grounded = false;
    let low = Infinity;
    for (let i = 0; i < hz * 4; i++) {
      w.step(1 / hz, 0, 0, false, false, false, false);
      low = Math.min(low, w.alt);
    }
    assert.ok(low > -0.39 && Math.abs(w.alt + w.floatDepth) < 0.01);
    for (let i = 0; i < hz / 2; i++) w.step(1 / hz, 0, 0, false, false, true, false);
    for (let i = 0; i < hz * 2; i++) w.step(1 / hz, 0, 0, false, true, false, false);
    assert.ok(w.wet && Math.abs(w.alt + w.floatDepth) < 0.01);
  }
});

test('a landing on a near-vertical fjord wall slips downhill, but the dock stays fixed', () => {
  const g = new PlanetSurface(planets.find((p) => p.id === 'fjord')!);
  g.meshGround = new GroundIndex(buildTerrain(g, false), g.r);
  const w = new Walker(g),
    dock = w.n.clone();
  for (let i = 0; i < 60; i++) w.step(1 / 60, 0, 0, false, false, false, false);
  assert.ok(w.n.distanceTo(dock) < 1e-6);
  w.reset(new V(0.140891, -0.974956, 0.172076).normalize());
  const start = w.alt;
  for (let i = 0; i < 120; i++) w.step(1 / 60, 0, 0, false, false, false, true);
  assert.ok(w.alt < start - 1);
  assert.ok(w.alt >= g.floor(w.n) - 0.001);
});

test('walking across gentle mesh edges keeps the dome skirt within the contact tolerance', () => {
  const surface = new BodySurface(),
    raw = new Float32Array(3 * 3 * 32),
    normal = new Float32Array(raw.length),
    slots = new Float32Array(raw.length / 3);
  for (let i = 0; i < slots.length; i++) {
    const angle = i * 2.39996,
      r = 0.35 * Math.sqrt(i / slots.length);
    raw.set([r * Math.sin(angle), -0.024, r * Math.cos(angle)], i * 3);
    normal[i * 3 + 1] = -1;
  }
  surface.capture(raw, normal, slots.length);
  const pos = raw.slice(),
    out = normal.slice(),
    v = new V();
  for (const p of planets.slice(0, 3)) {
    const g = new PlanetSurface(p);
    g.meshGround = new GroundIndex(buildTerrain(g, false), g.r);
    const w = new Walker(g);
    for (let i = 0; i < 90; i++) {
      w.step(1 / 60, 0.3, -1, true, false, false, false);
      if (!w.grounded || w.wet) continue;
      surface.fit(w, samplePatch(w, 0), pos, out, slots, slots.length, 0);
      const foot = g.point(w.n, w.alt);
      for (let j = 0; j < slots.length; j++) {
        v.fromArray(pos, j * 3)
          .applyQuaternion(w.q)
          .add(foot);
        const h = v.length() - g.r;
        assert.ok(g.floor(v.normalize()) - h < 0.03, p.id);
      }
    }
  }
});
