import * as K from './kit.js';
const {
  box,
  cyl,
  rod,
  ball,
  spin,
  ring,
  profile,
  frustum,
  arcade,
  spire,
  mast,
  paint,
  ivory,
  white,
  steel,
  iron,
  glass,
  blueGlass,
  copper,
  gold,
  red,
  brick,
  amber,
  slate,
  stone,
} = K;
export const cream = paint('#dabd93', 50);
export function classical(g, w, d, h, s = cream) {
  box(g, stone, 0, 0, 0, w + 5, 1, d + 6);
  box(g, s, 0, 1, -2, w, h, d - 4);
  for (let j = 0; j <= 10; j++) {
    let x = (j / 10 - 0.5) * (w - 4);
    cyl(g, ivory, x, 1, d / 2 - 1, 0.66, h - 1, 12, 0.48);
    box(g, ivory, x, h - 0.5, d / 2 - 1, 1.65, 0.68, 1.65);
  }
  box(g, ivory, 0, h + 0.1, 0, w + 2, 1.4, d + 1);
  frustum(g, stone, 0, h + 1.5, 0, w + 2, d + 1, 0.3, d + 1, 6);
  K.steps(g, 0, 0, d / 2 + 3, w * 0.76, 1, 3);
}
export function dome(g, y, r) {
  cyl(g, cream, 0, y, 0, r, 7, 32);
  spin(g, 24, r, y, () => cyl(g, ivory, 0, 0, 0, 0.38, 7));
  ball(g, copper, 0, y + 7, 0, r, r, r, 32);
  spire(g, 0, y + 7 + r, 0, 7, 1.2);
}
export function tiers(g, s, arr) {
  let y = 0;
  for (let [w, d, h] of arr) {
    box(g, s, 0, y, 0, w, h, d);
    box(g, ivory, 0, y + h - 0.18, 0, w + 0.52, 0.36, d + 0.52);
    y += h;
  }
  return y;
}
export function liberty(g) {
  let pat = paint('#6bad96', K.M.METAL),
    deep = paint('#438a7c', K.M.METAL);
  spin(g, 11, 19, 0, () => frustum(g, stone, 0, 0, 0, 15, 17, 12, 14, 7));
  frustum(g, stone, 0, 0, 0, 43, 43, 31, 31, 14);
  box(g, ivory, 0, 14, 0, 30, 3, 30);
  frustum(g, cream, 0, 17, 0, 24, 24, 19, 19, 24);
  box(g, stone, 0, 41, 0, 24, 5, 24);
  profile(
    g,
    pat,
    0,
    0,
    [
      [46, 7],
      [55, 6],
      [64, 4.5],
      [71, 5.6],
      [74, 2.1],
      [76, 1.7],
    ],
    22,
  );
  for (let j = 0; j < 31; j++) {
    let a = j * 0.203;
    rod(
      g,
      j % 3 ? pat : deep,
      [6.9 * Math.sin(a), 46, 6.9 * Math.cos(a)],
      [4.1 * Math.sin(a + 0.65), 68, 4.1 * Math.cos(a + 0.65)],
      0.42,
    );
  }
  ball(g, pat, 0, 77, 0, 2.35, 3, 2.2, 18);
  ball(g, pat, 0, 77, 2, 0.48, 0.79, 0.46);
  cyl(g, deep, 0, 78.6, 0, 2.8, 0.65, 24);
  for (let j = -3; j <= 3; j++) {
    let a = j * 0.5;
    rod(g, pat, [2 * Math.sin(a), 79, 0], [6.8 * Math.sin(a), 79 + 5.4 * Math.cos(a), 0], 0.23);
  }
  rod(g, pat, [-4, 71, 0], [-7, 79, 1], 1.48);
  rod(g, pat, [-7, 79, 1], [-7.6, 86, 1], 0.95);
  cyl(g, deep, -7.6, 84, 1, 1.06, 4, 12, 2.1);
  ball(g, gold, -7.6, 89, 1, 1.25, 2.5, 1.25);
  spire(g, -7.6, 90, 1, 3, 1, gold);
  rod(g, pat, [4, 71, 0], [6, 64, 1], 1.5);
  rod(g, pat, [6, 64, 1], [4, 68, 4], 1.1);
  box(g, deep, 4, 65, 4, 4, 7, 1);
}
export function needle(g) {
  cyl(g, iron, 0, 0, 0, 4, 139);
  spin(g, 3, 0, 0, () => {
    for (let d of [-1, 1]) {
      rod(g, white, [d * 4, 0, 17], [d * 1.5, 79, 7], 1.5);
      rod(g, white, [d * 1.5, 79, 7], [d * 6, 141, 18], 1.3);
    }
  });
  profile(
    g,
    steel,
    0,
    0,
    [
      [135, 10],
      [141, 21],
      [144, 24],
      [146, 20],
    ],
    48,
  );
  cyl(g, blueGlass, 0, 146, 0, 18, 7, 48, 20);
  cyl(g, amber, 0, 152, 0, 20, 0.56, 48);
  cyl(g, ivory, 0, 153, 0, 25, 6, 48, 6);
  mast(g, 0, 159, 0, 25);
}
export function eiffel(g) {
  const levels = [
    [0, 31],
    [30, 16],
    [58, 8],
    [94, 4],
    [144, 1.2],
  ];
  for (let j = 1; j < levels.length; j++) {
    let [a, r] = levels[j - 1],
      [b, R] = levels[j];
    for (let u of [-1, 1])
      for (let v of [-1, 1]) {
        let p = (t, d) => [
          u * (r + (R - r) * t) + d * (3.2 - (2.8 * (a + t * (b - a))) / 144),
          a + t * (b - a),
          v * (r + (R - r) * t),
        ];
        for (let d of [-1, 1]) {
          rod(g, iron, p(0, d), p(1, d), 0.48);
          for (let k = 0; k < 9; k++) rod(g, gold, p(k / 9, d), p((k + 1) / 9, -d), 0.21);
        }
        rod(g, amber, p(0, 0), p(1, 0), 0.17);
      }
    if (j < 3 || j === 4) box(g, K.bronze, 0, b, 0, R * 2 + 8, 3, R * 2 + 8);
  }
  mast(g, 0, 147, 0, 18);
}
export function cathedral(g) {
  box(g, ivory, 0, 0, 0, 53, 22, 64);
  frustum(g, slate, 0, 22, 0, 54, 65, 1, 65, 9);
  arcade(g, ivory, 0, 0, 34, 5, 8, 12, 4);
  for (let k of [-1, 0, 1]) {
    let H = k ? 30 : 44,
      x = k * 21;
    box(g, ivory, x, 0, 30, 10, H, 11);
    box(g, glass, x, H - 9, 35.55, 4, 6, 0.18);
    box(g, white, x, H, 30, 12, 1, 13);
    spire(g, x, H + 1, 30, k ? 15 : 25, 6, slate, 8);
    box(g, gold, x, H + (k ? 16 : 26), 30, 0.25, 2, 0.25);
    box(g, gold, x, H + (k ? 17 : 27), 30, 1.42, 0.23, 0.24);
  }
  ball(g, iron, 0, 28, 35.7, 3, 3, 0.18);
  ball(g, ivory, 0, 28, 35.9, 2.7, 2.7, 0.1);
  box(g, iron, 0, 28, 36.05, 0.15, 2, 0.1);
  box(g, iron, 1, 28, 36.05, 2, 0.23, 0.1);
}
export function pier(g) {
  box(g, K.wood, 0, -0.9, 0, 96, 0.9, 50);
  for (let x = -44; x <= 44; x += 8) for (let z of [-21, 21]) cyl(g, K.wood, x, -18, z, 0.5, 19, 8);
  for (let j = -3; j <= 3; j++) {
    box(g, j % 2 ? cream : brick, j * 12, 0, -17, 10, 5, 10);
    cyl(g, j % 2 ? red : ivory, j * 12, 5, -17, 7, 4, 4, 0.1);
  }
}
export function towerClock(g, h) {
  tiers(g, cream, [
    [68, 42, 18],
    [36, 29, 16],
    [21, 21, h - 44],
    [24, 24, 10],
  ]);
  for (let j = 0; j < 4; j++)
    g.at(0, h - 6, 0, (j * Math.PI) / 2, () => {
      ball(g, ivory, 0, 0, 12.1, 4, 4, 0.14);
      box(g, iron, 0, 0, 12.3, 0.23, 3, 0.12);
      box(g, iron, 1, 0, 12.3, 2, 0.23, 0.12);
    });
  spire(g, 0, h, 0, 21, 16, copper, 8);
}
