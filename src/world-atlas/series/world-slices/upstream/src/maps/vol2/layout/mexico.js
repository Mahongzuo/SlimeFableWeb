// Mexico: Yucatan karst jungle & Chichen Itza ceremonial precinct (El Castillo, Great Ballcourt,
// Temple of the Warriors, El Caracol), Ik Kil-style Sacred Cenote sinkhole with carved rim stairway,
// terraced Colonial Pueblo & Zocalo cobblestone grid, and Sierra Madre red-rock mesas & agave valley.
import { smooth, lerp, noise2, fbm, ridged, Line, ellSD, boxSD, clamp } from '../../../lib/math.js';
import { paint } from '../../../layout/common.js';

// 0 jungleFloor, 1 grass, 2 limestone, 3 redEarth, 4 agaveField, 5 plazaStone, 6 cenoteSand, 7 asphalt
export const MX = { jungle: 0, grass: 1, rock: 2, red: 3, agave: 4, plaza: 5, sand: 6, road: 7 };

export const PYRAMID = { x: 1730, z: 35, y: 18 };
export const BALLCOURT = { x: 1640, z: -55, y: 18 };
export const WARRIORS = { x: 1825, z: -50, y: 18 };
export const CARACOL = { x: 1735, z: 168, y: 18 };
export const CENOTE = { x: 1470, z: -210, r: 58, level: 2.5 };
export const TOWN = { x0: 840, x1: 1215, z0: -200, z1: 200 };
export const ZOCALO = { x: 1030, z: 0 };
export const HACIENDA = { x: 610, z: -95 };

// Main highway from the inner red-rock hills, skirting the south edge of the Zocalo into the Yucatan jungle
export const MAIN_ROAD = new Line([
  [330, 38], [520, 18], [720, -10], [840, -28], [945, -42], [1030, -44],
  [1125, -40], [1220, -18], [1360, 4], [1500, 22], [1605, 32],
], { step: 5, reach: 30 });

// Scenic Yucatan jungle road linking the colonial pueblo east to Chichen Itza Grand Plaza & Cenote turnoff
export const JUNGLE_ROAD = new Line([
  [1205, -18], [1310, -2], [1425, 14], [1535, 28], [1625, 35],
], { step: 5, reach: 28 });

// Limestone Mayan sacbe causeway from the pueblo / jungle road north-east to the Sacred Cenote rim
export const CENOTE_PATH = new Line([
  [1215, -88], [1310, -135], [1385, -172], [1420, -196],
], { step: 4, reach: 24 });

// Ceremonial sacbe linking Chichen Itza Grand Plaza north-west toward the Sacred Cenote
export const SACBE_CENOTE = new Line([
  [1675, -10], [1615, -75], [1560, -142], [1518, -184],
], { step: 5, reach: 24 });

// Colonial pueblo cobblestone streets (calles) radiating from the Zocalo
export const TOWN_STREETS = [
  new Line([[846, 46], [968, 46], [1030, 46], [1110, 46], [1208, 42]], { step: 4, reach: 18 }),
  new Line([[852, 118], [968, 118], [1098, 118], [1198, 112]], { step: 4, reach: 18 }),
  new Line([[852, -118], [968, -118], [1098, -118], [1198, -110]], { step: 4, reach: 18 }),
  new Line([[898, -186], [898, -44], [898, 46], [898, 186]], { step: 4, reach: 18 }),
  new Line([[966, -188], [966, -44], [966, 46], [966, 188]], { step: 4, reach: 18 }),
  new Line([[1130, -188], [1130, -40], [1130, 46], [1130, 188]], { step: 4, reach: 18 }),
  new Line([[1188, -170], [1188, -32], [1188, 46], [1188, 170]], { step: 4, reach: 18 }),
];

// Dry desert arroyo winding between the Sierra Madre red-rock mesas
export const ARROYO = new Line([
  [210, -32], [320, -64], [435, -42], [535, -24], [655, -22], [770, -48], [835, -78],
], { step: 5, reach: 36 });

// Smoothly terraced mesa strata for red-rock Sierra Madre canyon walls
function mesaStrata(val, step = 10.5) {
  const k = Math.floor(val / step);
  const f = (val - k * step) / step;
  // Flat mesa tops with crisp cliff risers
  return (k + smooth(0.55, 0.94, f)) * step;
}

