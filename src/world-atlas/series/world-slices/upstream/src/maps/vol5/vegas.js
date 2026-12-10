import * as K from './kit.js';
import { blocks } from './strip-plan.js';
import { rng } from '../../lib/math.js';
const {
  box,
  cyl,
  rod,
  paint,
  ivory,
  steel,
  slate,
  glass,
  iron,
  white,
  amber,
  cyan,
  pink,
  green,
  wood,
  asphalt,
  cement,
  gold,
} = K;
const stucco = ['#f3d9b5', '#e9b588', '#ca8362', '#f3e4c9', '#ddb580'].map((h) => paint(h, 50));
const tile = ['#aa5539', '#794134', '#cc764a'].map((h) => paint(h));
const cars = [white, iron, steel, K.red, K.blue, ivory];
export const footprints = [];
export function complex(c, j, k) {
  const b = blocks[k][j];
  if (!b) return false;
  const { x, y, z, type } = b,
    r = rng(732 + j + 97 * k),
    g = c.geo(x, z),
    flip = k >= 4 ? -1 : 1;
  const pos = (u, v) => [x + flip * u, z + flip * v];
  const block = (u, v, w, d, h, home = false) => {
    let [X, Z] = pos(u, v);
    c.block(X, Z, w / 2, d / 2, 0, y + h);
    footprints.push({ x: X, z: Z, w, d, yaw: 0, height: h, home, highrise: h > 43 });
  };
  function palm(u, v, scale = 1) {
    let [X, Z] = pos(u, v);
    c.add('datepalm', X, y - 0.19, Z, r() * 6, scale * (0.86 + r() * 0.4));
    c.cyl(X, Z, 0.24, y + 5);
  }
  function sign(label, u, h, v, w, d) {
    K.sign(c, g, label, u, h, v, w, d, 0.57);
  }
  function plant(u, v, w, d) {
    box(g, cement, u, -0.18, v, w, 0.43, d);
    box(g, green, u, 0.25, v, w - 0.28, 0.16, d - 0.28);
    for (let a = -w / 2 + 1; a < w / 2; a += 2.3) K.ball(g, green, u + a, 0.62, v, 0.83, 0.55 + r(), 0.75, 6);
  }
  function roof(u, v, w, d, h) {
    box(g, ivory, u, h, v, w + 0.2, 0.29, d + 0.2);
    box(g, paint('#605d5a', K.M.CONCRETE), u, h + 0.29, v, w - 0.58, 0.08, d - 0.58);
    for (let a = 0; a < Math.floor(w / 9); a++) {
      let X = u - w * 0.34 + a * 5,
        Z = v - d * 0.18 + r() * 2;
      box(g, steel, X, h + 0.37, Z, 3, 1.28, 2.3);
      for (let s of [-1, 1]) cyl(g, iron, X + s * 0.73, h + 1.65, Z, 0.56, 0.11, 8);
    }
  }
  function building(u, v, w, d, h, mat) {
    box(g, mat, u, -0.4, v, w, h + 0.4, d);
    roof(u, v, w, d, h);
    block(u, v, w, d, h);
  }
  function parking(u, v, n, base = 0) {
    box(g, asphalt, u, base - 0.17, v, n * 3 + 2, 0.23, 12);
    for (let a = 0; a <= n; a++) {
      let X = u + (a - n / 2) * 3;
      box(g, ivory, X, base + 0.062, v - 2, 0.085, 0.018, 5.4);
      if (a === n || r() < 0.43) continue;
      let Z = v - 2 + r() * 0.7,
        m = cars[Math.floor(r() * cars.length)];
      box(g, iron, X + 1.5, base + 0.08, Z, 1.69, 0.22, 3.7);
      box(g, m, X + 1.5, base + 0.3, Z, 1.84, 0.62, 4.3);
      K.frustum(g, glass, X + 1.5, base + 0.92, Z, 1.75, 2.8, 1.47, 1.76, 0.51);
      box(g, m, X + 1.5, base + 1.43, Z, 1.49, 0.09, 1.78);
      for (let s of [-1, 1]) box(g, K.red, X + 1.5 + s * 0.59, base + 0.59, Z + 2.16, 0.44, 0.14, 0.04);
      if (!base) {
        let [A, B] = pos(X + 1.5, Z);
        c.block(A, B, 0.91, 2.15, 0, y + 1.51);
      }
    }
  }
  function canopy(u, v, w, d, h, trim) {
    for (let a of [-1, 1])
      for (let b of [-1, 1]) cyl(g, steel, u + a * (w / 2 - 1), -0.2, v + b * (d / 2 - 1), 0.24, h + 0.2, 8);
    box(g, ivory, u, h, v, w, 0.56, d);
    box(g, trim, u, h + 0.56, v, w + 0.12, 0.18, d + 0.12);
  }
  function shops() {
    const n = 3 + Math.floor(r() * 4),
      w = 116 / n,
      depth = 20 + r() * 13;
    for (let a = 0; a < n; a++) {
      let u = w * (a - (n - 1) / 2),
        h = 5 + r() * 6;
      building(u, -46 + depth / 2, w - 0.16, depth, h, stucco[(j + a) % 5]);
      let v = -46 + depth;
      box(g, glass, u, 0.18, v + 0.05, w - 1, 3.5, 0.13);
      for (let t = -w / 2 + 1; t < w / 2; t += 2.8) box(g, steel, u + t, 0.13, v + 0.15, 0.09, 3.6, 0.12);
      box(g, [K.red, green, iron][a % 3], u, 3.5, v + 1, w - 1, 0.32, 2.4);
      sign(
        ['STAR DINER', 'WASH', 'JACKPOT', 'PHARMACY', 'BARBER', 'GAS'][(a + j + k) % 6],
        u,
        4.1,
        v + 0.13,
        w * 0.56,
        1.75,
      );
    }
    parking(0, 4, 35);
    parking(-25, 23, 18);
    parking(-25, 42, 18);
    canopy(32, 31, 39, 17, 5, j % 2 ? cyan : amber);
    for (let u of [20, 32, 44]) {
      box(g, steel, u, 0, 31, 1.5, 1.7, 1);
      box(g, K.red, u, 1.7, 31, 1.51, 0.37, 1.01);
    }
    for (let u of [-55, -5, 56]) palm(u, 13);
  }
  function houses() {
    // Two-sided local lanes, with variable frontage widths and a shared rear garden strip.
    const style = (j * 3 + k) % 4;
    for (let side of [-1, 1]) {
      const lane = side * 29;
      box(g, asphalt, 0, -0.22, lane, 126, 0.15, 7);
      for (let dir of [-1, 1]) {
        const n = 4 + Math.floor(r() * 2),
          widths = Array.from({ length: n }, () => 1 + r() * 0.37);
        let edge = -59,
          total = widths.reduce((a, b) => a + b, 0);
        for (let a = 0; a < n; a++) {
          let lot = (118 * widths[a]) / total,
            u = edge + lot * 0.5,
            v = lane - dir * (15 + r() * 2),
            w = Math.min(lot - 5, 13 + r() * 9),
            d = 8 + r() * 3;
          edge += lot;
          const kind = (style + Math.floor(r() * 3)) % 5,
            h = kind === 2 ? 6.3 : 3.15 + r() * 0.72;
          const m = stucco[Math.floor(r() * 5)],
            s = tile[Math.floor(r() * 3)],
            garage = (r() < 0.5 ? -1 : 1) * w * 0.24;
          box(g, paint(r() < 0.24 ? '#879053' : '#bb9067'), u, -0.21, lane - dir * 15, lot - 0.27, 0.095, 22);
          box(g, m, u, -0.28, v, w, h + 0.28, d);
          block(u, v, w, d, h + 2, true);
          g.at(u, 0, v, dir === 1 ? 0 : Math.PI, () => {
            if (kind === 0 || kind === 2) K.hipRoof(g, w, d, h, 1.9 + r(), 0.48, s, { steps: 1, seg: 1 });
            if (kind === 1) K.gableRoof(g, w, d, h, 1.86, 0.62, s, { gable: ivory });
            if (kind >= 3) {
              box(g, ivory, 0, h, 0, w + 0.64, 0.26, d + 0.62);
              box(g, paint('#86756b'), 0, h + 0.26, 0, w - 0.44, 0.1, d - 0.42);
              if (kind === 4) {
                box(g, m, -garage, h + 0.36, -1, w * 0.4, 2.96, d * 0.56);
                box(g, white, -garage, h + 3.32, -1, w * 0.43, 0.24, d * 0.6);
              } else {
                for (let a = 0; a < 5; a++) box(g, glass, (a - 2) * 1.23, h + 0.39, -1, 1.15, 0.13, 2.62);
              }
            }
            let run = Math.abs(lane - v) - d / 2 - 3;
            box(g, cement, garage, -0.15, d / 2 + run / 2, 5.5, 0.1, run);
            if (kind === 3 || kind === 1) {
              for (let a of [-1, 1]) box(g, wood, garage + a * 2.6, -0.2, d / 2 + 3.8, 0.18, 3.11, 0.18);
              box(g, ivory, garage, 2.9, d / 2 + 2, 5.75, 0.26, 4.2);
            } else {
              box(g, ivory, garage, -0.19, d / 2 + 1.4, 5.9, 3.14, 3);
              box(g, wood, garage, 0.02, d / 2 + 2.94, 5, 2.37, 0.13);
              K.frustum(g, s, garage, 2.95, d / 2 + 1.4, 6.5, 3.6, 4.5, 1, 0.97);
              let [A, B] = pos(u + dir * garage, v + dir * (d / 2 + 1.5));
              c.block(A, B, 2.95, 1.5, 0, y + 3.4);
            }
            box(g, wood, 0, 0, d / 2 + 0.08, 1.24, 2.4, 0.21);
            box(g, glass, -garage, 1, d / 2 + 0.07, 3.2, 1.42, 0.13);
            if (kind === 2) box(g, ivory, -garage, 3.2, d / 2 + 0.7, 5, 0.23, 1.6);
          });
          if (r() < 0.28) K.poolDeck(g, u, 0.01, v - dir * 8.7, 9, 2.7);
          if (r() < 0.76) palm(u + lot * 0.42, v + dir * 3, 0.8);
          if (r() < 0.63) plant(u - dir * garage, v + dir * 8, 4, 1.8);
          box(g, paint('#c59d78'), edge - 0.11, -0.2, lane - dir * 17, 0.16, 1.54, 18);
        }
      }
    }
  }
  function garage() {
    const n = 3 + ((j + k) % 5),
      w = 87,
      d = 65;
    for (let a = 0; a <= n; a++) {
      box(g, cement, -12, a * 3.35 - 0.24, -12, w, 0.35, d);
      if (a < n) box(g, iron, -12, a * 3.35 + 0.11, -12, w - 4, 3, d - 4);
      box(g, ivory, -12, a * 3.35 + 0.11, -12, w, 0.76, d);
    }
    for (let a = -54; a < 32; a += 7)
      for (let v of [-44.5, 20.5]) box(g, cement, a, -0.18, v, 0.59, n * 3.35 + 1, 0.49);
    for (let v of [-35, -14, 7]) parking(-12, v, 25, n * 3.35 + 0.88);
    block(-12, -12, w, d, n * 3.35 + 1);
    building(42, -12, 16, 62, 8, K.sand);
    sign('PARKING', -12, n * 3.35 - 3, 20.9, 22, 3);
    parking(0, 39, 35);
  }
  function expo() {
    let h = 13 + 3 * (j % 3);
    building(0, -13, 113, 69, h, glass);
    for (let a = 0; a < 9; a++) {
      let u = (a - 4) * 12.4;
      K.frustum(g, steel, u, h + 1.95, -13, 12.36, 68, 1.4, 68, 4);
      box(g, K.blueGlass, u + 5.8, h + 0.37, -13, 0.6, 2, 67);
      box(g, ivory, u, -0.1, 22, 1.1, h + 1, 1.4);
    }
    canopy(0, 30, 75, 18, 6, cyan);
    sign('EXPO', 0, 8, 22, 35, 5);
    for (let a of [-1, 1]) for (let t = 0; t < 6; t++) palm((36 + (t % 3) * 8) * a, 32 + Math.floor(t / 3) * 12, 1.3);
  }
  function motel() {
    let h = 6.7 + 3.3 * ((j + k) % 3),
      m = stucco[j % 5],
      s = [cyan, pink, amber][k % 3];
    building(0, -36, 109, 19, h, m);
    building(-45, 3, 18, 58, h - 0.2, m);
    if (j % 2) building(45, -3, 18, 46, h - 0.4, m);
    for (let a = 0; a < h - 1; a += 3.32) {
      box(g, ivory, 0, a, -25, 108, 0.21, 3);
      box(g, s, 0, a + 0.21, -23.47, 108, 0.13, 0.09);
      for (let u = -52; u <= 52; u += 5.2) {
        box(g, wood, u, a + 0.22, -26.4, 1.2, 2.36, 0.15);
        box(g, steel, u, a, -23.6, 0.14, 3.32, 0.14);
      }
    }
    K.poolDeck(g, -4, 0.04, 2, 30, 16);
    K.pergola(g, -4, 0.04, 18, 24, 5);
    parking(0, 40, 32);
    for (let u of [-26, 20]) {
      plant(u, 1, 5, 33);
      for (let v of [-11, 0, 13]) palm(u, v);
    }
    box(g, iron, 52, -0.2, 43, 1, 14, 1);
    sign(j % 2 ? 'NEON MOTEL' : 'DESERT INN', 52, 10, 43.7, 15, 4);
    sign('MOTEL', 0, h - 2.6, -23.29, 18, 2.7);
  }
  function resort() {
    const i = 'ABCDEF'.indexOf(type),
      h = [97, 174, 137, 116, 151, 119][i],
      s = [amber, cyan, amber, pink, cyan, amber][i],
      m = paint(['#b27c4a', '#376272', '#bd9964', '#754855', '#586f83', '#9b7751'][i], 51),
      label = ['MIRAGE', 'ARIA', 'PALAZZO', 'RIVIERA', 'DEL MAR', 'OASIS'][i];
    building(0, -9, 112, 73, 11, stucco[i % 5]);
    footprints.at(-1).height = h;
    footprints.at(-1).highrise = true;
    c.block(...pos(0, -12), 47, 28, 0, y + h);
    const wing = (x, z, w, d, H, a = 0) =>
      g.at(x, 0, z, a, () => {
        box(g, m, 0, 11.45, 0, w, H - 11.45, d);
        for (let y = 15; y < H - 1; y += i % 2 ? 7.6 : 3.9)
          box(g, i % 2 ? steel : ivory, 0, y, 0, w + 0.23, 0.19, d + 0.19);
        for (let u of [-1, 1]) box(g, s, u * (w / 2 - 0.41), 12, d / 2 + 0.12, 0.19, H - 12, 0.21);
        box(g, iron, 0, H, 0, w + 0.2, 1.4, d + 0.2);
        box(g, s, 0, H + 1.4, 0, w + 0.27, 0.34, d + 0.27);
        box(g, steel, 0, H + 1.74, 0, w * 0.52, 3, d * 0.4);
      });
    if (i === 0) {
      for (let t = 0; t < 3; t++) {
        let a = (t * 2 * Math.PI) / 3;
        wing(22 * Math.sin(a), -13 + 22 * Math.cos(a), 18, 43, h - t * 0.37, a);
      }
    }
    if (i === 1) {
      for (let a = -5; a <= 5; a++)
        wing(a * 8, -19 + 12 * Math.sin(a * 0.36), 9.3, 20, h - 1.25 * (a + 5), -0.46 * Math.cos(a * 0.36));
    }
    if (i === 2) {
      wing(0, -23, 82, 18, h);
      for (let a of [-1, 1]) wing(a * 41, -9, 18, 43, h - 13 + a * 0.2);
    }
    if (i === 3) {
      for (let a = 0; a < 5; a++) wing((a - 2) * 19, -16, 19.05, 25, h - 7 * Math.abs(a - 2) + a * 0.14);
    }
    if (i === 4) {
      wing(-22, -14, 25, 51, h, 0.21);
      wing(21, -14, 24, 51, h * 0.69, -0.21);
      box(g, glass, 0, 49, -15, 40, 7, 8);
    }
    if (i === 5) {
      wing(0, -24, 99, 17, h);
      wing(-38, 0, 18, 34, h * 0.55);
      wing(35, 0, 18, 34, h * 0.73);
    }
    if (i !== 0 && i !== 4) K.poolDeck(g, 0, 11.42, 14, 32 + 3 * i, 10);
    canopy(0, 36, 41, 18, 6, s);
    sign(label, 0, 7.1, 28, 30, 3.75);
    for (let a of [-1, 1]) {
      plant(a * 42, 39, 24, 16);
      for (let u of [33, 43, 51]) palm(a * u, 40, 1.35);
    }
  }
  g.at(x, y, z, flip === 1 ? 0 : Math.PI, () => {
    if (type === 'H') houses();
    else if (type === 'M') motel();
    else if (type === 'S') shops();
    else if (type === 'P') garage();
    else if (type === 'E') expo();
    else resort();
  });
  return true;
}

