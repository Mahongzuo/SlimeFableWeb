import { interiors } from './interiors.js';
import * as K from './kit.js';
import { circuit, streetAt, node, grade, river, entrances, sites, shore, mix, clamp } from './plan.js';
import { car } from './vehicles.js';
import { cavityFrame, caveShell, roomShell, chamberLamp, stroll, stall } from '../../world/countries/common.js';
import { Path } from '../../world/life.js';
import { fleet } from '../vol3/kit.js';
const { box, cyl, rod, ball, sign, steel, iron, ivory, brick, wood, amber, cyan, glass, slate } = K;
export function secret(c) {
  let i = c.i,
    f = cavityFrame(i),
    g = c.geo(f.px, f.pz),
    e = entrances[i],
    wall = [brick, steel, K.stone, brick, K.sand, K.cement, K.stone, brick][i];
  g.at(e.x, e.y, e.z, 0, () => {
    box(g, steel, 0, 0, -1.8, 4, 3.6, 0.35);
    for (let u of [-1, 1]) box(g, iron, u * 2, 0, 0, 0.22, 3.6, 3.6);
    box(g, slate, 0, 3.6, 0, 4.4, 0.27, 4);
    sign(c, g, i === 0 ? 'SUBWAY' : 'UNDERGROUND', 0, 3.22, 1.9, 3.7, 0.6);
    box(g, cyan, 0, 0.06, 0, 3.6, 0.05, 3.5);
  });
  f.run(g, () => {
    interiors(c, g, f);
    if (i === 2) {
      caveShell(g, f, K.stone, { grow: 1.53, floor: -1.15 });
      box(g, K.water, 0, -10.2, -16, 51, 0.23, 20);
      for (let j = -4; j <= 4; j++) chamberLamp(c, f, j * 5, -6, 18, [0.03, 0.66, 1], 8, 1.8);
    } else roomShell(g, f, { wall, floor: K.pave });
    box(g, K.cement, 0, -10, -6, 50, 0.17, 10);
    for (let j = -3; j <= 3; j++) {
      let x = j * 7;
      if (i !== 2) box(g, wall, x, -10, -11, 0.72, 20, 0.72);
      box(g, i === 2 ? cyan : amber, x, 7, -7, 4, 0.16, 0.3);
      chamberLamp(c, f, x, -3, 6, i === 2 ? [0.12, 0.61, 1] : [1, 0.48, 0.23], 12, 1.6);
      if (i === 2) {
        K.spire(g, x, -10, -16, 6, 2, K.stone);
        ball(g, K.cyan, x, -7, -19, 0.58, 0.19, 0.22);
        ball(g, K.stone, x, 9, -17, 5, 5 + j, 6);
      } else if ([3, 5, 6].includes(i)) {
        K.vault(g, wall, x, 0, -13, 3, 2, 4, 18, ivory);
        cyl(g, steel, x, -10, -21, 1, 18);
        if (i === 6) box(g, steel, x, -10, -23, 3, 4, 1);
        else box(g, K.water, x, -9.9, -18, 6.99, 0.22, 5);
      } else if (i === 4 || i === 7) {
        box(g, glass, x, -10, -19, 6, 8, 1);
        sign(c, g, ['RECORDS', 'BARBER', 'PHARMACY', 'HOTEL'][Math.abs(j) % 4], x, -1, -18, 6, 1.6);
      }
    }
    sign(c, g, 'EXIT', 0, -5, -10, 3, 1);
    if (i < 2) for (let d of [-16, -18]) box(g, steel, 0, -9.9, d, 51, 0.26, 0.13);
  });
  if (i < 2) {
    let q = new K.Geo();
    for (let u of [-1, 1]) {
      let z = u * 6.25;
      box(q, steel, 0, 0.32, z, 2.76, 3.12, 12.18);
      box(q, iron, 0, 3.45, z, 2.8, 0.19, 12.2);
      for (let side of [-1, 1]) {
        box(q, i ? K.red : K.blue, side * 1.39, 1.09, z, 0.05, 0.33, 12.14);
        for (let j = -4; j <= 4; j++) {
          let Z = z + j * 1.26;
          if (j % 3 === 0) box(q, iron, side * 1.43, 0.54, Z, 0.09, 2.55, 1.08);
          box(q, j % 2 ? amber : glass, side * 1.49, 1.68, Z, 0.06, 1.12, 0.92);
        }
      }
    }
    let m = c.mesh(q);
    m.rotation.y = f.yaw + Math.PI / 2;
    c.on((t) => m.position.set(...f.pt(12 * Math.sin(t * 0.29), -9.6, 17)));
  }
}
function transit(c) {
  let i = c.i;
  if (![1, 3, 6, 7].includes(i)) return;
  let high = i === 1 || i === 7 ? 9 : 0,
    pts = [];
  // Sample the grade along each block, including crests between intersections.
  const steps = 32;
  for (let j = 1; j < 10; j++) {
    const a = node(i, j, 4),
      b = node(i, j + 1, 4);
    for (let k = j === 1 ? 0 : 1; k <= steps; k++) {
      const x = mix(a[0], b[0], k / steps),
        z = mix(a[1], b[1], k / steps);
      pts.push([x, grade(i, x, z) + high + 0.095, z]);
    }
  }
  for (let j = 1; j < pts.length; j++) {
    let [x, y, z] = pts[j - 1],
      [X, Y, Z] = pts[j],
      g = c.geo(x, z);
    for (let u of [-1, 1]) {
      rod(g, steel, [x, y, z + u * 0.78], [X, Y, Z + u * 0.78], 0.065);
      if (high) {
        rod(g, iron, [x, y - 0.55, z + u * 1.35], [X, Y - 0.55, Z + u * 1.35], 0.6);
        if ((j - 1) % 8 === 4) {
          let a = 0,
            A = mix(x, X, a),
            B = mix(y, Y, a),
            D = mix(z, Z, a);
          box(g, steel, A, B - high, D + u * 7.4, 0.46, high - 0.61, 0.51);
          if (u > 0) box(g, iron, A, B - 0.98, D, 0.64, 0.4, 15);
        }
      }
    }
  }
  for (let j = 0; j < (high ? 3 : 1); j++) {
    let m = c.mesh(car(i === 6 ? 9 : 8).g);
    c.on((t) => {
      let v = steps * (4.5 + 4.36 * Math.sin(t * 0.026) - j * 0.066),
        k = Math.floor(v),
        a = pts[k],
        b = pts[k + 1];
      m.position.set(...a.map((x, l) => mix(x, b[l], v - k)));
      m.rotation.order = 'YXZ';
      m.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
      m.rotation.x = -Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]));
    });
  }
}
function traffic(c) {
  let i = c.i,
    cache = Array.from({ length: 12 }, (_, k) => car(k).g.build()),
    cars = [];
  // Four connected streets per circuit, with rounded turns and a repeatable signal cycle.
  for (let j = 0; j < 11; j++)
    for (let k = 0; k < 8; k++) {
      if (k >= 5 || !circuit(i, j, k)) continue;
      let p = [
          [j, k],
          [j + 1, k],
          [j + 1, k + 1],
          [j, k + 1],
        ].map((q) => node(i, ...q)),
        n = i === 0 ? 5 : 3;
      for (let l = 0; l < n; l++) {
        let type = i === 0 && l === 0 ? 6 : (j * 5 + k * 3 + l) % 12,
          m = c.mesh(cache[type], { shadow: 3 }),
          phase = 2 * ((j + k + l) % 2) - Math.floor(l / 2) * 0.115;
        cars.push({ p, m, phase, j, k, type, queue: Math.floor(l / 2) });
      }
    }
  c.on((t, cam, off) => {
    let x = cam.position.x * c.c - c.s * cam.position.z - off,
      z = cam.position.x * c.s + cam.position.z * c.c;
    for (let a of cars) {
      let { p, m, phase } = a;
      if (!(m.visible = Math.hypot(x - p[0][0], z - p[0][1], cam.position.y) < 650)) continue;
      let seed = c.world.trafficSeed || 0,
        hash = Math.imul(seed ^ (a.j * 31 + a.k), 1664525) >>> 0;
      m.geometry = cache[seed ? (a.type + hash) % 12 : a.type];
      let v = (((t / 18 + phase + (seed ? 2 * (hash % 2) : 0)) % 4) + 4) % 4,
        j = Math.floor(v),
        f = v - j,
        A = p[j],
        B = p[(j + 1) % 4],
        C = p[(j + 2) % 4];
      let dx = B[0] - A[0],
        dz = B[1] - A[1],
        L = Math.hypot(dx, dz),
        ux = dx / L,
        uz = dz / L,
        ex = C[0] - B[0],
        ez = C[1] - B[1],
        D = Math.hypot(ex, ez);
      ex /= D;
      ez /= D;
      let stop = 0.94 - a.queue * 0.098,
        u = f < 0.68 ? (f / 0.68) * stop : f < 0.79 ? stop : Math.min(1, stop + ((f - 0.79) / 0.12) * (1 - stop)),
        X = mix(A[0], B[0], 0.075 + 0.85 * u) - uz * 3,
        Q = mix(A[1], B[1], 0.075 + 0.85 * u) + ux * 3;
      if (f > 0.91) {
        let b = (f - 0.91) / 0.09,
          s = 1 - b;
        X = s * s * (B[0] - 0.075 * dx - uz * 3) + 2 * s * b * B[0] + b * b * (B[0] + 0.075 * ex * D - ez * 3);
        Q = s * s * (B[1] - 0.075 * dz + ux * 3) + 2 * s * b * B[1] + b * b * (B[1] + 0.075 * ez * D + ex * 3);
        ux = mix(ux, ex, b);
        uz = mix(uz, ez, b);
      }
      m.position.set(X, grade(i, X, Q) + 0.06, Q);
      m.rotation.order = 'YXZ';
      m.rotation.y = Math.atan2(ux, uz);
      m.rotation.x = -Math.atan((grade(i, X + ux, Q + uz) - grade(i, X - ux, Q - uz)) / 2);
    }
  });
}
export function life(c) {
  let i = c.i,
    w = c.world;
  secret(c);
  transit(c);
  traffic(c);
  for (let j = 1; j < 11; j++)
    for (let k = 1; k < 5; k += 2) {
      if (!streetAt(i, j, k, false)) continue;
      let a = node(i, j, k),
        b = node(i, j, k + 1),
        pts = [];
      for (let l = 0; l <= 20; l++) {
        let x = mix(a[0], b[0], l / 20) + 9,
          z = mix(a[1], b[1], l / 20);
        pts.push([x, grade(i, x, z) + 0.13, z]);
      }
      stroll(w.life, c, ['man', 'woman', 'photog'], new Path(c, pts, { closed: false }), i === 0 ? 17 : 9, {
        lane: 0.73,
      });
    }
  for (let j = 0; j < 23; j++)
    w.life.custom(
      c,
      'b',
      i === 4 ? 'pigeon' : 'gull',
      (t, o) => {
        let a = j + t * 0.092;
        o.x = 1360 + 205 * Math.sin(a);
        o.z = 98 + 160 * Math.cos(a);
        o.y = 76 + j + 3 * Math.sin(a * 3);
        o.yaw = a + Math.PI / 2;
      },
      { scale: 1.1 },
    );
  if (i !== 4 && i !== 5 && i !== 2)
    fleet(
      c,
      Array.from({ length: 32 }, (_, j) => [1450 + j * 49, river(i, 1450 + j * 49)]),
      i === 2 ? 'fishing' : 'rowboat',
      8,
      3,
      14,
    );
  if (i !== 4 && i !== 3)
    fleet(
      c,
      [
        [620, -190],
        [660, 0],
        [650, 190],
      ],
      'ferry',
      2,
      5,
      12,
    );
  for (let p of sites[i]) {
    let g = c.detail(p.x, p.z);
    for (let u of [-1, 1]) {
      let x = p.x + u * 39,
        z = p.z + 39;
      g.at(x, p.y, z, 0, () => {
        K.bench(g);
        K.bloom(g, 2, 0, 0, i);
        K.lampPost(g);
      });
      c.lamp(x, p.y + 3, z, [1, 0.48, 0.21], 10, 0.9);
    }
  }
}
