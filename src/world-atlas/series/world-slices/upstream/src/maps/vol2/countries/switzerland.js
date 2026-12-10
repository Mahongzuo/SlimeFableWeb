// Switzerland: Sculpted Matterhorn & hanging glacier, glacial waterfall into turquoise Alpine lake,
// iconic 6-pier curved Landwasser limestone viaduct plunging into sheer rock tunnel portal,
// Zermatt station with Mondaine clock & Glacier Express train, 5 authentic Valais chalet/church/cableway archetypes,
// lakeside boathouse & jetty, terraced pastures with Simmental cows & dry-stone walls, and Alpine Crystal Cavern.
import { M } from '../../../world/geo.js';
import {
  S, C, walls, gableRoof, windowAt, doorAt, windowGrid, balconyAt, awning,
  bench, table, chair, umbrella, crate, barrel, lampPost, signBoard, picture, cable, post, fence,
} from '../../../world/kit.js';
import { CH, MATTERHORN, LAKE, VILLAGE, VIADUCT, STATION, STREAM, PASS_ROAD } from '../layout/switzerland.js';
import { Path, ACT, AACT, BACT } from '../../../world/life.js';
import { scatter } from '../../../world/vegetation.js';
import { rock, dryWall, cavityFrame, caveShell, chamberLamp, streetLoop, linePoints, ovalPoints, stroll, mill } from '../../../world/countries/common.js';
import { rng, TAU, lerp, clamp, smooth } from '../../../lib/math.js';
import { halfWidth } from '../../../layout/common.js';

const W = 4;

// Material palette — authentic Swiss Alpine limestone, sun-burnt Valais larch, honey pine & slate
const LIMESTONE = S([0.42, 0.41, 0.39], M.ASHLAR, 0.42);
const LIMESTONE_WARM = S([0.48, 0.45, 0.40], M.ASHLAR, 0.38);
const LIMESTONE_DARK = S([0.28, 0.28, 0.29], M.ASHLAR, 0.55);
const GRANITE = S([0.33, 0.34, 0.36], M.ROCK, 0.48);
const LARCH_DARK = S([0.16, 0.095, 0.052], M.BOARDS, 0.55);
const LARCH_MED = S([0.26, 0.15, 0.075], M.BOARDS, 0.48);
const PINE_HONEY = S([0.44, 0.28, 0.13], M.BOARDS, 0.42);
const TIMBER_BEAM = S([0.13, 0.075, 0.038], M.WOOD, 0.55);
const SLATE_ROOF = S([0.14, 0.145, 0.16], M.ROOF_TILE, 0.5);
const WHITE_PLASTER = S([0.84, 0.82, 0.78], M.PLASTER, 0.35);
const SHUTTER_GREEN = [0.055, 0.22, 0.10];
const SHUTTER_RED = [0.46, 0.06, 0.06];
const GERANIUM_RED = S([0.78, 0.045, 0.075], M.GARLAND, 0.25);
const GERANIUM_PINK = S([0.84, 0.20, 0.34], M.GARLAND, 0.25);
const FOLIAGE_BOX = S([0.055, 0.19, 0.045], M.GARLAND, 0.45);
const COPPER_PATINA = S([0.15, 0.32, 0.26], M.METAL, 0.42);
const STEEL_GALV = S([0.38, 0.40, 0.43], M.METAL, 0.35);
const DARK_IRON = S([0.09, 0.095, 0.105], M.METAL, 0.45);
const SWISS_RED = S([0.74, 0.035, 0.04], M.PAINT, 0.24);
const GOLD_TRIM = S([0.92, 0.68, 0.18], M.GOLD, 0.28);

const JACKETS = [
  [0.72, 0.04, 0.04], [0.04, 0.16, 0.52], [0.85, 0.50, 0.02],
  [0.04, 0.32, 0.14], [0.80, 0.18, 0.02], [0.12, 0.13, 0.16],
  [0.52, 0.04, 0.28], [0.05, 0.38, 0.44],
];

// Helper: wooden alpine water trough (Brunnen) with vertical spout & shimmering water
function alpineTrough(ctx, x, z, yaw = 0, len = 2.8) {
  const y = ctx.h(x, z);
  const d = ctx.detail(x, z);
  ctx.clear(x, z, len * 0.6 + 0.8, 1.4, yaw);
  ctx.block(x, z, len * 0.52, 0.65, yaw, y + 1.5);
  d.at(x, y, z, yaw, () => {
    // Stone base pads
    d.style(GRANITE);
    for (const sx of [-len * 0.35, len * 0.35]) d.box(sx, -0.15, 0, 0.45, 0.32, 0.95);
    // Hollowed dark-larch trough walls
    d.style(LARCH_DARK);
    d.box(0, 0.16, 0, len, 0.12, 0.88);
    for (const sz of [-0.38, 0.38]) d.box(0, 0.26, sz, len, 0.58, 0.12);
    for (const sx of [-len * 0.5 + 0.06, len * 0.5 - 0.06]) d.box(sx, 0.26, 0, 0.12, 0.58, 0.88);
    // Shimmering alpine water surface inside trough
    d.style(S([0.12, 0.48, 0.58], M.WATER, 0.12, 0.08));
    d.box(0, 0.72, 0, len - 0.24, 0.06, 0.64);
    // Carved wooden fountain pillar & bronze spout
    d.style(TIMBER_BEAM);
    d.rbox(-len * 0.5 - 0.24, -0.1, 0, 0.36, 1.95, 0.36, 0.04);
    d.box(-len * 0.5 - 0.24, 1.85, 0, 0.48, 0.10, 0.48);
    d.style(S([0.55, 0.44, 0.20], M.METAL, 0.4));
    d.tube([[-len * 0.5 - 0.06, 1.38, 0], [-len * 0.5 + 0.32, 1.32, 0]], 0.032, 6);
    // Thin clear water arc from spout into trough
    d.style(S([0.65, 0.86, 0.96], M.WATER, 0.1, 0.18));
    d.tube([[-len * 0.5 + 0.30, 1.31, 0], [-len * 0.5 + 0.44, 1.08, 0], [-len * 0.5 + 0.50, 0.75, 0]], 0.018, 5);
  });
}

// Helper: Swiss yellow Wanderweg hiking signpost with directional blades
function wanderwegSign(ctx, x, z, yaw = 0) {
  const y = ctx.h(x, z);
  const d = ctx.detail(x, z);
  d.at(x, y, z, yaw, () => {
    d.style(S(C.darkSteel, M.METAL));
    d.cylinder(0, -0.2, 0, 0.048, 0.042, 2.75, 7);
    d.style(S([0.92, 0.72, 0.04], M.PAINT, 0.28));
    // Two directional arrow blades pointing along trail
    d.box(0.36, 2.38, 0, 0.72, 0.15, 0.035);
    d.box(-0.32, 2.16, 0.06, 0.64, 0.15, 0.035);
    // Red-white-red mountain trail tip accent
    d.style(SWISS_RED);
    d.box(0.68, 2.38, 0, 0.10, 0.155, 0.04);
    d.box(-0.60, 2.16, 0.06, 0.10, 0.155, 0.04);
  });
}

// Helper: neatly stacked firewood cord shelter along chalet eave
function firewoodCord(g, x, y, z, len = 3.0) {
  g.style(TIMBER_BEAM);
  for (const sx of [-len * 0.48, len * 0.48]) g.box(x + sx, y, z, 0.09, 1.15, 0.55);
  // Slanted protective plank roof over log pile
  g.quad(
    [x - len * 0.52, y + 1.15, z + 0.34], [x + len * 0.52, y + 1.15, z + 0.34],
    [x + len * 0.52, y + 1.32, z - 0.30], [x - len * 0.52, y + 1.32, z - 0.30],
  );
  // Stacked split logs in alternating warm wood tones
  const rows = 5, cols = Math.max(4, Math.floor(len / 0.24));
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const lx = x - len * 0.44 + (col + 0.5 + (row & 1) * 0.18) * ((len * 0.88) / cols);
      const ly = y + 0.11 + row * 0.18;
      g.style(row % 2 === 0 ? S([0.38, 0.23, 0.11], M.WOOD) : S([0.48, 0.33, 0.17], M.WOOD));
      g.box(lx, ly, z, 0.17, 0.15, 0.46);
    }
  }
}

// Helper: geranium flowerbox with green leaf bed & vivid red/pink blooms
function flowerBox(g, x, y, z, w, { pink = false } = {}) {
  g.style(LARCH_DARK);
  g.box(x, y - 0.20, z, w, 0.20, 0.24);
  g.style(FOLIAGE_BOX);
  g.box(x, y - 0.02, z, w - 0.08, 0.16, 0.26);
  g.style(pink ? GERANIUM_PINK : GERANIUM_RED);
  const clumps = Math.max(2, Math.round(w / 0.55));
  for (let i = 0; i < clumps; i++) {
    const cx = x - w * 0.42 + (i + 0.5) * ((w * 0.84) / clumps);
    g.rbox(cx, y + 0.06, z + 0.03, 0.40, 0.26, 0.30, 0.08);
  }
}

// Helper: carved wooden Swiss chalet balcony with vertical slats & brackets
function swissBalcony(g, x, y, z, w, depth = 1.05, { flower = true, pink = false, timber = LARCH_MED } = {}) {
  // Heavy floor beam joists & deck planks
  g.style(TIMBER_BEAM);
  const nBr = Math.max(3, Math.round(w / 2.2));
  for (let i = 0; i <= nBr; i++) {
    const bx = x - w * 0.46 + (i / nBr) * w * 0.92;
    g.box(bx, y - 0.22, z + depth * 0.48, 0.14, 0.20, depth + 0.18);
    g.tube([[bx, y - 0.65, z + 0.04], [bx, y - 0.14, z + depth * 0.82]], 0.065, 4);
  }
  g.style(timber);
  g.box(x, y - 0.04, z + depth * 0.5, w, 0.10, depth);
  // Handrail & solid carved balustrade panels
  g.style(TIMBER_BEAM);
  g.box(x, y + 0.92, z + depth - 0.06, w + 0.08, 0.09, 0.11);
  for (const s of [-1, 1]) {
    g.box(x + s * (w * 0.5), y + 0.92, z + depth * 0.5, 0.09, 0.09, depth);
    g.box(x + s * (w * 0.5), y, z + depth - 0.06, 0.11, 0.96, 0.11);
  }
  g.style(timber);
  const slats = Math.max(6, Math.round(w / 0.32));
  for (let i = 0; i <= slats; i++) {
    const sx = x - w * 0.48 + (i / slats) * w * 0.96;
    g.box(sx, y + 0.06, z + depth - 0.06, 0.16, 0.86, 0.055);
  }
  for (const s of [-1, 1]) g.box(x + s * (w * 0.5), y + 0.06, z + depth * 0.5, 0.06, 0.86, depth - 0.1);
  if (flower) flowerBox(g, x, y + 0.95, z + depth + 0.08, w - 0.5, { pink });
}

// Helper: roof snow-guards & protruding purlin beams under deep chalet eaves
function chaletRoofDetails(g, w, d, y, rise, over) {
  const hw = w / 2 + over, hd = d / 2 + over;
  const slope = rise / (d / 2);
  // Protruding heavy timber purlins along both gable ends
  g.style(TIMBER_BEAM);
  for (const frac of [0.0, 0.42, 0.82]) {
    const py = y + rise * (1 - frac) - 0.22;
    const pz = frac * (d / 2);
    for (const sz of frac === 0 ? [0] : [-pz, pz]) {
      g.box(0, py, sz, w + over * 2 + 0.25, 0.22, 0.20);
    }
  }
  // Curved/angled timber brackets supporting the deep gable overhang
  for (const sx of [-1, 1]) {
    for (const frac of [0.35, 0.78]) {
      const bz = frac * (d / 2);
      const by = y + rise * (1 - frac) - 0.22;
      for (const sz of [-bz, bz]) {
        g.tube([[sx * (w / 2 - 0.05), by - 1.1, sz], [sx * (w / 2 + over * 0.85), by, sz]], 0.085, 4);
      }
    }
  }
  // Horizontal metal snow-guards near both eaves
  g.style(DARK_IRON);
  const sgZ = d / 2 + over * 0.42;
  const sgY = y - slope * (over * 0.42) + 0.16;
  for (const sz of [-sgZ, sgZ]) {
    g.box(0, sgY, sz, hw * 1.92, 0.07, 0.05);
    g.box(0, sgY + 0.14, sz, hw * 1.92, 0.06, 0.04);
  }
}

// =============================================================================
// 1. ICONIC 6-PIER CURVED LANDWASSER VIADUCT, TUNNEL PORTAL, ZERMATT STATION & GLACIER EXPRESS
// =============================================================================

function buildMondaineClock(g, x, y, z) {
  // Double-sided iconic Swiss railway clock (Mondaine): white illuminated dial, black ticks, red lollipop second hand
  g.style(STEEL_GALV);
  g.box(x, y + 0.52, z, 0.07, 0.55, 0.07);
  g.at(x, y, z, 0, () => {
    // Cylindrical steel housing (axis along X so both platform directions see a clock face)
    g.style(DARK_IRON);
    g.at(0, 0, 0, 0, () => g.cylinder(0, -0.14, 0, 0.54, 0.54, 0.28, 18), 1, 0, Math.PI / 2);
    for (const side of [-1, 1]) {
      const fx = side * 0.145;
      // Bright backlit white dial face
      g.style(S([0.96, 0.96, 0.94], M.LAMP, 0, 0.48));
      g.at(fx, 0, 0, 0, () => g.cylinder(0, -0.01, 0, 0.48, 0.48, 0.02, 18), 1, 0, Math.PI / 2);
      // 12 crisp black hour tick marks
      g.style(S(C.black, M.PAINT));
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * TAU;
        const rIn = h % 3 === 0 ? 0.30 : 0.35;
        const rOut = 0.44;
        const rm = (rIn + rOut) * 0.5;
        g.at(fx + side * 0.015, Math.sin(a) * rm, Math.cos(a) * rm, 0, () => {
          g.box(0, -0.02, 0, 0.014, h % 3 === 0 ? 0.045 : 0.028, rOut - rIn);
        }, 1, a, 0);
      }
      // Hour hand (pointing ~10 o'clock) & minute hand (~2 o'clock)
      g.tube([[fx + side * 0.02, 0, 0], [fx + side * 0.02, 0.20, -0.14]], 0.024, 4);
      g.tube([[fx + side * 0.022, 0, 0], [fx + side * 0.022, 0.26, 0.24]], 0.018, 4);
      // Iconic Mondaine RED second hand with circular lollipop disc!
      g.style(S([0.92, 0.04, 0.04], M.LAMP, 0, 0.35));
      g.tube([[fx + side * 0.028, 0.04, -0.03], [fx + side * 0.028, -0.32, 0.10]], 0.011, 4);
      g.sphere(fx + side * 0.03, -0.28, 0.09, 0.015, 0.055, 0.055, 8, 5);
    }
  });
}

