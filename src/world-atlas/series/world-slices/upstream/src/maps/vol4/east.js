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

import { cable } from './atlasNorth.js';
import { rice, palm } from './terrain.js';
import { clearance, inLand } from './survey.js';
function glassTower(g, x, z, w, d, h, k) {
  g.at(x, 0, z, k * 0.13, () => {
    let s = [glass, sky, blue, steel][k % 4];
    box(g, s, 0, 0, 0, w, h, d);
    for (let j = 3; j < h; j += 4) box(g, steel, 0, j, 0, w + 0.2, 0.23, d + 0.2);
    for (let a of [-1, 1]) for (let j = -3; j <= 3; j++) box(g, ivory, (j * w) / 6, 0, (a * d) / 2, 0.22, h, 0.42);
    box(g, shade, 0, h, 0, w * 0.48, 4, d * 0.55);
    if (k % 2) spire(g, 0, h + 4, 0, h * 0.19, 1.3, steel);
  });
}
function burj(g) {
  for (let tier = 0; tier < 24; tier++) {
    let y = tier * 26,
      R = 27 - tier * 0.83;
    cyl(g, sky, 0, y, 0, R, 26, 36);
    for (let a = 0; a < 3; a++)
      g.at(0, y, 0, (a * T) / 3, () => {
        let d = max(2, 68 - 2.92 * tier - ((tier + a) % 3) * 3),
          w = R * 1.37;
        box(g, glass, 0, 0, d / 2, w, 26, d);
        cyl(g, sky, 0, 0, d, w / 2, 26, 22);
        for (let j = 0; j < 7; j++) {
          cyl(g, steel, 0, j * 3.71, d, w / 2 + 0.16, 0.36, 22);
          box(g, steel, 0, j * 3.71, d * 0.55, w + 0.29, 0.37, d * 0.88);
          if (!a) cyl(g, steel, 0, j * 3.71, 0, R + 0.11, 0.33, 36);
        }
        for (let j = 0; j <= 12; j++) {
          let u = ((j - 6) * P) / 12;
          rod(
            g,
            steel,
            [(w * 0.5 + 0.15) * sin(u), 0, d + (w * 0.5 + 0.15) * cos(u)],
            [(w * 0.5 + 0.15) * sin(u), 26, d + (w * 0.5 + 0.15) * cos(u)],
            0.18,
          );
        }
        for (let b of [-1, 1])
          for (let j = 0; j < 8; j++) box(g, steel, (b * w) / 2, 0, (d * j) / 8, 0.45, 26, 0.24);
      });
  }
  profile(
    g,
    steel,
    0,
    0,
    [
      [624, 9],
      [655, 7],
      [656, 5],
      [700, 4],
      [701, 2.6],
      [755, 1.6],
      [828, 0.21],
    ],
    22,
  );
}
function museum(g) {
  const p = (a, b) => {
    let r = 13 + 5 * sin(a),
      u = 36 + r * cos(b);
    return [u * cos(a) + 8 * sin(a), 42 + 0.82 * u * sin(a), r * 1.46 * sin(b)];
  };
  for (let j = 0; j < 100; j++)
    for (let k = 0; k < 40; k++) {
      let a = (j * T) / 100,
        b = (k * T) / 40,
        A = a + T / 100,
        B = b + T / 40;
      g.style(steel);
      g.quad(p(a, b), p(A, b), p(A, B), p(a, B));
      if (k % 4 === 1) {
        const q = (t) => {
          let v = b + 0.13 * sin(t * 19) + 0.11 * sin(t * 51),
            [x, y, z] = p(t, v);
          return [x * 1.005, 42 + (y - 42) * 1.008, z * 1.025];
        };
        rod(g, iron, q(a), q(A), 0.27);
        if (j % 4 === 0) ball(g, iron, ...q(a), 0.52);
      }
    }
}
export function dubai(c, g, n, X, Y, Z) {
  if (n === 'burj') burj(g);
  if (n === 'museum') museum(g);
  if (n === 'frame') {
    for (let a of [-1, 1]) {
      box(g, gold, a * 32, 0, 0, 10, 150, 11);
      for (let j = 0; j < 25; j++) ball(g, shade, a * 32, 3 + j * 6, 5.57, 3, 2, 0.09);
    }
    box(g, gold, 0, 140, 0, 56, 10, 11);
    box(g, glass, 0, 143, 5.57, 55, 3, 0.16);
  }
  if (n === 'mall') {
    hall(g, ivory, 0, 0, 0, 161, 96, 21, null);
    ball(g, sky, 0, 22, 0, 56, 12, 29, 36);
    arcade(g, stone, 0, 0, 49, 22, 7, 10, 1);
  }
  if (n === 'sail') {
    for (let j = 0; j < 59; j++) {
      let t = j / 59,
        w = 41 * (1 - t * 0.91) + 13 * sin(P * t),
        z = 26 * sin(P * t);
      box(g, sky, 0, j * 4.8, 0, w * 1.6, 4.8, 32);
      box(g, white, 0, j * 4.8, z + 16, w * 2, 4.78, 1);
      for (let a of [-1, 1]) {
        rod(g, white, [a * w, j * 4.8, z + 16], [a * (w - 0.55), j * 4.8 + 5, z + 16 + 1.35 * cos(P * t)], 1.6);
        rod(g, steel, [a * w, j * 4.8, z + 16], [0, j * 4.8, -18], 0.27);
      }
    }
    spire(g, 0, 280, 0, 41, 1.8, steel);
    cyl(g, jade, 0, 210, -36, 14, 2);
    rod(g, white, [0, 190, -12], [0, 211, -36], 2);
  }
  if (n === 'atlantis') {
    for (let a of [-1, 1]) {
      hall(g, clay, a * 46, 0, 0, 62, 32, 73, red);
      for (let j = 0; j < 4; j++) spire(g, a * (20 + 18 * j), 78, 0, 26, 6, stone);
    }
    vault(g, clay, 0, 30, 0, 15, 30, 44, 30);
    spire(g, 0, 74, 0, 25, 9, stone);
  }
  if (n === 'wind')
    for (let a of [-1, 1])
      for (let b of [-1, 1]) {
        hall(g, stone, a * 27, 0, b * 18, 39, 24, 9, null);
        box(g, ivory, a * 27, 9, b * 18, 8, 10, 8);
        arcade(g, stone, a * 27, 12, b * 18 + 4, 3, 2.3, 6, 0.51);
        pergola(g, a * 5.7, 0, b * 17, 6, 17);
      }
}
export function skyline(c) {
  const r = c.rng,
    i = c.i,
    g = c.geo(1600, -260);
  for (let j = 0; j < 480; j++) {
    let x = i === 4 ? 1180 + r() * 752 : 1500 + r() * 373,
      z = i === 4 ? -64 - r() * 320 : -91 - r() * 241,
      w = 17 + r() * 21;
    if (
      !c.free(x, z, w * 0.79 + 4) ||
      c.h(x, z) < 4 ||
      c.h(x, z) > 17 ||
      (i === 4 && hypot(x - 1610, z + 56) < 100)
    )
      continue;
    let y = c.h(x, z) - 1,
      h = 32 + r() ** 2 * (i === 4 ? 196 : 100);
    c.reserve(x, z, w * 0.7, w * 0.7, 'office');
    c.block(x, z, w * 0.61, w * 0.61, 0, y + h);
    c.geo(x, z).at(x, y, z, 0, () => glassTower(c.geo(x, z), 0, 0, w, w * 0.86, h, j % 6));
  }
  if (i !== 4) return;
  for (let j = 0; j < 8; j++)
    for (let a of [-1, 1])
      for (let u = 30; u < 200; u += 18) {
        let x = 1850 + a * u,
          z = 224 + j * 42 + u * 0.29 - u * u * 0.00115;
        if (palm(x, z) > -5 || !inLand(i, x, z, 8)) continue;
        let g = c.geo(x, z);
        g.at(x, 4.2, z, 0, () => {
          hall(g, white, 0, -0.5, -2, 10, 8, 6, null);
          pool(g, 0, 0.36, 4.1, 7, 3);
          pergola(g, 0, 5.8, -2, 6, 4);
        });
        c.add('datepalm', x + 6, null, z, 0, 0.61);
      }
  for (let j = 0; j < 42; j++) {
    let a = (j * T) / 42;
    move(
      c,
      1610 + 44 * cos(a),
      0,
      -56 + 19 * sin(a),
      (g) => cyl(g, steel, 0, 0, 0, 0.39, 1, 7, 0.11),
      (t, m) => (m.scale.y = 2 + 30 * (0.5 + 0.5 * sin(2 * t + j * 0.41)) ** 3),
    );
  }
  box(g, shade, 1535, 17, 31, 674, 1.4, 8);
  for (let x = 1200; x < 1870; x += 28) cyl(g, stone, x, -3, 31, 1, 20, 10);
  move(
    c,
    0,
    18.4,
    31,
    (g) => {
      for (let j = -2; j <= 2; j++) {
        box(g, steel, j * 14, 0, 0, 13.91, 3.4, 3);
        box(g, sky, j * 14, 1, 0, 13.93, 1.66, 3.09);
      }
    },
    (t, m) => (m.position.x = 1535 + 291 * sin(t * 0.074)),
  );
}
function viharn(g, x, z, w, d, h) {
  g.at(x, 0, z, 0, () => {
    box(g, ivory, 0, 0, 0, w + 4, 1, d + 4);
    box(g, white, 0, 1, 0, w * 0.8, h, d * 0.83);
    panes(g, w * 0.8, d * 0.83, h, 1, 7, red, 1);
    for (let a of [-1, 1])
      for (let j = -5; j <= 5; j++) {
        cyl(g, ivory, (j * w) / 10, 1, a * d * 0.48, 0.42, h, 10);
        cyl(g, gold, (j * w) / 10, h - 1, a * d * 0.48, 0.68, 2, 10, 0.44);
      }
    for (let j = 0; j < 3; j++) {
      let y = h + j * d * 0.16,
        W = w + 5 - j * 4,
        D = d + 5 - j * d * 0.13;
      hipRoof(g, W, D, y, d * 0.35, 0.48, [jade, red, blue][j], { flare: 1.9, curve: 1.3, ridgeFrac: 0.57 });
      for (let a of [-1, 1]) {
        spire(g, a * W * 0.28, y + d * 0.34, 0, 5, 0.38);
        for (let b of [-1, 1]) {
          rod(g, gold, [a * W * 0.28, y + d * 0.35, 0], [a * W * 0.5, y + 0.49, b * D * 0.5], 0.28);
          spire(g, a * W * 0.5, y + 0.49, b * D * 0.5, 3, 0.23);
        }
      }
    }
  });
}
function prang(g, x, z, h, s) {
  g.at(x, 0, z, 0, () => {
    for (let j = 0; j < 39; j++) {
      let t = j / 39,
        r = h * (0.132 * (1 - t ** 1.9) + 0.102 * Math.exp(-t * 9));
      cyl(g, j % 5 ? s : gold, 0, t * h, 0, r, h / 39, 12, r * 0.94);
      if (j % 2 === 0)
        spin(g, 12, r, t * h, (k) =>
          ball(g, [teal, red, ivory, gold][(k + j) % 4], 0, 0, 0, h * 0.009, h * 0.018, h * 0.009, 5),
        );
    }
    spire(g, 0, h, 0, h * 0.19, h * 0.022);
  });
}
export function thailand(c, g, n, X, Y, Z) {
  if (n === 'wat') {
    prang(g, 0, 0, 68, ivory);
    for (let a of [-1, 1]) for (let b of [-1, 1]) prang(g, a * 29, b * 27, 28, stone);
  }
  if (n === 'palace' || n === 'pho') {
    let large = n === 'palace';
    viharn(g, 0, 0, large ? 63 : 45, 29, 12);
    for (let a of [-1, 1]) {
      if (large) {
        viharn(g, a * 69, 8, 39, 23, 9);
        viharn(g, a * 42, -54, 38, 18, 8);
        arcade(g, ivory, 0, 0, a * 82, 34, 6, 5, 1, gold);
      }
      prang(g, a * (large ? 65 : 36), large ? 53 : -22, large ? 44 : 23, gold);
    }
    if (large) prang(g, 0, -55, 57, gold);
    else viharn(g, 0, 31, 61, 14, 8);
  }
  if (n === 'china' || n === 'phuket' || n === 'market')
    for (let j = -5; j <= 5; j++) {
      let x = j * 9,
        s = [jade, clay, white, teal, stone][(j + 5) % 5];
      hall(g, s, x, 0, -11, 8.88, 16, 9 + (j % 3) * 2, red);
      stall(c, X + x, Z + 4, 0, { goods: 'fruit', y: Y });
      if (n === 'china') {
        box(g, ruby, x + 3, 3, -1, 1.2, 7, 0.6);
        for (let k = 0; k < 5; k++) ball(g, light, x + 3, 4 + k, -0.62, 0.34, 0.36, 0.09);
      }
    }
}
function meru(g, x, z, n) {
  cyl(g, basalt, x, 0, z, 6, 3, 8);
  for (let j = 0; j < n; j++) {
    let w = 12 - (j * 8) / n;
    box(g, wood, x, 3 + j * 2.72, z, w * 0.37, 2.76, w * 0.37);
    g.at(x, 5 + j * 2.72, z, 0, () =>
      hipRoof(g, w, w, 0, 3, 0.24, thatch, { ridgeFrac: 0.03, curve: 1.5, flare: 0.36 }),
    );
  }
  spire(g, x, 6 + n * 2.72, z, 2, 0.32);
}
function split(g) {
  for (let a of [-1, 1])
    for (let j = 0; j < 19; j++) {
      let w = 7 * (1 - j / 21);
      box(g, j % 3 ? basalt : shade, a * (2 + w / 2), j * 0.98, 0, w, 1, 4.5 - j * 0.1);
      spire(g, a * (2 + w), j * 0.98, 1, 1.72, 0.31, basalt);
    }
}
export function bali(c, g, n, X, Y, Z) {
  if (n === 'stupa') {
    for (let j = 0; j < 6; j++) {
      let w = 119 - j * 11;
      box(g, basalt, 0, j * 3, 0, w, 3, w);
      for (let a = 0; a < 4; a++)
        g.at(0, 0, 0, (a * P) / 2, () => {
          for (let k = -8; k <= 8; k++) {
            if (!k) continue;
            let x = (k * w) / 18;
            spire(g, x, j * 3 + 3, w / 2 - 1, 3, 0.94, shade);
            ball(g, stone, x, j * 3 + 1, w / 2, 0.58, 0.84, 0.25);
          }
          for (let k = 0; k < 18; k++) box(g, shade, 0, j * 3, w / 2 - k * 0.31, 4, (k + 1) / 6, 0.31);
        });
    }
    for (let j = 0; j < 3; j++) {
      cyl(g, shade, 0, 18 + 2 * j, 0, 29 - j * 6, 2, 64);
      spin(g, 32 - j * 8, 26 - j * 6, 20 + j * 2, () => {
        cyl(g, basalt, 0, 0, 0, 1.8, 2.4, 12, 1);
        spire(g, 0, 2.4, 0, 2, 0.51, shade);
        spin(g, 12, 1.48, 0.91, () => box(g, iron, 0, 0, 0, 0.34, 0.43, 0.12));
      });
    }
    spire(g, 0, 24, 0, 16, 8, basalt);
  } else if (n === 'gate') split(g);
  else {
    meru(g, 0, -4, n === 'lake' ? 11 : 7);
    meru(g, 17, 3, 4);
    meru(g, -16, 0, 3);
    g.at(0, 0, 14, 0, () => split(g), 0.54);
    if (n === 'ubud') for (let a of [-1, 1]) for (let j = -2; j <= 2; j++) meru(g, a * 37, j * 16, 2);
  }
}
export function paddies(c) {
  const w = c.world.water;
  w.area(6, 'clear', {
    x0: 1650,
    x1: 1889,
    z0: -219,
    z1: -52,
    level: 89.2,
    step: 2,
    inside: (x, z) => hypot((x - 1770) * 0.72, z + 135) < 74 && c.h(x, z) < 90,
    shore: () => 2,
    flow: () => [0, 0],
  });
  // Trace individual contour bands and make the bund follow the lower edge.
  for (let k = -10; k <= 43; k++) {
    const y = 9 + k * 1.48,
      stage = ((k % 4) + 4) % 4;
    let inside = (x, z) =>
      rice(x, z) >= k && rice(x, z) < k + 1 && clearance(6, x, z) > 3 && abs(c.h(x, z) - y) < 0.49;
    if (stage === 0)
      w.area(6, 'paddy', {
        x0: 1141,
        x1: 1570,
        z0: 46,
        z1: 201,
        step: 2,
        level: y + 0.24,
        inside,
        shore: () => 0.3,
        flow: () => [0, 0],
      });
    for (let x = 1142; x < 1570; x += 2)
      for (let z = 46; z < 201; z += 2) {
        if (!inside(x, z)) continue;
        let g = c.geo(x, z),
          s = [water, paint('#a4c847'), lawn, paint('#d8ae3d')][stage];
        if (stage) box(g, s, x, y - 0.42, z, 1.998, 0.72 + 0.04 * sin(x), 1.998);
        if (rice(x, z) - k < 0.16) box(g, shade, x, y - 0.63, z, 2.01, 1.09 + 0.02 * cos(z), 1.91);
        if (stage && c.rng() < 0.43) c.add('tuft', x, y + 0.28, z, 0, 1.6);
      }
  }
  for (let j = 0; j < 120; j++) {
    let x = 1170 + c.rng() * 406,
      z = -32 - c.rng() * 176;
    if (!c.free(x, z, 17)) continue;
    let y = c.h(x, z) + 1;
    if (abs(c.h(x + 10, z) - y) > 6 || abs(c.h(x - 10, z) - y) > 6) continue;
    c.reserve(x, z, 15, 15, 'villa');
    let g = c.geo(x, z);
    g.at(x, y, z, c.rng() * 0.65 - 0.32, () => {
      box(g, basalt, 0, -8, 0, 23, 8, 21);
      hall(g, wood, -2, 0, -4, 14, 9, 4, thatch);
      pool(g, -3, 0.21, 6, 12, 4);
      pergola(g, 7, 0, 4, 6, 7);
      cafe(g, 7, 0, 4, j);
      for (let a of [-1, 1]) bloom(g, a * 9, 0, 8, j);
      for (let k = 0; k < 16; k++) box(g, stone, 10, -2.72, 10 + k * 0.31, 2, 2.72 - k * 0.17, 0.31);
    });
  }
}
export function zealand(c, g, n, X, Y, Z) {
  if (n === 'pier' || n === 'summit') {
    box(g, wood, 0, -0.33, 0, 27, 0.35, 30);
    if (n === 'summit') hall(g, glass, 0, 0, 0, 19, 11, 6, slate);
    else box(g, wood, 0, -0.31, 25, 6, 0.32, 32);
  }
  if (n === 'town' || n === 'arrow')
    for (let j = -5; j <= 5; j++) {
      let x = j * 10;
      hall(g, [stone, white, brick, wood][(j + 5) % 4], x, 0, -6, 9.8, 14, 7 + (j % 3), slate);
      pergola(g, x, 0, 3, 9, 3);
      cafe(g, x, 0, 7, j + 5);
    }
  if (n === 'wine') {
    hall(g, stone, 0, 0, 0, 44, 24, 8, slate);
    for (let j = -8; j <= 8; j++) g.at(j * 2, 0, 14, 0, () => barrel(g));
    for (let j = -4; j <= 4; j++) cafe(g, j * 6, 0, 19, j + 4);
  }
}
export function gondola(c) {
  cable(
    c,
    Array.from({ length: 37 }, (_, j) => {
      let t = j / 36,
        x = 1200 + t * 140,
        z = -83 - 232 * t;
      return [x, max(35 + 105 * t, c.h(x, z) + 17), z];
    }),
  );
}
