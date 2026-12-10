// Infill follows streets and land contours. Storeys and frontage vary independently of the lot.
import { Geo, M } from '../../world/geo.js';
import { rng } from '../../lib/math.js';
import {
  S,
  hipRoof,
  gableRoof,
  windowAt,
  doorAt,
  awning,
  lanternPaper,
  balconyAt,
  table,
  chair,
  umbrella,
  bench,
  lampPost,
  pot,
  crate,
  barrel,
  laundry,
} from '../../world/kit.js';
import { propMaterial } from '../../render/props.js';
import { fadeRange } from '../../world/instances.js';
import {
  P,
  T,
  stone,
  ivory,
  shade,
  iron,
  slate,
  glass,
  wood,
  red,
  gold,
  lawn,
  pave,
  box,
  cyl,
  rod,
  vault,
  column,
} from './masonry.js';
import { sites, distance } from './sites.js';
import { SEINE } from './layout/france.js';
import { CANAL, LI_RIVER } from './layout/china.js';
import { GRAND_CANAL, RIO_CANALS } from './layout/italy.js';
import { URUBAMBA, RAIL_LINE } from './layout/peru.js';
import { STREAM } from './layout/switzerland.js';
import { parisHeights } from './cathedral.js';
const paint = (c) => S(c, M.PLASTER),
  cream = paint([0.84, 0.76, 0.58]),
  lime = paint([0.85, 0.83, 0.75]),
  ochre = paint([0.85, 0.45, 0.11]),
  rose = paint([0.68, 0.24, 0.17]),
  teal = paint([0.06, 0.36, 0.38]),
  wine = paint([0.42, 0.027, 0.031]),
  green = paint([0.045, 0.2, 0.13]),
  blue = paint([0.05, 0.18, 0.44]),
  umber = paint([0.41, 0.21, 0.09]);
