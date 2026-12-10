// Turkey: Sculpted Cappadocia fairy chimneys (4 variants) & Uchisar Rock Citadel,
// 16 multi-gore striped hot-air balloons, 18 scalloped turquoise Pamukkale travertine pools,
// Süleymaniye/Blue Mosque-grade Ottoman Imperial Mosque with arcaded marble courtyard & Şadırvan,
// dense Anatolian Cappadocian stone town & Covered Grand Bazaar, and Derinkuyu underground city.
import { Geo, M } from '../../../world/geo.js';
import {
  S, C, walls, flatRoof, hipRoof, windowAt, doorAt, awning, signBoard,
  pot, spiceCone, sack, table, chair, bench, cable, lanternPaper,
} from '../../../world/kit.js';
import {
  PAMUKKALE, MOSQUE, TOWN, UCHISAR, VALLEY_TRACK, CHIMNEY_BASES,
  PAMUKKALE_APEX, pamukkaleStep,
} from '../layout/turkey.js';
import { Path, ACT } from '../../../world/life.js';
import { scatter } from '../../../world/vegetation.js';
import { rock, cavityFrame, roomShell, chamberLamp, linePoints, stroll, mill, stall } from '../../../world/countries/common.js';
import { rng, TAU, lerp, clamp } from '../../../lib/math.js';
import { halfWidth } from '../../../layout/common.js';

// ---- Curated Anatolian & Ottoman Material Palette ----------------------------
const TUFF_HONEY = S([0.70, 0.54, 0.36], M.SANDSTONE, 0.42);
const TUFF_ROSE = S([0.66, 0.43, 0.33], M.SANDSTONE, 0.46);
const TUFF_CREAM = S([0.78, 0.68, 0.52], M.SANDSTONE, 0.38);
const TUFF_DARK = S([0.46, 0.34, 0.24], M.SANDSTONE, 0.55);
const CAP_BASALT = S([0.24, 0.17, 0.13], M.ROCK, 0.32);

const MOSQUE_STONE = S([0.78, 0.72, 0.60], M.ASHLAR, 0.32);
const MOSQUE_SHADE = S([0.65, 0.59, 0.49], M.ASHLAR, 0.38);
const MOSQUE_MARBLE = S([0.88, 0.85, 0.78], M.MARBLE, 0.22);
const MOSQUE_TRIM = S([0.84, 0.79, 0.70], M.PAINT, 0.38);
const ABLA_RED = S([0.48, 0.14, 0.08], M.ASHLAR, 0.35);
const LEAD_DOME = S([0.23, 0.27, 0.33], M.METAL, 0.48);
const LEAD_RIB = S([0.15, 0.18, 0.23], M.METAL, 0.42);
const GOLD = S([0.94, 0.70, 0.18], M.GOLD, 0.28, 0.08);
const SHADOW = S([0.032, 0.025, 0.020], M.PLAIN, 0.92);
const WARM_GLOW = S([1.0, 0.66, 0.24], M.LAMP, 0, 0.85);
const STAINED = S([0.24, 0.50, 0.70], M.WINDOW, 0, 0.48);
const AMBER_GLASS = S([0.92, 0.58, 0.20], M.WINDOW, 0, 0.72);
const TRAV_WHITE = S([0.92, 0.92, 0.90], M.MARBLE, 0.22);
const TRAV_LIP = S([0.95, 0.95, 0.93], M.PAINT, 0.32);
const TRAV_FLOOR = S([0.78, 0.92, 0.94], M.MARBLE, 0.20);

const KILIM_COLS = [
  [0.68, 0.06, 0.06], [0.06, 0.22, 0.50], [0.80, 0.46, 0.05],
  [0.08, 0.44, 0.42], [0.52, 0.08, 0.24], [0.74, 0.24, 0.06],
];
const SPICE_COLS = [
  [0.82, 0.56, 0.04], // saffron
  [0.54, 0.04, 0.06], // sumac
  [0.72, 0.10, 0.03], // paprika
  [0.24, 0.44, 0.10], // pistachio
  [0.78, 0.34, 0.04], // turmeric
  [0.36, 0.18, 0.08], // cumin
];

// ---- Ottoman Pointed Arch & Dome Helpers -------------------------------------
function archPts(cx, W, spring, apex, n = 8) {
  const hw = W * 0.5, rise = Math.max(0.05, apex - spring);
  const half = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u * u * u * hw + 3 * u * u * t * hw + 3 * u * t * t * hw * 0.44;
    const y = u * u * u * spring + 3 * u * u * t * (spring + rise * 0.62) + 3 * u * t * t * (spring + rise * 0.84) + t * t * t * apex;
    half.push([x, y]);
  }
  return half.map(([x, y]) => [cx - x, y]).concat(half.slice(0, -1).reverse().map(([x, y]) => [cx + x, y]));
}

// Recessed pointed-arch bay facing +z, with optional alternating ablaq stone voussoirs
function archBay(g, {
  x0, x1, y0, y1, z = 0, cx = null, W, base = null, spring, apex, depth = 0.8,
  wall = MOSQUE_STONE, reveal = MOSQUE_SHADE, back = SHADOW, spandrel = null,
  ablaq = false, trim = null, trimR = 0.07, n = 7,
}) {
  const c = cx ?? (x0 + x1) * 0.5;
  const b = base ?? y0;
  const xl = c - W * 0.5, xr = c + W * 0.5;
  const pts = archPts(c, W, spring, apex, n);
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
  // Alternating red-and-cream ablaq voussoirs outlining the arch
  if (ablaq) {
    const band = Math.min(0.42, W * 0.12);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const mx = (ax + bx) * 0.5 - c, my = (ay + by) * 0.5 - spring;
      const len = Math.hypot(mx, my) || 1;
      const ox = (mx / len) * band, oy = (my / len) * band;
      g.style(i % 2 === 0 ? ABLA_RED : MOSQUE_MARBLE);
      g.quad([ax, ay, z + 0.035], [bx, by, z + 0.035], [bx + ox, Math.min(y1, by + oy), z + 0.035], [ax + ox, Math.min(y1, ay + oy), z + 0.035]);
    }
  }
  const zi = z - depth;
  g.style(reveal || wall);
  if (spring > b + 0.005) {
    g.quad([xl, b, z], [xl, b, zi], [xl, spring, zi], [xl, spring, z]);
    g.quad([xr, b, zi], [xr, b, z], [xr, spring, z], [xr, spring, zi]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    g.quad([ax, ay, z], [ax, ay, zi], [bx, by, zi], [bx, by, z]);
  }
  g.quad([xl, b + 0.005, z], [xr, b + 0.005, z], [xr, b + 0.005, zi], [xl, b + 0.005, zi]);
  if (back) {
    g.style(back);
    const uvMode = back.m === M.WINDOW;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      if (uvMode) {
        const u0 = (ax - xl) / W, u1 = (bx - xl) / W;
        const v0 = (ay - b) / Math.max(0.1, apex - b), v1 = (by - b) / Math.max(0.1, apex - b);
        g.quad([ax, b, zi], [bx, b, zi], [bx, by, zi], [ax, ay, zi], [[u0, 0], [u1, 0], [u1, v1], [u0, v0]]);
      } else {
        q(ax, b, bx, b, bx, by, ax, ay, zi);
      }
    }
  }
  if (trim) {
    g.style(trim);
    const line = [[xl, b, z + 0.03], ...pts.map(([px, py]) => [px, py, z + 0.03]), [xr, b, z + 0.03]];
    g.tube(line, trimR, 5, { caps: false });
  }
}

// Gilded Ottoman alem finial: graduated spheres + crescent
function ottomanFinial(g, x, y, z, h = 4.2) {
  g.at(x, y, z, 0, () => {
    g.style(GOLD);
    g.cylinder(0, -0.15, 0, h * 0.045, h * 0.018, h, 8, false);
    g.sphere(0, h * 0.22, 0, h * 0.13, h * 0.11, h * 0.13, 10, 6);
    g.sphere(0, h * 0.48, 0, h * 0.09, h * 0.08, h * 0.09, 8, 6);
    g.sphere(0, h * 0.68, 0, h * 0.055, h * 0.055, h * 0.055, 8, 5);
    const cr = h * 0.15, cy = h * 0.96;
    const arc = [];
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.68 + (i / 10) * Math.PI * 1.64;
      arc.push([Math.cos(a) * cr, cy + Math.sin(a) * cr, 0]);
    }
    g.tube(arc, arc.map((_, i) => h * (0.012 + 0.022 * Math.sin((i / 10) * Math.PI))), 5);
  });
}

// Ribbed Ottoman lead dome (full or partial sweep) with crown collar & finial
function ottomanDome(g, x, y, z, r, h, {
  seg = 28, ribs = 16, finialH = h * 0.34, a0 = 0, a1 = TAU, style = LEAD_DOME,
} = {}) {
  const prof = [];
  const steps = 11;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const phi = t * Math.PI * 0.5;
    // Slight Ottoman pointed profile
    const rr = r * Math.cos(phi) * (1 - 0.04 * t * t);
    const yy = h * Math.pow(Math.sin(phi), 0.92);
    prof.push([Math.max(0.05, rr), yy]);
  }
  g.at(x, y, z, 0, () => {
    g.style(style);
    g.lathe(0, 0, 0, prof, seg, { a0, a1, smooth: true, uScale: r });
    // Raised lead ribs radiating down the dome
    if (ribs > 0) {
      g.style(LEAD_RIB);
      const full = Math.abs(a1 - a0 - TAU) < 0.05;
      const count = full ? ribs : Math.max(4, Math.round(ribs * ((a1 - a0) / TAU)));
      const ribR = Math.max(0.045, r * 0.013);
      for (let k = 0; k < count; k++) {
        const ang = a0 + ((k + (full ? 0 : 0.5)) / count) * (a1 - a0);
        const ca = Math.cos(ang), sa = -Math.sin(ang);
        const pts = [];
        for (let i = 0; i <= 7; i++) {
          const p = prof[Math.round((i / 7) * steps)];
          pts.push([ca * (p[0] + ribR * 0.6), p[1], sa * (p[0] + ribR * 0.6)]);
        }
        g.tube(pts, ribR, 4, { caps: false });
      }
    }
    if (finialH > 0) ottomanFinial(g, 0, h * 0.98, 0, finialH);
  });
}

// ---- 1. Cappadocia Fairy Chimneys (4 Variants) & Uchisar Rock Citadel -------
function singleChimneyShaft(g, ox, oz, root, h, rad, tuffStyle, tiltX, tiltZ) {
  g.at(ox, 0, oz, 0, () => {
    g.style(tuffStyle);
    g.lathe(0, 0, 0, [
      [rad * 2.15, 0],
      [rad * 1.68, root * 0.55],
      [rad * 1.38, root],
      [rad * 1.15, root + h * 0.22],
      [rad * 0.86, root + h * 0.52],
      [rad * 0.58, root + h * 0.78],
      [rad * 0.42, root + h * 0.92],
      [rad * 0.56, root + h * 0.98],
    ], 10);
    // Perched dark basalt mushroom capstone (slightly tilted)
    g.at(0, root + h * 0.93, 0, 0, () => {
      g.style(CAP_BASALT);
      g.lathe(0, 0, 0, [
        [rad * 0.38, 0],
        [rad * 1.06, h * 0.065],
        [rad * 0.92, h * 0.14],
        [rad * 0.45, h * 0.21],
        [rad * 0.08, h * 0.26],
      ], 10);
    }, 1, tiltX, tiltZ);
  });
}

// Variant 2: Rock-cut Göreme Cave Dwelling & Byzantine Chapel Monolith
function goremeCaveDwelling(ctx, x, z, r) {
  const y = ctx.h(x, z);
  const root = 18.0;
  const h = r.range(22, 33);
  const rad = r.range(6.8, 9.6);
  const yaw = r() * TAU;
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  ctx.cyl(x, z, rad * 0.92, y + h);

  const tuffCol = r.pick([TUFF_HONEY, TUFF_CREAM, TUFF_ROSE]);
  g.at(x, y - root, z, yaw, () => d.at(x, y - root, z, yaw, () => {
    // Broad sculpted honey-tuff monolith rooted -18 m deep
    g.style(tuffCol);
    g.lathe(0, 0, 0, [
      [rad * 1.75, 0],
      [rad * 1.42, root * 0.65],
      [rad * 1.16, root],
      [rad * 1.02, root + h * 0.28],
      [rad * 0.84, root + h * 0.62],
      [rad * 0.56, root + h * 0.86],
      [rad * 0.22, root + h],
    ], 12);
    // Natural rocky crown cap
    g.style(TUFF_DARK);
    g.lathe(0, root + h * 0.92, 0, [
      [rad * 0.36, 0], [rad * 0.50, h * 0.05], [rad * 0.26, h * 0.11], [0.1, h * 0.15],
    ], 9);

    // Carved flat Byzantine rock-cut facade frame protruding slightly on the front (+z)
    const fz = rad * 0.96;
    g.style(TUFF_CREAM);
    g.rbox(0, root - 0.5, fz - 0.6, 4.6, 6.2, 1.8, 0.18);
    // Recessed arched Byzantine rock doorway
    archBay(g, {
      x0: -2.0, x1: 2.0, y0: root, y1: root + 5.2, z: fz + 0.32,
      W: 2.0, base: root + 0.2, spring: root + 2.6, apex: root + 3.9,
      depth: 0.95, wall: TUFF_HONEY, reveal: TUFF_DARK, back: SHADOW,
      trim: TUFF_CREAM, trimR: 0.12, n: 6,
    });
    // Wooden carved door inside & stone entry steps
    d.style(S(C.darkWood, M.WOOD));
    d.box(0, root + 0.2, fz - 0.55, 1.45, 2.75, 0.12);
    d.style(TUFF_DARK);
    for (let s = 0; s < 3; s++) d.box(0, root - 0.4 + s * 0.24, fz + 1.0 - s * 0.35, 2.8 - s * 0.2, 0.26, 0.55);

    // Warm glowing arched upper cave windows on 2 levels (front and sides)
    const winFaces = [0, 1.1, -1.1, 2.3];
    for (let tier = 0; tier < 2; tier++) {
      const wy = root + 6.8 + tier * 5.2;
      const wr = rad * (tier === 0 ? 0.87 : 0.72);
      for (let wi = 0; wi < winFaces.length; wi++) {
        if (tier === 1 && wi > 2) continue;
        d.at(0, 0, 0, winFaces[wi], () => {
          archBay(d, {
            x0: -1.15, x1: 1.15, y0: wy, y1: wy + 2.5, z: wr + 0.22,
            W: 1.15, base: wy + 0.25, spring: wy + 1.45, apex: wy + 2.1,
            depth: 0.55, wall: tuffCol, reveal: TUFF_DARK,
            back: (wi + tier) % 2 === 0 ? WARM_GLOW : SHADOW,
            trim: TUFF_CREAM, trimR: 0.06, n: 5,
          });
        });
      }
    }

    // Pigeon-house niches (güvercinlik) with whitewashed lime rims carved high on the sunlit face
    const py0 = root + h * 0.56;
    const pr = rad * 0.76;
    d.at(0, 0, 0, 0.45, () => {
      for (let row = 0; row < 3; row++) {
        for (let col = -2; col <= 2; col++) {
          const nx = col * 0.68, ny = py0 + row * 0.88;
          d.style(MOSQUE_MARBLE);
          d.box(nx, ny - 0.06, pr + 0.08, 0.50, 0.62, 0.14);
          d.style(SHADOW);
          d.box(nx, ny + 0.04, pr + 0.14, 0.28, 0.40, 0.12);
        }
      }
    });

    // Exterior rock-cut staircase wrapping up the right side of the monolith
    d.style(TUFF_HONEY);
    const nSteps = 14;
    for (let s = 0; s < nSteps; s++) {
      const ang = -0.35 - (s / nSteps) * 1.45;
      const sy = root + s * 0.55;
      const sr = rad * lerp(1.12, 0.94, s / nSteps) + 0.45;
      const sx = Math.sin(ang) * sr, sz = Math.cos(ang) * sr;
      d.at(sx, sy, sz, ang, () => {
        d.box(0, -0.4, 0, 1.35, 0.95, 1.25);
        // Low outer carved stone parapet curb
        d.box(0, 0.55, 0.55, 1.35, 0.65, 0.22);
      });
    }
  }));
  ctx.lamp(x + Math.sin(yaw) * rad, y + 6.5, z + Math.cos(yaw) * rad, [1.0, 0.64, 0.24], 16, 0.65);
}

