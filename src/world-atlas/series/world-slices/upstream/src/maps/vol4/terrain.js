import { smooth as S, lerp as mix, noise2 as N, fbm, ridged } from '../../lib/math.js';
import { sites, segments, along, height, dist, bounds } from './survey.js';
const { sin, cos, abs, max, min, hypot, exp } = Math;
export const thames = (x) => 67 + 11 * sin((x - 1200) / 134) + 16 * sin((x - 1000) / 245);
export const chao = (x) => 77 + 16 * sin(x / 103);
export const fjord = (x) => 127 + 34 * sin(x * 0.008) + S(1600, 2080, x) * 72;
export const lake = (x) => 57 + 18 * sin(x * 0.012) - S(1550, 2070, x) * 102;
export function palm(x, z) {
  const dx = x - 1850,
    q = z - 368,
    r = hypot(dx, q),
    a = Math.atan2(dx, q);
  let d = min(max(abs(dx) - 18, abs(z - 301) - 166), max(abs(r - 233) - 11, abs(a) - 2.46));
  for (let j = 0; j < 8; j++) {
    const u = abs(dx),
      w = 193 - abs(j - 3) * 12;
    d = min(
      d,
      max(abs(z - (224 + j * 42 + u * 0.29 - u * u * 0.00115)) - 9, u - w * S(0, 1, 1 - abs(j - 3.4) * 0.088)),
    );
  }
  return d;
}
export function rice(x, z) {
  const v =
    9 +
    (x - 1140) * (0.074 - 0.039 * S(5, 151, z) * S(1460, 1320, x)) -
    0.036 * z +
    1.35 * sin(x * 0.02 + z * 0.011) +
    1.15 * sin(z * 0.032) +
    0.46 * sin(x * 0.052 - z * 0.037);
  return v;
}
export function land(i, x, z, o) {
  const m = o.m;
  m.fill(0);
  const n = N(x * 0.011, z * 0.011),
    f = fbm(x * 0.006, z * 0.006, 4),
    b = N(x * 0.056, z * 0.056),
    a = abs(z);
  const edge = S(800, 570, x) + S(1890, 2150, x) + S(224, 438, a);
  let h = 7 + edge * (19 + 24 * f + 6 * b),
    water = 1e4,
    urban = 0,
    rock = 0,
    sand = 0,
    snow = 0;
  const town = (X, Z, w, d) => S(1.15, 0.91, Math.max(abs(x - X) / w, abs(z - Z) / d) + n * 0.045);
  if (i === 0) {
    urban = town(1380, -22, 522, 319);
    h = 6.8 + edge * (22 + 21 * f) + S(900, 510, x) * (20 + 22 * n);
    water = abs(z - thames(x)) - 45;
    rock = 0.05;
  }
  if (i === 1) {
    const rise = S(1360, 1700, x);
    h = 11 + rise * (86 + S(65, 300, a) * (62 + 72 * f)) + edge * (16 + 24 * f);
    urban = town(1135, -31, 310, 286) + town(1850, 0, 170, 183);
    const rav = abs(x - 1740 - 15 * sin(z * 0.022) * S(15, 80, a) - n * 24 * S(20, 85, a));
    h -= S(62, 32, rav) * (108 + 9 * b);
    rock = S(83, 48, rav);
    water = min(380 + 44 * sin(x * 0.008) - z, 2185 - x);
  }
  if (i === 2) {
    urban = town(1220, -28, 388, 235);
    const u = x + 0.55 * z + 33 * sin(z * 0.013) + 17 * n;
    const dune = Math.pow(0.5 + 0.5 * sin(u * 0.046 + 1.7 * sin(u * 0.017)), 1.8);
    h = 11 + S(1, 0.03, urban) * (6 + 26 * dune + 17 * f + 2 * b) + 48 * S(148, 28, hypot(x - 1770, z + 105));
    sand = 1;
    const pond = hypot((x - 1890) * 0.7, z - 166);
    water = pond - 39;
    h = mix(h, 6, S(128, 47, pond));
  }
  if (i === 3) {
    const t = z - fjord(x),
      south = t > 0,
      bank = south ? 153 + 36 * sin(x * 0.013) : 101 + 18 * sin(x * 0.011);
    water = abs(t) - bank + 9 * n;
    if (!south && x > 810 && x < 1830)
      water = mix(water, 18 - z + 5 * sin(x * 0.025), S(810, 920, x) * S(1830, 1790, x));
    const k = S(48, 374, water),
      peak = ridged(x * 0.0029, z * 0.0032, 2);
    h = 5.4 + k * (south ? 230 : 165) + k * (107 * peak + 48 * f + 4 * b) + S(500, 245, x) * 100;
    if (south) h += S(8, 75, water) * 92;
    urban = town(1130, -74, 257, 89);
    h = mix(h, 5.6, urban * 0.97);
    rock = S(80, 255, h);
    snow = S(315, 396, h + 28 * b);
  }
  if (i === 4) {
    urban = town(1370, -72, 545, 279);
    sand = 1;
    h = 7.5 + (1 - urban) * (14 + 27 * (0.5 + 0.5 * sin(x * 0.037 + 3 * n + z * 0.018)) ** 2 + 11 * f);
    water = min(153 + 14 * sin(x * 0.018) - z, hypot((x - 1610) * 0.53, z + 56) - 34);
    if (z > 135 && x > 1580) {
      water = max(water, -palm(x, z));
      h = 4.1;
    }
    if (z > 145 && x < 1480) {
      water = max(water, 61 - hypot(x - 1350, z - 291), min(9 - abs(x - 1350), 303 - z));
      h = 4;
    }
  }
  if (i === 5) {
    urban = town(1250, -62, 448, 261);
    h = 7 + edge * (15 + 23 * f);
    water = min(abs(z - chao(x)) - 43, 1810 - x + 23 * n, 347 - z + 36 * n);
    if (x > 727 && x < 1010) water = min(water, abs(z + 146 + 6 * sin(x * 0.04)) - 12, abs(x - 792) - 11);
    if (x > 1800 || z > 345)
      for (let [X, Z, R, H] of [
        [1920, 123, 71, 151],
        [2040, 231, 54, 194],
        [1980, -208, 85, 153],
        [1580, 494, 67, 163],
        [1780, 418, 42, 108],
        [2110, 18, 30, 79],
      ]) {
        const d = hypot(x - X, (z - Z) * 0.82) + 9 * n + 2 * b;
        if (d < R + 12) {
          water = max(water, R - d);
          h = 4 + H * S(R + 1, R * 0.62, d) * (1 + 0.14 * n + 0.045 * b);
          rock = 0.53;
        }
      }
  }
  if (i === 6) {
    const r = hypot(x - 1910, (z + 396) * 1.15);
    h = 15 + S(1050, 1790, x) * 81 + 14 * f + edge * 11;
    h += S(346, 22, r) * 287 - 71 * S(68, 18, r) + S(285, 54, r) * (20 * n + 7 * b);
    rock = S(176, 320, h);
    urban = town(962, -70, 144, 123);
    const field = rice(x, z);
    if (x > 1030 && x < 1690 && z > 6 && z < 265) {
      const w = S(1030, 1140, x) * S(1690, 1570, x) * S(6, 45, z) * S(265, 202, z);
      h = mix(h, 9 + Math.floor(field) * 1.48, w);
      m[0] = w;
    }
    water = 236 + 25 * sin(x * 0.014) - z;
    water = max(water, 35 - hypot(x - 1350, z - 299));
    if (x > 1550 && z < -40) {
      const d = hypot((x - 1770) * 0.72, z + 135) - 73;
      h = mix(h, 89 + min(8, d * 0.45), S(35, 1, d));
    }
  }
  if (i === 7) {
    water = lake(x) - z;
    urban = town(1110, -65, 225, 102);
    const k = S(96, 446, water),
      ridge = ridged(x * 0.003, z * 0.0038, 3);
    h =
      7 +
      S(1340, 1740, x) * S(4, 65, water) * 33 +
      S(62, 214, water) * 16 +
      k * (106 + 141 * ridge + 42 * f + 4 * b) * (1 - 0.64 * S(1640, 1240, x));
    if (z > 210) {
      const other = z - 409 + 64 * sin(x * 0.004) + 24 * n;
      water = max(water, other);
      h = 6 + S(0, 198, other) * (224 + 152 * ridge + 41 * f + 5 * b);
    }
    if (x < 780) h += S(780, 314, x) * (64 + 66 * f);
    rock = S(101, 245, h);
    snow = S(226, 345, h + 33 * b);
  }
  if (water < 8) h = mix(h, max(-19, water * 0.77), S(8, -2, water));
  for (const p of sites[i]) {
    if (p[0] === 'ronda' || p[0] === 'tower') continue;
    const d = bounds(p, x, z);
    if (d > 18) continue;
    h = mix(h, p[5] - 0.23, S(18, 0, d));
    urban = max(urban, S(8, 0, d));
  }
  const shoulder = i === 6 || i === 7 ? 34 : 16;
  let best = shoulder,
    road = null;
  for (const s of segments[i]) {
    if (x < min(s.x, s.X) - 39 || x > max(s.x, s.X) + 39 || z < min(s.z, s.Z) - 39 || z > max(s.z, s.Z) + 39)
      continue;
    const d = dist(s, x, z) - s.r;
    if (d < best) {
      best = d;
      road = s;
    }
  }
  if ((i === 0 && x > 988 && x < 1216 && abs(z - 10) < 5) || (i === 5 && x > 1430 && x < 1638 && abs(z - 10) < 5))
    h = 7.48;
  if (road && water > 1 && !(i === 1 && abs(x - 1740) < 60)) {
    const y = height(road, along(road, x, z));
    h = mix(h, y - 0.63, S(shoulder, 1, best));
    urban = max(urban, S(5, 0, best));
  }
  const paving = Math.min(1, urban) * S(1, 6, water) * S(0.77, 0.26, rock);
  m.fill(0);
  m[0] = 1;
  const paint = (ch, t) => {
    for (let j = 0; j < 8; j++) m[j] *= 1 - t;
    m[ch] += t;
  };
  paint(1, S(0.15, 0.72, n) * 0.63);
  paint(4, sand || S(9, 1, water) * 0.87);
  paint(5, paving * 0.96);
  paint(2, rock);
  paint(6, snow);
  o.h = h;
  o.g = (1 - paving) * (1 - rock) * (1 - sand) * S(1, 6, water) * 0.71;
}
export const TERRAINS = sites.map((_, i) => (x, z, o) => land(i, x, z, o));
