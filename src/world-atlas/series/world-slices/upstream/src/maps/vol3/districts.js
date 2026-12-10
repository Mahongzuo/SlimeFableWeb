import { scatter } from '../../world/vegetation.js';
import { rng, noise2 } from '../../lib/math.js';
import { pi, T, tree, cars, walk, box, stone, ivory, wood, brick, road, steel, beam, pole, range } from './kit.js';
import { grid, street, bend, drift, park, shore, bay, bund, pearl, north, qin } from './terrain.js';

const { abs: A, hypot: H, min, max, sin, cos } = Math;
// Tight reservations around actual infrastructure. Planted margins can be narrower than building setbacks.
function protectedAt(i, x, z, p) {
  const rect = (u, v, w, d) => A(x - u) < w + p && A(z - v) < d + p;
  switch (i) {
    case 0:
      return (
        rect(1390, 0, 466, 333) ||
        rect(907, 0, 40, 74) ||
        rect(1570, 420, 139, 15) ||
        rect(1390, 0, 564, 19) ||
        rect(2017, 0, 16, 107)
      );
    case 1:
      return A(x - bund(z) + 203) < 54 + p || rect(921, 0, 17, 182) || rect(1694, 0, 11, 597);
    case 2:
      return (
        rect(1189, 0, 19, 152) ||
        rect(1220, -25, 23, 27) ||
        rect(1030, 0, 125, 36) ||
        rect(1390, 226, 181, 15) ||
        rect(1580, 0, 11, 492) ||
        rect(1120, -113, 49, 78)
      );
    case 3:
      return (
        rect(1570, 188, 50, 71) ||
        rect(1340, -119, 157, 16) ||
        A(z - qin(x)) < 43 + p ||
        (A(x - 1570) < 470 + p && A(z - 245 - 30 * sin((A(x - 1570) - 55) / 108)) < 12 + p)
      );
    case 4:
      return rect(1180, 0, 39, 40) || rect(1290, 0, 85, 16) || rect(1980, 383, 26, 26);
    case 5:
      return (
        rect(798, 0, 129, 150) ||
        A(x - 1330 - 0.13 * z) < 7 + p ||
        rect(1800, -135, 230, 8) ||
        rect(1495, 2, 18, 15)
      );
    case 6:
      return (
        rect(1399, -24, 135, 52) ||
        rect(1560, -174, 17, 285) ||
        rect(1270, 82, 271, 6) ||
        rect(1140, 82, 22, 19) ||
        rect(1195, 49, 39, 19) ||
        rect(1300, 317, 5, 166) ||
        rect(1490, 139, 78, 54) ||
        rect(1217, 158, 279, 35)
      );
    case 7:
      return (
        A(x - bay(z) - 12) < 8 + p || rect(1385, 164, 141, 5) || rect(1552, 0, 11, 524) || rect(1680, -45, 47, 185)
      );
  }
}
// Broad phase for all existing landmarks and new plots. Projections use each box's local axes.
function index(c) {
  const cells = new Map(),
    key = (x, z) => Math.floor(x / 64) * 256 + Math.floor(z / 64);
  function add(b) {
    let r = b.r + 34;
    for (let x = Math.floor((b.x - r) / 64); x <= Math.floor((b.x + r) / 64); x++)
      for (let z = Math.floor((b.z - r) / 64); z <= Math.floor((b.z + r) / 64); z++) {
        let k = x * 256 + z;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(b);
      }
  }
  c.world.colliders[c.i].forEach(add);
  function hit(x, z, w, d = w, a = 0) {
    return cells.get(key(x, z))?.some((b) => {
      let u = x - b.x,
        v = z - b.z;
      if (b.round) return H(u, v) < b.r + H(w, d);
      const ca = cos(a),
        sa = sin(a),
        p = A(b.c * ca + b.s * sa),
        q = A(b.s * ca - b.c * sa);
      return (
        A(u * b.c - v * b.s) < b.hw + p * w + q * d &&
        A(u * b.s + v * b.c) < b.hd + p * d + q * w &&
        A(u * ca - v * sa) < w + p * b.hw + q * b.hd &&
        A(u * sa + v * ca) < d + p * b.hw + q * b.hd
      );
    });
  }
  return { add, hit };
}
function district(i, x, z, r) {
  const n = noise2(x / 244, z / 201);
  switch (i) {
    case 0:
      return 'hutong';
    case 1:
      return x < bund(z) && x > 680 ? 'lane' : x < 1130 || x > 1990 || n < -0.28 ? 'flat' : 'high';
    case 2:
      return x < 1300 && x > 1060 ? 'arc' : x < 730 || n < -0.16 ? 'flat' : 'high';
    case 3:
      return (z < -335 || x > 1990) && n > 0.15 ? 'flat' : 'white';
    case 4:
      return z < -392 && x < 1430 ? 'flat' : 'spring';
    case 5:
      return 'tea';
    case 6:
      return shore(i, x, z) < 90 ? 'terrace' : n < -0.08 ? 'flat' : 'high';
    case 7:
      return x < 1530 || n < -0.27 ? 'flat' : 'high';
  }
}
const styles = {
  hutong: [0, 0, 0, 2],
  lane: [3, 3, 3, 1],
  arc: [3, 1, 4],
  white: [1, 1, 2, 4],
  spring: [0, 2, 1, 2],
  tea: [2, 2, 4],
  terrace: [4, 1, 4, 3],
};
export function background(c) {
  const i = c.i,
    r = rng(2703 + i),
    idx = index(c),
    [a, b] = grid[i],
    city = [1, 2, 6, 7].includes(i);

  const point = (u, v) => [u + drift(i, v), v + bend(i, u)];
  function place(x, z, yaw, type, w, d) {
    const dist = shore(i, x, z),
      p = H(w, d) / 2,
      y = c.h(x, z),
      old = !!styles[type],
      high = type === 'high';
    if (
      c.world.edgeDistance(x, z) < p + 1 ||
      dist < p + 4 ||
      park(i, x, z, dist) ||
      protectedAt(i, x, z, p * 0.83) ||
      idx.hit(x, z, w * 0.5 + 0.24, d * 0.5 + 0.24, yaw)
    )
      return;
    if (y > (i === 6 ? 157 : i === 5 ? 28 : 15)) return;
    let lo = y,
      hi = y;
    for (let u of [-w / 2, w / 2])
      for (let v of [-d / 2, d / 2]) {
        let X = x + u * cos(yaw) + v * sin(yaw),
          Z = z - u * sin(yaw) + v * cos(yaw),
          Y = c.h(X, Z);
        if (shore(i, X, Z) < 3 || protectedAt(i, X, Z, 1)) return;
        lo = min(lo, Y);
        hi = max(hi, Y);
      }
    if (hi - lo > (i === 6 ? 32 : old ? 3 : 9)) return;
    let k = old ? r.pick(styles[type]) : r.int(0, high ? 4 : 3);
    let h = old ? r.range(0.84, 1.19) : high ? r.range(48, 177) : r.range(16, 39);
    if (high) {
      const cbd = [
        0,
        H(x - 1810, z - 70),
        min(H(x - 950, z), H(x - 1780, z - 90)),
        0,
        0,
        0,
        H(x - 1530, z),
        H(x - 1770, z - 165),
      ][i];
      h *= 0.53 + 0.78 * Math.exp((-cbd * cbd) / 270000);
      if ((i === 1 && x < 1580) || (i === 2 && x < 1690 && x > 1120) || (i === 7 && x < 1650)) h *= 0.45;
      if (i === 6 && x < 1510 && z < 110) h = min(h, 55);
    }
    if (i === 1 && x < 1120 && z < -225) h = min(h, 54);
    const sy = old ? h : h / (high ? 97 : 26),
      Y = hi + 0.03;
    if (hi - lo > 2) {
      const g = c.geo(x, z);
      g.at(x, Y, z, yaw, () => {
        box(g, brick, 0, lo - Y - 1, 0, w + 0.4, Y - lo + 1, d + 0.4);
        box(g, stone, 0, -0.37, 0, w + 0.65, 0.38, d + 0.65);
      });
    }
    const t = r.range(0.69, 1.13);
    c.add(
      (old ? 'lane' : type) + k,
      x,
      Y,
      z,
      yaw,
      [w / (old ? 15.2 : high ? 39 : 28), sy, d / (old ? 11.5 : high ? 33 : 18)],
      [t * r.range(0.88, 1.12), t, t * r.range(0.84, 1.12)],
    );
    c.block(x, z, w / 2, d / 2, yaw, Y + sy * (old ? (k === 0 ? 6 : 9.5) : high ? 102 : 27));
    idx.add(c.world.colliders[i].at(-1));
    c.clear(x, z, w / 2, d / 2, yaw);
    return true;
  }
  // Four to six attached homes share an alley. Larger blocks combine a street wall with taller rear plots.
  for (let u = a; u < 2240; u += a)
    for (let v = -Math.ceil(920 / b) * b; v < 920; v += b) {
      const [X, Z] = point(u + a / 2, v + b / 2);
      if (c.world.edgeDistance(X, Z) < -110) continue;
      const type = district(i, X, Z, r),
        old = !!styles[type],
        green = noise2(X * 0.009, Z * 0.009) > 0.58;
      if (green || (i === 5 && noise2(X * 0.012, Z * 0.012) < 0.12)) continue;
      // Courtyard clusters turn at the end of an alley. Keep gardens and cross passages between compounds.
      if (old && r() < (i === 0 ? 0.84 : 0.58)) {
        const n = Math.max(2, Math.floor(a / 34)),
          m = Math.max(1, Math.floor(b / 34));
        for (let j = 0; j < n; j++)
          for (let k = 0; k < m; k++) {
            const U = u + ((j + 0.5) * a) / n,
              V = v + ((k + 0.5) * b) / m,
              [x, z] = point(U, V);
            if (r() < 0.11) continue;
            const yaw = (i === 0 ? 0 : r.pick([0, pi / 2, pi])) - Math.atan((bend(i, U + 4) - bend(i, U - 4)) / 8),
              C = cos(yaw),
              D = sin(yaw);
            const home = (du, dv, t, w, d) => place(x + C * du + D * dv, z - D * du + C * dv, yaw + t, type, w, d);
            const rear = home(0, -9, 0, r.range(19, 26), 8);
            const gate = rear && i === 0 && k % 2 === 0;
            if (!gate) home(0, 10, pi, r.range(16, 25), 7);
            else if (
              !idx.hit(x, z + 10, 9, 1) &&
              c.world.edgeDistance(x, z + 10) > 10 &&
              !protectedAt(i, x, z + 10, 9) &&
              shore(i, x, z + 10) > 10
            )
              c.add('courtGate', x, null, z + 10);
            home(-10, 0, pi / 2, 8.6, 6);
            if (r() < 0.78) home(10, 0, -pi / 2, 8.6, 6);
            if (
              c.world.edgeDistance(x, z) > 6 &&
              shore(i, x, z) > 6 &&
              !park(i, x, z, shore(i, x, z)) &&
              !protectedAt(i, x, z, 3) &&
              !idx.hit(x, z, 2) &&
              c.h(x, z) < 16
            )
              tree(c, x, z, r.pick(['broad2', 'maple', 'broad']), 1.02);
          }
        continue;
      }
      const rows = old
        ? Math.max(2, Math.floor((b - (city ? 15 : 5)) / 16))
        : Math.max(2, Math.floor((b - 16) / 32));
      for (let j = 0; j < rows; j++) {
        const side = j < rows / 2 ? -1 : 1,
          V = v + (city ? 8 : 3) + ((j + 0.5) * (b - (city ? 16 : 6))) / rows;
        const tall = type === 'high' && (j === rows - 1 || r() < 0.5),
          n = Math.max(2, Math.round((a - (city ? 18 : 7)) / (old ? r.range(14, 20) : tall ? 43 : 31)));
        const step = (a - (city ? 18 : 7)) / n;
        for (let k = 0; k < n; k++) {
          if (r() < (i === 5 ? 0.22 : old ? 0.095 : 0.09)) continue;
          let U = u + (city ? 9 : 3.5) + (k + 0.5) * step,
            [x, z] = point(U, V),
            yaw = (side < 0 ? pi : 0) - Math.atan((bend(i, U + 4) - bend(i, U - 4)) / 8);
          let w = step * r.range(old ? 0.87 : 0.79, 0.969),
            d = ((b - (city ? 16 : 6)) / rows) * r.range(old ? 0.67 : 0.65, 0.84);
          place(x, z, yaw, old ? type : tall ? 'high' : 'flat', w, d);
        }
      }
    }
  // Gaps along crooked banks and steep streets take smaller houses with their own orientation.
  if ([3, 4, 6].includes(i))
    for (let x = 900; x < 2070; x += 17)
      for (let sign of [-1, 1])
        for (let row = 0; row < 3; row++) {
          let line = (u) => (i === 3 ? qin(u) : i === 6 ? north(u) : 52 * sin(u / 182)),
            z = line(x) + sign * ((i === 3 ? 68 : i === 6 ? 113 : 60) + row * 16);
          place(
            x,
            z,
            (sign > 0 ? pi : 0) - Math.atan((line(x + 3) - line(x - 3)) / 6),
            ['', '', '', 'white', 'spring', '', 'terrace'][i],
            15,
            10,
          );
        }
  const species = [
    ['broad2', 'cypress', 'maple'],
    ['broad', 'broad2'],
    ['mango', 'jungle', 'broad'],
    ['broad', 'cedar', 'maple'],
    ['broad2', 'willow', 'cedar'],
    ['bamboo', 'cedar2', 'broad', 'maple'],
    ['jungle2', 'broad', 'cedar'],
    ['coconut', 'mango', 'jungle'],
  ][i];
  scatter(c, { x0: 45, x1: 2200, spacing: 7.4, seed: 193 }, (x, z, r) => {
    const y = c.h(x, z),
      d = shore(i, x, z);
    if (y < 1.7 || d < 3 || protectedAt(i, x, z, 2) || idx.hit(x, z, 2.6)) return;
    const lane = min(street(x - drift(i, z), a), street(z - bend(i, x), b)),
      garden = park(i, x, z, d),
      wild = y > (i === 6 ? 123 : 12),
      clump = noise2(x * 0.036, z * 0.036);
    if (!garden && !wild && lane < (city ? 6 : 3)) return;
    if (
      (garden && A(d - 11) < 2) ||
      (i === 0 && x < 880 && A(z) < 19) ||
      (i === 3 && x > 1543 && x < 1597 && z > 48 && z < 258)
    )
      return;
    if (wild && clump > 0.51 && r() < 0.13) {
      c.add('outcrop', x, y - 0.55, z, r() * T, r.range(0.72, 2.15));
      return;
    }
    if (r() > (wild ? 0.82 : garden ? 0.47 : 0.32) + clump * 0.39) return;
    const bank = d < 18,
      kind = bank && !city ? 'willow' : r.pick(species);
    tree(c, x, z, kind, r.range(0.69, wild ? 1.85 : 1.36));
    if (r() < 0.37) tree(c, x + 1, z, r() < 0.19 ? 'flowers' : 'bush', r.range(0.8, 1.85));
    if (bank && r() < 0.46) tree(c, x, z + 1, 'reed', 1.3);
  });
  // Trace only uninterrupted flat sections of the arterial streets. The same polyline
  // positions traffic, dashed markings and crossings, including the bends along the Bund.
  if (city && i !== 6)
    for (let u = 3 * a; u < 2160; u += a) {
      let line = [];
      const finish = () => {
        if (line.length >= 14) {
          cars(c, line, Math.ceil(line.length / 6));
          for (let j = 1; j < line.length; j++) {
            let [x, y, z] = line[j],
              dx = x - line[j - 1][0],
              g = c.detail(x, z);
            g.at(x, y + 0.018, z, Math.atan2(-8, dx), () => {
              box(g, ivory, 0, 0, 0, 3, 0.016, 0.12);
              if (street(z - 9, b) < 4) for (let k = -4; k <= 4; k++) box(g, ivory, 0, 0, k, 2.7, 0.017, 0.44);
              else if (street(z, b) > 10)
                for (let side of [-1, 1]) box(g, stone, -4, 0, side * 5, Math.hypot(8, dx) + 0.06, 0.13, 0.24);
            });
          }
        }
        line = [];
      };
      for (let z = -872; z < 873; z += 8) {
        const x = u + drift(i, z),
          d = shore(i, x, z);
        if (
          c.world.edgeDistance(x, z) < 9 ||
          d < 19 ||
          park(i, x, z, d) ||
          protectedAt(i, x, z, 6) ||
          idx.hit(x, z, 5) ||
          A(c.h(x, z) - 3) > 0.05
        ) {
          finish();
          continue;
        }
        line.push([x, 3.035, z]);
      }
      finish();
    }
  for (let u = 2 * a; u < 2180; u += a)
    for (let v = -850; v < 850; v += 17) {
      let [x, z] = point(u + (city ? 7 : 4), v),
        d = shore(i, x, z);
      if (
        c.world.edgeDistance(x, z) < 8 ||
        d < 12 ||
        c.h(x, z) > 6 ||
        park(i, x, z, d) ||
        protectedAt(i, x, z, 4) ||
        idx.hit(x, z, 4) ||
        street(v, b) < 10
      )
        continue;
      tree(c, x, z, species[0], 0.92);
      if (r() < 0.23) c.add('streetSeat', x, null, z + 3, -pi / 2);
    }
}
