import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { freshSave, mergeSaveData, migrateAndSanitizeSave } from '../src/game/save-codec';
import { createWorld } from '../src/slime/world';
import { roster, slidePosition, outing } from '../src/home/islands/glass/holiday/people';
import { palace, glassMaps, localPoint } from '../src/home/islands/glass/sites';
import { GlassIsland } from '../src/home/islands/glass/island';
import { promenades } from '../src/home/islands/glass/stroll';
import { daily } from '../src/home/islands/glass/holiday/games';
import { read, note, stamp, reward, validTrace, count } from '../src/home/islands/glass/holiday/diary';
import { poolPath } from '../src/home/islands/glass/holiday/scenes';
test('holiday saves combine unique receipts, badges and best routes in either order', () => {
  const a = freshSave(),
    b = freshSave();
  for (let i = 0; i < 12; i++) {
    if (i % 2 || i === 2) reward(a.life, i);
    if (!(i % 2) || i === 3) reward(b.life, i);
    stamp(a.life, i);
    stamp(b.life, i + 12);
  }
  a.life.glassRelay = { 0: { ms: 2500, path: [[0, 0, 0]] } };
  b.life.glassRelay = { 0: { ms: 2000, path: [[1, 1, 1]] } };
  assert.ok(!validTrace({ ms: 1, path: [[Infinity, 2, 3]] }));
  note(a.life, 'step/4', 3);
  note(b.life, 'step/4', 4);
  for (const [u, v] of [
    [a, b],
    [b, a],
  ]) {
    const data = mergeSaveData(mergeSaveData(u, v), v);
    const { life } = migrateAndSanitizeSave(JSON.parse(JSON.stringify(data))).data;
    assert.equal(life.coins, 120);
    assert.equal(life.glassRelay?.[0].ms, 2000);
    assert.equal(read(life, 'step/4'), 4);
    assert.equal(read(life, 'badge'), 1);
    for (const n of [0, 1]) {
      assert.equal(count(life, n), 12);
      assert.ok(life.home?.unlocks.includes('holiday-' + n));
    }
    for (let i = 0; i < 12; i++) assert.equal(reward(life, i), 0);
  }
});
test('daily trio, slide end and seven distinct water stops', () => {
  for (let d = 1; d <= 31; d++) {
    const day = '2026-12-' + d;
    assert.deepEqual(daily(day), daily(day));
    assert.equal(new Set(daily(day)).size, 3);
  }
  const p: [number, number, number] = [0, 0, 0];
  slidePosition(33, p);
  assert.equal(p[0], -44);
  assert.ok(p[2] >= 6.9);
  assert.equal(new Set([...poolPath.slice(0, 6), poolPath[8]].map((p) => p[0])).size, 7);
});
for (const map of glassMaps)
  test(map.id + ' holiday lanes and population', () => {
    const garden = map.id === palace,
      lanes = roster(garden, promenades(map.id));
    assert.equal(lanes.length + (garden ? 3 : 0), garden ? 36 : 32);
    const island = new GlassIsland(map, new T.Scene(), undefined);
    island.update(...(map.center as [number, number]));
    const surfaces = [],
      fluids = [];
    island.extend(surfaces, fluids);
    const world = createWorld({ boxes: island.boxes, surfaces, fluids }),
      errors = [];
    for (const [index, [x, y, z, u, v]] of lanes.entries()) {
      if (!garden && index >= 23) continue;
      if (garden ? index < 3 : index >= 14 && index <= 16) {
        const path = outing(garden, index, lanes[index]);
        for (let k = 1; k < path.length; k++) {
          const start = path[k - 1],
            end = path[k];
          for (let j = 0; j <= 100; j++) {
            const [a, h, c] = localPoint(map.id, ...(start.map((x, i) => x + ((end[i] - x) * j) / 100) as Vec));
            const top = world.support(a, c);
            const box = island.boxes.find(
              (q) =>
                q.max[1] > h + 0.25 &&
                q.min[1] < h + 1.8 &&
                a > q.min[0] - 0.25 &&
                a < q.max[0] + 0.25 &&
                c > q.min[2] - 0.25 &&
                c < q.max[2] + 0.25,
            );
            if (box || Math.abs(top - h) > 0.27) {
              errors.push({ index, k, j, box, top, h });
              break;
            }
          }
        }
      }
      for (let j = 0; j <= 100; j++) {
        const [a, h, c] = localPoint(map.id, x + ((u - x) * j) / 100, y, z + ((v - z) * j) / 100);
        const top = world.support(a, c);
        const box = island.boxes.find(
          (q) =>
            q.max[1] > h + 0.09 &&
            q.min[1] < h + 1.95 &&
            a > q.min[0] - 0.37 &&
            a < q.max[0] + 0.37 &&
            c > q.min[2] - 0.37 &&
            c < q.max[2] + 0.37,
        );
        if (box || Math.abs(top - h) > 0.045) {
          errors.push({ index, j, box, top, h });
          break;
        }
      }
    }
    island.clear();
    assert.deepEqual(errors, []);
  });

