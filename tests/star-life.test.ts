import test from 'node:test';
import assert from 'node:assert/strict';
import { animals, minerals, entries, daily } from '../src/star/species';
import {
  column,
  settleColumn,
  space,
  collect,
  contents,
  landmarks,
  village,
  rollover,
} from '../src/star/settlement';
import { planets, PlanetSurface, Walker, V } from '../src/star/world';
import { freshSave, migrateAndSanitizeSave, mergeSaveData } from '../src/game/save-codec';
import { codexOverview } from '../src/life/codex';
import { giftStarterSeeds, plant, water, growth } from '../src/life/farming';
import { beijingDay } from '../src/life/clock';
test('290 unique specimens, three residents per world, daily sampling covers every material', () => {
  assert.equal(minerals.length, 200);
  assert.equal(animals.length, 90);
  for (const key of ['id', 'name'] as const) assert.equal(new Set(entries.map((e) => e[key])).size, 290);
  const seen = new Set();
  let duplicate = false;
  for (let d = 0; d < 45; d++) {
    const day = beijingDay(Date.UTC(2026, 11, d + 1)),
      all = planets.flatMap((p) => {
        assert.equal(animals.filter((a) => a.home === p.id).length, 3);
        const pair = daily(p, day);
        assert.notEqual(pair[0], pair[1]);
        assert.deepEqual(pair, daily(p, day));
        return pair;
      });
    assert.equal(all.length, 60);
    duplicate ||= new Set(all).size < 60;
    all.forEach((e) => seen.add(e));
  }
  assert.ok(duplicate);
  assert.equal(seen.size, 200);
});
test('30 stable settlements on dry, unblocked ground with farm and fishing but no challenger', () => {
  for (const p of planets) {
    const g = new PlanetSurface(p),
      sites = landmarks(g);
    assert.deepEqual(sites, landmarks(g));
    assert.equal(sites.length, 8);
    assert.deepEqual(sites.slice(0, 5).map(s => s.id), ['dock', 'fish', 'farm', 'ore0', 'ore1']);
    assert.ok(sites.every(s => s.kind !== '对练' && s.id !== 'arena' && s.name));
    for (const s of sites.slice(1)) {
      const n = new V(...s.n);
      assert.ok(g.height(n) > 0 && !g.blocked(n), p.name + s.id);
    }
    const l = freshSave().life;
    assert.equal(contents(sites, p, l).filter((s) => s.item).length, 5);
  }
});
test('one pickup per planet and day, midnight reset, export and independent discoveries merge', () => {
  const day = beijingDay(Date.parse('2026-12-04T15:59:59Z')),
    next = beijingDay(Date.parse('2026-12-04T16:00:00Z'));
  assert.notEqual(day, next);
  const a = freshSave(),
    b = freshSave(),
    p = planets[0],
    m = daily(p, day)[0];
  assert.ok(collect(a.life, p, m, day));
  assert.ok(!collect(a.life, p, m, day));
  assert.equal(a.life.bag[m.id], 1);
  assert.ok(collect(b.life, p, animals[0], day));
  assert.ok(!collect(b.life, p, animals[3], day));
  const merged = mergeSaveData(a, b),
    l = migrateAndSanitizeSave(JSON.parse(JSON.stringify(merged))).data.life;
  assert.equal(Object.keys(village(l, p.id).found).length, 2);
  assert.equal(village(l, p.id).taken.length, 1);
  assert.equal(codexOverview(merged).categories.find((c) => c.id === 'aliens')?.found, 1);
  rollover(village(l, p.id), next);
  assert.equal(village(l, p.id).taken.length, 0);
  assert.ok(l.dex[m.id]);
});
test('import discards invalid locations and merges farms and collections from two worlds', () => {
  const a = freshSave(),
    b = freshSave(),
    p = planets[0],
    q = planets[1],
    day = '2026-12-04';
  collect(a.life, p, daily(p, day)[0], day);
  collect(b.life, q, daily(q, day)[0], day);
  village(b.life, q.id).built.push({ id: 'plot', kind: '农田', name: '越界田', n: [0, 0, 0] });
  b.life.plots['planet/jade/farm'] = { crop: 'seed-carrot', planted: 1, watered: 2, grown: 0 };
  const merged = mergeSaveData(a, migrateAndSanitizeSave(JSON.parse(JSON.stringify(b))).data);
  assert.equal(village(merged.life, q.id).built.length, 0);
  assert.equal(merged.life.plots['planet/jade/farm']?.watered, 2);
  assert.equal(
    Object.values(merged.life.bag).reduce((a, b) => a + b, 0),
    2,
  );
  assert.equal(Object.keys(merged.life.stars!).length, 2);
});
test('voxel column settles after removal and raised ground requires a jump', () => {
  const g = new PlanetSurface(planets[0]),
    w = new Walker(g),
    n = w.n.clone();
  const blocks = [0, 2].map((level) => ({ id: String(level), kind: '体素', name: '方块', level, n: n.toArray() }));
  settleColumn(blocks, n, g.r);
  assert.deepEqual(
    column(blocks, n, g.r).map((b) => b.level),
    [0, 1],
  );
  assert.ok(space(g, n, 0.49, blocks, true));
  assert.ok(!space(g, n, 1, blocks));
  const top = w.alt + 1;
  g.extraFloor = (u) => (u.distanceTo(n) * g.r > 0.18 ? top : -Infinity);
  w.advance(0.4, 0);
  assert.ok(w.n.distanceTo(n) * g.r < 0.3);
  w.alt = top + 0.1;
  w.advance(0.4, 0);
  assert.equal(g.floor(w.n), top);
});
test('old save upgrades without losing travel or offline watered growth; shared seeds are granted once', () => {
  const save = freshSave(),
    key = 'planet/sun/farm',
    now = 1800000000000;
  delete save.life.stars;
  save.starTravel = {
    launched: true,
    last: 'sun',
    visits: { sun: { version: planets[0].version, visits: 2, direction: [0, 0, 1], dock: [0, 1, 0] } },
  };
  assert.ok(giftStarterSeeds(save.life));
  assert.ok(plant(save.life, key, 'seed-radish', now));
  assert.ok(water(save.life, key, now, 0, () => 1));
  const next = migrateAndSanitizeSave(JSON.parse(JSON.stringify(save))).data;
  assert.equal(next.starTravel?.last, 'sun');
  assert.deepEqual(next.starTravel?.visits.sun.direction, [0, 0, 1]);
  assert.ok(!giftStarterSeeds(next.life));
  assert.ok(growth(next.life.plots[key]!, now + 60000) > 0);
  assert.equal(next.life.plots['planet/jade/farm'], undefined);
});

