// France: 285m Museum-Grade Eiffel Tower (openwork box-truss lattice, 16 masonry shoes,
// 4 semicircular lace arches, scientist-name frieze, 3 platforms, animated diagonal funiculars,
// cupola & rotating summit beacon), Champ de Mars parterres & fountains, Trocadéro & Palais de Chaillot,
// Les Invalides golden dome, Montmartre Sacré-Cœur, multi-arch Seine bridges (Pont Alexandre III & Pont d'Iéna),
// 5 Haussmannian & Parisian urban archetypes + Art Nouveau street furniture,
// Provence lavender, terraced vineyards, limestone château & hilltop stone village, and enriched Paris Catacombs.
import { Geo, M } from '../../../world/geo.js';
import {
  S, C, walls, windowAt, windowGrid, doorAt, balconyAt, gableRoof, awning,
  bench, table, chair, lampPost, signBoard, picture, bicycle, umbrella,
  barrel, pot, crate, stoneWall,
} from '../../../world/kit.js';
import {
  FR, EIFFEL, CHAMP, CHATEAU, TROCADERO, INVALIDES, VILLAGE, MONTMARTRE,
  SEINE, BOULEVARD_A, BOULEVARD_B, QUAY_ROAD, FARM_ROAD,
} from '../layout/france.js';
import { Path, ACT, BACT } from '../../../world/life.js';
import { scatter } from '../../../world/vegetation.js';
import { cavityFrame, roomShell, chamberLamp, streetLoop, linePoints, ovalPoints, stroll, mill } from '../../../world/countries/common.js';
import { rng, TAU, lerp, clamp } from '../../../lib/math.js';
import { halfWidth } from '../../../layout/common.js';

// ---- Authentic Parisian & Provençal material palette ------------------------
const EIFFEL_DARK = S([0.23, 0.17, 0.12], M.METAL, 0.42);
const EIFFEL_MID = S([0.29, 0.22, 0.16], M.METAL, 0.40);
const EIFFEL_TOP = S([0.36, 0.28, 0.21], M.METAL, 0.38);
const EIFFEL_TRIM = S([0.19, 0.14, 0.10], M.METAL, 0.36);

const LIMESTONE = S([0.69, 0.63, 0.51], M.ASHLAR, 0.32);
const LIMESTONE_WARM = S([0.74, 0.66, 0.52], M.ASHLAR, 0.30);
const LIMESTONE_PALE = S([0.78, 0.74, 0.65], M.ASHLAR, 0.28);
const LIMESTONE_TRIM = S([0.60, 0.55, 0.45], M.CONCRETE, 0.35);
const GRANITE = S([0.42, 0.39, 0.35], M.ROCK, 0.3);
const MANSARD = S([0.12, 0.15, 0.20], M.ROOF_JP);
const ZINC = S([0.22, 0.25, 0.29], M.METAL, 0.45);
const GOLD = S([0.96, 0.72, 0.22], M.GOLD, 0.26);
const GOLD_BRIGHT = S([1.0, 0.78, 0.28], M.GOLD, 0.22, 0.12);
const PARIS_GREEN = S([0.05, 0.17, 0.11], M.METAL, 0.38);
const PARIS_IRON = S([0.07, 0.08, 0.09], M.METAL, 0.42);
const HEDGE_DARK = S([0.045, 0.145, 0.038], M.TURF, 0.85);
const GLASS_WARM = S([0.75, 0.62, 0.40], M.GLASS, 0.1, 0.42);
const GLASS_BRIGHT = S([0.22, 0.29, 0.31], M.GLASS, 0.08, 0.07);
const GLASS_COOL = S([0.32, 0.40, 0.46], M.GLASS, 0.08, 0.08);
const WARM_LAMP = S([1.0, 0.78, 0.38], M.LAMP, 0, 1.45);
const TERRACOTTA = S([0.52, 0.22, 0.11], M.ROOF_TILE);
const CHIMNEY_BRICK = S([0.54, 0.28, 0.16], M.BRICK);

// Safe strut helper: never feeds zero-length segments to Geo.tube
function strut(g, a, b, r, sides = 4) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  if (dx * dx + dy * dy + dz * dz < 1e-4 || r <= 1e-4) return;
  g.tube([a, b], r, sides, { caps: false });
}

// Rectangle points oriented CCW for water.pond (+Y facing)
function rectPond(x0, x1, z0, z1) {
  return [[x1, z0], [x1, z1], [x0, z1], [x0, z0]];
}

// Outward-facing CCW ring for vertical Geo.loft (faces +Z, +X, -Z, -X; top cap +Y)
function rectRing(cx, y, cz, hx, hz) {
  return [
    [cx - hx, y, cz + hz], [cx + hx, y, cz + hz],
    [cx + hx, y, cz - hz], [cx - hx, y, cz - hz],
  ];
}

