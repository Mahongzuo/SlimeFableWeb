// France: Eiffel Tower & Champ de Mars, Trocadéro & Palais de Chaillot, Les Invalides,
// Seine River & bridges, Haussmannian Paris boulevards, Provence lavender, vineyards, château & hilltop village.
import { smooth, lerp, noise2, fbm, ridged, Line, boxSD, ellSD } from '../../../lib/math.js';
import { paint, flatten, carveRiver } from '../../../layout/common.js';

// 0 grass, 1 lavender, 2 vineyard, 3 limestone, 4 soil, 5 cobble, 6 gravel, 7 asphalt
export const FR = { grass: 0, lavender: 1, vine: 2, stone: 3, soil: 4, cobble: 5, gravel: 6, road: 7 };

export const EIFFEL = { x: 1740, z: -20 };
export const CHAMP = { x0: 1380, x1: 1860, z0: -120, z1: 80 };
export const PARIS = { x0: 1020, x1: 1680, z0: -480, z1: 420 };
export const CHATEAU = { x: 640, z: -120 };
export const TROCADERO = { x: 2025, z: -20 };
export const INVALIDES = { x: 1295, z: -20 };
export const VILLAGE = { x: 525, z: 125 };
export const MONTMARTRE = { x: 1830, z: 470 };

export const SEINE = new Line([
  [920, -410, 4.0, 56], [1180, -340, 3.6, 66], [1460, -280, 3.2, 74],
  [1740, -255, 2.8, 82], [1980, -295, 2.4, 92], [2200, -355, 2.2, 102],
]);

export const BOULEVARD_A = new Line([
  [1040, 210], [1260, 195], [1480, 165], [1720, 155], [1960, 185],
], { step: 5, reach: 36 });
export const BOULEVARD_B = new Line([
  [1180, -220], [1190, -40], [1205, 160], [1220, 340],
], { step: 5, reach: 36 });
export const QUAY_ROAD = new Line([
  [1020, -310], [1280, -255], [1560, -205], [1840, -185], [2020, -215],
], { step: 5, reach: 32 });
export const FARM_ROAD = new Line([
  [380, 40], [540, -30], [720, -65], [890, -15], [1040, 140],
], { step: 5, reach: 28 });

// Secondary Parisian avenues & cross-streets for crisp Haussmann block grids
const AVENUE_SOUTH = new Line([
  [1240, 94], [1480, 94], [1740, 94], [1940, 94],
], { step: 6, reach: 24 });
const AVENUE_NORTH = new Line([
  [1240, -132], [1480, -132], [1740, -132], [1920, -132],
], { step: 6, reach: 24 });
const CROSS_STREETS = [
  new Line([[1445, -245], [1455, -125], [1465, 95], [1480, 390]], { step: 8, reach: 22 }),
  new Line([[1740, -215], [1740, -125]], { step: 6, reach: 22 }),
  new Line([[1640, 95], [1645, 395]], { step: 8, reach: 22 }),
];

