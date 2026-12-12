import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atlasSave, mergeAtlas } from '../src/world-atlas/persistence/state';
import { readShadows, cityKeys } from '../src/world-atlas/china/progress';
import { books, words } from '../src/world-atlas/china/stories';
import { blocks, distance } from '../src/world-atlas/china/layout';
import { route } from '../src/world-atlas/china/adventure';
import { pathTo, stairTrail } from '../src/world-atlas/china/map';
import { regions } from '../src/world-atlas/core/catalog';

test('both shelves keep their scores through portable import', () => {
  const keys = [...cityKeys, 'world-slices/vol05/new-york', 'world-slices/vol05/new-orleans'];
  const a = atlasSave({
    cities: Object.fromEntries(keys.map((k) => [k, { completions: 2, step: 3, best: 40, elapsed: 2 }])),
  });
  assert.deepEqual(Object.keys(mergeAtlas(a, {} as any).cities), keys);
  assert.equal(a.shadows, undefined);
});
test('diary merge unites distinct finds, keeps fastest ghost and cannot revoke lamp', () => {
  const x = readShadows(),
    y = readShadows();
  x.pages[3].found = 7;
  y.pages[3].found = 18;
  x.pages[3].side = [3, 1];
  y.pages[3].side = [0, 2];
  x.pages[7].ghost = {
    time: 5,
    points: [
      [0, 1, 2],
      [4, 5, 6],
    ],
  };
  y.pages[7].ghost = {
    time: 3,
    points: [
      [0, 1, 2],
      [2, 5, 6],
    ],
  };
  x.final = 3;
  x.last = 5;
  const r = mergeAtlas(atlasSave({ shadows: y }), atlasSave({ shadows: x })).shadows!;
  assert.equal(r.pages[3].found, 23);
  assert.deepEqual(r.pages[3].side, [3, 2]);
  assert.equal(r.pages[7].ghost?.time, 3);
  assert.equal(r.final, 3);
  assert.equal(r.last, 5);
  assert.deepEqual(mergeAtlas({ shadows: r } as any, { shadows: r } as any).shadows, r);
});
test('only finite bounded replay points and valid side stages are admitted', () => {
  const s = readShadows();
  s.pages[7].ghost = {
    time: 1,
    points: [
      [0, 1, 2],
      [1, NaN, 8],
    ],
  };
  s.pages[0].side = [-1, 34];
  s.final = Infinity;
  const r = readShadows(s);
  assert.equal(r.pages[7].ghost, undefined);
  assert.deepEqual(r.pages[0].side, [0, 3]);
  assert.equal(r.final, 0);
});
for (let i = 0; i < 8; i++)
  test(cityKeys[i] + ' has distinct sites, bilingual activities and reachable map keys', () => {
    const b = books[i],
      r = regions.find((q) => q.id === cityKeys[i])!;
    assert.equal(r.i, i);
    assert.ok(r.points.every((p) => !p.zh.includes('沿途风景') && !p.en.includes('Scenic stop')));
    assert.equal(b.rooms.length, 3);
    assert.equal(b.steps.length, 5);
    assert.equal(b.sides.flat().length, 8);
    assert.equal(b.secrets.length, 5);
    assert.equal(b.fun.length, 4);
    for (const v of [
      b.main,
      b.gift,
      b.name,
      b.intro,
      ...b.rooms,
      ...b.steps,
      ...b.sides.flat(),
      ...b.secrets,
      ...b.fun,
    ]) {
      const [zh, en] = words(v);
      assert.ok(zh && en && zh !== en);
    }
    for (const x of blocks[i]) for (const y of blocks[i]) if (x !== y) assert.ok(distance(x, y) > 19);
    const path = route(i, blocks[i]);
    if (i !== 5 && i !== 6) {
      assert.equal(path.length, 5);
      for (let j = 1; j < path.length; j++) assert.ok(distance(path[j], path[j - 1]) < 90);
    }
  });
test('walking guidance turns around blocked segments and respects bank height', () => {
  const route = pathTo(
    { support: (x, z) => (z < 0 ? 5 : 0), cast: (a, b) => (b[0] === 1 && b[2] < 2 ? {} : null) },
    [0, 0, 0],
    [6, 0, 0],
  );
  assert.ok(route.length);
  assert.ok(route.every((p) => p[2] >= 0));
  assert.ok(route.some((p) => p[0] === 1 && p[2] === 2));
});

test('the roof guide uses the physical staircase in every workshop', () => {
  const world = { support: () => 0, cast: () => false };
  for (const city of blocks)
    for (const [x, y, z] of city) {
      const trail = stairTrail(world, [x + 6.28, y, z + 4.84], [x + 2, y + 4.04, z + 1], city);
      assert.equal(trail.length, 18);
      for (let k = 0; k < 16; k++) {
        assert.equal(trail[k][0], x + 6.28);
        assert.equal(trail[k][1], y + (4.04 * (k + 1)) / 16);
        assert.ok(Math.abs(trail[k][2] - (z + 4.18 - 0.47 * k)) < 1e-6);
      }
    }
});
