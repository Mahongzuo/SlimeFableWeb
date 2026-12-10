import { smooth, noise2, fbm } from '../../lib/math.js';
const { abs: A, min, max, hypot: H, sin: S, exp: E } = Math;
const oval = (x, z, a, b) => (H(x / a, z / b) - 1) * min(a, b);
export const bund = (z) => 1370 + 75 * S(z / 240),
  pearl = (z) => 1370 + 25 * S(z / 180),
  qin = (x) => 36 * S((x - 1400) / 133),
  canal = (x) => 12 * S((x - 1200) / 58),
  bay = (z) => 1190 + 65 * S(z / 175);
export const north = (x) => -156 + 25 * S(x / 165),
  south = (x) => 335 - max(0, x - 1500) * 0.92;
export const mound = (x, z, a, b) => E(-((x * x) / a / a + (z * z) / b / b));
// Bend the southern lanes around relief. Buildings use the same offset as the paving.
export const laneOffset = (i, x) =>
  i === 3 ? 29 * S(x / 154) + 16 * S(x / 84) : i === 4 ? 45 * S(x / 192) - 18 * S(x / 121) : 0;
export const jinshui = (z) => 1012 + 14 * (1 - Math.cos(z / 32));
export function shore(i, x, z) {
  switch (i) {
    case 0:
      return min(
        max(A(max(A(x - 1390) - 465, A(z) - 335) - 28) - 20, min(919 - x, x - 880, 74 - A(z))),
        max(A(x - jinshui(z)) - 8, A(z) - 87),
      );
    case 1:
      return A(x - bund(z)) - 171;
    case 2:
      return A(x - pearl(z)) - 132;
    case 3:
      return max(A(z - qin(x)) - 32, 480 - x);
    case 4:
      return min(
        max(
          oval(x - 1750, z, 369, 427) + noise2(x * 0.018, z * 0.018) * 24,
          -oval(x - 1750, z, 43, 31),
          -oval(x - 1600, z + 244, 82, 40),
          -oval(x - 1910, z + 138, 48, 74),
        ),
        max(A(z - canal(x)) - 8, 1180 - x),
        oval(x - 1180, z, 34, 23),
        oval(x - 1370, z + 32, 62, 54),
        max(A(z - 42) - 25, 1990 - x),
      );
    case 5:
      return max(
        oval(x - 1460, z, 565, 477) + 42 * noise2(x * 0.012, z * 0.012),
        -oval(x - 1190, z + 116, 61, 36),
        -oval(x - 1675, z - 320, 40, 69),
        -oval(x - 1550, z - 156, 70, 46),
        -oval(x - 1790, z + 313, 118, 104),
        min(14 - A(x - 1330 - 0.13 * z), A(z - 92) - 12, A(z + 204) - 12),
        min(10 - A(z + 135), x - 1570, A(x - 1780) - 15),
      );
    case 6:
      return x < 1850
        ? min(A(z - north(x)) - 85, A(z - south(x)) - 86)
        : A(z + 104 + 37 * S((x - 1850) / 138)) - 145;
    default:
      return min(x - bay(z), oval(x - 1385, z - 164, 119, 150));
  }
}
// Roads, plots and plantings all use the same curving neighbourhood coordinates.
export const grid = [
  [132, 74],
  [140, 116],
  [124, 108],
  [112, 68],
  [97, 78],
  [91, 74],
  [103, 84],
  [155, 132],
];
export const bend = (i, x) => (i === 6 ? 31 * S(x / 150) : i === 5 ? 29 * S(x / 139) : laneOffset(i, x));
export const drift = (i, z) =>
  i === 1 ? bund(z) - 1370 : i === 2 ? pearl(z) - 1370 : i === 7 ? 22 * S(z / 219) : 0;