export function mexicoTerrain(x, z, o) {
  const m = o.m;
  m.fill(0);
  m[MX.jungle] = 1;
  o.g = 0.74;

  // ---- 1. Inner Sierra Madre Red-Rock Mesas & Yucatan Karst Plain ----
  const dryK = smooth(935, 650, x);
  const canyonK = smooth(840, 460, x);

  // Undulating emerald Yucatan karst plain with subtle limestone hummocks
  const karstBump = fbm(x * 0.0058, z * 0.0058, 3) * 4.8 + noise2(x * 0.026, z * 0.026) * 0.65;
  const plainH = 18.2 + karstBump;

  // Stepped red-rock mesas & desert ridges in the inner Sierra Madre
  const ridgeBase = ridged(x * 0.0055 + 3.4, z * 0.0055 - 1.8, 4) * 58 * smooth(45, 240, x);
  const mesaRaw = 21 + ridgeBase + fbm(x * 0.011, z * 0.011, 3) * 9;
  const mesaH = lerp(mesaRaw, mesaStrata(mesaRaw, 11.0), 0.72 * canyonK);

  // Keep the Agave Valley floor gently rolling rather than towering cliffs
  const agaveMask = dryK * smooth(410, 485, x) * smooth(815, 735, x) * smooth(-28, 22, z) * smooth(268, 195, z);
  const valleyFloor = 20.5 + fbm(x * 0.009, z * 0.009, 2) * 3.8 + smooth(820, 420, x) * 4.5;
  const desertH = lerp(mesaH, valleyFloor, agaveMask * 0.88);

  let h = lerp(plainH, desertH, dryK);

  if (dryK > 0.02) {
    paint(o, MX.red, dryK * 0.88);
    o.g *= 1 - dryK * 0.72;
    // Exposed limestone / canyon rock strata on steep mesa cliffs
    const strataBand = smooth(0.32, 0.72, Math.abs(Math.sin(h * 0.42 + noise2(x * 0.03, z * 0.03))));
    if (h > 31) paint(o, MX.rock, dryK * smooth(31, 44, h) * strataBand * 0.38);
    // Blue tequila agave plantation fields
    if (agaveMask > 0.02) {
      paint(o, MX.agave, agaveMask * 0.92);
      o.g *= 1 - agaveMask * 0.75;
    }
  } else {
    // Subtle karst limestone outcrops peeking through Yucatan jungle floor
    const outcrop = smooth(0.35, 0.72, noise2(x * 0.018 + 9, z * 0.018 - 4));
    if (outcrop > 0) paint(o, MX.rock, outcrop * 0.24);
  }

  // Winding arid desert arroyo wash in the red-rock canyon
  if (x > 180 && x < 860 && z < 20 && z > -130) {
    const an = ARROYO.near(x, z);
    if (an.d < 22) {
      const cut = smooth(22, 4, an.d) * dryK;
      h -= cut * 4.8;
      paint(o, an.d < 7.5 ? MX.sand : MX.rock, smooth(16, 4, an.d) * dryK * 0.75);
      o.g *= 1 - smooth(15, 5, an.d) * dryK;
    }
  }

  // Hacienda terrace overlooking the red-earth agave valley
  const hd = ellSD(x, z, HACIENDA.x, HACIENDA.z, 46, 38);
  if (hd < 24) {
    const w = smooth(24, -4, hd);
    h = lerp(h, 28.5, w);
    paint(o, MX.plaza, w * 0.72);
    o.g *= 1 - w;
  }

  // ---- 2. Chichen Itza Grand Ceremonial Precinct ----
  // Broad leveled karst sanctuary for El Castillo, Great Ballcourt, Warriors, and El Caracol
  const pd = boxSD(x, z, 1735, 50, 172, 178, 28);
  if (pd < 38) {
    const w = smooth(38, -4, pd);
    h = lerp(h, PYRAMID.y, w);
    if (pd < 0) {
      paint(o, MX.grass, 0.92 * smooth(0, -14, pd));
      o.g = lerp(o.g, 0.80, smooth(0, -12, pd));
    }
    // Limestone Grand Plaza paved around El Castillo
    const core = boxSD(x, z, PYRAMID.x, PYRAMID.z, 84, 78, 12);
    if (core < 8) {
      const cw = smooth(8, -4, core);
      paint(o, MX.plaza, cw * 0.94);
      o.g *= 1 - cw;
    }
    // Ballcourt limestone precinct
    const bd = boxSD(x, z, BALLCOURT.x, BALLCOURT.z, 46, 26, 8);
    if (bd < 6) {
      const bw = smooth(6, -3, bd);
      paint(o, MX.plaza, bw * 0.90);
      o.g *= 1 - bw;
    }
    // Temple of the Warriors & Group of a Thousand Columns apron
    const wd = boxSD(x, z, WARRIORS.x - 10, WARRIORS.z + 18, 48, 56, 8);
    if (wd < 6) {
      const ww = smooth(6, -3, wd);
      paint(o, MX.plaza, ww * 0.90);
      o.g *= 1 - ww;
    }
    // El Caracol Observatory terrace plaza
    const od = boxSD(x, z, CARACOL.x, CARACOL.z, 44, 34, 8);
    if (od < 6) {
      const ow = smooth(6, -3, od);
      paint(o, MX.plaza, ow * 0.92);
      o.g *= 1 - ow;
    }
    // Processional stone promenade connecting El Castillo south to El Caracol
    const prom = boxSD(x, z, 1732, 102, 16, 56, 4);
    if (prom < 4) {
      const pw = smooth(4, -2, prom);
      paint(o, MX.plaza, pw * 0.88);
      o.g *= 1 - pw;
    }
  }

  // ---- 3. Ik Kil-Style Sacred Cenote Sinkhole with Sculpted Spiral Stairway Rim ----
  const dxC = x - CENOTE.x, dzC = z - CENOTE.z;
  const angC = Math.atan2(dzC, dxC); // -PI..PI; west is +-PI, south-west is ~2.3..3.14
  const rawR = Math.hypot(dxC, dzC);
  const rimNoise = noise2(x * 0.055, z * 0.055) * 4.2 + noise2(x * 0.14, z * 0.14) * 1.1;
  const cd = rawR + rimNoise;
  if (cd < CENOTE.r + 30) {
    // Slightly raised weathered karst limestone rim lip around the sinkhole
    const lipW = smooth(CENOTE.r + 28, CENOTE.r + 4, cd) * smooth(CENOTE.r - 4, CENOTE.r + 3, cd);
    h += lipW * (2.2 + noise2(x * 0.09, z * 0.09) * 1.2);

    if (cd < CENOTE.r + 2) {
      const wall = smooth(CENOTE.r + 1.5, CENOTE.r - 10.5, cd);
      let pitH = lerp(h, CENOTE.level - 12.5, wall);

      // Carved stone stairway shelf spiraling along the inner western/SW cliff (ang 1.95..3.55)
      let aWrap = angC;
      if (aWrap < -1.5) aWrap += Math.PI * 2;
      if (aWrap > 1.85 && aWrap < 3.65 && rawR > CENOTE.r - 14 && rawR < CENOTE.r + 2) {
        const stT = clamp((aWrap - 2.0) / 1.5, 0, 1);
        const shelfH = lerp(19.2, CENOTE.level + 0.9, stT);
        const radialW = smooth(CENOTE.r - 13, CENOTE.r - 7, rawR) * smooth(CENOTE.r + 2, CENOTE.r - 2.5, rawR);
        const endFade = smooth(1.85, 2.05, aWrap) * smooth(3.65, 3.45, aWrap);
        pitH = lerp(pitH, shelfH, radialW * endFade * 0.85);
      }

      h = pitH;
      paint(o, cd > CENOTE.r - 13 ? MX.rock : MX.sand, wall);
      o.g *= 1 - wall;
    } else {
      paint(o, MX.rock, smooth(CENOTE.r + 26, CENOTE.r + 1, cd) * 0.72);
    }
  }

  // ---- 4. Terraced Colonial Pueblo & Zocalo Plaza ----
  const tcx = (TOWN.x0 + TOWN.x1) * 0.5;
  const tcz = (TOWN.z0 + TOWN.z1) * 0.5;
  const thx = (TOWN.x1 - TOWN.x0) * 0.5;
  const thz = (TOWN.z1 - TOWN.z0) * 0.5;
  const td = boxSD(x, z, tcx, tcz, thx, thz, 22);
  if (td < 34) {
    const w = smooth(34, 0, td);
    // Guanajuato-inspired terraced slope: higher western hillside, level Zocalo core at 18.5m
    const westTerrace = smooth(975, 855, x) * 2.8;
    const northSlope = smooth(75, 195, Math.abs(z)) * 1.4 * smooth(1120, 860, x);
    const townH = 18.5 + westTerrace + northSlope;
    h = lerp(h, townH, w);

    // Keep Zocalo + Cathedral atrium dead-flat at 18.5m
    const zd = boxSD(x, z, ZOCALO.x + 16, ZOCALO.z, 84, 52, 8);
    if (zd < 16) {
      const zw = smooth(16, -2, zd);
      h = lerp(h, 18.5, zw);
    }

    if (td < 0) {
      paint(o, MX.plaza, 0.86 * smooth(0, -10, td));
      o.g *= 0.10;
    }
  }

  o.h = h;

  // ---- 5. Roads, Cobblestone Streets & Mayan Sacbes ----
  const roadList = [
    [MAIN_ROAD, 6.2, MX.road],
    [JUNGLE_ROAD, 5.4, MX.road],
    [CENOTE_PATH, 3.8, MX.plaza],
    [SACBE_CENOTE, 4.4, MX.plaza],
    ...TOWN_STREETS.map((ln) => [ln, 4.2, MX.plaza]),
  ];
  for (const [line, hw, mat] of roadList) {
    const n = line.near(x, z);
    if (n.d < hw + 2.4) {
      const a = smooth(hw + 2.4, hw - 0.5, n.d);
      paint(o, mat, a * 0.92);
      o.g *= 1 - a;
    }
  }
}
