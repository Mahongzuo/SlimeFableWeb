// Italy: Museum-grade Piazza San Marco (Basilica, Doge's Palace, Bridge of Sighs, Campanile, Procuratie & Caffè Florian),
// Single-span segmental Rialto Bridge, multi-island Venetian archipelago with 6 architectural variants & arched Rio footbridges,
// Outer Lido sandbar & lighthouse, detailed Roman Amphitheatre, Tuscan Renaissance Villa & Hilltop Hamlet,
// and buried Roman Aqueduct & Pompeian Frescoed Cistern.
import { M } from '../../../world/geo.js';
import { S, C, walls, gableRoof, hipRoof, windowGrid, windowAt, doorAt, balconyAt, awning, table, chair, umbrella, laundry, signBoard, picture, post, pot, barrel, lampPost, stoneWall } from '../../../world/kit.js';
import { IT, SEA, SAN_MARCO, CAMPANILE, RIALTO, ARENA, VILLA, HAMLET, LIDO, GRAND_CANAL, RIO_NORTH, RIO_SOUTH, RIO_PALAZZO, RIO_CROSS, RIO_CANALS, TUSCAN_ROAD, coastX } from '../layout/italy.js';
import { Path, ACT, BACT } from '../../../world/life.js';
import { scatter } from '../../../world/vegetation.js';
import { cavityFrame, roomShell, chamberLamp, streetLoop, linePoints, ovalPoints, stroll, mill } from '../../../world/countries/common.js';
import { rng, TAU, lerp, clamp } from '../../../lib/math.js';
import { halfWidth } from '../../../layout/common.js';

// ---- Italian Material Palette ------------------------------------------------
const TERRACOTTA   = S([0.54, 0.17, 0.085], M.ROOF_TILE);
const TERRACOTTA_D = S([0.44, 0.13, 0.065], M.ROOF_TILE);
const TRAVERTINE   = S([0.69, 0.61, 0.46], M.ASHLAR, 0.35);
const TRAV_SHADE   = S([0.55, 0.48, 0.36], M.ASHLAR, 0.45);
const BRICK_VEN    = S([0.48, 0.15, 0.085], M.BRICK);
const BRICK_DARK   = S([0.36, 0.11, 0.065], M.BRICK);
const MARBLE       = S([0.82, 0.79, 0.73], M.MARBLE);
const MARBLE_POL   = S([0.84, 0.81, 0.75], M.PAINT, 0.36);
const MARBLE_SHADE = S([0.66, 0.63, 0.57], M.MARBLE);
const ISTRIA       = S([0.78, 0.76, 0.70], M.ASHLAR, 0.25);
const PORPHYRY     = S([0.36, 0.085, 0.095], M.MARBLE);
const VERDE_MARBLE = S([0.14, 0.25, 0.19], M.MARBLE);
const GRANITE_ROSE = S([0.52, 0.38, 0.34], M.ROCK, 0.2);
const GRANITE_GREY = S([0.44, 0.43, 0.42], M.ROCK, 0.2);
const LEAD_DOME    = S([0.37, 0.40, 0.39], M.METAL, 0.46);
const LEAD_RIB     = S([0.48, 0.51, 0.50], M.METAL, 0.35);
const COPPER_PAT   = S([0.17, 0.36, 0.28], M.METAL, 0.44);
const GOLD         = S([0.95, 0.70, 0.20], M.GOLD, 0.25, 0.14);
const BRONZE       = S([0.24, 0.18, 0.10], M.METAL, 0.42);
const IRON         = S([0.07, 0.075, 0.085], M.METAL, 0.35);
const SHADOW       = S([0.045, 0.038, 0.032], M.PLAIN, 0.92);
const WARM_GLOW    = S([0.95, 0.68, 0.30], M.WINDOW, 0, 0.65);

const VEN_COLS = [
  [0.72, 0.46, 0.22], [0.62, 0.24, 0.16], [0.78, 0.66, 0.46],
  [0.70, 0.36, 0.28], [0.48, 0.54, 0.39], [0.80, 0.74, 0.60],
  [0.76, 0.56, 0.38], [0.64, 0.32, 0.22],
];

const TUSCAN_COLS = [
  [0.68, 0.56, 0.39], [0.62, 0.49, 0.34], [0.72, 0.62, 0.46],
  [0.58, 0.46, 0.33], [0.65, 0.48, 0.32],
];

// ---- Sculptural Architectural Helpers ---------------------------------------

// True rounded (semicircular / elliptical) arch outline from left springing to right springing
function roundArchPts(cx, W, spring, apex, n = 10) {
  const hw = W * 0.5, rise = Math.max(0.05, apex - spring);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI - (i / n) * Math.PI;
    pts.push([cx + Math.cos(a) * hw, spring + Math.sin(a) * rise]);
  }
  return pts;
}

// Venetian Gothic pointed / ogee arch outline
function ogeeArchPts(cx, W, spring, apex, n = 8) {
  const hw = W * 0.5, rise = Math.max(0.05, apex - spring);
  const half = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    // Cubic curve giving authentic Venetian pointed ogee inflection near crown
    const x = u * u * u * hw + 3 * u * u * t * (hw * 0.92) + 3 * u * t * t * (hw * 0.26);
    const y = u * u * u * spring + 3 * u * u * t * (spring + rise * 0.52) + 3 * u * t * t * (spring + rise * 0.78) + t * t * t * apex;
    half.push([x, y]);
  }
  return half.map(([x, y]) => [cx - x, y]).concat(half.slice(0, -1).reverse().map(([x, y]) => [cx + x, y]));
}

// Recessed arched bay facing +z (inspired by taj.js bay(), supporting round or Venetian ogee arches)
function archBay(g, {
  x0, x1, y0, y1, z = 0, cx = null, W, base = null, spring, apex,
  depth = 1.4, wall = MARBLE, reveal = MARBLE_SHADE, back = null, spandrel = null,
  trim = null, trimR = 0.08, ogee = false, n = 8,
}) {
  const c = cx ?? (x0 + x1) * 0.5;
  const b = base ?? y0;
  const xl = c - W * 0.5, xr = c + W * 0.5;
  const pts = ogee ? ogeeArchPts(c, W, spring, apex, n) : roundArchPts(c, W, spring, apex, n);
  const q = (ax, ay, bx, by, cx2, cy2, dx, dy, zz) =>
    g.quad([ax, ay, zz], [bx, by, zz], [cx2, cy2, zz], [dx, dy, zz], [[ax, ay], [bx, by], [cx2, cy2], [dx, dy]]);

  g.style(wall);
  if (xl > x0 + 0.002) q(x0, y0, xl, y0, xl, y1, x0, y1, z);
  if (x1 > xr + 0.002) q(xr, y0, x1, y0, x1, y1, xr, y1, z);
  if (b > y0 + 0.002) q(xl, y0, xr, y0, xr, b, xl, b, z);

  g.style(spandrel || wall);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    q(ax, ay, bx, by, bx, y1, ax, y1, z);
  }

  // Deep jambs, curved soffit reveal, and threshold
  const zi = z - depth;
  g.style(reveal || wall);
  if (spring > b + 0.002) {
    g.quad([xl, b, z], [xl, b, zi], [xl, spring, zi], [xl, spring, z]);
    g.quad([xr, b, zi], [xr, b, z], [xr, spring, z], [xr, spring, zi]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    g.quad([ax, ay, z], [ax, ay, zi], [bx, by, zi], [bx, by, z]);
  }
  if (b > y0 + 0.002 || depth > 0.2) {
    g.quad([xl, b + 0.005, z], [xr, b + 0.005, z], [xr, b + 0.005, zi], [xl, b + 0.005, zi]);
  }

  if (back) {
    g.style(back);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      q(ax, b, bx, b, bx, by, ax, ay, zi);
    }
  }
  if (trim) {
    g.style(trim);
    const line = [[xl, b, z + 0.03], ...pts.map(([px, py]) => [px, py, z + 0.03]), [xr, b, z + 0.03]];
    g.tube(line, trimR, 5, { caps: false });
  }
}

// Delicate Venetian Gothic marble roofline battlements (merli) along segment a->b
function crenelMerlons(g, a, b, y, style = MARBLE_POL, { step = 1.05, h = 1.05, w = 0.56, t = 0.22 } = {}) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const n = Math.max(1, Math.round(len / step));
  const yaw = Math.atan2(-dz, dx);
  g.style(style);
  g.at(a[0], y, a[1], yaw, () => {
    g.box(len * 0.5, 0, 0, len, 0.16, t * 1.45);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * len;
      const p = [[-w * 0.5, 0.16], [w * 0.5, 0.16], [w * 0.36, h * 0.62], [0, h], [-w * 0.36, h * 0.62]];
      g.polygon(p.map(([u, v]) => [x + u, v, t * 0.5]));
      g.polygon(p.map(([u, v]) => [x + u, v, -t * 0.5]), true);
      for (let k = 1; k < 5; k++) {
        const [u0, v0] = p[k], [u1, v1] = p[(k + 1) % 5];
        g.quad([x + u0, v0, t * 0.5], [x + u0, v0, -t * 0.5], [x + u1, v1, -t * 0.5], [x + u1, v1, t * 0.5]);
      }
      // tiny marble trefoil finial bead on alternate merlons
      if (i % 2 === 0) g.sphere(x, h + 0.12, 0, 0.11, 0.13, 0.11, 6, 4);
    }
  });
}

// High-drummed Venetian-Byzantine lead-clad onion dome (Basilica di San Marco)
function byzantineDome(g, d, x, y, z, r, h, { drumH = 4.6, windows = 16, ribs = 16, seg = 32 } = {}) {
  g.at(x, y, z, 0, () => {
    // Cylindrical masonry drum with moulded cornices
    g.style(ISTRIA);
    g.cylinder(0, -0.3, 0, r * 1.04, r * 1.02, 0.9, seg, true);
    g.cylinder(0, 0.6, 0, r * 0.98, r * 0.98, drumH - 1.1, seg, false);
    g.style(MARBLE_POL);
    g.cylinder(0, drumH - 0.5, 0, r * 1.06, r * 1.08, 0.55, seg, true);

    // Arched clerestory windows + marble pilasters around drum
    for (let i = 0; i < windows; i++) {
      const a = (i / windows) * TAU;
      const c = Math.cos(a), sn = Math.sin(a);
      d.at(x + c * (r * 0.985), y + 0.85, z - sn * (r * 0.985), a + Math.PI * 0.5, () => {
        d.style(SHADOW);
        d.box(0, 0, 0.04, (TAU * r / windows) * 0.42, drumH - 1.9, 0.08);
        d.style(MARBLE_POL);
        d.box((TAU * r / windows) * 0.36, -0.1, 0.08, 0.24, drumH - 1.5, 0.16);
      });
    }

    // Authentic San Marco bulbous Byzantine lead onion profile
    const prof = [
      [1.00, 0.00], [1.06, 0.12], [1.10, 0.26], [1.08, 0.42],
      [0.98, 0.58], [0.81, 0.72], [0.58, 0.84], [0.34, 0.93], [0.16, 1.00],
    ];
    const dy = drumH;
    g.style(LEAD_DOME);
    g.lathe(0, dy, 0, prof.map(([pr, py]) => [pr * r, py * h]), seg, { uScale: r });

    // Raised radial lead dome seams (ribs)
    d.at(x, y + dy, z, 0, () => {
      d.style(LEAD_RIB);
      for (let i = 0; i < ribs; i++) {
        const a = (i / ribs) * TAU, c = Math.cos(a), sn = -Math.sin(a);
        const pts = prof.map(([pr, py]) => [c * (pr * r + 0.06), py * h, sn * (pr * r + 0.06)]);
        d.tube(pts, 0.075, 4, { caps: false });
      }
    });

    // Gilded open lantern cupola + golden orb + St. Mark's cross finial
    const topY = dy + h;
    const lr = r * 0.21, lh = r * 0.36;
    g.style(MARBLE_POL);
    g.cylinder(0, topY - 0.15, 0, lr * 1.18, lr * 1.12, 0.35, 10, true);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      g.cylinder(Math.cos(a) * lr * 0.85, topY + 0.18, -Math.sin(a) * lr * 0.85, lr * 0.12, lr * 0.10, lh, 6, false);
    }
    g.style(LEAD_DOME);
    g.lathe(0, topY + 0.18 + lh, 0, [[lr * 1.15, 0], [lr * 1.12, lh * 0.35], [lr * 0.55, lh * 0.75], [0.08, lh * 0.95]], 12);
    g.style(GOLD);
    const fy = topY + 0.18 + lh * 1.92;
    g.sphere(0, fy + 0.35, 0, lr * 0.42, lr * 0.42, lr * 0.42, 8, 6);
    g.cylinder(0, fy + 0.55, 0, 0.09, 0.06, 2.2, 6, false);
    g.box(0, fy + 1.95, 0, 1.15, 0.16, 0.16);
  });
}

// Sculpted Gilded Bronze Horse (Quadriga / Cavalli di San Marco) facing +z
function gildedHorse(g, x, y, z, s = 1.0) {
  g.at(x, y, z, 0, () => {
    // Marble pedestal
    g.style(MARBLE_POL);
    g.box(0, 0, 0, 0.9 * s, 0.65 * s, 1.8 * s);
    g.style(GOLD);
    const by = 0.65 * s;
    // Legs (one foreleg raised proudly)
    g.cylinder(-0.22 * s, by, -0.52 * s, 0.09 * s, 0.07 * s, 0.85 * s, 6, false);
    g.cylinder(0.22 * s, by, -0.52 * s, 0.09 * s, 0.07 * s, 0.85 * s, 6, false);
    g.cylinder(-0.22 * s, by, 0.48 * s, 0.09 * s, 0.07 * s, 0.88 * s, 6, false);
    g.tube([[0.22 * s, by + 0.85 * s, 0.46 * s], [0.22 * s, by + 0.52 * s, 0.76 * s], [0.22 * s, by + 0.25 * s, 0.56 * s]], 0.075 * s, 5);
    // Barrel torso, chest & hindquarters
    g.sphere(0, by + 1.02 * s, 0, 0.34 * s, 0.36 * s, 0.78 * s, 10, 7);
    // Arched muscular neck & sculpted head
    g.tube([
      [0, by + 1.12 * s, 0.48 * s],
      [0, by + 1.58 * s, 0.72 * s],
      [0, by + 1.82 * s, 0.92 * s],
    ], [0.25 * s, 0.19 * s, 0.13 * s], 7);
    g.sphere(0, by + 1.76 * s, 1.06 * s, 0.12 * s, 0.14 * s, 0.24 * s, 7, 5);
    // Flowing tail
    g.tube([[0, by + 1.1 * s, -0.72 * s], [0, by + 0.72 * s, -0.98 * s], [0, by + 0.28 * s, -0.94 * s]], [0.10 * s, 0.08 * s, 0.05 * s], 5);
  });
}

// Sculpted Venetian Winged Lion of St. Mark facing +z
function wingedLion(g, x, y, z, s = 1.0, style = GOLD) {
  g.at(x, y, z, 0, () => {
    g.style(style);
    g.sphere(0, 0.62 * s, 0, 0.34 * s, 0.32 * s, 0.78 * s, 9, 6);
    g.sphere(0, 0.96 * s, 0.68 * s, 0.30 * s, 0.32 * s, 0.32 * s, 8, 6); // mane & head
    for (const [lx, lz] of [[-0.22, -0.52], [0.22, -0.52], [-0.22, 0.50], [0.22, 0.55]]) {
      g.cylinder(lx * s, 0, lz * s, 0.09 * s, 0.08 * s, 0.62 * s, 6, false);
    }
    // Raised dramatic wings
    for (const side of [-1, 1]) {
      g.quad(
        [side * 0.22 * s, 0.72 * s, 0.32 * s],
        [side * 0.45 * s, 1.55 * s, -0.18 * s],
        [side * 0.52 * s, 1.48 * s, -0.95 * s],
        [side * 0.24 * s, 0.68 * s, -0.42 * s],
      );
      g.quad(
        [side * 0.24 * s, 0.68 * s, -0.42 * s],
        [side * 0.52 * s, 1.48 * s, -0.95 * s],
        [side * 0.45 * s, 1.55 * s, -0.18 * s],
        [side * 0.22 * s, 0.72 * s, 0.32 * s],
      );
    }
    // Open Gospel book under forepaw
    g.style(MARBLE_POL);
    g.box(0.24 * s, 0.02, 0.72 * s, 0.42 * s, 0.14 * s, 0.34 * s);
  });
}

// Pierced Gothic quatrefoil medallion (Doge's Palace upper loggia)
function quatrefoil(g, x, y, z, r = 0.46) {
  // Dark pierced recessed center slightly proud of spandrel to avoid z-fighting
  g.style(SHADOW);
  g.quad([x - r * 0.74, y - r * 0.74, z + 0.02], [x + r * 0.74, y - r * 0.74, z + 0.02],
    [x + r * 0.74, y + r * 0.74, z + 0.02], [x - r * 0.74, y + r * 0.74, z + 0.02]);
  // Outer carved marble ring
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * TAU;
    pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.07]);
  }
  g.style(MARBLE_POL);
  g.tube(pts, 0.085, 5, { caps: false });
  // 4 inner stone cusps
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    g.sphere(x + Math.cos(a) * r * 0.52, y + Math.sin(a) * r * 0.52, z + 0.06, r * 0.24, r * 0.24, 0.12, 6, 4);
  }
}

