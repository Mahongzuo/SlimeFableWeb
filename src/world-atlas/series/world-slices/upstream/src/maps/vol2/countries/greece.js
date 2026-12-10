import {buildHotels,churches,mills,plot} from '../hotels.js';
import {buildWalks} from '../walks.js';
import {front} from '../layout/oia.js';
// Greece: Santorini Oia postcard whitewashed cliff village (6 Cycladic variants: barrel-vaulted yposkafa cave houses,
// 10 blue- & terracotta-domed churches with 3-arch bell-towers, cliff-edge infinity pool villas with bougainvillea,
// pergola tavernas, 4 animated 12-spar windmills, Ammoudi Bay red-rock fishing cove with bobbing kaiki boats &
// zig-zag Karavolades Donkey Stairs), monumental Acropolis complex (Parthenon with sculpted metopes/pediments,
// Erechtheion with Porch of the Caryatids, Propylaea & Athena Nike, Cyclopean bastions, 14-row Greek Amphitheatre),
// smoking Nea Kameni volcano, sunken Aegean marble temple behind Face B aquarium glass, olive groves & Minoan Grotto.
import { Geo, M } from '../../../world/geo.js';
import { S, C, walls, flatRoof, windowAt, table, chair, umbrella, signBoard, pot, crate, lampPost, stoneWall, laundry, cable } from '../../../world/kit.js';
import { SEA, OIA, ACROPOLIS, HARBOUR, THEATRE, NEA_KAMENI, ISLAND_ROAD, calderaX } from '../layout/greece.js';
import { Path, ACT, AACT, BACT } from '../../../world/life.js';
import { scatter } from '../../../world/vegetation.js';
import { rock, cavityFrame, caveShell, chamberLamp, streetLoop, linePoints, ovalPoints, stroll, mill } from '../../../world/countries/common.js';
import { rng, TAU, lerp } from '../../../lib/math.js';
import { halfWidth } from '../../../layout/common.js';

// ---- Cycladic & Classical Material Palette ----------------------------------
const WHITE_CYC = S([0.92, 0.91, 0.88], M.PLASTER);
const WHITE_WARM = S([0.88, 0.85, 0.79], M.PLASTER);
const WHITE_PLINTH = S([0.84, 0.82, 0.77], M.PLASTER);
const OCHRE_WALL = S([0.83, 0.65, 0.45], M.PLASTER);
const CORAL_WALL = S([0.78, 0.43, 0.34], M.PLASTER);
const COBALT = S([0.035, 0.18, 0.66], M.PAINT, 0.25);
const AEGEAN_BLUE = S([0.08, 0.34, 0.76], M.PAINT, 0.25);
const TERRA_DOME = S([0.66, 0.24, 0.16], M.PLASTER, 0.35);
const POOL_WATER = S([0.08, 0.58, 0.72], M.WATER, 0.1, 0.25);
const BOUG_FLOWER = S([0.74, 0.04, 0.34], M.PLAIN, 0.55);
const BOUG_BRIGHT = S([0.88, 0.12, 0.46], M.PLAIN, 0.5);
const VINE_LEAF = S([0.055, 0.22, 0.065], M.PLAIN, 0.75);
const MARBLE = S([0.82, 0.77, 0.67], M.MARBLE, 0.35);
const MARBLE_WARM = S([0.76, 0.69, 0.57], M.MARBLE, 0.4);
const MARBLE_DARK = S([0.62, 0.57, 0.48], M.ASHLAR, 0.45);
const LIMESTONE = S([0.52, 0.48, 0.41], M.ASHLAR, 0.5);
const SHADOW_REC = S([0.045, 0.04, 0.038], M.PLAIN, 0.9);
const BRONZE = S([0.36, 0.25, 0.12], M.GOLD, 0.42);
const GOLD = S([0.95, 0.74, 0.22], M.GOLD, 0.25);
const TIMBER = S([0.34, 0.21, 0.10], M.WOOD);
const DARK_WOOD = S([0.14, 0.08, 0.04], M.WOOD);
const THATCH = S([0.54, 0.41, 0.22], M.THATCH);
const TERRA_POT = S([0.56, 0.23, 0.11], M.PLAIN, 0.7);
const LAMP_WARM = S([1.0, 0.72, 0.32], M.LAMP, 0, 1.35);

// Outward seaward yaw so local +z faces perpendicularly over the Aegean caldera curve
function seaYaw(z) {
  const dxdz = (calderaX(z + 8) - calderaX(z - 8)) / 16;
  return Math.atan2(1, -dxdz);
}

// ---- Reusable Architectural & Micro-Life Primitives -------------------------
// Fluted Classical Doric column with entasis taper, echinus & abacus capital
function doricColumn(g, x, y, z, rBot, rTop, h, style = MARBLE) {
  g.style(style);
  g.lathe(x, y, z, [
    [rBot, 0],
    [rBot * 0.96, h * 0.35],
    [lerp(rBot, rTop, 0.65), h * 0.72],
    [rTop, h - 0.55],
    [rTop * 0.96, h - 0.42],
    [rTop * 1.48, h - 0.02],
  ], 12, { smooth: false });
  g.box(x, y + h - 0.02, z, rTop * 3.0, 0.38, rTop * 3.0);
}

// Slender Classical Ionic column with Attic base & twin-scroll volute capital
function ionicColumn(g, x, y, z, r, h, style = MARBLE) {
  g.style(style);
  // Moulded Attic base
  g.box(x, y, z, r * 2.9, 0.22, r * 2.9);
  g.lathe(x, y + 0.22, z, [[r * 1.38, 0], [r * 1.15, 0.18], [r * 1.25, 0.32], [r, 0.42], [r * 0.86, h - 0.62]], 12, { smooth: false });
  // Echinus & twin volute scrolls
  const cy = y + h - 0.34;
  g.box(x, cy, z, r * 2.5, 0.28, r * 1.9);
  for (const s of [-1, 1]) {
    g.at(x + s * r * 1.18, cy + 0.12, z, 0, () => {
      g.cylinder(0, -r * 0.9, 0, r * 0.36, r * 0.36, r * 1.8, 8);
    }, 1, Math.PI * 0.5, 0);
  }
  g.box(x, y + h - 0.08, z, r * 2.6, 0.14, r * 2.2);
}

// Sculpted Marble Maiden Column (Caryatid) for the Erechtheion South Porch
function caryatidColumn(g, x, y, z, h = 2.65) {
  g.style(MARBLE);
  // Plinth & draped fluted peplos gown
  g.box(x, y, z, 0.62, 0.14, 0.62);
  g.lathe(x, y + 0.14, z, [
    [0.24, 0], [0.27, h * 0.12], [0.23, h * 0.38], [0.19, h * 0.56],
    [0.25, h * 0.68], [0.16, h * 0.76],
  ], 10, { smooth: true });
  // Draped shoulder mantle & folded arms
  g.sphere(x, y + h * 0.66, z, 0.28, 0.18, 0.20, 8, 6);
  // Sculpted head & braided hair
  g.sphere(x, y + h * 0.83, z, 0.14, 0.17, 0.15, 8, 6);
  // Kalathos capital crown supporting the Ionic entablature
  g.lathe(x, y + h * 0.90, z, [[0.14, 0], [0.22, h * 0.06], [0.26, h * 0.10]], 10, { smooth: false });
  g.box(x, y + h - 0.04, z, 0.56, 0.08, 0.56);
}

// Curved whitewashed Cycladic barrel vault along Z from -d/2 to +d/2 (outward normals)
function barrelVault(g, w, d, y, rise, style = WHITE_CYC, seg = 10) {
  const rx = w * 0.5, hd = d * 0.5;
  const rBack = [], rFront = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI; // 0 (+rx) -> PI (-rx) so loft outward normal points +y
    const px = Math.cos(a) * rx;
    const py = y + Math.sin(a) * rise;
    rBack.push([px, py, -hd]);
    rFront.push([px, py, hd]);
  }
  g.style(style);
  g.loft([rBack, rFront], { closed: false, caps: false, smooth: true, flip: false });
  // Front & back tympanum lunettes
  g.polygon(rFront, false);
  g.polygon(rBack.slice().reverse(), false);
}

// Recessed arched cobalt-blue Cycladic doorway on +z wall face
function archedBlueDoor(g, x, y, z, w = 1.15, h = 2.25, doorCol = COBALT, wallStyle = WHITE_CYC) {
  const hw = w * 0.5, spring = h - hw * 0.85;
  g.style(SHADOW_REC);
  g.box(x, y, z + 0.01, w, spring, 0.06, 'zy');
  g.style(doorCol);
  g.box(x, y, z + 0.04, w * 0.88, spring, 0.06, 'zy');
  // Semicircular arched transom in cobalt blue
  const seg = 8;
  const fan = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI; // 0 (+hw) -> PI (-hw): CCW facing +z
    fan.push([x + Math.cos(a) * hw * 0.9, y + spring + Math.sin(a) * hw * 0.85, z + 0.06]);
  }
  g.polygon(fan, false);
  // Crisp whitewashed projecting arch surround
  g.style(wallStyle);
  const archPts = [];
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI - (i / seg) * Math.PI;
    archPts.push([x + Math.cos(a) * (hw + 0.1), y + spring + Math.sin(a) * (hw * 0.88 + 0.1), z + 0.09]);
  }
  g.tube([[x - hw - 0.1, y, z + 0.09], ...archPts, [x + hw + 0.1, y, z + 0.09]], 0.11, 5, { caps: false });
  // Stone threshold step
  g.style(WHITE_PLINTH);
  g.box(x, y - 0.04, z + 0.28, w + 0.55, 0.22, 0.48, 'y');
}

