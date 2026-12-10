import * as T from 'three';
import { global } from './roads.js';
import { sites, grade, clamp } from './plan.js';
import { lots } from './districts.js';
import { cavityFrame } from '../../world/countries/common.js';

export const overview = { p: [3350, 4550, 6880], l: [0, -140, 0], fov: 40 },
  core = { p: [43, -205, 53], l: [0, -330, 0], fov: 76 };

export const labels = [
  '城市全景',
  '核心地标',
  '特色建筑',
  '街区俯瞰',
  '街道近景',
  '建筑细节',
  '自然与海岸',
  '地下剖面',
  '城市大道',
  '第二地标',
  '滨水与公园',
  '跨城公路',
  '住宅街区',
  '园林与植被',
];

const heroes = [
  ['Empire', 'Liberty', 'Chrysler', 'Times'],
  ['Willis', 'Marina', 'Hancock', 'NavyPier'],
  ['Collins', 'StarIsland', 'Brickell', 'MarinaHotel'],
  ['Cathedral', 'Garden', 'Superdome', 'Jazz'],
  ['Sphere', 'Paris', 'Bellagio', 'Wynn'],
  ['Griffith', 'Hollywood', 'USBank', 'SantaMonica'],
  ['Transamerica', 'Alcatraz', 'Salesforce', 'Painted'],
  ['Needle', 'Spheres', 'Columbia', 'Pike'],
];