// Upward-facing quad helper (auto-orients normal toward +Y so sloped roofs never invert)
function upQuad(g, p0, p1, p2, p3) {
  const ax = p1[0] - p0[0], az = p1[2] - p0[2];
  const bx = p3[0] - p0[0], bz = p3[2] - p0[2];
  const ny = az * bx - ax * bz;
  if (ny >= 0) g.quad(p0, p1, p2, p3);
  else g.quad(p0, p3, p2, p1);
}

// Circular disc / medallion extruded along +z (for rose windows, Roman shields & spouts)
function zDisc(g, x, y, z, r0, r1, depth, seg = 12, caps = true) {
  g.at(x, y, z, 0, () => g.cylinder(0, 0, 0, r0, r1, depth, seg, caps), 1, Math.PI * 0.5, 0);
}

// Iconic flared Venetian funnel chimney (comignolo)
function venetianChimney(g, x, y, z, h = 2.1) {
  g.style(BRICK_VEN);
  g.box(x, y - 0.4, z, 0.55, h * 0.65 + 0.4, 0.55);
  g.style(S([0.64, 0.34, 0.22], M.PLASTER));
  g.lathe(x, y + h * 0.62, z, [
    [0.24, 0], [0.26, 0.16], [0.46, h * 0.36], [0.48, h * 0.42], [0.42, h * 0.44],
  ], 10);
}

// ---- Museum-Grade Piazza San Marco Ensemble ----------------------------------

function buildCampanile(ctx) {
  const { x, z } = CAMPANILE;
  const y = Math.max(SEA + 1.95, ctx.h(x, z));
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  ctx.block(x, z, 7.6, 7.6, 0, y + 99);

  g.at(x, y, z, 0, () => d.at(x, y, z, 0, () => {
    // Stepped Istrian marble base plinth
    g.style(ISTRIA);
    g.box(0, -1.2, 0, 13.6, 2.2, 13.6);
    g.box(0, 1.0, 0, 12.8, 1.2, 12.8);

    // 53 m Venetian brick shaft with blind-arch pilaster bays & marble stringcourses
    g.style(BRICK_VEN);
    g.box(0, 2.2, 0, 12.0, 51.0, 12.0);
    for (let side = 0; side < 4; side++) {
      g.at(0, 0, 0, side * Math.PI * 0.5, () => d.at(0, 0, 0, side * Math.PI * 0.5, () => {
        g.style(BRICK_DARK);
        for (const px of [-5.2, -2.6, 0, 2.6, 5.2]) g.box(px, 2.2, 6.08, 0.62, 50.8, 0.24);
        // Blind arches crowning the pilaster strips
        d.style(ISTRIA);
        for (const ax of [-3.9, -1.3, 1.3, 3.9]) {
          const pts = roundArchPts(ax, 2.1, 50.8, 52.1, 6).map(([ux, uy]) => [ux, uy, 6.14]);
          d.tube(pts, 0.14, 4, { caps: false });
        }
        // Small slit ramp windows climbing the shaft
        d.style(SHADOW);
        for (let wy = 11; wy <= 46; wy += 7) d.box(0, wy, 6.04, 0.55, 1.35, 0.1);
      }));
    }
    // Istrian stone cornice beneath belfry
    g.style(MARBLE_POL);
    g.box(0, 52.6, 0, 13.4, 1.1, 13.4);
    g.box(0, 53.7, 0, 13.9, 0.7, 13.9);

    // Open arched white-marble belfry (y = 54.4 .. 66.4) with 3 round arches per face
    const bY = 54.4, bH = 12.0;
    for (let side = 0; side < 4; side++) {
      g.at(0, 0, 0, side * Math.PI * 0.5, () => d.at(0, 0, 0, side * Math.PI * 0.5, () => {
        // Corner stone piers
        g.style(MARBLE);
        g.box(-5.3, bY, 5.3, 1.9, bH, 1.9);
        // 3 arched openings
        for (let k = -1; k <= 1; k++) {
          const cx = k * 3.1;
          archBay(g, {
            x0: cx - 1.55, x1: cx + 1.55, y0: bY, y1: bY + bH, z: 6.1,
            W: 2.35, base: bY + 1.4, spring: bY + 8.6, apex: bY + 10.6,
            depth: 1.5, wall: MARBLE, reveal: MARBLE_SHADE, back: null, trim: MARBLE_POL, trimR: 0.1, n: 7,
          });
          // Balustrade across lower arch opening
          d.style(MARBLE_POL);
          d.box(cx, bY + 1.3, 5.75, 2.4, 0.18, 0.45);
          for (let bu = -0.9; bu <= 0.91; bu += 0.36) d.cylinder(cx + bu, bY, 5.75, 0.08, 0.07, 1.3, 6, false);
        }
        // Engaged fluted columns between belfry bays
        for (const cx of [-1.55, 1.55]) {
          g.style(PORPHYRY);
          g.cylinder(cx, bY + 1.3, 6.28, 0.24, 0.21, 7.3, 8, false);
          g.style(MARBLE_POL);
          g.box(cx, bY + 8.5, 6.28, 0.62, 0.35, 0.62);
        }
      }));
    }

    // Visible hanging dark-bronze church bells suspended inside the open belfry!
    d.style(S(C.darkWood, M.WOOD));
    d.box(0, bY + 8.8, 0, 8.6, 0.42, 0.48);
    d.box(0, bY + 8.8, 0, 0.48, 0.42, 8.6);
    for (const [bx, bz, br, bh] of [[0, 0, 1.35, 2.1], [-2.5, 0, 0.92, 1.45], [2.5, 0, 0.92, 1.45]]) {
      d.style(BRONZE);
      d.lathe(bx, bY + 8.6 - bh, bz, [
        [br, 0], [br * 0.88, bh * 0.15], [br * 0.62, bh * 0.55], [br * 0.50, bh * 0.85], [br * 0.18, bh],
      ], 14);
      d.style(GOLD);
      d.sphere(bx, bY + 8.6 - bh - 0.15, bz, br * 0.16, br * 0.22, br * 0.16, 6, 4);
    }

    // Sculpted marble attic (y = 66.4 .. 73.0) with gilded Winged Lion mosaic panels & corner obelisks
    g.style(MARBLE);
    g.box(0, 66.4, 0, 13.8, 1.1, 13.8);
    g.box(0, 67.5, 0, 12.6, 5.2, 12.6);
    g.style(MARBLE_POL);
    g.box(0, 72.7, 0, 13.6, 0.85, 13.6);
    const mos = ctx.world.atlas.sanMarcoMosaic;
    for (let side = 0; side < 4; side++) {
      d.at(0, 0, 0, side * Math.PI * 0.5, () => {
        if (mos) {
          picture(d, mos, [-3.4, 68.2, 6.36], [3.4, 68.2, 6.36], [3.4, 72.0, 6.36], [-3.4, 72.0, 6.36], { emissive: 0.18 });
        } else {
          d.style(GOLD);
          d.box(0, 68.5, 6.34, 5.2, 3.0, 0.15);
        }
        d.style(MARBLE_POL);
        d.box(-5.6, 73.5, 5.6, 0.72, 1.9, 0.72);
        d.lathe(-5.6, 75.4, 5.6, [[0.38, 0], [0.05, 1.4]], 4, { smooth: false });
      });
    }

    // Oxidized green-copper / patinated pyramidal spire (y = 73.55 .. 98.0) with corner ribs
    g.style(COPPER_PAT);
    g.lathe(0, 73.55, 0, [[6.4, 0], [3.2, 12.2], [0.22, 24.4]], 4, { smooth: false });
    // Corner gold/marble ribs along spire
    d.style(MARBLE_POL);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      d.tube([[Math.cos(a) * 6.45, 73.55, -Math.sin(a) * 6.45], [Math.cos(a) * 0.25, 97.95, -Math.sin(a) * 0.25]], 0.14, 4);
    }

    // Golden Archangel Gabriel weathervane with outstretched wings at 98.5 m!
    g.style(GOLD);
    g.sphere(0, 98.0, 0, 0.55, 0.55, 0.55, 8, 6);
    g.cylinder(0, 98.4, 0, 0.34, 0.22, 2.2, 8, true);
    g.sphere(0, 100.8, 0, 0.28, 0.32, 0.28, 8, 6);
    for (const s of [-1, 1]) {
      g.quad([0, 99.4, 0], [s * 1.45, 100.8, -0.2], [s * 1.25, 99.6, -0.35], [0, 98.9, 0]);
      g.quad([0, 98.9, 0], [s * 1.25, 99.6, -0.35], [s * 1.45, 100.8, -0.2], [0, 99.4, 0]);
    }

    // La Loggetta di Sansovino marble triumphal pavilion on the +x (Basilica-facing) side
    g.at(8.2, 0, 0, Math.PI * 0.5, () => d.at(8.2, 0, 0, Math.PI * 0.5, () => {
      g.style(MARBLE);
      g.box(0, -0.6, 0, 11.4, 1.3, 4.4); // marble terrace
      for (let k = -1; k <= 1; k++) {
        archBay(g, {
          x0: k * 3.5 - 1.75, x1: k * 3.5 + 1.75, y0: 0.7, y1: 6.4, z: 1.8,
          W: 2.2, base: 0.7, spring: 4.1, apex: 5.3, depth: 1.4,
          wall: MARBLE, reveal: PORPHYRY, back: SHADOW, trim: MARBLE_POL, trimR: 0.08, n: 7,
        });
      }
      g.style(PORPHYRY);
      g.box(0, 6.4, 0, 11.2, 2.4, 3.8); // Verona-red marble sculpted attic
      g.style(MARBLE_POL);
      g.box(0, 8.8, 0, 11.8, 0.45, 4.2);
      for (const cx of [-4.9, -1.75, 1.75, 4.9]) {
        d.style(MARBLE_POL);
        d.cylinder(cx, 0.7, 2.05, 0.22, 0.19, 5.4, 8, false);
        d.style(GOLD);
        d.sphere(cx, 6.2, 2.05, 0.25, 0.2, 0.25, 6, 4);
      }
      // Bronze balustrade terrace in front of Loggetta
      d.style(BRONZE);
      d.box(0, 1.6, 3.2, 11.2, 0.12, 0.16);
      for (let bx = -5.2; bx <= 5.21; bx += 0.65) d.cylinder(bx, 0.7, 3.2, 0.05, 0.04, 0.9, 5, false);
    }));
  }));
  ctx.lamp(x, y + 60, z, [1.0, 0.74, 0.34], 28, 1.0);
  ctx.lamp(x + 11, y + 4.5, z, [1.0, 0.76, 0.40], 14, 0.75);
}

function buildBasilicaSanMarco(ctx) {
  // Basilica faces -x (out across Piazza San Marco) on guaranteed dry stone ground (y = 3.15)
  const bx = 1754, bz = -8;
  const by = Math.max(SEA + 1.95, ctx.h(bx, bz));
  const g = ctx.geo(bx, bz), d = ctx.detail(bx, bz);
  ctx.block(bx, bz, 20, 25, 0, by + 39);

  const mos = ctx.world.atlas.sanMarcoMosaic;
  const piazzaSign = ctx.world.atlas.itPiazza;

  // yaw = -Math.PI/2 makes local +z face -x (west, toward Piazza San Marco!)
  g.at(bx, by, bz, -Math.PI * 0.5, () => d.at(bx, by, bz, -Math.PI * 0.5, () => {
    const W = 48, D = 36, hW = W * 0.5, hD = D * 0.5;
    // Solid stepped marble podium sunk deep so it never floats
    g.style(ISTRIA);
    g.box(0, -3.5, 0, W + 1.6, 4.1, D + 1.6);

    // Main Byzantine Greek-cross masonry body behind the facade
    g.style(MARBLE);
    g.box(0, 0.6, -2.5, W - 0.6, 17.6, D - 5.0);
    // Side walls with blind marble arches
    for (const s of [-1, 1]) {
      g.at(s * (hW - 0.3), 0.6, -2.5, s * Math.PI * 0.5, () => {
        for (let k = -2; k <= 2; k++) {
          archBay(g, {
            x0: k * 6.0 - 3.0, x1: k * 6.0 + 3.0, y0: 0, y1: 16.5, z: 0.2,
            W: 4.2, base: 1.0, spring: 10.5, apex: 13.4, depth: 1.1,
            wall: MARBLE, reveal: MARBLE_SHADE, back: ISTRIA, trim: MARBLE_POL, trimR: 0.1, n: 7,
          });
        }
      });
    }

    // ---- LOWER FACADE (y = 0.6 .. 11.2): 5 Recessed Arched Marble Portals ----
    const portals = [
      { cx: -18.2, w: 7.4, openW: 5.0, spring: 5.2, apex: 8.2, depth: 2.6 },
      { cx: -10.2, w: 8.4, openW: 5.4, spring: 5.4, apex: 8.6, depth: 2.8 },
      { cx: 0.0,   w: 11.6, openW: 7.6, spring: 5.8, apex: 9.8, depth: 3.4 },
      { cx: 10.2,  w: 8.4, openW: 5.4, spring: 5.4, apex: 8.6, depth: 2.8 },
      { cx: 18.2,  w: 7.4, openW: 5.0, spring: 5.2, apex: 8.2, depth: 2.6 },
    ];
    const zF = hD;
    for (const p of portals) {
      archBay(g, {
        x0: p.cx - p.w * 0.5, x1: p.cx + p.w * 0.5, y0: 0.6, y1: 11.2, z: zF,
        W: p.openW, base: 0.6, spring: p.spring, apex: p.apex, depth: p.depth,
        wall: MARBLE, reveal: MARBLE_POL, back: MARBLE_SHADE, spandrel: MARBLE,
        trim: GOLD, trimR: 0.13, n: 10,
      });

      // Gilded Byzantine mosaic lunette inside every portal arch!
      const zBack = zF - p.depth + 0.12;
      const lw = p.openW * 0.92;
      if (mos) {
        picture(d, mos, [p.cx - lw * 0.5, p.spring - 0.5, zBack], [p.cx + lw * 0.5, p.spring - 0.5, zBack],
          [p.cx + lw * 0.5, p.apex - 0.15, zBack], [p.cx - lw * 0.5, p.apex - 0.15, zBack], { emissive: 0.28 });
      } else {
        d.style(GOLD);
        d.box(p.cx, p.spring - 0.3, zBack, lw, p.apex - p.spring, 0.12);
      }

      // Recessed bronze entrance portal door beneath each mosaic lunette
      d.style(BRONZE);
      d.box(p.cx, 0.6, zBack - 0.04, p.openW * 0.56, p.spring - 1.1, 0.12);
      d.style(GOLD);
      d.box(p.cx, 0.6 + (p.spring - 1.1) * 0.5, zBack + 0.04, p.openW * 0.58, 0.16, 0.08);
      d.box(p.cx, 0.6, zBack + 0.04, 0.16, p.spring - 1.1, 0.08);

      // Paired clustered porphyry & green/white marble columns in two stacked tiers on both jambs
      for (const s of [-1, 1]) {
        const jx = p.cx + s * (p.openW * 0.5 + 0.32);
        for (let row = 0; row < 2; row++) {
          const cz = zF - 0.35 - row * 0.85;
          d.style(row === 0 ? PORPHYRY : VERDE_MARBLE);
          d.cylinder(jx, 0.6, cz, 0.24, 0.21, 2.25, 8, false);
          d.style(MARBLE_POL);
          d.cylinder(jx, 3.0, cz, 0.22, 0.19, 2.15, 8, false);
          d.style(GOLD);
          d.box(jx, 2.82, cz, 0.58, 0.24, 0.58);
          d.box(jx, 5.12, cz, 0.60, 0.28, 0.60);
        }
      }
    }

    // ---- UPPER GALLERY TERRACE & 4 GILDED BRONZE HORSES (y = 11.2 .. 13.0) ----
    g.style(MARBLE_POL);
    g.box(0, 11.1, zF - 0.6, W + 1.2, 0.55, 3.6);
    // White marble gallery balustrade along the full 48 m facade
    d.style(MARBLE_POL);
    d.box(0, 12.65, zF + 0.95, W + 0.6, 0.18, 0.32);
    for (let ux = -hW + 0.8; ux <= hW - 0.8; ux += 1.05) {
      d.cylinder(ux, 11.65, zF + 0.95, 0.09, 0.075, 1.0, 6, false);
    }
    // The 4 Gilded Bronze Horses (Cavalli di San Marco) above the central portal!
    for (const hx of [-2.45, -0.82, 0.82, 2.45]) {
      gildedHorse(d, hx, 11.65, zF + 0.1, 0.92);
    }

    // ---- UPPER FACADE (y = 11.6 .. 20.6): 5 Gothic Ogee Gable Pinnacles (Cuspidi) ----
    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      const isCenter = i === 2;
      const topH = isCenter ? 22.4 : 19.6;
      const springU = isCenter ? 15.8 : 14.8;
      const apexU = isCenter ? 20.4 : 17.8;

      archBay(g, {
        x0: p.cx - p.w * 0.5, x1: p.cx + p.w * 0.5, y0: 11.65, y1: topH, z: zF - 1.6,
        W: p.openW * 0.88, base: 11.8, spring: springU, apex: apexU, depth: 1.5,
        wall: MARBLE, reveal: MARBLE_POL, back: isCenter ? S([0.09, 0.16, 0.36], M.MOSAIC, 0, 0.18) : MARBLE_SHADE,
        trim: GOLD, trimR: 0.14, n: 9,
      });

      // Upper golden mosaic lunettes
      if (mos) {
        const uw = p.openW * 0.80;
        const zM = zF - 2.98;
        picture(d, mos, [p.cx - uw * 0.5, springU - 0.6, zM], [p.cx + uw * 0.5, springU - 0.6, zM],
          [p.cx + uw * 0.5, apexU - 0.25, zM], [p.cx - uw * 0.5, apexU - 0.25, zM], { emissive: 0.32 });
      }

      // Soaring Gothic ogee gable pinnacle (cuspide) crowning every upper arch!
      const cBase = apexU - 0.4, cPeak = isCenter ? 26.8 : 23.0;
      const cw = p.openW * 0.54;
      const oPts = ogeeArchPts(p.cx, cw * 2, cBase, cPeak, 7).map(([ux, uy]) => [ux, uy, zF - 1.48]);
      g.style(MARBLE_POL);
      g.tube(oPts, 0.26, 6, { caps: false });
      // Crockets (carved marble flames) stepping up each ogee slope
      d.style(MARBLE_POL);
      for (let k = 1; k < oPts.length - 1; k += 2) {
        d.sphere(oPts[k][0], oPts[k][1] + 0.38, zF - 1.48, 0.22, 0.38, 0.22, 6, 4);
      }
      // Golden finial / saint statue crowning every gable peak
      d.style(GOLD);
      d.cylinder(p.cx, cPeak, zF - 1.48, 0.22, 0.14, isCenter ? 2.6 : 1.7, 7, true);
      d.sphere(p.cx, cPeak + (isCenter ? 2.8 : 1.85), zF - 1.48, 0.30, 0.34, 0.30, 7, 5);
    }

    // 6 tall Gothic marble spire tabernacles (edicole) rising between the 5 gables
    for (const ex of [-22.4, -14.3, -5.8, 5.8, 14.3, 22.4]) {
      g.style(MARBLE_POL);
      g.box(ex, 11.65, zF - 1.55, 1.35, 9.6, 1.35);
      g.lathe(ex, 21.25, zF - 1.55, [[0.82, 0], [0.58, 1.8], [0.10, 4.6]], 6, { smooth: false });
      d.style(GOLD);
      d.sphere(ex, 26.0, zF - 1.55, 0.22, 0.28, 0.22, 6, 4);
    }

    // Subtle inscribed SAN MARCO plaque on the gallery lintel
    if (piazzaSign) {
      signBoard(d, piazzaSign, 0, 11.2, zF + 0.45, 5.8, 1.05, { back: C.darkWood });
    }

    // ---- 5 HIGH-DRUMMED BYZANTINE LEAD-CLAD ONION DOMES (Greek Cross Layout) ----
    byzantineDome(g, d, 0, 18.2, -2.5, 8.2, 11.8, { drumH: 5.2, windows: 18, ribs: 16, seg: 32 });
    byzantineDome(g, d, -14.8, 18.2, -2.5, 6.2, 9.0, { drumH: 4.2, windows: 14, ribs: 14, seg: 26 });
    byzantineDome(g, d, 14.8, 18.2, -2.5, 6.2, 9.0, { drumH: 4.2, windows: 14, ribs: 14, seg: 26 });
    byzantineDome(g, d, 0, 18.2, 8.8, 6.2, 9.0, { drumH: 4.2, windows: 14, ribs: 14, seg: 26 });
    byzantineDome(g, d, 0, 18.2, -13.6, 6.2, 9.0, { drumH: 4.2, windows: 14, ribs: 14, seg: 26 });
  }));

  // Warm uplights washing the gilded Byzantine mosaics & horses
  ctx.lamp(bx - 21, by + 6.5, bz, [1.0, 0.78, 0.38], 22, 1.05);
  ctx.lamp(bx - 21, by + 6.5, bz - 14, [1.0, 0.76, 0.36], 16, 0.8);
  ctx.lamp(bx - 21, by + 6.5, bz + 14, [1.0, 0.76, 0.36], 16, 0.8);
}