import { Visit } from '../src/home/islands/glass/holiday/visit';
import { Build } from '../src/home/islands/glass/build';
import { cliff } from '../src/home/islands/glass/sites';
import { fir, den, gust, route, flowers, pad, mirrors, lamp } from '../src/home/islands/glass/holiday/scenes';
import { paid, party, stations } from '../src/home/islands/glass/holiday/diary';
import type { Vec } from '../src/slime/types';

function setup(n: number) {
  const b = new Build(n ? cliff : palace);
  const camera = new T.PerspectiveCamera(58, 1, 0.1, 100);
  Object.assign(b, { ctx: { camera, U: { uGrassDensity: { value: 1 } } } });
  const actor: any = {
    velocity: [0, 0, 0],
    generation: 1,
    position: [0, 0, 0],
    launch: (center: Vec) => (actor.latest = { generation: 1, shots: [{ center, phase: 'active' }] }),
  };
  const life = freshSave().life;
  const h = new Visit(
    b,
    life,
    actor,
    () => {},
    () => {},
    () => {},
  );
  const step = (p: Vec, dt = 0.04) => {
    actor.position = localPoint(b.id, ...p);
    h.update(dt, { daylight: 1, east: 0 }, true);
  };
  const tap = (p: Vec) => {
    step(p);
    assert.ok(h.spots.length, h.active + ' ' + h.hint + ' at ' + p);
    h.spots[0].act();
  };
  const watch = (i: number) => {
    const u = h.wild.list[i];
    for (let k = 0; k < 530; k++) {
      const [x, y, z] = u.p;
      const p: Vec = [x, y + 0.92, z + 3.64];
      camera.position.fromArray(localPoint(b.id, ...p));
      camera.lookAt(...localPoint(b.id, x, y + 0.15, z));
      camera.updateMatrixWorld();
      step(p);
      if (read(life, 'memory/' + (n * 12 + i)) && u.rare && u.score) return;
    }
    assert.fail('watch ' + u.n);
  };
  return { actor, life, h, step, tap, watch };
}
for (const n of [0, 1])
  test('holiday ' + n + ' stories, rare behaviour, rescue, games and replay', () => {
    const { h, step, tap, life, actor, watch } = setup(n);
    for (let i = 0; i < 8; i++) watch(i);
    const [a, b, c] = h.s.residents;
    tap(a);
    for (const p of n ? gust : flowers) tap(p);
    tap(a);
    assert.ok(paid(life, n * 3));
    tap(b);
    if (!n) {
      actor.velocity[1] = 4;
      step(fir);
      actor.velocity[1] = 0;
      step(den);
      assert.equal(read(life, 'step/1'), 2);
      actor.spread = 0.6;
      step(den);
      actor.spread = 0;
    } else {
      for (const p of route) for (let i = 0; i < 80; i++) step(p);
    }
    tap(b);
    assert.ok(paid(life, n * 3 + 1));
    tap(c);
    if (n) {
      for (const p of mirrors) tap(p);
      tap(lamp);
      assert.ok(h.clone(pad));
      tap(lamp);
    } else tap(c);
    assert.ok(paid(life, n * 3 + 2));
    tap(party[n]);
    assert.equal(count(life, n), 12);
    const start = 6 + 3 * n;
    tap(stations[start]);
    step(stations[start], 241);
    assert.equal(h.active, -1);
    tap(stations[start]);
    if (n) {
      actor.swimming = true;
      for (const p of poolPath) step(p);
      assert.ok(validTrace(life.glassRelay?.[0]));
    } else for (const p of [b, c, a, b, c, a]) tap(p);
    assert.ok(paid(life, start));
    tap(stations[start + 1]);
    if (n) {
      for (let i = 0; i < 5000 && h.active === 10; i++) {
        const v = h.art.balls[0].position;
        step([v.x, 3.55, Math.max(9.4, v.z)], 0.03);
        h.spots[0]?.act();
      }
    } else {
      for (const x of [-0.04, 0.04, -0.07, 0.07]) {
        if (h.active < 0) break;
        step([-78 + x, 2.4, 17]);
        for (let i = 0; i < 180 && h.active === 7; i++) step([-78, 2.4, 19]);
      }
    }
    assert.ok(paid(life, start + 1), h.hint);
    tap(stations[start + 2]);
    for (let i = 0; i < 3; i++) {
      watch(n ? h.games.fish[i] - 8 : 4);
      for (let k = 0; k < 28; k++) step(h.p);
      if (n) watch(h.games.fish[i] - 8);
      h.spots[0].act();
    }
    assert.ok(paid(life, start + 2), h.hint);
    h.wild.startFollow();
    step([0, 2.4, 0]);
    assert.equal(h.wild.follow, 0);
  });