export function views(i) {
  let f = cavityFrame(i),
    s = sites[i],
    v = (p, l, fov = 53) => ({ w: i, p, l, fov }),
    mark = (id, a = 0.46) => {
      let { x, y, z, h } = s.find((p) => p.id === id),
        r = Math.max(117, h * 1.28);
      return v([x + r * a, y + Math.max(86, h * 1.02), z + r * 0.88], [x, y + h * 0.42, z], 56);
    };
  let b =
    lots[i].find(
      (b) =>
        b.x > 1800 &&
        b.x < 2500 &&
        Math.abs(b.z) < 215 &&
        !b.highrise &&
        !b.home &&
        Math.abs(b.y - grade(i, b.x, b.z)) < 0.38,
    ) || lots[i][0];
  let pt = (u, h, d) => [
    b.x + Math.cos(b.yaw) * u + Math.sin(b.yaw) * (b.d / 2 + d),
    b.y + h,
    b.z - Math.sin(b.yaw) * u + Math.cos(b.yaw) * (b.d / 2 + d),
  ];
  let [a, B, C, D] = heroes[i],
    Y = grade(i, 2680, -50) + ([1, 5].includes(i) ? 12 : 0);
  const plaza = (id, p, l, fov = 67) => {
    let s = sites[i].find((b) => b.id === id),
      pt = (a) => [s.x + a[0], s.y + a[1], s.z + a[2]];
    return v(pt(p), pt(l), fov);
  };
  let home =
    lots[i].find(
      (b) =>
        b.home &&
        b.h > 6 &&
        b.t === ['brownstone', 'greystone', 'villa', 'shotgun', 'ranch', 'villa', 'turret', 'craftsman'][i] &&
        b.x > 1800 &&
        b.x < 2850 &&
        Math.abs(b.z) < 300,
    ) || lots[i].find((b) => b.home);
  let residential = v(
    [home.x + Math.sin(home.yaw) * 24, home.y + 10, home.z + Math.cos(home.yaw) * 24],
    [home.x, home.y + 4, home.z],
    72,
  );
  let garden = plaza(
    ['CentralPark', 'Millennium', 'StarIsland', 'Garden', 'Bellagio', 'Griffith', 'GoldenPark', 'RainierPark'][i],
    [37, 27, 47],
    [0, 4, 1],
    68,
  );
  let street = [
    ['Times', [6, 2, 40], [-7, 23, -5], 76],
    ['Marina', [3, 2, 56], [-7, 44, 0], 82],
    ['Collins', [-32, 2.1, 45], [0, 10, 22]],
    ['Bourbon', [-30, 2, 22], [3, 5, 15]],
    ['Bellagio', [32, 2, 46], [-9, 16, 2], 78],
    ['Chinese', [25, 2, 43], [0, 12, 16]],
    ['Painted', [-31, 2.1, 28], [0, 6, 13]],
    ['Pike', [-15, 2.6, 27], [1, 12, 14], 79],
  ][i];
  return [
    [
      v([1660, 238, -235], [2260, 203, -82], 52),
      v([768, 670, 863], [2070, 50, 90], 49),
      v([862, 846, -994], [1850, 36, 36], 48),
      v([2360, 946, 1540], [2210, 18, 38], 48),
      i === 4 ? plaza('Sphere', [315, 495, 607], [0, 22, 0], 48) : null,
      v([1320, 761, 1375], [2370, 42, -62], 52),
      v([3210, 527, 1112], [2220, 54, 80], 50),
      v([1072, 752, 1255], [2410, 58, -58], 50),
    ][i],
    i === 4 ? plaza('Sphere', [65, 125, 107], [0, 42, 0], 57) : mark(a),
    i === 1
      ? plaza('Marina', [4, 241, 74], [0, 115, 0], 70)
      : i === 7
        ? v([sites[i][4].x, sites[i][4].y + 47, sites[i][4].z + 56], [sites[i][4].x, sites[i][4].y + 13, sites[i][4].z])
        : mark(B, -0.35),
    [
      v([3210, 515, 565], [2140, 114, -74], 41),
      v([2810, 470, -380], [2320, 38, 256], 58),
      v([1790, 411, 576], [1810, 15, -130], 52),
      v([1220, 485, 385], [1960, 21, 80], 56),
      v([1780, 502, -390], [2160, 54, -22], 61),
      v([2990, 366, 405], [2630, 33, 73], 62),
      v([1800, 334, 183], [2210, 39, -193], 60),
      v([2350, 374, 863], [2190, 18, 338], 57),
    ][i],
    plaza(...street),
    v(pt(-3, 3.6, 9), pt(0, 3.7, 0), 54),
    i === 7
      ? v([2240, 515, -680], [3010, 260, -1240])
      : i === 4
        ? v([502, 420, 47], [1030, 103, 10])
        : i === 6
          ? v([2250, 171, 433], [2680, 72, 350])
          : v([950, 176, -240], [1500, 20, 55]),
    v(f.pt(9, -5, 2), f.pt(-4, -3, 16), 70),
    v([2680, Y + 3, -53], [2680, grade(i, 2680, 60) + ([1, 5].includes(i) ? 16 : 4), 60], 66),
    mark(C, -0.45),
    i === 6
      ? v([sites[i][4].x, sites[i][4].y + 29, sites[i][4].z + 52], [sites[i][4].x, sites[i][4].y + 6, sites[i][4].z])
      : i === 7
        ? v([sites[i][1].x, sites[i][1].y + 33, sites[i][1].z + 55], [sites[i][1].x, sites[i][1].y + 8, sites[i][1].z])
        : mark(D, 0.21),
    v([2618, 286, 1009], [2580, 10, 1095], 61),
    residential,
    garden,
    ...(i === 0 ? [plaza('GardenArena', [87, 102, 97], [0, 22, 0], 54)] : []),
    [
      v([2860, 292, -501], [2220, 199, -119], 44),
      v([1390, 263, 331], [2210, 184, -28], 49),
      v([1810, 187, -225], [2390, 139, 20], 47),
      v([2210, 128, 329], [2770, 40, -42], 36),
      v([3060, 192, 219], [2140, 56, -80], 29),
      v([2870, 241, 873], [2390, 136, 477], 47),
      v([1730, 199, 347], [2210, 171, -55], 50),
      v([1320, 189, 145], [2060, 151, -98], 43),
    ][i],
  ];
}

export function worldView(v, t) {
  let p = (a) => (v.w === undefined ? new T.Vector3(...a) : global(v.w, ...a, t));
  return { p: p(v.p), l: p(v.l), fov: v.fov || 52 };
}

