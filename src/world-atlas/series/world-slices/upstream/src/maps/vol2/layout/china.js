// China: Guilin multi-lobed karst limestone towers, Great Wall ridge, Li River & gravel shoals,
// Jiangnan water town & canal, Longji Dragon's Backbone 12-tier rice terraces, bamboo grove.
import { sat, clamp, smooth, lerp, noise2, fbm, ridged, Line, ellSD, boxSD } from '../../../lib/math.js';
import { paint, flatten, carveRiver, halfWidth } from '../../../layout/common.js';

// 0 grass, 1 forest, 2 karstRock, 3 mud, 4 soil, 5 flagstone, 6 gravel, 7 asphalt
export const CN = { grass: 0, forest: 1, rock: 2, mud: 3, soil: 4, stone: 5, gravel: 6, road: 7 };

// Hero Guilin karst towers with eccentric secondary lobes & shoulder turrets
export const KARST = [
  { x: 1860, z: -260, rx: 145, rz: 130, H: 262, seed: 1, lobes: [[58, -32, 0.56, 0.72], [-52, 42, 0.48, 0.62]] },
  { x: 1960, z: 95, rx: 160, rz: 140, H: 282, seed: 2, lobes: [[-64, -48, 0.54, 0.70], [46, 56, 0.50, 0.65]] },
  { x: 1680, z: -430, rx: 120, rz: 110, H: 218, seed: 3, lobes: [[48, 28, 0.52, 0.68], [-44, -26, 0.44, 0.58]] },
  { x: 1640, z: 340, rx: 135, rz: 120, H: 232, seed: 4, lobes: [[-54, 34, 0.55, 0.72], [44, -36, 0.46, 0.60]] },
  { x: 1990, z: -480, rx: 130, rz: 115, H: 228, seed: 5, lobes: [[-48, 40, 0.52, 0.68]] },
  { x: 1790, z: 480, rx: 125, rz: 110, H: 212, seed: 6, lobes: [[52, -30, 0.50, 0.66]] },
  { x: 1480, z: -290, rx: 105, rz: 95, H: 174, seed: 7, lobes: [[-42, -28, 0.52, 0.68], [38, 26, 0.42, 0.55]] },
  { x: 1520, z: 165, rx: 100, rz: 92, H: 164, seed: 8, lobes: [[42, 32, 0.50, 0.66]] },
  { x: 1340, z: 420, rx: 110, rz: 95, H: 156, seed: 9, lobes: [[-44, -28, 0.48, 0.64]] },
  { x: 1740, z: -30, rx: 105, rz: 92, H: 202, seed: 10, lobes: [[40, -34, 0.50, 0.68], [-38, 30, 0.45, 0.58]] },
];

// Smaller satellite spires, needle peaks & Li River gorge crags flanking hero towers
export const KARST_SATELLITES = [
  { x: 1765, z: -345, rx: 58, rz: 52, H: 128, seed: 11 },
  { x: 1925, z: -95, rx: 64, rz: 56, H: 142, seed: 12 },
  { x: 1845, z: 225, rx: 68, rz: 60, H: 152, seed: 13 },
  { x: 1575, z: -385, rx: 54, rz: 50, H: 118, seed: 14 },
  { x: 1615, z: -235, rx: 52, rz: 46, H: 114, seed: 15 }, // north gorge sentinel
  { x: 1845, z: -72, rx: 56, rz: 50, H: 132, seed: 16 },  // south gorge crag
  { x: 2065, z: -295, rx: 72, rz: 64, H: 168, seed: 17 },
  { x: 2075, z: -45, rx: 68, rz: 62, H: 158, seed: 18 },
  { x: 1410, z: -380, rx: 62, rz: 54, H: 112, seed: 19 },
  { x: 1455, z: 295, rx: 60, rz: 55, H: 116, seed: 20 },
  { x: 1245, z: 275, rx: 64, rz: 58, H: 102, seed: 21 },
  { x: 1720, z: 210, rx: 56, rz: 50, H: 126, seed: 22 },
  { x: 1955, z: 325, rx: 74, rz: 66, H: 164, seed: 23 },
  { x: 2125, z: -365, rx: 66, rz: 58, H: 148, seed: 24 },
];

export const WALL_RIDGE = new Line([
  [1240, -490], [1360, -340], [1480, -180], [1565, -20], [1605, 160], [1690, 320], [1810, 490], [1920, 640],
], { step: 6, reach: 160 });

