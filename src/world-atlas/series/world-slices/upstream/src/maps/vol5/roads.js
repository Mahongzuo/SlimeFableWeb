import * as K from './kit.js';
import { roads as network, segments, grade, shore, streets, mix, end, Z, node, loop, nearest } from './plan.js';
import { offsetAt, rotY } from '../../config.js';
import * as T from 'three';
const { box, rod, cyl, steel, iron, amber, orange, white, asphalt, cement, sign, paint, ball } = K;
const yellow = paint('#f3bf45'),
  dark = paint('#303640'),
  stripe = paint('#efe8d4'),
  tan = paint('#d2bc96');
export function global(i, x, y, z, t) {
  let a = rotY(i),
    s = Math.sin(a),
    c = Math.cos(a);
  x += offsetAt(t);
  return new T.Vector3(c * x + s * z, y, -s * x + c * z);
}
export function local(i, p, t) {
  let a = rotY(i),
    s = Math.sin(a),
    c = Math.cos(a);
  return [c * p.x - s * p.z - offsetAt(t), s * p.x + c * p.z];
}
export function bridge(i, t) {
  let a = global(i, end, 10, Z, t),
    b = global((i + 1) % 8, end, 10, -Z, t),
    v = b.clone().sub(a),
    length = v.length();
  v.normalize();
  return { a, b, v, length, n: new T.Vector3(v.z, 0, -v.x) };
}
function link(c) {
  const g = new K.Geo(),
    i = c.i;
  box(g, asphalt, 0, -0.85, 0.5, 23, 0.85, 1);
  for (let s of [-1, 1]) {
    box(g, cement, s * 9.5, 0, 0.5, 4, 0.14, 1);
    box(g, yellow, s * 0.14, 0.012, 0.5, 0.09, 0.01, 1);
    box(g, steel, s * 11.24, 1.11, 0.5, 0.16, 0.12, 1);
    for (let j = 0; j <= 18; j++) {
      box(g, steel, s * 11.24, 0.1, j / 18, 0.12, 1.04, 0.002);
      box(g, amber, s * 11.24, 1.24, j / 18, 0.19, 0.08, 0.003);
    }
    for (let j = 0; j < 6; j++) box(g, white, s * 3.8, 0.015, (j + 0.5) / 6, 0.12, 0.012, 0.07);
  }
  let m = c.mesh(g, { parent: c.world.scene });
  m.name = 'American Loop / expansion ' + i;
  c.on((t) => {
    let { a, v, length } = bridge(i, t);
    m.position.copy(a);
    m.rotation.y = Math.atan2(v.x, v.z);
    m.scale.z = length;
  });
}
function span(c, x, z, color, length, tall, stone = false) {
  let g = c.geo(x, z),
    y = grade(c.i, x, z),
    r = length * 0.29;
  for (let s of [-1, 1]) {
    for (let side of [-1, 1]) {
      let X = x + side * 12.7,
        Q = z + s * r;
      box(g, cement, X, -20, Q, 7, y + 19, 10);
      box(g, color, X, y - 1, Q, 4.2, tall + 2, 6);
      for (let k of [-1, 1]) box(g, color, X + k * 1.96, y, Q, 1.1, tall + 2, 7);
      ball(g, amber, X, y + tall + 2, Q, 0.45);
    }
    for (let k = 0; k < 5; k++) {
      let Y = y + 12 + (k * (tall - 14)) / 4;
      box(g, color, x, Y, z + s * r, 25, 2.6, 5);
      if (!stone && k < 4)
        for (let d of [-1, 1])
          rod(g, color, [x + d * 11, Y + 2, z + s * r], [x - d * 11, Y + (tall - 14) / 4, z + s * r], 0.42);
    }
    if (stone)
      for (let d of [-1, 1]) {
        K.vault(g, color, x + d * 5.6, y + 10, z + s * r, 4.9, 6, 8, 18, tan);
        box(g, color, x + d * 5.6, y + 19, z + s * r, 11.2, tall - 19, 6);
      }
  }
  for (let side of [-1, 1]) {
    let X = x + side * 11.8,
      pt = (u) => [
        X,
        y +
          (Math.abs(u) <= r
            ? 7 + (tall - 7) * (u / r) ** 2
            : (tall * (length * 0.5 - Math.abs(u))) / (length * 0.5 - r)),
        z + u,
      ];
    for (let j = 0; j < 100; j++) {
      let u = length * (j / 100 - 0.5),
        p = pt(u);
      rod(g, color, p, pt(u + length / 100), 0.49);
      if (j % 2 === 0) {
        rod(g, steel, [X, y, z + u], p, 0.088);
        ball(g, amber, ...p, 0.18, 0.18, 0.18, 5);
      }
    }
    box(g, color, X, y - 2, z, 0.75, 2, length);
  }
}
export function roads(c) {
  const i = c.i;
  link(c);
  // Adjacent curved sections share the same edge vertices, including the
  // raised sidewalk and bridge rail. Junctions retain separate crossing decks.
  const miters = new Map();
  for (const road of network[i])
    if (road.scenic || road.main) {
      const normal = ([x, z], [X, Z]) => {
        const d = Math.hypot(X - x, Z - z);
        return [(Z - z) / d, (x - X) / d];
      };
      for (let j = 1; j < road.p.length - 1; j++) {
        const p = road.p[j],
          a = normal(road.p[j - 1], p),
          b = normal(p, road.p[j + 1]);
        const d = 1 + a[0] * b[0] + a[1] * b[1];
        if (d > 0.54) miters.set(p, [(a[0] + b[0]) / d, (a[1] + b[1]) / d]);
      }
    }
  const joints = new Set();
  for (let s of segments[i])
    for (let [x, z] of [s.a, s.b]) {
      let key = x + ',' + z;
      if (joints.has(key)) continue;
      joints.add(key);
      let g = c.geo(x, z);
      g.style(asphalt);
      let pt = (a, r) => {
        let X = x + r * Math.sin(a),
          Z = z + r * Math.cos(a);
        return [X, grade(i, X, Z) - 0.045, Z];
      };
      for (let j = 0; j < 20; j++) {
        let a = (j * Math.PI) / 10,
          b = ((j + 1) * Math.PI) / 10;
        g.quad(pt(a, 0.01), pt(a, 11.5), pt(b, 11.5), pt(b, 0.01));
      }
    }
  for (let s of segments[i]) {
    let [x, z] = s.a,
      dx = s.b[0] - x,
      dz = s.b[1] - z,
      L = Math.hypot(dx, dz),
      a = Math.atan2(dx, dz),
      g = c.geo(x + dx / 2, z + dz / 2),
      cross = Math.abs(dx) > Math.abs(dz),
      lift = s.scenic ? 0.042 : s.main ? 0.006 : cross ? 0.028 : 0;
    function pt(t, u, h) {
      const A = miters.get(s.a),
        B = miters.get(s.b),
        nx = Math.cos(a),
        nz = -Math.sin(a);
      let X = x + (dx * t) / L + u * mix(A ? A[0] : nx, B ? B[0] : nx, t / L),
        Q = z + (dz * t) / L + u * mix(A ? A[1] : nz, B ? B[1] : nz, t / L);
      return [X, grade(i, X, Q) + h + lift, Q];
    }
    function strip(mat, t, T, u, v, h, H = h) {
      g.style(mat);
      let face = [pt(t, u, h), pt(T, u, h), pt(T, v, H), pt(t, v, H)];
      if (v < u) face.reverse();
      g.quad(...face);
    }
    let n = Math.ceil(L / ([5, 6, 7].includes(i) ? 5 : 10));
    for (let j = 0; j < n; j++) {
      let b = (j * L) / n,
        e = ((j + 1) * L) / n,
        mid = pt((b + e) / 2, 0, 0),
        wet = shore(i, mid[0], mid[2]) < 6;
      strip(asphalt, b, e, -7.6, 7.6, 0);
      for (let d of [-1, 1]) {
        strip(dark, b, e, d * 11.5, d * 11.5, -1.35, 0.09);
        if (s.scenic || (b >= 10 && e <= L - 10) || Math.abs(z) > 610 || wet) {
          strip(cement, b, e, d * 7.6, d * 11.5, 0.115);
          strip(cement, b, e, d * 7.6, d * 7.6, 0, 0.115);
          strip(yellow, b, e, d * 0.08, d * 0.18, 0.014);
          strip(stripe, b, b + (e - b) * 0.39, d * 3.73, d * 3.85, 0.013);
          strip(stripe, b, e, d * 7.12, d * 7.23, 0.012);
        } else strip(asphalt, b, e, d * 7.6, d * 11.5, 0);
        if (wet) {
          strip(steel, b, e, d * 11.3, d * 11.3, 0.12, 1.04);
          strip(amber, b, e, d * 11.21, d * 11.34, 1.05);
        }
      }
      if (wet) {
        strip(dark, b, e, -11.5, 11.5, -1.34);
        if (j % 4 === 0)
          for (let d of [-1, 1]) {
            let [X, Y, Q] = pt(b, d * 7, 0);
            box(g, cement, X, -23, Q, 2, Y + 22, 3);
          }
      }
    }
    for (let t of s.scenic ? [] : [16, L - 16])
      for (let j = -6; j <= 6; j++) strip(stripe, t - 1.4, t + 1.4, j - 0.26, j + 0.26, 0.065);
    for (let j = 0; j < 4; j++) {
      let [X, Y, Q] = pt(((j + 0.5) * L) / 4, j % 2 ? 10.6 : -10.6, 0.12);
      c.detail(X, Q).at(X, Y, Q, a, () => K.lampPost(c.detail(X, Q), { h: 5.8, glow: 0.15 }));
      c.lamp(X, Y + 4, Q, i === 2 ? [0.28, 0.52, 1] : [1, 0.54, 0.23], 12, 0.48);
    }
    if (Math.abs(z) < 600 && !s.scenic) {
      let [X, Y, Q] = pt(13, 9, 0.12),
        h = c.detail(X, Q);
      cyl(h, iron, X, Y, Q, 0.105, 5.2, 7);
      c.cyl(X, Q, 0.16, Y + 5.2);
      h.at(X, Y, Q, a, () => box(h, dark, 0, 3.8, 0, 0.54, 1.42, 0.4));
      for (let d of [-1, 1])
        for (let k = 0; k < 3; k++)
          ball(
            h,
            paint(['#ff2521', '#ffac14', '#10ed88'][k], 57 + k + (cross ? 3 : 0)),
            X + d * 0.23 * Math.sin(a),
            Y + 4.96 - k * 0.43,
            Q + d * 0.23 * Math.cos(a),
            0.145,
            0.145,
            0.145,
            6,
          );
      h.at(X, Y, Q, a, () =>
        sign(c, h, s.name === 'American Loop' ? 'AMERICAN LOOP' : streets[i], 0, 3.2, 0.14, 2.6, 0.43, 0.04),
      );
    }
  }
  if (i === 0) {
    span(c, 2200, 360, tan, 385, 65, true);
    span(c, 2680, 360, steel, 405, 79);
  }
  if (i === 6) {
    span(c, 2680, 360, orange, 596, 166);
    span(c, 1880, 360, steel, 403, 91);
  }
  if (i === 3) span(c, 2680, 360, steel, 392, 62);
}
