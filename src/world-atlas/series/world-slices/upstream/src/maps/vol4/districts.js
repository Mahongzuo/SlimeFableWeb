import { trimGeometry } from './surfaces.js';
import * as K from './kit.js';
import { signs } from './lettering.js';
import { sites, bounds, inLand, clearance, segments, height } from './survey.js';
import { propMaterial } from '../../render/props.js';
import { fadeRange } from '../../world/instances.js';
import { rock } from '../../world/countries/common.js';
const {
  P,
  T,
  M,
  paint,
  box,
  cyl,
  rod,
  white,
  wood,
  stone,
  shade,
  slate,
  red,
  brick,
  clay,
  ivory,
  glass,
  iron,
  jade,
  blue,
  ruby,
  sky,
  gold,
  thatch,
  hipRoof,
  gableRoof,
} = K;
const honey = paint('#db9d43'),
  rose = paint('#dc917d'),
  pine = paint('#425d53', M.BOARDS),
  bluewash = paint('#418ac7'),
  linen = paint('#f1d49c'),
  boards = paint('#b32023', M.BOARDS);
const palettes = [
  [brick, brick, stone, ivory, brick, shade],
  [linen, rose, ivory, honey, white, stone],
  [clay, rose, clay, stone, rose, clay],
  [boards, honey, white, brick, pine, boards],
  [stone, linen, white, ivory, shade, sky],
  [jade, rose, ivory, honey, wood, white],
  [brick, shade, stone, wood, ivory, clay],
  [pine, white, stone, wood, brick, shade],
];
// Types vary by frontage, commercial use, bay rhythm, storeys and roof silhouette.
export const types = [
  'terrace pub townhouse mews cottage office',
  'patio fonda balcon atico pueblo villa',
  'dar souk riad fondouk kasbah terrace',
  'boathouse shop warehouse rorbu cabin lodge',
  'courtyard souk villa office podium residence',
  'shophouse market veranda townhouse timber villa',
  'compound warung studio bale lodge villa',
  'cottage cafe apartment shed winery chalet',
].map((s) => s.split(' '));
function model(c, k, v, lod) {
  const i = c.i,
    g = new K.Geo(),
    n =
      [
        [3, 2, 4, 2, 1, 5],
        [4, 3, 5, 4, 2, 2],
        [2, 2, 2, 3, 2, 1],
        [2, 3, 3, 1, 1, 2],
        [2, 1, 2, 5, 3, 6],
        [3, 2, 4, 3, 1, 2],
        [1, 2, 2, 1, 2, 1],
        [2, 2, 3, 1, 1, 2],
      ][i][k] + (v === 3 ? 1 : 0),
    h = n * 3.35,
    s = palettes[i][k],
    trim = [ivory, stone, wood, white, ivory, wood, K.basalt, white][i],
    w = 11.8,
    d = 10,
    flat = i === 2 || i === 4 || (i === 1 && k < 4) || (i === 5 && k < 3) || (i === 0 && k === 5);
  box(g, shade, 0, -3.9, 0, 11.79, 4.07, 9.99);
  box(g, s, 0, 0.17, 0, w, h - 0.17, d);
  if (flat) {
    box(g, trim, 0, h, 0, 12, 0.21, 10.21);
    for (let a of [-1, 1]) {
      box(g, s, 0, h + 0.21, a * 4.94, w, 0.57, 0.16);
      box(g, s, a * 5.81, h + 0.21, 0, 0.17, 0.56, 9.71);
    }
    box(g, s, (v - 1.5) * 1.55, h + 0.21, -2, 3 + v, 1.8, 3);
    if (i === 2 || i === 4) {
      if (k === 4 || (i === 4 && k === 0)) {
        box(g, s, -3, h + 0.21, 2, 3, 4, 3);
        box(g, wood, -3, h + 3.01, 3.54, 2.4, 1, 0.11);
        box(g, ivory, -3, h + 4.21, 2, 3.4, 0.24, 3.4);
      } else if (!lod) K.pergola(g, 2, h + 0.21, 2, 4, 3, 2.35);
    }
  } else if (i === 3 || (i === 7 && k % 2 === 0))
    g.at(0, 0, 0, P / 2, () =>
      gableRoof(g, d, w, h, 3 + v * 0.64, 0.25, i === 3 && k === 4 ? K.lawn : slate, { gable: s }),
    );
  else {
    hipRoof(
      g,
      w,
      d,
      h,
      2 + v * 0.44,
      0.46,
      i === 6 ? (k % 2 ? thatch : red) : [slate, red, red, slate, slate, red, red, slate][i],
      { steps: i === 6 ? 3 : 1, curve: i === 6 ? 1.4 : 1, flare: i === 6 ? 0.55 : 0 },
    );
    if (i === 0 || i === 7) box(g, brick, -3, h, 0, 0.91, 3.95 + v * 0.41, 1.44);
  }
  if (lod === 2) {
    for (let a of [-1, 1]) for (let j = 0; j < n; j++) box(g, glass, 0, j * 3.35 + 1, a * 5.06, 8.2, 1.21, 0.12);
    return trimGeometry(g).build();
  }
  const bays = 3 + (v % 2);
  for (let side = 0; side < 4; side++)
    g.at(0, 0, 0, (side * P) / 2, () => {
      const a = side % 2 ? d : w,
        b = (side % 2 ? w : d) / 2;
      for (let j = 0; j < n; j++)
        for (let u = 0; u < bays; u++) {
          let x = ((u + 0.5 - bays / 2) * a) / bays,
            y = j * 3.35,
            z = b;
          if (!side && !j && u === v % bays) {
            K.doorAt(g, x, z, 1.47, 2.54, { color: [jade, ruby, blue, wood][v].c, step: false });
            continue;
          }
          if (!lod && !side) {
            K.windowAt(g, x, y + 1.84, z, 1.32 + (k % 2) * 0.45, 1.65, {
              frame: trim.c,
              shutter: i === 1 || i === 2 ? pine.c : null,
              lit: (j + u + v) % 6 ? 0 : 0.24,
            });
            if (j && (i === 1 || k === 2 || i === 5) && u % 2 === 0) K.balconyAt(g, x, y + 0.88, z, 1.98);
          } else box(g, glass, x, y + 0.96, z + 0.042, 1.64, 1.63, 0.1);
        }
    });
  if (k === 1 || k === 2) {
    K.awning(g, 0, 3.14, 5.08, 8.84, 1.49, 0.48, [ruby, jade, blue, honey][v], { poles: false, scallop: !lod });
    K.signBoard(g, c.world.atlas[signs[i][v]], 0, 3.66, 5.14, 4.66, 0.86, { emissive: 0.18 });
  }
  if (i === 3 || i === 7 || i === 0)
    for (let j = 1; j <= n; j++) box(g, trim, 0, 3.35 * j - 0.17, 5.049, w, 0.15, 0.13);
  if (i === 6 || (i === 5 && k === 4)) {
    for (let u of [-5, 5]) box(g, wood, u, 0, 6.52, 0.24, 3, 0.24);
    box(g, thatch, 0, 3, 5.99, 11, 0.31, 2.16);
  }
  if (!lod) {
    K.bloom(g, -4.9, 0.18, 5.52, v % 3);
    if (k === 1) K.cafe(g, 2, 0.13, 7, v);
    if (i === 0) g.at(4, 0.18, 5.36, 0, () => K.bicycle(g));
  }
  return trimGeometry(g).build();
}

