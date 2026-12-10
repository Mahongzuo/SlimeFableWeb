// China: Guilin karst towers & natural gorge arches, monumental Jinshanling/Mutianyu Great Wall
// with Dilou watchtowers, Guancheng pass gatehouse & Fenghuotai signal beacons,
// living Jiangnan/Yangshuo water town (5 archetypes, Fengyuqiao wind-and-rain bridge, moon arch bridges,
// Drum Tower temple, Paifang archways, sampans & lanterns), Longji 12-tier rice terraces with Miao stilt
// granaries, emerald bamboo grove, Shanshui Ting double-eave hilltop pavilion, and Terracotta Warrior Pit.
import { M } from '../../../world/geo.js';
import {
  S, C, walls, gableRoof, hipRoof, windowAt, doorAt, bench, lanternPaper,
  signBoard, table, chair, bicycle, post, pot, cable, crate, barrel,
} from '../../../world/kit.js';
import {
  CN, KARST, WALL_RIDGE, LI_RIVER, TOWN, CANAL, TOWN_ROAD, TERRACE, PAVILION, BAMBOO, terraceContour,
} from '../layout/china.js';
import { Path, ACT, AACT, BACT } from '../../../world/life.js';
import { scatter } from '../../../world/vegetation.js';
import {
  rock, cavityFrame, roomShell, chamberLamp, streetLoop, linePoints, stroll, mill, stall,
} from '../../../world/countries/common.js';
import { TAU, lerp, clamp, ellSD } from '../../../lib/math.js';
import { halfWidth, inWedge } from '../../../layout/common.js';

// ---- Chinese material palette -----------------------------------------------
const WALL_STONE = S([0.36, 0.34, 0.30], M.ASHLAR, 0.42);
const STONE_TRIM = S([0.44, 0.42, 0.38], M.ASHLAR, 0.25);
const COBBLE_DECK = S([0.29, 0.28, 0.26], M.COBBLE);
const DARK_BRICK = S([0.27, 0.26, 0.25], M.BRICK, 0.3);
const DARK_TILE = S([0.072, 0.080, 0.095], M.ROOF_JP);
const GLAZED_TILE = S([0.055, 0.078, 0.105], M.ROOF_JP);
const WHITE_WALL = S([0.79, 0.77, 0.71], M.PLASTER);
const WARM_PLASTER = S([0.74, 0.70, 0.61], M.PLASTER);
const VERM = S([0.60, 0.055, 0.018], M.WOOD);
const VERM_PAINT = S([0.62, 0.06, 0.018], M.PAINT, 0.32);
const DARK_WOOD = S(C.darkWood, M.WOOD);
const CEDAR_WOOD = S([0.16, 0.095, 0.048], M.WOOD);
const CEDAR_BOARD = S([0.19, 0.115, 0.058], M.BOARDS);
const GOLD = S([0.90, 0.64, 0.16], M.GOLD, 0.32);
const BRONZE = S([0.24, 0.20, 0.11], M.METAL, 0.25);
const MARBLE = S([0.82, 0.79, 0.73], M.MARBLE, 0.2);
const CRIMSON = S([0.74, 0.045, 0.02], M.FABRIC, 0, 0, 0.48);

// ---- Reusable Chinese architectural primitives ------------------------------

// Sweeping upturned hip-and-gable (Xieshan) roof with ridge beam & gilded Chiwen dragon ornaments
function xieshanRoof(g, w, d, y, rise, over, style = DARK_TILE, {
  flare = 0.65, curve = 1.72, ridgeFrac = 0.38, chiwen = true, ridgeColor = [0.05, 0.055, 0.068],
} = {}) {
  const rs = S(ridgeColor, M.PAINT, 0.35);
  hipRoof(g, w, d, y, rise, over, style, {
    flare, curve, seg: 8, ridgeFrac, steps: 5, soffit: C.darkWood, ridgeStyle: rs, thick: 0.16,
  });
  const W = w * 0.5 + over;
  const rx = Math.max(0.4, W * ridgeFrac);
  const ry = y + rise;
  // prominent raised main ridge beam
  g.style(rs);
  g.box(0, ry - 0.05, 0, rx * 2 + 0.35, 0.38, 0.34);
  if (chiwen) {
    // gilded Chiwen dragon-tail finials curling inward at both ridge ends
    g.style(GOLD);
    for (const sx of [-1, 1]) {
      g.tube([
        [sx * (rx + 0.06), ry + 0.2, 0],
        [sx * (rx + 0.22), ry + 0.62, 0],
        [sx * (rx - 0.08), ry + 0.96, 0],
        [sx * (rx - 0.26), ry + 0.78, 0],
      ], [0.16, 0.13, 0.10, 0.06], 6);
    }
    // central gilded lotus jewel
    g.sphere(0, ry + 0.48, 0, 0.16, 0.24, 0.16, 8, 6);
  }
}

// Concave upturned polygonal (6 or 8-sided) pagoda / pavilion roof
function polyRoof(g, rBot, rTop, y, h, style = DARK_TILE, {
  sides = 8, flare = 0.52, steps = 5, ridge = true, finial = true,
} = {}) {
  const rings = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const rad = lerp(rBot, rTop, Math.pow(t, 0.88));
    const yy = y + h * Math.pow(t, 1.55);
    const lift = flare * Math.pow(1 - t, 2.3);
    const ring = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU;
      ring.push([Math.cos(a) * rad, yy + lift, -Math.sin(a) * rad]);
    }
    rings.push(ring);
  }
  g.style(style);
  g.loft(rings, { closed: true, caps: false, smooth: false, flip: false });
  // dark wood eave underside skirt
  g.style(DARK_WOOD);
  const low = rings[0];
  for (let i = 0; i < sides; i++) {
    const a = low[i], b = low[(i + 1) % sides];
    g.quad([a[0], a[1] - 0.14, a[2]], [b[0], b[1] - 0.14, b[2]], b, a);
    g.quad([b[0], b[1] - 0.14, b[2]], [a[0], a[1] - 0.14, a[2]], [a[0] * 0.65, y - 0.1, a[2] * 0.65], [b[0] * 0.65, y - 0.1, b[2] * 0.65]);
  }
  // raised hip ridge ribs sweeping up each corner
  if (ridge) {
    g.style(S([0.045, 0.05, 0.06], M.PAINT, 0.35));
    for (let i = 0; i < sides; i++) {
      const pts = rings.map((rr) => [rr[i][0], rr[i][1] + 0.06, rr[i][2]]);
      g.tube(pts, pts.map((_, k) => 0.08 + 0.04 * (1 - k / steps)), 5);
    }
  }
  if (finial && rTop < 0.8) {
    g.style(GOLD);
    g.lathe(0, y + h, 0, [[0.38, 0], [0.24, 0.22], [0.30, 0.52], [0.14, 0.85], [0.20, 1.12], [0.02, 1.55]], 10);
  }
}

// Dougong stacked wooden bracket frieze along local +z face
function dougongRow(g, span, y, z, count = 4) {
  const step = span / Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const px = count === 1 ? 0 : -span * 0.5 + i * step;
    g.style(VERM);
    g.box(px, y, z + 0.04, 0.40, 0.15, 0.42);
    g.box(px, y + 0.15, z + 0.24, 0.16, 0.14, 0.78);
    g.box(px, y + 0.15, z + 0.05, 0.78, 0.13, 0.16);
    g.box(px, y + 0.29, z + 0.48, 0.14, 0.13, 0.86);
    g.style(S(C.cream, M.WOOD));
    g.box(px - 0.30, y + 0.28, z + 0.06, 0.16, 0.10, 0.16);
    g.box(px + 0.30, y + 0.28, z + 0.06, 0.16, 0.10, 0.16);
    g.box(px, y + 0.41, z + 0.82, 0.16, 0.10, 0.16);
  }
  g.style(VERM);
  g.box(0, y + 0.42, z + 0.48, span + 0.9, 0.14, 0.16);
}

// Carved white marble guardian stone lion (Shishi) on pedestal, facing +z
function stoneLion(g, x, y, z, yaw = 0, s = 1.0) {
  g.at(x, y, z, yaw, () => {
    g.style(MARBLE);
    // stepped carved lotus plinth
    g.rbox(0, -0.1, 0, 1.15 * s, 0.42 * s, 1.45 * s, 0.06 * s);
    g.rbox(0, 0.32 * s, 0, 0.92 * s, 0.58 * s, 1.18 * s, 0.05 * s);
    g.box(0, 0.90 * s, 0, 1.02 * s, 0.12 * s, 1.28 * s);
    // seated haunches & muscular chest
    g.sphere(0, 1.32 * s, -0.14 * s, 0.34 * s, 0.34 * s, 0.42 * s, 8, 6);
    g.sphere(0, 1.62 * s, 0.12 * s, 0.33 * s, 0.38 * s, 0.32 * s, 8, 6);
    // front legs & paws (one on embroidered ball)
    for (const sx of [-0.20, 0.20]) {
      g.cylinder(sx * s, 1.02 * s, 0.28 * s, 0.10 * s, 0.11 * s, 0.56 * s, 7);
    }
    g.sphere(0.18 * s, 1.12 * s, 0.42 * s, 0.12 * s, 0.12 * s, 0.12 * s, 7, 5);
    // head, broad snout & curly mane ring
    g.sphere(0, 2.02 * s, 0.20 * s, 0.27 * s, 0.26 * s, 0.28 * s, 9, 7);
    g.sphere(0, 1.98 * s, 0.42 * s, 0.16 * s, 0.13 * s, 0.13 * s, 7, 5);
    for (const sx of [-0.18, 0.18]) g.sphere(sx * s, 2.24 * s, 0.16 * s, 0.08 * s, 0.09 * s, 0.07 * s, 6, 4);
  });
}

// Semicircular dark arched embrasure / portal facing +z with radiating stone voussoirs
function archOpening(g, x, y, z, w, h, frame = STONE_TRIM) {
  const r = w * 0.5;
  const springY = y + Math.max(0.2, h - r);
  const seg = 8;
  // dark recessed arch back
  g.style(S([0.035, 0.03, 0.028], M.PLAIN));
  g.box(x, y, z + 0.02, w, springY - y, 0.12);
  const archPts = [[x - r, springY, z + 0.08]];
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI - (i / seg) * Math.PI;
    archPts.push([x + Math.cos(a) * r, springY + Math.sin(a) * r, z + 0.08]);
  }
  g.polygon(archPts, false);
  // carved stone voussoirs & jamb piers
  g.style(frame);
  for (const sx of [-1, 1]) g.box(x + sx * (r + 0.16), y, z + 0.06, 0.32, springY - y, 0.24);
  for (let i = 0; i < seg; i++) {
    const a = Math.PI - ((i + 0.5) / seg) * Math.PI;
    const vx = x + Math.cos(a) * (r + 0.18), vy = springY + Math.sin(a) * (r + 0.18);
    g.at(vx, vy, z + 0.08, 0, () => {
      g.box(0, -0.15, 0, 0.34, 0.34, 0.26);
    }, 1, 0, a - Math.PI * 0.5);
  }
}

// Crimson Ming banner on timber mast
function mingBanner(g, x, y, z, h = 6.2, col = CRIMSON) {
  post(g, x, z, h, 0.065, DARK_WOOD, y);
  g.style(GOLD);
  g.sphere(x, y + h + 0.12, z, 0.10, 0.16, 0.10, 6, 4);
  g.style(DARK_WOOD);
  g.box(x, y + h - 0.15, z + 0.72, 0.06, 0.06, 1.48);
  g.style(col);
  g.card(
    [x, y + h - 2.35, z + 0.08], [x, y + h - 2.15, z + 1.42],
    [x, y + h - 0.18, z + 1.42], [x, y + h - 0.18, z + 0.08],
  );
  // gold border stripe
  g.style(S([0.88, 0.62, 0.14], M.FABRIC, 0, 0, 0.35));
  g.card(
    [x + 0.015, y + h - 2.25, z + 0.12], [x + 0.015, y + h - 2.08, z + 1.38],
    [x + 0.015, y + h - 1.92, z + 1.38], [x + 0.015, y + h - 2.05, z + 0.12],
  );
}

// Carved stone lantern for temple & pavilion paths
function chineseStoneLantern(ctx, x, y, z, s = 1.0) {
  const g = ctx.detail(x, z);
  g.at(x, y, z, 0, () => {
    g.style(STONE_TRIM);
    g.cylinder(0, -0.15, 0, 0.42 * s, 0.34 * s, 0.28 * s, 6);
    g.cylinder(0, 0.13 * s, 0, 0.15 * s, 0.13 * s, 0.92 * s, 6);
    g.lathe(0, 1.04 * s, 0, [[0.18 * s, 0], [0.40 * s, 0.14 * s], [0.38 * s, 0.22 * s]], 6, { smooth: false });
    g.style(S([1.0, 0.62, 0.22], M.LAMP, 0, 0.55));
    g.cylinder(0, 1.26 * s, 0, 0.22 * s, 0.22 * s, 0.36 * s, 6);
    g.style(STONE_TRIM);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      g.box(Math.cos(a) * 0.25 * s, 1.26 * s, Math.sin(a) * 0.25 * s, 0.06 * s, 0.38 * s, 0.06 * s);
    }
    polyRoof(g, 0.58 * s, 0.05 * s, 1.64 * s, 0.38 * s, STONE_TRIM, { sides: 6, flare: 0.12 * s, steps: 3, ridge: false, finial: false });
    g.style(STONE_TRIM);
    g.sphere(0, 2.08 * s, 0, 0.10 * s, 0.14 * s, 0.10 * s, 6, 4);
  });
  ctx.lamp(x, y + 1.45 * s, z, [1.0, 0.56, 0.20], 5.5 * s, 0.45);
}

// ---- 1. Monumental Jinshanling / Mutianyu Great Wall ------------------------

