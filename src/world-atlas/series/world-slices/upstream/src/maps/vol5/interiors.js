import * as K from './kit.js';
const { box, cyl, rod, ball, steel, iron, cyan, pink, amber, ivory, wood, glass, red, brick, gold, sign } = K;
// Leave the front platform free. The rear scenery starts beyond its tactile strip.
export function interiors(c, g, f) {
  const i = c.i;
  if (i < 2) {
    box(g, gold, 0, -9.82, -10.6, 49, 0.04, 0.34);
    for (let j = -24; j <= 24; j++) box(g, wood, j, -10, -17, 0.34, 0.14, 4);
    for (let j = -3; j <= 3; j++) {
      let x = j * 7;
      box(g, steel, x, -1, -16, 0.41, 0.48, 19);
      for (let u of [-1, 1]) rod(g, steel, [x, -1, -12], [x + u * 3, -0.1, -12], 0.1);
      box(g, ivory, x, -9.9, -25.8, 6.98, 8, 0.21);
      box(g, i ? brick : K.green, x, -6, -25.65, 6.98, 0.62, 0.12);
      sign(c, g, i ? 'CHICAGO' : 'GRAND CENTRAL', x, -4, -25.49, 5.6, 1.1, 0.6);
      sign(c, g, j % 2 ? 'EXIT' : i ? 'WEST' : 'SUBWAY', x, -3, -10.4, 3.5, 0.95, 0.65);
      if (i) for (let k = 0; k < 4; k++) box(g, wood, x + k * 0.87 - 2, -10, -22, 0.85, 1.2 + (k % 3), 0.87);
    }
    if (!i) {
      box(g, K.cement, 0, -0.4, -21, 50, 0.48, 8);
      K.rail(g, 0, 0.08, -17, 49);
      for (let x of [-18, 18]) K.steps(g, x, -9.95, -19, 3, 10, 16);
      for (let j = -3; j <= 3; j++) box(g, amber, j * 7, 4, -22, 5, 0.11, 0.22);
    }
  } else if (i === 2) {
    for (let j = 0; j < 145; j++) {
      let x = 24 * Math.sin(j * 2.31),
        z = -13 - ((j * 29) % 123) / 10,
        h = 1.4 + 4 * Math.sin(j * 0.53) ** 2;
      cyl(g, K.stone, x, 10 - h, z, 0.09, h, 7, 1.8);
      if (j % 2) ball(g, K.stone, x, -10, z, 1.9, h * 0.65, 1.9, 7);
      else {
        let y = -6 + 2 * Math.sin(j * 0.61);
        ball(g, j % 3 ? K.orange : gold, x, y, z, 0.36, 0.16, 0.12, 7);
        ball(g, ivory, x - 0.35, y, z, 0.09, 0.15, 0.05, 6);
      }
    }
  } else if (i === 3 || i === 5) {
    for (let k = 0; k < 4; k++)
      for (let j = -3; j <= 3; j++) {
        let x = j * 7,
          z = -14 - k * 3;
        if (i === 3) {
          cyl(g, wood, x, -10, z, 0.76, 1.95, 12);
          for (let y of [-9.7, -8.48]) cyl(g, iron, x, y, z, 0.79, 0.09, 12);
        } else {
          rod(g, k % 2 ? red : steel, [x - 3.5, 4 - k, z], [x + 3.5, 4 - k, z], 0.38);
          box(g, iron, x, 2 - k, z, 0.13, 8, 0.12);
        }
      }
  } else if (i === 6) {
    for (let x of [-13, 0, 13]) {
      let z = -17;
      for (let j = 0; j < 48; j++) {
        let pt = (a) => [x + 5.3 * Math.cos(a), -2 + 5.3 * Math.sin(a), z],
          a = (j * Math.PI) / 24;
        rod(g, gold, pt(a), pt(a + Math.PI / 24), 0.25);
        if (j % 4 === 0) rod(g, red, [x, -2, z], pt(a), 0.14);
      }
      box(g, iron, x, -10, z + 1, 2, 8, 1);
      ball(g, steel, x, -2, z + 1, 0.96, 0.96, 1.8);
    }
    for (let y of [-7.3, 3.3]) rod(g, iron, [-24, y, -17], [24, y, -17], 0.08);
  } else {
    for (let j = -3; j <= 3; j++) {
      let x = j * 7;
      box(g, i === 7 ? brick : steel, x, -10, -20, 6.98, 17, 1);
      K.awning(g, x, -3, -18.4, 6.4, 2, 0.62, i === 7 ? K.green : pink);
      for (let k = -2; k <= 2; k++) {
        box(g, wood, x + k * 1.14, -10, -18.36, 0.09, 6.9, 0.13);
        box(g, i === 7 ? amber : cyan, x + k * 1.14 + 0.36, -7, -18.3, 0.48, 0.72, 0.13);
      }
      box(g, i === 7 ? amber : cyan, x, 8.98, -14, 5, 0.14, 4);
      for (let k = -2; k <= 2; k++) box(g, iron, x + k, 8.86, -14, 0.08, 0.16, 4);
    }
  }
}
