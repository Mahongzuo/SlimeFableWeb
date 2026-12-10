// Italy: Venetian Lagoon archipelago, Grand Canal & interconnecting Rios, Piazza San Marco peninsula,
// outer Lido sandbar, and undulating Tuscan cypress/olive hills with hilltop hamlet, Renaissance villa & Roman Arena.
import { smooth, lerp, noise2, fbm, ridged, Line, boxSD, ellSD } from '../../../lib/math.js';
import { paint, carveRiver } from '../../../layout/common.js';

// 0 grass, 1 tuscanSoil, 2 oliveField, 3 rock, 4 seaSand, 5 plazaStone, 6 gravel, 7 asphalt
export const IT = { grass: 0, soil: 1, olive: 2, rock: 3, sand: 4, plaza: 5, gravel: 6, road: 7 };

export const SEA = 1.2;
export const SAN_MARCO = { x: 1680, z: 35 };
export const CAMPANILE = { x: 1715, z: 10 };
export const RIALTO = { x: 1475, z: -30 };
export const ARENA = { x: 930, z: -135 };
export const VILLA = { x: 700, z: 120 };
export const HAMLET = { x: 525, z: -70 };
export const LIDO = { x: 2015, z: -310 };

export const GRAND_CANAL = new Line([
  [1240, -140, SEA, 38], [1360, -125, SEA, 44], [1475, -30, SEA, 48],
  [1560, 105, SEA, 54], [1690, 165, SEA, 64], [1860, 130, SEA, 84], [2020, 40, SEA, 120],
]);

// Interconnecting minor Venetian Rio canals carving Venice into a true multi-island archipelago
export const RIO_NORTH = new Line([
  [1355, -125, SEA, 13], [1425, -188, SEA, 13], [1545, -195, SEA, 13],
  [1665, -170, SEA, 14], [1765, -192, SEA, 15], [1865, -210, SEA, 18],
], { step: 5, reach: 42 });

export const RIO_SOUTH = new Line([
  [1535, 85, SEA, 13], [1465, 155, SEA, 13], [1475, 255, SEA, 13],
  [1595, 295, SEA, 14], [1740, 280, SEA, 15], [1885, 255, SEA, 18],
], { step: 5, reach: 42 });

// Rio di Palazzo: connects Rio North down along the east flank of Basilica & Doge's Palace (under Bridge of Sighs) to the Bacino
export const RIO_PALAZZO = new Line([
  [1665, -170, SEA, 11], [1725, -108, SEA, 10], [1781, -46, SEA, 9.5],
  [1781, 44, SEA, 9.5], [1781, 96, SEA, 10], [1795, 145, SEA, 14],
], { step: 4, reach: 36 });

// Cross-island connector Rio linking Rio North directly into the Grand Canal
export const RIO_CROSS = new Line([
  [1545, -195, SEA, 11], [1542, -110, SEA, 11], [1535, -35, SEA, 11], [1525, 42, SEA, 12],
], { step: 4, reach: 36 });

export const RIO_CANALS = [RIO_NORTH, RIO_SOUTH, RIO_PALAZZO, RIO_CROSS];

export const TUSCAN_ROAD = new Line([
  [340, -55], [470, -25], [565, 18], [685, 78], [820, 15], [965, -52], [1140, -32], [1265, 22],
], { step: 5, reach: 36 });

// Hamlet spur climbing up from the Tuscan ridge road to the hilltop village
const HAMLET_SPUR = new Line([
  [470, -25], [500, -45], [525, -70],
], { step: 4, reach: 24 });

export function coastX(z) {
  const base = 1832 - 36 * Math.cos(z * 0.0042) + noise2(z * 0.0085, 3.1) * 24;
  // Project the Piazza San Marco / Riva degli Schiavoni peninsula solidly out past x = 1815 around z = -75..100
  const sanMarcoBulge = 42 * smooth(140, 68, Math.abs(z - 14));
  return Math.max(base, 1794) + sanMarcoBulge * 0.62 - smooth(414,635,Math.abs(z))*(410+48*Math.sin(z*.052));
}

