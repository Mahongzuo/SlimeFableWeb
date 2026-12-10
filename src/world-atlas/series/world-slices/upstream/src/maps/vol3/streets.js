// Details at street scale. Keep small objects in the near cells and long silhouettes in the main cells.
import {
  S,
  M,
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
  tower,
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
  office,
  ACT,
} from './kit.js';
import { bench, lanternPaper, crate, lampPost, umbrella, bicycle, table, chair } from '../../world/kit.js';
import { rock } from '../../world/countries/common.js';
import { qin, canal, shore, bund, bay, north } from './terrain.js';
function stop(c, x, z, yaw) {
  const g = c.detail(x, z);
  g.at(x, 3.16, z, yaw, () => {
    box(g, steel, 0, 2.8, 0, 7, 0.18, 2.4);
    box(g, glass, 0, 0.25, -0.9, 6, 2.45, 0.08);
    for (let u of [-3, 0, 3]) pole(g, dark, u, 0, -0.9, 0.08, 2.8);
    bench(g, 3);
    plaque(
      c,
      g,
      ['同春茶馆', '外滩', '西关茶楼', '中华门', '趵突泉', '龙井茶舍', '洪崖洞', '深圳湾'][c.i],
      0,
      2.55,
      1.18,
      2.1,
      0.56,
    );
    for (let j = 0; j < 6; j++) box(g, j % 2 ? ivory : jade, 2, 0.64 + j * 0.18, -0.81, 1.2, 0.12, 0.04);
  });
}
function bank(c, x, z, yaw, len) {
  const g = c.geo(x, z);
  g.at(x, 0, z, yaw, () => {
    box(g, stone, 0, -2, 0, len + 0.15, 5, 1.4);
    box(g, ivory, 0, 3, 0, len + 0.15, 0.16, 1.56);
    rail(g, stone, 0, 3.15, 0, len, 0.85, 2.4);
  });
}
function palace(c) {
  const g = c.geo(1260, 0);
  // Three marble terraces, stair flights and ceremonial pairs.
  for (let a of [-1, 1]) {
    for (let x of [1200, 1230, 1278]) {
      pole(g, stone, x, 8.4, a * 32, 1.12, 0.42);
      pole(g, S([0.16, 0.22, 0.16], M.METAL), x, 8.82, a * 32, 0.74, 1.36, 1.07);
      pole(g, gold, x, 10.17, a * 32, 1.12, 0.13);
    }

    for (let j = 0; j < 35; j++) pole(c.detail(1570, 420), stone, 1442 + j * 7.4, 3, 420, 0.16, 0.65);
  }
  // Painted brackets and individual tiled ribs on the principal roofs.
  for (let [x, w, d, h, base] of [
    [941, 63, 24, 9, 12],
    [1095, 57, 22, 9, 3],
    [1250, 64, 37, 11, 8],
    [1420, 52, 26, 10, 7],
  ]) {
    let m = c.detail(x, 0),
      o = Math.min(4, d * 0.18),
      r = Math.min(8, d * 0.27);
    m.at(x, 3 + base + h, 0, -pi / 2, () => {
      for (let k = 0; k < 2; k++) {
        let W = (w * (k ? 0.78 : 1)) / 2 + o,
          D = (d * (k ? 0.72 : 1)) / 2 + o;
        for (let a of [-1, 1])
          for (let u = -W + 0.3; u < W; u += 0.34) {
            const pts = range(8).map((j) => {
              let t = j / 7,
                v = u / W;
              return [
                v * (W - t * D),
                k * r * 0.91 + r * t ** 1.46 + o * 0.62 * (1 - t) ** 2.2 * Math.abs(v) ** 2.4 + 0.045,
                a * D * (1 - t),
              ];
            });
            path(m, S([0.98, 0.49, 0.042], M.GOLD), pts, 0.046, 4);
          }
      }
    });
  }
}
function shikumen(c) {
  stop(c, 1148, -111, pi / 2);
  for (let j = -12; j <= 12; j++) {
    let z = j * 14,
      g = c.detail(913, z);
    g.at(918.4, 3, z, pi / 2, () => {
      for (let a of [-1, 1]) box(g, stone, a * 1.17, 0, 0, 0.31, 3, 0.36);
      box(g, wood, 0, 0, 0, 2, 2.6, 0.23);
      box(g, ivory, 0, 2.64, 0, 2.9, 0.28, 0.46);
      for (let a of [-1, 1]) orb(g, gold, a * 0.18, 1.15, 0.14, 0.06);
    });
  }
  for (let j = -33; j < 34; j++) {
    let z = j * 12,
      x = bund(z) - 178;
    bank(c, x, z, pi / 2 + Math.atan(0.3125 * Math.cos(z / 240)), 12.8);
  }
}
function lingnan(c) {
  stop(c, 1211, 52, pi / 2);
  for (let j = -10; j <= 10; j++) {
    let z = j * 14,
      g = c.detail(1172, z);
    g.at(1177.14, 3, z, pi / 2, () => {
      for (let k = 0; k < 4; k++) {
        let u = -4.95 + k * 3;
        for (let v = 0; v < 3; v++)
          for (let b of [-1, 1])
            box(
              g,
              S(
                [
                  [0.025, 0.26, 0.22],
                  [0.52, 0.16, 0.06],
                  [0.09, 0.16, 0.42],
                ][(v + k) % 3],
                M.GLASS,
                0,
                0.2,
              ),
              u + b * 0.38,
              4.48 + v * 0.51,
              0.03,
              0.65,
              0.42,
              0.036,
            );
        path(
          g,
          ivory,
          range(15).map((t) => [u + 1.03 * Math.cos((t * pi) / 14), 6 + Math.sin((t * pi) / 14), 0.04]),
          0.095,
        );
      }
      if (j % 2 === 0) {
        umbrella(g, [0.61, 0.1, 0.03], { r: 1.6 });
        g.at(0, 0, 2, 0, () => table(g));
        g.at(1, 0, 2, -pi / 2, () => chair(g));
      }
    });
    for (let k = 0; k < 6; k++) tree(c, 1199 + k * 0.45, z, 'flowers');
  }
}
function qinhuai(c) {
  for (let j = 0; j < 68; j++) {
    let x = 1040 + j * 12,
      z = qin(x),
      yaw = -Math.atan(0.27 * Math.cos((x - 1400) / 133));
    for (let a of [-1, 1]) {
      if (Math.abs(x - 1230) < 9 || Math.abs(x - 1700) < 9) continue;
      bank(c, x, z + a * 34, yaw, 12.42);
      if (j % 3 === 0) {
        let d = c.detail(x, z);
        d.at(x, 3, z + a * 37, 0, () => {
          pole(d, wood, 0, 0, 0, 0.086, 3.9);
          lanternPaper(d, 0, 3.5, -a * 0.4, { r: 0.33, h: 0.62 });
        });
        c.lamp(x, 6, z + a * 37, [1, 0.22, 0.048], 6, 0.85);
      }
    }
  }
  for (let j = 0; j < 38; j++) tree(c, 1030 + j * 19, -161, 'broad', 1.35);
  for (let j = 0; j < 26; j++) {
    let x = 1140 + j * 17,
      z = qin(x) + 70;
    if (Math.abs(x - 1570) < 70) continue;
    tree(c, x, z, 'broad2');
  }
}
function springs(c) {
  for (let j = 0; j < 54; j++) {
    let a = (j * T) / 54;
    if (Math.cos(a) > 0.85) continue;
    let x = 1180 + 34 * Math.cos(a),
      z = 23 * Math.sin(a);
    rock(c, x, z, 1.5 + c.rng(), [0.25, 0.26, 0.22], { y: 1.5 });
    if (j % 3 === 0) c.add('reed', x, 0, z, j, 0.64);
  }
  for (let j = 0; j < 16; j++) {
    let x = 1220 + j * 6,
      z = canal(x);
    for (let a of [-1, 1]) bank(c, x, z + a * 9.5, -Math.atan(0.207 * Math.cos((x - 1200) / 58)), 6.15);
  }
  for (let j = 0; j < 17; j++) box(c.geo(1150, 0), stone, 1145 + j * 0.42, -2, 0, 0.44, 5 - j * 0.17, 6);
  for (let j = 0; j < 220; j++) {
    let a = (T * j) / 220,
      x = 1750 + 371 * Math.cos(a),
      z = 430 * Math.sin(a);
    if (c.h(x, z) > 1 && Math.hypot(x - 1980, z - 383) > 30) {
      tree(c, x, z, 'willow', 1.12);
      c.add('reed', x - 3 * Math.cos(a), 0, z - 3 * Math.sin(a), a, 1.1);
    }
  }
}
function west(c) {
  for (let j = 0; j < 240; j++) {
    let a = (T * j) / 240,
      x = 1460 + 569 * Math.cos(a),
      z = 481 * Math.sin(a);
    if (c.h(x, z) > 1) tree(c, x, z, 'willow', 1.1);
    else if (c.h(x, z) > -3) c.add('reed', x, 0, z, a, 1);
  }
  for (let x of [1030, 1910]) {
    let z = x < 1500 ? -333 : 295;
    if (c.h(x, z) > 0) hall(c, x, z, 12, 10, 4, { s: tile, open: true });
  }
}
function mountain(c) {
  // Street-level restaurants under the balconies and lit eave lines.
  for (let j = -7; j <= 7; j++) {
    let x = 1390 + j * 16,
      z = north(x) + 92,
      y = 16 + 2 * Math.cos(j * 0.8),
      g = c.detail(x, z);
    for (let k = 0; k < 6; k++) {
      if (k > 3 && Math.abs(j) % 5 === 2) continue;
      g.at(x, y + 11 * k, z + 12 * k, pi, () => {
        for (let u = -6; u <= 6; u += 2) {
          pole(g, wood, u, 0, 6.65, 0.085, 7);
          lanternPaper(g, u, 6.9, 6.7, { r: 0.19, h: 0.44 });
        }
        box(g, lit, 0, 7.91, 5.54, 14, 0.08, 0.11);
        box(g, wood, 0, 3.73, 6.16, 14, 0.28, 1.83);
      });
    }
  }
  for (let j = 0; j < 18; j++) {
    let x = 970 + j * 31,
      z = -335 - 32 * Math.sin(j * 0.4);
    if (c.world.edgeDistance(x, z) > 43 && Math.abs(x - 1300) > 36) office(c, x, z, 22, 22, 42 + c.rng() * 72);
  }
}
function coast(c) {
  stop(c, 1249, 85, 0);
  for (let j = 0; j < 34; j++) {
    let z = j * 21 - 346,
      x = bay(z) + 22;
    let g = c.detail(x, z);
    g.at(x, 3, z, pi / 2, () => {
      bench(g);
      lampPost(g);
    });
    for (let k = 0; k < 7; k++) tree(c, x + 3, z + k * 0.6, 'flowers');
  }
  for (let j = 0; j < 48; j++) {
    let z = j * 11 - 248;
    tree(c, 1535, z, 'datepalm');
    tree(c, 1567, z, 'datepalm');
  }
}
export const streets = [palace, shikumen, lingnan, qinhuai, springs, west, mountain, coast];
