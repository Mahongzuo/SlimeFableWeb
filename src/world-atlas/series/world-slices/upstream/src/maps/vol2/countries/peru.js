// Peru: Authentic polygonal-granite Machu Picchu citadel (Torreón Temple of the Sun,
// Intihuatana sacred pyramid, Temple of the Three Windows & Sacred Plaza, restored ichu-thatched
// Casa del Guardián, Urban Kanchas & 16 cascading stone fountains, Sun Gate), 16-tier curved
// Inca agricultural terraces, Aguas Calientes pueblo & woven Inca suspension bridge,
// Vistadome railway, llamas, condors, cloud-forest mist & buried Inca Gold Vault.
import { M } from '../../../world/geo.js';
import {
  S, C, walls, gableRoof, hipRoof, windowAt, doorAt, balconyAt, awning,
  signBoard, picture, cable, post, bench, lampPost, laundry,
} from '../../../world/kit.js';
import {
  CITADEL, HUAYNA, VILLAGE, URUBAMBA, RAIL_LINE, INCA_TRAIL, TERRACE_ARC, terraceAt,
} from '../layout/peru.js';
import { Path, ACT, AACT, BACT } from '../../../world/life.js';
import { scatter } from '../../../world/vegetation.js';
import {
  rock, cavityFrame, roomShell, chamberLamp, linePoints, ovalPoints, stroll, mill, stall, streetLoop,
} from '../../../world/countries/common.js';
import { TAU, lerp, boxSD } from '../../../lib/math.js';

// ---- Authentic Weathered Andean Granite & Material Palette ------------------
// Never stark white: weathered Andean grey-buff ashlar granite & golden ichu thatch
const INCA_GRANITE = S([0.36, 0.35, 0.32], M.ASHLAR, 0.56);
const INCA_LIGHT   = S([0.42, 0.40, 0.36], M.ASHLAR, 0.46);
const INCA_DARK    = S([0.26, 0.25, 0.23], M.ROCK, 0.68);
const INCA_MOSS    = S([0.31, 0.33, 0.26], M.ASHLAR, 0.72);
const INCA_SHADOW  = S([0.045, 0.042, 0.038], M.PLAIN, 0.92);
const THATCH_ICHU  = S([0.48, 0.37, 0.19], M.THATCH, 0.55);
const THATCH_RIDGE = S([0.35, 0.26, 0.13], M.THATCH, 0.80);
const TIMBER_DARK  = S(C.darkWood, M.WOOD);
const TIMBER_WARM  = S(C.wood, M.WOOD);
const ROPE_ICHU    = S([0.46, 0.36, 0.19], M.ROPE, 0.72);
const GOLD_INTI    = S([0.95, 0.70, 0.14], M.GOLD, 0.22);
const WATER_BASIN  = S([0.14, 0.44, 0.52], M.WATER, 0.25);
const WATER_FALL   = S([0.52, 0.78, 0.84], M.WATER, 0.15, 0.08);

const ANDEAN_TEXTILES = [
  [0.74, 0.07, 0.14], // cochineal crimson
  [0.82, 0.48, 0.04], // Andean saffron gold
  [0.06, 0.38, 0.46], // highland turquoise
  [0.58, 0.06, 0.34], // woven magenta
  [0.10, 0.20, 0.54], // indigo blue
  [0.72, 0.24, 0.06], // burnt terracotta
];

// ---- Authentic Inca Masonry Architectural Helpers ---------------------------

// Battered (inward-leaning) rectangular stone prism using geo.loft
function batteredPrism(g, cx, y0, cz, wBot, dBot, wTop, dTop, h, style, { caps = true } = {}) {
  g.style(style);
  const hw0 = wBot * 0.5, hd0 = dBot * 0.5;
  const hw1 = wTop * 0.5, hd1 = dTop * 0.5;
  const y1 = y0 + h;
  const bot = [[cx - hw0, y0, cz + hd0], [cx + hw0, y0, cz + hd0], [cx + hw0, y0, cz - hd0], [cx - hw0, y0, cz - hd0]];
  const top = [[cx - hw1, y1, cz + hd1], [cx + hw1, y1, cz + hd1], [cx + hw1, y1, cz - hd1], [cx - hw1, y1, cz - hd1]];
  g.loft([bot, top], { closed: true, caps, smooth: false, flip: false });
}

// Recessed trapezoidal Inca niche or blind doorway on a wall face facing +z at plane z
function trapNiche(g, cx, y0, z, wBot, wTop, h, depth, style, { lintel = true } = {}) {
  const hb = wBot * 0.5, ht = wTop * 0.5, y1 = y0 + h, zi = z - depth;
  // Dark shadowed back
  g.style(INCA_SHADOW);
  g.quad([cx - hb, y0, zi], [cx + hb, y0, zi], [cx + ht, y1, zi], [cx - ht, y1, zi]);
  // Splayed stone reveals (left, right, sill, soffit)
  g.style(style);
  g.quad([cx - hb, y0, z], [cx - hb, y0, zi], [cx - ht, y1, zi], [cx - ht, y1, z]);
  g.quad([cx + hb, y0, zi], [cx + hb, y0, z], [cx + ht, y1, z], [cx + ht, y1, zi]);
  g.quad([cx - hb, y0, z], [cx + hb, y0, z], [cx + hb, y0, zi], [cx - hb, y0, zi]);
  g.quad([cx - ht, y1, zi], [cx + ht, y1, zi], [cx + ht, y1, z], [cx - ht, y1, z]);
  // Monolithic granite lintel slab
  if (lintel) {
    g.rbox(cx, y1, z - depth * 0.35, wTop + 0.42, 0.24, depth + 0.14, 0.04);
  }
}

// Wall segment pierced by N open trapezoidal windows or doorways (along X, wall thickness t along Z)
function piercedTrapWall(g, w, h, t, style, openings) {
  // openings: [{ cx, y0, wBot, wTop, oh }] sorted by cx ascending
  g.style(style);
  const hz = t * 0.5;
  let curX = -w * 0.5;
  for (const op of openings) {
    const xL = op.cx - op.wBot * 0.5;
    const xR = op.cx + op.wBot * 0.5;
    const xLT = op.cx - op.wTop * 0.5;
    const xRT = op.cx + op.wTop * 0.5;
    const y0 = op.y0, y1 = op.y0 + op.oh;

    // Solid pier left of opening
    if (xL > curX + 0.02) {
      g.box((curX + xL) * 0.5, 0, 0, xL - curX, h, t);
    }
    // Sill wall below window (if y0 > 0)
    if (y0 > 0.02) {
      g.box(op.cx, 0, 0, op.wBot, y0, t);
    }
    // Left & right triangular spandrels making the true trapezoid splay
    for (const s of [-1, 1]) {
      const xb = s < 0 ? xL : xR;
      const xt = s < 0 ? xLT : xRT;
      const xOut = xb;
      // Front & back triangles (+z and -z)
      if (s < 0) {
        g.triangle([xOut, y0, hz], [xt, y1, hz], [xOut, y1, hz]);
        g.triangle([xOut, y0, -hz], [xOut, y1, -hz], [xt, y1, -hz]);
        // Splayed reveal quad facing right-down into opening
        g.quad([xOut, y0, -hz], [xOut, y0, hz], [xt, y1, hz], [xt, y1, -hz]);
      } else {
        g.triangle([xOut, y0, hz], [xOut, y1, hz], [xt, y1, hz]);
        g.triangle([xOut, y0, -hz], [xt, y1, -hz], [xOut, y1, -hz]);
        // Splayed reveal quad facing left-down into opening
        g.quad([xOut, y0, hz], [xOut, y0, -hz], [xt, y1, -hz], [xt, y1, hz]);
      }
    }
    // Monolithic granite lintel & wall above opening
    const topH = Math.max(0.28, h - y1);
    g.box(op.cx, y1, 0, op.wBot + 0.04, topH, t);
    g.rbox(op.cx, y1 - 0.02, 0, op.wTop + 0.52, 0.28, t + 0.08, 0.04);

    curX = xR;
  }
  // Remaining solid pier on the right
  if (w * 0.5 > curX + 0.02) {
    g.box((curX + w * 0.5) * 0.5, 0, 0, w * 0.5 - curX, h, t);
  }
}

// Steep battered Inca stone gable end with protruding stone tie-pegs (clavos)
function incaGableEnd(g, xSide, yBase, d, rise, thick, style) {
  const s = Math.sign(xSide) || 1;
  const hd = d * 0.5, ht = thick * 0.5;
  const xOut = xSide + s * ht, xIn = xSide - s * ht;
  g.style(style);
  // Outer & inner gable triangles
  if (s > 0) {
    g.triangle([xOut, yBase, hd], [xOut, yBase, -hd], [xOut, yBase + rise, 0]);
    g.triangle([xIn, yBase, -hd], [xIn, yBase, hd], [xIn, yBase + rise, 0]);
  } else {
    g.triangle([xOut, yBase, -hd], [xOut, yBase, hd], [xOut, yBase + rise, 0]);
    g.triangle([xIn, yBase, hd], [xIn, yBase, -hd], [xIn, yBase + rise, 0]);
  }
  // Sloped gable rake edges
  for (const zs of [-1, 1]) {
    const aOut = [xOut, yBase, zs * hd], bOut = [xOut, yBase + rise, 0];
    const aIn  = [xIn, yBase, zs * hd],  bIn  = [xIn, yBase + rise, 0];
    if (s * zs > 0) g.quad(aOut, bOut, bIn, aIn);
    else g.quad(aIn, bIn, bOut, aOut);
  }
  // Protruding cylindrical Inca stone tie-pegs (clavos) along the gable rake
  g.style(INCA_LIGHT);
  for (let k = 1; k <= 3; k++) {
    const t = k / 4;
    const py = yBase + rise * t - 0.12;
    const pz = hd * (1 - t) - 0.18;
    for (const zs of [-1, 1]) {
      g.box(xSide + s * (ht + 0.12), py, zs * pz, 0.28, 0.14, 0.14);
    }
  }
  // Crown ring-stone at apex
  g.box(xSide + s * (ht + 0.14), yBase + rise - 0.35, 0, 0.30, 0.16, 0.16);
}

// Thick overhanging golden ichu-grass thatched gable roof with braided ridge & timber rafters
function ichuThatchRoof(g, w, d, yEave, rise, over = 0.72) {
  gableRoof(g, w, d, yEave, rise, over, THATCH_ICHU, {
    gable: INCA_GRANITE, ridge: THATCH_RIDGE, thick: 0.34,
  });
  // Extra layered thatch eave skirts & exposed Andean timber ridge purlins
  g.style(THATCH_RIDGE);
  const hw = w * 0.5 + over + 0.08;
  g.cylinder(-hw, yEave + rise + 0.08, 0, 0.18, 0.18, 0.12, 6);
  g.box(0, yEave + rise + 0.02, 0, hw * 2, 0.22, 0.36);
  // Exposed dark timber rafters peeking under both eaves
  g.style(TIMBER_DARK);
  const nRaf = Math.max(4, Math.floor(w / 1.4));
  const hd = d * 0.5 + over;
  const drop = rise * (over / (d * 0.5));
  for (let i = 0; i <= nRaf; i++) {
    const rx = -w * 0.46 + (i / nRaf) * (w * 0.92);
    for (const s of [-1, 1]) {
      g.tube([[rx, yEave + rise - 0.18, 0], [rx, yEave - drop - 0.12, s * (hd - 0.08)]], 0.055, 4, { caps: false });
    }
  }
}

