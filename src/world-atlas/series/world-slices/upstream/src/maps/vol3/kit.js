import { Geo, M } from '../../world/geo.js';
import {
  S,
  hipRoof,
  lanternPaper,
  signBoard,
  bench,
  lampPost,
  table,
  chair,
  bicycle,
  awning,
  pot,
  windowAt,
} from '../../world/kit.js';
import { Path, ACT } from '../../world/life.js';
import { stroll } from '../../world/countries/common.js';
export { Geo, M, S, Path, ACT, hipRoof, lanternPaper, windowAt };
export const pi = Math.PI,
  T = 2 * pi,
  range = (n) => Array.from({ length: n }, (_, j) => j);
export const stone = S([0.32, 0.32, 0.29], M.ASHLAR),
  ivory = S([0.73, 0.68, 0.55], M.MARBLE),
  wall = S([0.69, 0.65, 0.55], M.PLASTER),
  brick = S([0.18, 0.19, 0.18], M.BRICK),
  red = S([0.51, 0.034, 0.016], M.WOOD),
  wood = S([0.16, 0.052, 0.018], M.WOOD),
  tile = S([0.067, 0.078, 0.087], M.ROOF_JP),
  gold = S([0.92, 0.43, 0.036], M.ROOF_JP),
  jade = S([0.025, 0.175, 0.14], M.PAINT),
  glass = S([0.041, 0.096, 0.115], M.GLASS),
  steel = S([0.54, 0.58, 0.6], M.METAL),
  lit = S([1, 0.44, 0.09], M.PLAIN, 0, 2),
  dark = S([0.036, 0.042, 0.045], M.METAL),
  road = S([0.065, 0.069, 0.071], M.ASPHALT),
  tower = S([0.145, 0.27, 0.32], M.TOWER, 0.1, 0.19);
