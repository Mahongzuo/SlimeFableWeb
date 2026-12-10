import { Geo, M, srgb } from '../../world/geo.js';
import {
  S,
  windowAt,
  doorAt,
  hipRoof,
  gableRoof,
  awning,
  balconyAt,
  umbrella,
  bench,
  table,
  chair,
  pot,
  barrel,
  crate,
  lampPost,
  signBoard,
  bicycle,
} from '../../world/kit.js';
import {
  P,
  T,
  box,
  cyl,
  rod,
  vault,
  spin,
  ring,
  wood,
  slate,
  stone,
  ivory,
  glass,
  iron,
  gold,
  red,
  pave,
  lawn,
  shade,
  column,
} from '../vol2/masonry.js';
export {
  Geo,
  M,
  S,
  windowAt,
  doorAt,
  hipRoof,
  gableRoof,
  awning,
  balconyAt,
  umbrella,
  bench,
  table,
  chair,
  pot,
  barrel,
  crate,
  lampPost,
  signBoard,
  bicycle,
  P,
  T,
  box,
  cyl,
  rod,
  vault,
  spin,
  ring,
  wood,
  slate,
  stone,
  ivory,
  glass,
  iron,
  gold,
  red,
  pave,
  lawn,
  shade,
  column,
};
export const paint = (hex, m = M.PLASTER, e = 0) => S(srgb(hex), m, 0, e),
  white = paint('#f9f5e7'),
  blue = paint('#177295'),
  teal = paint('#28b2b0', M.MOSAIC),
  clay = paint('#bd6742', M.MUDBRICK),
  brick = paint('#964332', M.BRICK),
  light = paint('#ffbd62', M.LAMP, 1.2),
  ruby = paint('#bf2724'),
  jade = paint('#16795c'),
  water = paint('#278697', M.WATER),
  thatch = paint('#79613f', M.THATCH),
  steel = paint('#ccd9df', M.METAL),
  sky = paint('#457995', M.GLASS),
  basalt = paint('#443f3c', M.ROCK);
