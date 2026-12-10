// Switzerland: Sculpted Matterhorn with curved pyramidal arêtes & hanging glacier,
// glacial waterfall feeding turquoise Alpine lake, deep Landwasser gorge & sheer tunnel cliff,
// Zermatt station terrace, terraced alpine pastures, and chalet village plateau.
import { sat, smooth, lerp, noise2, fbm, ridged, Line, ellSD, boxSD } from '../../../lib/math.js';
import { paint, flatten, carveRiver } from '../../../layout/common.js';

// 0 alpineMeadow, 1 forest, 2 rock, 3 snow, 4 scree, 5 cobble, 6 gravel, 7 asphalt
export const CH = { grass: 0, forest: 1, rock: 2, snow: 3, scree: 4, cobble: 5, gravel: 6, road: 7 };

export const MATTERHORN = { x: 1810, z: -110, r: 440, H: 375 };
export const LAKE = { x: 1410, z: 225, rx: 148, rz: 108, level: 22.0 };
export const VILLAGE = { x: 1060, z: -30 };
export const VIADUCT = { x0: 1120, z0: 155, x1: 1320, z1: 338, y: 55.5 };
export const STATION = { x: 1030, z: 95 };

export const STREAM = new Line([
  [640, -140, 32, 10], [880, -120, 27, 13], [1120, 55, 24, 17],
  [1285, 195, 22.2, 22], [1540, 265, 21.8, 24], [1820, 385, 14, 28], [2180, 500, 6, 36],
]);

export const PASS_ROAD = new Line([
  [420, 80], [640, 25], [860, -40], [1040, -70], [1220, -130], [1360, -210],
], { step: 5, reach: 30 });

// Hanging valley glacier tongue flowing from Matterhorn's SW snowfields to the waterfall brink
const GLACIER = new Line([
  [1730, -42, 210, 44], [1655, 22, 138, 42], [1588, 78, 86, 36], [1535, 122, 54, 26],
], { step: 6, reach: 75 });

// Deep Landwasser Gorge floor cutting perpendicularly beneath the curved stone viaduct
const GORGE = new Line([
  [1145, 315, 10.5, 42], [1192, 268, 9.8, 46], [1234, 224, 10.5, 42], [1268, 185, 14.5, 32],
], { step: 6, reach: 95 });

// Railway approach terrace line from west hillside through Zermatt Station to the viaduct abutment
const RAIL_BENCH = new Line([
  [930, 28, 41.5, 16], [1030, 95, 44.5, 28], [1110, 152, 50.0, 18],
], { step: 6, reach: 55 });

const _mh = { h: 0, ridge: 0, couloir: 0, u: 1 };

function matterhornEval(x, z) {
  const dx = x - MATTERHORN.x, dz = z - MATTERHORN.z;
  const d0 = Math.hypot(dx, dz);
  if (d0 > MATTERHORN.r * 1.18) {
    _mh.h = 0; _mh.ridge = 0; _mh.couloir = 0; _mh.u = 1;
    return _mh;
  }
  const u0 = sat(d0 / MATTERHORN.r);
  // Subtle hooked eastern summit overhang (iconic Matterhorn beak) without any sharp cusp
  const hook = Math.pow(1 - u0, 2.35);
  const hx = dx - 22 * hook;
  const hz = dz + 13 * hook;
  const d = Math.hypot(hx, hz);

  // Curved pyramidal East/North/South/West arêtes twisting gently with elevation
  const twist = 0.24 * Math.pow(1 - u0, 1.25) * Math.sin(u0 * Math.PI);
  const a = Math.atan2(hz, hx) - 0.36 + twist;
  // Strictly C-infinity smooth 4-arête star (never Math.abs cusp, zero vertical seam)
  const c2 = Math.cos(a * 2);
  const ridge = Math.pow(Math.sqrt(c2 * c2 + 0.042), 0.52);
  const eastAccent = 0.075 * Math.cos(a - 0.12);

  const effR = MATTERHORN.r * (0.76 + 0.31 * ridge + eastAccent * 0.5);
  const u = sat(d / effR);

  // Concave fluted couloirs carved between the 4 main arêtes
  const s2 = Math.sin(a * 2);
  const faceBand = s2 * s2;
  const couloirGroove = faceBand * smooth(0.05, 0.45, u) * smooth(0.95, 0.42, u);
  const flutes = ridged(x * 0.02 + 2.3, z * 0.02 - 1.7, 2);

  const horn = MATTERHORN.H * Math.pow(1 - u, 1.60) * (0.88 + 0.21 * ridge + eastAccent)
    - couloirGroove * (12 + 7 * flutes);
  const strata = ridged(x * 0.024 + 5, z * 0.024 - 4, 3) * 19 * smooth(1, 0.10, u);

  _mh.h = Math.max(0, horn + strata);
  _mh.ridge = ridge;
  _mh.couloir = couloirGroove * (0.65 + 0.35 * flutes);
  _mh.u = u;
  return _mh;
}