// Cascading vivid magenta Bougainvillea vines tumbling over walls & pergolas
function bougainvillea(g, x, y, z, spanW, drop, r, axis = 'x') {
  const n = Math.max(4, Math.round(spanW * 1.9));
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * spanW;
    const dx = axis === 'x' ? u : r.range(-0.18, 0.18);
    const dz = axis === 'z' ? u : r.range(-0.18, 0.18);
    const tail = drop * r.range(0.45, 1.1);
    const steps = Math.max(2, Math.round(tail * 2.1));
    for (let k = 0; k < steps; k++) {
      const t = k / Math.max(1, steps - 1);
      const px = x + dx + r.range(-0.22, 0.22);
      const py = y - t * tail + r.range(-0.12, 0.12);
      const pz = z + dz + r.range(-0.14, 0.18);
      const rad = lerp(0.36, 0.18, t) * r.range(0.8, 1.25);
      g.style(k % 3 === 0 ? VINE_LEAF : (r.chance(0.4) ? BOUG_BRIGHT : BOUG_FLOWER));
      g.sphere(px, py, pz, rad, rad * 0.82, rad * 0.78, 6, 5);
    }
  }
}

// Crisp white Cycladic sun-lounger
function sunLounger(g) {
  g.style(S([.29,.115,.046], M.WOOD, 0.3));
  g.box(0, 0.26, 0, 0.72, 0.08, 1.85);
  for (const [lx, lz] of [[-0.3, -0.78], [0.3, -0.78], [-0.3, 0.78], [0.3, 0.78]]) g.box(lx, 0, lz, 0.06, 0.26, 0.06, 'yY');
  // Reclined backrest cushion
  g.at(0, 0.32, -0.68, 0, () => {
    g.style(S([0.96, 0.96, 0.94], M.FABRIC));
    g.box(0, 0, 0, 0.66, 0.08, 0.64);
  }, 1, -0.48, 0);
  g.style(S([0.96, 0.96, 0.94], M.FABRIC));
  g.rbox(0, 0.34, 0.18, 0.68, 0.13, 1.41,.045);
}

// Authentic 3-arch pierced Cycladic Bell-Tower (Kamponario) with 3 visible hanging bronze bells
function kamponario(g, x, y, z, scale = 1.0, style = WHITE_CYC) {
  g.at(x, y, z, 0, () => {
    const W = 4.2, T = 0.65;
    g.style(style);
    // Solid pedestal base
    g.box(0, 0, 0, W, 0.65, T + 0.15);
    // Four piers framing 3 arched openings (center taller & wider than two side bays)
    const pierX = [-1.85, -0.68, 0.68, 1.85];
    const pierH = [2.35, 3.35, 3.35, 2.35];
    for (let i = 0; i < 4; i++) g.box(pierX[i], 0.65, 0, 0.42, pierH[i], T);
    // Arched lintel beams & stepped curved gable crowns over each bay
    const bays = [
      { cx: -1.26, bw: 0.96, top: 2.95, bellR: 0.24 },
      { cx: 0, bw: 1.05, top: 3.95, bellR: 0.32 },
      { cx: 1.26, bw: 0.96, top: 2.95, bellR: 0.24 },
    ];
    for (const b of bays) {
      g.style(style);
      // Curved arch lintel bridge spanning between piers
      const seg = 6;
      for (let k = 0; k < seg; k++) {
        const a0 = (k / seg) * Math.PI, a1 = ((k + 1) / seg) * Math.PI;
        const am = (a0 + a1) * 0.5;
        const ax = b.cx + Math.cos(am) * (b.bw * 0.48);
        const ay = b.top + Math.sin(am) * (b.bw * 0.42);
        g.box(ax, ay, 0, (b.bw / seg) * 1.45, 0.38, T);
      }
      // Scalloped pediment cap above each arch
      g.box(b.cx, b.top + b.bw * 0.42 + 0.2, 0, b.bw + 0.48, 0.24, T + 0.08);
      // Visible hanging bronze bell suspended cleanly from the timber yoke inside the arch
      g.style(DARK_WOOD);
      g.box(b.cx, b.top + b.bw * 0.24, 0, b.bw * 0.85, 0.09, 0.12);
      g.style(BRONZE);
      g.cylinder(b.cx, b.top + 0.14, 0, 0.04, 0.04, b.bw * 0.24 - 0.10, 6);
      g.lathe(b.cx, b.top - 0.52, 0, [
        [b.bellR * 1.05, 0], [b.bellR * 0.82, 0.14], [b.bellR * 0.62, 0.42],
        [b.bellR * 0.44, 0.62], [b.bellR * 0.16, 0.72],
      ], 10, { smooth: true });
      g.sphere(b.cx, b.top - 0.54, 0, b.bellR * 0.22, b.bellR * 0.22, b.bellR * 0.22, 6, 4);
    }
    // Finial cross crowning the central arch
    g.style(GOLD);
    g.box(0, 4.78, 0, 0.12, 0.95, 0.12);
    g.box(0, 5.36, 0, 0.56, 0.12, 0.12);
  }, scale);
}