function buildDogesPalace(ctx) {
  // Palazzo Ducale flanking the Piazzetta (-x) & Molo waterfront (+z) right beside San Marco
  const px = 1752, pz = 44;
  const py = Math.max(SEA + 1.95, ctx.h(px, pz));
  const g = ctx.geo(px, pz), d = ctx.detail(px, pz);
  const W = 44, D = 44, hW = W * 0.5, hD = D * 0.5;
  ctx.block(px, pz, hW + 0.5, hD + 0.5, 0, py + 24);

  const diamond = ctx.world.atlas.dogeDiamond;
  const mos = ctx.world.atlas.sanMarcoMosaic;

  // Build one full 44 m Venetian Gothic facade (local +z facing outward)
  const buildPalaceFace = (len, hasBalcony, hasArcade) => {
    const hL = len * 0.5;
    const h1 = 5.4, h2 = 10.6, hTop = 21.6;

    if (hasArcade) {
      // Deep shadowed vaulted inner arcade wall
      g.style(MARBLE_SHADE);
      g.quad([-hL, 0, -2.6], [hL, 0, -2.6], [hL, h2, -2.6], [-hL, h2, -2.6]);
      g.style(SHADOW);
      for (let k = -4; k <= 4; k++) {
        g.box(k * 4.4, 0.2, -2.55, 2.2, 3.8, 0.1);
        g.box(k * 4.4, h1 + 0.2, -2.55, 1.8, 3.6, 0.1);
      }
      // Tier 1: 11-bay ground-floor Gothic pointed arcade on sturdy Istrian stone columns
      const n1 = 11, bw1 = len / n1;
      for (let i = 0; i < n1; i++) {
        const x0 = -hL + i * bw1, x1 = x0 + bw1, cx = (x0 + x1) * 0.5;
        archBay(g, {
          x0, x1, y0: 0, y1: h1, z: 0, W: bw1 - 0.72, base: 0, spring: 3.1, apex: 4.85,
          depth: 0.75, wall: ISTRIA, reveal: MARBLE_SHADE, back: null, trim: MARBLE_POL, trimR: 0.08, ogee: true, n: 6,
        });
        // Thick Istrian column with foliate capital at pier
        d.style(MARBLE_POL);
        d.cylinder(x0, 0, -0.35, 0.34, 0.30, 2.9, 8, false);
        d.box(x0, 2.85, -0.35, 0.84, 0.42, 0.84);
      }
      d.style(MARBLE_POL);
      d.cylinder(hL, 0, -0.35, 0.36, 0.32, 2.9, 8, false);

      // Continuous stringcourse cornice between Tier 1 & Tier 2
      g.style(MARBLE_POL);
      g.box(0, h1 - 0.15, -0.3, len + 0.4, 0.42, 1.15);

      // Tier 2: 22-bay slender Venetian Gothic colonnade + pierced quatrefoil medallions!
      const n2 = 22, bw2 = len / n2;
      for (let i = 0; i < n2; i++) {
        const x0 = -hL + i * bw2, x1 = x0 + bw2, cx = (x0 + x1) * 0.5;
        archBay(g, {
          x0, x1, y0: h1 + 0.25, y1: h2, z: 0, W: bw2 - 0.36, base: h1 + 1.15,
          spring: h1 + 3.05, apex: h1 + 4.15, depth: 0.55,
          wall: ISTRIA, reveal: MARBLE_SHADE, back: null, trim: MARBLE_POL, trimR: 0.055, ogee: true, n: 5,
        });
        // Slender Gothic column & balustrade
        d.style(MARBLE_POL);
        d.cylinder(x0, h1 + 1.1, -0.22, 0.14, 0.12, 1.95, 7, false);
        d.box(cx, h1 + 1.05, -0.18, bw2, 0.14, 0.24);
        for (const bu of [-0.45, 0, 0.45]) d.cylinder(cx + bu, h1 + 0.25, -0.18, 0.05, 0.045, 0.82, 5, false);
        // Pierced quatrefoil medallion nestled above each pair of arches!
        quatrefoil(d, x0 + bw2 * 0.5, h2 - 0.62, 0.03, 0.44);
      }
      g.style(MARBLE_POL);
      g.box(0, h2 - 0.1, -0.25, len + 0.5, 0.48, 1.15);
    } else {
      // East & North canal/courtyard solid rusticated Istrian stone lower storeys
      g.style(ISTRIA);
      g.quad([-hL, 0, 0], [hL, 0, 0], [hL, h2, 0], [-hL, h2, 0]);
      g.style(MARBLE_POL);
      g.box(0, h1 - 0.1, 0.06, len + 0.2, 0.35, 0.24);
      g.box(0, h2 - 0.1, 0.06, len + 0.2, 0.42, 0.28);
      for (let k = -4; k <= 4; k++) {
        windowAt(d, k * 4.4, 7.8, 0.04, 1.5, 2.4, { frame: C.white, lit: k % 2 === 0 ? 0.35 : 0 });
      }
    }

    // ---- UPPER PINK-AND-WHITE VERONA MARBLE DIAMOND FACADE (y = 10.6 .. 21.6) ----
    if (diamond) {
      // Tile cleanly in 4 square panels (11 m × 11 m each) so Verona diamond lozenges never stretch!
      const panels = 4, pw = len / panels;
      for (let i = 0; i < panels; i++) {
        const ax = -hL + i * pw, bx = ax + pw;
        picture(g, diamond, [ax, h2 + 0.2, 0.02], [bx, h2 + 0.2, 0.02], [bx, hTop, 0.02], [ax, hTop, 0.02]);
      }
    } else {
      g.style(S([0.85, 0.68, 0.62], M.MARBLE));
      g.quad([-hL, h2 + 0.2, 0.02], [hL, h2 + 0.2, 0.02], [hL, hTop, 0.02], [-hL, hTop, 0.02]);
    }

    // White Istrian stone corner quoins & upper frieze cornice
    g.style(MARBLE_POL);
    for (const sx of [-hL, hL]) g.box(sx, 0, 0.05, 0.95, hTop + 0.3, 0.95);
    g.box(0, hTop, -0.1, len + 0.7, 0.55, 0.9);

    // Grand Gothic pointed tracery windows across the Sala del Maggior Consiglio
    const winXs = [-16.5, -11.0, -5.5, 0, 5.5, 11.0, 16.5];
    for (const wx of winXs) {
      if (hasBalcony && wx === 0) continue;
      // Dark pointed Gothic window framed in white Istrian tracery
      archBay(d, {
        x0: wx - 1.65, x1: wx + 1.65, y0: h2 + 2.2, y1: hTop - 1.6, z: 0.18,
        W: 2.35, base: h2 + 2.5, spring: h2 + 6.4, apex: h2 + 8.1, depth: 0.28,
        wall: MARBLE_POL, reveal: MARBLE_SHADE, back: WARM_GLOW, trim: MARBLE_POL, trimR: 0.09, ogee: true, n: 6,
      });
      // Vertical gothic mullion & quatrefoil tracery bar
      d.style(MARBLE_POL);
      d.cylinder(wx, h2 + 2.5, 0.1, 0.09, 0.08, 4.1, 6, false);
      d.box(wx, h2 + 2.35, 0.26, 2.9, 0.28, 0.45);
    }

    // Central sculpted Istrian-marble Ducal Ceremonial Balcony (Balcone Ducale)
    if (hasBalcony) {
      g.style(MARBLE_POL);
      g.box(0, h2 + 1.4, 0.85, 5.8, 0.45, 1.85);
      // Corbel brackets supporting balcony
      for (const cx of [-2.2, -0.75, 0.75, 2.2]) g.box(cx, h2 + 0.55, 0.55, 0.38, 0.9, 1.15);
      // Ornate balustrade & tall central pointed Gothic window
      d.style(MARBLE_POL);
      d.box(0, h2 + 2.7, 1.62, 5.7, 0.18, 0.25);
      for (let bx = -2.5; bx <= 2.51; bx += 0.5) d.cylinder(bx, h2 + 1.85, 1.62, 0.075, 0.065, 0.88, 6, false);
      archBay(g, {
        x0: -2.4, x1: 2.4, y0: h2 + 1.85, y1: hTop + 1.8, z: 0.35,
        W: 3.1, base: h2 + 1.85, spring: h2 + 7.2, apex: h2 + 9.2, depth: 0.55,
        wall: MARBLE_POL, reveal: MARBLE_SHADE, back: WARM_GLOW, trim: GOLD, trimR: 0.11, ogee: true, n: 7,
      });
      // Twin Gothic marble pinnacles & Winged Lion niche crowning the balcony above the roofline!
      for (const sx of [-2.35, 2.35]) {
        g.style(MARBLE_POL);
        g.box(sx, h2 + 1.85, 0.55, 0.55, 11.2, 0.55);
        g.lathe(sx, hTop + 2.2, 0.55, [[0.38, 0], [0.06, 2.4]], 6, { smooth: false });
      }
      g.style(MARBLE_POL);
      g.box(0, hTop + 0.4, 0.35, 4.4, 2.8, 0.75);
      g.lathe(0, hTop + 3.2, 0.35, [[1.4, 0], [0.12, 2.6]], 4, { smooth: false });
      if (mos) {
        picture(d, mos, [-1.4, hTop + 0.7, 0.76], [1.4, hTop + 0.7, 0.76], [1.4, hTop + 2.8, 0.76], [-1.4, hTop + 2.8, 0.76], { emissive: 0.22 });
      }
    }

    // Delicate lacy white Istrian-marble roofline battlements (merli)
    crenelMerlons(d, [-hL + 0.4, 0.05], [hL - 0.4, 0.05], hTop + 0.52, MARBLE_POL, { step: 0.98, h: 1.15, w: 0.54, t: 0.22 });
  };

  g.at(px, py, pz, 0, () => d.at(px, py, pz, 0, () => {
    // Solid sunken foundation slab
    g.style(ISTRIA);
    g.box(0, -3.5, 0, W + 0.6, 3.6, D + 0.6);

    // 4 Facades: +z (Molo waterfront), -x (Piazzetta), +x (Rio di Palazzo), -z (Basilica side)
    g.at(0, 0, hD, 0, () => d.at(0, 0, hD, 0, () => buildPalaceFace(W, true, true)));
    g.at(-hW, 0, 0, -Math.PI * 0.5, () => d.at(-hW, 0, 0, -Math.PI * 0.5, () => buildPalaceFace(D, true, true)));
    g.at(hW, 0, 0, Math.PI * 0.5, () => d.at(hW, 0, 0, Math.PI * 0.5, () => buildPalaceFace(D, false, false)));
    g.at(0, 0, -hD, Math.PI, () => d.at(0, 0, -hD, Math.PI, () => buildPalaceFace(W, false, false)));

    // Low pitched lead roof with courtyard lightwell
    g.style(LEAD_DOME);
    g.box(0, 21.5, 0, W - 0.4, 0.6, D - 0.4);
    hipRoof(g, W - 1.2, D - 1.2, 22.0, 2.4, 0.2, LEAD_DOME, { ridgeFrac: 0.55 });
  }));

  // Porta della Carta ornate Gothic gateway linking Basilica (z=16) and Doge's Palace (z=22)
  g.at(1736, py, 19, -Math.PI * 0.5, () => {
    archBay(g, {
      x0: -3.2, x1: 3.2, y0: 0, y1: 12.5, z: 0, W: 3.4, base: 0, spring: 4.8, apex: 7.4, depth: 1.8,
      wall: MARBLE_POL, reveal: PORPHYRY, back: SHADOW, trim: GOLD, trimR: 0.1, ogee: true, n: 7,
    });
    g.style(MARBLE_POL);
    for (const sx of [-2.9, 2.9]) g.lathe(sx, 12.5, 0, [[0.42, 0], [0.06, 2.8]], 6, { smooth: false });
  });

  // ---- Bridge of Sighs (Ponte dei Sospiri) spanning Rio di Palazzo (x = 1774..1788, z = 44) ----
  const bsX = 1781, bsZ = 44, bsY = py + 6.4;
  const bg = ctx.geo(bsX, bsZ), bd = ctx.detail(bsX, bsZ);
  bg.at(bsX, bsY, bsZ, 0, () => bd.at(bsX, bsY, bsZ, 0, () => {
    const span = 14.6, bw = 3.4;
    // Curved white Istrian marble baroque underside arch & enclosed gallery
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const u0 = -1 + (2 * i) / segs, u1 = -1 + (2 * (i + 1)) / segs;
      const x0 = u0 * span * 0.5, x1 = u1 * span * 0.5;
      const xm = (x0 + x1) * 0.5, sl = span / segs + 0.16;
      const archY = (1 - (u0 + u1) * (u0 + u1) * 0.25) * 2.1;
      // Lower stone arch ring
      bg.style(MARBLE_POL);
      bg.box(xm, archY - 0.55, 0, sl, 0.72, bw + 0.2);
      // Enclosed white marble side walls
      bg.style(MARBLE);
      bg.box(xm, archY + 0.15, 0, sl, 3.4, bw);
      // Curved barrel roof
      bg.style(LEAD_DOME);
      bg.box(xm, archY + 3.55, 0, sl, 0.45, bw + 0.3);
    }
    // Carved stone-latticed rectangular windows & baroque pediment on both canal faces!
    for (const s of [-1, 1]) {
      bd.style(SHADOW);
      for (const wx of [-2.4, 2.4]) bd.box(wx, 2.5, s * (bw * 0.5 + 0.04), 1.45, 1.85, 0.08);
      bd.style(MARBLE_POL);
      for (const wx of [-2.4, 2.4]) {
        // Stone lattice bars across each window
        bd.box(wx, 2.5, s * (bw * 0.5 + 0.09), 0.14, 1.9, 0.08);
        bd.box(wx, 3.4, s * (bw * 0.5 + 0.09), 1.55, 0.14, 0.08);
        bd.box(wx, 4.4, s * (bw * 0.5 + 0.11), 1.85, 0.22, 0.18);
      }
      // Central baroque crest & pilasters
      bd.box(0, 2.0, s * (bw * 0.5 + 0.10), 0.65, 3.4, 0.22);
      bd.sphere(0, 5.95, s * (bw * 0.5 + 0.12), 0.45, 0.52, 0.22, 7, 5);
    }
  }));

  // Prigioni Nuove (Istrian-stone Renaissance building receiving the Bridge of Sighs on the east bank)
  const prX = 1796, prZ = 44;
  const prY = Math.max(SEA + 1.95, ctx.h(prX, prZ));
  const pg = ctx.geo(prX, prZ), pd = ctx.detail(prX, prZ);
  ctx.block(prX, prZ, 8.2, 18.2, 0, prY + 17);
  pg.at(prX, prY, prZ, 0, () => pd.at(prX, prY, prZ, 0, () => {
    walls(pg, 15.6, 15.2, 35.5, ISTRIA, { plinth: [0.62, 0.60, 0.54] });
    hipRoof(pg, 16.0, 35.9, 15.2, 2.4, 0.45, TERRACOTTA, { ridgeFrac: 0.5 });
    pg.style(MARBLE_POL);
    pg.box(0, 5.0, 0, 16.0, 0.35, 36.0);
    pg.box(0, 10.2, 0, 16.0, 0.35, 36.0);
    windowGrid(pd, 15.6, 35.5, 0.6, 3, 4.6, { frame: C.white, lit: 0.18 }, {
      r: ctx.rng, sides: 'FBLR', spacing: 3.4, size: [1.15, 1.95], litChance: 0.25,
    });
  }));

  // Warm palace arcade glow lamps
  ctx.lamp(px - 24, py + 4.0, pz, [1.0, 0.72, 0.34], 20, 0.9);
  ctx.lamp(px, py + 4.0, pz + 24, [1.0, 0.72, 0.34], 20, 0.9);
}

