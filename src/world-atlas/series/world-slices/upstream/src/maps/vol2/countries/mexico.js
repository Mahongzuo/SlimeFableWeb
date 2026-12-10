// Mexico: Complete Chichen Itza archaeological complex (El Castillo, Great Ballcourt & Temple of
// the Jaguars, El Caracol Observatory, Temple of the Warriors & Group of a Thousand Columns),
// Ik Kil-style Sacred Cenote with carved spiral rim staircase & lianas, vibrant Guanajuato/Valladolid
// Colonial Pueblo (Baroque twin-tower Parroquia, Zocalo Kiosco & fountain, Portales arcades,
// Casa Patio artisan markets, Guanajuato stucco townhouses & crisscrossing papel picado banners),
// Sierra Madre red-rock mesas & blue agave valley, macaws, and Subterranean Cenote Cavern.
import { M } from '../../../world/geo.js';
import {
  S, C, walls, flatRoof, gableRoof, hipRoof, windowAt, doorAt, windowGrid, balconyAt,
  awning, signBoard, cable, bench, table, chair, umbrella, pot, barrel, crate,
  lampPost, stoneWall, bicycle,
} from '../../../world/kit.js';
import {
  PYRAMID, BALLCOURT, WARRIORS, CARACOL, CENOTE, TOWN, ZOCALO, HACIENDA,
  MAIN_ROAD, JUNGLE_ROAD, CENOTE_PATH, SACBE_CENOTE, TOWN_STREETS, ARROYO,
} from '../layout/mexico.js';
import { Path, BACT } from '../../../world/life.js';
import { scatter } from '../../../world/vegetation.js';
import {
  rock, cavityFrame, caveShell, chamberLamp, streetLoop, linePoints, ovalPoints, stroll, mill, stall,
} from '../../../world/countries/common.js';
import { rng, TAU, lerp } from '../../../lib/math.js';
import { halfWidth } from '../../../layout/common.js';

// ---- Shared Material Palettes -----------------------------------------------
const MAYA_LIGHT = S([0.67, 0.61, 0.49], M.ASHLAR, 0.45);
const MAYA_STONE = S([0.58, 0.52, 0.41], M.ASHLAR, 0.56);
const MAYA_DARK = S([0.45, 0.40, 0.31], M.ASHLAR, 0.68);
const MAYA_CARVED = S([0.53, 0.47, 0.36], M.PYRAMID, 0.60);
const MAYA_MOSS = S([0.34, 0.37, 0.23], M.ROCK, 0.72);
const VOID_DARK = S([0.032, 0.026, 0.022], M.PLAIN, 0.9);

const CANTERA_ROSA = S([0.74, 0.46, 0.37], M.ASHLAR, 0.45);
const CANTERA_TRIM = S([0.86, 0.76, 0.60], M.ASHLAR, 0.42);
const CANTERA_DARK = S([0.56, 0.35, 0.28], M.ASHLAR, 0.58);
const TALAVERA_BLUE = S([0.07, 0.28, 0.62], M.ROOF_TILE, 0.32);
const TALAVERA_GOLD = S([0.92, 0.68, 0.10], M.ROOF_TILE, 0.28);
const COPPER_GREEN = S([0.14, 0.45, 0.37], M.METAL, 0.45);
const IRON_DARK = S([0.06, 0.065, 0.072], M.METAL, 0.5);
const GOLD_MET = S([0.96, 0.72, 0.20], M.GOLD, 0.22);

const PUEBLO_COLS = [
  [0.92, 0.60, 0.05], // marigold
  [0.10, 0.26, 0.68], // cobalt blue
  [0.82, 0.29, 0.14], // terracotta
  [0.80, 0.09, 0.36], // vibrant magenta
  [0.06, 0.54, 0.58], // turquoise
  [0.86, 0.68, 0.14], // ochre
  [0.86, 0.36, 0.28], // coral rose
  [0.56, 0.12, 0.46], // bougainvillea plum
  [0.88, 0.80, 0.66], // warm colonial cream
  [0.14, 0.46, 0.32], // jalisco jade
];

const PAPEL_COLS = [
  [0.95, 0.08, 0.44], // fiesta magenta
  [0.05, 0.72, 0.76], // bright turquoise
  [0.98, 0.76, 0.04], // marigold yellow
  [0.96, 0.34, 0.04], // orange
  [0.58, 0.12, 0.86], // royal purple
  [0.14, 0.76, 0.28], // lime green
  [0.88, 0.10, 0.14], // crimson red
];

const facing = (dx, dz) => Math.atan2(dx, dz);

// ---- Mayan Architectural Helpers --------------------------------------------

// Chamfered 8-point horizontal ring CCW seen from above (outward normals in g.loft)
function chamferRing(hw, hd, y, c) {
  const cc = Math.min(c, hw * 0.4, hd * 0.4);
  return [
    [-hw + cc, y, hd], [hw - cc, y, hd],
    [hw, y, hd - cc], [hw, y, -hd + cc],
    [hw - cc, y, -hd], [-hw + cc, y, -hd],
    [-hw, y, -hd + cc], [-hw, y, hd - cc],
  ];
}

// Battered Mayan limestone tier with chamfered corners and crisp top cornice
function batteredTier(g, y0, h, hw0, hd0, batter, chamfer, bodyStyle = MAYA_STONE, trimStyle = MAYA_LIGHT) {
  const hw1 = Math.max(0.6, hw0 - batter);
  const hd1 = Math.max(0.6, hd0 - batter);
  g.style(bodyStyle);
  g.loft([chamferRing(hw0, hd0, y0, chamfer), chamferRing(hw1, hd1, y0 + h, chamfer * 0.9)], {
    closed: true, caps: true, smooth: false, flip: false,
  });
  // Projecting upper Mayan cornice molding
  g.style(trimStyle);
  g.loft([chamferRing(hw1 + 0.14, hd1 + 0.14, y0 + h - 0.34, chamfer * 0.92), chamferRing(hw1 + 0.22, hd1 + 0.22, y0 + h + 0.03, chamfer * 0.94)], {
    closed: true, caps: true, smooth: false, flip: false,
  });
}

// Angled stone balustrade (alfarda) between two Z/Y endpoints
function balustrade(g, x, y0, z0, y1, z1, width = 1.15, thick = 1.05, style = MAYA_DARK) {
  const hw = width * 0.5;
  const r0 = [
    [x - hw, y0, z0], [x + hw, y0, z0],
    [x + hw, y0 + thick, z0 - 0.35], [x - hw, y0 + thick, z0 - 0.35],
  ];
  const r1 = [
    [x - hw, y1, z1], [x + hw, y1, z1],
    [x + hw, y1 + thick * 0.9, z1 - 0.35], [x - hw, y1 + thick * 0.9, z1 - 0.35],
  ];
  g.style(style);
  g.loft([r0, r1], { closed: true, caps: true, smooth: false, flip: true });
}

// Sculpted Feathered Serpent (Kukulcan) stone head facing +z at foot of pyramid balustrades
function kukulcanHead(g, x, y, z, scale = 1.0) {
  g.at(x, y, z, 0, () => {
    // Carved stone pedestal plinth
    g.style(MAYA_DARK);
    g.rbox(0, -0.2, 0, 2.05, 0.55, 2.8, 0.1);
    // Lower jaw projecting forward
    g.style(MAYA_CARVED);
    g.rbox(0, 0.32, 0.65, 1.52, 0.42, 1.85, 0.12);
    // Deep open maw cavity
    g.style(VOID_DARK);
    g.box(0, 0.68, 0.55, 1.18, 0.58, 1.35);
    // Sculpted limestone fangs & forked tongue inside gaping jaws
    g.style(MAYA_LIGHT);
    for (const sx of [-0.46, -0.2, 0.2, 0.46]) {
      g.cylinder(sx, 0.80, 1.24, 0.012, 0.055, 0.32, 5);
      g.cylinder(sx, 0.72, 1.20, 0.05, 0.012, 0.22, 5);
    }
    g.style(MAYA_STONE);
    g.rbox(0, 0.72, 1.38, 0.48, 0.12, 0.52, 0.04);
    // Heavy upper snout, flared nostrils & upturned Mayan nose scroll
    g.style(MAYA_STONE);
    g.rbox(0, 1.12, 0.45, 1.66, 0.72, 2.05, 0.16);
    g.style(MAYA_LIGHT);
    g.rbox(0, 1.65, 1.22, 1.38, 0.42, 0.62, 0.14);
    g.rbox(0, 1.98, 1.05, 0.86, 0.36, 0.52, 0.12);
    // Pronounced carved brow ridges & spiral stone eyes
    g.style(MAYA_DARK);
    for (const s of [-1, 1]) {
      g.rbox(s * 0.74, 1.66, 0.35, 0.36, 0.36, 0.72, 0.1);
      g.style(MAYA_LIGHT);
      g.sphere(s * 0.84, 1.54, 0.45, 0.22, 0.22, 0.24, 8, 6);
      g.style(MAYA_DARK);
      g.sphere(s * 0.94, 1.54, 0.52, 0.10, 0.10, 0.10, 6, 4);
    }
    // Fan-shaped carved Feathered Collar (plumed ruff) radiating behind the head
    const plumes = 9;
    for (let i = 0; i < plumes; i++) {
      const a = -Math.PI * 0.52 + (i / (plumes - 1)) * Math.PI * 1.04;
      g.at(0, 1.28, -0.58, 0, () => {
        g.style(i % 2 === 0 ? MAYA_LIGHT : MAYA_CARVED);
        g.rbox(0, 0.88, 0, 0.34, 1.15, 0.32, 0.08);
      }, 1, 0, a);
    }
    // Thick scaly neck block joining the balustrade
    g.style(MAYA_DARK);
    g.rbox(0, 0.32, -0.95, 1.72, 1.65, 1.15, 0.18);
  }, scale);
}

// Carved Feathered Serpent entrance column (used in El Castillo, Warriors & Jaguar temples)
function serpentColumn(g, x, y, z, h = 3.2) {
  g.at(x, y, z, 0, () => {
    g.style(MAYA_LIGHT);
    // Resting serpent head at column base facing +z
    g.rbox(0, 0, 0.45, 0.78, 0.65, 1.1, 0.12);
    // Cylindrical carved shaft
    g.style(MAYA_CARVED);
    g.cylinder(0, 0, 0, 0.34, 0.31, h, 10);
    // Carved capital block
    g.style(MAYA_LIGHT);
    g.rbox(0, h - 0.24, 0, 0.86, 0.28, 0.86, 0.05);
    // Vertical curving tail rattle behind shaft
    g.style(MAYA_DARK);
    g.box(0, 0.2, -0.45, 0.42, h * 0.78, 0.32);
    g.rbox(0, h * 0.78, -0.52, 0.46, 0.55, 0.45, 0.08);
  });
}