// Variant 3: Stratified Rose/Cream Erosion Hoodoo Spire
function stratifiedHoodoo(ctx, x, z, r) {
  const y = ctx.h(x, z);
  const root = 18.0;
  const h = r.range(18, 30);
  const rad = r.range(3.2, 5.2);
  const g = ctx.geo(x, z);
  ctx.cyl(x, z, rad * 0.95, y + h);
  g.at(x, y - root, z, r() * TAU, () => {
    // Deep flared root + stepped sedimentary bands alternating cream & rose
    const segs = [
      [0, root, rad * 2.1, rad * 1.35, TUFF_HONEY],
      [root, root + h * 0.25, rad * 1.35, rad * 1.05, TUFF_CREAM],
      [root + h * 0.25, root + h * 0.46, rad * 1.14, rad * 0.84, TUFF_ROSE],
      [root + h * 0.46, root + h * 0.68, rad * 0.94, rad * 0.64, TUFF_CREAM],
      [root + h * 0.68, root + h * 0.90, rad * 0.72, rad * 0.44, TUFF_ROSE],
    ];
    for (const [y0, y1, r0, r1, st] of segs) {
      g.style(st);
      g.lathe(0, 0, 0, [[r0, y0], [r1, y1]], 10, { smooth: false });
    }
    g.style(CAP_BASALT);
    g.lathe(0, root + h * 0.88, 0, [
      [rad * 0.40, 0], [rad * 0.96, h * 0.06], [rad * 0.78, h * 0.14], [rad * 0.14, h * 0.21],
    ], 10);
  });
}

// Variant 4: Monumental 75 m Uchisar Rock Citadel (Kale)
function uchisarCitadel(ctx) {
  const { x, z } = UCHISAR;
  const y = ctx.h(x, z);
  const root = 18.0;
  const H = 75.0;
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  ctx.cyl(x, z, 32, y + H + 8);
  ctx.clear(x, z, 42, 42, 0);

  g.at(x, y - root, z, 0.35, () => d.at(x, y - root, z, 0.35, () => {
    // Central monumental 75 m honey-tuff fortress crag (broad flared root anchored -18 m deep)
    g.style(TUFF_HONEY);
    g.lathe(0, 0, 0, [
      [42, 0], [36, root * 0.6], [31, root], [27, root + 14], [24, root + 28],
      [21, root + 42], [18, root + 56], [15.5, root + 68], [14.2, root + H],
    ], 14, { squash: 0.84 });
    // Summit flat rock platform
    g.style(TUFF_CREAM);
    g.cylinder(0, root + H - 0.5, 0, 14.3, 14.0, 0.8, 14, true);

    // 5 fused asymmetric surrounding tuff buttresses & citadel towers
    const lobes = [
      [-17, -11, 15.5, 56, TUFF_ROSE],
      [19, -9, 16.0, 61, TUFF_HONEY],
      [-14, 15, 14.5, 48, TUFF_CREAM],
      [15, 16, 15.0, 52, TUFF_HONEY],
      [0, -21, 13.5, 44, TUFF_ROSE],
    ];
    for (const [lx, lz, lr, lh, st] of lobes) {
      g.style(st);
      g.lathe(lx, 0, lz, [
        [lr * 1.65, 0], [lr * 1.28, root], [lr * 1.05, root + lh * 0.35],
        [lr * 0.78, root + lh * 0.72], [lr * 0.52, root + lh * 0.94], [lr * 0.34, root + lh],
      ], 10);
      g.cylinder(lx, root + lh - 0.4, lz, lr * 0.48, lr * 0.42, 0.6, 10, true);
    }

    // Dozens of carved arched cave windows & tunnel galleries across 5 elevation tiers
    const r = rng(6699);
    const tiers = [
      [root + 10, 26.5, 10],
      [root + 22, 24.2, 10],
      [root + 35, 21.8, 9],
      [root + 48, 19.0, 8],
      [root + 60, 16.5, 8],
    ];
    for (let ti = 0; ti < tiers.length; ti++) {
      const [ty, tr, count] = tiers[ti];
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * TAU + ti * 0.32 + r.range(-0.08, 0.08);
        const lit = r.chance(0.45);
        const w = r.range(1.6, 2.5), h = r.range(2.6, 3.8);
        const wx = Math.sin(ang) * tr * 0.94;
        const wz = Math.cos(ang) * tr * 0.84;
        d.at(wx, ty, wz, ang, () => {
          archBay(d, {
            x0: -w * 0.72, x1: w * 0.72, y0: 0, y1: h + 0.6, z: 0.7,
            W: w, base: 0.25, spring: h * 0.58, apex: h * 0.92,
            depth: 1.05, wall: TUFF_HONEY, reveal: TUFF_DARK,
            back: lit ? WARM_GLOW : SHADOW, trim: TUFF_CREAM, trimR: 0.08, n: 5,
          });
          // Occasional double-arched gallery balcony
          if (i % 3 === 0) {
            d.style(TUFF_DARK);
            d.box(0, -0.25, 0.95, w * 1.45, 0.32, 0.85);
          }
        });
      }
    }

    // Winding exterior rock-cut staircase spiraling up the front/west shoulder
    d.style(TUFF_CREAM);
    const stairSteps = 44;
    for (let s = 0; s < stairSteps; s++) {
      const t = s / stairSteps;
      const ang = -0.6 + t * 3.8;
      const sy = root + 2 + t * (H - 5);
      const sr = lerp(31.5, 16.2, t);
      const sx = Math.sin(ang) * sr, sz = Math.cos(ang) * sr * 0.85;
      d.at(sx, sy, sz, ang, () => {
        d.box(0, -0.8, 0, 2.4, 1.5, 2.2);
        // Protective masonry stair parapet wall
        d.style(MOSQUE_STONE);
        d.box(0, 0.7, 1.0, 2.4, 1.05, 0.32);
        d.style(TUFF_CREAM);
      });
    }

    // Defensive stone battlements & crenelations ringing the summit plateau
    const topY = root + H;
    const batR = 13.4;
    const nMerl = 24;
    for (let i = 0; i < nMerl; i++) {
      const a = (i / nMerl) * TAU;
      const mx = Math.sin(a) * batR, mz = Math.cos(a) * batR * 0.84;
      d.at(mx, topY, mz, a, () => {
        d.style(MOSQUE_STONE);
        d.box(0, 0, 0, 3.2, 1.35, 0.72);
        if (i % 2 === 0) d.box(0, 1.35, 0, 1.45, 0.95, 0.74);
      });
    }
    // Summit watchtower shelter
    g.style(MOSQUE_STONE);
    g.rbox(-3.8, topY, -2.5, 5.2, 4.2, 4.8, 0.14);
    ottomanDome(g, -3.8, topY + 4.2, -2.5, 2.3, 1.7, { seg: 14, ribs: 8, finialH: 0.9 });

    // Tall flagpole & waving Turkish crimson banner with crescent + star on the summit
    const fy = topY + 0.3;
    d.style(S(C.steel, M.METAL));
    d.cylinder(3.2, fy, 2.2, 0.18, 0.11, 16.5, 8, true);
    d.style(GOLD);
    d.sphere(3.2, fy + 16.65, 2.2, 0.32, 0.32, 0.32, 8, 6);
    // Waving banner (10 horizontal segments with increasing wind weight toward fly edge)
    const fw = 9.2, fh = 5.4, segs = 8;
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs, u1 = (i + 1) / segs;
      const x0 = 3.3 + u0 * fw, x1 = 3.3 + u1 * fw;
      const z0 = 2.2 + Math.sin(u0 * 4.5) * 0.45 * u0;
      const z1 = 2.2 + Math.sin(u1 * 4.5) * 0.45 * u1;
      d.style(S([0.74, 0.035, 0.035], M.FABRIC, 0, 0.05, 0.08 + u1 * 0.48));
      d.card([x0, fy + 10.6, z0], [x1, fy + 10.6, z1], [x1, fy + 10.6 + fh, z1], [x0, fy + 10.6 + fh, z0]);
    }
    // Crisp white Turkish crescent & star emblem centered on the flag
    d.style(S([0.96, 0.96, 0.96], M.PAINT, 0.25, 0.08, 0.22));
    const cx = 3.3 + fw * 0.36, cy = fy + 10.6 + fh * 0.5, cz = 2.2 + 0.22;
    const cres = [];
    for (let i = 0; i <= 10; i++) {
      const a = 0.55 + (i / 10) * (TAU - 1.1);
      cres.push([cx + Math.cos(a) * 1.15, cy + Math.sin(a) * 1.15, cz]);
    }
    d.tube(cres, cres.map((_, i) => 0.08 + 0.16 * Math.sin((i / 10) * Math.PI)), 5);
    d.sphere(cx + 1.45, cy, cz, 0.42, 0.42, 0.14, 6, 5);
  }));

  // Warm architectural uplighting along the carved citadel face & summit
  ctx.lamp(x - 16, y + 32, z - 16, [1.0, 0.66, 0.26], 36, 0.85);
  ctx.lamp(x + 12, y + 66, z + 10, [1.0, 0.70, 0.30], 28, 0.75);
}

function fairyChimneys(ctx) {
  const r = rng(6601);
  // First build the monumental Uchisar Rock Citadel on its promontory
  uchisarCitadel(ctx);

  for (let bi = 0; bi < CHIMNEY_BASES.length; bi++) {
    const [bx, bz, br] = CHIMNEY_BASES[bi];
    // Skip Uchisar's own mound center (keep chimneys around its outer flanks instead)
    const isUchisarMound = Math.hypot(bx - UCHISAR.x, bz - UCHISAR.z) < 20;
    const n = isUchisarMound ? 3 : r.int(5, 7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r.range(-0.32, 0.32);
      const dist = isUchisarMound ? r.range(48, 62) : (i === 0 ? r.range(0, 6) : r.range(9, br * 0.76));
      const x = bx + Math.cos(a) * dist;
      const z = bz + Math.sin(a) * dist;
      if (Math.abs(z) > halfWidth(x) - 24) continue;
      if (VALLEY_TRACK.near(x, z).d < 17) continue;
      if (Math.hypot(x - UCHISAR.x, z - UCHISAR.z) < 46) continue;

      // Choose among the 3 Cappadocia fairy chimney / cave-dwelling variants
      const kind = i === 0 && !isUchisarMound && bi % 2 === 0 ? 'cave'
        : (i % 3 === 1 ? 'hoodoo' : 'chimney');

      if (kind === 'cave') {
        goremeCaveDwelling(ctx, x, z, r);
      } else if (kind === 'hoodoo') {
        stratifiedHoodoo(ctx, x, z, r);
      } else {
        const y = ctx.h(x, z);
        const h = r.range(17, 36);
        const rad = r.range(2.6, 4.9);
        const root = 18.0; // deep flared tuff root anchored into mound
        const g = ctx.geo(x, z);
        const tuffStyle = r.pick([TUFF_HONEY, TUFF_ROSE, TUFF_CREAM]);
        const fuseMode = r.chance(0.28) ? 3 : (r.chance(0.42) ? 2 : 1);
        ctx.cyl(x, z, rad * (fuseMode > 1 ? 1.35 : 0.9), y + h);
        g.at(x, y - root, z, r() * TAU, () => {
          singleChimneyShaft(g, 0, 0, root, h, rad, tuffStyle, r.range(-0.08, 0.08), r.range(-0.08, 0.08));
          if (fuseMode >= 2) {
            singleChimneyShaft(g, rad * 1.12, 0.35, root, h * r.range(0.72, 0.88), rad * 0.82, tuffStyle, r.range(-0.09, 0.09), r.range(-0.09, 0.09));
          }
          if (fuseMode === 3) {
            singleChimneyShaft(g, -rad * 0.98, rad * 0.62, root, h * r.range(0.58, 0.78), rad * 0.76, TUFF_ROSE, r.range(-0.09, 0.09), r.range(-0.09, 0.09));
          }
          // Carved arched cave entrance & warm upper window on larger chimneys
          if (rad > 3.6 && i < 3) {
            archBay(g, {
              x0: -1.1, x1: 1.1, y0: root, y1: root + 3.0, z: rad * 1.12,
              W: 1.2, base: root + 0.1, spring: root + 1.65, apex: root + 2.45,
              depth: 0.6, wall: tuffStyle, reveal: TUFF_DARK, back: SHADOW, n: 5,
            });
            g.style(WARM_GLOW);
            g.box(0, root + 5.2, rad * 0.92, 0.85, 1.05, 0.32);
          }
        });
      }
    }
  }
}

