import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { prepareGround, underRoof } from '../src/world/snow/receivers';
import {
  houseBoxes,
  houseId,
  houseDefault,
  layout,
  sampleDesign,
  type HouseData,
} from '../src/home/houses/design';
import { houseVisual } from '../src/home/houses/visual';
import { houseCamera } from '../src/home/houses/interior-camera';

const home = (): HouseData => ({
  design: { ...houseDefault(0), width: 12, depth: 10, height: 3.2, floors: 2, porch: false, partition: 0 },
  items: [],
});
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

test('walking, climbing, and turning never apply the workshop slice', () => {
  for (const design of [
    home().design,
    sampleDesign(0, 5),
    ...([1, 2] as const).map((round) => ({ ...home().design, round, roof: 7, radius: 2.4 })),
  ]) {
    const model = houseVisual({ design, items: [] });
    const g = model.group,
      cam = v(2, 7, 15);
    const visible = () => g.children.map((c) => c.visible);
    g.userData.playHouse(cam, [0, 0, 12], 0.02);
    const full = visible();
    g.userData.showHouse(cam, undefined, 0);
    assert.ok(visible().filter(Boolean).length < full.filter(Boolean).length);
    for (let i = 0; i < design.floors; i++) {
      for (const x of [-1, 3.6]) {
        g.userData.playHouse(cam.negate(), [x, 0.23 + i * design.height, 0], 0.02);
        assert.deepEqual(visible(), full);
      }
    }
    model.dispose();
  }
});
test('solid walls, glazing and ceilings limit the eye on both storeys, recovery is gradual', () => {
  const data = home(),
    plan = layout(data.design);
  for (const y of [0.23, 3.43]) {
    const follow = houseCamera(data, plan, []);
    const foot = v(2, y, 1),
      eye = v(2, y + 7, 1);
    assert.ok(follow(eye, foot, 0.016));
    assert.ok(eye.y > y + 2.7 && eye.y < y + 3.06);
    eye.set(10, y + 1, 1);
    follow(eye, foot, 1);
    assert.ok(eye.x < 5.84 && eye.x > 5);
    eye.set(-3, y + 1, 1);
    follow(eye, foot, 0.016);
    assert.ok(eye.x > -3 && eye.x < 0);
    const clear = v(-3, y + 1, 1);
    assert.equal(follow(clear, foot, 1), false);
    assert.deepEqual(clear.toArray(), [-3, y + 1, 1]);
  }
  const window = plan.holes.find((t) => !t.door && t.face === 0)!;
  const y = window.y + window.h / 2;
  const eye = v(window.x, y, 9);
  assert.ok(houseCamera(data, plan, [])(eye, v(window.x, y - 0.42, 4), 0.016));
  assert.ok(eye.z < 4.84);
});
test('a rotated surface allows the camera through an open entrance then draws it inside before closure', () => {
  const model = houseVisual(home()),
    g = model.group,
    view = new T.PerspectiveCamera();
  g.rotation.set(0.4, 1.36, 0.15);
  g.position.set(14, 23, -30);
  const run = (z: number) => {
    view.position.copy(g.localToWorld(v(0, 1.1, 7)));
    const foot = g.localToWorld(v(0, 0.23, z));
    g.userData.playHouse(view.position, foot.toArray(), 0.3, undefined, view);
    return g.worldToLocal(view.position.clone()).z;
  };
  assert.ok(run(4.75) > 6);
  assert.ok(run(2.25) < 4.84);
  assert.equal(model.doors[0].openness, 1);
  for (let i = 0; i < 6; i++) assert.ok(run(2.25) < 4.84);
  assert.equal(model.doors[0].openness, 0);
  model.dispose();
});
test('curved walls stop a full sweep of oblique rays from the tower centre', () => {
  const data = home();
  Object.assign(data.design, { round: 2, radius: 2.4, roof: 7 });
  const plan = layout(data.design),
    x = plan.wing!.x;
  for (let i = -15; i <= 15; i++) {
    const angle = i * 0.135;
    const eye = v(x + 6 * Math.cos(angle), 1.4, 6 * Math.sin(angle));
    assert.ok(houseCamera(data, plan, [])(eye, v(x, 0.23, 0), 0.016));
    const length = Math.hypot(eye.x - x, eye.z);
    assert.ok(length < 2.25 && length > 1.85, String(length));
  }
});

test('a close wall lifts the eye clear of the slime without crossing the wall', () => {
  const data = home(),
    follow = houseCamera(data, layout(data.design), []);
  const eye = v(9, 1.6, 0);
  assert.ok(follow(eye, v(5.48, 0.23, 0), 0.016));
  assert.ok(eye.x < 5.84 && eye.y > 1.65 && eye.y < 3);
});
test('the top storey stays sheltered even when there is deep snow outside', () => {
  const boxes = houseBoxes({
    id: 'snow-house',
    itemId: houseId,
    house: home(),
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    scale: 1,
  });
  const view = prepareGround({ boxes, surfaces: [] });
  assert.ok(underRoof(view, 3, 0, 3.43));
  assert.equal(underRoof(view, 7, 0, 0), false);
});

test('the landing looks through the real stairwell while the adjacent slab blocks the eye', () => {
  const data = home(),
    plan = layout(data.design);
  const landing = plan.parts.filter((t) => t.kind === 'step').sort((a, b) => b.w * b.d - a.w * a.d)[0];
  const start = v(landing.x, landing.y + landing.h, landing.z);
  const eye = start.clone().add(v(0, 3, 0));
  assert.ok(eye.y > 3.43);
  assert.equal(houseCamera(data, plan, [])(eye, start, 0.016), false);
  const beside = v(2, 4, 1);
  assert.ok(houseCamera(data, plan, [])(beside, v(2, 0.23, 1), 0.016));
  assert.ok(beside.y < 3.29);
});
