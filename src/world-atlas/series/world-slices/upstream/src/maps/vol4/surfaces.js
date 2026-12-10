// Extend the Vol II polygon subtraction to arbitrary facade and roof planes.
// Project along the dominant normal axis. Preserve winding, UV and material attributes.
const side = (a, b, p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
function half(poly, a, b, sign) {
  const out = [];
  for (let j = 0; j < poly.length; j++) {
    const u = poly[j],
      v = poly[(j + 1) % poly.length],
      s = sign * side(a, b, u),
      t = sign * side(a, b, v);
    if (s >= 0) out.push(u);
    if (s * t < 0) {
      const f = s / (s - t);
      out.push({ x: u.x + (v.x - u.x) * f, z: u.z + (v.z - u.z) * f });
    }
  }
  return out;
}
function subtract(poly, tri) {
  let inside = poly,
    out = [];
  for (let j = 0; j < 3; j++) {
    const a = tri[j],
      b = tri[(j + 1) % 3];
    const piece = half(inside, a, b, -1);
    if (piece.length >= 3) out.push(piece);
    inside = half(inside, a, b, 1);
    if (inside.length < 3) return [poly];
  }
  return out;
}
function emit(g, tri, parts, out) {
  const [a, b, c] = tri,
    area = side(a, b, c);
  function vertex(p) {
    if (p.id !== undefined) return p.id;
    const u = side(b, c, p) / area,
      v = side(c, a, p) / area,
      w = 1 - u - v;
    if (g.n === g.cap) g.grow(g.n + 1);
    const id = g.n++;
    for (const [arr, n] of [
      [g.pos, 3],
      [g.nor, 3],
      [g.uvs, 2],
      [g.col, 3],
      [g.mat, 4],
    ])
      for (let j = 0; j < n; j++)
        arr[id * n + j] = arr[a.id * n + j] * u + arr[b.id * n + j] * v + arr[c.id * n + j] * w;
    return id;
  }
  for (const poly of parts)
    for (let j = 2; j < poly.length; j++)
      if (side(poly[0], poly[j - 1], poly[j]) > 1e-6)
        out.push(vertex(poly[0]), vertex(poly[j - 1]), vertex(poly[j]));
}

export function trimGeometry(g, bins = new Map()) {
  const out = [],
    idx = g.idx,
    at = (id, k) => g.pos[id * 3 + k];
  for (let j = idx.length - 3; j >= 0; j -= 3) {
    const a = idx[j],
      b = idx[j + 1],
      c = idx[j + 2];
    const u = at(b, 0) - at(a, 0),
      v = at(b, 1) - at(a, 1),
      w = at(b, 2) - at(a, 2),
      U = at(c, 0) - at(a, 0),
      V = at(c, 1) - at(a, 1),
      W = at(c, 2) - at(a, 2);
    let nx = v * W - w * V,
      ny = w * U - u * W,
      nz = u * V - v * U,
      L = Math.hypot(nx, ny, nz);
    if (L < 0.08) {
      out.push(a, b, c);
      continue;
    }
    nx /= L;
    ny /= L;
    nz /= L;
    const ax = Math.abs(nx),
      ay = Math.abs(ny),
      az = Math.abs(nz),
      k = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2,
      sign = Math.sign([nx, ny, nz][k]);
    const plane = (id) => nx * at(id, 0) + ny * at(id, 1) + nz * at(id, 2),
      d = plane(a);
    const point = (id) => ({ id, x: at(id, (k + 1) % 3), z: sign * at(id, (k + 2) % 3) });
    const p = [point(a), point(b), point(c)],
      l = Math.min(...p.map((q) => q.x)),
      r = Math.max(...p.map((q) => q.x)),
      t = Math.min(...p.map((q) => q.z)),
      h = Math.max(...p.map((q) => q.z));
    let parts = [p];
    const seen = new Set(),
      face = { p, l, r, t, h, x: at(a, 0), y: at(a, 1), z: at(a, 2), nx, ny, nz };
    const id = [k, Math.round(nx * 100), Math.round(ny * 100), Math.round(nz * 100)].join('/') + '/';
    for (let X = Math.floor(l / 10); X <= Math.floor(r / 10); X++)
      for (let Z = Math.floor(t / 10); Z <= Math.floor(h / 10); Z++) {
        let key = id + X + '/' + Z,
          bin = bins.get(key);
        if (!bin) bins.set(key, (bin = []));
        for (let f of bin) {
          if (
            f.r <= l ||
            f.l >= r ||
            f.h <= t ||
            f.t >= h ||
            seen.has(f) ||
            Math.abs(nx * f.x + ny * f.y + nz * f.z - d) > 0.002
          )
            continue;
          if (
            [a, b, c].some(
              (q) => Math.abs(f.nx * (at(q, 0) - f.x) + f.ny * (at(q, 1) - f.y) + f.nz * (at(q, 2) - f.z)) > 0.002,
            )
          )
            continue;
          seen.add(f);
          parts = parts.flatMap((poly) => subtract(poly, f.p));
        }
        bin.push(face);
      }
    if (parts.length === 1 && parts[0] === p) out.push(a, b, c);
    else emit(g, p, parts, out);
  }
  g.idx = out;
  return g;
}
export function trimPlanes(c) {
  const bins = new Map();
  for (let kind of ['geo', 'detail', 'micro'])
    for (let cell of c.world.cells.values())
      if (cell.w === c.i && cell.kind === kind) trimGeometry(cell.geo, bins);
}
