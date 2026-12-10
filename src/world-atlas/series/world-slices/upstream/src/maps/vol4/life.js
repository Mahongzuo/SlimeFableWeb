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

import { Path } from '../../world/life.js';
import { stroll } from '../../world/countries/common.js';
import { fleet } from '../vol3/kit.js';
import { thames, chao, fjord, lake } from './terrain.js';
import { clearance } from './survey.js';
function flock(c, kind, pts, n) {
  stroll(c.world.life, c, [kind], new Path(c, pts, { closed: false }), n, {
    category: 'a',
    lane: 1.3,
    speed: [0.32, 0.84],
  });
}
function quay(c, x, z, w, L, y) {
  let g = c.geo(x, z);
  box(g, wood, x, y - 0.41, z + L / 2, w, 0.42, L);
  for (let a of [-1, 1])
    for (let t = 1; t < L; t += 4) {
      cyl(g, wood, x + a * (w / 2 - 0.19), -7, z + t, 0.16, y + 7.44, 8);
      if (t % 12 === 1) g.at(x + a * (w / 2 - 0.8), y, z + t, 0, () => barrel(g));
    }
}
function road(c, x, X, z, y, kind) {
  let g = c.geo(x, z);
  box(g, paint('#46464a', M.ASPHALT), (x + X) / 2, y - 0.85, z, X - x, 0.85, 7);
  for (let t = x; t < X; t += 8) box(g, ivory, t, y, z, 3, 0.019, 0.09);
  for (let j = 0; j < 5; j++)
    move(
      c,
      0,
      y,
      z,
      (g) => {
        let bus = !j && kind === 'bus',
          tuk = kind === 'tuk',
          w = bus ? 10 : tuk ? 2.8 : 4.2,
          d = bus ? 2.55 : 1.8,
          s = bus ? ruby : tuk ? jade : iron;
        box(g, s, 0, 0.27, 0, w, bus ? 3.96 : 1.23, d);
        for (let k = 0; k < (bus ? 2 : 1); k++)
          for (let a of [-1, 1])
            for (let u = 0; u < (bus ? 8 : 2); u++)
              box(
                g,
                sky,
                (u - (bus ? 3.5 : 0.5)) * (bus ? 1.19 : 1.52),
                0.95 + k * 1.8,
                (a * d) / 2,
                bus ? 1.04 : 1.3,
                bus ? 1 : 0.48,
                0.08,
              );
        if (tuk) box(g, gold, 0, 1.51, 0, w, 0.17, d);
        for (let a of [-1, 1])
          for (let b of [-1, 1]) ball(g, iron, a * w * 0.34, 0.38, (b * d) / 2, 0.36, 0.36, 0.16);
      },
      (t, m) => {
        let a = t * 0.067 + (j * T) / 5;
        m.position.x = (x + X) / 2 + (X - x - 12) * 0.5 * cos(a);
        m.position.z = z + 1.58 * sin(a);
        m.rotation.y = Math.atan2(-1.58 * cos(a), -(X - x) * 0.5 * sin(a));
      },
    );
}
function farmland(c) {
  const i = c.i,
    r = c.rng;
  for (let j = 0; j < 28; j++) {
    let X = i ? 1420 + r() * 375 : 490 + r() * 320,
      Z = i ? -40 - r() * 148 : r() * 286 - 143,
      A = 18 + r() * 24,
      B = 12 + r() * 13;
    if (!c.free(X, Z, max(A, B) + 3) || c.h(X, Z) < 3 || c.h(X, Z) > 70) continue;
    c.reserve(X, Z, A, B, 'field');
    let g = c.geo(X, Z),
      vine = i && j % 3 !== 1;
    for (let a of [-1, 1])
      for (let axis of [0, 1]) {
        let prev = null,
          D = axis ? A : B;
        for (let k = 0; k <= 16; k++) {
          let u = D * (k / 8 - 1),
            x = X + (axis ? u : a * A),
            z = Z + (axis ? a * B : u),
            y = c.h(x, z);
          if (!i) c.add('bush', x, y, z, 0, [2.5, 1.3, 2.5]);
          else {
            box(g, wood, x, y - 0.5, z, 0.16, 1.67, 0.16);
            if (prev) for (let h of [0.55, 1]) rod(g, wood, [prev[0], prev[1] + h, prev[2]], [x, y + h, z], 0.048);
          }
          prev = [x, y, z];
        }
      }
    if (vine) {
      for (let x = X - A + 2; x < X + A; x += 3.2)
        for (let z = Z - B + 2; z < Z + B; z += 2.1) {
          let y = c.h(x, z);
          box(g, wood, x, y - 0.4, z, 0.11, 1.92, 0.11);
          ball(g, lawn, x, y + 1, z, 0.63, 0.62, 1.17, 6);
        }
    } else
      flock(
        c,
        'sheep',
        [
          [X - A * 0.71, Z - 3],
          [X, Z + 3],
          [X + A * 0.69, Z],
        ],
        11,
      );
  }
}
export function life(c) {
  let i = c.i,
    r = c.rng,
    w = c.world;
  for (let j = 0; j < 32; j++)
    w.life.custom(
      c,
      'b',
      i === 2 ? 'pigeon' : i === 6 ? 'egret' : 'gull',
      (t, o) => {
        let a = j + t * 0.097;
        o.x = 1220 + 142 * sin(a) + j * 3;
        o.z = 66 + 76 * cos(a);
        o.y = 72 + j * 0.78 + 3 * sin(a * 3);
        o.yaw = a + P / 2;
      },
      { scale: 1.2 },
    );
  const line = (a, b, f) =>
    Array.from({ length: 18 }, (_, j) => {
      let x = a + ((b - a) * j) / 17;
      return [x, f(x)];
    });
  if (!i || i === 7) farmland(c);
  if (i === 0) {
    fleet(c, line(853, 1662, thames), 'ferry', 3, 4, 7);
    fleet(
      c,
      line(1070, 1610, (x) => thames(x) - 16),
      'fishing',
      5,
      2,
      4,
    );
    road(c, 994, 1210, 10, 7.82, 'bus');
    for (let x of [924, 1060, 1152, 1415]) {
      let g = c.geo(x, 0);
      box(g, ruby, x, 8, -2.81, 1, 2.47, 1);
      ball(g, ruby, x, 10.43, -2.81, 0.69, 0.23, 0.69);
      for (let j = -1; j <= 1; j++)
        for (let k = 0; k < 6; k++) box(g, glass, x + j * 0.26, 8.48 + k * 0.29, -2.29, 0.2, 0.23, 0.05);
      cyl(g, ruby, x + 2, 8, -2.8, 0.26, 1.2);
      cyl(g, iron, x + 2, 8.96, -2.8, 0.27, 0.06);
    }
  }
  if (i === 1) mill(w.life, c, ['woman', 'man'], 990, 66, 25, 24, 72, { y: 12 });
  if (i === 2) {
    flock(
      c,
      'camel',
      [
        [1760, 112],
        [1800, 122],
        [1854, 107],
      ],
      8,
    );
    for (let j = 0; j < 9; j++) {
      let x = 1247 + j * 10,
        z = 67;
      stall(c, x, z, 0, { y: 12, goods: 'spice' });
      for (let k = 0; k < 4; k++) c.add('datepalm', x, 12, 21 + (k % 2) * 80 + k * 2, 0, 0.67);
    }
    for (let j = 0; j < 12; j++)
      move(
        c,
        1172 + j * 5,
        16,
        -25,
        (g) => {
          box(g, [ruby, stone, jade][j % 3], 0, 0, 0, 3.6, 0.06, 4.8);
          ball(g, light, 0, -0.52, 0, 0.14);
        },
        (t, m) => (m.rotation.z = 0.04 * sin(t * 1.7 + j)),
      );
  }
  if (i === 3) {
    fleet(c, line(900, 1900, fjord), 'ferry', 2, 5, 14, 1.65);
    fleet(
      c,
      line(987, 1810, (x) => 48 + 8 * sin(x * 0.03)),
      'trawler',
      6,
      2,
      6,
    );
    fleet(
      c,
      [
        [996, 33],
        [1130, 32],
        [1300, 38],
      ],
      'rowboat',
      5,
      1.3,
      3,
    );
    for (let x of [1010, 1065, 1116, 1205, 1740, 1786]) quay(c, x, 3, 5, 24, 6);
  }
  if (i === 4) {
    fleet(
      c,
      [
        [1210, 209],
        [1280, 197],
        [1316, 220],
      ],
      'sailboat',
      3,
      2,
      5,
    );
    fleet(
      c,
      [
        [1440, 217],
        [1510, 295],
        [1560, 382],
      ],
      'ferry',
      2,
      3,
      4,
    );
    flock(
      c,
      'camel',
      [
        [775, -151],
        [725, -110],
        [675, -75],
      ],
      7,
    );
  }
  if (i === 5) {
    fleet(c, line(857, 1798, chao), 'fishing', 7, 3, 8, 0.61);
    fleet(
      c,
      line(870, 1730, (x) => chao(x) - 16),
      'rowboat',
      13,
      1.4,
      3,
    );
    fleet(
      c,
      line(803, 975, (x) => -146 - 6 * sin(x * 0.04)),
      'rowboat',
      12,
      0.88,
      2,
    );
    for (let j = 0; j < 7; j++)
      move(
        c,
        0,
        0.12,
        0,
        (g) => {
          ball(g, wood, 0, 0.02, 0, 3.9, 0.38, 0.87);
          for (let k = -2; k <= 2; k++) {
            rod(g, wood, [k * 1.9, 0, 0], [k * 2.06, 0.57, 0], 0.08);
            if (abs(k) < 2)
              for (let a = -2; a <= 2; a++) ball(g, [gold, jade, ruby][k + 1], k * 0.8, 0.41, a * 0.21, 0.17);
          }
          rod(g, iron, [-2, 0.91, 0], [-6, -0.21, 0], 0.055);
          box(g, iron, -2, 0.66, 0, 0.68, 0.48, 0.68);
          umbrella(g, [ruby, blue, gold][j % 3].c, { r: 1.24 });
        },
        (t, m) => {
          let a = t * 0.027 + (j * T) / 7,
            x = 885 + 76 * sin(a);
          m.position.set(x, 0.14 + 0.06 * sin(t + j), -146 - 6 * sin(x * 0.04) + 4 * cos(a));
          m.rotation.y = cos(a) < 0 ? P : 0;
        },
      );
    road(c, 1435, 1632, 10, 7.82, 'tuk');
    for (let j = 0; j < 13; j++) {
      let x = 808 + 13 * j,
        z = -146 - 6 * sin(x * 0.04) + 16,
        y = 7.2,
        g = c.geo(x, z);
      for (let a of [-1, 1]) for (let b of [-1, 1]) cyl(g, wood, x + a * 4, -4, z + b * 4, 0.19, 11.21, 8);
      hall(g, j % 2 ? wood : clay, x, y, z, 10, 8, 4, red);
      box(g, wood, x, y - 0.3, z - 6, 12.99, 0.3, 4);
      stall(c, x, z - 6, P, { goods: 'fruit', y });
      for (let k = 0; k < 27; k++) box(g, wood, x + 5, y - (k + 1) * 0.17 - 0.2, z - 8 - k * 0.29, 1.5, 0.2, 0.29);
    }
  }
  if (i === 6) {
    fleet(
      c,
      [
        [1250, 368],
        [1440, 378],
        [1660, 380],
      ],
      'sailboat',
      3,
      2,
      4,
    );
    for (let j = 0; j < 64; j++) {
      let x = 1150 + r() * 395,
        z = 55 + r() * 137;
      if (clearance(i, x, z) > 5) w.life.person(c, 'man', x, c.h(x, z) + 0.27, z, j);
    }
  }
  if (i === 7) {
    fleet(
      c,
      [
        [995, 147],
        [1320, 169],
        [1580, 195],
        [1850, 125],
      ],
      'ferry',
      1,
      4,
      0,
      1.34,
    );
    fleet(
      c,
      [
        [1050, 99],
        [1250, 114],
        [1410, 101],
      ],
      'rowboat',
      7,
      1.5,
      5,
    );
    quay(c, 1260, 64, 6, 33, 6);
    for (let j = 0; j < 5; j++)
      move(
        c,
        0,
        0,
        0,
        (g) => {
          for (let k = -10; k <= 10; k++)
            box(g, j % 2 ? ruby : gold, k * 0.58, 7 - k * k * 0.026, 0, 0.59, 0.26, 2.9);
          for (let a of [-1, 1]) rod(g, iron, [0, 0, 0], [a * 5, 5, 0], 0.03);
          ball(g, iron, 0, 0, 0, 0.42, 0.84, 0.39);
        },
        (t, m) => {
          let a = j + t * 0.041;
          m.position.set(1390 + 200 * cos(a), 142 + j * 19 + 14 * sin(a), 128 + 111 * sin(a));
          m.rotation.y = -a;
        },
      );
  }
}
