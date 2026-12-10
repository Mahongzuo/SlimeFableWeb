// Wedge coordinates: x points outwards, z clockwise. One metre per unit.
export const names = 'New York|Chicago|Miami|New Orleans|Las Vegas|Los Angeles|San Francisco|Seattle'.split('|');
export const streets = [
  'Broadway',
  'Wacker Drive',
  'Ocean Drive',
  'Bourbon Street',
  'Las Vegas Blvd',
  'Sunset Blvd',
  'California Street',
  'Pike Street',
];
// Match the driving HUD to the same coast, river bends and development areas.
export function district(i, x, z) {
  const bank = z - river(i, x);
  switch (i) {
    case 0:
      if (x < 1230) return 'New York Harbor';
      if (bank > 0) return 'Brooklyn';
      if (x > 2690 && z < -140) return 'Central Park';
      if (x < 1930) return 'Lower Manhattan';
      if (x < 2090) return 'SoHo';
      return 'Midtown Manhattan';
    case 1:
      if (x < 1420) return 'Navy Pier';
      if (x < 1740) return 'Lakefront';
      return bank > 0 ? 'River North' : x > 2690 ? 'West Town' : 'The Loop';
    case 2:
      if (x < 1140) return 'Star Island';
      if (x < 1630) return z < -120 ? 'Art Deco District' : 'South Beach';
      if (x < 2060) return 'Biscayne Bay';
      if (Math.abs(z) > 670) return 'Everglades';
      return x > 2640 ? 'Little Havana' : z < -190 ? 'Wynwood' : 'Brickell';
    case 3:
      if (bank > 114) return 'Algiers Point';
      if (Math.abs(bank) < 146) return 'Mississippi Riverfront';
      if (z < -535) return 'Bayou';
      if (x > 2870 || x < 1630) return 'Garden District';
      return x > 2510 ? 'Central Business District' : x < 2040 ? 'French Market' : 'French Quarter';
    case 4:
      if (x > 2850 && z < -659) return 'Airport';
      if (x < 1360) return 'Red Rock';
      if (Math.abs(z) > 452) return 'Spring Valley';
      return x < 1940 ? 'South Strip' : x > 2830 ? 'Fremont' : 'The Strip';
    case 5:
      if (x < 1630) return 'Santa Monica';
      if (x < 1840 && z < -184) return 'Venice Canals';
      if (z < -525 || (x > 2700 && z < -265)) return 'Hollywood Hills';
      return bank > 0 && x > 1970 ? 'Downtown' : x > 2460 ? 'Beverly Hills' : 'Hollywood';
    case 6:
      if (bank > 217) return 'Marin Headlands';
      if (Math.abs(bank) < 150) return 'San Francisco Bay';
      if (x > 2680 && z < 0) return 'Golden Gate Park';
      if (z < -395) return 'Twin Peaks';
      return x < 1760 ? 'Fisherman’s Wharf' : x < 2470 ? 'Financial District' : 'Nob Hill';
    case 7:
      if (x < 1560) return 'Elliott Bay';
      if (z > 228) return 'Lake Union';
      if (x > 2670 || z < -525) return 'Cascade Foothills';
      return x < 1970 ? 'Pike Place' : x < 2210 ? 'Downtown Seattle' : 'Seattle Center';
  }
}
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  mix = (a, b, t) => a + (b - a) * t;
export function smooth(a, b, x) {
  let t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const bell = (x, z, a, b, r, s = r) => Math.exp(-(((x - a) / r) ** 2 + ((z - b) / s) ** 2));
export const edge = Math.tan(Math.PI / 8),
  end = 2580,
  Z = end * edge;
export const X = (j) => 1400 + j * 160,
  B = (k) => (k - 4) * 144;
export const inside = (x, z, m = 0) => Math.hypot(x, z) < 3500 - m && Math.abs(z) < x * edge - m;
// Signed shoreline distances in metres. Each watershed has its own plan view.
// Positive values are dry land. Roads, terrain, boat routes and zoning share these curves.
const { sin, cos, abs, hypot, min, max } = Math;
export const crescent = (x) => 210 * (1 - cos((x - 2450) / 365)) - 41;
export const river = (i, x) => {
  switch (i) {
    case 0:
      return 361 + 23 * sin((x - 2200) / 227);
    case 1:
      return 307 + 57 * Math.tanh((x - 2010) / 93) - 43 * sin(x / 257);
    case 2:
      return 394 + 84 * sin((x - 1840) / 295);
    case 3:
      return 360 + crescent(x) - crescent(2680);
    case 5:
      return 246 + 0.135 * (x - 1850) + 59 * sin(x / 207);
    case 6:
      return 369 + 23 * sin(x / 189);
    case 7:
      return 358 + 80 * sin((x - 2120) / 256);
    default:
      return 0;
  }
};
export const keys = [
  [1778, -184, 87, 64],
  [1950, -179, 95, 81],
  [1770, 73, 71, 46],
  [1927, 106, 86, 51],
  [1835, 231, 104, 44],
  [1990, 278, 61, 39],
];
const oval = (x, z, a, b, u, v) => (1 - hypot((x - a) / u, (z - b) / v)) * min(u, v);
export function shore(i, x, z) {
  const r = abs(z - river(i, x)),
    w = sin(x / 39 + z / 55) * 4 + sin(z / 24 - x / 61) * 3;
  switch (i) {
    case 0: {
      // Tapered Battery, Hudson, East River, Brooklyn and the park reservoir.
      const battery = 1220 + 0.46 * abs(z + 102) + 0.00042 * (z + 102) ** 2;
      const man = min(x - battery, z + 574 + 47 * sin(x / 275), river(i, x) - 86 - z);
      const brook = min(x - 1570 + 0.33 * (z - 490), z - river(i, x) - 86);
      const jersey = min(x - 1960, -z - 793 + 46 * sin(x / 183));
      return min(
        max(man, brook, jersey, oval(x, z, 845, -64, 102, 89), oval(x, z, 1140, 228, 58, 109)),
        -oval(x, z, 3030, -300, 82, 48),
      );
    }
    case 1: {
      // Lake Michigan, harbour breakwaters and the two arms of the Chicago River.
      const lake = x - 1235 - 53 * cos(z / 152) - 0.00014 * z * z;
      const fork = abs(z - (339 - 1.04 * (x - 2395) + 40 * sin(x / 112))) - 36;
      return min(lake, r - 42, max(2370 - x, fork));
    }
    case 2: {
      const barrier = min(x - 1250 - 42 * sin(z / 209), 1615 + 29 * cos(z / 157) - x, 737 - abs(z + 40));
      const mainland = min(x - 2070 - 55 * sin(z / 145), r - 51, 1000 - z + 80 * sin(x / 141));
      let d = max(barrier, mainland, oval(x, z, 890, -94, 103, 86));
      if (x > 1640 && x < 2110) for (const [a, b, u, v] of keys) d = max(d, oval(x, z, a, b, u, v));
      if (x > 2840 && abs(z) > 610)
        d = min(d, abs(z - 755 - 76 * sin(x / 62) + w) - 27, abs(z + 820 - 77 * cos(x / 73) + 2 * w) - 19);
      return d;
    }
    case 3: {
      // Meander continues inland. The backswamp breaks into distributaries.
      const marsh = sin(x / 59) + cos(z / 46) + 0.63 * sin((x + z) / 24) + 0.33 * cos(z / 11);
      const bank = z + 620 - 0.19 * (x - 2320) + 85 * sin(x / 190);
      return min(x - 440 - 74 * sin(z / 117), r - 114 + w, max(bank, marsh * 38 + 5), max(850 - z, marsh * 47 + 15));
    }
    case 4:
      return min(-oval(x, z, 788, -24, 268, 88), max(x - 872, abs(z + 26 - 45 * sin(x / 83)) - 41));
    case 5:
      return min(
        x - 1185 - 97 * sin(z / 215) - 0.00027 * z * z + w,
        r - 17,
        max(abs(x - 1652) - 91, abs(z + 397) - 94, abs((((x % 48) + 48) % 48) - 24) - 6),
      );
    case 6:
      return max(
        oval(x, z, 870, 80, 102, 71) + w,
        min(
          x - 1210 - 91 * sin(z / 219) + w,
          r - (105 + 144 * bell(x, z, 2640, 360, 396, 720) + 42 * cos(x / 159)),
          z + 788 + 89 * sin(x / 208) + w,
        ),
      );
    case 7: {
      // Puget Sound fingers, Lake Union and the ship canal.
      const bay = x - 1190 - 135 * sin(z / 155) - 0.00035 * z * z + w;
      const lake = -oval(x, z, 2190, 423, 383, 188) + w;
      const inlet = -oval(x, z, 1730, -823, 486, 173) + w;
      return min(bay, lake, inlet, r - 38 - w, abs(z + 944 + 103 * sin(x / 165)) - 34 + w);
    }
  }
}
export function grade(i, x, z) {
  const fade = smooth(1030, 798, abs(z)),
    h = bell;
  let y = 0;
  switch (i) {
    case 0:
      y = 6 * h(x, z, 2400, -300, 500);
      break;
    case 1:
      y = 2 * h(x, z, 2100, 0, 700);
      break;
    case 4:
      y = 9 * h(x, z, 1900, -200, 600) + 19 * h(x, z, 1780, -792, 370, 170);
      break;
    case 5:
      y =
        92 * h(x, z, 2970, -490, 392, 284) +
        47 * h(x, z, 1840, -589, 385, 242) +
        58 * h(x, z, 2360, -806, 425, 188) +
        57 * h(x, z, 3010, -855, 189, 185);
      break;
    case 6:
      y =
        (105 * h(x, z, 2220, -158, 374, 283) +
          71 * h(x, z, 2870, -435, 315, 240) +
          49 * h(x, z, 1720, 0, 177, 188) +
          78 * h(x, z, 2180, -682, 269, 178)) *
        smooth(120, -72, z);
      break;
    case 7:
      y = 55 * h(x, z, 2900, -313, 495, 363) + 24 * h(x, z, 2010, -240, 300, 224) + 39 * h(x, z, 1920, 724, 360, 204);
      break;
  }
  return 10 + y * fade;
}
// Retain the shared crossing at x=2680. Other streets follow local city geometry.
export function node(i, j, k) {
  let x = X(j),
    z = B(k),
    l = smooth(8, 2, j);
  switch (i) {
    case 0:
      if (j !== 5) x += l * (k - 4) * 16;
      z += l * (76 - abs(k - 3) * 16) * sin(j * 0.75);
      break;
    case 1:
      if (j !== 8) x += k < 4 ? (4 - k) * 7 : 0;
      z += k < 4 ? 12 * sin(j * 0.9) : 0;
      break;
    case 2:
      if (j < 2) x += 30 * sin(z / 170);
      if (j === 0 && k === 0) z += 23;
      else if (j !== 8) x += 22 * sin(k * 0.89 + j);
      z += j < 2 ? 25 * sin(k) : 18 * sin(j * 0.81 + k);
      break;
    case 3: {
      let bend = crescent(x) - crescent(2680);
      z += bend * (0.86 + 0.035 * (k - 4)) * smooth(1260, 1550, x) * smooth(3330, 3050, x);
      if (j !== 8) x += clamp((j - 6) * 10, -35, 36) * (k - 4) * 0.65 * smooth(0, 2, j);
      break;
    }
    case 4:
      if (j !== 8) x += 9.24 * sin(j * 0.72 + k * 0.61 + 4);
      if (k !== 4) z += 6.72 * sin(j * 0.82 - k * 0.3 + 4);
      break;
    case 5:
      if (j !== 8) x += 39 * sin(j * 0.72 + k * 0.63 + 5);
      if (k !== 4) z += 39 * sin(j * 0.82 - k * 0.3 + 5);
      break;
    case 6:
      if (j !== 8 && j !== 3) x += 15 * sin(j * 0.71 + k);
      z += k < 4 ? 16 * sin(j * 0.7) : 0;
      break;
    case 7:
      if (j !== 8) x += 39 * sin(k * 0.41 + j * 0.77);
      z += 35 * sin(j * 0.59 - k * 0.42);
      break;
  }
  if (j === 8) {
    x = 2680;
    z = B(k);
  }
  return [x, z];
}
export function approach(i, side) {
  const bend = [95, 126, 145, 105, 165, 172, 132, 155][i] * (side < 0 ? 0.91 : 1);
  return [
    [2680, 610],
    [2680 + bend * 0.42, 706],
    [2680 + bend, 791],
    [2670 + bend * 0.82, 848],
    [2631, 929],
    [end, Z],
  ].map(([x, z]) => [x, z * side]);
}
export const loop = (i) => [
  ...approach(i, -1).reverse(),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => node(i, 8, k)),
  ...approach(i, 1),
];
const banks = names.map((_, i) => [-1, 1].map((s) => [node(i, 8, s < 0 ? 0 : 8), ...approach(i, s)]));
// The canyon road follows the northern ridge and rejoins the street grid at both ends.
const canyon = [
  node(5, 9, 0),
  [2879, -685],
  [2944, -732],
  [2956, -811],
  [3018, -858],
  [3076, -831],
  [3104, -768],
  [3069, -716],
  [3092, -651],
  node(5, 11, 0),
];
export function canyonDistance(x, z) {
  if (x < 2760 || x > 3200 || z > -510 || z < -935) return 1e4;
  let d = 1e4;
  for (let j = 1; j < canyon.length; j++) d = Math.min(d, project(x, z, canyon[j - 1], canyon[j]).d);
  return d;
}
export function approachDistance(i, x, z) {
  if (Math.abs(z) < 540 || x < 2400 || x > 3000) return 1e4;
  let p = banks[i][z < 0 ? 0 : 1],
    d = 1e4;
  for (let j = 1; j < p.length; j++) d = Math.min(d, project(x, z, p[j - 1], p[j]).d);
  return d;
}
// Long parks occupy several former blocks. Keep their perimeter streets.
export function reserve(i, j, k) {
  if (i === 0 && j >= 8 && k <= 2) return 'Central Park';
  if (i === 6 && j >= 8 && k >= 2 && k <= 3) return 'Golden Gate Park';
  if (i === 1 && j < 2 && k < 4) return 'Grant Park';
  if (i === 7 && j >= 9 && k < 2) return 'Cascade foothills';
  if (i === 5 && (j === 7 || j === 8) && k === 4) return 'Freeway ramps';
  if (i === 5 && j >= 8 && k <= 1) return 'Griffith Park';
  if (i === 3 && k === 7) return 'Bayou';
  return '';
}
function keep(i, j, k, horiz) {
  let a = node(i, j, k),
    b = node(i, j + Number(horiz), k + Number(!horiz));
  if (!inside(...a, 14) || !inside(...b, 14)) return false;
  if (i === 3 && j === 6 && !horiz) return true;
  if (i === 2 && k === 7 && horiz && j === 4) return true;
  if (i === 7 && j === 5 && k === 5 && !horiz) return true;
  if (i === 7 && k === 8 && horiz && j >= 5 && j <= 7) return true;
  const park = reserve(i, j, k);
  if (park && park === reserve(i, j - Number(!horiz), k - Number(horiz))) return false;
  if (i === 2 && horiz && j >= 1 && j <= 3) return k === 2 || k === 4 || k === 7;
  if (i === 2 && !horiz && (j === 2 || j === 3)) return false;
  if (i === 3 && k >= 6 && j !== 6) return false;
  if (i === 3 && k === 5 && !horiz && j !== 6) return false;
  if (i === 6 && k >= 6 && j < 6 && !horiz) return j === 3;
  if (i === 5 && k === 0 && j >= 9) return false;
  if (i === 7 && k >= 6 && j < 6 && !horiz) return j === 2 || j === 5;
  if (horiz && k === 4) return true;
  const wet = [0, 0.5, 1].some((t) => shore(i, mix(a[0], b[0], t), mix(a[1], b[1], t)) < 6);
  if (!wet) return true;
  if (horiz) return (i === 1 && k <= 4) || (i === 5 && k !== 6) || (i === 2 && j === 0);
  return [[2, 5, 10], [1, 3, 5, 7, 10], [0, 1, 5, 10], [6], [0], [1, 4, 6, 10], [3], [2, 6, 10]][i].includes(j);
}
const key = (j, k, h) => j * 32 + k * 2 + Number(h);
const grid = names.map(() => new Set());
export const streetAt = (i, j, k, h) => grid[i].has(key(j, k, h));
export const circuit = (i, j, k) =>
  streetAt(i, j, k, true) && streetAt(i, j, k + 1, true) && streetAt(i, j, k, false) && streetAt(i, j + 1, k, false);
