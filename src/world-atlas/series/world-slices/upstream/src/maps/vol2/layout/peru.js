// Peru: Machu Picchu on an Andean saddle, jagged Huayna Picchu & flanking Andean peaks,
// 16-tier curved Inca agricultural terraces, roaring Urubamba horseshoe gorge & Aguas Calientes.
import { sat, smooth, lerp, clamp, noise2, fbm, ridged, Line, ellSD, boxSD, TAU } from '../../../lib/math.js';
import { paint, flatten, carveRiver } from '../../../layout/common.js';

// 0 highlandGrass, 1 cloudForest, 2 granite, 3 terraceCrop, 4 dirtTrail, 5 incaStone, 6 scree, 7 mud
export const PE = { grass: 0, forest: 1, rock: 2, crop: 3, trail: 4, stone: 5, scree: 6, mud: 7 };

export const CITADEL = { x: 1520, z: -20, y: 122 };
export const HUAYNA = { x: 1850, z: -65, r: 235, H: 295 };
export const VILLAGE = { x: 960, z: 110 };

export const URUBAMBA = new Line([
  [440, -140, 18, 28], [680, -175, 13, 34], [930, -110, 9.5, 40], [1160, 50, 6.8, 46],
  [1390, 260, 4.8, 52], [1660, 355, 3.2, 56], [1930, 330, 2.2, 62], [2200, 290, 1.5, 72],
]);

export const RAIL_LINE = new Line([
  [540, -90], [760, -115], [960, -45], [1140, 115], [1340, 315], [1620, 415], [1940, 400],
], { step: 5, reach: 34 });

export const INCA_TRAIL = new Line([
  [990, 85], [1080, 18], [1165, -40], [1255, 18], [1345, -35], [1420, -15], [1480, -20],
], { step: 4, reach: 28 });

// Shared geometry for the 16-tier curved Inca agricultural terraces (Andenes)
export const TERRACE_ARC = {
  cx: CITADEL.x + 22,
  cz: CITADEL.z - 8,
  sx: 1.14,
  sz: 1.0,
  rInner: 74,
  rOuter: 210,
  tiers: 16,
  topY: 124.5,
  drop: 3.1,
  // Angular span wrapping around -x (west, ±PI) from SW (+1.88) to NW (-2.02)
  aSW: 1.88,
  aNW: -2.02,
  // Three radial stair chutes (central, SW guardhouse approach, NW Inca trail approach)
  stairs: [-3.05, 2.20, -2.68],
};

// Shortest angular difference in [-PI, PI]
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

// Query curved terrace field at (x, z); returns null outside the terrace fan
export function terraceAt(x, z) {
  const { cx, cz, sx, sz, rInner, rOuter, tiers, topY, drop, aSW, aNW, stairs } = TERRACE_ARC;
  const nx = (x - cx) / sx, nz = (z - cz) / sz;
  const r = Math.hypot(nx, nz);
  if (r < rInner - 14 || r > rOuter + 18) return null;
  const ang = Math.atan2(nz, nx);
  // Active sector is around ±PI: ang >= aSW (positive) OR ang <= aNW (negative)
  const inSector = ang >= aSW || ang <= aNW;
  const edgeDist = inSector
    ? (ang >= 0 ? ang - aSW : aNW - ang)
    : -Math.min(Math.abs(angDiff(ang, aSW)), Math.abs(angDiff(ang, aNW)));
  if (edgeDist < -0.22) return null;

  const wAng = smooth(-0.22, 0.14, edgeDist);
  const wRad = smooth(rInner - 14, rInner + 2, r) * smooth(rOuter + 18, rOuter - 4, r);
  const w = wAng * wRad;
  if (w <= 1e-4) return null;

  // Gentle periodic contour wave so tiers hug the mountain seamlessly across ±PI
  const wave = noise2(Math.cos(ang) * 2.4 + 1.3, Math.sin(ang) * 2.4 + r * 0.015) * 2.2;
  const u = clamp((r + wave - rInner) / (rOuter - rInner), 0, 1);
  const tierF = u * tiers;
  const tier = Math.min(tiers - 1, Math.floor(tierF));
  const frac = tierF - tier;
  // Crisp riser on inner 16% of each terrace tread, flat agricultural bench on outer 84%
  const riser = smooth(0.0, 0.16, frac);
  const stepH = topY - (tier + riser) * drop;

  // Check proximity to the 3 recessed monumental stone staircases
  let stairW = 0;
  for (let i = 0; i < stairs.length; i++) {
    const ad = Math.abs(angDiff(ang, stairs[i])) * r;
    if (ad < 4.5) stairW = Math.max(stairW, smooth(4.5, 1.8, ad));
  }
  // Smooth continuous ramp inside the stair chute so stone stairs nestle cleanly
  const rampH = topY - (u * tiers) * drop - 0.35;
  const h = lerp(stepH, rampH, stairW * 0.85);
  return { w, tier, frac, h, stairW, r, ang };
}

