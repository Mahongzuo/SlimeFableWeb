import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keys, readTape, count } from '../src/world-atlas/ninth/progress';
import { stories } from '../src/world-atlas/ninth/stories';
import { atlasSave, mergeAtlas, newCityProgress } from '../src/world-atlas/persistence/state';
import { streetShot } from '../src/world-atlas/gameplay/us-activity';
test('ninth track: eight bilingual stories, 24 events, 16 discoveries', () => {
  assert.equal(stories.length, 8);
  const labels = new Set<string>();
  for (const q of stories) {
    assert.equal(q.events.length, 3);
    assert.equal(q.secrets.length, 2);
    for (const [a, b] of [
      q.city,
      q.title,
      q.intro,
      q.ending,
      q.sound,
      ...q.steps,
      ...q.events.map((e) => e.slice(1)),
      ...q.secrets,
    ]) {
      assert.match(a, /[\u3400-\u9fff]/);
      assert.doesNotMatch(b, /[\u3400-\u9fff]/);
      assert.ok(!labels.has(a));
      labels.add(a);
    }
  }
});
test('ninth track: legacy clean clears grant recordings, other six checkpoints survive', () => {
  const left = atlasSave({
    cities: Object.fromEntries(
      keys.map((id, i) => [id, { ...newCityProgress(), completions: +(i === 0 || i === 3), step: i % 5 }]),
    ),
  });
  assert.equal(count(left), 2);
  const right = atlasSave({
    cities: Object.fromEntries(keys.map((id) => [id, { step: 0, completions: 1, best: 42, elapsed: 0 }])),
  });
  assert.equal(count(mergeAtlas(left, right)), 8);
  assert.deepEqual(atlasSave(JSON.parse(JSON.stringify(left))).cities, left.cities);
});
test('ninth track: reject duplicate order, retain independent visits and later mix', () => {
  const a = readTape({
    order: Array(8).fill(0),
    visits: { '1-2': 3, '1-4': -1, wrong: 7 },
    beats: [2, 1, 0, -1, 3],
  });
  const b = readTape({
    edition: 2,
    bpm: 112,
    visits: { '1-2': 1, '5-4': 1 },
    order: [7, 5, 6, 0, 2, 4, 3, 1],
  });
  assert.deepEqual(a.beats, [2, 1, 0]);
  assert.equal(new Set(a.order).size, 8);
  const m = mergeAtlas(atlasSave({ ninth: a }), atlasSave({ ninth: b })).ninth!;
  assert.deepEqual(m.visits, { '1-2': 3, '5-4': 1 });
  assert.deepEqual(m.order, b.order);
  assert.equal(m.bpm, 112);
});
test('ninth track: bank shot changes direction at board face, short shots miss', () => {
  const shot = streetShot([0, 1, -7], [0, 3.05, 0], 0.66);
  assert.ok(shot.at(shot.cross)[2] < 0.36);
  assert.ok(shot.at(shot.cross + 0.1)[2] < shot.at(shot.cross)[2]);
  assert.equal(streetShot([0, 1, -7], [0, 3.05, 0], 0.12).inside, false);
});

import { volumes } from '../src/world-atlas/core/catalog';
import { SoundWalk, stops } from '../src/world-atlas/ninth/walk';
test('ninth track: six distinct stops per city, no credit for teleport, flight or idle', () => {
  for (const r of volumes.find((v) => v.n === 5)!.regions) {
    const tape = readTape(),
      booth: [number, number, number] = [r.points[0].x, 0, r.points[0].z],
      list = stops(r, booth);
    assert.equal(new Set(list.map((p) => p.key)).size, 7);
    const walk = new SoundWalk(r, booth, tape);
    walk.start();
    for (const [i, p] of list.entries()) {
      walk.update([p.x, 0, p.z], 0.05, false, true);
      walk.update([p.x, 0, p.z], 0.05, true, true);
      for (let j = 0; j < 30; j++) walk.update([p.x, 0, p.z], 0.05, true, true);
      assert.equal(walk.index, i);
      for (let j = 0; j <= 80; j++) walk.update([p.x + 40 - j / 2, 0, p.z], 0.05, true, false);
      for (let j = 0; j < 20; j++) walk.update([p.x, 0, p.z], 0.05, true, true);
      assert.equal(walk.index, i + 1);
    }
    assert.equal(readTape(tape).walks[r.i], 7);
    walk.start();
    assert.equal(walk.index, 0);
    assert.equal(tape.walks[r.i], 7);
  }
});