// ---- 1. Complete Archaeological Complex of Chichen Itza ---------------------
function chichenItza(ctx) {
  const rot = 0.16;

  // ======== A. El Castillo (Temple of Kukulcan) ========
  {
    const { x, z } = PYRAMID;
    const y = ctx.h(x, z);
    const g = ctx.geo(x, z);
    const det = ctx.detail(x, z);
    const baseW = 58;
    const tiers = 9;
    const tierH = 2.72;
    const topY = tiers * tierH;

    ctx.clear(x, z, 86, 82, rot);
    for (let k = 0; k < tiers; k++) {
      const hw = (baseW - k * 4.25) * 0.51;
      ctx.block(x, z, hw, hw, rot, y + (k + 1) * tierH);
    }
    ctx.block(x, z, 7.6, 7.6, rot, y + topY + 8.5);

    g.at(x, y, z, rot, () => {
      // Ceremonial basal limestone apron
      g.style(MAYA_DARK);
      g.rbox(0, -0.45, 0, baseW + 8, 0.62, baseW + 8, 0.14);

      // 9 battered stepped limestone terraces with recessed Mayan tablero panels & rounded corners
      for (let t = 0; t < tiers; t++) {
        const hw = (baseW - t * 4.25) * 0.5;
        const ty = t * tierH;
        const bodySt = t === 0 ? MAYA_CARVED : t % 2 === 0 ? MAYA_STONE : MAYA_CARVED;
        batteredTier(g, ty, tierH, hw, hw, 0.52, 1.15, bodySt, MAYA_LIGHT);

        // Recessed Mayan tablero moldings along all 4 faces (left & right of central stair)
        const wingStart = 6.2;
        const wingEnd = hw - 1.55;
        if (wingEnd - wingStart > 1.6) {
          const panels = wingEnd - wingStart > 11 ? 3 : wingEnd - wingStart > 5.5 ? 2 : 1;
          const span = (wingEnd - wingStart) / panels;
          for (let side = 0; side < 4; side++) {
            g.at(0, ty, 0, (side * Math.PI) / 2, () => {
              const fz = hw - 0.28;
              for (const lr of [-1, 1]) {
                for (let p = 0; p < panels; p++) {
                  const px = lr * (wingStart + (p + 0.5) * span);
                  const pw = Math.max(0.8, span - 0.65);
                  // Projecting frame molding
                  g.style(MAYA_LIGHT);
                  g.box(px, 0.42, fz + 0.08, pw + 0.36, tierH - 0.84, 0.22);
                  // Dark recessed tablero panel inside frame
                  g.style(MAYA_DARK);
                  g.box(px, 0.62, fz + 0.17, pw - 0.12, tierH - 1.24, 0.12);
                }
              }
            });
          }
        }
      }

      // 4 monumental staircases climbing all 4 faces + alfarda balustrades + 8 Kukulcan heads
      const steps = 38;
      const stairW = 9.4;
      const zBot = baseW * 0.5 + 2.6;
      const zTop = 7.4;
      for (let side = 0; side < 4; side++) {
        g.at(0, 0, 0, (side * Math.PI) / 2, () => {
          // Solid sloping stone ramp beneath steps so side views stay watertight
          g.style(MAYA_DARK);
          const rampBot = [
            [-stairW * 0.5, 0, zBot], [stairW * 0.5, 0, zBot],
            [stairW * 0.5, 0, zTop - 2.0], [-stairW * 0.5, 0, zTop - 2.0],
          ];
          const rampTop = [
            [-stairW * 0.5, topY - 0.2, zTop + 0.3], [stairW * 0.5, topY - 0.2, zTop + 0.3],
            [stairW * 0.5, topY - 0.2, zTop - 2.2], [-stairW * 0.5, topY - 0.2, zTop - 2.2],
          ];
          g.loft([rampBot, rampTop], { closed: true, caps: true, smooth: false, flip: false });

          // Crisp individual step risers
          const stepH = topY / steps;
          const stepD = (zBot - zTop) / steps;
          for (let k = 0; k < steps; k++) {
            const sy = k * stepH;
            const sz = zBot - k * stepD;
            g.style(k % 2 === 0 ? MAYA_LIGHT : MAYA_STONE);
            g.box(0, sy, sz - stepD * 0.4, stairW, stepH + 0.04, stepD + 0.45);
          }

          // Wide angled stone balustrades (alfardas) flanking the staircase
          for (const sx of [-5.28, 5.28]) {
            balustrade(g, sx, 0, zBot + 0.4, topY, zTop + 0.15, 1.18, 1.15, MAYA_LIGHT);
            // Sculpted Feathered Serpent (Kukulcan) head at foot of every balustrade (8 total!)
            const isPrimary = side === 0 || side === 2;
            kukulcanHead(g, sx, 0, zBot + 1.55, isPrimary ? 1.18 : 0.92);
          }
        });
      }

      // Detailed Summit Temple of Kukulcan
      g.at(0, topY, 0, 0, () => {
        // Stepped summit stylobate plinth
        g.style(MAYA_LIGHT);
        g.rbox(0, 0, 0, 14.4, 0.65, 14.4, 0.14);
        // Battered lower temple sanctuary walls
        batteredTier(g, 0.65, 3.85, 6.65, 6.65, 0.24, 0.35, MAYA_STONE, MAYA_LIGHT);
        // Recessed Mayan triple-bay main entrance (+z) with carved Feathered Serpent columns
        g.style(VOID_DARK);
        g.box(0, 0.65, 6.18, 6.2, 3.1, 1.2);
        serpentColumn(g, -1.35, 0.65, 6.45, 3.15);
        serpentColumn(g, 1.35, 0.65, 6.45, 3.15);
        // Carved stone door lintels over the triple bay
        g.style(MAYA_DARK);
        g.rbox(0, 3.78, 6.48, 6.8, 0.42, 0.85, 0.06);
        // Recessed single portals on E, S, W faces
        for (let s = 1; s < 4; s++) {
          g.at(0, 0.65, 0, (s * Math.PI) / 2, () => {
            g.style(VOID_DARK);
            g.box(0, 0, 6.38, 2.8, 2.95, 0.65);
            g.style(MAYA_LIGHT);
            g.box(-1.62, 0, 6.55, 0.46, 3.05, 0.35);
            g.box(1.62, 0, 6.55, 0.46, 3.05, 0.35);
            g.rbox(0, 3.0, 6.58, 3.9, 0.42, 0.48, 0.05);
          });
        }
        // Projecting medial triple-cornice molding
        g.style(MAYA_LIGHT);
        g.rbox(0, 4.48, 0, 13.7, 0.32, 13.7, 0.08);
        g.style(MAYA_DARK);
        g.rbox(0, 4.78, 0, 13.3, 0.24, 13.3, 0.06);
        // Upper carved frieze zone with relief blocks & Mayan stepped fret panels
        batteredTier(g, 5.0, 1.85, 6.55, 6.55, 0.16, 0.28, MAYA_CARVED, MAYA_LIGHT);
        for (let s = 0; s < 4; s++) {
          g.at(0, 5.15, 0, (s * Math.PI) / 2, () => {
            for (let k = -4; k <= 4; k++) {
              g.style(k % 2 === 0 ? MAYA_LIGHT : MAYA_DARK);
              g.box(k * 1.32, 0.15, 6.56, 0.72, 1.15, 0.26);
              if (k % 2 === 0) g.box(k * 1.32, 0.42, 6.66, 0.38, 0.56, 0.16);
            }
          });
        }
        // Decorative Mayan roof-comb (cresteria) & stepped battlements (almenas)
        g.style(MAYA_LIGHT);
        for (let s = 0; s < 4; s++) {
          g.at(0, 6.88, 0, (s * Math.PI) / 2, () => {
            for (let k = -4; k <= 4; k++) {
              const px = k * 1.48;
              g.box(px, 0, 6.38, 0.74, 0.55, 0.26);
              g.box(px, 0.55, 6.38, 0.42, 0.45, 0.24);
              g.box(px, 1.00, 6.38, 0.18, 0.26, 0.22);
            }
          });
        }
      });
    });

    // Ceremonial plaza sign & carved Maya stelae on the western plaza approach
    det.at(x, y, z, rot, () => {
      if (ctx.world.atlas.mxChichen) {
        det.style(MAYA_DARK);
        det.rbox(-39, 0, 22, 4.9, 1.35, 0.65, 0.1);
        signBoard(det, ctx.world.atlas.mxChichen, -39, 2.35, 22.25, 4.5, 0.96);
      }
      // Corner carved stone stelae & incense braziers framing the Grand Plaza
      for (const [sx, sz] of [[-38, -28], [38, -28], [-38, 34], [38, 34]]) {
        det.style(MAYA_CARVED);
        det.rbox(sx, 0, sz, 1.6, 0.55, 1.6, 0.1);
        det.rbox(sx, 0.55, sz, 0.95, 2.6, 0.55, 0.12);
        det.style(MAYA_LIGHT);
        det.cylinder(sx, 3.15, sz, 0.42, 0.55, 0.42, 8);
      }
    });
  }

  // ======== B. Great Ballcourt (Juego de Pelota) & Temple of the Jaguars ========
  {
    const { x, z } = BALLCOURT;
    const y = ctx.h(x, z);
    const g = ctx.geo(x, z);
    ctx.clear(x, z, 48, 30, rot);
    ctx.block(x, z, 36, 17, rot, y + 10);

    g.at(x, y, z, rot, () => {
      const courtL = 54;
      const wallZ = 14.5; // inner court width ~23m between walls
      const wallH = 8.4;

      // Twin monumental parallel limestone walls
      for (const s of [-1, 1]) {
        // Main high vertical wall body
        g.style(MAYA_STONE);
        g.rbox(0, -0.4, s * wallZ, courtL, wallH + 0.4, 5.8, 0.16);
        // Upper projecting cornice molding
        g.style(MAYA_LIGHT);
        g.rbox(0, wallH - 0.65, s * wallZ, courtL + 0.6, 0.72, 6.3, 0.1);
        // Exterior stepped terrace backing on outer side
        g.style(MAYA_DARK);
        g.rbox(0, -0.4, s * (wallZ + 3.8), courtL - 2, 4.4, 2.8, 0.14);
        g.rbox(0, -0.4, s * (wallZ + 5.6), courtL - 6, 2.2, 2.0, 0.12);

        // Sloping inner stone bench (talud) along the base of the court face
        const zWall = s * (wallZ - 2.9);
        const zBench = s * (wallZ - 6.3);
        const lowZ0 = Math.min(zWall, zBench);
        const lowZ1 = Math.max(zWall, zBench);
        g.style(MAYA_CARVED);
        // Vertical lower relief apron (0..1.1m)
        g.box(0, -0.2, (lowZ0 + lowZ1) * 0.5, courtL - 1.0, 1.15, Math.abs(zWall - zBench));
        // Sloped talud top ramp rising toward wall face (1.1..2.8m)
        const hl = (courtL - 1.0) * 0.5;
        const pWallLo = [[-hl, 1.1, zWall], [hl, 1.1, zWall]];
        const pWallHi = [[-hl, 2.9, zWall], [hl, 2.9, zWall]];
        const pBenchHi = [[-hl, 1.1, zBench], [hl, 1.1, zBench]];
        if (s > 0) g.quad(pBenchHi[0], pBenchHi[1], pWallHi[1], pWallHi[0]);
        else g.quad(pWallHi[0], pWallHi[1], pBenchHi[1], pBenchHi[0]);
        // Carved stone relief tablets embedded along the lower bench face
        g.style(MAYA_DARK);
        for (let k = -4; k <= 4; k++) {
          g.box(k * 5.4, 0.25, zBench - s * 0.08, 3.6, 0.72, 0.14);
        }

        // Carved circular stone Ballcourt Hoop (tlachtemalacatl) mounted vertically high on inner wall!
        const hoopY = 6.2;
        const hoopZ = s * (wallZ - 3.65);
        g.style(MAYA_LIGHT);
        // Tenon stone anchored into wall
        g.box(0, hoopY - 0.35, s * (wallZ - 3.0), 0.55, 0.7, 1.1);
        // Vertical circular stone ring (in X-Y plane, perpendicular to court length)
        const ringPts = [];
        for (let k = 0; k <= 16; k++) {
          const a = (k / 16) * TAU;
          ringPts.push([Math.cos(a) * 0.72, hoopY + Math.sin(a) * 0.72, hoopZ]);
        }
        g.tube(ringPts, 0.21, 7, { caps: false, up: [0, 0, 1] });
      }

      // Ornate North & South End Temples closing the I-shaped ballcourt
      for (const s of [-1, 1]) {
        g.at(s * 31.5, 0, 0, s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, () => {
          // Stepped temple platform
          batteredTier(g, -0.3, 2.8, 12.5, 4.6, 0.35, 0.3, MAYA_STONE, MAYA_LIGHT);
          // Front steps descending into the court
          for (let k = 0; k < 7; k++) {
            g.style(k % 2 === 0 ? MAYA_LIGHT : MAYA_STONE);
            g.box(0, k * 0.38, 4.9 - k * 0.32, 9.0, 0.40, 0.55);
          }
          // Columned sanctuary portico
          g.style(MAYA_STONE);
          g.rbox(0, 2.5, -1.6, 15.0, 3.8, 3.8, 0.12);
          g.style(VOID_DARK);
          g.box(0, 2.5, 0.18, 10.8, 3.0, 0.65);
          // Row of 4 carved square Mayan portico columns
          g.style(MAYA_LIGHT);
          for (const px of [-4.2, -1.4, 1.4, 4.2]) {
            g.box(px, 2.5, 1.15, 0.68, 3.15, 0.68);
          }
          // Upper entablature frieze & roof-comb cresting
          g.style(MAYA_CARVED);
          g.rbox(0, 5.65, -0.2, 16.0, 1.45, 5.6, 0.12);
          g.style(MAYA_LIGHT);
          g.rbox(0, 7.05, -0.2, 16.6, 0.35, 6.0, 0.08);
          for (let k = -5; k <= 5; k++) {
            g.box(k * 1.45, 7.4, 2.45, 0.52, 0.65, 0.22);
          }
        });
      }

      // Temple of the Jaguars perched dramatically atop the south-east ballcourt wall!
      g.at(19.5, wallH, wallZ, Math.PI, () => {
        // Raised upper platform on the wall crest
        batteredTier(g, 0, 1.4, 6.2, 5.2, 0.25, 0.25, MAYA_CARVED, MAYA_LIGHT);
        // Sanctuary body
        g.style(MAYA_STONE);
        g.rbox(0, 1.4, -0.6, 10.2, 4.0, 7.6, 0.14);
        g.style(VOID_DARK);
        g.box(0, 1.4, 3.15, 5.6, 3.1, 0.8);
        // Twin Feathered Serpent entrance columns overlooking the ballcourt
        serpentColumn(g, -1.35, 1.4, 3.45, 3.15);
        serpentColumn(g, 1.35, 1.4, 3.45, 3.15);
        // Upper frieze with carved jaguar-shield medallions & roof-comb
        g.style(MAYA_DARK);
        g.rbox(0, 5.15, -0.5, 10.8, 1.65, 8.2, 0.12);
        g.style(MAYA_LIGHT);
        g.rbox(0, 6.75, -0.5, 11.4, 0.38, 8.8, 0.08);
        for (let k = -3; k <= 3; k++) {
          g.cylinder(k * 1.45, 5.95, 3.65, 0.38, 0.38, 0.2, 8);
          g.box(k * 1.5, 7.12, 3.6, 0.55, 0.72, 0.24);
        }
      });
    });
  }

  // ======== C. Temple of the Warriors & Group of a Thousand Columns ========
  {
    const { x, z } = WARRIORS;
    const y = ctx.h(x, z);
    const g = ctx.geo(x, z);
    const det = ctx.detail(x, z);
    ctx.clear(x - 10, z + 18, 48, 56, rot);
    ctx.block(x, z, 16, 16, rot, y + 16);

    g.at(x, y, z, rot, () => {
      // 4 battered stepped Mayan pyramid tiers (30x30m base rising 11.2m)
      const wTiers = 4, wTierH = 2.8, wTop = wTiers * wTierH;
      for (let t = 0; t < wTiers; t++) {
        const hw = 15.2 - t * 2.15;
        batteredTier(g, t * wTierH - (t === 0 ? 0.3 : 0), wTierH + (t === 0 ? 0.3 : 0), hw, hw, 0.42, 0.75, t % 2 === 0 ? MAYA_STONE : MAYA_CARVED, MAYA_LIGHT);
        // Carved tablero frieze panels on each tier
        for (let s = 0; s < 4; s++) {
          g.at(0, t * wTierH, 0, (s * Math.PI) / 2, () => {
            g.style(MAYA_DARK);
            g.box(0, 0.65, hw - 0.18, hw * 1.35, wTierH - 1.35, 0.18);
          });
        }
      }

      // Monumental west-facing (-x) staircase climbing to the Warriors summit
      g.at(0, 0, 0, -Math.PI * 0.5, () => {
        const stSteps = 22;
        const z0 = 18.8, z1 = 7.4;
        for (let k = 0; k < stSteps; k++) {
          const u = k / stSteps;
          g.style(k % 2 === 0 ? MAYA_LIGHT : MAYA_STONE);
          g.box(0, u * wTop, lerp(z0, z1, u), 9.6, (wTop / stSteps) + 0.06, 0.92);
        }
        for (const sx of [-5.35, 5.35]) {
          balustrade(g, sx, 0, z0 + 0.4, wTop, z1, 1.05, 1.0, MAYA_LIGHT);
          kukulcanHead(g, sx, 0, z0 + 1.25, 0.86);
        }
      });

      // Summit Temple of the Warriors sanctuary + sculpted Chacmool altar
      g.at(0, wTop, 0, -Math.PI * 0.5, () => {
        g.style(MAYA_STONE);
        g.rbox(0, 0, -1.8, 14.5, 4.2, 9.2, 0.14);
        g.style(VOID_DARK);
        g.box(0, 0, 2.75, 6.4, 3.2, 0.7);
        serpentColumn(g, -1.65, 0, 3.05, 3.25);
        serpentColumn(g, 1.65, 0, 3.05, 3.25);
        // Outer warrior colonnade pillars on summit fore-terrace
        g.style(MAYA_LIGHT);
        for (const px of [-5.2, -3.2, 3.2, 5.2]) g.box(px, 0, 4.6, 0.62, 3.4, 0.62);
        // Frieze & roof-comb
        g.style(MAYA_DARK);
        g.rbox(0, 4.1, -1.6, 15.2, 1.25, 9.8, 0.1);
        g.style(MAYA_LIGHT);
        for (let k = -4; k <= 4; k++) g.box(k * 1.65, 5.35, 3.1, 0.55, 0.65, 0.24);

        // Sculpted reclining Chacmool stone altar figure centered at top of the stairs!
        g.at(0, 0, 5.85, 0, () => {
          g.style(MAYA_LIGHT);
          g.rbox(0, 0, 0, 2.1, 0.38, 1.25, 0.08);       // stone base slab
          g.style(MAYA_CARVED);
          g.rbox(0, 0.36, 0, 1.55, 0.58, 0.72, 0.16);    // reclining torso
          g.rbox(0.58, 0.72, 0, 0.48, 0.62, 0.68, 0.14); // raised knees
          g.rbox(-0.56, 0.82, 0, 0.42, 0.68, 0.56, 0.14); // raised chest & shoulders
          g.style(MAYA_LIGHT);
          g.sphere(-0.58, 1.62, 0.06, 0.26, 0.30, 0.26, 8, 6); // turned stone head facing stairs
          g.cylinder(0.05, 0.92, 0, 0.32, 0.36, 0.22, 10);     // offering bowl on belly
        });
      });

      // Group of a Thousand Columns (Grupo de las Mil Columnas) — 78 carved limestone pillars!
      const rCol = rng(7104);
      // Raised L-shaped colonnade terrace platform wrapping the West front & South flank
      g.style(MAYA_DARK);
      g.rbox(-24.5, -0.35, 2.0, 14.5, 0.75, 34.0, 0.12);
      g.rbox(-5.5, -0.35, 37.0, 52.0, 0.75, 22.0, 0.12);

      // West colonnade: 4 rows x 8 columns = 32 square carved warrior pillars
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 8; j++) {
          const px = -19.2 - i * 3.4;
          const pz = -12.5 + j * 4.0;
          const broken = rCol.chance(0.18) ? rCol.range(1.6, 3.1) : rCol.range(3.6, 4.15);
          det.at(x, y, z, rot, () => {
            det.style(MAYA_LIGHT);
            det.box(px, 0.35, pz, 0.96, 0.28, 0.96);
            det.style((i + j) % 2 === 0 ? MAYA_STONE : MAYA_CARVED);
            det.box(px, 0.62, pz, 0.76, broken, 0.76);
            if (broken > 3.5) {
              det.style(MAYA_LIGHT);
              det.box(px, 0.62 + broken, pz, 0.98, 0.24, 0.98);
            }
          });
        }
      }

      // South colonnade: 4 rows x 12 columns = 48 cylindrical & square limestone pillars
      for (let i = 0; i < 12; i++) {
        for (let j = 0; j < 4; j++) {
          const px = -28.0 + i * 4.15;
          const pz = 29.5 + j * 4.4;
          const broken = rCol.chance(0.24) ? rCol.range(1.4, 3.0) : rCol.range(3.5, 4.05);
          det.at(x, y, z, rot, () => {
            det.style(MAYA_LIGHT);
            det.box(px, 0.35, pz, 0.92, 0.26, 0.92);
            det.style((i + j) % 2 === 0 ? MAYA_CARVED : MAYA_STONE);
            if (j % 2 === 0) det.cylinder(px, 0.60, pz, 0.38, 0.35, broken, 9);
            else det.box(px, 0.60, pz, 0.72, broken, 0.72);
            if (broken > 3.45) {
              det.style(MAYA_LIGHT);
              det.box(px, 0.60 + broken, pz, 0.94, 0.22, 0.94);
            }
          });
        }
      }
    });
  }

  // ======== D. El Caracol (Mayan Circular Astronomical Observatory) ========
  {
    const { x, z } = CARACOL;
    const y = ctx.h(x, z);
    const g = ctx.geo(x, z);
    ctx.clear(x, z, 42, 34, rot);
    ctx.block(x, z, 19, 15, rot, y + 18);

    g.at(x, y, z, rot, () => {
      // Lower massive rectangular battered limestone basal platform (36 x 28m, h = 4.2m)
      batteredTier(g, -0.4, 4.6, 18.2, 14.2, 0.55, 0.7, MAYA_STONE, MAYA_LIGHT);
      // Grand west-facing ceremonial staircase descending from lower platform
      g.at(0, 0, 0, -Math.PI * 0.5, () => {
        for (let k = 0; k < 12; k++) {
          g.style(k % 2 === 0 ? MAYA_LIGHT : MAYA_STONE);
          g.box(0, k * 0.35, 22.8 - k * 0.42, 11.2, 0.38, 0.65);
        }
        for (const sx of [-6.1, 6.1]) balustrade(g, sx, 0, 23.0, 4.2, 18.0, 1.0, 0.95, MAYA_DARK);
        // Small carved mid-stairway vaulted incense shrine
        g.style(MAYA_CARVED);
        g.rbox(0, 1.6, 20.4, 2.8, 2.4, 2.2, 0.1);
        g.style(VOID_DARK);
        g.box(0, 1.7, 21.48, 1.3, 1.5, 0.22);
      });

      // Upper recessed rectangular platform (22 x 18m, h = 3.0m)
      const uY = 4.2;
      batteredTier(g, uY, 3.0, 11.2, 9.2, 0.42, 0.55, MAYA_CARVED, MAYA_LIGHT);
      // Upper west staircase
      g.at(0, uY, 0, -Math.PI * 0.5, () => {
        for (let k = 0; k < 8; k++) {
          g.style(k % 2 === 0 ? MAYA_LIGHT : MAYA_STONE);
          g.box(0, k * 0.37, 14.2 - k * 0.38, 7.6, 0.40, 0.58);
        }
        for (const sx of [-4.2, 4.2]) balustrade(g, sx, 0, 14.3, 3.0, 11.1, 0.85, 0.85, MAYA_DARK);
      });

      // Circular stepped cylindrical stone tower & partially ruined hemispherical observatory dome!
      const tY = uY + 3.0;
      // 2-step circular stone base plinth
      g.style(MAYA_DARK);
      g.cylinder(0, tY, 0, 7.6, 7.4, 0.72, 24);
      g.style(MAYA_LIGHT);
      g.cylinder(0, tY + 0.72, 0, 7.1, 6.9, 0.65, 24);

      // Main cylindrical stone tower drum with battered profile & twin projecting 5-member Mayan cornices
      const dY = tY + 1.37;
      g.style(MAYA_STONE);
      g.lathe(0, dY, 0, [
        [6.45, 0], [6.28, 3.8], [6.72, 4.0], [6.78, 4.45],
        [6.35, 4.6], [6.74, 4.82], [6.80, 5.25], [6.25, 5.42], [6.12, 6.15],
      ], 28, { smooth: false });

      // 4 cardinal recessed Mayan doorways around the cylindrical drum
      for (let side = 0; side < 4; side++) {
        g.at(0, dY, 0, (side * Math.PI) / 2, () => {
          g.style(VOID_DARK);
          g.box(0, 0.1, 6.22, 1.9, 2.75, 0.65);
          g.style(MAYA_LIGHT);
          g.box(0, 2.85, 6.32, 2.6, 0.42, 0.52);
        });
      }

      // Upper recessed astronomical turret pierced by narrow celestial slit windows!
      const uTY = dY + 6.15;
      g.style(MAYA_CARVED);
      g.cylinder(0, uTY, 0, 4.85, 4.65, 3.35, 24);
      g.style(MAYA_LIGHT);
      g.cylinder(0, uTY + 3.1, 0, 5.05, 5.05, 0.34, 24);
      // Celestial Venus & solstice sightline slit windows around upper observatory chamber
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.25;
        g.at(0, uTY + 0.9, 0, a, () => {
          g.style(VOID_DARK);
          g.box(0, 0, 4.74, 0.58, 1.55, 0.42);
          g.style(MAYA_LIGHT);
          g.box(0, 1.55, 4.82, 1.05, 0.24, 0.35);
        });
      }

      // Partially ruined hemispherical observatory dome (authentic weathered Caracol silhouette)
      const domeY = uTY + 3.44;
      g.style(MAYA_STONE);
      // Intact western/southern arc of hemispherical masonry cupola
      g.lathe(0, domeY, 0, [
        [4.55, 0], [4.32, 0.95], [3.75, 1.85], [2.75, 2.55], [1.45, 3.0],
      ], 18, { a0: 0.35, a1: TAU - 1.15, smooth: false });
      // Ruined jagged masonry blocks & broken stone crest crowning the dome rim
      const rCar = rng(7188);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        const ruined = a > TAU - 1.2 || a < 0.38;
        const rad = ruined ? 4.35 : 3.45;
        const by = domeY + (ruined ? rCar.range(0.1, 1.1) : rCar.range(1.6, 2.6));
        g.style(i % 2 === 0 ? MAYA_LIGHT : MAYA_DARK);
        g.at(Math.cos(a) * rad, by, -Math.sin(a) * rad, a, () => {
          g.rbox(0, 0, 0, rCar.range(0.7, 1.4), rCar.range(0.45, 1.05), rCar.range(0.65, 1.2), 0.08);
        });
      }
    });
  }
}