// ---- 2. 16 Multi-Colored Striped Hot-Air Balloons over Cappadocia -----------
const BALLOON_PALETTES = [
  // [goreA, goreB, goreC, chevronAccent, crown/collar]
  [[0.84, 0.08, 0.07], [0.96, 0.68, 0.05], [0.94, 0.90, 0.80], [0.06, 0.28, 0.68], [0.64, 0.05, 0.05]],
  [[0.05, 0.34, 0.78], [0.96, 0.56, 0.04], [0.10, 0.62, 0.66], [0.94, 0.86, 0.18], [0.04, 0.18, 0.48]],
  [[0.74, 0.10, 0.42], [0.95, 0.72, 0.08], [0.94, 0.90, 0.84], [0.08, 0.54, 0.48], [0.46, 0.06, 0.28]],
  [[0.10, 0.54, 0.26], [0.94, 0.36, 0.05], [0.95, 0.78, 0.14], [0.86, 0.08, 0.10], [0.06, 0.32, 0.16]],
  [[0.92, 0.32, 0.04], [0.12, 0.56, 0.64], [0.96, 0.90, 0.78], [0.76, 0.06, 0.08], [0.62, 0.18, 0.02]],
  [[0.14, 0.22, 0.62], [0.86, 0.12, 0.14], [0.96, 0.76, 0.10], [0.96, 0.94, 0.88], [0.08, 0.14, 0.42]],
  [[0.82, 0.52, 0.04], [0.56, 0.06, 0.18], [0.10, 0.46, 0.56], [0.96, 0.86, 0.22], [0.40, 0.04, 0.12]],
  [[0.08, 0.58, 0.58], [0.88, 0.16, 0.08], [0.95, 0.88, 0.74], [0.96, 0.62, 0.04], [0.04, 0.34, 0.36]],
];

function balloonGeometry(pal) {
  const g = new Geo();
  const [colA, colB, colC, colZ, colCrown] = pal;
  const prof = [
    [1.45, 4.3], [2.4, 5.8], [4.1, 7.8], [6.2, 10.4], [7.85, 13.4],
    [8.75, 16.4], [8.55, 19.2], [7.35, 21.6], [5.1, 23.4], [2.3, 24.45], [0.22, 24.85],
  ];
  const nGores = 16;
  const sub = 2; // 2 sub-steps per gore for puffed billow between vertical load tapes
  const nRings = prof.length - 1;

  const ptAt = (ri, goreF) => {
    const [r0, y0] = prof[ri];
    const ang = (goreF / nGores) * TAU;
    const localU = goreF - Math.floor(goreF);
    // Outward gore billow puff between vertical load-tape seams
    const puff = 1 + 0.038 * Math.sin(localU * Math.PI);
    const rr = r0 * puff;
    return [Math.cos(ang) * rr, y0, -Math.sin(ang) * rr];
  };

  for (let gi = 0; gi < nGores; gi++) {
    const goreCol = gi % 3 === 0 ? colA : (gi % 3 === 1 ? colB : colC);
    const altCol = (gi + 1) % 3 === 0 ? colA : ((gi + 1) % 3 === 1 ? colB : colC);

    for (let ri = 0; ri < nRings; ri++) {
      const isMouth = ri === 0;
      const isCrown = ri >= nRings - 2;
      const isZigzag = ri === 4 || ri === 5;
      const isBorder = ri === 3 || ri === 6;

      for (let s = 0; s < sub; s++) {
        const g0 = gi + s / sub;
        const g1 = gi + (s + 1) / sub;
        const p00 = ptAt(ri, g0);
        const p10 = ptAt(ri, g1);
        const p11 = ptAt(ri + 1, g1);
        const p01 = ptAt(ri + 1, g0);
        const uv = [[g0 / nGores, ri * 2.2], [g1 / nGores, ri * 2.2], [g1 / nGores, (ri + 1) * 2.2], [g0 / nGores, (ri + 1) * 2.2]];

        if (isZigzag) {
          // Decorative diagonal chevron/zigzag equator band across each puffed gore
          const upLeft = (ri === 4) ? (s === 0) : (s === 1);
          const c1 = gi % 2 === 0 ? colZ : colA;
          const c2 = gi % 2 === 0 ? colC : colZ;
          if (upLeft) {
            g.style(S(c1, M.BALLOON, 0.5, 0.25));
            g.triangle(p00, p10, p11, [uv[0], uv[1], uv[2]]);
            g.style(S(c2, M.BALLOON, 0.5, 0.25));
            g.triangle(p00, p11, p01, [uv[0], uv[2], uv[3]]);
          } else {
            g.style(S(c2, M.BALLOON, 0.5, 0.25));
            g.triangle(p00, p10, p01, [uv[0], uv[1], uv[3]]);
            g.style(S(c1, M.BALLOON, 0.5, 0.25));
            g.triangle(p10, p11, p01, [uv[1], uv[2], uv[3]]);
          }
        } else {
          const col = isMouth || isCrown ? colCrown
            : (isBorder ? (gi % 2 === 0 ? colZ : altCol) : goreCol);
          // Warm internal translucency/glow strongest near the lower throat
          const glow = ri < 4 ? 0.42 : (ri < 6 ? 0.22 : 0.08);
          g.style(S(col, M.BALLOON, 0.5, glow));
          g.quad(p00, p10, p11, p01, uv);
        }
      }
    }
  }

  // Throat Nomex collar & crown parachute vent cap
  g.style(S(colCrown, M.FABRIC, 0.4));
  g.cylinder(0, 3.85, 0, 1.48, 1.50, 0.55, 16, false);
  g.cylinder(0, 24.75, 0, 1.15, 0.2, 0.25, 14, true);

  // Detailed woven wicker basket with recessed interior, leather top rim & corner guards
  g.style(S([0.50, 0.33, 0.15], M.THATCH));
  g.rbox(0, 0, 0, 2.75, 1.82, 2.25, 0.14);
  // Darkened basket interior cavity
  g.style(SHADOW);
  g.box(0, 1.55, 0, 2.35, 0.30, 1.85);
  // Padded dark leather top rim bolster & vertical corner leather straps
  g.style(S(C.darkWood, M.HIDE, 0.2));
  g.box(0, 1.76, 1.08, 2.86, 0.20, 0.22);
  g.box(0, 1.76, -1.08, 2.86, 0.20, 0.22);
  g.box(1.34, 1.76, 0, 0.22, 0.20, 2.10);
  g.box(-1.34, 1.76, 0, 0.22, 0.20, 2.10);
  for (const sx of [-1.32, 1.32]) for (const sz of [-1.06, 1.06]) {
    g.box(sx, 0.06, sz, 0.22, 1.72, 0.22);
  }
  // 4 hanging canvas sandbags clipped along basket sides
  g.style(S([0.66, 0.58, 0.42], M.FABRIC));
  for (const [bx, bz] of [[-1.46, 0.45], [-1.46, -0.45], [1.46, 0.45], [1.46, -0.45]]) {
    g.sphere(bx, 1.32, bz, 0.16, 0.26, 0.16, 7, 5);
  }
  // Twin silver propane fuel cylinders tucked inside corners
  g.style(S(C.steel, M.METAL));
  g.cylinder(-0.85, 0.4, -0.58, 0.22, 0.22, 1.35, 8, true);
  g.cylinder(0.85, 0.4, 0.58, 0.22, 0.22, 1.35, 8, true);

  // Suspension burner frame, steel uprights, cables & twin brass propane burners
  g.style(S(C.darkSteel, M.METAL));
  for (const sx of [-1.18, 1.18]) for (const sz of [-0.94, 0.94]) {
    g.tube([[sx, 1.80, sz], [sx * 0.72, 3.25, sz * 0.72]], 0.042, 5);
    g.tube([[sx * 0.72, 3.25, sz * 0.72], [sx * 1.15, 4.35, sz * 1.15]], 0.025, 4);
  }
  // Square burner frame ring
  const bf = 0.85;
  g.tube([[-bf, 3.25, -bf * 0.8], [bf, 3.25, -bf * 0.8], [bf, 3.25, bf * 0.8], [-bf, 3.25, bf * 0.8], [-bf, 3.25, -bf * 0.8]], 0.04, 5);
  // Twin brass propane burner coils
  g.style(GOLD);
  g.cylinder(-0.34, 3.16, 0, 0.24, 0.22, 0.36, 10, true);
  g.cylinder(0.34, 3.16, 0, 0.24, 0.22, 0.36, 10, true);
  return g;
}

function balloons(ctx, world) {
  const r = rng(6602);
  const defs = [];
  // 16 multi-colored striped hot-air balloons staged across Cappadocia valleys & skyline
  const spots = [
    [1415, -330, 96], [1510, -210, 126], [1590, -345, 148], [1645, -135, 114],
    [1705, -245, 162], [1755, -80, 134], [1785, -185, 118], [1845, -310, 154],
    [1890, -145, 182], [1945, -245, 136], [1985, -75, 112], [1550, -55, 142],
    [1465, -110, 168], [1675, 25, 124], [1820, 45, 152], [1735, -370, 138],
  ];
  for (let i = 0; i < 16; i++) {
    const [sx, sz, sy] = spots[i];
    const bx = sx + r.range(-16, 16);
    const bz = sz + r.range(-18, 18);
    const by = sy + r.range(-8, 12);
    const pal = BALLOON_PALETTES[i % BALLOON_PALETTES.length];
    const scale = r.range(0.90, 1.18);
    const mesh = ctx.mesh(balloonGeometry(pal), { name: 'balloon' + i });
    mesh.scale.setScalar(scale);

    // Glowing pulsing propane burner flame (outer amber tongue + hot white-gold core)
    const fg = new Geo();
    fg.style(S([1.0, 0.62, 0.10], M.LAMP, 0, 2.2));
    fg.sphere(0, 4.15, 0, 0.62, 1.38, 0.62, 8, 6);
    fg.style(S([1.0, 0.92, 0.56], M.LAMP, 0, 3.0));
    fg.sphere(0, 3.92, 0, 0.34, 0.82, 0.34, 7, 5);
    const flame = ctx.mesh(fg, { parent: mesh, shadow: 0 });

    const ph = r() * TAU, driftX = r.range(16, 34), driftZ = r.range(20, 42);
    defs.push({ bx, by, bz, ph, driftX, driftZ, mesh, flame });

    ctx.on((t) => {
      const x = bx + Math.sin(t * 0.045 + ph) * driftX;
      const z = bz + Math.cos(t * 0.038 + ph) * driftZ;
      const y = by + Math.sin(t * 0.18 + ph) * 3.8;
      mesh.position.set(x, y, z);
      mesh.rotation.y = Math.sin(t * 0.09 + ph) * 0.55;
      // Synced directly with audio.js burner roar: smooth(0.25, 0.55, Math.sin(t * 0.85 + ph))
      const sBurn = Math.sin(t * 0.85 + ph);
      const burn = sBurn > 0.25 ? lerp(0.18, 1.05, clamp((sBurn - 0.25) / 0.35, 0, 1)) : 0.12;
      flame.scale.set(burn, burn * 1.25, burn);
    });
  }

  const hero = defs[6];
  world.heroes.balloon = (t) => {
    const x = hero.bx + Math.sin(t * 0.045 + hero.ph) * hero.driftX;
    const z = hero.bz + Math.cos(t * 0.038 + hero.ph) * hero.driftZ;
    const y = hero.by + Math.sin(t * 0.18 + hero.ph) * 3.8 + 13;
    return [x, y, z, 1, 0];
  };
  world.turkeyBalloons = defs;
}

// ---- 3. 18 Natural Scalloped Turquoise Pamukkale Travertine Pools -----------
// Builds a star-convex scalloped D-crescent contour in local space (+z = downhill)
function crescentContour(rx, rz, segs, seed) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU;
    const ca = Math.cos(a), sa = Math.sin(a);
    // Broad sweeping curved downhill front (+z) and flatter curved uphill back (-z)
    const depthScale = sa >= 0 ? 1.0 : 0.62;
    const scallop = 1 + 0.055 * Math.sin(a * 3 + seed) + 0.03 * Math.cos(a * 5 - seed * 1.3);
    pts.push([ca * rx * scallop, sa * rz * depthScale * scallop]);
  }
  return pts;
}

