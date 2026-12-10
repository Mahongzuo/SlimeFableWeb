// Silhouette fields control developable volume independently of facade style.
// Coordinates are fractional blocks. Overlapping peaks define a skyline saddle.
import * as K from './kit.js';
import { bell } from './plan.js';
const { box, rod, cyl, paint, steel, iron, ivory, white, wood, slate } = K;
const peaks = [
  [
    [2.1, 3, 2.24, 2.35, 265],
    [5.9, 2.6, 2.72, 2.86, 292],
    [7.7, 1, 1.1, 1.6, 230],
  ],
  [
    [4.7, 3.7, 2.85, 2.1, 263],
    [2.8, 4.5, 1.35, 1.8, 175],
  ],
  [
    [5.4, 3.6, 1.95, 2.4, 247],
    [7, 4.8, 1.55, 1, 154],
  ],
  [[8.3, 3.3, 1.36, 1.38, 144]],
  [
    [7.1, 2.2, 2.8, 1.45, 126],
    [3, 5, 2, 1, 93],
  ],
  [[6.1, 7, 2.26, 1.42, 283]],
  [[4.4, 3.7, 1.94, 1.71, 252]],
  [[3.3, 3.05, 2.13, 1.91, 248]],
];
export function envelope(i, j, k) {
  if (i === 0 && k > 4.85) return 106 * bell(j, k, 4.8, 7, 1.8, 1.4);
  if (i === 3 && j < 7) return 0;
  return Math.max(...peaks[i].map(([x, z, w, d, h]) => bell(j, k, x, z, w, d) * h));
}
const masonry = ['#b5a89b', '#a47657', '#b5b2a3', '#966e59', '#cec1a1', '#8e7770', '#776052'];
const panes = ['#395670', '#45565c', '#638598', '#283848', '#647478', '#806451', '#8d9ca1', '#3b515f'];
const roof = paint('#45494c'),
  vent = paint('#818689'),
  black = paint('#232931'),
  limestone = paint('#d0bfa2'),
  zinc = paint('#9ca7ab');