// ---- Monumental Classical Acropolis Complex ---------------------------------
function acropolisComplex(ctx) {
  const r = rng(5101);
  const { x: ax, z: az, y: ay } = ACROPOLIS;
  const py = ctx.h(ax, az);

  // 1. Fortified Cyclopean Limestone Bastion Retaining Walls encircling the Acropolis bluff
  const bg = ctx.geo(ax, az);
  const rx = 101, rz = 65, segs = 44;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
    const am = (a0 + a1) * 0.5;
    // Leave open approach on the west side (-x, am ≈ PI) for the Sacred Way & Propylaea
    if (Math.abs(am - Math.PI) < 0.26) continue;
    const p0x = ax + Math.cos(a0) * rx, p0z = az + Math.sin(a0) * rz;
    const p1x = ax + Math.cos(a1) * rx, p1z = az + Math.sin(a1) * rz;
    const mx = (p0x + p1x) * 0.5, mz = (p0z + p1z) * 0.5;
    const len = Math.hypot(p1x - p0x, p1z - p0z);
    const yaw = Math.atan2(-(p1z - p0z), p1x - p0x);
    bg.at(mx, ay - 22.0, mz, yaw, () => {
      bg.style(LIMESTONE);
      bg.box(0, 0, 0, len + 0.9, 23.4, 3.2);
      // Capping stone parapet coping
      bg.style(MARBLE_DARK);
      bg.box(0, 23.4, 0, len + 1.0, 0.45, 3.6);
      // Projecting square fortification buttresses every 4th segment
      if (i % 4 === 0) {
        bg.style(LIMESTONE);
        bg.box(0, -1.0, 1.8, 4.4, 24.4, 3.2);
      }
    });
  }

  // 2. Upgraded Parthenon (8 x 15 Doric Peristyle, Triglyph/Metope Frieze, Relief Pediments, Coffered Cella, Fallen Drums)
  const px = ax + 14, pz = az + 12, pYaw = 0.12;
  const pH = ctx.h(px, pz);
  const pg = ctx.geo(px, pz);
  const L = 48, W = 24, colH = 9.4;
  ctx.clear(px, pz, 38, 25, pYaw);
  ctx.block(px, pz, L * 0.5 + 2.5, W * 0.5 + 2.5, pYaw, pH + 17);
  pg.at(px, pH, pz, pYaw, () => {
    // 3-step marble krepidoma stylobate deeply grounded
    pg.style(MARBLE_DARK);
    pg.box(0, -2.5, 0, L + 5.8, 3.3, W + 5.8);
    pg.box(0, 0.8, 0, L + 3.8, 0.75, W + 3.8);
    pg.style(MARBLE);
    pg.box(0, 1.55, 0, L + 2.0, 0.75, W + 2.0);
    // Outer peristyle: 8 x 15 fluted Doric columns
    const nx = 15, nz = 8;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue;
        const cx = -L * 0.5 + (i * L) / (nx - 1);
        const cz = -W * 0.5 + (j * W) / (nz - 1);
        doricColumn(pg, cx, 2.3, cz, 0.88, 0.68, colH, MARBLE);
      }
    }
    // Inner hexastyle pronaos & opisthodomos 6-column porches
    for (const end of [-1, 1]) {
      const ix = end * (L * 0.37);
      for (let j = 0; j < 6; j++) {
        const iz = -W * 0.31 + (j * W * 0.62) / 5;
        doricColumn(pg, ix, 2.55, iz, 0.72, 0.56, colH - 0.55, MARBLE_WARM);
      }
    }
    // Inner cella sanctuary walls with eastern monumental portal & coffered peristyle ceiling
    pg.style(MARBLE_DARK);
    pg.box(0, 2.3, -W * 0.27, L * 0.62, 8.2, 1.25);
    pg.box(0, 2.3, W * 0.27, L * 0.62, 8.2, 1.25);
    pg.box(-L * 0.31, 2.3, 0, 1.25, 8.2, W * 0.54);
    // Eastern sanctuary doorway flanked by marble antae
    pg.box(L * 0.31, 2.3, -W * 0.18, 1.25, 8.2, W * 0.18);
    pg.box(L * 0.31, 2.3, W * 0.18, 1.25, 8.2, W * 0.18);
    pg.box(L * 0.31, 8.1, 0, 1.4, 2.4, W * 0.22);
    // Coffered stone ceiling beams spanning peristyle aisles
    pg.style(MARBLE_WARM);
    const entY = 2.3 + colH + 0.36;
    for (let i = 1; i < nx - 1; i++) {
      const bx = -L * 0.5 + (i * L) / (nx - 1);
      pg.box(bx, entY - 0.1, -W * 0.38, 0.55, 0.45, W * 0.24);
      pg.box(bx, entY - 0.1, W * 0.38, 0.55, 0.45, W * 0.24);
    }
    // Architrave + sculpted Triglyph & Metope frieze around all 4 sides
    pg.style(MARBLE);
    for (const s of [-1, 1]) {
      pg.box(0, entY, s * (W * 0.5), L + 1.8, 1.15, 2.1);
      pg.box(s * (L * 0.5), entY, 0, 2.1, 1.15, W + 1.8);
      // Recessed metope frieze band
      pg.style(MARBLE_DARK);
      pg.box(0, entY + 1.15, s * (W * 0.5), L + 1.6, 1.15, 1.85);
      pg.box(s * (L * 0.5), entY + 1.15, 0, 1.85, 1.15, W + 1.6);
      // Projecting cornice (geison)
      pg.style(MARBLE);
      pg.box(0, entY + 2.3, s * (W * 0.5), L + 2.4, 0.52, 2.65);
      pg.box(s * (L * 0.5), entY + 2.3, 0, 2.65, 0.52, W + 2.4);
    }
    // Sculpted Triglyph blocks & Metope relief bosses along long flanks (North & South)
    for (let k = 0; k < 29; k++) {
      const tx = -L * 0.5 + (k * L) / 28;
      for (const s of [-1, 1]) {
        pg.style(MARBLE);
        pg.box(tx, entY + 1.15, s * (W * 0.5 + 0.98), 0.58, 1.12, 0.24);
        if (k < 28) {
          pg.style(MARBLE_WARM);
          const mx = tx + L / 56;
          pg.sphere(mx, entY + 1.72, s * (W * 0.5 + 0.94), 0.36, 0.42, 0.14, 6, 5);
        }
      }
    }
    // Sculpted Triglyphs & Metope reliefs along East & West ends
    for (let k = 0; k < 15; k++) {
      const tz = -W * 0.5 + (k * W) / 14;
      for (const s of [-1, 1]) {
        pg.style(MARBLE);
        pg.box(s * (L * 0.5 + 0.98), entY + 1.15, tz, 0.24, 1.12, 0.58);
        if (k < 14) {
          pg.style(MARBLE_WARM);
          const mz = tz + W / 28;
          pg.sphere(s * (L * 0.5 + 0.94), entY + 1.72, mz, 0.14, 0.42, 0.36, 6, 5);
        }
      }
    }
    // Iconic Triangular Pediments with Sculpted Classical Relief Figures (East & West)
    const pedY = entY + 2.82;
    for (const s of [-1, 1]) {
      const pEnd = s * (L * 0.5);
      const backX = pEnd - s * 0.45;
      // Recessed shaded tympanum back wall
      pg.style(MARBLE_DARK);
      pg.triangle([backX, pedY, -W * 0.5 - 1.1], [backX, pedY, W * 0.5 + 1.1], [backX, pedY + 4.2, 0]);
      pg.triangle([backX, pedY, W * 0.5 + 1.1], [backX, pedY, -W * 0.5 - 1.1], [backX, pedY + 4.2, 0]);
      // Sculpted relief pediment statues stepping down neatly inside the triangle
      pg.style(MARBLE);
      const figZ = [-8.6, -6.2, -3.9, -1.6, 0.0, 1.6, 3.9, 6.2, 8.6];
      for (const fz of figZ) {
        const maxH = (1 - Math.abs(fz) / (W * 0.5 + 0.4)) * 3.85;
        const fh = Math.max(0.75, maxH * 0.86);
        const fx = pEnd + s * 0.18;
        // Standing central deities / reclining corner river-god figures
        if (Math.abs(fz) > 7.2) {
          pg.sphere(fx, pedY + 0.42, fz, 0.36, 0.42, 0.95, 7, 5);
        } else {
          pg.cylinder(fx, pedY + 0.05, fz, 0.36, 0.28, fh * 0.78, 7);
          pg.sphere(fx, pedY + fh * 0.88, fz, 0.24, 0.26, 0.24, 6, 5);
        }
      }
      // Bold raking cornice beams & apex/corner acroteria
      pg.style(MARBLE);
      pg.tube([[pEnd, pedY - 0.05, -W * 0.5 - 1.5], [pEnd, pedY + 4.45, 0], [pEnd, pedY - 0.05, W * 0.5 + 1.5]], [0.65, 0.82], 4);
      pg.sphere(pEnd, pedY + 4.85, 0, 0.45, 0.72, 0.45, 6, 5);
      for (const cs of [-1, 1]) pg.box(pEnd, pedY + 0.15, cs * (W * 0.5 + 1.25), 0.75, 0.85, 0.65);
    }
    // Fallen fluted marble column drums & weathered architrave blocks scattered around the sanctuary
    const drums = [
      [-L * 0.58, -W * 0.55, 0.4, 1.52, 0.15, 0.84, 1.6],
      [-L * 0.54, -W * 0.64, 1.1, 1.55, -0.1, 0.82, 1.5],
      [L * 0.22, W * 0.72, -0.5, 1.48, 0.2, 0.86, 1.8],
      [L * 0.34, W * 0.68, 0.8, 0.0, 0.0, 0.80, 1.3],
      [-L * 0.12, W * 0.74, 0.3, 1.56, 0.1, 0.78, 2.2],
      [L * 0.58, -W * 0.42, -0.7, 1.52, 0.05, 0.82, 1.7],
    ];
    for (const [dx, dz, ry, pit, rol, dr, dl] of drums) {
      pg.at(dx, 0.65, dz, ry, () => {
        pg.style(MARBLE_WARM);
        pg.cylinder(0, 0, 0, dr, dr * 0.96, dl, 12);
      }, 1, pit, rol);
    }
    if (ctx.world.atlas.grAcropolis) signBoard(pg, ctx.world.atlas.grAcropolis, -L * 0.5 - 4.4, 2.5, -2.5, 4.4, 0.95);
  });
  ctx.lamp(px, pH + 7, pz, [1.0, 0.78, 0.44], 38, 0.72);

  // 3. The Erechtheion & Famous Porch of the Caryatids (north of Parthenon)
  const ex = ax + 6, ez = az - 31, eYaw = 0.12;
  const ey = ctx.h(ex, ez);
  const eg = ctx.geo(ex, ez);
  ctx.clear(ex, ez, 18, 13, eYaw);
  ctx.block(ex, ez, 11, 7.5, eYaw, ey + 11);
  eg.at(ex, ey, ez, eYaw, () => {
    // 2-step Ionic stylobate
    eg.style(MARBLE_DARK);
    eg.box(0, -2.0, 0, 22.0, 2.6, 12.6);
    eg.style(MARBLE);
    eg.box(0, 0.6, 0, 20.6, 0.55, 11.4);
    // Main sanctuary hall
    eg.style(MARBLE_WARM);
    eg.box(-1.2, 1.15, 0, 14.5, 6.2, 9.2);
    // East hexastyle Ionic portico (6 slender Ionic columns with volutes)
    for (let j = 0; j < 6; j++) {
      const iz = -4.2 + (j * 8.4) / 5;
      ionicColumn(eg, 8.6, 1.15, iz, 0.34, 6.2, MARBLE);
    }
    // North tetrastyle Ionic porch projecting on -z side
    eg.style(MARBLE);
    eg.box(-5.2, 0.4, -7.0, 8.2, 0.75, 4.0);
    for (let i = 0; i < 4; i++) ionicColumn(eg, -8.2 + (i * 6.0) / 3, 1.15, -8.3, 0.36, 6.4, MARBLE);
    eg.box(-5.2, 7.55, -7.0, 8.6, 1.25, 4.4);
    // Entablature & triangular pediments on main temple
    eg.style(MARBLE);
    eg.box(0.4, 7.35, 0, 18.8, 1.25, 10.2);
    for (const s of [-1, 1]) {
      const gx = s > 0 ? 9.4 : -8.6;
      eg.triangle([gx, 8.6, -5.2], [gx, 8.6, 5.2], [gx, 10.6, 0]);
      eg.triangle([gx, 8.6, 5.2], [gx, 8.6, -5.2], [gx, 10.6, 0]);
    }
    // Famous South PORCH OF THE CARYATIDS (projecting on +z side facing the Parthenon!)
    eg.style(MARBLE);
    eg.box(-4.2, -1.2, 6.6, 6.2, 3.6, 3.8); // Elevated marble podium
    eg.style(MARBLE_WARM);
    eg.box(-4.2, 2.4, 6.6, 6.5, 0.24, 4.0);
    // 6 sculpted marble maiden columns (4 across the front + 2 flanking behind)
    for (const cx of [-6.4, -4.95, -3.45, -2.0]) caryatidColumn(eg, cx, 2.64, 7.95, 2.75);
    for (const cx of [-6.4, -2.0]) caryatidColumn(eg, cx, 2.64, 6.05, 2.75);
    // Carved Ionic dentil entablature & flat marble roof carried on the maidens' heads
    eg.style(MARBLE);
    eg.box(-4.2, 5.38, 6.65, 6.6, 0.52, 4.0);
    eg.style(MARBLE_DARK);
    eg.box(-4.2, 5.90, 6.65, 6.4, 0.34, 3.8);
    eg.style(MARBLE);
    eg.box(-4.2, 6.24, 6.65, 7.0, 0.36, 4.35);
  });
  ctx.lamp(ex - 4, ey + 5.5, ez + 7, [1.0, 0.80, 0.48], 22, 0.55);

  // 4. Propylaea Monumental Stepped Entrance Gateway + Sacred Way Ramp + Temple of Athena Nike
  const prx = ax - 76, prz = az - 2, prYaw = 0.06;
  const pry = ctx.h(prx, prz);
  const prg = ctx.geo(prx, prz);
  ctx.clear(prx, prz, 26, 22, prYaw);
  ctx.block(prx, prz, 10, 14, prYaw, pry + 14);
  prg.at(prx, pry, prz, prYaw, () => {
    // Monumental stepped white marble Sacred Way ramp ascending from western saddle
    for (let s = 0; s < 22; s++) {
      const t = s / 21;
      const sx = -46 + t * 38;
      const sy = lerp(-17.8, -0.3, t);
      prg.style(s % 2 ? MARBLE : MARBLE_WARM);
      prg.box(sx, sy - 3.5, 0, 2.4, 3.8, 12.4);
    }
    // Flank retaining walls framing the Sacred Way steps
    prg.style(LIMESTONE);
    for (const side of [-1, 1]) {
      prg.box(-27, -18, side * 7.0, 38, 17.5, 1.8);
    }
    // Propylaea stylobate & central Doric hexastyle gateway (wide central processional gap)
    prg.style(MARBLE);
    prg.box(0, -2.5, 0, 18.0, 3.2, 24.0);
    const colZ = [-7.8, -5.2, -2.6, 2.6, 5.2, 7.8];
    for (const endX of [-6.8, 6.8]) {
      for (const cz of colZ) doricColumn(prg, endX, 0.7, cz, 0.68, 0.54, 7.8, MARBLE);
    }
    // Side walls & twin Pinakotheke wing pavilions
    prg.style(MARBLE_WARM);
    for (const side of [-1, 1]) {
      prg.box(0, 0.7, side * 10.6, 15.0, 7.8, 2.8);
      prg.box(-10.5, 0.7, side * 11.4, 8.6, 7.2, 7.8);
      prg.style(MARBLE);
      prg.box(-10.5, 7.9, side * 11.4, 9.2, 1.35, 8.4);
      prg.style(MARBLE_WARM);
    }
    // Grand Propylaea architrave & twin triangular pediments
    prg.style(MARBLE);
    prg.box(0, 8.5, 0, 16.5, 1.85, 19.6);
    for (const endX of [-8.0, 8.0]) {
      prg.triangle([endX, 10.35, -9.8], [endX, 10.35, 9.8], [endX, 13.4, 0]);
      prg.triangle([endX, 10.35, 9.8], [endX, 10.35, -9.8], [endX, 13.4, 0]);
      prg.tube([[endX, 10.35, -10.1], [endX, 13.55, 0], [endX, 10.35, 10.1]], [0.45, 0.6], 4);
    }
  });

  // Jewel-like Temple of Athena Nike perched on the tall projecting SW limestone bastion!
  const nx = ax - 94, nz = az + 24, ny = ay;
  const ng = ctx.geo(nx, nz);
  ctx.block(nx, nz, 6, 5, 0.18, ny + 9);
  ng.at(nx, ny, nz, 0.18, () => {
    // Tall projecting ashlar bastion pier plunging 20 m down the southwest cliff
    ng.style(LIMESTONE);
    ng.box(0, -20.0, 0, 12.4, 20.0, 9.6);
    ng.style(MARBLE_DARK);
    ng.box(0, 0, 0, 10.6, 0.65, 7.8);
    ng.style(MARBLE);
    ng.box(0, 0.65, 0, 9.6, 0.55, 6.8);
    // Amphiprostyle Ionic columns (4 front + 4 rear)
    for (const ex2 of [-4.0, 4.0]) {
      for (const ez2 of [-2.4, -0.8, 0.8, 2.4]) ionicColumn(ng, ex2, 1.2, ez2, 0.26, 4.4, MARBLE);
    }
    // Small marble cella & Ionic frieze + triangular pediments
    ng.style(MARBLE_WARM);
    ng.box(0, 1.2, 0, 4.6, 4.4, 4.6);
    ng.style(MARBLE);
    ng.box(0, 5.6, 0, 9.4, 1.05, 6.4);
    for (const ex2 of [-4.6, 4.6]) {
      ng.triangle([ex2, 6.65, -3.3], [ex2, 6.65, 3.3], [ex2, 8.2, 0]);
      ng.triangle([ex2, 6.65, 3.3], [ex2, 6.65, -3.3], [ex2, 8.2, 0]);
    }
  });
  ctx.lamp(prx - 4, pry + 6, prz, [1.0, 0.78, 0.45], 24, 0.6);

  // 5. Classical 14-Row Semicircular Greek Stone Amphitheatre (Odeon of Herodes Atticus / Epidaurus)
  const tx = THEATRE.x, tz = THEATRE.z, ty = ctx.h(tx, tz);
  const tg = ctx.geo(tx, tz);
  ctx.clear(tx, tz, 46, 44, 0);
  ctx.block(tx, tz, 42, 34, 0, ty + 16);
  tg.at(tx, THEATRE.y, tz, 0, () => {
    // Paved circular marble orchestra floor & central thymele altar
    tg.style(MARBLE_WARM);
    tg.cylinder(0, -1.6, 0, 14.2, 14.2, 1.85, 32);
    tg.style(MARBLE);
    tg.cylinder(0, 0.25, 0, 1.45, 1.25, 1.05, 12);
    tg.box(0, 1.3, 0, 2.2, 0.22, 2.2);

    // 14 Semicircular Stone Seating Rows (cavea) climbing up the Acropolis hillside (-z)
    const rows = 14, seg = 28;
    const aStart = -0.07 * Math.PI, aEnd = 1.07 * Math.PI;
    for (let row = 0; row < rows; row++) {
      // Mid-level horizontal walkway (diazoma) widens between row 7 and 8
      const diaz = row >= 8 ? 2.4 : 0;
      const r0 = 14.5 + row * 1.78 + diaz;
      const r1 = r0 + (row === 7 ? 2.8 : 1.85);
      const yt = 0.75 + row * 0.96 + (row >= 8 ? 0.55 : 0);
      const yb = yt - 4.2; // rooted deep into the carved hillside hollow
      for (let k = 0; k < seg; k++) {
        const a0 = lerp(aStart, aEnd, k / seg);
        const a1 = lerp(aStart, aEnd, (k + 1) / seg);
        const x0i = Math.cos(a0) * r0, z0i = -Math.sin(a0) * r0;
        const x1i = Math.cos(a1) * r0, z1i = -Math.sin(a1) * r0;
        const x0o = Math.cos(a0) * r1, z0o = -Math.sin(a0) * r1;
        const x1o = Math.cos(a1) * r1, z1o = -Math.sin(a1) * r1;
        // Front vertical riser facing inward toward the orchestra
        tg.style(row % 2 === 0 ? LIMESTONE : MARBLE_DARK);
        tg.quad([x1i, yb, z1i], [x0i, yb, z0i], [x0i, yt, z0i], [x1i, yt, z1i]);
        // Pale sunlit marble seat slab facing +y
        tg.style(row === 7 ? MARBLE_WARM : MARBLE);
        tg.quad([x1i, yt, z1i], [x0i, yt, z0i], [x0o, yt, z0o], [x1o, yt, z1o]);
      }
    }
    // Outer semicircular stone perimeter rim wall behind row 14
    const rimR = 42.2, rimY = 14.9;
    for (let k = 0; k < seg; k++) {
      const a0 = lerp(aStart, aEnd, k / seg), a1 = lerp(aStart, aEnd, (k + 1) / seg);
      const mx = Math.cos((a0 + a1) * 0.5) * rimR, mz = -Math.sin((a0 + a1) * 0.5) * rimR;
      const yaw = (a0 + a1) * 0.5 + Math.PI * 0.5;
      tg.at(mx, rimY - 3.5, mz, yaw, () => {
        tg.style(LIMESTONE);
        tg.box(0, 0, 0, 5.4, 5.1, 1.35);
      });
    }
    // 7 Radial Stepped Marble Aisles (klimakes) slicing cleanly through all 14 rows
    for (let k = 0; k < 7; k++) {
      const a = lerp(0.06 * Math.PI, 0.94 * Math.PI, k / 6);
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let s = 0; s < 26; s++) {
        const f = s / 25;
        const rad = lerp(14.6, 41.2, f);
        const sy = lerp(0.85, 14.3, f);
        tg.at(ca * rad, sy - 0.5, -sa * rad, a, () => {
          tg.style(MARBLE);
          tg.box(0, 0, 0, 1.35, 0.72, 1.25);
        });
      }
    }
    // Monumental stone retaining wing walls (analemmata) framing the open parodoi
    for (const s of [-1, 1]) {
      tg.style(LIMESTONE);
      for (let k = 0; k < 7; k++) {
        const rx2 = s * (16.5 + k * 3.8);
        const wh = 2.6 + k * 1.95;
        tg.box(rx2, -2.5, 2.2, 4.1, wh + 2.5, 1.6);
      }
    }
    // Classical Stone Stage Building (Proskenion + 2-story Skene facade with 3 arched portals)
    tg.style(MARBLE_DARK);
    tg.box(0, -2.5, 16.5, 34.0, 4.4, 7.6); // Raised proskenion stage platform
    tg.style(MARBLE);
    tg.box(0, 1.9, 16.5, 34.6, 0.32, 8.0);
    // 8 engaged Doric colonnettes along the stage front
    for (let i = 0; i < 8; i++) {
      const cx2 = -13.5 + (i * 27.0) / 7;
      tg.cylinder(cx2, 0.25, 12.6, 0.22, 0.18, 1.7, 8);
    }
    // Tall ashlar Skene backdrop wall with 3 recessed arched stage doorways (porta regia + side doors)
    const skZ = 19.4;
    tg.style(LIMESTONE);
    // Solid piers between 3 arched doorways
    for (const [px2, pw] of [[-12.2, 6.4], [-4.8, 4.4], [4.8, 4.4], [12.2, 6.4]]) {
      tg.box(px2, 2.2, skZ, pw, 9.2, 2.0);
    }
    // Upper frieze lintel over all 3 stage doorways + dark arched recesses
    tg.box(0, 7.4, skZ, 31.2, 4.0, 2.0);
    tg.style(SHADOW_REC);
    for (const dx2 of [-8.0, 0, 8.0]) {
      tg.box(dx2, 2.2, skZ - 0.1, dx2 === 0 ? 4.8 : 2.6, 5.2, 1.4);
    }
    // Engaged Marble Columns & Pediment Crown on the Skene Stage Facade
    for (const cx2 of [-10.5, -5.8, -2.9, 2.9, 5.8, 10.5]) {
      doricColumn(tg, cx2, 2.2, skZ - 1.15, 0.36, 0.28, 7.2, MARBLE);
    }
    tg.style(MARBLE);
    tg.box(0, 9.75, skZ - 0.4, 32.2, 1.2, 2.8);
    tg.box(0, 11.35, skZ, 32.8, 0.55, 2.6);
    // Flanking Paraskenia stone stage wings
    for (const s of [-1, 1]) {
      tg.style(LIMESTONE);
      tg.box(s * 16.2, 2.2, 15.6, 3.2, 7.8, 6.4);
      tg.style(MARBLE);
      tg.box(s * 16.2, 10.0, 15.6, 3.6, 0.55, 6.8);
    }
  });
  ctx.lamp(tx, THEATRE.y + 4.5, tz + 14, [1.0, 0.76, 0.42], 32, 0.65);
  ctx.lamp(tx, THEATRE.y + 8.0, tz - 22, [1.0, 0.78, 0.48], 26, 0.5);
}

