import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streetShot } from '../src/world-atlas/gameplay/us-activity';
import { atlasSave, mergeAtlas } from '../src/world-atlas/persistence/state';

test('street hoop scores the descending crossing at each range and rejects short and long releases', () => {
  for (const z of [4.8, 8, 11]) {
    const hoop: [number, number, number] = [2, 3.05, 0];
    const aim = streetShot([2, 1, z], hoop, 0.5);
    assert.ok(aim.inside);
    assert.ok(Math.abs(aim.at(aim.cross)[1] - 3.05) < 0.0001);
    assert.ok(aim.at(aim.cross - 0.02)[1] > 3.05);
    assert.equal(streetShot([2, 1, z], hoop, 0.02).inside, false);
    assert.equal(streetShot([2, 1, z], hoop, 0.98).inside, false);
  }
});
test('American checkpoints survive export and merge independently of the China shelf', () => {
  const keys = ['vol03/hangzhou', 'vol05/new-york', 'vol05/new-orleans'].map((k) => 'world-slices/' + k);
  const cities = Object.fromEntries(
    keys.map((k, i) => [k, { step: i + 1, elapsed: 50 + i, best: 0, completions: 0 }]),
  );
  const restored = atlasSave(JSON.parse(JSON.stringify({ cities })));
  assert.deepEqual(mergeAtlas(restored, atlasSave()).cities, cities);
});
