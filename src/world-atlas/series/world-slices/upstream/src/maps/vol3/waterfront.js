import {
  M,
  S,
  pi,
  T,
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
  tree,
  walk,
  roof,
  rail,
  hall,
  lanternPaper,
} from './kit.js';
import { bench, umbrella, table, chair, lampPost, bicycle } from '../../world/kit.js';
import { bay, bund, pearl, qin, north, shore } from './terrain.js';
function terrace(c, x, z, y, yaw, modern = false) {
  const g = c.geo(x, z),
    m = c.detail(x, z);
  g.at(x, y, z, yaw, () => {
    box(g, wood, 0, -0.45, 0, 18, 0.45, 7);
    for (let u of [-8, -4, 0, 4, 8]) for (let v of [-3, 3]) pole(g, wood, u, -7, v, 0.19, 7.7);
    if (modern) {
      for (let u of [-7, 0, 7]) pole(g, steel, u, 0, -2, 0.13, 4);
      for (let j = -18; j <= 18; j++) box(g, ivory, j * 0.43, 3.9 + 0.34 * Math.cos(j * 0.12), 0, 0.27, 0.19, 6);
    } else rail(g, wood, 0, 0, 3, 17, 1, 0.9);
  });
  m.at(x, y, z, yaw, () => {
    for (let u of [-6, 0, 6])
      m.at(u, 0, 0, 0, () => {
        if (modern) bench(m);
        else {
          umbrella(m, [0.57, 0.16, 0.04], { r: 1.48 });
          table(m);
          for (let a of [-1, 1]) m.at(a * 0.93, 0, 0, (-a * pi) / 2, () => chair(m));
        }
      });
  });
  for (let u of [-4, 3]) c.world.life.person(c, 'photog', x + u * Math.cos(yaw), y, z - u * Math.sin(yaw), yaw);
}
export function shoreLife(c) {
  if (c.i === 1) {
    for (let z of [-318, -214, 83, 178, 290])
      terrace(c, bund(z) - 176, z, 3.22, pi / 2 - Math.atan(0.3125 * Math.cos(z / 240)), true);
    // Stone gate surrounds, party-wall caps and perpendicular rear lanes.
    for (let j = -12; j <= 12; j++) {
      const z = j * 14,
        g = c.detail(913, z);
      g.at(918.25, 3, z, pi / 2, () => {
        for (let a of [-1, 1]) {
          box(g, stone, a * 1.45, 0, 0, 0.42, 3.22, 0.45);
          box(g, ivory, a * 1.45, 2.78, 0, 0.57, 0.26, 0.54);
        }
        box(g, stone, 0, 3, 0, 3.62, 0.22, 0.54);
        box(g, ivory, 0, 9.9, 0, 12.9, 0.36, 0.34);
        for (let a of [-1, 1]) beam(g, ivory, [0, 11.9, 0], [a * 3, 10, 0], 0.18);
      });
    }
  }
  if (c.i === 2) {
    for (let z of [-300, -185, 112, 309])
      terrace(c, pearl(z) - 137, z, 3.15, pi / 2 - Math.atan(0.14 * Math.cos(z / 180)), true);
    // Paired water gardens, allée and flower parterres along Huacheng Square.
    for (let a of [-1, 1])
      for (let j = 0; j < 9; j++) {
        let x = 936 + j * 24,
          z = a * 21,
          g = c.geo(x, z);
        box(g, ivory, x, 3.06, z, 20, 0.42, 10);
        box(g, j % 3 === 1 ? jade : glass, x, 3.48, z, 19.45, 0.045, 9.45);
        for (let k = -4; k <= 4; k++) {
          tree(c, x + k * 2, a * 28, 'flowers', 1.7);
          if (k % 4 === 0) pole(g, ivory, x + k * 2, 3.52, z, 0.09, 1.17 + 0.43 * Math.cos(k));
        }
        tree(c, x, a * 32, 'datepalm', 1.38);
        c.add('streetSeat', x, 3.09, a * 12, a > 0 ? pi : 0);
      }
  }
  if (c.i === 3) {
    for (let x of [1100, 1325, 1475, 1625, 1800])
      for (let a of [-1, 1])
        terrace(c, x, qin(x) + a * 30, 3.12, (a > 0 ? pi : 0) - Math.atan(0.27 * Math.cos((x - 1400) / 133)));
  }
  if (c.i === 4 || c.i === 5) {
    let lake = c.i === 4;
    for (let j = 0; j < 36; j++) {
      let a = (T * j) / 36,
        dx = Math.cos(a),
        dz = Math.sin(a),
        u = lake ? 1750 : 1460,
        r = lake ? 369 : 565,
        b = lake ? 427 : 477;
      for (let k = 1.2; k > 0.75; k -= 0.007) {
        let x = u + r * dx * k,
          z = b * dz * k;
        if (shore(c.i, x, z) > 6) continue;
        if (
          c.world.edgeDistance(x, z) > 35 &&
          c.h(x, z) > 1.8 &&
          Math.abs(z) > 85 &&
          Math.hypot(x - 1980, z - 383) > 65 &&
          Math.hypot(x - 1790, z + 313) > 120
        ) {
          for (let t = -8; t <= 8; t += 2) {
            let X = x + t * dz,
              Z = z - t * dx;
            if (c.h(X, Z) > 2) tree(c, X, Z, t === 0 ? 'willow' : 'bush', 1.22);
            c.add('reed', X - 7 * dx, 0, Z - 7 * dz, t, 1.52);
          }
          if (j % 4 === 1) terrace(c, x - 3 * dx, z - 3 * dz, 3.09, -pi / 2 - a);
        }
        break;
      }
    }
  }
  if (c.i === 6) {
    // Diagonal timber bracing, river landing and a continuous inhabited lower gallery.
    for (let j = -7; j <= 7; j++) {
      let x = 1390 + 16 * j,
        z = north(x) + 83,
        g = c.geo(x, z),
        h = 16 + 2 * Math.cos(j * 0.8);
      for (let a of [-1, 1]) beam(g, wood, [x + a * 6, 3, z + 2], [x - a * 6, h - 1, z + 2], 0.23);
      box(g, wood, x, 4, z, 16.2, 0.54, 6);
      for (let a of [-1, 1]) pole(g, wood, x + a * 6, -4, z - 2, 0.29, 8.6);
      rail(g, wood, x, 4.54, z - 2.75, 16);
      for (let t = -6; t <= 6; t += 3) lanternPaper(g, x + t, 8, z + 1.85, { r: 0.33, h: 0.64 });
      if (j % 4 === 0) terrace(c, x, z - 5, 4.54, pi);
    }
  }
  if (c.i === 7) {
    for (let z of [-310, -159, -55, 77, 240, 326])
      terrace(c, bay(z) + 3, z, 3.23, -pi / 2 - Math.atan(0.37 * Math.cos(z / 175)), true);
    const pts = [];
    for (let j = 0; j <= 96; j++) {
      const a = (T * j) / 96,
        x = 1385 + 128 * Math.cos(a),
        z = 164 + 160 * Math.sin(a);
      pts.push([x, 3.24, z]);
      if (j % 6 === 0) c.add('streetSeat', x + 4 * Math.cos(a), null, z + 4 * Math.sin(a), -pi / 2 - a);
    }
    for (let j = 1; j < pts.length; j++) {
      let [x, y, z] = pts[j - 1],
        dx = pts[j][0] - x,
        dz = pts[j][2] - z,
        g = c.geo(x, z);
      g.at(x + dx / 2, y, z + dz / 2, -Math.atan2(dz, dx), () =>
        box(g, stone, 0, -0.49, 0, Math.hypot(dx, dz) + 0.35, 0.49, 5),
      );
    }
    walk(c, pts, 72, 3.24);
  }
}