function dilouWatchtower(ctx, x, y, z, yaw) {
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  const foot = 14.0, baseH = 11.4;
  ctx.block(x, z, 6.8, 6.8, yaw, y + 20.5);
  g.at(x, y, z, yaw, () => {
    // battered lower fortress tower (wider at buried base, tapering cleanly to parapet deck)
    g.style(WALL_STONE);
    const bot = 7.4, mid = 6.4, top = 5.9;
    const sqRing = (r, yy) => [[-r, yy, r], [r, yy, r], [r, yy, -r], [-r, yy, -r]];
    g.loft([sqRing(bot, -foot), sqRing(mid, 0), sqRing(top, baseH)], { closed: true, caps: true, smooth: false, flip: false });
    // dressed stone cornice molding
    g.style(STONE_TRIM);
    g.box(0, baseH - 0.35, 0, top * 2 + 0.36, 0.38, top * 2 + 0.36);
    g.style(COBBLE_DECK);
    g.box(0, baseH, 0, top * 2 - 0.4, 0.20, top * 2 - 0.4);
    // crenellated parapet deck with corner piers & merlons
    g.style(WALL_STONE);
    for (const s of [-1, 1]) {
      g.box(0, baseH, s * (top - 0.28), top * 2 - 0.1, 1.05, 0.56);
      g.box(s * (top - 0.28), baseH, 0, 0.56, 1.05, top * 2 - 0.1);
      for (let k = -4.2; k <= 4.2; k += 2.1) {
        g.box(k, baseH + 1.05, s * (top - 0.28), 1.25, 0.92, 0.52);
        g.box(s * (top - 0.28), baseH + 1.05, k, 0.52, 0.92, 1.25);
      }
    }
    // brick upper watch hall
    const uw = 8.4, ud = 8.4, uh = 3.9;
    g.style(DARK_BRICK);
    g.box(0, baseH + 0.2, 0, uw, uh, ud);
    // vermilion timber corner pillars & frieze
    g.style(VERM);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.cylinder(sx * (uw * 0.5 - 0.08), baseH + 0.2, sz * (ud * 0.5 - 0.08), 0.20, 0.19, uh, 8);
    }
    for (let side = 0; side < 4; side++) {
      g.at(0, baseH + 0.2, 0, side * Math.PI * 0.5, () => {
        dougongRow(g, uw - 0.6, uh - 0.05, ud * 0.5 - 0.05, 4);
      });
    }
    // sweeping upturned hip-and-gable (Xieshan) dark tiled roof
    xieshanRoof(g, uw + 0.2, ud + 0.2, baseH + 0.2 + uh + 0.46, 3.3, 1.65, DARK_TILE, {
      flare: 0.68, ridgeFrac: 0.34, chiwen: true,
    });
  });
  // 3 arched dark embrasures per face + upper hall doors/windows + drainage spouts + Ming banner
  d.at(x, y, z, yaw, () => {
    for (let side = 0; side < 4; side++) {
      d.at(0, 0, 0, side * Math.PI * 0.5, () => {
        for (const ox of [-3.2, 0, 3.2]) {
          archOpening(d, ox, 6.2, 6.15, 1.65, 2.7, STONE_TRIM);
        }
        // upper hall red doorway & glowing shoji flanking windows mounted at deck level
        d.at(0, baseH + 0.2, 0, 0, () => {
          doorAt(d, 0, 4.22, 1.6, 2.45, { color: [0.42, 0.06, 0.02], frame: C.darkWood, step: false });
        });
        for (const sx of [-2.45, 2.45]) {
          windowAt(d, sx, baseH + 2.15, 4.22, 1.15, 1.3, { frame: C.darkWood, lit: 0.55, style: 'shoji' });
        }
        // drainage stone spouts below deck cornice
        d.style(STONE_TRIM);
        for (const sx of [-4.2, 4.2]) d.box(sx, baseH - 0.52, 6.38, 0.28, 0.24, 1.05);
      });
    }
    mingBanner(d, 4.6, baseH + 1.1, 4.6, 6.4, CRIMSON);
  });
  ctx.lamp(x, y + baseH + 2.6, z, [1.0, 0.58, 0.22], 14, 0.72);
}

function guanchengPassGate(ctx, x, y, z, yaw) {
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  const foot = 14.0, baseH = 12.6;
  ctx.block(x, z, 9.6, 7.6, yaw, y + 29);
  g.at(x, y, z, yaw, () => {
    // monumental battered stone fortress bastion
    g.style(WALL_STONE);
    const rectRing = (hx, hz, yy) => [[-hx, yy, hz], [hx, yy, hz], [hx, yy, -hz], [-hx, yy, -hz]];
    g.loft([rectRing(10.6, 8.6, -foot), rectRing(9.6, 7.6, 0), rectRing(8.8, 6.8, baseH)], {
      closed: true, caps: true, smooth: false, flip: false,
    });
    g.style(STONE_TRIM);
    g.box(0, baseH - 0.4, 0, 18.2, 0.45, 14.2);
    g.style(COBBLE_DECK);
    g.box(0, baseH, 0, 17.2, 0.22, 13.2);
    // crenellated bastion terrace
    g.style(WALL_STONE);
    for (const sz of [-1, 1]) {
      g.box(0, baseH, sz * 6.5, 17.6, 1.15, 0.62);
      for (let k = -7.2; k <= 7.2; k += 2.4) g.box(k, baseH + 1.15, sz * 6.5, 1.35, 1.0, 0.58);
    }
    for (const sx of [-1, 1]) {
      g.box(sx * 8.5, baseH, 0, 0.62, 1.15, 13.0);
      for (let k = -4.8; k <= 4.8; k += 2.4) g.box(sx * 8.5, baseH + 1.15, k, 0.58, 1.0, 1.35);
    }

    // Tier 1 wooden gatehouse hall
    const y1 = baseH + 0.25, w1 = 13.4, d1 = 8.8, h1 = 4.5;
    g.style(DARK_BRICK);
    g.box(0, y1, 0, w1 - 1.2, h1, d1 - 1.2);
    // vermilion perimeter colonnade
    g.style(VERM);
    for (let i = 0; i < 6; i++) {
      const px = -w1 * 0.5 + (i * w1) / 5;
      for (const sz of [-1, 1]) g.cylinder(px, y1, sz * (d1 * 0.5 - 0.1), 0.24, 0.22, h1, 10);
    }
    for (const sz of [-1.8, 1.8]) {
      for (const sx of [-1, 1]) g.cylinder(sx * (w1 * 0.5 - 0.1), y1, sz, 0.24, 0.22, h1, 10);
    }
    for (const sz of [-1, 1]) {
      g.at(0, y1, 0, sz > 0 ? 0 : Math.PI, () => dougongRow(g, w1 - 0.8, h1 - 0.05, d1 * 0.5 - 0.05, 6));
    }
    for (const sx of [-1, 1]) {
      g.at(0, y1, 0, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, () => dougongRow(g, d1 - 0.8, h1 - 0.05, w1 * 0.5 - 0.05, 4));
    }
    // Lower sweeping Xieshan roof skirt
    xieshanRoof(g, w1 + 0.2, d1 + 0.2, y1 + h1 + 0.48, 2.5, 2.1, GLAZED_TILE, {
      flare: 0.72, ridgeFrac: 0.64, chiwen: false,
    });

    // Tier 2 upper watch gallery
    const y2 = y1 + h1 + 2.6, w2 = 9.8, d2 = 6.2, h2 = 3.5;
    // wrap-around vermilion balustrade
    g.style(VERM);
    for (const sz of [-1, 1]) g.box(0, y2 + 0.75, sz * (d2 * 0.5 + 0.55), w2 + 1.2, 0.12, 0.12);
    for (const sx of [-1, 1]) g.box(sx * (w2 * 0.5 + 0.55), y2 + 0.75, 0, 0.12, 0.12, d2 + 1.2);
    g.style(WARM_PLASTER);
    g.box(0, y2, 0, w2 - 0.4, h2, d2 - 0.4);
    g.style(VERM);
    for (let i = 0; i < 5; i++) {
      const px = -w2 * 0.5 + (i * w2) / 4;
      for (const sz of [-1, 1]) g.cylinder(px, y2, sz * (d2 * 0.5 - 0.08), 0.20, 0.18, h2, 8);
    }
    for (const sz of [-1, 1]) {
      g.at(0, y2, 0, sz > 0 ? 0 : Math.PI, () => dougongRow(g, w2 - 0.6, h2 - 0.05, d2 * 0.5 - 0.05, 5));
    }
    // Crowning double-eave Xieshan roof with golden Chiwen dragon finials
    xieshanRoof(g, w2 + 0.2, d2 + 0.2, y2 + h2 + 0.48, 3.6, 1.9, GLAZED_TILE, {
      flare: 0.76, ridgeFrac: 0.44, chiwen: true,
    });
  });

  // Grand arched stone tunnel portals, studded fortress doors, stone lions, plaque & lanterns
  d.at(x, y, z, yaw, () => {
    for (const sz of [-1, 1]) {
      d.at(0, 0, 0, sz > 0 ? 0 : Math.PI, () => {
        // projecting dressed-stone portal frame proud of the battered bastion face
        d.style(STONE_TRIM);
        d.box(0, -1.5, 7.38, 6.8, 9.8, 0.92);
        // grand vaulted stone tunnel arch
        archOpening(d, 0, 0.8, 7.78, 4.8, 6.4, STONE_TRIM);
        // flanking smaller arrow embrasures
        for (const sx of [-5.4, 5.4]) archOpening(d, sx, 6.4, 7.22, 1.65, 2.6, STONE_TRIM);
        // heavy studded vermilion wooden gate leaves swung ajar
        d.style(VERM);
        for (const sx of [-1, 1]) {
          d.at(sx * 2.2, 0.8, 7.82, sx * -0.45, () => {
            d.box(-sx * 1.1, 0, 0, 2.2, 4.4, 0.18);
            d.style(GOLD);
            for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
              d.sphere(-sx * (0.35 + c * 0.5), 0.7 + r * 0.95, 0.11, 0.06, 0.06, 0.04, 6, 4);
            }
          });
        }
        // carved stone plaque above portal arch
        if (ctx.world.atlas.cnWall) {
          signBoard(d, ctx.world.atlas.cnWall, 0, 8.85, 7.88, 3.8, 1.15, { emissive: 0.18, back: C.darkWood });
        }
        // stone lion guardians flanking the pass portal
        for (const sx of [-3.9, 3.9]) stoneLion(d, sx, -0.3, 9.0, 0, 1.1);
        // upper hall glowing lattice windows & hanging palace lanterns
        for (let k = -2; k <= 2; k++) {
          windowAt(d, k * 1.9, baseH + 2.3, 3.82, 1.25, 1.75, { frame: C.darkWood, lit: 0.65, style: 'shoji' });
        }
        for (const sx of [-4.2, -1.6, 1.6, 4.2]) {
          lanternPaper(d, sx, baseH + 4.3, 5.15, { color: [0.88, 0.06, 0.02], r: 0.28, h: 0.62, glow: 0.95 });
        }
      });
    }
    // wall-axis arched walk-through portals
    for (const sx of [-1, 1]) {
      d.at(0, 0, 0, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, () => {
        archOpening(d, 0, 7.6, 9.16, 3.4, 4.2, STONE_TRIM);
      });
    }
    // twin waving Ming banners
    for (const sx of [-7.2, 7.2]) mingBanner(d, sx, baseH + 1.1, 5.4, 7.2, CRIMSON);
  });
  ctx.lamp(x, y + baseH + 4.2, z, [1.0, 0.52, 0.18], 20, 0.95);
  ctx.lamp(x, y + baseH + 10.5, z, [1.0, 0.58, 0.22], 16, 0.8);
}

// Stepped spur signal beacon (Fenghuotai) on an adjacent mountain crag with smoking fire brazier
function fenghuotaiBeacon(ctx, fx, x, z, yaw) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  const foot = 12.0, H = 13.2;
  ctx.block(x, z, 4.8, 4.8, yaw, y + H + 3);
  g.at(x, y, z, yaw, () => {
    const sqRing = (r, yy) => [[-r, yy, r], [r, yy, r], [r, yy, -r], [-r, yy, -r]];
    g.style(WALL_STONE);
    g.loft([sqRing(5.2, -foot), sqRing(4.3, 0), sqRing(3.3, H * 0.55), sqRing(2.85, H)], {
      closed: true, caps: true, smooth: false, flip: false,
    });
    // stone stringcourses & crenellated rim
    g.style(STONE_TRIM);
    g.box(0, H * 0.55, 0, 6.9, 0.28, 6.9);
    g.box(0, H - 0.28, 0, 6.0, 0.32, 6.0);
    g.style(WALL_STONE);
    for (const s of [-1, 1]) {
      g.box(0, H, s * 2.65, 5.7, 0.95, 0.44);
      g.box(s * 2.65, H, 0, 0.44, 0.95, 5.7);
      for (const k of [-1.8, 0, 1.8]) {
        g.box(k, H + 0.95, s * 2.65, 1.05, 0.82, 0.42);
        g.box(s * 2.65, H + 0.95, k, 0.42, 0.82, 1.05);
      }
    }
    // iron/stone signal fire brazier & glowing ember heap on summit deck
    g.style(S([0.14, 0.13, 0.12], M.METAL));
    g.lathe(0, H + 0.2, 0, [[0.85, 0], [0.65, 0.45], [1.25, 0.95], [1.32, 1.35], [1.05, 1.35]], 10);
    g.style(S([1.0, 0.32, 0.05], M.EMBER, 0, 1.6));
    g.sphere(0, H + 1.35, 0, 0.95, 0.55, 0.95, 8, 5);
  });
  d.at(x, y, z, yaw, () => {
    // wooden signal access ladder leaning against tower
    d.style(CEDAR_WOOD);
    for (const sx of [-0.36, 0.36]) d.tube([[sx, -0.5, 4.4], [sx, H + 0.4, 2.95]], 0.055, 5);
    for (let k = 0; k < 18; k++) {
      const t = k / 17;
      d.box(0, lerp(0.4, H, t), lerp(4.25, 3.0, t), 0.78, 0.05, 0.05);
    }
  });
  // signal fire & rising smoke plume!
  fx.add(0, 'flame', x, y + H + 1.65, z, { radius: 0.75, scale: 1.55, count: 36 });
  fx.add(0, 'smoke', x, y + H + 2.3, z, { radius: 0.9, scale: 1.85, count: 55 });
  ctx.lamp(x, y + H + 2.4, z, [1.0, 0.45, 0.12], 18, 0.95);
}