function pamukkalePools(ctx, world) {
  const { water, fx } = world;
  const r = rng(6618);
  // 18 overlapping staggered crescent pools hugging the 18 terraced amphitheatre contours
  // [tierIndex (1..16), azimuthAngle (rad from PAMUKKALE_APEX), halfWidth (rx), halfDepth (rz)]
  const poolSpecs = [
    [1, 0.72, 16.5, 6.2],
    [2, 0.56, 17.5, 6.4], [2, 0.90, 17.0, 6.2],
    [3, 0.74, 19.5, 6.8],
    [4, 0.50, 18.0, 6.5], [4, 0.96, 18.5, 6.5],
    [5, 0.70, 21.0, 7.0],
    [6, 0.44, 18.5, 6.6], [6, 0.88, 20.5, 6.8],
    [7, 0.64, 22.0, 7.2],
    [8, 0.40, 18.5, 6.5], [8, 0.82, 21.5, 7.0], [8, 1.08, 16.5, 6.2],
    [10, 0.58, 22.5, 7.2], [10, 0.94, 20.0, 6.8],
    [12, 0.72, 23.0, 7.4],
    [14, 0.56, 21.0, 6.8], [15, 0.82, 20.5, 6.8],
  ];

  for (let i = 0; i < poolSpecs.length; i++) {
    const [tier, ang, rx, rz] = poolSpecs[i];
    // Target radius along this azimuth that lands squarely on the terrace shelf (frac ≈ 0.38)
    const targetU = (tier + 0.36) / 18;
    const baseRad = 44 + targetU * 298;
    const dirX = Math.cos(ang), dirZ = Math.sin(ang);
    // Estimate lobe offset at initial point and refine once so pool hugs the curved terrace step
    let px = PAMUKKALE_APEX.x + (dirX * baseRad) / 0.90;
    let pz = PAMUKKALE_APEX.z + (dirZ * baseRad) / 1.10;
    const st0 = pamukkaleStep(px, pz);
    const corrRad = baseRad + (targetU - st0.u) * 298;
    px = PAMUKKALE_APEX.x + (dirX * corrRad) / 0.90;
    pz = PAMUKKALE_APEX.z + (dirZ * corrRad) / 1.10;

    if (Math.abs(pz) > halfWidth(px) - 22) continue;

    // Sample terrain height cleanly so pool floor sits above terrain without floating
    const hC = ctx.h(px, pz);
    const hB = ctx.h(px - dirX * rz * 0.45, pz - dirZ * rz * 0.45);
    const yFloor = Math.max(hC + 0.14, Math.min(hB, hC + 0.65) + 0.10);
    const yWater = yFloor + 0.35; // cleanly 0.35 m above pool floor
    const yLip = yFloor + 0.50;   // 0.15 m above turquoise water surface
    const skirtBot = yFloor - 8.5; // anchored -8.5 m deep into slope -> ZERO overhang

    const segs = 22;
    const localPts = crescentContour(rx, rz, segs, i * 1.37);
    const yaw = Math.atan2(dirX, dirZ); // local +z points radially downhill along (dirX, dirZ)
    const cy = Math.cos(yaw), sy = Math.sin(yaw);

    const g = ctx.geo(px, pz), d = ctx.detail(px, pz);
    g.at(px, 0, pz, yaw, () => d.at(px, 0, pz, yaw, () => {
      // 1. Pale aqua-white calcite pool floor at yFloor
      g.style(TRAV_FLOOR);
      for (let k = 0; k < segs; k++) {
        const a = localPts[k], b = localPts[(k + 1) % segs];
        g.triangle([0, yFloor, 0], [b[0], yFloor, b[1]], [a[0], yFloor, a[1]]);
      }

      // 2. Curved scalloped white calcite rim lip & deep -8.5 m anchored outer travertine wall
      for (let k = 0; k < segs; k++) {
        const a = localPts[k], b = localPts[(k + 1) % segs];
        const aLipY = yLip + Math.sin(k * 1.7 + i) * 0.04;
        const bLipY = yLip + Math.sin((k + 1) * 1.7 + i) * 0.04;
        // Thicker rounded travertine rim along the sweeping downhill crescent lip (+z)
        const aW = a[1] > 0 ? 1.10 : 1.05;
        const bW = b[1] > 0 ? 1.10 : 1.05;
        const ao = [a[0] * aW, a[1] * aW];
        const bo = [b[0] * bW, b[1] * bW];
        const am = [a[0] * (aW + 0.05), a[1] * (aW + 0.05)];
        const bm = [b[0] * (bW + 0.05), b[1] * (bW + 0.05)];
        const ab = [a[0] * (aW + 0.14), a[1] * (aW + 0.14)];
        const bb = [b[0] * (bW + 0.14), b[1] * (bW + 0.14)];

        // Inner vertical lip facing water
        g.style(TRAV_LIP);
        g.quad([a[0], yFloor - 0.1, a[1]], [b[0], yFloor - 0.1, b[1]], [b[0], bLipY, b[1]], [a[0], aLipY, a[1]]);
        // Rounded top calcite rim crest
        g.quad([a[0], aLipY, a[1]], [b[0], bLipY, b[1]], [bo[0], bLipY - 0.05, bo[1]], [ao[0], aLipY - 0.05, ao[1]]);
        // Upper cascading travertine shoulder
        g.style(TRAV_WHITE);
        g.quad([ao[0], aLipY - 0.05, ao[1]], [bo[0], bLipY - 0.05, bo[1]], [bm[0], yFloor - 2.2, bm[1]], [am[0], yFloor - 2.2, am[1]]);
        // Deep flared white calcite wall plunging -8.5 m into hillside
        g.quad([am[0], yFloor - 2.2, am[1]], [bm[0], yFloor - 2.2, bm[1]], [bb[0], skirtBot, bb[1]], [ab[0], skirtBot, ab[1]]);

        // Sculpted calcite icicle / stalactite drip ribs along the curved downhill front face
        if (a[1] > -rz * 0.1) {
          const mx = (ao[0] + bo[0]) * 0.5, mz = (ao[1] + bo[1]) * 0.5;
          const dripH = r.range(1.6, 3.2);
          d.style(TRAV_LIP);
          d.cylinder(mx * 1.01, aLipY - dripH, mz * 1.01, 0.16, 0.44, dripH, 6, false);
        }
      }
    }));

    // 3. Vivid glowing sky-turquoise mineral water sitting cleanly 0.35 m above pool floor & 0.15 m below rim
    const worldWaterPts = localPts.map(([lx, lz]) => [
      px + (lx * 0.99) * cy + (lz * 0.99) * sy,
      pz - (lx * 0.99) * sy + (lz * 0.99) * cy,
    ]);
    water.pond(6, 'travertine', worldWaterPts, yWater);

    // 4. Warm geothermal steam wisps rising off mineral pools
    if (i % 2 === 0) {
      fx.add(6, 'steam', px, yWater + 0.55, pz, { radius: rx * 0.52, scale: 1.15, count: 8 });
    }
  }
}

// ---- 4. Süleymaniye / Blue Mosque-Grade Ottoman Imperial Mosque -------------
function pencilMinaret(g, d, x, y, z) {
  g.at(x, y, z, 0, () => d.at(x, y, z, 0, () => {
    // Tall octagonal stone base plinth + moulded cornice
    g.style(MOSQUE_STONE);
    g.cylinder(0, -1.2, 0, 2.85, 2.75, 10.2, 8, true);
    g.style(MOSQUE_MARBLE);
    g.cylinder(0, 9.0, 0, 2.95, 2.88, 0.55, 8, true);
    // Faceted Turkish-triangle transition collar from octagon to fluted shaft
    g.style(MOSQUE_STONE);
    g.lathe(0, 9.55, 0, [[2.65, 0], [2.15, 2.1], [1.62, 4.2]], 16, { smooth: false });

    // Slender fluted 16-sided limestone pencil shaft (y = 13.75 .. 48.0)
    const shaftY0 = 13.75, shaftH = 34.25;
    const rAt = (yy) => lerp(1.58, 1.16, clamp((yy - shaftY0) / shaftH, 0, 1));
    g.style(MOSQUE_STONE);
    g.lathe(0, 0, 0, [[1.58, shaftY0], [1.16, shaftY0 + shaftH]], 16, { smooth: false });
    // Subtle vertical carved stone flutes + dark band rings
    d.style(MOSQUE_SHADE);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      d.tube([
        [Math.cos(a) * 1.59, shaftY0 + 0.2, -Math.sin(a) * 1.59],
        [Math.cos(a) * 1.17, shaftY0 + shaftH - 0.2, -Math.sin(a) * 1.17],
      ], 0.042, 4, { caps: false });
    }
    for (const ry of [18.5, 28.8, 38.2]) {
      const rr = rAt(ry) + 0.04;
      d.style(ABLA_RED);
      d.cylinder(0, ry, 0, rr, rr, 0.24, 16, false);
    }

    // 3 ornate carved şerefe balconies with corbelled muqarnas brackets & stone balustrades
    for (const by of [24.2, 33.8, 43.0]) {
      const r = rAt(by);
      g.style(MOSQUE_MARBLE);
      // Stepped muqarnas corbel flare
      g.lathe(0, by - 1.35, 0, [
        [r, 0], [r + 0.28, 0.38], [r + 0.56, 0.72], [r + 0.92, 1.08], [r + 1.12, 1.35],
      ], 16, { smooth: false });
      g.cylinder(0, by, 0, r + 1.18, r + 1.18, 0.22, 16, true);
      // Carved stone balustrade parapet (posts + handrail + pierced lower rail)
      const pr = r + 1.06;
      d.style(MOSQUE_MARBLE);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU;
        d.cylinder(Math.cos(a) * pr, by + 0.22, -Math.sin(a) * pr, 0.055, 0.055, 1.02, 5, false);
        d.tube([[Math.cos(a) * pr, by + 1.24, -Math.sin(a) * pr], [Math.cos(b) * pr, by + 1.24, -Math.sin(b) * pr]], 0.075, 5, { caps: false });
        d.tube([[Math.cos(a) * pr, by + 0.68, -Math.sin(a) * pr], [Math.cos(b) * pr, by + 0.68, -Math.sin(b) * pr]], 0.04, 4, { caps: false });
      }
      // Small dark muezzin doorway opening onto balcony
      d.style(SHADOW);
      d.box(0, by + 0.24, r + 0.02, 0.58, 1.55, 0.16);
    }

    // Steep conical lead pencil spire & tall golden crescent finial
    g.style(LEAD_DOME);
    g.cylinder(0, 48.0, 0, 1.24, 0.08, 13.5, 14, true);
    ottomanFinial(g, 0, 61.2, 0, 3.8);
  }));
}

