import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bake, packGeometry, unpackGeometry, gradedMesh, weldedCube } from '../src/star/bake';
import { grading, gradeStamp } from '../src/star/grading';
import { PlanetSurface, planets } from '../src/star/world';
import { warpTrails } from '../src/star/streaks';

test('integer cube welding matches the original vertices and triangle winding at both index widths', () => {
  for (const segments of [26, 132]) {
    const cube = new T.BoxGeometry(2, 2, 2, segments, segments, segments);
    cube.deleteAttribute('normal');
    cube.deleteAttribute('uv');
    const expected = mergeVertices(cube, 1e-6),
      actual = weldedCube(segments);
    assert.deepEqual(actual.index!.array, expected.index!.array);
    assert.deepEqual(actual.attributes.position.array, expected.attributes.position.array);
    assert.equal(actual.attributes.position.count, 6 * segments ** 2 + 2);
  }
});

test('transferred terrain retains welded indices, surface normals and exact saved building grading', () => {
  const g = new PlanetSurface(planets[0]);
  const sites = [{ id: 'farm', kind: '农田', name: 'test', n: g.at(7, 2).toArray(), yaw: 0.7 }];
  const grade = grading(g, sites);
  const request = structuredClone({ id: g.p.id, grade: { stamp: gradeStamp(sites), pads: grade.pads } });
  const result = bake(g, request);
  const base = unpackGeometry(result.land);
  assert.deepEqual(result.grade!.mesh, packGeometry(gradedMesh(base, g, grade)));
  assert.notEqual(result.grade!.stamp, gradeStamp([{ ...sites[0], yaw: 0 }]));
  assert.ok(result.meadow!.length);
  for (const patch of result.meadow!) {
    for (const layer of patch.layers) {
      assert.equal(layer.rootArr.length, layer.metaArr.length);
      for (let i = 7; i < layer.metaArr.length; i += 4) assert.ok(layer.metaArr[i] >= layer.metaArr[i - 4]);
    }
  }
  const mini = bake(g, { id: g.p.id });
  assert.equal(mini.meadow, undefined);
  assert.equal(mini.grade, undefined);
  assert.ok(mini.land.index.length < result.land.index.length);
});

test('all warp trails share one draw, animate and rewind deterministically', () => {
  const scene = new T.Scene();
  const update = warpTrails(scene);
  update(1, 0.5, 0);
  assert.equal(scene.children.length, 1);
  const mesh = scene.children[0] as T.InstancedMesh;
  assert.equal(mesh.count, 140);
  const first = mesh.instanceMatrix.array.slice();
  update(2, 0.8, 0.2);
  assert.notDeepEqual(mesh.instanceMatrix.array, first);
  update(1, 0.5, 0);
  assert.deepEqual(mesh.instanceMatrix.array, first);
});