export const { sin, cos, abs, max, min, hypot } = Math;
export function ball(g, s, x, y, z, r, h = r, d = r, n = 10) {
  g.style(s);
  g.sphere(x, y, z, r, h, d, n, 7);
}
export function move(c, x, y, z, build, animate) {
  const g = new Geo();
  build(g);
  const m = c.mesh(g);
  m.position.set(x, y, z);
  c.on((t) => animate(t, m));
  return m;
}
export function profile(g, s, x, z, pts, n = 24) {
  for (let j = 1; j < pts.length; j++) {
    const [y, r] = pts[j - 1],
      [Y, R] = pts[j];
    cyl(g, s, x, y, z, r, Y - y, n, R);
  }
}
export function spire(g, x, y, z, h, r, s = gold, n = 12) {
  profile(
    g,
    s,
    x,
    z,
    [
      [y, r],
      [y + h * 0.11, r * 0.83],
      [y + h * 0.16, r * 0.92],
      [y + h * 0.52, r * 0.23],
      [y + h, 0.025],
    ],
    n,
  );
}
export function arcade(g, s, x, y, z, n, w, h, d = 1, trim = ivory) {
  for (let j = 0; j <= n; j++) {
    const a = x + (j - n / 2) * w;
    box(g, s, a, y, z, w * 0.17, h, d);
    if (j < n) vault(g, s, a + w / 2, y + h - w * 0.53, z, w * 0.415, d, w * 0.53, 11, trim);
  }
}
export function pool(g, x, y, z, w, d, s = teal) {
  box(g, ivory, x, y - 0.38, z, w + 0.56, 0.35, d + 0.56);
  box(g, s, x, y - 0.04, z, w, 0.06, d);
  for (let k of [-1, 1]) {
    box(g, white, x + (k * (w + 0.23)) / 2, y - 0.04, z, 0.22, 0.16, d + 0.45);
    box(g, white, x, y - 0.038, z + (k * (d + 0.23)) / 2, w, 0.16, 0.22);
  }
}
export function pergola(g, x, y, z, w, d, h = 3) {
  for (let a of [-1, 1]) for (let b of [-1, 1]) box(g, wood, x + a * w * 0.47, y, z + b * d * 0.46, 0.19, h, 0.19);
  for (let b of [-1, 1]) box(g, wood, x, y + h - 0.12, z + b * d * 0.46, w, 0.2, 0.17);
  for (let j = 0; j <= w * 2; j++) box(g, wood, x - w / 2 + j * 0.5, y + h + 0.065, z, 0.18, 0.14, d + 0.33);
}
export function bloom(g, x, y, z, k = 0) {
  g.at(x, y, z, 0, () => pot(g, 1.3));
  ball(g, lawn, x, y + 0.58, z, 0.42, 0.38, 0.42, 7);
  for (let j = 0; j < 6; j++)
    ball(
      g,
      [ruby, gold, white][k % 3],
      x + 0.31 * sin(j),
      y + 0.81 + 0.12 * sin(j * 5),
      z + 0.31 * cos(j),
      0.109,
      0.1,
      0.11,
      5,
    );
}
export function cafe(g, x, y, z, k = 0) {
  g.at(x, y, z, k * 0.56, () => {
    table(g);
    for (let a of [-1, 1]) g.at(a * 0.91, 0, 0, (-a * P) / 2, () => chair(g));
    umbrella(g, [red, blue, jade, ivory][k % 4].c, { r: 1.56 });
    bloom(g, 1.53, 0, 0.65, k);
  });
}
export function panes(g, w, d, h, ny, nx, s = glass, y = 0) {
  for (let k = 0; k < 4; k++)
    g.at(0, y, 0, (k * P) / 2, () => {
      let a = k % 2 ? d : w,
        b = k % 2 ? w : d,
        n = Math.max(1, Math.round((nx * a) / w));
      for (let j = 0; j < ny; j++)
        for (let u = 0; u < n; u++)
          box(
            g,
            s,
            ((u + 0.5 - n / 2) * a) / n,
            ((j + 0.22) * h) / ny,
            b / 2 + 0.041,
            (a / n) * 0.53,
            (h / ny) * 0.57,
            0.1,
          );
    });
}
export function hall(g, s, x, y, z, w, d, h, roof = slate) {
  g.at(x, y, z, 0, () => {
    box(g, s, 0, 0, 0, w, h, d);
    panes(g, w, d, h, Math.max(1, Math.round(h / 4)), Math.ceil(w / 4));
    box(g, ivory, 0, h - 0.42, 0, w + 0.64, 0.45, d + 0.64);
    if (roof) hipRoof(g, w, d, h, 0.23 * d, 0.49, roof, { steps: 1, seg: 1 });
  });
}
export function fountain(g, x, y, z, r) {
  cyl(g, ivory, x, y, z, r, 0.6, 36);
  cyl(g, water, x, y + 0.59, z, r - 0.22, 0.05, 36);
  ringAt(g, x, y + 0.6, z, r);
  cyl(g, stone, x, y + 0.61, z, 0.31, 1.9);
  cyl(g, ivory, x, y + 2.25, z, 0.38, 0.49, 20, 1.4);
  for (let j = 0; j < 9; j++) {
    const a = (j * T) / 9;
    g.style(steel);
    g.tube(
      Array.from({ length: 12 }, (_, l) => {
        let t = l / 11;
        return [x + sin(a) * t * r * 0.78, y + 2.77 + 3 * t - 5.1 * t * t, z + cos(a) * t * r * 0.78];
      }),
      0.043,
      5,
    );
  }
}
function ringAt(g, x, y, z, r) {
  g.at(x, y, z, 0, () => ring(g, stone, r, 0, 0.16, 0.21, 32));
}