export function apply(cam, v) {
  cam.position.copy(v.p);
  cam.up.set(0, 1, 0);
  cam.lookAt(v.l);
  cam.fov = v.fov;
  cam.updateProjectionMatrix();
}

// Natural cubic spline through (ts[i], vs[i]) for vectors of any width (self-contained, zero circular imports).
export class Spline {
  constructor(ts, vs) {
    this.ts = ts;
    this.vs = vs;
    const n = ts.length,
      d = vs[0].length;
    this.m = vs.map(() => new Float64Array(d));
    const diag = new Float64Array(n),
      up = new Float64Array(n),
      rhs = new Float64Array(n);
    for (let k = 0; k < d; k++) {
      diag[0] = 1;
      up[0] = 0;
      rhs[0] = 0;
      for (let i = 1; i < n - 1; i++) {
        const h0 = ts[i] - ts[i - 1],
          h1 = ts[i + 1] - ts[i];
        const lower = h0,
          main = 2 * (h0 + h1);
        const r = 6 * ((vs[i + 1][k] - vs[i][k]) / h1 - (vs[i][k] - vs[i - 1][k]) / h0);
        const w = lower / diag[i - 1];
        diag[i] = main - w * up[i - 1];
        up[i] = h1;
        rhs[i] = r - w * rhs[i - 1];
      }
      this.m[n - 1][k] = 0;
      for (let i = n - 2; i >= 1; i--) this.m[i][k] = (rhs[i] - up[i] * this.m[i + 1][k]) / diag[i];
      this.m[0][k] = 0;
    }
  }
  segment(t) {
    const ts = this.ts;
    let lo = 0,
      hi = ts.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ts[mid] <= t) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  at(t, out = []) {
    const i = this.segment(t),
      ts = this.ts;
    const h = ts[i + 1] - ts[i];
    const a = (ts[i + 1] - t) / h,
      b = (t - ts[i]) / h;
    for (let k = 0; k < this.vs[0].length; k++) {
      out[k] =
        a * this.vs[i][k] +
        b * this.vs[i + 1][k] +
        (((a * a * a - a) * this.m[i][k] + (b * b * b - b) * this.m[i + 1][k]) * (h * h)) / 6;
    }
    return out;
  }
}

// Standard normal density and distribution for closed-form Gaussian path convolution.
const phi = (x) => 0.3989422804014327 * Math.exp(-0.5 * x * x);
function Phi(x) {
  const z = Math.abs(x) / Math.SQRT2;
  const k = 1 / (1 + 0.3275911 * z);
  const e =
    1 -
    ((((1.061405429 * k - 1.453152027) * k + 1.421413741) * k - 0.284496736) * k + 0.254829592) *
      k *
      Math.exp(-z * z);
  return x < 0 ? 0.5 * (1 - e) : 0.5 * (1 + e);
}

// Piecewise-linear keyframes convolved with a Gaussian in closed form: C-infinity, never overshoots.
export class SmoothPath {
  constructor(ts, vs, sigma = 0.5) {
    const n = ts.length;
    const ext = (a, b, t) => vs[a].map((v, k) => v + ((vs[b][k] - v) / (ts[b] - ts[a])) * (t - ts[a]));
    this.ts = [ts[0] - 5, ...ts, ts[n - 1] + 5];
    this.vs = [ext(0, 1, ts[0] - 5), ...vs, ext(n - 2, n - 1, ts[n - 1] + 5)];
    this.sigma = sigma;
  }
  at(t, out = []) {
    const { ts, vs, sigma } = this;
    const dim = vs[0].length;
    for (let k = 0; k < dim; k++) out[k] = 0;
    let total = 0;
    for (let i = 0; i < ts.length - 1; i++) {
      const a = (ts[i] - t) / sigma,
        b = (ts[i + 1] - t) / sigma;
      if (b < -5 || a > 5) continue;
      const mass = Phi(b) - Phi(a);
      const moment = sigma * (phi(a) - phi(b));
      const span = ts[i + 1] - ts[i];
      for (let k = 0; k < dim; k++) {
        const slope = (vs[i + 1][k] - vs[i][k]) / span;
        out[k] += (vs[i][k] + slope * (t - ts[i])) * mass + slope * moment;
      }
      total += mass;
    }
    for (let k = 0; k < dim; k++) out[k] /= total;
    return out;
  }
}