export function rooftop(g, w, d, y, v, tank = false) {
  const u = Math.min(1, w / 15, d / 13),
    a = v % 2 ? 1 : -1;
  box(g, roof, 0, y, 0, w * 0.98, 0.21, d * 0.98);
  for (let s of [-1, 1]) {
    box(g, vent, 0, y + 0.2, s * (d / 2 - 0.16), w, 0.63, 0.27);
    box(g, vent, s * (w / 2 - 0.16), y + 0.2, 0, 0.27, 0.65, d - 0.62);
  }
  box(g, vent, -a * w * 0.19, y + 0.21, -d * 0.14, w * 0.29, 1.9 + (v % 4), d * 0.32);
  box(g, zinc, -a * w * 0.19, y + 2.11 + (v % 4), -d * 0.14, w * 0.31, 0.19, d * 0.33);
  for (let k = 0; k < 2 + (v % 2); k++) {
    const x = (k - 1) * w * 0.235,
      z = d * 0.26;
    box(g, vent, x, y + 0.23, z, 2.4 * u, 1.2 * u, 2.9 * u);
    cyl(g, black, x, y + 0.24 + 1.2 * u, z, 0.87 * u, 0.14, 9);
    cyl(g, zinc, x, y + 0.39 + 1.2 * u, z, 0.21 * u, 0.12, 6);
  }
  box(g, zinc, -a * w * 0.19, y + 0.35, d * 0.08, 0.64, 0.66, d * 0.24);
  if (tank && u > 0.86) {
    const x = a * w * 0.21,
      z = -d * 0.19;
    for (let t of [-1, 1]) for (let s of [-1, 1]) box(g, iron, x + t * 1.27, y + 0.18, z + s * 1.27, 0.22, 3.3, 0.22);
    cyl(g, wood, x, y + 3.4, z, 2.08, 4.1, 14);
    for (let k = 0; k < 4; k++) cyl(g, iron, x, y + 3.65 + k * 1.16, z, 2.13, 0.11, 14);
    cyl(g, iron, x, y + 7.53, z, 2.29, 1.22, 14, 0.06);
  }
}
// Each shaft is a stack of occupied floor plates. Elevation bands, corner
// piers and rooftop plant use the exact footprint of the tier they serve.
export function tower(g, i, w, d, h, v) {
  const kind =
    i === 2
      ? [4, 5, 2, 4, 1][v % 5]
      : i === 4
        ? [2, 4, 5][v % 3]
        : i === 0
          ? [0, 1, 2, 3, 0, 5, 6, 1, 7][v % 9]
          : [1, 2, 3, 4, 5, 6, 7][v % 7];
  const stone = kind === 0 || kind === 3 || (i === 0 && kind === 1 && v % 2);
  const face = paint(stone ? masonry[v % masonry.length] : panes[(v * 3) % panes.length], stone ? 50 : 51);
  face.p = (v % 17) / 16;
  const trim = stone ? limestone : i === 2 ? white : kind === 1 ? black : zinc;
  const base = Math.min(h * 0.28, 9 + 3.5 * (v % 5)),
    s = v % 2 ? 1 : -1;
  box(g, face, 0, 0, 0, w, base, d);
  box(g, trim, 0, base - 0.37, 0, w + 0.24, 0.46, d + 0.24);
  for (let a of [-1, 1]) {
    box(g, black, 0, 0.15, a * d * 0.5, w * 0.74, 4, 0.18);
    for (let j = -3; j <= 3; j++) box(g, trim, w * j * 0.115, 0, a * (d * 0.5 + 0.13), 0.28, 4.3, 0.33);
    box(g, trim, 0, 4.3, a * (d * 0.5 + 0.7), w * 0.37, 0.31, 1.65);
  }
  const tiers = [
    [
      [1, 0.96, 0.95],
      [0.8, 0.81, 0.78],
      [0.66, 0.64, 0.6],
      [0.53, 0.47, 0.41],
    ],
    [[1, 0.94, 0.98]],
    [[1, 0.88, 0.89]],
    [
      [1, 0.97, 0.95],
      [0.8, 0.7, 0.62],
    ],
    [[1, 0.94, 0.8]],
    [
      [1, 0.99, 0.96],
      [0.72, 0.68, 0.75],
    ],
    [
      [1, 0.8, 0.88],
      [0.86, 0.68, 0.71],
      [0.54, 0.53, 0.56],
    ],
    [[1, 0.94, 0.9]],
  ][kind];
  // Fractions give the remaining height at each change of footprint.
  for (let k = 0; k < tiers.length; k++) {
    const [f, fw, fd] = tiers[k],
      W = w * fw,
      D = d * fd,
      y = h - (h - base) * f,
      H = (h - base) * (f - (tiers[k + 1]?.[0] || 0)),
      x = kind === 5 || kind === 6 ? s * (w - W) * 0.4 : 0;
    g.at(x, y, 0, 0, () => {
      box(g, face, 0, 0.1, 0, W, H - 0.1, D);
      box(g, trim, 0, H - 0.48, 0, W + 0.32, 0.52, D + 0.32);
      const spacing = kind === 4 ? 3.65 : kind === 2 ? 14.6 : kind === 1 ? 29 : 0;
      if (spacing)
        for (let b = spacing; b < H - 1; b += spacing)
          box(
            g,
            trim,
            0,
            b,
            0,
            W + (kind === 4 ? 1.62 : 0.31),
            kind === 4 ? 0.22 : 0.48,
            D + (kind === 4 ? 1.62 : 0.31),
          );
      if (kind !== 4 && kind !== 2)
        for (let a of [-1, 1]) {
          const n = kind === 1 ? Math.max(3, Math.round(W / 3.8)) : 4;
          for (let j = 0; j <= n; j++)
            box(g, trim, (W - 0.54) * (j / n - 0.5), 0.1, (a * D) / 2, stone ? 0.53 : 0.25, H - 0.21, 0.36);
          for (let j = 0; j <= 3; j++) box(g, trim, (a * W) / 2, 0.1, (D - 0.64) * (j / 3 - 0.5), 0.35, H - 0.25, 0.36);
        }
      if (k === tiers.length - 1) {
        rooftop(g, W, D, H + 0.05, v, i === 0 && stone && v % 3 === 1);
        if (kind === 7) {
          // Open diagonal crown above the mechanical floor.
          for (let a of [-1, 1]) {
            rod(g, steel, [-W * 0.48, 1 + H, a * D * 0.46], [W * 0.48, H + 15, a * D * 0.46], 0.38);
            for (let b = 0; b <= 10; b++)
              box(g, zinc, W * 0.96 * (b / 10 - 0.5), H, a * D * 0.46, 0.23, 1 + b * 1.4, 0.23);
          }
        } else if (kind === 0 || kind === 6) {
          K.frustum(g, trim, 0, H + 0.24, 0, W * 0.76, D * 0.75, W * 0.38, D * 0.37, 6);
          if (v % 3 === 0) K.mast(g, 0, H + 6, 0, 11 + (v % 15));
        }
      }
    });
  }
}
export function gardenArena(c, g) {
  const stone = paint('#b6a48b'),
    band = paint('#27384b', 51);
  cyl(g, iron, 0, 0, 0, 51, 8, 80);
  cyl(g, band, 0, 8, 0, 49, 31, 80);
  for (let j = 0; j < 96; j++)
    g.at(0, 0, 0, (j * Math.PI) / 48, () => {
      box(g, stone, 0, 8, 49, 0.94, 32, 1.08);
      if (j % 4 === 0) box(g, ivory, 0, 0, 50, 0.84, 8, 0.78);
    });
  cyl(g, stone, 0, 39, 0, 50, 1.5, 80);
  cyl(g, zinc, 0, 40.5, 0, 49.9, 2.2, 80, 5);
  for (let j = 0; j < 48; j++) {
    const a = (j * Math.PI) / 24;
    rod(g, steel, [0, 42.85, 0], [49 * Math.cos(a), 40.63, 49 * Math.sin(a)], 0.17);
  }
  cyl(g, roof, 0, 42.78, 0, 6, 0.54, 32);
  box(g, iron, 0, 7.8, 53, 35, 1.1, 9);
  K.sign(c, g, 'MADISON SQUARE GARDEN', 0, 11, 50, 31, 3.9, 0.65);
}