// ---- Handcrafted Greek Wooden Kaiki Fishing Boat ----------------------------
function kaikiBoatGeometry(hullAccent, stripeCol) {
  const g = new Geo();
  // Double-ended Aegean wooden hull built with loft (7 cross-section stations stern -> bow)
  const stations = [
    [-4.3, 0.12, 0.35, 1.38],
    [-3.4, 0.88, -0.35, 1.12],
    [-1.8, 1.38, -0.58, 0.96],
    [0.0, 1.46, -0.62, 0.92],
    [1.8, 1.32, -0.54, 1.02],
    [3.4, 0.78, -0.28, 1.24],
    [4.4, 0.10, 0.45, 1.56],
  ];
  const rings = stations.map(([sx, hw, keelY, gunY]) => [
    [sx, gunY, -hw],
    [sx, lerp(keelY, gunY, 0.42), -hw * 0.86],
    [sx, lerp(keelY, gunY, 0.10), -hw * 0.44],
    [sx, keelY, 0],
    [sx, lerp(keelY, gunY, 0.10), hw * 0.44],
    [sx, lerp(keelY, gunY, 0.42), hw * 0.86],
    [sx, gunY, hw],
  ]);
  g.style(WHITE_CYC);
  g.loft(rings, { closed: false, caps: false, smooth: true, flip: true });
  // Painted colourful gunwale shear rails along both sides
  g.style(S(hullAccent, M.PAINT, 0.25));
  for (const s of [-1, 1]) {
    const railPts = stations.map(([sx, hw, , gunY]) => [sx, gunY + 0.06, s * hw]);
    g.tube(railPts, [0.11, 0.14], 5);
    const stripePts = stations.map(([sx, hw, keelY, gunY]) => [sx, lerp(keelY, gunY, 0.62), s * hw * 0.94]);
    g.style(S(stripeCol, M.PAINT, 0.25));
    g.tube(stripePts, [0.06, 0.09], 4);
    g.style(S(hullAccent, M.PAINT, 0.25));
  }
  // Curved timber bow & stern stemposts
  g.style(S(hullAccent, M.WOOD));
  g.tube([[4.15, 0.6, 0], [4.55, 1.85, 0]], 0.11, 5);
  g.tube([[-4.1, 0.55, 0], [-4.45, 1.65, 0]], 0.10, 5);
  // Warm planked timber deck
  g.style(S([0.48, 0.34, 0.18], M.BOARDS));
  const deck = [
    [-4.0, 0.88, 0], [-3.1, 0.88, 0.80], [-1.5, 0.84, 1.24], [1.5, 0.84, 1.20], [3.1, 0.92, 0.72],
    [4.1, 1.02, 0], [3.1, 0.92, -0.72], [1.5, 0.84, -1.20], [-1.5, 0.84, -1.24], [-3.1, 0.88, -0.80],
  ];
  g.polygon(deck, false);
  // Small traditional Greek wheelhouse cabin aft
  g.style(WHITE_CYC);
  g.box(-1.35, 0.84, 0, 2.05, 1.48, 1.68);
  g.style(S(hullAccent, M.PAINT, 0.25));
  g.box(-1.35, 2.32, 0, 2.25, 0.16, 1.88);
  g.style(S([0.08, 0.16, 0.24], M.GLASS));
  g.box(-0.31, 1.42, 0, 0.08, 0.62, 1.28);
  // Wooden mast, boom & warm masthead lantern
  g.style(TIMBER);
  g.cylinder(0.6, 0.84, 0, 0.10, 0.06, 4.9, 7);
  g.tube([[0.6, 3.6, 0], [-2.2, 4.2, 0]], 0.055, 5);
  g.style(LAMP_WARM);
  g.sphere(0.6, 5.8, 0, 0.12, 0.14, 0.12, 6, 5);
  // Stacked orange/yellow fishing nets & blue fish crates on foredeck
  g.style(S([0.82, 0.34, 0.08], M.FABRIC));
  g.sphere(2.05, 1.12, 0.22, 0.58, 0.32, 0.48, 7, 5);
  g.style(AEGEAN_BLUE);
  g.box(1.55, 0.86, -0.35, 0.62, 0.36, 0.48);
  return g;
}