function zermattStation(ctx, world, railPath, sStation) {
  const { life, fx } = world;
  const o = {};
  railPath.at(sStation, o);
  const yaw = o.yaw; // local +x along track, local +z right (SW), local -z left (NE, village side)
  // Place station platform & house on the village/north side (-z local) of the track
  const nx = o.hz, nz = -o.hx; // unit vector to left (-z local)
  const platDist = 4.9;
  const px = o.x + nx * platDist, pz = o.z + nz * platDist;
  const platY = o.y + 0.32; // raised platform just above rail level

  const g = ctx.geo(px, pz), d = ctx.detail(px, pz), m = ctx.micro(px, pz);
  ctx.clear(px, pz, 26, 12, yaw);
  ctx.block(px + nx * 6.5, pz + nz * 6.5, 11.5, 6.0, yaw, platY + 12);

  g.at(px, platY, pz, yaw, () => {
    // Stone-retained raised railway platform slab (44 m long × 6.2 m wide)
    g.style(LIMESTONE_DARK);
    g.box(0, -5.0, 0, 44, 5.0, 6.2, 'y');
    g.style(S([0.46, 0.45, 0.43], M.COBBLE));
    g.box(0, -0.02, 0, 44.2, 0.14, 6.35);
    // Yellow Swiss platform safety strip along trackside (+z edge)
    g.style(S([0.92, 0.74, 0.06], M.PAINT, 0.3));
    g.box(0, 0.13, 2.58, 43.6, 0.02, 0.22);

    // 2-storey Swiss Timber-and-Stone Station House set back on the platform (-z side)
    g.at(0, 0.12, -7.2, 0, () => {
      // Ashlar stone ground floor + warm larch timber upper floor
      walls(g, 19.0, 3.6, 9.4, LIMESTONE_WARM, { plinth: [0.30, 0.30, 0.32] });
      walls(g, 19.3, 3.2, 9.7, LARCH_MED, { y: 3.6, plinth: null });
      gableRoof(g, 19.4, 9.8, 6.8, 3.6, 1.65, SLATE_ROOF, { gable: LARCH_MED });
      chaletRoofDetails(g, 19.4, 9.8, 6.8, 3.6, 1.65);
      // Central timber roof dormer facing the tracks
      g.style(LARCH_MED);
      g.box(0, 7.2, 3.4, 4.4, 2.0, 2.6);
      g.at(0, 0, 3.4, Math.PI / 2, () => gableRoof(g, 2.8, 4.5, 9.2, 1.4, 0.45, SLATE_ROOF, { gable: LARCH_MED }));
      // Stone chimney
      g.style(LIMESTONE_DARK);
      g.rbox(-5.6, 7.6, -1.6, 1.05, 3.1, 1.05, 0.06);
      g.box(-5.6, 10.65, -1.6, 1.28, 0.18, 1.28);
    });

    // Covered wooden platform canopy running 34 m along the platform
    g.style(TIMBER_BEAM);
    for (let cx = -15; cx <= 15; cx += 5.0) {
      g.box(cx, 0.1, 0.85, 0.24, 3.55, 0.24);
      g.box(cx, 0.1, -2.4, 0.24, 4.05, 0.24);
      // Angled timber knee-braces supporting canopy rafters
      g.tube([[cx, 2.7, 0.85], [cx, 3.65, 1.95]], 0.08, 4);
      g.tube([[cx, 2.7, 0.85], [cx, 3.55, -0.35]], 0.08, 4);
      g.tube([[cx, 3.45, 2.25], [cx, 4.18, -2.55]], 0.11, 4);
    }
    // Canopy timber purlins & sloped dark slate roof
    g.box(0, 3.55, 0.85, 34.4, 0.22, 0.24);
    g.box(0, 4.08, -2.4, 34.4, 0.22, 0.24);
    g.style(SLATE_ROOF);
    g.quad([-17.4, 3.42, 2.42], [17.4, 3.42, 2.42], [17.4, 4.24, -2.65], [-17.4, 4.24, -2.65]);
    g.style(TIMBER_BEAM);
    g.quad([17.4, 3.30, 2.42], [-17.4, 3.30, 2.42], [-17.4, 4.12, -2.65], [17.4, 4.12, -2.65]);
    g.box(0, 3.28, 2.42, 34.8, 0.20, 0.12);
  });

  // Station details: windows, doors, blue chStation sign, chExpress sign, Mondaine clock, benches & luggage carts
  d.at(px, platY + 0.12, pz, yaw, () => {
    d.at(0, 0, -7.2, 0, () => {
      // Ground floor ticket hall doors & glowing windows facing platform (+z)
      for (const wx of [-6.8, -4.0, 4.0, 6.8]) {
        windowAt(d, wx, 1.95, 4.72, 1.35, 1.55, { frame: C.white, shutter: SHUTTER_GREEN, lit: 0.72 });
      }
      doorAt(d, -1.2, 4.79, 1.5, 2.45, { color: C.darkWood, frame: C.white });
      doorAt(d, 1.2, 4.79, 1.5, 2.45, { color: C.darkWood, frame: C.white });
      // Upper timber floor windows + wooden balcony with red geraniums
      for (const wx of [-7.0, -3.5, 0, 3.5, 7.0]) {
        windowAt(d, wx, 5.25, 4.86, 1.1, 1.25, { frame: C.white, shutter: SHUTTER_GREEN, lit: 0.55 });
      }
      swissBalcony(d, 0, 3.72, 4.85, 14.5, 0.95, { flower: true, timber: LARCH_MED });
      // Back & side windows
      windowGrid(d, 19.0, 9.4, 0.2, 2, 3.4, { frame: C.white, shutter: SHUTTER_GREEN, lit: 0.4 }, {
        r: rng(404), sides: 'BLR', spacing: 3.2, size: [1.0, 1.2], litChance: 0.45,
      });
    });

    // Hanging blue Swiss station sign (chStation) & Glacier Express sign (chExpress)
    if (ctx.world.atlas.chStation) {
      signBoard(d, ctx.world.atlas.chStation, 0, 2.95, 2.38, 4.6, 0.86, { emissive: 0.25, back: C.blue });
    }
    if (ctx.world.atlas.chExpress) {
      signBoard(d, ctx.world.atlas.chExpress, -8.5, 2.85, 2.35, 3.4, 0.68, { emissive: 0.22, back: C.red });
    }

    // Iconic hanging Swiss Railway Station Clock (Mondaine)
    buildMondaineClock(d, 7.6, 2.75, 1.55);

    // Platform benches & vintage lamp posts
    for (const bx of [-12.5, -5.2, 4.8, 12.2]) {
      d.at(bx, 0, -0.8, 0, () => bench(d, 2.1, S(C.wood, M.WOOD)));
    }
    for (const lx of [-19.5, 19.5]) {
      d.at(lx, 0, 0.5, 0, () => lampPost(d, { h: 4.1, arm: 0.6, glow: 0.85 }));
    }
  });

  // Micro props: wheeled wooden luggage carts piled with suitcases & skis!
  m.at(px, platY + 0.12, pz, yaw, () => {
    for (const [cx, cz, cyaw] of [[-11.2, 0.9, 0.12], [10.4, 0.6, -0.25]]) {
      m.at(cx, 0, cz, cyaw, () => {
        // Cart flatbed, spoked wheels & push-handle
        m.style(LARCH_MED);
        m.box(0, 0.26, 0, 1.75, 0.08, 0.92);
        m.style(DARK_IRON);
        for (const sx of [-0.62, 0.62]) for (const sz of [-0.42, 0.42]) {
          m.at(sx, 0.18, sz, 0, () => m.cylinder(0, -0.03, 0, 0.18, 0.18, 0.06, 10), 1, Math.PI / 2, 0);
        }
        m.tube([[-0.86, 0.30, -0.40], [-0.94, 1.05, -0.40], [-0.94, 1.05, 0.40], [-0.86, 0.30, 0.40]], 0.025, 5);
        // Stacked vintage leather suitcases
        m.style(S([0.34, 0.16, 0.06], M.PAINT, 0.4));
        m.rbox(-0.22, 0.34, 0, 0.78, 0.32, 0.54, 0.04);
        m.style(S([0.14, 0.22, 0.34], M.PAINT, 0.35));
        m.rbox(-0.18, 0.66, 0.04, 0.64, 0.26, 0.44, 0.04);
        m.style(S([0.52, 0.10, 0.08], M.PAINT, 0.35));
        m.rbox(0.42, 0.34, -0.05, 0.42, 0.46, 0.58, 0.04);
        // Propped alpine skis
        m.style(SWISS_RED);
        m.tube([[0.58, 0.34, 0.28], [0.78, 1.65, 0.34]], 0.024, 4);
        m.style(S([0.08, 0.24, 0.55], M.PAINT, 0.25));
        m.tube([[0.64, 0.34, 0.24], [0.84, 1.62, 0.30]], 0.024, 4);
      });
    }
  });

  // Warm station lights & gentle chimney smoke
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  const toW = (u, v) => [px + cosY * u + sinY * v, pz - sinY * u + cosY * v];
  for (const u of [-12, 0, 12]) {
    const [lx, lz] = toW(u, 0.5);
    ctx.lamp(lx, platY + 3.2, lz, [1.0, 0.74, 0.36], 14, 0.85);
  }
  const [smX, smZ] = toW(-5.6, -8.8);
  fx.add(W, 'smoke', smX, platY + 11.0, smZ, { radius: 0.32, scale: 0.65, count: 22 });

  // Waiting passengers on the station platform watching for the Glacier Express
  const r = rng(419);
  for (let i = 0; i < 16; i++) {
    const u = r.range(-17.5, 17.5);
    const v = r.range(-1.6, 1.6);
    const [wx, wz] = toW(u, v);
    const faceTrack = Math.atan2(o.hx, -o.hz) + r.range(-0.6, 0.6);
    life.person(ctx, r.pick(['hiker', 'photog', 'man', 'woman']), wx, platY + 0.14, wz, faceTrack, {
      act: r.pick([ACT.idle, ACT.idle, ACT.photo, ACT.wave]),
      tint: r.pick(JACKETS),
    });
  }
}

