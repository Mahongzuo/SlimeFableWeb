import { Geo, M } from '../../world/geo.js';
import { S, hipRoof, lampPost, bench, awning } from '../../world/kit.js';
import { Path } from '../../world/life.js';
import { mill, stroll, ovalPoints } from '../../world/countries/common.js';
import { rng } from '../../lib/math.js';
import { propMaterial } from '../../render/props.js';
import { fadeRange } from '../../world/instances.js';
import {
  P,
  T,
  stone,
  ivory,
  shade,
  iron,
  slate,
  glass,
  wood,
  red,
  gold,
  lawn,
  pave,
  box,
  cyl,
  rod,
  spin,
  ring,
  vault,
  atSite,
} from './masonry.js';
const asphalt = S([0.12, 0.122, 0.126], M.ASPHALT),
  bronze = S([0.086, 0.155, 0.13], M.METAL);
function relief(g, x, y, z, seed) {
  box(g, shade, x, y, z, 7.6, 12, 0.52);
  box(g, stone, x, y, z + 0.36, 7.4, 0.65, 0.94);
  const r = rng(seed);
  // Graduated stone relief: mantle, torso, head, raised arms and flanking wings.
  for (let i = 0; i < 7; i++) {
    const X = x + (i < 4 ? i * 1.62 - 2.43 : (i - 5) * 1.95),
      Y = y + (i < 4 ? 0.57 : 3.55) + (i === 5 ? 2 : 0),
      k = i === 5 ? 1.48 : 1;
    g.at(
      X,
      Y,
      z + 0.52,
      r.range(-0.4, 0.4),
      () => {
        cyl(g, stone, 0, 0, 0, 0.84, 1.6, 7, 0.36);
        g.style(ivory);
        g.sphere(0, 1.9, 0, 0.55, 0.77, 0.46, 8, 5);
        g.sphere(0, 2.86, 0, 0.34, 0.43, 0.35, 9, 6);
        for (let a of [-1, 1]) {
          const dy = r.range(1, 3.35);
          rod(g, ivory, [a * 0.38, 2.24, 0], [a * 0.84, dy, 0.21], 0.18);
          rod(g, stone, [a * 0.84, dy, 0.21], [a * 0.74, dy + 0.48, 0.48], 0.14);
          if (i === 5)
            for (let j = 0; j < 5; j++)
              rod(g, ivory, [a * 0.3, 2, 0], [a * (1.4 + j * 0.18), 3.7 - j * 0.37, -0.22], 0.17);
        }
      },
      k,
    );
  }
}
function triumph(c) {
  const x = 1460,
    z = -450,
    y = 9.32;
  atSite(
    c,
    x,
    y,
    z,
    (g, d) => {
      cyl(g, asphalt, 0, -0.16, 0, 83, 0.2, 96);
      cyl(g, pave, 0, 0.04, 0, 47, 0.19, 96);
      ring(g, ivory, 46, 0.225, 0.02, 0.36, 96);
      ring(g, shade, 37, 0.225, 0.02, 1, 96);
      spin(g, 12, 0, 0, (i) => {
        const len = i === 0 ? 180 : 22;
        box(g, asphalt, 0, -0.08, 80 + len / 2, i === 0 ? 30 : 18, 0.1, len);
        for (let a of [-1, 1])
          box(g, pave, a * (i === 0 ? 18 : 11), -0.09, 80 + len / 2, i === 0 ? 6 : 4, 0.13, len);
      });
      spin(d, 96, 45, 0.22, (i) => {
        cyl(d, iron, 0, 0, 0, 0.19, 1, 8);
        if (i % 8 !== 0) rod(d, iron, [0, 0.76, 0], [2.94, 0.76, -0.096], 0.035);
      });
      // Four piers, 14.6 m principal opening, transverse passage and attic.
      for (let a of [-1, 1]) {
        const X = a * 14.9;
        for (let b of [-1, 1]) {
          box(g, stone, X, 0.22, b * 6.95, 15.2, 31.8, 8.1);
          box(g, shade, X, 0.22, b * 6.95, 15.55, 2, 8.45);
          c.block(x + b * 6.95, z - X, 4.1, 7.6, 0, y + 50);
        }
        g.at(X, 0, 0, P / 2, () => vault(g, stone, 0, 14, 0, 2.9, 15.2, 18.02, 18));
        for (let b of [-1, 1])
          g.at(0, 0, 0, b < 0 ? P : 0, () =>
            d.at(0, 0, 0, b < 0 ? P : 0, () => {
              relief(d, X, 2, 11.22, 45 + 3 * a + b);
              box(g, shade, X, 23, 11.08, 11.5, 6.4, 0.32);
              for (let j = -5; j <= 5; j++) {
                box(d, stone, X + j, 23.3, 11.32, 0.93, 2.4 + 1.2 * Math.cos(j * 1.4), 0.55);
                d.style(ivory);
                d.sphere(X + j, 26.2 + 1.2 * Math.cos(j * 1.4), 11.56, 0.41, 0.43, 0.3, 7, 4);
              }
              box(g, ivory, X, 19.75, 0, 15.65, 0.75, 22.72);
            }),
          );
      }
      vault(g, stone, 0, 21.8, 0, 7.3, 22, 10.22, 40);
      for (let i = 0; i < 19; i++)
        d.at(0, 21.8, 0, 0, () => {
          for (let j = -9; j <= 9; j += 2) {
            const a = ((i + 0.5) * P) / 19;
            d.at(
              7.22 * Math.cos(a),
              7.22 * Math.sin(a),
              j,
              0,
              () => {
                box(d, shade, 0, 0, 0, 1, 0.065, 1.65);
                box(d, stone, 0, -0.024, 0, 0.68, 0.05, 1.32);
              },
              1,
              0,
              a - P / 2,
            );
          }
        });
      box(g, stone, 0, 32, 0, 45, 17.2, 22);
      for (let [h, w, t] of [
        [31.7, 0.52, 0.6],
        [35, 0.4, 0.4],
        [38.3, 1.22, 1.1],
        [39.6, 0.45, 1.45],
        [47.2, 0.48, 0.68],
        [49, 0.62, 0.85],
      ])
        box(g, ivory, 0, h, 0, 45 + 2 * t, w, 22 + 2 * t);
      box(g, shade, 0, 49.6, 0, 44, 0.42, 21);
      for (let k = 0; k < 4; k++)
        g.at(0, 0, 0, (k * P) / 2, () =>
          d.at(0, 0, 0, (k * P) / 2, () => {
            const w = k % 2 ? 22 : 45,
              f = k % 2 ? 22.5 : 11,
              n = k % 2 ? 5 : 10;
            box(g, shade, 0, 35.45, f, w, 2.85, 0.14);
            for (let j = 0; j < 2 * w; j++)
              box(d, stone, j * 0.5 - w / 2 + 0.22, 35.5, f + 0.1, 0.35, 1.6 + 0.63 * Math.sin(j * 4), 0.26);
            for (let j = 0; j < n; j++) {
              const X = w * ((j + 0.5) / n - 0.5);
              box(g, ivory, X - w / n / 2, 40, f, 0.46, 7.2, 0.44);
              d.style(shade);
              d.sphere(X, 44.2, f, 0.95, 1.2, 0.18, 12, 7);
              d.style(stone);
              d.sphere(X, 44.2, f + 0.15, 0.78, 1, 0.17, 12, 7);
              for (let l = 0; l < 4; l++)
                box(d, shade, X, 41.1 + l * 0.24, f + 0.05, 1.8 + 0.4 * Math.sin(l), 0.08, 0.04);
            }
            for (let j = 0; j < w; j++) box(d, stone, j - w / 2 + 0.5, 38, f + 0.38, 0.44, 0.44, 0.77);
          }),
        );
      box(g, bronze, 0, 0.23, 0, 3, 0.2, 5);
      cyl(g, gold, 0, 0.44, 0, 0.66, 0.18);
      cyl(d, S([1, 0.32, 0.04], M.LAMP, 0, 2), 0, 0.62, 0, 0.2, 0.46, 9, 0.01);
      // Draped tricolour hangs within the opening.
      for (let i = 0; i < 24; i++) {
        const s = S(
          [
            [0.026, 0.065, 0.27],
            [0.93, 0.91, 0.84],
            [0.68, 0.022, 0.038],
          ][Math.floor(i / 8)],
          M.FABRIC,
        );
        box(g, s, (i - 11.5) * 0.24, 14 + 0.17 * Math.sin(i * 0.75), 0.18 * Math.sin(i * 0.8), 0.25, 15, 0.12);
      }
    },
    P / 2,
  );
}
function pyramid(g, x, z, h, r) {
  g.at(x, 0, z, 0, () =>
    spin(g, 4, 0, 0, () => {
      const p = (u, v) => [r * (u - v), h * (1 - u - v), r * (u + v)];
      const n = h > 10 ? 18 : 6;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n - i; j++) {
          g.style(
            S(
              [
                [0.074, 0.21, 0.25],
                [0.12, 0.29, 0.33],
                [0.086, 0.18, 0.23],
              ][(i * 31 + j * 17 + i * j) % 3],
              M.GLASS,
            ),
          );
          let a = p(i / n, j / n),
            b = p((i + 1) / n, j / n),
            c = p(i / n, (j + 1) / n),
            q = p((i + 1) / n, (j + 1) / n);
          g.triangle(a, c, b);
          if (i + j < n - 1) g.triangle(b, c, q);
        }
      for (let i = 0; i <= n; i++) {
        let t = i / n;
        rod(g, iron, p(t, 0), p(t, 1 - t), 0.094);
        rod(g, iron, p(0, t), p(1 - t, t), 0.094);
      }
      rod(g, ivory, p(0, 0), p(0, 1), 0.18);
    }),
  );
}
function wing(g, d, w) {
  box(g, stone, 0, 0, 0, w, 20, 19);
  hipRoof(g, w, 19, 20, 6, 0.42, slate, { ridgeFrac: 0.76 });
  for (let y of [1, 6, 14, 19.6]) box(g, ivory, 0, y, 0, w + 0.52, 0.49, 20);
  for (let a of [0, P])
    g.at(0, 0, 0, a, () => {
      for (let i = 2; i < w; i += 4) {
        let x = i - w / 2;
        box(g, glass, x, 0, 9.52, 2.3, 5.3, 0.24);
        for (let y of [7, 15]) box(g, glass, x, y, 9.52, 1.78, y === 7 ? 5 : 3, 0.24);
      }
    });
  for (let i = 2; i < w; i += 4) {
    let x = i - w / 2;
    cyl(d, ivory, x - 1.8, 6.5, 10, 0.33, 7.4, 10);
    box(d, ivory, x - 1.8, 13.55, 10, 0.91, 0.46, 0.9);
    box(d, stone, x, 20, 8.35, 2.1, 2.1, 2.2);
    box(d, glass, x, 20.2, 9.48, 1.35, 1.68, 0.08);
    box(d, ivory, x, 22, 8.35, 2.5, 0.29, 2.5);
    for (let y of [2.8, 9.5, 16.4]) box(d, ivory, x, y, 9.68, 2, 0.09, 0.08);
  }
  for (let x of [-w * 0.39, 0, w * 0.39]) {
    box(g, stone, x, 0, 0, 16, 24, 22);
    hipRoof(g, 16, 22, 24, 9, 0.55, slate, { ridgeFrac: 0.45 });
    box(g, ivory, x, 23.6, 0, 17, 0.7, 23);
    for (let a of [-1, 1])
      for (let j = -1; j <= 1; j++) for (let y of [0, 8, 16]) box(g, glass, x + j * 4, y, a * 11, 2.4, 5.7, 0.22);
    for (let j = -2; j <= 2; j++) cyl(d, ivory, x + j * 3, 7, 11.55, 0.4, 15, 12);
    cyl(g, gold, x, 32.7, 0, 0.23, 2.8, 8, 0.04);
  }
}
function louvre(c) {
  atSite(c, 1820, 9.32, -450, (g, d) => {
    box(g, pave, 0, -0.16, 0, 199, 0.22, 200);
    for (let i = -9; i <= 9; i++) {
      box(g, stone, i * 9, 0.06, 0, 0.26, 0.025, 176);
      box(g, stone, 0, 0.061, i * 9, 176, 0.024, 0.26);
    }
    pyramid(g, 0, 0, 22, 17.6);
    c.block(1820, -450, 18, 18, 0, 31.4);
    for (let [x, z] of [
      [0, -42],
      [0, 42],
      [43, 0],
    ]) {
      box(g, ivory, x, 0.065, z, 31, 0.48, 27);
      box(g, S([0.045, 0.27, 0.28], M.WATER), x, 0.53, z, 30, 0.03, 26);
      pyramid(g, x, z, 6, 5);
      c.block(1820 + x, -450 + z, 5, 5, 0, 15.4);
    }
    for (let [x, z, a, w] of [
      [-5, -85, 0, 172],
      [-5, 85, P, 172],
      [87, 0, -P / 2, 188],
    ]) {
      g.at(x, 0, z, a, () => d.at(x, 0, z, a, () => wing(g, d, w)));
      c.block(1820 + x, -450 + z, w / 2, 11, a, 43);
    }
    for (let a of [-1, 1]) for (let j = -6; j <= 6; j++) d.at(j * 10, 0.1, a * 64, 0, () => lampPost(d));
  });
}
export function houseSet(world, name, k, italian) {
  world.defineSet(
    name,
    [
      [0, 235, 90, 7],
      [235, 1e9, 310, 12],
    ].map(([near, far, cell, shadow], lod) => {
      const g = new Geo(),
        n = italian ? 2 + (k % 3) : 4 + (k % 2),
        h = 3.35 * n + 0.6,
        wall = S(
          (italian
            ? [
                [0.69, 0.27, 0.15],
                [0.81, 0.54, 0.24],
                [0.66, 0.39, 0.32],
                [0.83, 0.67, 0.47],
              ]
            : [
                [0.67, 0.56, 0.39],
                [0.72, 0.65, 0.51],
                [0.53, 0.45, 0.36],
                [0.63, 0.52, 0.42],
              ])[k],
          M.PLASTER,
        );
      box(g, wall, 0, -1, 0, 12, h + 1, 12);
      box(g, ivory, 0, h - 0.38, 0, 12.4, 0.38, 12.4);
      hipRoof(g, 12, 12, h, italian ? 2.1 : 4.3, 0.27, italian ? red : slate, {
        ridgeFrac: 0.65,
        steps: 2,
        seg: 2,
      });
      for (let a of [0, P])
        g.at(0, 0, 0, a, () => {
          for (let j = -1; j <= 1; j++) {
            for (let f = 0; f < n; f++) {
              let x = j * 3.55,
                y = f * 3.35 + 0.56;
              box(g, glass, x, y, 6, 1.61, 2.23, 0.15);
              if (!lod) {
                box(g, ivory, x, y, 6.1, 1.95, 0.12, 0.21);
                box(g, wood, x, y, 6.1, 0.075, 2.23, 0.08);
                box(g, wood, x, y + 1.4, 6.1, 1.61, 0.09, 0.08);
                if (italian) for (let b of [-1, 1]) box(g, bronze, x + b * 1.16, y, 6, 0.63, 2.2, 0.14);
              }
            }
            if (!italian) {
              box(g, stone, j * 3.55, h, 5.18, 2, 1.98, 1.95);
              box(g, glass, j * 3.55, h + 0.14, 6.18, 1.26, 1.57, 0.12);
              box(g, slate, j * 3.55, h + 1.96, 5.18, 2.32, 0.23, 2.21);
            }
          }
          if (!italian)
            for (let y of [3.68, h - 3.58]) {
              box(g, ivory, 0, y, 6.32, 12, 0.2, 0.82);
              box(g, iron, 0, y + 0.92, 6.7, 12, 0.09, 0.09);
              if (!lod) for (let j = -23; j <= 23; j++) box(g, iron, j * 0.25, y, 6.7, 0.045, 0.93, 0.045);
            }
        });
      for (let a of [-1, 1]) {
        box(g, shade, a * 4, h + 1, 0, 1.1, 3.2, 1.55);
        box(g, red, a * 4, h + 4.2, 0, 1.4, 0.36, 1.8);
      }
      if (!lod) {
        box(g, wood, 0, 0, 6.12, 1.7, 2.8, 0.24);
        if (k % 2)
          awning(g, 0, 3.1, 6.2, 8, 1.7, 0.49, S(k === 1 ? [0.45, 0.03, 0.015] : [0.02, 0.17, 0.13], M.FABRIC), {
            poles: false,
          });
      }
      return {
        geometry: g.build(),
        near,
        far,
        cell,
        shadow,
        size: 28,
        material: propMaterial({ instanced: true, lod: fadeRange(near, far) }),
      };
    }),
  );
}
export function paris(c) {
  triumph(c);
  louvre(c);
  const life = c.world.life,
    people = ['man', 'woman', 'photog'];
  for (let lane = 0; lane < 3; lane++) {
    const radius = 55 + lane * 9,
      path = new Path(c, ovalPoints(1460, -450, radius, radius, 80), { closed: true, y: 9.38 });
    for (let i = 0; i < 14; i++)
      life.drive(c, ['car', 'hatch', 'taxi', 'car'][i % 4], path, {
        speed: 8 + lane,
        offset: (path.length * (i + 0.21 * Math.sin(3 * i + lane))) / 14,
        tint: [
          [0.09, 0.14, 0.21],
          [0.54, 0.068, 0.053],
          [0.8, 0.72, 0.59],
          [0.14, 0.15, 0.17],
        ][i % 4],
      });
  }
  const walk = new Path(c, ovalPoints(1460, -450, 34, 34, 56), { closed: true, y: 9.56 });
  stroll(life, c, people, walk, 48, { speed: [0.8, 1.35], lane: 1.4 });
  for (let a of [-1, 1]) {
    mill(life, c, people, 1460 + a * 23, -450, 5, 16, 27, { y: 9.56, face: [1460, -450] });
    mill(life, c, people, 1782, -450 + a * 26, 12, 23, 43, { y: 9.4, face: [1820, -450] });
    mill(life, c, people, 1858, -450 + a * 36, 12, 15, 24, { y: 9.4, face: [1820, -450] });
  }
  atSite(c, 1460, 9.38, -450, (g, d) => {
    spin(g, 12, 0, 0, () => {
      for (let j = -5; j <= 5; j++) box(g, ivory, j * 1.32, 0, 78, 0.62, 0.026, 3.9);
    });
    spin(g, 120, 60, 0, () => box(g, stone, 0, 0, 0, 1.47, 0.022, 0.13));
    spin(g, 140, 69, 0, () => box(g, stone, 0, 0, 0, 1.43, 0.022, 0.13));
    spin(d, 24, 43, 0.17, () => lampPost(d, { h: 5.9 }));
    for (let i = 0; i < 22; i++) box(g, stone, 89 + i * 7, 0, 0, 3, 0.024, 0.16);
  });
  for (let i = 0; i < 12; i++) {
    let a = ((i + 0.5) * T) / 12;
    for (let j = -2; j <= 2; j++) {
      const x = 1460 + Math.cos(a) * 85 - Math.sin(a) * j * 4.2,
        z = -450 + Math.sin(a) * 85 + Math.cos(a) * j * 4.2;
      c.add('broad2', x, null, z, a + j, 0.98);
    }
  }
  // Continue two avenues onto the existing bridgeheads. The roads rise to the deck.
  for (let [x, z, len] of [
    [1458, -326, 44],
    [1739, -305, 44],
  ]) {
    const g = c.geo(x, z);
    g.at(x, 10.8, z, 0, () => {
      g.at(
        0,
        0,
        0,
        0,
        () => {
          box(g, pave, 0, -0.38, -len / 2, 21, 0.34, len);
          box(g, asphalt, 0, -0.06, -len / 2, 14, 0.08, len);
        },
        1,
        -1.44 / len,
      );
    });
  }
  const r = rng(761);
  for (let k = 0; k < 4; k++) houseSet(c.world, 'etoile' + k, k, false);
  function house(x, z, a, s = 1) {
    c.add('etoile' + r.int(0, 3), x, 9.24, z, a, s);
    c.block(x, z, 6 * s, 6 * s, a, 9.24 + 21 * s);
  }
  for (let side of [-1, 1]) {
    for (let j = 0; j < 13; j++) house(1556 + j * 12, -450 + side * 43, side > 0 ? P : 0);
    for (let j = 0; j < 17; j++) {
      const x = 1551 + j * 10;
      c.add('broad2', x, 9.2, -450 + side * 24, r() * T, 0.86);
      if (j % 2 === 0) {
        const d = c.detail(x, -450);
        d.at(x, 9.4, -450 + side * 16, 0, () => {
          lampPost(d);
          bench(d);
        });
      }
    }
    for (let j = 0; j < 23; j++) {
      let x = 1400 + j * 11,
        z = -20 + side * (74 + 3 * Math.sin(j * 0.47));
      c.add('broad2', x, null, z, r() * T, r.range(0.95, 1.4));
      const g = c.geo(x, z),
        y = c.h(x, z);
      box(g, lawn, x, y - 0.2, z, 11, 0.32, 12);
      if (j % 3 !== 0)
        for (let k = -2; k <= 2; k++) c.add('flowers', x + k * 1.8, y + 0.15, z - side * 4, r() * T, 1.55);
    }
  }
  // Parallel back streets, shopfronts and clipped gardens along the north quay.
  for (let [z, x0, n] of [
    [-526, 1559, 12],
    [-560, 1571, 11],
    [-369, 1560, 12],
    [-342, 1558, 12],
    [-582, 1732, 15],
  ]) {
    for (let j = 0; j < n; j++) {
      if (j === 5 || j === 10) continue;
      const x = x0 + 12 * j;
      if (Math.abs(z) > x * 0.41 - 16) continue;
      house(x, z, j % 3 ? 0 : P, 0.99);
    }
  }
  for (let i = 0; i < 36; i++) {
    const x = 1494 + i * 6.25,
      z = -330 + Math.sin(i * 0.088) * 14;
    c.add('broad2', x, null, z, r() * T, 0.79 + r() * 0.35);
    const g = c.geo(x, z);
    box(g, pave, x, 9.16, z - 1, 6.27, 0.16, 7);
    if (i % 2 === 0) {
      const d = c.detail(x, z);
      d.at(x, 9.34, z - 2, 0, () => bench(d));
    }
  }
  for (let side of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const x = 1566 + i * 22,
        z = -450 + side * 30,
        g = c.geo(x, z);
      box(g, stone, x, 9.21, z, 17, 0.27, 4.5);
      box(g, lawn, x, 9.48, z, 16.6, 0.26, 4.1);
      for (let j = -3; j <= 3; j++) c.add('flowers', x + j * 2, 9.76, z, r() * T, 1.35);
    }
  for (let j = 1; j < 12; j++) {
    const a = ((j + 0.5) * T) / 12;
    for (let k = -1; k <= 1; k++) {
      const x = 1460 + Math.cos(a) * 99 - Math.sin(a) * k * 12,
        z = -450 + Math.sin(a) * 99 + Math.cos(a) * k * 12;
      if (Math.abs(z) < x * 0.41 - 12 && !c.world.colliders[1].some((b) => Math.hypot(x - b.x, z - b.z) < b.r + 7))
        house(x, z, -P / 2 - a);
    }
  }
}