// =============================================================================
// 1. MUSEUM-GRADE EIFFEL TOWER (~285 m tall, authentic openwork box-truss)
// =============================================================================
function eiffelTower(ctx, life) {
  const { x, z } = EIFFEL;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z);
  const det = ctx.detail(x, z);
  const mic = ctx.micro(x, z);

  ctx.clear(x, z, 72, 72, 0);
  // Ground-based camera colliders leave the four arches accessible.
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    for (const [r, w, h] of [[47, 11.6, 23], [35, 8.6, 52], [23, 6.8, 110]])
      ctx.block(x+a*r, z+b*r, w, w, 0, y+h);
  }
  ctx.cyl(x, z, 7, y + 286);

  // Authentic exponential moment-of-resistance curves (h = 0..242):
  // Base width ~112 m (outer=56, inner=38 -> 18 m leg width)
  // 1st platform h=52: outer~32.9, inner~23.7 (width ~68 m)
  // 2nd platform h=108: outer~18.9, inner~9.8 (width ~40 m)
  // Merge at h=158: outer~11.7, inner=0 -> single square lattice shaft tapering to outer=5.5 at h=242
  const outerX = (h) => {
    const u = clamp(h / 242, 0, 1);
    return 53.0 * Math.exp(-h / 92.5) + 3.0 - 1.38 * u;
  };
  const innerX = (h) => {
    if (h >= 158) return 0;
    const t = clamp(1 - h / 158, 0, 1);
    return 38.0 * Math.pow(t, 1.18);
  };
  const ironAt = (h) => (h < 56 ? EIFFEL_DARK : h < 140 ? EIFFEL_MID : EIFFEL_TOP);

  // ---- Static main geometry (always visible) ----
  g.at(x, y, z, 0, () => {
    // 1) 4 Stepped Limestone Masonry Pedestals + 16 Sloped Granite Anchor Shoes
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 47.0, cz = sz * 47.0;
        g.style(LIMESTONE_TRIM);
        g.rbox(cx, -2.0, cz, 23.0, 2.7, 23.0, 0.35);
        g.style(LIMESTONE);
        g.rbox(cx, 0.7, cz, 20.6, 3.1, 20.6, 0.35);
        g.style(LIMESTONE_PALE);
        g.box(cx, 3.7, cz, 21.2, 0.45, 21.2);
        // 4 beveled granite shoes directly under the 4 corner chords of each leg (16 total)
        const o0 = outerX(4), i0 = innerX(4);
        const shoeCoords = [
          [sx * o0, sz * o0], [sx * i0, sz * o0],
          [sx * o0, sz * i0], [sx * i0, sz * i0],
        ];
        for (const [ux, uz] of shoeCoords) {
          g.style(GRANITE);
          g.loft([
            rectRing(ux, 3.8, uz, 2.3, 2.3),
            rectRing(ux - sx * 0.4, 5.4, uz - sz * 0.4, 1.5, 1.5),
          ], { closed: true, caps: true, smooth: false });
          g.style(EIFFEL_TRIM);
          g.box(ux - sx * 0.4, 5.35, uz - sz * 0.4, 2.5, 0.45, 2.5);
        }
      }
    }

    // 2) 4 Inclined Openwork Box-Truss Lattice Legs (h = 4.6..158)
    const legLevels = [];
    // Lower bays: 4.6 -> 52 (7 bays), Mid bays: 52 -> 108 (7 bays), Merge bays: 108 -> 158 (7 bays)
    for (let i = 0; i < 7; i++) legLevels.push(lerp(4.6, 52, i / 7));
    for (let i = 0; i < 7; i++) legLevels.push(lerp(52, 108, i / 7));
    for (let i = 0; i <= 7; i++) legLevels.push(lerp(108, 158, i / 7));

    const legCorners = (sx, sz, h) => {
      const o = outerX(h), n = innerX(h);
      // 0: outer-outer, 1: innerX-outerZ, 2: inner-inner, 3: outerX-innerZ (perimeter order)
      return [
        [sx * o, h, sz * o],
        [sx * n, h, sz * o],
        [sx * n, h, sz * n],
        [sx * o, h, sz * n],
      ];
    };

    for (let b = 0; b < legLevels.length - 1; b++) {
      const h0 = legLevels[b], h1 = legLevels[b + 1];
      const hm = (h0 + h1) * 0.5;
      g.style(ironAt(hm));
      const rChord = lerp(1.02, 0.56, clamp(h0 / 158, 0, 1));
      const rHoriz = rChord * 0.52;
      const rDiag = rChord * 0.36;

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const c0 = legCorners(sx, sz, h0);
          const c1 = legCorners(sx, sz, h1);
          // 4 square box-chords
          for (let k = 0; k < 4; k++) strut(g, c0[k], c1[k], rChord, 4);
          // Horizontal perimeter diaphragm + crisp X-bracing on ALL 4 faces
          for (let k = 0; k < 4; k++) {
            const k2 = (k + 1) % 4;
            strut(g, c0[k], c0[k2], rHoriz, 4);
            strut(g, c0[k], c1[k2], rDiag, 4);
            strut(g, c0[k2], c1[k], rDiag, 4);
          }
          // Internal cross-tie every other bay for solid 3D lattice depth
          if (b % 2 === 0) strut(g, c0[0], c0[2], rDiag * 0.85, 4);
        }
      }
    }

    // 3) Upper Merged Square Lattice Shaft (h = 158..242, 12 bays of 7 m)
    const shaftLevels = [];
    for (let i = 0; i <= 12; i++) shaftLevels.push(lerp(158, 242, i / 12));
    const shaftRing = (h) => {
      const o = outerX(h);
      // 8 perimeter points: 4 corners + 4 face midpoints (continuing merged inner chords!)
      return [
        [o, h, o], [0, h, o], [-o, h, o], [-o, h, 0],
        [-o, h, -o], [0, h, -o], [o, h, -o], [o, h, 0],
      ];
    };

    g.style(EIFFEL_TOP);
    for (let b = 0; b < shaftLevels.length - 1; b++) {
      const h0 = shaftLevels[b], h1 = shaftLevels[b + 1];
      const r0 = shaftRing(h0), r1 = shaftRing(h1);
      const rChord = lerp(0.58, 0.34, b / 12);
      const rSub = rChord * 0.56;
      const rDiag = rChord * 0.38;
      // 4 main corner chords + 4 mid-face stiffening chords
      for (let k = 0; k < 8; k++) {
        strut(g, r0[k], r1[k], k % 2 === 0 ? rChord : rSub, 4);
      }
      // Horizontal perimeter ring + dense double-panel X-bracing on all 4 faces
      for (let k = 0; k < 8; k++) {
        const k2 = (k + 1) % 8;
        strut(g, r0[k], r0[k2], rSub * 0.9, 4);
        strut(g, r0[k], r1[k2], rDiag, 4);
        strut(g, r0[k2], r1[k], rDiag, 4);
      }
    }

    // Central vertical elevator shaft cage from 2nd platform (h=108) to summit (h=242)
    g.style(EIFFEL_TRIM);
    for (let h = 108; h < 242; h += 12) {
      const hNext = Math.min(242, h + 12);
      const ew = 2.3;
      const e0 = [[ew, h, ew], [-ew, h, ew], [-ew, h, -ew], [ew, h, -ew]];
      const e1 = [[ew, hNext, ew], [-ew, hNext, ew], [-ew, hNext, -ew], [ew, hNext, -ew]];
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4;
        strut(g, e0[k], e1[k], 0.22, 4);
        strut(g, e0[k], e0[k2], 0.16, 4);
        strut(g, e0[k], e1[k2], 0.14, 4);
      }
    }

    // Intermediate Elevator Transfer Gallery at h = 174
    {
      const ht = 174, wt = outerX(ht) * 2 + 2.8;
      g.style(EIFFEL_TOP);
      g.box(0, ht, 0, wt, 2.2, wt);
      g.style(EIFFEL_TRIM);
      for (const s of [-1, 1]) {
        g.box(0, ht + 2.2, s * (wt * 0.5 - 0.18), wt, 1.1, 0.25);
        g.box(s * (wt * 0.5 - 0.18), ht + 2.2, 0, 0.25, 1.1, wt);
      }
      g.style(GLASS_WARM);
      g.box(0, ht + 0.55, 0, wt + 0.14, 0.95, wt + 0.14);
    }

    // 4) 4 Iconic Decorative Semicircular Lace Arches (h = 8..46)
    const archSpan = 35.8;
    const archSegs = 24;
    for (let side = 0; side < 4; side++) {
      g.at(0, 0, 0, (side * Math.PI) / 2, () => {
        const outerPts = [], innerPts = [];
        for (let i = 0; i <= archSegs; i++) {
          const ang = Math.PI * (1 - i / archSegs); // PI -> 0
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const ho = 9.5 + sa * 36.2;
          const hi = 8.2 + sa * 33.0;
          const xo = ca * (archSpan + 1.4);
          const xi = ca * (archSpan - 1.8);
          outerPts.push([xo, ho, outerX(ho) - 0.8]);
          innerPts.push([xi, hi, outerX(hi) - 1.2]);
        }
        g.style(EIFFEL_DARK);
        g.tube(outerPts, 0.92, 4, { caps: false });
        g.tube(innerPts, 0.85, 4, { caps: false });
        // Radial filigree struts connecting outer & inner arch flanges + spandrel columns to h=48.2
        for (let i = 0; i <= archSegs; i++) {
          strut(g, innerPts[i], outerPts[i], 0.36, 4);
          // Spandrel vertical & diagonal lattice filling corners between arch and 1st deck apron
          if (i >= 1 && i <= archSegs - 1) {
            const p = outerPts[i];
            const topY = 48.2;
            const topZ = outerX(topY) - 0.6;
            if (topY - p[1] > 1.2) {
              strut(g, p, [p[0], topY, topZ], 0.32, 4);
              if (i < archSegs - 1 && i % 2 === 0) {
                const pn = outerPts[i + 1];
                strut(g, p, [pn[0], topY, topZ], 0.24, 4);
                strut(g, pn, [p[0], topY, topZ], 0.24, 4);
              }
            }
          }
        }
        // Pierced iron roundels follow the changing arch normal.
        g.style(EIFFEL_TRIM);
        for (let i = 1; i < archSegs - 1; i++) {
          const ring = Array.from({length: 13}, (_, k) => {
            const a = k * Math.PI / 6, u = .5 + .45 * Math.cos(a), v = .5 + .45 * Math.sin(a);
            return innerPts[i].map((p, j) =>
              (1-v)*((1-u)*p + u*innerPts[i+1][j]) + v*((1-u)*outerPts[i][j]+u*outerPts[i+1][j]));
          });
          g.tube(ring, .115, 5, {caps:false});
        }
        // Horizontal tie girder & apron fascia right under 1st platform
        const yTie = 48.2, zTie = outerX(yTie) - 0.4;
        g.style(EIFFEL_TRIM);
        g.box(0, yTie - 1.1, zTie, 66.0, 2.2, 1.8);
      });
    }

    // 5) 1st Platform (h = 52 m, width ~68 m, HOLLOW central atrium court!)
    {
      const dh = 50.5, outerW = 68.5, innerW = 36.0, wingD = (outerW - innerW) * 0.5;
      const midR = (outerW + innerW) * 0.25;
      // 4 perimeter floor deck wings leaving the central courtyard open to the sky!
      g.style(EIFFEL_DARK);
      for (const s of [-1, 1]) {
        g.box(0, dh, s * midR, outerW, 1.4, wingD);
        g.box(s * midR, dh, 0, wingD, 1.4, innerW);
      }
      // Deep 6.2 m openwork truss girder fascia around all 4 outer sides (h = 50.5..56.7)
      for (let side = 0; side < 4; side++) {
        g.at(0, 0, 0, (side * Math.PI) / 2, () => {
          const zf = outerW * 0.5;
          g.style(EIFFEL_DARK);
          g.box(0, dh, zf - 0.45, outerW, 1.15, 0.95);
          g.box(0, dh + 5.1, zf - 0.45, outerW + 0.6, 1.1, 1.15);
          // Vertical mullions & 9 sculpted cast-iron corbel brackets per side (36 total!)
          for (let k = -4; k <= 4; k++) {
            const mx = k * 7.6;
            g.style(EIFFEL_TRIM);
            g.box(mx, dh + 1.1, zf - 0.35, 0.65, 4.1, 0.75);
            // Sculpted curved corbel bracket underneath platform overhang
            g.style(EIFFEL_DARK);
            g.loft([
              [[mx - 0.45, dh - 4.2, zf - 1.5], [mx + 0.45, dh - 4.2, zf - 1.5], [mx + 0.45, dh - 4.2, zf - 2.6], [mx - 0.45, dh - 4.2, zf - 2.6]],
              [[mx - 0.45, dh - 1.6, zf - 0.2], [mx + 0.45, dh - 1.6, zf - 0.2], [mx + 0.45, dh - 1.6, zf - 2.6], [mx - 0.45, dh - 1.6, zf - 2.6]],
              [[mx - 0.5, dh, zf + 0.3], [mx + 0.5, dh, zf + 0.3], [mx + 0.5, dh, zf - 2.6], [mx - 0.5, dh, zf - 2.6]],
            ], { closed: true, caps: true, smooth: false });
          }
          // Golden scientist-name frieze (ctx.world.atlas.frEiffel) — 2 crisp panels per side
          if (ctx.world.atlas.frEiffel) {
            for (const fx of [-16.2, 16.2]) {
              picture(g, ctx.world.atlas.frEiffel,
                [fx - 15.6, dh + 2.1, zf + 0.14],
                [fx + 15.6, dh + 2.1, zf + 0.14],
                [fx + 15.6, dh + 4.35, zf + 0.14],
                [fx - 15.6, dh + 4.35, zf + 0.14],
                { m: M.SIGN, emissive: 0.24 });
            }
          }
          // Warm golden deck promenade uplight glow band
          g.style(S([1.0, 0.74, 0.32], M.LAMP, 0, 0.9));
          g.box(0, dh + 4.65, zf + 0.04, outerW - 1.2, 0.38, 0.16);
          // Upper promenade railing cornice
          g.style(EIFFEL_TRIM);
          g.box(0, dh + 7.2, zf - 0.2, outerW + 0.2, 0.35, 0.32);
          g.style(EIFFEL_DARK);
          g.box(0, dh + 5.92, midR, outerW, .28, wingD);
          for (let k = -33; k <= 33; k += 1.5) g.box(k, dh + 6.2, zf - .2, .08, 1, .08);
          // Recessed warm-lit glass restaurant & museum pavilion (Madame Brasserie)
          g.style(GLASS_BRIGHT);
          g.box(0, dh + 6.2, midR - 3.3, 26, 4.4, 7.9);
          g.style(EIFFEL_DARK);
          for (let k = -13; k <= 13; k++) g.box(k, dh + 6.2, midR + .66, .13, 4.4, .16);
          g.box(0, dh + 9.4, midR + .66, 26, .16, .16);
          g.style(EIFFEL_MID);
          g.box(0, dh + 10.6, midR - 3.3, 27.2, .7, 8.9);
        });
      }
    }

    // 6) 2nd Platform (h = 108 m, two-level stepped observation deck: lower h=105.5 width=40, upper h=112.2 width=33.5)
    {
      const hLow = 105.5, wLow = 40.2, inW = 19.0, wWing = (wLow - inW) * 0.5, midR = (wLow + inW) * 0.25;
      const hUp = 112.2, wUp = 33.6;
      // Lower gallery deck (hollow center around shafts)
      g.style(EIFFEL_MID);
      for (const s of [-1, 1]) {
        g.box(0, hLow, s * midR, wLow, 1.3, wWing);
        g.box(s * midR, hLow, 0, wWing, 1.3, inW);
      }
      // Upper promenade slab (emitted once!)
      g.style(EIFFEL_MID);
      g.box(0, hUp, 0, wUp, 1.4, wUp);
      // Deep truss fascia + 24 corbel brackets + upper Le Jules Verne pavilions
      for (let side = 0; side < 4; side++) {
        g.at(0, 0, 0, (side * Math.PI) / 2, () => {
          const zf = wLow * 0.5;
          g.style(EIFFEL_MID);
          g.box(0, hLow, zf - 0.4, wLow, 1.0, 0.85);
          g.box(0, hLow + 4.4, zf - 0.4, wLow + 0.5, 0.9, 1.0);
          for (let k = -2.5; k <= 2.5; k += 1) {
            const mx = k * 6.8;
            g.style(EIFFEL_TRIM);
            g.box(mx, hLow + 0.9, zf - 0.3, 0.55, 3.6, 0.65);
            g.style(EIFFEL_MID);
            g.box(mx, hLow - 2.6, zf - 1.2, 0.75, 2.7, 1.9);
          }
          // Warm amber gallery glow strip
          g.style(S([1.0, 0.74, 0.30], M.LAMP, 0, 0.95));
          g.box(0, hLow + 3.6, zf + 0.05, wLow - 1.0, 0.42, 0.16);
          // Upper promenade balustrade & Le Jules Verne glass pavilion
          g.style(GLASS_BRIGHT);
          g.box(0, hUp + 1.4, wUp * 0.34, 16.0, 3.4, 5.2);
          g.style(EIFFEL_TRIM);
          for (let k = -8; k <= 8; k++) g.box(k, hUp + 1.4, wUp * .34 + 2.61, .14, 3.4, .18);
          g.style(EIFFEL_TOP);
          g.box(0, hUp + 4.8, wUp * 0.34, 16.8, 0.55, 5.8);
          g.style(EIFFEL_TRIM);
          g.box(0, hUp + 2.5, wUp * 0.5 - 0.15, wUp, 0.3, 0.25);
        });
      }
      // 4 cantilevered corner stairwells on 2nd deck
      g.style(EIFFEL_MID);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        g.cylinder(sx * (wLow * 0.49), hLow - 1.0, sz * (wLow * 0.49), 2.1, 2.1, 8.8, 10);
      }
    }

    // 7) 3rd Summit Platform (h = 242 m, width ~15.5 m) + Cupola + Broadcast Spire (h = 285 m)
    {
      const hs = 242.0, ws = 15.6;
      // Flared corbel support collar below summit deck (h = 236..242)
      g.style(EIFFEL_TOP);
      g.loft([
        rectRing(0, 236.0, 0, 5.6, 5.6),
        rectRing(0, 242.0, 0, 7.8, 7.8),
      ], { closed: true, caps: true, smooth: false });
      // Lower enclosed arched glass summit gallery (h = 242..247.2)
      g.style(EIFFEL_TOP);
      g.box(0, hs, 0, ws, 1.1, ws);
      g.style(GLASS_BRIGHT);
      g.box(0, hs + 1.1, 0, ws - 0.7, 3.8, ws - 0.7);
      // Arcade mullions around summit glass gallery
      g.style(EIFFEL_TRIM);
      for (let side = 0; side < 4; side++) {
        g.at(0, 0, 0, (side * Math.PI) / 2, () => {
          for (let k = -3; k <= 3; k++) g.box(k * 2.25, hs + 1.0, ws * 0.5 - 0.2, 0.32, 4.0, 0.4);
          g.box(0, hs + 4.9, ws * 0.5 - 0.15, ws + 0.4, 0.65, 0.65);
        });
      }
      // Upper open-air summit observation deck (h = 247.2..250.2)
      g.style(EIFFEL_TOP);
      g.box(0, 247.2, 0, 14.0, 0.9, 14.0);
      g.style(S([1.0, 0.80, 0.40], M.LAMP, 0, 1.1));
      g.box(0, 247.4, 0, 14.25, 0.35, 14.25);
      // Rounded bronze-iron domed cupola (Gustave Eiffel's office, h = 248.1..256.8)
      g.style(EIFFEL_TOP);
      g.lathe(0, 248.1, 0, [
        [5.4, 0.0], [5.4, 2.2], [5.1, 3.8], [4.3, 5.4],
        [3.1, 6.9], [1.9, 8.0], [1.7, 8.7],
      ], 16);
      // Glowing lantern gallery ring around top of cupola (houses rotating beacon!)
      g.style(S([1.0, 0.88, 0.56], M.LAMP, 0, 1.8));
      g.cylinder(0, 255.2, 0, 2.15, 2.15, 1.6, 12);
      // Stepped openwork broadcast radio/TV antenna mast (h = 256.8..285.0)
      g.style(EIFFEL_TOP);
      g.cylinder(0, 256.8, 0, 1.9, 1.25, 6.2, 8);
      g.style(S([0.82, 0.82, 0.84], M.METAL, 0.3));
      g.cylinder(0, 263.0, 0, 1.05, 0.72, 7.5, 8);
      g.style(S([0.74, 0.14, 0.10], M.METAL, 0.3));
      g.cylinder(0, 270.5, 0, 0.68, 0.42, 6.5, 8);
      g.style(S([0.86, 0.86, 0.88], M.METAL, 0.25));
      g.cylinder(0, 277.0, 0, 0.38, 0.08, 8.0, 8);
      // Aviation warning red beacon at tip (h = 285.2)
      g.style(S([1.0, 0.18, 0.08], M.LAMP, 0, 2.4));
      g.sphere(0, 285.3, 0, 0.42, 0.42, 0.42, 8, 6);
    }
  });

  // ---- Detail layer (within 520 m): filigree sub-lattice, arch webbing, ticket kiosks, railings ----
  det.at(x, y, z, 0, () => {
    // 1) Secondary half-bay filigree cross-ties on outer faces of lower & mid legs
    const subH = [8, 15, 22, 29, 36, 43, 56, 64, 72, 80, 88, 96, 104, 116, 125, 134, 143, 151];
    for (const h of subH) {
      const o = outerX(h), n = innerX(h);
      const rSub = lerp(0.24, 0.15, h / 158);
      det.style(ironAt(h));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        strut(det, [sx * o, h, sz * o], [sx * n, h, sz * o], rSub, 4);
        strut(det, [sx * o, h, sz * o], [sx * o, h, sz * n], rSub, 4);
      }
    }
    // Diagonal funicular elevator steel guide tracks inside East (+x) and West (-x) legs
    det.style(EIFFEL_TRIM);
    for (const sx of [-1, 1]) {
      const sz = sx > 0 ? -1 : 1;
      const trackA = [], trackB = [];
      for (let i = 0; i <= 14; i++) {
        const h = lerp(5.5, 105.0, i / 14);
        const mid = (outerX(h) + innerX(h)) * 0.5;
        trackA.push([sx * (mid - 1.1), h, sz * (mid + 1.1)]);
        trackB.push([sx * (mid + 1.1), h, sz * (mid - 1.1)]);
      }
      det.tube(trackA, 0.24, 4, { caps: false });
      det.tube(trackB, 0.24, 4, { caps: false });
    }

    // 2) Arch X-braced filigree lace webbing between double flanges
    for (let side = 0; side < 4; side++) {
      det.at(0, 0, 0, (side * Math.PI) / 2, () => {
        det.style(EIFFEL_DARK);
        const segs = 24, archSpan = 35.8;
        const oP = [], iP = [];
        for (let i = 0; i <= segs; i++) {
          const ang = Math.PI * (1 - i / segs);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const ho = 9.5 + sa * 36.2, hi = 8.2 + sa * 33.0;
          oP.push([ca * (archSpan + 1.4), ho, outerX(ho) - 0.8]);
          iP.push([ca * (archSpan - 1.8), hi, outerX(hi) - 1.2]);
        }
        for (let i = 0; i < segs; i++) {
          strut(det, iP[i], oP[i + 1], 0.20, 4);
          strut(det, oP[i], iP[i + 1], 0.20, 4);
        }
        // 1st platform fascia X-truss panels + arcaded iron promenade gallery
        const zf = 68.5 * 0.5;
        for (let k = -4; k < 4; k++) {
          const x0 = k * 7.6, x1 = (k + 1) * 7.6;
          strut(det, [x0, 51.6, zf - 0.3], [x1, 55.6, zf - 0.3], 0.22, 4);
          strut(det, [x1, 51.6, zf - 0.3], [x0, 55.6, zf - 0.3], 0.22, 4);
        }
        // Balustrade posts on 1st & 2nd platforms
        det.style(EIFFEL_TRIM);
        for (let px = -33; px <= 33; px += 2.2) det.box(px, 56.2, zf - 0.2, 0.14, 1.3, 0.14, 'yY');
        for (let px = -19; px <= 19; px += 2.0) det.box(px, 110.0, 20.0, 0.12, 1.2, 0.12, 'yY');
        for (let px = -16; px <= 16; px += 2.0) det.box(px, 113.6, 16.7, 0.12, 1.2, 0.12, 'yY');
      });
    }

    // 3) Perimeter ornamental wrought-iron gates & ticket kiosks around base legs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const kx = sx * 34.5, kz = sz * 34.5;
        det.style(EIFFEL_DARK);
        det.rbox(kx, 0, kz, 6.2, 3.3, 4.4, 0.12);
        det.style(GLASS_WARM);
        det.box(kx, 0.9, kz, 5.4, 1.8, 4.5);
        det.style(PARIS_GREEN);
        det.box(kx, 3.3, kz, 6.8, 0.35, 5.0);
        // Perimeter iron railing fencing each pedestal garden
        for (let p = -10; p <= 10; p += 2.0) {
          det.box(sx * 47 + p, 0, sz * 59.5, 0.08, 1.5, 0.08, 'yY');
          det.box(sx * 59.5, 0, sz * 47 + p, 0.08, 1.5, 0.08, 'yY');
        }
        det.box(sx * 47, 1.45, sz * 59.5, 22, 0.1, 0.1);
        det.box(sx * 59.5, 1.45, sz * 47, 0.1, 0.1, 22);
      }
    }
  });

  // ---- Micro detail: ornate base entry lamps & café parasols under plaza ----
  mic.at(x, y, z, 0, () => {
    for (const s of [-1, 1]) {
      for (const p of [-24, 0, 24]) {
        mic.at(s * 64, 0, p, 0, () => lampPost(mic, { h: 4.8, arm: 0.45, color: [0.08, 0.15, 0.11] }));
        mic.at(p, 0, s * 64, 0, () => lampPost(mic, { h: 4.8, arm: 0.45, color: [0.08, 0.15, 0.11] }));
      }
    }
  });

  // ---- Animated Diagonal Glass Funicular Elevator Cabins (2 legs) ----
  const buildCabinGeo = () => {
    const cg = new Geo();
    cg.style(EIFFEL_DARK);
    cg.box(0, -1.8, 0, 3.2, 0.45, 3.2);
    cg.box(0, 1.5, 0, 3.2, 0.4, 3.2);
    cg.style(GLASS_BRIGHT);
    cg.box(0, -1.35, 0, 2.9, 2.85, 2.9);
    cg.style(GOLD);
    for (const ax of [-1.45, 1.45]) for (const az of [-1.45, 1.45]) cg.box(ax, -1.4, az, 0.18, 3.0, 0.18);
    return cg;
  };
  const cabGeo = buildCabinGeo().build();
  const elevConfigs = [
    { sx: -1, sz: 1, phase: 0.0 },
    { sx: 1, sz: -1, phase: Math.PI },
  ];
  for (const ec of elevConfigs) {
    const node = ctx.node(x, y + 20, z, 0);
    ctx.mesh(cabGeo, { parent: node, shadow: 0b0011, name: 'eiffelElevator' });
    ctx.on((t) => {
      const u = 0.5 - 0.5 * Math.cos(t * 0.24 + ec.phase);
      const h = lerp(7.0, 102.0, u);
      const mid = (outerX(h) + innerX(h)) * 0.5;
      node.position.set(x + ec.sx * mid, y + h, z + ec.sz * mid);
      node.updateMatrixWorld(true);
    });
  }

  // ---- Animated Rotating Golden Summit Beacon (h = 255.8 m) ----
  const beaconGeo = new Geo();
  // At sunset only the rotating Fresnel lenses are luminous.
  for (const a of [0, Math.PI]) beaconGeo.at(0, 0, 0, a, () => {
    beaconGeo.style(EIFFEL_TRIM);
    beaconGeo.box(0, -.46, 2.22, 1.46, 1.03, 1.24);
    beaconGeo.style(S([1, .8, .43], M.LAMP, 0, 2.4));
    beaconGeo.sphere(0, .06, 2.88, .56, .42, .11, 12, 6);
  });
  const beaconNode = ctx.node(x, y + 256.0, z, 0);
  ctx.mesh(beaconGeo, { parent: beaconNode, shadow: 0, name: 'eiffelBeacon' });
  ctx.on((t) => {
    beaconNode.rotation.y = t * 0.85;
    beaconNode.updateMatrixWorld(true);
  });

  // Visitors strolling on the 1st observation platform promenade!
  const deck1Y = y + 56.7;
  mill(life, ctx, ['man', 'woman', 'photog'], x, z + 30, 24, 1.8, 16, { y: deck1Y, face: [x, z + 90] });
  mill(life, ctx, ['man', 'woman', 'photog'], x, z - 30, 24, 1.8, 16, { y: deck1Y, face: [x, z - 90] });
  mill(life, ctx, ['man', 'woman', 'photog'], x - 30, z, 1.8, 22, 12, { y: deck1Y, face: [x - 90, z] });

  // Warm golden Eiffel Tower uplighting pools
  ctx.lamp(x, y + 8, z, [1.0, 0.72, 0.30], 45, 0.85);
  ctx.lamp(x, y + 55, z, [1.0, 0.72, 0.28], 62, 1.25);
  ctx.lamp(x, y + 112, z, [1.0, 0.72, 0.28], 40, 1.0);
  ctx.lamp(x, y + 248, z, [1.0, 0.84, 0.45], 24, 1.1);
}