export function districts(c) {
  const i = c.i,
    r = c.rng,
    plots = (c.plots = []),
    index = new Map(),
    key = (x, z) => Math.floor(x / 32) + 128 * Math.floor(z / 32);
  function near(x, z, a, b) {
    let k = key(x, z);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (let p of index.get(k + dx + 128 * dz) || [])
          if (Math.abs(p.x - x) < p.a + a && Math.abs(p.z - z) < p.b + b) return true;
    return false;
  }
  c.occupied = near;
  function reserve(x, z, a, b, kind) {
    let p = { x, z, a, b, kind };
    plots.push(p);
    let k = key(x, z);
    if (!index.has(k)) index.set(k, []);
    index.get(k).push(p);
  }
  c.reserve = reserve;
  for (let k = 0; k < 6; k++)
    for (let v = 0; v < 4; v++)
      c.world.defineSet(
        'v4/' + i + '/' + k + '/' + v,
        [
          [0, 165, 105, 7],
          [165, 1100, 255, 15],
          [1100, 1e9, 520, 15],
        ].map(([near, far, cell, shadow], lod) => ({
          geometry: model(c, k, v, lod),
          near,
          far,
          cell,
          shadow,
          size: 37,
          material: propMaterial({ instanced: true, lod: fadeRange(near, far) }),
        })),
      );
  const protectedAt = (x, z, p) =>
    (((i === 0 && x > 981 && x < 1223) || (i === 5 && x > 1422 && x < 1645)) && Math.abs(z - 10) < p + 5) ||
    !inLand(i, x, z, p) ||
    sites[i].some((s) => bounds(s, x, z) < p) ||
    clearance(i, x, z) < p;
  c.free = (x, z, p) => !protectedAt(x, z, p) && !near(x, z, p, p);
  function house(x, z, yaw, k, street = false) {
    const v = Math.floor(r() * 4),
      alt = Math.floor(r() * 3),
      sx = 0.78 + r() * 0.42,
      sz = 0.85 + r() * 0.32,
      sy = 0.89 + r() * 0.19,
      a = Math.abs(Math.cos(yaw)) * 6.23 * sx + Math.abs(Math.sin(yaw)) * 7.4 * sz,
      b = Math.abs(Math.sin(yaw)) * 6.23 * sx + Math.abs(Math.cos(yaw)) * 7.4 * sz;
    if (
      protectedAt(x, z, 9) ||
      near(x, z, a, b) ||
      (i === 6 && x > 1110 && z > 15) ||
      (i === 4 && z > 141) ||
      (i === 7 && x > 1360) ||
      (i === 3 && z < -132) ||
      (i === 1 && Math.abs(x - 1740) < 65)
    )
      return;
    let hs = [c.h(x, z), c.h(x - a, z - b), c.h(x + a, z - b), c.h(x - a, z + b), c.h(x + a, z + b)],
      lo = Math.min(...hs),
      hi = Math.max(...hs);
    if (lo < 1 || hi - lo > 5.6 || hi > 145) return;
    const y = hi - 0.28,
      g = c.geo(x, z);
    reserve(x, z, a, b, types[i][k] + '/' + v + '/' + alt);
    c.add(
      'v4/' + i + '/' + k + '/' + v,
      x,
      y,
      z,
      yaw,
      [sx, sy, sz],
      [0.88 + 0.17 * r(), 0.91 + 0.13 * r(), 0.9 + 0.14 * r()],
    );
    c.clear(x, z, a, b);
    c.block(x, z, 5.95 * sx, 5.1 * sz, yaw, y + 17);
    g.at(x, y, z, yaw, () => {
      box(g, stone, 0, lo - y - 1, 1, 12 * sx, y - lo + 1.13, 12 * sz + 1);
      if (alt === 1) box(g, palettes[i][k], 3 * sx, 0, -5.63 * sz, 4 * sx, 3.47, 2.38 * sz);
      if (alt === 2) {
        box(g, wood, -3 * sx, 2.71, 5.93 * sz, 4, 0.18, 1.91);
        for (let j of [-1, 1]) box(g, wood, -3 * sx + j * 1.81, 0.13, 6.71 * sz, 0.14, 2.58, 0.14);
      }
      if (street)
        for (let j = 0; j < 5; j++) box(g, shade, 0, -0.9, 7 * sz + 0.65 + j * 0.34, 3.2, 1.02 - j * 0.18, 0.34);
    });
  }
  // Street frontage follows the actual tangent. Back lots share the same exclusion index.
  for (let s of segments[i])
    for (let side of [-1, 1])
      for (let t = 12; t < s.L - 6; t += 13 + r() * 7) {
        let u = side * (s.r + 10 + r() * (i === 2 ? 2 : 5)),
          x = s.x + s.dx * t - s.dz * u,
          z = s.z + s.dz * t + s.dx * u;
        if (
          (i === 3 && side > 0 && !s.k) ||
          (i === 7 && side > 0 && !s.k) ||
          (i === 4 && x > 1170 && z < 0) ||
          (i === 6 && x > 1140)
        )
          continue;
        house(x, z, Math.atan2(side * s.dz, -side * s.dx), r() < 0.47 ? 1 : Math.floor(r() * 6), true);
      }
  // Different plot fabrics. Barcelona perimeter blocks are built separately.
  const districts = [
    [[1380, -35, 545, 306]],
    [[1865, -30, 161, 189]],
    [[1205, -32, 374, 238]],
    [
      [1180, -71, 267, 64],
      [1700, -69, 122, 53],
    ],
    [[984, -87, 166, 196]],
    [
      [1250, -92, 456, 184],
      [1400, 213, 340, 68],
    ],
    [[970, -74, 153, 117]],
    [[1100, -82, 211, 92]],
  ][i];
  for (let [X, Z, A, B] of districts) {
    let angle = i === 2 ? 0.19 : i === 0 ? -0.09 : 0.04;
    for (let v = -B; v < B; v += i === 2 ? 20 + r() * 6 : 24 + r() * 8)
      for (let u = -A; u < A; u += 15 + r() * 5) {
        let x = X + u * Math.cos(angle) + v * Math.sin(angle),
          z = Z + v * Math.cos(angle) - u * Math.sin(angle);
        if (
          (i === 0 && x > 1490 && z < -67) ||
          (i === 5 && z > 0 && z < 150) ||
          (i === 2 && Math.hypot(x - 1290, z - 62) < 92)
        )
          continue;
        house(x, z, angle + (r() < 0.5 ? P : 0) + (r() - 0.5) * (i === 2 ? 0.32 : 0.07), Math.floor(r() * 6));
      }
  }
  if (i === 1)
    for (let x = 832; x < 1410; x += 86)
      for (let z = -304; z < 320; z += 85) {
        if (!c.free(x, z, 40) || c.h(x, z) < 8 || c.h(x, z) > 16) continue;
        reserve(x, z, 38, 38, 'Eixample');
        let g = c.geo(x, z),
          y = c.h(x, z);
        box(g, K.pave, x, y - 0.48, z, 80, 0.61, 80);
        for (let a = 0; a < 4; a++)
          g.at(x, y + 0.13, z, (a * P) / 2, () => {
            for (let j = -1; j <= 1; j++)
              K.hall(g, r.pick(palettes[1]), j * 16, 0, 29, 15.98, 12, 13 + Math.floor(r() * 3) * 3, null);
            g.at(25.7, 0, 25.7, P / 4, () => K.hall(g, r.pick(palettes[1]), 0, 0.02, 0, 12, 12, 17, null));
          });
        for (let j = 0; j < 9; j++) c.add('broad', x + r() * 26 - 13, y + 0.12, z + r() * 26 - 13, 0, 1);
      }
}
export function vegetation(c) {
  const i = c.i,
    r = c.rng,
    trees = [
      ['broad', 'broad2'],
      ['olive', 'broad'],
      ['datepalm', 'scrub'],
      ['cedar', 'birch'],
      ['datepalm', 'scrub'],
      ['coconut', 'mango'],
      ['jungle', 'coconut'],
      ['cedar', 'broad'],
    ][i];
  for (let n = 0; n < 33000; n++) {
    let x = 180 + r() * 2000,
      z = (r() - 0.5) * 0.82 * x;
    if (!inLand(i, x, z, 4)) continue;
    let h = c.h(x, z);
    if (
      h < 0.7 ||
      !c.free(x, z, 3) ||
      (i === 4 && z > 136) ||
      (i === 6 && ((x > 1110 && x < 1600 && z > 12 && z < 216) || Math.hypot(x - 1770, z + 135) < 105))
    )
      continue;
    let patch = Math.sin(x * 0.033) + Math.sin(z * 0.046 + x * 0.019) + Math.cos(z * 0.016);
    if (h > 175 || r() < 0.085) {
      if (r() < 0.26 && h < 320) rock(c, x, z, 1 + r() * 4, [0.24, 0.2, 0.16]);
      continue;
    }
    if (i === 2 || i === 4) {
      if (i === 2 && Math.hypot(x - 1890, z - 166) < 95) c.add('datepalm', x, null, z, r() * 6, 0.6 + r() * 0.6);
      else if (r() < 0.058) c.add('scrub', x, null, z, 0, 0.8);
      continue;
    }
    let town = h < 23 && x > 865 && x < 1790 && Math.abs(z) < 205;
    if (town && r() > 0.14) continue;
    if (patch > -0.47 || i === 6) c.add(r.pick(trees), x, null, z, r() * 6, 0.59 + r() * 0.85);
    else if (r() < 0.34) c.add('bush', x, null, z, r() * 6, 0.6 + r());
  }
}