function ottomanMosque(ctx, world) {
  const { x, z } = MOSQUE;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z);

  // Clear vegetation & set collision blocks for sanctuary + courtyard
  ctx.clear(x - 20, z, 58, 38, 0);
  ctx.block(x, z, 26, 26, 0, y + 48);
  // Courtyard outer colonnade walls (leave courtyard interior open!)
  ctx.block(x - 62, z, 3, 24, 0, y + 10);
  ctx.block(x - 42, z - 22, 22, 3, 0, y + 10);
  ctx.block(x - 42, z + 22, 22, 3, 0, y + 10);
  ctx.cyl(x - 42, z, 4.5, y + 9); // Şadırvan fountain

  // Local frame: yaw = -PI/2 so local +z faces world -x (toward courtyard, Bazaar & town!)
  g.at(x, y, z, -Math.PI / 2, () => d.at(x, y, z, -Math.PI / 2, () => {
    // ---- Stepped marble & ashlar podium covering sanctuary + courtyard ----
    g.style(MOSQUE_STONE);
    g.rbox(0, -1.2, 0, 48.5, 2.4, 48.5, 0.16);
    g.rbox(0, -1.2, 42.0, 46.5, 2.0, 42.5, 0.14);
    // Cream marble courtyard pavement with geometric inlays
    g.style(MOSQUE_MARBLE);
    g.quad([-22.5, 0.82, 62.5], [22.5, 0.82, 62.5], [22.5, 0.82, 22.0], [-22.5, 0.82, 22.0]);
    d.style(MOSQUE_SHADE);
    for (const sx of [-16, -8, 8, 16]) d.box(sx, 0.83, 42, 0.25, 0.04, 38);
    for (const sz of [28, 36, 48, 56]) d.box(0, 0.83, sz, 40, 0.04, 0.25);

    const base = 1.2;
    const wallH = 19.6;

    // ---- Main Ornate Fenestrated Stone Sanctuary (44 m × 44 m) ----
    // Inner warm dark core behind windows so no gaps show
    g.style(MOSQUE_STONE);
    g.box(0, base, 0, 43.2, wallH, 43.2, 'y');

    // 4 Articulated Sanctuary Facades with 2 tiers of arched stained-glass windows & ablaq voussoirs
    for (let side = 0; side < 4; side++) {
      g.at(0, 0, 0, (side * Math.PI) / 2, () => d.at(0, 0, 0, (side * Math.PI) / 2, () => {
        const zf = 21.8;
        // 5 rhythmic bays across the 44 m facade
        const bayW = 8.4;
        for (let b = -2; b <= 2; b++) {
          const bx = b * bayW;
          const isPortal = side === 0 && b === 0;
          if (!isPortal) {
            // Lower tier tall arched stained-glass window with ablaq voussoirs
            archBay(g, {
              x0: bx - bayW * 0.5, x1: bx + bayW * 0.5, y0: base, y1: base + 9.2, z: zf,
              W: 3.6, base: base + 1.6, spring: base + 5.8, apex: base + 7.9,
              depth: 0.75, wall: MOSQUE_STONE, reveal: MOSQUE_SHADE,
              back: b % 2 === 0 ? STAINED : AMBER_GLASS, ablaq: true, trim: MOSQUE_TRIM, trimR: 0.08, n: 6,
            });
            // Upper gallery tier paired arched clerestory windows
            for (const subX of [-1.75, 1.75]) {
              archBay(d, {
                x0: bx + subX - 1.7, x1: bx + subX + 1.7, y0: base + 9.8, y1: base + 17.8, z: zf + 0.02,
                W: 2.1, base: base + 10.6, spring: base + 14.2, apex: base + 15.8,
                depth: 0.55, wall: MOSQUE_STONE, reveal: MOSQUE_SHADE,
                back: AMBER_GLASS, ablaq: false, trim: MOSQUE_TRIM, trimR: 0.06, n: 5,
              });
            }
          }
          // Vertical stepped stone buttress pilasters between bays
          if (b < 2) {
            g.style(MOSQUE_SHADE);
            g.box(bx + bayW * 0.5, base, zf + 0.35, 1.1, wallH, 0.95);
          }
        }
        // Horizontal carved marble stringcourses & top cornice
        g.style(MOSQUE_MARBLE);
        g.box(0, base + 9.3, zf + 0.22, 44.2, 0.45, 0.55);
        g.box(0, base + wallH - 0.3, zf + 0.35, 44.6, 0.75, 0.95);

        // Tympanum arched lunette wall rising above the central 3 bays beneath each semi-dome
        g.style(MOSQUE_STONE);
        g.box(0, base + wallH, 14.2, 18.5, 4.6, 1.4);
        for (let k = -2; k <= 2; k++) {
          d.style(AMBER_GLASS);
          d.quad([k * 3.1 - 0.9, base + wallH + 0.8, 14.95], [k * 3.1 + 0.9, base + wallH + 0.8, 14.95],
            [k * 3.1 + 0.9, base + wallH + 3.4, 14.95], [k * 3.1 - 0.9, base + wallH + 3.4, 14.95], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        }
      }));
    }

    // ---- Carved Marble Entrance Portal (Taç Kapı / Muqarnas Niche) on front (+z) ----
    const zp = 22.8;
    g.style(MOSQUE_MARBLE);
    g.rbox(0, base, zp - 0.6, 11.4, 16.5, 2.2, 0.14);
    archBay(g, {
      x0: -5.4, x1: 5.4, y0: base, y1: base + 15.2, z: zp + 0.55,
      W: 6.4, base: base + 0.15, spring: base + 8.8, apex: base + 12.8,
      depth: 2.1, wall: MOSQUE_MARBLE, reveal: MOSQUE_TRIM, back: SHADOW,
      ablaq: true, trim: GOLD, trimR: 0.10, n: 8,
    });
    // Tiered carved Muqarnas honeycomb corbels cascading inside upper portal vault
    d.style(MOSQUE_MARBLE);
    for (let row = 0; row < 4; row++) {
      const my = base + 8.6 + row * 0.92;
      const nCells = 7 - row;
      for (let c = 0; c < nCells; c++) {
        const u = (c - (nCells - 1) * 0.5) * 0.72;
        d.cylinder(u, my, zp - 1.15 + row * 0.28, 0.14, 0.34, 0.88, 6, true);
      }
    }
    // Warm golden sanctuary glow behind carved bronze-studded cedar portal doors
    d.style(WARM_GLOW);
    d.box(0, base + 0.4, zp - 1.52, 3.6, 5.4, 0.16);
    d.style(S(C.darkWood, M.WOOD));
    d.box(-1.6, base + 0.2, zp - 1.38, 0.85, 5.4, 0.18);
    d.box(1.6, base + 0.2, zp - 1.38, 0.85, 5.4, 0.18);
    // Grand marble portal steps
    g.style(MOSQUE_MARBLE);
    for (let s = 0; s < 4; s++) g.box(0, 0.8 + s * 0.18, zp + 1.2 + (3 - s) * 0.45, 9.6 + s * 0.4, 0.20, 0.55);

    // ---- Double-Tiered Side Gallery Arcades (Revak) with 12 Lead Gallery Domes ----
    for (const sx of [-1, 1]) {
      const gx = sx * 24.4;
      g.style(MOSQUE_STONE);
      g.box(gx, base, 0, 4.8, 0.6, 36.0);
      for (let k = 0; k < 6; k++) {
        const gz = -15 + k * 6.0;
        // Marble gallery piers & pointed arches
        g.style(MOSQUE_MARBLE);
        g.cylinder(gx + sx * 1.9, base + 0.6, gz - 3.0, 0.32, 0.28, 7.6, 8, false);
        g.box(gx + sx * 1.9, base + 8.2, gz - 3.0, 0.82, 0.45, 0.82);
        // Upper stone arcade entablature
        g.style(MOSQUE_STONE);
        g.box(gx, base + 8.65, gz, 4.6, 1.35, 6.0);
        // Rhythm of 6 small lead-covered gallery domes along each flank
        ottomanDome(g, gx, base + 10.0, gz, 2.25, 1.85, { seg: 14, ribs: 8, finialH: 0.95 });
      }
      g.style(MOSQUE_MARBLE);
      g.cylinder(gx + sx * 1.9, base + 0.6, 18.0, 0.32, 0.28, 7.6, 8, false);
    }

    // ---- Cascading Multi-Dome Roof Hierarchy ----
    const roofY = base + wallH;
    g.style(MOSQUE_SHADE);
    g.box(0, roofY - 0.2, 0, 43.8, 0.5, 43.8);

    // 1. Massive Central Ribbed Lead Dome (r = 16.0 m) on Windowed Cylindrical Drum (24 Clerestory Windows!)
    const drumY = roofY;
    const drumH = 6.2;
    const drumR = 16.2;
    g.style(MOSQUE_STONE);
    g.cylinder(0, drumY, 0, drumR + 0.55, drumR + 0.25, 1.1, 24, true);
    g.cylinder(0, drumY + 1.1, 0, drumR, drumR - 0.15, drumH - 1.1, 24, true);
    // Top drum cornice ring
    g.style(MOSQUE_MARBLE);
    g.cylinder(0, drumY + drumH - 0.35, 0, drumR + 0.35, drumR + 0.1, 0.65, 24, true);
    // 24 Arched Clerestory Windows & Carved Buttress Ribs encircling the central drum!
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      d.at(0, drumY, 0, a, () => {
        // Buttress pier fin between clerestory windows
        d.style(MOSQUE_STONE);
        d.box(0, 0.4, drumR + 0.42, 0.72, drumH - 0.5, 1.15);
        // Recessed arched glowing clerestory window centered between ribs
        d.at(0, 0, 0, Math.PI / 24, () => {
          archBay(d, {
            x0: -1.15, x1: 1.15, y0: 1.1, y1: drumH - 0.45, z: drumR + 0.08,
            W: 1.55, base: 1.45, spring: 3.85, apex: 5.05,
            depth: 0.48, wall: MOSQUE_STONE, reveal: MOSQUE_SHADE,
            back: i % 2 === 0 ? AMBER_GLASS : WARM_GLOW, trim: MOSQUE_TRIM, trimR: 0.05, n: 5,
          });
        });
      });
    }
    // Central massive ribbed lead dome + gilded crescent alem
    ottomanDome(g, 0, drumY + drumH + 0.15, 0, 16.0, 13.6, { seg: 32, ribs: 24, finialH: 5.6 });

    // 2. Four Sweeping Half-Domes buttressing the central dome on all 4 cardinal axes
    for (let side = 0; side < 4; side++) {
      const syaw = (side * Math.PI) / 2;
      g.at(0, 0, 0, syaw, () => d.at(0, 0, 0, syaw, () => {
        // Windowed semi-cylindrical drum under each half-dome
        g.style(MOSQUE_STONE);
        g.cylinder(0, roofY, 14.4, 10.1, 9.9, 3.8, 18, true);
        d.at(0, roofY, 14.4, 0, () => {
          for (let k = -3; k <= 3; k++) {
            const wa = k * 0.34;
            d.at(0, 0, 0, wa, () => {
              d.style(AMBER_GLASS);
              d.box(0, 1.0, 10.02, 1.15, 2.0, 0.16);
              d.style(MOSQUE_TRIM);
              d.box(0.85, 0.4, 10.15, 0.42, 3.2, 0.36);
            });
          }
        });
        ottomanDome(g, 0, roofY + 3.8, 14.4, 9.8, 8.2, { seg: 20, ribs: 12, finialH: 2.6 });
      }));
    }

    // 3. Four Corner Smaller Domes on octagonal windowed drums + 4 Weight-Tower Turrets (Ağırlık Kulesi)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.style(MOSQUE_STONE);
      g.cylinder(sx * 15.6, roofY, sz * 15.6, 5.6, 5.4, 3.2, 8, true);
      ottomanDome(g, sx * 15.6, roofY + 3.2, sz * 15.6, 5.3, 4.4, { seg: 16, ribs: 10, finialH: 1.8 });
      // Signature Süleymaniye octagonal weight-tower turret at dome pendentive corner
      g.style(MOSQUE_MARBLE);
      g.cylinder(sx * 11.8, roofY + 0.5, sz * 11.8, 2.1, 1.95, 7.6, 8, true);
      ottomanDome(g, sx * 11.8, roofY + 8.1, sz * 11.8, 2.0, 2.2, { seg: 12, ribs: 8, finialH: 1.4 });
    }

    // ---- Arcaded Marble Courtyard (Avlu) with 18 Lead Portico Domes ----
    // 5 bays across front portico (z = 26), 5 across outer wall (z = 59), 4 along each side wing (x = ±19) = 18 domes!
    const buildPorticoBay = (bx, bz, yaw, span = 7.4) => {
      g.at(bx, 0.8, bz, yaw, () => d.at(bx, 0.8, bz, yaw, () => {
        // Marble columns with flared muqarnas capitals
        g.style(MOSQUE_MARBLE);
        for (const s of [-1, 1]) {
          g.box(s * span * 0.5, 0, 0, 0.85, 0.45, 0.85);
          g.cylinder(s * span * 0.5, 0.45, 0, 0.34, 0.30, 4.5, 10, false);
          g.lathe(s * span * 0.5, 4.95, 0, [[0.30, 0], [0.56, 0.45], [0.62, 0.65]], 8, { smooth: false });
        }
        // Pointed ablaq marble arch above columns
        archBay(g, {
          x0: -span * 0.5, x1: span * 0.5, y0: 5.4, y1: 8.1, z: 0.32,
          W: span - 1.1, base: 5.4, spring: 5.65, apex: 7.55,
          depth: 0.64, wall: MOSQUE_MARBLE, reveal: MOSQUE_TRIM, back: null, ablaq: true, n: 6,
        });
        g.style(MOSQUE_STONE);
        g.box(0, 8.1, -2.8, span + 0.1, 0.7, 6.2);
        // Small lead dome topping every portico bay
        ottomanDome(g, 0, 8.8, -2.8, 2.75, 2.25, { seg: 14, ribs: 8, finialH: 1.1 });
      }));
    };

    // 5 front portico domes facing courtyard (z = 27.6)
    for (let i = -2; i <= 2; i++) buildPorticoBay(i * 7.4, 27.6, 0, 7.4);
    // 5 outer courtyard wall bays (z = 57.4, facing inward toward -z)
    for (let i = -2; i <= 2; i++) {
      buildPorticoBay(i * 7.4, 57.4, Math.PI, 7.4);
      // Outer stone courtyard enclosure wall behind colonnade (leave central bay open for grand entrance gate!)
      if (i !== 0) {
        g.style(MOSQUE_STONE);
        g.box(i * 7.4, 0.8, 62.6, 7.5, 8.2, 1.1);
        d.at(i * 7.4, 0.8, 63.2, 0, () => {
          archBay(d, {
            x0: -3.2, x1: 3.2, y0: 1.0, y1: 6.2, z: 0.05,
            W: 2.6, base: 1.4, spring: 3.8, apex: 5.2,
            depth: 0.5, wall: MOSQUE_STONE, back: SHADOW, ablaq: true, n: 5,
          });
        });
      }
    }
    // 4 side wing bays along left & right sides (x = ±18.5)
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const bz = 32.0 + k * 7.1;
        buildPorticoBay(sx * 18.5, bz, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 7.1);
        // Solid outer courtyard stone wall with recessed arched windows
        g.style(MOSQUE_STONE);
        g.box(sx * 22.8, 0.8, bz, 1.1, 8.2, 7.2);
      }
    }
    // Grand Outer Courtyard Entry Gate Portal (facing Bazaar at z = 63.0)
    g.style(MOSQUE_MARBLE);
    g.rbox(0, 0.8, 62.4, 9.2, 12.2, 2.2, 0.14);
    archBay(g, {
      x0: -4.4, x1: 4.4, y0: 0.8, y1: 11.8, z: 63.55,
      W: 5.0, base: 0.8, spring: 6.2, apex: 9.2,
      depth: 2.3, wall: MOSQUE_MARBLE, reveal: MOSQUE_TRIM, back: null, ablaq: true, trim: GOLD, trimR: 0.08, n: 7,
    });
    ottomanDome(g, 0, 13.0, 62.4, 3.1, 2.4, { seg: 14, ribs: 8, finialH: 1.4 });

    // ---- Octagonal Domed Marble Ablution Fountain (Şadırvan) at Courtyard Center (z = 42.5) ----
    const fz = 42.5;
    g.at(0, 0.82, fz, 0, () => d.at(0, 0.82, fz, 0, () => {
      // Octagonal carved marble plinth & water basin
      g.style(MOSQUE_MARBLE);
      g.cylinder(0, 0, 0, 4.8, 4.6, 0.45, 8, true);
      g.cylinder(0, 0.45, 0, 3.1, 3.1, 1.25, 8, true);
      // Central marble tiered fountain spout
      g.lathe(0, 1.65, 0, [[0.55, 0], [0.35, 0.6], [0.95, 1.05], [0.22, 1.3], [0.16, 1.85]], 10);
      // 8 brass taps + low stone ablution stools around the octagon
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const ca = Math.cos(a), sa = -Math.sin(a);
        // Slender marble column supporting canopy
        g.style(MOSQUE_MARBLE);
        g.cylinder(ca * 4.15, 0.45, sa * 4.15, 0.18, 0.16, 3.85, 8, false);
        // Low stone seat stool + brass faucet
        d.style(MOSQUE_SHADE);
        d.cylinder(ca * 3.7, 0.45, sa * 3.7, 0.24, 0.22, 0.48, 6, true);
        d.style(GOLD);
        d.cylinder(ca * 3.12, 1.02, sa * 3.12, 0.05, 0.04, 0.22, 6, true);
      }
      // Overhanging carved eaves & octagonal ribbed lead cupola
      g.style(S(C.darkWood, M.WOOD));
      g.lathe(0, 4.3, 0, [[5.65, -0.35], [5.70, 0], [4.25, 0.72]], 8, { smooth: false });
      g.style(MOSQUE_MARBLE);
      g.cylinder(0, 4.65, 0, 4.2, 4.0, 0.85, 8, true);
      ottomanDome(g, 0, 5.5, 0, 3.9, 2.85, { seg: 16, ribs: 8, finialH: 1.8 });
    }));

    // ---- 4 Slender Fluted Pencil Minarets at the 4 Sanctuary Corners ----
    for (const sx of [-24.5, 24.5]) for (const sz of [-24.5, 24.5]) {
      pencilMinaret(g, d, sx, 0, sz);
      ctx.cyl(x - sz, z + sx, 3.2, y + 65);
    }
  }));

  // Turquoise mineral water basin inside the Şadırvan fountain (world x = x - 42.5, z = z)
  const fxW = x - 42.5, fzW = z;
  const fPts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    fPts.push([fxW + Math.cos(a) * 2.8, fzW + Math.sin(a) * 2.8]);
  }
  world.water.pond(6, 'pool', fPts, y + 2.48);

  // Warm golden evening illumination across dome drum, portal & courtyard Şadırvan
  ctx.lamp(x, y + 27, z, [1.0, 0.70, 0.30], 46, 0.92);
  ctx.lamp(x - 24, y + 6, z, [1.0, 0.68, 0.28], 22, 0.88);
  ctx.lamp(x - 42.5, y + 5, z, [1.0, 0.72, 0.34], 24, 0.82);
}

// ---- 5. Anatolian Cappadocian Stone Town & Covered Grand Bazaar -------------
const STONE_COLS = [
  [0.72, 0.59, 0.44], [0.78, 0.67, 0.52], [0.66, 0.51, 0.37],
  [0.75, 0.62, 0.47], [0.69, 0.54, 0.40],
];
const PLASTER_COLS = [
  [0.84, 0.78, 0.66], [0.80, 0.71, 0.56], [0.76, 0.60, 0.44], [0.86, 0.82, 0.74],
];

