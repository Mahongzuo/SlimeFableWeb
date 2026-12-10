// Remove the hidden part of coincident horizontal caps before cell batching.
// Long-range geometry takes precedence, so fading a detail cell cannot leave a hole.
const side = (a, b, p) => (b.z - a.z) * (p.x - a.x) - (b.x - a.x) * (p.z - a.z);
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
export function trimCaps(c) {
  const bins = new Map();
  for (const kind of ['geo', 'detail', 'micro']) {
    for (const cell of c.world.cells.values()) {
      if (cell.w !== c.i || cell.kind !== kind) continue;
      const g = cell.geo,
        idx = g.idx,
        out = [];
      const point = (id) => ({ id, x: g.pos[id * 3], z: g.pos[id * 3 + 2] });
      // Later trim and coping are normally laid over the underlying slab.
      for (let j = idx.length - 3; j >= 0; j -= 3) {
        const a = idx[j],
          b = idx[j + 1],
          d = idx[j + 2],
          y = g.pos[3 * a + 1];
        if (
          g.nor[3 * a + 1] < 0.99999 ||
          Math.abs(g.pos[3 * b + 1] - y) > 0.0001 ||
          Math.abs(g.pos[3 * d + 1] - y) > 0.0001
        ) {
          out.push(a, b, d);
          continue;
        }
        const p = [point(a), point(b), point(d)];
        if (side(...p) < 0.045) {
          out.push(a, b, d);
          continue;
        }
        const l = Math.min(...p.map((q) => q.x)),
          r = Math.max(...p.map((q) => q.x)),
          t = Math.min(...p.map((q) => q.z)),
          u = Math.max(...p.map((q) => q.z));
        const face = { p, l, r, t, u, y },
          seen = new Set();
        let parts = [p];
        for (let x = Math.floor(l / 12); x <= Math.floor(r / 12); x++)
          for (let z = Math.floor(t / 12); z <= Math.floor(u / 12); z++) {
            const key = x * 4096 + z;
            let bin = bins.get(key);
            if (!bin) bins.set(key, (bin = []));
            for (const f of bin) {
              if (f.l >= r || f.r <= l || f.t >= u || f.u <= t || Math.abs(f.y - y) > 0.002 || seen.has(f))
                continue;
              seen.add(f);
              parts = parts.flatMap((poly) => subtract(poly, f.p));
            }
            bin.push(face);
          }
        if (parts.length === 1 && parts[0] === p) out.push(a, b, d);
        else emit(g, p, parts, out);
      }
      g.idx = out;
    }
  }
}