// =============================================================================
// 2. CHAMP DE MARS PARTERRES, FOUNTAINS & TROCADÉRO / PALAIS DE CHAILLOT
// =============================================================================
function champDeMars(ctx, water, fx, r) {
  const cz = EIFFEL.z;
  const g = ctx.geo(1520, cz);
  const det = ctx.detail(1520, cz);
  const fy0 = ctx.h(1520, cz);

  // 1) Central Circular Grand Fountain at (1520, -20)
  g.at(1520, fy0, cz, 0, () => {
    g.style(LIMESTONE);
    g.lathe(0, -0.3, 0, [[15.2, 0], [15.2, 0.45], [14.4, 0.5], [14.4, 1.15], [13.5, 1.2], [13.4, 0.55]], 28);
    // Tiered central neoclassical basin & gilded bronze finial
    g.style(LIMESTONE_PALE);
    g.lathe(0, 0.45, 0, [
      [3.4, 0], [2.4, 1.1], [3.6, 1.6], [3.7, 2.0], [1.4, 2.15],
      [1.1, 3.5], [2.0, 3.9], [2.0, 4.25], [0.6, 4.4], [0.35, 5.2],
    ], 18);
    g.style(GOLD);
    g.sphere(0, 5.65, 0, 0.55, 0.75, 0.55, 10, 8);
  });
  water.pond(1, 'pool', ovalPoints(1520, cz, 13.6, 13.6, 24), fy0 + 0.82);
  ctx.cyl(1520, cz, 15.0, fy0 + 5.8);
  // Fountain spray jets around central basin
  fx.add(1, 'spray', 1520, fy0 + 5.9, cz, { radius: 0.45, scale: 0.45, count: 32 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    fx.add(1, 'spray', 1520 + Math.cos(a) * 6.8, fy0 + 1.1, cz + Math.sin(a) * 6.8, { radius: 0.35, scale: 0.32, count: 18 });
  }
  ctx.lamp(1520, fy0 + 5.0, cz, [1.0, 0.78, 0.42], 24, 0.85);

  // 2) Two Flanking Rectangular Mirror Reflecting Pools at x=1435 & x=1615
  for (const rx of [1435, 1615]) {
    const ry = ctx.h(rx, cz);
    const pg = ctx.geo(rx, cz);
    pg.at(rx, ry, cz, 0, () => {
      pg.style(LIMESTONE);
      // 4 carved stone coping walls around rectangular pool (16 m x 24 m)
      pg.box(0, -0.2, 12.4, 17.6, 0.9, 0.9);
      pg.box(0, -0.2, -12.4, 17.6, 0.9, 0.9);
      pg.box(8.4, -0.2, 0, 0.9, 0.9, 25.6);
      pg.box(-8.4, -0.2, 0, 0.9, 0.9, 25.6);
      // Dark stone pool bed
      pg.style(S([0.16, 0.18, 0.17], M.CONCRETE));
      pg.box(0, -0.1, 0, 16.0, 0.25, 24.0);
    });
    water.pond(1, 'mirror', rectPond(rx - 8.0, rx + 8.0, cz - 12.0, cz + 12.0), ry + 0.48);
    for (const sz of [-6.5, 0, 6.5]) {
      fx.add(1, 'spray', rx, ry + 0.75, cz + sz, { radius: 0.28, scale: 0.26, count: 14 });
    }
  }

  // 3) Clipped Low Boxwood Hedges & Ornate Dark-Green Iron Park Railings framing the 4 parterre lawns
  const parterres = [
    [1380, 1420], [1450, 1498], [1542, 1598], [1630, 1662],
  ];
  for (const [x0, x1] of parterres) {
    const xm = (x0 + x1) * 0.5, pw = x1 - x0;
    for (const s of [-1, 1]) {
      const zm = cz + s * 20.5, pd = 22.0;
      const hy = ctx.h(xm, zm);
      const hg = ctx.detail(xm, zm);
      hg.at(xm, hy, zm, 0, () => {
        // Low manicured boxwood hedge frame
        hg.style(HEDGE_DARK);
        hg.rbox(0, -0.05, pd * 0.5, pw, 0.72, 0.85, 0.14);
        hg.rbox(0, -0.05, -pd * 0.5, pw, 0.72, 0.85, 0.14);
        hg.rbox(pw * 0.5, -0.05, 0, 0.85, 0.72, pd, 0.14);
        hg.rbox(-pw * 0.5, -0.05, 0, 0.85, 0.72, pd, 0.14);
        // Corner stone finials + low dark-green wrought-iron rail
        hg.style(PARIS_GREEN);
        hg.box(0, 0.78, pd * 0.5 + 0.55, pw + 1.1, 0.08, 0.08);
        hg.box(0, 0.78, -pd * 0.5 - 0.55, pw + 1.1, 0.08, 0.08);
        for (const cx of [-pw * 0.5 - 0.55, pw * 0.5 + 0.55]) {
          for (const cz2 of [-pd * 0.5 - 0.55, pd * 0.5 + 0.55]) {
            hg.style(LIMESTONE);
            hg.rbox(cx, 0, cz2, 0.55, 1.05, 0.55, 0.08);
            hg.style(GOLD);
            hg.sphere(cx, 1.18, cz2, 0.16, 0.2, 0.16, 6, 5);
          }
        }
      });
    }
  }

  // 4) Parisian Benches, Streetlamps & Clipped Linden Tree Alleys with Iron Grates
  for (let px = 1385; px <= 1665; px += 22) {
    for (const s of [-1, 1]) {
      const bz = cz + s * 36.5;
      const d = ctx.detail(px, bz);
      d.at(px, ctx.h(px, bz), bz, s > 0 ? Math.PI : 0, () => {
        bench(d, 2.1, S([0.08, 0.20, 0.12], M.WOOD));
        d.at(4.0, 0, 0, 0, () => lampPost(d, { h: 4.6, arm: 0.42, color: [0.06, 0.15, 0.10] }));
      });
      if (px % 44 < 22) ctx.lamp(px + 4, ctx.h(px, bz) + 4.8, bz, [1.0, 0.76, 0.36], 16, 0.6);
    }
  }
  // Double clipped linden tree rows along Champ de Mars + iron tree grates
  for (let px = 1375; px <= 1675; px += 16) {
    for (const s of [-1, 1]) {
      for (const off of [45, 58]) {
        const tz = cz + s * off;
        ctx.add('broad2', px, null, tz, r() * TAU, r.range(0.88, 1.08));
        const m = ctx.micro(px, tz);
        m.style(PARIS_IRON);
        m.box(px, ctx.h(px, tz) + 0.02, tz, 1.65, 0.05, 1.65);
      }
    }
  }
  // Outer chestnut tree alleys continuing past Eiffel plaza to Trocadéro
  for (let px = 1690; px <= 1980; px += 18) {
    for (const s of [-1, 1]) {
      const tz = cz + s * 78;
      if (SEINE.near(px, tz).d < 46 || Math.hypot(px - EIFFEL.x, tz - cz) < 74) continue;
      ctx.add('broad2', px, null, tz, r() * TAU, r.range(0.88, 1.12));
    }
  }
}

function trocaderoPalais(ctx, water, fx, life) {
  const cz = EIFFEL.z;
  const g = ctx.geo(TROCADERO.x, cz);
  const det = ctx.detail(TROCADERO.x, cz);

  // 1) Stepped Warsaw Fountain Reflecting Pool (x = 1916..1982, z = -42..2)
  const py = ctx.h(1948, cz);
  const pg = ctx.geo(1948, cz);
  pg.at(1948, py, cz, 0, () => {
    pg.style(LIMESTONE);
    pg.box(0, -0.3, 21.6, 67.2, 1.2, 1.4);
    pg.box(0, -0.3, -21.6, 67.2, 1.2, 1.4);
    pg.box(33.2, -0.3, 0, 1.4, 1.2, 44.6);
    pg.box(-33.2, -0.3, 0, 1.4, 1.2, 44.6);
    pg.style(S([0.15, 0.19, 0.20], M.CONCRETE));
    pg.box(0, -0.2, 0, 65.2, 0.35, 42.0);
    // Upper cascade spill ledge at x = 1982
    pg.style(LIMESTONE_PALE);
    pg.box(33.8, 0.6, 0, 3.2, 2.2, 34.0);
  });
  water.pond(1, 'mirror', rectPond(1916, 1981, cz - 20.8, cz + 20.8), py + 0.65);
  // Dramatic double row of Warsaw Fountain water-cannon jets!
  for (let xj = 1924; xj <= 1974; xj += 10) {
    for (const sz of [-10.5, 10.5]) {
      fx.add(1, 'spray', xj, py + 1.15, cz + sz, { radius: 0.45, scale: 0.48, count: 22 });
    }
  }
  ctx.lamp(1948, py + 4.5, cz, [1.0, 0.80, 0.44], 34, 0.8);

  // 2) Grand Ceremonial Limestone Retaining Wall & Twin Staircases climbing to Trocadéro Esplanade (h = 16.4)
  const topY = 16.4;
  g.at(2005, 9.2, cz, 0, () => {
    g.style(LIMESTONE);
    g.box(-8.0, -0.5, 0, 16.0, 7.6, 130.0);
    // Grand stepped stone stair flights flanking the central cascade
    for (const sz of [-1, 1]) {
      for (let st = 0; st < 10; st++) {
        g.box(-17.5 - st * 1.4, -0.3, sz * 38.0, 1.6, 7.2 - st * 0.72, 18.0);
      }
    }
    // Ornamental limestone balustrade overlooking the Eiffel Tower
    g.style(LIMESTONE_PALE);
    g.box(-15.5, 7.1, 0, 1.2, 1.25, 128.0);
    // 6 gilded bronze statues on limestone plinths lining the Parvis des Droits de l'Homme
    for (const sz of [-44, -28, -14, 14, 28, 44]) {
      g.style(LIMESTONE_TRIM);
      g.rbox(-14.5, 7.1, sz, 2.2, 2.4, 2.2, 0.14);
      g.style(GOLD);
      g.cylinder(-14.5, 9.5, sz, 0.55, 0.35, 2.6, 8);
      g.sphere(-14.5, 12.4, sz, 0.48, 0.58, 0.48, 8, 6);
    }
  });

  // 3) Palais de Chaillot Twin Monumental Neoclassical Pavilions & Sweeping Curved Wings
  for (const side of [-1, 1]) {
    // Anchor pavilion flanking the central esplanade (x = 2036, z = cz + side * 44)
    const px = 2036, pz = cz + side * 44;
    ctx.clear(px, pz, 20, 26, 0);
    ctx.block(px, pz, 14, 18, 0, topY + 21);
    g.at(px, topY, pz, 0, () => {
      g.style(LIMESTONE_PALE);
      g.box(0, -1.0, 0, 24.0, 19.5, 28.0);
      // Heavy overhanging gilded cornice & parapet
      g.style(LIMESTONE_TRIM);
      g.box(0, 18.4, 0, 25.6, 1.4, 29.6);
      g.style(GOLD_BRIGHT);
      g.box(-12.2, 17.8, 0, 0.35, 0.55, 28.2);
      // Tall fluted neoclassical colonnade facing the Eiffel Tower (-x)
      g.style(LIMESTONE_PALE);
      for (let kz = -11; kz <= 11; kz += 4.4) {
        g.cylinder(-12.6, 0, kz, 0.78, 0.72, 17.5, 10);
        g.box(-12.6, 17.2, kz, 1.9, 0.7, 1.9);
      }
      // Tall recessed glazed gallery windows between columns
      g.style(GLASS_WARM);
      for (let kz = -8.8; kz <= 8.8; kz += 4.4) {
        g.box(-11.89, 2.2, kz, 0.4, 12.5, 2.6);
      }
    });

    // Sweeping curved neoclassical wing extending outward & forward toward the Eiffel Tower (5 curved segments)
    for (let seg = 0; seg < 5; seg++) {
      const ang = (seg + 0.5) * 0.145;
      const rad = 82;
      const wx = 2036 - Math.sin(ang) * rad * 0.42;
      const wz = cz + side * (58 + (seg + 0.5) * 16.5);
      const yaw = side * ang * 0.9;
      ctx.clear(wx, wz, 12, 12, yaw);
      ctx.block(wx, wz, 9, 10, yaw, topY + 17);
      g.at(wx, topY, wz, yaw, () => {
        g.style(LIMESTONE_PALE);
        g.box(0, -1.5, 0, 16.5, 16.5, 17.5);
        g.style(LIMESTONE_TRIM);
        g.box(0, 15.0, 0, 17.4, 1.1, 18.0);
        // Pilasters & tall windows facing tower (-x)
        g.style(GLASS_WARM);
        for (const kz of [-4.5, 0, 4.5]) g.box(-8.15, 2.0, kz, 0.3, 10.5, 2.6);
        g.style(LIMESTONE_PALE);
        for (const kz of [-6.8, -2.2, 2.2, 6.8]) g.box(-8.4, 0, kz, 0.7, 15.0, 0.9);
      });
    }
    ctx.lamp(px - 14, topY + 12, pz, [1.0, 0.78, 0.40], 26, 0.85);
  }

  // Tourists admiring the Eiffel Tower view from Trocadéro Esplanade!
  det.at(2002, topY, cz, 0, () => {
    for (const sz of [-20, 0, 20]) det.at(-6, 0, sz, 0, () => lampPost(det, { h: 4.8, arm: 0.45, color: [0.06, 0.14, 0.10] }));
  });
  mill(life, ctx, ['man', 'woman', 'photog'], 2005, cz, 10, 26, 36, { y: topY, face: [EIFFEL.x, cz] });
}

// =============================================================================
// 3. MULTI-ARCH STONE SEINE BRIDGES (Pont Alexandre III & Pont d'Iéna)
// =============================================================================
function seineBridge(ctx, s, { ornate = false } = {}) {
  const o = {};
  SEINE.at(s, o);
  const yaw = Math.atan2(-o.tz, o.tx) + Math.PI * 0.5;
  const span = o.w + 20, width = ornate ? 17.5 : 14.5, deckY = 9.4;
  const g = ctx.geo(o.x, o.z), d = ctx.detail(o.x, o.z);
  ctx.block(o.x, o.z, span * 0.5, width * 0.5, yaw, deckY + 2.8);

  g.at(o.x, deckY, o.z, yaw, () => {
    const arches = 3;
    const archW = span / arches;
    const springY = -6.6;
    const crownY = -1.2;

    // True curved multi-arch stone masonry soffits & spandrel walls (NOT a flat box!)
    for (let a = 0; a < arches; a++) {
      const cx = -span * 0.5 + (a + 0.5) * archW;
      const halfA = archW * 0.5 - 1.4;
      const segs = 12;
      const hw = width * 0.5;
      for (let i = 0; i < segs; i++) {
        const th0 = Math.PI * (1 - i / segs);
        const th1 = Math.PI * (1 - (i + 1) / segs);
        const x0 = cx + Math.cos(th0) * halfA, y0 = springY + Math.sin(th0) * (crownY - springY);
        const x1 = cx + Math.cos(th1) * halfA, y1 = springY + Math.sin(th1) * (crownY - springY);
        // Curved barrel-vault arch underside soffit (facing down toward the Seine)
        g.style(LIMESTONE_TRIM);
        g.quad([x0, y0, hw], [x0, y0, -hw], [x1, y1, -hw], [x1, y1, hw]);
        // Stone spandrel side faces above the arch curve up to deck level
        g.style(LIMESTONE);
        g.quad([x0, y0, hw], [x1, y1, hw], [x1, 0.15, hw], [x0, 0.15, hw]);
        g.quad([x1, y1, -hw], [x0, y0, -hw], [x0, 0.15, -hw], [x1, 0.15, -hw]);
        // Carved stone voussoir ring trim along both sides
        g.style(LIMESTONE_PALE);
        g.quad([x0, y0 - 0.12, hw + 0.08], [x1, y1 - 0.12, hw + 0.08], [x1, y1 + 0.45, hw + 0.08], [x0, y0 + 0.45, hw + 0.08]);
        g.quad([x1, y1 - 0.12, -hw - 0.08], [x0, y0 - 0.12, -hw - 0.08], [x0, y0 + 0.45, -hw - 0.08], [x1, y1 + 0.45, -hw - 0.08]);
      }
      // Gilded central bronze cartouche medallion at crown of each arch on Pont Alexandre III
      if (ornate) {
        g.style(GOLD);
        for (const sz of [-1, 1]) g.sphere(cx, crownY + 0.35, sz * (hw + 0.25), 0.95, 0.72, 0.35, 8, 6);
      }
    }

    // Masonry piers with pointed triangular stone cutwaters splitting the Seine current!
    for (let p = 0; p <= arches; p++) {
      const px = -span * 0.5 + p * archW;
      g.style(LIMESTONE_TRIM);
      g.rbox(px, -10.5, 0, 3.3, 10.6, width + 0.6, 0.25);
      // Pointed upstream & downstream triangular cutwater prows
      const hw = width * 0.5 + 0.3;
      g.style(GRANITE);
      for (const sz of [-1, 1]) {
        g.loft([
          [[px - 1.55, -10.5, sz * hw], [px + 1.55, -10.5, sz * hw], [px, -10.5, sz * (hw + 2.6)]],
          [[px - 1.55, -2.0, sz * hw], [px + 1.55, -2.0, sz * hw], [px, -2.0, sz * (hw + 2.6)]],
          [[px - 1.4, -0.8, sz * hw], [px + 1.4, -0.8, sz * hw], [px, -0.8, sz * (hw + 0.4)]],
        ], { closed: true, caps: true, smooth: false, flip: sz > 0 });
      }
    }

    // Roadway asphalt & limestone sidewalks + parapets
    g.style(S([0.14, 0.14, 0.16], M.ASPHALT));
    g.box(0, 0.12, 0, span + 4, 0.16, width - 3.6);
    g.style(LIMESTONE_PALE);
    for (const sz of [-1, 1]) {
      g.box(0, 0.12, sz * (width * 0.5 - 0.9), span + 2, 0.28, 1.8);
      g.box(0, 0.35, sz * (width * 0.5 - 0.32), span, 1.05, 0.58);
      g.box(0, 1.35, sz * (width * 0.5 - 0.32), span + 0.4, 0.18, 0.75);
    }

    // Pont Alexandre III: 4 Monumental 15m Limestone Pylons crowned with Gilded Winged Horses (Pegasus)!
    if (ornate) {
      for (const sz of [-1, 1]) {
        for (const px of [-span * 0.47, span * 0.47]) {
          const pz = sz * (width * 0.5 - 0.1);
          g.style(LIMESTONE_PALE);
          g.rbox(px, 0, pz, 2.8, 3.2, 2.8, 0.15);
          g.rbox(px, 3.2, pz, 2.1, 8.6, 2.1, 0.12);
          g.box(px, 11.8, pz, 2.7, 0.9, 2.7);
          // Sculpted gilded bronze Pegasus / winged horse + Fame statue!
          g.style(GOLD_BRIGHT);
          g.box(px, 12.7, pz, 1.5, 0.45, 1.5);
          // Rearing horse body + arched neck + spread wings
          g.rbox(px, 13.4, pz, 0.85, 1.25, 1.9, 0.22);
          g.tube([[px, 14.3, pz + sz * 0.6], [px, 15.6, pz + sz * 0.95], [px, 15.9, pz + sz * 1.3]], [0.32, 0.24, 0.18], 6);
          // Twin outspread golden wings
          for (const ws of [-1, 1]) {
            g.quad(
              [px + ws * 0.35, 14.4, pz - 0.2], [px + ws * 2.15, 16.5, pz - 0.9],
              [px + ws * 1.75, 16.9, pz + 0.3], [px + ws * 0.35, 14.9, pz + 0.35],
            );
            g.quad(
              [px + ws * 0.35, 14.9, pz + 0.35], [px + ws * 1.75, 16.9, pz + 0.3],
              [px + ws * 2.15, 16.5, pz - 0.9], [px + ws * 0.35, 14.4, pz - 0.2],
            );
          }
        }
      }
      ctx.lamp(o.x, deckY + 14.5, o.z, [1.0, 0.80, 0.36], 34, 1.1);
    }
  });

  // Ornate Parisian candelabra lampposts along bridge parapets
  d.at(o.x, deckY + 1.4, o.z, yaw, () => {
    for (const sz of [-1, 1]) {
      const pz = sz * (width * 0.5 - 0.32);
      for (let i = 0; i <= 4; i++) {
        const px = lerp(-span * 0.40, span * 0.40, i / 4);
        d.at(px, 0, pz, 0, () => {
          d.style(ornate ? GOLD : PARIS_GREEN);
          d.cylinder(0, 0, 0, 0.16, 0.08, 3.6, 8);
          // Multi-globe Belle Époque candelabra
          d.style(WARM_LAMP);
          d.sphere(0, 3.85, 0, 0.22, 0.25, 0.22, 8, 6);
          if (ornate) {
            for (const s2 of [-0.55, 0.55]) {
              d.style(GOLD);
              d.tube([[0, 3.1, 0], [s2, 3.35, 0]], 0.04, 4);
              d.style(WARM_LAMP);
              d.sphere(s2, 3.55, 0, 0.16, 0.18, 0.16, 6, 5);
            }
          }
        });
      }
    }
  });
  ctx.lamp(o.x, deckY + 5.4, o.z, [1.0, 0.76, 0.38], 26, 0.85);
}

// =============================================================================
// 4. LES INVALIDES GOLDEN-DOMED CHAPEL MONUMENT & MONTMARTRE SACRÉ-CŒUR
// =============================================================================
function lesInvalides(ctx) {
  const { x, z } = INVALIDES;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z);
  const det = ctx.detail(x, z);

  ctx.clear(x, z, 36, 36, 0);
  ctx.block(x, z, 20, 20, 0, y + 20);
  ctx.cyl(x, z, 13.5, y + 60);

  g.at(x, y, z, 0, () => {
    // Stepped stone podium & grand limestone base building (36 x 14.5 x 36)
    g.style(LIMESTONE_TRIM);
    g.rbox(0, -0.5, 0, 42.0, 1.6, 42.0, 0.25);
    g.style(LIMESTONE_PALE);
    g.box(0, 1.1, 0, 36.0, 14.2, 36.0);
    // Belt cornice & rooftop balustrade
    g.style(LIMESTONE_TRIM);
    g.box(0, 8.2, 0, 36.8, 0.65, 36.8);
    g.box(0, 15.2, 0, 37.2, 0.95, 37.2);

    // 4 Projecting Corinthian pedimented porticoes (on all 4 facades!)
    for (let side = 0; side < 4; side++) {
      g.at(0, 1.1, 0, (side * Math.PI) / 2, () => {
        g.style(LIMESTONE_PALE);
        g.box(0, 0, 18.6, 17.0, 14.2, 2.8);
        for (let k = -2.5; k <= 2.5; k += 1) {
          g.cylinder(k * 2.8, 0, 20.4, 0.55, 0.48, 13.6, 10);
          g.box(k * 2.8, 13.4, 20.4, 1.35, 0.55, 1.35);
        }
        // Triangular neoclassical pediment tympanum
        g.box(0, 13.9, 19.6, 18.2, 0.9, 3.4);
        const pw = 9.0, py = 14.8, ph = 3.8;
        g.triangle([-pw, py, 21.1], [pw, py, 21.1], [0, py + ph, 21.1]);
        g.triangle([pw, py, 18.2], [-pw, py, 18.2], [0, py + ph, 18.2]);
        g.quad([-pw, py, 18.2], [-pw, py, 21.1], [0, py + ph, 21.1], [0, py + ph, 18.2]);
        g.quad([pw, py, 21.1], [pw, py, 18.2], [0, py + ph, 18.2], [0, py + ph, 21.1]);
        // Grand arched portal door
        g.style(GLASS_WARM);
        g.box(0, 0.4, 19.9, 4.2, 7.6, 0.4);
      });
    }

    // Tall colonnaded circular drum (h = 16.0..28.5, r = 12.6)
    g.style(LIMESTONE_PALE);
    g.cylinder(0, 16.0, 0, 12.8, 12.6, 12.5, 24);
    g.style(LIMESTONE_TRIM);
    g.cylinder(0, 28.5, 0, 13.3, 13.2, 1.2, 24);
    // 16 Paired Corinthian columns around the drum + warm lit clerestory windows!
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      for (const da of [-0.045, 0.045]) {
        const cx = Math.cos(a + da) * 13.35, cz2 = -Math.sin(a + da) * 13.35;
        g.style(LIMESTONE_PALE);
        g.cylinder(cx, 16.2, cz2, 0.42, 0.36, 12.3, 8);
      }
      // Warm arched clerestory window between column pairs
      const aw = a + Math.PI / 16;
      g.at(Math.cos(aw) * 12.72, 18.0, -Math.sin(aw) * 12.72, aw + Math.PI * 0.5, () => {
        g.style(GLASS_WARM);
        g.box(0, 0, 0, 1.75, 7.2, 0.25);
      });
    }

    // Upper attic drum (h = 29.7..34.2) with round oculus windows
    g.style(LIMESTONE_PALE);
    g.cylinder(0, 29.7, 0, 11.4, 11.2, 4.5, 24);
    g.style(LIMESTONE_TRIM);
    g.cylinder(0, 34.0, 0, 11.7, 11.5, 0.7, 24);

    // Iconic Ribbed Gilded Gold Dome (h = 34.5..48.8)
    g.style(GOLD_BRIGHT);
    g.lathe(0, 34.5, 0, [
      [11.2, 0.0], [11.0, 2.4], [10.3, 5.2], [9.1, 8.0],
      [7.3, 10.6], [5.1, 12.6], [2.9, 13.8], [2.4, 14.3],
    ], 24);
    // 12 raised gilded structural ribs & ornate gold medallions running up the dome
    g.style(GOLD);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, c = Math.cos(a), s = -Math.sin(a);
      const ribPts = [
        [c * 11.35, 34.6, s * 11.35], [c * 10.55, 39.7, s * 10.55],
        [c * 8.1, 44.3, s * 8.1], [c * 3.8, 47.9, s * 3.8],
      ];
      g.tube(ribPts, 0.34, 5);
    }

    // Colonnaded Golden Lantern Cupola & Soaring Gilded Spire (h = 48.8..62.0)
    g.style(GOLD);
    g.cylinder(0, 48.6, 0, 2.8, 2.6, 0.9, 12);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.cylinder(Math.cos(a) * 2.2, 49.5, -Math.sin(a) * 2.2, 0.22, 0.20, 4.2, 6);
    }
    g.style(WARM_LAMP);
    g.cylinder(0, 49.6, 0, 1.5, 1.5, 3.8, 10);
    g.style(GOLD_BRIGHT);
    g.lathe(0, 53.7, 0, [[2.7, 0], [1.9, 1.4], [0.55, 3.4], [0.12, 8.3]], 12);
  });

  // Grand formal courtyard lamps
  det.at(x, y, z, 0, () => {
    for (const sz of [-18, 18]) det.at(26, 0, sz, 0, () => lampPost(det, { h: 4.8, arm: 0.45, color: [0.06, 0.14, 0.10] }));
  });
  ctx.lamp(x, y + 42, z, [1.0, 0.80, 0.36], 36, 1.15);
}