// Complete authentic Inca stone house (Kancha / Wayrana / Casa del Guardián)
function incaHouse(ctx, x, z, yaw, w, d, h, {
  roofed = false, openFront = false, doors = 2, niches = 4, stone = INCA_GRANITE, gableRise = null,
} = {}) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z);
  const det = ctx.detail(x, z);
  const rise = gableRise ?? Math.min(3.6, d * 0.52);
  ctx.block(x, z, w * 0.52, d * 0.52, yaw, y + h + (roofed ? rise : 1.5));

  g.at(x, y, z, yaw, () => {
    const t = 0.68;
    // Heavy battered stone plinth sinking deep into sloped hillside
    batteredPrism(g, 0, -1.7, 0, w + 0.65, d + 0.65, w + 0.12, d + 0.12, 1.75, INCA_DARK);
    // Stone interior floor slab
    g.style(INCA_MOSS);
    g.box(0, 0, 0, w - 0.3, 0.14, d - 0.3, 'y');

    // Back wall (-z)
    g.style(stone);
    g.box(0, 0, -d * 0.5 + t * 0.5, w, h, t);
    // Side walls (-x and +x)
    g.box(-w * 0.5 + t * 0.5, 0, 0, t, h, d - t * 2);
    g.box(w * 0.5 - t * 0.5, 0, 0, t, h, d - t * 2);

    // Front wall (+z): either open-front Wayrana with central stone pillar, or pierced trapezoidal doorways
    if (openFront) {
      g.style(INCA_LIGHT);
      // Corner anta piers & central square monolithic pillar
      g.box(-w * 0.5 + 0.65, 0, d * 0.5 - t * 0.5, 1.3, h, t);
      g.box(w * 0.5 - 0.65, 0, d * 0.5 - t * 0.5, 1.3, h, t);
      g.rbox(0, 0, d * 0.5 - t * 0.5, 0.68, h, 0.68, 0.04);
      // Heavy timber front lintel beam supporting thatched roof
      g.style(TIMBER_DARK);
      g.box(0, h - 0.24, d * 0.5 - t * 0.5, w - 0.4, 0.28, 0.44);
    } else {
      const ops = [];
      for (let i = 0; i < doors; i++) {
        const cx = doors === 1 ? 0 : (-w * 0.28 + (i / (doors - 1)) * (w * 0.56));
        ops.push({ cx, y0: 0, wBot: 1.32, wTop: 1.04, oh: Math.min(2.35, h - 0.7) });
      }
      g.at(0, 0, d * 0.5 - t * 0.5, 0, () => piercedTrapWall(g, w, h, t, stone, ops));
    }

    // Gables & roof
    if (roofed) {
      ichuThatchRoof(g, w, d, h, rise, 0.78);
      // Protruding tie-pegs outside the gable faces
      for (const s of [-1, 1]) incaGableEnd(g, s * (w * 0.5 - t * 0.5), h, d, rise, t, stone);
    } else {
      // Weathered roofless Inca ruin with exposed steep stone gables & tie-pegs
      for (const s of [-1, 1]) incaGableEnd(g, s * (w * 0.5 - t * 0.5), h, d, rise, t, stone);
    }
  });

  // Interior recessed trapezoidal wall niches along back wall (detail layer)
  if (niches > 0) {
    det.at(x, y, z, yaw, () => {
      const span = w - 2.6;
      for (let i = 0; i < niches; i++) {
        const nx = niches === 1 ? 0 : (-span * 0.5 + (i / (niches - 1)) * span);
        trapNiche(det, nx, 1.15, -d * 0.5 + 0.72, 0.72, 0.54, 1.05, 0.34, INCA_LIGHT);
      }
    });
  }
}

// ---- 16-Tier Curved Agricultural Terraces (Andenes) & 3 Stone Staircases ----
function agriculturalTerraces(ctx) {
  const { cx, cz, sx, sz, rInner, rOuter, tiers, aSW, aNW, stairs } = TERRACE_ARC;
  const dr = (rOuter - rInner) / tiers;
  const aEnd = aNW + TAU; // wraps cleanly past +PI

  const angDist = (a, b) => {
    let d = a - b;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return Math.abs(d);
  };

  // 16 sweeping curved dry-stone retaining walls
  for (let tier = 0; tier < tiers; tier++) {
    const rWall = rInner + tier * dr + 0.6;
    const arcLen = rWall * (aEnd - aSW);
    const segs = Math.max(10, Math.round(arcLen / 3.4));
    const da = (aEnd - aSW) / segs;
    const stone = tier % 3 === 0 ? INCA_MOSS : (tier % 2 === 0 ? INCA_GRANITE : INCA_LIGHT);

    for (let i = 0; i < segs; i++) {
      const a0 = aSW + i * da;
      const a1 = a0 + da;
      const am = (a0 + a1) * 0.5;
      const px = cx + Math.cos(am) * rWall * sx;
      const pz = cz + Math.sin(am) * rWall * sz;

      // Skip segments under the elevated Guardhouse overlook plateau
      if (boxSD(px, pz, CITADEL.x - 84, CITADEL.z + 40, 18, 17, 6) < 0) continue;

      // Leave clean passage gaps where the 3 radial stone staircases cut through
      let onStair = false;
      for (let s = 0; s < stairs.length; s++) {
        if (angDist(am, stairs[s]) * rWall < 2.45 + da*rWall*.5) { onStair = true; break; }
      }
      if (onStair) continue;

      const x0 = cx + Math.cos(a0) * rWall * sx, z0 = cz + Math.sin(a0) * rWall * sz;
      const x1 = cx + Math.cos(a1) * rWall * sx, z1 = cz + Math.sin(a1) * rWall * sz;
      const segW = Math.hypot(x1 - x0, z1 - z0) + 0.45;
      const yaw = Math.atan2(-(z1 - z0), x1 - x0);
      // Sample terrain at upper side of terrace wall so coping sits flush with tread
      const ux = cx + Math.cos(am) * (rWall - 1.2) * sx;
      const uz = cz + Math.sin(am) * (rWall - 1.2) * sz;
      const yTop = ctx.h(ux, uz) + 0.12;
      const wallH = 3.9;

      const g = ctx.geo(px, pz);
      g.at(px, yTop - wallH, pz, yaw, () => {
        batteredPrism(g, 0, 0, 0, segW, 1.55, segW, 1.05, wallH, stone);
        // Coping capstones along top edge
        g.style(INCA_LIGHT);
        g.box(0, wallH - 0.16, 0, segW + 0.04, 0.20, 1.15);
        // Projecting Inca flying steps (sarunas) on the outer downhill wall face every 4th bay
        if ((i + tier) % 4 === 0 && segW > 5) {
          for (let st = 0; st < 3; st++) {
            g.box(-1.1 + st * 0.9, 1.0 + st * 0.85, -0.72, 0.65, 0.16, 0.58);
          }
        }
      });
    }
  }

  // 3 monumental recessed stone staircases (escalinatas) intersecting all 16 tiers
  for (let sIdx = 0; sIdx < stairs.length; sIdx++) {
    const a = stairs[sIdx];
    const stairW = sIdx === 0 ? 3.6 : 2.6;
    const n=tiers*18,dr=(rOuter-rInner)/n,rx=Math.cos(a)*sx,rz=Math.sin(a)*sz;
    const yaw=Math.atan2(-rz,rx),run=dr*Math.hypot(rx,rz);
    const path=[];
    for(let k=0;k<n;k++){
      const rad=rInner+(k+.5)*dr,px=cx+rx*rad,pz=cz+rz*rad;
      const y=TERRACE_ARC.topY-(k+.5)*TERRACE_ARC.drop/18;
      const g=ctx.geo(px,pz);
      g.at(px,y,pz,yaw,()=>{
        g.style(INCA_LIGHT);g.box(0,-2.6,0,run,2.6,stairW);
        if(k%18>1)for(const side of [-1,1]){
          g.style(INCA_GRANITE);g.box(0,-1,side*(stairW*.5+.18),run,1.42,.36);
        }
      });
      path.push([px,y,pz]);
    }
    (ctx.world.peruStairs??=[]).push(path);
  }

  // 6 Eastern flank terraces stepping down toward the Huayna Picchu saddle
  for (let tier = 0; tier < 6; tier++) {
    const tx = CITADEL.x + 98 + tier * 9.0;
    for (let tz = CITADEL.z - 46; tz <= CITADEL.z + 28; tz += 13) {
      if (Math.hypot((tx - (CITADEL.x + 128)) / 48, (tz - (CITADEL.z - 12)) / 62) > 1.02) continue;
      const yTop = ctx.h(tx - 1.5, tz) + 0.1;
      const g = ctx.geo(tx, tz);
      g.at(tx, yTop - 3.9, tz, 0.08 * Math.sin(tz * 0.04), () => {
        batteredPrism(g, 0, 0, 0, 1.45, 13.4, 1.0, 13.4, 3.9, tier % 2 ? INCA_MOSS : INCA_GRANITE);
      });
    }
  }
}

