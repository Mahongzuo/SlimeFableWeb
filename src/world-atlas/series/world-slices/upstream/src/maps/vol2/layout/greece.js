// Greece: Aegean Sea & Santorini caldera cliff town at rim, Ammoudi Bay fishing cove & zig-zag donkey stairs,
// Nea Kameni volcanic crater islet, Acropolis marble bluff with carved Greek amphitheatre hollow, olive hills.
import { smooth, lerp, noise2, fbm, ridged, Line, ellSD, clamp } from '../../../lib/math.js';
import { paint } from '../../../layout/common.js';

// 0 dryGrass, 1 volcanicRock, 2 whiteStone, 3 beachSand, 4 terracottaSoil, 5 marblePave, 6 gravel, 7 asphalt
export const GR = { grass: 0, rock: 1, white: 2, sand: 3, soil: 4, marble: 5, gravel: 6, road: 7 };

export const SEA = 1.0;
export const OIA = { x: 1580, z: -90, y: 102 };
export const ACROPOLIS = { x: 1180, z: 85, y: 86 };
export const HARBOUR = { x: 1715, z: -235 };
export const THEATRE = { x: 1180, z: 196, y: 66 };
export const NEA_KAMENI = { x: 1980, z: 240 };

export const ISLAND_ROAD = new Line([
  [440, 20], [660, 75], [890, 95], [1080, 35], [1280, -35], [1460, -85], [1560, -120],
], { step: 5, reach: 30 });

// Caldera rim line: seaward of calderaX(z) plunges straight into the deep Aegean Sea
export function calderaX(z) {
  return 1645 + 110 * Math.sin(z * 0.0038 + 0.5) + noise2(z * 0.011, 1.7) * 32;
}

import {front,oiaGrade} from './oia.js';

