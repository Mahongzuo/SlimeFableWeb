import { M, Geo } from '../../world/geo.js';
import { S, windowAt, doorAt, table, chair, umbrella, pot, bench, awning, flatRoof } from '../../world/kit.js';
import { rng } from '../../lib/math.js';
import { propMaterial } from '../../render/props.js';
import { fadeRange } from '../../world/instances.js';
import { front, level, crossStreets, coves, stairZ, lots, coastZ, shoreX } from './layout/oia.js';
import { box, cyl, rod, vault, stone, ivory, wood, iron, glass } from './masonry.js';
const white = S([0.91, 0.9, 0.84], M.PLASTER),
  sand = S([0.86, 0.69, 0.49], M.PLASTER),
  blush = S([0.86, 0.57, 0.44], M.PLASTER),
  blue = S([0.024, 0.16, 0.53], M.PAINT),
  mint = S([0.046, 0.34, 0.33], M.PAINT),
  aqua = S([0.013, 0.47, 0.62], M.PLAIN),
  linen = S([0.94, 0.84, 0.64], M.FABRIC),
  leaf = S([0.065, 0.24, 0.049], M.FOLIAGE),
  lamp = S([1, 0.59, 0.17], M.LAMP, 0, 1.6);
const palette = [
  [0.82, 0.016, 0.22],
  [0.71, 0.018, 0.44],
  [0.97, 0.17, 0.039],
  [0.71, 0.38, 0.78],
];
export const churches = [
  [-296, 0],
  [-212, 1],
  [-154, 2],
  [-116, 0],
  [-96, 1],
  [-76, 0],
  [-23, 1],
  [18, 2],
  [69, 0],
  [133, 1],
];
export const mills = [
  [-241, 0],
  [-155, 0],
  [90, 0],
  [121, 2],
];
export function plot(z, i) {
  return [front(z) - 34 * i - 22, level(i), z];
}
function pergola(g, x, y, z, w, d, kind) {
  g.at(x, y, z, 0, () => {
    const frame = kind === 1 ? white : wood;
    for (let a of [-1, 1]) {
      for (let b of [-1, 1]) {
        box(g, frame, (a * w) / 2, 0, (b * d) / 2, 0.155, 2.81, 0.155);
        rod(g, frame, [(a * w) / 2, 2.01, (b * d) / 2], [a * (w / 2 - 0.65), 2.69, (b * d) / 2], 0.062, 4);
      }
      box(g, frame, 0, 2.68, (a * d) / 2, w + 0.55, 0.18, 0.21);
    }
    if (kind === 2) {
      g.style(linen);
      g.card([-w / 2, 2.79, -d / 2], [w / 2, 2.83, -d / 2], [w / 2, 2.75, d / 2], [0, 2.42, 0]);
      g.card([-w / 2, 2.8, -d / 2], [0, 2.42, 0], [w / 2, 2.75, d / 2], [-w / 2, 2.86, d / 2]);
    } else for (let i = 0; i <= 14; i++) box(g, frame, w * (i / 14 - 0.5), 2.87, 0, 0.095, 0.11, d + 0.68);
    if (kind === 1)
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 8; k++) {
          let x = w * ((j + k / 8) / 3 - 0.5),
            h = (t) => 2.99 - 0.24 * Math.sin((t * Math.PI) / 8);
          g.style(linen);
          g.card(
            [x, h(k), -d / 2],
            [x, h(k), d / 2],
            [x + w / 24, h(k + 1), d / 2],
            [x + w / 24, h(k + 1), -d / 2],
          );
        }
      }
  });
}
// Reuse flower clusters across courtyards. Preserve their colour masses at aerial distances.
function gardens(c) {
  for (let k = 0; k < 4; k++)
    c.world.defineSet(
      'oiaBloom' + k,
      [
        [0, 68, 75, 6],
        [68, 650, 150, 8],
        [650, 1e9, 360, 8],
      ].map(([near, far, cell, shadow], lod) => {
        const g = new Geo(),
          r = rng(780 + k);
        for (let j = 0; j < 7; j++) {
          let x = r.range(-0.41, 0.41),
            z = r.range(-0.29, 0.29),
            y = r.range(-0.17, 0.18);
          g.style(j < 3 ? leaf : S(palette[k], M.FOLIAGE));
          g.sphere(x, y, z, 0.38, 0.31, 0.34, lod ? 5 : 7, lod ? 3 : 5);
          if (!lod)
            for (let l = 0; l < 10; l++) {
              let a = r() * Math.PI * 2;
              g.style(l % 4 ? S(palette[k], M.FOLIAGE) : leaf);
              g.sphere(
                x + 0.35 * Math.sin(a),
                y + r.range(-0.16, 0.25),
                z + 0.32 * Math.cos(a),
                0.096,
                0.077,
                0.09,
                4,
                3,
              );
            }
        }
        return {
          geometry: g.build(),
          near,
          far,
          cell,
          shadow,
          size: 2,
          material: propMaterial({ instanced: true, lod: fadeRange(near, far) }),
        };
      }),
    );
}
function basin(c, g, X, Y, Z, x, z, w, d, round, offset = () => 0) {
  const outline = [];
  for (let i = 0; i < 4; i++)
    for (let k = 0; k <= 6; k++) {
      const a = ((i + k / 6) * Math.PI) / 2,
        rx = i === 0 || i === 3 ? 1 : -1,
        rz = i < 2 ? 1 : -1;
      outline.push([
        x + rx * (w / 2 - round) + round * Math.cos(a),
        z + rz * (d / 2 - round) + round * Math.sin(a),
      ]);
    }
  g.style(white);
  g.prism(outline, 0, 0.58);
  g.style(aqua);
  g.prism(outline, 0.58, 0.64);
  for (let i = 0; i < outline.length; i++) {
    const [a, b] = outline[i],
      [e, f] = outline[(i + 1) % outline.length];
    rod(g, ivory, [a, 0.81, b], [e, 0.81, f], 0.105, 6);
    rod(g, aqua, [a, 0.68, b], [e, 0.68, f], 0.096, 6);
  }
  c.world.water.pond(
    5,
    'lagoonPool',
    outline.map(([a, b]) => [X + b, Z - a + offset(X + b)]),
    Y + 0.77,
  );
  for (let a of [-0.25, 0.25]) {
    g.style(iron);
    g.tube(
      [
        [x + a, 0.64, z - d / 2 + 0.36],
        [x + a, 1.31, z - d / 2 + 0.36],
        [x + a, 1.4, z - d / 2],
        [x + a, 0.1, z - d / 2 - 0.24],
      ],
      0.029,
      7,
    );
  }
}
export function buildHotels(c, { barrelVault, archedBlueDoor, sunLounger }) {
  gardens(c);
  const r = rng(57233),
    stats = { suites: 0, pools: 0, pergolas: 0, gardens: 0 };
  c.world.oiaStats = stats;
  const flower = (x, y, z, k, s = 1) => c.add('oiaBloom' + k, x, y, z, r() * 6.28, s);
  for (let i = 0; i < 4; i++) {
    const reserved = [
      ...crossStreets.map((z) => [z - 4, z + 4]),
      ...churches
        .concat(mills)
        .filter((a) => a[1] === i)
        .map(([z]) => [z - 9, z + 9]),
    ].sort((a, b) => a[0] - b[0]);
    let from = -302;
    for (let [lo, hi] of [...reserved, [169, 172]]) {
      let span = lo - from,
        n = span < 12 ? 0 : Math.max(1, Math.floor(span / r.range(14, 19)));
      for (let j = 0; j < n; j++) {
        let z = from + (span * (j + 0.5)) / n,
          w = Math.min(23, span / n - r.range(0.88, 3.2));
        suite(i, z, w, r.int(0, 7));
      }
      if (!n && span > 4) garden(i, (lo + from) / 2, span);
      from = Math.max(from, hi);
    }
  }
  // Rooms cut into the cliff form unequal clusters below the public rim.
  for (const site of coves) {
    const [z, w, count] = site,
      sz = stairZ(site);
    for (const [j, { start, y, n, drop, run, depth, X, Y, W, Z, shift, shear }] of lots[
      coves.indexOf(site)
    ].entries()) {
      const g = c.geo(X, Z),
        d = c.detail(X, Z),
        k = r.int(0, 3);
      const first = g.n,
        small = d.n,
        offset = (x) => shift + shear * (x - start);
      const vine = (x, y, z, k, s) => flower(x, y, z + offset(x), k, s);
      const skin = r.pick([white, white, white, sand, blush]),
        trim = r.pick([mint, blue, wood]),
        room = W - 4.5;
      // Each projecting slab also forms the roof of the next cave. Chamfer exposed corners.
      const poly = [
        [start, Z - W / 2],
        [X - 2, Z - W / 2],
        [X, Z - W / 2 + 2],
        [X, Z + W / 2],
        [start, Z + W / 2],
      ];
      g.style(S([0.24, 0.115, 0.065], M.ROCK));
      g.prism(poly, Y - 27, Y - 3.63);
      g.style(white);
      g.prism(poly, Y - 3.63, Y);
      for (let l = 0; l < n; l++) {
        const xx = start + (l + 0.5) * 0.37,
          dy = drop - (l + 1) * 0.17;
        box(g, white, xx, Y - 0.08, sz, 0.37, dy + 0.08, 2.38);
        box(g, skin, xx, Y + dy, sz + 1.11, 0.37, 0.69, 0.16);
        if (l % 7 === 3) vine(xx, Y + dy + 0.71, sz + 1.1, k, 0.53);
      }
      const A = start + Math.min(6.6, depth * 0.41),
        B = Z - 1.38,
        angle = Math.PI / 2 + r.range(-0.16, 0.16);
      g.at(A, Y, B, angle, () => {
        box(g, skin, 0, -0.08, -2.65, room, 3.61, 5.3);
        const bays = Math.max(1, Math.floor(room / 3.7)),
          bw = room / bays;
        for (let l = 0; l < bays; l++) {
          const a = (l + 0.5) * bw - room / 2;
          archedBlueDoor(g, a, 0, 0, 1.46, 2.48, trim, white);
          box(g, skin, a - bw / 2 + 0.14, 0, 1, 0.28, 2.06, 2);
          vault(g, skin, a, 2.06, 1.78, (bw - 0.29) / 2, 0.45, Math.max(1.78, bw / 2), 14, null);
        }
        box(g, skin, room / 2 - 0.13, 0, 1, 0.26, 2.06, 2);
        box(g, white, 0, 3.51, 0.84, room, 0.34, 2.52);
        if (k === 0 || k === 3) {
          const w = room * (k === 0 ? 0.68 : 0.94);
          box(g, skin, 0.1, 3.53, -2.13, w, 3.13, 4.45);
          for (let a of [-0.27, 0.27])
            windowAt(g, 0.1 + w * a, 5.06, 0.095, Math.min(1.21, w * 0.31), 1.34, {
              frame: trim.c,
              shutter: trim.c,
            });
          if (k === 0) barrelVault(g, w, 4.44, 6.66, 1.31, white, 16);
          else box(g, white, 0.1, 6.66, -2.13, w + 0.24, 0.19, 4.63);
        } else if (k % 2) barrelVault(g, room * 0.69, 5.24, 3.53, 1.75, white, 16);
        else pergola(g, 0, 3.53, -2.6, room * 0.72, 3.7, k === 2 ? 1 : 0);
      });
      stats.suites++;
      if (k !== 3 && room > 5.1) {
        const pw = Math.min(W - 5, r.range(5.1, 12)),
          pd = Math.min(depth * 0.27, r.range(2.7, 5.4));
        g.at(X, Y, B, Math.PI / 2, () =>
          basin(c, g, X, Y, B, 0.36, -pd / 2 - 0.65, pw, pd, k % 2 ? 0.51 : pd * 0.46, offset),
        );
        stats.pools++;
      } else {
        g.at(X - 4, Y, B, 0.3, () => pergola(g, 0, 0, 0, 5, room * 0.68, 2));
        stats.pergolas++;
      }
      for (let a of [-1, 1]) d.at(A + 4.45, Y, B + a * 0.78, Math.PI / 2 + 0.16 * a, () => sunLounger(d));
      for (let l = 0; l < 13; l++)
        vine(A + 1.8, Y + 3.88 - r() ** 5 * 1.1, B + room * (l / 13 - 0.49), k, r.range(0.55, 1.29));
      for (let l = 0; l < 8; l++)
        vine(X + 0.08, Y - 0.15 - l * 0.41, Z + W * 0.38 + 0.28 * Math.sin(l), k, 1.14 - l * 0.078);
      c.add('olive', A + 3, Y, B - room * 0.41 + offset(A + 3), r() * 6, 0.7);
      // Sculpted lime parapet with a rounded crest and raised ends.
      for (let l = 0; l < 24; l++) {
        const t = (l + 0.5) / 24,
          z = Z - W / 2 + 1.88 + t * (W - 4.67),
          h = 0.38 + 0.68 * Math.abs(2 * t - 1) ** 3;
        box(g, white, X - 0.19, Y, z, 0.32, h, (W - 4.67) / 24);
        rod(g, white, [X - 0.19, Y + h, z - (W - 4.67) / 48], [X - 0.19, Y + h, z + (W - 4.67) / 48], 0.16, 7);
      }
      if (j === count - 1) box(g, white, X - 0.14, Y, sz, 0.23, 0.81, 2.59);
      c.lamp(A + 2.3, Y + 1.85, B + offset(A + 2.3), [1, 0.49, 0.14], 7, 1.9);
      for (let b of [-1, 1]) {
        box(d, lamp, A + 2.08, Y + 2.26, B + b * room * 0.39, 0.16, 0.32, 0.16);
        d.at(X - 1.4, Y, B + b * (room * 0.46), 0, () => pot(d, 1.36, white));
      }
      if (j === count - 1 || k === 1) {
        for (let a = 0; a < 14; a++) {
          let q = a / 13;
          vine(X + 0.06, Y + 0.28 + Math.sin(q * 3.14) * 0.48, Z - W / 2 + 0.7 + q * (W - 4), k, 0.88);
        }
      }
      // Each flight follows a new bearing. Both ends share the adjoining landing offset.
      for (const [mesh, begin] of [
        [g, first],
        [d, small],
      ])
        for (let v = begin * 3; v < mesh.n * 3; v += 3) {
          mesh.pos[v + 2] += offset(mesh.pos[v]);
          const nx = mesh.nor[v] - shear * mesh.nor[v + 2],
            len = Math.hypot(nx, mesh.nor[v + 1], mesh.nor[v + 2]) || 1;
          mesh.nor[v] = nx / len;
          mesh.nor[v + 1] /= len;
          mesh.nor[v + 2] /= len;
        }
    }
  }
  // Older cave homes occupy pockets between hotel courts. The lower slopes thin into scrub.
  const homes = [],
    lotsFlat = lots.flat();
  const occupied = (x, z, pad) =>
    lotsFlat.some(
      (p) =>
        x > p.start - pad &&
        x < p.X + pad &&
        Math.abs(z - p.Z - p.shift - p.shear * (x - p.start)) < p.W / 2 + pad,
    ) || homes.some((h) => Math.hypot(x - h.x, z - h.z) < h.r + pad);
  for (let j = 0; j < 2450; j++) {
    const z = r.range(-166, 168),
      t = r.range(6, 156),
      x = front(z) + t,
      y = c.h(x, z),
      R = r.range(3.4, 6.4);
    if (y < 24 || Math.abs(z - coastZ(x - shoreX)) < R + 3 || occupied(x, z, R) || r() > 1 - (t / 156) ** 1.48)
      continue;
    if (t > 95 && !lotsFlat.some((p) => Math.hypot(x - p.X, z - p.Z) < 25)) continue;
    const g = c.geo(x, z),
      d = c.detail(x, z),
      a = Math.PI / 2 + r.range(-0.55, 0.55),
      w = R * 1.42,
      h = r.range(2.9, 4.1),
      Y = y + r.range(0.5, 2.3),
      k = r.int(0, 4),
      s = r.pick([white, white, white, sand, blush]),
      trim = r.pick([blue, mint, wood]);
    homes.push({ x, z, r: R });
    stats.cottages = (stats.cottages || 0) + 1;
    g.at(x, Y, z, a, () => {
      box(g, white, 0, -9, 0, w + 0.42, 9, R * 1.72);
      box(g, s, 0, 0, -R * 0.29, w, h, R * 1.06);
      archedBlueDoor(g, -w * 0.18, 0, R * 0.24, 1.12, 2.26, trim, white);
      windowAt(g, w * 0.25, 1.63, R * 0.24, 1.04, 1.22, { frame: trim.c, shutter: trim.c });
      box(g, lamp, 0.15, 2.29, R * 0.24 + 0.15, 0.17, 0.26, 0.18);
      if (k === 0) barrelVault(g, w, R * 1.05, h, 1.38, white, 16);
      else if (k === 1) pergola(g, 0, h, -R * 0.28, w * 0.86, R * 0.79, 1);
      else if (k === 2) {
        cyl(g, white, 0, h, -R * 0.29, w * 0.37, 0.92, 18);
        g.style(white);
        g.sphere(0, h + 0.89, -R * 0.29, w * 0.37, 1.46, w * 0.37, 18, 7);
      } else {
        box(g, white, w * 0.1, h, -R * 0.34, w * 0.7, 2.96, R * 0.81);
        windowAt(g, w * 0.13, h + 1.58, R * 0.065, 1.23, 1.31, { frame: trim.c, shutter: trim.c });
      }
      for (let b of [-1, 1]) box(g, white, b * w * 0.32, 0, R * 0.84, w * 0.34, 0.78, 0.21);
    });
    c.lamp(x + 1, Y + 1.8, z, [1, 0.5, 0.19], 5, 1.34);
    d.at(x, Y, z, a, () => d.at(-w * 0.33, 0, R * 0.61, 0, () => pot(d, 1.12)));
    for (let k = 0; k < 4; k++)
      flower(x + Math.sin(a) * R * 0.82, Y + 0.82, z + Math.cos(a) * R * 0.82 + w * 0.16 + k * 0.43, 1, 0.77);
  }
  // Short side streets grow across the contours. Small rooms, planted roofs and
  // service stairs occupy narrow recesses that cannot take another full villa.
  const side = rng(37822);
  stats.annexes = 0;
  for (let j = 0; j < 7900; j++) {
    const z = side.range(-167, 168),
      t = side.range(6, 133),
      x = front(z) + t,
      R = side.range(2.12, 4.3);
    if (Math.abs(z - coastZ(x - shoreX)) < R + 3.5 || occupied(x, z, R + 0.18)) continue;
    const near = lotsFlat.find(
      (p) => Math.abs(x - (p.X + p.start) / 2) < 20 && Math.abs(z - p.Z - p.shift) < p.W / 2 + 14,
    );
    if (!near || (t > 112 && side() > 0.14)) continue;
    const y = c.h(x, z),
      Y = Math.max(y + 1, Math.min(y + 5.4, near.Y - side.range(1, 4))),
      g = c.geo(x, z);
    if (y < 26) continue;
    const a = 1.57 + side.range(-0.74, 0.74),
      w = R * 1.4,
      k = side.int(0, 4),
      h = side.range(2.6, 3.75);
    homes.push({ x, z, r: R });
    stats.annexes++;
    g.at(x, Y, z, a, () => {
      box(g, stone, 0, -12, 0, w, 10, w);
      box(g, white, 0, -2, 0, w, 2, w);
      if (k < 3) {
        box(g, white, -w * 0.09, 0, -w * 0.18, w * 0.79, h, w * 0.62);
        archedBlueDoor(g, -w * 0.15, 0, w * 0.13, 0.98, 2.01, k === 1 ? wood : blue, white);
        if (k === 2) barrelVaultAt();
        function barrelVaultAt() {
          g.at(-w * 0.09, 0, -w * 0.18, 0, () => barrelVault(g, w * 0.79, w * 0.62, h, 1.1, white, 12));
        }
        if (k === 0) pergola(g, -w * 0.09, h, -w * 0.18, w * 0.7, w * 0.54, 0);
        box(g, lamp, w * 0.17, 1.85, w * 0.13 + 0.08, 0.12, 0.23, 0.14);
        for (let n = 0; n < 10; n++)
          box(g, white, w * 0.4, -0.04, w * 0.48 - n * w * 0.09, w * 0.19, 0.04 + n * 0.17, w * 0.09);
      } else {
        cyl(g, white, 0, 0, 0, R * 0.61, 0.54, 16);
        c.add(k === 4 ? 'olive' : 'cypress', x, Y + 0.51, z, a, side.range(0.5, 0.91), null, 0, 0.5);
      }
      for (let b of [-1, 1]) box(g, white, b * w * 0.33, 0, w * 0.47, w * 0.32, 0.66, 0.18);
    });
    for (let l = 0; l < 4; l++) {
      const u = w * 0.34,
        v = w * 0.47;
      c.add(
        'oiaBloom' + (j % 4),
        x + Math.cos(a) * u + Math.sin(a) * v,
        Y + 0.8 - l * 0.39,
        z - Math.sin(a) * u + Math.cos(a) * v,
        a,
        0.89 - l * 0.08,
        null,
        0,
        0.5,
      );
    }
    c.lamp(x + 1, Y + 1.7, z, [1, 0.42, 0.09], 5, 1.66);
  }
  for (let l = 0; l < 6200; l++) {
    const z = r.range(-169, 172),
      x = front(z) + r.range(8, 251),
      y = c.h(x, z);
    if (y < 1.8 || Math.abs(z - coastZ(x - shoreX)) < 4.3 || occupied(x, z, 1.3)) continue;
    if (r() < 0.39) {
      const s = r.range(0.45, 3.7);
      c.add(r.pick(['rock2', 'rock']), x, y - s * 0.21, z, r() * 6, [s, s * 0.71, s * 0.88], [0.28, 0.155, 0.09]);
    } else c.add(r.pick(['drybush', 'scrub', 'bush']), x, y - 0.23, z, r() * 6, r.range(0.55, 2.25));
  }
  // Shaded passages and planted belvederes interrupt the long open lanes.
  for (let i = 1; i < 4; i++)
    for (let z = -294 + r() * 16; z < 164; z += r.range(13, 36)) {
      if (crossStreets.some((a) => Math.abs(a - z) < 8)) continue;
      const x = front(z) - 34 * i,
        y = level(i),
        g = c.geo(x, z),
        slope = (front(z + 2) - front(z - 2)) / 4;
      if (r() < 0.47) {
        for (let a of [-1, 1])
          for (let b of [-1, 1]) box(g, white, x - 3 + a * 2.87 + b * 2 * slope, y, z + b * 2, 0.45, 3.26, 0.44);
        box(g, white, x - 3, y + 3.25, z, 9.7, 0.39, 4.6);
        box(g, sand, x - 3.2, y + 3.64, z, 6.7, 2.85, 4.05);
        g.at(x + 0.15, y + 3.64, z, Math.PI / 2, () => {
          windowAt(g, 0, 1.45, 0, 1.42, 1.43, { frame: blue.c, shutter: blue.c });
          barrelVault(g, 3.99, 6.69, 2.85, 1.34, white, 16);
        });
        for (let j = 0; j < 9; j++) flower(x + 1.79, y + 3.62 - r() * 0.65, z - 2 + j * 0.5, i, 1.12);
      } else {
        c.add('olive', x - 0.39, y + 0.8, z, r() * 6, r.range(0.76, 1.26));
        for (let j = 0; j < 13; j++) {
          let a = z + j * 0.38 - 2;
          flower(front(a) - 34 * i, y + 0.69 - r() ** 3 * 2.5, a, i, 1.43);
        }
      }
    }
  function garden(i, z, w) {
    const [x, y] = plot(z, i),
      g = c.geo(x, z);
    stats.gardens++;
    for (let k = 0; k < 2; k++) {
      box(g, white, x + k * 6, y, z, 3, 0.57, w * 0.62);
      c.add('olive', x + k * 6, y + 0.52, z, r() * 6, 0.74);
      flower(x + k * 6 + 1, y + 0.81, z, k, 0.8);
    }
  }
  for (let [z, i] of churches.concat(mills)) {
    const [x, y] = plot(z, i);
    for (let s of [-1, 1]) {
      const g = c.geo(x, z),
        d = c.detail(x, z);
      box(g, white, x + 5, y, z + s * 7.5, 12, 0.58, 0.94);
      for (let k = 0; k < 11; k++) flower(x + k, y + 0.84, z + s * 7.5, i % 4, r.range(0.55, 1));
      c.add('olive', x - 3, y, z + s * 7.5, r() * 6, 0.84);
      d.at(x + 9, y, z + s * 5.8, 0, () => bench(d));
    }
  }
  function suite(i, z, w, k) {
    const [ox, oy] = plot(z, i),
      lift = r.pick([0, 0, 0, 4, 6, 7]),
      y = oy + lift * 0.17,
      x = ox + r.range(-2, -0.9),
      g = c.geo(x, z),
      d = c.detail(x, z),
      m = c.micro(x, z),
      yaw = Math.PI / 2;
    const body = r.pick([white, white, white, white, sand, blush]),
      trim = r.pick([blue, blue, mint, wood]),
      color = r.int(0, 3),
      pool = i === 0 ? k !== 7 : i === 1 ? k < 6 : i === 2 ? k < 4 : k === 1;
    const W = w * 0.5,
      H = 3.42,
      roof = k % 3,
      upper = [1, 3, 4, 6].includes(k),
      set = r.range(-2.5, 1.15);
    stats.suites++;
    c.lamp(x + set + 3.2, y + 1.95, z + W * 0.31, [1, 0.48, 0.15], 6, 1.45);
    c.block(x - 2 + set, z, w / 2, 4.4, yaw, y + (upper ? 8.3 : 5.2));
    const bloom = (a, b, f, s = 1) => flower(x + f, y + b, z - a, color, s);
    g.at(x, y, z, yaw, () =>
      d.at(x, y, z, yaw, () =>
        m.at(x, y, z, yaw, () => {
          if (lift) {
            box(g, body, 0, -lift * 0.17 - 0.14, 2.85, w + 0.12, lift * 0.17 + 0.14, 21.1);
            // Side entry from the alley, recessed into a return along the terrace edge.
            for (let j = 0; j < lift; j++)
              box(g, white, W - 2.3, -lift * 0.17, 13.56 + j * 0.28, 1.48, (lift - j) * 0.17, 0.28);
          }
          // Interlocking volumes leave an outdoor stair up the side to a usable flat roof.
          box(g, body, 0, 0, set - 2, w, H - 0.08, 8.8);
          const face = set + 2.4;
          box(g, white, 0, H - 0.12, set - 2, w + 0.14, 0.12, 8.94);
          const upperW = w * r.range(0.43, 0.72);
          if (upper) {
            box(g, body, -W + upperW / 2, H, set - 3, upperW, 3.15, 6.75);
            if (roof === 1)
              g.at(-W + upperW / 2, 0, set - 3, 0, () => barrelVault(g, upperW, 6.75, H + 3.15, 1.55, white, 14));
            else box(g, white, -W + upperW / 2, H + 3.15, set - 3, upperW + 0.2, 0.23, 6.95);
            g.at(0, H, 0, 0, () =>
              doorAt(g, -W + upperW * 0.32, set + 0.39, 1.05, 2.2, { color: trim.c, frame: ivory.c, step: false }),
            );
            windowAt(g, -W + upperW * 0.72, H + 1.6, set + 0.39, 1.18, 1.24, { frame: trim.c, shutter: trim.c });
          } else if (roof !== 2)
            g.at(-W * 0.32, 0, set - 2, 0, () => barrelVault(g, w * 0.61, 8.78, H, 1.8, white, 14));
          else {
            pergola(g, -W * 0.34, H, set - 2, w * 0.5, 4.3, 1);
            stats.pergolas++;
          }
          archedBlueDoor(g, -W * 0.31, 0, face, 1.32, 2.4, trim, white);
          for (let a of [-0.72, 0.21, 0.58])
            windowAt(g, W * a, 1.65, face, 1.05, 1.38, { frame: trim.c, shutter: trim.c });
          for (let j = 0; j < 19; j++) {
            let h = (19 - j) * 0.18,
              f = face + 0.17 + j * 0.34;
            box(g, white, W - 0.92, 0, f, 1.8, h, 0.34);
            box(g, body, W - 0.12, h, f, 0.2, 0.74, 0.34);
            box(g, stone, W - 0.92, h + 0.001, f, 1.46, 0.016, 0.34);
          }
          box(g, white, 0, H, set - 6.31, w - 0.42, 0.76, 0.18);
          box(g, white, W - 0.09, H, set - 2, 0.18, 0.75, 8.55);
          box(g, white, -W + 0.09, H, set - 2, 0.18, 0.75, 8.55);
          box(g, white, -0.88, H, face - 0.12, w - 2.28, 0.7, 0.18);
          // Distinct patio types: dining trellises, shaded lounges and ceramic plunge pools.
          const px = -W * 0.48,
            pz = face + 2.56,
            pw = Math.min(6.8, W * 0.91);
          pergola(g, px, 0, pz, pw, 4, k % 3);
          stats.pergolas++;
          for (let j = 0; j < 7; j++) bloom(px - pw / 2 + (j * pw) / 6, 2.99, pz + 2, 0.74);
          for (let j = 1; j <= 4; j++) bloom(px - pw / 2, 3 - j * 0.52, pz + 2, 0.72);
          rod(d, wood, [px - pw / 2, 0, pz + 2], [px - pw / 2, 2.9, pz + 2], 0.072);
          for (let j = 0; j < 2; j++) {
            m.at(px + (j ? 1 : -1) * pw * 0.22, 0, pz, 0, () => {
              table(m, 0.58);
              for (let a of [-1, 1]) m.at(0, 0, a * 0.8, a > 0 ? Math.PI : 0, () => chair(m, trim));
            });
          }
          if (pool) {
            stats.pools++;
            basin(
              c,
              g,
              x,
              y,
              z,
              -W * 0.29,
              10.85,
              Math.min(10, W * 1.19),
              k === 0 ? 4.6 : 3.55,
              k % 2 ? 1.58 : 0.38,
            );
            for (let j = 0; j < 2; j++)
              d.at(W * 0.49 + j * 1.17, 0, 11.15, 0, () => {
                sunLounger(d);
                box(d, trim, 0, 0.42, 0.46, 0.64, 0.018, 0.38);
              });
            d.at(W * 0.51, 0, 9.96, 0, () => umbrella(d, linen.c, { r: 1.44, h: 2.43 }));
          } else {
            for (let a of [-1, 1]) {
              let X = a * W * 0.48;
              d.at(X, 0, 10, 0, () => {
                umbrella(d, k % 2 ? trim.c : linen.c, { r: 1.65, h: 2.65 });
                table(d, 0.65);
                for (let b of [-1, 1]) d.at(b, 0, 0, (b * Math.PI) / 2, () => chair(d, trim));
              });
            }
            if (k === 7) {
              awning(g, 0, 2.97, face, 3.9, 1.6, 0.52, linen);
              box(g, wood, 0, 0, face + 1, 3.4, 1, 0.8);
            }
          }
          for (let a of [-1, 1]) {
            box(g, white, a * (W - 0.18), 0, 9.8, 0.31, 0.87, 7);
            box(g, white, a * (W - 0.18), 0, 13.15, 0.84, 0.55, 0.84);
            m.at(a * (W - 0.18), 0.55, 13.15, 0, () => pot(m, 0.95));
            bloom(a * (W - 0.18), 1.18, 13.15, 0.68);
            box(d, iron, a * 1.35 - W * 0.31, 2.1, face + 0.11, 0.17, 0.39, 0.2);
            box(d, lamp, a * 1.35 - W * 0.31, 2.17, face + 0.24, 0.135, 0.23, 0.08);
          }
          if (k % 2 === 0) {
            for (let j = 0; j < 5; j++) bloom(-W + 0.62 + j * 0.68, H + 0.72, face - 0.1, 1.32);
          }
          if (k % 3 === 0) c.add('olive', x + 7.7, y, z + W * 0.64, r() * 6, 0.56);
        }),
      ),
    );
  }
}
