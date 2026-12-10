import * as K from './kit.js';
import { sites, grade, inside, shore, nearest, node, river, clamp, entrances } from './plan.js';
import { rng } from '../../lib/math.js';
import { cavityFrame, stall, mill, rock } from '../../world/countries/common.js';
import { cable, fence } from '../../world/kit.js';
const {
  box,
  rod,
  cyl,
  ball,
  iron,
  wood,
  steel,
  cement,
  green,
  ivory,
  white,
  amber,
  cyan,
  brick,
  glass,
  paint,
  red,
  slate,
  sign,
} = K;
export const decks = sites.map(() => []);
function deck(c, x, z, y, w, d, h = 0.24, s = wood) {
  box(c.geo(x, z), s, x, y - h, z, w, h, d);
  decks[c.i].push({ x, z, y, w, d });
}
export function deckHeight(i, x, z, y) {
  let best = null;
  for (let q of decks[i])
    if (
      Math.abs(x - q.x) <= q.w / 2 + 0.005 &&
      Math.abs(z - q.z) <= q.d / 2 + 0.005 &&
      Math.abs(q.y - y) < 0.36 &&
      (best === null || q.y > best)
    )
      best = q.y;
  return best;
}
// A public overlook with two flights and a landing. Both collision and treads use the same rectangles.
function overlook(c) {
  let i = c.i,
    x = 2647,
    z = -39,
    g = c.geo(x, z),
    y = c.h(x, z) + 0.08;
  for (let j = 0; j < 36; j++) {
    let Z = z - j * 0.34 - (j >= 18 ? 2 : 0),
      Y = y + (j + 1) * 0.17;
    deck(c, x, Z, Y, 3.4, 0.34, 0.27, cement);
    if (j === 17) deck(c, x, Z - 1.17, Y, 3.4, 2, 0.29, cement);
    for (let u of [-1, 1]) {
      let X = x + u * 1.63;
      box(g, iron, X, Y, Z, 0.062, 1, 0.07);
      rod(g, steel, [X, Y + 1, Z + 0.17], [X, Y + 1.17, Z - 0.17], 0.042);
    }
  }
  let Y = y + 6.12,
    Q = z - 18.07;
  deck(c, x, Q, Y, 12, 8, 0.42);
  for (let u of [-1, 1]) for (let v of [-1, 1]) box(g, iron, x + u * 5.5, Y - 10, Q + v * 3.5, 0.29, 9.6, 0.29);
  K.rail(g, x, Y, Q - 3.9, 12);
  g.at(x + 3, Y, Q, 0, () => K.bench(g));
  K.bloom(g, x - 4, Y, Q, 2);
}
export function hollywood(g) {
  // Individual billboard letters with open counters, diagonal braces and catwalk.
  const lines = {
    H: [
      [0, 0, 0, 1],
      [1, 0, 1, 1],
      [0, 0.52, 1, 0.52],
    ],
    O: [
      [0.15, 0, 0.85, 0],
      [0.85, 0, 1, 0.14],
      [1, 0.14, 1, 0.86],
      [1, 0.86, 0.85, 1],
      [0.85, 1, 0.15, 1],
      [0.15, 1, 0, 0.86],
      [0, 0.86, 0, 0.14],
      [0, 0.14, 0.15, 0],
    ],
    L: [
      [0, 0, 0, 1],
      [0, 0, 1, 0],
    ],
    Y: [
      [0, 1, 0.5, 0.5],
      [1, 1, 0.5, 0.5],
      [0.5, 0.5, 0.5, 0],
    ],
    W: [
      [0, 1, 0.21, 0],
      [0.21, 0, 0.5, 0.55],
      [0.5, 0.55, 0.79, 0],
      [0.79, 0, 1, 1],
    ],
    D: [
      [0, 0, 0, 1],
      [0, 1, 0.66, 1],
      [0.66, 1, 1, 0.8],
      [1, 0.8, 1, 0.2],
      [1, 0.2, 0.66, 0],
      [0.66, 0, 0, 0],
    ],
  };
  [...'HOLLYWOOD'].forEach((s, j) =>
    g.at((j - 4) * 11, 0.9 + Math.sin(j * 0.7), 0.9 * Math.sin(j), 0.04 * Math.cos(j), () => {
      for (let [a, b, c, d] of lines[s]) {
        let x = (7 * (a + c - 1)) / 2,
          y = 7 * (b + d);
        g.at(
          x,
          y,
          0,
          0,
          () => box(g, white, 0, -0.82, 0, Math.hypot(7 * (a - c), 14 * (b - d)) + 1.2, 1.64, 0.39),
          1,
          0,
          Math.atan2(14 * (d - b), 7 * (c - a)),
        );
      }
      for (let u of [-2.8, 2.8]) {
        box(g, iron, u, -2, -0.42, 0.15, 16, 0.19);
        rod(g, steel, [u, -2, -7], [u, 13, -0.45], 0.11);
      }
    }),
  );
}
function beach(c) {
  let i = c.i,
    r = rng(i + 459),
    g;
  for (let k = 0; k < 110; k++) {
    let z = r() * 940 - 470,
      x = 1100;
    while (x < 1410 && shore(i, x, z) < 13) x += 2;
    if (x >= 1370 || !inside(x, z, 12) || shore(i, x, z) < 5) continue;
    let y = c.h(x, z);
    g = c.detail(x, z);
    g.at(x, y, z, r() * 6, () => {
      K.umbrella(g, [K.ruby, K.teal, ivory, K.gold][k % 4].c, { r: 1.8 });
      for (let u of [-1, 1]) {
        box(g, wood, u, 0.22, 0, 0.7, 0.1, 2);
        box(g, white, u, 0.33, 0, 0.68, 0.09, 1.95);
      }
    });
    if (k % 7 === 0) {
      let h = c.geo(x, z);
      box(h, wood, x + 5, y - 1, z, 3, 3, 3);
      box(h, k % 2 ? cyan : K.ruby, x + 5, y + 2, z, 4, 2.3, 3);
      box(h, glass, x + 5, y + 3, z, 4.08, 0.75, 3.1);
      box(h, white, x + 5, y + 4.3, z, 5, 0.19, 4);
      K.steps(h, x + 5, y, z + 1.6, 1.8, 2, 4);
    }
  }
}
function garden(c, p) {
  let { x, y, z, id } = p,
    i = c.i,
    g = c.geo(x, z),
    r = rng(Math.round(x * 3 + z));
  if (['Hollywood', 'Sphere', 'Dam', 'Lombard'].includes(id)) return;
  for (let u of [-1, 1])
    for (let v of [-1, 1]) {
      let X = x + u * 42,
        Z = z + v * 38;
      box(g, ivory, X, y, Z, 10, 0.38, 6);
      box(g, K.lawn, X, y + 0.38, Z, 9.65, 0.16, 5.65);
      c.add(
        [2, 4, 5].includes(i) ? 'datepalm' : i === 7 ? 'cedar2' : 'broad',
        X,
        y + 0.45,
        Z,
        r() * 6,
        0.78 + r() * 0.55,
      );
      for (let j = -2; j <= 2; j++)
        ball(g, j % 2 ? green : K.lawn, X + j * 1.7, y + 0.86, Z + v * 1.8, 1, 0.63, 0.72, 6);
    }
  if (['Liberty', 'StarIsland', 'Garden', 'Vizcaya', 'Griffith', 'Cathedral', 'Palace', 'Alcatraz'].includes(id)) {
    for (let u of [-1, 1])
      for (let j = -3; j <= 3; j++) {
        let X = x + u * 45,
          Z = z + j * 10;
        c.add(i === 2 || i === 5 ? 'coconut' : 'cypress', X, y, Z, r() * 6, 1.22);
        box(g, green, X, y, Z, 2.2, 1.18, 9.9);
      }
  }
  if (
    [
      'Collins',
      'MarinaHotel',
      'Pike',
      'Jazz',
      'Havana',
      'Bourbon',
      'FrenchMarket',
      'CafeMonde',
      'Rodeo',
      'Pier39',
      'Wynwood',
      'Times',
      'Chinatown',
    ].includes(id)
  ) {
    for (let j = -3; j <= 3; j++) {
      K.cafe(g, x + j * 9, y, z + 39, (j + 3) % 4);
      if (j % 2) stall(c, x + j * 9, z + 31, 0, { y, goods: 'spice', seed: j + 6 });
    }
    mill(c.world.life, c, ['man', 'woman', 'photog'], x, z + 34, 32, 4, 27, { y });
  }
  if (id === 'StarIsland' || id === 'Liberty') {
    for (let j = 0; j < 22; j++) {
      let a = (j * Math.PI) / 11,
        X = x + Math.sin(a) * 65,
        Z = z + Math.cos(a) * 65;
      c.add(id === 'StarIsland' ? 'coconut' : 'broad', X, c.h(X, Z), Z, a, 1.1);
    }
  }
  if (id === 'Superdome')
    for (let j = 0; j < 64; j++) {
      let a = (j * Math.PI) / 32;
      box(g, steel, x + 46 * Math.sin(a), y, z + 46 * Math.cos(a), 0.68, 24, 0.7);
    }
}
function port(c) {
  let i = c.i,
    r = rng(7000 + i),
    g;
  for (let k = 0; k < 140; k++) {
    let x = 1450 + r() * 1650,
      z = river(i, x) - [69, 44, 100, 82, 0, 22, 118, 76][i] - 11 - r() * 17;
    if (nearest(i, x, z).d < 19 || shore(i, x, z) < 4 || sites[i].some((p) => Math.hypot(x - p.x, z - p.z) < 72))
      continue;
    let y = c.h(x, z);
    if (y < 1) continue;
    if (i === 0 || i === 1 || i === 7) {
      g = c.geo(x, z);
      for (let j = 0; j < 1 + (k % 3); j++)
        box(g, [K.ruby, K.blue, steel, K.gold][(j + k) % 4], x, y + j * 2.64, z, 9, 2.62, 2.5);
    } else c.add(i === 3 ? 'mango' : i === 6 ? 'cypress' : 'coconut', x, y, z, k, 0.78 + r() * 0.72);
  }
}
function underDetail(c) {
  let f = cavityFrame(c.i),
    g = c.geo(f.px, f.pz),
    i = c.i;
  f.run(g, () => {
    for (let u of [-1, 1]) {
      for (let j = -4; j <= 4; j++) {
        box(g, steel, j * 5, 8, u * 4 - 6, 0.11, 1.7, 0.12);
        box(g, amber, j * 5, 7.86, u * 4 - 6, 2.8, 0.12, 0.36);
      }
      g.at(u * 15, -9.83, -7, 0, () => K.bench(g, 4));
    }
    if (i === 2) {
      for (let j = 0; j < 90; j++) {
        let x = 47 * Math.sin(j * 3),
          z = -15 - 8 * Math.cos(j);
        x *= 0.48;
        ball(g, j % 3 ? K.teal : K.gold, x, -6 + 2 * Math.sin(j), z, 0.38, 0.13, 0.11, 7);
        K.spire(g, x, -10, z, 1 + (j % 6), 0.54, green);
      }
    }
    if (i === 3 || i === 5)
      for (let u of [-1, 1]) rod(g, i === 3 ? K.copper : steel, [u * 22, -5, -25], [u * 22, -5, -1], 0.8);
    if (i === 6)
      for (let j = -2; j <= 2; j++) {
        cyl(g, steel, j * 8, -10, -16, 2, 3, 18);
        cyl(g, K.gold, j * 8, -7, -16, 2.7, 0.23, 18);
        rod(g, iron, [-24, -6.7, -14], [24, -6.7, -14], 0.13);
      }
    if (i === 7 || i === 4)
      for (let j = -3; j <= 3; j++) {
        K.bloom(g, j * 7 + 2, -9.9, -15, 1);
      }
  });
}
export function landscape(c) {
  overlook(c);
  underDetail(c);
  if (c.i === 2 || c.i === 5) beach(c);
  if (c.i !== 4) port(c);
  for (let p of sites[c.i]) garden(c, p);
}
