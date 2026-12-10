import {
  Geo,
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
  tower,
  box,
  pole,
  orb,
  beam,
  roof,
  rail,
  lanternPaper,
} from './kit.js';
import { awning, crate, pot, bicycle, laundry, bench, lampPost } from '../../world/kit.js';
import { rng } from '../../lib/math.js';
import { propMaterial } from '../../render/props.js';
import { fadeRange } from '../../world/instances.js';

// Prototype dimensions are metres. Keep the ridge, setbacks and roof equipment in silhouettes.
export function model(world, name, draw, size = 24, far = 1e9) {
  world.defineSet(
    name,
    [
      [0, 114, 65, 7],
      [114, 302, 96, 6],
      [302, far, 320, 12],
    ]
      .filter((a) => a[0] < far)
      .map(([near, end, cell, shadow], l) => {
        const g = new Geo(),
          limit = Math.min(end, far);
        draw(g, l);
        return {
          geometry: g.build(),
          near,
          far: limit,
          cell,
          shadow,
          size,
          material: propMaterial({ instanced: true, lod: fadeRange(near, limit) }),
        };
      }),
  );
}
const clay = S([0.28, 0.084, 0.039], M.BRICK),
  slate = S([0.108, 0.118, 0.13], M.ROOF_JP),
  ochre = S([0.63, 0.43, 0.22], M.PLASTER),
  blue = S([0.028, 0.102, 0.198], M.PAINT);