export function box(g, s, x, y, z, w, h, d) {
  g.style(s);
  g.box(x, y, z, w, h, d);
}
export function pole(g, s, x, y, z, r, h, r1 = r, n = 10) {
  g.style(s);
  g.cylinder(x, y, z, r, r1, h, n);
}
export function orb(g, s, x, y, z, a, b = a, d = a, n = 12) {
  g.style(s);
  g.sphere(x, y, z, a, b, d, n, Math.max(4, n >> 1));
}
export function beam(g, s, a, b, r, n = 6) {
  g.style(s);
  g.tube([a, b], r, n);
}
export function path(g, s, pts, r, n = 6) {
  g.style(s);
  g.tube(pts, r, n);
}
export function plaque(c, g, key, x, y, z, w, h) {
  signBoard(g, c.world.atlas[key], x, y, z, w, h, { emissive: 0.16 });
}
export function tree(c, x, z, k = 'broad', s = 1) {
  c.add(k, x, null, z, c.rng() * T, s);
}
export function walk(c, pts, n = 20, y = null, act = null) {
  stroll(c.world.life, c, ['man', 'woman', 'photog'], new Path(c, pts, { closed: false, y }), n, {
    lane: 1.1,
    act,
    speed: act === ACT.run ? [2, 3] : [0.85, 1.45],
  });
}
export function fleet(c, pts, k, n = 3, speed = 3, lane = 0, scale = 1) {
  const p = new Path(c, pts, { closed: false, y: 0 }),
    life = c.world.life;
  for (let j = 0; j < n; j++) {
    const offset = ((j + 0.23) * p.length) / n,
      side = lane * (j % 2 ? 1 : -1);
    life.drive(c, k, p, {
      speed,
      offset,
      lane: side,
      scale,
      bob: 0.05,
      riders: k === 'rowboat' ? [{ kind: 'man', x: 0, y: 0.31, z: 0, act: ACT.paddle }] : null,
    });
    c.world.water.boat(
      c.i,
      (t) => {
        let o = {};
        p.at(offset + t * speed, o, side);
        return { ...o, speed };
      },
      (k === 'ferry' ? 15 : 4) * scale,
      2 * scale,
    );
  }
}
export function cars(c, pts, n = 12) {
  const p = new Path(c, pts, { closed: false, smooth: false });
  for (let j = 0; j < n; j++)
    c.world.life.drive(c, ['car', 'taxi', 'suv', 'hatch'][j % 4], p, {
      speed: 9 + (j % 3),
      lane: 2.2,
      offset: (j * 2 * p.length) / n,
      tint: c.rng.pick([
        [0.9, 0.88, 0.8],
        [0.06, 0.1, 0.15],
        [0.42, 0.09, 0.03],
        [0.75, 0.53, 0.05],
      ]),
    });
}
export function promenade(c, x, z, yaw, len, y = 3, k = 'broad') {
  c.clear(x, z, len / 2, 5, yaw);
  const g = c.geo(x, z),
    d = c.detail(x, z),
    pt = (u, v) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw)];
  g.at(x, y, z, yaw, () => box(g, stone, 0, -0.6, 0, len, 0.68, 9));
  for (let a = -len / 2 + 7; a < len / 2; a += 17) {
    let [u, v] = pt(a, -3);
    tree(c, u, v, k, 0.88);
    d.at(x, y + 0.08, z, yaw, () => {
      d.at(a, 0, 3, 0, () => lampPost(d));
      d.at(a + 2, 0, -2.6, 0, () => bench(d));
      if (a % 3 === 0) d.at(a - 2, 0, -2, 0, () => bicycle(d));
    });
  }
  walk(c, [pt(-len * 0.49, 0), pt(len * 0.49, 0)], Math.ceil(len / 5), y + 0.08, c.i === 7 ? ACT.run : null);
}
export function roof(g, w, d, y, h, s = tile, o = 1, f = 0.6, hero = false) {
  hipRoof(g, w, d, y, h, o, s, {
    flare: f,
    curve: 1.46,
    steps: hero ? 7 : 3,
    seg: hero ? 10 : 3,
    thick: hero ? 0.29 : 0.16,
  });
  if (hero) {
    const ridge = Math.max(0.1, (w - d) / 2);
    box(g, s, 0, y + h, 0, ridge * 2, 0.39, 0.46);
    for (let a of [-1, 1])
      path(
        g,
        s,
        [
          [a * ridge, y + h, 0],
          [a * (ridge + 0.27), y + h + 0.71, 0],
          [a * (ridge + 0.67), y + h + 1.44, 0],
          [a * (ridge + 0.45), y + h + 1.88, 0],
          [a * ridge, y + h + 1.71, 0],
        ],
        0.17,
      );
    for (const a of [-1, 1]) {
      const u = a * Math.max(0.1, (w - d) / 2);
      pole(g, s, u, y + h, 0, 0.36, 1.4, 0.13);
      orb(g, s, u, y + h + 0.85, 0, 0.43, 0.49, 0.23);
      for (const b of [-1, 1])
        for (let j = 0; j < 6; j++) {
          let t = j * 0.042;
          orb(
            g,
            s,
            a * ((w / 2 + o) * (1 - t) + Math.abs(u) * t),
            y + h * t ** 1.46 + f * (1 - t) ** 2.2 + 0.19,
            b * (d / 2 + o) * (1 - t),
            0.14,
            0.27,
            0.15,
            6,
          );
        }
    }
  }
}
export function rail(g, s, x, y, z, w, h = 1, spacing = 2) {
  for (let j = 0, n = Math.ceil(w / spacing); j <= n; j++)
    box(g, s, x - w / 2 + (j * w) / n, y, z, 0.16, h + 0.17, 0.16);
  for (let v of [0.38, 0.94]) box(g, s, x - w / 2 + w / 2, y + v * h, z, w, 0.11, 0.12);
}
// A recessed timber gable rises from the lower hip. The bargeboards trace both curved slopes.
function gableCrown(g, w, d, y, h, o, s) {
  const D = d / 2 + o,
    B = w / 2 + o - 0.43 * D;
  const curve = (j, a, b, dy = 0) => {
    let t = 0.43 + (0.57 * j) / 12;
    return [a * B, y + h * t ** 1.46 + 0.17 + dy, b * D * (1 - t)];
  };
  for (let a of [-1, 1]) {
    for (let b of [-1, 1]) {
      for (let j = 0; j < 12; j++) {
        let p = curve(j, a, b),
          q = curve(j + 1, a, b),
          u = curve(j, -a, b),
          v = curve(j + 1, -a, b);
        if (a === 1) {
          g.style(s);
          if (b === 1) g.quad(u, p, q, v);
          else g.quad(p, u, v, q);
        }
        const end = a * (B - 0.33),
          bottom = y + h * 0.25;
        g.style(red);
        g.quad([end, bottom, p[2]], [end, bottom, q[2]], [end, q[1], q[2]], [end, p[1], p[2]]);
        box(g, jade, end, p[1] - 0.45, (p[2] + q[2]) / 2, 0.12, 0.41, Math.abs(p[2] - q[2]) + 0.01);
      }
      path(
        g,
        s,
        range(13).map((j) => curve(j, a, b, 0.09)),
        0.22,
      );
      path(
        g,
        gold,
        range(13).map((j) => curve(j, a, b, -0.27)),
        0.085,
      );
    }
    path(
      g,
      s,
      [
        [a * B, y + h, 0],
        [a * (B + 0.3), y + h + 1.22, 0],
        [a * (B + 0.72), y + h + 1.95, 0],
        [a * B, y + h + 1.76, 0],
      ],
      0.27,
    );
  }
  box(g, s, 0, y + h + 0.17, 0, B * 2, 0.35, 0.45);
}
export function hall(
  c,
  x,
  z,
  w,
  d,
  h,
  { y = c.h(x, z), yaw = -pi / 2, s = gold, label, double = false, base = 1, open = false, onWall = false } = {},
) {
  const g = c.geo(x, z),
    m = c.detail(x, z),
    r = Math.min(8, d * 0.27),
    over = Math.min(4, d * 0.18);
  if (!onWall) c.block(x, z, w / 2, d / 2, yaw, y + base + h + r + (double ? r * 0.91 : 0));
  c.clear(x, z, w / 2 + 3, d / 2 + 3, yaw);
  g.at(x, y, z, yaw, () => {
    if (!onWall) box(g, stone, 0, -3, 0, w + 5, base + 2.8, d + 5);
    box(g, ivory, 0, base - 0.2, 0, w + 5, 0.25, d + 5);
    if (!open) box(g, red, 0, base, 0, w - 3, h, d - 3);
    for (let a of [-1, 1]) {
      for (let j = 0, n = Math.max(3, Math.round(w / 4)); j <= n; j++) {
        const u = (j / n - 0.5) * w;
        pole(g, red, u, base, (a * d) / 2, 0.26, h);
        pole(g, ivory, u, base, (a * d) / 2, 0.38, 0.4);
        box(g, jade, u, base + h - 0.9, (a * d) / 2, 1.1, 0.45, 1.1);
        box(g, wood, u, base + h - 0.5, (a * d) / 2, 2, 0.5, 1.65);
      }
      box(g, jade, 0, base + h - 1, (a * d) / 2, w, 0.96, 0.55);
      box(g, gold, 0, base + h - 0.72, (a * d) / 2, w, 0.09, 0.59);
    }
    roof(g, w, d, base + h, r, s, over, over * 0.62, true);
    if (double) {
      box(g, red, 0, base + h, 0, w * 0.78, r * 0.92, d * 0.72);
      const upper = base + h + r * 0.91,
        W = w * 0.78,
        D = d * 0.72;
      roof(g, W, D, upper, r, s, over, over * 0.7, true);
      if (['太和门', '保和殿', '神武门', '坤宁宫'].includes(label)) gableCrown(g, W, D, upper, r, over, s);
      for (let a of [-1, 1]) {
        box(g, jade, 0, upper - 1.42, (a * D) / 2, W, 0.87, 0.51);
        box(g, gold, 0, upper - 1.51, (a * D) / 2, W, 0.1, 0.54);
        for (let j = 0, n = Math.ceil(W / 3); j < n; j++) {
          let u = W * ((j + 0.5) / n - 0.5);
          box(g, glass, u, upper - r * 0.46, (a * D) / 2, W / n - 0.38, Math.max(0.4, r * 0.46 - 1.6), 0.13);
          box(g, red, u + (W / n) * 0.5, upper - r * 0.55, (a * D) / 2, 0.26, r * 0.54, 0.46);
        }
      }
    }
    if (label === '中和殿' || label === '交泰殿') {
      pole(g, gold, 0, base + h + r, 0, 0.67, 2.2, 0.28);
      orb(g, gold, 0, base + h + r + 2.31, 0, 0.54);
    }
    if (label) plaque(c, g, label, 0, base + h - 1.72, d / 2 + 1.59, Math.min(w * 0.5, 5), 1.55);
    if (!onWall)
      for (let j = 0, n = Math.ceil(base / 0.18); j < n; j++)
        box(g, ivory, 0, 0, d / 2 + 2.7 + j * 0.34, w * 0.44, base * (1 - j / n), 0.36);
  });
  // Keep these repeated carvings instanced so close views can resolve the joinery.
  const local = (u, v, k, Y, sy = 1, side = 1) =>
    c.add(
      k,
      x + u * Math.cos(yaw) + v * Math.sin(yaw),
      Y,
      z - u * Math.sin(yaw) + v * Math.cos(yaw),
      yaw + (side < 0 ? pi : 0),
      [1, sy, 1],
    );
  for (let a of [-1, 1]) {
    for (let u = -w / 2 + 2; u < w / 2 - 1; u += 2) {
      local(u, a * (d / 2 + 0.23), 'dou', y + base + h - 1.09, 1, a);
      if (!open) local(u, a * (d / 2 - 1.25), 'screen', y + base + 0.22, (h - 1.55) / 5, a);
    }
  }
  m.at(x, y + base, z, yaw, () => {
    const brass = S([0.97, 0.53, 0.07], M.GOLD),
      blue = S([0.015, 0.085, 0.31], M.PAINT);
    for (let a of [-1, 1]) {
      let z = a * (d / 2 + 0.32);
      box(m, blue, 0, h - 1.64, z, w, 0.62, 0.23);
      for (let j of [0, 0.51]) box(m, brass, 0, h - 1.64 + j, z + a * 0.14, w, 0.042, 0.044);
      for (let u = -w / 2 + 1; u < w / 2; u += 2) {
        orb(m, brass, u, h - 1.33, z + a * 0.14, 0.17, 0.17, 0.055, 6);
        for (let b of [-1, 1])
          beam(m, jade, [u + b * 0.22, h - 1.33, z + a * 0.14], [u + b * 0.87, h - 1.14, z + a * 0.14], 0.066, 4);
      }
      for (let j = 0, n = Math.max(3, Math.round(w / 4)); j <= n; j++) {
        let u = (j / n - 0.5) * w;
        for (let v of [0.42, h - 1.83, h - 1.71]) pole(m, brass, u, v, (a * d) / 2, 0.28, 0.062);
      }
      if (double) {
        let Y = h + r * 0.91;
        box(m, blue, 0, Y - 0.93, a * d * 0.362, w * 0.84, 0.86, 0.44);
        for (let u = -w * 0.4; u <= w * 0.4; u += 2.1) {
          box(m, jade, u, Y - 0.85, a * d * 0.37, 1.22, 0.46, 0.68);
          box(m, brass, u, Y - 0.55, a * d * 0.37, 1.44, 0.1, 0.77);
        }
      }
    }
    for (let a of [-1, 1]) {
      for (let u = -w / 2 + 2; u < w / 2 - 1; u += 2) {
        for (let j = 0; j < 3; j++)
          box(
            m,
            j % 2 ? jade : gold,
            u,
            h - 0.94 + j * 0.26,
            a * (d / 2 + 0.3),
            0.52 + j * 0.34,
            0.2,
            0.7 + j * 0.35,
          );
      }
      rail(m, ivory, a * w * 0.38, 0, d / 2 + 2, w * 0.23);
      lanternPaper(m, a * w * 0.32, h - 1.45, d / 2 + 0.6, { r: 0.32, h: 0.8 });
    }
  });
}
export function shop(c, x, z, yaw, label, w = 12, mode = 'old', y = c.h(x, z)) {
  const g = c.geo(x, z),
    d = c.detail(x, z),
    arc = mode === 'arc',
    bund = mode === 'lane',
    cq = mode === 'stilt',
    h = arc ? 13 + c.rng() * 2 : bund ? 10 : cq ? 8 : 5.8 + c.rng() * 2.6;
  c.block(x, z, w / 2, 5, yaw, y + h + 2);
  c.clear(x, z, w / 2, 9, yaw);
  g.at(x, y, z, yaw, () => {
    box(
      g,
      cq
        ? wood
        : bund
          ? S([0.39, 0.14, 0.074], M.BRICK)
          : S(
              c.rng.pick([
                [0.69, 0.65, 0.55],
                [0.53, 0.49, 0.38],
                [0.62, 0.61, 0.57],
                [0.41, 0.43, 0.42],
              ]),
              M.PLASTER,
            ),
      0,
      -2,
      arc ? -1 : 0,
      w,
      h + 2,
      arc ? 8 : 10,
    );
    if (arc || bund) {
      box(g, ivory, 0, h, 0, w + 0.25, 0.45, 10.4);
      box(g, stone, 0, h + 0.45, 0, w, 0.55, 0.26);
      if (arc) {
        box(g, wall, 0, 4, 4, w, 9, 2);
        for (let u = -w / 2 + 0.28; u < w / 2; u += w / 3) box(g, ivory, u, 0, 4.7, 0.52, 4, 0.52);
      }
    } else roof(g, w, 10, h, 2.3, tile, 0.58, 0.38);
    for (let a of [-1, 1])
      for (let j = 0; j < Math.floor(w / 3); j++)
        for (let v = 4.45; v < h - 0.85; v += 3.3)
          box(g, cq ? lit : glass, -w / 2 + 1.55 + j * 3, v, a * 5, 1.58, 1.58, 0.08);
    box(g, wood, 0, 0, arc ? 3 : 5, w - 0.2, 3.8, 0.18);
    plaque(c, g, label, 0, 3.28, arc ? 5.11 : 5.16, 4.3, 0.91);
    if (cq) {
      box(g, wood, 0, 3.98, 5.8, w, 0.18, 2);
      rail(g, wood, 0, 4.16, 6.7, w);
    }
  });
  d.at(x, y, z, yaw, () => {
    let f = arc ? 3.14 : 5.15;
    const variant = Math.abs(Math.round(x * 0.43 + z * 0.19)) % 5;
    if (!arc && !bund && !cq) {
      // Fire walls, timber bay windows and projecting tiled shop canopies.
      if (variant === 1 || variant === 3)
        for (let a of [-1, 1])
          for (let j = 0; j < 3; j++) {
            box(d, wall, a * (w / 2 - 0.19), h - 0.2, 0, 0.37, 1 + j * 0.93, 10.6 - j * 3.2);
            box(d, tile, a * (w / 2 - 0.19), h + 0.8 + j * 0.93, 0, 0.63, 0.15, 11 - j * 3.2);
          }
      if (variant !== 2) {
        box(d, wood, 0, 3.96, 5.56, w, 0.22, 1.42);
        rail(d, wood, 0, 4.18, 6.16, w, 1, 0.48);
        for (let t = -w / 2 + 0.4; t < w / 2; t += 2.4) {
          box(d, wood, t, 3.9, 6.12, 0.12, h - 3.8, 0.12);
          beam(d, wood, [t, 3.14, 5.09], [t, 3.97, 6.13], 0.081);
        }
        d.at(0, h, 5.9, 0.0, () => box(d, tile, 0, 0, 0, w, 0.15, 2.1), 1, 0.22);
      }
    }
    if (arc || bund) {
      for (let j = 0; j < 3; j++)
        box(d, j === 1 ? stone : ivory, 0, h - 0.2 + j * 0.26, 5.17, w + 0.12, 0.16, 0.36 + j * 0.13);
      for (let a of [-1, 1]) {
        box(d, ivory, a * (w / 2 - 0.21), 4, 5.09, 0.38, h - 4, 0.25);
        box(d, ivory, a * (w / 2 - 0.21), 3.78, 5.09, 0.68, 0.27, 0.49);
      }
    }
    if (variant % 2 === 0) {
      box(d, wood, w * 0.34, 3.04, 5.74, 0.1, 1.43, 1.18);
      for (let j = 0; j < 3; j++) box(d, lit, w * 0.34, 3.22 + j * 0.35, 5.8, 0.12, 0.09, 0.58);
    }

    for (let u = -w / 2 + 0.65; u < w / 2; u += 1.04) {
      box(d, glass, u, 0.22, f, 0.91, 2.42, 0.07);
      for (let j = 0; j < 3; j++) box(d, wood, u - 0.31 + j * 0.31, 1.72, f + 0.05, 0.035, 0.92, 0.04);
      box(d, wood, u, 2.14, f + 0.06, 1, 0.042, 0.05);
    }
    for (let a of [-1, 1]) {
      lanternPaper(d, a * 2.8, 2.85, f + 0.48);
      d.at(a * (w / 2 - 0.65), 0, 5.62, 0, () => pot(d, 0.8));
    }
    if (arc || bund)
      awning(
        d,
        0,
        2.92,
        f,
        w * 0.54,
        1.5,
        0.39,
        S(
          c.rng.pick([
            [0.6, 0.13, 0.04],
            [0.05, 0.24, 0.18],
          ]),
          M.FABRIC,
        ),
      );
    d.at(-2, 0, 6.4, 0, () => table(d));
    for (let a of [-1, 1]) d.at(-2 + a * 0.76, 0, 6.4, (-a * pi) / 2, () => chair(d));
    if (c.rng() < 0.45) d.at(3, 0, 6.2, 0, () => bicycle(d));
    for (let j = 0; j < Math.floor(w / 3); j++)
      for (let v = 4.45; v < h - 0.85; v += 3.3) {
        let u = -w / 2 + 1.55 + j * 3;
        box(d, wood, u, v, 5.07, 0.085, 1.6, 0.06);
        box(d, wood, u, v + 0.94, 5.07, 1.6, 0.08, 0.07);
        box(d, ivory, u, v - 0.09, 5.06, 1.85, 0.12, 0.25);
      }
  });
  c.world.life.person(c, 'woman', x + Math.sin(yaw) * 6, y, z + Math.cos(yaw) * 6, yaw);
}
export function office(c, x, z, w, d, h, y = c.h(x, z), style = tower) {
  const g = c.geo(x, z);
  c.block(x, z, w / 2, d / 2, 0, y + h);
  c.clear(x, z, w / 2, d / 2);
  box(g, stone, x, y - 14, z, w + 3, 18, d + 3);
  box(g, style, x, y + 4, z, w, h - 4, d);
  for (let j = 8; j < h; j += 7) box(g, dark, x, y + j, z, w + 0.22, 0.38, d + 0.22);
  for (let j = 0; j < 4; j++) box(g, steel, x - w * 0.35 + j * w * 0.22, y + h, z + d * 0.33, 2, 1.6, 2);
  box(g, steel, x, y + h, z, w + 0.3, 0.8, d + 0.3);
  box(g, stone, x, y + h, z, w * 0.47, 3, d * 0.44);
  for (let a of [-1, 1]) {
    for (let b of [-1, 1]) box(g, steel, x + a * (w / 2 - 0.4), y, z + (b * d) / 2, 0.83, h, 0.92);
    box(g, steel, x, y, z + (a * d) / 2, w, 0.7, 0.4);
  }
}
