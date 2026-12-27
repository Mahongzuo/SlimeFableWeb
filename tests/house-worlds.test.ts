import { HouseClearance } from '../src/world-atlas/gameplay/house-clearance';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { houseVisual } from '../src/home/houses/visual';
import { houseDefault, readHouse, houseId } from '../src/home/houses/design';
import { planetRooms } from '../src/home/houses/planet';
import { samplePatch } from '../src/star/contact';
import { buildTerrain } from '../src/star/bake';
import { grading, GroundWorks } from '../src/star/grading';
import { PlanetSurface, Walker, align, planets, V, Y } from '../src/star/world';
import { landmarks, space, readStars } from '../src/star/settlement';
import { freshLife } from '../src/life/state';

function legacy(style = 0) {
  const design = {
    ...houseDefault(style),
    width: 7,
    depth: 7,
    porch: false,
    floors: 2,
    height: 3,
    partition: 0,
  };
  return readHouse(JSON.parse(JSON.stringify({ design, items: [] })))!;
}
function obstruction(group: T.Group, camera: T.Camera, foot: T.Vector3) {
  group.updateWorldMatrix(true, true);
  const focus = foot.clone().add(new V(0, 0.42, 0).applyQuaternion(group.quaternion));
  const dir = focus.sub(camera.position);
  const ray = new T.Raycaster(camera.position, dir.clone().normalize(), 0.01, dir.length() - 0.12);
  const hits: T.Intersection[] = [];
  group.traverseVisible((m) => {
    if (m instanceof T.Mesh && !m.material.transparent) m.raycast(ray, hits);
  });
  return hits.length;
}
test('moving through a swinging door at an angle keeps both animated leaves out of the sightline', () => {
  const model = houseVisual(legacy()),
    g = model.group,
    cam = new T.PerspectiveCamera();
  const problems = [];
  for (const z of [4.1, 3.7, 3.25, 2.98, 2.64]) {
    for (let i = -14; i <= 14; i++) {
      const foot = new V(0, 0.23, z);
      cam.position.set(4 * Math.sin(i * 0.18), 1.35, z + 4 * Math.cos(i * 0.18));
      g.userData.playHouse(cam.position, foot.toArray(), 0.2, undefined, cam);
      if (obstruction(g, cam, foot)) problems.push([z, i]);
    }
  }
  model.dispose();
  assert.deepEqual(problems, []);
});

test('every planet supports a restored two-storey house, both directions on stairs and upper floor contact', () => {
  const failures: string[] = [];
  for (const [i, p] of planets.entries()) {
    const ground = new PlanetSurface(p),
      base = landmarks(ground),
      axis = new V();
    const r = 7 * Math.SQRT1_2;
    let valid = false;
    for (let j = 0; j < 4500; j++) {
      axis.setFromSphericalCoords(1, Math.acos(1 - (2 * (j + 0.5)) / 4500), j * 2.4);
      if (space(ground, axis, r, base)) {
        valid = true;
        break;
      }
    }
    assert.ok(valid, p.id);
    const life = freshLife(),
      yaw = ((i % 8) * Math.PI) / 4;
    const site = {
      id: 'test',
      kind: '建筑',
      name: '自建住宅',
      asset: houseId,
      house: legacy(i % 6),
      n: axis.toArray(),
      width: 7,
      depth: 7,
      yaw,
      r,
      scale: 1,
    };
    life.stars = JSON.parse(JSON.stringify({ [p.id]: { built: [site] } }));
    readStars(life);
    const saved = life.stars![p.id].built[0];
    assert.ok(saved.house);
    ground.grade = grading(ground, [saved]).sample;
    const rot = align(axis).multiply(new T.Quaternion().setFromAxisAngle(Y, yaw)),
      origin = ground.point(axis);
    ground.rooms = planetRooms(saved.house, axis, rot, ground.height(axis), ground.r);
    const w = new Walker(ground),
      inverse = rot.clone().invert();
    const pos = () => ground.point(w.n, w.alt).sub(origin).applyQuaternion(inverse);
    w.reset(new V(0, 0, 4.55).applyQuaternion(rot).add(origin).normalize());
    const route = [
      [0, 2],
      [0, 1.15],
      [-2.61, 1.15],
      [-2.61, -2.65],
      [-1.15, -2.65],
      [-1.15, 1.15],
      [1.4, 1.15],
    ];
    const path = route.concat(route.slice(0, -1).reverse(), [[0, 4.55]]);
    for (const [j, [x, z]] of path.entries()) {
      for (let i = 0; i < 145; i++) {
        const foot = pos(),
          dir = new V(x - foot.x, 0, z - foot.z).applyQuaternion(rot).applyQuaternion(w.q.clone().invert());
        if (dir.length() < 0.055) break;
        dir.normalize();
        w.step(0.016, dir.x, dir.z, false, false, false, false);
      }
      for (let j = 0; j < 20; j++) w.step(0.016, 0, 0, false, false, false, false);
      const t = pos();
      if (Math.hypot(x - t.x, z - t.z) > 0.18 || (j === 6 && Math.abs(t.y - 3.23) > 0.03)) {
        failures.push(p.id + ' at ' + j + ' ' + t.toArray().map((a) => a.toFixed(2)));
        break;
      }
      if (j === 6 || j === 0) {
        const patch = samplePatch(w, 0);
        assert.ok(Math.abs(patch.heights[144]) < 0.001, p.id + ' support');
      }
    }
  }
  assert.deepEqual(failures, []);
});
test('planet long zoom uses interior detail after the camera retracts', () => {
  const model = houseVisual(legacy()),
    g = model.group,
    view = new T.PerspectiveCamera();
  g.position.set(-17, 90, 63);
  g.rotation.set(-0.22, 0.91, 0.53);
  const point = (x: number, y: number, z: number) => g.localToWorld(new V(x, y, z));
  const foot = point(1.5, 0.23, 0.25);
  view.position.copy(point(2, 1.1, 2));
  g.userData.playHouse(view.position, foot.toArray(), 0.016, undefined, view);
  const normal = g.children.map((c) => c.visible);
  view.position.copy(point(24, 36, 80));
  g.userData.playHouse(view.position, foot.toArray(), 0.016, undefined, view);
  assert.deepEqual(
    g.children.map((c) => c.visible),
    normal
  );
  assert.equal(obstruction(g, view, foot), 0);
  assert.ok(view.position.distanceTo(foot) < 4);
  model.dispose();
});