// ---- Santorini Oia: 6 Cycladic Variants, 4 Windmills, Ammoudi Bay & Donkey Stairs ----
function santoriniOia(ctx, world) {
  const r = rng(5202);
  const { life } = world;

  const windmillSites=mills.map(([z,i])=>plot(z,i));
  const churchSites=churches.map(([z,i],j)=>({z,i,dome:j===1||j===7?TERRA_DOME:COBALT,scale:.94+.06*(j%4),sign:j===3?'grOia':null}));
  // ---- Variant 2: 10 Iconic Blue- & Terracotta-Domed Cycladic Churches with 3-Arch Kamponario ----
  for (const ch of churchSites) {
    const [x,y,z]=plot(ch.z,ch.i);
    const yaw=Math.PI/2;
    const sc = ch.scale;
    const w = 9.4 * sc, d = 10.6 * sc, h = 6.2 * sc;
    const g = ctx.geo(x, z), det = ctx.detail(x, z);
    ctx.block(x, z, w * 0.52, d * 0.52, yaw, y + h + 7.5 * sc);
    g.at(x, y - 12.0, z, yaw, () => {
      // Deep -12 m whitewashed retaining foundation & crisp sanctuary body
      walls(g, w, h + 12.0, d, WHITE_CYC, { plinth: null });
      // Barrel-vaulted cruciform sanctuary wings & parapet
      barrelVault(g, w * 0.62, d * 0.96, h + 12.0, 1.55 * sc, WHITE_CYC, 10);
      g.at(0, 0, 0, Math.PI * 0.5, () => barrelVault(g, d * 0.52, w * 0.96, h + 12.0, 1.35 * sc, WHITE_CYC, 10));
      // Tall cylindrical whitewashed drum with arched clerestory windows
      const rad = 3.15 * sc;
      const drumY = h + 12.0 + 1.05 * sc;
      g.style(WHITE_CYC);
      g.cylinder(0, drumY, 0, rad * 1.04, rad * 1.02, 2.35 * sc, 16);
      // Moulded white ring cornice at base of dome
      g.cylinder(0, drumY + 2.25 * sc, 0, rad * 1.12, rad * 1.08, 0.34 * sc, 16);
      // Clerestory recessed arched blue-framed windows around drum
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        g.at(Math.cos(a) * rad * 1.03, drumY + 0.65 * sc, Math.sin(a) * rad * 1.03, -a + Math.PI * 0.5, () => {
          g.style(COBALT);
          g.box(0, 0, 0, 0.62 * sc, 1.05 * sc, 0.14);
        });
      }
      // Vivid Cobalt-Blue or Cycladic Terracotta-Rose hemispherical dome + golden cross
      g.style(ch.dome);
      g.sphere(0, drumY + 2.45 * sc, 0, rad * 1.02, rad * 0.95, rad * 1.02, 16, 10, 0, Math.PI * 0.5);
      // Ribbed dome lantern finial & Orthodox cross
      g.style(WHITE_CYC);
      g.cylinder(0, drumY + 2.45 * sc + rad * 0.90, 0, 0.38 * sc, 0.28 * sc, 0.55 * sc, 10);
      g.style(GOLD);
      g.box(0, drumY + 2.45 * sc + rad * 0.90 + 0.5, 0, 0.18 * sc, 1.45 * sc, 0.18 * sc);
      g.box(0, drumY + 2.45 * sc + rad * 0.90 + 1.38, 0, 0.85 * sc, 0.18 * sc, 0.18 * sc);
      // Authentic 3-arch pierced Cycladic Bell-Tower (Kamponario) on seaward parapet edge!
      kamponario(g, w * 0.24, h + 11.9, d * 0.44, 0.85 * sc, WHITE_CYC);
    });
    det.at(x, y, z, yaw, () => {
      archedBlueDoor(det, 0, 0, d * 0.5, 1.35 * sc, 2.55 * sc, COBALT, WHITE_CYC);
      for (const side of [-1, 1]) {
        det.at(side * (w * 0.32), 0, d * 0.5 + 0.42, 0, () => pot(det, 0.95, TERRA_POT));
      }
      if (ch.sign && ctx.world.atlas[ch.sign]) {
        signBoard(det, ctx.world.atlas[ch.sign], -w * 0.22, 3.6 * sc, d * 0.5 + 0.14, 3.8, 0.78);
      }
    });
    ctx.lamp(x, y + 4.8 * sc, z, [1.0, 0.76, 0.38], 16, 0.65);
  }

  buildWalks(ctx);
  buildHotels(ctx,{barrelVault,archedBlueDoor,sunLounger});
  // ---- Variant 5: 4 Authentic Cycladic Windmills with Rotating 12-Spar Canvas Sails ----
  for (let idx = 0; idx < windmillSites.length; idx++) {
    const [wx, wy, wz] = windmillSites[idx];
    const yaw = seaYaw(wz);
    const g = ctx.geo(wx, wz);
    ctx.cyl(wx, wz, 4.4, wy + 15);
    g.at(wx, wy - 12.0, wz, yaw, () => {
      // Deep -12 m whitewashed cylindrical plinth + tapered stone drum
      g.style(WHITE_PLINTH);
      g.cylinder(0, 0, 0, 4.2, 3.85, 12.0, 16);
      g.style(WHITE_CYC);
      g.cylinder(0, 12.0, 0, 3.75, 3.15, 10.6, 16);
      // Stone entrance step & arched cobalt door facing inland/side
      g.style(COBALT);
      g.box(0, 12.1, -3.65, 1.15, 2.1, 0.25);
      // Deep-set upper blue shuttered lookout windows
      for (const side of [-1, 1]) g.box(side * 3.35, 17.8, 0, 0.22, 0.95, 0.75);
      // Conical thatched roof with timber eave ring & rear tail-pole brace
      g.style(TIMBER);
      g.cylinder(0, 22.4, 0, 3.45, 3.45, 0.26, 16);
      g.tube([[0, 21.8, -3.1], [0, 13.0, -5.6]], 0.14, 6);
      g.style(THATCH);
      g.cylinder(0, 22.65, 0, 3.55, 0.18, 3.8, 16);
      g.style(TIMBER);
      g.sphere(0, 26.5, 0, 0.28, 0.36, 0.28, 8, 6);
    });
    // Detailed 12-spar wooden sail wheel with billowing white triangular canvas sails (M.SAIL)
    const wg = new Geo();
    wg.style(DARK_WOOD);
    // Horizontal windshaft projecting out of local +z (facing seaward after mesh rotation)
    wg.at(0, 0, 0, 0, () => wg.cylinder(0, -1.6, 0, 0.34, 0.28, 2.2, 8), 1, Math.PI * 0.5, 0);
    const nSpars = 12, R = 5.6;
    const ringPts = [];
    for (let k = 0; k < nSpars; k++) {
      const a = (k / nSpars) * TAU;
      const cx2 = Math.cos(a), cy2 = Math.sin(a);
      ringPts.push([cx2 * R, cy2 * R, 0.38]);
      wg.style(TIMBER);
      wg.tube([[0, 0, 0.38], [cx2 * R, cy2 * R, 0.38]], [0.08, 0.055], 4);
      // Billowing double-sided white triangular canvas sail (M.SAIL) rigged to each spar
      const a2 = a + 0.34;
      const p0 = [cx2 * 1.15, cy2 * 1.15, 0.44];
      const p1 = [cx2 * (R - 0.12), cy2 * (R - 0.12), 0.44];
      const p2 = [Math.cos(a2) * (R * 0.88), Math.sin(a2) * (R * 0.88), 0.12];
      wg.style(S([0.95, 0.93, 0.88], M.SAIL));
      wg.triangle(p0, p1, p2);
      wg.triangle(p1, p0, p2);
    }
    ringPts.push(ringPts[0]);
    wg.style(S(C.rope, M.ROPE));
    wg.tube(ringPts, 0.032, 4, { caps: false });
    const mesh = ctx.mesh(wg, { name: 'windmill' + idx });
    const axOff = 3.35;
    mesh.position.set(wx + Math.sin(yaw) * axOff, wy + 8.6, wz + Math.cos(yaw) * axOff);
    mesh.rotation.y = yaw;
    const ph = idx * 1.45;
    ctx.on((t) => { mesh.rotation.z = t * 0.58 + ph; });
    ctx.lamp(wx, wy + 3.2, wz, [1.0, 0.72, 0.36], 12, 0.48);
  }

  // ---- Variant 6B: Ammoudi Bay Red-Rock Fishing Cove, Breakwater, Tavernas & Bobbing Kaiki Boats ----
  const hx = HARBOUR.x, hz = HARBOUR.z;
  const hg = ctx.geo(hx - 20, hz);
  const hdet = ctx.detail(hx - 20, hz);
  const hmic = ctx.micro(hx - 20, hz);

  // Solid ashlar stone harbour quay wall & curved breakwater jetty arm
  const quayArc = [
    [1684, -272], [1698, -264], [1702, -242], [1701, -218], [1692, -198], [1676, -194],
  ];
  for (let i = 0; i < quayArc.length - 1; i++) {
    const [ax2, az2] = quayArc[i], [bx2, bz2] = quayArc[i + 1];
    const len = Math.hypot(bx2 - ax2, bz2 - az2);
    const yaw = Math.atan2(-(bz2 - az2), bx2 - ax2);
    hg.at((ax2 + bx2) * 0.5, SEA - 7.5, (az2 + bz2) * 0.5, yaw, () => {
      hg.style(LIMESTONE);
      hg.box(0, 0, 0, len + 1.4, 9.4, 14.0);
      hg.style(MARBLE_WARM);
      hg.box(0, 9.4, 0, len + 1.6, 0.35, 14.4);
    });
  }
  // Curved stone breakwater pier arm + Cycladic harbour beacon lighthouse at pier head
  const pierPts = [[1698, -268], [1738, -256], [1746, -228]];
  for (let i = 0; i < pierPts.length - 1; i++) {
    const [ax2, az2] = pierPts[i], [bx2, bz2] = pierPts[i + 1];
    const len = Math.hypot(bx2 - ax2, bz2 - az2);
    const yaw = Math.atan2(-(bz2 - az2), bx2 - ax2);
    hg.at((ax2 + bx2) * 0.5, SEA - 8.5, (az2 + bz2) * 0.5, yaw, () => {
      hg.style(LIMESTONE);
      hg.box(0, 0, 0, len + 2.0, 10.2, 6.2);
      hg.style(WHITE_PLINTH);
      hg.box(0, 10.2, -2.5, len + 1.8, 0.85, 0.85);
    });
  }
  // White-and-cobalt harbour beacon lighthouse at the breakwater tip (1746, -228)
  hg.at(1746, SEA + 1.7, -228, 0, () => {
    hg.style(WHITE_CYC);
    hg.cylinder(0, 0, 0, 1.45, 1.12, 6.2, 12);
    hg.style(COBALT);
    hg.cylinder(0, 6.2, 0, 1.32, 1.32, 0.32, 12);
    hg.style(LAMP_WARM);
    hg.cylinder(0, 6.52, 0, 0.72, 0.72, 1.15, 10);
    hg.style(COBALT);
    hg.cylinder(0, 7.67, 0, 1.15, 0.08, 1.25, 12);
  });
  ctx.lamp(1746, SEA + 8.8, -228, [1.0, 0.82, 0.45], 24, 0.85);

  // 5 Colourful Seaside Fish Tavernas tucked under the red volcanic cliffs of Ammoudi Bay
  // (leaving a clear waterfront plaza gap at z = -234 for the Karavolades Donkey Stairs arrival!)
  const coveTavernas = [
    { x: 1689, z: -260, yaw: Math.PI * 0.5 + 0.22, col: CORAL_WALL, sign: 'grTaverna' },
    { x: 1692, z: -247, yaw: Math.PI * 0.5 + 0.08, col: WHITE_CYC, sign: 'grCafe' },
    { x: 1692, z: -222, yaw: Math.PI * 0.5 - 0.04, col: OCHRE_WALL, sign: 'grTaverna' },
    { x: 1689, z: -209, yaw: Math.PI * 0.5 - 0.16, col: WHITE_CYC, sign: null },
    { x: 1683, z: -197, yaw: Math.PI * 0.5 - 0.34, col: CORAL_WALL, sign: 'grCafe' },
  ];
  for (let i = 0; i < coveTavernas.length; i++) {
    const tv = coveTavernas[i];
    const ty2 = SEA + 1.9;
    ctx.block(tv.x, tv.z, 4.5, 5.2, tv.yaw, ty2 + 6.5);
    hg.at(tv.x, ty2 - 6.0, tv.z, tv.yaw, () => {
      walls(hg, 9.2, 10.6 + (i % 2) * 1.4, 6.4, tv.col, { plinth: null });
      flatRoof(hg, 9.2, 6.4, 10.6 + (i % 2) * 1.4, tv.col, { parapet: 0.48 });
      // Seaside timber dining pergola stretching right to the water's edge
      hg.style(TIMBER);
      for (const sx of [-4.0, 0, 4.0]) hg.cylinder(sx, 6.0, 6.6, 0.11, 0.10, 2.85, 6);
      hg.box(0, 8.85, 6.6, 8.6, 0.16, 0.18);
      for (let k = 0; k < 7; k++) hg.box(-3.8 + (k * 7.6) / 6, 8.98, 4.9, 0.10, 0.10, 3.8);
    });
    hdet.at(tv.x, ty2, tv.z, tv.yaw, () => {
      archedBlueDoor(hdet, 0, 0, 3.2, 1.15, 2.15, COBALT, tv.col);
      windowAt(hdet, -2.8, 1.7, 3.22, 0.9, 1.05, { frame: [0.06, 0.26, 0.72], shutter: [0.06, 0.26, 0.72], lit: 0.7 });
      windowAt(hdet, 2.8, 1.7, 3.22, 0.9, 1.05, { frame: [0.06, 0.26, 0.72], shutter: [0.06, 0.26, 0.72], lit: 0.7 });
      bougainvillea(hdet, 0, 3.05, 6.5, 7.6, 1.4, r);
      if (tv.sign && ctx.world.atlas[tv.sign]) signBoard(hdet, ctx.world.atlas[tv.sign], 0, 3.4, 3.34, 2.9, 0.68);
    });
    hmic.at(tv.x, ty2, tv.z, tv.yaw, () => {
      for (const tx3 of [-2.4, 0.2, 2.6]) {
        hmic.at(tx3, 0, 5.1, 0, () => {
          table(hmic, 0.44, 0.74, S(C.white, M.FABRIC));
          for (const a of [0.2, 2.3, 4.4]) hmic.at(Math.cos(a) * 0.78, 0, Math.sin(a) * 0.78, a, () => chair(hmic, AEGEAN_BLUE));
        });
      }
      hmic.at(-4.1, 0, 3.8, 0, () => pot(hmic, 0.9, TERRA_POT));
    });
    ctx.lamp(tv.x + 4.2, ty2 + 2.8, tv.z, [1.0, 0.68, 0.28], 14, 0.65);
  }

  // Quay mooring bollards, coiled hemp ropes, fish crates & hanging festoon lamps
  const bollardPts = [[1703, -258], [1704, -242], [1704, -225], [1701, -208], [1718, -260], [1736, -246]];
  for (const [bx2, bz2] of bollardPts) {
    hmic.at(bx2, SEA + 1.9, bz2, 0, () => {
      hmic.style(LIMESTONE);
      hmic.cylinder(0, 0, 0, 0.28, 0.22, 0.62, 8);
      hmic.sphere(0, 0.64, 0, 0.24, 0.14, 0.24, 8, 5);
      // Coiled hemp mooring rope beside bollard
      hmic.style(S(C.rope, M.ROPE));
      const coil = [];
      for (let k = 0; k <= 18; k++) {
        const a = (k / 18) * TAU * 2.2;
        const rad = 0.26 + (k / 18) * 0.24;
        coil.push([0.65 + Math.cos(a) * rad, 0.05 + (k / 18) * 0.04, Math.sin(a) * rad]);
      }
      hmic.tube(coil, 0.045, 5, { caps: false });
      hmic.at(-0.7, 0, 0.5, 0.4, () => crate(hmic, 0.72, 0.42, 0.52, AEGEAN_BLUE));
    });
  }
  // Catenary festive quay lighting cables draped between tavernas & breakwater
  for (let i = 0; i < coveTavernas.length - 1; i++) {
    const a = coveTavernas[i], b = coveTavernas[i + 1];
    const pts = cable(hmic, [a.x + 6.2, SEA + 4.9, a.z], [b.x + 6.2, SEA + 4.9, b.z], 0.55, 0.014);
    hmic.style(LAMP_WARM);
    for (let k = 1; k < pts.length - 1; k += 2) hmic.sphere(pts[k][0], pts[k][1] - 0.12, pts[k][2], 0.08, 0.10, 0.08, 6, 4);
  }

  // 5 Moored Greek Wooden Kaiki Fishing Boats gently bobbing in sheltered Ammoudi Bay
  const kaikiDefs = [
    { x: 1716, z: -246, yaw: 0.35, acc: [0.04, 0.22, 0.68], str: [0.76, 0.10, 0.08], sc: 1.0 },
    { x: 1720, z: -234, yaw: 0.18, acc: [0.74, 0.10, 0.08], str: [0.92, 0.74, 0.16], sc: 0.94 },
    { x: 1722, z: -221, yaw: -0.15, acc: [0.06, 0.46, 0.56], str: [0.04, 0.20, 0.62], sc: 1.06 },
    { x: 1718, z: -209, yaw: -0.42, acc: [0.05, 0.26, 0.74], str: [0.82, 0.34, 0.08], sc: 0.90 },
    { x: 1732, z: -236, yaw: 1.15, acc: [0.80, 0.44, 0.06], str: [0.04, 0.22, 0.66], sc: 0.98 },
  ];
  for (let i = 0; i < kaikiDefs.length; i++) {
    const kd = kaikiDefs[i];
    const boatMesh = ctx.mesh(kaikiBoatGeometry(kd.acc, kd.str), { name: 'kaiki' + i });
    boatMesh.scale.setScalar(kd.sc);
    const ph = i * 1.37;
    ctx.on((t) => {
      boatMesh.position.set(kd.x, SEA + Math.sin(t * 1.15 + ph) * 0.14, kd.z);
      boatMesh.rotation.set(Math.sin(t * 0.95 + ph) * 0.045, kd.yaw + Math.sin(t * 0.45 + ph) * 0.03, Math.cos(t * 1.05 + ph) * 0.055);
    });
  }
}

