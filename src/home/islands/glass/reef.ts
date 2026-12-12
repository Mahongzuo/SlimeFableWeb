import { medusa, reefFish } from '../../pelagic-forms';
import * as T from 'three';
import { Build } from './build';
import { bedHeight } from './coast';

import { coralGeometry, plantGeometry, limestone, reefMaterial } from '../../reef-art';

export function reef(b: Build) {
  // Interpolate the same two triangles as the 2 m bed mesh, not the ideal
  // continuous height below it. This matters where the bank changes slope.
  const bottom = (x: number, z: number) => {
    const x0 = 2 * Math.floor(x / 2),
      z0 = 2 * Math.floor(z / 2),
      u = (x - x0) / 2,
      v = (z - z0) / 2;
    const h = (i: number, j: number) => bedHeight(b.id, x0 + i, z0 + j);
    return u + v <= 1
      ? h(0, 0) * (1 - u - v) + h(2, 0) * u + h(0, 2) * v
      : h(2, 2) * (u + v - 1) + h(2, 0) * (1 - v) + h(0, 2) * (1 - u);
  };
  const group = new T.Group();
  group.visible = false;
  b.root.add(group);
  const clock = { value: 0 },
    coral = reefMaterial('coral'),
    leaf = reefMaterial('leaf', clock);
  const pose = new T.Object3D();
  function batch(name: string, geometry: T.BufferGeometry, material: T.Material, limit: number) {
    const mesh = new T.InstancedMesh(geometry, material, limit);
    mesh.count = 0;
    mesh.name = name;
    mesh.userData.walkThrough = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  const stones = batch('reef-limestone', limestone(), reefMaterial('stone'), 52);
  const crowns = [0, 1, 2, 3].map((i) => batch('coral-' + i, coralGeometry(i), coral, 52));
  const leaves = [0, 1, 2, 3].map((i) => batch('seaweed-' + i, plantGeometry(i), leaf, 180));
  function place(
    mesh: T.InstancedMesh,
    x: number,
    y: number,
    z: number,
    angle: number,
    w: number,
    h: number,
    l: number,
  ) {
    pose.position.set(x, y, z);
    pose.rotation.set(0, angle, 0);
    pose.scale.set(w, h, l);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count++, pose.matrix);
  }
  for (let i = 0; i < 52; i++) {
    const a = i * 2.4,
      r = 5 + (17 * (i % 11)) / 11,
      x = 27 + r * Math.cos(a),
      z = 120 + r * Math.sin(a),
      h = bottom(x, z);
    const size = 1.14 + 0.28 * Math.sin(i * 7);
    place(stones, x, h, z, a, 1.33, size, 1.09);
    const height = Math.min(1.68 + 0.38 * Math.cos(4 * i), (-h - 0.77 * size) * 0.68);
    if (height > 0.23) place(crowns[i % 4], x, h + 0.664 * size, z, a, height, height, height);
    for (let k = 0; k < 3; k++) {
      const angle = a + k * 2.094,
        xx = x + 1.27 * Math.sin(angle),
        zz = z + 1.27 * Math.cos(angle);
      const floor = bottom(xx, zz),
        s = Math.min(0.96 + 0.53 * Math.sin(i + k * 1.6), -floor * 0.54);
      if (s > 0.19) place(leaves[[0, 2, 3][k]], xx, floor - 0.05 * s, zz, angle, s, s, s);
    }
  }
  for (let i = 0; i < 30; i++) {
    const x = 8 + Math.cos(i * 1.7) * 4 + (i % 4) * 10,
      z = 111 + (i % 7) * 3,
      h = bottom(x, z);
    const size = Math.min(1.96 + 0.37 * Math.cos(2 * i), -h * 0.52);
    if (size > 0.2) place(leaves[1], x, h - 0.15, z, i, 1.37, size, 1.37);
  }
  stones.computeBoundingSphere();
  // Keep one transform per colony, swapping only its mesh. A two-metre
  // hysteresis band avoids bouncing between levels in the surf.
  const patches = [...crowns, ...leaves].map((near, i) => {
    const far = batch(
      near.name + '-far',
      i < 4 ? coralGeometry(i, true) : plantGeometry(i - 4, true),
      near.material as T.Material,
      near.count,
    );
    const poses = Array.from({ length: near.count }, (_, j) => {
      const matrix = new T.Matrix4();
      near.getMatrixAt(j, matrix);
      return { matrix, close: false };
    });
    return { near, far, poses };
  });
  let viewerX = Infinity,
    viewerZ = Infinity;
  function chooseDetail(x: number, z: number) {
    if (Math.abs(viewerX - x) + Math.abs(viewerZ - z) < 1) return;
    viewerX = x;
    viewerZ = z;
    for (const { near, far, poses } of patches) {
      near.count = far.count = 0;
      for (const item of poses) {
        const e = item.matrix.elements,
          dx = e[12] - x,
          dz = e[14] - z;
        item.close = dx * dx + dz * dz < (item.close ? 225 : 169);
        const target = item.close ? near : far;
        target.setMatrixAt(target.count++, item.matrix);
      }
      near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true;
      near.computeBoundingSphere();
      far.computeBoundingSphere();
    }
  }
  function swimBatch(part: T.Mesh, count: number) {
    const mesh = new T.InstancedMesh(part.geometry, part.material, count);
    mesh.renderOrder = part.renderOrder;
    mesh.name = part.name;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  }
  function school(fine: boolean) {
    const fish = Array.from({ length: 4 }, (_, i) => swimBatch(reefFish(clock, i, fine), 18));
    const moon = medusa(clock, false, fine).map((part) => swimBatch(part, 10));
    const deep = medusa(clock, true, fine).map((part) => swimBatch(part, 4));
    const swimmers = [...fish, ...moon, ...deep];
    return { fish, moon, deep, swimmers };
  }
  const detail = school(true),
    distant = school(false);
  let close = false;
  b.animate.push((t) => {
    const viewer = b.viewer;
    group.visible = !!viewer && Math.hypot(viewer[0] - 24, viewer[2] - 119) < 95;
    if (!group.visible) return;
    clock.value = t;
    chooseDetail(viewer[0], viewer[2]);
    // Include the deeper shelf in the range check. Keep phase and route
    // continuous when changing tessellation at the edge of the lagoon.
    close = Math.hypot(viewer[0] - 23, Math.max(121 - viewer[2], viewer[2] - 147, 0)) < (close ? 36 : 31);
    for (const m of detail.swimmers) m.visible = close;
    for (const m of distant.swimmers) m.visible = !close;
    const { fish, moon, deep, swimmers } = close ? detail : distant;
    for (let i = 0; i < 72; i++) {
      const a = t * (0.22 + 0.04 * (i % 3)) + i * 0.39,
        rx = 9 + (i % 8),
        rz = 5 + (i % 7);
      const x = 23 + rx * Math.cos(a),
        z = 121 + rz * Math.sin(a);
      const y = -2.5 - (i % 9) * 0.31 + 0.28 * Math.sin(3 * a);
      pose.position.set(x, Math.max(y, bottom(x, z) + 0.34), z);
      pose.rotation.set(
        -0.081 * Math.cos(3 * a),
        Math.atan2(-rx * Math.sin(a), rz * Math.cos(a)),
        0.11 * Math.sin(2 * a),
        'YXZ',
      );
      pose.scale.setScalar(0.9 + 0.06 * (i % 5));
      pose.updateMatrix();
      fish[(i + Math.floor(i / 16)) % 4].setMatrixAt(Math.floor(i / 4), pose.matrix);
    }
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + t * 0.041,
        r = i < 10 ? 6 + (i % 5) * 2 : 17,
        x = 23 + r * Math.cos(a),
        z = 123 + r * Math.sin(a) + (i >= 10 ? 24 : 0);
      const y =
        (i < 10 ? -2 - i * 0.36 : -10 - (i % 4) * 1.12) +
        0.51 * Math.sin(a * 4) +
        0.11 * Math.sin(2.6 * t + i);
      pose.position.set(x, Math.max(y, bottom(x, z) + (i < 10 ? 1.5 : 2.3)), z);
      pose.rotation.set(0.092 * Math.sin(3 * a), a, 0.103 * Math.cos(4 * a));
      pose.scale.setScalar(1.42);
      pose.updateMatrix();
      for (const m of i < 10 ? moon : deep) m.setMatrixAt(i < 10 ? i : i - 10, pose.matrix);
    }
    for (const m of swimmers) m.instanceMatrix.needsUpdate = true;
  });
}