function greatWall(ctx, world) {
  const { life, fx } = world;
  const pts = [];
  const o = {};
  const step = 12;
  for (let s = 0; s <= WALL_RIDGE.length; s += step) {
    WALL_RIDGE.at(s, o);
    if (Math.abs(o.z) > halfWidth(o.x) - 20) continue;
    pts.push([o.x, ctx.h(o.x, o.z), o.z, o.tx, o.tz]);
  }
  const topPath = [];
  const H = 7.8, W = 5.4, Wbot = 7.4, foot = 14.0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1];
    const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5, mz = (az + bz) * 0.5;
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    const yaw = Math.atan2(-dz, dx);
    const pitch = clamp(Math.atan2(by - ay, len), -0.30, 0.30);
    const g = ctx.geo(mx, mz), det = ctx.detail(mx, mz);
    const hl = len * 0.5 + 0.75;
    g.at(mx, my - foot, mz, yaw, () => {
      // battered trapezoidal ashlar stone wall body anchored -14m into ridge
      g.style(WALL_STONE);
      const prof = (xx) => [
        [xx, 0, -Wbot * 0.5],
        [xx, H + foot, -W * 0.5],
        [xx, H + foot, W * 0.5],
        [xx, 0, Wbot * 0.5],
      ];
      g.loft([prof(-hl), prof(hl)], { closed: true, caps: true, smooth: false, flip: false });
      // projecting stone cornice stringcourse
      g.style(STONE_TRIM);
      g.box(0, H + foot - 0.32, 0, len + 1.1, 0.32, W + 0.28);
      // cobble walkway deck
      g.style(COBBLE_DECK);
      g.box(0, H + foot, 0, len + 0.9, 0.22, W - 0.75);
      // double-row crenellated parapets: taller outer merlons with loopholes + lower inner parapet
      g.style(WALL_STONE);
      // outer (+z) battlement breastwork + crenellated merlons with dark arrow loopholes
      g.box(0, H + foot, W * 0.5 - 0.30, len + 0.8, 1.05, 0.60);
      const merlons = Math.max(2, Math.floor(len / 2.5));
      const mStep = len / merlons;
      for (let k = 0; k < merlons; k++) {
        const ux = -len * 0.5 + (k + 0.5) * mStep;
        g.style(WALL_STONE);
        g.box(ux, H + foot + 1.05, W * 0.5 - 0.30, 1.52, 1.12, 0.56);
        g.style(STONE_TRIM);
        g.box(ux, H + foot + 2.17, W * 0.5 - 0.30, 1.62, 0.12, 0.64);
        // recessed dark arrow loophole slit in merlon
        g.style(S([0.04, 0.035, 0.03], M.PLAIN));
        g.box(ux, H + foot + 1.28, W * 0.5 + 0.01, 0.22, 0.56, 0.06);
      }
      // inner (-z) lower parapet wall + coping stones
      g.style(WALL_STONE);
      g.box(0, H + foot, -(W * 0.5 - 0.28), len + 0.8, 0.95, 0.54);
      g.style(STONE_TRIM);
      g.box(0, H + foot + 0.95, -(W * 0.5 - 0.28), len + 0.85, 0.14, 0.62);
    }, 1, 0, pitch);

    // stepped stone stairs on sloping segments + granite drainage stone spouts
    det.at(mx, my - foot, mz, yaw, () => {
      const rise = by - ay;
      if (Math.abs(rise) > 0.55) {
        det.style(STONE_TRIM);
        const steps = Math.max(4, Math.min(14, Math.round(Math.abs(rise) * 2.8)));
        const sLen = len / steps;
        for (let k = 0; k < steps; k++) {
          const sx = -len * 0.5 + (k + 0.5) * sLen;
          det.box(sx, H + foot + 0.18, 0, sLen * 0.92, 0.18, W - 1.25);
        }
      }
      // stone drainage spouts projecting from outer & inner cornices
      if (i % 2 === 0) {
        det.style(STONE_TRIM);
        for (const side of [-1, 1]) {
          det.box(0, H + foot - 0.45, side * (W * 0.5 + 0.42), 0.24, 0.20, 0.95);
        }
      }
    }, 1, 0, pitch);

    ctx.block(mx, mz, len * 0.5 + 0.5, W * 0.5 + 0.5, yaw, Math.max(ay, by) + H + 2.6);
    topPath.push([mx, my + H + 0.42, mz]);
  }

  // Grand Pass Gatehouse (Guancheng) at the main central ridge crossing
  const gateIdx = Math.floor(pts.length * 0.45);
  if (gateIdx > 4 && gateIdx < pts.length - 4) {
    const [gx, gy, gz, gtx, gtz] = pts[gateIdx];
    guanchengPassGate(ctx, gx, gy, gz, Math.atan2(-gtz, gtx));
  }

  // Double-storey Dilou Watchtowers along strategic crests
  for (let i = 4; i < pts.length - 4; i += 13) {
    if (Math.abs(i - gateIdx) < 7) continue;
    const [x, y, z, tx, tz] = pts[i];
    dilouWatchtower(ctx, x, y, z, Math.atan2(-tz, tx));
  }

  // Stepped Spur Signal Beacons (Fenghuotai) on adjacent mountain crags with rising smoke
  for (const [idx, side, dist] of [
    [Math.max(6, gateIdx - 17), 1, 26],
    [Math.min(pts.length - 7, gateIdx + 14), -1, 28],
    [Math.min(pts.length - 6, gateIdx + 30), 1, 25],
  ]) {
    if (!pts[idx]) continue;
    const [px, , pz, tx, tz] = pts[idx];
    const bx = px - tz * side * dist, bz = pz + tx * side * dist;
    if (inWedge(bx, bz, 28)) fenghuotaiBeacon(ctx, fx, bx, bz, Math.atan2(-tz, tx));
  }

  // Hikers & tourists walking the Great Wall
  if (topPath.length > 6) {
    const p = new Path(ctx, topPath, { closed: false, smooth: false });
    stroll(life, ctx, ['hiker', 'photog', 'man', 'woman'], p, 52, { speed: [0.85, 1.35], lane: 1.35 });
  }
}

// ---- 2. Living Jiangnan / Yangshuo Water Town (5 Distinct Archetypes) -------

// Archetype 1: Huizhou Courtyard Merchant House (5-stepped Matouqiang gables, Meirenkao balcony, shopfront)
function huizhouHouse(ctx, x, z, yaw, w, d, floors, r, {
  shop = false, sign = null, courtyard = false, warm = false,
} = {}) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), det = ctx.detail(x, z), mic = ctx.micro(x, z);
  const h = floors * 3.25 + 0.55;
  const wallMat = warm ? WARM_PLASTER : WHITE_WALL;
  ctx.clear(x, z, w * 0.55 + 1.2, d * 0.55 + 1.2, yaw);
  ctx.block(x, z, w * 0.52, d * 0.52, yaw, y + h + 3.2);
  g.at(x, y, z, yaw, () => {
    walls(g, w, h, d, wallMat, { plinth: [0.22, 0.22, 0.21] });
    // 5-stepped black-tile-capped horse-head gable walls (Matouqiang) on left & right ends
    for (const sx of [-1, 1]) {
      const gx = sx * (w * 0.5 + 0.06);
      const tiers = [
        [h - 0.15, 1.05, d + 0.42],
        [h + 0.85, 0.95, d * 0.82],
        [h + 1.75, 0.90, d * 0.62],
        [h + 2.60, 0.85, d * 0.42],
        [h + 3.40, 0.78, d * 0.22],
      ];
      for (const [ty, th, td] of tiers) {
        g.style(wallMat);
        g.box(gx, ty, 0, 0.30, th, td);
        g.style(DARK_TILE);
        g.box(gx, ty + th, 0, 0.48, 0.13, td + 0.26);
        // upturned little tile eaves at tier ends
        for (const sz of [-1, 1]) {
          g.box(gx, ty + th + 0.08, sz * (td * 0.5 + 0.14), 0.46, 0.14, 0.16);
        }
      }
    }
    gableRoof(g, w - 0.12, d + 0.5, h, 2.55, 0.65, DARK_TILE, { gable: wallMat, ridge: DARK_TILE });
    // dark-wood horizontal cornice & fascia beam
    g.style(DARK_WOOD);
    g.box(0, 3.15, d * 0.5 + 0.04, w + 0.1, 0.22, 0.14);
    if (courtyard) {
      // whitewashed enclosing courtyard garden wall with circular moon-gate arch on the back/side
      const cw = w * 0.95, cd = 5.2, ch = 2.9;
      g.style(wallMat);
      g.box(0, 0, -(d * 0.5 + cd), cw, ch, 0.34);
      for (const sx of [-1, 1]) g.box(sx * (cw * 0.5 - 0.16), 0, -(d * 0.5 + cd * 0.5), 0.32, ch, cd);
      g.style(DARK_TILE);
      g.box(0, ch, -(d * 0.5 + cd), cw + 0.3, 0.18, 0.62);
      for (const sx of [-1, 1]) g.box(sx * (cw * 0.5 - 0.16), ch, -(d * 0.5 + cd * 0.5), 0.58, 0.18, cd + 0.2);
    }
  });
  det.at(x, y, z, yaw, () => {
    const zf = d * 0.5 + 0.02;
    // folding wooden shopfront / carved entrance doorway
    doorAt(det, 0, zf + .065, shop ? 2.6 : 1.25, 2.42, { color: [0.34, 0.08, 0.03], frame: C.darkWood });
    // carved dark-wood lattice windows on all storeys
    for (let fl = 0; fl < floors; fl++) {
      const wy = fl === 0 ? 1.35 : 3.25 * fl + 1.45;
      const n = Math.max(2, Math.floor(w / 2.2));
      for (let i = 0; i < n; i++) {
        const wx = -w * 0.5 + 1.15 + (i * (w - 2.3)) / Math.max(1, n - 1);
        if (fl === 0 && Math.abs(wx) < (shop ? 1.8 : 1.1)) continue;
        windowAt(det, wx, wy, zf, 1.05, 1.32, { frame: C.darkWood, lit: r.chance(0.6) ? 0.48 : 0, style: 'shoji' });
        // decorative wooden mullion cross-bars
        det.style(DARK_WOOD);
        det.box(wx, wy, zf + 0.05, 1.05, 0.04, 0.04);
        det.box(wx, wy - 0.65, zf + 0.05, 0.04, 1.32, 0.04);
      }
    }
    // projecting wooden upper balcony (Meirenkao) on 2-storey houses
    if (floors >= 2) {
      const bw = w * 0.72, by = 3.28;
      det.style(CEDAR_WOOD);
      det.box(0, by, zf + 0.48, bw, 0.14, 0.96);
      // carved cantilever brackets supporting balcony
      for (let k = -1; k <= 1; k++) {
        det.box(k * bw * 0.36, by - 0.34, zf + 0.36, 0.14, 0.36, 0.72);
      }
      // curved Meirenkao bench rail + vertical balusters
      det.box(0, by + 0.88, zf + 0.92, bw + 0.12, 0.08, 0.12);
      det.box(0, by + 0.44, zf + 0.72, bw - 0.1, 0.06, 0.38);
      const nb = Math.max(4, Math.floor(bw / 0.52));
      for (let k = 0; k <= nb; k++) {
        det.box(-bw * 0.5 + (k * bw) / nb, by + 0.14, zf + 0.90, 0.06, 0.74, 0.06);
      }
    }
    if (shop) {
      // sloped tiled doorway canopy with wooden rafters
      det.style(DARK_TILE);
      det.quad([-w * 0.48, 2.72, zf + 1.48], [w * 0.48, 2.72, zf + 1.48], [w * 0.48, 3.18, zf], [-w * 0.48, 3.18, zf]);
      det.style(DARK_WOOD);
      det.box(0, 2.66, zf + 1.42, w * 0.94, 0.10, 0.10);
      for (const sx of [-1, 1]) {
        det.cylinder(sx * (w * 0.44), 0, zf + 1.38, 0.08, 0.075, 2.7, 7);
        lanternPaper(det, sx * (w * 0.34), 2.15, zf + 1.32, { color: [0.88, 0.06, 0.02], r: 0.23, h: 0.48, glow: 0.9 });
      }
      ctx.lamp(x, y + 2.8, z, [1.0, 0.44, 0.14], 9.5, 0.62);
    }
    // vermilion-and-gold shop signboard
    if (sign && ctx.world.atlas[sign]) {
      signBoard(det, ctx.world.atlas[sign], 0, shop ? 3.55 : 2.95, zf + 0.14, 2.65, 0.74, {
        emissive: 0.22, back: C.vermilion,
      });
    }
  });
  // potted bonsai / bamboo planters flanking the doorway
  if (shop || r.chance(0.5)) {
    mic.at(x, y, z, yaw, () => {
      const zf = d * 0.5 + 0.72;
      for (const sx of [-1, 1]) {
        const px = sx * (shop ? 1.85 : 1.05);
        mic.at(px, 0, zf, 0, () => {
          pot(mic, 0.95, S([0.16, 0.24, 0.32], M.PLAIN, 0.55));
          mic.style(S([0.05, 0.20, 0.06], M.FOLIAGE));
          mic.sphere(0, 0.85, 0, 0.34, 0.38, 0.34, 7, 5);
        });
      }
    });
  }
}

// Archetype 2: Canal-Side Stilted Teahouse (Diaojiaolou cantilevered over water on wooden pilings)
function stiltedTeahouse(ctx, x, z, yaw, w, d, r, { sign = null } = {}) {
  const bankY = 6.2, waterBed = 1.6;
  const g = ctx.geo(x, z), det = ctx.detail(x, z), mic = ctx.micro(x, z);
  const h1 = 3.15, h2 = 3.1, H = h1 + h2;
  ctx.clear(x, z, w * 0.55 + 1, d * 0.55 + 1, yaw);
  ctx.block(x, z, w * 0.52, d * 0.52, yaw, bankY + H + 3.0);

  g.at(x, bankY, z, yaw, () => {
    // heavy dark timber stilts & cross-bracing descending from cantilevered front (+z) into canal bed
    g.style(DARK_WOOD);
    const cols = Math.max(3, Math.round(w / 2.8));
    for (let i = 0; i < cols; i++) {
      const px = -w * 0.44 + (i * w * 0.88) / Math.max(1, cols - 1);
      for (const pz of [d * 0.44, d * 0.14]) {
        g.cylinder(px, waterBed - bankY, pz, 0.16, 0.15, bankY - waterBed + 0.2, 8);
      }
      // diagonal X-brace struts under cantilevered deck
      g.tube([[px, -2.6, d * 0.14], [px, -0.2, d * 0.44]], 0.08, 5);
      g.tube([[px, -2.6, d * 0.44], [px, -0.2, d * 0.14]], 0.08, 5);
    }
    // rear stone foundation on canal quay
    g.style(WALL_STONE);
    g.box(0, -1.6, -d * 0.25, w + 0.2, 1.7, d * 0.54);
    // cantilevered dark-timber platform deck
    g.style(CEDAR_BOARD);
    g.box(0, -0.15, 0.35, w + 0.5, 0.28, d + 0.9);
    // lower & upper timber-framed body (dark boards + cream plaster infill)
    g.style(CEDAR_BOARD);
    g.box(0, 0.12, -0.35, w, h1, d - 0.7);
    g.style(WARM_PLASTER);
    g.box(0, h1 + 0.12, 0.05, w + 0.35, h2, d + 0.15);
    // exposed dark timber post-and-beam frame
    g.style(DARK_WOOD);
    for (let i = 0; i < cols; i++) {
      const px = -w * 0.48 + (i * w * 0.96) / Math.max(1, cols - 1);
      g.box(px, 0.12, d * 0.5 + 0.14, 0.18, H + 0.1, 0.18);
      g.box(px, 0.12, -d * 0.5, 0.18, H + 0.1, 0.18);
    }
    g.box(0, h1 + 0.05, d * 0.5 + 0.16, w + 0.55, 0.22, 0.24);
    g.box(0, H + 0.05, d * 0.5 + 0.16, w + 0.55, 0.22, 0.24);
    // open riverside cantilevered upper & lower veranda railings
    g.style(CEDAR_WOOD);
    for (const yy of [0.12, h1 + 0.12]) {
      const rz = yy > 1 ? d * 0.5 + 0.65 : d * 0.5 + 0.72;
      g.box(0, yy, rz - 0.32, w + 0.5, 0.12, 0.85);
      g.box(0, yy + 0.85, rz, w + 0.5, 0.08, 0.10);
      const nb = Math.max(5, Math.floor(w / 0.6));
      for (let k = 0; k <= nb; k++) {
        g.box(-w * 0.5 + (k * w) / nb, yy + 0.1, rz, 0.055, 0.75, 0.055);
      }
    }
    // sweeping upturned tiled Xieshan roof
    xieshanRoof(g, w + 0.35, d + 0.45, H + 0.22, 2.75, 1.35, DARK_TILE, {
      flare: 0.58, ridgeFrac: 0.46, chiwen: false,
    });
  });

  det.at(x, bankY, z, yaw, () => {
    const zf = d * 0.5 + 0.12;
    // warm glowing shoji lattice screens across both riverside floors
    const nw = Math.max(3, Math.floor(w / 2.1));
    for (let fl = 0; fl < 2; fl++) {
      const wy = fl === 0 ? 1.55 : h1 + 1.65;
      for (let i = 0; i < nw; i++) {
        const wx = -w * 0.42 + (i * w * 0.84) / Math.max(1, nw - 1);
        windowAt(det, wx, wy, zf, 1.35, 1.75, { frame: C.darkWood, lit: 0.72, style: 'shoji', sill: false });
      }
    }
    // hanging red lanterns along both veranda eaves casting warm reflections onto the canal
    for (let i = 0; i < 4; i++) {
      const lx = -w * 0.38 + (i * w * 0.76) / 3;
      lanternPaper(det, lx, h1 - 0.35, zf + 0.62, { color: [0.90, 0.07, 0.02], r: 0.22, h: 0.46, glow: 0.95 });
      if (i === 0 || i === 3) {
        lanternPaper(det, lx, H - 0.35, zf + 0.85, { color: [0.90, 0.07, 0.02], r: 0.24, h: 0.50, glow: 0.95 });
      }
    }
    // angled bamboo pole projecting over the canal with vertical cloth tavern banner (cnWine / cnRiver)
    const bx = w * 0.42;
    det.style(S([0.34, 0.38, 0.14], M.WOOD));
    det.tube([[bx, h1 + 1.8, zf], [bx + 0.3, h1 + 2.95, zf + 1.95]], 0.045, 5);
    if (sign && ctx.world.atlas[sign]) {
      signBoard(det, ctx.world.atlas[sign], bx + 0.28, h1 + 1.85, zf + 1.78, 0.72, 1.95, {
        emissive: 0.28, back: C.darkWood,
      });
    } else {
      det.style(S(r.pick([[0.74, 0.05, 0.02], [0.06, 0.16, 0.40], [0.76, 0.48, 0.04]]), M.FABRIC, 0, 0, 0.42));
      det.card(
        [bx - 0.06, h1 + 0.65, zf + 1.78], [bx + 0.62, h1 + 0.65, zf + 1.78],
        [bx + 0.62, h1 + 2.75, zf + 1.78], [bx - 0.06, h1 + 2.75, zf + 1.78],
      );
    }
  });

  // riverside tea tables & wooden stools on the cantilevered veranda
  mic.at(x, bankY + 0.24, z, yaw, () => {
    for (const tx of [-w * 0.24, w * 0.24]) {
      mic.at(tx, 0, d * 0.5 + 0.25, 0, () => {
        table(mic, 0.42, 0.72, CEDAR_WOOD);
        for (const sx of [-0.65, 0.65]) mic.at(sx, 0, 0, sx > 0 ? -1.5 : 1.5, () => chair(mic, CEDAR_WOOD));
      });
    }
  });
  ctx.lamp(x, bankY + 2.8, z + (yaw === 0 ? 1 : -1) * (d * 0.5 + 1.2), [1.0, 0.42, 0.14], 13, 0.78);
}

