import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { MARINE_SPECIES } from '../src/home/ocean-life';
import { PelagicPool } from '../src/home/pelagic';
import { anglingFish, disposeFish } from '../src/home/angling-fish';
import { Build } from '../src/home/islands/glass/build';
import { reef } from '../src/home/islands/glass/reef';

test('dive meshes are complete, share buffers and release each resource exactly once', () => {
  const pool = new PelagicPool();
  const freed = new Map<T.BufferGeometry | T.Material, number>();
  for (const { id } of MARINE_SPECIES) {
    const a = pool.acquire(id),
      b = pool.acquire(id);
    a.pose?.(0.7);
    b.pose?.(2.1);
    const parts = (root: T.Group) => {
      const meshes: T.Mesh[] = [];
      root.traverse((o) => {
        if (o instanceof T.Mesh) meshes.push(o);
      });
      return meshes;
    };
    const one = parts(a.group),
      two = parts(b.group);
    assert.ok(one.length > 0 && one.length <= 8, id);
    one.forEach((m, i) => {
      assert.notEqual(m, two[i]);
      assert.equal(m.geometry, two[i].geometry);
      assert.equal(m.material, two[i].material);
      assert.equal(m.layers.mask, 2);
      for (const key of ['position', 'normal', 'color'])
        assert.ok(m.geometry.attributes[key].array.every(Number.isFinite), id);
      for (const asset of [m.geometry, m.material] as (T.BufferGeometry | T.Material)[]) {
        if (freed.has(asset)) continue;
        freed.set(asset, 0);
        asset.addEventListener('dispose', () => freed.set(asset, freed.get(asset)! + 1));
      }
    });
    if (id === 'sea-turtle') {
      assert.equal(one.filter((m) => m.name === 'paddle' || m.name === 'rudder').length, 4);
      const fin = a.group.getObjectByName('paddle')!;
      const initial = fin.quaternion.clone();
      b.pose?.(0.5);
      assert.ok(initial.equals(fin.quaternion));
      a.pose?.(2);
      assert.ok(initial.angleTo(fin.quaternion) > 0.2);
    }
    if (id.endsWith('jelly')) {
      assert.equal(one.length, 3);
      assert.equal(
        (a.group.getObjectByName('jelly-bell') as T.Mesh<T.BufferGeometry, T.Material>).material.depthWrite,
        false,
      );
      const train = a.group.getObjectByName('jelly-train')!;
      assert.ok(new T.Box3().setFromObject(train, true).min.y < -0.81);
    }
  }
  pool.dispose();
  pool.dispose();
  for (const count of freed.values()) assert.equal(count, 1);
});
test('both dive shelves maintain a 72-fish school and 14 aligned bells, rims and tentacle trains', () => {
  for (const id of ['crystal-palace', 'cliff-house'] as const) {
    const b = new Build(id);
    reef(b);
    b.viewer[0] = 24;
    b.viewer[2] = 121;
    let nearTriangles = 0;
    for (const t of [0, 0.6, 4, 20, 71, 154]) {
      b.viewer[0] = t === 71 ? 75 : 24;
      b.animate.forEach((fn) => fn(t));
      const groups: T.InstancedMesh[] = [];
      b.root.traverseVisible((o) => {
        if (o instanceof T.InstancedMesh && /^(jelly-|reef-fish-)/.test(o.name)) groups.push(o);
      });
      assert.equal(groups.length, 10);
      const triangles = groups.reduce((n, m) => n + m.count * m.geometry.index!.count / 3, 0);
      if (!t) nearTriangles = triangles;
      if (t === 71) assert.ok(triangles < nearTriangles / 2);
      else assert.equal(triangles, nearTriangles);
      assert.equal(
        groups.filter((m) => m.name.startsWith('reef-fish')).reduce((n, m) => n + m.count, 0),
        72,
      );
      for (const count of [10, 4]) {
        const parts = groups.filter((m) => m.count === count);
        assert.equal(parts.length, 3);
        for (const m of parts) assert.deepEqual(m.instanceMatrix.array, parts[0].instanceMatrix.array);
      }
      for (const m of groups) {
        const world = new T.Matrix4();
        for (let i = 0; i < m.count; i++) {
          m.getMatrixAt(i, world);
          assert.ok(world.elements.every(Number.isFinite));
          assert.ok(world.elements[13] < -0.6, id + ' ' + m.name + ' ' + world.elements[13]);
        }
      }
    }
  }
});
test('fishing displays use the refined animals and preserve line anchors', () => {
  for (const [id, x, y] of [
    ['fish-moon-jelly', 0, -0.17],
    ['fish-squid', -0.25, -0.045],
    ['fish-river-crab', 0.27, -0.035],
  ] as const) {
    const held = anglingFish(id, false);
    assert.deepEqual(held.mouth.toArray(), [x, y, 0]);
    assert.ok(!new T.Box3().setFromObject(held, true).isEmpty());
    disposeFish(held);
  }
});