function viaductAndTrain(ctx, world) {
  const { life } = world;

  // Build exact railway spline: approach -> Zermatt Station -> 6-span curved Landwasser Viaduct -> deep cliff tunnel
  const pts = [];
  // 1. Hillside approach & straight station section (from (930, 28) through STATION (1030, 95) to (1124, 166))
  for (let i = 0; i < 10; i++) {
    const t = i / 10;
    pts.push([lerp(930, 1124, t), lerp(42.0, 51.0, t), lerp(28, 166, t)]);
  }
  // 2. Sweeping curved Landwasser Viaduct arc from West Abutment (1124, 166) to Sheer Rock Portal (1320, 338)
  const xA = 1124, zA = 166, yA = 51.0;
  const xB = 1320, zB = 338, yB = 56.5;
  const bow = 22.0; // graceful outward curve bowing SW (away from lake, concave toward lake & Matterhorn)
  const chordLen = Math.hypot(xB - xA, zB - zA);
  const bxN = -(zB - zA) / chordLen, bzN = (xB - xA) / chordLen; // SW normal (-0.66, +0.75)
  const NV = 28;
  for (let i = 0; i <= NV; i++) {
    const u = i / NV;
    const sb = Math.sin(u * Math.PI);
    const x = lerp(xA, xB, u) + bxN * bow * sb;
    const z = lerp(zA, zB, u) + bzN * bow * sb;
    const y = lerp(yA, yB, u) + sb * 0.8;
    pts.push([x, y, z]);
  }
  // 3. Tunnel interior extending 95 m deep into the sheer Landwasser cliff massif along exit tangent
  const pPrev = pts[pts.length - 2], pPort = pts[pts.length - 1];
  const exDx = pPort[0] - pPrev[0], exDz = pPort[2] - pPrev[2];
  const exLen = Math.hypot(exDx, exDz) || 1;
  const exTx = exDx / exLen, exTz = exDz / exLen;
  for (let k = 1; k <= 6; k++) {
    const d = k * 16;
    pts.push([pPort[0] + exTx * d, pPort[1] + d * 0.01, pPort[2] + exTz * d]);
  }

  const railPath = new Path(ctx, pts, { closed: false, smooth: false });

  // Locate arc-lengths along railPath for Station, Viaduct start, and Tunnel Portal
  const findS = (tx, tz) => {
    let bestS = 0, bestD = 1e9;
    const q = {};
    for (let s = 0; s <= railPath.length; s += 2) {
      railPath.at(s, q);
      const dd = Math.hypot(q.x - tx, q.z - tz);
      if (dd < bestD) { bestD = dd; bestS = s; }
    }
    return bestS;
  };
  const sStation = findS(STATION.x, STATION.z);
  const sViaStart = findS(xA, zA);
  const sPortal = findS(xB, zB);

  // Build Zermatt Station alongside the straight station section
  zermattStation(ctx, world, railPath, sStation);

  // ---- Approach embankment & track from s = 0 to sViaStart ----
  const o = {};
  for (let s = 4; s < sViaStart; s += 6) {
    railPath.at(s, o);
    const g = ctx.geo(o.x, o.z);
    g.at(o.x, o.y, o.z, o.yaw, () => {
      // Stone retaining ballast embankment down into hillside
      g.style(GRANITE);
      g.box(0, -3.2, 0, 6.4, 3.0, 4.6, 'y');
      g.style(S([0.24, 0.23, 0.22], M.COBBLE));
      g.box(0, -0.25, 0, 6.3, 0.30, 3.4);
      // Wooden sleepers & twin steel rails
      g.style(TIMBER_BEAM);
      for (let rx = -2.4; rx <= 2.4; rx += 1.2) g.box(rx, 0.04, 0, 0.24, 0.14, 2.25);
      g.style(STEEL_GALV);
      for (const sz of [-0.66, 0.66]) g.box(0, 0.18, sz, 6.2, 0.12, 0.09);
    });
  }

  // ---- 6-Span Curved Landwasser Limestone Viaduct (sViaStart .. sPortal) ----
  const N_SPANS = 6;
  const spanLen = (sPortal - sViaStart) / N_SPANS;
  const halfW = 2.95;        // viaduct masonry half-width (5.9 m full width)
  const pierHalfS = 2.45;    // pier half-length along track at impost level
  const archClear = spanLen - pierHalfS * 2;
  const archR = Math.min(archClear * 0.48, 15.8); // true semi-circular vault radius (~15.8 m!)

  // 1. Build 6 Tall Battered Tapered Limestone Piers (k = 0..5) + West Abutment Wall
  const pierS = [];
  for (let k = 0; k <= N_SPANS; k++) pierS.push(sViaStart + k * spanLen);

  for (let k = 0; k < N_SPANS; k++) {
    const sk = pierS[k];
    railPath.at(sk, o);
    const gy = ctx.h(o.x, o.z);
    const yImp = o.y - archR - 2.3; // springing cornice elevation
    const shaftH = Math.max(8, yImp - (gy - 4.0));
    const g = ctx.geo(o.x, o.z);

    g.at(o.x, 0, o.z, o.yaw, () => {
      // Tapered battered 4-sided masonry pier shaft lofted from deep gorge bedrock up to impost
      const makeRing = (yy, hs, hw) => [[-hs, yy, hw], [hs, yy, hw], [hs, yy, -hw], [-hs, yy, -hw]];
      const yFootBot = gy - 5.0;
      const yFootTop = gy + 2.2;
      const batter = clamp(shaftH * 0.048, 0.6, 2.2);
      const baseHS = pierHalfS + batter;
      const baseHW = halfW + 0.32 + batter * 1.15;

      // Stepped dressed stone footing plinth anchored deep in gorge rock
      g.style(LIMESTONE_DARK);
      g.loft([
        makeRing(yFootBot, baseHS + 0.75, baseHW + 0.85),
        makeRing(yFootTop, baseHS + 0.45, baseHW + 0.55),
        makeRing(yFootTop + 0.4, baseHS, baseHW),
      ], { closed: true, caps: true, smooth: false, flip: false });

      // Main battered tapered limestone pier shaft
      g.style(LIMESTONE);
      g.loft([
        makeRing(yFootTop + 0.35, baseHS, baseHW),
        makeRing(lerp(yFootTop, yImp - 0.7, 0.5), lerp(baseHS, pierHalfS, 0.5), lerp(baseHW, halfW + 0.25, 0.5)),
        makeRing(yImp - 0.7, pierHalfS, halfW + 0.25),
      ], { closed: true, caps: false, smooth: false, flip: false });

      // Subtle projecting horizontal ashlar belt courses every ~9 m up tall gorge piers
      g.style(LIMESTONE_WARM);
      for (let yy = yFootTop + 7.5; yy < yImp - 4.0; yy += 9.0) {
        const f = clamp((yy - yFootTop) / Math.max(1, yImp - yFootTop), 0, 1);
        const cs = lerp(baseHS, pierHalfS, f) + 0.16;
        const cw = lerp(baseHW, halfW + 0.25, f) + 0.16;
        g.box(0, yy, 0, cs * 2, 0.55, cw * 2);
      }

      // Bold projecting carved stone IMPOST CORNICE where the semi-circular arches spring
      g.style(LIMESTONE_WARM);
      g.rbox(0, yImp - 0.85, 0, (pierHalfS + 0.48) * 2, 0.95, (halfW + 0.68) * 2, 0.12);

      // Upper spandrel pilaster between adjacent arches rising up to deck cornice
      g.style(LIMESTONE);
      g.box(0, yImp + 0.05, 0, pierHalfS * 2 + 0.2, o.y - 1.15 - yImp, halfW * 2 + 0.18);

      // Projecting corbelled stone REFUGE BAYS on both sides of the parapet above every pier!
      for (const sz of [-1, 1]) {
        g.style(LIMESTONE_WARM);
        // Stepped stone corbels supporting the refuge bay floor
        g.box(0, o.y - 2.35, sz * (halfW + 0.26), 2.8, 0.55, 0.55);
        g.box(0, o.y - 1.82, sz * (halfW + 0.46), 3.3, 0.58, 0.95);
        g.box(0, o.y - 1.25, sz * (halfW + 0.62), 3.7, 0.52, 1.28);
        // Refuge bay side & outer parapet walls
        g.style(LIMESTONE);
        g.box(0, o.y - 0.75, sz * (halfW + 1.05), 3.7, 1.95, 0.38);
        for (const sx of [-1.68, 1.68]) g.box(sx, o.y - 0.75, sz * (halfW + 0.52), 0.36, 1.95, 1.15);
      }
    });
    ctx.block(o.x, o.z, pierHalfS + 0.8, halfW + 1.1, o.yaw, o.y + 1.8);
  }

  // 2. Build 6 True Semi-Circular Arched Stone Vaults following the horizontal curve!
  const ARCH_SEGS = 16;
  const p0 = {}, p1 = {};
  for (let k = 0; k < N_SPANS; k++) {
    const sA = pierS[k] + pierHalfS - 0.25;
    const sB = (k === N_SPANS - 1 ? sPortal + 1.2 : pierS[k + 1] - pierHalfS + 0.25);
    railPath.at(sA, p0);
    railPath.at(sB, p1);
    const yImpA = p0.y - archR - 2.3;
    const yImpB = p1.y - archR - 2.3;

    const midS = (sA + sB) * 0.5;
    const mp = {};
    railPath.at(midS, mp);
    const g = ctx.geo(mp.x, mp.z);

    // Precompute curved ring vertices along the semi-circular arch
    const L_in = [], R_in = [], L_out = [], R_out = [], L_top = [], R_top = [];
    for (let i = 0; i <= ARCH_SEGS; i++) {
      const th = (i / ARCH_SEGS) * Math.PI;
      const frac = 0.5 * (1 - Math.cos(th));
      const si = lerp(sA, sB, frac);
      railPath.at(si, o);
      // Right-hand perpendicular normal to curved track tangent
      const nx = -o.hz, nz = o.hx;
      const ySof = lerp(yImpA, yImpB, frac) + archR * Math.sin(th);
      const yTop = o.y - 1.15;
      const yExt = Math.min(yTop, ySof + 1.18);

      L_in.push([o.x - nx * halfW, ySof, o.z - nz * halfW]);
      R_in.push([o.x + nx * halfW, ySof, o.z + nz * halfW]);
      L_out.push([o.x - nx * (halfW + 0.20), yExt, o.z - nz * (halfW + 0.20)]);
      R_out.push([o.x + nx * (halfW + 0.20), yExt, o.z + nz * (halfW + 0.20)]);
      L_top.push([o.x - nx * halfW, yTop, o.z - nz * halfW]);
      R_top.push([o.x + nx * halfW, yTop, o.z + nz * halfW]);
    }

    for (let i = 0; i < ARCH_SEGS; i++) {
      // Curved arched stone soffit barrel (facing downward into gorge)
      g.style(LIMESTONE_DARK);
      g.quad(L_in[i], L_in[i + 1], R_in[i + 1], R_in[i]);

      // Solid dressed stone spandrel walls rising from arch extrados to deck cornice on both faces
      g.style(LIMESTONE);
      g.quad(L_in[i + 1], L_in[i], L_top[i], L_top[i + 1]);
      g.quad(R_in[i], R_in[i + 1], R_top[i + 1], R_top[i]);

      // Projecting dressed stone VOUSSOIR arch rings on both bridge faces (alternating warm/cool stones + proud keystone)
      const isKeystone = (i === Math.floor(ARCH_SEGS / 2) - 1 || i === Math.floor(ARCH_SEGS / 2));
      g.style(isKeystone ? LIMESTONE_WARM : (i % 2 === 0 ? LIMESTONE_WARM : LIMESTONE_DARK));
      const vOff = isKeystone ? 0.30 : 0.18;
      // Left face proud voussoir face & soffit step
      const aL0 = [L_in[i][0] + (L_out[i][0] - L_in[i][0]) * (vOff / 0.20), L_in[i][1], L_in[i][2] + (L_out[i][2] - L_in[i][2]) * (vOff / 0.20)];
      const aL1 = [L_in[i + 1][0] + (L_out[i + 1][0] - L_in[i + 1][0]) * (vOff / 0.20), L_in[i + 1][1], L_in[i + 1][2] + (L_out[i + 1][2] - L_in[i + 1][2]) * (vOff / 0.20)];
      const bL0 = [aL0[0], L_out[i][1] + (isKeystone ? 0.28 : 0), aL0[2]];
      const bL1 = [aL1[0], L_out[i + 1][1] + (isKeystone ? 0.28 : 0), aL1[2]];
      g.quad(aL1, aL0, bL0, bL1);
      g.quad(L_in[i], L_in[i + 1], aL1, aL0);
      // Right face proud voussoir face & soffit step
      const aR0 = [R_in[i][0] + (R_out[i][0] - R_in[i][0]) * (vOff / 0.20), R_in[i][1], R_in[i][2] + (R_out[i][2] - R_in[i][2]) * (vOff / 0.20)];
      const aR1 = [R_in[i + 1][0] + (R_out[i + 1][0] - R_in[i + 1][0]) * (vOff / 0.20), R_in[i + 1][1], R_in[i + 1][2] + (R_out[i + 1][2] - R_in[i + 1][2]) * (vOff / 0.20)];
      const bR0 = [aR0[0], R_out[i][1] + (isKeystone ? 0.28 : 0), aR0[2]];
      const bR1 = [aR1[0], R_out[i + 1][1] + (isKeystone ? 0.28 : 0), aR1[2]];
      g.quad(aR0, aR1, bR1, bR0);
      g.quad(aR0, aR1, R_in[i + 1], R_in[i]);
    }
  }

  // 3. Continuous Curved Viaduct Deck Cornice, Stone Parapets, Gravel Ballast, Sleepers & Steel Rails
  const deckStep = 4.6;
  for (let s = sViaStart; s <= sPortal + 1.5; s += deckStep) {
    railPath.at(s, o);
    const g = ctx.geo(o.x, o.z);
    g.at(o.x, o.y, o.z, o.yaw, () => {
      // Projecting carved limestone deck cornice slab
      g.style(LIMESTONE_WARM);
      g.box(0, -1.25, 0, deckStep + 0.6, 0.58, halfW * 2 + 0.72);
      // Solid deck bed
      g.style(LIMESTONE);
      g.box(0, -0.70, 0, deckStep + 0.5, 0.55, halfW * 2 + 0.12);
      // Continuous stone parapet walls & chamfered limestone coping on both sides
      for (const sz of [-(halfW - 0.16), halfW - 0.16]) {
        g.style(LIMESTONE);
        g.box(0, -0.15, sz, deckStep + 0.5, 1.12, 0.44);
        g.style(LIMESTONE_WARM);
        g.box(0, 0.96, sz, deckStep + 0.52, 0.16, 0.54);
      }
      // Crushed gravel track ballast bed
      g.style(S([0.23, 0.22, 0.21], M.COBBLE));
      g.box(0, -0.22, 0, deckStep + 0.4, 0.28, 3.6);
      // Closely spaced wooden railway sleepers
      g.style(TIMBER_BEAM);
      for (let rx = -1.8; rx <= 1.8; rx += 1.2) g.box(rx, 0.04, 0, 0.24, 0.13, 2.25);
      // Twin gleaming steel rails (metre-gauge Rhaetian Railway)
      g.style(STEEL_GALV);
      for (const sz of [-0.66, 0.66]) g.box(0, 0.17, sz, deckStep + 0.4, 0.12, 0.09);
    });
    ctx.block(o.x, o.z, deckStep * 0.55, halfW + 0.35, o.yaw, o.y + 1.4);
  }

  // 4. Swiss Overhead Electric Catenary Masts, Registration Cantilevers & Twin Contact/Messenger Wires
  const catMasts = [];
  for (let s = sStation - 34; s < sPortal - 4; s += spanLen) {
    // Align viaduct masts directly on the pier refuge bays!
    const sm = s < sViaStart - 5 ? s : sViaStart + Math.round((s - sViaStart) / spanLen) * spanLen;
    if (catMasts.length && Math.abs(sm - catMasts[catMasts.length - 1].s) < 12) continue;
    railPath.at(sm, o);
    const nx = -o.hz, nz = o.hx; // SW side (+z local)
    const mx = o.x + nx * (halfW + 0.45), mz = o.z + nz * (halfW + 0.45);
    catMasts.push({ s: sm, x: o.x, y: o.y, z: o.z, mx, mz, yaw: o.yaw });

    const d = ctx.detail(o.x, o.z);
    d.at(o.x, o.y, o.z, o.yaw, () => {
      const mZ = halfW + 0.42;
      d.style(STEEL_GALV);
      // Galvanized H-beam mast mounted on pier corbel / embankment
      d.box(0, -0.4, mZ, 0.22, 7.3, 0.22);
      // Cantilevered registration arm & diagonal tie reaching over track center
      d.tube([[0, 6.45, mZ], [0, 6.25, 0]], 0.042, 5);
      d.tube([[0, 5.15, mZ], [0, 5.35, -0.35]], 0.036, 5);
      d.tube([[0, 6.25, 0.6], [0, 5.20, 0]], 0.025, 4);
      // Ceramic white insulators
      d.style(S(C.white, M.PAINT, 0.2));
      d.cylinder(0, 6.18, mZ - 0.55, 0.075, 0.075, 0.28, 7);
      d.cylinder(0, 5.15, mZ - 0.55, 0.075, 0.075, 0.28, 7);
    });
  }
  // Span catenary messenger wire & contact wire between consecutive masts + into tunnel portal
  railPath.at(sPortal + 2, o);
  catMasts.push({ s: sPortal + 2, x: o.x, y: o.y, z: o.z });
  for (let i = 0; i < catMasts.length - 1; i++) {
    const a = catMasts[i], b = catMasts[i + 1];
    const d = ctx.detail((a.x + b.x) * 0.5, (a.z + b.z) * 0.5);
    // Taut lower contact wire & sagging upper messenger wire
    cable(d, [a.x, a.y + 5.15, a.z], [b.x, b.y + 5.15, b.z], 0.06, 0.018, DARK_IRON, 8);
    cable(d, [a.x, a.y + 6.22, a.z], [b.x, b.y + 6.22, b.z], 0.42, 0.018, DARK_IRON, 8);
    // Vertical catenary droppers
    d.style(DARK_IRON);
    for (const f of [0.25, 0.5, 0.75]) {
      const dx = lerp(a.x, b.x, f), dz = lerp(a.z, b.z, f);
      const yLo = lerp(a.y, b.y, f) + 5.15 - 0.06 * 4 * f * (1 - f);
      const yHi = lerp(a.y, b.y, f) + 6.22 - 0.42 * 4 * f * (1 - f);
      d.tube([[dx, yLo, dz], [dx, yHi, dz]], 0.011, 3);
    }
  }

  // 5. Carved Sheer Rock Tunnel Portal built directly into the vertical limestone cliff at sPortal!
  railPath.at(sPortal, o);
  const tg = ctx.geo(o.x, o.z), td = ctx.detail(o.x, o.z);
  const portalR = 3.25;
  const portalSpringY = 3.1;
  tg.at(o.x, o.y, o.z, o.yaw, () => {
    // Deep battered stone abutment base descending from tunnel threshold down the sheer cliff wall
    tg.style(LIMESTONE_DARK);
    tg.box(3.5, -42, 0, 10.5, 41.5, 11.2, 'y');

    // Rusticated limestone portal pilasters & heavy angled wing walls anchored into cliff rock
    tg.style(LIMESTONE);
    for (const sz of [-1, 1]) {
      tg.rbox(1.5, -1.5, sz * 4.55, 4.8, 9.8, 2.7, 0.14);
      // Stepped battered outer cliff wing buttress
      tg.rbox(2.8, -6.0, sz * 6.9, 6.2, 13.5, 2.4, 0.18);
    }
    // Upper stone portal entablature & stepped parapet coping over the arch
    tg.style(LIMESTONE_WARM);
    tg.rbox(1.6, 6.9, 0, 5.0, 2.1, 12.2, 0.12);
    tg.rbox(1.5, 8.9, 0, 5.6, 0.75, 12.8, 0.10);

    // True semi-circular arched stone tunnel mouth (14 radiating dressed stone voussoirs + oversized keystone!)
    const V_N = 14;
    for (let i = 0; i < V_N; i++) {
      const a0 = (i / V_N) * Math.PI, a1 = ((i + 1) / V_N) * Math.PI;
      const isKey = (i === 6 || i === 7);
      const rIn = portalR;
      const rOut = portalR + (isKey ? 1.38 : 1.05);
      const xFace = isKey ? -1.18 : -0.98;
      const z0i = Math.cos(a0) * rIn, y0i = portalSpringY + Math.sin(a0) * rIn;
      const z1i = Math.cos(a1) * rIn, y1i = portalSpringY + Math.sin(a1) * rIn;
      const z0o = Math.cos(a0) * rOut, y0o = portalSpringY + Math.sin(a0) * rOut;
      const z1o = Math.cos(a1) * rOut, y1o = portalSpringY + Math.sin(a1) * rOut;

      tg.style(isKey ? LIMESTONE_WARM : (i % 2 === 0 ? LIMESTONE_WARM : LIMESTONE_DARK));
      // Front voussoir face facing -x (out onto viaduct)
      tg.quad([xFace, y0i, z0i], [xFace, y0o, z0o], [xFace, y1o, z1o], [xFace, y1i, z1i]);
      // Inner curved stone vault ring entering the tunnel
      tg.quad([xFace, y0i, z0i], [xFace, y1i, z1i], [3.6, y1i, z1i], [3.6, y0i, z0i]);
      // Top outer edge of voussoir
      tg.quad([xFace, y0o, z0o], [3.6, y0o, z0o], [3.6, y1o, z1o], [xFace, y1o, z1o]);
    }

    // Deep pitch-black arched tunnel interior bore (24 m deep into the cliff)
    tg.style(S([0.012, 0.013, 0.018], M.PLAIN));
    // Dark side walls & back plug well inside tunnel
    for (const sz of [-1, 1]) tg.box(12.0, -0.5, sz * (portalR + 0.05), 22.0, portalSpringY + 0.7, 0.25);
    tg.box(22.5, -0.5, 0, 0.6, portalSpringY + portalR + 0.8, portalR * 2.1);
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * Math.PI, a1 = ((i + 1) / 10) * Math.PI;
      const z0 = Math.cos(a0) * (portalR - 0.05), y0 = portalSpringY + Math.sin(a0) * (portalR - 0.05);
      const z1 = Math.cos(a1) * (portalR - 0.05), y1 = portalSpringY + Math.sin(a1) * (portalR - 0.05);
      tg.quad([1.2, y0, z0], [1.2, y1, z1], [22.8, y1, z1], [22.8, y0, z0]);
    }
  });

  // Swiss railway signal mast & glowing green/amber lamps guarding the tunnel portal
  td.at(o.x, o.y, o.z, o.yaw, () => {
    td.style(DARK_IRON);
    td.box(-3.6, -1.0, -3.55, 0.20, 5.4, 0.20);
    // White-bordered black Swiss main signal shield
    td.style(S(C.white, M.PAINT, 0.25));
    td.box(-3.72, 3.25, -3.55, 0.08, 1.45, 0.68);
    td.style(S(C.black, M.PAINT, 0.35));
    td.box(-3.77, 3.31, -3.55, 0.06, 1.32, 0.56);
    // Glowing green proceed aspect & lower amber aspect
    td.style(S([0.10, 0.96, 0.32], M.LAMP, 0, 1.4));
    td.sphere(-3.82, 4.22, -3.55, 0.05, 0.13, 0.13, 8, 5);
    td.style(S([0.96, 0.68, 0.08], M.LAMP, 0, 0.95));
    td.sphere(-3.82, 3.68, -3.55, 0.05, 0.11, 0.11, 8, 5);
  });
  ctx.lamp(o.x - o.hx * 4 + o.hz * 3.5, o.y + 4.1, o.z - o.hz * 4 - o.hx * 3.5, [0.22, 1.0, 0.42], 9, 0.65);

  // Craggy cliff boulders framing the tunnel portal cleanly into the vertical limestone cliff
  const cr = rng(477);
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const u = cr.range(-2, 14);
    const v = side * cr.range(5.5, 16.5);
    const rx = o.x + o.hx * u - o.hz * v;
    const rz = o.z + o.hz * u + o.hx * v;
    const ry = o.y + cr.range(-10, 18);
    rock(ctx, rx, rz, cr.range(2.2, 5.4), [0.28, 0.28, 0.29], { y: ry, kind: i % 3 === 0 ? 'rock2' : 'rock', sink: 0.25 });
  }

  // ---- 6-Car Red & White Glacier Express Train gliding across the curved viaduct! ----
  const speed = 14.0;
  for (let c = 0; c < 6; c++) {
    const s0 = sViaStart + 145 - c * 17.6;
    life.drive(ctx, c === 0 ? 'alpineloco' : 'alpinecar', railPath, {
      speed, offset: s0, yOff: 0.28, tint: [0.88, 0.10, 0.10],
    });
    if (c === 0) {
      const ho = {};
      world.heroes.glacierTrain = (t) => {
        railPath.at(s0 + speed * t, ho);
        return [ho.x, ho.y + 2.2, ho.z, ho.hx, ho.hz];
      };
    }
  }
}

