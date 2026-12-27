import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3, Ray } from 'three';
import {
  houseDefault,
  houseId,
  layout,
  reconcile,
  lift,
  validFoundation,
  readHouse,
  type HouseData,
} from '../src/home/houses/design';
import { changeFacade, pickFacade, wallError } from '../src/home/houses/scene-edit';
import { themeAt } from '../src/home/houses/room-recipes';
import { showcase } from '../src/home/houses/examples';
import { furnishings } from '../src/home/houses/furniture';
import { exportYard, readYard, scatter, transformPoint } from '../src/home/studio/yard-kit';

test('六风格旋转外墙拾取与楼层隔离，不能擦掉入口', () => {
  for (let i = 0; i < 6; i++) {
    const home: HouseData = { design: { ...houseDefault(i), floors: 2, partition: 0 }, items: [] },
      plan = layout(home.design);
    const matrix = new Matrix4().makeRotationY(0.83).setPosition(4, 2, -12);
    const ray = new Ray(new Vector3(0, 1, 10), new Vector3(0, 0, -1)).applyMatrix4(matrix);
    const hit = pickFacade(ray, matrix, plan, 0, 3.2)!;
    assert.equal(hit.edge.face, 0);
    assert.equal(wallError(hit, 'window'), 'door');
    assert.equal(changeFacade(home, hit, 'fill'), undefined);
    assert.equal(pickFacade(ray, matrix, plan, 1, 3.2), undefined);
    const edge = plan.edges.find((e) => !e.inside && e.level === 0 && e.face === 1)!;
    const win = edge.cuts[0],
      at = win.at;
    const next = changeFacade(home, { edge, at }, 'fill')!;
    assert.ok(next);
    assert.equal(layout(next.design).holes.length, plan.holes.length - 1);
    assert.equal(readHouse(next)?.recovery, undefined);
    assert.equal(home.design.draft, undefined);
    const edited = layout(next.design).edges.find((e) => e.id === edge.id)!;
    assert.ok(changeFacade(next, { edge: edited, at }, 'window'));
  }
});
test('茶室隔墙与楼层，家具收纳后不再匹配', () => {
  const h = showcase(0),
    tea = h.items.find((t) => t.kind === 'table')!;
  assert.equal(themeAt(h, tea), 'tea');
  const seat = h.items.find((t) => t.kind === 'cushions')!;
  seat.z = 2;
  assert.equal(themeAt(h, tea), '');
  seat.z = tea.z;
  seat.floor = 1;
  assert.equal(themeAt(h, tea), '');
  seat.floor = 0;
  seat.stored = true;
  assert.equal(themeAt(h, tea), '');
});
test('支撑物移动与蓝图重映射，删除后收纳', () => {
  assert.ok(Object.keys(furnishings).length >= 36);
  const table = { kind: 'dining', id: 'a', floor: 0, x: 1, z: 0, turn: 0, stored: false };
  const cup = { ...table, kind: 'teaCup', id: 'b', support: table.id };
  const house = { design: { ...houseDefault(), partition: 0 }, items: [cup, table] };
  table.x = 1.4;
  table.turn = 1;
  reconcile(house);
  assert.equal(cup.x, table.x);
  assert.equal(cup.turn, 1);
  assert.equal(lift(house.items, cup), 0.83);
  const raw = exportYard(
    [{ house, itemId: houseId, x: 9, y: 0, z: 2, yaw: 0, scale: 1, id: 'owner', paidShells: 9999 }],
    [],
    9,
    2
  );
  assert.ok(!raw.includes('paidShells') && !raw.includes('owner'));
  const p = readYard(raw).props[0];
  assert.equal(p.house?.items[0].support, p.house?.items[1].id);
  assert.equal(p.paidShells, undefined);
  table.stored = true;
  reconcile(house);
  assert.ok(cup.stored);
});
test('可复现的种植距离、数量上限与导入边界', () => {
  const points = Array.from({ length: 200 }, (_, i): [number, number] => [i, 0]);
  const items = scatter(points, 2, 13);
  assert.deepEqual(items, scatter(points, 2, 13));
  assert.equal(items.length, 48);
  assert.ok(items.every((p, i) => !i || p.x - items[i - 1].x >= 2));
  assert.deepEqual(transformPoint([1, 0], 10, 2, Math.PI / 2), [10, 1]);
  for (const bad of [
    '{}',
    '{"v":1,"items":[],"paths":[]}',
    '{"v":1,"items":[{"x":1e999}],"paths":[]}',
    ' '.repeat(160001),
  ])
    assert.throws(() => readYard(bad));
});
test('缓坡外沿、分级台阶与平地旧档', () => {
  const d = { ...houseDefault(), slope: true };
  assert.ok(validFoundation(-0.4, d.depth / 2 + 1.45, d));
  assert.ok(!validFoundation(-0.7, 0, d));
  assert.ok(!validFoundation(0, d.depth / 2 + 1.45, d));
  assert.ok(!validFoundation(-0.4, 0, houseDefault()));
  const deck = layout(d)
    .parts.filter((p) => p.kind === 'deck')
    .sort((a, b) => a.z - b.z);
  assert.equal(deck.length, 3);
  for (let i = 1; i < 3; i++) {
    const a = deck[i - 1],
      b = deck[i];
    assert.ok(Math.abs(a.z + a.d / 2 - b.z + b.d / 2) < 1e-6);
    assert.ok(Math.abs(a.y + a.h - b.y - b.h - 0.22) < 1e-6);
  }
});