// ---- Ensemble 1: Temple of the Sun (Torreón) & Royal Tomb Cave --------------
function templeOfTheSun(ctx) {
  const sx = CITADEL.x + 16, sz = CITADEL.z + 40;
  const sy = ctx.h(sx, sz);
  const g = ctx.geo(sx, sz);
  const det = ctx.detail(sx, sz);
  const yaw = -0.35;
  ctx.cyl(sx, sz, 9.2, sy + 11.5);

  g.at(sx, sy, sz, yaw, () => {
    // 1. Sculpted natural granite outcrop boulder forming the Royal Tomb (Tumba Real) base
    g.style(INCA_DARK);
    g.rbox(0, -1.8, 0, 15.8, 5.1, 14.2, 1.2);
    g.rbox(-2.4, -1.6, 2.2, 9.4, 4.6, 8.6, 1.1);
    g.style(INCA_GRANITE);
    g.rbox(1.8, -1.2, -1.8, 10.6, 4.4, 9.8, 0.9);
    // Natural rocky crag facets around the boulder shoulder
    g.style(INCA_DARK);
    g.cylinder(-5.2, -1.6, 3.6, 3.4, 1.8, 4.2, 7);
    g.cylinder(4.8, -1.6, 4.2, 3.6, 2.0, 4.0, 7);

    // Royal Tomb carved cave entrance recessed beneath the NE/front side of the boulder
    g.at(0.5, 0.0, 6.9, 0, () => {
      trapNiche(g, 0, 0, 0.25, 3.2, 2.4, 3.0, 2.4, INCA_LIGHT);
      // Carved stepped ceremonial altar inside the Royal Tomb
      g.style(INCA_LIGHT);
      g.box(0, 0.05, -0.8, 2.2, 0.65, 1.2);
      g.box(0, 0.70, -1.1, 1.6, 0.55, 0.8);
    });

    // 2. Iconic curved semicircular finely-dressed granite tower (Torreón) atop the boulder
    const yTower = 3.1;
    const hTower = 6.2;
    const rBot = 6.35, rTop = 5.75, thick = 0.96;
    const segs = 13;
    const aStart = -Math.PI * 0.62, aEnd = Math.PI * 0.62; // ~223° horseshoe curve
    const da = (aEnd - aStart) / segs;

    // Stone floor platform inside the Torreón + carved central solstice rock altar
    g.style(INCA_MOSS);
    g.cylinder(0, yTower - 0.2, 0, rBot - 0.3, rBot - 0.3, 0.4, 16);
    g.style(INCA_DARK);
    g.rbox(-0.6, yTower + 0.15, 0.2, 2.8, 1.35, 2.2, 0.35);

    // Build curved horseshoe masonry segments with 3 pierced trapezoidal solstice windows (segs 3, 6, 9)
    for (let i = 0; i < segs; i++) {
      const a0 = aStart + i * da;
      const a1 = a0 + da;
      const am = (a0 + a1) * 0.5;
      const segLen = 2 * rBot * Math.sin(da * 0.5) + 0.16;
      const mx = Math.cos(am) * (rBot - thick * 0.5);
      const mz = Math.sin(am) * (rBot - thick * 0.5);
      const segYaw = Math.PI * 0.5 - am; // local +z points radially outward (cos(am), 0, sin(am))
      const hasWindow = (i === 3 || i === 6 || i === 9);

      g.at(mx, yTower, mz, segYaw, () => {
        if (hasWindow) {
          // Pierced trapezoidal solstice window looking out over the Urubamba valley!
          piercedTrapWall(g, segLen, hTower, thick, INCA_LIGHT, [
            { cx: 0, y0: 2.0, wBot: 1.35, wTop: 1.05, oh: 1.95 },
          ]);
          // Protruding carved stone serpent-pegs beneath the solstice window sill
          g.style(INCA_GRANITE);
          for (const px of [-0.52, 0.52]) g.box(px, 1.72, thick * 0.5 + 0.16, 0.18, 0.16, 0.32);
        } else {
          batteredPrism(g, 0, 0, 0, segLen, thick, segLen * 0.94, thick * 0.86, hTower, INCA_LIGHT);
        }
        // Finely fitted parapet coping course
        g.style(INCA_GRANITE);
        g.box(0, hTower - 0.14, 0, segLen * 0.96, 0.18, thick * 0.92);
      });
    }

    // 3. Connected straight-walled Royal Residence wing adjoining the back (-x) of the Torreón
    g.at(-7.2, yTower - 0.6, 0, 0, () => {
      batteredPrism(g, 0, -2.5, 0, 8.6, 11.4, 8.2, 10.8, 2.55, INCA_DARK);
      g.style(INCA_GRANITE);
      g.box(-3.8, 0, 0, 0.72, 5.2, 10.4); // west back wall
      g.box(0, 0, -4.9, 8.2, 5.2, 0.72);  // north wall
      g.box(0, 0, 4.9, 8.2, 5.2, 0.72);   // south wall
      // Pierced double-jamb trapezoidal entrance doorway on north face
      g.at(0, 0, -4.9, 0, () => piercedTrapWall(g, 8.2, 5.2, 0.72, INCA_LIGHT, [
        { cx: -0.6, y0: 0, wBot: 1.45, wTop: 1.12, oh: 2.55 },
      ]));
      incaGableEnd(g, -3.8, 5.2, 10.4, 2.8, 0.72, INCA_GRANITE);
    });
  });

  // Carved stone steps wrapping up beside the Royal Tomb
  det.at(sx, sy, sz, yaw, () => {
    det.style(INCA_LIGHT);
    for (let k = 0; k < 8; k++) {
      det.box(-6.8 + k * 0.42, k * 0.36, 7.6, 0.75, 0.38, 2.1);
    }
  });
}

// ---- Ensemble 2: Intihuatana Sacred Pyramid & Monolithic Gnomon Stone -------
function intihuatanaPyramid(ctx) {
  const ix = CITADEL.x + 46, iz = CITADEL.z - 46;
  const iy = ctx.h(ix, iz);
  const yaw = 0.22;
  const g = ctx.geo(ix, iz);
  const det = ctx.detail(ix, iz);
  ctx.block(ix, iz, 13.5, 11.5, yaw, iy + 12.5);

  g.at(ix, iy, iz, yaw, () => {
    // 4-tiered stepped battered polygonal granite pyramid platform
    const tiers = [
      { y: -2.0, h: 4.8, wb: 25.0, db: 21.0, wt: 23.4, dt: 19.6, s: INCA_DARK },
      { y: 2.8,  h: 2.7, wb: 20.2, db: 16.6, wt: 19.0, dt: 15.6, s: INCA_GRANITE },
      { y: 5.5,  h: 2.4, wb: 15.6, db: 12.6, wt: 14.6, dt: 11.8, s: INCA_GRANITE },
      { y: 7.9,  h: 2.0, wb: 11.4, db: 9.2,  wt: 10.6, dt: 8.6,  s: INCA_LIGHT },
    ];
    for (const tr of tiers) {
      batteredPrism(g, 0, tr.y, 0, tr.wb, tr.db, tr.wt, tr.dt, tr.h, tr.s);
      // Crisp stone coping rim on every terrace ledge
      g.style(INCA_LIGHT);
      g.box(0, tr.y + tr.h - 0.14, 0, tr.wt + 0.18, 0.18, tr.dt + 0.18);
    }

    // Low ceremonial granite parapet framing the summit sanctuary plaza
    const yTop = 9.9;
    g.style(INCA_LIGHT);
    g.box(0, yTop, -4.05, 10.2, 0.85, 0.55);
    g.box(-5.05, yTop, 0, 0.55, 0.85, 8.2);
    g.box(5.05, yTop, 0, 0.55, 0.85, 8.2);
    for (const s of [-1, 1]) g.box(s * 3.4, yTop, 4.05, 3.4, 0.85, 0.55);

    // Monumental granite staircase ascending the +z front face through all 4 tiers
    const nSteps = 28;
    const stairW = 3.2;
    for (let k = 0; k < nSteps; k++) {
      const t = k / (nSteps - 1);
      const sy = lerp(-0.2, yTop - 0.25, t);
      const sz = lerp(11.4, 3.9, t);
      g.style(INCA_LIGHT);
      g.box(0, sy - 0.4, sz, stairW, 0.65, 0.52);
    }
    // Flanking stepped stone balustrades
    g.style(INCA_GRANITE);
    for (const s of [-1, 1]) {
      g.tube([[s * 1.95, 0.2, 11.4], [s * 1.95, yTop + 0.65, 3.9]], [0.36, 0.34], 4);
    }

    // Iconic Carved Monolithic Angular Intihuatana ("Hitching Post of the Sun") Gnomon Stone!
    g.style(INCA_LIGHT);
    // Natural carved stepped bedrock base with angled altar ledges
    batteredPrism(g, 0, yTop, -0.3, 4.4, 3.8, 3.9, 3.3, 0.72, INCA_GRANITE);
    batteredPrism(g, 0.15, yTop + 0.72, -0.35, 3.0, 2.5, 2.5, 2.0, 0.62, INCA_LIGHT);
    // Offset ceremonial carved step-shelf on east side
    g.rbox(-1.35, yTop + 0.72, 0.4, 1.35, 0.48, 1.45, 0.06);
    // Angular 4-sided carved monolithic gnomon pointer (slightly tapered & rotated to cardinal axes)
    g.at(0.18, yTop + 1.34, -0.38, 0.42, () => {
      batteredPrism(g, 0, 0, 0, 0.86, 0.68, 0.62, 0.48, 1.92, INCA_LIGHT);
      // Slanted top solar-shadow facet
      g.style(INCA_GRANITE);
      g.rbox(0, 1.88, 0, 0.62, 0.18, 0.48, 0.04);
    });
  });

  // Mid-landing trapezoidal gateway framing the staircase
  det.at(ix, iy + 5.5, iz, yaw, () => {
    det.at(0, 0, 6.2, 0, () => {
      piercedTrapWall(det, 5.4, 2.8, 0.65, INCA_LIGHT, [
        { cx: 0, y0: 0, wBot: 2.2, wTop: 1.78, oh: 2.25 },
      ]);
    });
  });
}

// ---- Ensemble 3: Sacred Plaza, Temple of the Three Windows & Main Temple ----
function sacredPlazaEnsemble(ctx) {
  const px = CITADEL.x + 2, pz = CITADEL.z - 52;
  const py = ctx.h(px, pz);
  const g = ctx.geo(px, pz);
  const det = ctx.detail(px, pz);

  // Flagstone-paved Sacred Plaza terrace with low retaining edge facing Main Green Plaza
  g.at(px, py, pz, 0.08, () => {
    batteredPrism(g, 0, -2.6, 0, 26.5, 21.5, 25.6, 20.6, 2.65, INCA_GRANITE);
    g.style(INCA_MOSS);
    g.box(0, 0, 0, 24.8, 0.12, 19.8, 'y');
    // Ceremonial steps down to the Main Green Plaza on the +z edge
    g.style(INCA_LIGHT);
    for (let k = 0; k < 6; k++) g.box(0, -2.0 + k * 0.36, 11.4 - k * 0.42, 6.5, 0.42, 0.48);
  });

  // 1. Temple of the Three Windows (east edge of Sacred Plaza, back wall facing valley +x)
  const wx = px + 11.2, wz = pz + 0.5;
  const wy = ctx.h(wx, wz);
  const wYaw = -Math.PI * 0.5 + 0.08; // open front (+z local) faces -x into Sacred Plaza; back wall (-z local) faces +x valley!
  ctx.block(wx, wz, 3.6, 6.5, 0.08, wy + 5.8);
  g.at(wx, wy, wz, wYaw, () => {
    const W = 12.6, D = 6.0, H = 4.9, t = 0.78;
    batteredPrism(g, 0, -2.0, 0, W + 0.7, D + 0.7, W + 0.15, D + 0.15, 2.05, INCA_DARK);
    g.style(INCA_LIGHT);
    // Open front Wayrana: anta end walls + central square monolithic stone pillar
    g.box(-W * 0.5 + 0.7, 0, D * 0.5 - t * 0.5, 1.4, H, t);
    g.box(W * 0.5 - 0.7, 0, D * 0.5 - t * 0.5, 1.4, H, t);
    g.rbox(0, 0, D * 0.5 - t * 0.5, 0.74, H - 0.2, 0.74, 0.04);
    // Side walls with steep gables
    g.box(-W * 0.5 + t * 0.5, 0, 0, t, H, D - t * 2);
    g.box(W * 0.5 - t * 0.5, 0, 0, t, H, D - t * 2);
    for (const s of [-1, 1]) incaGableEnd(g, s * (W * 0.5 - t * 0.5), H, D, 2.6, t, INCA_LIGHT);

    // ICONIC BACK WALL: 3 large pierced open trapezoidal windows framing the Andean valley!
    g.at(0, 0, -D * 0.5 + t * 0.5, 0, () => {
      piercedTrapWall(g, W, H, t, INCA_LIGHT, [
        { cx: -3.2, y0: 1.55, wBot: 1.75, wTop: 1.38, oh: 2.15 },
        { cx: 0.0,  y0: 1.55, wBot: 1.75, wTop: 1.38, oh: 2.15 },
        { cx: 3.2,  y0: 1.55, wBot: 1.75, wTop: 1.38, oh: 2.15 },
      ]);
    });
    // Flanking ceremonial stone bench & carved Chakana (Andean stepped cross) stone inside
    g.style(INCA_GRANITE);
    g.box(0, 0, -D * 0.5 + 1.35, W - 2.2, 0.52, 0.72);
    g.rbox(-2.2, 0.52, 0.4, 1.3, 0.85, 0.65, 0.04);
  });
  // Blind flanking niches on the Temple of the Three Windows inner back wall
  det.at(wx, wy, wz, wYaw, () => {
    for (const nx of [-5.25, 5.25]) trapNiche(det, nx, 1.65, -2.18, 0.82, 0.64, 1.35, 0.32, INCA_LIGHT);
  });

  // 2. Main Temple (Templo Principal) on the north side of Sacred Plaza, facing +z
  const mx = px - 1.5, mz = pz - 11.2;
  const my = ctx.h(mx, mz);
  const mYaw = 0.08;
  ctx.block(mx, mz, 7.2, 4.6, mYaw, my + 6.5);
  g.at(mx, my, mz, mYaw, () => {
    const W = 13.8, D = 8.4, H = 5.4, t = 0.86;
    batteredPrism(g, 0, -2.0, 0, W + 0.8, D + 0.8, W + 0.15, D + 0.15, 2.05, INCA_DARK);
    g.style(INCA_LIGHT);
    // Monumental 3-walled open-front megalithic Wayrana
    g.box(0, 0, -D * 0.5 + t * 0.5, W, H, t);
    g.box(-W * 0.5 + t * 0.5, 0, 0, t, H, D - t);
    g.box(W * 0.5 - t * 0.5, 0, 0, t, H, D - t);
    // Megalithic foundation corner quoins
    g.style(INCA_GRANITE);
    for (const sx of [-1, 1]) g.rbox(sx * (W * 0.5 - 0.4), 0, D * 0.5 - 0.4, 1.15, 2.2, 1.15, 0.06);
    // Massive carved monolithic sacrificial altar block against center of rear wall
    g.style(INCA_LIGHT);
    g.rbox(0, 0.05, -D * 0.5 + 1.85, 4.8, 1.38, 1.65, 0.08);
    g.rbox(0, 1.43, -D * 0.5 + 1.85, 4.4, 0.24, 1.45, 0.04);
  });
  // 7 recessed trapezoidal ceremonial niches across the Main Temple rear wall & 4 on each side wall
  det.at(mx, my, mz, mYaw, () => {
    for (let i = 0; i < 7; i++) {
      const nx = -4.8 + i * 1.6;
      trapNiche(det, nx, 1.85, -3.30, 0.82, 0.62, 1.38, 0.36, INCA_LIGHT);
    }
    for (const s of [-1, 1]) {
      det.at(s * 6.02, 0, 0, s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, () => {
        for (let i = 0; i < 4; i++) {
          trapNiche(det, -2.4 + i * 1.6, 1.65, 0, 0.78, 0.58, 1.25, 0.34, INCA_LIGHT);
        }
      });
    }
  });

  // 3. Priest's House (Casa del Sacerdote) enclosing the south-west side of the Sacred Plaza
  incaHouse(ctx, px - 10.6, pz + 2.8, Math.PI * 0.5 + 0.08, 10.2, 5.4, 4.1, {
    roofed: false, doors: 2, niches: 4, stone: INCA_GRANITE,
  });
}