export const PLACES = [
  [6.4, 0],
  [18.2, 1],
  [34.5, 2],
  [45.0, 3],
  [59.5, 4],
  [71.2, 5],
  [86.5, 6],
  [96.8, 7],
];

// Resolve a flight keyframe point spec into world space at exact key time t:
//   ['W', x, y, z]         world space
//   [w, x, y, z]           wedge-local (shifted by offsetAt(t))
//   ['G', g, r, y, side]   gap midline clockwise of wedge g
function resolvePoint(spec, t) {
  if (spec[0] === 'W') return [spec[1], spec[2], spec[3]];
  if (spec[0] === 'G') {
    const [, g, r, y, side = 0] = spec;
    const b = ((g + 0.5) * Math.PI) / 4;
    const ux = Math.sin(b),
      uz = -Math.cos(b);
    const vx = Math.cos(b),
      vz = Math.sin(b);
    return [ux * r + vx * side, y, uz * r + vz * side];
  }
  const v = global(spec[0], spec[1], spec[2], spec[3], t);
  return [v.x, v.y, v.z];
}

// Build ~105 continuous FPV drone beats across the 120 s tour of all 8 US cities,
// 4 diagonal subterranean gap dives (Miami cavern, Vegas neon vault, SF cable wheels, NYC subway),
// dusk-to-neon-night transition into Las Vegas, and a molten core plunge finale.
function buildKeys() {
  const f0 = cavityFrame(0);
  const f2 = cavityFrame(2);
  const f4 = cavityFrame(4);
  const f6 = cavityFrame(6);
  const cav = (w, f, u, v, d) => [w, ...f.pt(u, v, d)];

  return [
    // ---- Grand Opening (0.0 .. 6.2 s): Cloud-sea overview diving into New York Harbor ----
    [0.0, ['W', 3350, 4550, 6880], ['W', 0, -140, 0], 40],
    [1.6, ['W', 2380, 3380, 4720], ['W', 0, -90, -520], 43],
    [3.3, ['W', 1240, 1980, 2320], ['W', 0, 20, -1480], 47],
    [4.9, ['W', 380, 740, 420], [0, 1400, 90, -80], 52],

    // ---- City 0: New York (6.2 .. 17.5 s) ----
    [6.2, [0, 540, 150, -195], [0, 845, 58, -64], 54],
    [7.4, [0, 760, 76, -225], [0, 1050, 72, -64], 56],
    [8.6, [0, 1040, 92, -280], [0, 1800, 210, -72], 56],
    [9.9, [0, 1420, 175, -520], [0, 1920, 260, -72], 55],
    [11.1, [0, 1820, 340, -560], [0, 2240, 280, -72], 54],
    [12.4, [0, 2240, 485, -480], [0, 2320, 260, -110], 53],
    [13.6, [0, 2560, 515, -240], [0, 2280, 220, -60], 52],
    [14.8, [0, 2480, 370, 240], [0, 2220, 160, 120], 54],
    [16.0, [0, 2140, 190, 420], [0, 2200, 65, 340], 56],
    [17.2, [0, 1920, 290, 640], [1, 1330, 55, -72], 55],

    // ---- City 1: Chicago (18.4 .. 27.3 s) ----
    [18.4, [1, 1080, 175, -360], [1, 1480, 80, -72], 55],
    [19.6, [1, 1140, 88, -190], [1, 1520, 95, -50], 56],
    [20.8, [1, 1480, 130, -290], [1, 2120, 210, -20], 55],
    [22.1, [1, 1840, 290, -390], [1, 2240, 260, -40], 54],
    [23.4, [1, 2180, 495, -330], [1, 2260, 250, 10], 53],
    [24.7, [1, 2480, 565, -90], [1, 2240, 220, 40], 52],
    [26.0, [1, 2460, 390, 290], [1, 2240, 140, 90], 55],
    [27.3, [1, 2440, 300, 680], [1, 2320, 120, 240], 55],

    // ---- Diagonal Gap Dive #1: Gap 1 -> Miami Limestone Cavern (28.6 .. 34.2 s) ----
    [28.6, cav(2, f2, -20, 295, -20), cav(2, f2, 0, -10, 10), 58],
    [29.8, cav(2, f2, -24, 70, -20), cav(2, f2, 0, -1, 14), 60],
    [30.9, cav(2, f2, -14, 1, -19), cav(2, f2, 0, -1, 16), 62],
    [32.0, cav(2, f2, 20, -2, -19), cav(2, f2, 0, -1, 16), 62],
    [33.1, cav(2, f2, 125, 95, -20), [2, 1600, 40, -150], 58],
    [34.2, cav(2, f2, 250, 275, -20), [2, 1450, 30, -80], 55],

    // ---- City 2: Miami (35.4 .. 43.2 s) ----
    [35.4, [2, 1180, 140, -420], [2, 890, 22, -94], 55],
    [36.6, [2, 920, 72, -240], [2, 1420, 40, -70], 57],
    [37.9, [2, 1180, 64, 110], [2, 1480, 32, -80], 57],
    [39.2, [2, 1680, 115, 220], [2, 2220, 145, -50], 55],
    [40.5, [2, 1980, 185, 240], [2, 2280, 165, -72], 54],
    [41.8, [2, 2260, 365, 260], [2, 2280, 155, -72], 53],
    [43.2, [2, 2420, 320, 640], [3, 1850, 45, 120], 54],

    // ---- City 3: New Orleans (44.6 .. 52.7 s) ----
    [44.6, [3, 1520, 175, -360], [3, 2180, 45, 40], 55],
    [45.9, [3, 1680, 90, 290], [3, 2280, 48, -30], 56],
    [47.2, [3, 2060, 72, 340], [3, 2280, 48, -60], 56],
    [48.6, [3, 2240, 105, 160], [3, 2320, 42, -55], 55],
    [50.0, [3, 2500, 165, 140], [3, 2600, 48, -180], 54],
    [51.4, [3, 2680, 245, 360], [3, 2420, 50, -60], 54],
    [52.7, [3, 2520, 290, 680], [4, 2280, 70, -40], 55],

    // ---- Diagonal Gap Dive #2: Gap 3 -> Las Vegas Neon Vault (53.8 .. 59.4 s, Dusk -> Night) ----
    [53.8, cav(4, f4, -20, 295, -21), cav(4, f4, 0, -10, 10), 58],
    [55.0, cav(4, f4, -24, 70, -21), cav(4, f4, 0, -1, 14), 60],
    [56.1, cav(4, f4, -14, 1, -19), cav(4, f4, 0, -1, 16), 62],
    [57.2, cav(4, f4, 20, -2, -19), cav(4, f4, 0, -1, 16), 62],
    [58.3, cav(4, f4, 125, 105, -21), [4, 2280, 65, -40], 58],
    [59.4, cav(4, f4, 250, 295, -21), [4, 2280, 65, -30], 55],

    // ---- City 4: Las Vegas AT NIGHT (60.6 .. 69.5 s) ----
    [60.6, [4, 1580, 210, -340], [4, 2240, 75, -20], 54],
    [61.8, [4, 1560, 155, -70], [4, 2180, 82, 0], 55],
    [63.1, [4, 1940, 150, -8], [4, 2280, 68, -45], 56],
    [64.3, [4, 2160, 132, 4], [4, 2280, 58, -72], 56],
    [65.6, [4, 2320, 142, 190], [4, 2280, 48, -32], 55],
    [66.9, [4, 2500, 195, 290], [4, 2560, 95, -15], 54],
    [68.2, [4, 2660, 265, 360], [4, 2420, 85, 0], 53],
    [69.5, [4, 2480, 340, 680], [5, 1650, 50, -80], 54],

    // ---- City 5: Los Angeles AT NIGHT (70.8 .. 79.8 s) ----
    [70.8, [5, 1140, 190, -340], [5, 1480, 45, -72], 55],
    [72.0, [5, 1280, 96, -190], [5, 1580, 42, -50], 56],
    [73.3, [5, 1840, 125, -240], [5, 2440, 70, -180], 56],
    [74.6, [5, 2380, 175, -270], [5, 2920, 118, -440], 54],
    [75.9, [5, 2660, 210, -310], [5, 2920, 115, -430], 52],
    [77.2, [5, 2580, 295, 120], [5, 2360, 145, 504], 53],
    [78.5, [5, 2380, 385, 320], [5, 2400, 140, 504], 53],
    [79.8, [5, 2500, 340, 720], [5, 2340, 130, 480], 55],

    // ---- Diagonal Gap Dive #3: Gap 5 -> San Francisco Cable Car Powerhouse (80.9 .. 86.5 s) ----
    [80.9, cav(6, f6, -20, 295, -20), cav(6, f6, 0, -10, 10), 58],
    [82.1, cav(6, f6, -24, 70, -20), cav(6, f6, 0, -1, 14), 60],
    [83.2, cav(6, f6, -14, 1, -19), cav(6, f6, 0, -1, 16), 62],
    [84.3, cav(6, f6, 20, -2, -19), cav(6, f6, 0, -1, 16), 62],
    [85.4, cav(6, f6, 125, 120, -20), [6, 2200, 130, -100], 58],
    [86.5, cav(6, f6, 250, 315, -20), [6, 2240, 160, -40], 55],

    // ---- City 6: San Francisco AT NIGHT (87.7 .. 95.3 s) ----
    [87.7, [6, 2320, 275, -480], [6, 2220, 175, -40], 54],
    [88.9, [6, 1740, 210, -290], [6, 2160, 175, 0], 55],
    [90.2, [6, 1240, 125, -40], [6, 870, 30, 80], 56],
    [91.4, [6, 1060, 105, 220], [6, 2180, 170, 20], 55],
    [92.7, [6, 1760, 195, 380], [6, 2680, 110, 360], 54],
    [94.0, [6, 2340, 250, 410], [6, 2680, 120, 350], 53],
    [95.3, [6, 2760, 325, 620], [6, 2480, 130, 220], 54],

    // ---- City 7: Seattle AT NIGHT (96.6 .. 104.7 s) ----
    [96.6, [7, 1360, 225, -340], [7, 1860, 105, -72], 55],
    [97.9, [7, 1240, 105, -140], [7, 1820, 110, -72], 56],
    [99.2, [7, 1520, 155, 190], [7, 2180, 145, -72], 55],
    [100.6, [7, 1940, 215, 360], [7, 2280, 155, -110], 54],
    [101.9, [7, 2280, 235, 290], [7, 2380, 170, -240], 52],
    [103.3, [7, 2560, 260, 340], [7, 2860, 255, -780], 53],
    [104.7, [7, 2560, 295, 680], [7, 2320, 140, -60], 55],

    // ---- Diagonal Gap Dive #4 (Gap 7 -> NYC Grand Central Subway) + Core Plunge + Overview Finale (106.0 .. 120.0 s) ----
    [106.0, cav(0, f0, -20, 285, -21), cav(0, f0, 0, -10, 10), 58],
    [107.2, cav(0, f0, -24, 65, -21), cav(0, f0, 0, -1, 14), 60],
    [108.3, cav(0, f0, -14, 1, -19), cav(0, f0, 0, -1, 16), 62],
    [109.4, cav(0, f0, 20, -2, -19), cav(0, f0, 0, -1, 16), 62],
    [110.8, ['G', 7, 1980, -76, 12], ['W', 0, -280, 0], 62],
    [112.1, ['G', 7, 1220, -126, 4], ['W', 0, -315, 0], 62],
    [113.4, ['G', 7, 500, -168, 0], ['W', 0, -330, 0], 64],
    [114.4, ['W', -48, -170, -76], ['W', 0, -330, 0], 68],
    [115.2, ['W', 62, 120, -32], ['W', 0, -310, 0], 60],
    [116.2, ['W', 360, 820, 480], ['W', 0, -270, 0], 52],
    [117.6, ['W', 1420, 2240, 2680], ['W', 0, -210, 0], 46],
    [119.0, ['W', 2620, 3720, 5260], ['W', 0, -165, 0], 42],
    [120.0, ['W', 3350, 4550, 6880], ['W', 0, -140, 0], 40],
  ];
}

