import { box, cyl, rod, stone, pave, wood, iron, ivory, shade, lampPost, bench, light } from './kit.js';
import { routes, segments, along, height, dist } from './survey.js';
import { Path } from '../../world/life.js';
import { stroll } from '../../world/countries/common.js';
export function floorAt(i, x, z, prev) {
  let best = null,
    cost = Infinity;
  for (const s of segments[i]) {
    const d = dist(s, x, z);
    if (d > s.r - 0.45) continue;
    const y = height(s, along(s, x, z)),
      v = Math.abs(y - (prev ?? y)) + d * 0.00001;
    if (v < cost) {
      cost = v;
      best = y;
    }
  }
  return best;
}
function slab(g, s, a, b, y, Y, r, depth) {
  const A = [a, y, -r],
    B = [a, y, r],
    C = [b, Y, r],
    D = [b, Y, -r],
    p = [A, B, C, D];
  g.style(s);
  g.quad(A, B, C, D);
  g.style(shade);
  const q = p.map(([x, y, z]) => [x, y - depth, z]);
  for (let j = 0; j < 4; j++) {
    let k = (j + 1) % 4;
    g.quad(p[k], p[j], q[j], q[k]);
  }
  g.quad(...q.reverse());
}
export function paths(c) {
  const i = c.i,
    pts = routes[i].map(() => []),
    nodes = new Set();
  for (const s of segments[i]) {
    const { x, z, y, dx, dz, r, L, cuts, k } = s,
      yaw = Math.atan2(-dz, dx),
      g = c.geo(x, z),
      mat = [3, 5, 6, 7].includes(i) && k ? wood : pave;
    for (const [X, Z, Y] of [
      [x, z, y],
      [s.X, s.Z, s.Y],
    ]) {
      let id = X + ',' + Z;
      if (!nodes.has(id)) {
        nodes.add(id);
        cyl(g, stone, X, Y - 0.81, Z, r + 0.09, 0.816, 24);
      }
    }
    g.at(x, 0, z, yaw, () => {
      for (let j = 1; j < cuts.length; j++) {
        let a = cuts[j - 1],
          b = cuts[j],
          u = s.steps ? s.y + (s.dy * (j - 1)) / s.steps : height(s, a / L),
          v = s.steps ? u : height(s, b / L);
        slab(g, s.steps && j % 2 ? stone : mat, a, b, u, v, r, 0.95);
        if (s.steps && j < cuts.length - 1) box(g, ivory, b - 0.051, u - 0.03, 0, 0.092, 0.039, 2 * r - 0.05);
      }
      for (let d = 7; d < L - 6; d += 3) {
        let X = x + dx * d,
          Z = z + dz * d,
          h = height(s, d / L),
          ground = c.h(X, Z),
          high = h - ground > 2;
        if (high && d % 12 === 7)
          for (let b of [-1, 1]) box(g, shade, d, ground - 4, b * r * 0.7, 0.75, h - ground + 3.45, 0.76);
        for (let b of [-1, 1]) {
          let f = b * (r - 0.16),
            end = Math.min(d + 3, L - 4);
          if (segments[i].some((o) => o !== s && dist(o, X - dz * f, Z + dx * f) < o.r + 2)) continue;
          if (high || s.steps) {
            rod(g, iron, [d, h - 0.05, f], [d, h + 1, f], 0.057);
            for (let level of [0.49, 1])
              rod(g, iron, [d, h + level, f], [end, height(s, end / L) + level, f], 0.053);
          } else if (!k && d % 30 === 7) {
            g.at(d, h, f, 0, () => lampPost(g));
            if (b === 1) g.at(d + 2, h, f, -Math.PI / 2, () => bench(g));
          }
        }
      }
    });
    for (let a = 0; a < L; a += 0.34) pts[k].push([x + dx * a, height(s, a / L), z + dz * a]);
  }
  const lines = pts.map((p, k) => {
    const [x, z, y] = routes[i][k].at(-1);
    p.push([x, y, z]);
    return p;
  });
  for (let p of lines)
    stroll(
      c.world.life,
      c,
      ['man', 'woman', 'photog'],
      new Path(c, p, { closed: false, smooth: false, step: 0.24 }),
      p.length < 360 ? 5 : 24,
      { lane: 0.7 },
    );
  (c.world.walks ??= [])[i] = { w: i, start: lines[0][30], floor: (x, z, y) => floorAt(i, x, z, y), paths: lines };
}