// ---- Nea Kameni Volcanic Caldera Islet: Basalt Crags & Smoking Fumaroles ----
function neaKameni(ctx, world) {
  const { fx } = world;
  const r = rng(5303);
  const { x: nx, z: nz } = NEA_KAMENI;
  const basalt = [0.09, 0.085, 0.085];
  const scoria = [0.22, 0.10, 0.08];
  // Jagged dark basalt boulders crowning the volcanic crater rim & lava ribs
  for (let i = 0; i < 48; i++) {
    const a = r() * TAU;
    const rad = r.range(24, 108);
    const rx = nx + Math.cos(a) * rad, rz = nz + Math.sin(a) * rad * 0.82;
    const ry = ctx.h(rx, rz);
    if (ry < SEA + 1.2) continue;
    rock(ctx, rx, rz, r.range(2.2, 6.2), r.chance(0.28) ? scoria : basalt, {
      y: ry, sink: 0.35, squash: r.range(0.85, 1.45), kind: i % 2 ? 'rock2' : 'rock',
    });
  }
  // Glowing geothermal sulfur/ember fissures & rising volcanic fumarole steam inside the crater!
  const cy = ctx.h(nx, nz);
  const g = ctx.geo(nx, nz);
  g.at(nx, cy, nz, 0, () => {
    g.style(S([0.92, 0.36, 0.05], M.EMBER, 0.4, 1.1));
    g.cylinder(0, -0.3, 0, 6.5, 4.2, 0.65, 10);
    g.style(S([0.78, 0.68, 0.14], M.ROCK, 0.4));
    g.cylinder(3.2, -0.2, -2.5, 3.2, 1.6, 0.9, 8);
  });
  if (fx) {
    fx.add(5, 'steam', nx, cy + 1.8, nz, { radius: 13, scale: 2.3, count: 16 });
    fx.add(5, 'steam', nx - 8, cy + 2.5, nz + 6, { radius: 8, scale: 1.7, count: 10 });
    const vy = ctx.h(1924, 292);
    fx.add(5, 'steam', 1924, vy + 1.4, 292, { radius: 7, scale: 1.5, count: 9 });
  }
}