import { sampleDesign, price, quote } from '../src/home/houses/design';
test('旧版六风格 36 样板逐套回读，造价、入口和实付保持不变', () => {
  for (let style = 0; style < 6; style++)
    for (let i = 0; i < 6; i++) {
      const home: HouseData = { design: sampleDesign(style, i), items: [] };
      const saved = readHouse(JSON.parse(JSON.stringify(home)))!;
      assert.ok(saved);
      assert.equal(saved.recovery, undefined);
      assert.equal(price(saved), price(home));
      assert.deepEqual(layout(saved.design).holes, layout(home.design).holes);
      assert.equal(quote(saved, false, home, 31), 31);
      assert.equal(quote(saved, true, home, 31), 31);
      assert.equal(quote(saved, false), price(home));
      assert.equal(quote(saved, true), 0);
      assert.ok(!saved.design.garden && !saved.design.slope);
    }
});
test('庭院蓝图拒绝恶意字段、非有限数、未知家具及越界楼层', () => {
  const base = {
    v: 1,
    items: [{ itemId: houseId, x: 0, z: 2, yaw: 0, scale: 1, house: showcase(0) }],
    paths: [],
  };
  const raw = JSON.stringify(base);
  assert.equal(readYard(raw).props.length, 1);
  assert.throws(() => readYard(raw.replace('"v":1', '"v":1,"constructor":{}')));
  assert.throws(() => readYard(raw.replace('"x":0', '"x":1e999')));
  assert.throws(() => readYard(raw.replace('"floor":0', '"floor":-1')));
  assert.throws(() => readYard(raw.replace('"table"', '"unknown-object"')));
});
test('旋转屋身后，连续 22 次试放不改草稿，落位只改一扇窗', () => {
  const home = { design: houseDefault(2), items: [] },
    edge = layout(home.design).edges.find((e) => e.level === 0 && e.face === 1 && !e.inside)!;
  const c = edge.cuts[0],
    copy = structuredClone(home);
  for (let i = 0; i < 22; i++) wallError({ edge, at: c.at + i * 0.01 }, 'window', c);
  assert.deepEqual(home, copy);
  const moved = changeFacade(home, { edge, at: c.at + 0.05 }, 'window', c)!;
  assert.ok(moved);
  assert.deepEqual(home, copy);
  const end = layout(readHouse(moved)!.design).edges.find((e) => e.id === edge.id)!;
  assert.equal(end.cuts.length, edge.cuts.length);
  assert.ok(end.cuts.some((a) => a.at === c.at + 0.05));
});