export function italyTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[IT.grass] = 1;
  o.g = 0.86;

  // Rolling golden-ochre Tuscan hills inland (x < 1220)
  const hillMask = smooth(1275, 1020, x);
  const broadHills = 18 + fbm(x * 0.0038, z * 0.0038, 4) * 48 + fbm(x * 0.0105, z * 0.0105, 3) * 10;
  const ridgeBoost = ridged(x * 0.0031 + 2.4, z * 0.0031 - 1.7, 3) * 16;
  let tuscanH = (broadHills + ridgeBoost) * smooth(28, 200, x) + 6.5;

  // Subtle agricultural hillside terracing for vineyards & olive groves
  const terraceZone = smooth(250, 380, x) * smooth(1160, 1040, x);
  const fieldPatch = noise2(x * 0.0062 + 3.8, z * 0.0062 - 2.1);
  if (terraceZone > 0.01) {
    const tStep = 2.8;
    const terraced = tuscanH - Math.sin((tuscanH / tStep) * Math.PI * 2) * 0.36;
    tuscanH = lerp(tuscanH, terraced, terraceZone * smooth(-0.05, 0.25, fieldPatch) * 0.72);
  }

  let h = lerp(3.4, tuscanH, hillMask);

  // Tuscan olive groves, vineyard rows & terracotta soil patches
  if (x > 220 && x < 1190) {
    const fw = smooth(220, 340, x) * smooth(1190, 1070, x);
    if (fieldPatch > 0.06) {
      paint(o, IT.olive, fw * smooth(0.06, 0.34, fieldPatch) * 0.88);
    } else if (fieldPatch < -0.14) {
      paint(o, IT.soil, fw * smooth(-0.14, -0.44, fieldPatch) * 0.65);
    }
    // Sun-baked limestone outcrops on steeper hill crests
    const crest = smooth(44, 62, h);
    if (crest > 0.05) paint(o, IT.rock, crest * fw * 0.45);
  }

  // Tuscan Hilltop Hamlet plateau
  const hamD = ellSD(x, z, HAMLET.x, HAMLET.z, 50, 42);
  if (hamD < 26) {
    const w = smooth(26, -4, hamD);
    h = lerp(h, 52, w);
    paint(o, IT.gravel, w * 0.68);
    if (hamD < -10) paint(o, IT.plaza, smooth(-10, -24, hamD) * 0.82);
    o.g *= 1 - w * 0.88;
  }

  // Tuscan Renaissance Villa hilltop & formal garden terrace
  const vD = ellSD(x, z, VILLA.x, VILLA.z, 46, 38);
  if (vD < 26) {
    const w = smooth(26, -4, vD);
    h = lerp(h, 48, w);
    paint(o, IT.gravel, w * 0.78);
    if (vD < -12) paint(o, IT.plaza, smooth(-12, -24, vD) * 0.55);
    o.g *= 1 - w * 0.88;
  }

  // Raised Roman Amphitheatre (Colosseum) plateau
  const arD = ellSD(x, z, ARENA.x, ARENA.z, 96, 82);
  if (arD < 38) {
    const w = smooth(38, -6, arD);
    h = lerp(h, 39, w);
    paint(o, IT.plaza, w * 0.90);
    o.g *= 1 - w * 0.94;
  }

  // Venice paved archipelago islands (x = 1235 .. coastX(z))
  const cX = coastX(z);
  const lagoonK = smooth(cX - 5, cX + 12, x);
  if (x > 1230 && lagoonK < 0.995) {
    const isl = smooth(1230, 1285, x) * (1 - lagoonK);
    h = lerp(h, 3.15, isl);
    paint(o, IT.plaza, isl * 0.95);
    paint(o,IT.grass,isl*smooth(425,510,Math.abs(z))*.86);
    o.g *= 1 - isl;
  }

  // Guarantee dry paved Piazza San Marco / Basilica / Campanile / Doge's Palace / Riva degli Schiavoni peninsula
  const smBox = boxSD(x, z, 1698, 12, 110, 88, 12);
  if (smBox < 14) {
    const sw = smooth(14, 0, smBox);
    h = lerp(h, 3.15, sw);
    paint(o, IT.plaza, sw * 0.98);
    o.g *= 1 - sw;
  }

  // Open Venetian Lagoon sea floor out to rim (aquarium cut face at rim & sides)
  if (lagoonK > 0.005) {
    const depth = SEA - 14.5 * lagoonK - 5.5 * smooth(cX + 50, 2150, x) + fbm(x * 0.015, z * 0.015, 3) * 1.3;
    h = lerp(h, depth, lagoonK);
    paint(o, IT.sand, lagoonK * 0.95);
    o.g *= 1 - lagoonK;
  }

  // Outer Lido sandbar barrier island (beach + grass dune spine + lighthouse headland)
  const lido = ellSD(x, z, LIDO.x, LIDO.z, 56, 182);
  if (lido < 26) {
    const w = smooth(26, -12, lido);
    h = lerp(h, 3.85 + smooth(-10, -40, lido) * 1.1, w);
    paint(o, IT.sand, w * 0.88);
    if (lido < -18) {
      const gw = smooth(-18, -36, lido);
      paint(o, IT.grass, gw * 0.65);
      o.g = lerp(o.g, 0.55, gw);
    } else {
      o.g *= 1 - w;
    }
  }

  o.h = h;

  // Grand Canal carved cleanly through Venice (banks flush at y = 3.15 = SEA + 1.95)
  carveRiver(o, GRAND_CANAL, x, z, { depth: 5.5, bank: 2.0, bankMat: IT.plaza, bedMat: IT.sand, shore: 1.95 });

  // Interconnecting minor Venetian Rio canals
  for (const rio of RIO_CANALS) {
    carveRiver(o, rio, x, z, { depth: 3.4, bank: 1.4, bankMat: IT.plaza, bedMat: IT.sand, shore: 1.95 });
  }

  // Winding Tuscan ridge road + hamlet spur
  const rd = TUSCAN_ROAD.near(x, z);
  if (rd.d < 7.5) {
    const a = smooth(7.5, 3.2, rd.d);
    paint(o, IT.gravel, a * 0.92);
    o.g *= 1 - a;
  }
  const sp = HAMLET_SPUR.near(x, z);
  if (sp.d < 5.5) {
    const a = smooth(5.5, 2.4, sp.d);
    paint(o, IT.gravel, a * 0.90);
    o.g *= 1 - a;
  }
}