function buildProcuratieAndPiazzetta(ctx) {
  const r = ctx.rng;
  const y0 = Math.max(SEA + 1.95, ctx.h(SAN_MARCO.x, SAN_MARCO.z));

  // Helper: 3-storey Istrian-stone rhythmic Venetian Procuratie wing facing local +z
  const procuratieWing = (cx, cz, yaw, len, depth, { isFlorian = false, isWest = false } = {}) => {
    const g = ctx.geo(cx, cz), d = ctx.detail(cx, cz);
    const h1 = 4.6, h2 = 9.0, h3 = 13.4;
    ctx.block(cx, cz, len * 0.5, depth * 0.5, yaw, y0 + h3 + 3.5);
    g.at(cx, y0, cz, yaw, () => d.at(cx, y0, cz, yaw, () => {
      const hL = len * 0.5, hD = depth * 0.5;
      // Main Istrian stone building mass behind ground arcade
      g.style(ISTRIA);
      g.box(0, -1.5, -1.2, len, h3 + 1.5, depth - 2.4);
      // Ground-floor continuous open colonnade arches facing Piazza (+z)
      const nBays = Math.max(6, Math.round(len / 4.2));
      const bw = len / nBays;
      for (let i = 0; i < nBays; i++) {
        const x0 = -hL + i * bw, x1 = x0 + bw, bx = (x0 + x1) * 0.5;
        archBay(g, {
          x0, x1, y0: 0, y1: h1, z: hD, W: bw - 1.15, base: 0, spring: 2.8, apex: 4.05,
          depth: 2.3, wall: ISTRIA, reveal: MARBLE_SHADE, back: isFlorian ? WARM_GLOW : SHADOW,
          trim: MARBLE_POL, trimR: 0.07, n: 6,
        });
        // Two rhythmic arched upper storeys with paired stone pilasters
        for (const [fy, fh] of [[h1, 4.4], [h2, 4.4]]) {
          archBay(d, {
            x0, x1, y0: fy, y1: fy + fh, z: hD, W: bw * 0.52, base: fy + 0.65,
            spring: fy + 2.6, apex: fy + 3.5, depth: 0.35,
            wall: ISTRIA, reveal: MARBLE_SHADE, back: r.chance(0.45) ? WARM_GLOW : SHADOW,
            trim: MARBLE_POL, trimR: 0.055, n: 5,
          });
          d.style(MARBLE_POL);
          d.box(x0, fy, hD + 0.08, 0.34, fh, 0.22);
        }
        // Caffè Florian striped cream-and-gold awnings along south Procuratie arcade
        if (isFlorian && i >= 3 && i <= nBays - 3 && i % 2 === 0) {
          awning(d, bx, 3.6, hD + 0.05, bw * 1.65, 2.3, 0.55, S([0.84, 0.78, 0.62], M.STRIPES), { poles: true });
        }
      }
      // Horizontal cornice stringcourses & rooftop balustrade
      g.style(MARBLE_POL);
      g.box(0, h1 - 0.1, hD - 0.2, len + 0.3, 0.38, 0.85);
      g.box(0, h2 - 0.1, hD - 0.2, len + 0.3, 0.34, 0.75);
      g.box(0, h3, 0, len + 0.5, 0.45, depth + 0.5);
      hipRoof(g, len - 0.4, depth - 0.6, h3 + 0.42, 2.2, 0.25, TERRACOTTA, { ridgeFrac: 0.62 });

      // Classical parapet balustrade along Piazza face
      d.style(MARBLE_POL);
      d.box(0, h3 + 1.35, hD - 0.05, len, 0.16, 0.28);
      for (let ux = -hL + 1.0; ux <= hL - 1.0; ux += 1.4) d.cylinder(ux, h3 + 0.45, hD - 0.05, 0.08, 0.07, 0.9, 5, false);

      // West Wing (Ala Napoleonica) central classical pediment
      if (isWest) {
        g.style(MARBLE_POL);
        g.box(0, h3 + 0.45, hD - 0.3, 18.0, 2.6, 1.4);
        gableRoof(g, 18.4, 2.2, h3 + 3.0, 2.6, 0.2, MARBLE_POL, { gable: MARBLE_POL });
      }
      // Caffè Florian signboards
      if (isFlorian && ctx.world.atlas.itCaffe) {
        for (const sx of [-16, 0, 16]) {
          signBoard(d, ctx.world.atlas.itCaffe, sx, 4.35, hD + 0.14, 5.2, 0.96, { back: C.darkWood, emissive: 0.12 });
        }
      }
    }));
  };

  // North Wing: Procuratie Vecchie (faces +z into Piazza)
  procuratieWing(1669, -34, 0, 110, 16);
  // West Wing: Ala Napoleonica (faces +x toward Basilica)
  procuratieWing(1606, 5, Math.PI * 0.5, 94, 16, { isWest: true });
  // South Wing: Procuratie Nuove + Caffè Florian (faces -z into Piazza)
  procuratieWing(1654, 54, Math.PI, 80, 16, { isFlorian: true });

  // Caffè Florian outdoor orchestra bandstand, marble tables & striped umbrellas
  const fx = 1660, fz = 38;
  const fd = ctx.detail(fx, fz), fm = ctx.micro(fx, fz);
  fd.at(fx, y0, fz, 0, () => {
    // Raised orchestra platform
    fd.style(S(C.darkWood, M.WOOD));
    fd.box(0, 0, 4.0, 7.2, 0.42, 4.4);
    fd.style(GOLD);
    for (const [px2, pz2] of [[-3.3, 2.0], [3.3, 2.0], [-3.3, 6.0], [3.3, 6.0]]) {
      fd.cylinder(px2, 0.42, pz2, 0.06, 0.05, 1.0, 6, false);
    }
  });
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 7; col++) {
      const ux = 1626 + col * 9.5, uz = 31 + row * 9.5;
      if (Math.hypot(ux - fx, uz - (fz + 4)) < 5.0) continue;
      const m = ctx.micro(ux, uz);
      m.at(ux, y0, uz, 0, () => {
        umbrella(m, row === 0 ? [0.88, 0.82, 0.68] : [0.68, 0.14, 0.12], { r: 1.55, h: 2.45, stripes: true });
        table(m, 0.48, 0.74, S(C.white, M.MARBLE, 0.2));
        for (const a of [0.3, 1.87, 3.44, 5.01]) m.at(Math.cos(a) * 0.88, 0, Math.sin(a) * 0.88, a, () => chair(m, S(C.darkWood, M.WOOD)));
      });
    }
  }
  ctx.lamp(1660, y0 + 5.5, 42, [1.0, 0.74, 0.36], 22, 0.9);

  // ---- Twin Piazzetta Waterfront Granite Columns (St. Mark's Lion & St. Theodore) ----
  const cols = [
    { x: 1706, z: 86, stone: GRANITE_GREY, lion: false },
    { x: 1722, z: 86, stone: GRANITE_ROSE, lion: true },
  ];
  for (const col of cols) {
    const cg = ctx.geo(col.x, col.z), cd = ctx.detail(col.x, col.z);
    ctx.cyl(col.x, col.z, 2.6, y0 + 18);
    cg.at(col.x, y0, col.z, 0, () => cd.at(col.x, y0, col.z, 0, () => {
      // Octagonal stepped Istrian marble base
      cg.style(MARBLE);
      cg.cylinder(0, -0.4, 0, 2.55, 2.55, 0.8, 8, true);
      cg.cylinder(0, 0.4, 0, 2.05, 2.05, 0.65, 8, true);
      cg.cylinder(0, 1.05, 0, 1.55, 1.55, 0.65, 8, true);
      cg.box(0, 1.7, 0, 1.85, 0.85, 1.85);
      // Monolithic Egyptian granite shaft (12.4 m)
      cg.style(col.stone);
      cg.cylinder(0, 2.55, 0, 0.74, 0.64, 12.4, 16, true);
      // Carved Venetian Byzantine capital + abacus
      cg.style(MARBLE_POL);
      cg.lathe(0, 14.95, 0, [[0.66, 0], [0.96, 0.65], [1.18, 1.25], [1.22, 1.48]], 12);
      cg.box(0, 16.4, 0, 2.35, 0.38, 2.35);

      if (col.lion) {
        wingedLion(cd, 0, 16.78, 0, 1.35, GOLD);
      } else {
        // St. Theodore & the Crocodile-Dragon statue in pale Istrian marble
        cd.style(MARBLE_POL);
        cd.sphere(0, 17.0, 0, 0.62, 0.25, 0.85, 8, 5); // dragon base
        cd.cylinder(0, 17.2, 0, 0.28, 0.24, 1.65, 8, true); // robed figure
        cd.sphere(0, 19.05, 0, 0.24, 0.28, 0.24, 7, 5);
        cd.style(GOLD);
        cd.cylinder(0.38, 17.1, 0.1, 0.04, 0.03, 2.5, 5, false); // spear
        cd.sphere(0, 19.35, -0.04, 0.30, 0.30, 0.05, 8, 4); // halo
      }
    }));
  }

  // ---- Riva degli Schiavoni Waterfront Promenade Quay, Lamps & Ponte della Paglia ----
  // Crisp white Istrian-stone waterfront quay coping & ornate Venetian globe lamps
  const rg = ctx.geo(1748, 94), rd = ctx.detail(1748, 94);
  rg.style(MARBLE_POL);
  rg.box(1736, y0 - 2.4, 95.5, 82, 2.65, 2.2); // Molo waterfront quay wall (x=1695..1777)
  rg.box(1798, y0 - 2.4, 95.5, 24, 2.65, 2.2); // Continuation east of Rio di Palazzo
  for (let lx = 1698; lx <= 1806; lx += 13.5) {
    if (Math.abs(lx - 1781) < 6.5) continue;
    rd.at(lx, y0 + 0.25, 94.0, Math.PI, () => lampPost(rd, { h: 4.4, arm: 0.6, glow: 0.85, color: IRON }));
    // Striped red & cobalt gondola mooring posts along the Riva waterfront
    post(rd, lx + 3.0, 99.5, 3.8, 0.14, S(lx % 27 < 14 ? [0.68, 0.09, 0.09] : [0.09, 0.24, 0.56], M.STRIPES), SEA - 0.5);
  }
  // Ornate streetlamps around Piazza San Marco perimeter
  for (let lx = 1622; lx <= 1712; lx += 18) {
    const ld = ctx.detail(lx, -23);
    ld.at(lx, y0, -23, 0, () => lampPost(ld, { h: 4.2, arm: 0.5, glow: 0.8, color: IRON }));
    ld.at(lx, y0, 44, Math.PI, () => lampPost(ld, { h: 4.2, arm: 0.5, glow: 0.8, color: IRON }));
  }

  // Ponte della Paglia: arched white marble footbridge spanning Rio di Palazzo at Riva degli Schiavoni
  rioFootbridge(ctx, 1781, 82, 0, { span: 16.5, width: 6.4, marble: true });
}

function sanMarco(ctx) {
  ctx.clear(SAN_MARCO.x, SAN_MARCO.z, 130, 120, 0);
  buildCampanile(ctx);
  buildBasilicaSanMarco(ctx);
  buildDogesPalace(ctx);
  buildProcuratieAndPiazzetta(ctx);
}