// Montmartre Hilltop Sacré-Cœur Basilica silhouette at (1830, 470)
function montmartreBasilica(ctx) {
  const { x, z } = MONTMARTRE;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z);
  const WHITE = S([0.85, 0.83, 0.78], M.MARBLE, 0.25);
  const WHITE_SHADE = S([0.72, 0.70, 0.65], M.ASHLAR, 0.32);

  ctx.clear(x, z, 36, 36, 0);
  ctx.block(x, z, 22, 26, 0, y + 35);

  g.at(x, y, z, -Math.PI * 0.4, () => {
    // Terraced stone forecourt stairs
    g.style(WHITE_SHADE);
    for (let i = 0; i < 5; i++) g.box(0, -1.5 + i * 0.65, 19 + (4 - i) * 2.2, 28, 0.8, 2.5);
    // Main Romano-Byzantine body
    g.style(WHITE);
    g.box(0, 0, 0, 28, 17, 34);
    // Triple-arched porch portico
    g.box(0, 0, 17.5, 20, 14, 4.5);
    g.style(S([0.16, 0.14, 0.13], M.ASHLAR));
    for (const ax of [-6.0, 0, 6.0]) g.box(ax, 0, 19.6, 3.6, 8.5, 0.5);

    // Tall elongated central Romano-Byzantine oval dome (signature Sacré-Cœur silhouette!)
    const byzDome = (dx, dz, r, drumH, domeH) => {
      g.style(WHITE);
      g.cylinder(dx, 17.0, dz, r * 1.04, r, drumH, 16);
      g.lathe(dx, 17.0 + drumH, dz, [
        [r, 0], [r * 0.96, domeH * 0.35], [r * 0.80, domeH * 0.68],
        [r * 0.45, domeH * 0.90], [r * 0.16, domeH],
      ], 16);
      g.cylinder(dx, 17.0 + drumH + domeH, dz, r * 0.22, r * 0.18, domeH * 0.28, 10);
      g.lathe(dx, 17.0 + drumH + domeH * 1.28, dz, [[r * 0.22, 0], [r * 0.04, domeH * 0.24]], 8);
    };
    byzDome(0, 0, 7.6, 7.5, 15.5);
    // 4 Flanking satellite domes
    for (const sx of [-9.5, 9.5]) for (const sz of [-10.5, 10.5]) byzDome(sx, sz, 3.6, 4.2, 8.2);
    // Rear square campanile bell tower
    g.style(WHITE);
    g.box(0, 17, -15.5, 7.8, 22, 7.8);
    g.lathe(0, 39, -15.5, [[3.8, 0], [3.2, 4.5], [1.4, 8.0], [0.2, 10.5]], 12);
  });
  ctx.lamp(x, y + 28, z, [1.0, 0.86, 0.62], 42, 1.0);
}

