import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, mergeSaveData, migrateAndSanitizeSave } from '../src/game/save-codec';
import {
  area,
  sites,
  local,
  world,
  post,
  read,
  mark,
  record,
  collection,
  stories,
  unlocked,
  award,
  puzzle,
  tile,
  daily,
  type Site,
  type Id,
} from '../src/whale-post/book';
import { buildField } from '../src/whale-post/runtime';
import { Field, type Host } from '../src/whale-post/field';
import { stop } from '../src/whale-post/secrets';
import type { Vec } from '../src/slime/types';

test('outer islands: 12 districts, 72 independent stops, 36 stamps and every variant', () => {
  const layout = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const group = sites.filter((s) => area(s) === i);
    assert.equal(group.length, 4);
    for (const s of group) {
      assert.deepEqual(s.stops.map((p) => p.type).sort(), [0, 1, 2, 3, 4, 5]);
      for (const p of [s, ...s.stops]) layout.add(p.at.toString());
      for (let j = 0; j < 40; j++) {
        const a: Vec = [j - 14, 4, 8 - j];
        local(s, world(s, ...a)).forEach((v, n) => assert.ok(Math.abs(v - a[n]) < 0.001));
      }
    }
  }
  assert.equal(layout.size, 84);
  assert.equal(new Set(Array.from({ length: 9 }, (_, i) => daily('2026-11-0' + (i + 1)))).size, 9);
});
test('story order, old saves, simultaneous tabs and first-clear receipts', () => {
  for (const a of stories)
    for (const b of stories.filter((k) => k !== a)) {
      const left = freshSave(),
        start = left.life.coins;
      const right = migrateAndSanitizeSave(JSON.parse(JSON.stringify(left))).data;
      award(left.life, a);
      award(right.life, a);
      award(right.life, b);
      assert.ok(!unlocked(right.life));
      award(right.life, stories.find((k) => k !== a && k !== b)!);
      assert.ok(unlocked(right.life));
      assert.equal(award(right.life, 'post'), 60);
      assert.equal(award(right.life, 'post'), 0);
      record(right.life, 'tide', 22.36, 99, '2026-12-12');
      record(left.life, 'tide', 29, 89, '2026-12-12');
      right.life.whaleRace = { time: 22.36, path: [[0, 0, 0]] };
      const union = mergeSaveData(mergeSaveData(left, right), right);
      assert.equal(union.life.coins - start, 158);
      assert.equal(read(union.life, 'tide-ms'), 22360);
      assert.equal(read(union.life, 'medal/tide'), 3);
      assert.equal(union.life.whaleRace?.path.length, 1);
      assert.ok(union.life.home?.unlocks.includes('post-decor-4'));
    }
});
function fixture() {
  const save = freshSave();
  const a = {
    position: [0, 0, 0],
    velocity: [0, 0, 0],
    grounded: true,
    swimming: false,
    keys: new Set(),
    generation: 1,
    latest: { generation: 1, shots: [] },
    world: { fluid: () => 6.12 },
    launch(p: Vec) {
      this.latest.shots = [{ center: p, phase: 'active' }];
    },
    atlasMove(p: Vec) {
      this.position = p;
    },
  } as any;
  const host: Host = {
    slime: a,
    life: save.life,
    preparePier() {},
    home() {},
    save() {},
    toast() {},
    sound() {},
    boost() {},
    track() {},
    sync() {},
  };
  return {
    a,
    host,
    open(id: Id) {
      const s = id === 'post' ? post : sites.find((s) => s.id === id)!;
      const f = buildField(s, host);
      function at(p: Vec, frames = 1) {
        a.position = world(s, ...p);
        for (let i = 0; i < frames; i++) f.update(0.04, 0, 0.5);
      }
      function act(p: Vec) {
        at(p);
        const spot = f.spots.find(
          (q) => q.prompt() && q.position.every((v, i) => Math.abs(v - a.position[i]) < 0.08),
        );
        assert.ok(spot, id + ' ' + p + ' ' + f.hint);
        spot.act();
      }
      return { f, act, at, s };
    },
  };
}
test('all roadside interactions collect once, unlock décor; no missing positions or NaN', () => {
  const { host } = fixture();
  for (const s of sites)
    for (let j = 0; j < 6; j++) {
      const site = { ...s, at: s.stops[j].at, dir: 0, stops: [] },
        f = new Field(site, host);
      stop(f, s, j);
      f.finish();
      host.slime.position = site.at;
      host.slime.grounded = true;
      if (j === 1 || j === 2) {
        f.spots[0].act();
        assert.equal(read(host.life, 'find/' + s.id + '/' + j), 0);
      }
      host.slime.grounded = j !== 1;
      if (j === 2) award(host.life, s.id);
      f.update(0.04, 1, -0.5);
      f.spots[0].act();
      f.spots[0].act();
      f.update(0.04, 0, 0.5);
      f.dispose();
    }
  for (let i = 0; i < 3; i++) {
    assert.equal(collection(host.life, i), 12);
    assert.ok(host.life.home?.unlocks.includes('post-decor-' + i));
  }
});
test('district draw budgets, replayable challenges, navigation and the final letter', () => {
  const { host, a, open } = fixture();
  for (const s of [...sites, post]) {
    const { f, at, act } = open(s.id);
    let draws = 0;
    f.root.traverse((o) => {
      if ((o as any).isMesh) {
        draws++;
        const mesh = o as any;
        mesh.geometry.computeBoundingSphere();
        assert.ok(Number.isFinite(mesh.geometry.boundingSphere.radius));
      }
    });
    assert.ok(draws <= 150, s.id + ' draws ' + draws);
    if (s.id === 'post') {
      assert.ok(unlocked(host.life));
      act([0, 0, -1]);
      at([0, 0, 0], 160);
      act([0, 6.6, -36]);
      act([-3, 6.6, -29]);
    } else act([0, 0, 0]);
    switch (s.id) {
      case 'kite':
        for (const x of [-1, 1]) {
          act([3 * x, 0, -1.6]);
          act([7 * x, 0, -5.4]);
        }
        a.grounded = false;
        a.umbrellaOpen = true;
        for (let i = 0; i < 3; i++) at([0, 4.35 + 1.1 * i, -9 - 4 * i]);
        a.grounded = true;
        a.umbrellaOpen = false;
        act([0, 0, -22]);
        break;
      case 'firefly':
        for (const p of [
          [-6, 0, -4],
          [0, 0, -11],
          [7, 0, -5],
          [7, 0, 5],
        ])
          at(p as Vec);
        break;
      case 'tea':
      case 'cook':
        for (const x of [
          [-6, -4],
          [-5, -11],
          [5, -11],
          [6, -4],
        ])
          act([x[0], 0, x[1] + 0.35]);
        break;
      case 'ball': {
        const ball = f.children.find((o) => o.root.position.y === 0.8 && o.root.position.z === -2)!;
        at([0, 0, 0]);
        for (let i = 0; i < 1000 && f.active; i++) {
          const p = ball.root.position,
            t = f.target!,
            angle = Math.atan2(t[0] - p.x, t[2] - p.z);
          at([p.x - 0.9 * Math.sin(angle), 0, p.z - 0.9 * Math.cos(angle)]);
        }
        break;
      }
      case 'ray':
        a.swimming = true;
        a.keys.add('KeyC');
        for (const [x, z] of [
          [0, -14],
          [-1, -20],
          [1, -26],
        ])
          at([x, -5.5, z], 50);
        a.keys.clear();
        a.swimming = false;
        act([-4, 0, -4]);
        act([0, 0, -6]);
        act([0, 0, -6]);
        for (let j = 0; j < 4; j++) act([4, 0, -3]);
        act([0, 0, -8]);
        break;
      case 'chess':
        for (let n = 0; n < 7; n++) {
          if (n) act([0, 0, 0]);
          for (const i of puzzle(n)) at(tile(i));
          a.launch(world(s, -6, 0.36, -4));
          act([0, 1, -15]);
          assert.ok(!f.active);
        }
        break;
      case 'bloom':
        act([0, 0, -10]);
        act([-6, 0, -5]);
        act([6, 0, -5]);
        break;
      case 'tide':
        at([0, 0.8, -5]);
        at([0, 0.7, -10]);
        a.swimming = true;
        a.keys.add('KeyC');
        at([0, -5.4, -17]);
        at([-2, -3.7, -24]);
        at([3, -5.6, -30]);
        at([4, -3.6, -19]);
        a.swimming = false;
        a.keys.clear();
        at([4, 0, -7]);
        break;
      case 'bell':
        for (const id of ['bell', 'dock', 'cook', 'flock'] as Id[]) open(id).act([-5, 0, 4]);
        for (let j = 0; j < 160 && f.active; j++) act([0, 0.32, -4.5]);
        break;
      case 'dock':
        for (let j = 0; j < 4; j++) {
          a.grounded = true;
          at([0, 0.92 + j * 0.85, -7 - 3.8 * j]);
        }
        at([0, -10.1, -36]);
        break;
      case 'flock':
        at([0, 0, 0]);
        const sheep = f.children.filter(
          (k) => Math.abs(k.root.position.y) < 0.15 && Math.abs(Math.abs(k.root.position.z) - 3) < 0.25,
        );
        assert.equal(sheep.length, 6);
        for (let j = 0; j < 3; j++)
          for (const k of sheep) {
            for (let i = 0; i < 300 && k.root.position.z > -10; i++) {
              const { x, z } = k.root.position,
                r = Math.hypot(x, z + 11);
              at([x + (x / r) * 1.85, 0, z + ((z + 11) / r) * 1.85]);
            }
          }
        break;
    }
    assert.ok(f.clear, s.id + ' ' + f.hint);
    f.dispose();
  }
});