// =============================================================================
// 2. FIVE AUTHENTIC SWISS ALPINE ARCHITECTURAL ARCHETYPES
// =============================================================================

// ARCHETYPE 1: Grand Bernese / Valais Hotel Chalet (3 storeys, 1.8m bracketed overhang,
// 2-floor wrap-around geranium balconies, green shutters, outdoor café terrace & Swiss flag)
function grandHotelChalet(ctx, world, x, z, yaw, w, d, r, { sign = 'chHotel', awningCol = [0.70, 0.06, 0.06] } = {}) {
  const { life, fx } = world;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), det = ctx.detail(x, z), m = ctx.micro(x, z);
  const h1 = 3.5, h2 = 3.0, h3 = 2.9;
  const H = h1 + h2 + h3;

  ctx.clear(x, z, w * 0.62 + 3.5, d * 0.65 + 4.5, yaw);
  ctx.block(x, z, w * 0.54, d * 0.54, yaw, y + H + 4.2);

  g.at(x, y, z, yaw, () => {
    // Ground floor: rusticated alpine ashlar stone walls
    walls(g, w, h1, d, LIMESTONE_WARM, { plinth: [0.28, 0.28, 0.30] });
    // Upper 2 storeys: sun-burnt dark larch timber with horizontal carved fascia bands
    walls(g, w + 0.22, h2 + h3, d + 0.22, LARCH_DARK, { y: h1, plinth: null });
    g.style(PINE_HONEY);
    g.box(0, h1 - 0.08, 0, w + 0.42, 0.22, d + 0.42);
    g.box(0, h1 + h2 - 0.06, 0, w + 0.38, 0.18, d + 0.38);
    // Deep overhanging bracketed gable roof (1.8 m overhang!)
    gableRoof(g, w + 0.22, d + 0.22, H, 3.9, 1.8, SLATE_ROOF, { gable: LARCH_DARK });
    chaletRoofDetails(g, w + 0.22, d + 0.22, H, 3.9, 1.8);
    // Twin stone chimneys
    g.style(LIMESTONE_DARK);
    g.rbox(-w * 0.26, H + 0.6, -d * 0.18, 0.95, 3.4, 0.95, 0.06);
    g.box(-w * 0.26, H + 3.95, -d * 0.18, 1.18, 0.16, 1.18);
  });

  det.at(x, y, z, yaw, () => {
    // Ground floor warm café/lobby windows & entrance door + striped fabric awning
    windowGrid(det, w, d, 0.35, 1, h1, { frame: C.white, shutter: SHUTTER_GREEN, lit: 0.72 }, {
      r, sides: 'FBLR', spacing: 2.8, size: [1.25, 1.55], litChance: 0.78, door: { color: C.darkWood, frame: C.white },
    });
    // Upper 2 storeys windows with green painted shutters
    windowGrid(det, w + 0.22, d + 0.22, h1 + 0.25, 2, h2, { frame: C.white, shutter: SHUTTER_GREEN, lit: 0.52 }, {
      r, sides: 'FBLR', spacing: 2.6, size: [1.05, 1.25], litChance: 0.55,
    });
    // Wrap-around carved timber balconies on BOTH upper floors with vivid red & pink geraniums!
    for (let fl = 0; fl < 2; fl++) {
      const by = h1 + fl * h2 + 0.05;
      const pink = fl === 1;
      // Front & back balconies
      swissBalcony(det, 0, by, d * 0.5 + 0.12, w + 0.1, 1.15, { flower: true, pink, timber: LARCH_MED });
      det.at(0, 0, 0, Math.PI, () => swissBalcony(det, 0, by, d * 0.5 + 0.12, w - 1.2, 0.95, { flower: true, pink: !pink, timber: LARCH_MED }));
      // Left & right side wrap-around balconies
      for (const s of [-1, 1]) {
        det.at(0, 0, 0, s * Math.PI / 2, () => swissBalcony(det, 0, by, w * 0.5 + 0.12, d - 0.8, 0.95, { flower: true, pink, timber: LARCH_MED }));
      }
    }
    // Striped ground-floor café awning
    awning(det, 0, 3.05, d * 0.5 + 0.06, w * 0.64, 2.2, 0.55, S(awningCol, M.FABRIC, 0.5), { poles: true });
    // Hotel / Bakery Atlas signboard mounted prominently on the timber fascia
    if (sign && ctx.world.atlas[sign]) {
      signBoard(det, ctx.world.atlas[sign], 0, h1 + 0.18, d * 0.5 + 1.32, 4.6, 0.92, { emissive: 0.25, back: C.darkWood });
    }
    // Swiss flag hanging proudly on an angled wall flagpole on the façade
    if (ctx.world.atlas.chFlag) {
      det.style(S(C.white, M.METAL));
      det.tube([[w * 0.36, h1 + 1.5, d * 0.5 + 0.14], [w * 0.36 + 0.3, h1 + 2.6, d * 0.5 + 1.85]], 0.032, 5);
      picture(det, ctx.world.atlas.chFlag,
        [w * 0.36 + 0.1, h1 + 1.35, d * 0.5 + 0.85], [w * 0.36 + 0.28, h1 + 1.65, d * 0.5 + 1.80],
        [w * 0.36 + 0.28, h1 + 2.55, d * 0.5 + 1.80], [w * 0.36 + 0.1, h1 + 2.25, d * 0.5 + 0.85]);
    }
  });

  // Outdoor sunny café terrace in front with tables, chairs & red/white striped umbrellas
  m.at(x, y, z, yaw, () => {
    // Low paved terrace apron
    m.style(S([0.42, 0.40, 0.37], M.COBBLE));
    m.box(0, -0.05, d * 0.5 + 2.6, w * 0.85, 0.10, 4.2);
    const nTabs = Math.max(3, Math.floor(w / 4.2));
    for (let i = 0; i < nTabs; i++) {
      const tx = -w * 0.32 + (i / Math.max(1, nTabs - 1)) * (w * 0.64);
      const tz = d * 0.5 + 3.1;
      m.at(tx, 0.05, tz, 0, () => {
        table(m, 0.52, 0.75, S(C.white, M.PAINT, 0.35));
        umbrella(m, awningCol, { r: 1.35, h: 2.35, stripes: true });
        for (const a of [0.4, 2.2, 4.1]) {
          m.at(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85, -a + Math.PI / 2, () => chair(m, S(C.wood, M.WOOD)));
        }
      });
    }
  });

  // Warm façade lighting, gentle chimney smoke & seated/standing hotel guests
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  const toW = (u, v) => [x + cosY * u + sinY * v, z - sinY * u + cosY * v];
  const [lx, lz] = toW(0, d * 0.5 + 2.0);
  ctx.lamp(lx, y + 3.4, lz, [1.0, 0.72, 0.32], 14, 0.85);
  const [sx, sz] = toW(-w * 0.26, -d * 0.18);
  fx.add(W, 'smoke', sx, y + H + 4.3, sz, { radius: 0.32, scale: 0.72, count: 24 });
  for (let i = 0; i < 4; i++) {
    const [gx, gz] = toW(r.range(-w * 0.32, w * 0.32), d * 0.5 + r.range(1.6, 3.8));
    life.person(ctx, r.pick(['man', 'woman', 'hiker']), gx, y + 0.05, gz, r() * TAU, { act: ACT.idle, tint: r.pick(JACKETS) });
  }
}