// =============================================================================
// 5. PARISIAN HAUSSMANNIAN URBAN FABRIC (3 Building Archetypes + Art Nouveau)
// =============================================================================

// Shared Mansard roof (on main geo) & protruding dormer windows/lucarnes (on detail geo)
function mansardRoof(g, w, d, h) {
  const rh = 3.2;
  g.style(MANSARD);
  g.loft([
    rectRing(0, h, 0, w * 0.52, d * 0.52),
    rectRing(0, h + rh, 0, w * 0.41, d * 0.41),
  ], { closed: true, caps: true, smooth: false });
  // Zinc ridge flashing & brick chimneys with terracotta flue pots
  g.style(ZINC);
  g.box(0, h + rh, 0, w * 0.82, 0.16, d * 0.82);
  g.style(CHIMNEY_BRICK);
  for (const sx of [-0.30, 0.30]) {
    g.box(sx * w, h + rh, -d * 0.12, 1.35, 1.9, 1.05);
    g.style(TERRACOTTA);
    for (const cp of [-0.36, 0, 0.36]) g.cylinder(sx * w + cp, h + rh + 1.9, -d * 0.12, 0.14, 0.11, 0.45, 6);
    g.style(CHIMNEY_BRICK);
  }
}

function mansardDormers(det, w, d, h, r) {
  const nDorm = Math.max(2, Math.floor((w - 2.4) / 4.2));
  for (const sz of [-1, 1]) {
    for (let k = 0; k < nDorm; k++) {
      const dx = (k - (nDorm - 1) / 2) * ((w - 3.0) / Math.max(1, nDorm - 1 || 1));
      const dz = sz * (d * 0.47);
      det.style(ZINC);
      det.box(dx, h + 0.35, dz, 1.35, 1.85, 1.1);
      det.cylinder(dx, h + 2.2, dz, 0.72, 0.72, 0.25, 8);
      det.style(S([0.16, 0.17, 0.20], M.WINDOW, 0, r.chance(0.45) ? 0.5 : 0));
      det.box(dx, h + 0.55, dz + sz * 0.57, 0.92, 1.4, 0.06);
    }
  }
}

// Archetype 1: Classic 6-Storey Haussmann Corner Block with 45° chamfered corner & slate rotunda cupola dome
// Townhouse side and rear walls have no detailed casements. Give them their own glazing.
function rearBays(g, w, d, floors, floorH) {
  for (let face = 1; face < 4; face++) g.at(0, 0, 0, face * Math.PI / 2, () => {
    const span = face % 2 ? d : w, z = (face % 2 ? w : d) / 2 + .032;
    const n = Math.max(1, Math.floor((span - .6) / 2.65));
    g.style(S([.09, .105, .119], M.WINDOW));
    for (let f = 0; f < floors; f++) for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * span / n, y = f * floorH + 1.65;
      g.quad([x-.52,y-.85,z], [x+.52,y-.85,z], [x+.52,y+.85,z], [x-.52,y+.85,z], [[0,0],[1,0],[1,1],[0,1]]);
    }
  });
}

function haussmannCorner(ctx, x, z, yaw, w, d, floors, r, { sign = null } = {}) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), det = ctx.detail(x, z);
  const flH = 3.45, h = floors * flH + 0.9;
  ctx.clear(x, z, w * 0.56, d * 0.56, yaw);
  ctx.block(x, z, w * 0.52, d * 0.52, yaw, y + h + 4.0);

  g.at(x, y, z, yaw, () => {
    walls(g, w, h, d, LIMESTONE, { plinth: [0.48, 0.44, 0.37] });
    // Prominent horizontal Haussmann stone belt cornices (2nd floor, 5th floor, roofline)
    g.style(LIMESTONE_TRIM);
    g.box(0, flH + 0.55, 0, w + 0.45, 0.38, d + 0.45);
    g.box(0, (floors - 1) * flH + 0.55, 0, w + 0.5, 0.42, d + 0.5);
    g.box(0, h - 0.35, 0, w + 0.75, 0.52, d + 0.75);

    mansardRoof(g, w, d, h);

    // Signature 45° corner rotunda turret + ribbed slate/zinc cupola dome!
    const cx = w * 0.48, cz = d * 0.48, rad = 3.6;
    g.style(LIMESTONE_PALE);
    g.cylinder(cx, 0, cz, rad, rad, h + 0.2, 12);
    g.style(LIMESTONE_TRIM);
    g.cylinder(cx, flH + 0.55, cz, rad + 0.35, rad + 0.35, 0.35, 12);
    g.cylinder(cx, (floors - 1) * flH + 0.55, cz, rad + 0.35, rad + 0.35, 0.35, 12);
    g.style(MANSARD);
    g.lathe(cx, h + 0.1, cz, [
      [rad + 0.25, 0.0], [rad + 0.05, 1.4], [rad * 0.82, 3.2],
      [rad * 0.46, 4.7], [rad * 0.18, 5.5], [0.12, 6.8],
    ], 14);
    g.style(GOLD);
    g.sphere(cx, h + 7.05, cz, 0.28, 0.42, 0.28, 8, 6);
  });

  det.at(x, y, z, yaw, () => {
    mansardDormers(det, w, d, h, r);
    g.at(x, y, z, yaw, () => windowGrid(det, w, d, 0.5, floors, flH, { paneGeo: g, frame: [0.18, 0.18, 0.20], lit: 0.38 }, {
      r, sides: 'FBLR', spacing: 2.65, size: [1.12, 1.92], litChance: 0.48, door: true,
    }));
    // Continuous ornate iron balconies on 2nd & 5th floors (front & right street faces)
    for (const fl of [1, floors - 1]) {
      balconyAt(det, 0, fl * flH + 0.42, d * 0.5 + 0.04, w - 1.0, { depth: 0.72, color: PARIS_IRON.c, slab: [0.60, 0.55, 0.46] });
      det.at(0, 0, 0, Math.PI * 0.5, () => {
        balconyAt(det, 0, fl * flH + 0.42, w * 0.5 + 0.04, d - 1.0, { depth: 0.70, color: PARIS_IRON.c, slab: [0.60, 0.55, 0.46] });
      });
    }
    if (sign && ctx.world.atlas[sign]) {
      signBoard(det, ctx.world.atlas[sign], 0, 3.7, d * 0.5 + 0.16, 4.0, 0.82, { emissive: 0.25, back: C.darkSteel });
    }
  });
}

// Archetype 2: Grand Boulevard Arcade & Café Block (arched colonnade, awnings, bistro tables & diners)
function haussmannArcade(ctx, life, x, z, yaw, w, d, floors, r, { sign = 'frCafe' } = {}) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), det = ctx.detail(x, z), mic = ctx.micro(x, z);
  const flH = 3.45, groundH = 4.2, h = groundH + (floors - 1) * flH;
  ctx.clear(x, z, w * 0.58, d * 0.58, yaw);
  ctx.block(x, z, w * 0.52, d * 0.52, yaw, y + h + 3.8);

  g.at(x, y, z, yaw, () => {
    // Upper stone block (floors 2..N) overhanging recessed ground-floor arcade
    g.style(LIMESTONE_WARM);
    g.box(0, groundH, 0, w, h - groundH, d);
    // Ground-floor recessed shopfront core (set back 1.6 m on +z front!)
    g.style(LIMESTONE_TRIM);
    g.box(0, 0, -0.8, w - 0.4, groundH, d - 1.6);
    // Warm glowing recessed Parisian café & patisserie display windows
    g.style(GLASS_BRIGHT);
    g.box(0, 0.4, d * 0.5 - 1.55, w - 2.6, 3.2, 0.25);

    // Front arched limestone arcade piers (ground floor)
    const nBays = Math.max(3, Math.floor((w - 1.0) / 4.4));
    const bayW = (w - 0.8) / nBays;
    g.style(LIMESTONE_PALE);
    for (let i = 0; i <= nBays; i++) {
      const px = -w * 0.5 + 0.4 + i * bayW;
      g.rbox(px, 0, d * 0.5 - 0.42, 0.92, groundH, 0.92, 0.08);
    }
    // Arched spandrel lintels spanning each arcade bay
    for (let i = 0; i < nBays; i++) {
      const bx = -w * 0.5 + 0.4 + (i + 0.5) * bayW;
      g.box(bx, groundH - 0.85, d * 0.5 - 0.42, bayW, 0.85, 0.9);
      // Curved arch haunches
      for (const s of [-1, 1]) g.box(bx + s * (bayW * 0.36), groundH - 1.45, d * 0.5 - 0.42, bayW * 0.24, 0.65, 0.82);
    }

    // Belt cornices & Mansard roof
    g.style(LIMESTONE_TRIM);
    g.box(0, groundH, 0, w + 0.5, 0.4, d + 0.5);
    g.box(0, h - 0.35, 0, w + 0.72, 0.48, d + 0.72);
    mansardRoof(g, w, d, h);
  });

  det.at(x, y, z, yaw, () => {
    mansardDormers(det, w, d, h, r);
    g.at(x, y, z, yaw, () => windowGrid(det, w, d, groundH + 0.1, floors - 1, flH, { paneGeo: g, frame: [0.18, 0.18, 0.20], lit: 0.4 }, {
      r, sides: 'FBLR', spacing: 2.6, size: [1.1, 1.88], litChance: 0.50,
    }));
    for (const fl of [0, floors - 2]) {
      balconyAt(det, 0, groundH + fl * flH + 0.15, d * 0.5 + 0.05, w - 0.8, { depth: 0.68, color: PARIS_IRON.c, slab: [0.60, 0.55, 0.46] });
    }
    // Striped burgundy / navy / emerald fabric awning + gilded Parisian café signboard
    const awnCol = r.pick([[0.58, 0.04, 0.05], [0.06, 0.16, 0.38], [0.07, 0.28, 0.17], [0.46, 0.08, 0.12]]);
    awning(det, 0, 3.35, d * 0.5 + 0.04, w * 0.88, 2.5, 0.65, S(awnCol, M.FABRIC, 0.42));
    if (sign && ctx.world.atlas[sign]) {
      signBoard(det, ctx.world.atlas[sign], 0, 3.82, d * 0.5 + 0.14, 4.2, 0.85, { emissive: 0.3, back: C.darkSteel });
    }
  });

  // Sidewalk bistro terrace: marble tables, rattan chairs, umbrellas & seated diners!
  const umbCol = r.pick([[0.62, 0.06, 0.08], [0.08, 0.18, 0.40], [0.10, 0.30, 0.18]]);
  mic.at(x, y, z, yaw, () => {
    let idx = 0;
    for (let tx = -w * 0.35; tx <= w * 0.35; tx += 2.35, idx++) {
      mic.at(tx, 0, d * 0.5 + 1.85, 0, () => {
        table(mic, 0.42, 0.74, S(C.white, M.PAINT, 0.28));
        mic.at(-0.62, 0, 0, 0, () => chair(mic, S(C.darkWood, M.WOOD)));
        mic.at(0.62, 0, 0, Math.PI, () => chair(mic, S(C.darkWood, M.WOOD)));
        if (idx % 2 === 0) umbrella(mic, umbCol, { r: 1.05, h: 2.35, stripes: true });
      });
    }
    // Potted boxwood planters flanking café terrace
    for (const sx of [-w * 0.44, w * 0.44]) {
      mic.style(LIMESTONE_TRIM);
      mic.rbox(sx, 0, d * 0.5 + 1.8, 0.65, 0.58, 0.65, 0.06);
      mic.style(HEDGE_DARK);
      mic.sphere(sx, 0.85, d * 0.5 + 1.8, 0.42, 0.46, 0.42, 8, 6);
    }
  });
  // Place a couple of seated/standing patrons outside the café
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (let p = 0; p < 2; p++) {
    const lx = r.range(-w * 0.3, w * 0.3), lz = d * 0.5 + 1.85;
    const wx = x + cy * lx + sy * lz, wz = z - sy * lx + cy * lz;
    life.person(ctx, r.pick(['man', 'woman']), wx, y, wz, yaw + Math.PI * 0.5, { act: r.pick([ACT.sit, ACT.idle]) });
  }
  ctx.lamp(x + sy * (d * 0.5 + 2.0), y + 3.6, z + cy * (d * 0.5 + 2.0), [1.0, 0.70, 0.32], 12, 0.65);
}

