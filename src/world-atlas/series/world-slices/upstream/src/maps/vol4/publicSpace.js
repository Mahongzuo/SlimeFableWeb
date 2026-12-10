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

import { sites, clearance } from './survey.js';
import { thames } from './terrain.js';

// Gardens stay inside the reserved forecourts, leaving alleys and doorways open.
export function squares(c) {
  const i = c.i,
    r = c.rng;
  for (let [n, x, z, a, b, y] of sites[i]) {
    if (
      [
        'tower',
        'ronda',
        'stupa',
        'henge',
        'ksar',
        'lookout',
        'summit',
        'pier',
        'village',
        'wharf',
        'souk',
        'gate',
        'lake',
        'sea',
        'cliff',
        'sail',
        'atlantis',
      ].includes(n)
    )
      continue;
    let g = c.geo(x, z);
    for (let side of [-1, 1])
      for (let j = -a + 5; j < a - 4; j += 9 + r() * 6) {
        let X = x + j,
          Z = z + side * (b - 4);
        if (clearance(i, X, Z) < 4 || (n === 'park' && side < 0)) continue;
        box(g, shade, X, y, Z, 5, 0.41, 3);
        box(g, lawn, X, y + 0.41, Z, 4.72, 0.06, 2.71);
        c.add(
          ['broad', 'olive', 'datepalm', 'birch', 'datepalm', 'mango', 'coconut', 'broad'][i],
          X,
          y + 0.45,
          Z,
          j,
          0.66 + r() * 0.43,
        );
        for (let k of [-1, 1]) c.add('bush', X + 1.6 * k, y + 0.44, Z, k, 0.59);
        g.at(X, y, Z - side * 2.5, side === 1 ? P : 0, () => bench(g));
        if (r() < 0.62) c.world.life.person(c, r() < 0.5 ? 'man' : 'woman', X + 1.8, y, Z - side * 3.1, j);
      }
  }
  if (i === 0) {
    // Tree-lined embankment follows the river instead of the parcel axes.
    for (let x = 875; x < 1830; x += 6) {
      let z = thames(x) - 49;
      if (clearance(0, x, z) < 5 || c.occupied(x, z, 3, 3)) continue;
      let g = c.geo(x, z);
      box(g, stone, x, -2, z, 6.01, 7.94, 4.6);
      if (x % 18 === 11) c.add('broad', x, 5.94, z - 1, 0, 0.74);
    }
  }
  if (i === 1) {
    let g = c.geo(1250, -96);
    // Rose windows and a fan of ribs above each portal.
    for (let side of [-1, 1])
      g.at(1250, 39, -96 + side * 48, side === 1 ? 0 : P, () => {
        ball(g, shade, 0, 0, 0, 7, 7, 0.7, 36);
        for (let j = 0; j < 16; j++) {
          let a = (j * T) / 16;
          ball(g, [ruby, teal, blue, gold][j % 4], 4.5 * sin(a), 4.5 * cos(a), 0.67, 1, 1, 0.21);
          rod(g, ivory, [0, 0, 0.96], [6.7 * sin(a + P / 16), 6.7 * cos(a + P / 16), 0.96], 0.12);
        }
        ball(g, gold, 0, 0, 1, 1.4, 1.4, 0.21);
        for (let j = -6; j <= 6; j++)
          rod(g, side === 1 ? stone : ivory, [j * 1.87, -14, 0], [j * 3, 9 - abs(j) * 2, -5], 0.3);
      });
  }
  if (i === 2) {
    // A bluewashed hillside neighbourhood, with terracotta pots on stepped stoops.
    for (let j = 0; j < 240; j++) {
      let x = 1470 + r() * 168,
        z = -205 - r() * 105;
      if (!c.free(x, z, 10)) continue;
      let y = c.h(x, z),
        g = c.geo(x, z);
      if (abs(c.h(x + 6, z) - y) > 4 || abs(c.h(x, z + 6) - y) > 4) continue;
      c.reserve(x, z, 9, 9, 'blue medina');
      g.at(x, y, z, r() * 0.51 - 0.25, () => {
        let h = 5 + r() * 6,
          s = paint(r.pick(['#499fc8', '#237bb7', '#84c7e0', '#c3e0eb']));
        box(g, s, 0, -4, 0, 14, h + 4, 11);
        panes(g, 14, 11, h, 2, 4);
        box(g, white, 0, h, 0, 14.32, 0.19, 11.31);
        box(g, blue, 0, 0, 5.6, 1.6, 2.6, 0.14);
        for (let k = 0; k < 6; k++) box(g, white, 0, -1.4, 5.8 + k * 0.34, 3.1, 1.53 - k * 0.17, 0.34);
        bloom(g, 1.8, 0, 5.9, j);
        pergola(g, 1, h + 0.2, 1, 6, 4);
      });
    }
    for (let j = 0; j < 17; j++) {
      let x = 1243 + j * 5.7,
        z = 50 + 4 * sin(j * 0.66);
      stall(c, x, z, 0, { y: 12, goods: j % 2 ? 'fruit' : 'spice' });
      c.lamp(x, 14, z, [1, 0.39, 0.13], 6, 1.3);
    }
  }
  if (i === 3) {
    for (let j = 0; j < 15; j++) {
      let x = 1000 + j * 12,
        g = c.geo(x, 16);
      box(g, wood, x, 3, 14, 11.98, 2.98, 15);
      for (let k of [-1, 1]) cyl(g, wood, x + k * 5.6, -4, 21, 0.16, 10.48, 8);
      if (j % 3)
        g.at(x, 6, 16, 0, () => {
          crate(g);
          g.at(1, 0, 0, 0, () => barrel(g));
        });
    }
  }
  if (i === 4) {
    for (let j = -2; j <= 2; j++) {
      let x = 1610 + j * 14,
        z = -15;
      for (let a of [-1, 1]) c.add('datepalm', x + a * 3, 8, z, 0, 0.89);
    }
  }
  if (i === 6) {
    // Water gates and short bamboo crossings follow the paddy access trail.
    for (let j = 0; j < 11; j++) {
      let x = 1198 + j * 16,
        z = 124 + ((x - 1180) * 30) / 190 + 6,
        y = c.h(x, z),
        g = c.geo(x, z);
      if (clearance(i, x, z) < 2) continue;
      box(g, shade, x, y - 0.48, z, 2.1, 0.52, 4);
      box(g, water, x, y + 0.04, z, 1.47, 0.045, 4);
      for (let a of [-1, 1]) box(g, wood, x + a * 0.81, y, z, 0.15, 1.34, 0.17);
      for (let k = 0; k < 9; k++)
        rod(g, wood, [x - 1.65, y + 0.22, z - 1 + k * 0.18], [x + 1.65, y + 0.22, z - 1 + k * 0.18], 0.092);
    }
  }
  if (i === 5) {
    let g = c.geo(1550, -91);
    for (let j = 0; j < 4; j++) {
      let pts = [];
      for (let k = 0; k <= 32; k++)
        pts.push([1500 + k * 3.1, 16 + j * 0.3 - 2 * abs(sin((k * P) / 8)), -81 + j * 0.26]);
      g.style(iron);
      g.tube(pts, 0.034, 5);
    }
    for (let k = 0; k < 5; k++) cyl(g, wood, 1500 + k * 24.8, 8, -81, 0.15, 9.2, 8);
  }
  if (i === 7) {
    // The vines descend from the cellar door in short rows following the hill.
    for (let j = -14; j <= 14; j++) {
      let x = 1490 + j * 2.8;
      for (let k = 0; k < 19; k++) {
        let z = -91 + k * 2.16;
        if (clearance(i, x, z) < 4 || c.occupied(x, z, 1, 1)) continue;
        let y = c.h(x, z),
          g = c.geo(x, z);
        box(g, wood, x, y - 0.4, z, 0.1, 1.82, 0.1);
        ball(g, j % 4 ? lawn : jade, x, y + 0.96, z, 0.49, 0.51, 1.1, 6);
        if (k % 4 === 0) ball(g, paint('#643650'), x + 0.34, y + 0.76, z, 0.14, 0.26, 0.14, 5);
      }
    }
    // A little lakeside steamer with twin funnels and paddle housings.
    move(
      c,
      0,
      0,
      0,
      (g) => {
        ball(g, iron, 0, 0.1, 0, 15, 2.1, 3.6, 24);
        box(g, white, 0, 1.4, 0, 22, 3, 6);
        panes(g, 22, 6, 3, 1, 12, glass, 1.4);
        box(g, wood, 0, 4.4, 0, 23, 0.22, 6.5);
        for (let x of [-3, 3]) {
          cyl(g, red, x, 4.5, 0, 0.72, 4);
          cyl(g, iron, x, 8.5, 0, 0.78, 0.51);
        }
      },
      (t, m) => {
        let a = t * 0.018;
        m.position.set(1460 + 165 * cos(a), 0.09 * sin(t), 216 + 43 * sin(a));
        m.rotation.y = Math.atan2(-43 * cos(a), -165 * sin(a));
      },
    );
  }
}
