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

function gothic(g, x, z, w, h, d) {
  box(g, stone, x, 0, z, w, h, d);
  for (let side = 0; side < 4; side++)
    g.at(x, 0, z, (side * P) / 2, () => {
      let a = side % 2 ? d : w,
        b = (side % 2 ? w : d) / 2,
        n = Math.ceil(a / 4);
      for (let j = 0; j < n; j++) {
        let x = ((j + 0.5 - n / 2) * a) / n;
        for (let k = 0; k < 3; k++) {
          let y = 2 + k * h * 0.306;
          box(g, glass, x, y, b + 0.06, 2, h * 0.22, 0.15);
          for (let t of [-1, 0, 1]) box(g, ivory, x + t * 0.88, y, b + 0.19, 0.09, h * 0.22, 0.12);
          for (let t of [-1, 1]) rod(g, ivory, [x + t, y + h * 0.22, b + 0.21], [x, y + h * 0.28, b + 0.21], 0.12);
        }
        box(g, stone, x + (a / n) * 0.5 - 0.18, 0, b + 0.27, 0.37, h + 0.8, 0.59);
        if (j % 2 === 0) spire(g, x + (a / n) * 0.5 - 0.18, h + 0.8, b + 0.27, 3, 0.32, ivory, 4);
      }
      for (let y of [0.32 * h, 0.63 * h, h - 0.35]) box(g, ivory, 0, y, b + 0.26, a, 0.43, 0.65);
    });
}
function clock(c, g, X, Y, Z) {
  gothic(g, 0, 0, 12, 62, 12);
  box(g, stone, 0, 62, 0, 12, 6, 12);
  for (let j = 0; j < 4; j++) {
    let a = (j * P) / 2;
    g.at(0, 55.4, 0, a, () => {
      ball(g, gold, 0, 0, 6.8, 4.73, 4.73, 0.39, 40);
      ball(g, white, 0, 0, 7.16, 4.21, 4.21, 0.13, 40);
      for (let k = 0; k < 60; k++) {
        let u = (k * T) / 60;
        rod(
          g,
          iron,
          [3.86 * sin(u), 3.86 * cos(u), 7.34],
          [(k % 5 ? 3.65 : 3.12) * sin(u), (k % 5 ? 3.65 : 3.12) * cos(u), 7.34],
          k % 5 ? 0.035 : 0.095,
        );
      }
    });
    let parent = c.node(X + 7.43 * sin(a), Y + 55.4, Z + 7.43 * cos(a), a);
    for (let k = 0; k < 2; k++) {
      let m = move(
        c,
        0,
        0,
        k * 0.08,
        (g) => box(g, iron, 0, -0.36, 0, 0.22, k ? 3.93 : 2.94, 0.08),
        (t, m) => (m.rotation.z = (-(t + 36600) * T) / (k ? 3600 : 43200)),
      );
      parent.add(m);
    }
  }
  hipRoof(g, 13, 13, 68, 13, 0.52, slate, { ridgeFrac: 0 });
  box(g, gold, 0, 79, 0, 3.4, 4, 3.4);
  spire(g, 0, 83, 0, 13, 2.7, slate, 4);
  for (let a of [-1, 1]) for (let b of [-1, 1]) spire(g, a * 5.7, 68, b * 5.7, 10, 0.55, gold);
}
function eye(c, g, X, Y, Z) {
  for (let b of [-1, 1]) rod(g, white, [-31, 0, b * 17], [0, 70, 0], 1.62);
  const R = 59;
  // Separate rigid rim and cabins so the cabin floors remain horizontal.
  move(
    c,
    X,
    Y + 70,
    Z,
    (g) => {
      g.style(white);
      for (let z of [-1.5, 1.5])
        g.tube(
          Array.from({ length: 97 }, (_, j) => [R * sin((j * T) / 96), R * cos((j * T) / 96), z]),
          0.79,
          8,
        );
      for (let j = 0; j < 64; j++) {
        let a = (j * T) / 64,
          b = a + T / 64;
        rod(g, steel, [0, 0, 0], [R * sin(a), R * cos(a), 0], 0.09);
        rod(g, white, [R * sin(a), R * cos(a), -1.5], [R * sin(b), R * cos(b), 1.5], 0.22);
      }
      ball(g, iron, 0, 0, 0, 3, 3, 5);
    },
    (t, m) => (m.rotation.z = (t * T) / 1800),
  );
  for (let j = 0; j < 32; j++)
    move(
      c,
      X,
      Y,
      Z,
      (g) => {
        ball(g, sky, 0, 0, 0, 3.1, 1.8, 2.1);
        box(g, white, 0, -1.35, 0, 4.4, 0.32, 2.9);
      },
      (t, m) => {
        let a = (j * T) / 32 - (t * T) / 1800;
        m.position.set(X + 61 * sin(a), Y + 70 + 61 * cos(a), Z);
      },
    );
}
function bridge(c, g, X, Y, Z) {
  const s = paint('#409aba', M.METAL);
  for (let b of [-1, 1]) {
    for (let a of [-1, 1]) {
      let x = a < 0 ? -10 : 20,
        z = b * 35;
      box(g, shade, x, -23, z, 13, 24, 16);
      gothic(g, x, z, 12, 43, 14);
      hipRoof(g, 13, 14, 43, 11, 0.45, slate);
      spire(g, x, 53, z, 4, 0.35);
      for (let k of [-1, 1]) for (let t of [-1, 1]) spire(g, x + 5 * k, 42, z + t * 6, 10, 1.4, slate, 4);
      let prev = [x, 39, z];
      for (let j = 1; j <= 28; j++) {
        let u = j / 28,
          p = [x, 3 + 36 * (1 - u) ** 2, b * (35 + u * 89)];
        rod(g, s, prev, p, 0.76);
        rod(g, s, p, [x, 0, p[2]], 0.12);
        prev = p;
      }
      box(g, s, x, 36, 0, 2.17, 3, 70);
      for (let j = -34; j < 34; j += 4) rod(g, white, [x + 1.08, 36, j], [x + 1.08, 39, j + 3], 0.12);
    }
    box(g, stone, 6, 34, b * 35, 17, 9, 14);
    box(g, slate, 6, -1, b * 76, 18, 1, 82);
    move(
      c,
      X + 11,
      Y,
      Z + b * 34,
      (g) => box(g, slate, 0, -1, -b * 17, 11, 1, 33.95),
      (t, m) => (m.rotation.x = b * 1.06 * max(0, sin(t * 0.038)) ** 5),
    );
  }
}
export function london(c, g, n, X, Y, Z) {
  if (n === 'west') {
    gothic(g, 0, 0, 188, 22, 40);
    hipRoof(g, 188, 40, 22, 8, 0.22, slate);
    for (let j = -4; j <= 4; j++) {
      gothic(g, j * 20, 23, 10.13, 28, 7);
      hipRoof(g, 10, 7, 28, 8, 0.32, slate);
    }
    gothic(g, -99, 0, 20, 69, 21);
    for (let a of [-1, 1]) for (let b of [-1, 1]) spire(g, -99 + a * 9, 69, b * 9, 15, 1.4, slate);
    g.at(99, 0, 25, 0, () => clock(c, g, X + 99, Y, Z + 25));
  }
  if (n === 'eye') eye(c, g, X, Y, Z);
  if (n === 'tower') bridge(c, g, X, Y, Z);
  if (n === 'paul') {
    hall(g, ivory, 0, 0, 0, 35, 117, 23);
    hall(g, stone, 0, 0.01, 0, 98, 29, 22);
    cyl(g, ivory, 0, 22, 0, 23, 29, 48);
    spin(g, 38, 23, 26, () => column(g, 0, 0, 22, 0.84));
    profile(
      g,
      slate,
      0,
      0,
      [
        [51, 25],
        [54, 22],
        [61, 21],
        [69, 18],
        [77, 12],
        [81, 4],
      ],
      48,
    );
    cyl(g, stone, 0, 81, 0, 4, 12);
    spire(g, 0, 93, 0, 18, 4);
    for (let a of [-1, 1]) {
      box(g, ivory, a * 17, 0, 51, 11, 38, 12);
      spire(g, a * 17, 38, 51, 22, 5, slate);
    }
    for (let j = -4; j <= 4; j++) column(g, j * 3, 61, 21, 0.85);
  }
  if (n === 'palace') {
    hall(g, ivory, 0, 0, -9, 144, 35, 23);
    for (let a of [-1, 1]) hall(g, stone, a * 60, 0.02, 17, 24, 35, 24);
    for (let j = -5; j <= 5; j++) column(g, j * 3, 11, 23, 0.84);
    fountain(g, 0, 0, 34, 7);
  }
  if (n === 'castle') {
    hall(g, shade, 0, 0, 0, 65, 49, 22, null);
    for (let a of [-1, 1])
      for (let b of [-1, 1]) {
        cyl(g, stone, a * 32, 0, b * 24, 9, 32);
        g.at(a * 32, 32, b * 24, 0, () => spin(g, 18, 8, 0, () => box(g, stone, 0, 0, 0, 1.4, 1.47, 1.8)));
      }
  }
  if (n === 'henge') {
    for (let [n, r, h] of [
      [26, 16, 4.6],
      [11, 8, 6.5],
    ])
      spin(g, n, r, 0, (j) => {
        if (j % 9 === 0) return;
        box(g, shade, 0, 0, 0, 2, h + 0.13 * sin(j), 1.5);
        if (j % 4) box(g, stone, 1, h, 0, 4, 0.82, 1.46);
      });
  }
  if (n === 'pickle') {
    let R = (y) => 14 + 14 * sin((P * (y + 28)) / 211) - 13 * (y / 180) ** 8;
    for (let j = 0; j < 45; j++) {
      let y = j * 4;
      cyl(g, j % 2 ? sky : glass, 0, y, 0, R(y), 4, 36, R(y + 4));
      for (let k = 0; k < 24; k++) {
        let a = (k * T) / 24 + j * 0.099,
          b = a + 0.099;
        rod(
          g,
          k % 3 ? steel : iron,
          [R(y) * sin(a), y, R(y) * cos(a)],
          [R(y + 4) * sin(b), y + 4, R(y + 4) * cos(b)],
          k % 3 ? 0.15 : 0.79,
        );
      }
    }
  }
  if (n === 'shard')
    for (let j = 0; j < 8; j++) {
      let a = (j * T) / 8,
        h = 310 - j * 7;
      g.at(0, 0, 0, a, () => {
        g.style(j % 2 ? sky : glass);
        g.quad([-13, 0, 29], [13, 0, 29], [1, h, 1], [-2, h, 1]);
        rod(g, steel, [-13, 0, 29], [-2, h, 1], 0.44);
        for (let k = 1; k < 8; k++) rod(g, sky, [-13 + k * 3, 0, 29], [-2 + k * 0.35, h, 1], 0.28);
      });
    }
}
function basilica(g) {
  const sand = paint('#cda875', M.SANDSTONE),
    dark = paint('#926542', M.ASHLAR);
  box(g, sand, 0, 0, 0, 53, 31, 83);
  hipRoof(g, 53, 83, 31, 12, 1, stone);
  for (let side of [-1, 1]) {
    g.at(0, 0, 0, side > 0 ? 0 : P, () => {
      for (let j = -5; j <= 5; j++) {
        let x = j * 4.5,
          h = 42 - abs(j) * 3;
        cyl(g, side > 0 ? dark : ivory, x, 0, 42, 1.25, h, 8, 0.55);
        for (let a of [-1, 1]) rod(g, sand, [x, 9, 44], [x + a * 3.8, h * 0.65, 46], 0.79);
        spire(g, x, h, 42, 8, 1.35, sand);
        for (let k = 0; k < 6; k++) {
          ball(g, [blue, ruby, jade, gold][(k + j + 8) % 4], x + 1.8, 6 + k * 3, 41.62, 0.8, 1.47, 0.18);
          if (side > 0) ball(g, stone, x + 0.87, 9 + k * 2.9, 43.12, 0.67, 1.38, 0.83);
        }
      }
      for (let j = -1; j <= 1; j++) {
        let x = j * 12;
        box(g, wood, x, 0, 44.1, 6, 9, 0.48);
        for (let a of [-1, 1]) rod(g, side > 0 ? dark : ivory, [x + a * 5, 0, 49], [x, 16, 46], 1);
      }
    });
    for (let j = -5; j <= 5; j++) {
      let z = j * 6;
      box(g, glass, side * 26.6, 5, z, 0.27, 20, 4.6);
      for (let t = -2; t <= 2; t++)
        rod(
          g,
          [ruby, blue, gold, jade, teal][t + 2],
          [side * 26.81, 7, z + t * 0.77],
          [side * 26.81, 23 - abs(t), z + t * 0.77],
          0.28,
        );
      rod(g, sand, [side * 32, 0, z - 2.8], [side * 27, 35, z - 2.8], 1.3);
      spire(g, side * 27, 35, z - 2.8, 14, 1.6, sand);
    }
  }
  const towers = [
    [0, 0, 172, 10],
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => [a * 13, b * 13, 133, 7])),
    [0, -26, 138, 7],
  ];
  for (let a of [-1, 1])
    for (let j of [-3, -1, 1, 3]) towers.push([j * 6.6, a * 37, abs(j) === 1 ? 112 : 99, 5.7]);
  for (let a of [-1, 1]) for (let z of [-9, 9]) towers.push([a * 29, z, 86, 4.1]);
  for (let [x, z, h, R] of towers)
    g.at(x, 0, z, 0, () => {
      const r = (t) => R * (1 - 0.8 * t ** 1.72),
        H = h - 42;
      for (let j = 0; j < 16; j++) {
        let y = 32 + (H * j) / 16,
          Y = y + H / 16,
          a = r(j / 16),
          b = r((j + 1) / 16);
        cyl(g, sand, 0, y, 0, a, 0.47, 16);
        for (let k = 0; k < 12; k++) {
          let u = (k * T) / 12;
          rod(
            g,
            k % 3 ? sand : dark,
            [a * sin(u), y, a * cos(u)],
            [b * sin(u), Y, b * cos(u)],
            max(0.21, a * 0.136),
            6,
          );
        }
        if (j % 3 === 0)
          spin(g, 12, a, y + 0.23, (k) => ball(g, [gold, teal, red][k % 3], 0, 0, 0, 0.24, 0.31, 0.24, 5));
      }
      ball(g, gold, 0, h - 8, 0, 2, 3, 2);
      spin(g, 7, 1.4, h - 6, (j) => ball(g, [ruby, blue, white, jade][j % 4], 0, 0, 0, 0.72, 1.89, 0.72));
      spire(g, 0, h - 5, 0, 5, 1, white);
      if (!x && !z) box(g, white, 0, h - 2, 0, 10, 1.6, 1.7);
    });
}
export function spain(c, g, n, X, Y, Z) {
  if (n === 'holy') basilica(g);
  if (n === 'mila' || n === 'batllo') {
    let w = n === 'mila' ? 62 : 32,
      h = 29;
    box(g, ivory, 0, 0, -4, w, h, 18);
    for (let j = 0; j < w; j++) {
      let x = j - w / 2 + 0.5,
        z = 7 + 1.3 * sin(x * 0.36),
        s = n === 'mila' ? stone : [teal, sky, ivory, jade][j % 4];
      box(g, s, x, 0, (z + 4) / 2, 1, h + sin(j * 0.3), z - 4);
      for (let k = 0; k < 7; k++) {
        let y = 1 + 4 * k;
        if (j % 4 !== 0) box(g, glass, x, y, z + 0.06, 0.99, 2.71, 0.16);
        box(g, ivory, x, y - 0.25, z + 0.6, 0.982, 0.32, 1.59);
        if (j % 4) box(g, n === 'mila' ? iron : white, x, y + 0.47 + 0.17 * sin(j * 3), z + 1.32, 1, 0.74, 0.17);
      }
      ball(g, n === 'mila' ? stone : [blue, jade, teal][j % 3], x, h, z - 1, 0.71, 1.4 + sin(j * 0.34), 1.92);
      if (j % 5 === 0) spire(g, x, h, -1, 4 + 2 * cos(j), 1.3, clay);
    }
  }
  if (n === 'arc') {
    arcade(g, brick, 0, 0, 0, 1, 16, 25, 8);
    for (let a of [-1, 1]) {
      cyl(g, brick, a * 10, 0, 0, 3, 27, 12);
      spire(g, a * 10, 27, 0, 5, 3, red);
    }
  }
  if (n === 'square') {
    fountain(g, 0, 0, 0, 12);
    spin(g, 24, 31, 0, (j) => {
      bench(g);
      if (j % 3 === 0) cafe(g, 0, 0, 4, j);
    });
    for (let j = 0; j < 32; j++) c.add('broad', X + 44 * sin((j * T) / 32), Y, Z + 40 * cos((j * T) / 32), j, 1);
  }
  if (n === 'park') {
    for (let j = -6; j <= 6; j++) for (let k = -2; k <= 2; k++) column(g, j * 5, k * 5, 8, 1.09);
    box(g, stone, 0, 8, 0, 68, 1, 28);
    for (let j = -100; j <= 100; j++) {
      let x = j * 0.32,
        z = 11 + 1.5 * sin(x * 0.47);
      box(g, [blue, teal, gold, white, ruby][(j + 100) % 5], x, 9, z, 0.33, 1, 0.49);
      box(g, ivory, x, 9, z - 0.52, 0.33, 0.43, 0.68);
    }
    for (let j = 0; j < 54; j++) box(g, ivory, 0, 0, 31 - j * 0.32, 16, (j + 1) / 6, 0.32);
    for (let j = 0; j < 16; j++)
      ball(g, [teal, blue, gold][j % 3], sin(j * 0.45), 1 + j * 0.38, 30 - j * 0.72, 1, 0.64, 0.72);
    for (let a of [-1, 1]) {
      hall(g, clay, a * 32, 0, 38, 16, 19, 10, red);
      spire(g, a * 32, 13, 38, 14, 2.5, blue);
    }
    arcade(g, shade, 0, 0, -37, 16, 8, 12, 4, stone);
  }
  if (n === 'ronda') {
    for (let a of [-1, 1]) box(g, shade, a * 21, -113, 0, 18, 112, 17);
    vault(g, stone, 0, -47, 0, 12, 17, 46, 32);
    for (let a of [-1, 1]) arcade(g, stone, a * 45, -28, 0, 1, 30, 27, 16);
    box(g, stone, 0, -1.2, 0, 125, 1.17, 18);
  }
  if (n === 'alhambra') {
    pool(g, 0, 0.17, 0, 12, 48);
    for (let a of [-1, 1]) {
      hall(g, clay, 0, 0, a * 32, 78, 12, 13, red);
      arcade(g, ivory, 0, 0, a * 24, 13, 5, 6, 1);
      g.at(a * 23, 0, 0, P / 2, () => arcade(g, ivory, 0, 0, 0, 12, 4, 6, 1));
      for (let j = -5; j <= 5; j++) c.add('cedar', X + a * 10, Y, Z + j * 4, 0, 0.48);
    }
  }
}
