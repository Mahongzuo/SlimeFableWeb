import {
  P,
  T,
  M,
  paint,
  box,
  cyl,
  rod,
  white,
  wood,
  stone,
  shade,
  slate,
  red,
  brick,
  clay,
  ivory,
  glass,
  iron,
  jade,
  blue,
  ruby,
  sky,
  gold,
  thatch,
  hipRoof,
  gableRoof,
  arcade,
  ball,
  ring,
  spin,
  vault,
  move,
  panes,
  profile,
  spire,
  pool,
  pergola,
  bloom,
  cafe,
  hall,
  fountain,
  light,
  basalt,
  steel,
  teal,
  water,
  pave,
  lawn,
  barrel,
  crate,
  column,
  bench,
  chair,
  table,
  umbrella,
  sin,
  cos,
  abs,
  max,
  min,
  hypot,
} from './kit.js';
import { stall, mill } from '../../world/countries/common.js';

function mosaic(g, x, y, z, w, d) {
  box(g, ivory, x, y, z, w, 0.1, d);
  for (let j = -8; j <= 8; j++)
    for (let k = -8; k <= 8; k++)
      g.at(x + (j * w) / 18, y + 0.1, z + (k * d) / 18, P / 4, () =>
        box(g, [blue, teal, gold, jade][(abs(j * k) + abs(j) + abs(k)) % 4], 0, 0, 0, w / 26, 0.035, d / 26),
      );
}
function court(g, w, d, s, h) {
  mosaic(g, 0, 0, 0, w * 0.61, d * 0.59);
  fountain(g, 0, 0.145, 0, 3.2);
  for (let side = 0; side < 4; side++)
    g.at(0, 0, 0, (side * P) / 2, () => {
      let a = side % 2 ? d : w,
        b = side % 2 ? w : d,
        n = Math.floor((a - 14) / 4);
      if (side === 2 && w === 42) {
        for (let t of [-1, 1]) box(g, s, (t * (a + 5)) / 4, 0, -b / 2 + 1, (a - 5) / 2, 2 * h, 2);
        vault(g, s, 0, 3, -b / 2 + 1, 2.5, 2, 2 * h - 3, 18);
      } else box(g, s, 0, 0, -b / 2 + 1, a, 2 * h, 2);
      for (let level = 0; level < 2; level++) {
        let y = level * h;
        arcade(g, s, 0, y, -b / 2 + 7, n, (a - 14) / n, h - 0.28, 0.75, ivory);
        box(g, teal, 0, y + h - 0.28, -b / 2 + 4, a - 0.03, 0.26, 8.21);
        for (let j = 0; j < n; j++) {
          let x = ((j + 0.5 - n / 2) * (a - 14)) / n;
          if (side === 2 && w === 42 && !level && abs(x) < 4) continue;
          box(g, wood, x, y + 0.2, -b / 2 + 2.06, 2, 2.97, 0.14);
          for (let k = -3; k <= 3; k++) box(g, gold, x + k * 0.26, y + 0.4, -b / 2 + 2.15, 0.038, 2.61, 0.04);
          ball(g, light, x, y + 3.14, -b / 2 + 7.7, 0.14, 0.25, 0.14, 6);
          if (!level) bloom(g, x, y + 0.04, -b / 2 + 8.6, j);
        }
      }
      if (side === 1)
        for (let j = 0; j < 54; j++)
          box(g, stone, -10 + j * 0.32, 0, -b / 2 + 4, 0.32, ((j + 1) * h * 2) / 54, 2.32);
      if (side === 0) {
        pergola(g, 0, h * 2, -b / 2 + 4, 13, 5);
        for (let j = 0; j < 3; j++) cafe(g, j * 4 - 4, h * 2, -b / 2 + 4, j);
      }
    });
}
function kasbah(g, x, z, h, w) {
  box(g, clay, x, 0, z, w, h, w);
  panels(g, x, z, h, w);
  for (let a of [-1, 1])
    for (let b of [-1, 1]) {
      let X = x + a * w * 0.45,
        Z = z + b * w * 0.45;
      box(g, clay, X, 0, Z, 5, h + 4, 5);
      for (let j = 0; j < 5; j++) {
        box(g, shade, X - 2 + j, h + 4, Z + 2, 0.43, 0.66, 0.7);
        box(g, brick, X - 2 + j, h + 1, Z + 2.53, 0.55, 0.84, 0.09);
      }
      for (let j = 0; j < 3; j++) box(g, glass, X, h * 0.33 + j * 2, Z + 2.54, 0.47, 1, 0.12);
    }
}
function panels(g, x, z, h, w) {
  for (let j = 0; j < 7; j++) box(g, wood, x + ((j - 3) * w) / 9, h * 0.35, z + w / 2 + 0.06, 0.81, 2, 0.14);
}
export function morocco(c, g, n, X, Y, Z) {
  if (n === 'minaret') {
    // Parallel tiled prayer hall roofs with a raised central nave.
    box(g, clay, 14, 0, -4, 76, 8.9, 54);
    arcade(g, stone, 14, 0, 24, 17, 4.35, 8, 2);
    for (let j = -4; j <= 4; j++)
      g.at(14 + j * 8.38, 0, -4, P / 2, () => {
        gableRoof(g, 54, 8.36, 8.89, j === 0 ? 5.2 : 3.2, 0.15, paint('#23634f', M.ROOF_TILE), { gable: stone });
        if (j === 0) for (let k of [-1, 1]) spire(g, k * 25, 14, 0, 2, 0.21);
      });
    for (let a of [-1, 1])
      for (let j = -6; j <= 6; j++) box(g, wood, 14 + a * 38.04, 2, j * 3.8 - 4, 0.13, 3, 1.3);
    g.at(-33, 0, 14, 0, () => {
      box(g, stone, 0, 0, 0, 13, 55, 13);
      for (let a = 0; a < 4; a++)
        g.at(0, 0, 0, (a * P) / 2, () => {
          for (let j = 0; j < 3; j++) {
            arcade(g, clay, 0, 9 + j * 13, 6.72, 3, 3.6, 10, 0.56);
            for (let k = -1; k <= 1; k++) box(g, wood, k * 3.6, 11 + j * 13, 6.55, 1.52, 4, 0.09);
          }
          for (let k = -6; k <= 6; k++) {
            box(g, k % 2 ? teal : blue, k, 51, 6.56, 0.98, 2, 0.15);
            box(g, stone, k, 55, 6, 0.55, 0.95, 0.72);
          }
        });
      box(g, clay, 0, 55, 0, 6, 9, 6);
      ball(g, gold, 0, 64, 0, 3);
      for (let j = 0; j < 3; j++) ball(g, gold, 0, 68 + j * 2, 0, 1 - j * 0.22);
      rod(g, gold, [0, 65, 0], [0, 77, 0], 0.14);
    });
  }
  if (n === 'gate')
    g.at(0, 0, 0, P / 2, () => {
      arcade(g, clay, 0, 0, 0, 1, 15, 18, 6);
      for (let a of [-1, 1]) {
        kasbah(g, a * 14, 0, 15, 10);
        box(g, clay, a * 39, 0, 0, 39, 8, 3);
        for (let j = 0; j < 19; j++) box(g, clay, a * (20 + j * 2), 8, 0, 1, 0.72, 3);
      }
    });
  if (n === 'riad' || n === 'bahia')
    court(g, n === 'riad' ? 42 : 78, n === 'riad' ? 40 : 56, n === 'riad' ? clay : ivory, 4.45);
  if (n === 'garden') {
    let cobalt = paint('#1441bd');
    hall(g, cobalt, 0, 0, -14, 35, 14, 9, null);
    pool(g, 0, 0.38, 7, 7, 24);
    for (let a of [-1, 1])
      for (let j = 0; j < 12; j++) {
        c.add('datepalm', X + a * (10 + (j % 3) * 6), Y, Z + j * 5 - 30, j, 0.83);
        bloom(g, a * 5, 0, j * 2, j);
      }
  }
  if (n === 'ksar')
    for (let a = -2; a <= 2; a++)
      for (let b = -1; b <= 1; b++)
        kasbah(g, a * 19 + 3 * sin(b * 7 + a), b * 23, 9 + (1 - b) * 5 + 5 * cos(a), 15);
  if (n === 'souk' || n === 'square') {
    let market = n === 'souk';
    for (let a of [-1, 1])
      for (let j = 0; j < (market ? 19 : 12); j++) {
        let x = (j - (market ? 9 : 5.5)) * 4.55,
          z = market ? -6 + a * 4 : a * 26;
        stall(c, X + x, Z + z, a === 1 ? P : 0, { y: Y, goods: ['spice', 'fruit', 'pottery'][j % 3] });
        if (market) {
          box(g, clay, x, 0, z + a * 6, 4.54, 6 + (j % 4), 8);
          box(g, paint('#b53d30', M.CARPET), x, 0.01, z - a, 2, 0.05, 1.8);
          if (a > 0 && j % 5 !== 0) {
            box(g, [red, ivory, jade][j % 3], x, 4.4 + 0.2 * sin(j), -6, 4.35, 0.09, 10);
            for (let k = -4; k <= 4; k++) box(g, wood, x + k * 0.5, 4.3, -6, 0.075, 0.14, 11);
          }
        } else cafe(g, x, 0, z - a * 5, j);
      }
    mill(c.world.life, c, ['man', 'woman'], X, Z, market ? 40 : 52, market ? 2 : 18, market ? 51 : 173, { y: Y });
  }
  if (n === 'oasis')
    for (let j = 0; j < 8; j++) {
      pergola(g, j * 9 - 33, 0, 0, 7, 5);
      box(g, j % 2 ? red : ivory, j * 9 - 33, 3.21, 0, 7.2, 0.13, 5.4);
    }
}
export function cabin(g, x, z, w, h, s) {
  g.at(x, 0, z, 0, () => {
    box(g, s, 0, 0, 0, w, h, 15);
    g.at(0, 0, 0, P / 2, () => gableRoof(g, 15, w, h, w * 0.46, 0.27, slate, { gable: s }));
    for (let j = -10; j <= 10; j++) box(g, s, (j * w) / 22, 0, 7.52, 0.047, h, 0.07);
    for (let j = 0; j < 3; j++)
      for (let k = -1; k <= 1; k++) {
        let y = 0.8 + (j * h) / 3,
          x = k * w * 0.3;
        box(g, white, x, y, 7.59, 1.7, 2, 0.12);
        box(g, glass, x, y + 0.12, 7.68, 1.48, 1.76, 0.08);
        box(g, white, x, y + 0.16, 7.74, 0.07, 1.7, 0.07);
        box(g, white, x, y + 1, 7.74, 1.45, 0.07, 0.07);
      }
    box(g, wood, 0, 0, 7.85, 2.07, 3.12, 0.17);
    box(g, brick, 2, h, -4, 0.78, 4.9, 0.79);
    ball(g, white, 0, h + 1.4, 7.55, 0.77, 0.77, 0.08);
    barrels(g, w);
  });
}
function barrels(g, w) {
  for (let j = 0; j < 3; j++) g.at(w * 0.31 + j * 0.36, 0, 8.4 + (j % 2) * 0.77, 0, () => barrel(g));
}
export function norway(c, g, n, X, Y, Z) {
  if (n === 'wharf' || n === 'village') {
    for (let j = -6; j <= 6; j++) {
      let x = j * 11.2,
        z = 2 * sin(j * 4),
        s = n === 'village' ? brick : [brick, paint('#d89a3a', M.BOARDS), white, red, jade][(j + 6) % 5];
      cabin(g, x, z, 10.5, n === 'village' ? 7 : 10 + (j % 3), s);
      box(g, wood, x, -0.37, 22, 10.85, 0.36, 28);
      for (let a of [-1, 1]) for (let t = 11; t <= 34; t += 6) cyl(g, wood, x + a * 4.9, -11, t, 0.19, 11.4, 8);
      if (j % 3 === 0)
        for (let u = 0; u < 5; u++) {
          let z = 13 + u * 1.3;
          for (let a of [-1, 1]) rod(g, wood, [x + a * 1.4, 0, z], [x, 3, z], 0.09);
          rod(g, wood, [x, 2.8, 13], [x, 2.8, 19], 0.1);
        }
    }
  }
  if (n === 'fish') for (let j = -7; j <= 7; j++) stall(c, X + j * 5, Z + 6, 0, { goods: 'fish', y: Y });
  if (n === 'church') {
    for (let j = 0; j < 5; j++) {
      let w = 31 * 0.74 ** j,
        y = j * 7;
      box(g, wood, 0, y, 0, w, 6, w * 0.81);
      hipRoof(g, w, w * 0.81, y + 5, 7, 1.7, slate, { flare: 0.6, curve: 1.17 });
      for (let a of [-1, 1]) spire(g, a * w * 0.21, y + 11, 0, 3, 0.44, wood);
    }
    spire(g, 0, 40, 0, 12, 2, slate);
    arcade(g, wood, 0, 0, 13, 7, 4, 5, 0.67, shade);
  }
  if (n === 'lookout') {
    box(g, wood, 0, -2, 8, 23, 2, 28);
    for (let a of [-1, 1]) rod(g, iron, [a * 11, 1, 0], [a * 11, 1, 22], 0.07);
  }
  if (n === 'station') hall(g, brick, 0, 0, 0, 21, 14, 7);
}
export function cable(c, pts, rail = false) {
  const g = c.geo(pts[0][0], pts[0][2]);
  for (let j = 1; j < pts.length; j++) {
    let p = pts[j - 1],
      q = pts[j];
    for (let a of [-1, 1]) rod(g, iron, [p[0], p[1], p[2] + a], [q[0], q[1], q[2] + a], rail ? 0.12 : 0.058);
    if (rail) rod(g, shade, [p[0], p[1] - 0.88, p[2]], [q[0], q[1] - 0.88, q[2]], 1.35, 8);
    if (j % 4 === 0) cyl(g, iron, q[0], c.h(q[0], q[2]) - 1, q[2], 0.39, q[1] - c.h(q[0], q[2]) + 1, 9);
  }
  for (let j = 0; j < (rail ? 1 : 7); j++)
    move(
      c,
      0,
      0,
      0,
      (g) => {
        box(g, ruby, 0, rail ? 0.12 : -4, 0, rail ? 8 : 3, 2.65, 2.65);
        box(g, glass, 0, rail ? 1 : -3, 0, rail ? 8.03 : 3.03, 1.26, 2.7);
        if (!rail) rod(g, iron, [0, -2, 0], [0, 0, 0], 0.09);
      },
      (t, m) => {
        let d = (0.5 - 0.5 * cos(t * 0.065 + (j * T) / 7)) * (pts.length - 1),
          a = min(pts.length - 2, Math.floor(d)),
          p = pts[a],
          q = pts[a + 1];
        m.position.set(...p.map((v, k) => v + (q[k] - v) * (d - a)));
        m.rotation.y = Math.atan2(p[2] - q[2], q[0] - p[0]);
      },
    );
}
export function falls(c) {
  for (let j = 0; j < 7; j++) {
    let x = 1440 + j * 10,
      z = 155;
    while (c.h(x, z) < 2 && z < 400) z++;
    let pts = [];
    for (let k = 0; k < 75 + (j % 3) * 12; k++) {
      let X = x + 1.9 * sin(k * 0.17 + j),
        Z = z + k - 4;
      pts.push([X, max(0.1, c.h(X, Z) + 1.9), Z]);
    }
    let g = c.geo(x, z);
    g.style(paint('#d1ebf3', M.ICE, 0.12));
    g.tube(pts, 1.12 + (j % 3) * 0.28, 9);
    for (let k = 0; k < 8; k++) ball(g, white, x + sin(k) * 2, 0.24, z - 4 + cos(k) * 2, 1, 0.48, 1);
  }
  cable(
    c,
    Array.from({ length: 41 }, (_, j) => {
      let x = 1260 + 7.4 * j,
        z = -91 - 5.2 * j;
      return [x, max(c.h(x, z) + 5, 14 + j * 3), z];
    }),
    true,
  );
}
