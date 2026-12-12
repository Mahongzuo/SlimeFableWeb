import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Atelier, portrait } from '../src/home/islands/glass/holiday/fauna';

function meshes(group: T.Group) {
  const active: T.Mesh[] = [];
  group.traverseVisible((o) => {
    if (o instanceof T.Mesh) active.push(o);
  });
  return active;
}
const faces = (group: T.Group) => meshes(group).reduce((n, m) => n + m.geometry.index!.count / 3, 0);
for (const id of [0, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14])
  test('island wildlife ' + id + ' shares sculptures, animates, switches LOD and has valid surfaces', () => {
    const studio = new Atelier(),
      a = new T.Group(),
      b = new T.Group();
    const pose = portrait(studio, a, id)!,
      other = portrait(studio, b, id)!;
    pose(2, true, 0, true, false, false, true);
    other(3, true, 2, true, false, false, true);
    const first = meshes(a),
      second = meshes(b);
    assert.ok(first.length > 0 && first.length <= 7);
    assert.equal(first.length, second.length);
    for (const [i, m] of first.entries()) {
      assert.equal(m.geometry, second[i].geometry);
      assert.equal(m.material, second[i].material);
      const g = m.geometry;
      for (const attr of ['position', 'normal', 'color'])
        assert.ok(g.attributes[attr].array.every(Number.isFinite));
      assert.ok(g.index!.array.every((v) => v < g.attributes.position.count));
    }
    const near = faces(a);
    a.updateMatrixWorld();
    const before = first.map((m) => m.matrixWorld.clone());
    for (const t of [1.4, 2.7, 4.33, 5.6]) {
      pose(3, true, t, false, true, true, false);
      a.updateMatrixWorld();
      const size = new T.Box3().setFromObject(a).getSize(new T.Vector3()).length();
      assert.ok(size > 0.08 && size < 4.5, 'unexpected size ' + size);
    }
    assert.ok(first.some((m, i) => !m.matrixWorld.equals(before[i])));
    pose(14, true, 1, true, false, false, true);
    assert.equal(faces(a), near);
    pose(17, true, 1, true, false, false, true);
    assert.ok(faces(a) < near);
    pose(13, true, 1, true, false, false, true);
    assert.ok(faces(a) < near);
    pose(2, false, 1, true, false, false, true);
    assert.ok(faces(a) < near);
    pose(2, true, 1, true, false, false, true);
    assert.equal(faces(a), near);
    assert.equal(a.children.length, 2);
  });
test('preserve existing detailed fauna and original herons', () => {
  for (const n of [1, 2, 3, 7, 15]) assert.equal(portrait(new Atelier(), new T.Group(), n), undefined);
});
