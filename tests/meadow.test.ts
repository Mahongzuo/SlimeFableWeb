import test from 'node:test';
import assert from 'node:assert/strict';
import { freshLife, addItem } from '../src/life/state';
import {
  adult,
  begin,
  combine,
  data,
  finish,
  minute,
  pen,
  tend,
  timeHeat,
  busy,
  safeLayout,
} from '../src/meadow/life';
import { stage, decideGiant, growth } from '../src/life/farming';
import { harvestEnhanced } from '../src/life/cultivation';
import { eatFood } from '../src/life/cooking';
import { freshSave, mergeSaveData, migrateAndSanitizeSave } from '../src/game/save-codec';
test('meadow stages, one giant roll and triple yield survive reload', () => {
  const l = freshLife(),
    p = (l.plots.a = { crop: 'seed-corn', planted: 0, watered: 900000, grown: 0, pollinated: true, fertility: 1 });
  assert.deepEqual(
    [0, 0.05, 0.2, 0.4, 0.65, 1].map((g) => stage(p, g * 9 * minute)),
    [0, 1, 2, 3, 4, 5],
  );
  assert.equal(
    decideGiant(l, p, 600000, () => 0.05),
    true,
  );
  const a = structuredClone(l);
  assert.equal(
    decideGiant(a, a.plots.a!, 600000, () => 1),
    false,
  );
  assert.equal(harvestEnhanced(a, 'a', 600000, () => 0)?.n, 6);
  assert.equal(a.plots.a, null);
});
test('tomato keeps 60 percent for two more rounds only', () => {
  const l = freshLife();
  l.plots.a = { crop: 'seed-tomato', planted: 0, watered: 50 * minute, grown: 0 };
  for (let i = 0; i < 3; i++) {
    const t = (6 + i * 2.4) * minute;
    assert.ok(harvestEnhanced(l, 'a', Math.round(t), () => 0));
    if (i < 2) assert.equal(growth(l.plots.a!, Math.round(t)), 0.6);
  }
  assert.equal(l.plots.a, null);
});
test('offline pen pauses without supplies, reserves a nest, never ships a protected bird twice', () => {
  const l = freshLife(),
    k = 'home/hen';
  tend(l, k, 0, 'gift');
  tend(l, k, 0, 'gift');
  const c = pen(l, k, 100 * minute);
  assert.equal(c.birds.length, 2);
  assert.equal(c.birds[0].age, 30 * minute);
  assert.equal(pen(l, 'planet/sun/hen', 0).birds.length, 0);
  const t = 101 * minute;
  tend(l, k, t, 'feed');
  tend(l, k, t, 'water');
  for (const b of c.birds) tend(l, k, t, 'pet', b.id);
  tend(l, k, t, 'breed');
  assert.ok(c.nest);
  tend(l, k, t, 'ship', 1);
  assert.equal(l.bag['prod-chicken'], undefined);
  tend(l, k, t + adult, 'hatch');
  assert.equal(c.birds.length, 3);
  tend(l, k, t + adult, 'lock', 1);
  tend(l, k, t + adult, 'ship', 1);
  for (let i = 0; i < 2; i++) tend(l, k, t + adult, 'ship', 2);
  assert.equal(l.bag['prod-chicken'], 2);
  assert.ok(busy(l, k));
  l.home!.placed.push({ id: 'hen', itemId: 'meadow-coop', x: 0, y: 0, z: 0, yaw: 0, scale: 1 });
  assert.equal(safeLayout(l, []), false);
});
test('mix, reserve, reload, heat, settle once and eat premium first', () => {
  const save = freshSave(),
    l = save.life,
    keys = ['prod-egg', 'crop-tomato'];
  for (const k of keys) addItem(l, k, 2);
  assert.equal(combine(keys, false)?.id, 'food-tomato-egg');
  assert.equal(combine(['prod-wool'], true), undefined);
  assert.ok(begin(l, 'public', 100, keys, 2));
  assert.equal(begin(l, 'public', 101, keys), false);
  const a = migrateAndSanitizeSave(JSON.parse(JSON.stringify(save))).data.life;
  timeHeat(data(a).jobs.public, 5400);
  assert.equal(finish(a, 'public', 8000), undefined);
  assert.equal(finish(a, 'public', 9200)?.n, 2);
  assert.equal(finish(a, 'public', 9300), undefined);
  assert.equal(eatFood(a, 'food-tomato-egg', 0).buff?.until, 1200000);
  assert.equal(a.bag['food-tomato-egg'], 1);
});

test('newer shipment snapshot keeps the meat and removes the bird in either merge direction', () => {
  const old = freshSave();
  tend(old.life, 'coop', 0, 'gift');
  pen(old.life, 'coop', adult);
  old.meta = { ...old.meta!, revision: 1 };
  const next = structuredClone(old);
  next.meta!.revision = 2;
  tend(next.life, 'coop', adult, 'ship', 1);
  for (const merged of [mergeSaveData(old, next), mergeSaveData(next, old)]) {
    assert.equal(merged.life.meadow?.pens.coop.birds.length, 1);
    assert.equal(merged.life.bag['prod-chicken'], 2);
  }
});

test('selling the last premium portion clears quality and skipping gives a normal meal', () => {
  const l = freshLife(),
    k = 'food-tomato-egg';
  for (const id of ['prod-egg', 'crop-tomato']) addItem(l, id, 2);
  for (const skip of [false, true]) {
    assert.ok(begin(l, 'public', 0, k));
    timeHeat(data(l).jobs.public, 5500);
    finish(l, 'public', 9100, skip);
    assert.equal(data(l).fine[k] ?? 0, skip ? 0 : 1);
    addItem(l, k, -1);
    assert.equal(data(l).fine[k] ?? 0, 0);
  }
});