export const LI_RIVER = new Line([
  [440, 40, 6.2, 34], [640, 120, 5.4, 42], [860, 145, 4.6, 52], [1080, 65, 4.0, 64],
  [1280, -75, 3.5, 72], [1510, -165, 3.0, 78], [1740, -135, 2.5, 86], [1980, -155, 2.0, 96], [2200, -190, 1.8, 110],
]);

export const TOWN = { x0: 940, x1: 1230, z0: -200, z1: 20 };
export const CANAL = new Line([
  [920, -90, 4.2, 12], [1040, -86, 4.1, 13], [1160, -82, 4.0, 13], [1265, -75, 3.6, 15],
]);
export const TOWN_ROAD = new Line([
  [760, -180], [880, -165], [960, -135], [1080, -130], [1200, -125], [1260, -185], [1350, -280],
], { step: 4, reach: 30 });
export const TERRACE = { x: 640, z: -135, rx: 185, rz: 155, level0: 10, tiers: 12, stepH: 2.35 };
export const PAVILION = { x: 1410, z: 80 };
export const BAMBOO = { x: 860, z: -260, r: 85 };

// Inner-bend gravel shoals along the Li River: [arcStart, arcEnd, side (+1/-1)]
const SHOALS = [
  [360, 560, -1],
  [790, 990, 1],
  [1040, 1260, 1],
  [1340, 1540, -1],
];

