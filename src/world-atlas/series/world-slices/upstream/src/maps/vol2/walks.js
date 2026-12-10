import { M } from '../../world/geo.js';
import { S, pot, bench } from '../../world/kit.js';
import { Path, AACT } from '../../world/life.js';
import { stroll } from '../../world/countries/common.js';
import {
  front,
  level,
  crossStreets,
  bends,
  portFlights,
  laneSteps,
  coves,
  stairZ,
  coastSteps,
  coastZ,
  shoreX,
} from './layout/oia.js';
import { box, rod, cyl, iron, ivory, stone, wood } from './masonry.js';
const lime = S([0.87, 0.85, 0.78], M.PLASTER),
  basalt = S([0.34, 0.24, 0.18], M.ASHLAR),
  paving = S([0.48, 0.43, 0.37], M.COBBLE),
  lamp = S([1, 0.58, 0.21], M.LAMP, 0, 1.7);
const top = (steps, s) => steps.find((t) => s <= t.end + 1e-7)?.h ?? steps.at(-1).h;
export function walkFloor(x, z) {
  const s = x - shoreX;
  if (s >= -2.1 && s <= 218 && Math.abs(z - coastZ(s)) <= 1.21) return 84 + top(coastSteps, s);
  if (z >= -304 && z <= 169.7) {
    const u = front(z) - x;
    for (let i = 0; i < 4; i++) {
      const v = u - i * 34;
      if (v >= 1.46 && v <= 4.7) return level(i);
      for (let cz of crossStreets)
        if (Math.abs(z - cz) <= 1.43 && i < 3) {
          const d = front(cz) - x - i * 34;
          if (d >= 2 && d <= 38) return level(i) + top(laneSteps, d - 9);
        }
    }
  }
  for (let [a, b, c] of bends) if (Math.abs(x - a) <= 1.54 && Math.abs(z - c) <= 1.54) return b;
  for (let { a, b, c, dx, dz, len, steps } of portFlights) {
    const s = (x - a) * dx + (z - c) * dz;
    if (s >= 1.5 && s <= len - 1.5 && Math.abs((x - a) * dz - (z - c) * dx) <= 1.45) return b + top(steps, s - 2);
  }
  return null;
}
function strip(g, style, z0, z1, u0, u1, y, h) {
  g.style(style);
  g.prism(
    [
      [front(z0) - u0, z0],
      [front(z1) - u0, z1],
      [front(z1) - u1, z1],
      [front(z0) - u1, z0],
    ],
    y,
    y + h,
  );
}
function light(g, x, y, z) {
  cyl(g, iron, x, y, z, 0.075, 0.42, 8);
  cyl(g, lamp, x, y + 0.42, z, 0.135, 0.22, 8);
  cyl(g, iron, x, y + 0.64, z, 0.19, 0.1, 8, 0.06);
}
export function buildWalks(c) {
  const life = c.world.life;
  const paths = [];
  for (let i = 0; i < 4; i++) {
    const u = i * 34,
      y = level(i),
      pts = [];
    for (let z = -304; z < 170; z += 2) {
      const g = c.geo(front(z) - u, z),
        d = c.detail(front(z) - u, z);
      // Tapering retaining wall, paved public lane and private forecourt.
      strip(g, i ? lime : basalt, z, z + 2, u, u + 34, y - (i ? 9 : 18), i ? 8.54 : 17.54);
      strip(g, lime, z, z + 2, u, u + 34, y - 0.46, 0.43);
      strip(g, paving, z, z + 2, u + 0.6, u + 5.45, y - 0.03, 0.03);
      strip(g, ivory, z, z + 2, u + 5.45, u + 34, y - 0.03, 0.03);
      strip(g, stone, z, z + 2, u, u + 0.6, y - 0.03, 0.03);
      const gap =
        crossStreets.some((q) => Math.abs(z + 1 - q) < 3) ||
        (!i && coves.some((v) => Math.abs(stairZ(v) - z - 1) < 2.45));
      if (!gap) strip(g, lime, z, z + 2, u, u + 0.42, y, 0.84);
      if (!gap && z % 18 === 0) light(d, front(z + 1) - u - 0.2, y + 0.84, z + 1);
      if (!gap && z % 26 === 0) d.at(front(z + 1) - u - 5.95, y, z + 1, -Math.PI / 2, () => bench(d));
      if (z > -304) pts.push([front(z) - u - 3, y, z]);
    }
    pts.push([front(169) - u - 3, y, 169]);
    paths.push(pts);
    stroll(life, c, ['man', 'woman', 'photog', 'beach'], new Path(c, pts, { closed: false, smooth: false }), 28, {
      lane: 0.84,
    });
    if (i === 3) continue;
    for (let z of crossStreets) {
      const x = front(z) - u,
        g = c.geo(x, z),
        d = c.detail(x, z);
      const route = [
        [x - 3, y, z],
        [x - 9, y, z],
      ];
      for (let [j, t] of laneSteps.entries()) {
        const h = y + t.h,
          len = t.end - t.start,
          cx = x - 9 - (t.start + t.end) / 2;
        if (j) box(g, stone, cx, y + 0.001, z, len, t.h, 4.22);
        for (let a of [-1, 1]) box(g, lime, cx, h + 0.001, z + a * 2.02, len, 0.84, 0.24);
        if (j % 12 === 0) light(d, cx, h + 0.845, z + 2.02);
        route.push([cx, h, z]);
      }
      // Upper landing reaches the next lane, even where the shoreline bends.
      box(g, stone, x - 33, y + 0.002, z, 4, 5.996, 4.22);
      paths.push([...route, [x - 37, y + 6, z]]);
    }
  }
  const beach = [[front(46) - 3, 84, 46]];
  for (const [j, t] of coastSteps.entries()) {
    const a = j ? t.start : -2.15,
      b = j === coastSteps.length - 1 ? 219 : t.end,
      y = 84 + t.h,
      x = shoreX + (a + b) / 2,
      z = coastZ((a + b) / 2),
      g = c.geo(x, z);
    const band = (style, l, r, h, d) => {
      g.style(style);
      g.prism(
        [
          [shoreX + a, coastZ(a) + l],
          [shoreX + b, coastZ(b) + l],
          [shoreX + b, coastZ(b) + r],
          [shoreX + a, coastZ(a) + r],
        ],
        h,
        h + d,
      );
    };
    band(basalt, -1.93, 1.93, y - 5, 4.79);
    band(paving, -1.93, 1.93, y - 0.21, 0.21 + (j ? 0 : 0.012));
    if (j % 13 > 1) for (let k of [-1, 1]) band(lime, k * 1.76 - 0.17, k * 1.76 + 0.17, y, 0.49);
    if (j % 26 === 7) light(g, x, y + 0.49, z + 1.76);
    beach.push([x, y, z]);
  }
  paths.push(beach);
  stroll(life, c, ['beach', 'photog'], new Path(c, beach, { closed: false, smooth: false, step: 0.18 }), 18, {
    lane: 0.64,
  });
  const port = [];
  // Full-width square turning landings meet the runs edge to edge.
  for (let [i, [x, y, z]] of bends.entries()) {
    const g = c.geo(x, z),
      d = c.detail(x, z);
    if (i === 0 || i === bends.length - 1) continue;
    box(g, basalt, x, y - 14, z, 4, 13.76, 4);
    box(g, paving, x, y - 0.24, z, 4, 0.24, 4);
    for (let [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if ([bends[i - 1], bends[i + 1]].some(([X, , Z]) => (X - x) * a + (Z - z) * b > 0)) continue;
      box(g, lime, x + 1.88 * a, y, z + 1.88 * b, a ? 0.24 : 3.99, 0.91, b ? 0.24 : 3.99);
    }
    light(d, x + 1.86 * (bends[i + 1][0] > x ? -1 : 1), y + 0.91, z + (z === -184 ? 1.86 : -1.86));
  }
  for (let [i, { a, b, c: z, dx, dz, len, steps }] of portFlights.entries()) {
    port.push([a, b, z]);
    for (let [j, t] of steps.entries()) {
      const lo = i ? 2 + t.start : 2.32,
        hi = i === portFlights.length - 1 && j === steps.length - 1 ? len : 2 + t.end;
      const s = (lo + hi) / 2,
        x = a + dx * s,
        Z = z + dz * s,
        y = b + t.h,
        g = c.geo(x, Z),
        d = c.detail(x, Z),
        l = hi - lo;
      const yaw = Math.atan2(-dz, dx);
      g.at(x, y, Z, yaw, () => {
        box(g, basalt, 0, -14, 0, l, 13.71, 4);
        box(g, paving, 0, -0.29, 0, l, i ? 0.29 : 0.301, 4);
        if (steps.length > 3) box(g, ivory, -l / 2 + 0.036, 0.001, 0, 0.067, 0.009, 3.56);
        for (let side of [-1, 1]) {
          box(g, lime, 0, 0, side * 1.88, l, 0.83, 0.24);
          box(g, stone, 0, 0.83, side * 1.88, l, 0.056, 0.27);
        }
      });
      if (steps.length > 3 && j % 15 === 0) {
        light(d, x + dz * 1.88, y + 0.89, Z - dx * 1.88);
        d.at(x - dz * 1.88, y + 0.89, Z + dx * 1.88, 0, () => pot(d, 0.62));
        c.lamp(x, y + 1.6, Z, [1, 0.62, 0.26], 7, 0.24);
      }
      port.push([x, y, Z]);
    }
  }
  port.push(bends.at(-1));
  const path = new Path(c, port, { closed: false, smooth: false, step: 0.17 });
  stroll(life, c, ['donkey'], path, 5, { category: 'a', speed: [0.85, 1.15], lane: 0.53, act: AACT.walk });
  stroll(life, c, ['man', 'woman', 'photog'], path, 24, { speed: [0.95, 1.32], lane: 0.87 });
  // The walking camera and tests use the same elevations as the built treads.
  c.world.walkDistrict = { w: 5, start: [1575, 84, -184], floor: walkFloor, paths: [port, ...paths] };
}
