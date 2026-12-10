// Secondary districts follow water, relief and parcel boundaries outside the central street grid.
import * as K from './kit.js';
import { lots } from './districts.js';
import {
  segments,
  node,
  project,
  canyonDistance,
  inside,
  nearest,
  shore,
  river,
  grade,
  sites,
  approachDistance,
} from './plan.js';
import { rng } from '../../lib/math.js';
import { rock } from '../../world/countries/common.js';
import { fence, cable } from '../../world/kit.js';
const { box, rod, cyl, ball, paint, wood, iron, steel, ivory, white, green, slate, glass, red, brick, amber } = K;
export const extras = Array.from({ length: 8 }, () => []);
function home(c, x, z, y, a, r) {
  let g = c.geo(x, z),
    i = c.i,
    w = 13 + r() * 12,
    d = 10 + r() * 6,
    h = 3.5 * (1 + Math.floor(r() * 2)),
    s = paint(
      ['#a46048', '#ab8664', '#f4c2a2', '#c6c997', '#c99e74', '#e7dab5', '#adc0bc', '#88644e'][i],
      i === 2 ? 53 : 52,
    );
  const villa = i === 2 || i === 5 || (i === 6 && Math.sin(x * 0.033 + z * 0.016) > 0.56);
  if (i === 6 && !villa) {
    w *= 0.72;
    h += 3.5;
  }
  const trim = i === 3 ? paint('#395948') : ivory;
  g.at(x, y, z, a, () => {
    box(g, K.stone, 0, -14, 0, w + 1, 14, d + 1);
    box(g, s, 0, 0, 0, w, h, d);
    // Stagger window bays on all four elevations. Chamfered porches and shingled roofs
    // replace the glass pool deck in the older hillside neighborhoods.
    const bays = Math.max(2, Math.floor(w / 4));
    for (let f = 0; f < h / 3.5; f++) {
      for (let side of [-1, 1]) {
        for (let j = 0; j < bays; j++) {
          if (side > 0 && !f && Math.abs((j + 0.5) / bays - 0.5) < 0.16) continue;
          let u = w * ((j + 0.5) / bays - 0.5),
            v = side * (d / 2 + 0.055),
            Y = f * 3.5 + 0.86;
          box(g, glass, u, Y, v, 1.52, 1.72, 0.14);
          box(g, trim, u, Y - 0.09, v, 1.87, 0.12, 0.29);
          box(g, trim, u, Y, v + side * 0.085, 0.064, 1.72, 0.06);
          if (i === 3) for (let a of [-1, 1]) box(g, trim, u + a * 1.03, Y, v, 0.45, 1.74, 0.18);
        }
        for (let j of [-1, 1]) box(g, glass, side * (w / 2 + 0.06), f * 3.5 + 0.8, j * d * 0.24, 0.14, 1.59, 1.8);
      }
    }
    if (!villa && i === 6) {
      for (let a of [-1, 1]) {
        const X = a * w * 0.28;
        box(g, ivory, X, 0.18, d / 2 + 0.63, 3.4, h - 0.21, 1.45);
        for (let y = 1; y < h; y += 3.5) box(g, glass, X, y, d / 2 + 1.38, 2.79, 1.69, 0.12);
      }
      g.at(0, h, 0, Math.PI / 2, () => K.gableRoof(g, d, w, 0, 3.8, 0.45, slate, { gable: s }));
    }
    if (villa) {
      box(g, white, 0, h, 0, w + 1, 0.32, d + 1);
      box(g, glass, 0, 0.46, d / 2, w * 0.84, 2.5, 0.2);
      box(g, wood, 0, -0.52, d / 2 + 5, w + 3, 0.53, 10);
      K.poolDeck(g, -2, 0.05, d / 2 + 6, w * 0.45, 4);
      K.pergola(g, w * 0.36, 0.04, d / 2 + 5, 4, 5);
      box(g, s, w * 0.21, h + 0.32, 0, w * 0.48, 3.34, d * 0.81);
      box(g, white, w * 0.21, h + 3.66, 0, w * 0.53, 0.27, d * 0.88);
      for (let u of [-1, 1]) box(g, iron, u * w * 0.47, -12, d / 2 + 9, 0.31, 12, 0.31);
    } else {
      if (i !== 6) K.gableRoof(g, w, d, h, 2 + r() * 3, 0.56, i === 4 ? red : slate, { gable: ivory });
      box(g, brick, w * 0.26, h - 1, 0, 0.94, 4, 1);
      box(g, wood, 0, -0.24, d / 2 + 1, w, 0.25, 2.1);
      for (let u of [-1, 1]) box(g, ivory, u * w * 0.44, 0, d / 2 + 2, 0.19, 3, 0.19);
      box(g, slate, 0, 3, d / 2 + 1, w, 0.17, 2.4);
      box(g, wood, 0, 0, d / 2 + 0.06, 1.35, 2.4, 0.15);
    }
  });
  c.block(x, z, w / 2, d / 2, a, y + h + 4);
  extras[i].push({ x, z, w, d, yaw: a, home: true });
}
function suburbs(c) {
  let i = c.i,
    r = rng(994 + i),
    used = [];
  // Frontage follows both sides of outlying drives. Keep view gaps on steep land.
  for (let seg of segments[i].filter((s) => s.scenic)) {
    let [x, z] = seg.a,
      [X, Z] = seg.b,
      L = Math.hypot(X - x, Z - z);
    for (let side of [-1, 1])
      for (let t = 14 + r() * 14; t < L; t += 29 + r() * 15) {
        let back = 34 + r() * 9,
          A = x + ((X - x) * t + (Z - z) * side * back) / L,
          B = z + ((Z - z) * t - (X - x) * side * back) / L;
        if (i === 4 && A > 2850 && B < -650) continue;
        if (
          !inside(A, B, 26) ||
          shore(i, A, B) < 24 ||
          nearest(i, A, B).d < 32 ||
          sites[i].some((p) => Math.hypot(p.x - A, p.z - B) < 80) ||
          lots[i].some((p) => Math.hypot(p.x - A, p.z - B) < 36) ||
          used.some((p) => Math.hypot(p.x - A, p.z - B) < 33)
        )
          continue;
        let q = nearest(i, A, B),
          Y = c.h(A, B);
        if (Y < 2 || Y > 145 || Math.abs(Y - grade(i, q.x, q.z)) > 5 || r() < (i === 4 ? 0.44 : 0.14)) continue;
        home(c, A, B, Y + 0.28, Math.atan2(q.x - A, q.z - B), r);
        used.push({ x: A, z: B });
      }
  }
  for (let n = 0; n < 2200; n++) {
    let x = 1550 + r() * 1780,
      z = (r() < 0.5 ? -1 : 1) * (622 + r() * 410);
    if (nearest(i, x, z).d < 40 || nearest(i, x, z).d > 156 || (i === 4 && x > 2860 && z < -650)) continue;
    if (i === 5 && canyonDistance(x, z) < 36) continue;
    if (!inside(x, z, 34) || approachDistance(i, x, z) < 52 || shore(i, x, z) < 24 || (i === 4 && r() < 0.83)) continue;
    let y = c.h(x, z),
      dx = c.h(x + 10, z) - c.h(x - 10, z),
      dz = c.h(x, z + 10) - c.h(x, z - 10);
    if (y < 1 || y > 147 || Math.hypot(dx, dz) > 7.7 || used.some((p) => Math.hypot(x - p.x, z - p.z) < 42)) continue;
    if (Math.sin(x * 0.016 + i) + Math.cos(z * 0.023) < -0.35) continue;
    let a = Math.atan2(-dx, -dz) + r() * 0.35 - 0.175;
    used.push({ x, z });
    home(c, x, z, y + 0.8, a, r);
    for (let k = 0; k < 4; k++) {
      let X = x + 21 * Math.sin(k * 1.4),
        Z = z + 21 * Math.cos(k * 1.4);
      c.add(i === 7 ? 'cedar' : i === 2 || i === 5 ? 'datepalm' : 'broad', X, c.h(X, Z), Z, k, 0.7 + r() * 0.6);
    }
  }
}
function bayou(c) {
  let r = c.rng;
  for (let j = 0; j < 1200; j++) {
    let x = 1250 + r() * 1800,
      z = (r() < 0.5 ? -1 : 1) * (650 + 220 * r());
    if (!inside(x, z, 12) || Math.abs(shore(3, x, z)) > 18 || approachDistance(3, x, z) < 24) continue;
    let y = c.h(x, z);
    if (y < -2) continue;
    c.add('mango', x, y, z, j, 1.1);
    let g = c.detail(x, z);
    for (let k = -2; k <= 2; k++) {
      rod(g, wood, [x, y + 2, z], [x + k, y - 1, z + Math.sin(k) * 2], 0.16);
      rod(g, green, [x + k, y + 6, z], [x + k + 0.17, y + 3 + r() * 2, z], 0.075);
    }
  }
}
function desert(c) {
  let r = c.rng;
  for (let j = 0; j < 1500; j++) {
    let x = 300 + r() * 3050,
      z = (r() - 0.5) * 2500;
    if (!inside(x, z, 10) || (x > 1360 && x < 3180 && Math.abs(z) < 620) || approachDistance(4, x, z) < 22) continue;
    let y = c.h(x, z);
    if (y < 1 || nearest(4, x, z).d < 15 || (x > 2860 && Math.abs(z + 774) < 110) || y > 165) continue;
    let g = c.detail(x, z);
    cyl(g, wood, x, y - 0.4, z, 0.22, 3.4, 7, 0.13);
    for (let k = 0; k < 3; k++) {
      let a = j + k * 2.1,
        X = x + Math.sin(a),
        Z = z + Math.cos(a);
      rod(g, wood, [x, y + 1.8, z], [X, y + 2.8, Z], 0.12);
      ball(g, green, X, y + 3, Z, 0.44, 0.65, 0.44, 7);
    }
  }
}
function elevated(c) {
  let i = c.i;
  if (i !== 5 && i !== 1) return;
  // Elevated expressway above an existing arterial, with paired carriageways and tapered approaches.
  let g = c.geo(2680, 0);
  for (let j = 0; j < 120; j++) {
    let a = -570 + j * 9.5,
      b = a + 9.5,
      Y = (z) => grade(i, 2680, z) + 0.16 + 12 * Math.min(1, (570 - Math.abs(z)) / 148);
    g = c.geo(2680, a);
    let strip = (s, u, v, h) => {
      g.style(s);
      g.quad([2680 + u, Y(a) + h, a], [2680 + u, Y(b) + h, b], [2680 + v, Y(b) + h, b], [2680 + v, Y(a) + h, a]);
    };
    strip(K.asphalt, -6.4, 6.4, 0);
    strip(steel, -6.4, 6.4, -0.58);
    strip(K.gold, -0.09, 0.09, 0.02);
    for (let u of [-1, 1]) {
      rod(g, cementStyle, [2680 + u * 6.4, Y(a), a], [2680 + u * 6.4, Y(b), b], 0.38);
      if (j % 2 === 0) strip(white, u * 3.15, u * 3.27, 0.02);
    }
    if (j % 4 === 0 && Math.abs(a) < 419) {
      for (let u of [-1, 1]) box(g, cementStyle, 2680 + u * 7.25, grade(i, 2680, a), a, 0.75, 11, 0.95);
      box(g, cementStyle, 2680, Y(a) - 1.46, a, 15.2, 0.96, 1.2);
    }
  }
}
const cementStyle = paint('#968e82', K.M.CONCRETE);
export function upperRoad(i, x, z, prev) {
  if (i === 5 && z > 8 && z < 210 && Math.abs(x - 2680) < 205) {
    for (let seg of ramps) {
      let p = project(x, z, seg.a, seg.b);
      if (p.d > 4.5) continue;
      let y = seg.y + (seg.Y - seg.y) * p.t;
      if (Math.abs(prev - y) < 0.48) return y;
    }
  }
  if (![1, 5].includes(i) || Math.abs(x - 2680) > 6.1 || Math.abs(z) > 570) return null;
  let y = grade(i, 2680, z) + 0.16 + 12 * Math.min(1, (570 - Math.abs(z)) / 148);
  return Math.abs(y - prev) < 0.41 ? y : null;
}
export function quarters(c) {
  suburbs(c);
  if (c.i === 3) bayou(c);
  if (c.i === 4) desert(c);
  elevated(c);
  if (c.i === 5) interchange(c);
}

