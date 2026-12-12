import type { Vec } from '../../slime/types';
import { Street, add, cream, wood, ink, gold, mint } from './street';

// An identifiable skyline for each block, even with the signs out of range.
export function landmarks(a: Street) {
  const {
    i,
    q: { color, trim },
  } = a;
  for (const p of [a.shop, a.lane]) {
    const back = p === a.lane,
      at = (x: number, y: number, z: number) => add(p, x, y, z);
    const beam = (x, y, z, w, h, d, c) => a.part(at(x, y, z), w, h, d, c);
    const orb = (x, y, z, r, c) => a.part(at(x, y, z), r, r, r, c, 'oval');
    // A ribbed luminous shop soffit and small listening booths along the side aisles.
    for (let k = -2; k <= 2; k++) {
      beam(k * 1.03, 3.11, 0, 0.08, 0.078, 3.42, wood);
      if (k % 2) beam(k * 1.03, 3.045, 0, 0.044, 0.032, 2.38, trim);
    }
    for (const u of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const z = j - 1;
        beam(u * 2.81, 1.75, z, 0.074, 1.42, 0.066, wood);
        beam(u * 2.69, 1.61, z, 0.43, 0.072, 0.92, wood);
        for (let k = 0; k < 5; k++) {
          const v = z - 0.344 + k * 0.17;
          beam(u * 2.7, 1.8, v, 0.145, 0.31, 0.118, [trim, cream, color, ink, gold][k]);
          beam(u * 2.7, 1.965, v, 0.081, 0.05, 0.068, ink);
        }
      }
      for (let k = 0; k < 13; k++)
        beam(u * 2.931, 0.55, -1.38 + k * 0.23, 0.027, 0.42, 0.2, k % 2 ? cream : trim);
      const edge = at(u * 2.92, 2.27, 0);
      a.ring(edge, 0.418, trim, true).rotation.y = Math.PI / 2;
      a.part(edge, 0.79, 0.09, 0.79, ink, 'round', 0, 0, Math.PI / 2);
      a.part(edge, 0.26, 0.112, 0.26, color, 'round', 0, 0, Math.PI / 2);
    }
    if (i === 0 && back) {
      // Banded cedar tank on a riveted tower.
      for (const u of [-1, 1])
        for (const v of [-1, 1]) beam(u * 0.84, 4.63, v * 0.84, 0.145, 2.34, 0.145, ink);
      a.part(at(0, 6.89, 0), 2.87, 2.28, 2.87, wood, 'round');
      for (let j = 0; j < 4; j++) a.part(at(0, 6 + j * 0.56, 0), 2.926, 0.063, 2.926, ink, 'round');
      a.part(at(0, 8.55, 0), 3.37, 1.05, 3.37, ink, 'peak');
      for (let j = 0; j < 13; j++) beam(1.62, 3.74 + j * 0.32, 0, 0.081, 0.046, 0.79, cream);
      for (const v of [-1, 1]) beam(1.62, 5.72, v * 0.39, 0.054, 4.52, 0.058, ink);
    }
    if (i === 1) {
      for (const v of [-1, 1]) {
        for (let k = -3; k <= 3; k++)
          a.part(
            at(k * 0.8, 4.43, v * 1.6),
            0.089,
            1.41,
            0.085,
            '#b94d33',
            'cube',
            0,
            0,
            (k % 2 ? 1 : -1) * 0.59,
          );
        beam(0, 5.03, v * 1.6, 5.78, 0.19, 0.145, '#c75a40');
        for (let j = -6; j <= 6; j++) orb(j * 0.428, 5.03, v * 1.705, 0.067, gold);
      }
    }
    if (i === 2) {
      for (let k = -3; k <= 3; k++) {
        const y = 5.49 - 0.34 * Math.abs(k);
        beam(k * 0.52, (3.51 + y) / 2, 0, 0.504, y - 3.51, 0.41, k % 2 ? trim : color);
        beam(k * 0.52, y - 0.19, 0.22, 0.33, 0.061, 0.06, cream);
      }
      for (const u of [-1, 1])
        for (let j = 0; j < 3; j++) beam(u * 2.34, 3.6 + 0.146 * j, 0, 1.03, 0.064, 3.94, trim);
      a.ring(at(0, 4.94, 0.34), 0.45, cream, true);
    }
    if (i === 3) {
      for (const v of [-1, 1]) {
        for (let j = -4; j <= 4; j++) {
          a.ring(at(j * 0.61, 3.98, v * 2.04), 0.248, ink, true);
          beam(j * 0.61, 3.95, v * 2.04, 0.027, 0.93, 0.037, ink);
          orb(j * 0.61, 4.46, v * 2.04, 0.09, trim);
        }
        beam(0, 4.42, v * 2.04, 5.65, 0.06, 0.064, ink);
        for (let j = 0; j < 19; j++) {
          const x = j * 0.31 - 2.78;
          orb(x, 2.21 - 0.41 * Math.cos(x * 0.57), v * 2.54, 0.079, [mint, gold, '#ff716c'][j % 3]);
        }
      }
    }
    if (i === 4) {
      const x = back ? 2.54 : -2.54;
      beam(x, 4.29, 0, 0.16, 2.15, 0.14, ink);
      for (let j = 0; j < 4; j++) a.ring(at(x, 5.98, 0), 0.48 + j * 0.191, j % 2 ? trim : '#ff408b', true);
      for (let j = 0; j < 9; j++) {
        const r = (j / 9) * Math.PI * 2;
        a.part(
          at(x + 1.27 * Math.cos(r), 5.98 + 1.27 * Math.sin(r), 0),
          0.47,
          0.087,
          0.12,
          cream,
          'cube',
          0,
          0,
          r,
        );
      }
      a.label(at(x, 5.98, 0.13), back ? ['客满', 'MOTEL'] : ['直播', 'ON AIR'], 2.55);
    }
    if (i === 5) {
      for (let j = -1; j <= 1; j += 2) {
        const x = j * 1.14;
        a.part(at(x, 5, 0), 1.88, 0.34, 1.88, ink, 'round', Math.PI / 2);
        for (const v of [-1, 1])
          for (let k = 0; k < 5; k++)
            a.part(
              at(x + Math.cos(k * 1.257) * 0.54, 5 + Math.sin(k * 1.257) * 0.54, v * 0.18),
              0.45,
              0.05,
              0.45,
              trim,
              'round',
              Math.PI / 2,
            );
      }
      beam(0, 4.15, 0, 4.72, 0.24, 0.21, wood);
    }
    if (i === 6) {
      for (let k = -1; k <= 1; k++) {
        beam(k * 1.69, 4.31, 0, 1.64, 1.55, 0.7, [color, '#3a9585', '#e99c41'][k + 1]);
        for (const u of [-1, 1]) {
          a.part(at(k * 1.69 + 0.45 * u, 5.36, 0), 1.14, 0.1, 0.97, cream, 'cube', 0, 0, -u * 0.63);
          for (const v of [-1, 1]) beam(k * 1.69 + u * 0.33, 4.63, v * 0.368, 0.45, 0.57, 0.07, ink);
        }
      }
      a.part(at(0, 4.8, 0.47), 1.18, 0.145, 1.18, cream, 'round', Math.PI / 2);
      a.ring(at(0, 4.8, 0.56), 0.595, ink, true);
      beam(0, 4.96, 0.56, 0.06, 0.36, 0.042, ink);
      beam(0.15, 4.78, 0.57, 0.34, 0.05, 0.051, ink);
    }
    if (i === 7) {
      for (const u of [-1, 1]) {
        beam(0, 4.47, u * 1.3, 5.7, 0.09, 0.12, ink);
        for (let k = -3; k <= 3; k++) {
          const x = k * 0.71;
          a.part(at(x, 4.07, u * 1.3), 0.36, 0.82, 0.25, k % 2 ? '#a1d6cf' : '#72a4aa', 'oval');
          a.part(at(x, 4.48, u * 1.3), 0.42, 0.25, 0.21, trim, 'peak', Math.PI);
          orb(x, 3.88, u * 1.404, 0.07, ink);
        }
      }
    }
    if (!back) continue;
    // Ticket windows and the alley's pair of cast iron street lamps.
    for (const side of [-1, 1]) {
      const foot = a.offset(p, side * 3.92, -2.6);
      a.part(add(foot, 0, 1.5), 0.13, 3.22, 0.13, ink, 'round');
      a.part(add(foot, 0, 0.26), 0.38, 0.68, 0.38, ink, 'round');
      a.part(add(foot, 0, 3.42), 0.46, 0.6, 0.46, gold, 'round');
      a.part(add(foot, 0, 3.88), 0.83, 0.35, 0.83, ink, 'peak');
      for (let j = -1; j <= 1; j++) {
        const v = a.offset(p, side * 3.72, j * 0.8 + 0.2);
        a.part(add(v, 0, 0.2), 0.95, 0.55, 0.78, wood);
        for (let k = -1; k <= 1; k++)
          a.part(add(v, k * 0.24, 0.63), 0.47, 0.61, 0.72, k % 2 ? '#397344' : '#739746', 'oval');
        for (let k = 0; k < 6; k++)
          a.part(
            add(v, Math.cos(k) * 0.29, 0.94, Math.sin(k) * 0.27),
            0.13,
            0.13,
            0.13,
            k % 2 ? trim : color,
            'oval',
          );
      }
    }
  }
}