// ---- Iconic Single-Span Segmental Arch Rialto Bridge ------------------------
function rialtoBridge(ctx) {
  const { x, z } = RIALTO;
  const n = GRAND_CANAL.near(x, z);
  const o = {};
  GRAND_CANAL.at(n.s, o);
  const yaw = Math.atan2(-o.tz, o.tx) + Math.PI * 0.5;
  const span = 68, width = 18.4, hW = width * 0.5;
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  ctx.block(x, z, span * 0.5 + 3, hW + 0.5, yaw, SEA + 18.5);

  const deckY = (u) => 2.15 + (1 - u * u) * 6.55; // smooth parabolic segmental profile (2.15 m at bank -> 8.70 m at crown)
  const archY = (u) => 1.05 + (1 - u * u) * 6.45; // smooth segmental marble arch soffit underside

  g.at(x, SEA, z, yaw, () => d.at(x, SEA, z, yaw, () => {
    // Solid rusticated Istrian-stone bank abutments sunk -4.5 m into both canal embankments
    g.style(ISTRIA);
    for (const s of [-1, 1]) {
      g.box(s * (span * 0.5 + 3.6), -4.5, 0, 9.6, 7.6, width + 1.8);
      g.style(MARBLE_POL);
      g.box(s * (span * 0.5 + 3.6), 3.1, 0, 10.0, 0.42, width + 2.2);
      g.style(ISTRIA);
    }

    // Smooth curved marble underside soffit & solid spandrel arch body (24 segments)
    const segs = 24;
    const soffitRings = [];
    for (let i = 0; i <= segs; i++) {
      const u = -1 + (2 * i) / segs;
      const sx = u * span * 0.5;
      const ay = archY(u);
      const dy = deckY(u);
      soffitRings.push([[sx, ay, -hW], [sx, ay, hW]]);
      if (i < segs) {
        const u2 = -1 + (2 * (i + 1)) / segs;
        const sx2 = u2 * span * 0.5;
        const ay2 = archY(u2), dy2 = deckY(u2);
        // Smooth stone deck top & side spandrel faces
        g.style(MARBLE);
        g.quad([sx, dy, hW], [sx2, dy2, hW], [sx2, dy2, -hW], [sx, dy, -hW]);
        g.quad([sx, ay, hW], [sx2, ay2, hW], [sx2, dy2, hW], [sx, dy, hW]);
        g.quad([sx2, ay2, -hW], [sx, ay, -hW], [sx, dy, -hW], [sx2, dy2, -hW]);
        // Curved underside marble soffit
        g.style(MARBLE_SHADE);
        g.quad([sx2, ay2, hW], [sx, ay, hW], [sx, ay, -hW], [sx2, ay2, -hW]);
      }
    }

    // Carved Istrian marble arch ring moulding & central keystone on both canal faces
    const archCurve = [];
    for (let i = 0; i <= segs; i++) {
      const u = -1 + (2 * i) / segs;
      archCurve.push([u * span * 0.5, archY(u) + 0.18, 0]);
    }
    for (const s of [-1, 1]) {
      d.style(MARBLE_POL);
      d.tube(archCurve.map(([ax, ay]) => [ax, ay, s * (hW + 0.14)]), 0.32, 6, { caps: false });
      d.box(0, archY(0) - 0.1, s * (hW + 0.24), 1.35, 1.55, 0.45); // central keystone relief
    }

    // ---- 6 Vaulted Renaissance Shop Arches Stepping Symmetrically Up Each Side ----
    const shopCount = 6;
    const rampStart = 5.8, rampEnd = span * 0.5 - 1.0;
    const shopStep = (rampEnd - rampStart) / shopCount;
    for (const sideX of [-1, 1]) {
      // Continuous sloped terracotta tile roof planes over each side's 6 shop arcades
      const uIn = (sideX * rampStart) / (span * 0.5);
      const uOut = (sideX * rampEnd) / (span * 0.5);
      const yIn = deckY(uIn) + 4.35, yOut = deckY(uOut) + 4.35;
      const xIn = sideX * rampStart, xOut = sideX * rampEnd;
      for (const sideZ of [-1, 1]) {
        const zInner = sideZ * 3.1, zOuter = sideZ * 7.1, zMid = sideZ * 5.1;
        // Pitched terracotta roof ridge running down each stepped shop gallery (auto-oriented upward)
        g.style(TERRACOTTA);
        const a0 = [xIn, yIn, zInner], b0 = [xOut, yOut, zInner], c0 = [xOut, yOut + 1.45, zMid], d0 = [xIn, yIn + 1.45, zMid];
        const a1 = [xIn, yIn, zOuter], b1 = [xOut, yOut, zOuter];
        upQuad(g, a0, b0, c0, d0);
        upQuad(g, a1, b1, c0, d0);
        // End-wall gable cap at bank end of gallery
        g.style(MARBLE_POL);
        g.card([xOut, yOut, zInner], [xOut, yOut, zOuter], [xOut, yOut + 1.45, zMid], [xOut, yOut + 1.45, zMid]);
      }

      // Build the 6 vaulted Renaissance shop arches along this ramp
      for (let i = 0; i < shopCount; i++) {
        const xm = sideX * (rampStart + (i + 0.5) * shopStep);
        const u = xm / (span * 0.5);
        const ym = deckY(u);
        for (const sideZ of [-1, 1]) {
          // Outer & inner arched shop gallery faces
          g.at(xm, ym, sideZ * 5.1, sideZ > 0 ? 0 : Math.PI, () => {
            archBay(g, {
              x0: -shopStep * 0.5, x1: shopStep * 0.5, y0: -0.3, y1: 4.35, z: 1.75,
              W: shopStep - 1.05, base: 0, spring: 2.35, apex: 3.65, depth: 0.65,
              wall: MARBLE, reveal: MARBLE_SHADE, back: WARM_GLOW, trim: MARBLE_POL, trimR: 0.08, n: 6,
            });
            // Inner central-avenue arcade facing the middle stairs
            g.at(0, 0, 0, Math.PI, () => {
              archBay(g, {
                x0: -shopStep * 0.5, x1: shopStep * 0.5, y0: -0.3, y1: 4.35, z: 1.75,
                W: shopStep - 1.05, base: 0, spring: 2.35, apex: 3.65, depth: 0.65,
                wall: MARBLE, reveal: MARBLE_SHADE, back: null, trim: MARBLE_POL, trimR: 0.08, n: 6,
              });
            });
            // Cornice eaves
            g.style(MARBLE_POL);
            g.box(0, 4.15, 0, shopStep + 0.08, 0.35, 3.85);
          });
        }
      }
    }

    // ---- Central Tall Classical Triumphal Portico Arch at the Apex ----
    const apexY = deckY(0);
    g.at(0, apexY, 0, 0, () => d.at(0, apexY, 0, 0, () => {
      const pw = 11.6;
      for (const s of [-1, 1]) {
        // Tall outer triumphal arches on both canal faces (+z & -z)
        g.at(0, 0, s * hW, s > 0 ? 0 : Math.PI, () => d.at(0, 0, s * hW, s > 0 ? 0 : Math.PI, () => {
          archBay(g, {
            x0: -pw * 0.5, x1: pw * 0.5, y0: -0.4, y1: 7.4, z: 0,
            W: 6.4, base: 0, spring: 3.8, apex: 6.4, depth: 1.8,
            wall: MARBLE, reveal: MARBLE_POL, back: null, trim: MARBLE_POL, trimR: 0.14, n: 10,
          });
          // Paired Tuscan columns framing the triumphal arch
          d.style(MARBLE_POL);
          for (const cx of [-4.6, -3.7, 3.7, 4.6]) d.cylinder(cx, 0, 0.25, 0.24, 0.21, 6.4, 8, false);
          // Classical triangular Istrian marble pediment
          g.style(MARBLE_POL);
          g.box(0, 7.2, -0.3, pw + 0.8, 0.55, 1.8);
          g.triangle([-pw * 0.5 - 0.3, 7.75, 0.25], [pw * 0.5 + 0.3, 7.75, 0.25], [0, 10.35, 0.25]);
        }));
      }
      // Solid piers supporting central pavilion roof
      g.style(MARBLE);
      for (const sx of [-4.6, 4.6]) for (const sz of [-5.2, 5.2]) g.box(sx, -0.3, sz, 2.2, 7.5, 3.6);
      // Central pitched terracotta gable roof crowning the triumphal portico
      gableRoof(g, pw + 0.6, width + 1.0, 7.6, 2.8, 0.4, TERRACOTTA, { gable: MARBLE_POL });
    }));

    // ---- Carved White Marble Balustrades Along Both Outer Edges ----
    for (const s of [-1, 1]) {
      const zBal = s * (hW - 0.25);
      const railPts = [];
      for (let i = 0; i <= 32; i++) {
        const u = -1 + (2 * i) / 32;
        const bx = u * (span * 0.5 + 1.2);
        const by = deckY(clamp(u, -1, 1));
        railPts.push([bx, by + 1.08, zBal]);
        if (Math.abs(bx) > 5.6) {
          d.style(MARBLE_POL);
          d.cylinder(bx, by, zBal, 0.09, 0.075, 1.08, 6, false);
        }
      }
      d.style(MARBLE_POL);
      d.tube(railPts, 0.14, 5, { caps: false });
    }
  }));

  ctx.lamp(x, SEA + 13.5, z, [1.0, 0.76, 0.38], 26, 0.95);
}

// ---- Arched Stone Rio Footbridges (Ponti) -----------------------------------
function rioFootbridge(ctx, x, z, yaw, { span = 15.5, width = 4.2, marble = false } = {}) {
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  const hW = width * 0.5;
  ctx.block(x, z, span * 0.5, hW, yaw, SEA + 6.0);
  g.at(x, SEA, z, yaw, () => d.at(x, SEA, z, yaw, () => {
    const segs = 12;
    const archY = (u) => 1.45 + (1 - u * u) * 2.15;
    const deckY = (u) => 1.95 + (1 - u * u) * 2.25;
    // Masonry bank abutments
    g.style(marble ? MARBLE : ISTRIA);
    for (const s of [-1, 1]) g.box(s * (span * 0.5 + 1.0), -2.5, 0, 2.8, 4.6, width + 0.5);

    for (let i = 0; i < segs; i++) {
      const u0 = -1 + (2 * i) / segs, u1 = -1 + (2 * (i + 1)) / segs;
      const x0 = u0 * span * 0.5, x1 = u1 * span * 0.5;
      const a0 = archY(u0), a1 = archY(u1), d0 = deckY(u0), d1 = deckY(u1);
      // Stepped white marble treads
      g.style(MARBLE_POL);
      g.quad([x0, d0, hW], [x1, d1, hW], [x1, d1, -hW], [x0, d0, -hW]);
      // Brick or marble spandrel flanks
      g.style(marble ? MARBLE : BRICK_VEN);
      g.quad([x0, a0, hW], [x1, a1, hW], [x1, d1, hW], [x0, d0, hW]);
      g.quad([x1, a1, -hW], [x0, a0, -hW], [x0, d0, -hW], [x1, d1, -hW]);
      g.style(MARBLE_SHADE);
      g.quad([x1, a1, hW], [x0, a0, hW], [x0, a0, -hW], [x1, a1, -hW]);
    }

    // Carved marble balustrades or wrought-iron handrails
    for (const s of [-1, 1]) {
      const zR = s * (hW - 0.14);
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const u = -1 + (2 * i) / 14;
        const bx = u * span * 0.5, by = deckY(u);
        pts.push([bx, by + 0.96, zR]);
        d.style(marble ? MARBLE_POL : IRON);
        d.cylinder(bx, by, zR, marble ? 0.08 : 0.035, marble ? 0.07 : 0.035, 0.96, 5, false);
      }
      d.style(marble ? MARBLE_POL : IRON);
      d.tube(pts, marble ? 0.11 : 0.055, 5, { caps: false });
    }
  }));
}

// ---- 6 Venetian Architectural Variants --------------------------------------

// Variant 1..4: Rich Venetian Palazzi (Gothic, Renaissance, Brick Canal House, Trattoria/Gelateria)
function palazzo(ctx, x, z, yaw, w, d, floors, r, { variant = null, sign = null, canalFront = false } = {}) {
  const y = Math.max(SEA + 1.88, ctx.h(x, z));
  const g = ctx.geo(x, z), det = ctx.detail(x, z), mic = ctx.micro(x, z);
  const v = variant ?? r.int(0, 3);
  const floorH = v === 0 || v === 1 ? 3.55 : 3.1;
  const h = floors * floorH + 0.6;
  ctx.block(x, z, w * 0.5, d * 0.5, yaw, y + h + 2.8);

  const wallCol = v === 2 && r.chance(0.55)
    ? BRICK_VEN
    : S(r.pick(VEN_COLS), M.PLASTER);

  g.at(x, y, z, yaw, () => det.at(x, y, z, yaw, () => {
    const hW = w * 0.5, hD = d * 0.5;
    walls(g, w, h, d, wallCol, { plinth: [0.68, 0.66, 0.60] });
    // Sunk Istrian stone waterline plinth extending below SEA so canal palazzi meet the water seamlessly
    g.style(ISTRIA);
    g.box(0, -2.6, 0, w + 0.18, 2.8, d + 0.18, 'y');

    // Roof
    hipRoof(g, w + 0.1, d + 0.1, h, 2.2 + (v === 0 ? 0.4 : 0), 0.45, r.chance(0.45) ? TERRACOTTA_D : TERRACOTTA, { ridgeFrac: 0.48 });

    // Variant 0: Venetian Gothic Palazzo (Ca' d'Oro / Pisani style)
    if (v === 0) {
      // Istrian stone ground-floor water-gate (porta d'acqua) + marble steps descending to water
      archBay(g, {
        x0: -2.6, x1: 2.6, y0: 0, y1: floorH, z: hD + 0.06, W: 2.5, base: 0, spring: 1.9, apex: 2.85,
        depth: 0.6, wall: ISTRIA, reveal: MARBLE_SHADE, back: SHADOW, trim: MARBLE_POL, trimR: 0.07, ogee: false, n: 6,
      });
      if (canalFront) {
        g.style(MARBLE);
        for (let st = 0; st < 4; st++) g.box(0, -0.35 * st - 0.35, hD + 0.35 + st * 0.36, 3.0, 0.35, 0.42);
      }
      // Piano Nobile Gothic Polifora: central arcade of 4 pointed trefoil arches + projecting marble balcony!
      const pY = floorH + 0.3;
      const nPoli = w > 17 ? 5 : 4;
      const pW = Math.min(w * 0.56, nPoli * 1.45);
      const step = pW / nPoli;
      for (let i = 0; i < nPoli; i++) {
        const ax = -pW * 0.5 + i * step;
        archBay(det, {
          x0: ax, x1: ax + step, y0: pY, y1: pY + floorH - 0.5, z: hD + 0.08,
          W: step - 0.26, base: pY + 0.1, spring: pY + 1.95, apex: pY + 2.75, depth: 0.42,
          wall: MARBLE_POL, reveal: MARBLE_SHADE, back: r.chance(0.5) ? WARM_GLOW : SHADOW,
          trim: MARBLE_POL, trimR: 0.055, ogee: true, n: 5,
        });
        det.style(MARBLE_POL);
        det.cylinder(ax, pY, hD + 0.14, 0.11, 0.095, 2.0, 6, false);
      }
      balconyAt(det, 0, pY + 0.02, hD + 0.05, pW + 0.5, { depth: 0.85, slab: C.white, color: C.white });
      // White marble corner quoins & lacy roofline cresting (merli)
      g.style(MARBLE_POL);
      for (const sx of [-hW, hW]) g.box(sx, 0, hD, 0.48, h, 0.48);
      crenelMerlons(det, [-hW + 0.3, hD + 0.08], [hW - 0.3, hD + 0.08], h, MARBLE_POL, { step: 0.9, h: 0.88, w: 0.46, t: 0.18 });
      // Side & upper shuttered windows
      windowGrid(det, w, d, 0.4, floors, floorH, { frame: C.white, shutter: [0.10, 0.25, 0.14], lit: 0.35 }, {
        r, sides: 'BLR', spacing: 2.6, size: [0.95, 1.65], litChance: 0.45,
      });
      if (floors >= 3) {
        for (let f = 2; f < floors; f++) {
          for (const wx of [-hW * 0.62, -hW * 0.22, hW * 0.22, hW * 0.62]) {
            windowAt(det, wx, 0.4 + f * floorH + floorH * 0.5, hD, 0.95, 1.6, { frame: C.white, shutter: [0.12, 0.24, 0.14], lit: r.chance(0.45) ? 0.55 : 0 });
          }
        }
      }
    } else if (v === 1) {
      // Variant 1: Renaissance Grand Canal Palazzo (pedimented windows, stone stringcourses, arched portal, balconies)
      g.style(MARBLE_POL);
      for (let f = 1; f <= floors; f++) g.box(0, f * floorH, 0, w + 0.28, 0.22, d + 0.28);
      for (const sx of [-hW, hW]) for (const sz of [-hD, hD]) g.box(sx, 0, sz, 0.52, h, 0.52);
      archBay(g, {
        x0: -2.2, x1: 2.2, y0: 0, y1: floorH, z: hD + 0.05, W: 2.1, base: 0, spring: 1.8, apex: 2.75,
        depth: 0.5, wall: ISTRIA, reveal: MARBLE_SHADE, back: SHADOW, trim: MARBLE_POL, trimR: 0.07, n: 6,
      });
      if (canalFront) {
        g.style(MARBLE);
        for (let st = 0; st < 3; st++) g.box(0, -0.35 * st - 0.35, hD + 0.32 + st * 0.34, 2.5, 0.35, 0.38);
      }
      windowGrid(det, w, d, 0.3, floors, floorH, { frame: C.white, shutter: [0.16, 0.28, 0.18], lit: 0.35 }, {
        r, sides: 'FBLR', spacing: 2.5, size: [1.0, 1.7], litChance: 0.48,
      });
      // Classical marble pediments & piano nobile balcony on front facade
      balconyAt(det, 0, floorH + 0.35, hD, Math.min(w * 0.46, 6.2), { depth: 0.8, slab: C.white, color: C.darkSteel });
      det.style(MARBLE_POL);
      for (const wx of [-w * 0.3, 0, w * 0.3]) {
        det.triangle([wx - 0.72, floorH + 2.75, hD + 0.16], [wx + 0.72, floorH + 2.75, hD + 0.16], [wx, floorH + 3.22, hD + 0.16]);
      }
    } else if (v === 2) {
      // Variant 2: Weathered Venetian Brick & Ochre Canal House with Flared Funnel Chimneys (Comignoli) & Wooden Altana!
      windowGrid(det, w, d, 0.4, floors, floorH, { frame: C.white, shutter: [0.09, 0.26, 0.14], lit: 0.35 }, {
        r, sides: 'FBLR', spacing: 2.35, size: [0.92, 1.5], litChance: 0.42, door: true,
      });
      // Flared Venetian funnel chimneys (comignoli)
      venetianChimney(det, -w * 0.28, h + 1.3, d * 0.18, 2.2);
      if (r.chance(0.65)) venetianChimney(det, w * 0.30, h + 1.3, -d * 0.15, 1.95);
      // Rooftop wooden Altana viewing terrace with timber railings & potted plants
      if (r.chance(0.7)) {
        const aw = Math.min(w * 0.44, 5.2), ad = Math.min(d * 0.42, 3.6);
        const ay = h + 1.95;
        det.style(S(C.wood, M.BOARDS));
        det.box(0, ay, hD * 0.25, aw, 0.14, ad);
        det.style(S(C.darkWood, M.WOOD));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          det.box(sx * (aw * 0.46), h + 0.6, hD * 0.25 + sz * (ad * 0.45), 0.14, 2.35, 0.14);
        }
        det.box(0, ay + 0.92, hD * 0.25 + ad * 0.46, aw, 0.08, 0.08);
        det.box(0, ay + 0.92, hD * 0.25 - ad * 0.46, aw, 0.08, 0.08);
        det.at(-aw * 0.3, ay + 0.14, hD * 0.25 + ad * 0.2, 0, () => pot(det, 0.85));
        det.at(aw * 0.3, ay + 0.14, hD * 0.25 + ad * 0.2, 0, () => pot(det, 0.85));
      }
    } else {
      // Variant 3: Corner Trattoria / Gelateria / Caffè Palazzo with striped awnings, signboards & dining terrace!
      windowGrid(det, w, d, 0.4, floors, floorH, { frame: C.white, shutter: [0.42, 0.14, 0.10], lit: 0.42 }, {
        r, sides: 'FBLR', spacing: 2.4, size: [0.95, 1.55], litChance: 0.52, door: true,
      });
      const awnCol = r.pick([[0.72, 0.12, 0.10], [0.10, 0.34, 0.20], [0.12, 0.26, 0.56], [0.84, 0.64, 0.18]]);
      awning(det, 0, 3.1, hD + 0.05, Math.min(w * 0.82, 10.5), 2.3, 0.55, S(awnCol, M.STRIPES), { poles: true });
      const chosenSign = sign || r.pick(['itTrattoria', 'itGelato', 'itCaffe', 'itGondola']);
      if (ctx.world.atlas[chosenSign]) {
        signBoard(det, ctx.world.atlas[chosenSign], 0, 3.65, hD + 0.12, 3.8, 0.82, { back: C.darkWood, emissive: 0.12 });
      }
      venetianChimney(det, w * 0.26, h + 1.25, -d * 0.12, 2.0);
    }

    if (v !== 3 && sign && ctx.world.atlas[sign]) {
      signBoard(det, ctx.world.atlas[sign], 0, 3.35, hD + 0.12, 3.4, 0.74, { back: C.darkWood });
    }
  }));

  // Outdoor canal-side dining tables with red-and-white tablecloths for Variant 3 Trattoria/Gelateria
  if (v === 3 && !canalFront) {
    mic.at(x, y, z, yaw, () => {
      const hD = d * 0.5;
      for (const tx of [-2.4, 0, 2.4]) {
        mic.at(tx, 0, hD + 1.65, 0, () => {
          table(mic, 0.44, 0.74, S([0.82, 0.16, 0.14], M.STRIPES));
          for (const a of [0.5, 3.6]) mic.at(Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75, a, () => chair(mic));
        });
      }
    });
  }
}