// ---- Underwater Sunken Aegean Marble Temple (right behind Face B Aquarium Glass!) ----
function sunkenTemple(ctx, world) {
  const { life } = world;
  const sx = 1860, sz = halfWidth(sx) - 18, sy = Math.min(-18, ctx.h(sx, sz));
  const g = ctx.geo(sx, sz);
  const brightMarble = S([0.84, 0.86, 0.80], M.MARBLE, 0.25);
  const seaMarble = S([0.66, 0.74, 0.68], M.ASHLAR, 0.4);
  g.at(sx, sy, sz, -0.38, () => {
    // 3-step sunken marble stylobate
    g.style(seaMarble);
    g.box(0, -10.5, 0, 36, 12.2, 18);
    g.style(brightMarble);
    g.box(0, 1.7, 0, 33.5, 0.85, 16.0);
    g.box(0, 2.55, 0, 31.2, 0.75, 14.2);
    // Tall standing & broken fluted Doric columns clearly framed behind Face B glass
    for (const cx of [-12, -6, 0, 6, 12]) {
      doricColumn(g, cx, 3.3, -5.2, 1.05, 0.86, 12.0, brightMarble);
      if (cx === 6) {
        g.style(brightMarble);
        g.cylinder(cx, 3.3, 5.2, 1.05, 0.92, 6.2, 12);
      } else {
        doricColumn(g, cx, 3.3, 5.2, 1.05, 0.86, 12.0, brightMarble);
      }
    }
    // Architrave & glowing triangular marble pediment facing the aquarium glass
    g.style(brightMarble);
    g.box(-3, 15.6, -5.2, 26.5, 2.1, 2.2);
    g.box(-6, 15.6, 5.2, 19.5, 2.1, 2.2);
    g.box(-12, 15.6, 0, 2.2, 2.1, 13.0);
    // Iconic classical pediment rising underwater
    g.triangle([-12, 17.7, -6.8], [-12, 17.7, 6.8], [-12, 21.4, 0]);
    g.triangle([-12, 17.7, 6.8], [-12, 17.7, -6.8], [-12, 21.4, 0]);
    g.tube([[-12, 17.7, -7.1], [-12, 21.55, 0], [-12, 17.7, 7.1]], [0.55, 0.72], 4);
    // Fallen fluted column drums & sunken amphorae on the seabed
    g.at(11.5, 3.9, 4.2, 0.45, () => g.cylinder(0, 0, 0, 0.96, 0.88, 7.2, 12), 1, 1.52, 0);
    g.at(-15.5, 2.2, 5.4, -0.6, () => g.cylinder(0, 0, 0, 0.92, 0.88, 4.5, 10), 1, 1.48, 0.2);
    for (const [ax2, az2] of [[-4, 0.5], [3, -1.2], [8, 2.0]]) {
      g.at(ax2, 3.3, az2, ax2, () => pot(g, 1.4, TERRA_POT), 1, 0.35, 0.2);
    }
  });
  ctx.lamp(sx, sy + 12, sz + 6, [0.36, 0.88, 1.0], 30, 0.95);
  ctx.lamp(sx - 10, sy + 15, sz - 2, [0.55, 0.95, 1.0], 24, 0.72);
  // Swimming fish school & gliding sea turtle visible through the Aegean aquarium cut face!
  const r = ctx.rng;
  for (let i = 0; i < 42; i++) {
    const a0 = r() * TAU, rad = r.range(10, 44), alt = SEA - r.range(3.5, 16.5), sp = r.range(0.22, 0.44);
    life.custom(ctx, 'f', 'fish', (t, out) => {
      const a = a0 + t * sp;
      out.x = sx + Math.cos(a) * rad; out.z = sz + Math.sin(a) * rad * 0.75; out.y = alt + Math.sin(t * 1.4 + a0) * 0.85;
      out.yaw = Math.atan2(-Math.cos(a) * 0.75, -Math.sin(a));
    }, { tint: r.pick([[0.95, 0.78, 0.12], [0.14, 0.68, 0.96], [0.88, 0.36, 0.14], [0.22, 0.86, 0.72]]), scale: r.range(0.85, 1.55) });
  }
  life.custom(ctx, 'f', 'turtle', (t, out) => {
    const a = t * 0.18;
    out.x = sx + Math.cos(a) * 24; out.z = sz + Math.sin(a) * 18; out.y = SEA - 8.5 + Math.sin(t * 0.7) * 1.5;
    out.yaw = Math.atan2(-Math.cos(a) * 18, -Math.sin(a) * 24);
  }, { scale: 1.55 });
}