const AIM_SIGMA = 0.42;
const AIM_STEP = 0.12;
const FLIGHT_DURATION = 120;
const MAX_BANK_RAD = (9 * Math.PI) / 180;

export class Flight {
  constructor() {
    this.keys = buildKeys();
    const ts = this.keys.map((k) => k[0]);
    this.pos = new SmoothPath(
      ts,
      this.keys.map((k) => resolvePoint(k[1], k[0])),
      0.48,
    );
    this.look = new SmoothPath(
      ts,
      this.keys.map((k) => resolvePoint(k[2], k[0])),
      0.56,
    );
    this.fov = new SmoothPath(
      ts,
      this.keys.map((k) => [k[3]]),
      0.65,
    );
    this.p = [0, 0, 0];
    this.l = [0, 0, 0];
    this.f = [0];
    this.a = [0, 0, 0];
    this.b = [0, 0, 0];
  }

  // Double-Gaussian unwrapped yaw & pitch smoothing eliminates whip pans across all turns.
  aim(u) {
    let yaw = 0,
      pitch = 0,
      total = 0,
      last = null;
    for (let k = -7; k <= 7; k++) {
      const s = u + k * AIM_STEP;
      this.pos.at(s, this.a);
      this.look.at(s, this.b);
      const dx = this.b[0] - this.a[0],
        dy = this.b[1] - this.a[1],
        dz = this.b[2] - this.a[2];
      let h = Math.atan2(dx, dz);
      if (last !== null) h = last + Math.atan2(Math.sin(h - last), Math.cos(h - last));
      last = h;
      const w = Math.exp(-0.5 * ((k * AIM_STEP) / AIM_SIGMA) ** 2);
      yaw += w * h;
      pitch += w * Math.atan2(dy, Math.hypot(dx, dz));
      total += w;
    }
    return [yaw / total, pitch / total];
  }