// Variant 5: Small Neighbourhood Venetian Church (Chiesa) with Istrian baroque pediment & brick campanile
function venetianChurch(ctx, x, z, yaw) {
  const y = Math.max(SEA + 1.9, ctx.h(x, z));
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  ctx.block(x, z, 11, 14, yaw, y + 32);
  g.at(x, y, z, yaw, () => d.at(x, y, z, yaw, () => {
    // Brick nave & terracotta gable roof
    walls(g, 16.5, 11.5, 22.0, BRICK_VEN, { plinth: [0.68, 0.66, 0.60] });
    gableRoof(g, 17.0, 22.5, 11.5, 3.6, 0.45, TERRACOTTA, { gable: BRICK_VEN });
    // White Istrian-stone classical baroque front facade (+z)
    g.style(MARBLE);
    g.box(0, -0.4, 11.15, 17.2, 12.2, 0.65);
    // Triangular classical pediment & baroque scroll volutes
    g.style(MARBLE_POL);
    g.box(0, 11.6, 11.25, 17.8, 0.52, 0.95);
    g.triangle([-8.7, 12.1, 11.55], [8.7, 12.1, 11.55], [0, 16.4, 11.55]);
    g.triangle([8.7, 12.1, 11.05], [-8.7, 12.1, 11.05], [0, 16.4, 11.05]);
    // 4 paired Corinthian pilasters + arched portal + circular rose window
    for (const px of [-7.4, -3.2, 3.2, 7.4]) g.box(px, 0, 11.52, 0.72, 11.6, 0.34);
    archBay(g, {
      x0: -2.4, x1: 2.4, y0: 0, y1: 6.2, z: 11.52, W: 2.6, base: 0, spring: 3.6, apex: 5.0,
      depth: 0.55, wall: MARBLE, reveal: MARBLE_SHADE, back: S(C.darkWood, M.WOOD), trim: MARBLE_POL, trimR: 0.08, n: 6,
    });
    // Rose window (facing +z)
    d.style(MARBLE_POL);
    zDisc(d, 0, 8.6, 11.44, 1.75, 1.75, 0.22, 14, true);
    d.style(S([0.12, 0.24, 0.42], M.WINDOW, 0, 0.38));
    zDisc(d, 0, 8.6, 11.56, 1.38, 1.38, 0.16, 14, true);
    // Golden cross on pediment peak
    d.style(GOLD);
    d.cylinder(0, 16.3, 11.3, 0.08, 0.06, 1.6, 6, false);
    d.box(0, 17.35, 11.3, 0.85, 0.12, 0.12);

    // Slender red-brick miniature Venetian campanile beside the church
    g.at(10.6, 0, -4.5, 0, () => {
      g.style(BRICK_VEN);
      g.box(0, -1.2, 0, 4.6, 20.5, 4.6);
      g.style(MARBLE_POL);
      g.box(0, 19.3, 0, 5.1, 0.55, 5.1);
      for (const sx of [-1.8, 1.8]) for (const sz of [-1.8, 1.8]) g.cylinder(sx, 19.8, sz, 0.22, 0.2, 4.2, 7, false);
      g.box(0, 24.0, 0, 5.2, 0.75, 5.2);
      g.style(TERRACOTTA);
      g.lathe(0, 24.75, 0, [[2.45, 0], [0.1, 6.2]], 4, { smooth: false });
      g.style(GOLD);
      g.sphere(0, 31.1, 0, 0.22, 0.22, 0.22, 6, 4);
    });
  }));
}

// Floating Venetian Vaporetto water-bus stop (white-and-yellow covered pontoon dock)
function vaporettoStop(ctx, x, z, yaw) {
  const g = ctx.detail(x, z);
  g.at(x, SEA + 0.15, z, yaw, () => {
    g.style(S([0.22, 0.24, 0.26], M.METAL));
    g.box(0, -0.35, 0, 12.5, 0.7, 4.6); // floating pontoon hull
    g.style(S(C.white, M.PAINT, 0.25));
    g.box(0, 0.35, -1.4, 11.2, 2.7, 0.18); // back wall
    for (const sx of [-5.2, 0, 5.2]) g.box(sx, 0.35, 1.7, 0.16, 2.7, 0.16);
    g.style(S([0.92, 0.74, 0.14], M.PAINT, 0.3)); // signature Venetian yellow ACTV band
    g.box(0, 2.95, 0, 12.2, 0.45, 4.4);
    g.style(S(C.white, M.PAINT, 0.25));
    g.box(0, 3.4, 0, 12.4, 0.18, 4.6);
    // Access gangway bridge back to stone embankment
    g.style(S(C.wood, M.BOARDS));
    g.box(0, 0.9, -4.4, 3.0, 0.16, 4.2);
    // Mooring dolphins
    for (const sx of [-6.6, 6.6]) post(g, sx, 2.2, 3.6, 0.18, S([0.92, 0.74, 0.14], M.STRIPES), -0.5);
  });
}

// ---- Detailed Roman Amphitheatre (Colosseum) on Tuscan Ridge ----------------
function romanArena(ctx) {
  const { x, z } = ARENA;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  const rx = 56, rz = 46, tiers = 3, tierH = 8.2, atticH = 6.8;
  const bays = 36;
  ctx.clear(x, z, 68, 58, 0);
  ctx.cyl(x, z, 59, y + tiers * tierH + atticH + 4);

  g.at(x, y, z, 0.25, () => d.at(x, y, z, 0.25, () => {
    // Travertine paved stepped plinth ring
    g.style(TRAVERTINE);
    const plinthPts = [];
    for (let i = 0; i < bays; i++) {
      const a = (i / bays) * TAU;
      plinthPts.push([Math.cos(a) * (rx + 2.8), Math.sin(a) * (rz + 2.8)]);
    }
    g.prism(plinthPts, -1.8, 0.55);

    // 3 Arcaded Travertine Tiers + 4th Solid Attic Storey with iconic half-ruined outer shell!
    for (let i = 0; i < bays; i++) {
      const a0 = (i / bays) * TAU, a1 = ((i + 1) / bays) * TAU, am = (a0 + a1) * 0.5;
      const p0x = Math.cos(a0) * rx, p0z = Math.sin(a0) * rz;
      const p1x = Math.cos(a1) * rx, p1z = Math.sin(a1) * rz;
      const mx = (p0x + p1x) * 0.5, mz = (p0z + p1z) * 0.5;
      const dx = p1x - p0x, dz = p1z - p0z;
      const w = Math.hypot(dx, dz);
      // Outward normal facing (+z local after yaw)
      const yaw = Math.atan2(-dz, dx) + Math.PI;

      // Iconic ruined step-down across bays 19..30 on outer shell
      const isRuinedAttic = i >= 18 && i <= 31;
      const isRuinedT3 = i >= 20 && i <= 29;
      const isRuinedT2 = i >= 22 && i <= 27;

      for (let t = 0; t < tiers; t++) {
        if (t === 2 && isRuinedT3) continue;
        if (t === 1 && isRuinedT2) continue;
        const y0 = 0.5 + t * tierH;
        g.at(mx, y0, mz, yaw, () => d.at(mx, y0, mz, yaw, () => {
          // True rounded Roman arch bay!
          archBay(g, {
            x0: -w * 0.5, x1: w * 0.5, y0: 0, y1: tierH - 0.55, z: 1.6,
            W: w * 0.64, base: t === 0 ? 0 : 0.75, spring: tierH * 0.52, apex: tierH - 1.55,
            depth: 3.2, wall: TRAVERTINE, reveal: TRAV_SHADE, back: null, trim: TRAVERTINE, trimR: 0.14, n: 8,
          });
          // Back face of arch facing inner ambulatory
          g.at(0, 0, 0, Math.PI, () => {
            archBay(g, {
              x0: -w * 0.5, x1: w * 0.5, y0: 0, y1: tierH - 0.55, z: 1.6,
              W: w * 0.64, base: t === 0 ? 0 : 0.75, spring: tierH * 0.52, apex: tierH - 1.55,
              depth: 0.2, wall: TRAV_SHADE, reveal: TRAV_SHADE, back: null, n: 6,
            });
          });
          // Engaged Doric / Ionic / Corinthian half-column at left pier between every bay!
          d.style(TRAVERTINE);
          const colR = 0.44 - t * 0.04;
          d.cylinder(-w * 0.5, 0.25, 1.72, colR, colR * 0.88, tierH - 1.15, 8, false);
          d.box(-w * 0.5, 0, 1.72, colR * 2.5, 0.32, colR * 2.5); // base plinth
          d.box(-w * 0.5, tierH - 1.0, 1.72, colR * 2.6, 0.42, colR * 2.6); // capital
          // Continuous projecting travertine cornice band crowning each tier
          g.style(TRAVERTINE);
          g.box(0, tierH - 0.55, 0.15, w + 0.18, 0.65, 3.9);
        }));
      }

      // 4th Storey Solid Attic Wall (Corinthian pilasters, alternating square windows & gilded bronze shields, velarium masts!)
      if (!isRuinedAttic) {
        const yA = 0.5 + tiers * tierH;
        g.at(mx, yA, mz, yaw, () => d.at(mx, yA, mz, yaw, () => {
          g.style(TRAVERTINE);
          g.box(0, 0, 0, w + 0.12, atticH, 2.8);
          g.box(0, atticH, 0.2, w + 0.22, 0.75, 3.6); // crowning cornice
          // Flat Corinthian pilaster
          d.style(TRAVERTINE);
          d.box(-w * 0.5, 0, 1.48, 0.65, atticH, 0.28);
          if (i % 2 === 0) {
            // Recessed rectangular attic window
            d.style(SHADOW);
            d.box(0, 2.1, 1.44, 1.75, 2.25, 0.16);
          } else {
            // Gilded Roman bronze shield (clipeus) facing outward (+z)
            d.style(GOLD);
            zDisc(d, 0, 3.2, 1.44, 0.92, 0.92, 0.18, 12, true);
          }
          // Projecting wooden velarium flag-mast rising through stone corbel sockets
          d.style(S(C.darkWood, M.WOOD));
          d.cylinder(0, atticH - 1.4, 1.62, 0.12, 0.08, 4.6, 6, false);
        }));
      }
    }

    // Intact Inner Elliptical Ring Wall (exposed dramatically where the outer shell is ruined!)
    const irx = rx * 0.85, irz = rz * 0.85;
    for (let i = 0; i < bays; i++) {
      const a0 = (i / bays) * TAU, a1 = ((i + 1) / bays) * TAU;
      const p0x = Math.cos(a0) * irx, p0z = Math.sin(a0) * irz;
      const p1x = Math.cos(a1) * irx, p1z = Math.sin(a1) * irz;
      const mx = (p0x + p1x) * 0.5, mz = (p0z + p1z) * 0.5;
      const w = Math.hypot(p1x - p0x, p1z - p0z);
      const yaw = Math.atan2(-(p1z - p0z), p1x - p0x) + Math.PI;
      g.at(mx, 0.5, mz, yaw, () => {
        for (let t = 0; t < 2; t++) {
          archBay(g, {
            x0: -w * 0.5, x1: w * 0.5, y0: t * tierH, y1: (t + 1) * tierH, z: 1.0,
            W: w * 0.6, base: t * tierH, spring: t * tierH + 4.4, apex: (t + 1) * tierH - 1.2,
            depth: 2.0, wall: TRAV_SHADE, reveal: BRICK_VEN, back: null, n: 6,
          });
        }
      });
    }

    // ---- Stepped Marble Cavea Seating Bowl (8 Concentric Rings + Radial Vomitoria Stairs) ----
    for (let s = 0; s < 8; s++) {
      const f = 0.48 + s * 0.044;
      const pts = [];
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * TAU;
        pts.push([Math.cos(a) * rx * f, 2.2 + s * 2.05, Math.sin(a) * rz * f]);
      }
      g.style(s % 2 === 0 ? MARBLE : TRAV_SHADE);
      g.tube(pts.concat([pts[0]]), [1.45, 1.35], 4, { caps: false });
    }
    // Elliptical marble podium wall bounding the arena floor
    const podPts = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU;
      podPts.push([Math.cos(a) * rx * 0.45, Math.sin(a) * rz * 0.45]);
    }
    g.style(MARBLE);
    g.prism(podPts, 0.0, 2.8, { top: true, sides: true });

    // ---- Exposed Subterranean Brick Hypogeum Corridors & Partial Timber Arena Floor ----
    const hrX = rx * 0.43, hrZ = rz * 0.43;
    // Sunken stone hypogeum floor
    g.style(TRAV_SHADE);
    g.cylinder(0, -1.6, 0, Math.min(hrX, hrZ), Math.min(hrX, hrZ), 0.3, 24, true);
    // Concentric elliptical Roman brick subterranean walls (exposed on x < 4)
    for (const frac of [0.36, 0.58, 0.80]) {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const a = Math.PI * 0.45 + (i / 20) * Math.PI * 1.1;
        pts.push([Math.cos(a) * hrX * frac, 0.4, Math.sin(a) * hrZ * frac]);
      }
      g.style(BRICK_VEN);
      g.tube(pts, [0.42, 1.35], 4, { caps: true });
    }
    // Radial brick subterranean service walls & central corridor
    g.style(BRICK_DARK);
    g.box(-hrX * 0.42, -1.4, 0, hrX * 0.85, 2.4, 0.85);
    for (let k = -2; k <= 2; k++) {
      g.box(-hrX * 0.45 + k * 4.4, -1.4, 0, 0.65, 2.2, hrZ * 1.45);
    }
    // Partial restored sandy timber arena deck covering the eastern half (x > 2)
    g.style(S([0.62, 0.50, 0.33], M.BOARDS));
    g.box(hrX * 0.44, 1.35, 0, hrX * 0.82, 0.35, hrZ * 1.52);
  }));
}

