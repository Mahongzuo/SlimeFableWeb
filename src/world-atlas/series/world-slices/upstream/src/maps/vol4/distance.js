import * as THREE from 'three';
// Keep the original vertex buffers. At disc scale skip subpixel trim in
// both the colour and depth passes, with exactly one index buffer active.
export function distanceDetail(c) {
  let cells;
  const v = new THREE.Vector3();
  c.on((t, camera, offset) => {
    if (!cells) {
      cells = [];
      for (let m of c.group.children) {
        if (!m.name.startsWith(c.i + '|geo|')) continue;
        let full = m.geometry,
          p = full.attributes.position,
          idx = full.index.array,
          keep = [];
        const a = new THREE.Vector3(),
          b = a.clone(),
          d = a.clone();
        for (let j = 0; j < idx.length; j += 3) {
          a.fromBufferAttribute(p, idx[j]);
          b.fromBufferAttribute(p, idx[j + 1]).sub(a);
          d.fromBufferAttribute(p, idx[j + 2]).sub(a);
          if (b.lengthSq() > 40 || d.lengthSq() > 40 || b.cross(d).lengthSq() > 1.1)
            keep.push(idx[j], idx[j + 1], idx[j + 2]);
        }
        if (!keep.length || keep.length > idx.length * 0.92) continue;
        let far = new THREE.BufferGeometry();
        for (let [k, attr] of Object.entries(full.attributes)) far.setAttribute(k, attr);
        far.setIndex(keep);
        far.boundingSphere = full.boundingSphere;
        cells.push({ m, full, far });
      }
    }
    v.copy(camera.position);
    v.x -= c.dir.x * offset;
    v.z -= c.dir.z * offset;
    v.applyAxisAngle(new THREE.Vector3(0, 1, 0), -c.rot);
    for (let { m, full, far } of cells)
      m.geometry =
        !c.world.inspectFull && v.distanceTo(full.boundingSphere.center) - full.boundingSphere.radius > 1790
          ? far
          : full;
  });
}