// ---- Ensemble 4: Restored Ichu-Thatched Casa del Guardián & Overlook --------
function guardhouseOverlook(ctx) {
  const gx = CITADEL.x - 84, gz = CITADEL.z + 40; // (1436, +20) — classic postcard spot!
  const gy = ctx.h(gx, gz);

  // Stone retaining terrace platform supporting the Guardhouse overlook
  const g = ctx.geo(gx, gz);
  g.at(gx, gy, gz, -0.35, () => {
    batteredPrism(g, 0, -4.5, 0, 26.0, 22.0, 23.6, 19.6, 4.55, INCA_GRANITE);
    g.style(INCA_MOSS);
    g.box(0, 0, 0, 22.8, 0.14, 18.8, 'y');
  });

  // 1. Iconic Casa del Guardián (3-walled open-front Wayrana with thick golden ichu thatched roof!)
  // Faces east-northeast (+x/-z) right across Machu Picchu toward Huayna Picchu
  incaHouse(ctx, gx - 1.5, gz + 3.2, -1.18, 11.4, 5.8, 3.7, {
    roofed: true, openFront: true, niches: 5, stone: INCA_GRANITE, gableRise: 3.5,
  });

  // 2. Companion restored thatched Caretaker House (Kallanka) on the adjacent terrace step
  incaHouse(ctx, gx + 10.5, gz - 12.0, -1.25, 10.6, 5.4, 3.6, {
    roofed: true, openFront: false, doors: 2, niches: 4, stone: INCA_GRANITE, gableRise: 3.2,
  });

  // 3. Carved Funeral Rock (Roca Funeraria) monolith right beside the Guardhouse
  const fx = gx - 9.2, fz = gz - 3.5, fy = ctx.h(fx, fz);
  const fg = ctx.geo(fx, fz);
  fg.at(fx, fy, fz, 0.4, () => {
    batteredPrism(fg, 0, -1.0, 0, 4.8, 3.4, 3.6, 2.4, 2.3, INCA_DARK);
    fg.style(INCA_LIGHT);
    // Carved ceremonial steps climbing the monolith
    for (let k = 0; k < 4; k++) fg.box(-2.4 + k * 0.42, k * 0.42, 0, 0.52, 0.46, 1.35);
    fg.rbox(0.4, 1.3, 0, 2.4, 0.42, 1.85, 0.08);
  });

  // Trailhead welcome plaque (peTrail) on dark Andean timber posts near the Citadel entry
  const tx = CITADEL.x - 66, tz = CITADEL.z - 12;
  if (ctx.world.atlas.peTrail) {
    const td = ctx.detail(tx, tz);
    td.at(tx, ctx.h(tx, tz), tz, 1.45, () => {
      post(td, -1.45, 0, 2.25, 0.09, TIMBER_DARK);
      post(td, 1.45, 0, 2.25, 0.09, TIMBER_DARK);
      // Small thatched rain-hood over the trail plaque
      td.style(THATCH_ICHU);
      td.box(0, 2.26, 0, 3.3, 0.16, 0.65);
      signBoard(td, ctx.world.atlas.peTrail, 0, 1.72, 0.08, 2.85, 0.76, { back: C.darkWood });
    });
  }
}

// ---- Ensemble 5: Urban Sector (Kanchas), 16 Cascading Fountains & Sun Gate --
function urbanSectorAndFountains(ctx, fx) {
  const { x: cx, z: cz } = CITADEL;

  // 1. 16 Cascading Ceremonial Stone Fountains (Pacchas) descending the eastern spine
  const fStartX = cx + 26, fStartZ = cz + 22;
  const fStepX = 3.85, fStepZ = 0.42;
  const fYaw = Math.atan2(-fStepZ, fStepX);

  for (let i = 0; i < 16; i++) {
    const px = fStartX + i * fStepX;
    const pz = fStartZ + i * fStepZ;
    const py = ctx.h(px, pz);
    const g = ctx.geo(px, pz);
    const det = ctx.detail(px, pz);

    g.at(px, py, pz, fYaw, () => {
      // Stepped polygonal stone chamber backing each Paccha
      batteredPrism(g, 0, -1.4, 0, 3.6, 3.4, 3.3, 3.1, 1.5, INCA_GRANITE);
      g.style(INCA_LIGHT);
      // 3-sided finely-cut granite fountain enclosure
      g.box(-1.35, 0.08, 0, 0.52, 1.65, 2.8);
      g.box(0, 0.08, -1.18, 2.9, 1.45, 0.45);
      g.box(0, 0.08, 1.18, 2.9, 1.45, 0.45);
      // Carved stone water basin curb & recessed turquoise water pool
      g.box(0.2, 0.08, 0, 1.85, 0.52, 1.85);
      g.style(WATER_BASIN);
      g.quad([-0.55, 0.62, 0.72], [0.95, 0.62, 0.72], [0.95, 0.62, -0.72], [-0.55, 0.62, -0.72]);
      // Carved stone spout lip & shimmering cascading waterfall sheet!
      g.style(INCA_LIGHT);
      g.box(-0.95, 1.24, 0, 0.78, 0.16, 0.46);
      g.style(WATER_FALL);
      g.card([-0.56, 0.60, -0.14], [-0.56, 0.60, 0.14], [-0.62, 1.28, 0.14], [-0.62, 1.28, -0.14]);
      // Continuous stone aqueduct channel (acequia) connecting into the next basin
      g.style(INCA_GRANITE);
      g.box(1.55, 0.12, -0.92, 1.6, 0.36, 0.58);
      g.style(WATER_BASIN);
      g.quad([0.85, 0.50, -0.75], [2.35, 0.50, -0.75], [2.35, 0.50, -1.08], [0.85, 0.50, -1.08]);

      // Companion stone escalinata stairway running parallel on the +z side of the 16 fountains
      g.style(INCA_LIGHT);
      for (let st = 0; st < 3; st++) {
        g.box(-1.2 + st * 1.28, 0.32 - st * 0.24, 2.45, 1.32, 0.62, 2.1);
      }
    });

    // Ceremonial niche inside every 2nd fountain chamber
    if (i % 2 === 0) {
      det.at(px, py, pz, fYaw + Math.PI * 0.5, () => {
        trapNiche(det, 0, 0.68, -0.94, 0.48, 0.36, 0.58, 0.22, INCA_LIGHT, { lintel: false });
      });
    }
    // Sparkling mist spray on every 4th fountain
    if (i % 4 === 1) {
      fx.add(3, 'spray', px - 0.5, py + 0.9, pz, { radius: 0.25, scale: 0.28, count: 16 });
    }
  }

  // 2. Urban Sector Kanchas (courtyard residential compounds framing the Main Green Plaza & eastern slope)
  const kanchas = [
    // North & West Plaza Halls
    [cx - 34, cz - 54, 0.10, 13.5, 6.2, 4.2, true,  false, 2], // Restored thatched hall
    [cx - 16, cz - 26, 0.08, 12.0, 5.8, 4.0, false, false, 2],
    [cx - 46, cz - 14, 1.54, 13.2, 5.8, 4.0, true,  false, 3], // Long thatched Kallanka facing plaza
    [cx - 46, cz + 14, 1.52, 12.2, 5.6, 3.9, false, false, 2],
    // South Plaza & Royal Quarter Kanchas
    [cx - 22, cz + 46, -0.10, 14.0, 6.2, 4.2, true,  false, 2],
    [cx - 2,  cz + 52, -0.08, 13.2, 6.0, 4.1, false, false, 2],
    [cx + 38, cz + 46, -0.14, 13.4, 6.0, 4.1, true,  false, 2], // Industrial/Artisan quarter thatched hall
    [cx + 58, cz + 44, -0.12, 12.6, 5.8, 3.9, false, false, 2],
    [cx + 76, cz + 38, -0.15, 11.8, 5.6, 3.8, false, true,  0], // Condor-sector Wayrana
    // East Plaza & Three-Doorways (Tres Portadas) Urban Compound
    [cx + 42, cz - 14, 1.48, 14.5, 6.2, 4.2, true,  false, 3], // Long Kallanka on east plaza edge
    [cx + 62, cz - 10, 1.50, 12.8, 5.8, 4.0, false, false, 2],
    [cx + 78, cz - 6,  1.52, 12.2, 5.6, 3.9, false, false, 2],
    [cx + 64, cz - 30, 0.14, 11.8, 5.6, 3.9, false, false, 2],
    [cx + 80, cz - 34, 0.12, 11.4, 5.4, 3.8, false, true,  0],
  ];
  for (const [kx, kz, yaw, w, d, h, roofed, openFront, doors] of kanchas) {
    incaHouse(ctx, kx, kz, yaw, w, d, h, {
      roofed, openFront, doors, niches: 4, stone: roofed ? INCA_GRANITE : INCA_LIGHT,
    });
  }

  // Low stone courtyard dividing walls framing the Main Green Plaza terraces
  const pg = ctx.geo(cx, cz);
  for (const [ax, az, bx, bz] of [
    [cx - 32, cz - 38, cx + 28, cz - 36],
    [cx - 34, cz + 26, cx + 10, cz + 28],
    [cx + 26, cz - 34, cx + 28, cz + 14],
  ]) {
    const len = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(-(bz - az), bx - ax);
    const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
    pg.at(mx, ctx.h(mx, mz) - 0.6, mz, yaw, () => {
      batteredPrism(pg, 0, 0, 0, len, 0.72, len, 0.52, 1.65, INCA_GRANITE);
    });
  }

  // 3. Sacred Rock (Roca Sagrada) monolith & twin Wayranas at the north-east edge facing Huayna Picchu
  const rx = cx + 92, rz = cz - 20, ry = ctx.h(rx, rz);
  const rg = ctx.geo(rx, rz);
  rg.at(rx, ry, rz, 1.52, () => {
    batteredPrism(rg, 0, -1.2, 0, 9.6, 3.6, 9.2, 3.2, 1.85, INCA_GRANITE);
    // Flat-faced mountain-profile monolithic granite slab (Roca Sagrada)
    rg.style(INCA_LIGHT);
    batteredPrism(rg, 0, 0.65, 0, 7.2, 0.96, 6.2, 0.78, 1.85, INCA_LIGHT);
    batteredPrism(rg, -0.4, 2.50, 0, 4.2, 0.76, 1.6, 0.58, 1.45, INCA_LIGHT);
    rg.rbox(1.9, 2.35, 0, 2.2, 0.72, 0.72, 0.18);
  });

  // 4. Sun Gate (Inti Punku) monumental stone gateway framing the Inca Trail approach!
  const sgPt = {};
  INCA_TRAIL.at(INCA_TRAIL.length * 0.68, sgPt); // right on the dramatic ridge approach (~x=1345, z=-35)
  const sgYaw = Math.atan2(sgPt.tx, sgPt.tz);   // local +z along trail so hikers walk straight through!
  const sgy = ctx.h(sgPt.x, sgPt.z);
  const sgg = ctx.geo(sgPt.x, sgPt.z);
  ctx.block(sgPt.x - sgPt.tz * 4.2, sgPt.z + sgPt.tx * 4.2, 2.8, 1.5, sgYaw, sgy + 5.5);
  ctx.block(sgPt.x + sgPt.tz * 4.2, sgPt.z - sgPt.tx * 4.2, 2.8, 1.5, sgYaw, sgy + 5.5);

  sgg.at(sgPt.x, sgy, sgPt.z, sgYaw, () => {
    // Stepped retaining terrace base across the ridge
    batteredPrism(sgg, 0, -2.2, 0, 15.6, 4.4, 14.8, 3.8, 2.25, INCA_DARK);
    // Central monumental double-jamb trapezoidal walk-through portal + flanking lookout windows
    piercedTrapWall(sgg, 14.2, 4.6, 1.25, INCA_LIGHT, [
      { cx: -4.4, y0: 1.5, wBot: 1.45, wTop: 1.15, oh: 1.85 },
      { cx: 0.0,  y0: 0.0, wBot: 2.75, wTop: 2.25, oh: 3.25 },
      { cx: 4.4,  y0: 1.5, wBot: 1.45, wTop: 1.15, oh: 1.85 },
    ]);
    // Recessed double-jamb decorative stone surround on the central portal
    sgg.style(INCA_GRANITE);
    sgg.rbox(0, 3.32, 0, 3.4, 0.36, 1.48, 0.05);
    // Flanking wing guard-walls angled forward along the trail
    for (const s of [-1, 1]) {
      batteredPrism(sgg, s * 6.8, -1.2, 2.1, 1.15, 4.2, 0.88, 4.0, 4.6, INCA_GRANITE);
    }
    // Stone steps paving the trail through Inti Punku
    sgg.style(INCA_LIGHT);
    for (let k = -2; k <= 2; k++) sgg.box(0, -0.15, k * 1.15, 3.2, 0.22, 1.05);
  });
}

