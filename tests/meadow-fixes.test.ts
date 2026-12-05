import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, mergeSaveData, migrateAndSanitizeSave } from '../src/game/save-codec';
import { remaining, ripen } from '../src/meadow/boost';
import { CoopWalk, floorAt } from '../src/meadow/coop';
import { phase } from '../src/life/farming';
import { harvestEnhanced } from '../src/life/cultivation';
import { CROPS } from '../src/life/catalog';
const t = Date.parse('2026-12-04T15:59:58Z');
const seed = (crop = 'seed-corn') => ({
  crop,
  planted: t - 1000,
  watered: 0,
  grown: 0,
  weeds: true,
  pollinated: true,
  fertility: 1,
});
test('one daily pool across worlds, fifth succeeds, sixth refused, Beijing midnight, rollback and migration', () => {
  const s = freshSave(),
    l = s.life;
  assert.equal(remaining(l, t), 5);
  assert.equal(ripen(l, 'empty', t), false);
  for (let i = 0; i < 6; i++) {
    const id = (i < 2 ? 'farm' : 'planet/sun/') + i;
    l.plots[id] = seed();
    assert.equal(
      ripen(l, id, t, () => 0),
      i < 5,
    );
    assert.equal(ripen(l, id, t), false);
  }
  const copy = migrateAndSanitizeSave(JSON.parse(JSON.stringify(s))).data.life;
  assert.equal(remaining(copy, t + 1999), 0);
  assert.equal(remaining(copy, t + 2000), 5);
  assert.equal(ripen(copy, 'planet/sun/5', t + 2000), true);
  assert.equal(remaining(copy, t), 0);
  assert.equal(remaining(copy, t + 2000), 4);
  assert.equal(phase(copy.plots.farm0, t + 86400001), 'withered');
  assert.equal(ripen(copy, 'farm0', t + 86400001), false);
});
test('all seed types mature without auto-harvest, keep fertility, variation and original plot, once only', () => {
  for (const k of Object.keys(CROPS)) {
    const l = freshSave().life;
    l.plots.p = { ...seed(k), variant: 'rare' };
    assert.ok(ripen(l, 'p', t, () => 0));
    const p = l.plots.p!;
    assert.equal(phase(p, t), 'ripe');
    assert.equal(p.ripeSince, t);
    assert.equal(p.variant, 'rare');
    assert.equal(p.fertility, 1);
    assert.equal(p.dailyRipe, true);
    assert.equal(ripen(l, 'p', t), false);
    assert.equal(remaining(l, t), 4);
    if (k === 'seed-corn' || k === 'seed-cabbage') assert.ok(p.giantKg);
  }
});
test('a boosted tomato consumes one use per round and stale save merging preserves the pool', () => {
  const a = freshSave(),
    b = structuredClone(a);
  b.life.plots.p = seed('seed-tomato');
  for (let i = 0; i < 3; i++) {
    assert.ok(ripen(b.life, 'p', t));
    assert.ok(harvestEnhanced(b.life, 'p', t, () => 0));
    assert.ok(!b.life.plots.p?.dailyRipe);
  }
  for (const l of [mergeSaveData(a, b).life, mergeSaveData(b, a).life]) {
    assert.equal(remaining(l, t), 2);
    assert.equal(l.plots.p, null);
  }
});
const bird = (id: number, age = 1000000) => ({ id, name: 'hen', age, eggs: 0, bond: 1 });
for (const mixed of [false, true])
  test('six birds use ramp and unique beds, wake, visit nest and exit without overlap ' + mixed, () => {
    const c = new CoopWalk(),
      list = Array.from({ length: 6 }, (_, i) => bird(i, mixed ? (i % 3) * 500000 : 1000000));
    const slept = new Set<number>();
    let full = false,
      woke = false,
      ramp = false,
      nest = false;
    for (let i = 0; i < 14000; i++) {
      if (i === 120) list[1].eggs++;
      if (i === 10500) list.splice(2, 1);
      c.update(list, i % 173 === 0 ? 0.24 : 1 / 60);
      const flock = [...c.birds.values()];
      if (flock.every((o) => o.rest) && flock.length === 6) full = true;
      if (full && flock.every((o) => !o.rest)) woke = true;
      for (const [j, o] of flock.entries()) {
        if (o.rest) slept.add(o.id);
        if (o.action === 'lay') nest = true;
        const y = floorAt(o.x, o.z);
        if (y > 0.174 && y < 0.534) ramp = true;
        assert.ok(Math.abs(o.x) < 1.76 && o.z >= -1.06 && (o.z < 1.16 || (o.away && Math.abs(o.x) < 0.1)));
        if (Math.abs(o.x) < 1.1 && o.z < 0.015 && o.z > -0.445) assert.ok(Math.abs(o.x) < 0.15, 'crossed wall');
        if (Math.abs(o.x) > 1.07) assert.ok(o.z < 0.35, 'trough');
        for (const v of flock.slice(0, j))
          assert.ok(Math.hypot(o.x - v.x, o.z - v.z) >= o.size + v.size, 'overlap');
      }
    }
    assert.deepEqual(
      { full, woke, ramp, nest, slept: slept.size, shipped: !c.birds.has(2) },
      { full: true, woke: true, ramp: true, nest: true, slept: 6, shipped: true },
      JSON.stringify([...c.birds.values()].map((o) => [o.id, o.at, o.path])),
    );
  });

test('merging an immediate ripening keeps unrelated inventory and beds', () => {
  const a = freshSave(),
    b = structuredClone(a);
  a.life.bag['crop-corn'] = 7;
  a.life.plots.local = seed();
  b.life.plots.remote = seed();
  ripen(b.life, 'remote', t, () => 0);
  const l = mergeSaveData(a, b).life;
  assert.equal(l.bag['crop-corn'], 7);
  assert.ok(l.plots.local);
  assert.ok(l.plots.remote?.giantKg);
});
test('a blocked western bird gets a clear departure and a replacement hatches safely', () => {
  const c = new CoopWalk(),
    list = Array.from({ length: 6 }, (_, i) => bird(i));
  c.update(list, 0);
  const id = [...c.birds.values()].find((o) => o.at === 'west')!.id;
  list.splice(
    list.findIndex((o) => o.id === id),
    1,
  );
  for (let i = 0; i < 2400 && c.birds.has(id); i++) c.update(list, 1 / 30);
  assert.ok(!c.birds.has(id));
  list.push(bird(42, 0));
  for (let i = 0; i < 4500; i++) {
    c.update(list, 1 / 30);
    const a = [...c.birds.values()];
    for (const [j, o] of a.entries())
      for (const v of a.slice(0, j)) assert.ok(Math.hypot(o.x - v.x, o.z - v.z) >= o.size + v.size);
  }
  assert.equal(c.birds.size, 6);
});