export function greeceTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[GR.grass] = 1;
  o.g = 0.55;

  const cx = calderaX(z);
  const distFromRim = cx - x;
  const inland = smooth(cx + 22, cx - 30, x);

  // Inland Mediterranean rolling hills rising toward the Santorini caldera rim
  let h = 24 + smooth(260, 1480, x) * 76 + fbm(x * 0.0052, z * 0.0052, 4) * 20;

  // Dramatic volcanic cliff strata & ledges along the sheer caldera face (cx - 30 .. cx + 22)
  const cliffBand = smooth(cx - 34, cx - 12, x) * smooth(cx + 28, cx + 2, x);
  const strata = Math.sin(h * 0.24 + noise2(x * 0.03, z * 0.03) * 2.2) * 2.4 + ridged(x * 0.025, z * 0.025, 3) * 5.0;

  // Sheer volcanic drop at the caldera wall into deep sapphire Aegean Sea
  const seaDepth = SEA - 26 - smooth(cx + 75, 2150, x) * 14 + fbm(x * 0.014, z * 0.014, 3) * 2.4;
  h = lerp(seaDepth, h, inland) + cliffBand * strata * 0.55;

  if (inland < 0.94 && inland > 0.04) {
    // Layered Santorini volcanic basalt / red-scoria / pumice cliff bands
    paint(o, GR.rock, 0.96);
    const scoriaBand = smooth(0.32, 0.72, Math.sin(h * 0.14 + noise2(z * 0.018, 3.1) * 1.6));
    if (scoriaBand > 0.05) paint(o, GR.soil, scoriaBand * 0.52);
    o.g = 0;
  } else if (inland <= 0.04) {
    paint(o, GR.sand, 0.92);
    o.g = 0;
  } else {
    // Terracotta soil patches & olive groves inland
    const p = noise2(x * 0.009 + 2, z * 0.009 - 4);
    if (p > 0.1) paint(o, GR.soil, smooth(0.1, 0.38, p) * 0.58);
  }

  // ---- Nea Kameni Volcanic Caldera Islet (1980, 240): jagged dark lava ridges & central crater ----
  const islet = ellSD(x, z, NEA_KAMENI.x, NEA_KAMENI.z, 128, 102);
  if (islet < 42) {
    const dx = x - NEA_KAMENI.x, dz = z - NEA_KAMENI.z;
    const rad = Math.hypot(dx / 124, dz / 98);
    const ang = Math.atan2(dz, dx);
    const w = smooth(42, -32, islet);
    // Jagged radial basalt lava ribs & sharp crater rim
    const spokes = ridged(Math.cos(ang) * 2.4 + 0.5, Math.sin(ang) * 2.4 - 0.3, 3) * smooth(0.25, 0.95, rad);
    const crag = ridged(x * 0.032, z * 0.032, 4) * 19 + spokes * 11;
    const cone = Math.max(0, 1 - rad) * 52 + crag;
    // Deep central smoking crater bowl
    const crater = smooth(0.36, 0.02, rad) * 24;
    // Secondary jagged lava vent shoulder at (1924, 292)
    const ventD = ellSD(x, z, 1924, 292, 42, 36);
    const ventH = ventD < 16 ? smooth(16, -18, ventD) * (22 + ridged(x * 0.05, z * 0.05, 2) * 8) : 0;
    const lavaH = 2.5 + cone - crater + ventH;
    h = lerp(h, lavaH, w);
    paint(o, GR.rock, w * 0.99);
    // Scorched reddish volcanic scoria inside the crater vent
    const craterSoil = smooth(0.32, 0.08, rad) * w;
    if (craterSoil > 0.05) paint(o, GR.soil, craterSoil * 0.65);
    o.g *= 1 - w;
  }

  // ---- Acropolis Limestone Bluff Plateau & Surrounding Saddle ----
  const acD = ellSD(x, z, ACROPOLIS.x, ACROPOLIS.z, 104, 68);
  // Carve a gentle surrounding valley/saddle so the Acropolis rises ~20 m proud like the Sacred Rock
  if (acD > 2 && acD < 130) {
    const saddleW = smooth(130, 52, acD) * smooth(2, 22, acD);
    const baseSaddle = 65.5 + fbm(x * 0.012, z * 0.012, 3) * 4.5;
    h = lerp(h, Math.min(h, baseSaddle), saddleW * 0.88);
  }
  if (acD < 44) {
    const w = smooth(44, -2, acD);
    const bluffH = ACROPOLIS.y + (acD > 4 ? ridged(x * 0.04, z * 0.04, 2) * 2.2 : 0);
    h = lerp(h, bluffH, w);
    if (acD < 4) {
      paint(o, GR.marble, smooth(4, -8, acD) * 0.94);
      o.g *= 1 - smooth(4, -4, acD);
    } else {
      paint(o, GR.rock, w * 0.88);
      o.g *= 1 - w * 0.85;
    }
  }
  // Graded Sacred Way western approach ramp rising up to the Propylaea (x = 1036..1092, z ≈ 82)
  if (x > 1030 && x < 1105 && Math.abs(z - 82) < 22) {
    const rw = smooth(22, 9, Math.abs(z - 82)) * smooth(1030, 1044, x) * smooth(1105, 1086, x);
    const rampH = lerp(67.5, ACROPOLIS.y - 0.3, clamp((x - 1040) / 52, 0, 1));
    h = lerp(h, rampH, rw);
    paint(o, GR.marble, rw * 0.82);
    o.g *= 1 - rw;
  }

  // ---- Classical Greek Stone Amphitheatre Semicircular Hillside Hollow (South flank of Acropolis) ----
  const tdx = x - THEATRE.x, tdz = z - THEATRE.z;
  const tr = Math.hypot(tdx, tdz);
  if (tr < 56) {
    // Semicircular cavea rises toward -z (backing into the Acropolis cliff), open orchestra & skene toward +z
    const backSide = smooth(8, -6, tdz);
    const bowlW = smooth(56, 42, tr);
    const orchW = smooth(17.5, 13.5, tr);
    // Orchestra & skene apron flat at THEATRE.y (66 m)
    const skeneApron = smooth(28, 18, tdz) * smooth(32, 22, Math.abs(tdx)) * smooth(-4, 6, tdz);
    const flatW = Math.max(orchW, skeneApron);
    // Rising semicircular seating bowl from r = 14 (66 m) to r = 42 (80.5 m)
    const seatT = clamp((tr - 14.0) / 28.0, 0, 1);
    const seatH = THEATRE.y + seatT * 14.5;
    const caveaW = bowlW * backSide * smooth(13.0, 16.5, tr);
    if (caveaW > 0.01) {
      h = lerp(h, seatH, caveaW * 0.94);
      paint(o, GR.marble, caveaW * 0.72);
      paint(o, GR.rock, caveaW * 0.24);
      o.g *= 1 - caveaW;
    }
    if (flatW > 0.01) {
      h = lerp(h, THEATRE.y, flatW * 0.96);
      paint(o, GR.marble, flatW * 0.9);
      o.g *= 1 - flatW;
    }
  }

  // ---- Ammoudi Bay Red-Rock Fishing Cove & Stone Breakwater Pier (HARBOUR) ----
  // Sheltered stone quay shelf hugging the red-rock cliff base
  const quaySD = ellSD(x, z, 1682, HARBOUR.z, 26, 40);
  if (quaySD < 16 && x < 1708) {
    const w = smooth(16, -3, quaySD) * smooth(1708, 1698, x);
    h = lerp(h, 2.8, w);
    paint(o, GR.gravel, w * 0.85);
    o.g = 0;
  }
  // Stone breakwater jetty arm curving seaward around the south side of Ammoudi Bay
  const jettyPts = [[1700, -268], [1738, -256], [1746, -228]];
  let jMin = 1e9;
  for (let i = 0; i < jettyPts.length - 1; i++) {
    const a = jettyPts[i], b = jettyPts[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1);
    const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
    if (d < jMin) jMin = d;
  }
  if (jMin < 11) {
    const jw = smooth(11, 3.8, jMin);
    h = lerp(h, 2.5, jw);
    paint(o, GR.rock, jw * 0.9);
    o.g = 0;
  }
  // Deep sheltered anchorage basin inside the breakwater so kaiki fishing boats float cleanly
  const basinSD = ellSD(x, z, 1722, -230, 18, 22);
  if (basinSD < 8 && jMin > 7 && quaySD > 2) {
    const bw = smooth(8, -4, basinSD);
    h = lerp(h, Math.min(h, SEA - 7.5), bw);
  }
  // Dramatic Santorini red volcanic rock backdrop immediately behind Ammoudi Bay
  const redCliff = ellSD(x, z, 1648, HARBOUR.z, 42, 62);
  if (redCliff < 24 && x > cx - 32 && h > 4) {
    const rw = smooth(24, -10, redCliff) * smooth(cx - 32, cx - 18, x);
    paint(o, GR.soil, rw * 0.72);
    paint(o, GR.rock, rw * 0.25);
  }

  h=oiaGrade(x,z,h);
  if(z>-318 && z<183 && x>front(z)-142 && x<front(z)+61){
    paint(o,GR.rock,.76);o.g=0;
  }
  if(z>-264 && z< -174 && x>1578 && x<1678){paint(o,GR.soil,.68);o.g=0}
  if(z>-305&&z<175&&x>front(z)&&x<front(z)+270&&h>0){
    const mix=smooth(8,54,x-front(z)),patch=noise2(x*.033,z*.035);
    paint(o,GR.soil,mix*.68);paint(o,GR.grass,mix*smooth(-.35,.42,patch)*.82);
    paint(o,GR.sand,smooth(5,1,h)*.8);o.g=0;
  }
  o.h = h;

  // ---- Island Winding Road ----
  const rd = ISLAND_ROAD.near(x, z);
  if (rd.d < 5.8 && inland > 0.6) {
    const a = smooth(5.8, 2.5, rd.d);
    paint(o, GR.gravel, a * 0.9);
    o.g *= 1 - a;
  }
}