function gable(g, w, d, y, r, s, l) {
  const a = w / 2,
    b = d / 2;
  g.style(s);
  for (let k of [-1, 1]) {
    const p = [-a, y, k * b],
      q = [a, y, k * b],
      u = [a, y + r, 0],
      v = [-a, y + r, 0];
    if (k === 1) g.quad(p, q, u, v);
    else g.quad(q, p, v, u);
    box(g, wood, 0, y - 0.19, k * b, w, 0.2, 0.17);
  }
  box(g, s, 0, y + r - 0.05, 0, w + 0.15, 0.17, 0.25);
  if (l < 2)
    for (let k of [-1, 1])
      for (let j = 0; j < 9; j++)
        box(g, brick, k * (a - 0.5), y - 0.15, 0, 0.14, ((j + 1) * r) / 9 + 0.15, d * (1 - j / 9));
}
// 15 by 11 m lane houses. The regional party walls extend above the roof in staggered firebreaks.
function house(g, l, k) {
  const sh = k === 3,
    grey = k === 0,
    s = k === 4 ? wood : sh ? clay : grey ? brick : wall,
    h = grey ? 3.9 : k === 2 ? 5 : 7.2;
  box(g, s, 0, -3, 0, 14.5, h + 3, 10);
  box(g, stone, 0, -0.35, 0, 14.8, 0.82, 10.3);
  if (k === 4 && l < 2) roof(g, 14.5, 10, h, 2.65, tile, 0.69, 0.65);
  else gable(g, 15.1, 11.4, h, 2.15, k % 2 ? slate : tile, l);
  if ((k === 1 || sh) && l < 2)
    for (let a of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const y = h + 0.45 + j * 0.95;
        box(g, s, a * 7.19, h - 0.15, 0, 0.32, y - h + 0.16, 10.6 - j * 3.2);
        box(g, sh ? ivory : tile, a * 7.19, y, 0, 0.55, 0.18, 11 - j * 3.2);
      }
  if (sh || grey) box(g, brick, 4, h, -2, 1, 2.3, 1);
  if (l === 2) return;
  for (let a of [-1, 1])
    g.at(0, 0, a * 5, a < 0 ? pi : 0, () => {
      box(g, wood, 0, 0, 0.05, 2.35, 3, 0.14);
      box(g, sh ? ivory : tile, 0, 3, 0.22, 3.15, 0.28, 1);
      for (let u of [-5.2, -2.65, 0, 2.65, 5.2])
        for (let y of h > 6 ? [1, 4.55] : [1]) {
          if (!u && y === 1) continue;
          box(g, glass, u, y, 0.04, 1.81, 1.78, 0.08);
          box(g, wood, u, y - 0.09, 0.1, 2, 0.12, 0.22);
          if (!l) {
            for (let j = -2; j <= 2; j++) box(g, wood, u + j * 0.34, y, 0.12, 0.05, 1.8, 0.05);
            for (let t of [0.35, 1.26, 1.54]) box(g, wood, u, y + t, 0.12, 1.84, 0.05, 0.06);
            if (sh) for (let b of [-1, 1]) box(g, jade, u + b * 1.08, y, 0.1, 0.32, 1.8, 0.11);
          }
        }
      if (k === 4 || k === 1) {
        box(g, wood, 0, 3.7, 0.55, 14, 0.17, 1.45);
        if (!l) rail(g, wood, 0, 3.87, 1.23, 14, 1, 0.48);
      }
      if (!l) {
        lanternPaper(g, 1.22, 2.78, 0.79);
        g.at(-2, 0, 0.85, 0, () => pot(g));
        g.at(4, 0, 0.52, 0, () => crate(g));
        if (sh || k === 4)
          laundry(g, [-5, 4.7, 1.42], [0, 4.7, 1.42], rng(902 + k), { colors: [wall.c, blue.c, red.c, jade.c] });
      }
    });
}
function apartment(g, l, k) {
  const s = [wall, ochre, clay, stone][k],
    trim = k === 2 ? ivory : wall;
  box(g, brick, 0, -14, 0, 28, 18, 18);
  box(g, s, 0, 4, 0, 26, 20, 16);
  box(g, trim, 0, 24, 0, 26.6, 0.46, 16.6);
  box(g, stone, -5, 24, 1, 7, 2.8, 6);
  if (k % 2) pole(g, steel, 7, 24, -4, 1.7, 2.9, 1.7, 8);
  for (let a of [-1, 1]) {
    // End elevations are prominent from the water. Keep the window rhythm even at the far LOD.
    g.at(13 * a, 0, 0, (a * pi) / 2, () => {
      for (let j = 0; j < 6; j++)
        for (let u of [-4.4, 0, 4.4]) {
          let y = 4.75 + j * 3.3;
          g.style(glass);
          g.quad([u - 1.34, y, 0.04], [u + 1.34, y, 0.04], [u + 1.34, y + 1.94, 0.04], [u - 1.34, y + 1.94, 0.04]);
          if (l < 2) {
            box(g, trim, u, y - 0.12, 0.12, 3, 0.13, 0.35);
            box(g, steel, u, y, 0.09, 0.067, 1.95, 0.06);
          }
        }
      if (l < 2) box(g, glass, 0, 0.2, 1.03, 14, 3.3, 0.18);
    });
    g.at(0, 0, a * 8, a < 0 ? pi : 0, () => {
      if (l === 2)
        for (let j = 0; j < 6; j++) {
          let y = 4 + j * 3.3;
          g.style(trim);
          g.quad([-13, y, 0.13], [13, y, 0.13], [13, y + 0.55, 0.13], [-13, y + 0.55, 0.13]);
        }
      for (let x of [-8, 8]) box(g, glass, x, 4, 0.03, 6, 19.82, 0.12);
      if (l === 2) return;
      for (let j = 0; j < 6; j++) {
        let y = 4 + j * 3.3;
        box(g, trim, 0, y, 0.19, 26.3, 0.26, 0.6);
        for (let x of [-8, 0, 8]) {
          box(g, glass, x, y + 0.75, 0.1, 5.6, 1.96, 0.14);
          if (x || k === 1) {
            box(g, trim, x, y, 0.67, 6.45, 0.16, 1.54);
            box(g, k === 3 ? glass : s, x, y + 0.14, 1.32, 6.37, 0.87, 0.12);
          }
          if (!l) {
            for (let t = -2; t <= 2; t++) box(g, steel, x + t * 1.11, y + 0.75, 0.21, 0.065, 2, 0.06);
            box(g, steel, x + 3.45, y + 0.74, 0.25, 0.92, 0.55, 0.44);
            pole(g, dark, x + 3.45, y + 1.3, 0.25, 0.12, 0.08);
          }
        }
      }
      for (let x = -10; x <= 10; x += 5) {
        box(g, glass, x, 0.18, 1, 4.7, 3.15, 0.12);
        if (!l)
          awning(g, x, 3.33, 1.1, 4.74, 1.26, 0.4, [red, jade, blue, ochre][(k + 2 + x / 5) % 4], {
            poles: false,
          });
      }
    });
  }
  if (l < 2) {
    pole(g, dark, -4, 26, 2, 0.08, 4);
    for (let j = 0; j < 4; j++) box(g, steel, 1 + j * 2, 24.46, 3, 1.5, 1, 2);
  }
}
function highrise(g, l, k) {
  const s = S(
    [
      [0.12, 0.21, 0.26],
      [0.27, 0.27, 0.26],
      [0.079, 0.16, 0.19],
      [0.29, 0.18, 0.11],
      [0.18, 0.25, 0.32],
    ][k],
    M.TOWER,
    0.14 * k,
    0.19,
  );
  const trim = k === 2 ? dark : steel;
  box(g, stone, 0, -16, 0, 39, 22, 33);
  box(g, s, 0, 6, 0, 38, 5, 32);
  box(g, trim, 0, 11, 0, 39, 0.55, 33);
  const step = k === 1 || k === 3,
    round = k === 4;
  for (let j = 0; j < (step ? 3 : 1); j++) {
    const y = 11 + j * 27,
      h = step ? 27 : 81,
      w = 31 - j * 5,
      d = 26 - j * 4;
    if (round) {
      pole(g, s, 0, y, 0, 16, h, 13, 16);
      for (let a = 0; a < 16; a++) {
        let t = (a * T) / 16;
        beam(
          g,
          trim,
          [16 * Math.cos(t), y, 16 * Math.sin(t)],
          [13 * Math.cos(t), y + h, 13 * Math.sin(t)],
          0.19,
          4,
        );
      }
    } else {
      box(g, s, 0, y, 0, w, h, d);
      box(g, trim, 0, y + h - 0.5, 0, w + 0.5, 0.62, d + 0.5);
      for (let a of [-1, 1])
        for (let b of [-1, 1]) box(g, trim, a * (w / 2 - 0.42), y, (b * d) / 2, 0.87, h, 0.71);
      if (l < 2) {
        for (let v = 3.8; v < h; v += 3.8) box(g, trim, 0, y + v, 0, w + 0.21, 0.18, d + 0.21);
        for (let a of [-1, 1])
          for (let u = -w / 2 + 3; u < w / 2; u += k === 2 ? 1.55 : 4)
            box(g, trim, u, y, (a * d) / 2, 0.18, h, 0.31);
      }
    }
  }
  box(g, stone, 0, 92, 0, 13, 4, 11);
  if (k === 1 || round) pole(g, steel, 0, 96, 0, 0.48, 15, 0.09);
  if (k === 2) for (let j = -1; j <= 1; j++) box(g, trim, j * 8, 91, 0, 1, 10 + j * 3, 26);
  if (l < 2)
    for (let a of [-1, 1])
      for (let j = -16; j <= 16; j += 4) {
        box(g, glass, j, 0.2, a * 16.55, 3.8, 5.5, 0.14);
        box(g, trim, j + 2, 0, a * 16.65, 0.33, 6, 0.31);
      }
}
export function prototypes(w) {
  model(
    w,
    'courtGate',
    (g, l) => {
      for (let a of [-1, 1]) {
        box(g, brick, a * 5.1, -0.5, 0, 7.8, 2.8, 0.42);
        box(g, tile, a * 5.1, 2.3, 0, 7.9, 0.15, 0.71);
        box(g, red, a * 1.25, 0, 0, 0.3, 2.9, 0.3);
      }
      box(g, wood, 0, 2.56, 0, 3.5, 0.42, 0.51);
      if (l < 2) roof(g, 3.5, 1.5, 3, 0.91, tile, 0.36, 0.29);
      else box(g, tile, 0, 3, 0, 4, 0.47, 2);
      if (!l) for (let a of [-1, 1]) lanternPaper(g, a * 1.24, 2.38, 0.57);
    },
    11,
  );
  for (let j = 0; j < 5; j++) {
    model(w, 'lane' + j, (g, l) => house(g, l, j));
    model(w, 'high' + j, (g, l) => highrise(g, l, j), 118);
    if (j < 4) model(w, 'flat' + j, (g, l) => apartment(g, l, j), 38);
  }
  model(
    w,
    'streetSeat',
    (g, l) => {
      bench(g);
      g.at(2, 0, 0, 0, () => lampPost(g));
      if (!l) g.at(-2, 0, 0, 0, () => bicycle(g));
    },
    7,
    395,
  );
  model(
    w,
    'outcrop',
    (g, l) => {
      if (l === 2) {
        pole(g, brick, 2, -1, 0, 4, 4, 1.5, 5);
        return;
      }
      for (let j = 0; j < 4; j++)
        orb(g, j % 2 ? brick : stone, j * 1.7, 0, Math.sin(j) * 1.3, 2 + j * 0.33, 1.2 + j * 0.56, 2, l ? 5 : 8);
    },
    12,
  );
}