test('flower drifts below a restored home clear on load and return when removed', () => {
  const ground = new PlanetSurface(planets[0]),
    root = new T.Group(),
    land = new T.Mesh(buildTerrain(ground, true));
  land.name = '星球地表';
  const plants = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 2);
  plants.name = '花野星群 · 花坡';
  const n = ground.at(0, 6);
  plants.setMatrixAt(0, new T.Matrix4().setPosition(ground.point(n)));
  plants.setMatrixAt(1, new T.Matrix4().setPosition(ground.point(ground.at(14, 6))));
  root.add(land, plants);
  const works = new GroundWorks(ground, root);
  const snapshot = plants.instanceMatrix.array.slice();
  works.apply([
    {
      id: 'placed',
      name: '自建住宅',
      asset: houseId,
      kind: '建筑',
      n: n.toArray(),
      width: 7,
      depth: 7,
      house: legacy(),
    },
  ]);
  assert.equal(plants.instanceMatrix.array[0], 0);
  assert.equal(plants.instanceMatrix.array[16], 1);
  works.apply([]);
  assert.deepEqual(plants.instanceMatrix.array, snapshot);
  works.dispose();
  land.geometry.dispose();
  plants.dispose();
});

test('a narrow fence crossing a rotated old plot is cleared only inside and restored after removal', () => {
  const mesh = new T.Mesh(new T.BoxGeometry(20, 1, 0.12), new T.MeshBasicMaterial());
  const original = mesh.geometry;
  original.translate(32, 0.5, 12);
  original.clearGroups();
  original.setAttribute(
    'aMat',
    new T.Uint8BufferAttribute(new Uint8Array(original.attributes.position.count * 4).fill(23), 4)
  );
  original.computeBoundingSphere();
  original.computeBoundingBox();
  const curb = new T.Mesh(new T.BoxGeometry(8, 0.14, 8), mesh.material);
  const pavement = curb.geometry;
  pavement.translate(32, 0.07, 12);
  pavement.clearGroups();
  pavement.setAttribute('aMat', original.attributes.aMat);
  const view = { nearby: () => [mesh, curb] } as any;
  const q = new HouseClearance();
  const blocked = (x: number) =>
    new T.Raycaster(new V(x, 0.65, 15), new V(0, 0, -1), 0, 6).intersectObject(mesh).length > 0;
  const house = legacy();
  assert.ok(blocked(32));
  const prop = { x: 32, y: 0, z: 12, id: 'legacy', yaw: Math.PI / 4, itemId: houseId, scale: 1, house };
  q.apply(view, [prop]);
  assert.equal(curb.geometry, pavement, 'preserve the low sidewalk beneath the doorway');
  assert.equal(blocked(32), false);
  assert.ok(blocked(38));
  const geo = mesh.geometry;
  assert.ok(geo.attributes.aMat.array.every((v) => v === 23));
  assert.ok(geo.attributes.normal.array.every(Number.isFinite));
  q.apply(view, [prop]);
  assert.equal(geo, mesh.geometry);
  q.apply(view, []);
  assert.equal(mesh.geometry, original);
  assert.ok(blocked(32));
  original.dispose();
  pavement.dispose();
  mesh.material.dispose();
});