// Archetype 3: Multi-Tiered Ancient Drum Tower / Temple Hall (3-tier sweeping Xieshan eaves, marble terrace, Ding & lions)
function drumTowerTemple(ctx, fx, x, z, yaw = 0) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  ctx.clear(x, z, 15, 14, yaw);
  ctx.block(x, z, 10.5, 9.2, yaw, y + 23);

  g.at(x, y, z, yaw, () => {
    // 2-tier raised stone terrace with carved white marble balustrades
    g.style(WALL_STONE);
    g.rbox(0, -0.6, 0, 19.6, 1.35, 16.4, 0.12);
    g.style(STONE_TRIM);
    g.rbox(0, 0.75, 0, 17.8, 0.85, 14.6, 0.10);
    // carved white marble perimeter balustrades & lotus posts
    const bx = 8.75, bz = 7.15, by = 1.6;
    g.style(MARBLE);
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        // leave central 4.6m opening on front (+z) for ceremonial stairs
        if (sz > 0) {
          g.box(sx * 5.65, by + 0.68, sz * bz, 6.2, 0.11, 0.14);
          g.box(sx * 5.65, by + 0.12, sz * bz, 6.2, 0.46, 0.10);
        }
      }
      if (sz < 0) {
        g.box(0, by + 0.68, sz * bz, bx * 2, 0.11, 0.14);
        g.box(0, by + 0.12, sz * bz, bx * 2, 0.46, 0.10);
      }
      for (let px = -bx; px <= bx + 0.01; px += 1.75) {
        if (sz > 0 && Math.abs(px) < 2.2) continue;
        g.box(px, by, sz * bz, 0.18, 0.92, 0.18);
        g.sphere(px, by + 1.0, sz * bz, 0.11, 0.14, 0.11, 7, 5);
      }
    }
    for (const sx of [-1, 1]) {
      g.box(sx * bx, by + 0.68, 0, 0.14, 0.11, bz * 2);
      g.box(sx * bx, by + 0.12, 0, 0.10, 0.46, bz * 2);
      for (let pz = -bz; pz <= bz + 0.01; pz += 1.78) {
        g.box(sx * bx, by, pz, 0.18, 0.92, 0.18);
        g.sphere(sx * bx, by + 1.0, pz, 0.11, 0.14, 0.11, 7, 5);
      }
    }
    // ceremonial stone stairs + carved central marble dragon-relief ramp on front (+z)
    for (let i = 0; i < 8; i++) {
      g.style(STONE_TRIM);
      g.box(0, -0.05, 7.2 + (7 - i) * 0.42, 4.8, 0.22 * (i + 1), 0.44, 'y');
    }
    g.style(MARBLE);
    g.quad([-0.9, 0.05, 10.65], [0.9, 0.05, 10.65], [0.9, 1.68, 7.2], [-0.9, 1.68, 7.2]);

    // 3-Tiered Drum Tower / Temple Hall
    const tiers = [
      { w: 12.8, d: 9.8, h: 4.5, over: 2.35, rise: 2.45, flare: 0.72, top: false },
      { w: 9.4, d: 7.2, h: 3.4, over: 2.05, rise: 2.2, flare: 0.68, top: false },
      { w: 6.4, d: 4.8, h: 2.8, over: 1.75, rise: 3.1, flare: 0.74, top: true },
    ];
    let yy = 1.6;
    for (let ti = 0; ti < tiers.length; ti++) {
      const T = tiers[ti];
      // hall core walls
      g.style(ti === 0 ? VERM_PAINT : WHITE_WALL);
      g.box(0, yy, 0, T.w - 0.85, T.h, T.d - 0.85);
      // vermilion lacquered columns around all 4 sides
      g.style(VERM);
      const nx = ti === 0 ? 6 : ti === 1 ? 5 : 4;
      for (let i = 0; i < nx; i++) {
        const px = -T.w * 0.5 + (i * T.w) / (nx - 1);
        for (const sz of [-1, 1]) g.cylinder(px, yy, sz * (T.d * 0.5 - 0.08), 0.23 - ti * 0.03, 0.21 - ti * 0.03, T.h, 10);
      }
      for (const sx of [-1, 1]) {
        for (let i = 1; i < 3; i++) {
          const pz = -T.d * 0.5 + (i * T.d) / 3;
          g.cylinder(sx * (T.w * 0.5 - 0.08), yy, pz, 0.22 - ti * 0.03, 0.20 - ti * 0.03, T.h, 10);
        }
      }
      // Dougong brackets under every tier eave
      for (const sz of [-1, 1]) {
        g.at(0, yy, 0, sz > 0 ? 0 : Math.PI, () => dougongRow(g, T.w - 0.6, T.h - 0.04, T.d * 0.5 - 0.04, nx));
      }
      for (const sx of [-1, 1]) {
        g.at(0, yy, 0, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, () => dougongRow(g, T.d - 0.6, T.h - 0.04, T.w * 0.5 - 0.04, 4));
      }
      // sweeping upturned Xieshan tiled roof
      xieshanRoof(g, T.w + 0.1, T.d + 0.1, yy + T.h + 0.48, T.rise, T.over, GLAZED_TILE, {
        flare: T.flare, ridgeFrac: T.top ? 0.42 : 0.66, chiwen: T.top,
      });
      yy += T.h + T.rise + 0.2;
    }
  });

  // Courtyard bronze incense burner (Ding), pair of stone lion guardians, doors, lanterns & plaque
  d.at(x, y, z, yaw, () => {
    // grand red studded temple doors mounted on top of the 1.6m marble terrace & flanking glowing lattice windows
    d.at(0, 1.6, 0, 0, () => {
      doorAt(d, 0, 4.52, 2.8, 3.3, { color: [0.46, 0.04, 0.015], frame: C.darkWood, step: false });
    });
    for (const sx of [-3.4, 3.4]) {
      windowAt(d, sx, 3.7, 4.52, 2.0, 2.2, { frame: C.darkWood, lit: 0.75, style: 'shoji', sill: false });
    }
    if (ctx.world.atlas.cnPavilion) {
      signBoard(d, ctx.world.atlas.cnPavilion, 0, 6.2, 5.55, 3.2, 0.92, { emissive: 0.25, back: C.vermilion });
    }
    // red palace lanterns hanging under lower eaves
    for (const sx of [-4.8, -2.0, 2.0, 4.8]) {
      lanternPaper(d, sx, 5.75, 5.85, { color: [0.90, 0.06, 0.02], r: 0.26, h: 0.56, glow: 0.95 });
    }
    // pair of carved stone lion guardians flanking the front steps
    for (const sx of [-3.6, 3.6]) stoneLion(d, sx, 0, 11.4, 0, 1.15);
    // courtyard bronze incense burner (Ding) on carved stone pedestal
    d.style(MARBLE);
    d.cylinder(0, -0.1, 14.5, 1.35, 1.15, 0.55, 8);
    d.style(BRONZE);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU;
      d.cylinder(Math.cos(a) * 0.55, 0.45, 14.5 + Math.sin(a) * 0.55, 0.13, 0.10, 0.85, 7);
    }
    d.lathe(0, 1.05, 14.5, [[0.65, 0], [0.95, 0.38], [0.90, 0.92], [1.02, 1.06], [0.76, 1.06]], 14);
    for (const sx of [-1, 1]) {
      d.tube([[sx * 0.92, 1.85, 14.5], [sx * 1.12, 2.28, 14.5], [sx * 0.84, 2.48, 14.5]], 0.075, 6);
    }
    // warm glowing incense ash inside Ding
    d.style(S([1.0, 0.35, 0.08], M.EMBER, 0, 1.2));
    d.cylinder(0, 2.02, 14.5, 0.72, 0.72, 0.06, 10);
  });

  // gentle incense smoke rising from the courtyard Ding
  const dx = Math.sin(yaw) * 14.5, dz = Math.cos(yaw) * 14.5;
  fx.add(0, 'wisp', x + dx, y + 2.35, z + dz, { radius: 0.45, scale: 0.95, count: 28 });
  ctx.lamp(x, y + 6.5, z + 4.5, [1.0, 0.48, 0.16], 18, 0.85);
  ctx.lamp(x, y + 14.5, z, [1.0, 0.55, 0.2], 16, 0.7);
}

// Archetype 4a: Covered Wind-and-Rain Corridor Bridge (Fengyuqiao) with 3 tiered hexagonal pagoda pavilions
function windAndRainBridge(ctx, x, z, yaw, span = 22, width = 5.4) {
  const waterY = 4.1, deckY = 6.8;
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  ctx.block(x, z, width * 0.6, span * 0.54, yaw, deckY + 13.5);

  g.at(x, waterY, z, yaw, () => {
    const relDeck = deckY - waterY;
    // heavy battered ashlar stone piers with triangular cutwaters anchored into canal bed
    g.style(WALL_STONE);
    for (const pz of [-span * 0.46, -span * 0.18, span * 0.18, span * 0.46]) {
      g.rbox(0, -2.6, pz, width + 0.9, relDeck + 2.6, 2.3, 0.14);
      // pointed cutwaters facing upstream/downstream
      for (const sx of [-1, 1]) {
        g.prism([[sx * (width * 0.5 + 0.35), pz - 0.95], [sx * (width * 0.5 + 1.55), pz], [sx * (width * 0.5 + 0.35), pz + 0.95]], -2.6, relDeck - 0.25);
      }
    }
    // heavy timber bridge beams & plank deck
    g.style(CEDAR_WOOD);
    for (const sx of [-2.0, -0.7, 0.7, 2.0]) g.box(sx, relDeck - 0.55, 0, 0.36, 0.55, span + 1.6);
    g.style(CEDAR_BOARD);
    g.box(0, relDeck, 0, width + 0.4, 0.24, span + 1.8);
    // stepped stone ramp approaches at both ends
    g.style(STONE_TRIM);
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        g.box(0, 1.6 + i * 0.26, sz * (span * 0.5 + 2.6 - i * 0.52), width + 0.2, 0.3, 0.56);
      }
    }
    // covered corridor colonnade & side Meirenkao wooden benches
    const colH = 3.55;
    g.style(VERM);
    const nCol = 9;
    for (let i = 0; i < nCol; i++) {
      const pz = -span * 0.46 + (i * span * 0.92) / (nCol - 1);
      for (const sx of [-1, 1]) g.cylinder(sx * (width * 0.5 - 0.22), relDeck + 0.22, pz, 0.16, 0.15, colH, 8);
    }
    g.style(CEDAR_WOOD);
    for (const sx of [-1, 1]) {
      // bench seat & ornate corridor backrest railing
      g.box(sx * (width * 0.5 - 0.42), relDeck + 0.58, 0, 0.46, 0.08, span * 0.94);
      g.box(sx * (width * 0.5 - 0.18), relDeck + 1.15, 0, 0.12, 0.10, span * 0.96);
      g.box(sx * (width * 0.5 - 0.18), relDeck + 0.32, 0, 0.10, 0.80, span * 0.94);
      // eaves header beam
      g.style(VERM);
      g.box(sx * (width * 0.5 - 0.22), relDeck + colH + 0.12, 0, 0.24, 0.24, span + 1.2);
      g.style(CEDAR_WOOD);
    }
    // continuous tiled corridor gable roof spanning the bridge (ridge along local z -> rotated 90 deg!)
    g.at(0, relDeck + colH + 0.35, 0, Math.PI * 0.5, () => {
      gableRoof(g, span + 0.8, width + 0.4, 0, 2.0, 0.95, DARK_TILE, { gable: VERM, ridge: DARK_TILE });
    });

    // 3 Tiered Hexagonal Pagoda Pavilions rising along the bridge span!
    const pavs = [
      { z: -span * 0.26, tiers: 2, r: 3.15 },
      { z: 0, tiers: 3, r: 3.85 },
      { z: span * 0.26, tiers: 2, r: 3.15 },
    ];
    for (const P of pavs) {
      let py = relDeck + colH + 1.35;
      for (let t = 0; t < P.tiers; t++) {
        const rad = P.r * (1 - t * 0.22);
        const th = t === 0 ? 2.1 : 1.7;
        g.style(VERM);
        g.cylinder(0, py, P.z, rad * 0.72, rad * 0.70, th, 6);
        g.style(WHITE_WALL);
        g.cylinder(0, py + 0.15, P.z, rad * 0.64, rad * 0.64, th - 0.3, 6);
        const topR = t === P.tiers - 1 ? 0.14 : rad * 0.64;
        g.at(0, 0, P.z, 0, () => {
          polyRoof(g, rad * 1.18, topR, py + th, t === P.tiers - 1 ? 2.45 : 1.45, GLAZED_TILE, {
            sides: 6, flare: 0.46, steps: 4, finial: t === P.tiers - 1,
          });
        });
        py += th + (t === P.tiers - 1 ? 2.45 : 1.35);
      }
    }
  });

  // Glowing red lanterns hung down the covered corridor & pavilions
  d.at(x, deckY, z, yaw, () => {
    for (const pz of [-span * 0.36, -span * 0.14, 0, span * 0.14, span * 0.36]) {
      for (const sx of [-1, 1]) {
        lanternPaper(d, sx * (width * 0.5 + 0.18), 3.1, pz, { color: [0.90, 0.06, 0.02], r: 0.24, h: 0.50, glow: 0.95 });
      }
    }
  });
  ctx.lamp(x, deckY + 2.8, z, [1.0, 0.42, 0.14], 16, 0.9);
}

