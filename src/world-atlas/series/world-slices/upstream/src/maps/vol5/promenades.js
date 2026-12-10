import * as K from './kit.js';
const { box, ball, cyl, rod, wood, ivory, iron, glass, steel, red, gold, amber, pink, green, cyan, sign } = K;
// Local courtyards leave the central approach clear. Fixtures and their light pools share coordinates.
export function promenade(c, g, p) {
  const { x, y, z, id } = p,
    i = c.i;
  const lamp = (u, h, v, color = [1, 0.46, 0.18], size = 9) => c.lamp(x + u, y + h, z + v, color, size, 1.4);
  if (id === 'Chinese') {
    for (let u of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        let X = u * (16 + j * 4.6);
        cyl(g, red, X, 0, 21.2, 0.43, 15);
        cyl(g, gold, X, 4, 21.2, 0.49, 0.21);
        for (let k = 0; k < 5; k++) box(g, gold, X, 14 + k * 0.41, 22, 1.1 + k * 0.61, 0.21, 0.62);
      }
      for (let k = 0; k < 5; k++) {
        let X = u * (30 + k * 3.4);
        box(g, iron, X, 0, 10, 3.39, 10, 17);
        box(g, red, X, 1, 18.6, 2.6, 5, 0.22);
        box(g, amber, X, 9, 18.7, 3.36, 0.25, 0.16);
      }
      for (let j = 0; j < 5; j++) {
        let X = u * (4 + j * 2.8);
        box(g, iron, X, 0, 20.19, 2.61, 6, 0.31);
        box(g, glass, X, 1, 20.38, 2.24, 4.4, 0.14);
        ball(g, amber, X, 7, 21, 0.46, 0.7, 0.46);
        lamp(X, 5, 22);
      }
      for (let k = 0; k < 6; k++) {
        let X = u * 17,
          Z = 25 + k * 4;
        box(g, iron, X, 0.01, Z, 2.5, 0.04, 3.95);
        cyl(g, gold, X, 0.06, Z, 0.55, 0.03, 5);
      }
    }
    for (let j = 0; j < 4; j++) box(g, j % 2 ? gold : red, 0, 9 + j * 0.29, 23.8, 28 + j, 0.23, 7);
    K.hipRoof(g, 30, 8, 10.1, 4, 2, green, { flare: 1.2, curve: 1 });
    sign(c, g, 'HOLLYWOOD STUDIOS', 0, 9.52, 27.44, 17, 1, 0.54);
  }
  if (id === 'Times') {
    for (let u of [-1, 1])
      for (let j = -4; j <= 4; j++) {
        let Z = j * 7.5;
        g.at(u * 18.1, 0, Z, (-u * Math.PI) / 2, () => {
          box(g, iron, 0, 0, 0, 7.45, 6, 0.9);
          box(g, glass, 0, 0.32, 0.49, 6.9, 3.9, 0.18);
          for (let k = -2; k <= 2; k++) box(g, steel, k * 1.43, 0, 0.63, 0.09, 4.4, 0.11);
          sign(c, g, ['DELI • 24H', 'PIZZA', 'HUDSON BOOKS'][(j + 4) % 3], 0, 5, 0.6, 6.6, 1.1, 0.43);
        });
        lamp(u * 15, 2, Z, j % 2 ? [0.24, 0.4, 1] : [1, 0.08, 0.32], 15);
      }
    for (let k = 0; k < 12; k++) box(g, red, 0, 0, -20 - k * 0.42, 13, 0.17 * (k + 1), 0.42);
  }
  if (id === 'Pike' || id === 'Bourbon' || id === 'FrenchMarket' || id === 'Jazz') {
    for (let j = -3; j <= 3; j++) {
      let X = j * 13;
      lamp(X, 3, 18);
      lamp(X, 1, 30);
      if (i === 7) {
        for (let k = -2; k <= 2; k++) {
          box(g, wood, X + k * 2.36, 0, 14.66, 2.22, 3, 0.22);
          box(g, glass, X + k * 2.36, 0.44, 14.83, 2, 2.36, 0.1);
        }
        box(g, wood, X, 0.02, 19, 8, 1, 1.7);
        for (let k = 0; k < 38; k++)
          ball(
            g,
            [K.orange, red, gold, green][(k + j + 4) % 4],
            X - 3.5 + (k % 13) * 0.56,
            1.13,
            18.51 + Math.floor(k / 13) * 0.44,
            0.24,
            0.16,
            0.19,
            6,
          );
      } else {
        K.cafe(g, X, 0.01, 25, j + 3);
        for (let k = 0; k < 23; k++) {
          let a = (k * Math.PI) / 11;
          rod(
            g,
            iron,
            [X + Math.cos(a) * 0.41, 5.61 + Math.sin(a) * 0.41, 17.2],
            [X + Math.cos(a + 0.29) * 0.41, 5.61 + Math.sin(a + 0.29) * 0.41, 17.2],
            0.025,
          );
        }
      }
    }
  }
  if (id === 'Collins' || id === 'MarinaHotel') {
    for (let u of [-1, 1])
      for (let j = 0; j < 4; j++) {
        let X = u * (19 + j * 7);
        c.add('coconut', x + X, y, z + 41, j, 0.92);
        lamp(X, 2, 40, [0.86, 0.12, 0.48], 12);
      }
  }
  if (id === 'StarIsland' || id === 'Garden' || id === 'Vizcaya') {
    for (let u of [-1, 1]) {
      let X = u * 31;
      box(g, ivory, X, 0, -7, 14, 7, 31);
      box(g, glass, X, 0.5, 8.6, 12, 5.5, 0.24);
      if (i === 2) {
        box(g, ivory, X, 7, -7, 15, 0.44, 32);
        box(g, glass, X, 7.45, -12, 11, 4, 16);
        box(g, ivory, X, 11.45, -12, 12, 0.3, 17);
      } else K.hipRoof(g, 14, 31, 7, 4, 2, i === 3 ? steel : red, { seg: 3 });
      for (let j = 0; j < 5; j++) cyl(g, ivory, X - 6 + j * 3, 0, 9, 0.26, 7);
      box(g, wood, X, 6.81, 10, 14, 0.29, 3);
      K.rail(g, X, 7.12, 11.45, 14);
      for (let j = 0; j < 4; j++) {
        K.bloom(g, X - 5 + j * 3.2, 0, 13, j);
        lamp(X - 5 + j * 3.2, 2, 12);
      }
    }
    if (id === 'StarIsland') {
      box(g, wood, 0, 2, -68, 3, 0.38, 62);
      K.steps(g, 0, 2.38, -45, 3, 3.62, 10, wood);
      box(g, wood, 0, 2, -97, 23, 0.38, 5);
      for (let u of [-1, 1]) {
        ball(g, ivory, u * 8, 0, -104, 2.4, 1.43, 6, 16);
        box(g, glass, u * 8, 1, -104, 3, 1.6, 4);
        box(g, ivory, u * 8, 2.6, -104, 3.3, 0.21, 4.4);
      }
    }
  }
  if (id === 'Painted') {
    for (let j = -3; j <= 3; j++) {
      let X = j * 12;
      box(g, K.lawn, X, 0.01, 24, 11.2, 0.15, 9);
      for (let k = 0; k < 6; k++) K.bloom(g, X - 5 + k * 0.92, 0.17, 20, k);
      box(g, K.cement, X + 2, 0.16, 23, 2, 0.04, 12);
      lamp(X + 2, 2, 15);
    }
  }
  if (id === 'Bellagio' || id === 'Marina')
    for (let j = -4; j <= 4; j++)
      lamp(j * 9, 2, id === 'Marina' ? 20 : 41, id === 'Marina' ? [0.26, 0.54, 1] : [1, 0.48, 0.19], 15);
}