// ---- Tuscan Renaissance Villa, Formal Cypress Garden & Pergola --------------
function tuscanVilla(ctx) {
  const { x, z } = VILLA;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  ctx.clear(x, z, 36, 32, -0.3);
  ctx.block(x, z, 13, 10, -0.3, y + 18);

  g.at(x, y, z, -0.3, () => d.at(x, y, z, -0.3, () => m.at(x, y, z, -0.3, () => {
    // Stepped gravel & limestone villa terrace
    g.style(TRAVERTINE);
    g.box(0, -1.2, 2.0, 32, 1.45, 24);
    // Main 2-storey warm ochre Renaissance palazzo
    walls(g, 22, 8.6, 13.5, S([0.70, 0.57, 0.38], M.PLASTER), { y: 0.25, plinth: [0.58, 0.53, 0.44] });
    hipRoof(g, 22.6, 14.1, 8.85, 3.0, 0.85, TERRACOTTA, { ridgeFrac: 0.42 });

    // 5-bay ground-floor arcaded stone loggia facing the Tuscan hills (+z)
    for (let k = -2; k <= 2; k++) {
      archBay(g, {
        x0: k * 3.8 - 1.9, x1: k * 3.8 + 1.9, y0: 0.25, y1: 4.4, z: 6.95,
        W: 2.75, base: 0.25, spring: 2.65, apex: 3.75, depth: 1.8,
        wall: TRAVERTINE, reveal: TRAV_SHADE, back: S([0.52, 0.42, 0.28], M.PLASTER), trim: MARBLE_POL, trimR: 0.06, n: 6,
      });
    }
    // Shuttered upper Renaissance windows
    windowGrid(d, 22, 13.5, 4.4, 1, 4.1, { frame: C.white, shutter: [0.11, 0.26, 0.14], lit: 0.35 }, {
      r: ctx.rng, sides: 'FBLR', spacing: 3.2, size: [1.1, 1.8], litChance: 0.5,
    });
    // Medieval stone watch/bell tower wing with arched belfry
    g.at(9.2, 0.25, -4.5, 0, () => {
      walls(g, 5.6, 15.5, 5.6, TRAVERTINE);
      // Open arched top belfry
      for (let s = 0; s < 4; s++) {
        g.at(0, 12.0, 0, s * Math.PI * 0.5, () => {
          archBay(g, {
            x0: -2.8, x1: 2.8, y0: 0, y1: 3.5, z: 2.8, W: 2.4, base: 0.2, spring: 1.8, apex: 2.8,
            depth: 0.8, wall: TRAVERTINE, back: SHADOW, n: 6,
          });
        });
      }
      hipRoof(g, 6.2, 6.2, 15.5, 2.2, 0.65, TERRACOTTA);
    });

    // Formal terrace balustrade & central carved marble fountain basin
    d.style(TRAVERTINE);
    d.box(0, 1.15, 13.7, 31.6, 0.16, 0.32);
    for (let ux = -15.2; ux <= 15.2; ux += 1.4) {
      if (Math.abs(ux) < 2.2) continue;
      d.cylinder(ux, 0.25, 13.7, 0.09, 0.075, 0.9, 6, false);
    }
    d.cylinder(0, 0.25, 10.2, 2.1, 2.0, 0.72, 14, true);
    d.style(S([0.10, 0.45, 0.56], M.WATER, 0.2, 0.18));
    d.cylinder(0, 0.82, 10.2, 1.75, 1.75, 0.18, 14, true);
    d.style(MARBLE_POL);
    d.cylinder(0, 0.85, 10.2, 0.32, 0.22, 1.45, 8, true);
    d.cylinder(0, 2.15, 10.2, 0.85, 0.72, 0.22, 10, true);

    // Vine-covered stone pergola & Tuscan oak wine barrels on the west garden wing
    d.style(TRAVERTINE);
    for (const px2 of [-13.5, -10.0]) for (const pz2 of [-2.0, 2.0, 6.0]) {
      d.cylinder(px2, 0.25, pz2, 0.22, 0.18, 3.1, 7, false);
    }
    d.style(S(C.darkWood, M.WOOD));
    for (const px2 of [-13.5, -10.0]) d.box(px2, 3.3, 2.0, 0.22, 0.22, 8.8);
    for (let pz2 = -2.2; pz2 <= 6.2; pz2 += 1.05) d.box(-11.75, 3.5, pz2, 4.4, 0.14, 0.16);
    // Hanging green grapevine canopy
    d.style(S([0.12, 0.28, 0.08], M.FOLIAGE));
    d.box(-11.75, 3.62, 2.0, 4.2, 0.24, 8.4);

    // Stacked Tuscan oak wine barrels & terracotta amphorae under the pergola
    for (let i = 0; i < 5; i++) {
      m.at(-11.2 - (i % 2) * 1.1, 0.25, -1.2 + Math.floor(i / 2) * 1.15, 0, () => barrel(m, 0.38, 0.96));
    }
    for (const ax of [-8.4, 8.4]) m.at(ax, 0.25, 8.8, 0, () => pot(m, 1.25, S(C.terracotta, M.PLAIN, 0.7)));
  })));

  // Ring of tall Tuscan cypresses framing the Villa hilltop
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    if (Math.abs(Math.sin(a) - 0.85) < 0.25 && Math.cos(a) > -0.3) continue; // open view gate
    const cx = x + Math.cos(a) * 28, cz = z + Math.sin(a) * 22;
    ctx.add('cypress', cx, ctx.h(cx, cz) - 0.2, cz, a, 1.05 + (i % 3) * 0.15);
  }
}

// ---- Tuscan Hilltop Hamlet, Stone Chapel & Golden Hay Bales -----------------
function tuscanHamlet(ctx) {
  const r = ctx.rng;
  const { x: hx, z: hz } = HAMLET;
  ctx.clear(hx, hz, 44, 38, 0);

  // Small Romanesque stone hilltop chapel at the village crown
  const cy = ctx.h(hx, hz);
  const cg = ctx.geo(hx, hz), cd = ctx.detail(hx, hz);
  ctx.block(hx, hz, 6.5, 9.0, 0.4, cy + 14);
  cg.at(hx, cy, hz, 0.4, () => cd.at(hx, cy, hz, 0.4, () => {
    walls(cg, 10.2, 6.8, 15.5, TRAVERTINE, { plinth: [0.48, 0.44, 0.36] });
    gableRoof(cg, 10.8, 16.0, 6.8, 2.6, 0.45, TERRACOTTA, { gable: TRAVERTINE });
    // Bell-cote (campanile a vela) rising above the gable facade
    cg.style(TRAVERTINE);
    cg.box(0, 9.2, 7.6, 3.2, 3.4, 0.65);
    archBay(cg, {
      x0: -1.6, x1: 1.6, y0: 9.2, y1: 12.6, z: 7.95, W: 1.5, base: 9.5, spring: 10.9, apex: 11.9,
      depth: 0.7, wall: TRAVERTINE, back: null, n: 6,
    });
    cd.style(BRONZE);
    cd.lathe(0, 10.2, 7.6, [[0.42, 0], [0.22, 0.65], [0.08, 0.8]], 8);
    doorAt(cd, 0, 7.75, 1.8, 3.1, { color: C.darkWood, frame: C.stone });
    // Small circular rose window facing +z
    cd.style(S([0.15, 0.24, 0.38], M.WINDOW, 0, 0.35));
    zDisc(cd, 0, 5.2, 7.72, 0.85, 0.85, 0.16, 10, true);
  }));

  // 12 warm stone Tuscan farmhouses clustered organically around the hilltop hamlet
  const houses = [
    [-22, -14, 0.2, 11.5, 8.2, 2], [-18, 8, -0.3, 10.2, 7.8, 2], [-26, 22, 0.5, 12.0, 8.6, 2],
    [-4, -22, 0.1, 13.0, 8.4, 2], [14, -20, -0.4, 10.6, 7.6, 2], [24, -6, 0.8, 11.4, 8.0, 2],
    [22, 12, -0.6, 12.4, 8.5, 2], [8, 22, 0.3, 10.8, 7.8, 2], [-10, 26, -0.2, 9.6, 7.2, 1],
    [-32, -2, 1.1, 10.0, 7.4, 2], [30, 4, 1.4, 9.4, 7.0, 1], [2, -32, -0.1, 11.2, 7.6, 2],
  ];
  for (const [ox, oz, yaw, hw, hd, fl] of houses) {
    const px = hx + ox, pz = hz + oz;
    if (Math.abs(pz) > halfWidth(px) - 24) continue;
    const py = ctx.h(px, pz);
    const g = ctx.geo(px, pz), d = ctx.detail(px, pz);
    const hh = fl * 3.1 + 0.8;
    ctx.block(px, pz, hw * 0.5, hd * 0.5, yaw, py + hh + 2.5);
    g.at(px, py, pz, yaw, () => d.at(px, py, pz, yaw, () => {
      walls(g, hw, hh, hd, S(r.pick(TUSCAN_COLS), r.chance(0.5) ? M.ASHLAR : M.PLASTER), { plinth: [0.50, 0.46, 0.38] });
      if (r.chance(0.55)) gableRoof(g, hw + 0.2, hd + 0.2, hh, 2.1, 0.5, TERRACOTTA);
      else hipRoof(g, hw + 0.2, hd + 0.2, hh, 2.2, 0.55, TERRACOTTA_D, { ridgeFrac: 0.4 });
      windowGrid(d, hw, hd, 0.4, fl, 3.1, { frame: C.white, shutter: [0.11, 0.25, 0.13], lit: 0.35 }, {
        r, sides: 'FBLR', spacing: 2.8, size: [0.9, 1.35], litChance: 0.42, door: true,
      });
      // Terracotta chimney pot
      d.style(BRICK_VEN);
      d.box(hw * 0.25, hh + 1.2, hd * 0.15, 0.55, 1.45, 0.55);
    }));
  }

  // Low Tuscan dry-stone perimeter wall framing the hamlet edge
  const wPts = [];
  for (let i = 0; i <= 10; i++) {
    const a = -0.8 + (i / 10) * 2.4;
    const wx = hx + Math.cos(a) * 38, wz = hz + Math.sin(a) * 33;
    wPts.push([wx, ctx.h(wx, wz), wz]);
  }
  stoneWall(ctx.detail(hx, hz), wPts, { h: 0.95, t: 0.48, style: TRAVERTINE });

  // Sunlit golden rolled hay bales scattered across Tuscan hillside meadows
  for (let i = 0; i < 28; i++) {
    const bx = r.range(360, 1080), bz = r.range(-240, 260);
    if (Math.abs(bz) > halfWidth(bx) - 30) continue;
    if (TUSCAN_ROAD.near(bx, bz).d < 16 || Math.hypot(bx - ARENA.x, bz - ARENA.z) < 88 || Math.hypot(bx - VILLA.x, bz - VILLA.z) < 42 || Math.hypot(bx - hx, bz - hz) < 48) continue;
    const by = ctx.h(bx, bz);
    if (by < 10) continue;
    const m = ctx.micro(bx, bz);
    m.at(bx, by, bz, r() * TAU, () => {
      m.style(S([0.74, 0.56, 0.18], M.THATCH));
      m.at(0, 0.72, 0, 0, () => m.cylinder(0, -0.78, 0, 0.78, 0.78, 1.56, 12, true), 1, Math.PI * 0.5, 0);
    });
  }
}

// ---- Outer Lido Sandbar Island: Venetian Lighthouse & Beach Cabanas ---------
function lidoIsland(ctx, life) {
  const r = ctx.rng;
  // Striped red-and-white coastal lighthouse at the southern Lido headland
  const lx = LIDO.x, lz = LIDO.z + 148;
  const ly = Math.max(SEA + 0.8, ctx.h(lx, lz));
  const lg = ctx.geo(lx, lz), ld = ctx.detail(lx, lz);
  ctx.cyl(lx, lz, 4.2, ly + 25);
  lg.at(lx, ly, lz, 0, () => ld.at(lx, ly, lz, 0, () => {
    lg.style(ISTRIA);
    lg.cylinder(0, -1.5, 0, 3.8, 3.5, 3.0, 12, true);
    // Alternating white & Venetian-red cylindrical tower bands
    for (let b = 0; b < 5; b++) {
      lg.style(b % 2 === 0 ? MARBLE_POL : S([0.72, 0.12, 0.10], M.PAINT, 0.3));
      lg.cylinder(0, 1.5 + b * 3.4, 0, lerp(2.8, 1.85, b / 5), lerp(2.8, 1.85, (b + 1) / 5), 3.4, 16, false);
    }
    // Gallery deck & glass lantern beacon
    lg.style(MARBLE_POL);
    lg.cylinder(0, 18.5, 0, 2.45, 2.45, 0.45, 16, true);
    lg.style(S([1.0, 0.82, 0.40], M.LAMP, 0, 1.35));
    lg.cylinder(0, 18.95, 0, 1.45, 1.45, 2.6, 12, false);
    lg.style(COPPER_PAT);
    lg.lathe(0, 21.55, 0, [[1.75, 0], [1.45, 0.8], [0.1, 2.3]], 12);
    // Keeper's cottage beside lighthouse
    lg.at(0, 0, -6.2, 0, () => {
      walls(lg, 7.6, 3.8, 5.4, S([0.84, 0.78, 0.66], M.PLASTER));
      hipRoof(lg, 8.0, 5.8, 3.8, 1.6, 0.45, TERRACOTTA);
    });
  }));
  ctx.lamp(lx, ly + 20.4, lz, [1.0, 0.80, 0.42], 32, 1.15);

  // Pastel Lido beach cabanas & rows of colorful striped beach umbrellas along the sandy shore
  const cabCols = [[0.22, 0.48, 0.68], [0.82, 0.46, 0.36], [0.85, 0.78, 0.56], [0.30, 0.58, 0.44]];
  for (let i = 0; i < 8; i++) {
    const cz = LIDO.z - 105 + i * 28, cx = LIDO.x - 16;
    const cy = ctx.h(cx, cz);
    if (cy < SEA + 0.6) continue;
    const d = ctx.detail(cx, cz);
    d.at(cx, cy, cz, Math.PI * 0.5, () => {
      walls(d, 3.6, 2.6, 3.0, S(cabCols[i % cabCols.length], M.BOARDS), { plinth: null });
      gableRoof(d, 3.8, 3.4, 2.6, 1.0, 0.35, S(C.white, M.PAINT, 0.3));
    });
    // Pair of striped beach umbrellas facing the lagoon/Adriatic
    for (const uo of [-3.5, 3.5]) {
      const ux = cx + 18, uz = cz + uo;
      const uy = ctx.h(ux, uz);
      if (uy < SEA + 0.3) continue;
      const m = ctx.micro(ux, uz);
      m.at(ux, uy, uz, 0, () => {
        umbrella(m, cabCols[(i + (uo > 0 ? 1 : 0)) % cabCols.length], { r: 1.45, h: 2.35, stripes: true, tilt: 0.12 });
      });
    }
  }
  mill(life, ctx, ['beach', 'man', 'woman'], LIDO.x + 2, LIDO.z - 10, 18, 95, 22, { act: [ACT.idle, ACT.lie, ACT.wave] });
}

// ---- Buried Secret (Face A, w=2): Roman Aqueduct & Pompeian Frescoed Cistern ----
function romanAqueductChamber(ctx) {
  const f = cavityFrame(2);
  if (!f) return;
  const g = ctx.geo(f.px, f.pz), d = ctx.detail(f.px, f.pz);
  const brick = S([0.48, 0.19, 0.11], M.BRICK);
  const stone = S([0.58, 0.51, 0.40], M.ASHLAR);

  f.run(g, () => f.run(d, () => {
    roomShell(g, f, { floor: stone, wall: brick, ceil: brick });

    // Pompeian red fresco panels along back wall framed by fluted marble pilasters & stucco mouldings
    if (ctx.world.atlas.romanFresco) {
      picture(g, ctx.world.atlas.romanFresco,
        [-f.hw + 1.1, -f.hh + 1.4, -f.depth + 0.16], [f.hw - 1.1, -f.hh + 1.4, -f.depth + 0.16],
        [f.hw - 1.1, f.hh - 0.9, -f.depth + 0.16], [-f.hw + 1.1, f.hh - 0.9, -f.depth + 0.16]);
    }
    d.style(MARBLE_POL);
    for (const u of [-11.5, -5.8, 0, 5.8, 11.5]) {
      d.cylinder(u, -f.hh + 1.2, -f.depth + 0.32, 0.28, 0.24, f.hh * 2 - 2.2, 8, false);
      d.box(u, f.hh - 1.0, -f.depth + 0.34, 0.72, 0.32, 0.45);
    }
    d.box(0, -f.hh + 1.25, -f.depth + 0.24, f.hw * 1.9, 0.28, 0.36);

    // True Rounded Roman Travertine Aqueduct Arcade carrying a glowing turquoise water channel!
    const aqZ = -4.2, aqY = -f.hh;
    const bays = 5, span = f.hw * 1.92, bw = span / bays;
    for (let i = 0; i < bays; i++) {
      const x0 = -span * 0.5 + i * bw, x1 = x0 + bw;
      archBay(g, {
        x0, x1, y0: aqY, y1: aqY + 7.4, z: aqZ + 1.25, W: bw - 1.35, base: aqY,
        spring: aqY + 4.4, apex: aqY + 6.45, depth: 2.5,
        wall: stone, reveal: TRAV_SHADE, back: null, trim: MARBLE_POL, trimR: 0.09, n: 8,
      });
      // Back side of aqueduct arch
      g.at(0, 0, aqZ, Math.PI, () => {
        archBay(g, {
          x0, x1, y0: aqY, y1: aqY + 7.4, z: 1.25, W: bw - 1.35, base: aqY,
          spring: aqY + 4.4, apex: aqY + 6.45, depth: 0.2,
          wall: TRAV_SHADE, reveal: TRAV_SHADE, back: null, n: 6,
        });
      });
    }
    // Aqueduct specus stone channel walls & cornice
    g.style(TRAVERTINE);
    g.box(0, aqY + 7.35, aqZ, span + 0.4, 0.45, 2.95);
    for (const sz of [-0.95, 0.95]) g.box(0, aqY + 7.8, aqZ + sz, span + 0.2, 1.25, 0.45);

    // Glowing turquoise flowing aqueduct water channel + cascading bronze spout into sunken cistern basin!
    g.style(S([0.08, 0.56, 0.66], M.WATER, 0.15, 0.38));
    g.box(0, aqY + 8.65, aqZ, span, 0.28, 1.48);
    // Cascading water stream pouring from central bronze lion-head spout into cistern pool
    d.style(BRONZE);
    zDisc(d, 0, aqY + 8.15, aqZ + 1.15, 0.28, 0.22, 0.55, 8, true);
    g.style(S([0.14, 0.68, 0.78], M.WATER, 0.1, 0.45));
    g.cylinder(0, aqY + 0.35, aqZ + 1.55, 0.22, 0.14, 7.6, 8, false);
    // Shimmering cistern water pool bounded by stepped travertine ledges
    g.style(S([0.08, 0.50, 0.60], M.WATER, 0.18, 0.30));
    g.box(0, aqY + 0.22, -f.depth * 0.5, f.hw * 1.68, 0.22, f.depth * 0.78);
    g.style(MARBLE);
    for (const sx of [-f.hw + 0.85, f.hw - 0.85]) g.box(sx, aqY, -f.depth * 0.5, 1.5, 0.75, f.depth * 0.92);

    // Tall terracotta Roman amphorae clusters & bronze tripod braziers
    for (const [au, az, sc] of [[-10.4, -2.2, 1.2], [-9.2, -2.8, 0.95], [-10.0, -7.8, 1.15], [9.6, -2.4, 1.25], [10.8, -3.1, 0.92], [10.2, -8.2, 1.1]]) {
      d.at(au, aqY + 0.75, az, 0, () => {
        pot(d, sc, S(C.terracotta, M.PLAIN, 0.72));
        // Amphora narrow neck & twin curved handles
        d.style(S(C.terracotta, M.PLAIN, 0.72));
        d.cylinder(0, 0.52 * sc, 0, 0.10 * sc, 0.13 * sc, 0.42 * sc, 8, false);
        for (const hs of [-1, 1]) {
          d.tube([[hs * 0.11 * sc, 0.85 * sc, 0], [hs * 0.26 * sc, 0.68 * sc, 0], [hs * 0.20 * sc, 0.44 * sc, 0]], 0.032 * sc, 4);
        }
      });
    }
    // Glowing hanging Roman oil lamps & bronze braziers
    d.style(S([1.0, 0.64, 0.22], M.LAMP, 0, 1.55));
    for (const u of [-7.8, 0, 7.8]) {
      d.sphere(u, f.hh - 1.9, -2.2, 0.28, 0.36, 0.28, 8, 6);
      d.style(BRONZE);
      d.cylinder(u, f.hh - 1.55, -2.2, 0.03, 0.03, 1.55, 5, false);
      d.style(S([1.0, 0.64, 0.22], M.LAMP, 0, 1.55));
    }
  }));
  for (const u of [-7.8, 0, 7.8]) chamberLamp(ctx, f, u, 1.5, 4.6, [1.0, 0.64, 0.26], 18, 1.15);
}

