import { M } from '../../world/geo.js';
import { S } from '../../world/kit.js';
export const P = Math.PI,
  T = P * 2,
  stone = S([0.61, 0.49, 0.35], M.ASHLAR),
  ivory = S([0.81, 0.74, 0.59], M.MARBLE),
  shade = S([0.34, 0.28, 0.21], M.ASHLAR),
  iron = S([0.041, 0.055, 0.064], M.METAL),
  slate = S([0.082, 0.105, 0.14], M.ROOF_JP),
  glass = S([0.046, 0.105, 0.133], M.GLASS),
  wood = S([0.18, 0.067, 0.025], M.WOOD),
  red = S([0.46, 0.095, 0.038], M.ROOF_TILE),
  gold = S([0.91, 0.48, 0.073], M.GOLD),
  lawn = S([0.12, 0.25, 0.06], M.TURF),
  pave = S([0.39, 0.34, 0.28], M.COBBLE);
export function box(g, s, ...v) {
  g.style(s);
  g.box(...v);
}
export function cyl(g, s, x, y, z, r, h, n = 24, top = r) {
  g.style(s);
  g.cylinder(x, y, z, r, top, h, n);
}
export function rod(g, s, a, b, r = 0.08, n = 6) {
  g.style(s);
  g.tube([a, b], r, n);
}
export function spin(g, n, r, y, fn, phase = 0) {
  for (let i = 0; i < n; i++) {
    let a = (T * i) / n + phase;
    g.at(Math.sin(a) * r, y, Math.cos(a) * r, a, () => fn(i, a));
  }
}
export function ring(g, s, r, y, h, w, n = 48, start = 0, end = T) {
  g.style(s);
  for (let i = 0; i < n; i++) {
    let a = start + ((end - start) * i) / n,
      b = start + ((end - start) * (i + 1)) / n;
    const pt = (a, d) => [Math.sin(a) * d, Math.cos(a) * d];
    g.prism([pt(a, r), pt(b, r), pt(b, r - w), pt(a, r - w)], y, y + h, { bottom: true });
  }
}
// Extrude each voussoir through the wall. Leave the intrados open in both directions.
export function vault(g, s, x, y, z, r, d, top, n = 20, trim = ivory) {
  g.at(x, y, z, 0, () => {
    for (let i = 0; i < n; i++) {
      let a = (i * P) / n,
        b = ((i + 1) * P) / n;
      const p = (a, r) => [Math.cos(a) * r, Math.sin(a) * r],
        u = p(a, r),
        v = p(b, r);
      g.at(
        0,
        0,
        d / 2,
        0,
        () => {
          g.style(s);
          g.prism([u, v, [v[0], top], [u[0], top]], 0, d, { bottom: true });
          if (trim) {
            g.style(trim);
            const R = r * 1.105;
            g.prism(
              [p(a + 0.004, r * 0.995), p(b - 0.004, r * 0.995), p(b - 0.004, R), p(a + 0.004, R)],
              -0.09,
              d + 0.09,
              { bottom: true },
            );
          }
        },
        1,
        -P / 2,
      );
    }
  });
}
export function column(g, x, z, h, r, s = ivory) {
  cyl(g, s, x, 0, z, r * 1.42, h * 0.07, 12);
  cyl(g, s, x, h * 0.065, z, r, h * 0.84, 12, r * 0.85);
  cyl(g, s, x, h * 0.89, z, r * 0.95, h * 0.06, 12, r * 1.45);
  box(g, s, x, h * 0.95, z, r * 2.9, h * 0.05, r * 2.9);
}
export function atSite(c, x, y, z, draw, yaw = 0) {
  const g = c.geo(x, z),
    d = c.detail(x, z);
  g.at(x, y, z, yaw, () => d.at(x, y, z, yaw, () => draw(g, d)));
}