// ARCHETYPE 2: Traditional Timber Residence Chalet (2 storeys, honey-pine or dark larch,
// stone basement, neatly stacked firewood cord under eave, snow-guards & chimney smoke)
function timberChalet(ctx, fx, x, z, yaw, w, d, r, { warmPine = false, smoke = false, sign = null } = {}) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), det = ctx.detail(x, z);
  const h1 = 2.8, h2 = 2.85, H = h1 + h2;
  const timber = warmPine ? PINE_HONEY : LARCH_MED;
  const shutter = r.chance(0.68) ? SHUTTER_GREEN : SHUTTER_RED;

  ctx.clear(x, z, w * 0.58 + 1.5, d * 0.58 + 1.5, yaw);
  ctx.block(x, z, w * 0.52, d * 0.52, yaw, y + H + 3.5);

  g.at(x, y, z, yaw, () => {
    // Stone & whitewashed plaster basement storey + weathered timber upper storey
    walls(g, w, h1, d, r.chance(0.55) ? WHITE_PLASTER : LIMESTONE_WARM, { plinth: [0.30, 0.30, 0.32] });
    walls(g, w + 0.18, h2, d + 0.18, timber, { y: h1, plinth: null });
    gableRoof(g, w + 0.18, d + 0.18, H, 3.0, 1.48, SLATE_ROOF, { gable: timber });
    chaletRoofDetails(g, w + 0.18, d + 0.18, H, 3.0, 1.48);
    // Stone chimney
    g.style(LIMESTONE_DARK);
    g.rbox(w * 0.24, H + 0.5, -d * 0.14, 0.78, 2.7, 0.78, 0.05);
    g.box(w * 0.24, H + 3.15, -d * 0.14, 0.98, 0.14, 0.98);
  });

  det.at(x, y, z, yaw, () => {
    windowGrid(det, w, d, 0.3, 2, 2.8, { frame: C.white, shutter, lit: 0.48 }, {
      r, sides: 'FBLR', spacing: 2.35, size: [0.95, 1.15], litChance: 0.52, door: { color: C.darkWood },
    });
    // Front carved balcony with red/pink geranium boxes
    swissBalcony(det, 0, h1 + 0.06, d * 0.5 + 0.10, w - 0.5, 1.0, { flower: true, pink: r.chance(0.4), timber });
    // Neatly stacked firewood cords piled under the eave along side wall!
    det.at(w * 0.5 + 0.38, 0, 0, Math.PI / 2, () => firewoodCord(det, 0, 0, 0, Math.min(d * 0.68, 4.2)));
    if (sign && ctx.world.atlas[sign]) {
      signBoard(det, ctx.world.atlas[sign], 0, h1 + 0.22, d * 0.5 + 1.18, 3.5, 0.72, { emissive: 0.2 });
    }
  });

  if (smoke) {
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const sx = x + cosY * (w * 0.24) + sinY * (-d * 0.14);
    const sz = z - sinY * (w * 0.24) + cosY * (-d * 0.14);
    fx.add(W, 'smoke', sx, y + H + 3.45, sz, { radius: 0.26, scale: 0.58, count: 18 });
  }
  if (r.chance(0.45)) ctx.lamp(x, y + 3.5, z, [1.0, 0.68, 0.28], 10, 0.52);
}

// ARCHETYPE 3: Iconic Valais Stilt Granary (Mazot / Raccard) elevated on 4 wooden stilts
// topped with round flat mushroom granite mouse-guard discs (Mäuseplatten)!
function mazotRaccard(ctx, x, z, yaw, r) {
  const y = ctx.h(x, z);
  const w = r.range(4.6, 5.4), d = r.range(4.0, 4.7);
  const stiltH = 1.18;
  const wallH = 2.65;
  const g = ctx.geo(x, z), det = ctx.detail(x, z);

  ctx.clear(x, z, w * 0.65 + 1, d * 0.65 + 1, yaw);
  ctx.block(x, z, w * 0.54, d * 0.54, yaw, y + stiltH + wallH + 2.2);

  g.at(x, y, z, yaw, () => {
    // Low dry-stone footing pads + 4 stout weathered wooden stilts
    const sx = w * 0.36, sz = d * 0.36;
    for (const px of [-sx, sx]) {
      for (const pz of [-sz, sz]) {
        g.style(GRANITE);
        g.rbox(px, -0.45, pz, 0.62, 0.65, 0.62, 0.06);
        g.style(TIMBER_BEAM);
        g.rbox(px, 0.18, pz, 0.32, stiltH - 0.18, 0.32, 0.03);
        // Round flat mushroom granite mouse-guard disc (Mäuseplatte!)
        g.style(S([0.46, 0.46, 0.47], M.ROCK, 0.4));
        g.cylinder(px, stiltH, pz, 0.52, 0.49, 0.13, 14);
      }
    }
    // Heavy criss-cross larch sill beams resting on top of the 4 granite mouse-guard discs
    const deckY = stiltH + 0.13;
    g.style(TIMBER_BEAM);
    for (const pz of [-sz, sz]) g.box(0, deckY, pz, w + 0.35, 0.22, 0.24);
    for (const px of [-sx, sx]) g.box(px, deckY + 0.20, 0, 0.24, 0.22, d + 0.35);

    // Sun-blackened Valais larch timber granary cabin body
    const bodyY = deckY + 0.40;
    walls(g, w, wallH, d, LARCH_DARK, { y: bodyY, plinth: null });
    // Corner log-end notches sticking out authentically
    g.style(TIMBER_BEAM);
    for (let k = 0; k < 5; k++) {
      const ly = bodyY + 0.32 + k * 0.48;
      for (const s of [-1, 1]) {
        g.box(0, ly, s * (d * 0.5 - 0.06), w + 0.42, 0.15, 0.14);
        g.box(s * (w * 0.5 - 0.06), ly + 0.16, 0, 0.14, 0.15, d + 0.42);
      }
    }
    // Heavy slate-slab gable roof with generous overhang
    gableRoof(g, w, d, bodyY + wallH, 1.85, 0.92, SLATE_ROOF, { gable: LARCH_DARK });
  });

  det.at(x, y, z, yaw, () => {
    const bodyY = stiltH + 0.53;
    // Small bolted timber granary door & wooden stair stopping just shy of the mouse-guards
    det.at(0, bodyY, 0, 0, () => doorAt(det, 0, d * 0.5 + 0.02, 0.95, 1.78, { color: C.darkWood, step: false }));
    windowAt(det, w * 0.32, bodyY + 1.5, d * 0.5 + 0.02, 0.55, 0.55, { frame: C.darkWood, shutter: SHUTTER_RED, lit: 0 });
    // Tiny front wooden porch beam & 3 timber steps (gap before threshold so mice can't cross!)
    det.style(LARCH_MED);
    det.box(0, bodyY - 0.12, d * 0.5 + 0.42, 1.6, 0.10, 0.72);
    for (let s = 0; s < 3; s++) {
      det.box(0, 0.22 + s * 0.36, d * 0.5 + 1.35 - s * 0.28, 1.05, 0.08, 0.28);
    }
  });
}

// ARCHETYPE 4: Swiss Alpine Village Church (Kirche) — crisp whitewashed nave with stone buttresses,
// steeply pitched slate roof, glowing arched stained-glass windows, and tall octagonal spire bell-tower
// with GOLDEN CLOCK FACES ON ALL 4 SIDES!
function swissChurch(ctx, x, z) {
  const y = ctx.h(x, z);
  const yaw = 0.18;
  const g = ctx.geo(x, z), det = ctx.detail(x, z);
  ctx.clear(x, z, 22, 16, yaw);
  ctx.block(x, z, 12.5, 7.5, yaw, y + 38);

  g.at(x, y, z, yaw, () => {
    // Crisp whitewashed plaster nave with granite plinth
    walls(g, 19.2, 8.2, 10.8, WHITE_PLASTER, { plinth: [0.34, 0.34, 0.36] });
    // Stepped stone buttresses along both long nave walls
    g.style(LIMESTONE_WARM);
    for (const sz of [-1, 1]) {
      for (const bx of [-7.5, -2.5, 2.5, 7.5]) {
        g.rbox(bx, -0.4, sz * 5.65, 0.92, 5.2, 0.95, 0.06);
        g.rbox(bx, 4.7, sz * 5.52, 0.82, 2.8, 0.68, 0.06);
      }
    }
    // Polygonal eastern apse chancel (-x end)
    g.style(WHITE_PLASTER);
    g.cylinder(-9.6, 0, 0, 4.4, 4.4, 7.4, 6);
    g.style(SLATE_ROOF);
    g.lathe(-9.6, 7.4, 0, [[4.9, 0], [0.1, 3.6]], 6, { smooth: false });

    // Steeply pitched dark slate gable roof over nave + gilded ridge finial cross
    gableRoof(g, 19.6, 11.2, 8.2, 5.4, 0.78, SLATE_ROOF, { gable: WHITE_PLASTER });
    g.style(GOLD_TRIM);
    g.box(-8.4, 13.5, 0, 0.08, 1.4, 0.08);
    g.box(-8.4, 14.4, 0, 0.08, 0.08, 0.72);

    // Tall slender Alpine steeple clock-tower (+x end): square lower shaft -> octagonal belfry -> needle spire!
    const tx = 8.4;
    g.style(WHITE_PLASTER);
    g.box(tx, -0.5, 0, 5.4, 18.8, 5.4);
    // Stone corner quoins & horizontal string courses on tower
    g.style(LIMESTONE_WARM);
    g.box(tx, 10.6, 0, 5.75, 0.42, 5.75);
    g.box(tx, 17.8, 0, 5.85, 0.55, 5.85);
    // Octagonal upper belfry drum (y = 18.3 .. 22.8)
    g.style(WHITE_PLASTER);
    g.cylinder(tx, 18.3, 0, 2.65, 2.55, 4.6, 8);
    g.style(LIMESTONE_WARM);
    g.cylinder(tx, 22.75, 0, 2.88, 2.88, 0.35, 8);
    // Dark recessed arched belfry louvers + gleaming bronze church bell inside
    g.style(S([0.04, 0.04, 0.05], M.PLAIN));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      g.at(tx + Math.cos(a) * 2.48, 19.4, -Math.sin(a) * 2.48, a, () => g.box(0, 0, 0, 0.3, 2.5, 1.05));
    }
    g.style(S([0.62, 0.45, 0.16], M.GOLD, 0.42));
    g.lathe(tx, 19.7, 0, [[0.65, 0], [0.48, 0.45], [0.34, 0.95], [0.16, 1.15]], 10);

    // Tall slender OCTAGONAL patinated copper/slate spire + gilded orb & cross (reaches y = 37.5 m!)
    g.style(COPPER_PATINA);
    g.lathe(tx, 23.0, 0, [[2.78, 0], [1.95, 3.8], [0.95, 9.2], [0.14, 13.8]], 8, { smooth: false });
    g.style(GOLD_TRIM);
    g.sphere(tx, 36.85, 0, 0.34, 0.34, 0.34, 10, 6);
    g.box(tx, 37.1, 0, 0.09, 1.75, 0.09);
    g.box(tx, 38.25, 0, 0.09, 0.09, 0.95);
  });

  // Glowing arched stained-glass windows, stone entrance portal & GOLDEN CLOCK FACES ON ALL 4 SIDES!
  det.at(x, y, z, yaw, () => {
    // Glowing arched stained-glass windows along both nave walls
    const glassCols = [
      [0.95, 0.68, 0.22],
      [0.32, 0.56, 0.95],
      [0.92, 0.42, 0.24],
    ];
    for (const sz of [-1, 1]) {
      const sideYaw = sz > 0 ? 0 : Math.PI;
      det.at(0, 0, 0, sideYaw, () => {
        for (let i = 0; i < 3; i++) {
          const wx = -5.0 + i * 5.0;
          const gc = glassCols[i % glassCols.length];
          // Stone arch frame
          det.style(LIMESTONE_WARM);
          det.box(wx, 2.2, 5.42, 1.52, 3.2, 0.16);
          det.at(wx, 5.38, 5.42, 0, () => det.cylinder(0, -0.08, 0, 0.76, 0.76, 0.16, 12), 1, Math.PI / 2, 0);
          // Warm glowing stained-glass lancet & semicircular arch head
          det.style(S(gc, M.LAMP, 0, 0.65));
          det.box(wx, 2.35, 5.46, 1.16, 2.95, 0.10);
          det.at(wx, 5.30, 5.46, 0, () => det.cylinder(0, -0.05, 0, 0.58, 0.58, 0.10, 12), 1, Math.PI / 2, 0);
          // Dark iron window mullions
          det.style(DARK_IRON);
          det.box(wx, 2.35, 5.52, 0.06, 3.4, 0.04);
          det.box(wx, 3.85, 5.52, 1.18, 0.06, 0.04);
        }
      });
    }

    // Arched oak entrance doorway & stone steps at tower base (+x side)
    det.at(11.12, 0, 0, Math.PI / 2, () => {
      det.style(LIMESTONE_WARM);
      det.box(0, 0, 0.55, 3.2, 0.32, 1.1);
      det.box(0, 0, 0.95, 3.6, 0.16, 0.6);
      doorAt(det, 0, 0.02, 1.75, 2.95, { color: C.darkWood, frame: C.stone, step: false });
    });

    // GOLDEN CLOCK FACES ON ALL 4 SIDES OF THE BELL TOWER (y = 14.8 m)
    const tx = 8.4, cy = 14.8;
    for (const faceYaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      det.at(tx, cy, 0, faceYaw, () => {
        // Golden outer clock bezel ring
        det.style(GOLD_TRIM);
        det.at(0, 0, 2.74, 0, () => det.cylinder(0, -0.05, 0, 1.24, 1.24, 0.10, 20), 1, Math.PI / 2, 0);
        // Dark slate / midnight-blue clock dial face
        det.style(S([0.07, 0.09, 0.14], M.PAINT, 0.25));
        det.at(0, 0, 2.79, 0, () => det.cylinder(0, -0.02, 0, 1.06, 1.06, 0.05, 20), 1, Math.PI / 2, 0);
        // Golden radial hour markers & golden hands
        det.style(GOLD_TRIM);
        for (let h = 0; h < 12; h++) {
          const a = (h / 12) * TAU;
          det.box(Math.cos(a) * 0.84, Math.sin(a) * 0.84 - 0.03, 2.83, 0.07, 0.07, 0.04);
        }
        det.tube([[0, 0, 2.84], [-0.42, 0.34, 2.84]], 0.045, 5);
        det.tube([[0, 0, 2.85], [0.54, 0.52, 2.85]], 0.034, 5);
        det.sphere(0, 0, 2.86, 0.08, 0.08, 0.05, 8, 5);
      });
    }
  });

  ctx.lamp(x + 12, y + 3.8, z + 2, [1.0, 0.76, 0.38], 13, 0.72);
}