// ---- 2. Ik Kil-Style Sacred Cenote ------------------------------------------
function cenoteDetails(ctx, world) {
  const { water, fx } = world;
  const { x, z, r: cr, level } = CENOTE;
  const r = ctx.rng;

  // Shimmering turquoise cenote pool
  water.pond(7, 'cenote', ovalPoints(x, z, cr * 1.06, cr * 1.06, 28), level);

  // Natural overhanging karst limestone ledges & stalactites crowning the entire rim
  const rimGeo = ctx.geo(x, z);
  const det = ctx.detail(x, z);
  const rimMoss = S([0.36, 0.39, 0.24], M.ROCK, 0.72);
  const karstRim = S([0.50, 0.45, 0.35], M.ROCK, 0.55);

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    // Leave clean opening along the western carved stairway zone (a ~ 2.0..3.4)
    if (a > 2.02 && a < 3.45) continue;
    const rx = x + Math.cos(a) * (cr - 0.5);
    const rz = z + Math.sin(a) * (cr - 0.5);
    const topH = Math.max(level + 13, ctx.h(x + Math.cos(a) * (cr + 7), z + Math.sin(a) * (cr + 7)));
    const shelfW = r.range(7.5, 13.5);
    const shelfD = r.range(4.2, 7.2);
    const shelfH = r.range(2.2, 3.8);

    rimGeo.at(rx, topH - shelfH * 0.72, rz, -a + Math.PI * 0.5, () => {
      rimGeo.style(i % 3 === 0 ? rimMoss : karstRim);
      rimGeo.rbox(0, 0, -shelfD * 0.35, shelfW, shelfH, shelfD, 0.48);
      // Hanging limestone stalactites dripping underneath each overhang ledge
      rimGeo.style(MAYA_LIGHT);
      for (let k = 0; k < 4; k++) {
        const sx = r.range(-shelfW * 0.38, shelfW * 0.38);
        const sz = r.range(-shelfD * 0.7, -shelfD * 0.15);
        const sLen = r.range(1.4, 3.4);
        rimGeo.cylinder(sx, 0.15 - sLen, sz, 0.04, r.range(0.18, 0.42), sLen, 6);
      }
    });
  }

  // Carved Spiral Stone Staircase with Wooden Handrail hugging the SW/W inner cliff wall!
  const stairs = 44;
  const aStart = 2.02;
  const aEnd = 3.48;
  const yStart = Math.max(18.5, ctx.h(x + Math.cos(aStart) * (cr + 5), z + Math.sin(aStart) * (cr + 5)));
  const yEnd = level + 0.78;
  const railPts = [];
  const innerRailPts = [];

  for (let i = 0; i <= stairs; i++) {
    const t = i / stairs;
    const a = lerp(aStart, aEnd, t);
    const rad = cr - lerp(4.6, 6.8, Math.sin(t * Math.PI * 0.85));
    const sx = x + Math.cos(a) * rad;
    const sz = z + Math.sin(a) * rad;
    const sy = lerp(yStart, yEnd, t);
    const tangYaw = -a; // step faces along descending tangent

    if (i < stairs) {
      rimGeo.at(sx, sy - 0.55, sz, tangYaw, () => {
        rimGeo.style(i % 2 === 0 ? MAYA_STONE : MAYA_CARVED);
        rimGeo.rbox(0, 0, 0, 3.2, 0.65, 2.25, 0.08);
        // Inner stone support corbel anchored into cliff
        rimGeo.style(MAYA_DARK);
        rimGeo.box(1.1, -1.6, 0, 2.2, 1.8, 1.9);
      });
    }

    const rIn = rad - 1.32;
    const rx = x + Math.cos(a) * rIn;
    const rz = z + Math.sin(a) * rIn;
    railPts.push([rx, sy + 1.05, rz]);
    innerRailPts.push([rx, sy + 0.58, rz]);

    // Wooden handrail posts every 3 steps + warm rustic lantern every 9 steps
    if (i % 3 === 0) {
      det.style(S(C.darkWood, M.WOOD));
      det.cylinder(rx, sy - 0.1, rz, 0.075, 0.065, 1.22, 6);
      if (i % 9 === 3) {
        det.style(S([1.0, 0.78, 0.42], M.LAMP, 0, 0.85));
        det.sphere(rx, sy + 1.26, rz, 0.14, 0.16, 0.14, 7, 5);
        ctx.lamp(rx, sy + 1.4, rz, [1.0, 0.72, 0.35], 14, 0.65);
      }
    }
  }
  // Continuous curved wooden handrail & mid-rail
  det.style(S(C.wood, M.WOOD));
  det.tube(railPts, 0.065, 6);
  det.tube(innerRailPts, 0.04, 5);

  // Upper Cenote Rim Overlook Balcony & Signboard
  const ovX = x + Math.cos(aStart) * (cr + 2.5);
  const ovZ = z + Math.sin(aStart) * (cr + 2.5);
  det.at(ovX, yStart, ovZ, -aStart + Math.PI * 0.5, () => {
    det.style(MAYA_STONE);
    det.rbox(0, -0.5, 0, 9.5, 0.6, 5.2, 0.1);
    det.style(S(C.darkWood, M.WOOD));
    for (let k = -4; k <= 4; k += 2) det.cylinder(k, 0, -2.3, 0.08, 0.07, 1.15, 6);
    det.box(0, 1.08, -2.3, 8.6, 0.10, 0.12);
    if (ctx.world.atlas.mxCenote) signBoard(det, ctx.world.atlas.mxCenote, -2.8, 2.35, 1.8, 3.6, 0.78);
  });

  // Lower Water-Level Wooden Diving & Viewing Jetty
  const jx = x + Math.cos(aEnd) * (cr - 6.8);
  const jz = z + Math.sin(aEnd) * (cr - 6.8);
  det.at(jx, level + 0.72, jz, -aEnd + Math.PI, () => {
    det.style(S(C.darkWood, M.BOARDS));
    det.rbox(5.2, 0, 0, 13.5, 0.28, 4.6, 0.05);
    // Diving plank extending out over deep turquoise water
    det.style(S(C.paleWood, M.BOARDS));
    det.box(12.6, 0.22, 0, 3.8, 0.12, 1.05);
    // Submerged timber pilings
    det.style(S(C.darkWood, M.WOOD));
    for (const px of [0.5, 4.8, 9.2, 11.4]) {
      for (const pz of [-1.9, 1.9]) det.cylinder(px, -4.8, pz, 0.15, 0.14, 5.0, 7);
    }
    // Wooden swimming ladder dipping into the turquoise pool
    for (const lz of [-0.45, 0.45]) det.cylinder(11.6, -1.6, 2.25 + lz * 0.1, 0.04, 0.04, 2.5, 5);
    for (let k = 0; k < 5; k++) det.box(11.6, -1.1 + k * 0.42, 2.25, 0.08, 0.05, 0.9);
    // Timber benches along the viewing deck
    det.at(4.5, 0.26, -1.55, 0, () => bench(det, 2.2, S(C.wood, M.WOOD)));
    det.at(8.2, 0.26, -1.55, 0, () => bench(det, 2.2, S(C.wood, M.WOOD)));
  });

  // Cascading Waterfalls & Cool Mist pouring over the NE karst rim (drop ALWAYS >= 6!)
  const wx1 = x + cr * 0.78, wz1 = z - cr * 0.42;
  const topY1 = Math.max(level + 12, ctx.h(wx1 + 14, wz1 - 8));
  const drop1 = Math.max(6, topY1 - level);
  water.fall(7, [[wx1 - 2.2, topY1 - 0.8, wz1 + 2.6], [wx1 + 2.2, topY1 - 0.8, wz1 - 2.6]], [-0.78, 0.44], {
    drop: drop1, speed: 2.3, density: 0.82,
  });
  fx.add(7, 'mist', wx1 - 4.5, level + 1.6, wz1 + 2.5, { radius: 9, scale: 1.3, count: 16 });

  // Secondary slender waterfall cascade on the SE rim
  const wx2 = x + cr * 0.42, wz2 = z + cr * 0.80;
  const topY2 = Math.max(level + 11, ctx.h(wx2 + 7, wz2 + 12));
  const drop2 = Math.max(6, topY2 - level);
  water.fall(7, [[wx2 - 1.3, topY2 - 0.8, wz2 + 0.9], [wx2 + 1.3, topY2 - 0.8, wz2 - 0.9]], [-0.42, -0.82], {
    drop: drop2, speed: 1.9, density: 0.58,
  });
  fx.add(7, 'mist', wx2 - 2.2, level + 1.3, wz2 - 4.0, { radius: 6, scale: 1.0, count: 10 });

  // Dozens of long hanging green jungle lianas & aerial roots cascading to the turquoise water!
  const vg = ctx.detail(x, z);
  const vineGreen = S([0.06, 0.22, 0.04], M.WOOD);
  const rootBrown = S([0.22, 0.14, 0.07], M.BARK);
  const vineLeaf = S([0.05, 0.28, 0.04], M.FOLIAGE, 0.2, 0, 0.35);

  for (let i = 0; i < 62; i++) {
    const a = (i / 62) * TAU + r.range(-0.08, 0.08);
    if (a > 2.15 && a < 3.35 && i % 3 !== 0) continue; // keep staircase sightline navigable
    const inward = r.range(1.2, 5.2);
    const vx = x + Math.cos(a) * (cr - inward);
    const vz = z + Math.sin(a) * (cr - inward);
    const top = Math.max(level + 11, ctx.h(x + Math.cos(a) * (cr + 6), z + Math.sin(a) * (cr + 6))) - 0.4;
    const bot = level + r.range(0.15, 3.2);
    const dx = -Math.cos(a), dz = -Math.sin(a);
    const sway1 = r.range(0.4, 2.2), sway2 = r.range(0.3, 1.8);
    const pts = [
      [vx, top + 0.6, vz],
      [vx + dx * sway1, lerp(top, bot, 0.33), vz + dz * sway1],
      [vx + dx * sway2 + r.range(-0.4, 0.4), lerp(top, bot, 0.68), vz + dz * sway2 + r.range(-0.4, 0.4)],
      [vx + dx * (sway2 * 0.85), bot, vz + dz * (sway2 * 0.85)],
    ];
    vg.style(i % 3 === 0 ? rootBrown : vineGreen);
    vg.tube(pts, [r.range(0.06, 0.11), 0.055, 0.04, 0.025], 4, { caps: false });

    // Leafy emerald vine foliage garlands along green lianas
    if (i % 3 !== 0) {
      vg.style(vineLeaf);
      for (let k = 1; k <= 5; k++) {
        const u = k / 6;
        const lx = vx + dx * lerp(sway1, sway2, u);
        const ly = lerp(top, bot, u);
        const lz = vz + dz * lerp(sway1, sway2, u);
        const sz = r.range(0.28, 0.55);
        vg.card([lx - sz, ly - sz, lz], [lx + sz, ly - sz, lz], [lx + sz * 0.6, ly + sz, lz + 0.1], [lx - sz * 0.6, ly + sz, lz - 0.1]);
      }
    }
  }

  // Lush tropical palms, ferns & mossy boulders tightly framing the cenote rim
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * TAU + r.range(-0.07, 0.07);
    if (a > 1.92 && a < 2.22) continue; // keep overlook path clear
    const rad = cr + r.range(3.5, 14.5);
    const px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
    const py = ctx.h(px, pz);
    if (py < level + 9) continue;
    const sp = i % 3 === 0 ? 'coconut' : i % 3 === 1 ? 'tropicbush' : 'fern';
    ctx.add(sp, px, py - 0.25, pz, r() * TAU, r.range(0.85, 1.35));
    if (i % 2 === 0) rock(ctx, x + Math.cos(a) * (cr + r.range(1.5, 6.5)), z + Math.sin(a) * (cr + r.range(1.5, 6.5)), r.range(1.2, 2.8), [0.46, 0.42, 0.32], { kind: 'mossrock', squash: 0.68 });
  }
}

