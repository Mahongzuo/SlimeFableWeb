import { M } from '../../world/geo.js';
import { S, gableRoof, bench, lampPost } from '../../world/kit.js';
import { P, T, stone, ivory, shade, iron, slate, glass, gold, lawn, pave, box, cyl, rod } from './masonry.js';
// A compressed Île de la Cité precinct. The west front faces the river.
export function parisHeights(c, r) {
  const x = 1994,
    z = -499,
    y = c.h(x, z) + 0.24,
    g = c.geo(x, z),
    d = c.detail(x, z);
  c.block(x, z, 48, 84, 0, y + 95);
  const blue = S([0.047, 0.091, 0.21], M.GLASS),
    rose = S([0.32, 0.038, 0.07], M.GLASS);
  g.at(x, y, z, 0, () =>
    d.at(x, y, z, 0, () => {
      box(g, pave, 0, -1, 0, 94, 1, 167);
      box(g, ivory, 0, 0, 0, 59, 0.55, 131);
      box(g, stone, 0, 0.55, 0, 20, 33.45, 110);
      box(g, ivory, 0, 0.55, -3, 39, 16, 104);
      g.at(0, 0, 0, P / 2, () => gableRoof(g, 110, 20, 34, 12, 0.54, slate, { gable: stone }));
      box(g, stone, 0, 15, -7, 54, 19, 17);
      g.at(0, 0, -7, 0, () => gableRoof(g, 54, 17, 34, 12, 0.38, slate, { gable: stone }));
      cyl(g, slate, 0, 43, -7, 5, 17, 8, 2.9);
      cyl(g, slate, 0, 60, -7, 3.2, 34, 8, 0.13);
      cyl(g, gold, 0, 94, -7, 0.14, 2, 8);
      cyl(g, stone, 0, 0.56, -52, 19.3, 16.2, 24);
      cyl(g, slate, 0, 16.76, -52, 19.5, 10, 24, 0.15);
      const lancet = (g, x, y, z, w, h) => {
        box(g, glass, x, y, z, w, h - w * 0.5, 0.22);
        g.style(blue);
        g.prism(
          [
            [x - w / 2, z - 0.11],
            [x + w / 2, z - 0.11],
            [x + w / 2, z + 0.11],
            [x - w / 2, z + 0.11],
          ],
          y + h - w * 0.5,
          y + h - 0.21,
        );
        box(g, ivory, x, y, z + 0.16, 0.15, h, 0.16);
        for (let a of [-1, 1])
          rod(g, ivory, [x + a * w * 0.53, y + h - 0.24, z + 0.17], [x, y + h + w * 0.52, z + 0.17], 0.18);
      };
      for (let a of [-1, 1]) {
        box(g, stone, a * 14, 0.55, 52, 14.9, 67.45, 17);
        for (let h of [15, 27, 42, 67.8]) box(g, ivory, a * 14, h, 52, 16.2, 0.96, 18.2);
        for (let b of [-1, 1]) {
          box(g, ivory, a * 14 + b * 6.92, 0.57, 60.72, 1.32, 67.1, 1.65);
          lancet(g, a * 14 + b * 3.12, 45, 60.63, 4.52, 18);
          lancet(g, a * 14 + b * 2.36, 18, 60.63, 3.56, 8);
          for (let j = 0; j < 8; j++) box(d, iron, a * 14 + b * 3.12, 46 + j * 0.62, 60.83, 4.21, 0.11, 0.18);
        }
        for (let j = 0; j < 12; j++) {
          const Z = -50 + j * 8.1;
          if (Math.abs(Z + 7) < 10) continue;
          box(g, stone, a * 24, 0, Z, 2, 20, 2.36);
          cyl(g, ivory, a * 24, 20, Z, 1.4, 7, 4, 0.08);
          for (let h of [0, 6]) {
            rod(g, ivory, [a * 24, 13 + h, Z], [a * 17, 21 + h, Z], 0.76, 8);
            rod(g, ivory, [a * 17, 21 + h, Z], [a * 10, 24 + h, Z], 0.71, 8);
          }
          for (let b of [-1, 1])
            g.at(a * 10, 0, Z + b * 1.75, (a * P) / 2, () => lancet(g, 0, 21, 0.09, 2.38, 9.8));
        }
      }
      box(g, ivory, 0, 0.56, 56, 13.12, 41.82, 9.2);
      for (let a of [-14, 0, 14]) {
        box(g, iron, a, 0.57, 61.1, 7.5, 9, 0.31);
        for (let j = 0; j < 4; j++)
          for (let b of [-1, 1]) {
            let w = 3.95 + j * 0.36;
            box(g, j % 2 ? stone : ivory, a + b * w, 0.56, 61.26, 0.32, 8.93, 0.52);
            rod(g, j % 2 ? stone : ivory, [a + b * w, 9.47, 61.26], [a, 9.47 + w, 61.26], 0.23);
          }
      }
      g.at(
        0,
        26,
        61.2,
        0,
        () => {
          cyl(g, shade, 0, 0, 0, 6, 0.33, 48);
          cyl(g, blue, 0, 0.34, 0, 5.55, 0.19, 48);
        },
        1,
        P / 2,
      );
      for (let j = 0; j < 24; j++) {
        const a = (j * T) / 24,
          b = ((j + 1) * T) / 24,
          p = (a, r) => [r * Math.sin(a), 26 + r * Math.cos(a), 61.86];
        rod(g, ivory, p(a, 0.6), p(a, 5.61), 0.095);
        rod(g, ivory, p(a, 5.61), p(b, 5.61), 0.22);
        rod(g, rose, p(a, 3.8), p(b, 3.8), 0.31);
      }
      for (let j = -14; j <= 14; j++) {
        box(g, stone, j * 1.43, 34, 61, 0.23, 6, 0.42);
        cyl(d, ivory, j * 1.43, 14.9, 61.4, 0.36, 1.8, 7, 0.18);
      }
      for (let a of [-1, 1])
        for (let j = 0; j < 14; j++) {
          c.add('broad2', x + a * 39, y, z - 71 + j * 11, r() * T, 0.94);
          if (j % 2 === 0) d.at(a * 34, 0, -71 + j * 11, 0, () => lampPost(d));
        }
    }),
  );
  // Montmartre's public stair and planted terraces.
  for (let j = 0; j < 326; j++) {
    const z = 315 + ((j + 0.5) * 120) / 326,
      y = 9.25 + j * 0.17,
      g = c.geo(1830, z);
    box(g, ivory, 1830, y - 3, z, 10, 3, 120 / 326);
    for (let a of [-1, 1]) box(g, stone, 1830 + a * 4.9, y, z, 0.23, 0.65, 120 / 326);
    if (j % 21 === 0)
      for (let a of [-1, 1]) {
        const X = 1830 + a * 16,
          Y = c.h(X, z);
        c.add('broad2', X, Y, z, r() * T, 1.25);
        g.at(1830 + a * 4.89, y + 0.65, z, 0, () => lampPost(g));
      }
  }
  for (let j = 0; j < 1300; j++) {
    const x = r.range(1620, 2120),
      z = r.range(310, 740),
      h = c.h(x, z);
    if (
      Math.hypot(x, z) > 2160 ||
      z > x * 0.41 - 19 ||
      Math.abs(x - 1830) < 28 ||
      Math.hypot(x - 1830, z - 470) < 47
    )
      continue;
    if (Math.sin(x * 0.031) + Math.cos(z * 0.043) > 0.42)
      c.add(r.pick(['broad2', 'broad', 'cypress']), x, h - 0.36, z, r() * T, r.range(0.76, 1.53));
  }
}