// Sculpt a jagged Andean granite peak with sharp knife-edge arêtes, cliff chutes & eroded strata
function andeanPeak(x, z, cx, cz, rx, rz, H, seed, aretes, power = 1.35) {
  const dx = (x - cx) / rx, dz = (z - cz) / rz;
  const d = Math.hypot(dx, dz);
  if (d > 1.38) return { h: 0, rock: 0, scree: 0 };

  const a = Math.atan2(dz, dx);
  // Knife-edge radial arêtes (sharp spurs) & deep concave glacial/erosion chutes between them
  let ridgeBoost = 0;
  for (let i = 0; i < aretes.length; i++) {
    const [ang, sharp, amp] = aretes[i];
    const diff = Math.abs(angDiff(a, ang));
    const rib = Math.pow(Math.max(0, 1 - diff / sharp), 2.1);
    ridgeBoost = Math.max(ridgeBoost, rib * amp);
  }

  // Eroded radial gullies / ravines biting into the cliff flanks
  const gully = Math.abs(noise2(Math.cos(a) * 4.5 + seed, Math.sin(a) * 4.5 - seed));
  const warp = 1 + ridgeBoost * 0.34 - (1 - gully) * 0.11 + noise2(Math.cos(a) * 2.2 + seed * 1.7, Math.sin(a) * 2.2) * 0.09;
  const u = sat(d / warp);
  if (u >= 1) return { h: 0, rock: 0, scree: 0 };

  // Sharp pyramidal spire profile rather than a soft dome
  const core = Math.pow(1 - u, power);
  const areteCrest = ridgeBoost * H * 0.28 * smooth(1, 0.12, u) * smooth(0.0, 0.22, u);
  // Multi-octave granite crags & vertical fracture lines
  const crag = ridged(x * 0.017 + seed, z * 0.017 - seed * 0.7, 4) * (H * 0.14) * smooth(1, 0.18, u);
  // Subtle Andean granite strata ledges
  const raw = H * core + areteCrest + crag;
  const strata = Math.sin(raw * 0.24 + noise2(x * 0.012, z * 0.012) * 2.5) * 2.2 * smooth(0.85, 0.25, u);
  const h = Math.max(0, raw + strata);

  // Bare granite cliffs on upper spires, steep chutes & sharp arête crests
  const rock = sat(smooth(H * 0.28, H * 0.58, h) * 0.85 + ridgeBoost * 0.32 * smooth(0.9, 0.35, u) + (1 - gully) * 0.25 * smooth(0.8, 0.3, u));
  const scree = smooth(0.95, 0.65, u) * smooth(0.45, 0.72, u) * 0.45;
  return { h, rock, scree };
}

