import * as K from './kit.js';
import { cable, fence } from '../../world/kit.js';
import { shops } from './lettering.js';
import { grade, node, nearest, shore, inside, sites } from './plan.js';
import { car } from './vehicles.js';
import { rng } from '../../lib/math.js';
const { box, cyl, rod, ball, paint, iron, steel, white, ivory, wood, glass, amber, green, sign, brick, red, slate } = K;
export function frontage(c, g, b) {
  const { w, d, h, t, v, home } = b,
    i = c.i,
    f = d / 2,
    r = rng(456 + v),
    accent = [K.ruby, K.blue, K.teal, green, K.pink, K.gold, K.ruby, K.teal][i];
  // Distinct street-level window bays, recessed displays, sills, lintels and mullions.
  let q = b.highrise ? 1.68 : 2.85 + b.s.p * 0.16,
    n = Math.floor(w / q);
  for (let j = 0; j < n; j++) {
    let x = -w / 2 + (j + 0.5) * q;
    for (let k = 1; k < Math.min(5, Math.floor(h / 3.34)); k++) {
      let y = k * 3.34 + 0.52;
      if (b.highrise || (t === 'painted' && x < 0) || (['gallery', 'jazz', 'motel'].includes(t) && k === 1)) continue;
      box(g, ivory, x, y, f + 0.12, q * 0.68, 0.15, 0.32);
      box(g, steel, x, y + 2.17, f + 0.1, q * 0.64, 0.11, 0.21);
      if (i === 3 || (home && i === 6))
        for (let u of [-1, 1]) {
          box(g, green, x + u * q * 0.36, y + 0.13, f + 0.086, 0.31, 1.98, 0.14);
          for (let l = 0; l < 7; l++) box(g, iron, x + u * q * 0.36, y + 0.24 + l * 0.24, f + 0.17, 0.29, 0.026, 0.03);
        }
      if ((j + v + k) % 7 === 0) {
        box(g, steel, x, y + 0.21, f + 0.28, 0.86, 0.45, 0.53);
        for (let l = -3; l <= 3; l++) box(g, iron, x + l * 0.088, y + 0.26, f + 0.553, 0.032, 0.31, 0.03);
      }
      if ((j + v + k) % 5 === 0) {
        box(g, wood, x, y + 0.14, f + 0.25, 1.24, 0.26, 0.34);
        for (let l = -2; l <= 2; l++)
          ball(g, l % 2 ? K.ruby : green, x + l * 0.21, y + 0.46, f + 0.24, 0.16, 0.15, 0.14, 5);
      }
    }
    if (!home && Math.abs(x) > 1.3) {
      for (let k = 0; k < 4; k++) {
        let a = x + q * 0.12 * (k - 1.5);
        box(g, [wood, K.gold, accent, steel][k], a, 0.76, f + 0.23, 0.19, 0.21 + r() * 0.42, 0.15);
      }
      box(g, wood, x, 0.68, f + 0.24, q * 0.81, 0.08, 0.22);
      box(g, amber, x, 2.38, f + 0.19, q * 0.75, 0.025, 0.025);
    }
  }
  if (!home) {
    let x = w * 0.38;
    box(g, iron, x, 4.24, f + 0.86, 0.09, 0.1, 1.74);
    for (let u of [-1, 1])
      g.at(x + u * 0.07, 3.62, f + 1.15, (u * Math.PI) / 2, () =>
        sign(c, g, shops[i][v % 6], 0, 0, 0, 1.54, 0.91, 0.46),
      );
    if (v % 3 === 1) {
      g.at(-w * 0.35, 0, f + 2.4, 0.33, () => {
        box(g, wood, 0, 0, 0, 0.78, 1.07, 0.14);
        sign(c, g, 'RECORDS', 0, 0.76, 0.11, 0.71, 0.26, 0.04);
        for (let k = 0; k < 4; k++) box(g, ivory, 0, 0.21 + k * 0.09, 0.086, 0.39, 0.025, 0.02);
      });
    }
    if (v % 2 === 0) g.at(w * 0.36, 0.02, f + 3.3, 0.4, () => K.bicycle(g));
  } else {
    for (let u of [-1, 1]) {
      let x = u * w * 0.41;
      box(g, green, x, 0.1, f + 2.8, w * 0.12, 0.83, 0.8);
      cyl(g, iron, x, 0, f + 3.52, 0.046, 1.17, 6);
      box(g, steel, x, 1.04, f + 3.52, 0.42, 0.31, 0.52);
    }
  }
  if (v % 4 === 0) {
    let x = -w * 0.33;
    cyl(g, K.ruby, x, 0, f + 4, 0.14, 0.69, 9);
    cyl(g, K.ruby, x, 0.69, f + 4, 0.19, 0.09, 9);
    ball(g, K.ruby, x, 0.78, f + 4, 0.17, 0.13, 0.17, 7);
    box(g, steel, x, 0.43, f + 4, 0.48, 0.13, 0.13);
  }
  if (v % 4 === 2) {
    let x = w * 0.32;
    box(g, K.blue, x, 0.06, f + 3, 0.61, 1.12, 0.55);
    box(g, iron, x, 0.95, f + 3.29, 0.46, 0.1, 0.04);
    box(g, white, x, 0.63, f + 3.29, 0.29, 0.18, 0.03);
  }
  if (v % 5 === 1) {
    g.at(-w * 0.38, 0, f + 2, 0, () => K.crate(g));
    g.at(-w * 0.38 + 0.7, 0, f + 2, 0.31, () => K.barrel(g));
  }
  if (i === 3 || i === 2) {
    for (let j = 0; j < 9; j++)
      ball(g, j % 2 ? K.ruby : green, -w * 0.46 + 0.22 * Math.sin(j), 0.34 * j + 0.3, f + 0.39, 0.31, 0.4, 0.31, 6);
  }
  if (i === 0 || i === 1 || i === 6) {
    for (let j = 0; j < 3; j++) box(g, ivory, 0, h - 0.23 + j * 0.14, f + 0.035 + j * 0.075, w, 0.1, 0.15 + j * 0.15);
  }
}
import { streetAt } from './plan.js';
export function furniture(c) {
  let i = c.i,
    r = rng(819 + i),
    cache = Array.from({ length: 8 }, (_, k) => car(k).g.build());
  for (let j = 0; j < 11; j++)
    for (let k = 0; k < 5; k++) {
      if (!streetAt(i, j, k, true) || shore(i, ...node(i, j, k)) < 0) continue;
      let a = node(i, j, k),
        b = node(i, j + 1, k),
        yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      for (let u of [-1, 1])
        for (let q = 0; q < 3; q++) {
          let f = 0.21 + q * 0.27,
            x = a[0] + f * (b[0] - a[0]) + u * 6.25 * Math.cos(yaw),
            z = a[1] + f * (b[1] - a[1]) - u * 6.25 * Math.sin(yaw),
            y = grade(i, x, z) + 0.055;
          if (r() < 0.64) {
            let m = c.mesh(cache[i === 0 && q === 0 ? 6 : Math.floor(r() * 8)], { shadow: 3 });
            c.block(x, z, 0.99, 2.45, yaw, y + 1.85);
            m.position.set(x, y, z);
            m.rotation.order = 'YXZ';
            m.rotation.y = yaw + (u < 0 ? 0 : Math.PI);
            m.rotation.x = -u * Math.atan((grade(i, x + 1, z) - grade(i, x - 1, z)) / 2);
            m.updateMatrix();
            m.matrixAutoUpdate = false;
            c.world.culled.push({ mesh: m, w: i, range: 310, centre: m.position, radius: 6 });
          }
          let g = c.micro(x, z);
          g.at(x, y, z, yaw, () => {
            cyl(g, iron, -u * 4, 0.011, 0, 0.33, 0.014, 16);
            for (let t = -2; t <= 2; t++) box(g, steel, -u * 4, 0.026, t * 0.077, 0.43, 0.006, 0.012);
            cyl(g, steel, u * 2.12, 0, 0, 0.046, 1.29, 7);
            box(g, iron, u * 2.12, 1.1, 0, 0.22, 0.34, 0.19);
          });
        }
      if ((j + k) % 3 === 0) {
        let x = (a[0] + b[0]) / 2,
          z = (a[1] + b[1]) / 2 - 10,
          y = grade(i, x, z) + 0.15,
          g = c.detail(x, z);
        g.at(x, y, z, 0, () => {
          box(g, steel, 0, 2.55, 0, 5, 0.18, 2.2);
          box(g, glass, 0, 0.18, -1, 4.6, 2.25, 0.085);
          for (let u of [-1, 1]) box(g, iron, u * 2.31, 0, 0, 0.12, 2.54, 0.12);
          K.bench(g, 3);
          sign(c, g, 'METRO', 0, 2.41, 1.12, 2, 0.4);
        });
      }
    }
}