// ---- 3. Vibrant Colonial Mexican Pueblo (Guanajuato / Valladolid Style) -----

// Semicircular carved stone arch bay (facing +z) for Baroque cathedral & Portales arcades
function archBay(g, x, y, z, w, h, depth, style, { back = null, colW = 0.52, spring = 0.62 } = {}) {
  const spY = y + h * spring;
  const openW = w - colW * 2;
  const r = openW * 0.5;
  g.style(style);
  // Left & right supporting piers
  g.box(x - w * 0.5 + colW * 0.5, y, z, colW, h, depth);
  g.box(x + w * 0.5 - colW * 0.5, y, z, colW, h, depth);
  // Top spandrel above the arch crown
  const crownY = Math.min(y + h - 0.15, spY + r);
  g.box(x, crownY, z, openW + 0.04, Math.max(0.2, y + h - crownY), depth);
  // Arch spandrel wedges forming semicircular curve
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI;
    const a1 = ((i + 1) / segs) * Math.PI;
    const x0 = x + Math.cos(a0) * r, y0 = Math.min(crownY, spY + Math.sin(a0) * r);
    const x1 = x + Math.cos(a1) * r, y1 = Math.min(crownY, spY + Math.sin(a1) * r);
    const zf = z + depth * 0.5, zb = z - depth * 0.5;
    g.quad([x1, y1, zf], [x0, y0, zf], [x0, crownY, zf], [x1, crownY, zf]);
    g.quad([x0, y0, zb], [x1, y1, zb], [x1, crownY, zb], [x0, crownY, zb]);
    // Arch soffit underside
    g.quad([x0, y0, zf], [x1, y1, zf], [x1, y1, zb], [x0, y0, zb]);
  }
  if (back) {
    g.style(back);
    g.quad([x - openW * 0.5, y, z - depth * 0.45], [x + openW * 0.5, y, z - depth * 0.45], [x + openW * 0.5, crownY, z - depth * 0.45], [x - openW * 0.5, crownY, z - depth * 0.45]);
  }
}

// Talavera Blue-and-Gold Ribbed Baroque Dome + Lantern Cupola + Golden Cross
function talaveraDome(g, x, y, z, r, h, ribs = 12) {
  // Alternating cobalt-blue & golden-yellow Talavera tiled dome wedges
  for (let i = 0; i < ribs; i++) {
    const a0 = (i / ribs) * TAU;
    const a1 = ((i + 1) / ribs) * TAU;
    g.style(i % 2 === 0 ? TALAVERA_BLUE : TALAVERA_GOLD);
    g.lathe(x, y, z, [
      [r, 0], [r * 0.98, h * 0.28], [r * 0.85, h * 0.56],
      [r * 0.56, h * 0.82], [r * 0.22, h * 0.96], [0, h],
    ], 2, { a0, a1, smooth: true });
    // Raised white stone ribs separating dome tiles
    g.style(CANTERA_TRIM);
    const c = Math.cos(a0), s = -Math.sin(a0);
    g.tube([
      [x + c * r, y, z + s * r],
      [x + c * r * 0.92, y + h * 0.45, z + s * r * 0.92],
      [x + c * r * 0.52, y + h * 0.84, z + s * r * 0.52],
      [x, y + h, z],
    ], r * 0.045, 4, { caps: false });
  }
  // Cupola lantern & gleaming golden cross
  const ly = y + h * 0.92;
  const lr = r * 0.24;
  g.style(CANTERA_TRIM);
  g.cylinder(x, ly, z, lr, lr, lr * 1.45, 8);
  g.style(TALAVERA_GOLD);
  g.sphere(x, ly + lr * 1.55, z, lr * 1.05, lr * 0.95, lr * 1.05, 10, 6);
  // Golden cross finial
  g.style(GOLD_MET);
  const cy = ly + lr * 2.4;
  g.box(x, cy, z, lr * 0.22, lr * 2.2, lr * 0.22);
  g.box(x, cy + lr * 1.3, z, lr * 1.35, lr * 0.22, lr * 0.22);
}

