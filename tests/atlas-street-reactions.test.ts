import assert from 'node:assert/strict';
import test from 'node:test';
import type { SwingAreaEvent } from '../src/slime/combat';
import { StreetTraffic, trafficBox } from '../src/world-atlas/collision/traffic';
import { StreetReactions, escapePath, retreat, touches } from '../src/world-atlas/collision/reactions';

const hit: SwingAreaEvent = {
  element: 0,
  origin: [0, 0.25, 0],
  forward: [1, 0, 0],
  exec: 'Attack',
  shape: 'Cone',
  range: 2,
  radius: 0.4,
  isFinisher: false,
  comboIndex: 0,
};
const van = (x: number, z = 0, y = 0, yaw = 0) =>
  trafficBox(
    { name: 'v:bus', halfX: 4, halfZ: 1, bottom: 0, height: 2, offsetX: 0, offsetZ: 0 },
    { x, y, z, yaw },
    1,
  );
test('街道接触取实际车身边缘，支持方向、转角和楼层', () => {
  assert.ok(touches(van(5), hit));
  assert.ok(!touches(van(-6), hit));
  assert.ok(!touches(van(5, 0, 6), hit));
  assert.ok(!touches(van(5, 0, 0, Math.PI / 2), hit));
  assert.ok(touches(van(5), { ...hit, shape: 'Sphere', exec: 'AoE', radius: 1 }));
  assert.ok(!touches(van(5, 3), { ...hit, shape: 'Line' }));
  assert.ok(touches(van(5, 0, 0, Math.PI / 2), { ...hit, shape: 'Line', range: 5 }));
});
const ctx = { X: (x: number, z: number) => z, Z: (x: number, z: number) => -x, rot: Math.PI / 2 };
test('静态、动态、骑行者与独立道路网格同步消失，冷却恢复且不碰任务车', () => {
  const models: any = {};
  const state = new StreetReactions(ctx, models);
  const rider = { name: 'p:man', seed: 1.123 };
  const bike = { name: 'v:bike', seed: 0.1234, mover: { riders: [rider] } };
  const car = { name: 'v:road', seed: 0, mesh: {} };
  assert.ok(state.destroy(bike, 5));
  assert.ok(!state.destroy(bike, 5.1));
  assert.equal(models.overrides.get('p:man').get(Math.fround(rider.seed)), null);
  assert.ok(state.destroy(car, 5));
  assert.ok(models.disabledMeshes.has(car.mesh));
  assert.ok(!state.destroy({ name: 'v:metro', seed: 0.4 }, 5));
  state.tick(16.99);
  assert.equal(state.hidden.size, 2);
  state.tick(17);
  assert.equal(models.overrides.size, 0);
  assert.equal(models.disabledMeshes.size, 0);
  state.dispose();
  assert.equal(models.overrides, undefined);
});
test('逃跑绕开断崖、原路返回，跨区清理不会留下冻结姿态', () => {
  const p = { x: 1, y: 3, z: 0, yaw: 0 };
  const path = escapePath(p, [0, 3, 0], 0.5, (x) => (x > 4 ? 12 : 3));
  assert.ok(path.length > 3);
  assert.ok(path.every((v) => v.x <= 4 && v.y === 3));
  assert.equal(Math.floor(retreat(path, 0.1).action / 16), 2);
  assert.equal(retreat(path, 8).x, 1);
  const models: any = {},
    s = new StreetReactions(ctx, models),
    person = { name: 'p:man', seed: 0.5, mover: {} as any };
  s.flee(person, p, [0, 3, 0], 1, () => 3);
  s.tick(1.4);
  const pos = s.running.get(person)!.pose;
  assert.ok(pos.x > 2);
  assert.equal(models.overrides.get(person.name).get(0.5).z, -pos.x);
  s.tick(9);
  assert.equal(person.mover.streetHold, undefined);
  assert.equal(s.running.size, 0);
  s.flee(person, p, [0, 3, 0], 10, () => 3);
  s.dispose();
  assert.equal(person.mover.streetHold, undefined);
});

test('隔墙不误伤，同一辆车连续命中只爆炸一次，恢复后可再次触发', () => {
  const area = { ...ctx, group: { children: [] } };
  const actor = (name: string, x: number) => ({
    name, ctx: area, seed: x / 10, scale: 1, type: 2,
    pose: (_time: number, p: object) => Object.assign(p, { x, y: 0, z: 0, yaw: 0 }),
  });
  const bounds = { min: { x: -1, y: 0, z: -0.5 }, max: { x: 1, y: 2, z: 0.5 } };
  const life = {
    movers: [actor('v:car', 2), actor('p:man', 8), actor('v:metro', 1)],
    levels: () => [{ geometry: { boundingBox: bounds } }],
    pedestrians: { footing: () => 0 },
  };
  const world = { life, sets: new Map(), models: {}, ctx: [area] };
  const t = new StreetTraffic({ stage: { world }, r: { i: 0, n: 2 } } as any);
  let bursts = 0;
  const attack = (time: number, wall = false) => t.strike(time, hit, () => wall, () => bursts++);
  attack(0, true);
  assert.equal(bursts, 0);
  assert.equal(t.reactions.running.size, 0);
  attack(1);
  attack(1.1);
  assert.equal(bursts, 1);
  assert.equal(t.reactions.running.size, 1);
  assert.deepEqual(t.near(1.2, hit.origin).map(b => b.name), ['v:metro']);
  assert.ok(t.near(13, hit.origin).some(b => b.name === 'v:car'));
  attack(13.1);
  assert.equal(bursts, 2);
  t.reactions.dispose();
});