export const street = (a, b) => A(a - b * Math.round(a / b));
export function park(i, x, z, d) {
  switch (i) {
    case 0:
      return (x > 860 && x < 1917 && A(z) < 398) || (x > 1900 && A(z) < 250) || (x < 875 && A(z) < 36);
    case 1:
      return d < 94 || (x > 1540 && A(z + 208) < 85 && x < 1694);
    case 2:
      return d < 40 || (x > 897 && x < 1160 && A(z) < 61) || H(x - 1630, z - 55) < 100;
    case 3:
      return d < 28 || (A(x - 1570) < 60 && z > 48 && z < 257);
    case 4:
      return d < 32 || H(x - 1180, z) < 61;
    case 5:
      return d < 44 || x < 940 || z < 0;
    case 6:
      return d < 18;
    default:
      return (x < 1530 && A(z) < 340) || d < 61 || A(z + 45) < 66;
  }
}
export const TERRAINS = Array.from({ length: 8 }, (_, i) => (x, z, o) => {
  const d = shore(i, x, z),
    n = fbm(x * 0.006, z * 0.006, 4),
    f = noise2(x * 0.016, z * 0.016),
    crag = 1 + 0.37 * fbm(x * 0.003, z * 0.003, 2) + 0.054 * f + 0.11 * (1 - A(noise2(x * 0.009, z * 0.012))),
    hill = (u, v, a, b) => mound(x - u, z - v, a, b);
  let relief = 0,
    base = 3;
  switch (i) {
    case 0:
      relief =
        46 * hill(2020, 0, 90, 148) +
        crag * (103 * hill(294, 32, 221, 262) + 87 * hill(2025, -715, 159, 176) + 57 * hill(2040, 724, 130, 198));
      break;
    case 1:
      break;
    case 2:
      relief =
        crag *
        (95 * hill(341, -124, 245, 251) + 115 * hill(2020, -650, 191, 221) + 76 * hill(2130, 466, 149, 189));
      break;
    case 3:
      relief =
        crag *
        (185 * hill(630, -187, 288, 206) +
          110 * hill(387, 110, 190, 159) +
          208 * hill(2000, -536, 220, 202) +
          84 * hill(1760, -593, 306, 125) +
          83 * hill(1940, 578, 221, 171));
      break;
    case 4:
      relief =
        crag *
        (212 * hill(520, 4, 256, 325) +
          94 * hill(808, -310, 213, 158) +
          158 * hill(1870, -693, 342, 158) +
          80 * hill(2020, 636, 212, 127));
      break;
    case 5:
      relief =
        crag *
          (222 * hill(537, 43, 323, 379) +
            165 * hill(1010, -358, 252, 126) +
            148 * hill(1770, -595, 337, 215) +
            144 * hill(2160, -281, 155, 326) +
            122 * hill(1820, 666, 366, 164) +
            97 * hill(1020, 376, 118, 128)) *
          smooth(5, 165, d) +
        32 * hill(1790, -313, 112, 106);
      break;
    case 6: {
      const t = 76 * smooth(8, 141, d) + 59 * smooth(165, 340, d);
      const bluff = smooth(236, 370, A(z)) + smooth(1050, 800, x) + smooth(1830, 2040, x);
      base = 5 + t + Math.min(1, bluff) * (4 * S(t * 0.31) + n * 23) * smooth(0, 90, d);
      relief =
        crag * (148 * hill(505, 2, 286, 310) + 146 * hill(1920, -644, 220, 172) + 114 * hill(1890, 591, 240, 178));
      break;
    }
    case 7:
      relief =
        crag *
        (104 * hill(2170, -350, 192, 301) + 139 * hill(1980, 613, 174, 181) + 64 * hill(1440, -542, 198, 123));
      break;
  }
  relief =
    Math.max(0, relief - 2) *
    smooth(3, 42, d) *
    (0.11 + 0.89 * smooth(0, 164, min(x * 0.4142 - A(z), 2200 - H(x, z))));
  const wet = smooth(2, -(i === 4 ? 4 : 12), d);
  o.h = (base + relief) * (1 - wet) - wet * (i === 4 ? 2.4 : 9);
  const [a, b] = grid[i],
    u = x - drift(i, z),
    v = z - bend(i, x),
    road = min(street(u, a), street(v, b)),
    city = i === 1 || i === 2 || i === 6 || i === 7;
  const garden = park(i, x, z, d),
    town = !garden && relief < 9 && x > 230,
    axis = i === 0 && x > 933 && x < 1847 && A(z) < 324,
    quay =
      (i === 1 && d < 76) ||
      (i === 3 && d < 26) ||
      (i === 4 && x < 1420 && d < 18) ||
      (i === 5 && d < 16 && A(x - 1330 - 0.13 * z) < 6) ||
      (i === 2 && x > 1155 && x < 1210 && A(z) < 154) ||
      (i === 3 && A(x - 1570) < 53 && z > 66 && z < 260);
  o.m.fill(0);
  o.g = 0;
  if (d < 0) o.m[6] = 1;
  else if (axis && A(z) > 98 && A(z) < 316) {
    o.m[5] = 0.63;
    o.m[6] = 0.37;
  } else if (axis || quay || (i === 0 && x > 860 && x < 945 && A(z) < 73)) o.m[5] = 1;
  else if (town && road < (city ? 5 : 2.5)) o.m[city ? 7 : 5] = 1;
  else if (town && road < (city ? 10 : 5)) (o.m[5] = 0.78), (o.m[6] = 0.22);
  else if (town && noise2(x * 0.024, z * 0.024) > -0.28) {
    o.m[5] = 0.65;
    o.m[6] = 0.35;
  } else if (relief > 14 || (i === 6 && d > 10 && d < 136)) {
    const rock = smooth(54, 205, relief * 0.68 + f * 71 + (i === 6 ? 44 : 0)),
      litter = (1 - rock) * smooth(-0.55, 0.52, n + f * 0.5);
    o.m[2] = rock;
    o.m[1] = litter;
    o.m[0] = 1 - rock - litter;
    o.g = 0.64 * (1 - rock);
  } else if (d < 3 + f * 2) o.m[3] = 1;
  else if (garden && d > 6 && A(d - 11) < 1.65) o.m[5] = 1;
  else {
    o.m[4] = 0.22 * smooth(0.12, 0.68, f);
    o.m[0] = 1 - o.m[4];
    o.g = 0.8;
  }
});