// ARCHETYPE 5: Alpine Cable-Car Valley & Mid-Mountain Stations + 4 Lattice Steel Support Pylons
// + Twin Haul Cables + 6 Gliding Red & White Swiss Gondolas!
function buildLatticePylon(ctx, px, pz, topY, yaw) {
  const gy = ctx.h(px, pz);
  const h = Math.max(10, topY - gy);
  const g = ctx.geo(px, pz), d = ctx.detail(px, pz);
  ctx.cyl(px, pz, 2.4, topY + 2);

  g.at(px, gy, pz, yaw, () => {
    // Sturdy concrete foundation pad sunk into the mountain slope
    g.style(GRANITE);
    g.rbox(0, -3.0, 0, 4.4, 3.8, 4.4, 0.14);

    // Tapered 4-leg lattice steel truss tower
    const bR = 1.65, tR = 0.62;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    g.style(STEEL_GALV);
    for (const [cx, cz] of corners) {
      g.tube([[cx * bR, 0.6, cz * bR], [cx * tR, h, cz * tR]], [0.15, 0.11], 6);
    }
    // Horizontal girts & diagonal X-bracing bays all the way up the pylon
    const bays = Math.max(3, Math.round(h / 3.8));
    for (let i = 0; i < bays; i++) {
      const f0 = i / bays, f1 = (i + 1) / bays;
      const y0 = lerp(0.8, h - 0.5, f0), y1 = lerp(0.8, h - 0.5, f1);
      const r0 = lerp(bR, tR, f0), r1 = lerp(bR, tR, f1);
      for (let k = 0; k < 4; k++) {
        const [ax, az] = corners[k], [bx, bz] = corners[(k + 1) % 4];
        g.tube([[ax * r0, y0, az * r0], [bx * r0, y0, bz * r0]], 0.06, 4);
        g.tube([[ax * r0, y0, az * r0], [bx * r1, y1, bz * r1]], 0.05, 4);
        g.tube([[bx * r0, y0, bz * r0], [ax * r1, y1, az * r1]], 0.05, 4);
      }
    }
    // Wide steel cross-arm beam & diagonal knee struts at top
    g.box(0, h - 0.35, 0, 1.05, 0.85, 6.8);
    for (const sz of [-1, 1]) {
      g.tube([[0, h - 2.6, sz * tR], [0, h - 0.25, sz * 2.85]], 0.09, 5);
    }
  });

  // Curved steel roller-sheave battery assemblies on both sides (±2.65 m)
  d.at(px, topY, pz, yaw, () => {
    d.style(DARK_IRON);
    for (const sz of [-2.65, 2.65]) {
      d.box(0, -0.15, sz, 3.2, 0.28, 0.32);
      // 4 guide roller sheaves per side
      for (const rx of [-1.2, -0.4, 0.4, 1.2]) {
        d.at(rx, -0.02, sz, 0, () => d.cylinder(0, -0.10, 0, 0.22, 0.22, 0.20, 10), 1, Math.PI / 2, 0);
      }
    }
    // Maintenance service catwalk & red aviation beacon on top
    d.style(SWISS_RED);
    d.box(0, 0.55, 0, 0.65, 0.55, 5.8);
  });
}

function cableway(ctx, world) {
  const { life } = world;
  // Route from Valley Station (1152, -72) across 4 lattice pylons up to Mid-Mountain Shoulder Station (1630, -142)
  const nodesXZ = [
    [1152, -72],  // Valley Station
    [1255, -87],  // Pylon 1
    [1368, -103], // Pylon 2
    [1478, -120], // Pylon 3
    [1568, -133], // Pylon 4
    [1630, -142], // Mid-Mountain Shoulder Station
  ];
  const clearances = [7.5, 19.0, 24.0, 26.0, 21.0, 8.0];
  const rawPts = nodesXZ.map(([x, z], i) => [x, ctx.h(x, z) + clearances[i], z]);

  // Smooth cable elevation slightly so cables never dip below terrain or kink harshly
  for (let i = 1; i < rawPts.length - 1; i++) {
    const midY = (rawPts[i - 1][1] + rawPts[i + 1][1]) * 0.5;
    rawPts[i][1] = Math.max(rawPts[i][1], midY + 1.5);
  }

  const dxAll = rawPts[5][0] - rawPts[0][0], dzAll = rawPts[5][2] - rawPts[0][2];
  const lineLen = Math.hypot(dxAll, dzAll) || 1;
  const tx = dxAll / lineLen, tz = dzAll / lineLen;
  const nx = -tz, nz = tx; // perpendicular right vector
  const lineYaw = Math.atan2(-tz, tx);

  // 1. Timber-and-Steel Valley Cable-Car Station at rawPts[0]
  {
    const [vx, vy, vz] = rawPts[0];
    const gy = ctx.h(vx, vz);
    const g = ctx.geo(vx, vz), d = ctx.detail(vx, vz);
    ctx.clear(vx, vz, 15, 11, lineYaw);
    ctx.block(vx, vz, 9.5, 6.2, lineYaw, gy + 11);

    g.at(vx, gy, vz, lineYaw, () => {
      // Ashlar stone ground floor + upper timber & steel boarding hall
      walls(g, 16.5, 4.0, 10.6, LIMESTONE_WARM, { plinth: [0.30, 0.30, 0.32] });
      walls(g, 16.8, 4.6, 10.8, LARCH_MED, { y: 4.0, plinth: null });
      gableRoof(g, 16.8, 10.8, 8.6, 3.2, 1.4, SLATE_ROOF, { gable: LARCH_MED });
      // Steel cableway exit portal frame on the uphill (+x) gable face
      g.style(STEEL_GALV);
      g.box(8.5, 4.0, 0, 2.2, 4.8, 7.6);
      g.style(S([0.04, 0.05, 0.06], M.PLAIN));
      g.box(9.5, 4.3, 0, 0.4, 3.9, 6.4);
      // Red Swiss cableway stripe fascia
      g.style(SWISS_RED);
      g.box(0, 8.15, 0, 17.2, 0.55, 11.15);
    });
    d.at(vx, gy, vz, lineYaw, () => {
      // Wide panoramic glazing & station entrance on the village side
      for (const wx of [-4.5, 0, 4.5]) {
        windowAt(d, wx, 2.1, 5.34, 2.2, 1.8, { frame: C.darkSteel, lit: 0.65 });
        windowAt(d, wx, 6.1, 5.44, 2.6, 1.9, { frame: C.darkSteel, lit: 0.72 });
      }
      // Outdoor waiting benches & ski rack
      d.at(-4.5, 0, 6.6, 0, () => bench(d, 2.2));
      d.at(4.5, 0, 6.6, 0, () => bench(d, 2.2));
    });
    ctx.lamp(vx, gy + 5.5, vz + 6.5, [1.0, 0.76, 0.38], 14, 0.8);
    mill(life, ctx, ['hiker', 'photog', 'man', 'woman'], vx - 4, vz + 9, 6, 4, 8, { face: [MATTERHORN.x, MATTERHORN.z], tints: JACKETS });
  }

  // 2. Build 4 Tapered Lattice Steel Support Pylons climbing Matterhorn's ridge
  for (let i = 1; i <= 4; i++) {
    const [px, py, pz] = rawPts[i];
    buildLatticePylon(ctx, px, pz, py, lineYaw);
  }

  // 3. High-Altitude Mid-Mountain Shoulder Station & Panoramic Viewing Terrace at rawPts[5]
  {
    const [mx, my, mz] = rawPts[5];
    const gy = ctx.h(mx, mz);
    const g = ctx.geo(mx, mz), d = ctx.detail(mx, mz);
    ctx.clear(mx, mz, 14, 12, lineYaw);
    ctx.block(mx, mz, 9.0, 6.5, lineYaw, gy + 12);

    g.at(mx, gy, mz, lineYaw, () => {
      // Heavy concrete alpine anchorage piers sunk deep into the rocky shoulder
      g.style(GRANITE);
      g.box(0, -10.0, 0, 15.0, 10.5, 10.4, 'y');
      // Stone-and-steel alpine mountain station hall
      walls(g, 14.2, 3.8, 9.8, LIMESTONE_DARK, { y: 0.5, plinth: null });
      walls(g, 14.5, 4.4, 10.0, LARCH_DARK, { y: 4.3, plinth: null });
      gableRoof(g, 14.5, 10.0, 8.7, 3.1, 1.35, SLATE_ROOF, { gable: LARCH_DARK });
      // Cantilevered panoramic timber viewing terrace jutting downhill toward the valley & lake
      g.style(TIMBER_BEAM);
      g.box(-3.2, 0.25, 7.2, 12.5, 0.35, 5.2);
      for (const bx of [-8.2, -3.2, 1.8]) {
        g.tube([[bx, -5.0, 4.8], [bx, 0.35, 9.5]], 0.22, 6);
      }
      // Cable reception bay facing downhill (-x)
      g.style(STEEL_GALV);
      g.box(-7.2, 4.3, 0, 2.2, 4.4, 7.4);
      g.style(S([0.04, 0.05, 0.06], M.PLAIN));
      g.box(-8.2, 4.6, 0, 0.4, 3.6, 6.2);
      g.style(SWISS_RED);
      g.box(0, 8.2, 0, 14.8, 0.52, 10.35);
    });
    d.at(mx, gy + 0.6, mz, lineYaw, () => {
      // Safety railing around the high-altitude viewing deck
      fence(d, [[-9.3, 0, 4.7], [-9.3, 0, 9.7], [2.9, 0, 9.7], [2.9, 0, 4.7]], { h: 1.15, gap: 1.4, rails: 3, style: STEEL_GALV });
      d.at(-5.2, 0, 7.6, 0, () => bench(d, 2.0));
      d.at(-0.5, 0, 7.6, 0, () => bench(d, 2.0));
      // Tall Swiss flag flying on the snowy mountain terrace
      post(d, 2.2, 9.2, 6.8, 0.06, S(C.white, M.METAL), 0);
      if (ctx.world.atlas.chFlag) {
        d.at(2.2, 5.7, 9.2, 0.3, () => picture(d, ctx.world.atlas.chFlag, [0.06, -0.7, 0], [1.55, -0.7, 0], [1.55, 0.7, 0], [0.06, 0.7, 0]));
      }
    });
    ctx.lamp(mx, gy + 5.2, mz + 6, [1.0, 0.78, 0.42], 14, 0.85);
    // Hikers & photographers on the panoramic mountain terrace admiring Matterhorn & valley
    const cosY = Math.cos(lineYaw), sinY = Math.sin(lineYaw);
    for (let i = 0; i < 6; i++) {
      const u = -7.5 + i * 1.8, v = 8.4;
      const hx = mx + cosY * u + sinY * v, hz = mz - sinY * u + cosY * v;
      life.person(ctx, i % 2 === 0 ? 'photog' : 'hiker', hx, gy + 0.62, hz, Math.atan2(-(LAKE.z - hz), LAKE.x - hx), {
        act: i % 2 === 0 ? ACT.photo : ACT.idle, tint: JACKETS[i % JACKETS.length],
      });
    }
  }

  // 4. Twin Taut Steel Haul & Track Cables across all 5 spans + 6 Gliding Red/White Swiss Gondola Cabins
  const upTrack = [], downTrack = [];
  for (let i = 0; i < rawPts.length; i++) {
    const [px, py, pz] = rawPts[i];
    upTrack.push([px + nx * 2.65, py, pz + nz * 2.65]);
    downTrack.push([px - nx * 2.65, py, pz - nz * 2.65]);
  }
  for (let i = 0; i < rawPts.length - 1; i++) {
    const cg = ctx.geo((rawPts[i][0] + rawPts[i + 1][0]) * 0.5, (rawPts[i][2] + rawPts[i + 1][2]) * 0.5);
    const spanD = Math.hypot(rawPts[i + 1][0] - rawPts[i][0], rawPts[i + 1][2] - rawPts[i][2]);
    const sag = clamp(spanD * 0.038, 2.2, 5.0);
    for (const track of [upTrack, downTrack]) {
      cable(cg, track[i], track[i + 1], sag, 0.055, DARK_IRON, 12);
      // Secondary parallel haul cable slightly above the main track cable
      cable(cg, [track[i][0], track[i][1] + 0.35, track[i][2]], [track[i + 1][0], track[i + 1][1] + 0.35, track[i + 1][2]], sag * 0.96, 0.032, STEEL_GALV, 12);
    }
  }

  // Sample exact catenary curve points for smooth gondola motion so cabins cling tightly to the cables!
  const makeCatPts = (track) => {
    const out = [];
    for (let i = 0; i < track.length - 1; i++) {
      const a = track[i], b = track[i + 1];
      const spanD = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const sag = clamp(spanD * 0.038, 2.2, 5.0);
      for (let k = 0; k < 8; k++) {
        const f = k / 8;
        out.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f) - sag * 4 * f * (1 - f), lerp(a[2], b[2], f)]);
      }
    }
    out.push(track[track.length - 1]);
    return out;
  };
  const upPath = new Path(ctx, makeCatPts(upTrack), { closed: false, smooth: false });
  const downPath = new Path(ctx, makeCatPts(downTrack).reverse(), { closed: false, smooth: false });

  // 6 Swiss gondola cabins alternating vibrant Swiss red & alpine white gliding smoothly!
  for (let i = 0; i < 3; i++) {
    life.drive(ctx, 'cablecar', upPath, {
      speed: 7.2, offset: i * (upPath.length / 3) + 20, tint: i % 2 === 0 ? [0.88, 0.08, 0.08] : [0.94, 0.94, 0.92],
    });
    life.drive(ctx, 'cablecar', downPath, {
      speed: 7.2, offset: i * (downPath.length / 3) + 65, tint: i % 2 === 0 ? [0.94, 0.94, 0.92] : [0.88, 0.08, 0.08],
    });
  }
}

// =============================================================================
// 3. GLACIAL WATERFALL, LAKESIDE BOATHOUSE & TIMBER JETTY
// =============================================================================

function glacialWaterfall(ctx, water, fx) {
  // Multi-layered glacial cascade dropping ~28 m from Matterhorn's glacier moraine into NE Alpine Lake!
  const lip = [];
  const x0 = 1528, z0 = 117, x1 = 1515, z1 = 134;
  for (let k = 0; k <= 8; k++) {
    const f = k / 8;
    const lx = lerp(x0, x1, f), lz = lerp(z0, z1, f);
    lip.push([lx, Math.max(46.5, ctx.h(lx, lz) + 0.6), lz]);
  }
  const out = [-0.76, 0.65]; // throws SW straight into the NE bay of the turquoise Alpine Lake
  water.fall(W, lip, out, { drop: 29.0, speed: 3.4, density: 1.35, rows: 54, edge: 0.14, spread: 0.28 });
  water.fall(W, lip.map(([x, y, z]) => [x - 0.6, y - 0.4, z + 0.4]), out, { drop: 28.5, speed: 2.2, density: 0.95, rows: 44, edge: 0.22, spread: 0.14 });

  // Secondary slender glacial meltwater ribbon tumbling beside the main fall
  water.fall(W, [[1534, 49.0, 111], [1530, 48.8, 115]], out, { drop: 29.0, speed: 2.8, density: 0.75, rows: 40, edge: 0.3, spread: 0.45 });

  // Plunge mist & spray right where the cascade strikes the emerald lake surface (y = 22.0 m)
  fx.add(W, 'mist', 1506, LAKE.level + 1.2, 138, { radius: 6.5, scale: 0.82, count: 48 });
  fx.add(W, 'mist', 1511, LAKE.level + 0.8, 132, { radius: 4.5, scale: 0.65, count: 32 });
  fx.add(W, 'spray', 1508, LAKE.level + 0.3, 136, { radius: 4.0, count: 240 });

  // Dramatic wet glacial cliff boulders framing the waterfall lip, moraine & plunge edge
  const r = rng(456);
  for (let i = 0; i < 38; i++) {
    const a = r.range(0, TAU);
    const rad = r.range(10, 32);
    const bx = 1524 + Math.cos(a) * rad, bz = 126 + Math.sin(a) * rad;
    const by = ctx.h(bx, bz);
    if (by < LAKE.level - 1.5) continue;
    const wet = Math.hypot(bx - 1514, bz - 132) < 16;
    const col = wet ? [0.11, 0.12, 0.13] : [0.26, 0.27, 0.29];
    rock(ctx, bx, bz, r.range(1.2, 3.8), col, { kind: wet && r.chance(0.5) ? 'mossrock' : (i % 2 ? 'rock2' : 'rock'), sink: 0.35 });
  }
}