// ---- Main Italy Builder ------------------------------------------------------
export function italy(ctx, world) {
  const { water, life } = world;
  const r = ctx.rng;

  // Venetian Lagoon (reaches outer rim & radial faces for aquarium water section!) + Grand Canal + all 4 minor Rio Canals
  water.area(2, 'harbour', {
    x0: 1280, x1: 2200, z0: -920, z1: 920, step: 8, level: SEA,
    inside: (x, z) => x > coastX(z) - 10 && ctx.h(x, z) < SEA + 0.25,
    shore: (x, z) => Math.max(0, x - coastX(z)),
  });
  water.river(2, 'harbour', GRAND_CANAL, { widen: 1.22, speed: 0.45 });
  for (const rio of RIO_CANALS) {
    water.river(2, 'harbour', rio, { widen: 1.16, speed: 0.22 });
  }

  // Hero Monuments & Districts
  sanMarco(ctx);
  rialtoBridge(ctx);
  romanArena(ctx);
  tuscanVilla(ctx);
  tuscanHamlet(ctx);
  lidoIsland(ctx, life);
  romanAqueductChamber(ctx);

  // Helper: test whether (px, pz) clears Piazza San Marco, all canals, Rialto, and wedge boundaries
  const nearAnyRio = (px, pz, pad) => {
    for (const rio of RIO_CANALS) {
      const rn = rio.near(px, pz);
      if (rn.d < rn.w * 0.5 + pad) return true;
    }
    return false;
  };
  const inSanMarcoZone = (px, pz) =>
    (px > 1582 && px < 1815 && pz > -62 && pz < 108);

  // ---- 3 Picturesque Neighbourhood Venetian Churches (Chiese) ----
  const churchSpots = [
    [1430, -255, 0.15],   // Cannaregio northern island
    [1645, -245, -0.25],  // Castello northern island
    [1590, 232, Math.PI], // Dorsoduro / San Polo southern island
  ];
  for (const [cx, cz, cyaw] of churchSpots) {
    if (Math.abs(cz) < halfWidth(cx) - 34 && cx < coastX(cz) - 36) {
      venetianChurch(ctx, cx, cz, cyaw);
    }
  }

  // ---- Arched Stone Rio Footbridges (Ponti) Spanning All Minor Venetian Rios ----
  const o = {};
  const bridgeSpecs = [
    [RIO_NORTH, 72], [RIO_NORTH, 165], [RIO_NORTH, 275], [RIO_NORTH, 375],
    [RIO_SOUTH, 68], [RIO_SOUTH, 168], [RIO_SOUTH, 278], [RIO_SOUTH, 390],
    [RIO_CROSS, 65], [RIO_CROSS, 155],
    [RIO_PALAZZO, 78],
  ];
  for (const [rio, sPos] of bridgeSpecs) {
    if (sPos >= rio.length - 18) continue;
    rio.at(sPos, o);
    if (o.x > coastX(o.z) - 24 || Math.abs(o.z) > halfWidth(o.x) - 24) continue;
    if (GRAND_CANAL.near(o.x, o.z).d < 34) continue;
    const byaw = Math.atan2(-o.tz, o.tx) + Math.PI * 0.5;
    rioFootbridge(ctx, o.x, o.z, byaw, { span: o.w + 4.8, width: 4.0, marble: sPos % 2 === 0 });
  }

  // ---- Venetian Palazzi Lining Both Banks of the Grand Canal (6-variant rich skyline) ----
  const signs = ['itTrattoria', 'itGelato', 'itCaffe', 'itGondola'];
  let gcIdx = 0;
  for (let s = 34; s < GRAND_CANAL.length - 185; s += 23) {
    GRAND_CANAL.at(s, o);
    if (Math.hypot(o.x - RIALTO.x, o.z - RIALTO.z) < 34) continue;
    gcIdx++;
    for (const side of [-1, 1]) {
      const px = o.x - o.tz * side * (o.w * 0.52 + 10.5);
      const pz = o.z + o.tx * side * (o.w * 0.52 + 10.5);
      if (px > coastX(pz) - 34 || Math.abs(pz) > halfWidth(px) - 26) continue;
      if (inSanMarcoZone(px, pz) || nearAnyRio(px, pz, 11)) continue;
      const yaw = Math.atan2(-o.tz, o.tx) + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      // Prioritize grand Gothic (0) & Renaissance (1) palazzi along the Grand Canal
      const variant = r.pick([0, 0, 1, 1, 2, 3]);
      palazzo(ctx, px, pz, yaw, r.range(16, 22), r.range(12, 16), r.int(3, 5), r, {
        variant, canalFront: true, sign: r.chance(0.32) ? r.pick(signs) : null,
      });
      // Barber-pole striped mooring poles (pali da casada) along Grand Canal banks
      for (const mOff of [-5.5, 5.5]) {
        const mx = o.x + o.tx * mOff - o.tz * side * (o.w * 0.47);
        const mz = o.z + o.tz * mOff + o.tx * side * (o.w * 0.47);
        const d = ctx.detail(mx, mz);
        const pCol = r.pick([[0.10, 0.25, 0.58], [0.68, 0.08, 0.08], [0.12, 0.36, 0.22], [0.85, 0.65, 0.14]]);
        post(d, mx, mz, 3.8, 0.14, S(pCol, M.STRIPES), SEA - 0.5);
      }
    }
    // Floating Vaporetto water-bus stops at scenic intervals along Grand Canal
    if (gcIdx === 5 || gcIdx === 12) {
      const side = gcIdx === 5 ? -1 : 1;
      const vx = o.x - o.tz * side * (o.w * 0.44);
      const vz = o.z + o.tx * side * (o.w * 0.44);
      const vyaw = Math.atan2(-o.tz, o.tx) + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      if (!inSanMarcoZone(vx, vz)) vaporettoStop(ctx, vx, vz, vyaw);
    }
  }

  // ---- Palazzi & Canal Houses Tightly Packed Across All Multi-Island Venetian Sestieri ----
  for (let x = 1295; x <= 1765; x += 29) {
    for (let z = -390; z <= 370; z += 27) {
      if (x > coastX(z) - 36 || Math.abs(z) > halfWidth(x) - 28) continue;
      if (inSanMarcoZone(x, z)) continue;
      if (GRAND_CANAL.near(x, z).d < 46) continue;
      if (nearAnyRio(x, z, 11.5)) continue;
      // Clear small campi squares in front of the 3 neighbourhood churches
      let nearChurch = false;
      for (const [cx, cz] of churchSpots) if (Math.hypot(x - cx, z - cz) < 28) nearChurch = true;
      if (nearChurch || r.chance(0.20)) continue;

      const jx = x + r.range(-2.5, 2.5), jz = z + r.range(-2.5, 2.5);
      const yaw = r.chance(0.5) ? 0 : Math.PI * 0.5;
      palazzo(ctx, jx, jz, yaw, r.range(14.5, 20.5), r.range(11.5, 15.5), r.int(3, 4), r, {
        variant: r.pick([0, 1, 2, 2, 3]),
        sign: r.chance(0.22) ? r.pick(signs) : null,
      });
    }
  }

  // ---- Mooring Poles, Docked Boats & Laundry Lines Along the Narrow Venetian Rios ----
  for (const rio of [RIO_NORTH, RIO_SOUTH, RIO_CROSS]) {
    for (let s = 35; s < rio.length - 45; s += 32) {
      rio.at(s, o);
      if (o.x > coastX(o.z) - 32 || Math.abs(o.z) > halfWidth(o.x) - 28) continue;
      if (GRAND_CANAL.near(o.x, o.z).d < 36) continue;
      // Barber-pole mooring post on alternating Rio sides
      const side = (Math.floor(s / 32) % 2) ? 1 : -1;
      const mx = o.x - o.tz * side * (o.w * 0.44);
      const mz = o.z + o.tx * side * (o.w * 0.44);
      post(ctx.detail(mx, mz), mx, mz, 3.4, 0.13, S(r.pick([[0.68, 0.09, 0.09], [0.10, 0.25, 0.58]]), M.STRIPES), SEA - 0.5);
      // Docked wooden motorboat / rowboat tied up beside the Rio
      if (r.chance(0.45)) {
        const bx = o.x - o.tz * side * (o.w * 0.24);
        const bz = o.z + o.tx * side * (o.w * 0.24);
        life.vehicle(ctx, r.chance(0.5) ? 'gondola' : 'rowboat', bx, SEA, bz, Math.atan2(-o.tz, o.tx), {
          tint: r.pick([[0.12, 0.12, 0.14], [0.46, 0.24, 0.10], [0.76, 0.72, 0.64]]),
        });
      }
      // Colorful Venetian laundry lines strung overhead across the narrow Rio!
      if (r.chance(0.65)) {
        const hw = o.w * 0.5 + 3.5;
        const pA = [o.x - o.tz * hw, SEA + 8.6, o.z + o.tx * hw];
        const pB = [o.x + o.tz * hw, SEA + 8.6, o.z - o.tx * hw];
        laundry(ctx.micro(o.x, o.z), pA, pB, r, {
          colors: [[0.86, 0.86, 0.82], [0.76, 0.15, 0.12], [0.14, 0.36, 0.66], [0.90, 0.72, 0.18], [0.22, 0.52, 0.34]],
        });
      }
    }
  }

  // ---- Gondolas & Vaporetti Cruising the Grand Canal & Venetian Lagoon ----
  const canalPts = linePoints(GRAND_CANAL, 16, 40, GRAND_CANAL.length - 60);
  const canalPath = new Path(ctx, canalPts, { closed: false, y: SEA });
  for (let i = 0; i < 10; i++) {
    const s0 = i * (canalPath.length / 10) + 18;
    const speed = 1.9 + (i % 3) * 0.35;
    const lane = (i % 2 ? 1 : -1) * (4.5 + (i % 3) * 3.0);
    const pose = (t) => { canalPath.at(s0 + speed * t, o, lane); return { x: o.x, y: o.y, z: o.z, hx: o.hx, hz: o.hz, speed }; };
    life.drive(ctx, 'gondola', canalPath, {
      speed, offset: s0, lane, bob: 0.05,
      riders: [
        { kind: 'man', x: -3.2, y: 0.45, z: 0.1, act: ACT.paddle, tint: [0.85, 0.85, 0.85] },
        { kind: 'woman', x: -0.4, y: 0.35, z: -0.2, act: ACT.sit },
      ],
    });
    water.boat(2, pose, 4.8, 0.7);
    if (i === 3) world.heroes.gondola = (t) => { const p = pose(t); return [p.x, p.y, p.z, p.hx, p.hz]; };
  }
  // Lagoon vaporetti ferries & sailboats
  const lagLoop = new Path(ctx, ovalPoints(1965, 45, 95, 290, 22), { closed: true, y: SEA });
  for (let i = 0; i < 5; i++) {
    const s0 = i * (lagLoop.length / 5);
    const speed = i % 2 ? 4.8 : 3.2;
    const pose = (t) => { lagLoop.at(s0 + speed * t, o); return { x: o.x, y: o.y, z: o.z, hx: o.hx, hz: o.hz, speed }; };
    life.drive(ctx, i % 2 ? 'ferry' : 'sailboat', lagLoop, { speed, offset: s0, scale: i % 2 ? 0.65 : 0.9, tint: [0.88, 0.85, 0.78], bob: 0.08 });
    water.boat(2, pose, 7.5, 2.4);
  }

  // ---- Living Crowds, Pigeons, Tuscan Traffic & Soaring Lagoon Gulls ----
  const pY = Math.max(SEA + 1.95, ctx.h(SAN_MARCO.x, SAN_MARCO.z));
  // Piazza San Marco strolling crowds & tourists photographing Basilica & Campanile
  mill(life, ctx, ['man', 'woman', 'photog'], 1672, 10, 44, 24, 90, { y: pY, face: [1754, -8], act: [ACT.idle, ACT.photo, ACT.wave] });
  // Piazzetta waterfront strollers between Twin Columns & Doge's Palace
  mill(life, ctx, ['man', 'woman', 'photog'], 1714, 62, 14, 24, 34, { y: pY, face: [1752, 44], act: [ACT.idle, ACT.photo] });
  // Pigeons waddling in Piazza San Marco
  for (let i = 0; i < 28; i++) {
    life.bird(ctx, 'pigeon', 1672 + r.range(-38, 36), pY, 8 + r.range(-22, 24), r() * TAU, { act: BACT.waddle });
  }
  // Tourists at the Roman Amphitheatre & Hamlet villagers
  mill(life, ctx, ['man', 'woman', 'photog'], ARENA.x + 62, ARENA.z + 25, 20, 26, 36, { face: [ARENA.x, ARENA.z], act: [ACT.idle, ACT.photo] });
  mill(life, ctx, ['man', 'woman'], HAMLET.x, HAMLET.z + 12, 16, 14, 16, { face: [HAMLET.x, HAMLET.z] });

  // Cars & campers cruising the winding Tuscan ridge road
  const tRoad = new Path(ctx, streetLoop(linePoints(TUSCAN_ROAD, 14), 2.8), { closed: true });
  for (let i = 0; i < 10; i++) {
    life.drive(ctx, r.pick(['car', 'hatch', 'camper']), tRoad, {
      speed: r.range(7, 11),
      tint: r.pick([[0.74, 0.08, 0.06], [0.84, 0.82, 0.76], [0.12, 0.24, 0.46], [0.82, 0.64, 0.14]]),
    });
  }

  // Soaring gull flock over Venetian Lagoon
  for (let i = 0; i < 16; i++) {
    const cx = 1865 + r.range(-140, 190), cz = r.range(-340, 340), rad = r.range(36, 92), alt = r.range(24, 64), ph = r() * TAU;
    life.custom(ctx, 'b', 'gull', (t, out) => {
      const a = ph + t * 0.28;
      out.x = cx + Math.cos(a) * rad; out.z = cz + Math.sin(a) * rad; out.y = alt + Math.sin(t + ph) * 3;
      out.yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
    }, { act: BACT.soar });
  }

  // ---- Iconic Tuscan Cypress Avenues & Terraced Olive Groves ----
  for (let s = 24; s < TUSCAN_ROAD.length - 36; s += 15) {
    TUSCAN_ROAD.at(s, o);
    for (const side of [-1, 1]) {
      const cx = o.x - o.tz * side * 9.0, cz = o.z + o.tx * side * 9.0;
      if (Math.abs(cz) < halfWidth(cx) - 10 && Math.hypot(cx - ARENA.x, cz - ARENA.z) > 74) {
        ctx.add('cypress', cx, ctx.h(cx, cz) - 0.2, cz, r() * TAU, r.range(0.95, 1.38));
      }
    }
  }
  scatter(ctx, { x0: 220, x1: 1205, spacing: 19, seed: 303 }, (x, z, rng2) => {
    if (TUSCAN_ROAD.near(x, z).d < 13) return;
    if (Math.hypot(x - ARENA.x, z - ARENA.z) < 78) return;
    if (Math.hypot(x - VILLA.x, z - VILLA.z) < 34) return;
    if (Math.hypot(x - HAMLET.x, z - HAMLET.z) < 42) return;
    const y = ctx.h(x, z);
    if (y < 6) return;
    ctx.add(rng2.pick(['olive', 'olive', 'olive', 'cypress', 'broad2']), x, y - 0.25, z, rng2() * TAU, rng2.range(0.82, 1.28));
  });
}
