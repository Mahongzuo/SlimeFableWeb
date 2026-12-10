import {
  S,
  M,
  pi,
  T,
  range,
  stone,
  ivory,
  wall,
  red,
  glass,
  steel,
  lit,
  dark,
  tower,
  box,
  pole,
  orb,
  beam,
  path,
  office,
  plaque,
} from './kit.js';
const blue = S([0.09, 0.23, 0.32], M.TOWER, 0.32, 0.14),
  silver = S([0.35, 0.45, 0.5], M.TOWER, 0.8, 0.15),
  rose = S([0.56, 0.045, 0.095], M.METAL),
  coal = S([0.045, 0.1, 0.14], M.TOWER, 0.7, 0.21);
function shell(c, x, z, h, steps, n, profile, mat, ribs = 0, bands = 0) {
  const g = c.geo(x, z),
    y = c.h(x, z),
    rings = range(steps + 1).map((j) =>
      range(n).map((k) => {
        const [r, t = 0, stretch = 1] = profile(j / steps, (k * T) / n),
          a = (k * T) / n + t;
        return [x + r * Math.cos(a), y + (h * j) / steps, z - r * stretch * Math.sin(a)];
      }),
    );
  g.style(mat);
  g.loft(rings, { smooth: true });
  c.cyl(x, z, profile(0, 0)[0], y + h);
  if (ribs)
    for (let k = 0; k < n; k += ribs)
      path(
        g,
        steel,
        rings.map((r) => r[k]),
        0.42,
        5,
      );
  if (bands) for (let j = bands; j <= steps; j += bands) path(g, steel, [...rings[j], rings[j][0]], 0.48, 5);
  return rings;
}
export function shanghai(c) {
  let x = 1630,
    z = -208,
    g = c.geo(x, z);
  c.cyl(x, z, 39, 471);
  for (let j = 0; j < 3; j++) {
    let a = (j * T) / 3,
      u = Math.cos(a),
      v = Math.sin(a);
    beam(g, steel, [x + 76 * u, 3, z + 76 * v], [x + 7 * u, 124, z + 7 * v], 7, 14);
    pole(g, ivory, x + 10 * u, 4, z + 10 * v, 4.7, 286);
  }
  for (const [y, r] of [[73, 25], [267, 23], [351, 8], ...[125, 145, 165, 185, 205].map((y) => [y, 6])]) {
    orb(g, rose, x, y, z, r, r, r, 36);
    for (let j = -2; j <= 2; j++) {
      let b = r * Math.sqrt(1 - (j * 0.21) ** 2);
      pole(g, j === 0 ? blue : steel, x, y + j * r * 0.21, z, b + 0.25, j === 0 ? r * 0.19 : 0.85, b + 0.25, 42);
    }
  }
  pole(g, steel, x, 276, z, 6, 84, 3);
  pole(g, rose, x, 357, z, 3, 114, 0.24);
  for (let j = 0; j < 7; j++) pole(g, ivory, x, 363 + j * 14, z, 3 - j * 0.34, 6, 2.9 - j * 0.34);
  shell(
    c,
    1870,
    105,
    632,
    60,
    48,
    (t, a) => [(50 - 23 * t) * (1 + 0.094 * Math.cos(3 * a)), 2.09 * t],
    silver,
    4,
    6,
  );
  // SWFC, open trapezoid between the two sloping piers.
  x = 1825;
  z = 280;
  g = c.geo(x, z);
  c.block(x, z, 35, 41, 0, 495);
  const ring = (y, w, d, cz = 0) => [
    [x - w, y, z + cz + d],
    [x + w, y, z + cz + d],
    [x + w, y, z + cz - d],
    [x - w, y, z + cz - d],
  ];
  g.style(blue);
  g.loft([ring(3, 38, 39), ring(431, 15, 36)], { smooth: false });
  for (let a of [-1, 1]) {
    g.style(silver);
    g.loft([ring(431, 15, 8, a * 28), ring(485, 11, 4, a * 32)], { smooth: false });
    for (let b of [-1, 1]) beam(g, steel, [x + b * 38, 3, z + a * 39], [x + b * 11, 495, z + a * 36], 0.9);
  }
  box(g, silver, x, 485, z, 23, 10, 72);
  x = 1770;
  z = -28;
  g = c.geo(x, z);
  c.cyl(x, z, 36, 424);
  for (let j = 0; j < 14; j++) {
    let y = 3 + 382 * (1 - (1 - j / 14) ** 1.45),
      h = 3 + 382 * (1 - (1 - (j + 1) / 14) ** 1.45) - y,
      r = 35 - j * 1.95;
    pole(g, coal, x, y, z, r, h, r, 8);
    pole(g, steel, x, y + h - 1.7, z, r + 1, 1.7, r + 1, 8);
    for (let k = 0; k < 8; k++) {
      let a = (k * pi) / 4;
      pole(g, steel, x + r * Math.cos(a), y, z + r * Math.sin(a), 0.85, h);
    }
  }
  pole(g, steel, x, 385, z, 7, 39, 0.2);
}
export function bundHouse(c, x, z, j, yaw) {
  const g = c.geo(x, z),
    d = c.detail(x, z),
    h = 23 + (((j % 3) + 3) % 3) * 4,
    w = 46;
  c.block(x, z, w / 2, 14, yaw, 3 + h + (j === 0 ? 45 : 0));
  g.at(x, 3, z, yaw, () => {
    const facade = [wall, ivory, S([0.49, 0.39, 0.28], M.ASHLAR), S([0.38, 0.31, 0.25], M.BRICK)][Math.abs(j) % 4];
    box(g, facade, 0, 0, 0, w, h, 28);
    // Back streets and service roofs stay visible from the high approach.
    for (let a of [-1, 1]) {
      box(g, stone, a * 16, h + 0.6, -5, 6, 2.4, 7);
      for (let t = -2; t <= 2; t++) box(g, steel, a * 16 + t, h + 3, -5, 0.31, 0.26, 6);
      for (let k = -3; k <= 3; k++)
        for (let y = 2; y < h - 2; y += 4.1) box(g, glass, (a * w) / 2, y, k * 3.5, 0.11, 2.54, 1.63);
      if (j % 2 === 0) box(g, ivory, a * 21, h + 0.5, -10, 1.8, 3.1, 1.8);
    }
    box(g, stone, 0, h + 0.42, 0, w - 2, 0.45, 26);
    for (let k = -6; k <= 6; k++)
      for (let y = 2; y < h - 2; y += 4.1) {
        box(g, glass, k * 3.4, y, -14, 1.66, 2.5, 0.14);
        box(g, ivory, k * 3.4, y - 0.13, -14.14, 2.02, 0.16, 0.27);
      }
    for (let v of [1, 6, h - 4, h]) box(g, ivory, 0, v, 0, w + 1, 0.8, 29);
    for (let k = -6; k <= 6; k++) {
      for (let v = 2; v < h - 2; v += 4.1) box(g, glass, k * 3.4, v, 14, 1.76, 2.74, 0.13);
      pole(g, ivory, k * 3.4 + 1.5, 6, 14.46, 0.4, h - 10);
      box(g, ivory, k * 3.4 + 1.5, h - 4.6, 14.46, 1, 0.6, 1);
    }
    if (j === 0) {
      box(g, stone, 0, h, 0, 16, 15, 16);
      box(g, ivory, 0, h + 15, 0, 12, 17, 12);
      pole(g, dark, 0, h + 32, 0, 9, 8, 0.6, 4);
      pole(g, steel, 0, h + 39, 0, 0.19, 6);
      for (let a = 0; a < 4; a++)
        g.at(0, h + 22, 0, (a * pi) / 2, () => {
          orb(g, dark, 0, 0, 6.1, 4, 4, 0.22);
          orb(g, ivory, 0, 0, 6.28, 3.65, 3.65, 0.1);
          beam(g, dark, [0, 0, 6.44], [1.6, 2, 6.44], 0.13);
          beam(g, dark, [0, 0, 6.44], [-2, 0.6, 6.44], 0.14);
        });
    }
    if (j === 1 || j === -3) {
      pole(g, ivory, 0, h, 0, 11, 7, 11, 24);
      orb(g, S([0.055, 0.14, 0.12], M.METAL), 0, h + 7, 0, 11, 12, 11, 24);
      pole(g, steel, 0, h + 18, 0, 1, 6, 0.15);
    }
  });
  d.at(x, 3, z, yaw, () => {
    for (let k = -6; k <= 6; k++)
      path(
        d,
        ivory,
        range(13).map((i) => [k * 3.4 + Math.cos((i * pi) / 12), 4 + Math.sin((i * pi) / 12), 14.23]),
        0.16,
      );
  });
}
export function canton(c) {
  const x = 1630,
    z = 55,
    g = c.geo(x, z),
    n = 24;
  const pt = (k, t) => {
    const a = (k * T) / n,
      b = a + 2.32;
    return [
      x + 40 * (1 - t) * Math.cos(a) + 29 * t * Math.cos(b),
      3 + 450 * t,
      z + 30 * (1 - t) * Math.sin(a) + 26 * t * Math.sin(b),
    ];
  };
  c.cyl(x, z, 40, 603);
  pole(g, coal, x, 3, z, 9, 448, 9, 32);
  for (let k = 0; k < n; k++) {
    beam(g, ivory, pt(k, 0), pt(k, 1), 0.83, 8);
    for (let j = 0; j < 45; j++) {
      beam(g, steel, pt(k, j / 45), pt(k + 1, j / 45), 0.32, 4);
      beam(g, steel, pt(k, j / 45), pt(k + 1, (j + 1) / 45), 0.24, 4);
    }
  }
  for (let j = 0; j < 5; j++) {
    let y = 374 + j * 15;
    pole(g, blue, x, y, z, 16 + j * 2, 14, 18 + j * 2, 32);
    pole(g, steel, x, y + 13, z, 19 + j * 2, 1, 19 + j * 2, 32);
  }
  pole(g, steel, x, 448, z, 8, 155, 0.45);
  for (let j = 0; j < 7; j++) pole(g, red, x, 519 + j * 12, z, 4 - j * 0.51, 5, 3.9 - j * 0.51);
  shell(
    c,
    980,
    -225,
    439,
    40,
    36,
    (t, a) => [(33 + 6 * Math.sin(t * pi) - 9 * t) * (1 + 0.06 * Math.cos(a * 3)), t * 0.5],
    coal,
    6,
    8,
  );
  office(c, 980, 228, 59, 68, 530, 3, silver);
  for (let j = 0; j < 4; j++) box(c.geo(980, 228), blue, 948 + j * 0.42, 4, 203 + j * 16, 2, 525 - j * 11, 14);
  for (let j = 0; j < 2; j++) {
    const u = 1110 + j * 26,
      v = -146 + j * 72,
      b = c.geo(u, v);
    b.style(j ? steel : stone);
    b.loft(
      [
        [
          [u - 39, 3, v + 30],
          [u + 36, 3, v + 27],
          [u + 41, 3, v - 27],
          [u - 35, 3, v - 29],
        ],
        [
          [u - 20, 36, v + 21],
          [u + 35, 18, v + 18],
          [u + 13, 28, v - 26],
          [u - 26, 45, v - 14],
        ],
      ],
      { smooth: false },
    );
    box(b, glass, u + 37, 5, v, 2, 10, 38);
  }
}
export function shenzhen(c) {
  const r = shell(c, 1430, -98, 392, 48, 48, (t) => [1 + 37 * (1 - t) ** 0.49 * (1 + 0.42 * t)], silver, 4, 12),
    g = c.geo(1430, -98);
  for (let k = 0; k < 48; k += 2)
    for (let a of [-1, 1])
      path(
        g,
        steel,
        r.map((p, j) => p[(k + 48 + a * Math.floor(j / 2)) % 48]),
        0.26,
        4,
      );
  const b = shell(
    c,
    1790,
    186,
    599,
    60,
    8,
    (t, a) => [t < 0.84 ? 43 - 12 * t : 1 + (32 * (1 - t)) / 0.16, pi / 8],
    blue,
    1,
    10,
  );
  for (let k = 0; k < 8; k++)
    path(
      c.geo(1790, 186),
      steel,
      b.map((p) => p[k]),
      2,
      8,
    );
  const h = c.geo(1680, -45);
  for (let a of [-1, 1]) {
    box(h, a === 1 ? red : goldMat, 1680, 3, -45 + a * 45, 43, 66, 37);
    box(h, tower, 1680, 3, -45 + a * 99, 62, 34, 108);
  }
  for (let j = -36; j <= 36; j++) box(h, steel, 1680, 76 + 13 * Math.sin(j * 0.12), -45 + j * 5, 86, 3, 5.2);
}
const goldMat = S([0.77, 0.39, 0.04], M.METAL);