test('retry, unloading, re-entry and the two shipyard routes', () => {
  const { open, host, a } = fixture();
  const grove = open('firefly');
  grove.act([0, 0, 0]);
  grove.f.elapsed = 60.1;
  grove.at([0, 0, 0]);
  assert.equal(grove.f.active, false);
  assert.equal(grove.f.clear, false);
  grove.act([0, 0, 0]);
  assert.ok(grove.f.active);
  assert.equal(grove.f.elapsed, 0);
  grove.f.dispose();
  const start = open('kite');
  start.act([0, 0, 0]);
  start.act([-3, 0, -1.6]);
  start.act([-7, 0, -5.4]);
  start.f.dispose();
  assert.equal(read(host.life, 'kiteStage'), 1);
  a.latest.shots = [];
  const resume = open('kite');
  resume.act([0, 0, 0]);
  resume.at([0, 0, 0]);
  assert.deepEqual(resume.f.target, [3, 0, -1.6]);
  resume.f.dispose();
  const dock = open('dock');
  dock.act([0, 0, 0]);
  dock.at([0, -10, -15]);
  assert.ok(!dock.f.active && !dock.f.clear);
  dock.act([0, 0, 0]);
  dock.act([3, 0, -3]);
  for (let j = 0; j < 4; j++) {
    a.grounded = true;
    dock.at([3, 1.055 + j * 1.14, -7 - j * 3.8]);
  }
  dock.at([0, -10.1, -36]);
  assert.ok(dock.f.clear);
  assert.equal(read(host.life, 'expert'), 1);
  assert.equal(host.life.coins, 8);
  dock.f.dispose();
});
test('reject damaged local and incoming best-run paths, keep real daily medals', () => {
  const initial = freshSave();
  initial.life.whaleRace = { time: 1, path: [[1, 2, NaN]] };
  const restored = migrateAndSanitizeSave(JSON.parse(JSON.stringify(initial))).data;
  assert.equal(restored.life.whaleRace, undefined);
  const merged = mergeSaveData(restored, initial);
  assert.equal(merged.life.whaleRace, undefined);
  const day = '2026-12-12';
  record(merged.life, daily(day), 15, 92, day);
  record(merged.life, daily(day), 20, 60, day);
  assert.equal(read(merged.life, 'daily/' + day), 3);
  assert.equal(merged.life.coins, 8);
});

test('balloon clears trees vertically, then travels and lands on the original pad', () => {
  const { host, open, a } = fixture();
  award(host.life, 'flock');
  const { act, f, s } = open('flock');
  act([12, 0, 5]);
  assert.ok(f.ride);
  for (let i = 0; i < 700; i++) {
    f.update(0.04, 0.25, 0.5);
    const [x, y, z] = local(s, a.position);
    if (y < 20) assert.ok(Math.hypot(x - 12, z - 5) < 0.01);
    if (i === 350) assert.ok(y > 33 && z < -18);
  }
  f.update(0.04, 0.25, 0.5);
  assert.ok(!f.ride);
  assert.deepEqual(a.position, world(s, 12, 0.2, 5));
  f.dispose();
});