function huaynaHeight(x, z) {
  return andeanPeak(x, z, HUAYNA.x, HUAYNA.z, HUAYNA.r, HUAYNA.r * 0.94, HUAYNA.H, 2.3, [
    [-2.75, 0.85, 0.95],  // sharp ridge descending toward Machu Picchu saddle
    [-0.95, 0.80, 0.85],  // north-east knife-edge arête
    [0.65, 0.75, 0.90],   // outer rim spire rib
    [2.10, 0.80, 0.80],   // south-west gorge buttress
  ], 1.42);
}

export function peruTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[PE.forest] = 1;
  o.g = 0.72;

  // Dramatic Andean mountain walls rising toward the outer rim
  const baseSlope = smooth(240, 1920, x) * 76;
  const rdg = ridged(x * 0.0046 + 3, z * 0.0046 - 1, 4) * 102 * smooth(80, 440, x);
  const fine = fbm(x * 0.017, z * 0.017, 3) * 14;
  let h = 16 + baseSlope + rdg + fine;
  let cliffRock = 0;

  // ---- Deep Roaring Urubamba Horseshoe Gorge (pre-river canyon walls) ----
  const ur = URUBAMBA.near(x, z);
  if (ur.d < 240) {
    const wallNoise = ridged(x * 0.022 + 5, z * 0.022 - 2, 3) * 18;
    const t = smooth(240, 24, ur.d);
    // Steep rocky canyon walls with a lower granite river shelf near the water
    const shelf = ur.d < 52 ? ur.y + 3.2 + smooth(26, 52, ur.d) * 5.5
      : ur.y + 8.7 + Math.pow((ur.d - 52) / 188, 1.32) * 86 + wallNoise * smooth(52, 120, ur.d);
    h = lerp(h, shelf, t * 0.94);
    if (ur.d < 155 && ur.d > 26) {
      cliffRock = Math.max(cliffRock, smooth(155, 58, ur.d) * smooth(26, 46, ur.d) * 0.78);
    }
    if (ur.d < 54 && ur.d > 20) {
      paint(o, PE.scree, smooth(54, 30, ur.d) * 0.55);
    }
  }

  // ---- Huayna Picchu Granite Pinnacle ----
  const hp = huaynaHeight(x, z);
  if (hp.h > 1) {
    const peakY = 44 + hp.h;
    if (peakY > h) {
      h = peakY;
      cliffRock = Math.max(cliffRock, hp.rock);
      if (hp.scree > 0.05) paint(o, PE.scree, hp.scree * 0.4);
    }
  }

  // ---- Jagged Flanking Andean Peaks (replacing smooth dome on -z left side!) ----
  // 1. Putucusi / Machu Picchu Left Peak — dramatic serrated granite pyramid & knife-edge arêtes
  const pLeft = andeanPeak(x, z, 1745, -430, 230, 200, 248, 7.1, [
    [1.15, 0.72, 1.0],    // sharp arête sweeping toward Machu Picchu valley
    [-0.45, 0.78, 0.92],  // outer rim blade ridge
    [-2.10, 0.85, 0.88],  // north-west spur
    [2.65, 0.75, 0.85],   // steep west buttress
  ], 1.48);
  if (pLeft.h > 1) {
    const py = 46 + pLeft.h;
    if (py > h) { h = py; cliffRock = Math.max(cliffRock, pLeft.rock); }
  }

  // 2. Jagged Secondary Left Ridge Spur (breaks up the left skyline with twin crags)
  const pSpur = andeanPeak(x, z, 1485, -435, 165, 145, 172, 11.4, [
    [0.55, 0.75, 0.95],
    [-1.40, 0.80, 0.85],
    [2.40, 0.78, 0.80],
  ], 1.44);
  if (pSpur.h > 1) {
    const py = 42 + pSpur.h;
    if (py > h) { h = py; cliffRock = Math.max(cliffRock, pSpur.rock); }
  }

  // 3. Outer Rim South-East Wall rising dramatically beyond the Urubamba bend
  const pRight = andeanPeak(x, z, 1980, 440, 225, 185, 220, 15.8, [
    [-2.20, 0.82, 0.95],
    [-0.65, 0.75, 0.85],
    [1.80, 0.85, 0.80],
  ], 1.40);
  if (pRight.h > 1) {
    const py = 36 + pRight.h;
    if (py > h) { h = py; cliffRock = Math.max(cliffRock, pRight.rock); }
  }

  // 4. Mid-valley Andean crag on -z side framing the Inca Trail approach
  const pMid = andeanPeak(x, z, 1185, -315, 155, 130, 142, 19.2, [
    [0.85, 0.80, 0.90],
    [-1.25, 0.80, 0.85],
    [2.80, 0.85, 0.78],
  ], 1.42);
  if (pMid.h > 1) {
    const py = 32 + pMid.h;
    if (py > h) { h = py; cliffRock = Math.max(cliffRock, pMid.rock); }
  }

  if (cliffRock > 0.02) {
    paint(o, PE.rock, sat(cliffRock));
    o.g *= 1 - sat(cliffRock) * 0.85;
  }

  // ---- Machu Picchu Saddle Citadel (Authentic Sacred / Urban / Overlook Zoning) ----
  const cd = ellSD(x, z, CITADEL.x + 8, CITADEL.z, 155, 108);
  if (cd < 64) {
    const w = smooth(64, -12, cd);
    // Base plaza plateau at y = 122.0
    let target = CITADEL.y + fbm(x * 0.024, z * 0.024, 2) * 0.55;

    // Sacred Plaza & Three Windows shelf (+2.4 m on north-west ridge)
    const sacW = smooth(34, 8, boxSD(x, z, CITADEL.x + 2, CITADEL.z - 52, 26, 18, 8));
    target = lerp(target, CITADEL.y + 2.4, sacW);

    // Intihuatana elevated sacred knoll (+6.0 m on north mound)
    const intW = smooth(26, -2, ellSD(x, z, CITADEL.x + 46, CITADEL.z - 46, 20, 18));
    target = lerp(target, CITADEL.y + 6.0, intW);

    // Upper Guardhouse (Casa del Guardián) overlook terrace (+6.5 m on SW foreground ridge)
    const grdW = smooth(24, -2, boxSD(x, z, CITADEL.x - 84, CITADEL.z + 40, 18, 16, 6));
    target = lerp(target, CITADEL.y + 6.5, grdW);

    // Torreón & Royal Sector terrace (-1.4 m overlooking the Urubamba gorge)
    const torW = smooth(24, 0, boxSD(x, z, CITADEL.x + 16, CITADEL.z + 40, 22, 16, 6));
    target = lerp(target, CITADEL.y - 1.4, torW);

    // Eastern Urban Sector & 16 Ceremonial Fountains gently cascading east toward Huayna Picchu
    if (x > CITADEL.x + 42) {
      const urbT = smooth(CITADEL.x + 42, CITADEL.x + 112, x);
      const urbStep = Math.floor(urbT * 6) / 6;
      const urbZone = smooth(CITADEL.z - 22, CITADEL.z + 2, z) * smooth(CITADEL.z + 82, CITADEL.z + 58, z);
      target -= lerp(urbT, urbStep, 0.65) * 11.5 * urbZone;
    }

    h = lerp(h, target, w);
    if (cd < 6) {
      const gw = smooth(6, -22, cd);
      paint(o, PE.grass, 0.86 * gw);
      o.g = lerp(o.g, 0.88, gw);
    }
  }

  // ---- 16-Tier Sweeping Curved Inca Agricultural Terraces (Andenes) ----
  const ter = terraceAt(x, z);
  if (ter) {
    // Keep the elevated Guardhouse overlook clear of terrace drop
    const grdKeep = smooth(26, 10, boxSD(x, z, CITADEL.x - 84, CITADEL.z + 40, 16, 15, 6));
    const tw = ter.w * (1 - grdKeep * 0.92);
    if (tw > 1e-3) {
      h = lerp(h, ter.h, tw * 0.96);
      if (ter.stairW > 0.25) {
        paint(o, PE.stone, tw * ter.stairW * 0.88);
        o.g *= 1 - tw * ter.stairW * 0.85;
      } else if (ter.frac < 0.18) {
        // Vertical granite terrace wall riser
        paint(o, PE.stone, tw * 0.85);
        o.g *= 1 - tw * 0.75;
      } else {
        // Lush cultivated terrace tread (alternating vivid green crop & highland grass)
        const cropMix = ter.tier % 2 === 0 ? 0.72 : 0.42;
        paint(o, PE.crop, tw * cropMix);
        paint(o, PE.grass, tw * (1 - cropMix) * 0.85);
        o.g = lerp(o.g, 0.76, tw);
      }
    }
  }

  // ---- 6 Eastern Flank Terraces stepping down toward Huayna Picchu saddle ----
  const eastD = ellSD(x, z, CITADEL.x + 128, CITADEL.z - 12, 46, 62);
  if (eastD < 20 && x > CITADEL.x + 88) {
    const ew = smooth(20, -4, eastD) * smooth(CITADEL.x + 88, CITADEL.x + 104, x);
    const eu = sat((x - (CITADEL.x + 95)) / 54);
    const eTier = Math.floor(eu * 6);
    const eFrac = eu * 6 - eTier;
    const eH = 113 - (eTier + smooth(0, 0.18, eFrac)) * 3.4;
    h = lerp(h, eH, ew * 0.88);
    paint(o, eFrac < 0.22 ? PE.stone : PE.crop, ew * 0.78);
    o.g = lerp(o.g, eFrac < 0.22 ? 0.15 : 0.72, ew);
  }

  // ---- Aguas Calientes (Machu Picchu Pueblo) Two-Tier Riverside Terrace ----
  const vdMain = boxSD(x, z, VILLAGE.x, VILLAGE.z, 84, 56, 16);
  if (vdMain < 32) {
    const w = smooth(32, 0, vdMain);
    // Gentle two-tier slope rising slightly away from the river (+z side higher)
    const upperTier = smooth(VILLAGE.z + 12, VILLAGE.z + 22, z);
    const townY = lerp(19.5, 22.8, upperTier);
    h = lerp(h, townY, w);
    paint(o, PE.stone, w * 0.78);
    o.g *= 1 - w * 0.88;
  }

  o.h = h;

  // ---- Carve Roaring Urubamba River Channel & Rocky Banks ----
  carveRiver(o, URUBAMBA, x, z, {
    depth: 4.6, bank: 10.5, bankMat: PE.scree, bedMat: PE.mud, shore: 2.1, ragged: 0.88,
  });

  // ---- Narrow-Gauge Mountain Railway Ledge ----
  const rl = RAIL_LINE.near(x, z);
  if (rl.d < 8.5) {
    const a = smooth(8.5, 3.2, rl.d);
    const targetY = Math.max(12.5, ur.d < 175 ? ur.y + 7.4 : o.h);
    flatten(o, targetY, a * 0.88);
    paint(o, PE.scree, a * 0.92);
    o.g *= 1 - a;
  }

  // ---- Inca Trail Switchback Path (passing through Sun Gate up to Citadel) ----
  const tr = INCA_TRAIL.near(x, z);
  if (tr.d < 4.8) {
    const a = smooth(4.8, 1.7, tr.d);
    paint(o, PE.trail, a * 0.85);
    paint(o, PE.stone, a * 0.25);
    o.g *= 1 - a * 0.88;
  }
  // Seat the stair after all other grades, including the Inca trail.
  if(ter && ter.stairW>0){
    const a=TERRACE_ARC,t=clamp((ter.r-a.rInner)/(a.rOuter-a.rInner),0,1);
    const w=ter.stairW*smooth(a.rInner-5,a.rInner,ter.r)*smooth(a.rOuter+6,a.rOuter,ter.r);
    o.h=lerp(o.h,a.topY-t*a.tiers*a.drop-1.05,w);
  }
}