const palettes = [
  [lime, cream, lime, lime],
  [cream, ivory, stone, shade],
  [rose, ochre, cream, umber],
  [umber, ochre, cream, rose],
  [wood, cream, wood, shade],
  [],
  [cream, ochre, stone, rose],
  [rose, teal, ochre, blue],
];
const lines = [
  [CANAL, LI_RIVER],
  [SEINE],
  [GRAND_CANAL, ...RIO_CANALS],
  [URUBAMBA, RAIL_LINE],
  [STREAM],
  [],
  [],
  [],
];
function house(i, k, lod) {
  const g = new Geo(),
    s = palettes[i][k % 4],
    trim = [wood, green, green, blue, wood, wood, teal, wine][i],
    n = [1 + (k % 2), 3 + (k % 4), 2 + (k % 3), 1 + (k % 2), 1 + (k % 2), 0, 1 + (k % 2), 1 + (k % 2)][i],
    h = 3.32 * n,
    roof = i === 1 || i === 0 ? slate : i === 4 ? wood : red;
  box(g, shade, 0, -1.75, 0, 11.76, 1.95, 10.1);
  box(g, s, 0, 0.2, 0, 11.7, h - 0.2, 10);
  if (i === 6 || i === 7) {
    box(g, cream, 0, h, 0, 11.96, 0.24, 10.26);
    for (let a of [-1, 1]) {
      box(g, s, 0, h + 0.24, a * 4.91, 11.7, 0.67, 0.18);
      box(g, s, a * 5.76, h + 0.24, 0, 0.18, 0.67, 9.62);
    }
    if (k % 3 === 0) {
      box(g, s, -2, h + 0.24, -1, 5, 2.59, 4);
      box(g, cream, -2, h + 2.83, -1, 5.28, 0.19, 4.22);
    }
    if (i === 6 && k % 2) {
      cyl(g, stone, 0, h + 0.25, 0, 3, 1, 12);
      g.style(slate);
      g.sphere(0, h + 1.25, 0, 3, 2.6, 3, 16, 8);
      cyl(g, gold, 0, h + 3.65, 0, 0.14, 1, 8, 0);
    }
  } else if (i === 0) {
    hipRoof(g, 11.7, 10, h, 2.5, 1, slate, { flare: 0.94, curve: 1.55, seg: 8, ridgeFrac: 0.7 });
    for (let a of [-1, 1]) {
      box(g, lime, a * 5.74, h, 0, 0.24, 1.4, 9.9);
      box(g, lime, a * 5.74, h + 1.4, 0, 0.25, 1.2, 5);
      box(g, slate, a * 5.74, h + 2.6, 0, 0.41, 0.2, 5.17);
    }
  } else if (i === 4 || i === 3) {
    gableRoof(g, 11.7, 10, h, i === 4 ? 3.7 : 2.65, i === 4 ? 1.27 : 0.66, roof, { gable: s });
    box(g, stone, 3.9, h, -2, 0.81, 3.24, 0.84);
  } else {
    hipRoof(g, 11.7, 10, h, i === 1 ? 3.75 : 2, 0.32, roof, { ridgeFrac: 0.55 });
    for (let a of [-1, 1]) box(g, rose, a * 4.3, h, -1, 0.61, 2.86, 0.83);
    if (i === 1)
      for (let a of [-3, 0, 3]) {
        box(g, stone, a, h, 4, 1.46, 1.67, 1.42);
        box(g, glass, a, h + 0.28, 4.74, 1, 1.13, 0.09);
        box(g, slate, a, h + 1.67, 4, 1.74, 0.22, 1.78);
      }
  }
  for (let side = 0; side < 4; side++)
    g.at(0, 0, 0, (side * P) / 2, () => {
      const f = side % 2 ? 5 : 5.85,
        z = side % 2 ? 5.85 : 5;
      for (let j = 0; j < n; j++)
        for (let a of [-0.68, 0, 0.68]) {
          const x = a * f,
            y = j * 3.32 + 1.78;
          if (!side && !j && !a) {
            doorAt(g, x, z, 1.63, 2.47, { color: trim.c, frame: cream.c, step: false });
            continue;
          }
          if (lod) {
            box(g, glass, x, y - 0.8, z + 0.05, 1.43, 1.57, 0.1);
            continue;
          }
          windowAt(g, x, y, z, 1.36, 1.62, {
            frame: i === 4 || i === 0 ? wood.c : cream.c,
            shutter: i === 2 || i === 4 ? trim.c : null,
          });
          if (j && side === 0 && i !== 4 && i !== 0 && i !== 3) balconyAt(g, x, y - 0.82, z, 1.98, { depth: 0.6 });
        }
      if (i === 1 || i === 2)
        for (let j = 1; j <= n; j++) box(g, cream, 0, j * 3.32 - 0.19, z + 0.07, f * 2, 0.16, 0.19);
    });
  if (i === 4) {
    for (let a of [-1, 1]) {
      box(g, wood, a * 5.52, 0, 5.12, 0.21, h, 0.25);
      box(g, wood, a * 5.52, 0, -5.12, 0.21, h, 0.25);
    }
    if (n > 1) {
      box(g, wood, 0, 3.3, 5.7, 11.9, 0.19, 1.46);
      box(g, wood, 0, 4.22, 6.4, 11.92, 0.16, 0.21);
      for (let a = -22; a <= 22; a++) box(g, wood, a * 0.26, 3.48, 6.4, 0.13, 0.75, 0.12);
      for (let x of [-4, 0, 4]) {
        box(g, wood, x, 3.93, 6.56, 2.5, 0.3, 0.4);
        for (let l = -4; l <= 4; l++) {
          g.style(l % 3 ? wine : rose);
          g.sphere(x + l * 0.27, 4.24, 6.6, 0.21, 0.18, 0.18, 5, 3);
        }
      }
    }
  } else if (i === 0) {
    g.at(0, 0, 6, 0, () =>
      hipRoof(g, 11, 2.4, 2.72, 0.98, 0.4, slate, { flare: 0.48, curve: 1.45, ridgeFrac: 0.86 }),
    );
    for (let x of [-5.4, -1.94, 1.94, 5.4]) {
      box(g, wood, x, 0, 6.97, 0.18, 2.85, 0.18);
      if (!lod) lanternPaper(g, x + 0.24, 2.41, 6.9, { r: 0.23 });
    }
    box(g, wood, 0, 2.79, 6.03, 11.6, 0.19, 2.4);
  } else if ((i === 7 || i === 6 || i === 2) && k % 2 === 0) {
    for (let x of [-5.55, -1.85, 1.85, 5.55]) box(g, cream, x, 0, 7.22, 0.39, 2.02, 0.42);
    for (let x of [-3.7, 0, 3.7]) vault(g, cream, x, 2, 7.22, 1.65, 0.43, 1.84, lod ? 6 : 14, null);
    box(g, s, 0, 3.82, 6.27, 11.55, 0.25, 2.65);
  } else awning(g, 0, 3.06, 5, 8.6, 2.2, 0.53, [wine, green, ochre, blue][k % 4], { scallop: !lod });
  if (!lod) {
    g.at(-3, 0, 6, 0, () => {
      if (i === 3 || i === 0 || i === 6) {
        crate(g);
        barrel(g, 0.3, 0.96);
      } else {
        table(g, 0.62);
        for (let a of [-1, 1]) g.at(a * 0.9, 0, 0, (a * P) / 2, () => chair(g, wood));
      }
    });
    g.at(4.8, 0, 5.8, 0, () => pot(g, 1.17));
  }
  return g.build();
}
export function quarters(c) {
  const i = c.i;
  if (i === 5) return [];
  const r = rng(62182 + i),
    world = c.world,
    blocks = world.colliders[i],
    added = [],
    stats = { houses: 0, gardens: 0 };
  (world.quarterStats ??= {})[i] = stats;
  const near = (x, z, pad, b) =>
    b.round
      ? Math.hypot(x - b.x, z - b.z) < pad + b.r
      : Math.abs((x - b.x) * b.c - (z - b.z) * b.s) < b.hw + pad &&
        Math.abs((x - b.x) * b.s + (z - b.z) * b.c) < b.hd + pad;
  const open = (x, z, pad) =>
    Math.abs(z) + pad + 12 < x * 0.413 &&
    Math.hypot(x, z) + pad < 2178 &&
    !sites[i].some((s) => distance(x, z, s) < pad + 4) &&
    !blocks.some((b) => near(x, z, pad, b)) &&
    !lines[i].some((l) => {
      let q = l.near(x, z);
      return q.d < q.w * 0.5 + pad + 5;
    });
  const free = (x, z) =>
    !(i === 1 && Math.abs(x - 1994) < 49 && Math.abs(z + 499) < 85) && !added.some((b) => near(x, z, 1.2, b));
  const reserved = (x, z) =>
    i === 1
      ? (x > 1222 && x < 2130 && z > -148 && z < 110) ||
        (Math.abs(x - 1830) < 39 && z > 295 && z < 523) ||
        Math.hypot(x - 1830, z - 470) < 56
      : i === 2
        ? x > 1570 && z > -85 && z < 127
        : i === 7
          ? Math.hypot(x - 1030, z) < 55
          : i === 4
            ? Math.abs(z - 95) < 21
            : i === 6
              ? Math.hypot(x - 1040, z) < 35
              : false;
  const safe = (x, z) =>
    c.h(x, z) > [4.6, 7, 2.25, 8, 23, 0, 6, 3][i] && c.terrain.material(i, x, z, i === 3 ? 4 : 7) < 0.17;
  if (i === 1) parisHeights(c, r);
  for (let k = 0; k < 8; k++)
    world.defineSet(
      'quarter' + i + '_' + k,
      [
        [0, 175, 85, 7],
        [175, 1e9, 245, 12],
      ].map(([near, far, cell, shadow], lod) => ({
        geometry: house(i, k, lod),
        near,
        far,
        cell,
        shadow,
        size: 34,
        material: propMaterial({ instanced: true, lod: fadeRange(near, far) }),
      })),
    );
  function place(x, z, a, scale) {
    const radius = 6.26 * scale;
    if (reserved(x, z) || !open(x, z, radius) || !safe(x, z)) return;
    let y = c.h(x, z),
      low = y,
      high = y;
    for (let u of [-1, 0, 1])
      for (let v of [-1, 0, 1]) {
        const X = x + radius * u,
          Z = z + radius * v;
        if (!safe(X, Z)) return;
        low = Math.min(low, c.h(X, Z));
        high = Math.max(high, c.h(X, Z));
      }
    if (high - low > (i === 4 || i === 3 ? 4.1 : 2.85)) return;
    y = high + 0.07;
    const k = r.int(0, 7),
      sy = scale * r.range(0.91, 1.12) * (i === 1 && z > 404 ? 0.81 : 1);
    c.add('quarter' + i + '_' + k, x, y, z, a, [scale, sy, scale]);
    c.block(
      x + Math.sin(a) * scale,
      z + Math.cos(a) * scale,
      5.99 * scale,
      6.52 * scale,
      a,
      y + sy * (i === 1 ? 25 : 15),
    );
    added.push(blocks.at(-1));
    c.clear(x, z, radius, radius);
    stats.houses++;
    const g = c.geo(x, z),
      d = c.detail(x, z);
    g.at(x, y, z, a, () => {
      box(g, shade, 0, low - y - 0.22, 0.88, 12 * scale, y - low + 0.19, 13.1 * scale);
      box(g, pave, 0, -0.03, 0.88, 12 * scale, 0.03, 13.1 * scale);
      const n = Math.ceil((y - c.h(x + Math.sin(a) * 8 * scale, z + Math.cos(a) * 8 * scale)) / 0.17);
      for (let j = 0; j < n; j++)
        box(g, stone, 0, -(j + 1) * 0.17, 0.88 + 6.55 * scale + 0.15 + j * 0.3, 2.36, 0.17, 0.3);
    });
    if (r() < 0.33) d.at(x, y, z, a, () => d.at(-4 * scale, 0, 7 * scale, 0, () => lampPost(d, { h: 3.45 })));
    return true;
  }
  // Larger public buildings take their lots before the smaller houses.
  if (i !== 1) {
    const ranges = {
      0: [924, 1240, -224, 32],
      2: [1300, 1750, -453, 452],
      3: [878, 1040, 45, 166],
      4: [932, 1172, -119, 59],
      6: [833, 1245, -192, 191],
      7: [832, 1221, -202, 204],
    };
    const [xmin, b, f, h] = ranges[i],
      target = [2, 0, 3, 3, 6, 0, 3, 4][i];
    stats.courts = [];
    for (let j = 0; j < 2500 && stats.courts.length < target; j++) {
      const x = r.range(xmin, b),
        z = r.range(f, h),
        pad = i === 3 ? 6.6 : 11.8;
      if (reserved(x, z) || !safe(x, z) || !open(x, z, pad)) continue;
      const ys = [
        [-1, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
      ].map(([a, b]) => c.h(x + a * pad, z + b * pad));
      if (Math.max(...ys) - Math.min(...ys) > 2.6 || Math.min(...ys) < 2.6) continue;
      const y = Math.max(c.h(x, z), ...ys) + 0.1,
        a = r.range(-0.23, 0.23),
        g = c.geo(x, z),
        d = c.detail(x, z);
      c.block(x, z, pad, pad, a, y + (i === 0 ? 26 : 17));
      added.push(blocks.at(-1));
      c.clear(x, z, pad, pad);
      g.at(x, y, z, a, () => d.at(x, y, z, a, () => court(g, d, i, stats.courts.length)));
      stats.courts.push([x, y, z]);
    }
  }
  // Short runs share a street bearing. Leave cross alleys and courtyards between runs.
  const areas = [
    [
      [913, 1244, -218, 27],
      [970, 1100, 43, 123],
    ],
    [[1000, 2150, -673, 712]],
    [[1290, 1799, -462, 462]],
    [[835, 1068, 15, 211]],
    [[893, 1210, -142, 147]],
    [],
    [[820, 1260, -211, 214]],
    [[812, 1240, -223, 223]],
  ][i];
  for (let [x0, x1, z0, z1] of areas) {
    const pitch = [26, 31, 26, 33, 45, 0, 30, 30][i];
    for (let z = z0 + r() * 9; z < z1; z += pitch + r.range(-4, 5)) {
      for (let x = x0 + r() * 18; x < x1; ) {
        let a = i === 1 && z > 404 ? 0.3 * Math.sin(x * 0.016) : i === 4 || i === 3 ? r.range(-0.47, 0.47) : 0;
        const side = r() < 0.5 ? 1 : -1,
          n = r.int(2, 6),
          s = r.range(0.86, 1.22),
          step = 13.13 * s;
        if (i === 1 && z > 500 && Math.sin(x * 0.021) + Math.cos(z * 0.034) > 0.42) {
          x += 61;
          continue;
        }
        for (let j = 0; j < n && x < x1; j++, x += step * Math.cos(a))
          place(x, z - j * step * Math.sin(a), a + (side < 0 ? P : 0), s);
        x += r.range(8, 33);
      }
    }
    for (let j = 0; j < (i === 1 ? 3600 : 400); j++) {
      let x = r.range(x0, x1),
        z = r.range(z0, z1);
      if (reserved(x, z) || !safe(x, z) || !open(x, z, 4.7) || Math.abs(c.h(x + 4, z) - c.h(x - 4, z)) > 1.1)
        continue;
      const y = c.h(x, z) + 0.18,
        g = c.geo(x, z),
        d = c.detail(x, z);
      box(g, stone, x, y - 0.84, z, 7, 0.85, 6);
      box(g, lawn, x, y + 0.01, z, 6.71, 0.23, 5.69);
      c.add(
        i === 4 ? 'broad' : i === 6 || i === 2 ? 'olive' : 'broad2',
        x,
        y + 0.24,
        z,
        r() * T,
        r.range(0.75, 1.35),
      );
      for (let a of [-1, 1]) c.add('flowers', x + a * 2, y + 0.24, z + 1.6, r() * 6, 1.2);
      d.at(x, y + 0.02, z - 3.61, P, () => bench(d));
      if (j % 3 === 0) d.at(x + 3, y, z - 3, 0, () => lampPost(d));
      c.block(x, z, 3.5, 3, 0, y + 0.24);
      added.push(blocks.at(-1));
      stats.gardens++;
    }
  }
  // Narrow planted plots continue the settlement into the surrounding countryside.
  if ([2, 3, 4, 7].includes(i)) {
    const [xmin, b, f, h] = {
      2: [1300, 1680, 472, 638],
      3: [840, 1070, 28, 202],
      4: [700, 1200, -238, 197],
      7: [748, 1295, -293, 285],
    }[i];
    for (let j = 0; j < 500; j++) {
      const x = r.range(xmin, b),
        z = r.range(f, h);
      if (!open(x, z, 11) || !safe(x, z) || Math.abs(c.h(x - 9, z) - c.h(x + 9, z)) > 4) continue;
      const g = c.geo(x, z),
        d = c.detail(x, z),
        n = r.int(3, 6);
      for (let u = 0; u < n; u++) {
        const Z = z - 6 + u * 2.4,
          Y = c.h(x, Z);
        if (Y < 2.9) continue;
        if (i === 4) {
          for (let v = -4; v <= 4; v++) {
            let X = x + v * 2.2;
            if (u === 0 || u === n - 1) {
              let y = c.h(X, Z);
              box(g, wood, X, y - 0.25, Z, 0.13, 1.34, 0.13);
              if (v < 4)
                for (let t of [0.42, 0.89])
                  rod(g, wood, [X, y + t, Z], [X + 2.2, c.h(X + 2.2, Z) + t, Z], 0.049, 4);
            }
            if (v === 0 && u === 2)
              cyl(g, S([0.55, 0.34, 0.09], M.THATCH), X, c.h(X, Z) - 0.25, Z, 1.9, 2.66, 10, 0.54);
          }
        } else
          for (let v = -4; v <= 4; v++) {
            const X = x + v * 2.15,
              y = c.h(X, Z);
            if (y < 2.5) continue;
            if (i === 7) {
              for (let t = 0; t < 9; t++) {
                const a = t * 2.4;
                g.style(S([0.058, 0.23, 0.17], M.FOLIAGE));
                g.triangle(
                  [X - 0.16, y - 0.12, Z],
                  [X + 0.16, y - 0.12, Z + 0.14],
                  [X + Math.sin(a) * 0.93, y + 0.91 + 0.35 * Math.cos(t), Z + Math.cos(a) * 0.93],
                );
              }
            } else {
              box(g, shade, X, y - 1.2, Z, 2.16, 1.21, 2.31);
              c.add(i === 2 ? 'olive' : 'scrub', X, y, Z, r() * T, i === 2 ? 0.34 : 0.89);
            }
          }
      }
      added.push({ x, z, c: 1, s: 0, hw: 11, hd: 9 });
      blocks.push({ ...added.at(-1), r: 14.3, top: c.h(x, z) + 1.4 });
    }
  }
  return free;
}
function court(g, d, i, k) {
  const w = i === 3 ? 12 : 22;
  box(g, shade, 0, -3, 0, w, 2.86, w);
  box(g, pave, 0, -0.14, 0, w, 0.14, w);
  for (let j = 0; j < 16; j++) box(g, stone, 0, -0.17 * (j + 1), w / 2 + 0.15 + j * 0.3, 3, 0.17, 0.3);
  if (i === 0) {
    // Timber drum pavilion, with diminishing galleries under swept grey roofs.
    for (let j = 0; j < (k ? 3 : 5); j++) {
      const y = j * 3.93,
        b = 13 - j * 1.94;
      for (let a of [-1, 1])
        for (let l = -2; l <= 2; l++) cyl(g, wood, l * b * 0.24, y, a * b * 0.48, 0.21, 3.21, 9);
      if (j) box(g, wine, 0, y - 0.64, 0, b * 0.84, 3.65, b * 0.84);
      g.at(0, y, 0, 0, () =>
        hipRoof(g, b, b, 2.91, 2.32, 1.56, slate, { curve: 1.6, flare: 1.24, ridgeFrac: 0.08, seg: 9 }),
      );
      for (let a of [-1, 1]) lanternPaper(d, a * b * 0.48, y + 2.48, b * 0.51, { r: 0.36 });
    }
    cyl(g, gold, 0, k ? 12.91 : 20.77, 0, 0.32, 2.4, 9, 0.04);
  } else if (i === 2) {
    // Murano furnace, campanile and little brick loggia alternate on the lagoon.
    box(g, k ? rose : ochre, 0, 0, -2, 15, 7, 10);
    g.at(0, 0, -2, 0, () => gableRoof(g, 15, 10, 7, 3, 0.44, red, { gable: cream }));
    if (k === 0) for (let x of [-4, 4]) cyl(g, rose, x, 4, -4, 1.44, 12, 12, 0.73);
    else {
      box(g, rose, -5, 0, 5, 4.4, 15, 4.4);
      for (let a of [-1, 1]) box(g, glass, -5 + a, 11, 7.24, 0.9, 2.8, 0.14);
      cyl(g, green, -5, 15, 5, 3.34, 4, 4, 0.08);
    }
    doorAt(g, 0, 3, 2.06, 2.83, { color: green.c, frame: cream.c });
    for (let a of [-1, 1]) {
      windowAt(g, a * 3.4, 1.65, 3, 1.42, 1.77, { frame: cream.c, shutter: green.c });
      g.at(a * 7.5, 0, -2, (a * P) / 2, () => {
        for (let j of [-2.6, 0, 2.6])
          for (let h of [1.72, 5.24]) windowAt(g, j, h, 0, 1.18, 1.65, { frame: cream.c, shutter: green.c });
      });
      d.at(a * 4.3, 0, 6.4, 0, () => {
        umbrella(d, wine.c, { r: 1.51 });
        table(d, 0.72);
        for (let j of [-1, 1]) d.at(j, 0, 0, (j * P) / 2, () => chair(d, wood));
      });
    }
    for (let x of [-6, -2, 2, 6]) {
      column(g, x, 5, 3.46, 0.22);
      windowAt(g, x, 5.3, 3, 1.44, 2.14, { frame: ivory.c });
    }
    box(g, cream, 0, 3.4, 4.4, 14, 0.34, 3.2);
  } else if (i === 4) {
    // Hayloft on mushroom-shaped stone piers and an attached open wood shed.
    for (let x of [-5, 0, 5])
      for (let z of [-4, 4]) {
        cyl(g, stone, x, 0, z, 0.42, 1.6, 9);
        cyl(g, shade, x, 1.6, z, 0.85, 0.21, 11);
      }
    for (let j = 0; j < 15; j++)
      box(g, j % 2 ? wood : umber, 0, 1.81 + j * 0.25, 0, 12 + (j % 2) * 0.32, 0.249, 9.5);
    gableRoof(g, 12, 9.5, 5.56, 3.5, 1.43, wood, { gable: wood });
    box(g, iron, 0, 2.04, 4.79, 2.1, 2.8, 0.12);
    for (let j = 0; j < 11; j++) box(g, wood, 0, j * 0.17, 8 - j * 0.3, 1.88, 0.17, 0.3);
    for (let j = 0; j < 23; j++)
      rod(
        d,
        wood,
        [6.6, 0.16 + Math.floor(j / 6) * 0.29, (j % 6) * 0.34],
        [9, 0.16 + Math.floor(j / 6) * 0.29, (j % 6) * 0.34],
        0.145,
        8,
      );
  } else if (i === 3) {
    for (let a of [-1, 1]) {
      awning(g, a * 3, 2.55, -2, 4.4, 4, 0.32, a < 0 ? wine : ochre);
      box(g, wood, a * 3, 0, 1, 4, 0.9, 0.91);
      for (let j = 0; j < 18; j++)
        box(g, [wine, blue, ochre, cream][(j + k) % 4], a * 3 - 1.7 + j * 0.2, 0.41, 1.48, 0.198, 0.53, 0.1);
    }
    laundry(d, [-5, 3, -2], [5, 3, -2], rng(230 + k), { colors: [wine.c, ochre.c, blue.c, cream.c] });
  } else {
    // Ottoman shaded courtyard with a fountain, or a Mexican portales market.
    const wall = i === 6 ? stone : [ochre, rose, teal, cream][k];
    for (let a = 0; a < 3; a++)
      g.at(0, 0, 0, ((a - 1) * P) / 2, () => {
        box(g, wall, 0, 0, -9, 15, 4.7, 3);
        for (let x of [-5.4, -1.8, 1.8, 5.4]) {
          doorAt(g, x, -7.5, 1.65, 2.6, { color: i === 6 ? wood.c : green.c, frame: cream.c, step: false });
          g.at(x, 0, -6.45, 0, () => crate(g, 1.3, 0.79, 0.68));
          for (let j = -2; j <= 2; j++) {
            g.style(j % 2 ? ochre : wine);
            g.sphere(x + j * 0.2, 0.88, -6.45, 0.13, 0.12, 0.14, 6, 4);
          }
        }
        for (let j = -2; j <= 2; j++) box(g, cream, j * 3.6, 0, -5.6, 0.36, 2.14, 0.43);
        for (let j = -2; j < 2; j++) vault(g, cream, j * 3.6 + 1.8, 2.13, -5.6, 1.62, 0.45, 1.88, 13, null);
        box(g, red, 0, 4, -8, 15, 0.29, 5.4);
      });
    cyl(g, ivory, 0, 0, 0, 3, 0.64, 12);
    cyl(g, teal, 0, 0.64, 0, 2.74, 0.05, 12);
    cyl(g, stone, 0, 0.69, 0, 0.49, 2.32, 12, 0.22);
    if (i === 6) {
      g.style(slate);
      g.sphere(0, 4.7, -8, 3, 2.5, 2.6, 16, 7);
    }
    for (let a of [-1, 1])
      d.at(a * 6, 0, 6, 0, () => {
        umbrella(d, k % 2 ? wine.c : ochre.c, { r: 2 });
        table(d, 0.8);
      });
  }
}
