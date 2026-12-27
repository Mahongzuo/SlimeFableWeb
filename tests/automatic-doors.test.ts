import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { AutomaticDoor } from '../src/home/houses/automatic-doors';
import { houseVisual } from '../src/home/houses/visual';
import { getFloor } from '../src/home/houses/floor-plan';
import {
  houseDefault,
  layout,
  houseBoxes,
  price,
  quote,
  sampleDesign,
  readHouse,
  houseId,
  type Opening,
} from '../src/home/houses/design';
import { createWorld } from '../src/slime/world';
import { exportYard, readYard } from '../src/home/studio/yard-kit';

function door(style = 0, face = 0, width = 1.6) {
  const entry: Opening = {
    kind: 'opening',
    x: 0,
    z: 0,
    y: 0,
    level: 0,
    h: 2.35,
    w: face % 2 ? 0.16 : width,
    d: face % 2 ? width : 0.16,
    face,
    door: true,
  };
  const poses: T.Matrix4[] = [];
  const controller = new AutomaticDoor(entry, style, 0x492e1d, 0, poses, []);
  return { poses, controller };
}
const position = (m: T.Matrix4) => new T.Vector3().setFromMatrixPosition(m);
const far = new T.Vector3(0, 0, 5);
test('hinges move away from either approach on all four faces, hold, reverse and settle exactly', () => {
  for (let face = 0; face < 4; face++)
    for (const side of [-1, 1]) {
      const { poses, controller: d } = door(0, face);
      const closed = poses.map((m) => m.clone());
      const axis = face % 2 ? 'x' : 'z';
      const actor = new T.Vector3();
      actor[axis] = side * 1.98;
      d.update(0.1, actor);
      assert.ok(d.openness > 0 && d.openness < 1);
      d.update(0.2, actor);
      assert.equal(d.openness, 1);
      assert.ok(position(poses[0])[axis] * side < -0.25);
      const open = poses.map((m) => m.clone());
      actor[axis] = -side * 0.13;
      for (let i = 0; i < 150; i++) d.update(0.04, actor);
      assert.deepEqual(poses, open);
      d.update(0.7, far);
      assert.equal(d.openness, 1);
      for (let i = 0; i < 10; i++) d.update(0.04, far);
      assert.ok(d.openness > 0 && d.openness < 1);
      d.update(0.016, actor);
      assert.deepEqual(poses, open);
      for (let i = 0; i < 50; i++) d.update(0.04, far);
      assert.ok(poses.every((m, i) => m.equals(closed[i])));
      d.update(0.01, new T.Vector3());
      assert.equal(d.openness, 1);
      d.update(0);
      assert.equal(d.openness, 0);
    }
});
test('wall pockets conceal panels without crossing narrow piers or adjacent windows', () => {
  for (const width of [0.35, 1.3, 2.5, 8]) {
    const { poses, controller: d } = door(3, 0, width);
    const start = poses.map((m) => m.clone());
    for (let i = 0; i < 9; i++) {
      d.update(0.035, new T.Vector3(0, 0, 1.95));
      for (const m of poses) {
        assert.ok(m.elements.every(Number.isFinite));
        assert.ok(Math.abs(m.elements[12]) + Math.abs(m.elements[0]) / 2 < width / 2);
      }
    }
    assert.equal(d.openness, 1);
    assert.ok(poses.every((m) => m.determinant() === 0));
    for (let i = 0; i < 45; i++) d.update(0.04, far);
    assert.deepEqual(poses, start);
  }
});
test('legacy plans and all 36 templates gain only real doors without changing paid costs, plans, or colliders', () => {
  for (let i = 0; i < 36; i++) {
    const d = sampleDesign(Math.floor(i / 6), i % 6);
    const h = readHouse({ design: d, items: [] })!;
    const old = structuredClone(h);
    const instance = {
      id: 'old',
      itemId: houseId,
      house: h,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0.29,
      scale: 1,
      paidShells: 22,
    };
    const boxes = houseBoxes(instance),
      before = price(h),
      m = houseVisual(h);
    const openings = layout(d).holes.filter((t) => t.door && !t.arch);
    assert.deepEqual(
      m.doors.map((t) => t.opening),
      openings
    );
    assert.ok(openings.length > 0);
    for (const door of m.doors) {
      const p = door.opening;
      door.update(0.016, new T.Vector3(p.x, p.y, p.z));
      assert.equal(door.openness, 1);
      assert.equal(door.sliding, d.window === 3);
    }
    assert.deepEqual(h, old);
    assert.equal(price(h), before);
    assert.equal(quote(h, false, old, 22), 22);
    assert.deepEqual(houseBoxes(instance), boxes);
    assert.deepEqual(readYard(exportYard([instance], [], 0, 0)).props[0].house, h);
    m.dispose();
  }
});
test('custom doors, balcony and visitor proximity are local to the rotated house and the correct floor', () => {
  const data = {
    design: { ...houseDefault(), floors: 2, balcony: true, partition: 0, porch: false },
    items: [],
  };
  const f = getFloor(data, 0);
  f.walls.push({
    id: 'test',
    axis: 'z',
    lo: -3,
    hi: 3,
    at: -1.7,
    cuts: [
      { kind: 'door', at: -1, size: 1.4 },
      { kind: 'arch', at: 1, size: 1.4 },
    ],
  });
  const m = houseVisual(data),
    g = m.group,
    cam = new T.Vector3(0, 8, 14);
  g.rotation.set(0.44, 1.26, -0.63);
  g.position.set(22, 2, -14);
  const local = (x: number, y: number, z: number) => g.localToWorld(new T.Vector3(x, y, z));
  const inner = m.doors.find((t) => !t.opening.exterior)!;
  assert.equal(m.doors.filter((t) => !t.opening.exterior).length, 1);
  const top = m.doors.find((t) => t.opening.level === 1)!;
  const ground = m.doors.find((t) => t.opening.level === 0 && t.opening.exterior)!;
  const p = top.opening;
  g.userData.playHouse(cam, local(p.x, p.y, p.z).toArray(), 0.016, local(-1.7, 0.23, -1));
  assert.equal(inner.openness, 1);
  assert.equal(top.openness, 1);
  assert.equal(ground.openness, 0);
  g.userData.showHouse(cam, undefined, 0);
  assert.ok(m.doors.every((d) => d.openness === 0));
  m.dispose();
});
test('closed wood and pocket panels cover the visible gap, open panels clear it, and the walker always fits', () => {
  for (const style of [0, 1, 2, 3, 4, 5]) {
    const data = { design: { ...houseDefault(style), partition: 0, porch: false }, items: [] };
    const m = houseVisual(data),
      g = m.group;
    const p = m.doors[0].opening;
    const world = createWorld({
      boxes: houseBoxes({ id: 'door', itemId: houseId, house: data, x: 0, y: 0, z: 0, yaw: 0, scale: 1 }),
      surfaces: [],
    });
    g.updateMatrixWorld(true);
    const hits = () =>
      new T.Raycaster(
        new T.Vector3(p.x + 0.28, p.y + 0.61, p.z + 0.22),
        new T.Vector3(0, 0, -1),
        0,
        0.44
      ).intersectObjects(g.children.filter((t) => t.visible)).length;
    assert.ok(hits() > 0);
    assert.ok(!world.wall([p.x, p.y, p.z], 0.34));
    g.userData.playHouse(new T.Vector3(0, 2, 12), [p.x, p.y, p.z + 0.27], 0.016);
    assert.equal(hits(), 0);
    assert.ok(!world.wall([p.x, p.y, p.z], 0.34));
    g.userData.showHouse(new T.Vector3(0, 2, 12));
    assert.ok(hits() > 0);
    m.dispose();
  }
});
