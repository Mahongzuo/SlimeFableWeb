import {
  Geo,
  M,
  S,
  pi,
  T,
  range,
  stone,
  ivory,
  wall,
  brick,
  red,
  wood,
  tile,
  gold,
  jade,
  glass,
  steel,
  lit,
  dark,
  box,
  pole,
  orb,
  beam,
  path,
  plaque,
  tree,
  walk,
  roof,
  rail,
  hall,
  lanternPaper,
} from './kit.js';
import { model } from './blocks.js';
import { jinshui } from './terrain.js';
const brass = S([0.98, 0.53, 0.073], M.GOLD),
  blue = S([0.013, 0.095, 0.28], M.PAINT),
  green = S([0.018, 0.26, 0.155], M.PAINT),
  wine = S([0.33, 0.013, 0.009], M.PAINT),
  amber = S([0.68, 0.245, 0.019], M.ROOF_JP),
  sand = S([0.46, 0.395, 0.31], M.ASHLAR),
  pale = S([0.58, 0.57, 0.49], M.MARBLE);
const signs = [-1, 1];
// Reusable painted bracket clusters with crossing arms and projecting cantilevers.
function bracket(g, l) {
  box(g, blue, 0, 0, 0, 0.54, 0.28, 0.66);
  for (let j = 0; j < 4; j++) {
    let y = 0.23 + j * 0.21,
      w = 0.82 + j * 0.31;
    box(g, j % 2 ? green : blue, 0, y, 0.12 * j, w, 0.18, 0.28);
    box(g, j % 2 ? blue : green, 0, y + 0.02, 0.19 * j, 0.24, 0.2, 0.71 + j * 0.34);
    for (let a of signs) {
      box(g, brass, a * (w / 2 - 0.11), y + 0.12, 0.12 * j, 0.19, 0.14, 0.35);
      if (!l) box(g, green, a * 0.32 * j, y, 0.39, 0.22, 0.17, 0.91);
    }
  }
  if (!l) for (let a of signs) beam(g, brass, [0, 0.15, 0.3], [a * 0.77, 1, 0.96], 0.049, 4);
}
function panel(g, l) {
  box(g, wine, 0, 0, 0, 1.92, 5, 0.14);
  box(g, dark, 0, 1.37, 0.08, 1.7, 3.29, 0.04);
  for (let a of signs) {
    box(g, red, a * 0.91, 0, 0.14, 0.09, 5, 0.08);
    for (let y of [0.23, 1.17, 1.42, 4.12, 4.63]) box(g, brass, 0, y, 0.12, 1.8, 0.036, 0.04);
    if (l === 0)
      for (let j = 0; j < 5; j++) {
        let x = a * (0.09 + j * 0.176);
        box(g, red, x, 1.42, 0.15, 0.029, 3.21, 0.04);
        for (let y of [1.68, 4.39])
          for (let b of signs) beam(g, brass, [x - 0.078, y, 0.18], [x + 0.078, y + b * 0.14, 0.18], 0.013, 4);
      }
  }
  for (let j = 0; j < (l ? 6 : 16); j++) box(g, wood, 0, 1.58 + j * (l ? 0.47 : 0.18), 0.16, 1.73, 0.029, 0.03);
  for (let a of signs)
    for (let b of signs) beam(g, brass, [0, 0.7 + a * 0.34, 0.15], [b * 0.67, 0.7, 0.15], 0.025, 4);
  orb(g, brass, 0, 0.7, 0.17, 0.14, 0.14, 0.034, 7);
}
function gallery(g, l) {
  if (l === 2) {
    box(g, wine, 0, 0, 0, 6, 4, 4);
    box(g, amber, 0, 4, 0, 6, 0.51, 6);
    return;
  }
  box(g, sand, 0, -0.5, 0, 6.02, 0.89, 4.8);
  box(g, red, 0, 0.38, -1.73, 6.01, 3.5, 0.32);
  for (let x of [-2.8, 0, 2.8]) {
    pole(g, red, x, 0.38, 1.78, 0.14, 3.56, 0.14, 6);
    if (!l) pole(g, ivory, x, 0.38, 1.78, 0.24, 0.25);
  }
  box(g, jade, 0, 3.38, 1.78, 6, 0.45, 0.35);
  box(g, brass, 0, 3.58, 1.98, 6, 0.04, 0.04);
  for (let a of signs) g.at(0, 4.35, a * 1.47, 0, () => box(g, amber, 0, -0.12, 0, 6.04, 0.24, 3.22), 1, a * 0.36);
  box(g, gold, 0, 4.87, 0, 6.04, 0.21, 0.19);
  if (!l) lanternPaper(g, 0, 3.23, 1.82, { r: 0.23, h: 0.48 });
}
export function palaceModels(w) {
  model(w, 'dou', bracket, 2, 318);
  model(w, 'screen', panel, 6, 236);
  model(w, 'gallery', gallery, 7);
  model(
    w,
    'baluster',
    (g, l) => {
      box(g, ivory, 0, 0, 0, 1.99, 0.18, 0.31);
      box(g, ivory, 0, 0.91, 0, 2, 0.13, 0.2);
      box(g, pale, 0, 0.23, 0, 1.95, 0.57, 0.13);
      box(g, ivory, -0.91, 0, 0, 0.22, 1.24, 0.22);
      if (!l) {
        orb(g, ivory, -0.91, 1.31, 0, 0.16, 0.2, 0.16, 6);
        for (let a of signs) orb(g, ivory, 0, 0.52, a * 0.064, 0.31, 0.22, 0.045, 6);
      }
    },
    3,
    880,
  );
}
function row(c, k, x, y, z, len, yaw, unit) {
  let n = Math.round(len / unit);
  for (let j = 0; j < n; j++) {
    let t = len * ((j + 0.5) / n - 0.5);
    c.add(k, x + t * Math.cos(yaw), y, z - t * Math.sin(yaw), yaw, [len / n / unit, 1, 1]);
  }
}
const galleryRow = (c, x, z, len, yaw = 0) => {
  row(c, 'gallery', x, 3, z, len, yaw, 6);
  c.block(x, z, len / 2, 2, yaw, 8);
};
function fence(c, x, z, len, yaw = 0, h = 4) {
  const g = c.geo(x, z);
  g.at(x, 3, z, yaw, () => {
    box(g, wine, 0, 0, 0, len, h, 1.15);
    box(g, stone, 0, 0, 0, len, 0.48, 1.24);
    box(g, amber, 0, h, 0, len, 0.29, 1.72);
    box(g, gold, 0, h + 0.29, 0, len, 0.18, 0.35);
  });
}
function wing(c, x, z, w, d, h, yaw = -pi / 2, s = amber) {
  const g = c.geo(x, z),
    m = c.detail(x, z);
  c.block(x, z, w / 2, d / 2, yaw, 3 + h + d * 0.31);
  g.at(x, 3, z, yaw, () => {
    box(g, pale, 0, 0, 0, w + 2, 0.64, d + 2);
    box(g, wine, 0, 0.64, 0, w - 1, h - 0.64, d - 1.4);
    box(g, jade, 0, h - 0.54, d / 2, w, 0.53, 0.45);
    for (let j = 0, n = Math.ceil(w / 4); j <= n; j++)
      box(g, red, (j / n - 0.5) * w, 0.6, d / 2, 0.24, h - 0.6, 0.24);
    roof(g, w, d, h, d * 0.31, s, 1.12, 0.62);
    box(g, ivory, 0, 0, d / 2 + 1.44, w * 0.28, 0.34, 1.1);
  });
  m.at(x, 3, z, yaw, () => {
    for (let u = -w / 2 + 1.7; u < w / 2 - 1; u += 2.4) {
      box(m, dark, u, 1.25, d / 2 - 0.68, 1.83, h - 2, 0.1);
      for (let k = -2; k <= 2; k++) box(m, red, u + k * 0.34, 1.25, d / 2 - 0.6, 0.046, h - 2, 0.05);
      box(m, wood, u, h - 0.99, d / 2 - 0.58, 1.9, 0.07, 0.05);
    }
  });
}
// Outer offices, ceremonial compounds, six inner residences and secluded garden courts have different plans.
function court(c, x, z, L, W, kind) {
  const g = c.geo(x, z),
    b = W / 2 - 9,
    f = x - L / 2;
  const garden = kind === 'garden',
    grand = kind === 'grand',
    store = kind === 'store';
  // Grey brick paths cross planted quadrangles. Smaller service courts break up the perimeter.
  box(g, sand, x, 3.012, z, L - 3, 0.04, 5);
  box(g, sand, x, 3.013, z, 4, 0.04, W - 3);
  for (let a of signs) {
    if (W > 145) {
      const v = z + a * W * 0.303;
      fence(c, x, v, L - 22, 0, 3.4);
      for (let t of [-0.27, 0.03, 0.3]) {
        const u = x + t * L;
        if (L > 80)
          wing(c, u, z + a * W * 0.375, Math.max(12, L * 0.2), 9, 4.4, a > 0 ? pi : 0, t === 0.03 ? amber : gold);
        for (let j = 0; j < 4; j++) tree(c, u - 6 + j * 4, z + a * W * 0.336, j % 2 ? 'broad' : 'cedar', 1.35);
      }
    }
    if (garden) {
      for (let t of [-0.27, 0.2]) {
        let u = x + t * L,
          v = z + a * W * 0.18;
        box(g, stone, u, 3.04, v, L * 0.29, 0.41, W * 0.22);
        box(g, S([0.069, 0.14, 0.037], M.PLAIN), u, 3.45, v, L * 0.29 - 0.5, 0.08, W * 0.22 - 0.5);
        for (let j = 0; j < 26; j++) {
          const X = u + Math.sin(j * 3.7) * L * 0.126,
            Z = v + Math.cos(j * 2.21) * W * 0.096;
          c.add(j % 4 ? 'bush' : 'flowers', X, 3.52, Z, j, 1.8);
          if (j % 3 === 0) c.add(j % 2 ? 'broad' : 'cedar', X, 3.5, Z, j, 1.45);
        }
      }
      if (L > 80) wing(c, x - L * 0.29, z, 22, 11, 6, -pi / 2, gold);
    } else if (!store) {
      for (let t of [-0.3, -0.08, 0.33]) {
        let u = x + t * L,
          v = z + a * W * 0.2;
        if (t > 0.3 || (grand && t < -0.2)) continue;
        box(g, stone, u, 3.04, v, 8, 0.33, 8);
        box(g, S([0.08, 0.16, 0.04]), u, 3.37, v, 7.7, 0.06, 7.7);
        tree(c, u, v, 'broad', 1.43);
        for (let j = 0; j < 6; j++) tree(c, u + 3 * Math.cos(j), v + 3 * Math.sin(j), 'bush', 1.25);
      }
    }
  }
  for (let a of signs) {
    fence(c, f + 2, z + a * (W / 4 + 3), W / 2 - 6, pi / 2);
    fence(c, x, z + a * (W / 2 - 1), L);
    if (garden || grand || W > 145) galleryRow(c, x, z + a * b, L - 24, a > 0 ? pi : 0);
    else
      for (let j = 0; j < (store ? 3 : 2); j++) {
        let n = store ? 3 : 2;
        wing(
          c,
          f + 13 + ((L - 26) * (j + 0.5)) / n,
          z + a * (b - 1),
          (L - 26) / n - 4,
          store ? 10 : 8,
          store ? 4 : 5,
          a > 0 ? pi : 0,
          store ? tile : amber,
        );
      }
  }
  fence(c, x + L / 2 - 1, z, W, pi / 2);
  wing(c, f + 3, z, grand ? 22 : 13, 7, 4.6);
  if (garden) {
    hall(c, x + L * 0.17, z, 17, 16, 5.4, { open: true, double: true, s: jade });
    for (let a of signs)
      for (let j = 0; j < 6; j++) {
        let u = f + 17 + (j * (L - 35)) / 5,
          v = z + a * (14 + 8 * Math.sin(j * 1.9));
        tree(c, u, v, j % 3 ? 'cypress' : 'broad2', 1.42);
        c.add('outcrop', u, 3, v + a * 5, j, 0.78);
        tree(c, u + 3, v, 'bush', 1.7);
      }
  } else if (kind === 'library') {
    hall(c, x + 17, z, 43, 17, 7, { s: jade, double: true, base: 1.9 });
    wing(c, x - 23, z, 32, 11, 5);
    for (let a of signs) {
      wing(c, x, z + a * 49, 71, 9, 5, a > 0 ? pi : 0, tile);
      for (let j = 0; j < 8; j++) tree(c, x - 37 + j * 10, z + a * 32, j % 2 ? 'cedar' : 'broad', 1.42);
    }
  } else if (store) {
    for (let j = 0; j < 3; j++) {
      let u = f + 24 + (j * (L - 42)) / 2;
      if (W > 145) {
        for (let a of signs) {
          wing(c, u, z + a * 29, 46, 14, 5.3, -pi / 2, j === 2 ? gold : amber);
          for (let k = 0; k < 5; k++) tree(c, u - 12, z + a * (10 + k * 10), 'broad', 1.23);
        }
      } else wing(c, u, z, W * 0.46, 10, 4.8, -pi / 2, j === 2 ? amber : tile);
    }
  } else {
    let u = x + L * 0.21;
    if (grand) hall(c, u, z, W * 0.51, Math.min(21, L * 0.18), 7.3, { double: true, base: 2.3 });
    else wing(c, u, z, W * 0.56, 14, 6.2);
    if (L > 95) wing(c, x + L * 0.4, z, W * 0.54, 9, 4.9);
    if (L > 110) {
      wing(c, x - L * 0.16, z, W * 0.38, 11, 5);
      for (let a of signs) wing(c, x, z + a * W * 0.25, L * 0.53, 9, 5, a > 0 ? pi : 0);
    }
    for (let a of signs)
      for (let t of [-0.29, 0.04, 0.32]) {
        let v = z + a * (W * 0.28);
        box(g, stone, x + t * L, 3.05, v, 6, 0.35, 6);
        tree(c, x + t * L, v, t > 0 ? 'cypress' : 'broad2', 1.12);
      }
  }
}
function gardenNorth(c) {
  for (let a of signs) {
    for (let x of [1747, 1812]) {
      hall(c, x, a * 46, 12, 12, 4.4, { open: true, s: x > 1800 ? jade : gold });
    }
    for (let j = 0; j < 160; j++) {
      let x = 1731 + ((j * 31) % 101),
        z = a * (10 + ((j * 17) % 62));
      if (Math.min(Math.hypot(x - 1747, z - a * 46), Math.hypot(x - 1812, z - a * 46)) < 14) continue;
      tree(c, x, z, j % 3 ? 'cedar' : 'broad', 1.38 + 0.38 * Math.sin(j));
      if (j % 5 === 0) c.add('outcrop', x, 3, z, j, 0.81);
    }
  }
}
function meridian(c) {
  const g = c.geo(940, 0);
  // A U-shaped vermilion podium, three vaulted passages and four projecting corner pavilions.
  for (let a of signs) {
    box(g, wine, 941, 3, a * 45, 27, 12, 46);
    box(g, wine, 941, 3, a * 10, 27, 12, 11);
    box(g, wine, 919, 3, a * 58, 63, 12, 19);
    box(g, pale, 919, 15, a * 58, 63, 0.53, 20);
    galleryRowRaised(c, 911, a * 58, 26, 0, 15.5);
    for (let x of [891, 941]) hall(c, x, a * 58, 16, 15, 6, { base: 12.55, double: true, onWall: true });
  }
  for (let z of [-19, 0, 19]) {
    let r = z ? 3.5 : 4.5;
    for (let j = 0; j < 32; j++) {
      let u = r * ((j + 0.5) / 16 - 1),
        h = 4 + Math.sqrt(r * r - u * u);
      box(g, wine, 941, 3 + h, z + u, 27, 12 - h, r / 16 + 0.02);
    }
    for (let a of signs)
      path(
        g,
        sand,
        range(25).map((j) => [941 + a * 13.54, 7 + r * Math.sin((j * pi) / 24), z + r * Math.cos((j * pi) / 24)]),
        0.27,
      );
  }
  box(g, pale, 941, 15, 0, 27.6, 0.46, 118);
  hall(c, 941, 0, 62, 24, 10, { base: 12.46, onWall: true, double: true, label: '午门' });
}
function galleryRowRaised(c, x, z, len, yaw, y) {
  row(c, 'gallery', x, y, z, len, yaw, 6);
}
export function imperial(c, bridge) {
  meridian(c);
  // Four pairs of bronze cauldrons and two sun dials flank the raised audience terrace.
  for (let a of signs) {
    const m = c.geo(1214, a * 33),
      z = a * 33;
    pole(m, pale, 1214, 8.4, z, 1.48, 0.51, 1.33);
    pole(m, pale, 1214, 8.91, z, 0.49, 1.43, 0.66);
    m.at(
      1214,
      10.38,
      z,
      0,
      () => {
        pole(m, ivory, 0, 0, 0, 1.13, 0.14);
        pole(m, dark, 0, -0.78, 0, 0.036, 1.8);
      },
      1,
      0,
      0.54,
    );
    for (let x of [1210, 1288, 1392, 1442]) {
      const v = a * 39;
      pole(m, stone, x, 8.4, v, 1.11, 0.31);
      orb(m, brass, x, 9.51, v, 0.98, 0.85, 0.98);
      pole(m, brass, x, 10.1, v, 0.93, 0.18);
      pole(m, dark, x, 10.28, v, 0.81, 0.025);
      for (let b of signs) orb(m, brass, x, 9.79, v + b * 0.98, 0.21, 0.18, 0.23);
    }
  }
  // Carved stone edges and parapets cap the vermilion gate platform.
  for (let a of signs) {
    row(c, 'baluster', 919, 15.53, a * 67.5, 61, 0, 2);
    row(c, 'baluster', 919, 15.53, a * 48.5, 61, 0, 2);
    row(c, 'baluster', 927.5, 15.46, a * 23, 46, pi / 2, 2);
    let m = c.geo(941, 0);
    box(m, stone, 919, 3, a * 58, 64, 0.82, 19.3);
    for (let v of [-19, 0, 19]) {
      let R = v ? 3.5 : 4.5;
      box(m, sand, 927.4, 3, v + a * R, 0.31, 4, 0.46);
      for (let j = 0; j < 17; j++) {
        let t = ((j + 0.5) * pi) / 17;
        m.at(
          927.37,
          7 + (R + 0.13) * Math.sin(t),
          v + (R + 0.13) * Math.cos(t),
          0,
          () => box(m, ivory, 0, -0.13, 0, 0.21, 0.25, 0.49),
          1,
          -t,
        );
      }
    }
  }
  const g = c.geo(1250, 0);
  // Marble approach aligned to the front edge of each terrace. Dragon relief down the centre.
  for (let j = 0; j < 36; j++) {
    const x = 1183 + j * 0.52,
      y = 3 + (j + 1) * 0.15;
    for (let z of [-25, 0, 25]) box(g, ivory, x, 3, z, 0.53, y - 3, z ? 9 : 15);
    box(g, pale, x, y, 0, 0.56, 0.17, 3.7);
    orb(g, ivory, x, y + 0.17, Math.sin(j * 0.63), 0.38, 0.17, 0.32, 6);
  }
  for (let z of [-29.6, -20.4, -7.6, -2, 2, 7.6, 20.4, 29.6])
    beam(g, ivory, [1183, 3.84, z], [1202, 9.32, z], 0.17);
  for (let a of signs) {
    for (let x of [1212, 1286, 1370, 1445]) {
      for (let j = 0; j < 33; j++) box(g, ivory, x, 3, a * (60 - j * 0.48), 7, ((j + 1) * 5.4) / 33, 0.49);
    }
    for (let z of [38, 73])
      for (let x of [1116, 1457, 1508]) {
        pole(g, pale, x, 3, a * z, 1.3, 0.52);
        pole(g, brass, x, 3.52, a * z, 0.79, 1.47, 1.11);
        pole(g, brass, x, 5, a * z, 1.22, 0.13);
      }
    for (let x of [934, 1846]) {
      const z = a * 326;
      g.at(x, 23, z, pi / 2, () => roof(g, 27, 10, 0, 4, gold, 1.9, 1.5, true));
      g.at(x, 26, z, 0, () => roof(g, 11, 11, 0, 4.4, gold, 1.9, 1.6, true));
      pole(g, brass, x, 30, z, 0.56, 2.6, 0.11);
    }
  }
  // Smaller annexes close the long inner courts, leaving the ceremonial axis clear.
  for (let a of signs) {
    for (let x of [1125, 1223, 1279, 1334, 1425, 1518, 1637]) wing(c, x, a * 74, 26, 9, 4.6, a > 0 ? pi : 0);
    for (let x of [1505, 1578, 1643, 1697])
      for (let j = 0; j < 4; j++) tree(c, x, a * (29 + j * 9), 'broad', 1.24);
    for (let x of [1137, 1454]) for (let j = 0; j < 6; j++) pole(g, pale, x, 3, a * (13 + 6 * j), 0.39, 1.24, 0.3);
  }

  for (let a of signs) {
    for (let [x, z, L, W, k] of [
      [1010, 202, 120, 195, a > 0 ? 'library' : 'store'],
      [1168, 198, 178, 201, a > 0 ? 'grand' : 'garden'],
      [1329, 151, 128, 103, 'grand'],
      [1329, 257, 128, 94, 'store'],
      [1444, 202, 94, 203, a > 0 ? 'garden' : 'grand'],
      [1541, 147, 88, 92, 'home'],
      [1632, 147, 88, 92, 'home'],
      [1723, 147, 88, 92, a < 0 ? 'garden' : 'home'],
      [1541, 245, 88, 96, 'home'],
      [1632, 245, 88, 96, a > 0 ? 'garden' : 'home'],
      [1723, 245, 88, 96, 'home'],
      [1803, 199, 62, 198, 'garden'],
    ])
      court(c, x, a * z, L, W, k);
    for (let x = 960; x < 1836; x += 10) tree(c, x, a * 311, x % 30 ? 'cypress' : 'broad2', 1.2);
    galleryRow(c, 1022, a * 87, 132, a > 0 ? pi : 0);
    galleryRow(c, 1287, a * 89, 350, a > 0 ? pi : 0);
    galleryRow(c, 1606, a * 86, 218, a > 0 ? pi : 0);
    for (let x of [1095, 1488, 1718]) galleryRow(c, x, a * 59, 55, pi / 2);
    for (let x of [1172, 1385, 1598, 1681]) wing(c, x, a * 73, 38, 10, 6, a > 0 ? pi : 0);
    for (let x of [1120, 1464, 1521, 1705]) for (let z of [40, 65]) tree(c, x, a * z, 'cypress', 1.25);
  }
  gardenNorth(c);
  hall(c, 1488, 0, 35, 13, 6, { base: 2, label: '乾清门' });
  hall(c, 1613, 0, 18, 18, 6, { base: 2, label: '交泰殿' });
  hall(c, 1846, 0, 39, 16, 7, { base: 10, double: true, label: '神武门' });
  for (let [u, v] of [
    [955, 1003],
    [1028, 1193],
    [1459, 1730],
    [1730, 1840],
  ]) {
    let g = c.geo(u, 0);
    box(g, pale, (u + v) / 2, 3.025, 0, v - u, 0.043, 7);
    for (let a of signs) box(g, sand, (u + v) / 2, 3.023, a * 15, v - u, 0.04, 2.1);
  }
  for (let z of [-40, -20, 0, 20, 40]) bridge(c, jinshui(z), z, 27, 0, 1.52, z ? 6.6 : 9);
  for (let a of signs)
    for (let z = -86; z < 86; z += 2) {
      const x = jinshui(z) + a * 8.4,
        next = jinshui(z + 2) + a * 8.4,
        g = c.geo(x, z),
        yaw = Math.atan2(x - next, 2) + pi / 2;
      g.at((x + next) / 2, 0, z + 1, yaw, () =>
        box(g, stone, 0, -2, 0, Math.hypot(next - x, 2) + 0.25, 5.13, 1.4),
      );
      if (Math.abs(z) > 46 || Math.abs(z - 20 * Math.round(z / 20)) > 4) c.add('baluster', x, 3.12, z, yaw);
    }
}