test('planet inspector dimensions, cabin options and scale survive reload and snapshot restore', () => {
  const save = freshSave(),
    s = village(save.life, 'ice');
  const cabin = {
    id: 'custom',
    kind: '建筑',
    name: '小屋',
    asset: 'cedar',
    n: [0, 1, 0],
    width: 4.2,
    depth: 3.1,
    ridgeRise: 1.8,
    wood: 'dark' as const,
    deck: false,
    chimney: true,
    scale: 2.4,
  };
  s.built = [cabin];
  s.plans = [{ id: 'copy', name: '布局', sites: [cabin] }];
  const restored = village(migrateAndSanitizeSave(JSON.parse(JSON.stringify(save))).data.life, 'ice');
  for (const b of [restored.built[0], restored.plans![0].sites[0]]) {
    for (const k of Object.keys(cabin) as (keyof typeof cabin)[]) assert.deepEqual(b[k], cabin[k]);
  }
});

import * as THREE from 'three';
import { grading, gradedMesh } from '../src/star/grading';
import { buildTerrain } from '../src/star/bake';

test('ice house boundary terminates and preserves a closed spherical surface', () => {
  const g = new PlanetSurface(planets.find((p) => p.id === 'ice')!);
  const at = (j: number) =>
    new V(Math.cos(j * 2.4) * (5 + j * 0.11), g.r, Math.sin(j * 2.4) * (5 + j * 0.11)).normalize().toArray();
  const grade = grading(g, [
    ...landmarks(g),
    { id: 'wood', kind: '农田', name: '木框', asset: 'farm-bed-wood', yaw: 0.57, n: at(21) },
    { id: 'house', kind: '建筑', name: '小屋', asset: 'build-thatch', yaw: 0.57, n: at(36) },
  ]);
  const base = buildTerrain(g, false),
    mesh = gradedMesh(base, g, grade);
  assert.ok(mesh.index!.count > base.index!.count && mesh.index!.count < 2 * base.index!.count);
  // On a welded globe each directed edge must cancel its opposite.
  const boundary = new Set<number>(),
    idx = mesh.index!,
    stride = mesh.attributes.position.count;
  for (let i = 0; i < idx.count; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = idx.getX(i + j),
        b = idx.getX(i + ((j + 1) % 3));
      assert.notEqual(a, b);
      if (!boundary.delete(b * stride + a)) boundary.add(a * stride + b);
    }
  assert.equal(boundary.size, 0);
  mesh.dispose();
  base.dispose();
});
test('all worlds grade rotated beds on the tangent plane, with reversible height and no antipodal change', () => {
  for (const p of planets) {
    const g = new PlanetSurface(p),
      farm = landmarks(g).find((b) => b.kind === '农田')!;
    for (const n of [new V(...farm.n), new V(0, -1, 0), new V(1, 0, 0)]) {
      const before = g.height(n),
        back = n.clone().negate(),
        far = g.height(back);
      const grade = grading(g, [{ ...farm, n: n.toArray(), asset: 'farm-bed-large', yaw: 0.61, scale: 1.25 }]);
      g.grade = grade.sample;
      const pad = grade.pads[0],
        center = g.point(n);
      for (const x of [-0.5, 0, 0.5])
        for (const z of [-0.5, 0, 0.5]) {
          const ray = center
            .clone()
            .addScaledVector(pad.x, x * pad.width)
            .addScaledVector(pad.z, z * pad.depth)
            .normalize();
          assert.ok(Math.abs(g.point(ray).sub(center).dot(n)) < 1e-7, p.id);
          assert.equal(grade.sample(ray, 0, true), -Infinity);
        }
      assert.equal(g.height(back), far);
      g.grade = undefined;
      assert.equal(g.height(n), before);
    }
  }
});
test('graded render mesh has paired interior edges and ray hits match collision at the bed corners', () => {
  const g = new PlanetSurface(planets[0]),
    farm = landmarks(g).find((b) => b.kind === '农田')!,
    n = new V(...farm.n);
  const grade = grading(g, [{ ...farm, asset: 'farm-bed-large', yaw: 0.4 }]),
    pad = grade.pads[0],
    center = g.point(n);
  const base = new THREE.PlaneGeometry(18, 18, 6, 6),
    p = base.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = center.clone().addScaledVector(pad.x, p.getX(i)).addScaledVector(pad.z, p.getY(i)).normalize();
    p.setXYZ(i, ...g.point(v).toArray());
  }
  base.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3), 3));
  const geo = gradedMesh(base, g, grade),
    edges = new Map<string, number>(),
    idx = geo.index!;
  for (let i = 0; i < idx.count; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = idx.getX(i + j),
        b = idx.getX(i + ((j + 1) % 3)),
        key = [Math.min(a, b), Math.max(a, b)].join('/');
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  assert.equal([...edges.values()].filter((n) => n === 1).length, 24);
  assert.ok([...edges.values()].every((n) => n <= 2));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  g.grade = grade.sample;
  for (const x of [-0.49, 0, 0.49])
    for (const z of [-0.49, 0, 0.49]) {
      const ray = center
        .clone()
        .addScaledVector(pad.x, x * pad.width)
        .addScaledVector(pad.z, z * pad.depth)
        .normalize();
      const hits = new THREE.Raycaster(ray.clone().multiplyScalar(g.r + 20), ray.clone().negate()).intersectObject(
        mesh,
      );
      assert.ok(hits.length && hits[0].point.distanceTo(g.point(ray)) < 0.001);
    }
});