// Landscaped forecourts keep the sightline down the boulevard open.
export function forecourt(c, g, p) {
  const { x, y, z, id } = p;
  const palm = (u, v, s) => c.add('datepalm', x + u, c.h(x + u, z + v) - 0.14, z + v, u, s);
  const hedge = (u, v, w, d) => {
    box(g, ivory, u, -0.23, v, w, 0.48, d);
    box(g, green, u, 0.25, v, w - 0.32, 0.53, d - 0.32);
    for (let j = 0; j < w - 1; j += 2.4)
      K.ball(g, j % 3 < 1 ? K.ruby : green, u - w / 2 + 1 + j, 0.87, v, 0.89, 0.43, 0.61, 7);
  };
  if (id === 'Caesars') {
    K.fountain(g, 0, 0.01, 37, 7);
    for (let a of [-1, 1]) {
      for (let j = 0; j < 3; j++) hedge(a * 27, 28 + j * 9, 23, 3);
      for (let j = 0; j < 9; j++) {
        let t = j * 0.16,
          u = a * (12 + 29 * Math.sin(t)),
          v = 49 - 23 * (1 - Math.cos(t));
        cyl(g, ivory, u, 0, v, 0.64, 6.1, 12);
        cyl(g, gold, u, 6.1, v, 0.86, 0.31, 12);
        K.ball(g, ivory, u, 6.9, v, 0.55);
      }
    }
  }
  if (id === 'Wynn') {
    K.poolDeck(g, 0, 0.05, 37, 46, 13);
    for (let a of [-1, 1]) {
      hedge(a * 37, 38, 14, 16);
      for (let j = 0; j < 4; j++) palm(a * (30 + j * 3), 31 + j * 4, 1.3);
    }
  }
  if (id === 'Paris' || id === 'Welcome' || id === 'Strat') {
    for (let a of [-1, 1])
      for (let j = 0; j < 5; j++) {
        let u = a * (id === 'Welcome' ? 18 : 41),
          v = -38 + 15 * j;
        hedge(u, v, 11, 10);
        palm(u, v, 1 + j * 0.09);
      }
    if (id === 'Paris') {
      K.arcade(g, ivory, 0, 0, -37, 11, 7, 11, 5);
      box(g, K.sand, 0, 0, -44, 79, 23, 10);
      K.sign(c, g, 'PARIS', 0, 14, -38.8, 29, 6, 0.7);
    }
    if (id === 'Strat') K.fountain(g, 0, 0.01, 39, 11);
  }
  if (id === 'Excalibur' || id === 'Venetian' || id === 'NYNY') {
    for (let a of [-1, 1]) {
      hedge(a * 28, 46, 28, 4);
      for (let j = 0; j < 4; j++) palm(a * (16 + 8 * j), 46, 1.2);
    }
  }
  if (id === 'Sphere') {
    // Glazed overhead connection to the Venetian. Keep supports outside the carriageway.
    box(g, iron, 83, 9, -9, 76, 1, 7);
    box(g, glass, 83, 10, -9, 76, 4, 6.6);
    box(g, steel, 83, 14, -9, 76, 0.46, 7);
    box(g, cyan, 83, 9.6, -5.44, 76, 0.13, 0.09);
    for (let j = 0; j <= 19; j++)
      for (let v of [-12.36, -5.64]) rod(g, white, [45 + j * 4, 10, v], [45 + j * 4 + (j % 2 ? -3 : 3), 14, v], 0.13);
    for (let u of [58, 105]) {
      cyl(g, cement, u, -2, -9, 1.3, 11, 12);
      c.cyl(x + u, z - 9, 1.3, y + 9);
    }
    for (let j = 0; j < 12; j++) {
      let t = (j * Math.PI) / 6;
      c.lamp(x + 53 * Math.cos(t), y + 2, z + 53 * Math.sin(t), [0.19, 0.48, 1], 13, 0.8);
    }
  }
}