export const walkBlocks = (i) => [
  [i === 2 ? 0 : i === 5 ? 3 : 2, 1],
  [i === 2 ? 5 : 4, 3],
  [7, 2],
];
function scenic(i) {
  const n = (j, k) => node(i, j, k);
  // Each branch starts and ends on the street graph. Corner cutting rounds only interior bends.
  const routes = [
    [
      ['Hudson Parkway', n(8, 0), [2760, -676], [3020, -690], [3220, -497], [3290, -95], n(11, 4)],
      ['Brooklyn waterfront', n(2, 8), [1890, 667], [1990, 718], [2130, 670], n(5, 8)],
      ['Brooklyn Heights', n(5, 8), [2270, 692], [2420, 774], [2550, 737], [2600, 655], n(8, 8)],
    ],
    [
      ['Lake Shore Drive', n(0, 0), [1320, -363], [1323, -178], [1290, 35], [1257, 166], n(0, 5)],
      ['Prairie Avenue', n(3, 0), [1950, -657], [2090, -713], [2220, -720], [2380, -678], n(7, 0)],
      ['South Branch', n(9, 8), [2910, 706], [3076, 810], [3230, 695], [3260, 423], n(11, 6)],
    ],
    [
      ['Ocean Drive', n(0, 0), [1317, -438], [1277, -185], [1310, 82], [1320, 331], n(0, 7)],
      ['Biscayne Keys', n(1, 4), [1650, -40], [1730, -101], [1830, -98], [1953, -94], [2020, -52], n(4, 4)],
      ['Mangrove Trail', n(9, 8), [2880, 671], [2990, 722], [3110, 674], n(11, 8)],
    ],
    [
      [
        'River Road',
        n(1, 4),
        [1420, 218],
        [1200, 372],
        [1010, 392],
        [807, 262],
        [787, 114],
        [1024, 16],
        [1230, 43],
        n(0, 4),
      ],
      ['Algiers Point', n(6, 8), [2420, 660], [2520, 709], [2620, 689], n(8, 8)],
      ['Garden District', n(2, 0), [1730, -392], [1870, -577], [2010, -645], [2120, -655], n(5, 0)],
      ['Bayou Road', n(8, 0), [2750, -710], [2870, -752], [3070, -671], n(10, 0)],
    ],
    [
      [
        'Red Rock Scenic Drive',
        n(0, 3),
        [1260, -207],
        [1100, -270],
        [976, -254],
        [913, -143],
        [1000, 111],
        [1150, 205],
        [1290, 202],
        n(0, 5),
      ],
      ['Paradise Road', n(3, 8), [1990, 692], [2140, 734], [2300, 769], [2460, 681], n(7, 8)],
      ['Summerlin Parkway', n(2, 0), [1810, -682], [2030, -753], [2200, -700], [2390, -789], [2510, -674], n(7, 0)],
    ],
    [
      ['Pacific Coast Highway', n(0, 1), [1255, -253], [1258, -35], [1317, 201], [1372, 371], n(0, 7)],
      ['Venice Boulevard', n(3, 8), [1912, 663], [2030, 741], [2210, 753], [2380, 826], [2500, 717], n(7, 8)],
      [
        'Sunset Boulevard',
        n(2, 0),
        [1840, -634],
        [1960, -720],
        [2070, -670],
        [2130, -769],
        [2290, -805],
        [2410, -725],
        [2510, -702],
        n(7, 0),
      ],
      ['Mulholland Drive', n(8, 0), ...canyon, n(11, 1)],
    ],
    [
      ['Twin Peaks Drive', n(3, 0), [1950, -656], [2065, -707], [2230, -738], [2350, -680], [2290, -630], n(5, 0)],
      ['Marin Headlands', n(3, 8), [1990, 693], [2110, 739], [2310, 808], [2470, 838], n(8, 8)],
      ['Presidio Parkway', n(8, 8), [2770, 728], [2940, 816], [3150, 773], [3220, 651], n(11, 8)],
    ],
    [
      ['Lake Washington Boulevard', n(2, 8), [1760, 657], [1930, 754], [2110, 713], [2290, 842], [2430, 735], n(7, 8)],
      ['Ballard Avenue', n(3, 0), [1920, -663], [2050, -709], [2140, -680], n(5, 0)],
      ['Cascade Way', n(7, 0), [2520, -736], [2410, -827], [2230, -766], [2170, -669], n(5, 0)],
    ],
  ][i];
  // Outlying neighborhoods occupy fingers of buildable land. Leave the exposed ridges wild.
  routes.push(
    ...[
      [
        ['East River Drive', n(9, 8), [2880, 713], [3015, 784], [3208, 670], [3300, 448], [3240, 467], n(11, 7)],
        ['Heights Parkway', n(10, 0), [3080, -775], [3180, -910], [3270, -853], [3320, -623], [3300, -445], n(11, 2)],
      ],
      [
        ['Ashland Avenue', n(9, 0), [2840, -730], [2920, -899], [3050, -954], [3170, -843], [3170, -712], n(11, 0)],
        ['Riverside Drive', n(5, 8), [2225, 690], [2330, 749], [2430, 824], [2530, 819], n(7, 8)],
      ],
      [
        ['Coral Way', n(6, 0), [2445, -684], [2350, -820], [2230, -842], [2110, -746], n(5, 0)],
        ['Bayshore Drive', n(11, 1), [3310, -477], [3376, -233], [3340, -90], [3390, 86], [3290, 162], n(11, 5)],
      ],
      [
        [
          'Esplanade Avenue',
          n(0, 2),
          [1280, -311],
          [1080, -343],
          [963, -265],
          [885, -136],
          [1020, -73],
          [1215, -110],
          n(0, 3),
        ],
        [
          'St Charles Avenue',
          n(0, 1),
          [1340, -470],
          [1190, -425],
          [1147, -268],
          [1140, -159],
          [1122, 39],
          [1170, 172],
          n(0, 5),
        ],
        ['Bywater', n(11, 1), [3290, -343], [3370, -145], [3320, 74], [3230, 180], n(11, 5)],
      ],
      [
        ['Spring Valley', n(11, 2), [3280, -340], [3350, -170], [3340, 80], [3290, 231], [3355, 392], n(11, 8)],
        ['Henderson', n(9, 8), [2890, 725], [2990, 942], [3100, 993], [3180, 868], [3110, 727], n(10, 8)],
      ],
      [
        ['Laurel Canyon', n(11, 0), [3270, -624], [3340, -491], [3250, -343], [3370, -208], [3280, -51], n(11, 4)],
        ['Pasadena Drive', n(9, 8), [2880, 690], [2830, 815], [2930, 921], [3080, 872], [3160, 681], n(11, 8)],
      ],
      [
        ['Great Highway', n(9, 0), [2920, -686], [3100, -774], [3240, -576], [3320, -270], [3300, -53], n(11, 4)],
        ['Lincoln Boulevard', n(0, 2), [1280, -237], [1180, -103], [1248, -18], [1319, 82], n(0, 5)],
      ],
      [
        ['Magnolia Way', n(9, 8), [2800, 701], [2930, 840], [3060, 947], [3180, 812], [3220, 679], n(11, 8)],
        ['Ravenna Boulevard', n(11, 1), [3280, -301], [3325, -179], [3260, 15], [3370, 133], [3280, 211], n(11, 6)],
      ],
    ][i],
  );
  return routes.map(([name, ...p]) => {
    let pts = [p[0]];
    for (let j = 1; j < p.length - 1; j++)
      for (const q of [p[j - 1], p[j + 1]]) pts.push(p[j].map((v, k) => mix(v, q[k], 0.19)));
    pts.push(p.at(-1));
    return { name, p: pts, scenic: true };
  });
}
export const roads = names.map((_, i) => {
  let a = [{ p: loop(i), name: 'American Loop', main: true }];
  for (let h of [false, true])
    for (let row = 0; row <= (h ? 8 : 11); row++) {
      let line = null;
      for (let col = 0; col < (h ? 11 : 8); col++) {
        let j = h ? col : row,
          k = h ? row : col;
        if (!h && j === 8) {
          grid[i].add(key(j, k, h));
          continue;
        }
        if (!keep(i, j, k, h)) {
          line = null;
          continue;
        }
        grid[i].add(key(j, k, h));
        if (!line) {
          line = {
            name: h
              ? k === 4
                ? streets[i]
                : k + 1 + 'th Ave'
              : [
                  'Harbor',
                  'Market',
                  'Union',
                  'Grand',
                  'Main',
                  'Park',
                  'Pine',
                  'West',
                  'Lake',
                  'Hill',
                  'Cedar',
                  'Summit',
                ][j] + ' St',
            p: [node(i, j, k)],
          };
          a.push(line);
        }
        line.p.push(node(i, j + Number(h), k + Number(!h)));
      }
    }
  const list = a.concat(scenic(i)),
    connected = new Set([String(a[0].p[0])]);
  let old = -1;
  while (old !== connected.size) {
    old = connected.size;
    for (const r of list) if (r.p.some((p) => connected.has(String(p)))) for (const p of r.p) connected.add(String(p));
  }
  for (let j = 0; j <= 11; j++)
    for (let k = 0; k <= 8; k++)
      if (!connected.has(String(node(i, j, k)))) for (let h of [true, false]) grid[i].delete(key(j, k, h));
  return list.filter((r) => connected.has(String(r.p[0])));
});
export function project(x, z, a, b) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)),
    X = a[0] + dx * t,
    Z = a[1] + dz * t;
  return { x: X, z: Z, t, d: Math.hypot(x - X, z - Z), yaw: Math.atan2(dx, dz) };
}
export const segments = roads.map((rs) =>
  rs.flatMap((r) => r.p.slice(1).map((b, j) => ({ a: r.p[j], b, name: r.name, main: r.main, scenic: r.scenic }))),
);
export function nearest(i, x, z) {
  let best = { d: Infinity };
  for (let s of segments[i]) {
    if (
      Math.max(
        Math.min(s.a[0], s.b[0]) - x,
        x - Math.max(s.a[0], s.b[0]),
        Math.min(s.a[1], s.b[1]) - z,
        z - Math.max(s.a[1], s.b[1]),
      ) > best.d
    )
      continue;
    let p = project(x, z, s.a, s.b);
    if (p.d < best.d) best = { ...p, ...s };
  }
  return best;
}
export const centers = (i, j, k) => {
  let a = node(i, j, k),
    b = node(i, j + 1, k + 1);
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
};
// Each reservation owns a whole parcel. Natural islands and piers have explicit coordinates.
const catalog = [
  'Empire:5:3|Chrysler:6:2|OneWorld:2:3|Times:5:4|Flatiron:4:2|GrandCentral:6:3|Library:4:3|Rockefeller:6:4|Exchange:2:2|HighLine:3:1|GardenArena:5:2|CentralPark:8:1|Liberty:-845:64',
  'Willis:5:3|Hancock:3:4|Marina:5:4|Wrigley:4:4|Tribune:6:4|Bean:3:3|Buckingham:2:2|NavyPier:0:3|ArtInstitute:4:2|Millennium:2:3|Merchandise:7:3',
  'Freedom:4:3|Vizcaya:5:1|Wynwood:7:2|Havana:8:3|MarinaHotel:0:2|Collins:0:3|Brickell:5:3|Yachts:0:1|SouthBeach:0:4|StarIsland:-890:94|Bayside:4:4',
  'Cathedral:5:3|Jackson:5:4|FrenchMarket:3:4|CafeMonde:4:4|Garden:9:2|Superdome:7:2|Jazz:4:3|Cabildo:6:3|Crescent:1:3|Bourbon:6:4|Plantation:10:1',
  'Sphere:5:3|Bellagio:5:4|Caesars:6:4|Venetian:6:3|Paris:4:4|NYNY:3:4|Luxor:2:4|Excalibur:3:3|Wynn:7:3|HighRoller:7:4|Fremont:9:3|Strat:10:4|Welcome:1:3|Dam:-1054:0',
  'Griffith:9:1|Hollywood:9:0|Chinese:5:3|Dolby:6:3|CityHall:6:7|USBank:5:7|Disney:7:7|Rodeo:7:2|SantaMonica:0:3|Venice:1:2|Getty:10:2|Studio:4:2|WalkOfFame:5:4|Malibu:0:0',
  'Transamerica:5:3|Salesforce:4:4|Coit:3:2|Lombard:6:2|Painted:6:3|Pier39:0:4|Ferry:1:3|CityHallSF:7:3|Palace:2:1|Chinatown:4:3|GoldenPark:9:2|Alcatraz:-870:-80|Wharf:0:2',
  'Needle:5:3|Pike:2:3|GreatWheel:0:3|MoPop:5:4|Spheres:6:3|SeattleLibrary:4:3|Columbia:3:3|Smith:3:4|FloatHomes:2:7|FerryPort:0:2|GasWorks:7:4|RainierPark:10:1',
];
export const sites = catalog.map((row, i) =>
  row.split('|').map((v) => {
    let [id, j, k] = v.split(':');
    j = +j;
    k = +k;
    let [x, z] = j < 0 ? [-j, -k] : centers(i, j, k);
    if (id === 'NavyPier') x = 1330;
    return { id, j, k, x, z, y: j < 0 ? 6 : grade(i, x, z) };
  }),
);
export const parks = ['CentralPark', 'Millennium', 'Jackson', 'GoldenPark', 'RainierPark', 'SouthBeach', 'WalkOfFame'];
export const entrances = names.map((_, i) => ({ x: 2696, z: -40, y: grade(i, 2696, -40) }));