// Curved slip roads descend from the elevated freeway onto two local junctions.
// Rendered cross sections and level selection use the same sampled centreline.
const ramps = [];
function interchange(c) {
  for (let sign of [-1, 1]) {
    const target = node(5, 8 + sign, 5),
      P = [[2680 + sign * 4, 17], [2680 + sign * 4, 159], [2680 + sign * 109, 16], target];
    const pt = (t) =>
      [0, 1].map(
        (k) =>
          P[0][k] * (1 - t) ** 3 + 3 * P[1][k] * t * (1 - t) ** 2 + 3 * P[2][k] * t * t * (1 - t) + P[3][k] * t ** 3,
      );
    const section = (t) => {
      let p = pt(t),
        a = pt(t - 0.0001),
        b = pt(t + 0.0001),
        yaw = Math.atan2(b[0] - a[0], b[1] - a[1]),
        y = grade(5, ...p) + 0.075 + 12.1 * (1 - t * t * (3 - 2 * t));
      return { p, y, edge: (u, h) => [p[0] + Math.cos(yaw) * u, y + h, p[1] - Math.sin(yaw) * u] };
    };
    let a = section(0);
    for (let j = 1; j <= 72; j++) {
      let b = section(j / 72),
        g = c.geo(...a.p);
      ramps.push({ a: a.p, b: b.p, y: a.y, Y: b.y });
      const strip = (s, u, v, h, H = h) => {
        g.style(s);
        g.quad(a.edge(u, h), b.edge(u, h), b.edge(v, H), a.edge(v, H));
      };
      strip(K.asphalt, -4.6, 4.6, 0);
      strip(steel, 4.6, -4.6, -0.64);
      for (let d of [-1, 1]) {
        strip(steel, d * 4.6, d * 4.6, -0.64, 0.07);
        strip(white, d * 3.9 - 0.07, d * 3.9 + 0.07, 0.027);
        if (j > 12 && j < 64) rod(g, steel, a.edge(d * 4.48, 0.38), b.edge(d * 4.48, 0.38), 0.27);
      }
      if (j % 7 === 0 && j > 14 && j < 60) {
        let [x, z] = a.p;
        box(g, cementStyle, x, grade(5, x, z) - 1, z, 1.8, a.y - grade(5, x, z) + 0.4, 1.8);
      }
      a = b;
    }
  }
}