// Ornate Spanish Baroque Twin-Tower Cathedral (Parroquia) dominating the Zocalo
function baroqueCathedral(ctx) {
  const cx = ZOCALO.x + 62, cz = ZOCALO.z, cy = ctx.h(cx, cz);
  const g = ctx.geo(cx, cz);
  const det = ctx.detail(cx, cz);
  ctx.clear(cx, cz, 26, 20, 0);
  ctx.block(cx, cz, 20, 14, 0, cy + 36);

  // Facing west (-x) onto the Zocalo -> local +z points toward -x (yaw = -Math.PI / 2)
  g.at(cx, cy, cz, -Math.PI * 0.5, () => {
    // Stepped stone atrium plinth
    g.style(CANTERA_TRIM);
    g.rbox(0, -0.4, 1.5, 24.5, 0.95, 36.5, 0.12);
    g.rbox(0, 0.52, 18.8, 12.0, 0.35, 2.2, 0.06);

    // Main nave & transept mass in pink quarry stone (cantera rosa)
    walls(g, 19.6, 14.5, 30.0, CANTERA_ROSA, { y: 0.5, plinth: [0.55, 0.36, 0.28] });
    walls(g, 25.4, 13.8, 11.5, CANTERA_ROSA, { y: 0.5, plinth: null }); // transept arms
    // Molded nave roof cornice & vaulted barrel roof
    g.style(CANTERA_TRIM);
    g.rbox(0, 14.8, 0, 20.6, 0.65, 31.0, 0.1);
    g.style(S([0.62, 0.26, 0.16], M.ROOF_TILE));
    g.rbox(0, 15.3, 0, 17.5, 1.6, 28.5, 0.45);
    // Side stone buttresses along nave flanks
    g.style(CANTERA_DARK);
    for (const s of [-1, 1]) {
      for (const bz of [-11, -6.5, 6.5, 11]) {
        g.box(s * 10.2, 0.5, bz, 1.2, 13.5, 1.35);
      }
    }

    // Central Crossing Octagonal Drum & Talavera Blue-and-Gold Dome
    g.style(CANTERA_TRIM);
    g.cylinder(0, 15.6, -2.5, 6.6, 6.5, 4.4, 8);
    // 8 recessed clerestory windows in drum
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      g.at(0, 16.5, -2.5, a, () => {
        g.style(S([0.96, 0.78, 0.38], M.WINDOW, 0, 0.55));
        g.box(0, 0, 6.28, 1.3, 2.2, 0.2);
      });
    }
    talaveraDome(g, 0, 20.0, -2.5, 6.3, 6.4, 12);

    // Ornate Carved Baroque Retablo Facade (+z = 15.0)
    const fz = 15.05;
    g.style(CANTERA_TRIM);
    g.rbox(0, 0.5, fz + 0.35, 10.8, 16.8, 0.95, 0.1);
    // Paired Baroque fluted pilasters framing the entrance portal
    for (const sx of [-4.4, -3.1, 3.1, 4.4]) {
      g.style(CANTERA_ROSA);
      g.cylinder(sx, 0.5, fz + 0.95, 0.36, 0.32, 13.8, 10);
      g.style(CANTERA_TRIM);
      g.box(sx, 0.5, fz + 0.95, 0.95, 0.9, 0.95);
      g.box(sx, 7.6, fz + 0.95, 0.98, 0.45, 0.98);
      g.box(sx, 14.2, fz + 0.95, 0.98, 0.48, 0.98);
    }
    // Deep recessed arched wooden cathedral portal doors
    archBay(g, 0, 0.5, fz + 0.65, 5.2, 6.4, 0.9, CANTERA_TRIM, { back: S([0.24, 0.11, 0.05], M.WOOD), colW: 0.72 });
    // Carved horizontal entablature dividing portal & rose window
    g.style(CANTERA_TRIM);
    g.rbox(0, 7.2, fz + 0.8, 11.4, 0.72, 1.25, 0.08);
    // Glowing Carved Circular Baroque Rose Window (y = 11.2)
    g.at(0, 11.1, fz + 0.85, 0, () => {
      g.style(CANTERA_DARK);
      g.at(0, 0, 0, 0, () => g.cylinder(0, -0.2, 0, 2.25, 2.25, 0.45, 20), 1, Math.PI * 0.5, 0);
      g.style(S([0.98, 0.72, 0.25], M.LANTERN, 0, 0.65));
      g.at(0, 0, 0.08, 0, () => g.cylinder(0, -0.1, 0, 1.85, 1.85, 0.22, 18), 1, Math.PI * 0.5, 0);
      // Radial stone tracery spokes
      g.style(CANTERA_TRIM);
      for (let i = 0; i < 8; i++) {
        g.at(0, 0, 0.2, 0, () => g.box(0, 0, 0, 0.14, 3.7, 0.14), 1, 0, (i / 8) * Math.PI);
      }
      g.sphere(0, 0, 0.22, 0.34, 0.34, 0.18, 8, 6);
    });
    // Scrolled Baroque Gable Pediment (espadana) crowning the facade
    g.style(CANTERA_ROSA);
    g.rbox(0, 14.8, fz + 0.45, 9.6, 3.6, 0.85, 0.16);
    g.rbox(0, 18.2, fz + 0.45, 6.2, 2.8, 0.78, 0.18);
    g.rbox(0, 20.8, fz + 0.45, 3.0, 2.0, 0.68, 0.16);
    // Volute scrolls flanking the Baroque pediment
    g.style(CANTERA_TRIM);
    for (const s of [-1, 1]) {
      g.sphere(s * 5.0, 16.0, fz + 0.5, 1.25, 1.35, 0.55, 10, 6);
      g.sphere(s * 3.4, 19.2, fz + 0.5, 0.95, 1.05, 0.50, 10, 6);
      g.cylinder(s * 4.8, 17.3, fz + 0.5, 0.28, 0.12, 1.2, 8);
    }
    // Golden cross crowning facade gable
    g.style(GOLD_MET);
    g.box(0, 22.7, fz + 0.5, 0.24, 2.5, 0.24);
    g.box(0, 24.1, fz + 0.5, 1.5, 0.24, 0.24);

    // Twin Multi-Tiered Spanish Baroque Bell Towers (32m tall!)
    for (const s of [-7.6, 7.6]) {
      g.at(s, 0.5, 12.8, 0, () => {
        // Lower solid pink-cantera shaft with corner quoins
        g.style(CANTERA_ROSA);
        g.rbox(0, 0, 0, 5.4, 16.2, 5.4, 0.12);
        g.style(CANTERA_TRIM);
        for (const cx2 of [-2.6, 2.6]) for (const cz2 of [-2.6, 2.6]) g.box(cx2, 0, cz2, 0.42, 16.2, 0.42);
        g.rbox(0, 16.0, 0, 6.0, 0.65, 6.0, 0.08);

        // Tier 1 Open Arched Belfry (y = 16.65..22.2) with hanging bronze church bell
        for (let f = 0; f < 4; f++) {
          g.at(0, 16.65, 0, (f * Math.PI) / 2, () => {
            archBay(g, 0, 0, 2.22, 4.9, 5.4, 0.72, CANTERA_TRIM, { colW: 0.92, spring: 0.58 });
          });
        }
        // Hanging bronze bell inside belfry
        g.style(S([0.36, 0.26, 0.12], M.METAL, 0.35));
        g.lathe(0, 18.0, 0, [[0.92, 0], [0.76, 0.45], [0.58, 1.2], [0.42, 1.65], [0.16, 1.85]], 12);
        g.style(CANTERA_TRIM);
        g.rbox(0, 22.0, 0, 5.8, 0.62, 5.8, 0.08);
        // Corner stone urn finials
        for (const ux of [-2.45, 2.45]) for (const uz of [-2.45, 2.45]) g.cylinder(ux, 22.6, uz, 0.24, 0.10, 1.05, 7);

        // Tier 2 Upper Octagonal Belfry (y = 22.6..26.6)
        for (let f = 0; f < 4; f++) {
          g.at(0, 22.6, 0, (f * Math.PI) / 2, () => {
            archBay(g, 0, 0, 1.68, 3.8, 3.8, 0.58, CANTERA_ROSA, { colW: 0.76, spring: 0.56 });
          });
        }
        g.style(CANTERA_TRIM);
        g.rbox(0, 26.3, 0, 4.4, 0.45, 4.4, 0.08);

        // Talavera Blue-and-Gold Bell Tower Dome & Golden Cross!
        talaveraDome(g, 0, 26.75, 0, 2.15, 3.2, 8);
      });
    }
  });

  // Warm cathedral architectural lighting & atrium wrought-iron lamps
  det.at(cx - 19, cy, cz, 0, () => {
    for (const lz of [-9.5, 9.5]) det.at(0, 0, lz, 0, () => lampPost(det, { h: 4.8, arm: 0.65 }));
  });
  ctx.lamp(cx - 20, cy + 7.5, cz, [1.0, 0.72, 0.34], 26, 0.9);
  ctx.lamp(cx - 15, cy + 20, cz - 7.5, [1.0, 0.74, 0.36], 18, 0.65);
  ctx.lamp(cx - 15, cy + 20, cz + 7.5, [1.0, 0.74, 0.36], 18, 0.65);
}

// Zocalo Central Fiesta Square: Octagonal Kiosco Bandstand, Carved Stone Fountain, Benches & Shade Trees
function zocaloSquare(ctx) {
  const { x, z } = ZOCALO;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z);
  const det = ctx.detail(x, z);
  ctx.clear(x, z, 42, 34, 0);
  ctx.cyl(x, z, 6.5, y + 11);

  // ---- 1. Ornate Octagonal Wrought-Iron Bandstand Kiosk (Kiosco) ----
  g.at(x, y, z, 0, () => {
    // Raised octagonal carved stone base plinth (r = 6.2m, h = 1.65m)
    g.style(CANTERA_TRIM);
    g.cylinder(0, -0.2, 0, 6.45, 6.25, 1.85, 8);
    g.style(CANTERA_ROSA);
    g.cylinder(0, 0.15, 0, 6.42, 6.32, 1.15, 8, false);
    // Dual stone access staircases facing east & west
    for (const s of [-1, 1]) {
      g.at(s * 6.4, 0, 0, s > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, () => {
        for (let k = 0; k < 5; k++) {
          g.style(CANTERA_TRIM);
          g.box(0, k * 0.32, 1.5 - k * 0.32, 2.8, 0.34, 0.42);
        }
      });
    }
    // 8 slender wrought-iron columns, decorative frieze & filigree balustrade
    const colR = 5.45;
    const deckY = 1.65;
    const eaveY = deckY + 4.25;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const a2 = ((i + 1) / 8) * TAU + Math.PI / 8;
      const px = Math.cos(a) * colR, pz = -Math.sin(a) * colR;
      const qx = Math.cos(a2) * colR, qz = -Math.sin(a2) * colR;
      g.style(IRON_DARK);
      g.cylinder(px, deckY, pz, 0.12, 0.09, eaveY - deckY, 8);
      g.cylinder(px, deckY, pz, 0.22, 0.16, 0.45, 8);
      // Ornate top spandrel arch & filigree railing (leave east/west stair openings clear)
      if (i !== 3 && i !== 7) {
        g.tube([[px, deckY + 0.95, pz], [qx, deckY + 0.95, qz]], 0.05, 5);
        for (let k = 1; k <= 5; k++) {
          const u = k / 6;
          g.box(lerp(px, qx, u), deckY, lerp(pz, qz, u), 0.04, 0.95, 0.04);
        }
      }
      // Scrolled wrought-iron cornice valances between column tops
      g.tube([[px, eaveY - 0.1, pz], [lerp(px, qx, 0.5), eaveY - 0.55, lerp(pz, qz, 0.5)], [qx, eaveY - 0.1, qz]], 0.06, 5);
    }
    // Domed Verdigris Green Copper Roof + Cupola + Brass Finial
    g.style(COPPER_GREEN);
    g.lathe(0, eaveY - 0.15, 0, [
      [6.4, 0], [5.85, 0.45], [4.95, 1.35], [3.6, 2.35],
      [1.8, 3.15], [0.75, 3.45], [0.92, 4.15], [0.55, 4.75], [0, 5.2],
    ], 8, { smooth: false });
    g.style(GOLD_MET);
    g.cylinder(0, eaveY + 4.95, 0, 0.12, 0.03, 1.35, 8);
    g.sphere(0, eaveY + 5.1, 0, 0.24, 0.24, 0.24, 8, 6);
    // Warm hanging globe lantern inside bandstand
    g.style(S([1.0, 0.84, 0.45], M.LAMP, 0, 1.0));
    g.sphere(0, eaveY - 0.65, 0, 0.34, 0.34, 0.34, 8, 6);
  });
  ctx.lamp(x, y + 5.2, z, [1.0, 0.78, 0.38], 24, 1.0);

  // ---- 2. Carved Cantera Stone Colonial Fountain (West axis of Zocalo) ----
  const fx2 = x - 24, fz2 = z;
  ctx.cyl(fx2, fz2, 3.8, y + 4.5);
  det.at(fx2, y, fz2, 0, () => {
    det.style(CANTERA_TRIM);
    det.cylinder(0, -0.1, 0, 3.6, 3.5, 0.85, 8);
    det.style(S([0.06, 0.56, 0.68], M.WATER, 0.1, 0.25));
    det.cylinder(0, 0.58, 0, 3.05, 3.05, 0.16, 12);
    // Central 2-tiered scalloped fountain pedestal
    det.style(CANTERA_ROSA);
    det.lathe(0, 0.65, 0, [
      [0.72, 0], [0.46, 0.85], [1.45, 1.25], [1.38, 1.48],
      [0.36, 1.55], [0.28, 2.35], [0.85, 2.65], [0.78, 2.82], [0.20, 3.15], [0, 3.45],
    ], 14);
    // Sparkling water plume
    det.style(S([0.55, 0.88, 0.96], M.WATER, 0, 0.45));
    det.cylinder(0, 3.35, 0, 0.08, 0.24, 0.85, 8);
  });

  // ---- 3. Colonial Tiled Benches, Ornate Lamp Posts, Planters & Shade Trees ----
  const benchRad = 15.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const bx = x + Math.cos(a) * benchRad, bz = z + Math.sin(a) * benchRad;
    det.at(bx, y, bz, -a + Math.PI * 0.5, () => {
      bench(det, 2.2, S(i % 2 === 0 ? [0.12, 0.34, 0.62] : [0.82, 0.48, 0.08], M.PAINT, 0.35));
    });
    // Wrought-iron colonial globe streetlamps around the square
    const lx = x + Math.cos(a) * 21.5, lz = z + Math.sin(a) * 21.5;
    det.at(lx, y, lz, -a + Math.PI, () => lampPost(det, { h: 4.3, arm: 0.6 }));
    if (i % 2 === 0) ctx.lamp(lx, y + 4.4, lz, [1.0, 0.74, 0.36], 18, 0.72);
  }

  // Four corner planter gardens with shade trees & colorful Mexican marigolds/flowers
  for (const [tx, tz] of [[-22, -19], [-22, 19], [22, -19], [22, 19]]) {
    const px = x + tx, pz = z + tz;
    det.at(px, y, pz, 0, () => {
      det.style(CANTERA_TRIM);
      det.cylinder(0, -0.1, 0, 3.2, 3.1, 0.55, 8);
      det.style(S([0.14, 0.11, 0.06], M.PLAIN));
      det.cylinder(0, 0.42, 0, 2.75, 2.75, 0.1, 8);
    });
    ctx.add('mango', px, y + 0.3, pz, (tx + tz) * 0.3, 0.82);
    for (let k = 0; k < 5; k++) {
      const fa = (k / 5) * TAU;
      ctx.add('flowers', px + Math.cos(fa) * 1.9, y + 0.45, pz + Math.sin(fa) * 1.9, fa, 1.0);
    }
  }

  // Festive artisan market stalls along the plaza flanks
  const r = ctx.rng;
  for (let i = 0; i < 6; i++) {
    const sx = x - 14 + (i % 3) * 14;
    const sz = i < 3 ? z - 24 : z + 24;
    stall(ctx, sx, sz, i < 3 ? 0 : Math.PI, { goods: r.pick(['pots', 'cloth', 'fruit', 'spice']), w: 3.4 });
  }
}

// Archetype 1: Colonial Arcade "Portales" Building (facing +z onto the Zocalo)
// A stone surround has an actual opening. The old solid slab ended at z + .10,
// exactly the front plane of both windowAt (.08 + .02) and doorAt (.06 + .04).
// Keep the jambs outside the aperture and recess the joinery into the reveal.
function canteraFrame(g, x, y, wall, outerW, outerH, innerW, innerH, sill) {
  // Seat the stone return halfway across the timber casing on all four edges.
  // Sharing the inside edge would put both vertical reveal faces in the same plane.
  innerW += .07;
  innerH += sill > 0 ? .07 : .035;
  if (sill > 0) sill -= .035;
  const side = (outerW - innerW) / 2, z = wall + .055, depth = .14;
  for (const sign of [-1, 1]) {
    g.box(x + sign * (innerW + side) / 2, y + sill, z, side, innerH, depth);
  }
  if (sill > 0) g.box(x, y, z, outerW, sill, depth);
  g.box(x, y + sill + innerH, z, outerW, outerH - sill - innerH, depth);
}

