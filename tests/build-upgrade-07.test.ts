import { clearLine } from '../src/home/houses/activities';
import { draftProblem, getFloor } from '../src/home/houses/floor-plan';
import { themeAt } from '../src/home/houses/room-recipes';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {
  fits,
  houseBoxes,
  houseDefault,
  houseId,
  layout,
  minimum,
  normalize,
  previewArea,
  price,
  quote,
  readHouse,
  sampleDesign,
  within,
} from '../src/home/houses/design';
import { planetRooms } from '../src/home/houses/planet';
import { houseVisual } from '../src/home/houses/visual';
import { point, wingArea } from '../src/home/houses/round-wing';
import { roofUnion, creases, signedArea, elevation } from '../src/home/houses/roof-union';
import { exportYard, readYard } from '../src/home/studio/yard-kit';
import { DragFrame } from '../src/home/houses/drag-frame';
import { createWorld } from '../src/slime/world';

const design = (round: 1 | 2) =>
  normalize({
    ...houseDefault(),
    round,
    radius: 2.4,
    floors: 5,
    width: 12,
    depth: 10,
    partition: 0,
    roof: 7,
  });
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, JSON.stringify({ a, b }));

test('preview charges use the same stair, wing and terrace areas for all existing templates and five floors', () => {
  for (let style = 0; style < 6; style++)
    for (let i = 0; i < 6; i++) {
      const d = sampleDesign(style, i);
      assert.deepEqual(readHouse({ design: d, items: [] })?.design, d);
      assert.equal(layout(d).wing, undefined);
      for (let floors = 1; floors <= 5; floors++) {
        const next = { ...d, width: 18, depth: 20, floors, shape: i };
        assert.equal(previewArea(next), layout(next).area);
      }
    }
});

for (const round of [1, 2] as const)
  test('curved floor, portal, radial walls, billing and portable plans ' + round, () => {
    const d = design(round),
      data = { design: d, items: [] },
      p = layout(d),
      a = p.wing!;
    assert.ok(a);
    assert.ok(minimum({ ...d, width: 7 }).bad);
    assert.equal(p.holes.filter((h) => h.arch && !h.exterior).length, 5);
    const core = layout({ ...d, round: undefined, width: d.width / 2 + a.seam });
    assert.ok(Math.abs(p.area - core.area - 5 * wingArea(a)) < 0.011);
    assert.equal(previewArea(d), p.area);
    assert.equal(price(data), Math.ceil(p.area));
    assert.equal(quote(data, false, data, 17), 17);
    const home = { id: 'r', itemId: houseId, house: data, x: 0, y: 0, z: 0, yaw: 0, scale: 1, paidShells: 8 };
    const raw = exportYard([home], [], 0, 0);
    assert.deepEqual(readYard(raw).props[0].house?.design, d);
    assert.throws(() => readYard(raw.replace('"radius":2.4', '"radius":40')));
    const world = createWorld({ boxes: houseBoxes(home), surfaces: [] });
    const radial = planetRooms(data, new T.Vector3(0, 1, 0), new T.Quaternion(), 1, 50);
    for (let level = 0; level < 5; level++) {
      const y = p.rise + level * d.height;
      for (let x = a.seam - 0.35; x < d.width / 2 - 0.38; x += 0.07) close(world.support(x, 0, y)!, y);
      const vec = new T.Vector3(a.x + 1, 51 + y, 0),
        alt = vec.length() - 50;
      const hit = radial(vec.normalize(), alt);
      assert.ok(!hit.blocked);
      close(hit.floor, alt);
      const walls = p.parts.filter((t) => t.level === level && t.kind === 'wall' && t.curved);
      assert.equal(walls.length, a.panels);
      for (let i = 0; i < a.panels; i++) {
        const { x, z } = point(a, i + 0.5, -0.08);
        assert.ok(walls.some((w) => within(w, x, z)));
        const ray = new T.Vector3(x, 51 + y, z),
          h = ray.length() - 50;
        assert.ok(radial(ray.normalize(), h).blocked);
      }
      const chair = { kind: 'chair', floor: level, id: 'c', stored: false, turn: 0, x: a.x + 1.2, z: 0 };
      assert.ok(fits(p, [], chair));
      assert.ok(!fits(p, [], { ...chair, x: 5.9, z: 1 }));
    }
    const model = houseVisual(data);
    for (const dist of [12, 100, 23]) {
      model.group.userData.showHouse(new T.Vector3(dist, 4, dist));
      const ray = new T.Raycaster(new T.Vector3(a.x + 1, 55, 0.031), new T.Vector3(0, -1, 0));
      const hits = ray.intersectObjects(model.group.children.filter((t) => t.visible));
      assert.ok(hits.some((t) => t.point.y > 5 * d.height + p.rise + 0.4));
    }
    model.dispose();
  });