// Archetype 4b: Finely-curved Circular-Arch Moon Stone Bridge (Gongqiao) with stepped approaches & lotus balusters
function moonArchBridge(ctx, x, z, yaw, span = 18.5, width = 4.5) {
  const waterY = 4.1;
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  const segs = 18;
  const archR = span * 0.34;
  ctx.block(x, z, width * 0.55, span * 0.54, yaw, waterY + 6.8);

  g.at(x, waterY, z, yaw, () => {
    // battered stone abutments anchored below canal bed
    g.style(WALL_STONE);
    for (const sz of [-1, 1]) g.rbox(0, -2.2, sz * (span * 0.5 + 0.6), width + 0.6, 4.4, 2.6, 0.12);

    // true semicircular stone arch voussoir ring (forms a moon circle with its water reflection!)
    const archSegs = 16;
    for (let i = 0; i < archSegs; i++) {
      const a0 = Math.PI - (i / archSegs) * Math.PI;
      const a1 = Math.PI - ((i + 1) / archSegs) * Math.PI;
      const am = (a0 + a1) * 0.5;
      const cz = Math.cos(am) * archR, cy = 0.25 + Math.sin(am) * archR * 0.72;
      const segLen = (Math.PI * archR) / archSegs + 0.12;
      g.style(i === Math.floor(archSegs / 2) ? MARBLE : STONE_TRIM);
      g.at(0, cy, cz, 0, () => {
        g.box(0, -0.35, 0, width + 0.18, 0.72, segLen);
      }, 1, am - Math.PI * 0.5, 0);
    }

    // spandrel fill + curved stepped stone deck & carved lotus-baluster parapets
    for (let i = 0; i < segs; i++) {
      const u0 = -1 + (2 * i) / segs, u1 = -1 + (2 * (i + 1)) / segs;
      const um = (u0 + u1) * 0.5;
      const zm = um * span * 0.5;
      const segL = span / segs;
      const deckH = 2.0 + Math.cos(um * Math.PI * 0.5) * 3.15;
      // stone spandrel wall reaching down to arch extrados
      const archY = Math.abs(zm) < archR ? 0.35 + Math.sqrt(Math.max(0, archR * archR - zm * zm)) * 0.72 : 0.2;
      const fillH = Math.max(0.55, deckH - archY);
      g.style(WALL_STONE);
      g.box(0, deckH - fillH, zm, width, fillH, segL + 0.16);
      // stepped stone tread cap on deck
      g.style(STONE_TRIM);
      g.box(0, deckH, zm, width - 0.55, 0.16, segL * 0.92);
      // carved marble parapet slab + lotus-bud baluster posts
      g.style(MARBLE);
      for (const sx of [-1, 1]) {
        const px = sx * (width * 0.5 - 0.18);
        g.box(px, deckH + 0.05, zm, 0.22, 0.76, segL + 0.12);
        g.box(px, deckH + 0.80, zm, 0.28, 0.10, segL + 0.14);
        if (i % 2 === 0) {
          g.box(px, deckH + 0.05, zm, 0.28, 1.02, 0.28);
          g.sphere(px, deckH + 1.15, zm, 0.14, 0.18, 0.14, 7, 5);
        }
      }
    }
  });

  // Glowing red bridge lanterns on apex & entry piers
  d.at(x, waterY, z, yaw, () => {
    for (const sx of [-1, 1]) {
      const px = sx * (width * 0.5 - 0.18);
      post(d, px, 0, 2.35, 0.075, DARK_WOOD, 5.25);
      lanternPaper(d, px, 7.05, 0, { color: [0.90, 0.06, 0.02], r: 0.25, h: 0.52, glow: 0.96 });
      for (const sz of [-1, 1]) {
        post(d, px, sz * (span * 0.46), 1.9, 0.07, DARK_WOOD, 2.4);
        lanternPaper(d, px, 3.85, sz * (span * 0.46), { color: [0.90, 0.06, 0.02], r: 0.21, h: 0.44, glow: 0.9 });
      }
    }
  });
  ctx.lamp(x, waterY + 7.2, z, [1.0, 0.40, 0.12], 14, 0.88);
}

// Carved 3-bay Paifang ceremonial town archway
function paifangArchway(ctx, x, z, yaw, signKey = 'cnTown', scale = 1.0) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  ctx.block(x, z, 1.5 * scale, 5.6 * scale, yaw, y + 9.2 * scale);
  g.at(x, y, z, yaw, () => {
    // carved white stone drum-bases (Baogushi) anchoring 4 vermilion pillars
    for (const s of [-4.6, -2.25, 2.25, 4.6]) {
      const tall = Math.abs(s) < 3;
      g.style(MARBLE);
      g.rbox(s, -0.25, 0, 0.82, 1.15, 1.25, 0.08);
      g.style(VERM);
      g.cylinder(s, 0.85, 0, 0.28, 0.24, tall ? 6.4 : 5.2, 10);
    }
    // ornate multi-level lintel friezes & Dougong brackets
    g.style(VERM);
    g.box(0, 5.1, 0, 10.2, 0.48, 0.44);
    g.box(0, 6.25, 0, 5.6, 0.56, 0.48);
    g.style(GOLD);
    g.box(0, 5.58, 0, 4.4, 0.14, 0.50);
    for (const sz of [-1, 1]) {
      g.at(0, 0, 0, sz > 0 ? 0 : Math.PI, () => dougongRow(g, 4.2, 6.82, 0.16, 4));
    }
    // 3 sweeping upturned Xieshan roofs (tall center + two lower side bays)
    xieshanRoof(g, 5.8, 1.9, 7.25, 1.85, 0.85, GLAZED_TILE, { flare: 0.52, ridgeFrac: 0.52, chiwen: true });
    for (const s of [-3.42, 3.42]) {
      g.at(s, 0, 0, 0, () => {
        xieshanRoof(g, 2.7, 1.5, 5.8, 1.25, 0.62, GLAZED_TILE, { flare: 0.42, ridgeFrac: 0.48, chiwen: false });
      });
    }
    if (signKey && ctx.world.atlas[signKey]) {
      signBoard(g, ctx.world.atlas[signKey], 0, 6.08, 0.30, 3.35, 0.90, { emissive: 0.22, back: C.vermilion });
      signBoard(g, ctx.world.atlas[signKey], 0, 6.08, -0.30, 3.35, 0.90, { emissive: 0.22, back: C.vermilion });
    }
  }, scale);
  d.at(x, y, z, yaw, () => {
    for (const s of [-3.4, -1.35, 1.35, 3.4]) {
      lanternPaper(d, s, Math.abs(s) < 2 ? 4.35 : 4.25, 0.35, { color: [0.90, 0.06, 0.02], r: 0.24, h: 0.52, glow: 0.95 });
    }
  }, scale);
  ctx.lamp(x, y + 5.2 * scale, z, [1.0, 0.44, 0.14], 14 * scale, 0.8);
}

// Moored Jiangnan black-canopy sampan (Wupengchuan) or cormorant fisherman bamboo raft + stone mooring steps
function canalMooring(ctx, x, z, side, hasCormorantRaft = false) {
  const waterY = 4.05, bankY = 6.2;
  const g = ctx.detail(x, z), mic = ctx.micro(x, z);
  const yaw = side > 0 ? Math.PI : 0; // faces canal center
  // stepped stone mooring stairs descending into canal
  g.at(x, bankY, z, yaw, () => {
    g.style(STONE_TRIM);
    for (let i = 0; i < 6; i++) {
      g.box(0, -i * 0.36 - 0.36, 0.35 + i * 0.42, 3.4, 0.38, 0.48);
    }
    // wooden mooring bollards & dockside tea crates / wine barrels
    g.style(DARK_WOOD);
    for (const sx of [-1.8, 1.8]) g.cylinder(sx, -0.2, 0.25, 0.12, 0.11, 1.15, 7);
    g.at(-2.5, 0, -0.4, 0.3, () => barrel(g, 0.28, 0.72));
    g.at(2.4, 0, -0.45, -0.2, () => crate(g, 0.65, 0.45, 0.5));
  });
  // moored wooden boat floating right off the steps
  const bz = z - side * 3.4;
  mic.at(x + (hasCormorantRaft ? 0.5 : -0.4), waterY + 0.04, bz, (side > 0 ? 0.12 : -0.14), () => {
    if (hasCormorantRaft) {
      // Cormorant fisherman bamboo raft with lantern pole, woven fish basket & 2 perched cormorants
      mic.style(S([0.38, 0.42, 0.16], M.WOOD));
      for (let i = -3; i <= 3; i++) {
        mic.tube([[-2.6, 0.06, i * 0.20], [0, 0.05, i * 0.20], [2.0, 0.08, i * 0.20], [2.8, 0.34, i * 0.20]], 0.085, 6);
      }
      // bamboo lantern pole & warm bow oil-lantern
      mic.style(DARK_WOOD);
      mic.tube([[1.9, 0.12, 0], [2.45, 1.45, 0], [2.85, 1.38, 0]], 0.032, 5);
      lanternPaper(mic, 2.85, 0.92, 0, { color: [1.0, 0.55, 0.14], r: 0.14, h: 0.32, glow: 0.95 });
      // woven bamboo fish basket
      mic.style(S([0.46, 0.34, 0.16], M.THATCH));
      mic.lathe(-0.6, 0.14, 0.1, [[0.24, 0], [0.34, 0.24], [0.28, 0.48], [0.22, 0.54]], 10);
      // 2 perched dark cormorant birds on the bow rail
      mic.style(S([0.04, 0.045, 0.055], M.PLAIN));
      for (const pz of [-0.42, 0.42]) {
        mic.sphere(1.55, 0.32, pz, 0.14, 0.11, 0.10, 7, 5);
        mic.tube([[1.62, 0.38, pz], [1.72, 0.58, pz], [1.86, 0.56, pz]], [0.04, 0.035, 0.015], 5);
      }
    } else {
      // Jiangnan black-canopy wooden sampan (Wupengchuan)
      mic.style(CEDAR_WOOD);
      mic.loft([
        [[-2.8, 0.32, -0.15], [-2.8, 0.32, 0.15], [-2.5, 0.04, 0.12], [-2.5, 0.04, -0.12]],
        [[-1.2, 0.36, -0.78], [-1.2, 0.36, 0.78], [-1.2, -0.08, 0.56], [-1.2, -0.08, -0.56]],
        [[1.2, 0.36, -0.78], [1.2, 0.36, 0.78], [1.2, -0.08, 0.56], [1.2, -0.08, -0.56]],
        [[2.9, 0.38, -0.14], [2.9, 0.38, 0.14], [2.6, 0.06, 0.10], [2.6, 0.06, -0.10]],
      ], { closed: true, caps: true, smooth: false, flip: false });
      // arched black woven bamboo canopy
      mic.style(S([0.05, 0.052, 0.058], M.THATCH));
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * Math.PI, a1 = ((i + 1) / 6) * Math.PI;
        mic.quad(
          [-1.05, 0.32 + Math.sin(a0) * 0.92, Math.cos(a0) * 0.78],
          [1.05, 0.32 + Math.sin(a0) * 0.92, Math.cos(a0) * 0.78],
          [1.05, 0.32 + Math.sin(a1) * 0.92, Math.cos(a1) * 0.78],
          [-1.05, 0.32 + Math.sin(a1) * 0.92, Math.cos(a1) * 0.78],
        );
      }
      // glowing bow lantern
      lanternPaper(mic, 2.35, 0.55, 0, { color: [0.90, 0.08, 0.02], r: 0.14, h: 0.30, glow: 0.88 });
    }
  });
}

// Carved octagonal stone town well with wooden windlass roof
function townWell(ctx, x, z) {
  const y = ctx.h(x, z);
  const g = ctx.detail(x, z);
  ctx.cyl(x, z, 1.5, y + 3.6);
  g.at(x, y, z, 0, () => {
    g.style(STONE_TRIM);
    g.cylinder(0, -0.1, 0, 1.38, 1.32, 0.22, 8);
    g.cylinder(0, 0.12, 0, 0.92, 0.92, 0.92, 8);
    g.style(S([0.04, 0.07, 0.08], M.WATER));
    g.cylinder(0, 0.98, 0, 0.70, 0.70, 0.04, 8);
    g.style(DARK_WOOD);
    for (const sx of [-0.95, 0.95]) g.cylinder(sx, 0.1, 0, 0.09, 0.08, 2.6, 7);
    g.tube([[-0.95, 1.85, 0], [0.95, 1.85, 0]], 0.06, 6);
    gableRoof(g, 2.2, 1.4, 2.65, 0.72, 0.35, DARK_TILE, { gable: DARK_WOOD, ridge: DARK_TILE });
  });
}

// Hanging red lantern string crisscrossing between two points
function lanternString(ctx, a, b, sag = 0.85, count = 6, light = false) {
  const mx = (a[0] + b[0]) * 0.5, mz = (a[2] + b[2]) * 0.5;
  const g = ctx.detail(mx, mz);
  cable(g, a, b, sag, 0.016, S(C.black, M.PLAIN, 0.6), 9);
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const lx = lerp(a[0], b[0], t);
    const ly = lerp(a[1], b[1], t) - sag * 4 * t * (1 - t) - 0.52;
    const lz = lerp(a[2], b[2], t);
    lanternPaper(g, lx, ly, lz, { color: [0.92, 0.06, 0.02], r: 0.22, h: 0.46, glow: 0.95 });
  }
  if (light) ctx.lamp(mx, (a[1] + b[1]) * 0.5 - sag - 0.5, mz, [1.0, 0.36, 0.12], 14, 0.72);
}

