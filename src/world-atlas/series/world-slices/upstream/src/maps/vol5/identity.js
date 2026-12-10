import { promenade } from './promenades.js';
import * as K from './kit.js';
import { sites, grade, river, shore, nearest } from './plan.js';
import { cable } from '../../world/kit.js';
import { mill } from '../../world/countries/common.js';
const {
  box,
  cyl,
  rod,
  ball,
  iron,
  steel,
  ivory,
  white,
  amber,
  cyan,
  pink,
  green,
  red,
  wood,
  glass,
  paint,
  sign,
  gold,
  slate,
  brick,
} = K;
const blush = paint('#f78d8a'),
  aqua = paint('#55bdbc'),
  cream = paint('#ffe6a2');
function marquee(c, g, id) {
  const miami = c.i === 2,
    vegas = c.i === 4;
  for (let u of [-1, 1]) {
    let x = u * 36;
    for (let j = 0; j < 4; j++) box(g, miami ? pink : amber, x, 5 + j * 0.26, 23.18, 22, 0.12, 0.17);
    for (let k = -3; k <= 3; k++) {
      box(g, glass, x + k * 3, 0, 23, 2.62, 4.2, 0.18);
      box(g, ivory, x + k * 3 + 1.41, 0, 23.18, 0.21, 4.4, 0.36);
    }
    K.awning(g, x, 4.54, 23.3, 21, 3, 0.74, miami ? aqua : red);
    for (let k = -2; k <= 2; k++) {
      K.bloom(g, x + k * 4, 0, 27.6, k + 2);
    }
  }
  for (let u of [-1, 1]) {
    cyl(g, ivory, u * 5, 0, 24, 0.56, 7);
    cyl(g, amber, u * 5, 6, 24, 0.58, 0.18);
  }
  box(g, steel, 0, 6, 25, 14, 0.68, 7);
  box(g, pink, 0, 6.45, 28.54, 14, 0.13, 0.11);
  sign(c, g, miami ? 'HOTEL' : 'MOTEL', 0, 6, 28.65, 6, 1.27, 0.7);
}
function quarter(c, g) {
  for (let j = -3; j <= 3; j++) {
    let x = j * 13;
    for (let k of [-1, 0, 1]) {
      let X = x + k * 3.64;
      K.windowAt(g, X, 7.4, 14.57, 1.35, 3.65, { shutter: green.c });
      box(g, wood, X, 0, 14.62, 1.68, 3.21, 0.15);
      box(g, glass, X, 1, 14.71, 1.42, 2.02, 0.08);
      for (let u of [-1, 1]) {
        box(g, iron, X + u * 1.65, 0, 17, 0.084, 8.88, 0.084);
        rod(g, iron, [X + u * 1.65, 4, 17], [X + u * 0.76, 5, 17], 0.05);
      }
      K.bloom(g, X, 5.19, 16.8, k + 1);
    }
    box(g, green, x, 9, 15.8, 12.93, 0.26, 3.2);
    for (let k = 0; k < 28; k++) {
      let a = k / 27;
      ball(
        g,
        [amber, pink, cyan][k % 3],
        x - 6 + a * 12,
        4.7 - 1.2 * Math.sin(a * Math.PI),
        17.3,
        0.059,
        0.082,
        0.059,
        5,
      );
    }
    cable(g, [x - 6, 4.7, 17.3], [x + 6, 4.7, 17.3], 1.2, 0.021, iron);
  }
}
function victorian(g) {
  for (let j = -3; j <= 3; j++) {
    let x = j * 12;
    for (let y of [2, 5, 8]) {
      for (let k of [-1, 0, 1]) K.windowAt(g, x - 2 + k * 1.35, y, 14.12, 0.96, 2.05, { frame: ivory.c });
      box(g, ivory, x - 2, y + 1.24, 14.19, 5.1, 0.18, 0.32);
    }
    box(g, wood, x + 2, 1.5, 12.6, 1.44, 2.6, 0.26);
    for (let u of [-1, 1]) rod(g, ivory, [x + 2 + u, 2.36, 12.71], [x + 2 + u, 0.87, 16.6], 0.06);
    for (let k = -5; k <= 5; k++) box(g, ivory, x + k * 0.86, 11, 12.61, 0.12, 4.5 - Math.abs(k) * 0.73, 0.12);
    K.bloom(g, x + 4, 0, 16, j + 3);
  }
}
import { forecourt } from './vegas.js';
function lights(c, p) {
  let { x, y, z, id } = p,
    g = c.geo(x, z);
  let palette = [amber, cyan, pink, amber, pink, amber, amber, cyan],
    n = palette[c.i];
  for (let u of [-1, 1])
    for (let j = -3; j <= 3; j++) {
      let X = x + u * 47,
        Z = z + j * 12;
      cyl(g, iron, X, y, Z, 0.072, 3.7, 6);
      ball(g, n, X, y + 3.9, Z, 0.26, 0.31, 0.26, 7);
      c.lamp(
        X,
        y + 2.4,
        Z,
        c.i === 4
          ? ['Sphere', 'Luxor', 'Venetian'].includes(id)
            ? [0.15, 0.52, 1]
            : ['Paris', 'Fremont', 'NYNY'].includes(id)
              ? [1, 0.1, 0.37]
              : [1, 0.59, 0.16]
          : c.i === 2
            ? [1, 0.18, 0.46]
            : [1, 0.52, 0.19],
        10,
        0.65,
      );
    }
  g.at(x, y, z, 0, () => {
    if (c.i === 4) forecourt(c, g, p);
    promenade(c, g, p);
    if (['Collins', 'Bayside', 'MarinaHotel'].includes(id)) marquee(c, g, id);
    if (['Jazz', 'Bourbon', 'FrenchMarket', 'CafeMonde'].includes(id)) quarter(c, g);
    if (id === 'Painted') victorian(g);
    if (id === 'Pike') {
      for (let u of [-1, 1]) box(g, iron, u * 14, 15, 14.3, 0.25, 12, 0.25);
      sign(c, g, 'PUBLIC MARKET CENTER', 0, 24, 14.6, 36, 4, 1);
      ball(g, iron, 0, 18, 15, 3, 3, 0.32);
      ball(g, amber, 0, 18, 15.32, 2.7, 2.7, 0.12);
      box(g, iron, 0, 18, 15.48, 0.18, 2, 0.1);
      box(g, iron, 0.7, 18, 15.5, 1.4, 0.18, 0.1);
    }
    if (id === 'Wynwood')
      for (let j = -3; j <= 3; j++)
        for (let k = 0; k < 28; k++) {
          let a = k * 0.79 + j;
          ball(
            g,
            [aqua, pink, cream, red, green][k % 5],
            j * 13 + 3 * Math.sin(a),
            9 + 2 * Math.cos(a * 1.3),
            14.55 + k * 0.013,
            1.5 + 0.7 * Math.sin(a),
            1.1,
            0.025,
            8,
          );
        }
    if (id === 'Times')
      for (let u of [-1, 1])
        for (let j = -3; j <= 3; j++) {
          box(g, iron, u * 12, 0, j * 10, 0.23, 6, 0.23);
          sign(c, g, j % 2 ? 'BROADWAY' : 'TIMES SQUARE', u * 12, 5, j * 10 + 0.15, 2.6, 0.8, 0.4);
        }
    if (id === 'Lombard')
      for (let j = 0; j < 150; j++) {
        let a = j / 149,
          X = 25 * Math.sin(a * 24),
          Z = a * 82 - 41,
          Y = 3 + a * 15;
        for (let u of [-1, 1])
          for (let k = 0; k < 3; k++)
            ball(g, [blush, red, green][(k + j) % 3], X + u * (6 + k), Y + 0.72, Z, 0.75, 0.75, 0.59, 5);
      }
    if (id === 'Alcatraz') {
      for (let u of [-1, 1])
        for (let k = -3; k <= 3; k++) {
          box(g, steel, k * 11, 19, u * 12, 3, 1.4, 2);
          box(g, iron, k * 11, 20.4, u * 12, 3.3, 0.13, 2.3);
        }
      for (let u of [-1, 1]) {
        cyl(g, ivory, u * 41, 0, -33, 2, 11);
        cyl(g, glass, u * 41, 11, -33, 3, 3);
        cyl(g, slate, u * 41, 14, -33, 3.4, 2, 8, 0.1);
      }
    }
    if (id === 'WalkOfFame')
      for (let j = -10; j <= 10; j++)
        for (let u of [-1, 1]) {
          let X = j * 4.3,
            Z = u * 30;
          box(g, iron, X, 0, Z, 4.28, 0.052, 4);
          g.style(blush);
          g.prism(
            Array.from({ length: 10 }, (_, k) => [
              X + (k % 2 ? 0.65 : 1.61) * Math.sin((k * Math.PI) / 5),
              Z + (k % 2 ? 0.65 : 1.61) * Math.cos((k * Math.PI) / 5),
            ]),
            0.054,
            0.068,
          );
          cyl(g, gold, X, 0.069, Z, 0.29, 0.015, 10);
        }
    if (id === 'Liberty') {
      K.ring(g, green, 38, 0.04, 0.69, 2, 48);
      for (let j = -2; j <= 2; j++) K.steps(g, j * 5, 0, 23, 4.96, 6.9, 13);
    }
    if (id === 'GrandCentral' || id === 'Exchange' || id === 'Library') {
      for (let j = -3; j <= 3; j++) K.windowAt(g, j * 9, 11, 16.55, 5, 14, { frame: iron.c });
      if (id === 'GrandCentral') ball(g, gold, 0, 28, 21, 2.6, 2.6, 0.45);
    }
    if (id === 'Bellagio') {
      for (let u of [-1, 1]) for (let j = -3; j <= 3; j++) c.add('datepalm', x + u * 45, y, z + j * 12, j, 1.18);
      K.arcade(g, ivory, 0, 0, -6, 10, 7, 9, 4);
      for (let j = -4; j <= 4; j++) box(g, amber, j * 8, 10, -3, 0.22, 62, 0.17);
    }

    if (['CityHallSF', 'Griffith', 'Cathedral', 'Garden', 'Vizcaya'].includes(id))
      for (let u of [-1, 1]) {
        box(g, green, u * 31, 0, 34, 17, 0.42, 11);
        for (let j = -3; j <= 3; j++) K.bloom(g, u * 31 + j * 2, 0.43, 34, j + 3);
      }
  });
}
export function identity(c) {
  for (let p of sites[c.i]) lights(c, p);
}