function portalesBuilding(ctx, x, z, yaw, w, d, col, signKey, r) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z);
  const det = ctx.detail(x, z);
  const h1 = 4.2, h2 = 3.9, H = h1 + h2;
  ctx.clear(x, z, w * 0.52, d * 0.52, yaw);
  ctx.block(x, z, w * 0.5, d * 0.5, yaw, y + H + 1.2);

  const wallStyle = S(col, M.PLASTER);
  const trimStyle = S([0.90, 0.86, 0.78], M.ASHLAR, 0.45);
  const arcDepth = 3.2;

  g.at(x, y, z, yaw, () => {
    // Recessed ground-floor rear wall behind the shaded arcade colonnade
    g.style(wallStyle);
    g.box(0, -0.5, -arcDepth * 0.5, w, h1 + 0.5, d - arcDepth);
    // Shaded colonnade floor slab
    g.style(CANTERA_TRIM);
    g.box(0, -0.35, d * 0.5 - arcDepth * 0.5, w, 0.42, arcDepth);

    // Continuous ground-floor stone semicircular arcade (portales) along front (+z)
    const bays = Math.max(4, Math.round(w / 3.8));
    const bayW = w / bays;
    for (let i = 0; i < bays; i++) {
      const bx = -w * 0.5 + (i + 0.5) * bayW;
      archBay(g, bx, 0, d * 0.5 - 0.35, bayW, h1, 0.70, trimStyle, { colW: 0.54, spring: 0.62 });
    }
    // Side closing arches on the arcade ends
    for (const s of [-1, 1]) {
      g.at(s * (w * 0.5 - 0.35), 0, d * 0.5 - arcDepth * 0.5, s * Math.PI * 0.5, () => {
        archBay(g, 0, 0, 0, arcDepth, h1, 0.70, trimStyle, { colW: 0.50, spring: 0.62 });
      });
    }

    // Second-storey colorful colonial facade resting cleanly over the arcade
    g.style(wallStyle);
    g.box(0, h1, 0, w, h2, d);
    // Molded white belt-course cornice & roof parapet with decorative colonial finials
    g.style(trimStyle);
    g.box(0, h1 - 0.12, d * 0.5 + 0.08, w + 0.3, 0.32, 0.38);
    flatRoof(g, w, d, H, wallStyle, { parapet: 0.82, trim: trimStyle });
    for (let i = 0; i <= bays; i++) {
      const fx = -w * 0.5 + i * bayW;
      g.style(trimStyle);
      g.cylinder(fx, H + 0.85, d * 0.5 - 0.12, 0.16, 0.08, 0.68, 7);
    }
  });

  // 2nd-floor French balcony doors, black wrought-iron Juliette balconies, café tables & colonial sign
  det.at(x, y, z, yaw, () => {
    const bays = Math.max(4, Math.round(w / 3.8));
    const bayW = w / bays;
    for (let i = 0; i < bays; i++) {
      const bx = -w * 0.5 + (i + 0.5) * bayW;
      // 2nd-floor tall arched-frame window + Juliette wrought-iron balcony + flowerpot
      det.style(trimStyle);
      canteraFrame(det, bx, h1 + .35, d * .5, 1.55, 2.45, 1.12, 2.05, .175);
      windowAt(det, bx, h1 + 1.55, d * 0.5 + 0.08, 1.12, 2.05, {
        frame: C.darkWood, lit: r.chance(0.55) ? r.range(0.4, 0.8) : 0, shutter: r.pick([[0.12, 0.32, 0.18], [0.48, 0.12, 0.10], [0.08, 0.22, 0.45]]),
      });
      balconyAt(det, bx, h1 + 0.42, d * 0.5 + 0.05, 1.85, { depth: 0.68, color: C.darkSteel, slab: [0.85, 0.82, 0.76] });
      det.at(bx + 0.58, h1 + 0.44, d * 0.5 + 0.45, 0, () => pot(det, 0.55));
      det.style(S([0.85, 0.10, 0.38], M.FOLIAGE));
      det.sphere(bx + 0.58, h1 + 0.88, d * 0.5 + 0.45, 0.22, 0.22, 0.22, 6, 4);

      // Ground-floor recessed shop doors inside the shaded arcade
      if (i % 2 === 0) doorAt(det, bx, d * 0.5 - arcDepth + 0.02, 1.35, 2.65, { color: C.darkWood, frame: [0.88, 0.85, 0.78], step: false });

      // Colorful café tables, chairs & umbrellas under/in front of the portales
      if (i % 2 === 1) {
        const tx = bx, tz = d * 0.5 + 1.95;
        det.at(tx, 0, tz, 0, () => {
          table(det, 0.52, 0.75, S(r.pick(PAPEL_COLS), M.PAINT, 0.35));
          det.at(-0.68, 0, 0, Math.PI * 0.5, () => chair(det));
          det.at(0.68, 0, 0, -Math.PI * 0.5, () => chair(det));
          umbrella(det, r.pick([[0.82, 0.12, 0.24], [0.06, 0.48, 0.52], [0.90, 0.58, 0.04]]), { r: 1.25, h: 2.35 });
        });
      }
    }
    if (signKey && ctx.world.atlas[signKey]) {
      signBoard(det, ctx.world.atlas[signKey], 0, h1 + 0.18, d * 0.5 + 0.22, 4.4, 0.88, { emissive: 0.22 });
    }
  });
}

// Archetype 2: 2-Storey Guanajuato Saturated Stucco Townhouse with Juliette balconies, parapets & canales
function guanajuatoHouse(ctx, x, z, yaw, w, d, floors, col, r, signKey = null) {
  const y = ctx.h(x, z);
  const fh = 3.55;
  const H = floors * fh + 0.55;
  const g = ctx.geo(x, z);
  const det = ctx.detail(x, z);
  ctx.clear(x, z, w * 0.52, d * 0.52, yaw);
  ctx.block(x, z, w * 0.5, d * 0.5, yaw, y + H + 1.0);

  const wallStyle = S(col, M.PLASTER);
  const trimCol = [0.91, 0.88, 0.82];
  const trimStyle = S(trimCol, M.ASHLAR, 0.4);
  const tileStyle = S([0.56, 0.20, 0.11], M.ROOF_TILE);
  const shutterCol = r.pick([[0.10, 0.28, 0.18], [0.08, 0.20, 0.44], [0.42, 0.12, 0.08], [0.24, 0.13, 0.07]]);

  g.at(x, y - 0.5, z, yaw, () => {
    walls(g, w, H + 0.5, d, wallStyle, { plinth: [0.48, 0.44, 0.38] });
    // White stone corner pilasters & cornice molding
    g.style(trimStyle);
    for (const sx of [-w * 0.5 + 0.18, w * 0.5 - 0.18]) {
      g.box(sx, 0, d * 0.5 + 0.03, 0.36, H + 0.5, 0.12);
    }
    g.box(0, H + 0.32, d * 0.5 + 0.06, w + 0.24, 0.28, 0.26);

    // Roof parapet with Mexican stepped crenellations (almenas) & clay tile coping
    flatRoof(g, w, d, H + 0.5, wallStyle, { parapet: 0.72, trim: tileStyle });
    const crens = Math.max(3, Math.floor(w / 2.2));
    g.style(trimStyle);
    for (let k = 0; k < crens; k++) {
      const cx2 = -w * 0.42 + (k / Math.max(1, crens - 1)) * w * 0.84;
      g.box(cx2, H + 1.22, d * 0.5 - 0.1, 0.62, 0.34, 0.22);
    }
    // Projecting wooden/stone rain spouts (canales) along the front roofline
    g.style(S(C.darkWood, M.WOOD));
    for (const sx of [-w * 0.32, w * 0.32]) {
      g.box(sx, H + 0.36, d * 0.5 + 0.48, 0.16, 0.14, 0.96);
    }
  });

  det.at(x, y, z, yaw, () => {
    const bays = Math.max(2, Math.floor((w - 1.2) / 3.2));
    const span = w / bays;
    for (let f = 0; f < floors; f++) {
      const fy = f * fh;
      for (let k = 0; k < bays; k++) {
        const bx = (k - (bays - 1) * 0.5) * span;
        if (f === 0 && k === Math.floor(bays * 0.5)) {
          // Contrasting white stone arched door surround
          det.style(trimStyle);
          canteraFrame(det, bx, 0, d * .5, 1.72, 2.75, 1.22, 2.38, 0);
          doorAt(det, bx, d * 0.5 + 0.06, 1.22, 2.38, { color: C.darkWood, frame: trimCol });
          continue;
        }
        // Contrasting white stone window surround + shuttered window
        det.style(trimStyle);
        canteraFrame(det, bx, fy + .72, d * .5, 1.48, 1.98, 1.04, 1.56, .22);
        windowAt(det, bx, fy + 1.72, d * 0.5 + 0.08, 1.04, 1.56, {
          frame: trimCol, lit: r.chance(0.45) ? r.range(0.35, 0.75) : 0, shutter: shutterCol,
        });
        // Wrought-iron Juliette balconies & terracotta flowerpots on 2nd storey!
        if (f > 0) {
          balconyAt(det, bx, fy + 0.72, d * 0.5 + 0.04, 1.68, { depth: 0.62, color: C.darkSteel, slab: trimCol });
          det.at(bx - 0.45, fy + 0.74, d * 0.5 + 0.42, 0, () => pot(det, 0.52));
          det.style(S(r.pick([[0.86, 0.08, 0.36], [0.94, 0.54, 0.04], [0.76, 0.10, 0.14]]), M.FOLIAGE));
          det.sphere(bx - 0.45, fy + 1.15, d * 0.5 + 0.42, 0.21, 0.22, 0.21, 6, 4);
        }
      }
    }
    // Side & rear windows
    windowGrid(det, w, d, 0.55, floors, fh, { frame: trimCol, lit: 0.35 }, { r, sides: 'BLR', spacing: 3.4, size: [0.95, 1.35], litChance: 0.35 });
    if (signKey && ctx.world.atlas[signKey]) {
      signBoard(det, ctx.world.atlas[signKey], 0, fh + 0.15, d * 0.5 + 0.22, 3.4, 0.74, { emissive: 0.18 });
    }
  });
}

// Archetype 3: Corner Artisan Market & Courtyard House (Casa Patio)
function casaPatio(ctx, x, z, yaw, col, signKey, r) {
  const y = ctx.h(x, z);
  const w = 16.5, d = 14.5, H = 6.8;
  const g = ctx.geo(x, z);
  const det = ctx.detail(x, z);
  ctx.clear(x, z, w * 0.55, d * 0.55, yaw);
  ctx.block(x, z, w * 0.5, d * 0.5, yaw, y + H + 1);

  const wallStyle = S(col, M.PLASTER);
  const trimStyle = S([0.90, 0.86, 0.78], M.ASHLAR, 0.42);
  const tileStyle = S([0.58, 0.20, 0.11], M.ROOF_TILE);

  g.at(x, y, z, yaw, () => {
    // U-shaped colonial wings enclosing a central tiled inner courtyard (patio)!
    // Rear main wing
    g.style(wallStyle);
    g.box(0, -0.5, -d * 0.5 + 2.8, w, H + 0.5, 5.6);
    flatRoof(g, w, 5.6, H, wallStyle, { parapet: 0.65, trim: tileStyle });
    // Left & right courtyard wings
    for (const s of [-1, 1]) {
      g.style(wallStyle);
      g.box(s * (w * 0.5 - 2.3), -0.5, 1.4, 4.6, H * 0.62 + 0.5, d - 5.2);
      g.style(tileStyle);
      g.at(s * (w * 0.5 - 2.3), H * 0.62, 1.4, 0, () => flatRoof(g, 4.6, d - 5.2, 0, wallStyle, { parapet: 0.55, trim: tileStyle }));
    }
    // Front courtyard wall with grand carved stone entrance arch & wrought-iron gate
    g.style(wallStyle);
    g.box(-4.8, -0.5, d * 0.5 - 0.35, 6.8, 4.1, 0.72);
    g.box(4.8, -0.5, d * 0.5 - 0.35, 6.8, 4.1, 0.72);
    archBay(g, 0, 0, d * 0.5 - 0.35, 3.6, 4.1, 0.82, trimStyle, { colW: 0.52, spring: 0.64 });
    // Tiled courtyard patio floor
    g.style(S([0.62, 0.34, 0.18], M.MOSAIC, 0.3));
    g.box(0, -0.05, 1.5, 7.6, 0.12, 8.2);
  });

  det.at(x, y, z, yaw, () => {
    // Wrought-iron entrance gate bars inside the courtyard arch
    det.style(IRON_DARK);
    for (let k = -5; k <= 5; k++) det.box(k * 0.22, 0, d * 0.5 - 0.35, 0.035, 3.1, 0.035);
    det.box(0, 1.4, d * 0.5 - 0.35, 2.4, 0.06, 0.06);
    det.box(0, 2.6, d * 0.5 - 0.35, 2.4, 0.06, 0.06);

    // Inner tiled courtyard miniature fountain & terracotta planters
    det.style(CANTERA_TRIM);
    det.cylinder(0, 0.05, 1.4, 1.35, 1.28, 0.62, 8);
    det.style(S([0.08, 0.55, 0.66], M.WATER, 0.1, 0.2));
    det.cylinder(0, 0.58, 1.4, 1.12, 1.12, 0.08, 8);
    det.style(CANTERA_ROSA);
    det.cylinder(0, 0.62, 1.4, 0.24, 0.18, 0.95, 8);

    // Exterior artisan pottery display (terracotta & blue Talavera jars)
    for (let i = 0; i < 8; i++) {
      const px = -6.6 + i * 0.68;
      const pz = d * 0.5 + 0.95 + (i % 2) * 0.45;
      const pCol = i % 3 === 0 ? [0.08, 0.28, 0.64] : i % 3 === 1 ? C.terracotta : [0.85, 0.58, 0.08];
      det.at(px, 0, pz, 0, () => pot(det, r.range(0.65, 1.15), S(pCol, M.PLAIN, 0.65)));
    }
    // Colorful striped Mexican serape blankets draped over wooden display rack (+x wing front)
    det.style(S(C.darkWood, M.WOOD));
    det.box(4.6, 1.85, d * 0.5 + 0.85, 4.6, 0.09, 0.09);
    for (const sx of [2.4, 6.8]) det.box(sx, 0, d * 0.5 + 0.85, 0.09, 1.9, 0.09);
    for (let k = 0; k < 6; k++) {
      const sx = 2.75 + k * 0.74;
      det.style(S(PAPEL_COLS[k % PAPEL_COLS.length], M.FABRIC, 0.55, 0, 0.14));
      det.card([sx - 0.30, 0.35, d * 0.5 + 0.92], [sx + 0.30, 0.35, d * 0.5 + 0.92], [sx + 0.30, 1.88, d * 0.5 + 0.85], [sx - 0.30, 1.88, d * 0.5 + 0.85]);
    }
    // Shaded market awning & signboard
    awning(det, -4.6, 3.3, d * 0.5, 5.2, 1.8, 0.52, S([0.82, 0.12, 0.26], M.FABRIC, 0.45));
    if (signKey && ctx.world.atlas[signKey]) {
      signBoard(det, ctx.world.atlas[signKey], 0, 4.45, d * 0.5 + 0.16, 3.8, 0.78, { emissive: 0.2 });
    }
  });
}