// ---- Ensemble 6: Aguas Calientes Pueblo, Artisan Market & Suspension Bridge -
function andeanTownhouse(ctx, x, z, yaw, archetype, r) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z);
  const det = ctx.detail(x, z);
  const w = archetype === 2 ? r.range(10.5, 13.5) : r.range(8.2, 11.4);
  const d = archetype === 2 ? r.range(8.0, 10.2) : r.range(6.8, 9.0);
  const floors = archetype === 2 ? r.int(2, 3) : (archetype === 0 ? 2 : r.int(1, 2));
  const floorH = 3.05;
  const h = floors * floorH + 0.4;
  ctx.block(x, z, w * 0.52, d * 0.52, yaw, y + h + 2.6);

  const plasterCols = [
    [0.74, 0.34, 0.18], // warm terracotta
    [0.78, 0.62, 0.20], // Andean ochre
    [0.16, 0.40, 0.58], // highland cobalt
    [0.76, 0.71, 0.62], // warm cream stucco
    [0.64, 0.18, 0.26], // Peruvian crimson
    [0.68, 0.48, 0.30], // adobe tan
  ];
  const wallCol = r.pick(plasterCols);
  const roofStyle = archetype === 0
    ? S([0.48, 0.17, 0.08], M.ROOF_TILE)
    : (archetype === 1
      ? S(r.pick([[0.46, 0.15, 0.10], [0.14, 0.26, 0.38], [0.22, 0.30, 0.24]]), M.CORRUGATED)
      : S([0.44, 0.16, 0.09], M.ROOF_TILE));

  g.at(x, y, z, yaw, () => {
    // Deep stone ashlar foundation plinth (prevents floating on hillside!)
    g.style(INCA_DARK);
    g.box(0, -2.2, 0, w + 0.36, 2.55, d + 0.36);
    // Ground floor ashlar or plaster walls
    if (archetype === 0 || archetype === 2) {
      walls(g, w, floorH + 0.2, d, S(INCA_GRANITE.c, M.ASHLAR, 0.55), { y: 0.2, plinth: null });
      walls(g, w - 0.06, h - floorH, d - 0.06, S(wallCol, M.PLASTER), { y: floorH + 0.2, plinth: null });
    } else {
      walls(g, w, h, d, S(wallCol, M.PLASTER), { y: 0.2, plinth: null });
    }
    // Roof
    if (archetype === 2) {
      hipRoof(g, w, d, h + 0.2, 2.1, 0.65, roofStyle, { soffit: C.darkWood });
    } else {
      gableRoof(g, w, d, h + 0.2, 2.0, 0.55, roofStyle, { gable: S(wallCol, M.PLASTER) });
    }
  });

  // Architectural details: windows, doorways, cantilevered wooden Andean balconies & shop awnings
  det.at(x, y, z, yaw, () => {
    const hd = d * 0.5;
    // Front door & warm glowing windows
    doorAt(det, 0, hd, 1.15, 2.25, { color: C.darkWood, frame: C.wood });
    const nWin = Math.max(2, Math.floor((w - 1.2) / 2.4));
    for (let f = 0; f < floors; f++) {
      const wy = 0.2 + f * floorH + floorH * 0.52;
      for (let k = 0; k < nWin; k++) {
        const wx = (k - (nWin - 1) * 0.5) * (w / nWin);
        if (f === 0 && Math.abs(wx) < 1.1) continue;
        windowAt(det, wx, wy, hd, 0.92, 1.15, {
          frame: C.darkWood, lit: r.chance(0.45) ? r.range(0.35, 0.78) : 0,
          shutter: archetype === 0 ? [0.12, 0.28, 0.42] : null,
        });
      }
      // Classic wooden overhanging Andean balcony on upper floors
      if (f >= 1 && (archetype === 0 || archetype === 2)) {
        const by = 0.2 + f * floorH + 0.04;
        balconyAt(det, 0, by, hd, w * 0.86, { depth: 0.95, slab: C.darkWood, solid: TIMBER_WARM });
        // Carved wooden balcony posts & eaves brace
        det.style(TIMBER_DARK);
        for (const sx of [-w * 0.40, 0, w * 0.40]) {
          det.box(sx, by, hd + 0.86, 0.11, floorH - 0.15, 0.11);
        }
        det.box(0, by + floorH - 0.22, hd + 0.86, w * 0.88, 0.14, 0.14);
      }
    }
    // Colorful shopfront awning on archetype 1 (cafés & artisan shops)
    if (archetype === 1) {
      awning(det, 0, 2.9, hd, w * 0.84, 1.55, 0.45, S(r.pick(ANDEAN_TEXTILES), M.FABRIC, 0.35), { poles: true });
    }
  });
}

// Woven striped Peruvian blanket display racks (M.CARPET) for the Aguas Calientes market
function textileBlanketRack(ctx, x, z, yaw, r) {
  const y = ctx.h(x, z);
  const d = ctx.detail(x, z);
  d.at(x, y, z, yaw, () => {
    d.style(TIMBER_DARK);
    // Timber A-frame rack
    for (const s of [-1, 1]) {
      d.tube([[s * 1.4, 0, -0.55], [s * 1.4, 1.85, 0]], 0.055, 5);
      d.tube([[s * 1.4, 0, 0.55], [s * 1.4, 1.85, 0]], 0.055, 5);
    }
    d.tube([[-1.5, 1.85, 0], [1.5, 1.85, 0]], 0.06, 5);
    // 3 richly striped woven Peruvian alpaca blankets draped over the bar
    for (let i = -1; i <= 1; i++) {
      const col = r.pick(ANDEAN_TEXTILES);
      d.style(S(col, M.CARPET, r.range(0.15, 0.85)));
      const bx = i * 0.88;
      d.quad([bx - 0.38, 0.45, 0.42], [bx + 0.38, 0.45, 0.42], [bx + 0.38, 1.85, 0.05], [bx - 0.38, 1.85, 0.05]);
      d.quad([bx + 0.38, 0.45, -0.42], [bx - 0.38, 0.45, -0.42], [bx - 0.38, 1.85, -0.05], [bx + 0.38, 1.85, -0.05]);
    }
    // Ground woven rug stack beside the rack
    d.style(S(r.pick(ANDEAN_TEXTILES), M.STRIPES, 0.4));
    d.box(0, 0, 0.95, 2.2, 0.14, 1.25);
  });
}