import { sillAnchor, type Furniture, physical } from '../src/home/houses/design';
test('窗台跟随真实窗洞高度，窗洞封闭时花盆自动收纳', () => {
  for (const style of [0, 3]) {
    const home: HouseData = { design: { ...houseDefault(style), partition: 0, window: style }, items: [] };
    const plan = layout(home.design),
      hole = plan.holes.find((p) => !p.door && p.face === 1 && p.exterior)!;
    const f: Furniture = { kind: 'bonsai', floor: 0, x: hole.x, z: hole.z, turn: 0, stored: false };
    const anchor = sillAnchor(plan, f, 0.9)!;
    assert.ok(anchor);
    Object.assign(f, { turn: anchor.turn, x: anchor.x, z: anchor.z, sill: true });
    home.items.push(f);
    reconcile(home);
    assert.equal(f.stored, false);
    assert.equal(physical(home).find((p) => p.kind === 'furniture')?.y, hole.y);
    const edge = plan.edges.find((a) => a.face === 1 && !a.inside)!;
    const next = changeFacade(home, { edge, at: hole.z }, 'fill')!;
    reconcile(next);
    assert.equal(next.items[0].stored, true);
  }
});
test('坡地基门前三段共边且没有覆盖面积，旋转后高度连续', () => {
  const d = { ...houseDefault(), porch: true, shape: 0, slope: true };
  const steps = layout(d)
    .parts.filter((p) => p.level === 0 && p.kind === 'deck')
    .sort((p, q) => p.z - q.z);
  assert.equal(steps.length, 3);
  for (let i = 1; i < steps.length; i++) {
    const a = steps[i - 1],
      b = steps[i],
      yaw = new Matrix4().makeRotationY(1.2);
    const left = new Vector3(a.x, 0, a.z + a.d / 2).applyMatrix4(yaw),
      right = new Vector3(b.x, 0, b.z - b.d / 2).applyMatrix4(yaw);
    assert.ok(left.distanceTo(right) < 1e-6);
    assert.ok(Math.abs(a.y + a.h - (b.y + b.h) - 0.22) < 1e-6);
  }
});

test('蓝图不接受循环挂接或导入时变成悬空的物件', () => {
  const f = { kind: 'teaCup', x: 1, z: 1, turn: 0, floor: 0, stored: false };
  const house = {
    design: houseDefault(),
    items: [
      { ...f, parent: 1 },
      { ...f, parent: 0 },
    ],
  };
  const bundle = { v: 1, items: [{ itemId: houseId, house, x: 2, z: 3, yaw: 0, scale: 1 }], paths: [] };
  assert.throws(() => readYard(JSON.stringify(bundle)));
  house.items[1] = { ...f, kind: 'dining', stored: true, parent: 0 };
  assert.throws(() => readYard(JSON.stringify(bundle)));
});
test('几何试验，八角亭与圆塔不能套用矩形的开口和屋顶', () => {
  for (const edges of [8, 32]) {
    const radius = 3,
      apothem = radius * Math.cos(Math.PI / edges);
    const points = Array.from(
      { length: edges },
      (_, i) =>
        new Vector3(
          radius * Math.cos((i * 2 * Math.PI) / edges),
          0,
          radius * Math.sin((i * 2 * Math.PI) / edges)
        )
    );
    const normals = points.map((v, i) => v.clone().lerp(points[(i + 1) % edges], 0.5));
    assert.ok(normals.every((n) => Math.abs(n.length() - apothem) < 1e-6));
    assert.ok(normals.some((n) => Math.min(Math.abs(n.x), Math.abs(n.z)) > 0.1));
    // A rectangular eave would protrude through the bevels, and a narrow
    // segment on the 32-sided shell cannot carry a standard window.
    assert.ok(Math.hypot(radius, radius) > radius);
    if (edges === 32) assert.ok(points[0].distanceTo(points[1]) < 0.95);
  }
});
test('几何试验，交叠坡屋面裁切线必须平分两片屋面的高度', () => {
  // Main ridge runs along X, the dormer along Z. These profiles cannot use
  // the rectangular flat cap shared by the current house templates.
  const main = (z: number) => 3.5 - 0.65 * z;
  const dormer = (x: number) => 2.8 - 0.8 * Math.abs(x);
  for (const x of [-1, -0.5, 0, 0.5, 1]) {
    const seam = (3.5 - dormer(x)) / 0.65;
    assert.ok(Math.abs(main(seam) - dormer(x)) < 1e-6);
    assert.ok(main(seam - 0.01) > dormer(x) && main(seam + 0.01) < dormer(x));
  }
});