function lakesideBoathouseAndJetty(ctx, world) {
  const { life, water } = world;
  const px = LAKE.x - LAKE.rx + 6, pz = LAKE.z - 14; // West shore overlooking lake & Matterhorn
  const yaw = 0.12;
  const deckY = LAKE.level + 0.48;
  const g = ctx.geo(px, pz), d = ctx.detail(px, pz), m = ctx.micro(px, pz);

  ctx.clear(px - 4, pz, 12, 12, yaw);
  ctx.block(px - 1, pz, 4.5, 4.2, yaw, deckY + 6.0);

  g.at(px, deckY, pz, yaw, () => {
    // Timber boathouse on stout lake pilings right at the water's edge
    g.style(TIMBER_BEAM);
    for (const sx of [-4.2, -1.4, 1.4, 4.2]) {
      for (const sz of [-3.4, 3.4]) g.cylinder(sx, -4.5, sz, 0.16, 0.15, 4.6, 7);
    }
    g.style(LARCH_MED);
    g.box(0, -0.18, 0, 9.2, 0.24, 7.6);
    // Boathouse timber side & back walls leaving wide lake-facing (+x) boat-slip arch open
    g.style(LARCH_DARK);
    g.box(-4.2, 0, 0, 0.28, 3.4, 7.0);
    for (const sz of [-3.35, 3.35]) g.box(0, 0, sz, 8.6, 3.4, 0.28);
    // Front arched timber lintel above open boat slip
    g.box(4.2, 2.55, 0, 0.28, 0.85, 7.0);
    g.box(4.2, 0, -2.85, 0.28, 2.55, 1.25);
    g.box(4.2, 0, 2.85, 0.28, 2.55, 1.25);
    // Pitched dark shingle gable roof overhanging the water
    gableRoof(g, 8.8, 7.2, 3.4, 2.4, 1.05, SLATE_ROOF, { gable: LARCH_DARK });

    // Timber rowing jetty extending 20 m out into the turquoise lake (+x)
    g.style(LARCH_MED);
    g.box(14.5, -0.14, 0, 20.5, 0.24, 3.8);
    // T-head cross-dock at outer tip
    g.box(24.0, -0.14, 0, 3.6, 0.24, 9.2);
    // Weathered wooden pilings & mooring bollards
    g.style(TIMBER_BEAM);
    for (let k = 6.0; k <= 24.0; k += 3.6) {
      for (const sz of [-1.7, 1.7]) g.cylinder(k, -5.2, sz, 0.14, 0.13, 5.95, 7);
    }
    for (const sz of [-4.3, 4.3]) g.cylinder(24.0, -5.2, sz, 0.15, 0.14, 6.2, 7);
  });

  // Jetty details: wooden mooring cleats, benches, hanging boathouse lantern, oars & barrels
  d.at(px, deckY, pz, yaw, () => {
    d.at(12.5, 0.1, -1.2, 0, () => bench(d, 1.9, S(C.wood, M.WOOD)));
    d.at(19.5, 0.1, 1.2, Math.PI, () => bench(d, 1.9, S(C.wood, M.WOOD)));
    d.at(24.5, 0.1, -3.8, 0, () => lampPost(d, { h: 3.4, arm: 0.45, glow: 0.85 }));
    // Hanging warm lantern at boathouse gable peak
    d.style(S([1.0, 0.72, 0.30], M.LAMP, 0, 1.1));
    d.sphere(4.65, 2.75, 0, 0.16, 0.22, 0.16, 8, 6);
  });
  m.at(px, deckY + 0.1, pz, yaw, () => {
    m.at(2.8, 0, -2.5, 0, () => barrel(m, 0.30, 0.82));
    m.at(3.5, 0, -2.3, 0.3, () => crate(m, 0.65, 0.42, 0.48));
    // Wooden rowing oars leaned beside boathouse doorway
    m.style(PINE_HONEY);
    for (const oOff of [0, 0.16]) {
      m.tube([[4.45, 0, 2.35 + oOff], [4.38, 2.15, 2.55 + oOff]], 0.028, 5);
    }
  });
  ctx.lamp(px + 5, deckY + 2.8, pz, [1.0, 0.72, 0.32], 12, 0.75);
  ctx.lamp(px + 24, deckY + 3.4, pz - 4, [1.0, 0.74, 0.35], 12, 0.7);

  // 2 Moored wooden skiffs gently bobbing alongside the timber jetty
  life.vehicle(ctx, 'rowboat', px + 15.5, LAKE.level, pz + 3.4, 0.15, { tint: [0.45, 0.24, 0.10] });
  life.vehicle(ctx, 'rowboat', px + 21.0, LAKE.level, pz - 4.2, -0.35, { tint: [0.22, 0.38, 0.50] });

  // 3 Animated rowboats with paddlers & boat wakes gliding across the emerald Alpine Lake
  const boatLoop = new Path(ctx, ovalPoints(LAKE.x, LAKE.z, 76, 52, 18), { closed: true, y: LAKE.level });
  const bo = {};
  const boatTints = [[0.52, 0.26, 0.10], [0.76, 0.14, 0.12], [0.16, 0.32, 0.48]];
  for (let i = 0; i < 3; i++) {
    const s0 = i * (boatLoop.length / 3);
    const pose = (t) => { boatLoop.at(s0 + 1.85 * t, bo); return { x: bo.x, y: bo.y, z: bo.z, hx: bo.hx, hz: bo.hz, speed: 1.85 }; };
    life.drive(ctx, 'rowboat', boatLoop, {
      speed: 1.85, offset: s0, bob: 0.04, tint: boatTints[i],
      riders: [{ kind: i === 1 ? 'woman' : 'man', x: 0.2, y: 0.32, z: 0, act: ACT.paddle }],
    });
    water.boat(W, pose, 3.2, 0.85);
  }

  // Lakeside promenade benches, yellow hiking signposts & Swiss lakefront flag
  for (let i = 0; i < 6; i++) {
    const ang = 2.1 + i * 0.42;
    const bx = LAKE.x + Math.cos(ang) * (LAKE.rx + 10);
    const bz = LAKE.z + Math.sin(ang) * (LAKE.rz + 10);
    const by = ctx.h(bx, bz);
    if (by < LAKE.level + 0.5) continue;
    const faceLake = Math.atan2(LAKE.x - bx, LAKE.z - bz);
    const bd = ctx.detail(bx, bz);
    bd.at(bx, by, bz, faceLake, () => bench(bd, 1.9, S(C.wood, M.WOOD)));
  }
  wanderwegSign(ctx, px - 9, pz + 6, 0.4);
  wanderwegSign(ctx, LAKE.x - 40, LAKE.z + LAKE.rz + 14, -0.7);
}

// =============================================================================
// 4. ENRICHED BURIED SECRET (Face B, w=4): ALPINE CRYSTAL CAVERN
// =============================================================================

function crystalCavern(ctx, fx) {
  const f = cavityFrame(W);
  if (!f) return;
  const g = ctx.geo(f.px, f.pz);
  const gneiss = S([0.14, 0.15, 0.19], M.ROCK, 0.52);
  const quartzCyan = S([0.66, 0.92, 1.0], M.ICE, 0.08, 0.72);
  const quartzWhite = S([0.88, 0.96, 1.0], M.ICE, 0.06, 0.82);
  const quartzAmethyst = S([0.74, 0.62, 0.98], M.ICE, 0.10, 0.62);
  const iceVein = S([0.36, 0.82, 1.0], M.ICE, 0.08, 0.68);
  const r = rng(444);

  // Helper: draw one faceted hexagonal quartz crystal spire (shaft + 6-sided pyramidal tip)
  const spire = (rad, len, dir, style) => {
    g.style(style);
    g.cylinder(0, 0, 0, rad, rad * 0.90, len * 0.76 * dir, 6, false);
    g.cylinder(0, len * 0.76 * dir, 0, rad * 0.90, 0.015, len * 0.28 * dir, 6, false);
  };

  f.run(g, () => {
    caveShell(g, f, gneiss, { seed: 11, grow: 1.34, floor: -0.78 });

    // Rocky crystalline stepped shelf ledges along cavern sides
    g.style(gneiss);
    for (const s of [-1, 1]) {
      g.rbox(s * f.hw * 0.72, -f.hh * 0.78, -f.depth * 0.48, f.hw * 0.56, 1.4, f.depth * 0.78, 0.35);
    }

    // 1. GIANT RADIATING QUARTZ CRYSTAL CLUSTERS (hero center prisms + satellite needles!)
    for (let i = 0; i < 24; i++) {
      const u = r.range(-f.hw * 0.86, f.hw * 0.86);
      const d = r.range(1.8, f.depth * 0.86);
      const onFloor = r.chance(0.68);
      const onShelf = onFloor && Math.abs(u) > f.hw * 0.44;
      const v = onFloor ? (onShelf ? -f.hh * 0.56 : -f.hh * 0.74) : f.hh * 0.60;
      const dir = onFloor ? 1 : -1;
      const baseStyle = i % 5 === 0 ? quartzAmethyst : (i % 2 === 0 ? quartzCyan : quartzWhite);
      const heroLen = r.range(2.2, 5.2), heroRad = r.range(0.28, 0.56);

      // Cluster of 3-5 radiating hexagonal prisms bursting from one node
      const count = r.int(3, 5);
      for (let k = 0; k < count; k++) {
        const isMain = k === 0;
        const len = isMain ? heroLen : heroLen * r.range(0.36, 0.74);
        const rad = isMain ? heroRad : heroRad * r.range(0.42, 0.72);
        const tiltX = isMain ? r.range(-0.28, 0.28) : r.range(-0.68, 0.68);
        const tiltZ = isMain ? r.range(-0.28, 0.28) : r.range(-0.68, 0.68);
        g.at(u + r.range(-0.35, 0.35), v, -d + r.range(-0.35, 0.35), r() * TAU, () => {
          spire(rad, len, dir, isMain ? baseStyle : (k % 2 ? quartzWhite : quartzCyan));
        }, 1, tiltX, tiltZ);
      }
    }

    // 2. LUMINOUS FROZEN ICE VEINS threading organically across the gneiss walls & vault ceiling
    g.style(iceVein);
    for (let vIdx = 0; vIdx < 8; vIdx++) {
      const a0 = r.range(-0.3, Math.PI + 0.3);
      const pts = [];
      for (let k = 0; k <= 7; k++) {
        const t = k / 7;
        const ang = a0 + Math.sin(t * 4.5 + vIdx) * 0.35;
        const dd = lerp(1.2, f.depth * 0.90, t);
        const rr = 1.06 + Math.sin(t * 6) * 0.04;
        pts.push([Math.cos(ang) * f.hw * rr, Math.sin(ang) * f.hh * rr, -dd]);
      }
      g.tube(pts, [0.06, 0.14, 0.18, 0.13, 0.16, 0.11, 0.08, 0.04], 5);
    }

    // 3. SUBTERRANEAN ALPINE GLACIAL STREAM & GLOWING TURQUOISE MELT POOL
    g.style(S([0.08, 0.56, 0.74], M.WATER, 0.08, 0.38));
    g.box(0, -f.hh * 0.74, -f.depth * 0.50, f.hw * 1.95, 0.22, f.depth * 0.88);
    // Winding luminous white-foam glacial stream ribbon feeding from back cavern wall
    g.style(S([0.52, 0.88, 0.98], M.WATER, 0.06, 0.52));
    g.tube([
      [-3.8, -f.hh * 0.25, -f.depth * 0.92],
      [-2.2, -f.hh * 0.58, -f.depth * 0.78],
      [-0.8, -f.hh * 0.70, -f.depth * 0.55],
      [1.2, -f.hh * 0.71, -f.depth * 0.28],
      [0.4, -f.hh * 0.71, -0.5],
    ], [0.22, 0.38, 0.65, 0.85, 0.95], 6);

    // Wet rimstone gneiss boulders peeking out of the glacial pool
    g.style(S([0.11, 0.13, 0.17], M.ROCK, 0.35));
    for (let i = 0; i < 10; i++) {
      g.sphere(r.range(-f.hw * 0.65, f.hw * 0.65), -f.hh * 0.68, -r.range(1.6, f.depth * 0.82), r.range(0.5, 1.3), r.range(0.35, 0.65), r.range(0.5, 1.2), 7, 5);
    }
  });

  // Multi-point cool cyan & pale violet crystal illumination + drifting luminous cavern motes
  chamberLamp(ctx, f, -7.8, 0.4, 5.2, [0.32, 0.80, 1.0], 18, 1.25);
  chamberLamp(ctx, f, 0.0, 1.2, 7.2, [0.58, 0.86, 1.0], 20, 1.35);
  chamberLamp(ctx, f, 7.8, 0.2, 5.6, [0.58, 0.54, 1.0], 18, 1.15);
  const [mx, my, mz] = f.pt(0, -1.0, 6.0);
  fx.add(W, 'motes', mx, my, mz, { radius: 7.5, scale: 1.1, count: 120 });
}

// =============================================================================
// 5. MAIN SWITZERLAND ENTRY POINT
// =============================================================================