// Dramatic Woven Ichu-Grass Inca Suspension Rope Bridge (Q'eswachaka) spanning the Urubamba gorge!
function incaSuspensionBridge(ctx) {
  const o = {};
  URUBAMBA.at(780, o); // Deep gorge bend between Aguas Calientes & Machu Picchu terraces
  const yaw = Math.atan2(-o.tz, o.tx) + Math.PI * 0.5;
  const span = o.w + 34;
  const halfSpan = span * 0.5;
  const yEnd = o.y + 12.2;
  const sag = 3.8;
  const deckW = 2.6;
  const bg = ctx.geo(o.x, o.z);
  const det = ctx.detail(o.x, o.z);

  bg.at(o.x, yEnd, o.z, yaw, () => {
    // 1. Twin massive battered polygonal Inca stone bridgehead towers anchored deep into both gorge cliffs
    for (const side of [-1, 1]) {
      const tx = side * (halfSpan + 1.8);
      // Heavy stone abutment pier descending 15 m into canyon walls
      batteredPrism(bg, tx, -15.0, 0, 5.2, 6.2, 4.2, 5.2, 15.2, INCA_DARK);
      // Twin flanking stone portal pylons framing the bridge walkway
      for (const zs of [-1, 1]) {
        batteredPrism(bg, tx, 0, zs * 1.95, 2.4, 1.45, 1.9, 1.15, 5.2, INCA_GRANITE);
      }
      // Monolithic stone lintel beam spanning the tower portal
      bg.style(INCA_LIGHT);
      bg.rbox(tx, 4.8, 0, 2.2, 0.62, 5.2, 0.08);
      // Heavy stone anchor bollards behind each tower where ichu ropes tie off
      bg.style(INCA_GRANITE);
      for (const zs of [-1.5, 1.5]) {
        bg.cylinder(tx + side * 2.8, -0.5, zs, 0.42, 0.36, 1.8, 8);
      }
    }

    // 2. 4 thick braided golden ichu-grass main suspension cables (2 floor + 2 handrail)
    const segs = 22;
    for (const zs of [-1, 1]) {
      // Lower floor support cables
      cable(bg, [-halfSpan, 0.12, zs * (deckW * 0.44)], [halfSpan, 0.12, zs * (deckW * 0.44)], sag, 0.14, ROPE_ICHU, segs);
      // Upper handrail cables anchored high on the stone bridgehead towers
      cable(bg, [-halfSpan, 2.45, zs * (deckW * 0.56)], [halfSpan, 2.45, zs * (deckW * 0.56)], sag * 0.92, 0.12, ROPE_ICHU, segs);
      // Secondary mid-height guard rope
      cable(bg, [-halfSpan, 1.25, zs * (deckW * 0.52)], [halfSpan, 1.25, zs * (deckW * 0.52)], sag * 0.96, 0.065, ROPE_ICHU, segs);
      // Tie-back anchor cables running behind the stone towers to the bollards
      for (const side of [-1, 1]) {
        cable(bg, [side * halfSpan, 2.45, zs * (deckW * 0.56)], [side * (halfSpan + 4.6), 0.7, zs * 1.5], 0.15, 0.11, ROPE_ICHU, 6);
      }
    }

    // 3. Individual weathered wooden deck slats following the exact parabolic catenary curve
    const nSlats = Math.floor(span / 0.65);
    bg.style(S(C.wood, M.BOARDS));
    for (let i = 0; i <= nSlats; i++) {
      const t = i / nSlats;
      const sx = lerp(-halfSpan, halfSpan, t);
      const sy = -sag * 4 * t * (1 - t);
      // Slope roll angle along the catenary derivative dy/dx
      const dydx = (-sag * 4 * (1 - 2 * t)) / span;
      bg.at(sx, sy, 0, 0, () => {
        bg.box(0, 0, 0, 0.48, 0.12, deckW);
      }, 1, 0, Math.atan(dydx));
    }
  });

  // 4. Woven vertical & crisscross ichu-rope mesh suspenders along both sides (detail layer)
  det.at(o.x, yEnd, o.z, yaw, () => {
    det.style(ROPE_ICHU);
    const nSusp = Math.floor(span / 1.55);
    for (let i = 1; i < nSusp; i++) {
      const t = i / nSusp;
      const sx = lerp(-halfSpan, halfSpan, t);
      const yLow = -sag * 4 * t * (1 - t) + 0.12;
      const yHi  = 2.45 - sag * 0.92 * 4 * t * (1 - t);
      for (const zs of [-1, 1]) {
        det.tube([[sx, yLow, zs * (deckW * 0.46)], [sx, yHi, zs * (deckW * 0.56)]], 0.032, 4, { caps: false });
      }
    }
  });
}

// Aguas Calientes (Machu Picchu Pueblo): 3 townhouse archetypes, blue railway station & market
function valleyTown(ctx) {
  const r = ctx.rng;
  const vx = VILLAGE.x, vz = VILLAGE.z;

  // Stone riverside quay retaining wall along the north (-z) edge of Aguas Calientes
  const qg = ctx.geo(vx, vz - 52);
  qg.at(vx, ctx.h(vx, vz - 52), vz - 52, 0.18, () => {
    batteredPrism(qg, 0, -5.0, 0, 148, 4.2, 146, 3.2, 5.2, INCA_DARK);
  });

  // 28 Andean townhouses arranged in 4 neat terraced rows with a central artisan market plaza left open
  const rows = [
    { z: vz - 32, cols: [-62, -40, -18, 26, 48, 68], yaw: 0.18 },       // Riverside promenade (leaves plaza gap at x=0)
    { z: vz - 8,  cols: [-66, -44, -22, 0, 22, 44, 66], yaw: 0.18 },    // Main Calle Pachacutec
    { z: vz + 16, cols: [-62, -38, -14, 10, 34, 58], yaw: 0.18 },       // Mid hillside street
    { z: vz + 38, cols: [-54, -30, -6, 18, 42, 62], yaw: 0.16 },        // Upper hillside terrace
  ];
  let idx = 0;
  for (let ri = 0; ri < rows.length; ri++) {
    const row = rows[ri];
    for (const dx of row.cols) {
      const bx = vx + dx + r.range(-2.2, 2.2);
      const bz = row.z + r.range(-1.8, 1.8);
      // Archetype 2 (Riverside Inn) mostly on front row, mix of 0 & 1 elsewhere
      const arch = ri === 0 ? (idx % 2 === 0 ? 2 : 0) : (idx % 3);
      andeanTownhouse(ctx, bx, bz, row.yaw + r.range(-0.05, 0.05), arch, r);
      idx++;
    }
  }

  // Hanging colorful Andean fiesta pennants/laundry across Main Street
  const lg = ctx.detail(vx, vz - 18);
  for (let i = -2; i <= 2; i++) {
    const lx = vx + i * 24;
    const ly = ctx.h(lx, vz - 18) + 6.4;
    laundry(lg, [lx - 8, ly, vz - 26], [lx + 8, ly, vz - 12], r, { colors: ANDEAN_TEXTILES, sag: 0.85, size: [0.55, 0.72] });
  }

  // Warm town street lamps lining the riverside promenade & market plaza
  for (let i = -3; i <= 3; i++) {
    const lx = vx + i * 21;
    const lz = vz - 42;
    const ly = ctx.h(lx, lz);
    const dg = ctx.detail(lx, lz);
    dg.at(lx, ly, lz, 0.18, () => lampPost(dg, { h: 4.4, arm: 0.65, glow: 0.75 }));
    ctx.lamp(lx, ly + 4.2, lz, [1.0, 0.72, 0.34], 12, 0.65);
  }

  // ---- Vibrant Andean Artisan Textile Market Plaza (peMarket) ----
  const mx = vx + 4, mz = vz - 36;
  const my = ctx.h(mx, mz);
  // Timber market archway with peMarket signBoard
  if (ctx.world.atlas.peMarket) {
    const ad = ctx.detail(mx, mz - 10);
    ad.at(mx, ctx.h(mx, mz - 10), mz - 10, 0.18, () => {
      post(ad, -3.2, 0, 4.1, 0.14, TIMBER_DARK);
      post(ad, 3.2, 0, 4.1, 0.14, TIMBER_DARK);
      ad.style(TIMBER_WARM);
      ad.box(0, 3.85, 0, 7.2, 0.28, 0.42);
      ad.style(S([0.48, 0.16, 0.08], M.ROOF_TILE));
      ad.box(0, 4.15, 0, 7.8, 0.22, 1.15);
      signBoard(ad, ctx.world.atlas.peMarket, 0, 3.35, 0.14, 4.2, 0.84, { back: C.darkWood });
    });
  }
  // 10 colorful artisan market stalls + draped striped woven Peruvian blanket racks
  for (let i = 0; i < 10; i++) {
    const col = i % 5, row = Math.floor(i / 5);
    const sx = vx - 34 + col * 13.5;
    const sz = vz - 46 + row * 10.5;
    stall(ctx, sx, sz, row === 0 ? 0.18 : 0.18 + Math.PI, {
      goods: i % 3 === 0 ? 'pots' : 'cloth', w: 3.6,
      cloth: ANDEAN_TEXTILES[i % ANDEAN_TEXTILES.length],
    });
  }
  for (let i = 0; i < 6; i++) {
    textileBlanketRack(ctx, vx - 26 + i * 11.5, vz - 39.5, 0.18 + (i % 2 ? 0.2 : -0.15), r);
  }

  // ---- Blue PeruRail Mountain Railway Station (peStation) ----
  const stPt = {};
  RAIL_LINE.at(480, stPt); // Right beside Aguas Calientes on the railway ledge
  const stYaw = Math.atan2(-stPt.tz, stPt.tx);
  // Offset 7.8 m to the +side (town side) so trains pass cleanly along the platform!
  const stX = stPt.x - stPt.tz * 7.8;
  const stZ = stPt.z + stPt.tx * 7.8;
  const stY = ctx.h(stPt.x, stPt.z);
  const sg = ctx.geo(stX, stZ);
  const sdet = ctx.detail(stX, stZ);
  const PERU_BLUE = S([0.07, 0.23, 0.50], M.PLASTER);
  const PERU_TRIM = S([0.84, 0.78, 0.66], M.PAINT, 0.35);
  ctx.block(stX, stZ, 11.5, 4.5, stYaw, stY + 7.5);

  sg.at(stX, stY, stZ, stYaw, () => {
    // Deep stone station platform & embankment
    sg.style(INCA_GRANITE);
    sg.box(0, -3.5, -2.0, 28.0, 4.2, 8.8);
    // Station building in iconic Andean blue & cream trim
    walls(sg, 18.0, 4.8, 6.2, PERU_BLUE, { y: 0.7, plinth: null });
    sg.style(PERU_TRIM);
    sg.box(0, 5.2, 0, 18.4, 0.35, 6.5);
    gableRoof(sg, 18.0, 6.2, 5.5, 2.2, 0.65, S([0.14, 0.22, 0.34], M.CORRUGATED), { gable: PERU_BLUE });
    // Covered trackside platform canopy overhanging toward the rails (-z local)
    sg.style(S([0.16, 0.28, 0.44], M.CORRUGATED));
    sg.quad([-13.5, 4.1, -6.2], [13.5, 4.1, -6.2], [13.5, 4.7, -3.1], [-13.5, 4.7, -3.1]);
    sg.style(S(C.darkSteel, M.METAL));
    for (let k = -3; k <= 3; k++) {
      sg.cylinder(k * 4.2, 0.7, -5.6, 0.10, 0.09, 3.4, 6);
    }
  });
  sdet.at(stX, stY + 0.7, stZ, stYaw, () => {
    // Station benches, warm windows & peStation signBoard facing both the railway & town
    for (let k = -2; k <= 2; k++) {
      sdet.at(k * 4.5, 0, -4.2, Math.PI, () => bench(sdet, 2.0));
      windowAt(sdet, k * 3.4, 2.6, 3.12, 1.2, 1.4, { frame: C.white, lit: 0.65 });
    }
    if (ctx.world.atlas.peStation) {
      sdet.at(0, 0, -6.22, Math.PI, () => signBoard(sdet, ctx.world.atlas.peStation, 0, 4.35, 0, 4.8, 0.92, { back: [0.06, 0.16, 0.34] }));
      signBoard(sdet, ctx.world.atlas.peStation, 0, 4.25, 3.20, 4.4, 0.84, { back: [0.06, 0.16, 0.34] });
    }
  });
  ctx.lamp(stX, stY + 4.4, stZ, [1.0, 0.78, 0.42], 18, 0.9);

  // Dramatic woven ichu-grass Inca suspension bridge across the Urubamba gorge
  incaSuspensionBridge(ctx);
}