// Archetype 3: Left-Bank Townhouse & Bookshop Row (Hôtel Particulier: pastel facades, shutters, flowerboxes)
function townhouseRow(ctx, x, z, yaw, totalW, d, r, { signs = ['frPatisserie', 'frBoulangerie', 'frBistro'] } = {}) {
  const nUnits = Math.max(2, Math.round(totalW / 9.5));
  const uw = totalW / nUnits;
  const palettes = [
    S([0.74, 0.67, 0.54], M.PLASTER),
    S([0.72, 0.59, 0.44], M.PLASTER),
    S([0.68, 0.64, 0.56], M.ASHLAR),
    S([0.75, 0.62, 0.54], M.PLASTER),
  ];
  const shutters = [[0.14, 0.28, 0.22], [0.16, 0.24, 0.38], [0.34, 0.36, 0.38], [0.42, 0.14, 0.12]];
  const cy = Math.cos(yaw), sy = Math.sin(yaw);

  for (let i = 0; i < nUnits; i++) {
    const lx = -totalW * 0.5 + (i + 0.5) * uw;
    const ux = x + cy * lx, uz = z - sy * lx;
    const y = ctx.h(ux, uz);
    const floors = r.int(4, 5);
    const flH = 3.25, h = floors * flH + 0.6;
    const ud = d * r.range(0.92, 1.05);
    const g = ctx.geo(ux, uz), det = ctx.detail(ux, uz);

    ctx.clear(ux, uz, uw * 0.54, ud * 0.54, yaw);
    ctx.block(ux, uz, uw * 0.5, ud * 0.5, yaw, y + h + 3.2);

    const wallStyle = r.pick(palettes);
    const shutCol = r.pick(shutters);

    g.at(ux, y, uz, yaw, () => {
      walls(g, uw - 0.08, h, ud, wallStyle, { plinth: [0.46, 0.43, 0.38] });
      g.style(LIMESTONE_TRIM);
      g.box(0, h - 0.28, 0, uw + 0.25, 0.34, ud + 0.35);
      rearBays(g, uw - .08, ud, floors, flH);
      // Sloped slate mansard or gable roof
      g.style(MANSARD);
      g.loft([
        rectRing(0, h, 0, uw * 0.5, ud * 0.51),
        rectRing(0, h + 2.6, 0, uw * 0.44, ud * 0.36),
      ], { closed: true, caps: true, smooth: false });
      g.style(CHIMNEY_BRICK);
      g.box(uw * 0.24, h + 2.6, 0, 0.9, 1.5, 0.85);
    });

    det.at(ux, y, uz, yaw, () => {
      // Ground-floor wooden boutique / bookshop facade
      const shopCol = r.pick([[0.12, 0.24, 0.18], [0.14, 0.20, 0.34], [0.42, 0.08, 0.09]]);
      det.style(S(shopCol, M.BOARDS));
      det.box(0, 0, ud * 0.5 + 0.04, uw - 0.6, 3.1, 0.14);
      det.style(GLASS_WARM);
      det.box(-uw * 0.16, 0.75, ud * 0.5 + 0.12, uw * 0.48, 1.9, 0.06);
      doorAt(det, uw * 0.26, ud * 0.5 + 0.08, 1.0, 2.25, { color: C.darkWood });
      if (r.chance(0.55) && signs.length) {
        const sk = r.pick(signs);
        if (ctx.world.atlas[sk]) signBoard(det, ctx.world.atlas[sk], 0, 3.15, ud * 0.5 + 0.18, Math.min(uw * 0.78, 3.6), 0.72, { emissive: 0.22, back: C.darkSteel });
      }
      // Tall French casement windows with pastel shutters, Juliette iron guards & flowerboxes
      const nWin = Math.max(2, Math.floor((uw - 0.8) / 2.6));
      for (let fl = 1; fl < floors; fl++) {
        const wy = fl * flH + 1.65;
        for (let k = 0; k < nWin; k++) {
          const wx = (k - (nWin - 1) / 2) * ((uw - 2.56) / (nWin - 1));
          g.at(ux, y, uz, yaw, () => windowAt(det, wx, wy, ud * 0.5, 1.05, 1.85, {
            paneGeo: g, frame: C.white, lit: r.chance(0.42) ? 0.55 : 0, shutter: shutCol,
          }));
          // Juliette wrought-iron window guard + flowerbox
          det.style(PARIS_IRON);
          det.box(wx, wy - 0.88, ud * 0.5 + 0.14, 1.15, 0.04, 0.06);
          det.box(wx, wy - 0.35, ud * 0.5 + 0.14, 1.15, 0.04, 0.06);
          if (r.chance(0.55)) {
            det.style(TERRACOTTA);
            det.box(wx, wy - 0.94, ud * 0.5 + 0.18, 0.92, 0.20, 0.22);
            det.style(S(r.pick([[0.72, 0.12, 0.16], [0.85, 0.42, 0.48], [0.82, 0.65, 0.18]]), M.FOLIAGE));
            det.sphere(wx, wy - 0.66, ud * 0.5 + 0.18, 0.42, 0.18, 0.16, 6, 4);
          }
        }
      }
    });
  }
}

// =============================================================================
// 6. ART NOUVEAU PARIS STREET FURNITURE (Guimard Métro, Morris Column, Wallace, Kiosk)
// =============================================================================
function guimardMetro(ctx, x, z, yaw) {
  const y = ctx.h(x, z);
  const g = ctx.detail(x, z);
  ctx.clear(x, z, 5, 4, yaw);
  ctx.block(x, z, 2.8, 3.6, yaw, y + 3.6);
  g.at(x, y, z, yaw, () => {
    // Dark stone stairway descent well
    g.style(S([0.10, 0.10, 0.11], M.ASPHALT));
    g.box(0, 0.02, 0, 3.8, 0.08, 6.2);
    // Descending stone steps
    g.style(LIMESTONE_TRIM);
    for (let i = 0; i < 4; i++) g.box(0, 0.02 - i * 0.01, -1.8 + i * 0.7, 3.2, 0.12, 0.65);
    // Art Nouveau dark-green cast-iron curvilinear balustrade around 3 sides
    g.style(PARIS_GREEN);
    for (const s of [-1, 1]) {
      g.box(s * 2.05, 0, 0, 0.14, 1.25, 6.4);
      g.box(s * 2.05, 1.25, 0, 0.22, 0.12, 6.5);
    }
    g.box(0, 0, -3.2, 4.2, 1.25, 0.14);
    // Twin curved Art Nouveau iron lamp stalks + glowing red/amber opaline globes
    for (const s of [-1, 1]) {
      g.style(PARIS_GREEN);
      g.tube([[s * 2.05, 0, 3.1], [s * 2.15, 2.2, 3.25], [s * 1.95, 3.6, 3.35]], 0.09, 6);
      g.style(S([1.0, 0.25, 0.14], M.LAMP, 0, 1.6));
      g.sphere(s * 1.95, 3.82, 3.35, 0.26, 0.24, 0.26, 8, 6);
    }
    // Iconic arched green-iron & frosted-glass fan canopy overhead
    g.style(PARIS_GREEN);
    g.tube([[-2.05, 3.15, 3.1], [-1.0, 3.65, 3.1], [0, 3.82, 3.1], [1.0, 3.65, 3.1], [2.05, 3.15, 3.1]], 0.11, 6);
    g.style(GLASS_COOL);
    g.box(0, 3.1, 0.2, 4.4, 0.14, 5.4);
    if (ctx.world.atlas.frMetro) {
      signBoard(g, ctx.world.atlas.frMetro, 0, 3.45, 3.22, 3.4, 0.78, { emissive: 0.45, back: [0.06, 0.18, 0.12] });
    }
  });
  ctx.lamp(x, y + 3.9, z, [1.0, 0.48, 0.24], 12, 0.7);
}

function morrisColumn(ctx, x, z) {
  const y = ctx.h(x, z);
  const g = ctx.detail(x, z);
  g.at(x, y, z, 0, () => {
    g.style(PARIS_GREEN);
    g.cylinder(0, 0, 0, 0.85, 0.72, 0.65, 12);
    // Colorful cylindrical French theater poster drum
    g.style(S([0.84, 0.76, 0.56], M.SIGN, 0, 0.12));
    g.cylinder(0, 0.65, 0, 0.68, 0.68, 2.55, 14);
    // Accent theater poster bands
    g.style(S([0.66, 0.12, 0.12], M.PAINT, 0.4));
    g.cylinder(0, 1.35, 0, 0.695, 0.695, 0.75, 14);
    g.style(S([0.12, 0.24, 0.48], M.PAINT, 0.4));
    g.cylinder(0, 2.25, 0, 0.695, 0.695, 0.65, 14);
    // Scalloped green cast-iron canopy & onion finial dome
    g.style(PARIS_GREEN);
    g.cylinder(0, 3.2, 0, 1.08, 0.96, 0.25, 12);
    g.lathe(0, 3.45, 0, [[0.95, 0], [0.85, 0.45], [0.45, 0.95], [0.08, 1.55]], 12);
  });
}

function wallaceFountain(ctx, x, z) {
  const y = ctx.h(x, z);
  const g = ctx.micro(x, z);
  g.at(x, y, z, 0, () => {
    g.style(PARIS_GREEN);
    g.cylinder(0, 0, 0, 0.48, 0.40, 1.05, 8);
    // 4 caryatid support shafts around tiny water trickle
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI * 0.25;
      g.cylinder(Math.cos(a) * 0.26, 1.05, Math.sin(a) * 0.26, 0.06, 0.055, 0.95, 6);
    }
    g.style(S([0.45, 0.75, 0.92], M.GLASS, 0, 0.15));
    g.cylinder(0, 1.05, 0, 0.025, 0.025, 0.85, 5);
    g.style(PARIS_GREEN);
    g.lathe(0, 2.0, 0, [[0.46, 0], [0.42, 0.25], [0.22, 0.55], [0.05, 0.82]], 8);
  });
}

function parisKiosk(ctx, x, z, yaw) {
  const y = ctx.h(x, z);
  const g = ctx.detail(x, z);
  g.at(x, y, z, yaw, () => {
    g.style(PARIS_GREEN);
    g.cylinder(0, 0, 0, 1.85, 1.85, 2.75, 8);
    // Bright open newspaper & magazine window display
    g.style(GLASS_WARM);
    g.box(0, 0.9, 1.72, 1.6, 1.35, 0.25);
    g.style(S([0.82, 0.20, 0.16], M.PAINT, 0.4));
    g.box(-0.45, 1.1, 1.88, 0.42, 0.55, 0.08);
    g.style(S([0.16, 0.34, 0.62], M.PAINT, 0.4));
    g.box(0.45, 1.1, 1.88, 0.42, 0.55, 0.08);
    // Ornate domed dark-green kiosk roof
    g.style(PARIS_GREEN);
    g.cylinder(0, 2.75, 0, 2.35, 2.25, 0.32, 8);
    g.lathe(0, 3.07, 0, [[2.15, 0], [1.75, 0.75], [0.85, 1.35], [0.12, 1.9]], 8);
  });
}

// =============================================================================
// 7. PROVENCE COUNTRYSIDE (Stately Château, Hilltop Stone Village, Vineyards)
// =============================================================================
function chateau(ctx, water, r) {
  const { x, z } = CHATEAU;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), det = ctx.detail(x, z);
  const yaw = 0.2;

  ctx.clear(x, z, 42, 32, yaw);
  ctx.block(x, z, 22, 16, yaw, y + 18);

  g.at(x, y, z, yaw, () => {
    // Formal stone terrace platform & balustrade walls
    g.style(LIMESTONE_TRIM);
    g.rbox(0, -1.6, 6.0, 48.0, 2.0, 38.0, 0.25);
    g.style(LIMESTONE_PALE);
    for (const s of [-1, 1]) g.box(s * 23.6, 0.4, 6.0, 0.65, 1.0, 38.0);
    g.box(-14.5, 0.4, 24.6, 18.5, 1.0, 0.65);
    g.box(14.5, 0.4, 24.6, 18.5, 1.0, 0.65);

    // Grand central Corps-de-Logis (30 x 11.4 x 12) + mansard roof & dormers
    walls(g, 30, 11.4, 12, LIMESTONE_WARM, { y: 0.4 });
    mansardRoof(g, 30, 12, 11.8);

    // Two projecting U-shaped courtyard side pavilions (cour d'honneur)
    for (const sx of [-12.2, 12.2]) {
      g.style(LIMESTONE_WARM);
      g.box(sx, 0.4, 10.5, 7.6, 9.6, 10.5);
      g.style(MANSARD);
      g.loft([
        rectRing(sx, 10.0, 10.5, 4.0, 5.4),
        rectRing(sx, 13.4, 10.5, 2.6, 3.7),
      ], { closed: true, caps: true, smooth: false });
    }

    // Twin circular corner turrets with conical slate roofs & gilded weathervane finials
    for (const sx of [-15.2, 15.2]) {
      g.style(LIMESTONE_PALE);
      g.cylinder(sx, 0.4, 5.8, 3.2, 3.05, 12.8, 14);
      g.style(LIMESTONE_TRIM);
      g.cylinder(sx, 12.9, 5.8, 3.55, 3.45, 0.45, 14);
      g.style(MANSARD);
      g.cylinder(sx, 13.3, 5.8, 3.7, 0.08, 7.2, 14);
      g.style(GOLD);
      g.cylinder(sx, 20.4, 5.8, 0.06, 0.04, 1.4, 5);
      g.sphere(sx, 21.1, 5.8, 0.22, 0.22, 0.22, 6, 5);
    }

    // Ceremonial front stone steps & central parterre fountain basin
    g.style(LIMESTONE_PALE);
    for (let st = 0; st < 4; st++) g.box(0, 0.4 + st * 0.28, 6.2 + (3 - st) * 0.55, 7.5, 0.3, 0.65);
    g.lathe(0, 0.4, 14.5, [[3.6, 0], [3.6, 0.72], [3.1, 0.76], [3.0, 0.4]], 18);
    g.lathe(0, 0.75, 14.5, [[0.8, 0], [0.45, 0.9], [1.1, 1.15], [0.25, 1.8]], 12);

    // Clipped formal boxwood parterres in the château courtyard
    g.style(HEDGE_DARK);
    for (const sx of [-5.8, 5.8]) {
      g.rbox(sx, 0.4, 14.5, 3.6, 0.65, 5.6, 0.12);
    }
  });

  // Château French windows, dormers & warm interior glow
  det.at(x, y + 0.4, z, yaw, () => {
    mansardDormers(det, 30, 12, 11.4, r);
    windowGrid(det, 30, 12, 0.4, 3, 3.5, { frame: C.white, lit: 0.45, shutter: [0.36, 0.42, 0.38] }, {
      r, sides: 'FBLR', spacing: 3.1, size: [1.15, 1.9], litChance: 0.5, door: true,
    });
  });

  // Water surface inside château courtyard fountain
  const fx = x + Math.sin(yaw) * 14.5, fz = z + Math.cos(yaw) * 14.5;
  water.pond(1, 'pool', ovalPoints(fx, fz, 3.1, 3.1, 14), y + 0.96);
  ctx.lamp(x, y + 5.5, z + 9.0, [1.0, 0.76, 0.38], 22, 0.75);
}

