import test from 'node:test';
import assert from 'node:assert/strict';
import { shelfVolumes, shelfNumber, regions } from '../src/world-atlas/core/catalog';
import { mergeAtlas, atlasSave } from '../src/world-atlas/persistence/state';
import { trafficBox } from '../src/world-atlas/collision/traffic';
import { createWorld } from '../src/slime/world';

test('atlas shelf numbers do not renumber region and asset keys', () => {
  assert.deepEqual(
    shelfVolumes.map((v) => v.n),
    [3, 5, 1, 2, 4],
  );
  assert.equal(shelfNumber(5), 2);
  assert.equal(regions.find((r) => r.en === 'Chongqing')!.id, 'world-slices/vol03/chongqing');
});
test('portable city progress keeps completed runs, valid checkpoints and the best time', () => {
  const key = 'world-slices/vol03/hangzhou';
  assert.deepEqual(atlasSave().cities, {});
  const a = atlasSave({ cities: { [key]: { completions: 2, best: 100, step: 2, elapsed: 30 } } });
  const b = atlasSave({ cities: { [key]: { completions: 1, best: 90, step: 4, elapsed: 40 } } });
  assert.deepEqual(mergeAtlas(a, b).cities[key], { completions: 2, best: 90, step: 2, elapsed: 30 });
  assert.equal(
    atlasSave({ cities: { [key]: { step: 8, best: NaN, completions: -1, elapsed: 0 } } }).cities![key].step,
    4,
  );
});
test('turning and crossing traffic blocks the body only at the occupied height', () => {
  const body = { name: 'v:car', halfX: 2, halfZ: 0.85, height: 1.5, bottom: 0, offsetX: 0, offsetZ: 0 };
  const box = trafficBox(body, { x: 0, y: 6, z: 0, yaw: Math.PI / 2 }, 1, {
    x: 0,
    y: 6,
    z: -0.8,
    yaw: Math.PI / 2,
  });
  const world = createWorld({ boxes: [box], surfaces: [], indexBoxes: true });
  assert.ok(world.moveCapsule([-3, 6, 0], [6, 0, 0]).position[0] < -0.85);
  assert.equal(Math.round(world.moveCapsule([-3, 1, 0], [6, 0, 0]).position[0]), 3);
  assert.ok(world.cast([0, 6.7, -4], [0, 6.7, 4], 0.22));
});
test('a stationary pedestrian admits a tangential move but blocks a dash through the centre', () => {
  const person = { name: 'p:man', halfX: 0.24, halfZ: 0.24, height: 1.63, bottom: 0, offsetX: 0, offsetZ: 0 };
  const world = createWorld({
    boxes: [trafficBox(person, { x: 0, y: 0, z: 0, yaw: 0 }, 1)],
    surfaces: [],
    indexBoxes: true,
  });
  const hit = world.moveCapsule([-2, 0, 0], [5, 0, 0], 0.22, 0.52);
  assert.ok(hit.squeezed && hit.position[0] < -0.44);
  const slide = world.moveCapsule(hit.position, [0, 0, 1.7], 0.22, 0.52);
  assert.ok(slide.position[2] > 1.6);
  const resting = world.moveCapsule([0.05, 0, 0], [0, 0, 0], 0.22, 0.52);
  assert.ok(Math.abs(resting.position[0]) >= 0.45);
});
