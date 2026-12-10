import {
  Geo,
  S,
  M,
  pi,
  T,
  range,
  stone,
  ivory,
  wall,
  brick,
  red,
  wood,
  tile,
  gold,
  jade,
  glass,
  steel,
  lit,
  dark,
  tower,
  road,
  box,
  pole,
  orb,
  beam,
  path,
  plaque,
  tree,
  walk,
  fleet,
  cars,
  promenade,
  roof,
  rail,
  hall,
  shop,
  office,
  Path,
  ACT,
} from './kit.js';
import { bund, pearl, north, south, bay, shore } from './terrain.js';
import { shanghai, shenzhen, canton, bundHouse } from './skyline.js';
export function cycle(c, pts, y = 3.1) {
  let p = new Path(c, pts, { closed: false, y });
  for (let j = 0; j < 8; j++)
    c.world.life.drive(c, 'bike', p, {
      speed: 3 + j * 0.16,
      lane: 1.4,
      riders: [{ kind: 'man', x: -0.1, y: 0.03, z: 0, act: ACT.cycle }],
    });
}
function avenue(c, pts, width = 14, traffic = true) {
  for (let j = 1; j < pts.length; j++) {
    let [x, y, z] = pts[j - 1],
      [X, Y, Z] = pts[j],
      l = Math.hypot(X - x, Z - z),
      g = c.geo(x, z);
    g.at(
      (x + X) / 2,
      (y + Y) / 2,
      (z + Z) / 2,
      Math.atan2(z - Z, X - x),
      () => {
        let L = Math.hypot(l, Y - y);
        box(g, road, 0, -0.95, 0, L + 0.48, 0.95, width);
        for (let a of [-1, 1]) box(g, ivory, 0, -0.09, a * (width / 2 - 0.3), L, 0.19, 0.18);
        for (let u = -L / 2 + 2; u < L / 2; u += 8) box(g, ivory, u, 0, 0, 3, 0.025, 0.14);
      },
      1,
      0,
      Math.atan2(Y - y, l),
    );
  }
  if (traffic) cars(c, pts, Math.min(28, pts.length + 10));
}
export function huangpu(c) {
  shanghai(c);
  const ship = new Geo();
  box(ship, dark, 0, -1, 0, 53, 3.2, 10);
  box(ship, ivory, -20, 2, 0, 8, 7, 9);
  box(ship, glass, -20, 7, 0, 8.2, 1, 9.2);
  pole(ship, steel, -20, 9, 0, 0.17, 5);
  for (let j = 0; j < 6; j++)
    for (let k = 0; k < 3; k++)
      box(ship, [red, jade, steel, wood][(j + k) % 4], -11 + j * 6, 2.2, k * 3 - 3, 5.8, 2.6 + (j % 2) * 2.6, 2.8);
  const cargo = c.mesh(ship),
    pose = (t) => {
      let a = t * 0.015,
        z = 382 * Math.sin(a),
        h = Math.sign(Math.cos(a));
      return { x: bund(z) + 96, y: 0, z, hx: h * 0.3125 * Math.cos(z / 240), hz: h, speed: 5 };
    };
  c.on((t) => {
    let p = pose(t);
    cargo.position.set(p.x, 0, p.z);
    cargo.rotation.y = Math.atan2(-p.hz, p.hx);
  });
  c.world.water.boat(1, pose, 26, 5);
  for (let j = -7; j <= 7; j++) {
    let z = j * 53,
      x = bund(z) - 236,
      yaw = pi / 2 + Math.atan(0.3125 * Math.cos(z / 240));
    bundHouse(c, x, z, j, yaw);
  }
  let line = range(45).map((j) => {
    let z = j * 18 - 396;
    return [bund(z) - 207, 3.17, z];
  });
  avenue(c, line);
  let pts = line.map(([x, y, z]) => [x + 22, z]);
  walk(c, pts, 145);
  cycle(c, pts, 3);
  for (let [x, z] of pts) tree(c, x - 5, z, 'broad', 0.95);
  for (let j = -12; j <= 12; j++) shop(c, 913, j * 14, pi / 2, j % 2 ? '石库门' : '小笼馆', 13, 'lane');
  promenade(c, 927, 0, -pi / 2, 352);
  const river = range(18).map((j) => {
    let z = -410 + j * 48;
    return [bund(z), z];
  });
  fleet(c, river, 'ferry', 5, 7, 66, 1.24);
  fleet(c, river, 'trawler', 4, 4, 24, 1.7);
  avenue(c, [
    [1694, 3.14, -590],
    [1694, 3.14, 560],
  ]);
}
export function guangzhou(c) {
  canton(c);
  for (let j = -10; j <= 10; j++) {
    let z = j * 14;
    shop(c, 1172, z, pi / 2, j % 2 ? '西关茶楼' : '花城饼家', 13, 'arc');
    if (j % 3 === 0) {
      tree(c, 1196, z, 'mango', 1.42);
      for (let k = 0; k < 6; k++)
        pole(c.detail(1196, z), wood, 1196 + Math.cos(k) * 2, 3, z + Math.sin(k) * 2, 0.055, 7);
    }
  }
  promenade(c, 1186, 0, -pi / 2, 286, 3, 'mango');
  cycle(c, [
    [1189, -135],
    [1189, 135],
  ]);
  box(c.geo(1030, 0), stone, 1030, 2.55, 0, 242, 0.52, 72);
  walk(
    c,
    [
      [939, 0],
      [1144, 0],
    ],
    53,
    3.09,
  );
  for (let a of [-1, 1]) for (let x = 931; x < 1140; x += 13) tree(c, x, a * 28, 'datepalm');
  let g = c.geo(1370, 219);
  const deck = (x) => 3.1 + 15 * (1 - ((x - 1390) / 170) ** 2);
  for (let j = 0; j < 85; j++) {
    let x = 1220 + j * 4,
      y = deck(x),
      z = 224 + 12 * Math.sin((j * pi) / 85);
    box(g, ivory, x, y - 1, z, 4.1, 1, 11);
    for (let a of [-1, 1]) pole(g, steel, x, y, z + a * 5, 0.07, 1.2);
    if (j % 2 === 0 && j >= 10 && j <= 74)
      beam(
        g,
        steel,
        [x, y, z - 4],
        [x, y + 53 * Math.sin(((j - 10) * pi) / 64), z - 4 - 16 * Math.sin(((j - 10) * pi) / 64)],
        0.12,
      );
  }
  path(
    g,
    ivory,
    range(65).map((k) => {
      let x = 1260 + k * 4;
      return [
        x,
        deck(x) + 53 * Math.sin((k * pi) / 64),
        220 + 12 * Math.sin(((k + 10) * pi) / 85) - 16 * Math.sin((k * pi) / 64),
      ];
    }),
    1.3,
  );
  walk(
    c,
    range(20).map((k) => [1223 + k * 17, deck(1223 + k * 17), 224 + 12 * Math.sin((k * pi) / 19)]),
    52,
  );
  fleet(
    c,
    range(20).map((j) => [pearl(j * 44 - 415), j * 44 - 415]),
    'ferry',
    5,
    6,
    38,
  );
  avenue(c, [
    [1580, 3.14, -480],
    [1580, 3.14, 460],
  ]);
}
export function chongqing(c) {
  const g = c.geo(1410, 0),
    r = S([0.68, 0.055, 0.019], M.PAINT);
  // Terraced stilt houses face the Jialing river. Each platform extends into the hillside.
  for (let j = -7; j <= 7; j++) {
    let x = 1390 + j * 16;
    for (let k = 0; k < 6; k++) {
      if (k > 3 && Math.abs(j) % 5 === 2) continue;
      let z = north(x) + 92 + 12 * k,
        y = 16 + k * 11 + 2 * Math.cos(j * 0.8);
      box(g, brick, x, -3, z + 3, 15.9, y + 2, 12);
      box(g, wood, x, y - 1, z, 16, 1, 16);
      for (let u of [-6, 0, 6]) pole(g, wood, x + u, -2, z - 7, 0.31, y + 2);
      shop(c, x, z, pi, j % 3 ? '山城老街' : '洪崖洞', 14, 'stilt', y);
      box(g, lit, x, y - 0.15, z - 8, 15, 0.13, 0.12);
      if (k === 5 && [-6, -3, 0, 4, 6].includes(j)) {
        const H = j === 0 ? 9 : 5;
        g.at(x, y + 8, z, 0, () => {
          box(g, wood, 0, 0, 0, 9, H, 7);
          for (let a of [-1, 1])
            for (let u = -4; u <= 4; u += 2) {
              box(g, lit, u, H - 2.9, a * 3.51, 1.31, 1.73, 0.08);
              box(g, wood, u, H - 2.9, a * 3.59, 0.08, 1.74, 0.08);
            }
          roof(g, 10, 8, H, 3.75, tile, 1.77, 1.44, true);
          if (!j) roof(g, 12, 10, 4, 2.9, tile, 1.9, 1.18, true);
        });
      }
      if (j % 3 === 0) c.lamp(x, y + 2, z - 8, [1, 0.27, 0.045], 12, 1.8);
    }
  }
  for (let j = 0; j < 360; j++) box(g, stone, 1522, 0, north(1522) + 89 + j * 0.34, 6, 7 + j * 0.2, 0.36);
  // Qiansimen crossing
  let x = 1560;
  avenue(
    c,
    [
      [x, 92, -455],
      [x, 92, 100],
    ],
    20,
  );
  for (let p of [-288, -49]) {
    for (let a of [-1, 1]) {
      beam(g, r, [x + a * 12, -11, p], [x + a * 3, 209, p], 3.1, 8);
      for (let j = -9; j <= 9; j++)
        if (j) beam(g, r, [x + a * 4, 202 - Math.abs(j) * 2, p], [x + a * 10, 92, p + j * 11], 0.16, 5);
    }
    box(g, r, x, 88, p, 29, 3.5, 9);
  }
  // Chaotianmen's curved crown
  for (let j = 0; j < 6; j++) {
    let u = 1720 + (j % 2) * 48,
      v = -20 + Math.floor(j / 2) * 46,
      h = j === 2 || j === 3 ? 338 : 246;
    office(c, u, v, 38, 34, h, 63);
    box(g, stone, u, -3, v, 40, 66, 36);
  }
  box(g, tower, 1744, 297, 26, 99, 23, 145);
  for (let j = -6; j <= 6; j++) box(g, steel, 1744, 297, 26 + j * 11, 100, 24, 1);
  // Rail station, rooms above and below a through opening
  const z = 82,
    Y = 105;
  box(g, tower, 1140, 0, z, 38, Y - 1, 31);
  for (let level = 40; level < 161; level += 4)
    if (level < 104 || level > 111) box(g, ivory, 1140, level, z, 38.25, 0.32, 31.26);
  for (let a of [-1, 1]) {
    box(g, red, 1140, 110, z + a * 15.6, 38, 0.8, 0.25);
    box(g, steel, 1140, 104, z + a * 15.6, 38, 0.4, 0.25);
  }
  for (let u = 1010; u < 1535; u += 4) box(g, dark, u, Y, z, 0.2, 0.1, 2.7);
  box(g, tower, 1140, Y + 6, z, 38, 58, 31);
  for (let a of [-1, 1]) box(g, wall, 1140, Y - 1, z + a * 11, 38, 7, 8);
  box(g, stone, 1270, Y - 2, z, 530, 2, 6);
  for (let a of [-1, 1]) box(g, steel, 1270, Y, z + a * 0.85, 530, 0.15, 0.12);
  for (let u = 1010; u < 1540; u += 27) pole(g, stone, u, 0, z, 1.1, Y - 2);
  for (let j = 0; j < 4; j++)
    c.world.life.custom(
      c,
      'v',
      'metro',
      (t, o) => {
        o.x = 1270 + 202 * Math.sin(t * 0.06) + (j - 1.5) * 20;
        o.y = Y;
        o.z = z;
        o.yaw = 0;
      },
      { tint: [0.92, 0.84, 0.55] },
    );
  const cable = range(41).map((j) => [1300, 149 - 27 * Math.sin((j * pi) / 40), 156 + j * 8]);
  path(g, dark, cable, 0.11);
  for (let p of [cable[0], cable[40]]) pole(g, steel, p[0], 0, p[2], 1.6, p[1]);
  c.world.life.drive(c, 'cablecar', new Path(c, cable, { closed: false }), { speed: 6, scale: 2 });
  let roadPts = range(36).map((j) => [950 + j * 15, 97 + 10 * Math.cos(j * 0.18), 158 + 26 * Math.sin(j * 0.24)]);
  const ramps = range(41).map((j) => {
    let a = (j * T) / 40;
    return [1490 + 70 * Math.cos(a), 90 + 4 * Math.cos(a), 139 + 48 * Math.sin(a)];
  });
  avenue(c, ramps, 9, false);
  for (let j = 0; j < 40; j += 3) {
    let [u, h, v] = ramps[j];
    pole(g, stone, u, 0, v, 1, h);
  }
  avenue(c, roadPts);
  for (let [u, y, v] of roadPts) pole(g, stone, u, 0, v, 1.35, y - 1);
  fleet(
    c,
    range(22).map((j) => [970 + j * 53, north(970 + j * 53)]),
    'ferry',
    6,
    6,
    21,
  );
  fleet(
    c,
    range(16).map((j) => [1070 + j * 50, south(1070 + j * 50)]),
    'trawler',
    5,
    4,
    16,
  );
}
export function shenzhenBay(c) {
  shenzhen(c);
  let pts = range(49).map((j) => {
    let z = j * 17 - 408;
    return [bay(z) + 12, 3.18, z];
  });
  avenue(c, pts, 9, false);
  walk(c, pts, 94, null, ACT.run);
  cycle(c, pts);
  for (let [x, y, z] of pts) {
    tree(c, x + 8, z, 'coconut', 0.91);
    for (let k = 0; k < 5; k++) tree(c, x + 14 + k, z, 'flowers');
  }
  for (let j = 0; j < 145; j++) {
    let z = -205 - c.rng() * 173,
      x = bay(z) - c.rng() * 8 + 1,
      g = c.detail(x, z);
    c.add('mango', x, 0.16, z, j, 0.55);
    for (let k = 0; k < 5; k++)
      beam(g, wood, [x, 1.7, z], [x + 1.4 * Math.cos(k), -1, z + 1.4 * Math.sin(k)], 0.09);
  }
  let g = c.geo(1385, 164);
  box(g, ivory, 1385, 3, 164, 264, 0.46, 6);
  rail(g, steel, 1385, 3.46, 161, 264);
  walk(
    c,
    [
      [1255, 164],
      [1515, 164],
    ],
    42,
    3.46,
  );
  for (let j = 0; j < 68; j++) {
    let a = (T * j) / 68;
    tree(c, 1385 + 136 * Math.cos(a), 164 + 166 * Math.sin(a), 'broad2');
  }
  avenue(c, [
    [1552, 3.14, -515],
    [1552, 3.14, 520],
  ]);
  fleet(
    c,
    [
      [850, -265],
      [948, 0],
      [1070, 365],
    ],
    'sailboat',
    11,
    3,
    54,
    1.4,
  );
}