// Hilltop Shanshui Ting double-eave octagonal pavilion + winding stone stairs climbing up from Li River
function shanshuiPavilion(ctx) {
  const px = PAVILION.x, pz = PAVILION.z, py = ctx.h(px, pz);
  const yaw = 0.35;
  const g = ctx.geo(px, pz), d = ctx.detail(px, pz);
  ctx.clear(px, pz, 11, 11, yaw);
  ctx.cyl(px, pz, 6.8, py + 15.5);

  g.at(px, py, pz, yaw, () => {
    // 2-tier raised octagonal stone plinth with carved marble railings
    g.style(WALL_STONE);
    g.cylinder(0, -1.8, 0, 7.6, 6.9, 2.4, 8);
    g.style(STONE_TRIM);
    g.cylinder(0, 0.6, 0, 6.4, 6.1, 0.85, 8);
    // 8 vermilion columns + interior wrap-around Meirenkao bench
    const colR = 4.6, colH = 4.35;
    g.style(VERM);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      g.cylinder(Math.cos(a) * colR, 1.45, -Math.sin(a) * colR, 0.22, 0.20, colH, 9);
      // marble perimeter balustrade posts (leave entry opening at k=2)
      if (k !== 2) {
        g.style(MARBLE);
        const a2 = ((k + 1) / 8) * TAU;
        const x0 = Math.cos(a) * 5.75, z0 = -Math.sin(a) * 5.75;
        const x1 = Math.cos(a2) * 5.75, z1 = -Math.sin(a2) * 5.75;
        g.tube([[x0, 2.22, z0], [x1, 2.22, z1]], 0.075, 5);
        g.box(x0, 1.45, z0, 0.20, 0.92, 0.20);
        g.sphere(x0, 2.46, z0, 0.11, 0.14, 0.11, 6, 4);
        // wooden Meirenkao seat between columns
        g.style(CEDAR_WOOD);
        g.tube([[Math.cos(a) * 4.35, 1.98, -Math.sin(a) * 4.35], [Math.cos(a2) * 4.35, 1.98, -Math.sin(a2) * 4.35]], [0.22, 0.06], 4);
        g.style(VERM);
      }
      // ornate fretwork eave beam & Dougong accent
      const aNext = ((k + 1) / 8) * TAU;
      g.tube([[Math.cos(a) * colR, 1.45 + colH - 0.15, -Math.sin(a) * colR], [Math.cos(aNext) * colR, 1.45 + colH - 0.15, -Math.sin(aNext) * colR]], 0.15, 6);
    }
    // Lower octagonal sweeping upturned roof skirt
    polyRoof(g, 7.25, 3.65, 1.45 + colH + 0.15, 2.25, GLAZED_TILE, { sides: 8, flare: 0.68, steps: 5, finial: false });
    // Upper octagonal clerestory lantern drum
    const y2 = 1.45 + colH + 2.35;
    g.style(VERM);
    g.cylinder(0, y2, 0, 3.35, 3.35, 1.9, 8);
    g.style(S([0.85, 0.68, 0.38], M.SHOJI, 0, 0.55));
    g.cylinder(0, y2 + 0.25, 0, 3.42, 3.42, 1.25, 8);
    // Upper sweeping upturned octagonal roof with gilded lotus-gourd finial
    polyRoof(g, 5.4, 0.14, y2 + 1.9, 3.55, GLAZED_TILE, { sides: 8, flare: 0.64, steps: 5, finial: true });
  });

  // Interior palace lantern & plaque
  d.at(px, py, pz, yaw, () => {
    lanternPaper(d, 0, 4.6, 0, { color: [0.92, 0.07, 0.02], r: 0.38, h: 0.78, glow: 0.96 });
    if (ctx.world.atlas.cnPavilion) {
      signBoard(d, ctx.world.atlas.cnPavilion, 0, 5.4, 4.65, 2.35, 0.68, { emissive: 0.22, back: C.vermilion });
    }
  });
  ctx.lamp(px, py + 5.2, pz, [1.0, 0.52, 0.18], 16, 0.85);

  // Winding stone stairs climbing up from the Li River side toward the pavilion knoll
  const stairCtrl = [
    [px - 2, pz - 7],
    [px - 10, pz - 20],
    [px - 22, pz - 32],
    [px - 28, pz - 46],
    [px - 36, pz - 60],
  ];
  const stairPath = new Path(ctx, stairCtrl, { closed: false, smooth: true, step: 0.8 });
  const o = {};
  const nSteps = Math.floor(stairPath.length / 0.85);
  for (let i = 0; i <= nSteps; i++) {
    stairPath.at((i / nSteps) * stairPath.length, o);
    const sy = ctx.h(o.x, o.z);
    const sg = ctx.detail(o.x, o.z);
    sg.at(o.x, sy, o.z, Math.atan2(o.hx, o.hz), () => {
      sg.style(STONE_TRIM);
      sg.box(0, -0.42, 0, 2.9, 0.54, 0.92, 'y');
      sg.style(WALL_STONE);
      for (const sd of [-1, 1]) sg.box(sd * 1.58, -0.45, 0, 0.34, 0.72, 0.92, 'y');
    });
    ctx.clear(o.x, o.z, 2.5);
    if (i > 2 && i < nSteps - 2 && i % 12 === 0) {
      const sd = (i / 12) % 2 === 0 ? 1 : -1;
      const lx = o.x - o.hz * sd * 2.15, lz = o.z + o.hx * sd * 2.15;
      chineseStoneLantern(ctx, lx, ctx.h(lx, lz), lz, 0.9);
    }
  }
}

function waterTown(ctx, world) {
  const r = ctx.rng;
  const { fx } = world;
  const shopSigns = ['cnTown', 'cnTea', 'cnInn', 'cnPavilion'];
  const teahouseSigns = ['cnWine', 'cnRiver', 'cnTea'];
  const bridges = [985, 1080, 1175];
  const nearBridge = (x) => bridges.some((bx) => Math.abs(x - bx) < 13.5);

  // 1. North & South Canal-Front Rows: alternate Huizhou Matouqiang Merchant Houses & Cantilevered Diaojiaolou Teahouses
  for (let i = 0; i < 18; i++) {
    const x = 944 + i * 16.2 + r.range(-1.0, 1.0);
    if (nearBridge(x)) continue;
    const c = CANAL.near(x, -86);
    for (const side of [-1, 1]) {
      const yaw = side > 0 ? Math.PI : 0; // faces canal!
      const isTeahouse = (i + (side > 0 ? 1 : 0)) % 2 === 0;
      if (isTeahouse) {
        // Diaojiaolou stilted teahouse cantilevered over canal water on wooden pilings
        const d = r.range(7.4, 8.8), w = r.range(9.2, 12.2);
        const z = c.pz + side * (c.w * 0.5 + d * 0.28);
        stiltedTeahouse(ctx, x, z, yaw, w, d, r, { sign: r.chance(0.75) ? r.pick(teahouseSigns) : null });
      } else {
        // Huizhou 5-stepped Matouqiang merchant house set flush on the stone quay
        const d = r.range(7.6, 9.4), w = r.range(10.0, 13.0);
        const z = c.pz + side * (c.w * 0.5 + d * 0.5 + 4.4);
        huizhouHouse(ctx, x, z, yaw, w, d, 2, r, {
          shop: true, sign: r.chance(0.55) ? r.pick(shopSigns) : null, warm: r.chance(0.3),
        });
      }
    }
  }

  // 2. Central Ancient Drum Tower / Temple Hall in the North Ceremonial Plaza (x=1080, z=-162)
  drumTowerTemple(ctx, fx, 1080, -162, 0);

  // 3. Back Lane Huizhou Courtyard Houses (respecting Temple Plaza & Shopping Street!)
  for (let x = 950; x <= 1212; x += 19.5) {
    for (const z of [-156, -184, -36, -10]) {
      // keep North Temple Plaza & courtyard completely clear
      if (z < -128 && x > 1046 && x < 1114) continue;
      if (r.chance(0.16)) continue;
      const yaw = z < -130 ? 0 : (z > -45 ? Math.PI : 0);
      huizhouHouse(ctx, x + r.range(-2.2, 2.2), z + r.range(-2.0, 2.0), yaw,
        r.range(9.2, 12.8), r.range(7.2, 8.8), r.chance(0.72) ? 2 : 1, r, {
          shop: z === -156 || z === -36,
          sign: r.chance(0.32) ? r.pick(shopSigns) : null,
          courtyard: (z === -184 || z === -10) && r.chance(0.5),
          warm: r.chance(0.35),
        });
    }
  }

  // 4. Three Distinct Bridges across the Canal: 1 Ornate Wind-and-Rain Bridge + 2 Circular Moon Stone Arch Bridges
  moonArchBridge(ctx, 985, CANAL.near(985, -86).pz, 0.03, 18.5, 4.5);
  windAndRainBridge(ctx, 1080, CANAL.near(1080, -85).pz, 0.03, 22.0, 5.4);
  moonArchBridge(ctx, 1175, CANAL.near(1175, -82).pz, 0.03, 18.5, 4.5);

  // 5. Stone Mooring Steps + Moored Sampans & Cormorant Fisherman Rafts along Canal
  const moorings = [
    [956, -1, false], [1024, 1, true], [1048, -1, false],
    [1116, 1, false], [1142, -1, true], [1208, 1, true],
  ];
  for (const [mx, side, cormorant] of moorings) {
    const c = CANAL.near(mx, -85);
    canalMooring(ctx, mx, c.pz + side * (c.w * 0.5 + 1.8), side, cormorant);
  }

  // 6. Red Lantern Strings Crisscrossing the Canal & Main Shopping Street
  for (const lx of [962, 1012, 1044, 1118, 1148, 1204]) {
    const c = CANAL.near(lx, -85);
    lanternString(ctx, [lx - 4.5, 11.4, c.pz - 8.5], [lx + 4.5, 11.4, c.pz + 8.5], 1.1, 6, true);
  }
  for (const lx of [958, 992, 1026, 1136, 1170, 1204]) {
    lanternString(ctx, [lx, 10.6, -138], [lx + 5, 10.6, -118], 0.85, 5, false);
  }

  // 7. Bustling Market Square, Shopping Street Stalls, Stone Wells, Benches, Tea Tables & Bicycles
  for (let i = 0; i < 12; i++) {
    const mx = 954 + i * 22.5;
    if (Math.abs(mx - 1080) < 16) continue; // keep temple plaza axis open
    const mz = -124 + (i % 2 ? 4.5 : -5.5);
    stall(ctx, mx, mz, i % 2 ? Math.PI : 0, { goods: r.pick(['fruit', 'pots', 'cloth', 'spice']), w: 3.6 });
    const pd = ctx.detail(mx + 6.5, mz);
    pd.at(mx + 6.5, ctx.h(mx + 6.5, mz), mz, 0, () => {
      post(pd, 0, 0, 3.9, 0.08, DARK_WOOD, 0);
      lanternPaper(pd, 0, 3.4, 0.36, { color: [0.90, 0.06, 0.02], r: 0.24, h: 0.50, glow: 0.92 });
    });
  }
  // Carved stone town wells in side squares
  townWell(ctx, 1034, -136);
  townWell(ctx, 1134, -134);

  // Riverside promenade tea tables, wooden benches, market stalls & parked bicycles along south quay
  for (let i = 0; i < 14; i++) {
    const sx = 952 + i * 19.5;
    if (nearBridge(sx)) continue;
    const c = CANAL.near(sx, -85);
    const sz = c.pz + 11.2 + r.range(-0.6, 0.6);
    if (i % 3 === 0) {
      stall(ctx, sx, sz + 3.2, Math.PI, { goods: r.pick(['pots', 'cloth', 'fruit']), w: 3.2 });
    } else {
      const mic = ctx.micro(sx, sz), y = ctx.h(sx, sz);
      mic.at(sx, y, sz, r() * TAU, () => {
        table(mic, 0.52, 0.74, CEDAR_WOOD);
        for (const a of [0, 1.57, 3.14, 4.71]) {
          mic.at(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85, a, () => chair(mic, CEDAR_WOOD));
        }
      });
    }
    if (i % 2 === 1) {
      const bm = ctx.micro(sx + 5, sz - 1.2);
      bm.at(sx + 5, ctx.h(sx + 5, sz - 1.2), sz - 1.2, Math.PI, () => bench(bm, 1.85, CEDAR_WOOD));
    }
    if (r.chance(0.55)) {
      const b = ctx.micro(sx + 3.2, sz + 4.8);
      b.at(sx + 3.2, ctx.h(sx + 3.2, sz + 4.8), sz + 4.8, r() * TAU, () => {
        bicycle(b, r.pick([C.red, C.blue, [0.08, 0.36, 0.22], C.black]));
      });
    }
  }

  // 8. Two Carved 3-Bay Paifang Ceremonial Town Archways
  paifangArchway(ctx, 932, -132, Math.PI * 0.5, 'cnTown', 1.05);
  paifangArchway(ctx, 1232, -114, Math.PI * 0.44, 'cnInn', 0.92);

  // 9. Hilltop Shanshui Ting Double-Eave Octagonal Pavilion overlooking Li River
  shanshuiPavilion(ctx);
}

// ---- 3. Longji Dragon's Backbone Terraces & Miao/Zhuang Stilt-Village -------

// Trace an exact level contour of terraceContour(x, z) = target around (TERRACE.x, TERRACE.z)
function traceTerraceContour(target, nPts = 36) {
  const pts = [];
  for (let i = 0; i < nPts; i++) {
    const a = (i / nPts) * TAU;
    const ca = Math.cos(a), sa = Math.sin(a);
    let lo = 0.08, hi = 1.08;
    for (let it = 0; it < 10; it++) {
      const mid = (lo + hi) * 0.5;
      const val = terraceContour(TERRACE.x + ca * TERRACE.rx * mid, TERRACE.z + sa * TERRACE.rz * mid);
      if (val > target) lo = mid; else hi = mid;
    }
    const r = (lo + hi) * 0.5;
    const px = TERRACE.x + ca * TERRACE.rx * r;
    const pz = TERRACE.z + sa * TERRACE.rz * r;
    // clamp inside wedge margin so pond never spills across wedge edge
    const lim = halfWidth(px) - 6;
    pts.push([px, clamp(pz, -lim, lim)]);
  }
  return pts;
}