// ---- Buried Secret (Face B, w=3): Enriched Polygonal Stone Inca Gold Vault --
function goldLlamaStatue(g, x, y, z, yaw, s = 1.0) {
  g.at(x, y, z, yaw, () => {
    g.style(GOLD_INTI);
    // 4 slender stylized golden legs
    for (const lx of [-0.32, 0.32]) for (const lz of [-0.13, 0.13]) {
      g.cylinder(lx * s, 0, lz * s, 0.055 * s, 0.045 * s, 0.58 * s, 6);
    }
    // Sculpted llama torso
    g.rbox(0, 0.48 * s, 0, 0.92 * s, 0.38 * s, 0.36 * s, 0.11 * s);
    // Proud arched neck
    g.tube([[0.32 * s, 0.72 * s, 0], [0.46 * s, 1.15 * s, 0], [0.48 * s, 1.48 * s, 0]], [0.13 * s, 0.10 * s, 0.085 * s], 8);
    // Head & muzzle
    g.rbox(0.56 * s, 1.42 * s, 0, 0.32 * s, 0.16 * s, 0.15 * s, 0.05 * s);
    // Iconic upright pointed Andean llama ears
    for (const ez of [-0.055, 0.055]) {
      g.cylinder(0.45 * s, 1.56 * s, ez * s, 0.032 * s, 0.01 * s, 0.18 * s, 5);
    }
    // Curved fluffy tail
    g.tube([[-0.44 * s, 0.76 * s, 0], [-0.54 * s, 0.66 * s, 0]], [0.05 * s, 0.035 * s], 5);
  });
}

function incaGoldVault(ctx, fx) {
  const f = cavityFrame(3);
  if (!f) return;
  const g = ctx.geo(f.px, f.pz);
  const stone = S([0.30, 0.28, 0.25], M.ASHLAR, 0.52);
  const stoneLt = S([0.38, 0.36, 0.32], M.ASHLAR, 0.45);
  const ember = S([1.0, 0.56, 0.12], M.LAMP, 0, 1.8);

  f.run(g, () => {
    roomShell(g, f, { floor: stone, wall: stone, ceil: stone });

    // Corbeled stepped polygonal stone ceiling ribs & battered wall pilasters
    g.style(stoneLt);
    for (const d of [-2.4, -5.6, -8.8]) {
      // Battered stone pilasters framing the vault bays
      for (const s of [-1, 1]) {
        batteredPrism(g, s * (f.hw - 0.85), -f.hh, d, 1.8, 1.1, 1.1, 1.0, f.hh * 2, stoneLt);
      }
      // Corbeled stone ceiling lintel beam
      g.box(0, f.hh - 0.85, d, f.hw * 2 - 0.8, 0.85, 0.95);
    }

    // Monumental double-jamb trapezoidal stone entrance piers
    for (const s of [-1, 1]) {
      batteredPrism(g, s * 7.4, -f.hh, -1.6, 2.8, 1.8, 2.0, 1.6, f.hh * 2, stoneLt);
    }

    // Recessed trapezoidal wall niches along both side walls holding golden chalices
    for (const s of [-1, 1]) {
      g.at(s * (f.hw - 0.1), 0, 0, s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, () => {
        for (const dep of [3.9, 7.2]) {
          const nu = -s * dep; // local +x maps to -z for s=-1 and +z for s=+1
          trapNiche(g, nu, -1.6, 0.05, 1.45, 1.12, 2.05, 0.55, stoneLt);
          // Gleaming golden ceremonial kero goblet inside each niche
          g.style(GOLD_INTI);
          g.lathe(nu, -1.55, -0.22, [[0.14, 0], [0.11, 0.28], [0.22, 0.65], [0.26, 0.72]], 10);
        }
      });
    }

    // Monumental 3-tier stepped polygonal granite ceremonial altar in center
    batteredPrism(g, 0, -f.hh, -6.8, 9.2, 5.2, 8.6, 4.6, 1.15, stoneLt);
    batteredPrism(g, 0, -f.hh + 1.15, -7.0, 6.8, 3.8, 6.2, 3.3, 1.05, stoneLt);
    batteredPrism(g, 0, -f.hh + 2.20, -7.2, 4.4, 2.5, 4.0, 2.2, 0.75, stoneLt);

    // Monumental Glowing Inti Golden Sun Disc (ctx.world.atlas.incaSun) + 16 3D sculpted gold sun-rays!
    const sunY = 1.65, sunZ = -f.depth + 0.35;
    g.style(stoneLt);
    g.rbox(0, sunY - 3.6, sunZ - 0.15, 8.6, 7.6, 0.45, 0.08);
    // 16 alternating long & short sculpted 3D golden rays radiating behind the disc
    g.style(GOLD_INTI);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const rIn = 3.1, rOut = i % 2 === 0 ? 4.65 : 3.95;
      const da = 0.10;
      g.triangle(
        [Math.cos(a - da) * rIn, sunY + Math.sin(a - da) * rIn, sunZ + 0.02],
        [Math.cos(a + da) * rIn, sunY + Math.sin(a + da) * rIn, sunZ + 0.02],
        [Math.cos(a) * rOut,     sunY + Math.sin(a) * rOut,     sunZ + 0.08],
      );
    }
    if (ctx.world.atlas.incaSun) {
      picture(g, ctx.world.atlas.incaSun,
        [-3.35, sunY - 3.35, sunZ + 0.14], [3.35, sunY - 3.35, sunZ + 0.14],
        [3.35, sunY + 3.35, sunZ + 0.14], [-3.35, sunY + 3.35, sunZ + 0.14],
        { emissive: 0.42 });
    }

    // Pair of Proud Sculpted Golden Llama Statues flanking the stepped altar!
    for (const s of [-1, 1]) {
      batteredPrism(g, s * 5.6, -f.hh, -5.0, 1.85, 1.55, 1.55, 1.25, 1.35, stoneLt);
      goldLlamaStatue(g, s * 5.6, -f.hh + 1.35, -5.0, s < 0 ? 0.55 : Math.PI - 0.55, 1.18);
    }

    // Ceremonial Golden Vessels (Inca Aryballos amphorae & Kero goblets) on the altar
    g.style(GOLD_INTI);
    for (const u of [-1.45, -0.52, 0.52, 1.45]) {
      // Classic pointed-base Andean aryballos vessel
      g.lathe(u, -f.hh + 2.95, -7.1, [
        [0.08, 0], [0.34, 0.28], [0.32, 0.58], [0.13, 0.78], [0.12, 1.02], [0.24, 1.12],
      ], 12);
    }
    // Golden ceremonial sun-plate & Tumi crescent knife centered on top altar
    g.cylinder(0, -f.hh + 2.95, -6.55, 0.42, 0.42, 0.06, 14);
    g.box(0, -f.hh + 3.01, -6.55, 0.08, 0.58, 0.05);
    g.cylinder(0, -f.hh + 3.55, -6.55, 0.24, 0.24, 0.05, 10);

    // Stacked gold bullion ingots & treasure coffers flanking the vault
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        g.rbox(s * 8.4, -f.hh + k * 0.44, -4.4 - k * 0.12, 2.3 - k * 0.35, 0.42, 1.55 - k * 0.2, 0.08);
      }
      // Tall golden ceremonial urn beside the bullion
      g.lathe(s * 7.8, -f.hh, -7.8, [[0.24, 0], [0.58, 0.45], [0.52, 1.05], [0.22, 1.38], [0.34, 1.56]], 12);
    }

    // 4 Carved Stone Torch Braziers with glowing ember beds
    for (const [bu, bd] of [[-4.4, -2.8], [4.4, -2.8], [-3.8, -8.6], [3.8, -8.6]]) {
      g.style(stoneLt);
      g.cylinder(bu, -f.hh, bd, 0.62, 0.34, 2.25, 8);
      g.lathe(bu, -f.hh + 2.25, bd, [[0.34, 0], [0.68, 0.32], [0.62, 0.48]], 10);
      g.style(ember);
      g.sphere(bu, -f.hh + 2.66, bd, 0.44, 0.24, 0.44, 8, 6);
    }
  });

  // Live flickering torch flames, rising sparks & warm golden chamber lighting!
  for (const [bu, bd] of [[-4.4, 2.8], [4.4, 2.8], [-3.8, 8.6], [3.8, 8.6]]) {
    const [tx, ty, tz] = f.pt(bu, -f.hh + 2.85, bd);
    fx.add(3, 'flame', tx, ty, tz, { radius: 0.26, scale: 0.95, count: 22 });
    fx.add(3, 'sparks', tx, ty + 0.2, tz, { radius: 0.22, scale: 0.75, count: 10 });
  }
  for (const [u, v, d, rLit, inten] of [
    [-4.6, 0.8, 3.6, 17, 1.15],
    [4.6,  0.8, 3.6, 17, 1.15],
    [0.0,  1.8, 6.8, 22, 1.35],
    [-4.0, 1.0, 8.4, 15, 0.95],
    [4.0,  1.0, 8.4, 15, 0.95],
  ]) {
    chamberLamp(ctx, f, u, v, d, [1.0, 0.68, 0.20], rLit, inten);
  }
}

