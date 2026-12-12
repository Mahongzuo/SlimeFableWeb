import { Build } from '../src/home/islands/glass/build';
import { reef } from '../src/home/islands/glass/reef';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { coralGeometry, plantGeometry, limestone } from '../src/home/reef-art';
import { ReefGarden } from '../src/home/reef-garden';
import type { MarineModels } from '../src/home/marine-models';

test('all eight reef forms have finite indexed surfaces, seated bases and cheaper distant shapes', () => {
  for (const make of [plantGeometry, coralGeometry]) {
    for (let kind = 0; kind < 4; kind++) {
      const near = make(kind),
        far = make(kind, true);
      assert.ok(near.index!.count > far.index!.count);
      for (const g of [near, far]) {
        for (const k of ['normal', 'position', 'color'])
          assert.ok(g.attributes[k].array.every(Number.isFinite));
        assert.ok(g.index!.array.every((i) => i < g.attributes.position.count));
        const box = g.boundingBox!;
        assert.ok(box.min.y < -0.05 && box.max.y > 0.36 && box.max.y < 1.85);
        assert.ok(g.index!.count / 3 < 8000);
        g.dispose();
      }
    }
  }
  const rock = limestone();
  assert.ok(rock.boundingBox!.max.y > 0.7 && rock.boundingBox!.min.y < -0.7);
  rock.dispose();
});

function fixture() {
  const scene = new T.Group();
  for (let i = 0; i < 7; i++)
    scene.add(new T.Mesh(new T.DodecahedronGeometry(1), new T.MeshStandardMaterial()));
  return { load: async () => ({ scene }) } as unknown as MarineModels;
}
test('reef streaming keeps bed contacts and releases all owned instanced batches', async () => {
  const reef = new ReefGarden(fixture());
  const tick = (x: number, density: number, bed = (x: number, z: number) => -8 + 0.02 * x + 0.014 * z) =>
    reef.update(1, x, -6, 0, 307, density, bed);
  tick(0, 1);
  await Promise.resolve();
  tick(0, 1);
  const batches = reef.root.children as T.InstancedMesh[];
  assert.equal(batches.length, 23);
  const count = () => batches.reduce((sum, m) => sum + m.count, 0);
  const state = () => batches.map((m) => Array.from(m.instanceMatrix.array.slice(0, 16 * m.count)));
  const full = count(),
    points = state(),
    boxes = reef.boxes;
  assert.ok(boxes.length > 80);
  assert.equal(
    boxes.length,
    batches.slice(0, 7).reduce((s, m) => s + m.count, 0),
  );
  assert.ok(batches.slice(7).every((m) => m.userData.walkThrough));
  assert.ok(points.flat().every(Number.isFinite));
  tick(0, 0.2);
  assert.ok(count() < full);
  tick(400, 1, () => NaN);
  assert.equal(count(), 0);
  assert.equal(reef.boxes.length, 0);
  tick(0, 1);
  assert.deepEqual(state(), points);
  assert.deepEqual(reef.boxes, boxes);
  let released = 0;
  for (const m of batches) m.addEventListener('dispose', () => released++);
  reef.dispose();
  assert.equal(released, 23);
  assert.equal(reef.boxes.length, 0);
});
test('closing during rock loading cannot remount a garden', async () => {
  const reef = new ReefGarden(fixture());
  reef.update(1, 0, -3, 0, 42, 1, () => -5);
  reef.dispose();
  await Promise.resolve();
  assert.equal(reef.root.children.length, 0);
});

test('both glass-island lagoons retain the same rooted colonies across LOD switches', () => {
  for (const id of ['crystal-palace', 'cliff-house'] as const) {
    const build = new Build(id);
    reef(build);
    function visit(x: number) {
      build.viewer[0] = x;
      build.viewer[2] = 120;
      for (const fn of build.animate) fn(1);
      const origins: string[] = [];
      let triangles = 0;
      build.root.traverseVisible((obj) => {
        if (!(obj instanceof T.InstancedMesh) || !obj.userData.walkThrough) return;
        triangles += (obj.count * obj.geometry.index!.count) / 3;
        for (let i = 0; i < obj.count; i++) {
          const m = new T.Matrix4();
          obj.getMatrixAt(i, m);
          const bounds = obj.geometry.boundingBox!.clone().applyMatrix4(m);
          assert.ok(bounds.max.y < 0, obj.name);
          origins.push(m.elements.join(','));
        }
      });
      return { origins: origins.sort(), triangles };
    }
    const near = visit(24),
      far = visit(98);
    assert.ok(near.origins.length >= 260);
    assert.equal(new Set(near.origins).size, near.origins.length);
    assert.deepEqual(near.origins, far.origins);
    assert.ok(near.triangles > far.triangles);
    assert.equal(visit(140).triangles, 0);
    build.dispose();
    assert.equal(build.root.children.length, 0);
  }
});