// ---- Buried Secret (Face A, w=5): Minoan Sea Grotto -------------------------
function minoanGrotto(ctx) {
  const f = cavityFrame(5);
  if (!f) return;
  const g = ctx.geo(f.px, f.pz);
  const lava = S([0.16, 0.08, 0.07], M.ROCK);
  const redCol = S([0.62, 0.11, 0.08], M.PAINT, 0.35);
  f.run(g, () => {
    caveShell(g, f, lava, { seed: 55, grow: 1.32, floor: -0.76 });
    // Iconic downward-tapering Knossos Minoan red columns & black cushion capitals
    for (const u of [-6.5, -2.2, 2.2, 6.5]) {
      g.style(redCol);
      g.cylinder(u, -f.hh * 0.75, -4.5, 0.42, 0.62, f.hh * 1.35, 12);
      g.style(S([0.04, 0.04, 0.05], M.PAINT));
      g.cylinder(u, f.hh * 0.56, -4.5, 0.76, 0.82, 0.45, 12);
      g.style(S([0.78, 0.64, 0.40], M.ASHLAR));
      g.box(u, f.hh * 0.98, -4.5, 1.85, 0.45, 1.85);
    }
    // Minoan stone altar with Horns of Consecration
    g.style(MARBLE_WARM);
    g.box(0, -f.hh * 0.75, -6.2, 3.2, 1.4, 1.6);
    for (const s of [-1, 1]) g.cylinder(s * 0.95, -f.hh * 0.75 + 1.4, -6.2, 0.28, 0.06, 1.4, 8);
    // Luminous sapphire subterranean sea pool
    g.style(S([0.04, 0.34, 0.72], M.WATER, 0.1, 0.35));
    g.box(0, -f.hh * 0.75, -f.depth * 0.5, f.hw * 1.9, 0.25, f.depth * 0.85);
    // Minoan terracotta pithoi amphorae
    for (const u of [-4.4, 0, 4.4]) g.at(u, -f.hh * 0.72, -3.2, 0, () => pot(g, 1.25, S([0.65, 0.34, 0.18], M.PLAIN, 0.7)));
  });
  for (const u of [-5, 0, 5]) chamberLamp(ctx, f, u, 1.0, 4.8, [1.0, 0.65, 0.28], 16, 1.0);
}

// ---- Whitewashed Island Stone Walls (Xerolithia) Dividing Inland Olive Groves ----
function xerolithiaWalls(ctx) {
  const wallStyle = S([0.84, 0.82, 0.77], M.ASHLAR, 0.55);
  const runs = [
    [[540, -110], [640, -95], [730, -125], [820, -105]],
    [[620, 140], [720, 165], [840, 148], [940, 172]],
    [[860, -160], [960, -145], [1070, -170], [1190, -150]],
    [[1250, -140], [1340, -165], [1420, -142]],
    [[1260, 195], [1350, 225], [1450, 190]],
    [[740, -20], [830, 15], [910, -12]],
  ];
  for (const seg of runs) {
    const pts = [];
    for (let i = 0; i < seg.length - 1; i++) {
      const [ax2, az2] = seg[i], [bx2, bz2] = seg[i + 1];
      const steps = 6;
      for (let k = (i === 0 ? 0 : 1); k <= steps; k++) {
        const px = lerp(ax2, bx2, k / steps), pz = lerp(az2, bz2, k / steps);
        if (Math.abs(pz) > halfWidth(px) - 20) continue;
        if (ISLAND_ROAD.near(px, pz).d < 9) continue;
        pts.push([px, ctx.h(px, pz), pz]);
      }
    }
    if (pts.length > 2) {
      const wg = ctx.geo(pts[0][0], pts[0][2]);
      stoneWall(wg, pts, { h: 1.05, t: 0.48, style: wallStyle });
    }
  }
}

export function greece(ctx, world) {
  const { water, life } = world;
  const r = ctx.rng;

  // Deep Sapphire Aegean Sea reaching outer rim & both radial cut faces (and filling Ammoudi Bay!)
  water.area(5, 'aegean', {
    x0: 1520, x1: 2200, z0: -920, z1: 920, step: 8, level: SEA,
    inside: (x, z) => x > calderaX(z) - 20 && ctx.h(x, z) < SEA + 0.3,
    shore: (x, z) => Math.max(0, x - calderaX(z)),
  });

  acropolisComplex(ctx);
  santoriniOia(ctx, world);
  neaKameni(ctx, world);
  sunkenTemple(ctx, world);
  minoanGrotto(ctx);
  xerolithiaWalls(ctx);

  // White Sailboats & Aegean Ferry gliding across the sapphire caldera
  const sailLoop = new Path(ctx, ovalPoints(2010, -194, 82, 256, 20), { closed: true, y: SEA });
  const o = {};
  for (let i = 0; i < 6; i++) {
    const s0 = i * (sailLoop.length / 6);
    const speed = i === 0 ? 5.2 : 3.2 + (i % 3) * 0.5;
    const pose = (t) => { sailLoop.at(s0 + speed * t, o, (i % 3 - 1) * 35); return { x: o.x, y: o.y, z: o.z, hx: o.hx, hz: o.hz, speed }; };
    life.drive(ctx, i === 0 ? 'ferry' : 'sailboat', sailLoop, { speed, offset: s0, lane: (i % 3 - 1) * 35, scale: i === 0 ? 0.78 : 1.02, tint: [0.94, 0.94, 0.92], bob: 0.12 });
    water.boat(5, pose, i === 0 ? 10 : 5.5, i === 0 ? 3.2 : 1.8);
    if (i === 1) world.heroes.aegeanSail = (t) => { const p = pose(t); return [p.x, p.y, p.z, p.hx, p.hz]; };
  }

  // Tourists at Acropolis, Amphitheatre, Santorini Oia & Ammoudi Bay; donkeys & cars on island road
  mill(life, ctx, ['man', 'woman', 'photog'], ACROPOLIS.x, ACROPOLIS.z, 44, 28, 52, { face: [ACROPOLIS.x + 14, ACROPOLIS.z + 12], act: [ACT.idle, ACT.idle, ACT.photo] });
  mill(life, ctx, ['man', 'woman', 'photog'], THEATRE.x, THEATRE.z - 6, 12, 10, 22, { face: [THEATRE.x, THEATRE.z + 18], act: [ACT.idle, ACT.photo] });
  mill(life, ctx, ['man', 'woman', 'beach', 'photog'], 1696, HARBOUR.z, 6, 26, 20, { y: SEA + 1.95, face: [1735, HARBOUR.z], act: [ACT.idle, ACT.photo] });

  const iRoad = new Path(ctx, streetLoop(linePoints(ISLAND_ROAD, 14,0,ISLAND_ROAD.length-120), 2.5), { closed: true });
  for (let i = 0; i < 8; i++) life.drive(ctx, r.pick(['car', 'hatch']), iRoad, { speed: r.range(7, 10.5), tint: r.pick([[0.90, 0.90, 0.88], [0.10, 0.30, 0.68], [0.76, 0.14, 0.12]]) });

  // Aegean gulls soaring over the caldera, Oia windmills & Nea Kameni volcano
  for (let i = 0; i < 18; i++) {
    const cx = 1820 + r.range(-180, 210), cz = r.range(-360, 360), rad = r.range(42, 98), alt = r.range(48, 122), ph = r() * TAU;
    life.custom(ctx, 'b', 'gull', (t, out) => {
      const a = ph + t * 0.28;
      out.x = cx + Math.cos(a) * rad; out.z = cz + Math.sin(a) * rad; out.y = alt + Math.sin(t + ph) * 3;
      out.yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
    }, { act: BACT.soar });
  }

  // Cypress avenues accenting the Acropolis Sacred Way & island road turns
  for (let s = 36; s < ISLAND_ROAD.length - 50; s += 28) {
    ISLAND_ROAD.at(s, o);
    if (o.x > calderaX(o.z) - 185) continue;
    for (const side of [-1, 1]) {
      const cx = o.x - o.tz * side * 9.5, cz = o.z + o.tx * side * 9.5;
      if (Math.abs(cz) < halfWidth(cx) - 12 && Math.hypot(cx - ACROPOLIS.x, cz - ACROPOLIS.z) > 105) {
        ctx.add('cypress', cx, null, cz, r() * TAU, r.range(0.95, 1.35));
      }
    }
  }

  // Mediterranean silvery-green olive groves, dark cypress clusters, scrub & coastal agave inland
  scatter(ctx, { x0: 250, x1: 1580, spacing: 18, seed: 606 }, (x, z, rng2) => {
    const y = ctx.h(x, z);
    if (y < 18 || x > Math.min(front(z)-146,calderaX(z) - 178)) return;
    if (Math.hypot(x - ACROPOLIS.x, z - ACROPOLIS.z) < 108) return;
    if (Math.hypot(x - THEATRE.x, z - THEATRE.z) < 54) return;
    if (ISLAND_ROAD.near(x, z).d < 9.5) return;
    const sp = rng2.pick(['olive', 'olive', 'olive', 'cypress', 'scrub', 'agave', 'lavender']);
    ctx.add(sp, x, y - 0.25, z, rng2() * TAU, rng2.range(0.82, 1.28));
  });
}