test('joined roofs have one skin over every hall, no skin over the courtyard and no repeated ridge intervals', () => {
  for (let shape = 0; shape <= 5; shape++)
    for (const pitch of [0.45, 1, 1.45]) {
      const d = normalize({
        ...houseDefault(),
        shape,
        width: 16.7,
        depth: 19.4,
        floors: 3,
        wing: 3.4,
        roof: 7,
        terrace: false,
        pitch,
      });
      const plan = layout(d);
      for (const level of new Set(plan.roofs.map((t) => t.level))) {
        const rooms = plan.roofs.filter((t) => t.level === level);
        const { patches } = roofUnion(rooms, pitch);
        close(
          patches.reduce((n, t) => n + signedArea(t.poly), 0),
          rooms.reduce((n, t) => n + t.w * t.d, 0)
        );
        for (const { poly, plane } of patches) {
          assert.ok(signedArea(poly) > 0);
          for (const v of poly) assert.ok(elevation(plane, v) > -1e-6);
        }
        for (let x = -8.48; x < 8.5; x += 0.21371)
          for (let z = -9.781; z < 9.8; z += 0.30943) {
            const count = patches.filter(({ poly }) =>
              poly.every((p, i) => {
                const q = poly[(i + 1) % poly.length];
                return (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x) >= -1e-10;
              })
            ).length;
            assert.equal(count, Number(rooms.some((r) => within(r, x, z))));
          }
        const ridges = creases(patches);
        assert.ok(ridges.length >= 4);
        for (const { p, q } of ridges) {
          const x = (p.x + q.x) / 2,
            z = (p.z + q.z) / 2;
          assert.equal(
            ridges.filter(
              ({ p: a, q: b }) =>
                Math.abs((b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x)) < 1e-8 &&
                (x - a.x) * (x - b.x) + (z - a.z) * (z - b.z) < 0
            ).length,
            1
          );
        }
      }
    }
});

test('drag background survives motion of guide mesh only and is invalidated on view, resize, gesture or release', () => {
  let captures = 0,
    frames = 0;
  const root = new T.Group(),
    cam = new T.PerspectiveCamera(),
    frame = new DragFrame();
  const guide = new T.Mesh();
  root.add(guide);
  const size = { width: 400, height: 300 };
  const renderer = {
    domElement: size,
    xr: { isPresenting: false },
    getContext: () => ({ isContextLost: () => false }),
    getRenderTarget: () => null,
    copyFramebufferToTexture: () => captures++,
    clearDepth: () => {},
    render: (scene: T.Scene) => {
      frames++;
      close(scene.children[1].matrix.elements[12], guide.position.x);
    },
  } as unknown as T.WebGLRenderer;
  const draw = () => frame.draw(renderer, cam, root, () => assert.equal(root.visible, false));
  for (let j = 0; j < 22; j++) {
    guide.position.x = j;
    draw();
  }
  assert.equal(frames, 22);
  assert.equal(captures, 1);
  assert.ok(root.visible);
  cam.position.x++;
  cam.updateMatrixWorld();
  draw();
  cam.zoom = 2;
  cam.updateProjectionMatrix();
  draw();
  size.height++;
  draw();
  root.userData.gesture = {};
  draw();
  frame.reset();
  draw();
  frame.reset();
  assert.equal(captures, 6);
});

test('automatic windows light a study but block outside interaction, straight-wall edits survive', () => {
  const d = design(2),
    a = layout(d).wing!;
  const items = ['desk', 'shelf', 'lamp'].map((kind, i) => ({
    kind,
    id: String(i),
    turn: 0,
    floor: 0,
    stored: false,
    x: a.x + 0.53,
    z: i - 1,
  }));
  const home = { design: d, items };
  const f = getFloor(home, 0);
  f.changes.edge0 = [{ kind: 'window', size: 0.85, at: -2 }];
  const top = getFloor(home, 4);
  top.roof = 7;
  const p = layout(d);
  assert.equal(draftProblem(home, p), '');
  assert.equal(themeAt(home, items[0], p), 'study');
  assert.ok(clearLine(p, 0, { x: a.seam - 0.6, z: 0 }, { x: a.x + 1, z: 0 }));
  assert.ok(!clearLine(p, 0, { x: 6.6, z: 0 }, items[1]));
  assert.deepEqual(readHouse({ design: d, items: [] })?.design, d);
});
test('radius limits and the minimum-size passage work with every classic roof', () => {
  for (const round of [1, 2] as const)
    for (const radius of [1.6, 4.5])
      for (let roof = 0; roof <= 7; roof++) {
        const d = { ...design(round), radius, roof };
        const m = minimum(d);
        d.width = m.width;
        d.depth = m.depth;
        assert.ok(!minimum(d).bad);
        const p = layout(d);
        assert.equal(p.holes.filter((h) => h.arch).length, 5);
        assert.ok(p.parts.every((t) => t.w > 0 && t.d > 0 && t.h > 0));
        const model = houseVisual({ design: d, items: [] });
        for (const node of model.group.children)
          if (node instanceof T.Mesh) {
            assert.ok(node.geometry.attributes.position.array.every(Number.isFinite));
          }
        model.dispose();
      }
});