// Small props seen from the playable side of each set. Feet are sampled
// individually so fixed items follow the grade, especially on the hill.
export function streetFurniture(a: Street, route: Vec[]) {
  const i = a.i,
    mid = route[2],
    q = a.q;
  const offset = (x: number, z: number) => a.offset(mid, x, z);
  const rod = (p: Vec, h: number, c = ink) =>
    a.part(add(p, 0, h / 2 - 0.12), 0.085, h + 0.25, 0.085, c, 'round');
  const red = '#b93128',
    steel = '#425b64',
    aqua = '#a6dee4';
  if (i === 0) {
    const hydrant = offset(7, 2);
    a.part(add(hydrant, 0, 0.41), 0.41, 0.97, 0.41, red, 'round');
    for (const h of [0.12, 0.78]) a.part(add(hydrant, 0, h), 0.51, 0.081, 0.51, steel, 'round');
    a.part(add(hydrant, 0, 0.92), 0.43, 0.28, 0.43, red, 'oval');
    a.part(add(hydrant, 0, 0.52), 0.2, 0.72, 0.2, red, 'round', 0, 0, Math.PI / 2);
    for (const s of [-1, 1])
      a.part(add(hydrant, s * 0.38, 0.52), 0.26, 0.08, 0.26, cream, 'round', 0, 0, Math.PI / 2);
    // Chain-link backstop behind the backboard and a row of warm bench slats.
    for (const x of [-4, -2, 0, 2, 4]) rod(offset(x, 7.42), 3.83);
    for (let k = -20; k <= 20; k++) {
      const v = offset(k * 0.2, 7.42);
      a.part(add(v, 0, 1.86), 0.022, 3.62, 0.023, steel);
    }
    for (let j = 0; j <= 13; j++) a.part(add(offset(0, 7.42), 0, 0.08 + j * 0.29), 8.2, 0.019, 0.032, steel);
    const p = offset(6.9, -1.3);
    for (const k of [-1, 1]) a.part(add(p, 0, 0.19, k * 0.9), 0.55, 0.58, 0.13, ink);
    for (let j = -1; j <= 1; j++) a.part(add(p, j * 0.18, 0.52), 0.169, 0.073, 2.44, wood);
  }
  if (i === 1) {
    for (const k of [-1, 1]) {
      const post = offset(k * 8.68, -3.96);
      a.part(add(post, 0, 1.72), 0.52, 3.96, 0.48, steel);
      for (let h = 0; h < 7; h++)
        a.part(add(post, 0, 0.39 + h * 0.44, 0.25), 0.066, 0.066, 0.051, gold, 'oval');
      a.part(add(post, -k * 0.61, 3.01), 0.15, 1.92, 0.28, steel, 'cube', 0, 0, -k * 0.79);
    }
    for (let y of [3.48, 4.37]) a.part(add(mid, 0, y, -3.91), 18.3, 0.12, 0.43, steel);
    for (let j = -9; j < 10; j++)
      a.part(
        add(mid, j * 0.94, 3.93, -3.91),
        0.103,
        1.24,
        0.15,
        '#a24a30',
        'cube',
        0,
        0,
        (j % 2 ? 1 : -1) * 0.82,
      );
    for (let j = 0; j < 3; j++) rod(a.offset(route[4], j * 1.2 - 1.2, -2.28), 2.5, wood);
    a.part(add(route[4], 0, 2.5, -2.25), 3.82, 0.12, 0.18, wood);
  }
  if (i === 2) {
    const p = a.offset(route[0], 3.7, -5.4);
    for (const x of [-1.25, 1.25])
      for (const z of [-0.95, 0.95]) a.part(add(p, x, 0.63, z), 0.17, 2.34, 0.16, cream);
    a.solid('lifeguard platform', add(p, 0, 1.78), 3.7, 0.2, 2.61, wood);
    a.solid('rescue hut', add(p, 0, 2.35, -0.31), 2.92, 0.94, 1.71, q.color);
    for (const x of [-1.36, 0, 1.36]) a.part(add(p, x, 3.21, 0.49), 0.097, 1.03, 0.1, cream);
    a.part(add(p, 0, 3.77, -0.16), 3.89, 0.18, 2.76, '#50c1bc', 'cube', -0.13);
    for (let j = 0; j < 6; j++)
      a.solid('beach steps', add(p, 0.61, 1.66 - j * 0.3, 1.48 + j * 0.31), 1.03, 0.12, 0.294, cream);
    a.label(add(p, 0, 2.44, 0.631), ['救生站  09', 'RESCUE  09'], 2.46);
    a.ring(add(p, -0.85, 2.35, 1.19), 0.39, cream, true);
    rod(add(p, 1.72, 1.83, 0.9), 3.44);
    a.part(add(p, 2.19, 4.92, 0.91), 0.84, 0.52, 0.044, red);
  }
  if (i === 3) {
    for (let j = -3; j <= 3; j++) {
      const p = offset(j * 1.65, -4.1);
      if (j % 3 === 0) rod(p, 4.52, wood);
      for (let k = -1; k <= 1; k++) {
        const h = 3.84 + 0.59 * Math.cos((j + k / 3) * 2.094);
        a.part(
          add(p, k * 0.533, h),
          0.56,
          0.028,
          0.032,
          ink,
          'cube',
          0,
          0,
          -0.61 * Math.sin((j + k / 3) * 2.094),
        );
        a.part(add(p, k * 0.533, h - 0.18), 0.141, 0.228, 0.141, k ? gold : mint, 'oval');
      }
    }
    for (const x of [-1.7, 1.7]) {
      const p = offset(x, -3.2);
      a.part(add(p, 0, 0.44), 0.16, 1, 0.16, ink, 'round');
      a.part(add(p, 0, 0.92), 1.48, 0.12, 1.48, wood, 'round');
      a.part(add(p, 0, 1.14), 0.19, 0.34, 0.19, q.color, 'round');
      for (let k = -1; k <= 1; k++) a.part(add(p, k * 0.12, 1.37), 0.18, 0.2, 0.16, k ? cream : gold, 'oval');
    }
  }
  if (i === 4) {
    for (const p of route.slice(1, 4)) {
      for (let j = 1; j <= 6; j++) {
        const v = a.offset(p, j * 0.566, 0);
        a.part(add(v, 0, 0.106), 0.28, 0.057, 0.079, j % 2 ? '#cf64ff' : gold);
      }
      for (const u of [-1, 1])
        a.part(add(p, u * 0.49, 1.43, -1.65), 0.073, 2.82, 0.083, '#fd69ab', 'cube', 0, 0, -u * 0.21);
      for (const h of [0.41, 0.64, 0.87]) a.part(add(p, 0, h, -1.65), 0.49, 0.085, 0.49, aqua, 'round');
    }
  }
  if (i === 5) {
    for (let j = -4; j <= 4; j++) {
      const p = offset(-1.3, 2.55 * j);
      a.part(add(p, 0, 0.065), 1.37, 0.079, 1.37, '#883e4f', 'cube', 0, Math.PI / 4);
      a.part(add(p, 0, 0.128), 0.53, 0.054, 0.53, gold, 'round');
      for (let s = 0; s < 5; s++) {
        const r = s * Math.PI * 0.4;
        a.part(
          add(p, 0.39 * Math.sin(r), 0.132, 0.39 * Math.cos(r)),
          0.225,
          0.34,
          0.064,
          gold,
          'peak',
          Math.PI / 2,
          r,
        );
      }
    }
  }
  if (i === 6) {
    const p = a.offset(route[0], 0, 3.46);
    for (const x of [-1.36, 1.36]) rod(add(p, x), 2.76, wood);
    for (let k = -2; k <= 2; k++) a.part(add(p, 0, 2.86, k * 0.34), 3.45, 0.14, 0.32, k % 2 ? red : cream);
    a.label(add(p, 0, 2.41, -0.81), ['末班车  23:09', 'LAST CAR  23:09'], 2.83, Math.PI);
    for (let k = 0; k < 5; k++) a.part(add(p, 0, 0.53 + k * 0.24, 0.11), 2.61, 0.227, 0.073, wood);
    a.part(add(p, 0, 0.46, -0.14), 2.67, 0.132, 0.64, wood);
  }
  if (i === 7) {
    const p = add(route[3], 0, 0, -2.79);
    a.part(add(p, 0, 1.32), 0.64, 0.52, 0.44, red);
    a.part(add(p, 0, 1.53, 0.25), 0.7, 0.21, 0.7, cream, 'round', Math.PI / 2);
    a.ring(add(p, 0, 1.53, 0.37), 0.35, steel, true);
    a.part(add(p, -0.051, 1.62, 0.38), 0.032, 0.25, 0.031, red, 'cube', 0, 0, 0.49);
    a.part(add(p, 0, 1.94), 1, 0.11, 0.81, steel);
    a.label(add(mid, 0, 2.66, -1.32), ['今日鲜鱼市场', 'FRESH CATCH'], 3.9);
    for (const x of [-7.8, 7.8]) {
      const b = offset(x, -1.86);
      a.part(add(b, 0, 0.52), 1.1, 1.26, 1.1, wood, 'round');
      for (const h of [0.17, 0.98]) a.part(add(b, 0, h), 1.142, 0.085, 1.142, steel, 'round');
      for (let j = 0; j < 14; j++)
        a.part(
          add(b, 0.33 * Math.sin(j * 2.4), 1.19 + 0.05 * Math.sin(j), 0.34 * Math.cos(j * 2.4)),
          0.25,
          0.17,
          0.24,
          j % 2 ? cream : aqua,
          'oval',
        );
    }
  }
}