// Quaint Provencal Hilltop Stone Village (terracotta roofs, stone church bell-tower, well, barrels)
function provenceVillage(ctx, life, r) {
  const { x: vx, z: vz } = VILLAGE;
  const vy = ctx.h(vx, vz);

  // 1) Provençal Stone Church with wrought-iron campanile bell-tower (clocher)
  const cx = vx - 8, cz = vz - 10, cy = ctx.h(cx, cz);
  const cg = ctx.geo(cx, cz), cd = ctx.detail(cx, cz);
  ctx.clear(cx, cz, 14, 12, 0.3);
  ctx.block(cx, cz, 9, 6, 0.3, cy + 16);
  cg.at(cx, cy, cz, 0.3, () => {
    walls(cg, 15, 7.6, 8.8, LIMESTONE_WARM);
    gableRoof(cg, 15, 8.8, 7.6, 2.8, 0.45, TERRACOTTA, { gable: LIMESTONE_WARM });
    // Square stone bell tower + Provençal wrought-iron campanile cage & bronze bell!
    cg.style(LIMESTONE_PALE);
    cg.rbox(-6.0, 0, -2.6, 4.4, 15.2, 4.4, 0.14);
    cg.style(LIMESTONE_TRIM);
    cg.box(-6.0, 15.1, -2.6, 4.8, 0.45, 4.8);
    // Open iron campanile arch cage
    cg.style(PARIS_IRON);
    for (const a of [0, Math.PI * 0.5]) {
      cg.at(-6.0, 15.5, -2.6, a, () => {
        cg.tube([[-1.4, 0, 0], [-1.2, 2.0, 0], [0, 3.2, 0], [1.2, 2.0, 0], [1.4, 0, 0]], 0.10, 5);
      });
    }
    cg.style(GOLD);
    cg.lathe(-6.0, 16.5, -2.6, [[0.58, 0], [0.42, 0.5], [0.35, 0.95], [0.12, 1.15]], 10);
  });
  cd.at(cx, cy, cz, 0.3, () => {
    doorAt(cd, 0, 4.4, 1.6, 2.8, { color: C.darkWood });
    // Rose window above church portal
    cd.style(GLASS_WARM);
    cd.cylinder(0, 5.4, 4.42, 1.1, 1.1, 0.12, 12);
  });

  // 2) Cluster of 10 Provencal stone & ochre cottages with terracotta roofs & pastel shutters
  const houses = [
    [-22, 2, 10.5, 7.2, 2, 0.35], [-16, 15, 9.2, 6.8, 2, 0.8], [-2, 18, 11.0, 7.4, 3, -0.15],
    [14, 14, 9.6, 7.0, 2, -0.55], [22, 2, 10.2, 7.2, 2, -1.2], [18, -12, 9.5, 6.8, 2, 0.45],
    [6, -18, 10.8, 7.2, 2, 0.1], [-24, -12, 8.8, 6.5, 2, 1.1], [10, 2, 8.2, 6.4, 2, 2.8],
    [-12, -22, 9.4, 6.6, 2, -0.25],
  ];
  const wallTones = [
    S([0.74, 0.65, 0.49], M.PLASTER),
    S([0.72, 0.56, 0.36], M.PLASTER),
    S([0.69, 0.62, 0.48], M.ASHLAR),
    S([0.74, 0.52, 0.38], M.PLASTER),
  ];
  const provShutters = [[0.24, 0.36, 0.56], [0.22, 0.36, 0.24], [0.50, 0.42, 0.28], [0.36, 0.28, 0.48]];

  for (const [dx, dz, w, d, fl, yaw] of houses) {
    const hx = vx + dx, hz = vz + dz, hy = ctx.h(hx, hz);
    const h = fl * 3.0 + 0.5;
    const g = ctx.geo(hx, hz), det = ctx.detail(hx, hz);
    ctx.clear(hx, hz, w * 0.58, d * 0.58, yaw);
    ctx.block(hx, hz, w * 0.52, d * 0.52, yaw, hy + h + 2.8);
    const ws = r.pick(wallTones), sh = r.pick(provShutters);
    g.at(hx, hy, hz, yaw, () => {
      walls(g, w, h, d, ws);
      gableRoof(g, w, d, h, 2.2, 0.45, TERRACOTTA, { gable: ws });
      g.style(LIMESTONE_WARM);
      g.box(w * 0.25, h + 1.4, -d * 0.1, 0.85, 1.6, 0.85);
    });
    det.at(hx, hy, hz, yaw, () => {
      windowGrid(det, w, d, 0.35, fl, 3.0, { frame: C.wood, shutter: sh }, {
        r, sides: 'FBLR', spacing: 2.8, size: [0.92, 1.25], litChance: 0.4, door: true,
      });
    });
  }

  // 3) Village Square: authentic round stone well, oak wine barrels, terracotta pots & café pergola
  const sm = ctx.micro(vx, vz), sd = ctx.detail(vx, vz);
  sd.at(vx + 1, vy, vz + 3, 0, () => {
    // Stone well with curved iron arch & hanging wooden bucket
    sd.style(LIMESTONE);
    sd.lathe(0, 0, 0, [[1.15, 0], [1.18, 0.95], [1.05, 1.0], [0.92, 0.6]], 14);
    sd.style(PARIS_IRON);
    sd.tube([[-1.0, 0.95, 0], [-0.92, 2.35, 0], [0, 2.8, 0], [0.92, 2.35, 0], [1.0, 0.95, 0]], 0.06, 5);
    sd.style(S(C.wood, M.WOOD));
    sd.cylinder(0, 1.4, 0, 0.22, 0.18, 0.32, 8);
  });
  sm.at(vx + 6, vy, vz + 6, 0.4, () => {
    // Stacked oak wine barrels & terracotta amphora pots
    for (const [bx, bz] of [[0, 0], [0.75, 0.1], [0.35, -0.68]]) {
      sm.at(bx, 0, bz, 0, () => barrel(sm, 0.34, 0.88));
    }
    for (const [px, pz] of [[-1.6, 0.4], [-1.9, -0.3]]) sm.at(px, 0, pz, 0, () => pot(sm, 1.1));
    // Rustic village café tables
    for (const tx of [-3.5, -1.2]) {
      sm.at(tx, 0, 3.2, 0, () => {
        table(sm, 0.45, 0.74, S(C.paleWood, M.WOOD));
        sm.at(-0.62, 0, 0, 0, () => chair(sm, S(C.wood, M.WOOD)));
        sm.at(0.62, 0, 0, Math.PI, () => chair(sm, S(C.wood, M.WOOD)));
      });
    }
  });
  mill(life, ctx, ['man', 'woman'], vx, vz + 3, 12, 12, 12, { face: [vx + 1, vz + 3] });
  ctx.lamp(vx, vy + 4.5, vz + 3, [1.0, 0.74, 0.36], 18, 0.7);
}

// Provence dry-stone walls, terraced green vineyards with wooden trellises, lavender rows & olive groves
function provenceCountryside(ctx, r) {
  // 1) Dry-stone limestone enclosure walls bordering the lavender valley & Château estate
  const wallRuns = [
    [[360, -25], [470, -52], [585, -75]],
    [[695, -80], [790, -50], [875, -18]],
    [[375, 65], [445, 72], [485, 85]],
  ];
  for (const run of wallRuns) {
    const pts = run.map(([wx, wz]) => [wx, ctx.h(wx, wz), wz]);
    stoneWall(ctx.detail(run[1][0], run[1][1]), pts, { h: 0.95, t: 0.55, style: LIMESTONE_TRIM });
  }

  // 2) Dense undulating purple lavender rows (x = 340..885, z = -255..32)
  const lavTints = [[0.78, 0.52, 1.0], [0.88, 0.62, 1.0], [0.68, 0.46, 0.96]];
  for (let x = 345; x < 880; x += 5.4) {
    for (let z = -250; z < 30; z += 4.6) {
      if (Math.abs(z) > halfWidth(x) - 18) continue;
      if (Math.hypot(x - CHATEAU.x, z - CHATEAU.z) < 56 || FARM_ROAD.near(x, z).d < 9.5) continue;
      if (r.chance(0.20)) continue;
      const wave = Math.sin(x * 0.045) * 1.4;
      ctx.add('lavender', x + r.range(-0.4, 0.4), null, z + wave + r.range(-0.25, 0.25), r() * TAU, r.range(0.95, 1.38), r.pick(lavTints));
    }
  }

  // 3) Terraced Green Vineyards with Wooden Trellis Posts & Vine Rows (x = 355..885, z = 62..310)
  const postWood = S([0.28, 0.19, 0.11], M.WOOD);
  for (let z = 68; z <= 300; z += 11.5) {
    for (let x = 365; x <= 875; x += 12.0) {
      if (Math.abs(z) > halfWidth(x) - 22) continue;
      if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 58 || FARM_ROAD.near(x, z).d < 10) continue;
      // Lush green grapevine bushes neatly aligned along the terrace row
      for (const ox of [-3.6, 0, 3.6]) {
        const vx = x + ox;
        if (Math.abs(z) > halfWidth(vx) - 18) continue;
        ctx.add('scrub', vx, null, z + r.range(-0.2, 0.2), r() * TAU, [1.2, 0.85, 0.72], [0.55, 0.88, 0.42]);
      }
      // Wooden vineyard trellis stakes + wire rail in detail cell
      const d = ctx.detail(x, z);
      const y0 = ctx.h(x - 4.8, z), y1 = ctx.h(x + 4.8, z);
      d.style(postWood);
      d.cylinder(x - 4.8, y0 - 0.15, z, 0.07, 0.06, 1.45, 5);
      d.cylinder(x + 4.8, y1 - 0.15, z, 0.07, 0.06, 1.45, 5);
      d.style(PARIS_IRON);
      strut(d, [x - 4.8, y0 + 1.05, z], [x + 4.8, y1 + 1.05, z], 0.025, 3);
    }
  }

  // 4) Rustic limestone vineyard barn & wine barrels near (745, 170)
  const bx = 745, bz = 170, by = ctx.h(bx, bz);
  const bg = ctx.geo(bx, bz), bm = ctx.micro(bx, bz);
  ctx.clear(bx, bz, 12, 10, 0.25);
  ctx.block(bx, bz, 7, 5, 0.25, by + 7);
  bg.at(bx, by, bz, 0.25, () => {
    walls(bg, 12, 4.4, 7.2, LIMESTONE_WARM);
    gableRoof(bg, 12, 7.2, 4.4, 2.0, 0.4, TERRACOTTA, { gable: LIMESTONE_WARM });
  });
  bm.at(bx + 7.2, by, bz + 2.5, 0.25, () => {
    for (let i = 0; i < 4; i++) bm.at(i * 0.82, 0, 0, 0, () => barrel(bm, 0.34, 0.86));
    bm.at(-1.2, 0, 0.8, 0, () => crate(bm, 0.7, 0.45, 0.5));
  });

  // 5) Cypress avenues leading to Château & Hilltop Village + Olive groves
  for (let i = 0; i < 11; i++) {
    for (const s of [-1, 1]) {
      ctx.add('cypress', CHATEAU.x + 30 + i * 10.5, null, CHATEAU.z + s * 10.5, r() * TAU, r.range(0.95, 1.28));
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    ctx.add('cypress', VILLAGE.x + Math.cos(a) * 44, null, VILLAGE.z + Math.sin(a) * 36, r() * TAU, r.range(0.95, 1.25));
  }
  // Olive groves along limestone slopes near inner Provence
  for (let i = 0; i < 48; i++) {
    const ox = r.range(240, 420), oz = r.range(-120, 120);
    if (Math.abs(oz) > halfWidth(ox) - 18 || FARM_ROAD.near(ox, oz).d < 9) continue;
    ctx.add('olive', ox, null, oz, r() * TAU, r.range(0.85, 1.22));
  }
}

// =============================================================================
// 8. BURIED SECRET (Face B, w=1): ENRICHED PARIS CATACOMBS
// =============================================================================
function catacombs(ctx, fx) {
  const f = cavityFrame(1);
  if (!f) return;
  const g = ctx.geo(f.px, f.pz);
  const stone = S([0.42, 0.37, 0.28], M.ASHLAR);
  const stoneDark = S([0.28, 0.25, 0.20], M.ASHLAR);
  const bone = S([0.70, 0.63, 0.49], M.COBBLE);
  const boneWarm = S([0.58, 0.50, 0.37], M.COBBLE);
  const floorDark = S([0.16, 0.14, 0.12], M.ROCK);

  f.run(g, () => {
    roomShell(g, f, { floor: floorDark, wall: stoneDark, ceil: stone });

    // True arched limestone barrel-vault ribs & carved ashlar piers dividing the 3 subterranean bays!
    for (const u of [-9.0, -3.2, 3.2, 9.0]) {
      g.style(stone);
      // Front & rear sturdy stone pillars with plinths and capitals
      for (const dPos of [-2.0, -8.2]) {
        g.rbox(u, -f.hh, dPos, 1.55, 0.6, 1.85, 0.08);
        g.box(u, -f.hh + 0.6, dPos, 1.25, f.hh * 1.45, 1.55);
        g.rbox(u, f.hh * 0.45, dPos, 1.55, 0.45, 1.85, 0.08);
      }
      // Curved transverse vaulted stone ceiling arch rib along depth
      const archPts = [];
      for (let i = 0; i <= 10; i++) {
        const th = Math.PI * (i / 10);
        archPts.push([u, f.hh * 0.42 + Math.sin(th) * (f.hh * 0.56), -5.1 + Math.cos(th) * 3.4]);
      }
      g.tube(archPts, 0.52, 6);
    }

    // Longitudinal semicircular vault arches spanning between pillars
    for (const [u0, u1] of [[-9.0, -3.2], [-3.2, 3.2], [3.2, 9.0]]) {
      const um = (u0 + u1) * 0.5, span = (u1 - u0) * 0.5 - 0.5;
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const th = Math.PI * (1 - i / 10);
        pts.push([um + Math.cos(th) * span, f.hh * 0.36 + Math.sin(th) * (f.hh * 0.54), -2.0]);
      }
      g.style(stone);
      g.tube(pts, 0.48, 6);
    }

    // Multi-tiered Stacked Ossuary Bone Walls + Skull Friezes along back & side alcoves
    for (const u of [-6.1, 0, 6.1]) {
      const bw = 4.9, zBack = -f.depth + 0.85;
      // Alternating dark/light stacked femur bone courses
      for (let tier = 0; tier < 4; tier++) {
        g.style(tier % 2 === 0 ? bone : boneWarm);
        g.rbox(u, -f.hh + 0.25 + tier * 1.45, zBack, bw, 1.32, 1.55, 0.14);
      }
      // Two horizontal friezes of carved skulls embedded between bone tiers!
      g.style(bone);
      for (const sy of [-f.hh + 1.65, -f.hh + 4.55]) {
        for (let k = -1.9; k <= 1.91; k += 0.64) {
          g.sphere(u + k, sy, zBack + 0.78, 0.21, 0.25, 0.22, 8, 6);
          // Dark hollow eye sockets
          g.style(floorDark);
          g.sphere(u + k - 0.07, sy + 0.03, zBack + 0.96, 0.045, 0.05, 0.04, 5, 4);
          g.sphere(u + k + 0.07, sy + 0.03, zBack + 0.96, 0.045, 0.05, 0.04, 5, 4);
          g.style(bone);
        }
      }
      // Stone arch cornice crowning each ossuary alcove
      g.style(stone);
      g.box(u, -f.hh + 6.1, zBack + 0.1, bw + 0.5, 0.45, 1.85);
    }

    // Side-wall ossuary stacks on left & right walls
    for (const s of [-1, 1]) {
      g.style(boneWarm);
      g.rbox(s * (f.hw - 0.65), -f.hh + 0.2, -5.5, 1.3, f.hh * 1.35, 6.4, 0.15);
      g.style(bone);
      for (let kz = -7.8; kz <= -3.2; kz += 0.9) {
        g.sphere(s * (f.hw - 1.32), -f.hh + 3.0, kz, 0.22, 0.25, 0.22, 7, 5);
      }
    }

    // Central carved stone ossuary altar & skull-cross medallion in middle bay
    g.style(stone);
    g.rbox(0, -f.hh, -5.6, 2.6, 1.6, 1.5, 0.1);
    g.style(bone);
    g.sphere(0, -f.hh + 2.0, -5.6, 0.34, 0.40, 0.34, 8, 6);
    // Decorative wrought-iron catacomb gate spears flanking the outer pillars
    g.style(PARIS_IRON);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) g.cylinder(s * (9.9 + k * 0.65), -f.hh, -2.0, 0.04, 0.04, f.hh * 1.7, 5);
    }

    // Iconic "CATACOMBES" lintel plaque above central archway
    if (ctx.world.atlas.frCatacomb) {
      signBoard(g, ctx.world.atlas.frCatacomb, 0, f.hh - 1.25, -1.85, 5.2, 1.0, { emissive: 0.22, back: C.darkSteel });
    }

    // Hanging wrought-iron lanterns suspended on chains from the vaults
    for (const u of [-6.1, 0, 6.1]) {
      g.style(PARIS_IRON);
      g.cylinder(u, f.hh - 2.3, -4.4, 0.04, 0.04, 2.2, 5);
      g.cylinder(u, f.hh - 2.4, -4.4, 0.42, 0.28, 0.22, 8);
      g.cylinder(u, f.hh - 3.15, -4.4, 0.26, 0.36, 0.14, 8);
      g.style(S([1.0, 0.62, 0.22], M.LAMP, 0, 1.55));
      g.sphere(u, f.hh - 2.75, -4.4, 0.25, 0.34, 0.25, 8, 6);
    }
  });

  // Warm subterranean flickering lantern lighting & candle wisps
  for (const u of [-6.1, 0, 6.1]) {
    chamberLamp(ctx, f, u, 1.6, 4.8, [1.0, 0.60, 0.24], 18, 1.05);
    const [lx, ly, lz] = f.pt(u, f.hh - 2.8, 4.4);
    fx.add(1, 'flame', lx, ly, lz, { radius: 0.12, scale: 0.45, count: 10 });
  }
}