// ---- Main Peru Wedge Builder (w = 3) ----------------------------------------
export function peru(ctx, world) {
  const { water, life, fx } = world;
  const r = ctx.rng;
  const o = {};

  // 1. Foaming Urubamba River roaring through the horseshoe gorge & pouring off the rim
  water.river(3, 'river', URUBAMBA, {
    widen: 1.28, speed: 3.1,
    foam: (s) => (Math.sin(s * 0.048) > 0.22 || Math.cos(s * 0.092) > 0.65 ? 0.78 : 0.20),
  });

  // Sculpted granite river boulders & whitewater spray ledges inside the Urubamba rapids
  for (let s = 140; s < URUBAMBA.length - 120; s += 68) {
    URUBAMBA.at(s, o);
    const side = (Math.floor(s / 68) % 2 === 0 ? 1 : -1) * o.w * r.range(0.24, 0.56);
    const bx = o.x - o.tz * side;
    const bz = o.z + o.tx * side;
    rock(ctx, bx, bz, r.range(2.2, 4.8), [0.24, 0.23, 0.21], { y: o.y - 0.4, squash: 0.72, kind: 'mossrock' });
    if (s % 136 < 68) {
      fx.add(3, 'spray', bx, o.y + 0.5, bz, { radius: 1.4, scale: 0.48, count: 22 });
    }
  }

  // 2. Build all 6 Machu Picchu architectural ensembles, terraces, Aguas Calientes & buried Gold Vault
  agriculturalTerraces(ctx);
  templeOfTheSun(ctx);
  intihuatanaPyramid(ctx);
  sacredPlazaEnsemble(ctx);
  guardhouseOverlook(ctx);
  urbanSectorAndFountains(ctx, fx);
  valleyTown(ctx);
  incaGoldVault(ctx, fx);

  // 3. Narrow-Gauge Vistadome Mountain Railway (sleepers, twin steel rails & blue Vistadome train)
  const railPts = linePoints(RAIL_LINE, 14);
  const railPath = new Path(ctx, railPts, { closed: false, lift: 0.45 });
  const rg = ctx.geo(1150, 110);
  const railL = [], railR = [];
  for (let s = 0; s <= railPath.length; s += 2.8) {
    railPath.at(s, o);
    // Timber sleeper
    rg.at(o.x, o.y - 0.32, o.z, o.yaw, () => {
      rg.style(TIMBER_DARK);
      rg.box(0, 0, 0, 0.34, 0.16, 2.35);
    });
    // Sample twin steel rail curves every 2nd sleeper
    if (Math.round(s / 2.8) % 2 === 0 || s + 2.8 > railPath.length) {
      const nx = -o.hz, nz = o.hx;
      railL.push([o.x + nx * 0.62, o.y - 0.14, o.z + nz * 0.62]);
      railR.push([o.x - nx * 0.62, o.y - 0.14, o.z - nz * 0.62]);
    }
  }
  rg.style(S(C.steel, M.METAL));
  if (railL.length > 1) {
    rg.tube(railL, 0.055, 4, { caps: false });
    rg.tube(railR, 0.055, 4, { caps: false });
  }
  // Blue-and-gold Andean Vistadome Train
  const trainSpeed = 9.2;
  for (let c = 0; c < 5; c++) {
    life.drive(ctx, c === 0 ? 'alpineloco' : 'alpinecar', railPath, {
      speed: trainSpeed, offset: 240 - c * 17.5, tint: [0.06, 0.22, 0.56], scale: 0.92,
    });
  }

  // 4. Whitewater Rafts running the Urubamba rapids
  const rPts = linePoints(URUBAMBA, 16, 120, URUBAMBA.length - 180);
  const rPath = new Path(ctx, rPts, { closed: false, y: (x, z) => URUBAMBA.near(x, z).y + 0.08 });
  for (let i = 0; i < 5; i++) {
    const s0 = i * (rPath.length / 5) + 25;
    const pose = (t) => { rPath.at(s0 + 3.6 * t, o); return { x: o.x, y: o.y, z: o.z, hx: o.hx, hz: o.hz, speed: 3.6 }; };
    life.drive(ctx, 'raft', rPath, {
      speed: 3.6, offset: s0, bob: 0.14,
      riders: [
        { kind: 'rafter', x: 0.42, y: 0.35, z: 0.55, act: ACT.paddle },
        { kind: 'rafter', x: -0.48, y: 0.35, z: -0.55, act: ACT.paddle },
      ],
    });
    water.boat(3, pose, 2.3, 1.0);
  }

  // 5. Living Herds of Llamas & Alpacas grazing & strolling across Machu Picchu & Andenes
  const llamaTints = [
    [0.92, 0.88, 0.80], // warm ivory wool
    [0.72, 0.50, 0.30], // Andean cinnamon
    [0.36, 0.24, 0.17], // dark espresso
    [0.86, 0.78, 0.64], // cream alpaca
    [0.58, 0.38, 0.24], // warm chestnut
  ];
  // Plaza & Upper Overlook grazing herd
  for (let i = 0; i < 20; i++) {
    const lx = CITADEL.x + r.range(-48, 38);
    const lz = CITADEL.z + r.range(-34, 30);
    life.animal(ctx, 'llama', lx, null, lz, r() * TAU, {
      act: i % 4 === 0 ? AACT.idle : AACT.graze, tint: r.pick(llamaTints),
    });
  }
  // Agricultural terrace grazing llamas (on the sweeping Andenes!)
  for (let i = 0; i < 14; i++) {
    const a = r.range(2.05, 3.65);
    const rad = r.range(TERRACE_ARC.rInner + 12, TERRACE_ARC.rOuter - 22);
    const lx = TERRACE_ARC.cx + Math.cos(a) * rad * TERRACE_ARC.sx;
    const lz = TERRACE_ARC.cz + Math.sin(a) * rad * TERRACE_ARC.sz;
    life.animal(ctx, 'llama', lx, null, lz, r() * TAU, {
      act: i % 3 === 0 ? AACT.idle : AACT.graze, tint: r.pick(llamaTints),
    });
  }
  // Strolling llama loops across the emerald Main Green Plaza
  const llamaLoop = new Path(ctx, ovalPoints(CITADEL.x - 6, CITADEL.z - 2, 24, 18, 14), { closed: true });
  stroll(life, ctx, ['llama'], llamaLoop, 8, { category: 'a', speed: [0.60, 0.92], lane: 3.2, tints: llamaTints });

  // 6. Hikers on Inca Trail, Monumental Terrace Stairs, Citadel & Poncho Artisans in Aguas Calientes
  const trailPath = new Path(ctx, linePoints(INCA_TRAIL, 9), { closed: false });
  stroll(life, ctx, ['hiker', 'photog', 'man', 'woman'], trailPath, 42, { speed: [0.85, 1.25], lane: 1.2 });

  // Hikers climbing the central monumental terrace staircase up to Machu Picchu!
  stroll(life,ctx,['hiker','photog','man','woman'],new Path(ctx,ctx.world.peruStairs[0],{closed:false,smooth:false,step:.18}),16,{speed:[.75,1.05],lane:.9});

  // Visitors admiring Machu Picchu from the Guardhouse overlook, Sacred Plaza & Main Plaza
  mill(life, ctx, ['hiker', 'photog', 'man', 'woman'], CITADEL.x - 80, CITADEL.z + 36, 10, 9, 16, { face: [HUAYNA.x, HUAYNA.z], act: [ACT.idle, ACT.photo] });
  mill(life, ctx, ['hiker', 'photog', 'man', 'woman'], CITADEL.x + 2, CITADEL.z - 52, 10, 8, 16, { face: [HUAYNA.x, HUAYNA.z], act: [ACT.idle, ACT.photo] });
  mill(life, ctx, ['hiker', 'photog', 'man', 'woman'], CITADEL.x + 4, CITADEL.z - 2, 34, 24, 26, { face: [HUAYNA.x, HUAYNA.z] });

  // Local Andean artisans in vivid woven ponchos & villagers bustling in Aguas Calientes!
  mill(life, ctx, ['shuka', 'woman', 'man', 'farmer'], VILLAGE.x + 2, VILLAGE.z - 40, 32, 10, 26, { tints: ANDEAN_TEXTILES, act: [ACT.idle, ACT.work] });
  const townLoop = new Path(ctx, streetLoop([
    [VILLAGE.x - 56, VILLAGE.z - 20], [VILLAGE.x, VILLAGE.z - 20], [VILLAGE.x + 56, VILLAGE.z - 20],
  ], 5.5), { closed: true });
  stroll(life, ctx, ['shuka', 'woman', 'man', 'hiker'], townLoop, 22, { speed: [0.85, 1.25], lane: 1.2, tints: ANDEAN_TEXTILES });

  // 7. Soaring Andean Condors circling high above Huayna Picchu, Machu Picchu & Urubamba Gorge
  for (let i = 0; i < 10; i++) {
    const cx0 = (i < 6 ? HUAYNA.x - 40 : CITADEL.x) + r.range(-140, 140);
    const cz0 = (i < 6 ? HUAYNA.z : CITADEL.z) + r.range(-150, 150);
    const rad = r.range(68, 155);
    const alt = (i < 6 ? 255 : 195) + r.range(0, 85);
    const ph = r() * TAU;
    const spd = r.range(0.15, 0.23) * (i % 2 ? 1 : -1);
    life.custom(ctx, 'b', 'condor', (t, out) => {
      const a = ph + t * spd;
      out.x = cx0 + Math.cos(a) * rad;
      out.z = cz0 + Math.sin(a) * rad;
      out.y = alt + Math.sin(t * 0.55 + ph) * 6.5;
      const vx = -Math.sin(a) * spd, vz = Math.cos(a) * spd;
      out.yaw = Math.atan2(-vz, vx);
    }, { act: BACT.soar });
  }

  // 8. Drifting Andean Valley Cloud Mist rising out of the Urubamba Gorge & curling around peaks
  for (let s = 180; s < URUBAMBA.length - 120; s += 165) {
    URUBAMBA.at(s, o);
    fx.add(3, 'mist', o.x, o.y + 24, o.z, { radius: 34, scale: 2.6, count: 16 });
  }
  // High wispy cloud-forest mist banks hugging the flanks of Huayna Picchu & Putucusi (clear of citadel)
  for (const [mx, my, mz] of [
    [1760, 142, -235], [1645, 132, -295], [1920, 185, 115], [1740, 115, 225],
  ]) {
    fx.add(3, 'bigmist', mx, my, mz, { radius: 28, scale: 1.25, count: 10 });
  }

  // 9. Cloud-Forest Broadleaf Flora, Cliff Bromeliads & Cultivated Terrace Crops
  // Dense Andean cloud forest on canyon slopes & mountain flanks
  scatter(ctx, { x0: 240, x1: 2120, spacing: 14.5, seed: 404 }, (x, z, rng2) => {
    const y = ctx.h(x, z);
    const slope = ctx.terrain.slope(3, x, z);
    if (y < 14 || y > 245) return;
    // Keep Machu Picchu citadel, agricultural terraces, Aguas Calientes, river, rail & trail open
    if (Math.hypot((x - (CITADEL.x + 8)) / 162, (z - CITADEL.z) / 118) < 1.0) return;
    if (terraceAt(x, z)) return;
    if (Math.hypot((x - (CITADEL.x + 128)) / 50, (z - (CITADEL.z - 12)) / 65) < 1.0) return;
    if (boxSD(x, z, VILLAGE.x, VILLAGE.z, 92, 64, 16) < 0) return;
    if (URUBAMBA.near(x, z).d < 36 || RAIL_LINE.near(x, z).d < 10 || INCA_TRAIL.near(x, z).d < 7) return;

    if (slope > 0.55) {
      // Steep granite cliffs: clinging Andean bromeliads (agave rosettes) & mountain fern scrub!
      if (slope < 0.88 && y < 230 && rng2.chance(0.42)) {
        ctx.add(rng2.pick(['agave', 'fern', 'scrub']), x, y - 0.25, z, rng2() * TAU, rng2.range(0.75, 1.35));
      }
      return;
    }
    if (y > 195) {
      // High-altitude alpine cloud-forest scrub & bromeliads near Huayna Picchu ridges
      ctx.add(rng2.pick(['scrub', 'agave', 'bush', 'fern']), x, y - 0.25, z, rng2() * TAU, rng2.range(0.7, 1.25));
      return;
    }
    ctx.add(rng2.pick(['jungle', 'jungle2', 'broad', 'broad2', 'tropicbush', 'fern']), x, y - 0.35, z, rng2() * TAU, rng2.range(0.75, 1.35));
  });

  // Light Andean crops, wildflowers & bromeliads accenting the 16 agricultural terraces & cliff ledges
  scatter(ctx, { x0: 1290, x1: 1495, z0: -185, z1: 165, spacing: 7.5, seed: 719 }, (x, z, rng2) => {
    const ter = terraceAt(x, z);
    if (!ter || ter.w < 0.65 || ter.stairW > 0.1 || ter.frac < 0.30 || ter.frac > 0.82) return;
    if (boxSD(x, z, CITADEL.x - 84, CITADEL.z + 40, 20, 19, 6) < 0) return;
    if (INCA_TRAIL.near(x, z).d < 6) return;
    const y = ctx.h(x, z);
    if (ter.tier % 2 === 0 && rng2.chance(0.55)) {
      ctx.add(rng2.pick(['crop', 'tuft', 'flowers']), x, y - 0.1, z, rng2() * TAU, rng2.range(0.55, 0.92));
    } else if (rng2.chance(0.22)) {
      ctx.add(rng2.pick(['agave', 'flowers', 'fern']), x, y - 0.1, z, rng2() * TAU, rng2.range(0.6, 0.95));
    }
  });
}