// Variant A: Cappadocian Arched Konak Mansion with Kilim Carpet Viewing Terrace
function konakMansion(ctx, x, z, yaw, w, d, r, signRect = null) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), det = ctx.detail(x, z), mic = ctx.micro(x, z);
  const h1 = 3.6, h2 = 3.5, H = h1 + h2;
  const stone = S(r.pick(STONE_COLS), M.ASHLAR, 0.35);
  const trim = S([0.84, 0.78, 0.66], M.ASHLAR, 0.28);
  ctx.block(x, z, w * 0.52, d * 0.52, yaw, y + H + 1.2);

  g.at(x, y - 0.8, z, yaw, () => det.at(x, y - 0.8, z, yaw, () => mic.at(x, y - 0.8, z, yaw, () => {
    const base = 0.8;
    // Solid carved honey-stone lower & upper core
    g.style(stone);
    g.box(0, 0, 0, w, base + h1, d, 'y');
    g.box(0, base + h1, -d * 0.14, w, h2, d * 0.72, 'y');

    // Moulded stone stringcourse & corner quoins
    g.style(trim);
    g.box(0, base + h1 - 0.12, 0, w + 0.24, 0.24, d + 0.24);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.box(sx * (w * 0.5 - 0.15), base, sz * (d * 0.5 - 0.15), 0.46, h1, 0.46);
    }

    // Ground floor recessed arched stone doorway & arched ground bays
    const zf = d * 0.5;
    archBay(g, {
      x0: -w * 0.46, x1: -w * 0.04, y0: base, y1: base + h1 - 0.2, z: zf + 0.04,
      W: Math.min(2.2, w * 0.32), base: base + 0.05, spring: base + 1.9, apex: base + 2.8,
      depth: 0.55, wall: stone, reveal: TUFF_DARK, back: SHADOW, trim, trimR: 0.06, n: 5,
    });
    det.style(S(C.darkWood, M.WOOD));
    det.box(-w * 0.25, base + 0.05, zf - 0.44, 1.35, 2.35, 0.10);

    // Ground floor arched shop/living window on right
    windowAt(det, w * 0.24, base + 1.85, zf + 0.02, 1.25, 1.45, { frame: C.darkWood, lit: r.chance(0.55) ? 0.65 : 0 });

    // Exterior stone staircase climbing along the right flank to upper loggia
    det.style(stone);
    const nSt = 9;
    for (let s = 0; s < nSt; s++) {
      det.box(w * 0.5 + 0.55, base + s * (h1 / nSt) - 0.2, -d * 0.25 + s * (d * 0.75 / nSt), 1.15, (h1 / nSt) + 0.35, 0.65);
    }
    det.box(w * 0.5 + 1.05, base + 0.2, d * 0.12, 0.18, h1 + 0.7, d * 0.76);

    // Upper floor 3-bay pointed/rounded stone arcade loggia!
    const nArch = 3;
    const bayW = w / nArch;
    const logZ = d * 0.5;
    g.style(trim);
    g.box(0, base + h1, logZ - d * 0.14, w, 0.22, d * 0.28);
    for (let i = 0; i < nArch; i++) {
      const ax = (i - 1) * bayW;
      archBay(g, {
        x0: ax - bayW * 0.5, x1: ax + bayW * 0.5, y0: base + h1 + 0.85, y1: base + H, z: logZ + 0.02,
        W: bayW - 0.75, base: base + h1 + 0.85, spring: base + h1 + 2.1, apex: base + H - 0.35,
        depth: 0.38, wall: stone, reveal: trim, back: null, trim, trimR: 0.055, n: 5,
      });
      // Carved stone balcony parapet below each arch
      det.style(trim);
      det.box(ax, base + h1 + 0.12, logZ - 0.04, bayW - 0.1, 0.78, 0.24);
      // Warm lit windows inside the recessed loggia back wall
      windowAt(det, ax, base + h1 + 1.75, d * 0.22 + 0.02, 1.15, 1.45, { frame: C.darkWood, lit: r.chance(0.65) ? 0.75 : 0.1 });
    }
    // Side & back windows
    for (const [syaw, off] of [[Math.PI, d * 0.5], [-Math.PI / 2, w * 0.5]]) {
      det.at(0, 0, 0, syaw, () => {
        windowAt(det, -2.0, base + h1 + 1.7, off, 1.0, 1.25, { frame: C.darkWood, lit: r.chance(0.4) ? 0.55 : 0 });
        windowAt(det, 2.0, base + h1 + 1.7, off, 1.0, 1.25, { frame: C.darkWood, lit: r.chance(0.4) ? 0.55 : 0 });
      });
    }

    // Rooftop flat terrace with parapet & Turkish Kilim Carpet Viewing Lounge!
    flatRoof(g, w, d, base + H, trim, { parapet: 0.88, trim });
    const ry = base + H + 0.06;
    // 3 colorful patterned Turkish kilim carpets spread on terrace & draped over front parapet!
    const kc1 = r.pick(KILIM_COLS), kc2 = r.pick(KILIM_COLS), kc3 = r.pick(KILIM_COLS);
    det.style(S(kc1, M.CARPET));
    det.box(-w * 0.16, ry, 0.3, w * 0.44, 0.06, d * 0.46);
    det.style(S(kc2, M.CARPET));
    det.box(w * 0.22, ry + 0.01, -0.4, w * 0.32, 0.06, d * 0.42);
    // Draped kilim hanging over the front terrace stone parapet
    det.style(S(kc3, M.CARPET));
    det.box(0, ry + 0.86, d * 0.5 - 0.08, 2.1, 0.08, 0.42);
    det.card([-1.05, ry - 0.75, d * 0.5 + 0.14], [1.05, ry - 0.75, d * 0.5 + 0.14], [1.05, ry + 0.90, d * 0.5 + 0.12], [-1.05, ry + 0.90, d * 0.5 + 0.12]);

    // Cushioned floor divan bolsters & low hammered brass tea table on the carpet terrace
    mic.style(S(r.pick(KILIM_COLS), M.FABRIC));
    mic.rbox(-w * 0.16, ry + 0.06, -d * 0.22, 2.4, 0.36, 0.75, 0.08);
    mic.rbox(-w * 0.36, ry + 0.06, 0.45, 0.75, 0.36, 1.8, 0.08);
    mic.style(S(r.pick(KILIM_COLS), M.FABRIC));
    mic.sphere(-w * 0.26, ry + 0.48, -d * 0.22, 0.28, 0.22, 0.28, 7, 5);
    mic.sphere(-w * 0.04, ry + 0.48, -d * 0.22, 0.28, 0.22, 0.28, 7, 5);
    // Low hammered brass tray table & tiny lantern
    mic.style(GOLD);
    mic.cylinder(-w * 0.14, ry + 0.34, 0.55, 0.52, 0.52, 0.05, 12, true);
    mic.style(S(C.darkWood, M.WOOD));
    mic.cylinder(-w * 0.14, ry + 0.04, 0.55, 0.26, 0.22, 0.30, 8, false);
    lanternPaper(mic, w * 0.25, ry + 0.1, d * 0.24, { color: [1.0, 0.62, 0.16], r: 0.14, h: 0.34, glow: 0.85 });

    if (signRect) signBoard(det, signRect, 0, base + h1 - 0.15, zf + 0.16, 3.4, 0.72);
  })));
}

// Variant B: Domed Ottoman Bazaar Hall & Hammam Bathhouse
function hammamHall(ctx, x, z, yaw, w, d, r, signRect = null) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), det = ctx.detail(x, z);
  const h = r.range(5.4, 6.8);
  const stone = S(r.pick(STONE_COLS), M.ASHLAR, 0.36);
  ctx.block(x, z, w * 0.52, d * 0.52, yaw, y + h + 3.5);

  g.at(x, y - 0.8, z, yaw, () => det.at(x, y - 0.8, z, yaw, () => {
    const base = 0.8;
    // Thick vaulted stone walls with horizontal red-brick courses
    g.style(stone);
    g.box(0, 0, 0, w, base + h, d, 'y');
    g.style(ABLA_RED);
    for (const ry of [base + 1.8, base + 3.6, base + h - 0.6]) {
      g.box(0, ry, 0, w + 0.08, 0.26, d + 0.08, 'yY');
    }
    flatRoof(g, w, d, base + h, MOSQUE_TRIM, { parapet: 0.55 });

    // Grand recessed ablaq arched entrance portal on +z
    archBay(g, {
      x0: -2.8, x1: 2.8, y0: base, y1: base + h - 0.3, z: d * 0.5 + 0.05,
      W: 2.8, base: base + 0.05, spring: base + 2.6, apex: base + 4.1,
      depth: 0.85, wall: stone, reveal: MOSQUE_SHADE, back: SHADOW, ablaq: true, trim: MOSQUE_TRIM, trimR: 0.07, n: 6,
    });
    det.style(S(C.darkWood, M.WOOD));
    det.box(0, base + 0.05, d * 0.5 - 0.72, 2.0, 2.9, 0.14);

    // Cluster of lead domes & pierced skylight cupolas (fil gözü) across the roof!
    const nx = w > 14 ? 3 : 2;
    const nz = d > 11 ? 2 : 1;
    const domeR = Math.min((w - 1.8) / (nx * 2.15), (d - 1.6) / (nz * 2.15), 2.85);
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const dx = (ix - (nx - 1) * 0.5) * (w * 0.82 / nx);
        const dz = (iz - (nz - 1) * 0.5) * (d * 0.78 / nz);
        const isMain = ix === Math.floor(nx / 2) && iz === 0;
        const dr = isMain ? domeR * 1.15 : domeR * 0.88;
        g.style(MOSQUE_STONE);
        g.cylinder(dx, base + h, dz, dr * 1.05, dr * 1.02, 0.75, 12, true);
        ottomanDome(g, dx, base + h + 0.75, dz, dr, dr * 0.86, { seg: 14, ribs: 8, finialH: isMain ? 1.1 : 0.65 });
        // Tiny glowing glass oculus skylight nubs (fil gözü) studded into the bathhouse dome
        det.style(AMBER_GLASS);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU;
          det.sphere(dx + Math.cos(a) * dr * 0.62, base + h + 0.75 + dr * 0.60, dz - Math.sin(a) * dr * 0.62, 0.14, 0.10, 0.14, 6, 4);
        }
      }
    }
    if (signRect) signBoard(det, signRect, 0, base + h - 0.55, d * 0.5 + 0.18, 3.6, 0.76);
  }));
}

// Variant C: Timber-Bay Anatolian Townhouse (Cumba) with Terracotta Hipped Roof
function cumbaHouse(ctx, x, z, yaw, w, d, r) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), det = ctx.detail(x, z);
  const h1 = 3.2, h2 = 3.4, H = h1 + h2;
  const stone = S(r.pick(STONE_COLS), M.ASHLAR, 0.36);
  const plaster = S(r.pick(PLASTER_COLS), M.PLASTER);
  const timber = S(C.darkWood, M.WOOD);
  const roofStyle = S(r.pick([[0.46, 0.15, 0.06], [0.52, 0.18, 0.07], [0.40, 0.12, 0.05]]), M.ROOF_TILE);
  ctx.block(x, z, w * 0.52, d * 0.56, yaw, y + H + 2.4);

  g.at(x, y - 0.8, z, yaw, () => det.at(x, y - 0.8, z, yaw, () => {
    const base = 0.8;
    // Lower stone masonry storey
    g.style(stone);
    g.box(0, 0, 0, w, base + h1, d, 'y');
    det.at(0, base, 0, 0, () => doorAt(det, -w * 0.24, d * 0.5, 1.15, 2.25, { color: C.darkWood, frame: C.wood }));
    windowAt(det, w * 0.22, base + 1.65, d * 0.5, 0.95, 1.15, { frame: C.darkWood, shutter: C.wood });

    // Upper timber-framed plaster storey
    g.style(plaster);
    g.box(0, base + h1, 0, w + 0.15, h2, d + 0.15, 'yY');

    // Projecting wooden bay window (Cumba) cantilevered +0.95 m forward on angled timber brackets!
    const cw = w * 0.66, cd = 0.98, cy = base + h1;
    g.style(plaster);
    g.box(0, cy, d * 0.5 + cd * 0.5, cw, h2, cd);
    // Dark timber framing posts, sills & diagonal corbel brackets under the Cumba
    det.style(timber);
    det.box(0, cy - 0.08, d * 0.5 + cd * 0.5, cw + 0.14, 0.16, cd + 0.14);
    det.box(0, cy + h2 - 0.14, d * 0.5 + cd * 0.5, cw + 0.16, 0.16, cd + 0.16);
    for (let k = -2; k <= 2; k++) {
      const bx = (k / 2) * (cw * 0.44);
      // Curved/angled timber corbel strut supporting the projecting bay
      det.tube([[bx, cy - 0.92, d * 0.5 + 0.02], [bx, cy - 0.46, d * 0.5 + cd * 0.48], [bx, cy - 0.04, d * 0.5 + cd * 0.92]], 0.075, 5);
      // Half-timber vertical battens on the cumba facade
      det.box(bx, cy, d * 0.5 + cd + 0.03, 0.12, h2, 0.08);
    }
    // Warm glowing Ottoman lattice windows (kafes) across front & sides of the Cumba
    const litVal = r.chance(0.68) ? r.range(0.45, 0.82) : 0;
    for (const wx of [-cw * 0.28, 0, cw * 0.28]) {
      windowAt(det, wx, cy + h2 * 0.54, d * 0.5 + cd + 0.01, 0.82, 1.38, { frame: C.darkWood, lit: litVal });
    }
    for (const sx of [-1, 1]) {
      det.at(sx * cw * 0.5, 0, d * 0.5 + cd * 0.5, sx * Math.PI * 0.5, () => {
        windowAt(det, 0, cy + h2 * 0.54, 0.02, 0.65, 1.25, { frame: C.darkWood, lit: litVal });
      });
    }
    // Windows on side & back walls
    for (const [syaw, off] of [[Math.PI, d * 0.5 + 0.08], [Math.PI / 2, w * 0.5 + 0.08], [-Math.PI / 2, w * 0.5 + 0.08]]) {
      det.at(0, 0, 0, syaw, () => {
        windowAt(det, -1.7, cy + h2 * 0.54, off, 0.9, 1.25, { frame: C.darkWood, lit: r.chance(0.4) ? 0.5 : 0 });
        windowAt(det, 1.7, cy + h2 * 0.54, off, 0.9, 1.25, { frame: C.darkWood, lit: r.chance(0.4) ? 0.5 : 0 });
      });
    }

    // Overhanging terracotta tiled hipped roof covering main block + cumba
    hipRoof(g, w + 0.2, d + cd * 0.85, base + H, r.range(2.0, 2.7), 0.72, roofStyle, { soffit: C.darkWood });
  }));
}