export function switzerland(ctx, world) {
  const { water, life, fx } = world;
  const r = ctx.rng;

  // ---- Emerald Alpine Lake, Glacial Stream & Glacial Waterfall ----
  water.area(W, 'alpine', {
    x0: LAKE.x - LAKE.rx - 20, x1: LAKE.x + LAKE.rx + 20, z0: LAKE.z - LAKE.rz - 20, z1: LAKE.z + LAKE.rz + 20,
    step: 5, level: LAKE.level,
    inside: (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 1.05 && ctx.h(x, z) < LAKE.level + 0.3,
    foam: (x, z) => smooth(22, 4, Math.hypot(x - 1506, z - 138)),
  });
  water.river(W, 'alpine', STREAM, { widen: 1.25, speed: 2.2, foam: () => 0.25 });

  glacialWaterfall(ctx, water, fx);
  viaductAndTrain(ctx, world);
  cableway(ctx, world);
  lakesideBoathouseAndJetty(ctx, world);
  crystalCavern(ctx, fx);

  // ---- Authentic Valais / Zermatt Alpine Village (4 Village Archetypes + Village Square!) ----
  const churchX = VILLAGE.x + 34, churchZ = VILLAGE.z - 22;
  swissChurch(ctx, churchX, churchZ);

  // Central cobblestone Village Square with alpine wooden fountain, benches, Swiss flag & trail signpost
  const sqX = VILLAGE.x - 4, sqZ = VILLAGE.z - 4;
  alpineTrough(ctx, sqX, sqZ, 0.25, 3.4);
  wanderwegSign(ctx, sqX + 9.5, sqZ + 5.5, 0.5);
  for (const [bx, bz, byaw] of [[sqX - 6.5, sqZ - 3.5, 0.6], [sqX + 6.5, sqZ - 4.0, -0.6], [sqX - 2.0, sqZ + 7.5, Math.PI]]) {
    const bd = ctx.detail(bx, bz);
    bd.at(bx, ctx.h(bx, bz), bz, byaw, () => bench(bd, 2.0, S(C.wood, M.WOOD)));
  }

  // Archetype 1: 3 Grand Bernese/Valais Hotel & Bakery Chalets framing the village square
  grandHotelChalet(ctx, world, VILLAGE.x - 36, VILLAGE.z - 28, 0.14, 18.8, 12.6, r, { sign: 'chHotel', awningCol: [0.72, 0.05, 0.05] });
  grandHotelChalet(ctx, world, VILLAGE.x - 2, VILLAGE.z - 42, 0.05, 16.4, 11.4, r, { sign: 'chBakery', awningCol: [0.06, 0.28, 0.14] });
  grandHotelChalet(ctx, world, VILLAGE.x + 14, VILLAGE.z + 24, -2.95, 17.5, 11.8, r, { sign: 'chHotel', awningCol: [0.68, 0.08, 0.06] });

  // Archetype 2: Traditional Timber Residence Chalets arranged organically around the village lanes
  const chaletSlots = [
    [-74, -46, 0.15, 12.2, 9.6, true, true],
    [-72, -16, 0.22, 11.4, 9.0, false, false],
    [-70, 18, -0.18, 12.6, 9.8, true, true],
    [-42, 16, -0.08, 11.8, 9.4, false, true],
    [-38, 46, -0.25, 12.4, 9.2, true, false],
    [-8, 46, -0.12, 11.2, 8.8, false, true],
    [34, 46, -0.35, 12.8, 9.5, true, false],
    [58, 16, -0.45, 11.6, 9.0, false, true],
    [66, -18, -0.28, 12.2, 9.4, true, false],
    [62, -52, 0.20, 11.4, 8.8, false, true],
    [28, -56, 0.08, 12.0, 9.2, true, false],
    [-42, -62, 0.18, 11.0, 8.6, false, false],
    [-78, 48, 0.12, 11.8, 9.0, true, true],
    [48, -68, -0.14, 10.8, 8.5, true, false],
  ];
  for (let i = 0; i < chaletSlots.length; i++) {
    const [ox, oz, yaw, cw, cd, warmPine, smoke] = chaletSlots[i];
    const bx = VILLAGE.x + ox + r.range(-2.5, 2.5);
    const bz = VILLAGE.z + oz + r.range(-2.5, 2.5);
    if (PASS_ROAD.near(bx, bz).d < 11 || STREAM.near(bx, bz).d < 14) continue;
    timberChalet(ctx, fx, bx, bz, yaw + r.range(-0.12, 0.12), cw, cd, r, { warmPine, smoke });
  }

  // Archetype 3: 7 Iconic Valais Stilt Granaries (Mazots / Raccards on granite Mäuseplatten!)
  const mazotSpots = [
    [VILLAGE.x - 94, VILLAGE.z - 22, 0.25],
    [VILLAGE.x - 88, VILLAGE.z + 10, -0.18],
    [VILLAGE.x - 60, VILLAGE.z + 62, 0.35],
    [VILLAGE.x + 80, VILLAGE.z - 38, -0.30],
    [VILLAGE.x + 84, VILLAGE.z + 4, -0.52],
    [VILLAGE.x - 18, VILLAGE.z - 78, 0.12],
    [912, -88, 0.40],
  ];
  for (const [mx, mz, myaw] of mazotSpots) {
    if (PASS_ROAD.near(mx, mz).d < 9 || STREAM.near(mx, mz).d < 12) continue;
    mazotRaccard(ctx, mx, mz, myaw, r);
  }

  // Tall Swiss flags in the village square, lakeside jetty plaza & Zermatt station entrance
  for (const [fxp, fzp] of [[sqX - 9, sqZ + 2], [LAKE.x - LAKE.rx - 4, LAKE.z - 24], [STATION.x - 16, STATION.z - 16]]) {
    const d = ctx.detail(fxp, fzp), fy = ctx.h(fxp, fzp);
    post(d, fxp, fzp, 8.2, 0.065, S(C.white, M.METAL), fy);
    if (ctx.world.atlas.chFlag) {
      d.at(fxp, fy + 6.9, fzp, 0.35, () => picture(d, ctx.world.atlas.chFlag, [0.06, -0.75, 0], [1.65, -0.75, 0], [1.65, 0.75, 0], [0.06, 0.75, 0]));
    }
  }

  // ---- Terraced Alpine Pastures: Dry-Stone Walls, Split-Rail Fences, Water Troughs & Simmental Cows ----
  // Authentic dry-stone pasture walls enclosing lush upper-valley grazing terraces
  dryWall(ctx, [[640, -68], [715, -76], [788, -62], [855, -72]], { h: 0.95, color: [0.30, 0.30, 0.31], size: 0.36 });
  dryWall(ctx, [[585, 86], [665, 96], [745, 82], [820, 92]], { h: 0.92, color: [0.28, 0.28, 0.30], size: 0.35 });
  dryWall(ctx, [[860, 48], [918, 66], [965, 42]], { h: 0.90, color: [0.31, 0.30, 0.30], size: 0.34 });

  // Wooden split-rail alpine pasture fences following meadow contours
  const fenceRuns = [
    [[540, -108], [615, -116], [692, -104], [768, -118]],
    [[680, 128], [760, 142], [842, 134], [910, 150]],
    [[935, -130], [990, -142], [1055, -135], [1115, -148]],
  ];
  for (const run of fenceRuns) {
    const fd = ctx.detail(run[0][0], run[0][1]);
    fence(fd, run.map(([x, z]) => [x, ctx.h(x, z), z]), { h: 1.05, gap: 2.4, rails: 2, style: LARCH_MED });
  }

  // Wooden alpine water troughs in grazing pastures
  alpineTrough(ctx, 742, -96, 0.35, 2.8);
  alpineTrough(ctx, 725, 112, -0.45, 2.8);

  // Grazing Swiss Simmental (red-brown/cream) & Brown Swiss dairy cows in natural meadow herds
  const cowTints = [
    [0.88, 0.84, 0.78], // creamy Simmental white-cream
    [0.54, 0.30, 0.14], // warm Simmental chestnut-tan
    [0.42, 0.26, 0.15], // Brown Swiss
    [0.72, 0.56, 0.36], // golden fawn
  ];
  for (let i = 0; i < 40; i++) {
    const cx = r.range(470, 965), cz = r.range(-235, 210);
    if (Math.abs(cz) > halfWidth(cx) - 22 || PASS_ROAD.near(cx, cz).d < 13 || STREAM.near(cx, cz).d < 16) continue;
    const cy = ctx.h(cx, cz);
    if (cy > 88 || ctx.terrain.slope(W, cx, cz) > 0.42) continue;
    const nearTrough = Math.hypot(cx - 742, cz + 96) < 12 || Math.hypot(cx - 725, cz - 112) < 12;
    const act = nearTrough ? AACT.drink : (r.chance(0.72) ? AACT.graze : AACT.lie);
    life.animal(ctx, 'cow', cx, null, cz, r() * TAU, { act, tint: r.pick(cowTints) });
  }

  // ---- Pass Road Traffic, Village Life, Lakeside & Mountain Hiking Trails ----
  const roadPath = new Path(ctx, streetLoop(linePoints(PASS_ROAD, 14), 2.8), { closed: true });
  for (let i = 0; i < 12; i++) {
    life.drive(ctx, r.pick(['car', 'hatch', 'suv', 'camper', 'bus']), roadPath, { speed: r.range(7.5, 11.5) });
  }

  // Strolling villagers & hikers in Zermatt Square, lakeside promenade & uphill alpine trail
  mill(life, ctx, ['hiker', 'photog', 'man', 'woman'], VILLAGE.x, VILLAGE.z, 58, 44, 48, { face: [MATTERHORN.x, MATTERHORN.z], tints: JACKETS });
  const lakeWalk = new Path(ctx, ovalPoints(LAKE.x, LAKE.z, LAKE.rx + 12, LAKE.rz + 12, 22), { closed: true });
  stroll(life, ctx, ['hiker', 'photog', 'man', 'woman'], lakeWalk, 26, { speed: [1.0, 1.45], lane: 1.6, tints: JACKETS });

  // Alpine hiking trail climbing from village edge toward the lower Matterhorn meadow viewpoint
  const hikeTrail = new Path(ctx, [[1145, -40], [1220, -28], [1305, -18], [1385, -36], [1455, -62]], { closed: false });
  stroll(life, ctx, ['hiker', 'hiker', 'photog'], hikeTrail, 14, { speed: [0.85, 1.25], lane: 0.9, tints: JACKETS });
  wanderwegSign(ctx, 1222, -26, -0.2);
  wanderwegSign(ctx, 1386, -34, 0.3);

  // ---- Soaring Mountain Eagles / Raptors & Matterhorn Summit Snow Spindrift ----
  const raptorSpecs = [
    { cx: 1740, cz: -80, rx: 145, rz: 115, y: 315, spd: 0.14, kind: 'vulture', scale: 1.05 },
    { cx: 1810, cz: -145, rx: 165, rz: 130, y: 355, spd: -0.11, kind: 'condor', scale: 0.92 },
    { cx: 1640, cz: 35, rx: 120, rz: 95, y: 235, spd: 0.16, kind: 'vulture', scale: 1.0 },
    { cx: 1245, cz: 255, rx: 110, rz: 85, y: 128, spd: -0.18, kind: 'vulture', scale: 0.95 },
    { cx: 1440, cz: 190, rx: 135, rz: 105, y: 145, spd: 0.15, kind: 'vulture', scale: 0.98 },
    { cx: 1120, cz: -45, rx: 95, rz: 75, y: 105, spd: 0.22, kind: 'raven', scale: 1.1 },
    { cx: 1580, cz: -160, rx: 115, rz: 90, y: 215, spd: -0.19, kind: 'raven', scale: 1.1 },
  ];
  for (let i = 0; i < raptorSpecs.length; i++) {
    const b = raptorSpecs[i];
    const ph0 = i * 1.37;
    life.custom(ctx, 'b', b.kind, (t, out) => {
      const a = ph0 + t * b.spd;
      out.x = b.cx + Math.cos(a) * b.rx;
      out.z = b.cz + Math.sin(a) * b.rz;
      out.y = b.y + Math.sin(t * 0.45 + ph0) * 9.0;
      const vx = -Math.sin(a) * b.rx * b.spd;
      const vz = Math.cos(a) * b.rz * b.spd;
      out.yaw = Math.atan2(-vz, vx);
      out.act = BACT.soar;
    }, { act: BACT.soar, scale: b.scale });
  }

  // Snow spindrift wisps blowing off Matterhorn's hooked summit ridge!
  const sumY = ctx.h(MATTERHORN.x + 12, MATTERHORN.z - 8);
  fx.add(W, 'snowWisp', MATTERHORN.x + 10, sumY + 3, MATTERHORN.z - 8, { radius: 8, scale: 1.45, count: 42 });
  fx.add(W, 'snowWisp', MATTERHORN.x - 18, sumY - 22, MATTERHORN.z + 18, { radius: 10, scale: 1.15, count: 28 });

  // ---- Alpine Conifer Forests (thinning realistically up to treeline), Wildflowers & Glacial Boulders ----
  scatter(ctx, { x0: 250, x1: 1840, spacing: 14.5, seed: 505 }, (x, z, rng2) => {
    const y = ctx.h(x, z);
    const slope = ctx.terrain.slope(W, x, z);
    if (y < 23.2 || y > 142) return;
    if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 124 || Math.hypot(x - STATION.x, z - STATION.z) < 38) return;
    if (PASS_ROAD.near(x, z).d < 10 || STREAM.near(x, z).d < 20) return;
    if (Math.hypot((x - LAKE.x) / (LAKE.rx + 18), (z - LAKE.z) / (LAKE.rz + 18)) < 1.0) return;
    // Keep cableway corridor & viaduct gorge opening clean
    if (x > 1130 && x < 1645 && Math.abs((z - (-72)) - (-0.146) * (x - 1152)) < 14) return;
    if (x > 1110 && x < 1335 && z > 150 && z < 355 && Math.hypot(x - 1220, z - 255) < 75) return;

    // Rocky glacial boulders scattered on scree & steep alpine slopes
    if (slope > 0.56 || y > 118) {
      if (rng2.chance(0.22) && slope < 1.15) {
        rock(ctx, x, z, rng2.range(0.8, 2.6), [0.27, 0.28, 0.30], { kind: rng2.chance(0.5) ? 'rock2' : 'rock', sink: 0.35 });
      }
      return;
    }

    // Lush alpine wildflower & lupin tufts in lower sun-drenched meadows
    if (y < 52 && rng2.chance(0.52)) {
      if (rng2.chance(0.62)) {
        const tuftKind = rng2.pick(['flowers', 'flowers', 'lupin', 'fern']);
        ctx.add(tuftKind, x, y - 0.05, z, rng2() * TAU, rng2.range(0.9, 1.45));
      }
      return;
    }

    // Alpine spruce/cedar/pinyon forest thinning organically in density & height toward treeline (y ~ 110..136 m)
    const treelineFade = smooth(136, 98, y);
    if (!rng2.chance(treelineFade * 0.92)) return;

    const scaleByAlt = lerp(0.52, 1.25, treelineFade) * rng2.range(0.78, 1.22);
    const sp = y > 106
      ? rng2.pick(['pinyon', 'juniper', 'cedar2'])
      : (y < 48 && rng2.chance(0.18) ? 'birch' : rng2.pick(['cedar', 'cedar', 'cedar2', 'pinyon']));
    ctx.add(sp, x, y - 0.35, z, rng2() * TAU, scaleByAlt);
  });
}
