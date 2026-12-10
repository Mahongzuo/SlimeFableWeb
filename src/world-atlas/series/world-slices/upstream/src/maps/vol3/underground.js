import { cavityFrame, roomShell, caveShell, chamberLamp } from '../../world/countries/common.js';
import {
  S,
  M,
  pi,
  T,
  range,
  stone,
  ivory,
  brick,
  red,
  gold,
  wood,
  jade,
  steel,
  lit,
  dark,
  box,
  pole,
  orb,
  beam,
  path,
  plaque,
} from './kit.js';
import { fish } from './heritage.js';
export function secret(c) {
  const i = c.i,
    f = cavityFrame(i),
    g = c.geo(f.px, f.pz),
    wet = [4, 5, 7].includes(i),
    water = S([0.018, 0.19, 0.21], M.WATER, 0, 0.35);
  f.run(g, () => {
    if (wet) caveShell(g, f, stone, { seed: 30 + i });
    else roomShell(g, f, { floor: stone, wall: i === 6 ? stone : brick });
    if (!wet && i !== 1) {
      for (let z of [-2, -9, -16]) {
        path(
          g,
          stone,
          range(39).map((j) => [17 * Math.cos((j * pi) / 38), -7 + 14 * Math.sin((j * pi) / 38), z]),
          0.56,
        );
        for (let a of [-1, 1]) {
          pole(g, stone, a * 14, -8, z, 0.59, 9);
          orb(g, lit, a * 13, 1, z, 0.32, 0.52, 0.32);
        }
      }
    }
    if (i === 0 || i === 2) {
      box(g, water, 0, -7.8, -8, 9, 0.45, 16);
      for (let a of [-1, 1]) {
        box(g, stone, a * 6, -8, -8, 3, 2, 16);
        for (let j = 0; j < 9; j++) pole(g, ivory, a * 5, -6, -1 - j * 2, 0.19, 1.2);
      }
      if (i === 0) {
        box(g, stone, 0, -8, -16, 10, 13, 3);
        box(g, ivory, 0, 4, -16, 11, 0.73, 4);
        orb(g, stone, 0, -1, -14, 3, 2.6, 2);
        orb(g, stone, 0, -2, -11, 2, 1.4, 2);
        for (let a of [-1, 1]) {
          orb(g, ivory, a * 1.1, 0, -12, 0.69, 0.52, 0.48);
          orb(g, dark, a * 1.1, 0, -11.58, 0.23);
          beam(g, stone, [a * 0.28, 0.35, -11.4], [a * 2.6, 1.3, -12], 0.4);
          path(
            g,
            ivory,
            [
              [a * 1.8, 0.5, -13],
              [a * 3, 2, -14],
              [a * 3.9, 2.9, -13],
            ],
            [0.49, 0.32, 0.07],
          );
          orb(g, dark, a * 0.65, -1.47, -9.28, 0.24, 0.16, 0.14);
          path(
            g,
            ivory,
            [
              [a, -2, -10],
              [a * 2, -2.6, -9],
              [a * 4, -1.6, -10],
              [a * 4.8, -0.2, -11],
            ],
            [0.18, 0.14, 0.1, 0.025],
          );
          for (let j = 0; j < 7; j++)
            orb(g, stone, a * (2.6 + 0.32 * Math.sin(j)), 1 - j * 0.62, -13, 0.64, 0.45, 0.81);
        }
        orb(g, dark, 0, -2.56, -9.32, 1, 0.46, 0.3);
        pole(g, water, 0, -7.5, -9.2, 0.74, 5, 0.54);
        for (let j = 0; j < 30; j++) orb(g, ivory, Math.sin(j * 1.3), -7.34, -9.2 + Math.cos(j), 0.17, 0.08, 0.18);
      } else {
        plaque(c, g, '南越水苑', 0, 1, -17, 8, 2);
        for (let a of [-1, 1])
          for (let k = 0; k < 30; k++)
            box(g, stone, a * c.rng.range(8, 13), -8, c.rng.range(-15, -2), 1.4, c.rng.range(0.6, 4), 1.2);
      }
    }
    if (i === 1) {
      for (let u = -16; u <= 16; u += 4) {
        box(g, steel, u, -8, -15, 0.32, 13, 0.32);
        box(g, steel, u, 5, -9, 0.34, 0.36, 13);
        box(g, lit, u, 4.5, -4, 2, 0.16, 0.18);
      }
      plaque(c, g, '外滩', 0, 1, -16, 7, 2);
      for (let j = -17; j <= 17; j++) box(g, gold, j, -5, -5, 0.87, 0.08, 0.21);
      for (let a of [-1, 1]) box(g, steel, 0, -6, -8 + a * 0.84, 37, 0.23, 0.12);
      for (let j = -17; j < 18; j++) box(g, wood, j, -6.3, -8, 0.27, 0.25, 4);
      box(g, stone, 0, -8, -4, 36, 3, 3);
      box(g, lit, 0, 4, -7, 32, 0.12, 0.15);
    }
    if (i === 3)
      for (let j = -12; j <= 12; j += 4) {
        pole(g, wood, j, -8, -12, 0.27, 8);
        box(g, wood, j, 0.1, -12, 4.2, 0.6, 0.6);
        orb(g, lit, j, -0.71, -12, 0.24, 0.42, 0.24);
      }
    if (i === 6)
      for (let j = 0; j < 12; j++) {
        box(g, steel, -9, -8, -2 - j, 0.18, 1.3 + j * 0.26, 0.18);
        box(g, lit, 8, 3, -2 - j, 0.17, 0.1, 0.6);
      }
    if (i === 3 || i === 6) {
      for (let j = -1; j <= 1; j++) {
        let u = j * 10;
        box(g, dark, u, -8, -17, 6, 7, 0.4);
        orb(g, dark, u, -1, -17, 3, 3, 0.32);
        path(
          g,
          stone,
          range(21).map((k) => [u + 3.1 * Math.cos((k * pi) / 20), -1 + 3.1 * Math.sin((k * pi) / 20), -16.6]),
          0.34,
        );
      }
      for (let j = 0; j < 8; j++)
        if (i === 3) box(g, wood, -11 + (j % 3) * 2, -8 + Math.floor(j / 3) * 1.4, -6, 1.85, 1.38, 1.5);
        else box(g, stone, 0, -8, -8 - j, 5, j * 0.43 + 0.3, 1);
      if (i === 6)
        for (let j = 0; j < 3; j++) beam(g, steel, [-16, 3 + j * 0.45, -9], [16, 3 + j * 0.45, -9], 0.15);
    }
    if (wet) {
      for (let j = 0; j < 130; j++) {
        let a = c.rng.range(-15, 15),
          d = c.rng.range(-12, -1);
        orb(g, stone, a, -5.3, d, c.rng.range(0.18, 1.1), c.rng.range(0.2, 1.2), 0.7, 7);
        if (j % 3 === 0)
          path(
            g,
            jade,
            [
              [a, -5, d],
              [a + 0.3, -4, d],
              [a - 0.4, -2, d],
            ],
            [0.12, 0.15, 0.015],
            4,
          );
      }
      box(g, water, 0, -7, -9, 35, 1.35, 17);
      for (let j = 0; j < 110; j++) {
        let x = c.rng.range(-15, 15),
          z = c.rng.range(-16, -2);
        path(
          g,
          jade,
          [
            [x, -6, z],
            [x + 0.3, -5, z],
            [x - 0.4, -5 + c.rng() * 3, z],
          ],
          0.07,
          4,
        );
      }
      if (i === 4)
        for (let j = 0; j < 230; j++) {
          let y = c.rng.range(-5, 5),
            x = (7 * Math.sin(j * 2.1)) | 0;
          orb(g, S([0.2, 0.7, 0.8], M.GLASS, 0, 0.65), x + c.rng(), y, -9 + c.rng(), 0.08, 0.11, 0.08, 6);
        }
      if (i === 5)
        for (let x of [-8, 0, 8]) {
          pole(g, stone, x, -6, -11, 0.98, 7);
          box(g, stone, x, 1, -11, 8.2, 1.2, 2.6);
        }
      if (i === 7)
        for (let k = 0; k < 27; k++) {
          let x = c.rng.range(-14, 14),
            d = c.rng.range(-14, -4),
            a = c.rng.range(-2, 3);
          path(
            g,
            wood,
            [
              [x, 8, d],
              [x + a, 3, d + 1],
              [x - a, 0, d],
              [x + c.rng.range(-4, 4), -6, d + 2],
            ],
            [0.65, 0.39, 0.18, 0.07],
          );
          for (let b of [-1, 1])
            path(
              g,
              wood,
              [
                [x + a, 3, d + 1],
                [x + a + b * 2, 0.6, d],
                [x + b * 3, -6, d + 1],
              ],
              [0.17, 0.09, 0.02],
            );
        }
    }
  });
  if (i === 1)
    for (let j = -1; j <= 1; j++)
      c.world.life.custom(
        c,
        'v',
        'metro',
        (t, o) => {
          let [x, y, z] = f.pt(11 * Math.sin(t * 0.6) + j * 20, -6, 8);
          Object.assign(o, { x, y, z, yaw: f.yaw });
        },
        { tint: [0.87, 0.86, 0.72] },
      );
  if (wet) {
    let [x, y, z] = f.pt(0, -1, 9);
    fish(c, x, y, z, 6, 40);
    for (let j = 0; j < 16; j++)
      c.world.life.custom(
        c,
        'f',
        'koi',
        (t, o) => {
          let a = j + t * 0.36;
          [o.x, o.y, o.z] = f.pt(10 * Math.sin(a), -2 + 1.5 * Math.cos(j * 4), 5 + Math.cos(a));
          o.yaw = f.yaw + (Math.cos(a) > 0 ? 0 : pi);
        },
        { scale: 2.2, tint: j % 2 ? [1, 0.48, 0.055] : [0.21, 0.66, 1] },
      );
  }
  for (let u of [-9, 0, 9]) chamberLamp(c, f, u, 0, 7, wet ? [0.18, 0.81, 1] : [1, 0.54, 0.19], 17, 2.4);
}