// Smooth max for blending eccentric multi-lobed limestone towers
function smax(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

function karstLobe(x, z, cx, cz, rx, rz, H, seed) {
  const dx = (x - cx) / rx, dz = (z - cz) / rz;
  const d2 = dx * dx + dz * dz;
  if (d2 > 1.85) return 0;
  const d = Math.sqrt(d2);
  const a = Math.atan2(dz, dx);
  // vertical limestone flutes + multi-frequency rock ribs
  const flute = 1
    + 0.13 * noise2(Math.cos(a) * 2.5 + seed * 7.1, Math.sin(a) * 2.5 - seed * 2.9)
    + 0.055 * Math.sin(a * (5 + (seed % 4)) + seed * 1.7)
    + 0.025 * Math.sin(a * 11 - seed * 2.3)
    + 0.055 * ridged(dx * 3.1 + seed, dz * 3.1, 2);
  const u = sat(d * flute);
  // steep Guilin limestone tower silhouette with rounded sugarloaf crown
  const body = Math.pow(1 - u, 0.42) * smooth(1.0, 0.05, u);
  const raw = H * body;
  // stepped horizontal limestone bedding ledges (strata shelves)
  const strata = Math.sin(raw * 0.14 + noise2(x * 0.018 + seed, z * 0.018) * 1.6) * 2.4
    * smooth(0.94, 0.22, u) * smooth(14, 52, raw);
  const crag = ridged(x * 0.03 + seed, z * 0.03 - seed, 3) * 13 * smooth(0.95, 0.22, u);
  return Math.max(0, raw + strata + crag);
}

function karstPeak(x, z, k) {
  if (Math.abs(x - k.x) > k.rx * 1.85 || Math.abs(z - k.z) > k.rz * 1.85) return 0;
  let h = karstLobe(x, z, k.x, k.z, k.rx, k.rz, k.H, k.seed);
  if (k.lobes) {
    for (let i = 0; i < k.lobes.length; i++) {
      const [ox, oz, rf, hf] = k.lobes[i];
      const lh = karstLobe(x, z, k.x + ox, k.z + oz, k.rx * rf, k.rz * rf, k.H * hf, k.seed * 13 + i + 1);
      if (lh > 0) h = h > 0 ? smax(h, lh, 18) : lh;
    }
  }
  return h;
}

// Normalized [0..1] contour value for Longji Dragon's Backbone 12-tier terraces
export function terraceContour(x, z) {
  const rad = Math.hypot((x - TERRACE.x) / TERRACE.rx, (z - TERRACE.z) / TERRACE.rz);
  // organic curved ridge ribs wrapping around the hillside
  const warp = noise2(x * 0.0105, z * 0.0105) * 0.068 + noise2(x * 0.024 + 5, z * 0.024 - 3) * 0.022;
  return sat((1 - sat(rad)) * 1.06 + warp);
}

export function chinaTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[CN.grass] = 1;
  o.g = 0.92;
  let h = 6.5 + fbm(x * 0.0055, z * 0.0055, 4) * 3.8 + noise2(x * 0.035, z * 0.035) * 0.4;

  // inner misty foothills near core tip
  const inner = smooth(470, 260, x);
  if (inner > 0) {
    h += inner * (ridged(x * 0.009, z * 0.009, 4) * 62 * smooth(24, 140, x) + 8);
    paint(o, CN.forest, inner * 0.85);
    o.g *= 1 - inner * 0.35;
  }

  // Great Wall spine ridge with crisp mountain passes, saddles & crests
  const wr = WALL_RIDGE.near(x, z);
  if (wr.d < 130) {
    const t = smooth(130, 0, wr.d);
    const crown = smooth(14, 4, wr.d);
    const spine = 54 + 21 * Math.sin(wr.s * 0.0068) + 8.5 * Math.cos(wr.s * 0.0135)
      + ridged(x * 0.013, z * 0.013, 3) * 14 * (1 - crown * 0.45);
    h = Math.max(h, 6.5 + spine * Math.pow(t, 1.28));
    if (wr.d < 42) paint(o, CN.rock, smooth(42, 10, wr.d) * 0.72);
  }

  // Hilltop Pavilion limestone knoll overlooking Li River
  const pd = Math.hypot(x - PAVILION.x, z - PAVILION.z);
  if (pd < 58) {
    const knoll = 20.5 * smooth(58, 10, pd) + noise2(x * 0.04, z * 0.04) * 1.4 * smooth(9, 24, pd);
    h = Math.max(h, 6.8 + knoll);
    if (pd < 11) {
      h = lerp(h, 27.2, smooth(11, 7.5, pd));
      paint(o, CN.stone, smooth(10.5, 7, pd) * 0.85);
    } else if (pd < 44) {
      paint(o, CN.forest, smooth(44, 18, pd) * 0.55);
      paint(o, CN.rock, smooth(30, 12, pd) * 0.35);
    }
  }

  // Guilin multi-lobed karst towers + satellite spires (strictly clear of Great Wall ridge & pavilion)
  let kh = 0;
  for (let i = 0; i < KARST.length; i++) {
    const p = karstPeak(x, z, KARST[i]);
    if (p > 0) kh = kh > 0 ? smax(kh, p, 14) : p;
  }
  for (let i = 0; i < KARST_SATELLITES.length; i++) {
    const k = KARST_SATELLITES[i];
    if (Math.abs(x - k.x) > k.rx * 1.5 || Math.abs(z - k.z) > k.rz * 1.5) continue;
    const p = karstLobe(x, z, k.x, k.z, k.rx, k.rz, k.H, k.seed);
    if (p > 0) kh = kh > 0 ? smax(kh, p, 12) : p;
  }
  // Keep WALL_RIDGE completely clear of vertical karst spires so the Great Wall snakes smoothly over passes
  kh *= smooth(28, 86, wr.d);
  // Keep Pavilion knoll and Li River center channel clear (creating dramatic gorge walls & notches)
  kh *= smooth(22, 62, pd);
  const lrPre = LI_RIVER.near(x, z);
  if (lrPre.d < lrPre.w * 0.9 + 42) {
    kh *= smooth(lrPre.w * 0.52 + 8, lrPre.w * 0.85 + 42, lrPre.d);
  }
  if (kh > 0.5) {
    h += kh;
    const f = smooth(6, 44, kh);
    // alternating forested strata ledges and sheer exposed pale limestone cliff bands
    const ledge = smooth(-0.2, 0.55, Math.sin(kh * 0.14 + noise2(x * 0.018, z * 0.018) * 1.6));
    paint(o, CN.forest, f * (0.48 + 0.38 * ledge));
    if (kh > 58) paint(o, CN.rock, smooth(58, 155, kh) * (0.82 - 0.32 * ledge));
    o.g *= 1 - f * 0.58;
  }

  // Longji Dragon's Backbone 12-tier stepped curving rice terraces
  const td = ellSD(x, z, TERRACE.x, TERRACE.z, TERRACE.rx, TERRACE.rz);
  if (td < 40) {
    const w = smooth(40, -6, td);
    const rad = Math.hypot((x - TERRACE.x) / TERRACE.rx, (z - TERRACE.z) / TERRACE.rz);
    const c = terraceContour(x, z);
    const N = TERRACE.tiers;
    const stepH = TERRACE.stepH;
    const tierF = clamp(c * N, 0, N);
    const tier = Math.min(N - 1, Math.floor(tierF));
    const frac = tierF - tier;
    // Narrow earthen bund lip at outer rim (frac 0..0.14), dead-flat flooded shelf (0.14..0.78), steep riser (0.78..1.0)
    const bund = 0.24 * Math.sin(sat(frac / 0.14) * Math.PI) * (1 - smooth(0.12, 0.16, frac));
    const riser = smooth(0.78, 0.98, frac) * stepH;
    let stepped = tier * stepH + bund + riser;
    // Hilltop clearing for wooden Miao/Zhuang stilt-village granaries
    const crownW = smooth(0.24, 0.15, rad);
    if (crownW > 0) stepped = lerp(stepped, N * stepH, crownW);

    h = lerp(h, TERRACE.level0 + stepped, w);
    const isBund = w * (1 - smooth(0.10, 0.17, frac));
    const isRiser = w * smooth(0.76, 0.92, frac);
    const wet = w * (1 - isBund) * (1 - isRiser) * (1 - crownW);
    paint(o, CN.mud, wet * 0.92);
    paint(o, CN.grass, (isBund * 0.85 + isRiser * 0.78) * (1 - crownW));
    if (crownW > 0) {
      paint(o, CN.soil, crownW * w * 0.75);
      paint(o, CN.stone, crownW * w * 0.35);
    }
    // Stone retaining path climbing the eastern terrace ridge
    const pathOff = Math.abs((z - TERRACE.z) - Math.sin((x - TERRACE.x) * 0.032) * 14);
    if (x > TERRACE.x + 18 && x < TERRACE.x + TERRACE.rx + 8 && pathOff < 3.4) {
      paint(o, CN.stone, smooth(3.4, 1.4, pathOff) * w * 0.88);
    }
    o.g = lerp(o.g, 0.06, wet);
  }

  // Water town flat stone-paved platform
  const townD = boxSD(x, z, (TOWN.x0 + TOWN.x1) / 2, (TOWN.z0 + TOWN.z1) / 2, (TOWN.x1 - TOWN.x0) / 2, (TOWN.z1 - TOWN.z0) / 2, 18);
  if (townD < 34) {
    const w = smooth(34, 0, townD);
    h = lerp(h, 6.2, w);
    if (townD < 0) {
      paint(o, CN.stone, 0.78 * smooth(0, -10, townD));
      o.g *= 0.16;
    }
  }

  o.h = h;

  // Li River & inner-bend gravel shoals / sandbars
  const lr = carveRiver(o, LI_RIVER, x, z, { depth: 4.5, bank: 11, bankMat: CN.gravel, bedMat: CN.mud, shore: 1.4, ragged: 0.72 });
  if (lr && lr.d < lr.w * 0.75 + 14) {
    const half = lr.w * 0.5;
    for (let i = 0; i < SHOALS.length; i++) {
      const [s0, s1, side] = SHOALS[i];
      if (lr.side === side && lr.s > s0 && lr.s < s1) {
        const along = smooth(s0, s0 + 48, lr.s) * smooth(s1, s1 - 48, lr.s);
        const across = smooth(half * 0.56, half * 0.86, lr.d) * smooth(half + 12, half * 0.94, lr.d);
        const sw = along * across;
        if (sw > 0.01) {
          const barH = lr.y + 0.12 + 0.52 * sw + noise2(x * 0.09, z * 0.09) * 0.12;
          o.h = Math.max(o.h, lerp(o.h, barH, sw));
          paint(o, CN.gravel, sw * 0.92);
          o.g *= 1 - sw * 0.75;
        }
      }
    }
  }

  // Town canal with flush stone quay embankments
  carveRiver(o, CANAL, x, z, { depth: 2.3, bank: 2.6, bankMat: CN.stone, bedMat: CN.mud, shore: 2.1 });

  // Town roads & cobblestone alleys
  const rd = TOWN_ROAD.near(x, z);
  if (rd.d < 6.8) {
    const a = smooth(6.8, 3.0, rd.d);
    paint(o, CN.stone, a * 0.9);
    o.g *= 1 - a;
  }

  // Bamboo grove forest floor & shallow forest stream hollow
  const bd = Math.hypot(x - BAMBOO.x, z - BAMBOO.z);
  if (bd < BAMBOO.r) {
    paint(o, CN.forest, smooth(BAMBOO.r, BAMBOO.r * 0.35, bd) * 0.85);
    // stone footpath cutting through bamboo grove
    const bp = Math.abs((z - BAMBOO.z) - Math.sin((x - BAMBOO.x) * 0.04) * 16);
    if (bp < 2.6) {
      paint(o, CN.stone, smooth(2.6, 1.0, bp) * smooth(BAMBOO.r, BAMBOO.r * 0.6, bd) * 0.75);
    }
  }

  // Gentle lip along wedge boundary
  const hw = halfWidth(x);
  if (hw - Math.abs(z) < 8 && x > 400 && x < 2160) o.g *= 0.7;
}