// Festive Papel Picado cut-paper fiesta banner string between two 3D points (with bottom wind flutter!)
function papelPicadoString(g, a, b, sag = 1.2, offset = 0) {
  cable(g, a, b, sag, 0.015, S(C.black, M.PLAIN, 0.6), 9);
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const len = Math.hypot(dx, dz);
  if (len < 2) return;
  const tx = dx / len, tz = dz / len;
  const flagW = 0.88, flagH = 0.64, step = 1.12;
  const count = Math.floor((len - 1.4) / step);
  for (let i = 0; i < count; i++) {
    const t = (0.7 + (i + 0.5) * step) / len;
    const x = lerp(a[0], b[0], t);
    const z = lerp(a[2], b[2], t);
    const y = lerp(a[1], b[1], t) - sag * 4 * t * (1 - t) - 0.02;
    const hw = flagW * 0.5;
    g.style(S(PAPEL_COLS[(i + offset) % PAPEL_COLS.length], M.FABRIC, 0, 0, 0));
    const i0 = g.count;
    g.card(
      [x - tx * hw, y - flagH, z - tz * hw],
      [x + tx * hw, y - flagH, z + tz * hw],
      [x + tx * hw, y, z + tz * hw],
      [x - tx * hw, y, z - tz * hw],
    );
    // Apply wind sway to bottom hem vertices so flags flutter gently in the fiesta breeze
    for (const k of [0, 1, 5, 4]) g.mat[(i0 + k) * 4 + 3] = 0.42;
  }
}

// Upgraded Terracotta Tequila Hacienda in the inner red-earth agave hills
function tequilaHacienda(ctx) {
  const { x, z } = HACIENDA;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z);
  const det = ctx.detail(x, z);
  ctx.clear(x, z, 36, 32, 0.2);
  ctx.block(x, z, 15, 11, 0.2, y + 8);

  const terra = S([0.82, 0.34, 0.16], M.PLASTER);
  const cream = S([0.88, 0.80, 0.66], M.ASHLAR, 0.45);
  const roof = S([0.56, 0.18, 0.09], M.ROOF_TILE);

  g.at(x, y, z, 0.2, () => {
    // Main two-storey hacienda manor house
    walls(g, 24, 6.8, 12, terra, { plinth: [0.50, 0.36, 0.26] });
    hipRoof(g, 24, 12, 6.8, 2.8, 0.9, roof);
    // Front arched colonial stone veranda
    for (let i = -3; i <= 3; i++) {
      archBay(g, i * 3.1, 0, 8.6, 3.1, 3.8, 0.58, cream, { colW: 0.42, spring: 0.62 });
    }
    g.style(roof);
    g.quad([-11.5, 3.8, 9.2], [11.5, 3.8, 9.2], [11.5, 4.7, 6.0], [-11.5, 4.7, 6.0]);
    // Flanking single-storey distillery wings
    for (const s of [-1, 1]) {
      g.at(s * 14.5, 0, 7.5, 0, () => {
        walls(g, 6.8, 4.4, 15, terra, { plinth: [0.50, 0.36, 0.26] });
        gableRoof(g, 6.8, 15, 4.4, 1.8, 0.5, roof, { gable: terra });
      });
    }
    // Stone Hacienda Bell-Gable Entrance Archway
    g.at(0, 0, 17.5, 0, () => {
      archBay(g, 0, 0, 0, 6.5, 5.2, 1.1, cream, { colW: 1.0, spring: 0.62 });
      g.style(terra);
      g.rbox(0, 5.2, 0, 3.4, 2.2, 0.9, 0.12);
      g.style(GOLD_MET);
      g.cylinder(0, 5.7, 0, 0.38, 0.22, 0.65, 8);
    });
  });

  // Oak tequila barrels, agave crates & courtyard stone wall
  det.at(x, y, z, 0.2, () => {
    windowGrid(det, 24, 12, 0.6, 2, 3.2, { frame: C.darkWood, lit: 0.45 }, { r: ctx.rng, sides: 'FB', spacing: 3.4, size: [1.0, 1.35], litChance: 0.45, door: true });
    for (let i = 0; i < 10; i++) {
      det.at(-8.5 + (i % 5) * 1.15, 0, 11.2 + Math.floor(i / 5) * 1.05, 0, () => barrel(det, 0.36, 0.92));
    }
    for (let i = 0; i < 6; i++) {
      det.at(6.2 + (i % 3) * 0.95, 0, 11.4 + Math.floor(i / 3) * 0.85, 0.15, () => crate(det, 0.72, 0.48, 0.55));
    }
    stoneWall(det, [[-17, 0, 17.5], [-3.4, 0, 17.5]], { h: 1.8, t: 0.55, style: cream });
    stoneWall(det, [[3.4, 0, 17.5], [17, 0, 17.5]], { h: 1.8, t: 0.55, style: cream });
  });
  ctx.lamp(x, y + 4.5, z + 10, [1.0, 0.74, 0.36], 20, 0.8);
}

function colonialTown(ctx) {
  const r = ctx.rng;

  // 1. Baroque Twin-Tower Cathedral & Zocalo Fiesta Square
  baroqueCathedral(ctx);
  zocaloSquare(ctx);
  tequilaHacienda(ctx);

  // 2. Colonial Arcade "Portales" Buildings framing North, West & South of the Zocalo!
  portalesBuilding(ctx, ZOCALO.x, ZOCALO.z - 31.5, 0, 34, 9.5, [0.90, 0.60, 0.06], 'mxCantina', r);         // South side facing +z onto Zocalo
  portalesBuilding(ctx, ZOCALO.x, ZOCALO.z + 32.5, Math.PI, 36, 9.5, [0.80, 0.12, 0.34], 'mxMercado', r);    // North side facing -z onto Zocalo
  portalesBuilding(ctx, ZOCALO.x - 42, ZOCALO.z, Math.PI * 0.5, 32, 9.5, [0.06, 0.52, 0.56], 'mxTaco', r);   // West side facing +x onto Zocalo

  // 3. Corner Artisan Market & Courtyard Houses (Casa Patio) on prominent streets around Zocalo
  const patios = [
    [940, 26, Math.PI * 0.5, [0.84, 0.30, 0.14], 'mxMercado'],
    [940, -72, 0, [0.10, 0.28, 0.68], 'mxTaco'],
    [1105, 74, Math.PI, [0.88, 0.66, 0.10], 'mxCantina'],
    [1105, -76, 0, [0.58, 0.12, 0.44], 'mxMercado'],
  ];
  const taken = [
    { x: ZOCALO.x, z: ZOCALO.z, rx: 48, rz: 42 },              // Zocalo + Portales
    { x: ZOCALO.x + 62, z: ZOCALO.z, rx: 28, rz: 22 },        // Baroque Cathedral
    ...patios.map(([px, pz]) => ({ x: px, z: pz, rx: 11, rz: 10 })),
  ];
  for (const [px, pz, yaw, col, sign] of patios) {
    casaPatio(ctx, px, pz, yaw, col, sign, r);
  }

  // 4. Dense Guanajuato Pastel/Saturated Stucco Townhouses packing all pueblo blocks
  const allStreets = [MAIN_ROAD, ...TOWN_STREETS];
  const signs = ['mxMercado', 'mxTaco', 'mxCantina'];
  const free = (x, z, rx, rz) => taken.every((q) => Math.abs(q.x - x) > rx + q.rx || Math.abs(q.z - z) > rz + q.rz);

  for (let x = TOWN.x0 + 14; x <= TOWN.x1 - 14; x += 18) {
    for (let z = TOWN.z0 + 14; z <= TOWN.z1 - 14; z += 17) {
      const px = x + r.range(-1.6, 1.6);
      const pz = z + r.range(-1.5, 1.5);
      if (Math.abs(pz) > halfWidth(px) - 24) continue;
      const w = r.range(11.5, 14.8);
      const d = r.range(9.5, 12.2);
      if (!free(px, pz, w * 0.5 + 1.2, d * 0.5 + 1.2)) continue;

      // Ensure zero overlap with cobblestone streets, and orient house to face nearest street!
      let ok = true, bestD = 1e9, bestPt = null;
      for (const st of allStreets) {
        const n = st.near(px, pz);
        if (n.d < 4.5 + Math.max(w, d) * 0.5) { ok = false; break; }
        if (n.d < bestD) { bestD = n.d; bestPt = [n.px, n.pz]; }
      }
      if (!ok || r.chance(0.14)) continue;

      taken.push({ x: px, z: pz, rx: w * 0.5 + 0.8, rz: d * 0.5 + 0.8 });
      const yaw = bestPt ? facing(bestPt[0] - px, bestPt[1] - pz) : r.int(0, 3) * (Math.PI * 0.5);
      // Snap neatly to 90-degree colonial street grid orientation
      const snappedYaw = Math.round(yaw / (Math.PI * 0.5)) * (Math.PI * 0.5);
      const fl = r.chance(0.72) ? 2 : 1;
      const col = r.pick(PUEBLO_COLS);
      const signKey = bestD < 14 && r.chance(0.24) ? r.pick(signs) : null;
      guanajuatoHouse(ctx, px, pz, snappedYaw, w, d, fl, col, r, signKey);

      // Occasional parked colonial bicycle leaning outside townhouses
      if (r.chance(0.18)) {
        const det = ctx.detail(px, pz);
        det.at(px + Math.sin(snappedYaw) * (d * 0.5 + 1.1), ctx.h(px, pz), pz + Math.cos(snappedYaw) * (d * 0.5 + 1.1), snappedYaw + Math.PI * 0.5, () => {
          bicycle(det, r.pick([C.red, C.blue, C.yellow, C.teal]));
        });
      }
    }
  }

  // 5. Festive Crisscrossing Papel Picado Street Canopies across Zocalo & EVERY main street!
  const bg = ctx.detail(ZOCALO.x, ZOCALO.z);

  // Radial & crisscrossing fiesta canopy over the Zocalo square radiating from the Kiosco!
  const zY = ctx.h(ZOCALO.x, ZOCALO.z);
  const zRing = [
    [ZOCALO.x - 36, zY + 7.6, ZOCALO.z - 28],
    [ZOCALO.x, zY + 7.6, ZOCALO.z - 28],
    [ZOCALO.x + 36, zY + 7.6, ZOCALO.z - 24],
    [ZOCALO.x + 36, zY + 7.6, ZOCALO.z + 24],
    [ZOCALO.x, zY + 7.6, ZOCALO.z + 28],
    [ZOCALO.x - 36, zY + 7.6, ZOCALO.z + 28],
  ];
  for (let i = 0; i < zRing.length; i++) {
    // Support posts where needed
    const p = zRing[i];
    papelPicadoString(bg, [ZOCALO.x, zY + 6.4, ZOCALO.z], p, 1.0, i * 2);
    papelPicadoString(bg, p, zRing[(i + 1) % zRing.length], 1.35, i * 3 + 1);
  }

  // Crisscrossing overhead Papel Picado banners spanning MAIN_ROAD through town & every calle!
  const bannerLines = [MAIN_ROAD, ...TOWN_STREETS];
  let bIdx = 0;
  for (const st of bannerLines) {
    const o = {};
    for (let s = 18; s < st.length - 18; s += 20) {
      st.at(s, o);
      if (o.x < TOWN.x0 + 8 || o.x > TOWN.x1 - 8 || Math.abs(o.z) > TOWN.z1 - 12) continue;
      if (Math.hypot(o.x - ZOCALO.x, o.z - ZOCALO.z) < 28) continue;
      const nx = -o.tz, nz = o.tx;
      const halfSpan = 8.4;
      const ax = o.x - nx * halfSpan, az = o.z - nz * halfSpan;
      const bx = o.x + nx * halfSpan, bz = o.z + nz * halfSpan;
      const ay = ctx.h(ax, az) + 6.6;
      const by = ctx.h(bx, bz) + 6.6;
      // Diagonal crisscross pair for dense Mexican fiesta street canopy!
      const skew = 4.2;
      papelPicadoString(bg, [ax - o.tx * skew, ay, az - o.tz * skew], [bx + o.tx * skew, by, bz + o.tz * skew], 1.15, bIdx);
      if (bIdx % 2 === 0) {
        papelPicadoString(bg, [ax + o.tx * skew, ay, az + o.tz * skew], [bx - o.tx * skew, by, bz - o.tz * skew], 1.15, bIdx + 3);
      }
      // Fiesta streetlamps along main calles
      if (bIdx % 3 === 0) {
        const ly = ctx.h(ax, az);
        bg.at(ax, ly, az, facing(nx, nz), () => lampPost(bg, { h: 4.5, arm: 0.7 }));
        ctx.lamp(ax + nx * 0.7, ly + 4.5, az + nz * 0.7, [1.0, 0.72, 0.34], 16, 0.62);
      }
      bIdx++;
    }
  }
}

