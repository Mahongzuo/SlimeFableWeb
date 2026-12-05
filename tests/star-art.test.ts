import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { planets } from '../src/star/catalog';
import { PlanetSurface } from '../src/star/world';
import { dockView, clearBoom, soilUniforms } from '../src/star/illustration';

test('all scenic dock views remain dry, walkable, within boarding range and directed toward a landmark', () => {
  for (const p of planets) {
    const g = new PlanetSurface(p),
      v = dockView(g);
    assert.ok(!g.blocked(v.n) && g.floor(v.n) > 1 && Math.acos(v.n.y) * g.r < 6, p.id);
    const f = g.features.find((f) => f.kind === p.landmark) ?? g.features[1];
    const d = f.n.clone().sub(v.n);
    d.y = 0;
    assert.ok(d.normalize().dot(new T.Vector3(-Math.sin(v.yaw), 0, -Math.cos(v.yaw))) > 0.85, p.id);
    const u = soilUniforms(p);
    assert.ok(Math.abs(u.ringPlane.value.length() - 1) < 1e-6);
    assert.equal(u.ringRange.value.y, p.rings?.outer ?? 0);
    if (p.rings) {
      const plane = new T.RingGeometry(1, 2, 12)
        .rotateX(-Math.PI / 2)
        .applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(p.rings.tiltX, 0, p.rings.tiltZ, 'ZXY')));
      for (let i = 0; i < plane.attributes.position.count; i++)
        assert.ok(
          Math.abs(new T.Vector3().fromBufferAttribute(plane.attributes.position, i).dot(u.ringPlane.value)) < 1e-6,
          p.id,
        );
    }
  }
});
test('camera stops in front of solid roofs and passes transparent decorations', () => {
  const root = new T.Group(),
    wall = new T.Mesh(new T.BoxGeometry(4, 4, 1), new T.MeshBasicMaterial());
  wall.position.z = 4;
  wall.userData.solidView = true;
  root.add(wall);
  const eye = new T.Vector3(0, 0, 9),
    target = new T.Vector3();
  clearBoom(eye, target, root);
  assert.ok(eye.z > 2.9 && eye.z < 3.5);
  wall.material.transparent = true;
  eye.z = 9;
  clearBoom(eye, target, root);
  assert.equal(eye.z, 9);
});
