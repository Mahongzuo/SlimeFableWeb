import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { PortraitPool, hasPortrait } from '../src/art/living/catalog';
import { glide } from '../src/art/living/shoal';
import { detailLevel } from '../src/art/living/finish';
import { ecologyCatalog } from '../src/home/ecology/catalog';
import { animals } from '../src/star/species';
import { specimen, disposePieces } from '../src/star/specimen';
import { Kit, bird, whale, villager } from '../src/whale-post/kit';
import { sites } from '../src/whale-post/book';
import { createPersonModel } from '../src/home/people/model';
import { baseLook } from '../content/people/types';
function inspect(g: T.Object3D) {
  const meshes: T.Mesh[] = [];
  g.updateMatrixWorld(true);
  g.traverseVisible((m) => {
    if (!(m instanceof T.Mesh)) return;
    assert.ok(m.matrixWorld.elements.every(Number.isFinite));
    const b = m.geometry as T.BufferGeometry;
    assert.ok(b.attributes.position.array.every(Number.isFinite));
    if (b.index) assert.ok(b.index.array.every((v) => v < b.attributes.position.count));
    meshes.push(m);
  });
  assert.ok(meshes.length > 0);
  return meshes;
}
test('portrait preview levels use hysteresis at all three boundaries', () => {
  for (const [j, d] of [5, 16, 45].entries()) {
    assert.equal(detailLevel(d, j), j);
    assert.equal(detailLevel(d, j + 1), j + 1);
    assert.equal(detailLevel(d * 0.8, j + 1), j);
    assert.equal(detailLevel(d * 1.2, j), j + 1);
  }
});
test('field portraits are fitted to the guide length and release shared geometry only after the last instance', () => {
  const pool = new PortraitPool(),
    custom = ecologyCatalog.filter((s) => hasPortrait(s.id));
  for (const id of ['wasp', 'cicada', 'scalloped-hammerhead', 'axolotl', 'tyrannosaurus'])
    assert.ok(hasPortrait(id), id);
  assert.ok(custom.length >= 100);
  for (const s of custom) {
    const a = pool.acquire(s, false, 0),
      b = pool.acquire(s, false, 1.2),
      c = pool.acquire(s, true, 0);
    const m = inspect(a.root),
      n = inspect(b.root);
    assert.ok(m.length <= 8, s.id);
    assert.equal(m[0].geometry, n[0].geometry);
    assert.ok(a.height > 0 && a.radius > 0 && Number.isFinite(a.height));
    const box = new T.Box3().setFromObject(a.root).getSize(new T.Vector3());
    assert.ok(Math.abs(Math.max(box.x, box.y, box.z) - s.length) < 0.002, s.id);
    a.update(0.1, 3, true);
    b.update(0.1, 2.5, false);
    inspect(a.root);
    inspect(c.root);
    let count = 0;
    m[0].geometry.addEventListener('dispose', () => count++);
    a.dispose();
    assert.equal(count, 0);
    b.dispose();
    assert.equal(count, 1);
    c.dispose();
  }
});
test('all planet species share surfaces while retaining individual movement, greeting and journal detail', () => {
  for (const e of animals) {
    const a = specimen(e),
      b = specimen(e),
      g = inspect(a)[0].geometry;
    assert.equal(g, inspect(b)[0].geometry);
    a.userData.animate(1.2, true, true, 51);
    assert.notEqual(inspect(a)[0].geometry, g);
    disposePieces(a);
    b.userData.animate(6, false, true);
    assert.equal(inspect(b)[0].geometry, g);
    disposePieces(b);
  }
});
test('paper wings, courier bag, island guides and star whale animate and clean up without adding colliders', () => {
  const master = new Kit(sites[0]);
  bird(master.part());
  whale(master.part(), 48);
  for (const i of [0, 4, 8]) {
    const child = new Kit(sites[i], master.root);
    master.children.push(child);
    villager(child, '#993344');
  }
  const root = master.finish();
  const a = inspect(root).map((m) => m.matrixWorld.clone());
  master.animate(1.22);
  assert.ok(inspect(root).some((m, i) => !a[i].equals(m.matrixWorld)));
  assert.equal(master.boxes.length, 0);
  master.dispose();
});
test('generic face expression keeps the original fifteen bones and grip', () => {
  const p = createPersonModel({ id: 'qa-living', look: baseLook });
  const m = inspect(p.group).find((x) => x instanceof T.SkinnedMesh) as T.SkinnedMesh;
  assert.equal(m.skeleton.bones.length, 15);
  p.pose('talk', 0.83);
  assert.equal(m.morphTargetInfluences?.length, 2);
  assert.ok(p.hand.parent);
  p.dispose();
});
import { batchAnimal } from '../src/art/living/batch';
test('opaque rigid groups keep their local pivots under an animated parent', () => {
  const root = new T.Group(),
    hinge = new T.Group();
  root.add(hinge);
  for (let i = 0; i < 12; i++) {
    const m = new T.Mesh(
      new T.BoxGeometry(0.05, 0.05, 0.1),
      new T.MeshStandardMaterial({ color: i % 2 ? 0x808080 : 0xff8877 }),
    );
    m.position.set(0.1 * i, 0.1, 0.1);
    hinge.add(m);
  }
  batchAnimal(root, true);
  const list = inspect(root);
  assert.equal(list.length, 1);
  const m = list[0] as T.SkinnedMesh;
  const v = m.getVertexPosition(0, new T.Vector3());
  hinge.rotation.x = 0.5;
  root.updateMatrixWorld(true);
  const next = m.getVertexPosition(0, new T.Vector3());
  assert.ok(next.distanceTo(v.applyAxisAngle(new T.Vector3(1, 0, 0), 0.5)) < 1e-5);
});
import { roofCat, pondCarp } from '../src/art/living/courtyard';
test('courtyard actors keep their route transform and fit the shared draw budget', () => {
  for (const build of [roofCat, pondCarp]) {
    const group = new T.Group();
    group.position.set(1, 2, 3);
    build(group, T, 0xde842c);
    group.userData.stride(1.31);
    assert.deepEqual(group.position.toArray(), [1, 2, 3]);
    assert.ok(inspect(group).length <= 8);
  }
});

test('hammerhead eye cups lie inside the foil on both sides at both detail levels', () => {
  for (const fine of [false, true]) {
    const root = new T.Group();
    glide(root, 'scalloped-hammerhead', fine);
    const [body] = inspect(root);
    for (const side of [-1, 1]) {
      // Cast through the orbit from both directions. The foil must extend past the eye cup.
      const hits = [1, -1].map(
        (sign) =>
          new T.Raycaster(
            new T.Vector3(side * 0.267, 0.012, 0.346 + sign * 0.25),
            new T.Vector3(0, 0, -sign),
          ).intersectObject(body, false)[0]?.point.z,
      );
      assert.ok(hits[0] > 0.38 && hits[1] < 0.31, JSON.stringify(hits));
    }
  }
});