export function franceTerrain(x, z, o) {
  const m = o.m;
  m.fill(0);
  m[FR.grass] = 1;
  o.g = 0.85;

  // Rolling Provence limestone hills toward inner wedge, flat Paris basin outward
  const parisK = smooth(840, 1020, x);
  const hill = fbm(x * 0.0045, z * 0.0045, 4) * 26 + fbm(x * 0.012, z * 0.012, 3) * 6;
  const ridge = ridged(x * 0.008, z * 0.008, 3) * 7 * smooth(420, 180, x);
  let h = lerp(12 + (hill + ridge) * smooth(80, 340, x), 9.2 + fbm(x * 0.004, z * 0.004, 3) * 1.1, parisK);

  // Subtle limestone outcrops in the inner Provence uplands
  if (x < 420) {
    const ls = smooth(420, 220, x) * smooth(0.35, 0.72, fbm(x * 0.02 + 3, z * 0.02, 3) * 0.5 + 0.5);
    paint(o, FR.stone, ls * 0.65);
    o.g *= 1 - ls * 0.55;
  }

  // Montmartre limestone hill at outer clockwise edge (crowned by Sacré-Cœur)
  const mD = ellSD(x, z, MONTMARTRE.x, MONTMARTRE.z, 210, 180);
  if (mD < 55) {
    const w = smooth(55, -80, mD);
    h += w * (54 + ridged(x * 0.015, z * 0.015, 3) * 7);
    paint(o, FR.grass, w * 0.65);
    // Flat summit terrace for basilica
    const mTop = ellSD(x, z, MONTMARTRE.x, MONTMARTRE.z, 42, 34);
    if (mTop < 18) {
      const wt = smooth(18, -4, mTop);
      h = lerp(h, 64.5, wt);
      paint(o, FR.cobble, wt * 0.88);
      o.g *= 1 - wt;
    }
  }

  // Provence undulating purple lavender fields (x = 300..950, z = -290..55) & terraced green vineyards (z = 42..345)
  if (x > 290 && x < 960) {
    const env = smooth(290, 375, x) * smooth(960, 865, x);
    if (z < 55 && z > -295) {
      const lw = env * smooth(-295, -235, z) * smooth(55, 8, z);
      // Gentle rolling furrow waves
      h += lw * Math.sin(x * 0.06 + z * 0.035) * 0.55;
      paint(o, FR.lavender, lw * 0.94);
      o.g *= 1 - lw * 0.78;
    }
    if (z >= 38 && z < 345) {
      const vw = env * smooth(38, 86, z) * smooth(345, 290, z);
      // Subtle stepped vineyard terracing along the hillside
      const stepT = Math.sin(z * 0.14 + noise2(x * 0.01, z * 0.01) * 2.0);
      h += vw * stepT * 0.65;
      paint(o, FR.vine, vw * 0.90);
      o.g *= 1 - vw * 0.72;
    }
  }

  // Provence Limestone Château plateau & parterre terrace
  const chD = ellSD(x, z, CHATEAU.x, CHATEAU.z, 58, 46);
  if (chD < 26) {
    const w = smooth(26, -4, chD);
    h = lerp(h, 24.0, w);
    paint(o, FR.gravel, w * 0.82);
    o.g *= 1 - w * 0.92;
  }

  // Quaint Provencal hilltop stone village terrace
  const vD = ellSD(x, z, VILLAGE.x, VILLAGE.z, 46, 38);
  if (vD < 28) {
    const w = smooth(28, -4, vD);
    h = lerp(h, 27.5, w);
    paint(o, FR.cobble, w * 0.78);
    o.g *= 1 - w * 0.90;
  }

  // Paris city plateau
  if (parisK > 0.01) {
    h = lerp(h, 9.2, parisK * 0.92 * smooth(-82,8,mD));
    paint(o, FR.cobble, parisK * .84 * smooth(-76,12,mD));
    const park=Math.max(smooth(196,102,Math.hypot(x-1830,z-470)),smooth(400,590,Math.abs(z)),smooth(2060,2170,x));
    paint(o,FR.grass,park*.91);
    // The south stair climbs to the parvis. Keep a shallow bedding trench under the stone.
    if(Math.abs(x-1830)<22&&z>=310&&z<=441){
      const t=Math.max(0,Math.min(1,(z-315)/120));
      h=lerp(h,8.3+55.3*t,smooth(22,6,Math.abs(x-1830)));
    }
    o.g *= 1 - parisK * 0.94;
  }

  // Les Invalides limestone forecourt (inner head of Champ de Mars axis)
  const invD = boxSD(x, z, INVALIDES.x, INVALIDES.z, 54, 52, 8);
  if (invD < 14) {
    const w = smooth(14, -3, invD);
    h = lerp(h, 9.2, w);
    paint(o, FR.gravel, w * 0.86);
    o.g *= 1 - w;
  }

  // Champ de Mars manicured geometric parterre lawns & gravel promenades
  const cpD = boxSD(x, z, (CHAMP.x0 + CHAMP.x1) / 2, (CHAMP.z0 + CHAMP.z1) / 2, (CHAMP.x1 - CHAMP.x0) / 2, (CHAMP.z1 - CHAMP.z0) / 2, 12);
  if (cpD < 14) {
    const w = smooth(14, -4, cpD);
    h = lerp(h, 9.2, w);
    const dz = Math.abs(z - EIFFEL.z);
    // Clean circular/square paved Eiffel esplanade (x = 1662..1828, dz < 78)
    const eifEspl = boxSD(x, z, EIFFEL.x, EIFFEL.z, 76, 74, 14);
    if (eifEspl < 6) {
      const we = smooth(6, -3, eifEspl);
      paint(o, FR.gravel, we * 0.94);
      // Inner cobble plaza right under the tower arches
      const innerPlz = ellSD(x, z, EIFFEL.x, EIFFEL.z, 44, 44);
      if (innerPlz < 4) paint(o, FR.cobble, smooth(4, -3, innerPlz) * 0.85);
      o.g *= 1 - we;
    } else if (x >= 1365 && x <= 1665) {
      // Geometric parterre lawns split by central grand allée (dz < 7) & cross-walks at x=1435, 1520, 1610
      const onCrossWalk = Math.abs(x - 1435) < 11 || Math.abs(x - 1520) < 18 || Math.abs(x - 1615) < 10;
      const inParterre = dz > 8.5 && dz < 33 && !onCrossWalk;
      if (inParterre) {
        paint(o, FR.grass, w * 0.95);
        o.g = lerp(o.g, 0.88, w);
      } else {
        paint(o, FR.gravel, w * 0.92);
        o.g *= 1 - w;
      }
    } else {
      paint(o, FR.gravel, w * 0.88);
      o.g *= 1 - w;
    }
  }

  // Trocadéro & Palais de Chaillot stepped garden terrace (x = 1895..2095, z = -145..105)
  const trD = boxSD(x, z, 1995, EIFFEL.z, 102, 122, 14);
  if (trD < 18) {
    const wt = smooth(18, -4, trD);
    // Step up smoothly from Warsaw Fountain basin (h=9.2) to Palais de Chaillot upper esplanade (h=16.4)
    const terraceRise = smooth(1982, 2012, x);
    const targetH = lerp(9.2, 16.4, terraceRise);
    h = lerp(h, targetH, wt);
    const dz = Math.abs(z - EIFFEL.z);
    if (x < 1986 && dz > 26 && dz < 92) {
      // Sloped green Jardins du Trocadéro flanking Warsaw Fountain
      paint(o, FR.grass, wt * 0.86);
      o.g = lerp(o.g, 0.72, wt);
    } else {
      paint(o, x > 1992 ? FR.cobble : FR.gravel, wt * 0.92);
      o.g *= 1 - wt;
    }
  }

  o.h = h;

  // Seine River with crisp masonry quay banks
  carveRiver(o, SEINE, x, z, { depth: 4.8, bank: 5.2, bankMat: FR.cobble, bedMat: FR.soil, shore: 2.3 });

  // Main boulevards, avenues, cross-streets & Provence farm lane
  const roads = [
    [BOULEVARD_A, 9.0, FR.road],
    [BOULEVARD_B, 8.2, FR.road],
    [QUAY_ROAD, 7.5, FR.road],
    [AVENUE_SOUTH, 6.2, FR.road],
    [AVENUE_NORTH, 6.0, FR.road],
    [FARM_ROAD, 4.2, FR.gravel],
    ...CROSS_STREETS.map((l) => [l, 5.4, FR.road]),
  ];
  for (const [line, hw, mat] of roads) {
    const n = line.near(x, z);
    if (n.d < hw + 3.0) {
      const a = smooth(hw + 3.0, hw - 0.8, n.d);
      paint(o, mat, a * 0.94);
      o.g *= 1 - a;
      if (mD>0 && mat === FR.road && SEINE.near(x, z).d > 48) flatten(o, 9.2, a * 0.65);
    }
  }
}