  // Continuous, seek-safe, deterministic drone pose with natural lateral-acceleration roll banking.
  pose(t, cam) {
    const u = clamp(t, 0, FLIGHT_DURATION);
    const [yaw, pitch] = this.aim(u);
    this.pos.at(u, this.p);
    this.look.at(u, this.l);
    cam.position.set(this.p[0], this.p[1], this.p[2]);
    cam.up.set(0, 1, 0);
    const flat = Math.cos(pitch);
    cam.lookAt(this.p[0] + Math.sin(yaw) * flat, this.p[1] + Math.sin(pitch), this.p[2] + Math.cos(yaw) * flat);

    // Aerodynamic roll banking into lateral turns (up to 9 deg).
    const dx = this.l[0] - this.p[0],
      dz = this.l[2] - this.p[2];
    const len = Math.hypot(dx, dz) || 1;
    const rx = -dz / len,
      rz = dx / len;
    const h = 0.4;
    this.pos.at(u - h, this.a);
    this.pos.at(u + h, this.b);
    const lateral = ((this.a[0] + this.b[0] - 2 * this.p[0]) * rx + (this.a[2] + this.b[2] - 2 * this.p[2]) * rz) / (h * h);
    cam.rotateZ(-Math.tanh(lateral / 220) * MAX_BANK_RAD);

    cam.fov = this.fov.at(u, this.f)[0];
    cam.updateProjectionMatrix();
  }
}