export function switzerlandTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[CH.grass] = 1;
  o.g = 0.94;

  // Alpine valley floor and flanking forested mountain slopes
  const sideWall = smooth(115, 480, Math.abs(z - 15)) * smooth(300, 1420, x) * 62;
  const baseRoll = fbm(x * 0.0052, z * 0.0052, 4) * 18 + noise2(x * 0.024, z * 0.024) * 1.1;
  let h = 24.5 + sideWall + baseRoll;

  // Gentle contour pasture terraces on the lush lower & mid-valley meadows
  const pastureZone = smooth(420, 560, x) * smooth(1260, 1020, x) * smooth(78, 36, h) * smooth(24, 31, h);
  if (pastureZone > 0.01) {
    const contour = h * 0.48 + noise2(x * 0.008, z * 0.008) * 1.4;
    h += Math.sin(contour) * 0.85 * pastureZone;
  }

  // Inner alpine ridge near core
  const inner = smooth(460, 220, x);
  if (inner > 0) h += inner * (ridged(x * 0.009, z * 0.009, 3) * 65 * smooth(24, 130, x) + 12);

  // Matterhorn peak, flanking northern horn shoulder & mid-mountain cableway ridge
  const mh = matterhornEval(x, z);
  const sh2 = ellSD(x, z, 1930, -490, 235, 195);
  const flank = sh2 < 45 ? smooth(45, -145, sh2) * (215 + ridged(x * 0.018, z * 0.018, 3) * 16) : 0;
  // Subtle rocky shoulder spur at (1630, -142) supporting the mid-mountain cable car station
  const spurD = ellSD(x, z, 1628, -142, 42, 34);
  const spur = spurD < 25 ? smooth(25, -20, spurD) * 14 : 0;

  const peak = Math.max(mh.h, flank);
  if (peak > 1) {
    h = Math.max(h, 28 + peak);
    if (peak > 60) {
      paint(o, CH.rock, smooth(60, 128, peak) * 0.88);
      o.g *= 1 - smooth(52, 105, peak);
    }
  }
  if (spur > 0.2) {
    h += spur * 0.45;
    paint(o, CH.rock, smooth(2, 12, spur) * 0.55);
  }

  // Hanging valley glacier tongue & flanking rocky glacial moraine
  const gn = GLACIER.near(x, z);
  let glacierSnow = 0;
  if (gn.d < 68) {
    const halfW = gn.w * 0.5;
    if (gn.d < halfW) {
      // Smooth concave glacial ice tongue with subtle transverse crevasse waves
      const u = gn.d / halfW;
      const crevasse = noise2(gn.s * 0.16, gn.d * 0.09) * 1.4;
      const troughY = gn.y - (1 - u * u) * 7.5 + crevasse;
      const gw = smooth(halfW, halfW * 0.35, gn.d);
      h = lerp(h, Math.min(h, troughY + 6.5), gw * 0.72);
      glacierSnow = smooth(halfW, halfW * 0.45, gn.d);
      paint(o, CH.snow, glacierSnow * 0.94);
      o.g *= 1 - glacierSnow;
    } else if (gn.d < halfW + 24) {
      // Lateral rocky glacial moraine ridges bordering the ice tongue
      const t = (gn.d - halfW) / 24;
      const moraineRidge = Math.sin(t * Math.PI) * 5.2 * (0.75 + 0.25 * noise2(x * 0.06, z * 0.06));
      h += moraineRidge;
      const mw = Math.sin(t * Math.PI);
      paint(o, CH.scree, mw * 0.82);
      paint(o, CH.rock, mw * 0.25);
      o.g *= 1 - mw * 0.88;
    }
  }
  // Terminal glacial moraine apron & rocky waterfall cliff bench overlooking NE Alpine Lake
  const moraineD = ellSD(x, z, 1532, 126, 48, 34);
  if (moraineD < 26) {
    const mw = smooth(26, -12, moraineD);
    h = lerp(h, 54.5 + noise2(x * 0.05, z * 0.05) * 2.4, mw * 0.85);
    paint(o, CH.scree, mw * 0.72);
    paint(o, CH.rock, mw * 0.45);
    o.g *= 1 - mw * 0.9;
  }
  // Carve a crisp meltwater spillway notch right at the waterfall brink (1512, 138)
  const spillD = Math.hypot(x - 1510, z - 139);
  if (spillD < 16) {
    const sw = smooth(16, 2, spillD);
    h = lerp(h, 51.0, sw * 0.8);
    paint(o, CH.rock, sw * 0.9);
    o.g *= 1 - sw;
  }

  // Snowfields, snow-filled Matterhorn couloirs & exposed rocky arêtes
  const snowLine = 136 + noise2(x * 0.012, z * 0.012) * 24 + mh.ridge * 22 - mh.couloir * 46;
  if (h > snowLine - 18 && glacierSnow < 0.8) {
    const sw = smooth(snowLine - 18, snowLine + 24, h);
    // Keep steep rocky arêtes partially dark rock even high on Matterhorn
    const rockExpose = mh.ridge > 0.72 ? smooth(0.72, 0.95, mh.ridge) * 0.42 * smooth(310, 175, h) : 0;
    const finalSnow = sat(sw * 0.94 - rockExpose);
    paint(o, CH.snow, finalSnow);
    o.g *= 1 - finalSnow;
  }

  // Pine & spruce forest belt on mid-slopes (thins organically near treeline)
  const fNoise = fbm(x * 0.012 + 2, z * 0.012 - 5, 3);
  if (h > 35 && h < 126 && fNoise > -0.08 && glacierSnow < 0.2) {
    paint(o, CH.forest, smooth(35, 52, h) * smooth(126, 98, h) * 0.68);
  }

  // Emerald Alpine Lake basin distance (computed early to protect lake from gorge/cliff/river)
  const ld = ellSD(x, z, LAKE.x, LAKE.z, LAKE.rx, LAKE.rz);

  // Deep rocky Landwasser Gorge beneath the curved 6-pier viaduct (kept strictly clear of lake)
  const gr = GORGE.near(x, z);
  if (gr.d < 85 && ld > 18) {
    const half = gr.w * 0.5;
    const lakeGuard = smooth(18, 42, ld);
    const gw = smooth(half + 38, half * 0.35, gr.d) * lakeGuard;
    const wallRock = smooth(half + 34, half * 0.65, gr.d) * lakeGuard;
    const bedY = gr.y + noise2(x * 0.065, z * 0.065) * 1.4;
    h = lerp(h, bedY, gw * 0.95);
    paint(o, CH.rock, wallRock * 0.78);
    paint(o, CH.scree, smooth(half + 8, 0, gr.d) * lakeGuard * 0.55);
    o.g *= 1 - wallRock * 0.85;
  }

  // Sheer rocky Landwasser Gorge Cliff at the outer end of the viaduct (x ~ 1295..1420, z ~ 315..445)
  // Oriented perpendicular to the viaduct track tangent (0.83, 0.56) at portal (1320, 338)
  const cx = x - 1318, cz = z - 338;
  const uCliff = cx * 0.83 + cz * 0.56;      // signed distance INTO the rock face along track
  const vCliff = -cx * 0.56 + cz * 0.83;     // lateral distance along the cliff face
  if (uCliff > -14 && uCliff < 138 && Math.abs(vCliff) < 96 && ld > 14) {
    const sheerFace = smooth(-6, 9, uCliff) * smooth(136, 74, uCliff);
    const sideMask = smooth(94, 32, Math.abs(vCliff));
    const lakeClear = smooth(14, 34, ld);
    const cw = sheerFace * sideMask * lakeClear;
    if (cw > 0.005) {
      const crags = ridged(x * 0.032 + 1.5, z * 0.032 - 2.1, 3) * 14 + noise2(x * 0.09, z * 0.09) * 2.2;
      const cliffTop = 104 + crags;
      h = Math.max(h, lerp(h, cliffTop, cw));
      const facePaint = smooth(-8, 12, uCliff) * sideMask * lakeClear;
      paint(o, CH.rock, facePaint * 0.92);
      o.g *= 1 - facePaint * 0.95;
    }
  }

  // Zermatt Railway Station & approach hillside terrace
  const rb = RAIL_BENCH.near(x, z);
  if (rb.d < 46) {
    const half = rb.w * 0.5;
    const bw = smooth(half + 24, half * 0.55, rb.d);
    h = lerp(h, rb.y, bw);
    if (rb.d < half + 4) {
      const gw = smooth(half + 4, half * 0.5, rb.d);
      paint(o, CH.gravel, gw * 0.72);
      o.g *= 1 - gw * 0.85;
    }
  }

  // Emerald Alpine Lake basin (clean shoreline, zero levees)
  if (ld < 32) {
    const w = smooth(32, -16, ld);
    h = lerp(h, LAKE.level - 9.5, w);
    paint(o, CH.scree, smooth(24, 0, ld) * 0.88);
    o.g *= 1 - smooth(24, 2, ld);
  }

  // Chalet village plateau overlooking the valley
  const vd = boxSD(x, z, VILLAGE.x, VILLAGE.z, 118, 88, 22);
  if (vd < 32) {
    const w = smooth(32, 0, vd);
    h = lerp(h, 28.0, w);
    if (vd < 0) {
      // Cobblestone village core square & main lane, lush green gardens at outer yards
      const sq = boxSD(x, z, VILLAGE.x - 4, VILLAGE.z - 2, 58, 42, 16);
      const cob = sq < 16 ? smooth(16, -6, sq) * 0.68 : 0.18 * smooth(0, -16, vd);
      paint(o, CH.cobble, cob);
      o.g *= lerp(0.55, 0.12, cob);
    }
  }

  o.h = h;

  // Carve glacial stream feeding lake and cascading over the outer rim (NEVER raise levees inside the lake basin!)
  if (ld > 10) {
    carveRiver(o, STREAM, x, z, { depth: 3.4, bank: 7, bankMat: CH.scree, bedMat: CH.scree, shore: 1.5, ragged: 0.6 });
  } else if (ld > -18) {
    const tmp = { h: o.h, g: o.g, m: o.m.slice() };
    carveRiver(tmp, STREAM, x, z, { depth: 3.4, bank: 7, bankMat: CH.scree, bedMat: CH.scree, shore: 1.5, ragged: 0.6 });
    const blend = smooth(-18, 10, ld);
    o.h = Math.min(o.h, lerp(LAKE.level - 9.0, tmp.h, blend));
  }

  // Alpine pass road
  const rd = PASS_ROAD.near(x, z);
  if (rd.d < 6.2) {
    const a = smooth(6.2, 2.8, rd.d);
    paint(o, CH.road, a * 0.92);
    o.g *= 1 - a;
  }
}