// Variant D: Bustling Covered Grand Bazaar Market Street & Outdoor Çay Bahçesi Tea Garden
function grandBazaarAndTeaGarden(ctx, r) {
  const atlas = ctx.world.atlas || {};
  const y = 24.0;

  // ---- 1. East-West Covered Grand Bazaar Market Alley (z = -18, x = 880..1152) ----
  const bz = -18;
  const alleyW = 9.2; // clear shaded pedestrian width
  const canopyH = 5.4;
  const shadeCols = [
    [0.68, 0.08, 0.06], [0.80, 0.50, 0.08], [0.08, 0.28, 0.54],
    [0.82, 0.74, 0.58], [0.54, 0.10, 0.22], [0.10, 0.44, 0.36],
  ];

  // Arched Stone Bazaar Entry Gateways at both ends + mid-crossing
  for (const [gx, signKey] of [[880, 'trBazaar'], [1152, 'trGoreme'], [995, 'trCarpets']]) {
    const g = ctx.geo(gx, bz), det = ctx.detail(gx, bz);
    const yaw = gx === 995 ? 0 : Math.PI / 2;
    g.at(gx, y, bz, yaw, () => det.at(gx, y, bz, yaw, () => {
      archBay(g, {
        x0: -alleyW * 0.58, x1: alleyW * 0.58, y0: 0, y1: 7.4, z: 0.7,
        W: alleyW * 0.74, base: 0, spring: 3.6, apex: 5.8,
        depth: 1.4, wall: MOSQUE_STONE, reveal: MOSQUE_SHADE, back: null, ablaq: true, trim: MOSQUE_MARBLE, trimR: 0.08, n: 6,
      });
      g.style(MOSQUE_MARBLE);
      g.box(0, 7.4, 0, alleyW * 1.18, 0.45, 1.85);
      if (atlas[signKey]) {
        signBoard(det, atlas[signKey], 0, 6.45, 0.85, 4.4, 0.92, { emissive: 0.12 });
      }
    }));
  }

  // Continuous arched wood-and-striped-fabric canopy + glowing brass mosaic lantern strings
  const nBays = 24;
  const xStart = 886, bayLen = 11.0;
  for (let i = 0; i < nBays; i++) {
    const bx = xStart + i * bayLen;
    if (Math.abs(bx - 995) < 6) continue; // open crossing toward Mosque Courtyard
    const d = ctx.detail(bx, bz), m = ctx.micro(bx, bz);
    const col = shadeCols[i % shadeCols.length];
    d.at(bx, y, bz, 0, () => m.at(bx, y, bz, 0, () => {
      // Stone & dark timber arcade posts flanking the alley
      d.style(S(C.darkWood, M.WOOD));
      for (const s of [-1, 1]) d.box(-bayLen * 0.5, 0, s * alleyW * 0.5, 0.28, canopyH, 0.28);
      // Curved timber arch rib spanning across the alley
      const rib = [];
      for (let k = 0; k <= 8; k++) {
        const u = (k / 8) * 2 - 1;
        rib.push([-bayLen * 0.5, canopyH + (1 - u * u) * 1.65, u * alleyW * 0.5]);
      }
      d.tube(rib, 0.11, 5);
      // Billowing striped fabric canopy panels draped between ribs
      d.style(S(col, M.STRIPES, 0.45, 0, 0.08));
      for (let k = 0; k < 6; k++) {
        const u0 = (k / 6) * 2 - 1, u1 = ((k + 1) / 6) * 2 - 1;
        const y0 = canopyH + (1 - u0 * u0) * 1.60, y1 = canopyH + (1 - u1 * u1) * 1.60;
        const z0 = u0 * alleyW * 0.48, z1 = u1 * alleyW * 0.48;
        d.card([-bayLen * 0.5, y0, z0], [bayLen * 0.5, y0, z0], [bayLen * 0.5, y1, z1], [-bayLen * 0.5, y1, z1]);
      }
      // Hanging cluster of glowing warm-amber Turkish brass mosaic lanterns!
      const lx = 0, ly = canopyH + 0.55;
      m.style(GOLD);
      m.tube([[lx, canopyH + 1.5, 0], [lx, ly, 0]], 0.015, 4);
      for (const [ox, oy, oz, colL] of [
        [0, 0, 0, [1.0, 0.62, 0.14]],
        [-0.45, -0.35, 0.35, [0.95, 0.32, 0.10]],
        [0.45, -0.32, -0.35, [0.20, 0.72, 0.85]],
        [0.0, -0.58, 0.45, [1.0, 0.78, 0.22]],
      ]) {
        lanternPaper(m, lx + ox, ly + oy - 0.38, oz, { color: colL, r: 0.16, h: 0.38, glow: 1.15 });
      }
    }));

    // Warm bazaar amber pool light every 3 bays
    if (i % 3 === 1) ctx.lamp(bx, y + 4.8, bz, [1.0, 0.62, 0.20], 18, 0.82);

    // Richly stocked stalls lining both sides of the covered Bazaar alley!
    for (const side of [-1, 1]) {
      const sx = bx + r.range(-0.6, 0.6);
      const sz = bz + side * (alleyW * 0.5 - 1.35);
      const syaw = side > 0 ? Math.PI : 0; // face inward toward the alley center
      const goods = (i + (side > 0 ? 2 : 0)) % 4 === 0 ? 'brass'
        : (i + (side > 0 ? 2 : 0)) % 4 === 1 ? 'spice'
          : (i + (side > 0 ? 2 : 0)) % 4 === 2 ? 'cloth' : 'pots';
      stall(ctx, sx, sz, syaw, { goods, w: 3.6, y, cloth: r.pick(KILIM_COLS) });

      // Extra hanging Turkish kilim carpets & stacked spice bowls for unmistakably Turkish market richness
      if (goods === 'cloth') {
        const m2 = ctx.micro(sx, sz);
        m2.at(sx, y, sz, syaw, () => {
          for (let k = -1; k <= 1; k++) {
            m2.style(S(r.pick(KILIM_COLS), M.CARPET));
            m2.card([k * 1.1 - 0.45, 0.4, -0.82], [k * 1.1 + 0.45, 0.4, -0.82], [k * 1.1 + 0.45, 2.55, -0.82], [k * 1.1 - 0.45, 2.55, -0.82]);
          }
        });
      } else if (goods === 'spice') {
        const m2 = ctx.micro(sx, sz);
        m2.at(sx, y, sz, syaw, () => {
          for (let k = 0; k < 4; k++) {
            m2.at(-1.2 + k * 0.8, 0, 1.15, 0, () => spiceCone(m2, SPICE_COLS[(i + k) % SPICE_COLS.length], 0.24, 0.46));
          }
          m2.at(-1.45, 0, 1.55, 0, () => sack(m2, 0.95, [0.46, 0.34, 0.20], SPICE_COLS[i % SPICE_COLS.length]));
          m2.at(1.45, 0, 1.55, 0, () => sack(m2, 0.90, [0.44, 0.32, 0.18], SPICE_COLS[(i + 2) % SPICE_COLS.length]));
        });
      }
    }
  }

  // ---- 2. North-South Bazaar Connector linking Valley Road to Mosque Courtyard (x = 995, z = -44..14) ----
  for (let k = 0; k < 5; k++) {
    const cz = -38 + k * 11.0;
    if (Math.abs(cz - bz) < 6) continue;
    const d = ctx.detail(995, cz);
    d.at(995, y, cz, Math.PI / 2, () => {
      d.style(S(C.darkWood, M.WOOD));
      for (const s of [-1, 1]) d.box(0, 0, s * 4.4, 0.26, 5.1, 0.26);
      d.style(S(shadeCols[(k + 2) % shadeCols.length], M.STRIPES, 0.4, 0, 0.08));
      d.card([-5.2, 5.2, -4.3], [5.2, 5.2, -4.3], [5.2, 5.8, 0], [-5.2, 5.8, 0]);
      d.card([-5.2, 5.8, 0], [5.2, 5.8, 0], [5.2, 5.2, 4.3], [-5.2, 5.2, 4.3]);
      lanternPaper(d, 0, 4.4, 0, { color: [1.0, 0.66, 0.18], r: 0.18, h: 0.42, glow: 1.05 });
    });
    for (const sx of [-3.3, 3.3]) {
      stall(ctx, 995 + sx, cz, sx > 0 ? -Math.PI / 2 : Math.PI / 2, {
        goods: k % 2 === 0 ? 'brass' : 'spice', w: 3.4, y, cloth: r.pick(KILIM_COLS),
      });
    }
  }

  // ---- 3. Outdoor Çay Bahçesi (Turkish Tea Garden) beside Mosque Courtyard (x = 970..1000, z = 18..52) ----
  const tgx = 984, tgz = 35;
  const tg = ctx.geo(tgx, tgz), td = ctx.detail(tgx, tgz), tm = ctx.micro(tgx, tgz);
  // Stone Çay Ocağı tea-brewing kiosk with copper samovar & trTea signboard
  tg.at(972, y, 35, Math.PI / 2, () => td.at(972, y, 35, Math.PI / 2, () => tm.at(972, y, 35, Math.PI / 2, () => {
    walls(tg, 6.2, 3.6, 4.4, MOSQUE_STONE);
    hipRoof(tg, 6.4, 4.6, 3.6, 1.35, 0.65, S([0.48, 0.16, 0.06], M.ROOF_TILE));
    awning(td, 0, 2.9, 2.2, 6.4, 2.2, 0.45, S([0.68, 0.08, 0.06], M.STRIPES, 0.45));
    // Serving counter & gleaming copper Turkish semaver (samovar)
    td.style(S(C.wood, M.WOOD));
    td.box(0, 0, 2.55, 5.4, 1.05, 0.85);
    tm.style(S([0.82, 0.36, 0.12], M.GOLD, 0.25));
    tm.lathe(-0.9, 1.05, 2.55, [[0.18, 0], [0.28, 0.22], [0.24, 0.56], [0.10, 0.72], [0.16, 0.85]], 10);
    tm.lathe(0.8, 1.05, 2.55, [[0.16, 0], [0.24, 0.20], [0.20, 0.50], [0.09, 0.66]], 10);
    if (atlas.trTea) signBoard(td, atlas.trTea, 0, 3.35, 2.30, 3.2, 0.72, { emissive: 0.14 });
  })));
  ctx.block(972, 35, 3.5, 2.6, Math.PI / 2, y + 5.2);

  // Shaded tea tables, low wooden stools, crimson tulip-glass tea sets & raised kilim sedir platforms
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const tx = 980 + col * 6.5 + r.range(-0.6, 0.6);
      const tz = 22 + row * 12.0 + r.range(-0.8, 0.8);
      td.at(tx, y, tz, r() * TAU, () => tm.at(tx, y, tz, 0, () => {
        table(td, 0.52, 0.70, S([0.78, 0.54, 0.22], M.GOLD, 0.35));
        for (let c = 0; c < 4; c++) {
          const a = (c / 4) * TAU + 0.3;
          td.at(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85, -a + Math.PI / 2, () => chair(td, S(C.wood, M.WOOD)));
        }
        // Iconic Turkish tulip tea glasses (ince belli) filled with crimson tea on silver saucers!
        for (const [gx2, gz2] of [[-0.18, 0.12], [0.16, -0.14], [0.12, 0.20]]) {
          tm.style(S(C.white, M.METAL));
          tm.cylinder(gx2, 0.71, gz2, 0.065, 0.075, 0.015, 8, true);
          tm.style(S([0.62, 0.05, 0.02], M.GLASS));
          tm.lathe(gx2, 0.725, gz2, [[0.032, 0], [0.044, 0.035], [0.026, 0.075], [0.038, 0.11]], 8);
        }
      }));
    }
  }
  // Raised wooden kilim-draped seating platforms (sedir) & shade olive/cypress trees
  for (const sz of [19, 51]) {
    td.at(986, y, sz, 0, () => {
      td.style(S(C.wood, M.WOOD));
      td.box(0, 0, 0, 5.6, 0.45, 2.8);
      td.style(S(r.pick(KILIM_COLS), M.CARPET));
      td.box(0, 0.46, 0, 5.3, 0.06, 2.5);
      td.style(S(r.pick(KILIM_COLS), M.FABRIC));
      td.rbox(0, 0.52, sz > 35 ? 1.05 : -1.05, 5.2, 0.42, 0.55, 0.08);
    });
  }
  for (const [ox, oz] of [[978, 28], [992, 28], [978, 43], [992, 43]]) {
    ctx.add('olive', ox, y - 0.15, oz, r() * TAU, r.range(0.95, 1.25));
  }
  // Wooden benches along the edge facing the Mosque Courtyard
  for (const bz2 of [24, 35, 46]) {
    td.at(1002, y, bz2, Math.PI / 2, () => bench(td, 2.0, S(C.wood, M.WOOD)));
  }
  // Warm festoon lantern strings strung across the tea garden
  cable(td, [976, y + 3.8, 22], [996, y + 3.8, 22], 0.45);
  cable(td, [976, y + 3.8, 48], [996, y + 3.8, 48], 0.45);
  for (let i = 0; i < 6; i++) {
    const lx = 978 + i * 3.2;
    lanternPaper(td, lx, y + 3.15, 22, { color: [1.0, 0.64, 0.16], r: 0.14, h: 0.34, glow: 0.95 });
    lanternPaper(td, lx, y + 3.15, 48, { color: [1.0, 0.64, 0.16], r: 0.14, h: 0.34, glow: 0.95 });
  }
  ctx.lamp(985, y + 4.5, 35, [1.0, 0.66, 0.24], 24, 0.85);
}

