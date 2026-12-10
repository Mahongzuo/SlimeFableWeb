import * as T from 'three';
// Switch only the index stream so the shadow and colour passes see the same surfaces.
export function levels(c) {
  let cells;
  c.on((t, cam, off) => {
    if (!cells) {
      cells = [];
      for (let m of c.group.children) {
        if (!m.name.startsWith(c.i + '|geo|')) continue;
        let g = m.geometry,
          p = g.attributes.position,
          full = g.index,
          mid = [],
          far = [],
          a = new T.Vector3(),
          b = new T.Vector3(),
          d = new T.Vector3();
        for (let j = 0; j < full.count; j += 3) {
          let A = full.array[j],
            B = full.array[j + 1],
            C = full.array[j + 2];
          a.fromBufferAttribute(p, A);
          b.fromBufferAttribute(p, B).sub(a);
          d.fromBufferAttribute(p, C).sub(a);
          let long = Math.max(b.lengthSq(), d.lengthSq()),
            area = b.cross(d).lengthSq();
          if (area > 0.032 || long > 6) mid.push(A, B, C);
          if (area > 24 || long > 196) far.push(A, B, C);
        }
        let idx = (a) => new T.BufferAttribute(new (p.count > 65535 ? Uint32Array : Uint16Array)(a), 1);
        g.userData.fullIndex = full;
        cells.push({ g, full, mid: idx(mid), far: idx(far), s: g.boundingSphere });
      }
    }
    let x = cam.position.x * c.c - c.s * cam.position.z - off,
      z = cam.position.x * c.s + cam.position.z * c.c;
    for (let q of cells) {
      let d = Math.hypot(x - q.s.center.x, cam.position.y - q.s.center.y, z - q.s.center.z) - q.s.radius;
      q.g.index = d > 930 ? q.far : d > 310 ? q.mid : q.full;
    }
  });
}