// Miao / Zhuang dark-cedar wooden stilt-house granary (Diaojiaolou / Hegu)
function stiltGranary(ctx, x, z, yaw, w, d, r) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), det = ctx.detail(x, z);
  const stiltH = 2.6, bodyH = 3.1;
  ctx.clear(x, z, w * 0.65, d * 0.65, yaw);
  ctx.block(x, z, w * 0.55, d * 0.55, yaw, y + stiltH + bodyH + 2.8);

  g.at(x, y, z, yaw, () => {
    // tall dark fir stilts anchored -4m into steep terrace slope + cross-braces
    g.style(DARK_WOOD);
    for (const sx of [-w * 0.44, 0, w * 0.44]) {
      for (const sz of [-d * 0.44, d * 0.44]) {
        g.cylinder(sx, -4.0, sz, 0.14, 0.13, stiltH + 4.1, 7);
      }
      g.tube([[sx, -0.8, -d * 0.44], [sx, stiltH - 0.2, d * 0.44]], 0.07, 4);
    }
    // cantilevered timber floor deck & drying balcony
    g.style(CEDAR_BOARD);
    g.box(0, stiltH - 0.14, 0.45, w + 0.8, 0.24, d + 1.3);
    // dark cedar plank granary walls
    g.box(0, stiltH + 0.1, -0.1, w, bodyH, d - 0.2);
    // cantilevered wooden balustrade on drying balcony
    g.style(CEDAR_WOOD);
    g.box(0, stiltH + 0.95, d * 0.5 + 0.95, w + 0.6, 0.08, 0.08);
    for (let k = -2; k <= 2; k++) g.box(k * w * 0.22, stiltH + 0.1, d * 0.5 + 0.95, 0.06, 0.85, 0.06);
    // steep overhanging dark-tile / cedar-shingle gabled roof
    gableRoof(g, w + 0.6, d + 1.2, stiltH + bodyH + 0.1, 2.35, 0.85, DARK_TILE, { gable: CEDAR_BOARD, ridge: DARK_TILE });
  });

  det.at(x, y + stiltH + 0.1, z, yaw, () => {
    // warm glowing upper window & hanging golden drying corn/rice sheaves
    windowAt(det, 0, 1.45, d * 0.5 - 0.18, 1.3, 1.15, { frame: C.darkWood, lit: r.chance(0.65) ? 0.5 : 0, style: 'shoji' });
    det.style(S([0.82, 0.56, 0.08], M.GRAIN));
    for (let k = -2; k <= 2; k++) {
      det.cylinder(k * 0.62, 1.6, d * 0.5 + 0.42, 0.11, 0.06, 0.72, 6);
    }
    lanternPaper(det, w * 0.36, 2.35, d * 0.5 + 0.65, { color: [0.88, 0.08, 0.02], r: 0.18, h: 0.38, glow: 0.88 });
  });
}

function longjiTerraces(ctx, world) {
  const { water } = world;
  const r = ctx.rng;
  // 10 crisp flooded mirrored terrace water sheets matching the exact 12-tier hillside contours
  for (let tier = 1; tier <= 10; tier++) {
    const target = (tier + 0.09) / TERRACE.tiers;
    const pts = traceTerraceContour(target, 34);
    const lv = TERRACE.level0 + tier * TERRACE.stepH + 0.11;
    water.pond(0, 'paddy', pts, lv);
  }

  // Stone retaining stairway path climbing the eastern terrace ridge + bamboo irrigation chutes
  for (let sx = TERRACE.x + 26; sx <= TERRACE.x + TERRACE.rx - 4; sx += 2.6) {
    const sz = TERRACE.z + Math.sin((sx - TERRACE.x) * 0.032) * 14;
    const sy = ctx.h(sx, sz);
    const d = ctx.detail(sx, sz);
    d.at(sx, sy, sz, -Math.cos((sx - TERRACE.x) * 0.032) * 0.45, () => {
      d.style(STONE_TRIM);
      d.box(0, -0.35, 0, 2.75, 0.46, 2.1, 'y');
    });
  }

  // Hilltop wooden Miao / Zhuang stilt-village granaries crowning the Longji summit
  const granaries = [
    [TERRACE.x - 16, TERRACE.z - 14, 0.4, 7.6, 5.4],
    [TERRACE.x + 15, TERRACE.z - 12, -0.5, 8.2, 5.6],
    [TERRACE.x - 18, TERRACE.z + 12, 2.4, 7.2, 5.0],
    [TERRACE.x + 14, TERRACE.z + 14, -2.2, 7.8, 5.4],
    [TERRACE.x + 2, TERRACE.z - 22, 0.1, 6.8, 4.8],
    [TERRACE.x + 48, TERRACE.z - 24, -0.7, 7.0, 4.8], // upper shoulder terrace granary
  ];
  for (const [gx, gz, gyaw, gw, gd] of granaries) {
    stiltGranary(ctx, gx, gz, gyaw, gw, gd, r);
  }
  // Central village timber Drum Pavilion at Longji summit
  const vx = TERRACE.x, vz = TERRACE.z, vy = ctx.h(vx, vz);
  const vg = ctx.geo(vx, vz);
  vg.at(vx, vy, vz, 0, () => {
    vg.style(WALL_STONE);
    vg.cylinder(0, -0.5, 0, 4.6, 4.2, 0.9, 6);
    vg.style(CEDAR_WOOD);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      vg.cylinder(Math.cos(a) * 3.1, 0.4, -Math.sin(a) * 3.1, 0.18, 0.16, 3.6, 8);
    }
    polyRoof(vg, 5.2, 2.1, 4.0, 1.8, DARK_TILE, { sides: 6, flare: 0.45, steps: 4, finial: false });
    vg.style(CEDAR_WOOD);
    vg.cylinder(0, 5.8, 0, 1.85, 1.85, 1.4, 6);
    polyRoof(vg, 3.6, 0.12, 7.2, 2.4, DARK_TILE, { sides: 6, flare: 0.42, steps: 4, finial: true });
  });
  ctx.lamp(vx, vy + 3.4, vz, [1.0, 0.56, 0.22], 14, 0.72);
}

// ---- 4. Natural Limestone Karst Rock Arches along the Li River Gorge --------
function karstArch(ctx, x, z, yaw, span = 26, height = 22, thick = 7.5) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z);
  const karstRock = S([0.33, 0.34, 0.31], M.ROCK, 0.55);
  const segs = 16;
  const rings = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = Math.PI - t * Math.PI; // PI -> 0
    const cx = Math.cos(a) * span * 0.5;
    const cy = -4.0 + Math.sin(a) * height;
    // thicker craggy abutments at base, organic rock swell at crown
    const rx = thick * (0.62 + 0.45 * Math.pow(Math.abs(t - 0.5) * 2, 1.4));
    const rz = thick * (0.72 + 0.32 * Math.sin(t * Math.PI));
    const ring = [];
    const ns = 10;
    for (let k = 0; k < ns; k++) {
      const th = (k / ns) * TAU;
      const wob = 1 + 0.16 * Math.sin(th * 3 + i * 1.3) + 0.08 * Math.cos(th * 5 - i * 2.1);
      // radial plane perpendicular to arch tangent
      const nx = Math.cos(a), ny = Math.sin(a);
      const localR = Math.cos(th) * rx * wob;
      const localZ = Math.sin(th) * rz * wob;
      ring.push([cx + nx * localR, cy + ny * localR, localZ]);
    }
    rings.push(ring);
  }
  g.at(x, Math.min(y, 4.5), z, yaw, () => {
    g.style(karstRock);
    g.loft(rings, { closed: true, caps: true, smooth: true, flip: false });
  });
  // Clinging mossy boulders & stunted karst pines crowning the natural arch
  const r = ctx.rng;
  for (let i = -2; i <= 2; i++) {
    const ax = x + Math.cos(yaw) * i * 3.8, az = z - Math.sin(yaw) * i * 3.8;
    const ay = Math.min(y, 4.5) + height - 3.6 + (2 - Math.abs(i)) * 0.6;
    ctx.add(i % 2 === 0 ? 'cedar2' : 'bush', ax, ay, az, r() * TAU, r.range(0.45, 0.72));
  }
}

// ---- 5. Emerald Bamboo Grove Footpath & Wooden Footbridge -------------------
function bambooGrove(ctx) {
  const bx = BAMBOO.x, bz = BAMBOO.z;
  // curved rustic wooden bamboo footbridge inside the grove
  const by = ctx.h(bx, bz);
  const g = ctx.detail(bx, bz);
  ctx.clear(bx, bz, 8, 5, 0.15);
  g.at(bx, by, bz, 0.15, () => {
    const span = 11.5, width = 2.4, segs = 10;
    for (let i = 0; i < segs; i++) {
      const u = -1 + (2 * (i + 0.5)) / segs;
      const xm = u * span * 0.5;
      const ym = 0.15 + (1 - u * u) * 1.35;
      g.style(CEDAR_BOARD);
      g.box(xm, ym, 0, span / segs + 0.12, 0.14, width);
      g.style(S([0.36, 0.42, 0.15], M.WOOD));
      for (const sz of [-1, 1]) {
        g.cylinder(xm, ym + 0.12, sz * (width * 0.5 - 0.1), 0.055, 0.05, 0.92, 6);
      }
    }
    // curved bamboo handrails
    g.style(S([0.38, 0.45, 0.16], M.WOOD));
    for (const sz of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const u = -1 + (2 * i) / 10;
        pts.push([u * span * 0.5, 1.15 + (1 - u * u) * 1.35, sz * (width * 0.5 - 0.1)]);
      }
      g.tube(pts, 0.055, 6);
    }
  });
  // stepping stones winding through the bamboo forest on both sides of the footbridge
  for (let dx = -62; dx <= 62; dx += 2.2) {
    if (Math.abs(dx) < 6.2) continue;
    const sx = bx + dx, sz = bz + Math.sin(dx * 0.04) * 16;
    const sy = ctx.h(sx, sz);
    const m = ctx.micro(sx, sz);
    m.style(STONE_TRIM);
    m.cylinder(sx, sy - 0.04, sz, 0.68, 0.62, 0.12, 7);
    ctx.clear(sx, sz, 2.2);
  }
  chineseStoneLantern(ctx, bx + 7.5, ctx.h(bx + 7.5, bz + 3.0), bz + 3.0, 0.85);
  chineseStoneLantern(ctx, bx - 7.5, ctx.h(bx - 7.5, bz - 2.6), bz - 2.6, 0.85);
}

// ---- 6. Buried Secret (Face A, w=0): Enriched Terracotta Warrior Pit --------
function terracottaPit(ctx) {
  const f = cavityFrame(0);
  if (!f) return;
  const g = ctx.geo(f.px, f.pz);
  const earth = S([0.34, 0.24, 0.14], M.MUDBRICK);
  const brick = S([0.23, 0.22, 0.21], M.COBBLE);
  const terra = S([0.50, 0.37, 0.27], M.PLASTER);
  const armor = S([0.29, 0.23, 0.18], M.ASHLAR);
  const bronzeCol = S([0.34, 0.31, 0.18], M.METAL, 0.3);
  const beam = S([0.16, 0.10, 0.06], M.WOOD);

  const drawWarrior = (u, y0, z, { officer = false, kneeling = false, halberd = false } = {}) => {
    g.style(brick);
    g.box(u, y0, z, 0.68, 0.12, 0.68);
    const s = officer ? 1.09 : 1.0;
    if (kneeling) {
      // crouched kneeling archer pose
      g.style(terra);
      g.box(u - 0.10, y0 + 0.12, z + 0.08, 0.18, 0.42, 0.18);
      g.box(u + 0.12, y0 + 0.12, z - 0.12, 0.18, 0.22, 0.38);
      g.style(armor);
      g.cylinder(u, y0 + 0.48, z, 0.26, 0.21, 0.56, 8);
      g.style(terra);
      g.sphere(u, y0 + 1.18, z + 0.04, 0.12, 0.14, 0.12, 8, 6);
      g.cylinder(u + 0.04, y0 + 1.30, z, 0.05, 0.04, 0.09, 6);
      // raised arms drawing bronze crossbow
      g.tube([[u - 0.22, y0 + 0.92, z], [u - 0.14, y0 + 0.96, z + 0.38]], 0.055, 5);
      g.tube([[u + 0.22, y0 + 0.92, z], [u + 0.08, y0 + 0.95, z + 0.28]], 0.055, 5);
      g.style(bronzeCol);
      g.box(u - 0.06, y0 + 0.96, z + 0.42, 0.62, 0.05, 0.06);
      return;
    }
    // standing armoured infantry or general
    g.style(terra);
    for (const sx of [-0.13, 0.13]) g.cylinder(u + sx, y0 + 0.12, z, 0.09 * s, 0.08 * s, 0.72 * s, 6);
    // flared lower tunic skirt & layered lamellar breastplate
    g.style(terra);
    g.cylinder(u, y0 + 0.66 * s, z, 0.30 * s, 0.24 * s, 0.32 * s, 8);
    g.style(armor);
    g.cylinder(u, y0 + 0.86 * s, z, 0.27 * s, 0.24 * s, 0.58 * s, 8);
    // shoulder pauldrons & sleeves
    for (const sx of [-0.26, 0.26]) {
      g.sphere(u + sx * s, y0 + 1.36 * s, z, 0.10 * s, 0.08 * s, 0.11 * s, 6, 4);
      g.style(terra);
      g.tube([[u + sx * s, y0 + 1.32 * s, z], [u + sx * 0.9 * s, y0 + 0.96 * s, z + 0.14]], 0.06 * s, 5);
      g.style(armor);
    }
    // sculpted head + topknot (or double-tailed pheasant cap He Guan for General)
    g.style(terra);
    g.sphere(u, y0 + 1.62 * s, z, 0.12 * s, 0.14 * s, 0.12 * s, 8, 6);
    if (officer) {
      g.style(S([0.36, 0.18, 0.10], M.PLASTER));
      g.box(u, y0 + 1.73 * s, z, 0.24 * s, 0.10 * s, 0.18 * s);
      for (const sx of [-0.12, 0.12]) g.box(u + sx * s, y0 + 1.81 * s, z - 0.02, 0.07, 0.14, 0.05);
    } else {
      g.cylinder(u + 0.04, y0 + 1.74 * s, z - 0.03, 0.05, 0.04, 0.09, 6);
    }
    // bronze spear (Mao) or dagger-axe halberd (Ge)
    g.style(bronzeCol);
    g.cylinder(u + 0.28 * s, y0 + 0.12, z + 0.12, 0.025, 0.02, 2.35 * s, 5);
    if (halberd) {
      g.box(u + 0.38 * s, y0 + 2.22 * s, z + 0.12, 0.30, 0.07, 0.04);
    } else {
      g.lathe(u + 0.28 * s, y0 + 2.42 * s, z + 0.12, [[0.045, 0], [0.05, 0.08], [0.0, 0.26]], 5);
    }
  };

  const drawHorse = (u, y0, z) => {
    g.style(terra);
    g.rbox(u, y0 + 0.88, z, 0.54, 0.56, 1.48, 0.15);
    // 4 sculpted legs
    for (const sx of [-0.18, 0.18]) for (const sz of [-0.48, 0.48]) {
      g.cylinder(u + sx, y0, z + sz, 0.068, 0.058, 0.90, 6);
    }
    // arched neck, head & ears
    g.tube([[u, y0 + 1.32, z + 0.50], [u, y0 + 1.76, z + 0.84], [u, y0 + 1.66, z + 1.12]], [0.16, 0.13, 0.09], 8);
    for (const sx of [-0.07, 0.07]) g.cylinder(u + sx, y0 + 1.82, z + 0.86, 0.025, 0.01, 0.14, 5);
    // braided terracotta tail
    g.tube([[u, y0 + 1.24, z - 0.72], [u, y0 + 0.92, z - 0.88], [u, y0 + 0.62, z - 0.86]], [0.06, 0.05, 0.03], 5);
    // sculpted saddle & bronze bridle
    g.style(armor);
    g.rbox(u, y0 + 1.38, z - 0.02, 0.58, 0.12, 0.52, 0.04);
  };

  f.run(g, () => {
    roomShell(g, f, { floor: brick, wall: earth, ceil: earth });
    // rammed-earth trench partition walls (Geqiang) with stepped excavation shoulders
    g.style(earth);
    for (const u of [-5.4, 5.4]) {
      g.box(u, -f.hh, -f.depth * 0.52, 1.35, f.hh * 1.42, f.depth * 0.88);
      g.box(u, -f.hh + f.hh * 1.42, -f.depth * 0.52, 1.65, 0.25, f.depth * 0.88);
    }
    // aged wooden cross-beams & vertical timber wall posts
    g.style(beam);
    for (let d = 1.4; d < f.depth - 0.6; d += 1.25) {
      g.box(0, f.hh - 0.52, -d, f.hw * 1.94, 0.40, 0.40);
      for (const u of [-f.hw + 0.45, -6.15, -4.65, 4.65, 6.15, f.hw - 0.45]) {
        g.box(u, -f.hh, -d, 0.24, f.hh * 1.88, 0.24);
      }
    }

    const y0 = -f.hh + 0.05;
    // Outer trenches (left & right): 4 ranks of standing armoured infantry + vanguard kneeling archers
    for (const u of [-10.2, -8.0, 8.0, 10.2]) {
      drawWarrior(u, y0, -1.9, { kneeling: true });
      for (let row = 1; row < 4; row++) {
        drawWarrior(u, y0, -1.9 - row * 2.45, { halberd: (row + Math.abs(Math.round(u))) % 2 === 0 });
      }
    }
    // Center trench: Armoured General + Imperial Bronze War Chariot (Tongchema) pulled by 4 terracotta war horses!
    drawWarrior(0, y0, -1.55, { officer: true, halberd: true });
    // Team of 4 war horses abreast
    for (const hu of [-2.4, -0.82, 0.82, 2.4]) drawHorse(hu, y0, -3.55);

    // Bronze War Chariot behind the 4 horses (z ≈ -6.3)
    const cz = -6.35;
    g.style(bronzeCol);
    // axle & draft pole extending forward between the inner horses
    g.tube([[-2.05, y0 + 0.72, cz], [2.05, y0 + 0.72, cz]], 0.055, 6);
    g.tube([[0, y0 + 0.72, cz], [0, y0 + 0.82, cz + 2.6], [0, y0 + 1.25, cz + 3.45]], 0.05, 6);
    g.tube([[-2.6, y0 + 1.25, cz + 3.45], [2.6, y0 + 1.25, cz + 3.45]], 0.045, 6);
    // two large spoked bronze chariot wheels
    for (const wx of [-1.92, 1.92]) {
      const wPts = [];
      for (let k = 0; k <= 16; k++) {
        const a = (k / 16) * TAU;
        wPts.push([wx, y0 + 0.72 + Math.sin(a) * 0.70, cz + Math.cos(a) * 0.70]);
      }
      g.tube(wPts, 0.048, 5, { caps: false, up: [1, 0, 0] });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI;
        g.tube([
          [wx, y0 + 0.72 + Math.sin(a) * 0.68, cz + Math.cos(a) * 0.68],
          [wx, y0 + 0.72 - Math.sin(a) * 0.68, cz - Math.cos(a) * 0.68],
        ], 0.02, 4, { caps: false, up: [1, 0, 0] });
      }
    }
    // openwork chariot carriage box + standing bronze/terracotta charioteer + circular bronze umbrella canopy
    g.box(0, y0 + 0.76, cz, 1.85, 0.12, 1.45);
    g.box(0, y0 + 0.88, cz + 0.70, 1.85, 0.72, 0.08);
    for (const sx of [-0.90, 0.90]) g.box(sx, y0 + 0.88, cz, 0.08, 0.72, 1.42);
    g.cylinder(0, y0 + 0.88, cz + 0.15, 0.04, 0.035, 2.15, 6);
    g.lathe(0, y0 + 2.82, cz + 0.15, [[1.35, 0], [0.95, 0.22], [0.35, 0.36], [0.05, 0.44]], 14);
    drawWarrior(0, y0 + 0.78, cz - 0.12, { halberd: false });

    // Rear center ranks behind chariot
    for (const u of [-2.4, 0, 2.4]) drawWarrior(u, y0, -9.2, { halberd: u === 0 });

    // warm archaeological floodlights along ceiling
    g.style(S([1.0, 0.74, 0.34], M.LAMP, 0, 1.55));
    for (const u of [-9.2, 0, 9.2]) {
      g.box(u, f.hh - 0.9, -2.4, 1.1, 0.22, 0.32);
      g.box(u, f.hh - 0.9, -6.8, 1.1, 0.22, 0.32);
    }
  });
  for (const u of [-9.2, 0, 9.2]) chamberLamp(ctx, f, u, 2.2, 4.8, [1.0, 0.64, 0.26], 20, 1.15);
}