function anatolianTown(ctx, r) {
  const atlas = ctx.world.atlas || {};
  grandBazaarAndTeaGarden(ctx, r);

  // Plan dense organic Anatolian Cappadocian old-town blocks surrounding Mosque, Courtyard & Bazaar
  const placed = [];
  const free = (x, z, rad) => placed.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + rad);

  // Exclude Mosque + Courtyard + Bazaar streets + Tea Garden + Valley Road
  const blockedZone = (x, z, rad) => {
    // Mosque & Courtyard footprint
    if (x > 1006 - rad && x < 1114 + rad && z > -2 - rad && z < 72 + rad) return true;
    // Tea Garden plaza
    if (x > 966 - rad && x < 1004 + rad && z > 14 - rad && z < 56 + rad) return true;
    // East-West Covered Bazaar alley
    if (x > 872 - rad && x < 1162 + rad && Math.abs(z - (-18)) < 8.8 + rad) return true;
    // North-South Bazaar connector
    if (Math.abs(x - 995) < 7.6 + rad && z > -50 - rad && z < 18 + rad) return true;
    // Valley Track road
    if (VALLEY_TRACK.near(x, z).d < 10.5 + rad) return true;
    return false;
  };

  let signIdx = 0;
  const extraSigns = ['trCarpets', 'trGoreme', 'trBazaar', 'trTea'];

  // Dense multi-zone urban grid with organic jitter and varied street-facing orientations
  for (let gx = TOWN.x0 + 18; gx <= TOWN.x1 - 16; gx += 20) {
    for (let gz = TOWN.z0 + 18; gz <= TOWN.z1 - 16; gz += 19) {
      const bx = gx + r.range(-4.5, 4.5);
      const bz = gz + r.range(-4.5, 4.5);
      if (Math.abs(bz) > halfWidth(bx) - 20) continue;

      // Pick among our 3 building architectures (Konak Mansion, Domed Hammam/Bazaar Hall, Timber-Bay Cumba House)
      const roll = r();
      const kind = roll < 0.42 ? 'konak' : (roll < 0.64 ? 'hammam' : 'cumba');
      const w = kind === 'hammam' ? r.range(13.5, 17.5) : r.range(9.5, 13.8);
      const d = kind === 'hammam' ? r.range(10.5, 13.5) : r.range(8.4, 11.4);
      const rad = Math.hypot(w, d) * 0.52;

      if (blockedZone(bx, bz, rad) || !free(bx, bz, rad + 1.4)) continue;
      placed.push({ x: bx, z: bz, r: rad });

      // Orient buildings naturally toward the Bazaar, Mosque Courtyard, or Valley Road
      let yaw = 0;
      if (Math.abs(bz - (-18)) < 24) yaw = bz > -18 ? Math.PI : 0;
      else if (Math.hypot(bx - MOSQUE.x, bz - MOSQUE.z) < 88) yaw = Math.atan2(MOSQUE.x - bx, MOSQUE.z - bz);
      else yaw = r.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]) + r.range(-0.14, 0.14);

      let signRect = null;
      if (signIdx < extraSigns.length && Math.abs(bz - (-18)) < 36) {
        signRect = atlas[extraSigns[signIdx++]] || null;
      }

      if (kind === 'konak') konakMansion(ctx, bx, bz, yaw, w, d, r, signRect);
      else if (kind === 'hammam') hammamHall(ctx, bx, bz, yaw, w, d, r, signRect);
      else cumbaHouse(ctx, bx, bz, yaw, w, d, r);
    }
  }

  // Slender Ottoman cypress trees framing the Mosque sanctuary & town gardens
  for (const [cx, cz] of [
    [1108, -2], [1108, 72], [1062, -2], [1062, 72],
    [1014, 72], [1014, -2], [1112, 22], [1112, 48],
    [958, 12], [958, 56], [1038, 74], [1082, 74],
  ]) {
    ctx.add('cypress', cx, ctx.h(cx, cz) - 0.15, cz, r() * TAU, r.range(1.15, 1.55));
  }
}

// ---- 6. Buried Secret (Face B, w=6): Derinkuyu Multi-Level Underground City --
function derinkuyuCity(ctx) {
  const f = cavityFrame(6);
  if (!f) return;
  const g = ctx.geo(f.px, f.pz), d = ctx.detail(f.px, f.pz);
  const tuff = S([0.55, 0.42, 0.29], M.SANDSTONE, 0.5);
  const lightTuff = S([0.66, 0.53, 0.38], M.SANDSTONE, 0.42);
  const darkTuff = S([0.32, 0.24, 0.17], M.ROCK, 0.55);
  const stoneWheel = S([0.44, 0.37, 0.29], M.ASHLAR, 0.4);

  f.run(g, () => f.run(d, () => {
    roomShell(g, f, { floor: darkTuff, wall: tuff, ceil: tuff });

    // 3 stacked carved tuff storeys (f.hh = 11.5 -> floors at -11.5, -3.9, +3.7)
    const floorYs = [-f.hh, -f.hh + 7.6, -f.hh + 15.2];
    for (let fl = 1; fl < 3; fl++) {
      const fy = floorYs[fl];
      g.style(tuff);
      // Leave a vertical ladder & ventilation shaft cutout at u = 0..2.2
      g.box(-7.0, fy - 0.55, -f.depth * 0.5, f.hw - 0.2, 1.05, f.depth * 0.94);
      g.box(8.1, fy - 0.55, -f.depth * 0.5, f.hw - 2.2, 1.05, f.depth * 0.94);
      g.box(1.1, fy - 0.55, -f.depth * 0.78, 2.4, 1.05, f.depth * 0.40);
    }

    // Carved rock partition walls with arched cave doorways dividing each storey into 3 chambers
    for (let fl = 0; fl < 3; fl++) {
      const fy = floorYs[fl];
      const chH = 6.9;
      for (const u of [-4.6, 5.2]) {
        g.at(u, fy, -f.depth * 0.52, Math.PI / 2, () => {
          archBay(g, {
            x0: -f.depth * 0.44, x1: f.depth * 0.44, y0: 0, y1: chH, z: 0.55,
            W: 2.8, base: 0, spring: 3.1, apex: 4.5,
            depth: 1.1, wall: tuff, reveal: darkTuff, back: null, n: 5,
          });
        });
        g.at(u, fy, -f.depth * 0.52, -Math.PI / 2, () => {
          archBay(g, {
            x0: -f.depth * 0.44, x1: f.depth * 0.44, y0: 0, y1: chH, z: 0.55,
            W: 2.8, base: 0, spring: 3.1, apex: 4.5,
            depth: 0.02, wall: tuff, reveal: darkTuff, back: null, n: 5,
          });
        });
      }
      // Carved vaulted tunnel alcoves along the rear tuff wall
      for (const u of [-9.4, 0.2, 9.6]) {
        archBay(d, {
          x0: u - 2.6, x1: u + 2.6, y0: fy, y1: fy + 5.8, z: -f.depth + 0.65,
          W: 3.0, base: fy + 0.1, spring: fy + 3.2, apex: fy + 4.8,
          depth: 0.65, wall: tuff, reveal: darkTuff, back: SHADOW, n: 5,
        });
      }
    }

    // ---- Level 1 (Middle): Iconic Circular Rolling Millstone Security Door & Rock Guide Slot ----
    const midY = floorYs[1] + 0.5;
    d.style(darkTuff);
    d.box(-3.5, midY, -2.6, 4.6, 4.8, 0.95); // recessed rock pocket housing the stone door
    g.at(-2.2, midY + 2.15, -2.4, 0, () => {
      g.style(stoneWheel);
      g.cylinder(0, -0.32, 0, 2.05, 2.05, 0.64, 20, true);
    }, 1, Math.PI * 0.5, 0);
    d.at(-2.2, midY + 2.15, -2.4, 0, () => {
      // Central locking/peephole bore through the millstone
      d.style(SHADOW);
      d.cylinder(0, -0.36, 0, 0.34, 0.34, 0.72, 10, true);
    }, 1, Math.PI * 0.5, 0);

    // ---- Level 1 Right Chamber: Ancient Cappadocian Rock-Cut Wine Press (Winery!) ----
    const wy = floorYs[1] + 0.5;
    // Upper stone grape-treading basin
    d.style(lightTuff);
    d.box(9.2, wy, -5.2, 4.4, 1.15, 3.2);
    d.style(S([0.30, 0.04, 0.08], M.PAINT, 0.15));
    d.box(9.2, wy + 1.05, -5.2, 3.6, 0.12, 2.5);
    // Overflow rock spout into lower fermentation vat
    d.style(lightTuff);
    d.box(6.7, wy + 0.72, -5.2, 0.95, 0.25, 0.55);
    d.cylinder(6.1, wy, -5.2, 0.95, 0.90, 0.92, 12, true);
    d.style(S([0.34, 0.04, 0.09], M.PAINT, 0.15));
    d.cylinder(6.1, wy + 0.85, -5.2, 0.76, 0.76, 0.08, 12, true);
    // Heavy wooden wine-press beam & counterweight stone
    d.style(S(C.darkWood, M.WOOD));
    d.tube([[11.2, wy + 2.4, -5.2], [7.2, wy + 1.55, -5.2]], 0.16, 6);
    d.style(stoneWheel);
    d.cylinder(7.4, wy + 0.35, -5.2, 0.42, 0.48, 0.72, 8, true);

    // ---- Level 0 (Bottom): Communal Dining Hall with Rock-Cut Table, Benches & Amphorae ----
    const botY = floorYs[0];
    d.style(lightTuff);
    d.box(-9.2, botY, -5.2, 5.2, 1.05, 1.65); // carved tuff communal table
    d.box(-9.2, botY, -3.5, 5.2, 0.55, 0.65); // front bench
    d.box(-9.2, botY, -6.9, 5.2, 0.55, 0.65); // back bench

    // ---- Continuous Vertical Wooden Ladder Shaft & Rope Hoist connecting all 3 Levels ----
    d.style(S(C.darkWood, M.WOOD));
    d.cylinder(0.6, -f.hh, -3.4, 0.12, 0.12, f.hh * 1.92, 6);
    d.cylinder(1.5, -f.hh, -3.4, 0.12, 0.12, f.hh * 1.92, 6);
    for (let ly = -f.hh + 0.6; ly < f.hh - 0.8; ly += 0.62) d.box(1.05, ly, -3.4, 0.92, 0.10, 0.10);
    // Secondary wooden ladder on left chamber between level 1 and level 2
    d.cylinder(-7.8, floorYs[1] + 0.4, -2.8, 0.10, 0.10, 7.6, 6);
    d.cylinder(-7.0, floorYs[1] + 0.4, -2.8, 0.10, 0.10, 7.6, 6);
    for (let ly = floorYs[1] + 0.9; ly < floorYs[2] + 0.2; ly += 0.62) d.box(-7.4, ly, -2.8, 0.84, 0.09, 0.09);

    // ---- Clusters of Terracotta Wine & Grain Amphorae across all 3 Storeys ----
    const ampStyle = S(C.terracotta, M.PLAIN, 0.74);
    const ampDark = S([0.36, 0.16, 0.09], M.PLAIN, 0.78);
    const amphorae = [
      [-11.8, botY + 0.1, -3.2, 1.25], [-10.4, botY + 0.1, -2.8, 1.05], [7.8, botY + 0.1, -3.8, 1.35],
      [9.4, botY + 0.1, -4.4, 1.15], [10.8, botY + 0.1, -3.6, 1.20], [11.6, botY + 0.1, -5.6, 1.30],
      [-10.8, midY, -4.4, 1.25], [-9.2, midY, -4.8, 1.10], [8.2, midY, -2.6, 1.15], [9.6, midY, -2.4, 1.05],
      [-10.2, floorYs[2] + 0.5, -4.6, 1.30], [-8.6, floorYs[2] + 0.5, -4.2, 1.10], [8.6, floorYs[2] + 0.5, -4.5, 1.25],
      [10.2, floorYs[2] + 0.5, -4.2, 1.15],
    ];
    for (let i = 0; i < amphorae.length; i++) {
      const [u, v, zz, sc] = amphorae[i];
      d.at(u, v, zz, 0, () => pot(d, sc, i % 2 === 0 ? ampStyle : ampDark));
    }

    // ---- Recessed Glowing Oil-Lamp Wall Niches across all 3 Storeys ----
    for (const v of [botY + 4.0, midY + 3.6, floorYs[2] + 3.8]) {
      for (const u of [-9.4, 0.2, 9.6]) {
        d.style(darkTuff);
        d.box(u, v - 0.35, -2.85, 0.78, 0.95, 0.35);
        d.style(S([1.0, 0.62, 0.18], M.LAMP, 0, 1.55));
        d.sphere(u, v, -2.72, 0.24, 0.30, 0.24, 8, 6);
      }
    }
  }));

  for (const v of [-7.0, 0.5, 7.6]) {
    chamberLamp(ctx, f, -6.5, v, 4.8, [1.0, 0.62, 0.22], 18, 0.92);
    chamberLamp(ctx, f, 6.5, v, 4.8, [1.0, 0.62, 0.22], 18, 0.92);
  }
}

// ---- Main Turkey Entry Point -------------------------------------------------
export function turkey(ctx, world) {
  const { life } = world;
  const r = ctx.rng;

  fairyChimneys(ctx);
  balloons(ctx, world);
  pamukkalePools(ctx, world);
  ottomanMosque(ctx, world);
  anatolianTown(ctx, r);
  derinkuyuCity(ctx);

  // Horse riders & touring vehicles along the Cappadocia Rose Valley trail
  const track = new Path(ctx, linePoints(VALLEY_TRACK, 16), { closed: false });
  stroll(life, ctx, ['horse'], track, 12, { category: 'a', speed: [2.2, 3.5], lane: 3.6 });
  for (let i = 0; i < 8; i++) {
    life.drive(ctx, r.pick(['car', 'suv', 'bus']), track, { speed: r.range(7.0, 10.5), lane: -2.2 });
  }

  // Lively crowds strolling through the Covered Grand Bazaar
  const bazaarPath = new Path(ctx, [[884, -18], [950, -18], [1015, -18], [1085, -18], [1150, -18]], { closed: false });
  stroll(life, ctx, ['man', 'woman', 'photog', 'robe'], bazaarPath, 34, { speed: [0.8, 1.3], lane: 2.2 });

  // Worshippers & visitors in the Mosque's Marble Courtyard around the Şadırvan
  mill(life, ctx, ['man', 'woman', 'photog', 'robe'], MOSQUE.x - 42, MOSQUE.z, 16, 17, 46, {
    y: 24.85, face: [MOSQUE.x, MOSQUE.z], act: [ACT.idle, ACT.photo, ACT.idle],
  });
  // Tea drinkers relaxing in the Çay Bahçesi tea garden
  mill(life, ctx, ['man', 'woman', 'robe'], 986, 35, 10, 14, 18, {
    y: 24.0, act: [ACT.sit, ACT.idle],
  });
  // Bathers & photographers admiring the Pamukkale travertine terraces
  mill(life, ctx, ['beach', 'photog', 'woman'], PAMUKKALE.x, PAMUKKALE.z, 72, 60, 34, {
    face: [1760, 380], act: [ACT.idle, ACT.photo, ACT.idle],
  });

  // Dry Anatolian scrub, olive & cypress trees, and tuff boulders across the hills
  scatter(ctx, { x0: 260, x1: 2040, spacing: 26, seed: 707 }, (x, z, rng2) => {
    if (x > TOWN.x0 - 16 && x < TOWN.x1 + 16 && z > TOWN.z0 - 16 && z < TOWN.z1 + 16) return;
    if (Math.hypot((x - PAMUKKALE.x) / PAMUKKALE.rx, (z - PAMUKKALE.z) / PAMUKKALE.rz) < 1.18) return;
    if (Math.hypot(x - UCHISAR.x, z - UCHISAR.z) < 58) return;
    if (VALLEY_TRACK.near(x, z).d < 13) return;
    const y = ctx.h(x, z);
    if (y < 14 || ctx.terrain.slope(6, x, z) > 0.45) return;
    if (rng2.chance(0.45)) rock(ctx, x, z, rng2.range(1.1, 2.8), [0.60, 0.45, 0.31]);
    else ctx.add(rng2.pick(['drybush', 'scrub', 'olive', 'cypress']), x, y - 0.2, z, rng2() * TAU, rng2.range(0.78, 1.25));
  });
}