// =============================================================================
// MAIN FRANCE BUILDER
// =============================================================================
export function france(ctx, world) {
  const { water, fx, life } = world;
  const r = ctx.rng;

  // Seine River
  water.river(1, 'nile', SEINE, { widen: 1.2, speed: 1.2 });

  // Hero monuments & subterranean secret
  eiffelTower(ctx, life);
  champDeMars(ctx, water, fx, r);
  trocaderoPalais(ctx, water, fx, life);
  lesInvalides(ctx);
  montmartreBasilica(ctx);
  chateau(ctx, water, r);
  provenceVillage(ctx, life, r);
  provenceCountryside(ctx, r);
  catacombs(ctx, fx);

  // 4 Multi-arch Stone Seine Bridges (s=560 is ornate Pont Alexandre III; s=835 is Pont d'Iéna aligned with Eiffel Tower!)
  seineBridge(ctx, 240, { ornate: false });
  seineBridge(ctx, 560, { ornate: true });
  seineBridge(ctx, 835, { ornate: false });
  seineBridge(ctx, 1100, { ornate: false });

  // ---- Dense, Cohesive Parisian Haussmannian Urban Fabric ----
  const allSigns = ['frCafe', 'frBoulangerie', 'frBistro', 'frBrasserie', 'frPatisserie'];

  // Helper to place varied Parisian blocks cleanly while respecting streets, Seine & landmarks
  const placeParisBlock = (bx, bz, yaw, w, d, styleIdx) => {
    if (Math.abs(bz) > halfWidth(bx) - 34) return;
    if (SEINE.near(bx, bz).d < 52) return;
    if (Math.hypot(bx - MONTMARTRE.x, bz - MONTMARTRE.z) < 165) return;
    if (Math.hypot(bx - INVALIDES.x, bz - INVALIDES.z) < 58) return;
    if (Math.hypot(bx - EIFFEL.x, bz - EIFFEL.z) < 82) return;

    const fl = r.int(5, 6);
    const sign = r.pick(allSigns);
    if (styleIdx === 0) {
      haussmannCorner(ctx, bx, bz, yaw, w, d, fl, r, { sign: r.chance(0.45) ? sign : null });
    } else if (styleIdx === 1) {
      haussmannArcade(ctx, life, bx, bz, yaw, w, d, fl, r, { sign });
    } else {
      townhouseRow(ctx, bx, bz, yaw, w, d, r, { signs: allSigns });
    }
  };

  // 1) South / Clockwise Grand Boulevard Haussmann blocks (z > 105)
  let blockIdx = 0;
  for (let x = 1055; x <= 1920; x += 44) {
    for (const z of [118, 224, 276, 332, 392]) {
      // Leave crisp openings along cross-streets & Boulevard B
      if (Math.abs(x - 1198) < 26 || Math.abs(x - 1470) < 20 || Math.abs(x - 1642) < 18) continue;
      if (BOULEVARD_A.near(x, z).d < 20) continue;
      const yaw = z < 180 ? Math.PI : 0;
      const archType = (x % 132 < 44) ? 0 : (z === 118 || z === 224) ? 1 : (blockIdx % 3);
      placeParisBlock(x + r.range(-2, 2), z, yaw, r.range(28, 36), r.range(16, 21), archType);
      blockIdx++;
    }
  }

  // 2) Left-Bank blocks between Champ de Mars / Les Invalides and Seine (z = -152, -198)
  for (let x = 1055; x <= 1670; x += 42) {
    if (Math.abs(x - 1188) < 26 || Math.abs(x - 1450) < 18) continue;
    for (const z of [-152, -200]) {
      const archType = z === -152 ? (blockIdx % 2 === 0 ? 1 : 2) : 2;
      placeParisBlock(x, z, 0, r.range(26, 34), r.range(15, 19), archType);
      blockIdx++;
    }
  }

  // 3) Inner Paris blocks west of Les Invalides (x = 1055..1160, z = -105..75)
  for (let x = 1055; x <= 1150; x += 44) {
    for (const z of [-92, -30, 32, 82]) {
      placeParisBlock(x, z, Math.PI * 0.5, r.range(26, 34), r.range(16, 19), blockIdx % 3);
      blockIdx++;
    }
  }

  // 4) Flanking avenue Haussmann blocks alongside Eiffel Tower (x = 1690..1875, z = -152)
  for (let x = 1685; x <= 1875; x += 44) {
    if (Math.abs(x - 1740) < 20) continue; // preserve clear avenue view to Pont d'Iéna
    placeParisBlock(x, -152, 0, r.range(28, 34), r.range(16, 19), blockIdx % 2 === 0 ? 0 : 1);
    // The south boulevard already owns the entire z=118 frontage.
    blockIdx++;
  }

  // 5) Outer Parisian Haussmann blocks framing Trocadéro & far clockwise avenues (x = 1915..2095)
  for (let x = 1925; x <= 2085; x += 44) {
    for (const z of [-215, -172, 130, 185, 248, 315]) {
      if (BOULEVARD_A.near(x, z).d < 19) continue;
      placeParisBlock(x, z, z > 0 ? Math.PI : 0, r.range(28, 35), r.range(16, 20), blockIdx % 3);
      blockIdx++;
    }
  }

  // ---- Art Nouveau Street Furniture: Guimard Métro, Morris Columns, Wallace Fountains, Kiosks ----
  guimardMetro(ctx, 1358, 178, 0.15);
  guimardMetro(ctx, 1690, 140, Math.PI);
  guimardMetro(ctx, 1882, -138, 0.0);

  for (const [mx, mz] of [[1260, 182], [1480, 152], [1660, 144], [1845, 168], [1395, -134], [1625, -134]]) {
    morrisColumn(ctx, mx, mz);
  }
  for (const [wx, wz] of [[1355, 100], [1565, 100], [1785, 100], [1500, -124], [1900, -76]]) {
    wallaceFountain(ctx, wx, wz);
  }
  parisKiosk(ctx, 1418, 162, 0.2);
  parisKiosk(ctx, 1795, 154, -0.2);

  // Boulevard street trees in iron grates & parked Parisian bicycles
  const bikeColors = [C.red, C.blue, C.green, C.yellow, [0.16, 0.16, 0.18]];
  for (let s = 30; s < BOULEVARD_A.length - 30; s += 24) {
    const bo = {};
    BOULEVARD_A.at(s, bo);
    for (const side of [-1, 1]) {
      const tx = bo.x - bo.tz * (side * 12.2), tz = bo.z + bo.tx * (side * 12.2);
      if (Math.abs(tz) > halfWidth(tx) - 24) continue;
      ctx.add('broad2', tx, null, tz, r() * TAU, r.range(0.78, 0.98));
      const m = ctx.micro(tx, tz);
      m.style(PARIS_IRON);
      m.box(tx, ctx.h(tx, tz) + 0.02, tz, 1.5, 0.05, 1.5);
      if (r.chance(0.32)) {
        m.at(tx + 1.4, ctx.h(tx + 1.4, tz), tz, r() * TAU, () => bicycle(m, r.pick(bikeColors)));
      }
    }
  }

  // ---- Seine Limestone Quay Embankment & Riverside Bouquinistes Bookstalls ----
  const o = {};
  const bookColors = [[0.65, 0.14, 0.12], [0.14, 0.28, 0.56], [0.76, 0.58, 0.16], [0.16, 0.42, 0.24], [0.82, 0.78, 0.68]];
  for (let s = 200; s < 1040; s += 20) {
    SEINE.at(s, o);
    const bx = o.x - o.tz * (o.w * 0.54 + 4.4), bz = o.z + o.tx * (o.w * 0.54 + 4.4);
    const yaw = Math.atan2(-o.tz, o.tx);
    const by = ctx.h(bx, bz);
    // Quay stone parapet wall segment
    const qd = ctx.detail(bx, bz);
    qd.at(bx, by, bz, yaw, () => {
      qd.style(LIMESTONE_TRIM);
      qd.box(0, -0.3, -0.55, 19.5, 1.15, 0.55);
    });
    // Green metal Bouquinistes bookstalls with open hinged lids & colorful miniature books!
    if (s > 240 && s < 960 && Math.abs(s - 560) > 28 && Math.abs(s - 835) > 28) {
      const m = ctx.micro(bx, bz);
      m.at(bx, by, bz, yaw, () => {
        m.style(PARIS_GREEN);
        m.box(0, 0.72, -0.35, 2.5, 0.55, 0.88);
        m.box(0, 1.27, -0.78, 2.5, 0.82, 0.08);
        // Colorful open books & vintage prints inside the stall
        for (let k = -0.9; k <= 0.9; k += 0.36) {
          m.style(S(r.pick(bookColors), M.PAINT, 0.5));
          m.box(k, 1.28, -0.25, 0.24, 0.14, 0.32);
        }
      });
    }
  }

  // ---- Seine Cruise Boats (Bateaux Mouches) — preserves world.heroes.seineBoat! ----
  const boatPts = linePoints(SEINE, 20, 80, SEINE.length - 180);
  const boatPath = new Path(ctx, boatPts, { closed: false, y: (x, z) => SEINE.near(x, z).y });
  for (let i = 0; i < 4; i++) {
    const s0 = i * (boatPath.length / 4) + 50;
    const speed = 3.8 + (i % 2) * 0.9;
    const lane = (i % 2 ? 1 : -1) * 14;
    const pose = (t) => { boatPath.at(s0 + speed * t, o, lane); return { x: o.x, y: o.y, z: o.z, hx: o.hx, hz: o.hz, speed }; };
    life.drive(ctx, 'ferry', boatPath, { speed, offset: s0, lane, tint: [0.88, 0.85, 0.78], scale: 0.74, bob: 0.06 });
    water.boat(1, pose, 9.5, 2.8);
    if (i === 1) world.heroes.seineBoat = (t) => { const p = pose(t); return [p.x, p.y, p.z, p.hx, p.hz]; };
  }

  // ---- Paris Traffic, Bustling Pedestrians & Pigeons ----
  const blvdA = new Path(ctx, streetLoop(linePoints(BOULEVARD_A, 14), 4.2), { closed: true });
  const blvdB = new Path(ctx, streetLoop(linePoints(BOULEVARD_B, 14), 3.8), { closed: true });
  const quay = new Path(ctx, streetLoop(linePoints(QUAY_ROAD, 14), 3.6), { closed: true });
  const carTints = [[0.10, 0.12, 0.16], [0.78, 0.76, 0.72], [0.58, 0.07, 0.08], [0.09, 0.20, 0.42], [0.22, 0.24, 0.26]];
  for (let i = 0; i < 28; i++) {
    const kind = r.pick(['car', 'hatch', 'taxi', 'taxi', 'bus']);
    const road = i % 3 === 0 ? blvdA : i % 3 === 1 ? quay : blvdB;
    life.drive(ctx, kind, road, { speed: r.range(7.0, 11.5), tint: r.pick(carTints) });
  }

  const parkWalk = new Path(ctx, ovalPoints(1535, EIFFEL.z, 138, 42, 24), { closed: true });
  stroll(life, ctx, ['man', 'woman', 'photog'], parkWalk, 85, { speed: [1.0, 1.48], lane: 2.6 });
  mill(life, ctx, ['man', 'woman', 'photog'], EIFFEL.x, EIFFEL.z, 54, 54, 72, { face: [EIFFEL.x, EIFFEL.z] });
  stroll(life, ctx, ['man', 'woman'], blvdA, 56, { speed: [1.05, 1.5], lane: 3.6 });
  stroll(life, ctx, ['man', 'woman'], quay, 34, { speed: [1.0, 1.4], lane: 2.8 });

  // Parisian pigeons on Champ de Mars & Trocadéro
  for (let i = 0; i < 24; i++) {
    life.bird(ctx, 'pigeon', EIFFEL.x + r.range(-180, 160), null, EIFFEL.z + r.range(-55, 55), r() * TAU, { act: BACT.waddle });
  }

  // Countryside & Montmartre scattered trees (keeping Paris streets & lavender/vineyard rows clean)
  scatter(ctx, { x0: 180, x1: 2080, spacing: 23, seed: 202 }, (x, z, rng2) => {
    if (x > 980 && z > -245 && z < 410 && Math.hypot(x - MONTMARTRE.x, z - MONTMARTRE.z) > 155) return;
    if (x > 335 && x < 890 && z > -265 && z < 325) return; // lavender & vineyard rows
    if (Math.hypot(x - MONTMARTRE.x, z - MONTMARTRE.z) < 48) return; // basilica summit
    if (Math.hypot(x - TROCADERO.x, z - TROCADERO.z) < 120) return;
    if (SEINE.near(x, z).d < 50 || FARM_ROAD.near(x, z).d < 8.5) return;
    const y = ctx.h(x, z);
    if (y < 6) return;
    ctx.add(rng2.pick(['broad', 'broad2', 'cypress', 'olive']), x, y - 0.25, z, rng2() * TAU, rng2.range(0.82, 1.25));
  });
}