// ---- Main China Wedge Builder -----------------------------------------------
export function china(ctx, world) {
  const { water, life, fx } = world;
  const r = ctx.rng;

  // 1. Water: Li River (pours off outer rim!), Town Canal
  water.river(0, 'green', LI_RIVER, { widen: 1.25, speed: 1.3 });
  water.river(0, 'clear', CANAL, { widen: 1.22, speed: 0.45 });

  // 2. Major landmarks, architecture & buried chamber
  longjiTerraces(ctx, world);
  greatWall(ctx, world);
  waterTown(ctx, world);
  bambooGrove(ctx);
  terracottaPit(ctx);

  // 3. Natural Limestone Karst Arches along the Li River Gorge
  karstArch(ctx, 1582, -214, 0.22, 26, 22, 7.2);
  karstArch(ctx, 1835, -88, -0.35, 24, 20, 6.8);

  // 4. Drifting Bamboo Rafts with polemen & sightseers on the Li River (world.heroes.raft preserved!)
  const raftPts = linePoints(LI_RIVER, 18, 200, LI_RIVER.length - 240);
  const raftPath = new Path(ctx, raftPts, { closed: false, y: (x, z) => LI_RIVER.near(x, z).y + 0.05 });
  const o = {};
  for (let i = 0; i < 8; i++) {
    const s0 = i * (raftPath.length / 8) + 35;
    const speed = 2.3 + (i % 3) * 0.42;
    const lane = (i % 2 ? 1 : -1) * (5.5 + (i % 3) * 2.0);
    const pose = (t) => {
      raftPath.at(s0 + speed * t, o, lane);
      return { x: o.x, y: o.y, z: o.z, hx: o.hx, hz: o.hz, speed };
    };
    life.drive(ctx, 'bambooraft', raftPath, {
      speed, offset: s0, lane, bob: 0.05,
      riders: [
        { kind: 'farmer', x: -2.2, y: 0.18, z: 0, act: ACT.paddle },
        { kind: i % 2 === 0 ? 'photog' : 'woman', x: 0.5, y: 0.18, z: 0.2, act: ACT.sit },
      ],
    });
    water.boat(0, pose, 3.6, 0.95);
    if (i === 2) {
      world.heroes.raft = (t) => {
        const p = pose(t);
        return [p.x, p.y, p.z, p.hx, p.hz];
      };
    }
  }

  // 5. Drifting Valley Mist Wisps around Guilin Karst Peaks & Li River Gorge
  for (const k of KARST.slice(0, 8)) {
    const mx = k.x - k.rx * 0.55, mz = k.z + (k.seed % 2 ? 25 : -25);
    fx.add(0, 'mist', mx, ctx.h(mx, mz) + 22, mz, { radius: 32, scale: 2.3, count: 18 });
  }
  fx.add(0, 'bigmist', 1760, 48, -145, { radius: 55, scale: 1.4, count: 22 });

  // 6. Living Crowds: Water Town Streets, Canal Quays, Temple Plaza, Pavilion & Terraces
  const townWalk = new Path(ctx, streetLoop(linePoints(TOWN_ROAD, 14), 3.6), { closed: true });
  stroll(life, ctx, ['man', 'woman', 'photog', 'farmer'], townWalk, 72, { speed: [0.95, 1.45], lane: 1.25 });
  // South & north canal promenade crowds
  mill(life, ctx, ['man', 'woman', 'photog'], 1080, -68, 95, 8, 52, { face: [1080, -86] });
  mill(life, ctx, ['man', 'woman', 'photog'], 1080, -142, 22, 10, 22, { face: [1080, -162] }); // Temple plaza visitors
  mill(life, ctx, ['photog', 'woman', 'hiker'], PAVILION.x, PAVILION.z, 5, 5, 8, { face: [1520, -140] });
  // Farmers in conical hats working the 12-tier Longji rice terraces & hilltop stilt village
  mill(life, ctx, ['farmer'], TERRACE.x, TERRACE.z, 125, 105, 36, { act: ACT.work });
  // Grazing dark water buffalo near the terraces & river shoals
  for (let i = 0; i < 10; i++) {
    const bx = TERRACE.x + r.range(-130, 130), bz = TERRACE.z + r.range(-105, 105);
    if (inWedge(bx, bz, 16)) {
      life.animal(ctx, 'cow', bx, null, bz, r() * TAU, { act: AACT.graze, tint: [0.16, 0.15, 0.14] });
    }
  }
  // Circling white egrets gliding over the Li River gorge & flooded terraces
  for (let i = 0; i < 16; i++) {
    const overTerrace = i >= 12;
    const cx = overTerrace ? TERRACE.x + r.range(-60, 60) : 1420 + r.range(-380, 440);
    const cz = overTerrace ? TERRACE.z + r.range(-50, 50) : -125 + r.range(-230, 230);
    const rad = r.range(36, 95), alt = r.range(26, 68), ph = r() * TAU;
    life.custom(ctx, 'b', 'egret', (t, out) => {
      const a = ph + t * 0.24;
      out.x = cx + Math.cos(a) * rad;
      out.z = cz + Math.sin(a) * rad;
      out.y = alt + Math.sin(t * 0.85 + ph) * 3.2;
      out.yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
    }, { act: BACT.flap });
  }

  // 7. Rich Layered Vegetation: Karst Pine/Broadleaf Woods, Dense Bamboo Grove, Weeping Willows & Reeds
  scatter(ctx, { x0: 250, x1: 2150, spacing: 15.5, seed: 101 }, (x, z, rng2) => {
    const y = ctx.h(x, z);
    if (y < 5.0 || ctx.terrain.slope(0, x, z) > 0.68) return;
    if (x > TOWN.x0 - 16 && x < TOWN.x1 + 16 && z > TOWN.z0 - 16 && z < TOWN.z1 + 16) return;
    if (LI_RIVER.near(x, z).d < 46 || WALL_RIDGE.near(x, z).d < 15) return;
    if (Math.hypot(x - PAVILION.x, z - PAVILION.z) < 12) return;
    if (ellSD(x, z, TERRACE.x, TERRACE.z, TERRACE.rx, TERRACE.rz) < 8) return;
    if (Math.hypot(x - BAMBOO.x, z - BAMBOO.z) < BAMBOO.r) {
      // keep stepping-stone path through bamboo grove clear
      if (Math.abs((z - BAMBOO.z) - Math.sin((x - BAMBOO.x) * 0.04) * 16) < 4.0) return;
      ctx.add('bamboo', x, y - 0.3, z, rng2() * TAU, rng2.range(0.85, 1.42));
      return;
    }
    const sp = y > 85
      ? (rng2.chance(0.55) ? 'cedar2' : rng2.chance(0.18) ? 'maple' : 'broad2')
      : rng2.pick(['broad', 'broad2', 'cedar', 'bush', 'broad', 'maple']);
    ctx.add(sp, x, y - 0.3, z, rng2() * TAU, rng2.range(0.72, 1.28));
  });

  // Extra-dense inner bamboo cluster inside the emerald grove
  scatter(ctx, {
    x0: BAMBOO.x - BAMBOO.r, x1: BAMBOO.x + BAMBOO.r,
    z0: BAMBOO.z - BAMBOO.r, z1: BAMBOO.z + BAMBOO.r,
    spacing: 8.5, seed: 303,
  }, (x, z, rng2) => {
    if (Math.hypot(x - BAMBOO.x, z - BAMBOO.z) > BAMBOO.r - 6) return;
    if (Math.abs((z - BAMBOO.z) - Math.sin((x - BAMBOO.x) * 0.04) * 16) < 4.2) return;
    const y = ctx.h(x, z);
    ctx.add(rng2.chance(0.85) ? 'bamboo' : 'fern', x, y - 0.25, z, rng2() * TAU, rng2.range(0.8, 1.35));
  });

  // Dense weeping willows & riverbank reeds draping over the Li River banks & shoals
  for (let s = 140; s < LI_RIVER.length - 100; s += 28) {
    LI_RIVER.at(s, o);
    for (const side of [-1, 1]) {
      if (r.chance(0.32)) continue;
      const wx = o.x - o.tz * side * (o.w * 0.54 + r.range(4, 9));
      const wz = o.z + o.tx * side * (o.w * 0.54 + r.range(4, 9));
      if (!inWedge(wx, wz, 14)) continue;
      const wy = ctx.h(wx, wz);
      if (wy > o.y + 0.3 && wy < o.y + 11) {
        ctx.add('willow', wx, wy - 0.3, wz, r() * TAU, r.range(0.85, 1.25));
      }
      // waterside reeds along gravel shoals
      if (r.chance(0.65)) {
        const rx = o.x - o.tz * side * (o.w * 0.48 + r.range(0, 3));
        const rz = o.z + o.tx * side * (o.w * 0.48 + r.range(0, 3));
        const ry = ctx.h(rx, rz);
        if (ry > o.y - 0.2 && ry < o.y + 2.2) ctx.add('reed', rx, ry - 0.15, rz, r() * TAU, r.range(0.8, 1.25));
      }
    }
  }

  // Weeping willows draping gracefully over the Jiangnan water town canal quays (clear of bridges!)
  for (const [wx, side] of [[960, 1], [1014, -1], [1046, 1], [1114, -1], [1144, 1], [1206, -1], [1226, 1]]) {
    const c = CANAL.near(wx, -85);
    const wz = c.pz + side * (c.w * 0.5 + 3.2);
    ctx.add('willow', wx, ctx.h(wx, wz) - 0.2, wz, r() * TAU, r.range(0.72, 0.98));
  }

  // Karst mossy river boulders lining the Li River gorge banks & gravel shoals
  for (let i = 0; i < 130; i++) {
    const s = r.range(70, LI_RIVER.length - 70);
    LI_RIVER.at(s, o);
    const side = r.chance(0.5) ? 1 : -1;
    const rx = o.x - o.tz * side * (o.w * 0.50 + r.range(-1, 8));
    const rz = o.z + o.tx * side * (o.w * 0.50 + r.range(-1, 8));
    if (inWedge(rx, rz, 10)) {
      rock(ctx, rx, rz, r.range(1.1, 3.8), [0.25, 0.25, 0.23], { kind: i % 4 === 0 ? 'rock' : 'mossrock' });
    }
  }
}
