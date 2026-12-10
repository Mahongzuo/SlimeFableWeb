// All heights are metres. Terrain, masonry, visitors and the walking camera share this survey.
import { clamp, lerp, smooth, noise2, rng } from '../../../lib/math.js';
export const crossStreets = [-280, -184, -54, 46, 150],
  width = 34;
// Survey bends follow the headlands. Interpolate exactly like the two-metre paving mesh.
const rim = (z) =>
  1578 +
  (z < -184
    ? 5 * Math.sin((z + 184) / 30)
    : 0.16 * (z + 184) + 4 * Math.sin((z + 184) / 35) - 1.2 * Math.sin((z + 184) / 14));
export const front = (z) => {
  const a = 2 * Math.floor(z / 2);
  return lerp(rim(a), rim(a + 2), (z - a) / 2);
};
export const coves = [
  [-289, 14, 2],
  [-159, 21, 1],
  [-135, 23, 5],
  [-109, 25, 7],
  [-82, 22, 4],
  [-39, 18, 3],
  [-16, 25, 7],
  [13, 24, 5],
  [34, 14, 1],
  [63, 20, 1],
  [89, 28, 6],
  [117, 24, 4],
  [139, 15, 1],
  [160, 16, 2],
];
export const stairZ = ([z, w]) => z + w * 0.5 - 1.8;
export const shoreX = front(46) + 0.45;
export const coastSteps = flight(215, -81.9, 468, 13);
export const coastZ = (t) => 46 + smooth(20, 114, t) * (13 * Math.sin(t / 24) + 7 * Math.sin(t / 13));
export const lots = coves.map((site) => {
  const [z, w, count] = site,
    sz = stairZ(site),
    r = rng(997 + z);
  let start = front(sz) - 0.8,
    y = 84,
    shift = 0;
  return Array.from({ length: count }, (_, j) => {
    const n = r.int(24, 41),
      drop = n * 0.17,
      run = n * 0.37,
      depth = run + r.range(4.8, 8.2),
      X = start + depth,
      Y = y - drop,
      W = w * r.range(j > 2 ? 0.58 : 0.74, 0.98),
      Z = sz + 1.21 - W / 2;
    const phase = z < -58 ? 0 : z < 46 ? 1.6 : 3.4,
      next = 10 * Math.sin((X - front(sz)) / 24 + phase) - 10 * Math.sin(phase);
    const shear = (next - shift) / depth;
    const lot = { sz, start, y, n, drop, run, depth, X, Y, W, Z, shift, shear };
    shift = next;
    start = X;
    y = Y;
    return lot;
  });
});
export const level = (i) => 84 + 6 * i;
export const bends = [
  [1575, 84, -184],
  [1586, 84, -184],
];
for (let i = 0; i < 5; i++) {
  const x = 1586 + 17 * i,
    z = i % 2 ? -184 : -252,
    y = 84 - (i + 1) * 16.2;
  bends.push([x, y, z], [x + (i === 4 ? 22 : 17), y, z]);
}
bends.push([1676, 3, -234], [1698, 3.26, -234]);
// Straight flights with level rest areas. Each record is one horizontal tread, including both endpoints.
export function flight(length, rise, count, restEvery = 15) {
  const spans = Array.from({ length: count + 1 }, (_, i) =>
    i === 0 || i === count ? 1 : i % restEvery === 0 ? 3 : 1,
  );
  let unit = length / spans.reduce((a, b) => a + b, 0),
    s = 0;
  return spans.map((v, i) => {
    let start = s;
    s += unit * v;
    return { start, end: i === count ? length : s, h: (rise * i) / count };
  });
}
export const portFlights = bends.slice(1).map(([x, y, z], i) => {
  const [a, b, c] = bends[i],
    len = Math.hypot(x - a, z - c),
    dx = (x - a) / len,
    dz = (z - c) / len;
  return {
    a,
    b,
    c,
    dx,
    dz,
    len,
    steps:
      i === bends.length - 2
        ? [
            { start: 0, end: 12, h: 0 },
            { start: 12, end: 14, h: 0.13 },
            { start: 14, end: 18, h: 0.26 },
          ]
        : y === b
          ? [{ start: 0, end: len - 4, h: 0 }]
          : flight(len - 4, y - b, 90),
  };
});
export const laneSteps = flight(22, 6, 36, 12);
export function oiaGrade(x, z, h) {
  if (z < -343 || z > 212 || x < 1390 || x > 1990) return h;
  const u = front(z) - x;
  const mask = smooth(-342, -307, z) * smooth(210, 174, z) * smooth(-29, -0.8, u) * smooth(159, 134, u);
  // Recess the height field beneath the constructed terraces. No white terrain ramps.
  const shelf = 81.9 + 6 * smooth(35, 41, u) + 6 * smooth(69, 75, u) + 6 * smooth(103, 109, u);
  h = lerp(h, shelf, mask);
  const cut = smooth(-342, -305, z) * smooth(211, 171, z) * (1 - smooth(-284, -265, z) * smooth(-159, -179, z));
  if (cut > 0 && u < 1 && u > -314) {
    const t = Math.max(0, -u),
      f = smooth(0, 48, t),
      wave = 11 * Math.sin(z * 0.043) + 17 * Math.sin(z * 0.018) + 6 * noise2(x * 0.045, z * 0.04);
    const span = 212 + wave,
      beach = 2.3 - 0.13 * (t - span);
    let slope = Math.max(
      beach,
      80.7 - (78.5 * t) / span + f * (3 * noise2(x * 0.061, z * 0.061) + 0.92 * noise2(x * 0.29, z * 0.19)),
    );
    if (t > span + 13) slope -= 0.48 * (t - span - 13);
    for (const group of lots)
      for (const p of group) {
        const d = Math.max(p.start - x, x - p.X, Math.abs(z - p.Z - p.shift - p.shear * (x - p.start)) - p.W / 2);
        if (d < 6) slope = lerp(slope, Math.min(slope, p.Y - 1.45), smooth(6, 0.7, d));
      }
    const s = x - shoreX,
      dist = Math.abs(z - coastZ(s));
    if (dist < 14 && s >= 0 && s < 245) {
      const trail = 82.7 - 81.9 * Math.min(1, s / 215) - Math.max(0, s - 218) * 0.24;
      slope = lerp(slope, trail, smooth(14, 3, dist) * smooth(245, 226, s));
    }
    h = lerp(h, Math.max(-24, slope), cut * smooth(1, -1, u) * smooth(314, 278, t));
  }
  if (x < 1574 || x > 1690 || z < -282 || z > -150) return h;
  // Shape a volcanic spur under the switchbacks, cutting a broad bench at each run.
  const t = clamp((-z - 186) / 64, 0, 1),
    q = clamp((x - 1586) / 17, 0, 4),
    i = Math.min(3, Math.floor(q)),
    f = q - i;
  const at = (j) => 84 - 16.2 * (j + (j % 2 ? 1 - t : t));
  const crest = lerp(at(i), at(i + 1), smooth(0.27, 0.73, f));
  const out = smooth(1657, 1675, x);
  const rock = crest - 3.8 + Math.sin(f * Math.PI) ** 4 * (2 + 1.4 * noise2(x * 0.23, z * 0.2));
  const target = lerp(rock, 1.75, out);
  const w = smooth(1575, 1581, x) * smooth(1690, 1675, x) * smooth(-282, -259, z) * smooth(-150, -177, z);
  return lerp(h, target, w);
}