// ---- 4. Buried Secret (Face B, w=7): Enriched Subterranean Cenote Cavern ----
function cenoteCavern(ctx) {
  const f = cavityFrame(7);
  if (!f) return;
  const g = ctx.geo(f.px, f.pz);
  const karst = S([0.48, 0.43, 0.34], M.ROCK);
  const karstWet = S([0.36, 0.33, 0.26], M.ROCK, 0.6);
  const stal = S([0.64, 0.58, 0.47], M.ROCK, 0.35);
  const r = rng(7701);

  f.run(g, () => {
    // Vaulted organic Yucatan karst cavern shell
    caveShell(g, f, karst, { seed: 77, grow: 1.38, floor: -0.78 });

    // Submerged stepped limestone pool shelves along side walls
    g.style(karstWet);
    g.rbox(-f.hw * 0.78, -f.hh * 0.78, -f.depth * 0.52, f.hw * 0.52, 2.2, f.depth * 0.76, 0.45);
    g.rbox(f.hw * 0.78, -f.hh * 0.78, -f.depth * 0.48, f.hw * 0.48, 1.9, f.depth * 0.72, 0.45);

    // Dense vaulted stalactite curtains hanging from the ceiling (56 formations)
    g.style(stal);
    for (let i = 0; i < 56; i++) {
      const u = r.range(-f.hw * 0.92, f.hw * 0.92);
      const d = r.range(1.1, f.depth * 0.90);
      const rad = r.range(0.14, 0.52);
      const len = r.range(1.6, 5.8);
      g.cylinder(u, f.hh * 0.78 - len, -d, 0.03, rad, len, 7);
    }

    // Rising stalagmites emerging from the shallow ledges & submerged cavern floor (32 formations)
    for (let i = 0; i < 32; i++) {
      const u = r.range(-f.hw * 0.88, f.hw * 0.88);
      const d = r.range(1.6, f.depth * 0.86);
      const rad = r.range(0.22, 0.68);
      const len = r.range(1.4, 4.6);
      g.style(i % 2 === 0 ? stal : karstWet);
      g.cylinder(u, -f.hh * 0.76, -d, rad, rad * 0.16, len, 7);
    }

    // 6 dramatic fused floor-to-ceiling karst limestone speleothem columns
    for (const [cu, cd, cr2] of [[-9.2, 4.5, 0.72], [8.8, 5.2, 0.68], [-6.5, 9.8, 0.85], [6.2, 10.2, 0.78], [-11.0, 8.2, 0.65], [10.6, 7.8, 0.62]]) {
      g.style(stal);
      g.lathe(cu, -f.hh * 0.78, -cd, [
        [cr2 * 1.45, 0], [cr2 * 0.92, f.hh * 0.38], [cr2 * 0.68, f.hh * 0.78],
        [cr2 * 0.88, f.hh * 1.18], [cr2 * 1.52, f.hh * 1.56],
      ], 10);
    }

    // Diving cave skylight oculus shaft & luminous turquoise god-ray column!
    g.style(karstWet);
    g.lathe(0.4, f.hh * 0.48, -f.depth * 0.52, [
      [3.5, 0], [3.0, 0.45], [2.4, 2.2], [2.2, 4.6],
    ], 14, { smooth: true });
    // Glowing sunlit turquoise light shaft descending from the diving oculus straight into the pool
    g.style(S([0.20, 0.86, 0.96], M.LANTERN, 0, 0.75));
    g.cylinder(0.4, -f.hh * 0.56, -f.depth * 0.52, 2.35, 1.35, f.hh * 1.36, 12, false);

    // Tangled dark jungle tree roots piercing down from ceiling fissures into the aquifer (22 roots)
    g.style(S([0.24, 0.14, 0.07], M.BARK));
    for (let i = 0; i < 22; i++) {
      const u = r.range(-f.hw * 0.74, f.hw * 0.74);
      const d = r.range(1.8, f.depth * 0.82);
      g.tube([
        [u, f.hh * 0.92, -d],
        [u + r.range(-0.8, 0.8), f.hh * 0.25, -d + r.range(-0.6, 0.6)],
        [u + r.range(-0.6, 0.6), -f.hh * 0.28, -d + r.range(-0.5, 0.5)],
        [u + r.range(-0.4, 0.4), -f.hh * 0.76, -d],
      ], [r.range(0.08, 0.14), 0.09, 0.06, 0.04], 5);
    }

    // Luminous glowing sapphire-turquoise subterranean aquifer pool!
    g.style(S([0.04, 0.62, 0.76], M.WATER, 0.12, 0.58));
    g.box(0, -f.hh * 0.56, -f.depth * 0.50, f.hw * 2.1, 0.36, f.depth * 0.96);
    // Deep glowing cyan underwater basin floor beneath the pool
    g.style(S([0.02, 0.38, 0.52], M.LANTERN, 0, 0.42));
    g.box(0, -f.hh * 0.76, -f.depth * 0.50, f.hw * 1.95, 0.18, f.depth * 0.88);
  });

  // Rich turquoise underwater & sunlit shaft chamber illumination
  for (const u of [-9, -3.5, 3.5, 9]) {
    chamberLamp(ctx, f, u, 2.2, 5.8, [0.18, 0.88, 0.98], 22, 1.25);
  }
  chamberLamp(ctx, f, 0.4, 6.2, f.depth * 0.52, [0.65, 0.96, 1.0], 24, 1.45);
}

// ---- Main Entry: Assemble All of Mexico (wedge w=7) -------------------------
export function mexico(ctx, world) {
  const { life } = world;
  const r = ctx.rng;

  chichenItza(ctx);
  cenoteDetails(ctx, world);
  colonialTown(ctx);
  cenoteCavern(ctx);

  // ---- Living World: Traffic, Fiesta Crowds, Chichen Itza Tourists & Wildlife ----
  const roadLoop = new Path(ctx, streetLoop(linePoints(MAIN_ROAD, 14), 2.8), { closed: true });
  const mexCarCols = [
    [0.84, 0.14, 0.24], [0.08, 0.52, 0.58], [0.92, 0.70, 0.08],
    [0.88, 0.86, 0.80], [0.12, 0.26, 0.64], [0.82, 0.32, 0.12],
  ];
  for (let i = 0; i < 16; i++) {
    life.drive(ctx, r.pick(['car', 'hatch', 'taxi', 'bus', 'suv']), roadLoop, {
      speed: r.range(7.5, 11.5), tint: r.pick(mexCarCols),
    });
  }

  // Zocalo Fiesta / Mariachi Gathering & Strolling Plaza Crowds
  const fiestaTints = [
    [0.88, 0.10, 0.34], [0.94, 0.68, 0.04], [0.06, 0.54, 0.58],
    [0.84, 0.82, 0.76], [0.14, 0.24, 0.64], [0.06, 0.06, 0.08],
  ];
  mill(life, ctx, ['man', 'woman', 'photog'], ZOCALO.x, ZOCALO.z, 26, 22, 75, {
    face: [ZOCALO.x, ZOCALO.z], tints: fiestaTints,
  });
  const zocaloWalk = new Path(ctx, ovalPoints(ZOCALO.x, ZOCALO.z, 25, 22, 16), { closed: true });
  stroll(life, ctx, ['man', 'woman', 'photog'], zocaloWalk, 28, { speed: [0.9, 1.4], lane: 2.2, tints: fiestaTints });

  // Chichen Itza Tourists & Explorers strolling between El Castillo, Ballcourt, Warriors & Caracol
  mill(life, ctx, ['man', 'woman', 'photog', 'hiker'], PYRAMID.x - 42, PYRAMID.z, 28, 36, 48, {
    face: [PYRAMID.x, PYRAMID.z],
  });
  mill(life, ctx, ['man', 'woman', 'photog'], BALLCOURT.x, BALLCOURT.z, 18, 9, 16, {
    face: [BALLCOURT.x, BALLCOURT.z - 14],
  });
  mill(life, ctx, ['man', 'woman', 'photog', 'hiker'], CARACOL.x - 24, CARACOL.z, 14, 16, 14, {
    face: [CARACOL.x, CARACOL.z],
  });
  const plazaWalk = new Path(ctx, [
    [PYRAMID.x - 44, PYRAMID.z - 40], [BALLCOURT.x + 28, BALLCOURT.z + 18],
    [PYRAMID.x - 44, PYRAMID.z + 44], [CARACOL.x - 26, CARACOL.z - 10],
    [PYRAMID.x + 38, PYRAMID.z + 42], [WARRIORS.x - 32, WARRIORS.z + 24],
    [PYRAMID.x + 36, PYRAMID.z - 42],
  ], { closed: true });
  stroll(life, ctx, ['man', 'woman', 'photog', 'hiker'], plazaWalk, 30, { speed: [0.95, 1.45], lane: 2.6 });

  // Sacred Cenote swimmers & overlook visitors
  const aEnd = 3.48;
  const jetX = CENOTE.x + Math.cos(aEnd) * (CENOTE.r - 11);
  const jetZ = CENOTE.z + Math.sin(aEnd) * (CENOTE.r - 11);
  mill(life, ctx, ['beach', 'beachm', 'photog'], jetX, jetZ, 4.5, 4.5, 10, {
    y: CENOTE.level + 0.98, face: [CENOTE.x, CENOTE.z],
  });
  mill(life, ctx, ['man', 'woman', 'photog', 'beach'], CENOTE.x + Math.cos(2.02) * (CENOTE.r + 3), CENOTE.z + Math.sin(2.02) * (CENOTE.r + 3), 5, 5, 12, {
    face: [CENOTE.x, CENOTE.z],
  });

  // Flocks of Scarlet Macaws & Toucans soaring above El Castillo, Cenote & Yucatan jungle!
  for (let i = 0; i < 24; i++) {
    const isCenote = i < 6;
    const cx = isCenote ? CENOTE.x : PYRAMID.x + r.range(-240, 220);
    const cz = isCenote ? CENOTE.z : PYRAMID.z + r.range(-300, 300);
    const rad = isCenote ? r.range(28, 62) : r.range(46, 125);
    const alt = r.range(38, 82);
    const ph = r() * TAU;
    const spd = r.range(0.28, 0.42) * (i % 3 === 0 ? -1 : 1);
    life.custom(ctx, 'b', i % 3 === 0 ? 'toucan' : 'macaw', (t, out) => {
      const a = ph + t * spd;
      out.x = cx + Math.cos(a) * rad;
      out.z = cz + Math.sin(a) * rad;
      out.y = alt + Math.sin(t * 1.4 + ph) * 3.2;
      out.yaw = Math.atan2(-Math.cos(a) * spd, -Math.sin(a) * spd);
    }, { act: BACT.flap });
  }

  // Desert vultures circling high over the Sierra Madre red-rock mesas
  for (let i = 0; i < 6; i++) {
    const cx = r.range(360, 720), cz = r.range(-180, 140), rad = r.range(45, 95), alt = r.range(72, 108), ph = r() * TAU;
    life.custom(ctx, 'b', 'vulture', (t, out) => {
      const a = ph + t * 0.22;
      out.x = cx + Math.cos(a) * rad;
      out.z = cz + Math.sin(a) * rad;
      out.y = alt + Math.sin(t * 0.7 + ph) * 2.5;
      out.yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
    }, { act: BACT.soar });
  }

  // Pigeons circling the Baroque Cathedral towers & Zocalo
  for (let i = 0; i < 10; i++) {
    const rad = r.range(18, 42), alt = r.range(32, 48), ph = r() * TAU;
    life.custom(ctx, 'b', 'pigeon', (t, out) => {
      const a = ph + t * 0.55;
      out.x = ZOCALO.x + 42 + Math.cos(a) * rad;
      out.z = ZOCALO.z + Math.sin(a) * rad;
      out.y = alt + Math.sin(t * 2.1 + ph) * 1.8;
      out.yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
    }, { act: BACT.flap });
  }

  // ---- 5. Flora: Blue Tequila Agave Rows, Saguaro Red-Rock Desert & Dense Yucatan Jungle ----

  // Crisp rows of Blue Tequila Agave in the Agave Valley (x: 425..800, z: -15..250)
  for (let x = 430; x < 798; x += 7.5) {
    for (let z = -14; z < 246; z += 6.2) {
      if (Math.abs(z) > halfWidth(x) - 18) continue;
      if (MAIN_ROAD.near(x, z).d < 10 || ARROYO.near(x, z).d < 14) continue;
      if (r.chance(0.18)) continue;
      const ax = x + r.range(-0.45, 0.45);
      const az = z + r.range(-0.45, 0.45);
      const ay = ctx.h(ax, az);
      ctx.add('agave', ax, ay - 0.08, az, r() * TAU, r.range(0.9, 1.38));
    }
  }

  // Towering Saguaro Cacti, desert scrub & red-rock boulders crowning the Sierra Madre mesas
  scatter(ctx, { x0: 180, x1: 835, spacing: 20, seed: 808 }, (x, z, rng2) => {
    if (x > 420 && x < 805 && z > -20 && z < 252) return; // keep agave valley pure agave
    if (Math.hypot(x - HACIENDA.x, z - HACIENDA.z) < 44) return;
    if (MAIN_ROAD.near(x, z).d < 10) return;
    const y = ctx.h(x, z);
    const ar = ARROYO.near(x, z);
    if (ar.d < 11) {
      if (rng2.chance(0.45)) rock(ctx, x, z, rng2.range(0.7, 1.8), [0.46, 0.24, 0.14], { kind: 'rock2', squash: 0.65 });
      return;
    }
    const pick = rng2();
    if (pick < 0.48) ctx.add('cactus', x, y - 0.15, z, rng2() * TAU, rng2.range(0.85, 1.48));
    else if (pick < 0.76) ctx.add(rng2.chance(0.5) ? 'drybush' : 'scrub', x, y - 0.12, z, rng2() * TAU, rng2.range(0.8, 1.35));
    else rock(ctx, x, z, rng2.range(1.1, 3.2), [0.44, 0.20, 0.11], { kind: rng2.chance(0.5) ? 'rock' : 'rock2', squash: 0.72 });
  });

  // Dense Multi-Layered Yucatan Tropical Jungle surrounding Chichen Itza, Cenote & Pueblo
  scatter(ctx, { x0: 840, x1: 2150, spacing: 13.5, seed: 809 }, (x, z, rng2) => {
    // Keep Colonial Pueblo clear
    if (x > TOWN.x0 - 14 && x < TOWN.x1 + 14 && z > TOWN.z0 - 14 && z < TOWN.z1 + 14) return;
    // Keep Chichen Itza Grand Ceremonial Precinct (El Castillo, Ballcourt, Warriors, Caracol) cleanly cleared
    if (x > 1568 && x < 1902 && z > -126 && z < 224) return;
    // Keep Sacred Cenote basin clear (rim palms handled in cenoteDetails)
    if (Math.hypot(x - CENOTE.x, z - CENOTE.z) < CENOTE.r + 11) return;
    // Keep roads & sacbe causeways clear
    if (MAIN_ROAD.near(x, z).d < 9.5 || JUNGLE_ROAD.near(x, z).d < 9.0) return;
    if (CENOTE_PATH.near(x, z).d < 7.5 || SACBE_CENOTE.near(x, z).d < 7.8) return;

    const y = ctx.h(x, z);
    if (y < 14) return;

    const p = rng2();
    const sp = p < 0.28 ? 'jungle' : p < 0.50 ? 'jungle2' : p < 0.64 ? 'emergent' : p < 0.78 ? 'coconut' : p < 0.90 ? 'broad' : 'tropicbush';
    ctx.add(sp, x, y - 0.35, z, rng2() * TAU, rng2.range(0.82, 1.38));

    // Lush tropical understory ferns & bushes beneath the canopy
    if (rng2.chance(0.42)) {
      const fx = x + rng2.range(-4.5, 4.5), fz = z + rng2.range(-4.5, 4.5);
      if (Math.abs(fz) < halfWidth(fx) - 6) {
        const fy = ctx.h(fx, fz);
        if (fy >= 14) ctx.add(rng2.chance(0.55) ? 'fern' : 'bush', fx, fy - 0.1, fz, rng2() * TAU, rng2.range(0.9, 1.45));
      }
    }
  });
}
