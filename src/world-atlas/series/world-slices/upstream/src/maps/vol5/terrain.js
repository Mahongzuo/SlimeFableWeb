import { pad } from './strip-plan.js';
import { fbm, noise2, ridged } from '../../lib/math.js';
import {
  segments,
  project,
  canyonDistance,
  approachDistance,
  shore,
  grade,
  bell,
  smooth as S,
  mix,
  sites,
  names,
} from './plan.js';
// Bin centre lines once per worker. Cut the entire carriageway and both sidewalks,
// then ease back into the hillside. Preserve river beds below bridge decks.
const corridors = segments.map((list) => {
  const bins = new Map();
  for (let s of list) {
    let [x, z] = s.a,
      [X, Z] = s.b;
    for (let u = Math.floor((Math.min(x, X) - 94) / 96); u <= Math.floor((Math.max(x, X) + 94) / 96); u++)
      for (let v = Math.floor((Math.min(z, Z) - 94) / 96); v <= Math.floor((Math.max(z, Z) + 94) / 96); v++) {
        let key = u * 128 + v;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(s);
      }
  }
  return bins;
});
export const TERRAINS = names.map((_, i) => (x, z, o) => {
  const { abs, max, min, sin, hypot } = Math,
    d = shore(i, x, z),
    n = noise2(x * 0.023, z * 0.023),
    f = fbm(x * 0.005, z * 0.005, 4),
    r = ridged(x * 0.003, z * 0.004, 4);
  const edge = max(S(3130, 3440, x), S(530, 890, abs(z))),
    wild = edge;
  let city = S(1300, 1430, x) * (1 - S(550, 695, abs(z))) * (1 - S(3110, 3230, x));
  let h = grade(i, x, z) - 0.25 + (1 - city) * (n * 0.53 + f * 2);
  // Long ridges, alluvial flats, coral shelves and glacial shoulders have different profiles.
  if (i === 0) h += wild * (7 + 22 * r + 5 * f);
  if (i === 1) h += wild * (1 + 2.8 * f);
  if (i === 2) h = mix(h, 2.1 + 1.6 * f, S(590, 790, abs(z)));
  if (i === 3) h = mix(h, 1.7 + 1.8 * f, S(370, 650, abs(z)));
  if (i === 4) {
    const desert = max(edge, S(1390, 840, x)),
      ridge = bell(x, z, 3220, -470, 270, 720) + bell(x, z, 1930, 850, 640, 230) + bell(x, z, 1010, -383, 340, 170);
    let rock = 18 + ridge * 164 + 67 * r + 18 * f;
    h += desert * (rock + 3.5 * sin(rock * 0.31));
  }
  if (i === 5) h += wild * (13 + 39 * r + 16 * f + 83 * bell(x, z, 2570, -1050, 790, 200));
  if (i === 6) h += wild * (18 + 69 * r + 23 * f + 104 * bell(x, z, 2790, 920, 580, 205));
  if (i === 7) h += wild * (20 + 76 * r + 25 * f) + bell(x, z, 3100, -1180, 323, 304) * (412 + 153 * r);
  if (x < 1080 && i !== 4) h = 5 + 1.8 * n;
  const shallow = i === 2 ? min(19, 4 + abs(d) * 0.089) : 31;
  h = mix(max(-shallow, d * (i === 2 ? 0.16 : 0.48)), h, S(-1, i === 2 || i === 5 ? 64 : i === 3 ? 33 : 21, d));
  if (d <= 0) h = min(h, d * 0.22);
  const airport = i === 4 ? S(252, 221, abs(x - 3100)) * S(126, 97, abs(z + 774)) : 0;
  if (i === 4) h = mix(pad(x, z, h), 16, airport);
  for (let p of sites[i]) {
    if (abs(p.x - x) > 74 || abs(p.z - z) > 68) continue;
    h = mix(h, p.y - 0.23, S(67, 51, max(abs(p.x - x), abs(p.z - z) * 1.08)));
  }
  let nearby = corridors[i].get(Math.floor(x / 96) * 128 + Math.floor(z / 96));
  let distance = 94,
    local = false;
  if (nearby) {
    for (let s of nearby) {
      let t = project(x, z, s.a, s.b).d;
      if (t < distance) {
        distance = t;
        local = s.scenic;
      }
    }
    if (distance < 94) {
      let bed = grade(i, x, z) - (i === 5 && z < -510 ? 0.82 : 0.28);
      // Let side streets carry a buildable shoulder into the hillside.
      const cut = mix(min(h, bed), bed, S(3, 28, d));
      const shoulder = local ? 0.67 : 0;
      h = mix(cut, h, mix(S(19, 56, distance), S(37, 94, distance), shoulder));
    }
  }
  let m = o.m;
  m.fill(0);
  m[0] = 1;
  function paint(k, v) {
    if (v <= 0) return;
    for (let j = 0; j < 8; j++) m[j] *= 1 - v;
    m[k] += v;
  }
  paint(1, S(-0.3, 0.75, n) * 0.55);
  paint(4, i === 4 ? 0.96 : S(i === 2 || i === 5 ? 65 : 17, 1, d));
  const hard = [0.94, 0.79, 0.32, 0.26, 0.86, 0.43, 0.39, 0.21][i];
  const developed = city * (1 - S(42, 90, distance + f * 22 + n * 6));
  paint(5, S(6, 24, d) * max(developed * hard, 0.94 * (1 - S(10, local ? 17 : 29, distance))));
  if (i === 3) paint(3, (1 - city) * S(0.06, 0.52, f) * 0.8);
  if (i === 7) paint(1, S(0.08, 0.52, f) * 0.72);
  if (i === 2) paint(4, (1 - S(18, 96, d)) * S(1620, 1400, x));
  if (i === 3) paint(3, (1 - S(4, 26, d)) * 0.83);
  if (i === 5) paint(4, wild * 0.52);
  if (i === 0 && x > 2693 && x < 3144 && z < -155 && z > -560) paint(0, 1);
  if (i === 6 && x > 2693 && x < 3144 && z < -12 && z > -270) paint(0, 1);
  if (i === 1 && x < 1705 && z < 0) paint(0, 0.93);
  if (i === 7 || i === 5) paint(0, S(280, 540, -z) * S(2670, 2800, x) * 0.89);
  paint(2, S(36, 136, h) * max(wild, i === 4 ? 1 : 0));
  if (i === 7) paint(6, S(246, 359, h + 24 * n));
  if (airport) paint(4, airport);
  o.h = h;
  o.g = (1 - city) * S(3, 20, d) * (1 - S(90, 200, h)) * (i === 4 ? 0.04 : 0.54);
});
