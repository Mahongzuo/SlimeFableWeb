import { M } from '../../world/geo.js';
import { S, hipRoof, gableRoof, lanternPaper, bench } from '../../world/kit.js';
import { mill } from '../../world/countries/common.js';
import { rng } from '../../lib/math.js';
import { paris, houseSet } from './paris.js';
import { GRAND_CANAL, RIO_CANALS } from './layout/italy.js';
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
  column,
  atSite,
} from './masonry.js';
const jade = S([0.035, 0.23, 0.19], M.PAINT),
  vermilion = S([0.5, 0.035, 0.015], M.PAINT);
function visitors(c, x, y, z, w, d, n, tx, tz) {
  mill(c.world.life, c, ['woman', 'man', 'photog'], x, z, w, d, n, { y, face: [tx, tz] });
}
function twins(c) {
  visitors(c, 1160, 6.2, 103, 14, 8, 23, 1131, 103);
  atSite(c, 1160, 6.12, 103, (g, d) => {
    box(g, pave, 0, -0.22, 0, 95, 0.29, 32);
    for (let a of [-1, 1]) {
      box(g, ivory, 0, 0.08, a * 15.5, 95, 0.18, 0.32);
      for (let j = -31; j <= 31; j++) box(d, ivory, j * 1.5, 0.15, a * 15.5, 0.14, 0.79, 0.14);
      box(g, ivory, 0, 0.91, a * 15.5, 95, 0.11, 0.15);
      for (let j = -4; j <= 4; j++) box(g, shade, j * 10, 0.071, 0, 0.14, 0.018, 30);
    }
    for (let s of [-1, 1]) {
      let x = s * 29,
        n = s < 0 ? 9 : 7,
        roof = s < 0 ? gold : slate,
        frame = s < 0 ? vermilion : jade;
      c.cyl(1160 + x, 103, 8, 6 + n * 4.35 + 5);
      for (let i = 0; i < 3; i++) cyl(g, ivory, x, 0.05 + i * 0.48, 0, 13 - i, 0.49, 8);
      g.at(x, 1.49, 0, 0, () => {
        for (let i = 0; i < n; i++) {
          const y = i * 4.35,
            r = 6.55 - i * 0.38,
            w = 2 * r * Math.tan(P / 8);
          cyl(g, frame, 0, y, 0, r / Math.cos(P / 8), 3.65, 8);
          cyl(g, ivory, 0, y, 0, (r + 1.08) / Math.cos(P / 8), 0.22, 8);
          spin(
            g,
            8,
            r,
            y,
            () => {
              box(g, glass, 0, 0.38, 0.05, w * 0.77, 2.35, 0.18);
              box(g, jade, 0, 2.82, 0.16, w, 0.45, 0.39);
              for (let k of [-1, 1]) cyl(g, frame, k * w * 0.46, 0.15, 0.38, 0.17, 3.11, 8);
            },
            P / 8,
          );
          d.at(x, 1.49, 0, 0, () =>
            spin(
              d,
              8,
              r,
              y,
              () => {
                for (let k = -4; k <= 4; k++) box(d, gold, k * w * 0.086, 0.42, 0.16, 0.046, 2.25, 0.045);
                for (let k = -4; k <= 4; k++) box(d, ivory, (k * (w + 0.78)) / 9, 0.2, 0.96, 0.064, 0.73, 0.064);
                box(d, ivory, 0, 0.91, 0.96, w + 0.92, 0.08, 0.09);
                for (let k of [-1, 0, 1]) {
                  box(d, jade, k * w * 0.42, 3.05, 0.43, 0.55, 0.23, 0.83);
                  box(d, gold, k * w * 0.42, 3.24, 0.56, 0.87, 0.15, 1.04);
                }
              },
              P / 8,
            ),
          );
          // Each octagonal facet curves upward along the hip and steepens towards the ridge.
          const point = (u, v) => {
            let R = r + 2.68 - v * 3.51;
            return [u * R * Math.tan(P / 8), 3.02 + 1.42 * v * v + 1.02 * Math.abs(u) ** 4 * (1 - v) ** 2, R];
          };
          spin(
            g,
            8,
            0,
            y,
            () => {
              g.style(roof);
              for (let j = 0; j < 10; j++)
                for (let k = 0; k < 4; k++) {
                  let u = j / 5 - 1,
                    v = k / 4;
                  g.card(point(u, v), point(u + 0.2, v), point(u + 0.2, v + 0.25), point(u, v + 0.25));
                }
              g.tube(
                Array.from({ length: 13 }, (_, j) => point(j / 6 - 1, 0)),
                0.114,
                6,
              );
              g.tube(
                Array.from({ length: 7 }, (_, j) => point(1, j / 6)),
                0.13,
                6,
              );
            },
            P / 8,
          );
        }
        let h = n * 4.35;
        cyl(g, roof, 0, h - 0.1, 0, 7.45 - n * 0.38, 2.55, 8, 0.38);
        cyl(g, gold, 0, h + 2.4, 0, 0.28, 3.6, 12, 0.02);
        for (let j = 0; j < 6; j++) cyl(g, gold, 0, h + 2.5 + j * 0.4, 0, 0.66 - j * 0.09, 0.2, 12);
      });
    }
    for (let a of [-1, 1])
      for (let j = -4; j <= 4; j++) {
        const x = j * 3.5,
          z = a * 11;
        cyl(g, vermilion, x, 0.05, z, 0.17, 3.33, 10);
        lanternPaper(d, x, 2.52, z + 0.3, { r: 0.28, h: 0.46 });
        if (j !== 4) box(g, jade, x + 1.75, 3, z, 3.5, 0.42, 1.9);
      }
    for (let a of [-1, 1])
      g.at(0, 0, a * 11, 0, () => hipRoof(g, 29, 2.7, 3.39, 1.28, 0.55, slate, { flare: 0.63, curve: 1.9 }));
  });
  for (let i = 0; i < 12; i++) c.add('broad2', 1118 + i * 7, null, 124, i, 0.8);
}
function pisa(c) {
  visitors(c, 1083, 32.24, 20, 1.8, 3, 13, 1097, 20);
  for (let i = 0; i < 16; i++)
    for (let a of [-1, 1]) c.add('cypress', 1020 + i * 6.4, null, 20 + a * 31, i, 0.95 + 0.12 * Math.sin(i));
  atSite(c, 1070, 32.15, 20, (g, d) => {
    box(g, lawn, 0, -0.21, 0, 108, 0.23, 59);
    box(g, pave, 0, 0.02, 0, 104, 0.06, 7);
    for (let j = 0; j < 4; j++) cyl(g, ivory, 27, 0.08 + j * 0.18, 0, 12 - j * 0.7, 0.18, 64);
    // Lean the entire marble arcade stack, including the smaller bell chamber.
    g.at(
      27,
      0.79,
      0,
      0,
      () => {
        cyl(g, stone, 0, -0.45, 0, 6.55, 48.65, 64);
        for (let j = 0; j < 8; j++) {
          const y = j ? 12 + (j - 1) * 6.1 : 0,
            h = j === 0 ? 12 : j === 7 ? 6.7 : 6.1,
            n = j === 0 ? 15 : j === 7 ? 12 : 30,
            r = j === 7 ? 5.15 : 7.58,
            w = 2 * r * Math.tan(P / n),
            b = h - w * 0.51 - 0.69;
          if (j === 7) cyl(g, shade, 0, y, 0, 3.52, h, 32);
          cyl(g, ivory, 0, y, 0, r + 0.4, 0.42, 64);
          spin(g, n, r, y, () => {
            column(g, -w / 2, 0, b, j === 0 ? 0.36 : 0.195);
            vault(g, ivory, 0, b, 0, w * 0.42, 0.55, h - b, 8, null);
            for (let a of [-1, 1]) box(g, ivory, a * w * 0.46, b, 0, w * 0.09, h - b, 0.55);
            box(g, ivory, 0, h - 0.4, 0, w + 0.12, 0.4, 0.86);
            if (!j) {
              box(g, shade, 0, 3, -0.98, 1.18, 3, 0.13);
              g.at(0, 7, -0.92, 0, () => box(g, ivory, 0, -0.61, 0, 1.22, 1.22, 0.14), 1, 0, P / 4);
            }
            if (j === 7) {
              cyl(g, bronzeBell, 0, 2, -0.33, 0.54, 1.24, 12, 0.24);
              rod(g, iron, [0, 3, -0.33], [0, 5, -0.33], 0.07);
            }
          });
          if (j < 7) for (let k = 1; k < h; k++) cyl(g, k % 3 ? ivory : shade, 0, y + k, 0, 6.57, 0.12, 64);
        }
        cyl(g, ivory, 0, 55.3, 0, 5.53, 0.38, 48);
      },
      1,
      0,
      -0.069,
    );
    for (let i = -5; i <= 5; i++) box(g, ivory, i * 9, 0.083, 0, 0.14, 0.025, 7);
    for (let a of [-1, 1]) box(g, ivory, 0, 0.084, a * 3.5, 104, 0.024, 0.21);
    // Recessed transept portals, paired lights and an arcaded gable.
    for (let side of [-1, 1])
      g.at(-12, 0, side * 19, side < 0 ? P : 0, () => {
        box(g, wood, 0, 0, 0.12, 3.32, 4.9, 0.25);
        vault(g, ivory, 0, 3.25, 0.35, 1.7, 0.43, 2.2);
        for (let i = -2; i <= 2; i++) {
          let x = i * 2.6;
          box(g, glass, x, 7, 0.09, 1.31, 4, 0.19);
          column(g, x - 1.24, 0.36, 6, 5.61, 0.19);
          vault(g, ivory, x, 10, 0.33, 0.72, 0.36, 1.1);
          if (i !== 0) box(g, shade, x, 1, 0.09, 1.19, 3, 0.18);
        }
        box(g, stone, 0, 12, 0.23, 13.9, 0.37, 0.56);
        for (let i = -3; i <= 3; i++) box(g, glass, i * 1.72, 12.7, 0.12, 1.06, 1.46, 0.21);
      });
    // Striped Pisan Romanesque cathedral with a stepped arcaded west front.
    for (let [x, z, w, h, l] of [
      [-18, 0, 44, 12, 22],
      [-12, 0, 14, 15, 38],
      [-18, 0, 44, 19, 11],
    ]) {
      box(g, ivory, x, 0, z, w, h, l);
      gableRoof(g, w, l, h, 3, 0.34, red);
      for (let j = 1; j < h; j += 1.34) box(g, shade, x, j, z, w + 0.06, 0.16, l + 0.06);
    }
    cyl(g, ivory, -12, 18, 0, 7, 3, 32);
    g.style(slate);
    g.sphere(-12, 21, 0, 7, 8, 6, 32, 12, 0, P / 2);
    cyl(g, gold, -12, 29, 0, 0.23, 2);
    for (let a of [-1, 1])
      for (let j = -5; j <= 5; j++) {
        let x = -18 + j * 3.8;
        box(g, glass, x, 3, a * 11, 1.2, 5, 0.11);
        cyl(g, stone, x + 1.8, 0, a * 11.21, 0.23, 10.6, 10);
      }
    g.at(4, 0, 0, P / 2, () => {
      for (let i = -1; i <= 1; i++) {
        box(g, wood, i * 4, 0, 0.09, 2.49, 4.3, 0.2);
        vault(g, stone, i * 4, 3, 0.32, 1.25, 0.5, 1.65);
      }
      for (let l = 0; l < 4; l++) {
        let n = l < 2 ? 11 : 5;
        for (let j = 0; j < n; j++) {
          let x = (j - (n - 1) / 2) * 1.86;
          column(g, x - 0.93, 0.31, 6.3 + 3 * l, 1.8, 0.13);
          box(g, shade, x, 6.3 + 3 * l, 0.08, 1.76, 2.69, 0.08);
          vault(g, ivory, x, 8.1 + 3 * l, 0.31, 0.8, 0.37, 1.15, 8, null);
        }
      }
    });
  });
  c.cyl(1099, 20, 9, 89);
  c.block(1052, 20, 22, 12, 0, 63);
  c.block(1058, 20, 7, 19, 0, 49);
  const r = rng(835);
  for (let k = 0; k < 4; k++) houseSet(c.world, 'rio' + k, k, true);
  // Narrow infill plots only on dry islands. Keep the piazza, waterways and bridges clear.
  for (let z = -375; z <= 354; z += 13)
    for (let x = 1298; x <= 1772; x += 13) {
      if ((x > 1570 && z > -75 && z < 122) || r() < 0.39) continue;
      if (
        [GRAND_CANAL, ...RIO_CANALS].some((l) => {
          let a = l.near(x, z);
          return a.d < a.w * 0.5 + 14;
        })
      )
        continue;
      if (
        c.world.colliders[2].some(
          (b) =>
            Math.abs(x - b.x) < (b.round ? b.r : Math.abs(b.c) * b.hw + Math.abs(b.s) * b.hd) + 6.5 &&
            Math.abs(z - b.z) < (b.round ? b.r : Math.abs(b.s) * b.hw + Math.abs(b.c) * b.hd) + 6.5,
        )
      )
        continue;
      const h = c.h(x, z);
      if (h < 2.5 || [-6, 6].some((a) => [-6, 6].some((b) => Math.abs(c.h(x + a, z + b) - h) > 0.32))) continue;
      c.add('rio' + r.int(0, 3), x, h, z, (r.int(0, 3) * P) / 2, 0.94);
      c.block(x, z, 5.7, 5.7, 0, h + 16);
    }
}
const bronzeBell = S([0.28, 0.17, 0.046], M.METAL);
function moray(c) {
  visitors(c, 1110, 49.89, -160, 4, 3, 7, 1140, -160);
  atSite(c, 1110, 70, -160, (g, d) => {
    for (let j = 0; j < 13; j++) {
      let r = 8 + 4.5 * j,
        y = (j - 12) * 1.68;
      if (!j) cyl(g, lawn, 0, y - 6, 0, r, 6, 64);
      else {
        ring(g, shade, r, y - 4, 3.88, 4.54, 80);
        ring(
          g,
          S(
            [
              [0.16, 0.29, 0.054],
              [0.27, 0.34, 0.08],
              [0.22, 0.3, 0.064],
              [0.33, 0.27, 0.085],
            ][j % 4],
            M.TURF,
          ),
          r,
          y - 0.12,
          0.14,
          4.51,
          80,
        );
        for (let k = 1; k < 5; k++) ring(d, lawn, r - k * 0.74, y + 0.02, 0.09, 0.22, 80, 0.16, 6.12);
        spin(
          g,
          5,
          r - 4.52,
          y - 1.66,
          () => {
            for (let k = 0; k < 6; k++) box(g, stone, (k - 2.5) * 0.43, k * 0.28, 0.29, 0.58, 0.16, 0.94);
          },
          (0.28 * j) % 0.55,
        );
      }
    }
    for (let i = 0; i < 3; i++) ring(g, shade, 66 + i * 2, -0.06, 0.56, 0.74, 86, 0.18, 5.66);
  });
}
function chapel(c) {
  // The bridge crosses east of the rowboat circuit. A kink joins the water tower.
  const roof = S([0.23, 0.084, 0.036], M.ROOF_TILE);
  atSite(c, 1518, 24, 225, (g, d) => {
    for (let i = 0; i < 30; i++) {
      const z = i * 5 - 75,
        x = -Math.abs(z) * 0.075,
        a = z < 0 ? 0.075 : -0.075;
      g.at(x, 0, z, a, () => {
        box(g, wood, 0, -0.5, 0, 4.7, 0.51, 5.12);
        g.at(0, 0, 0, P / 2, () => gableRoof(g, 5.15, 5, 2.96, 1.47, 0.12, roof));
        for (let s of [-1, 1]) {
          cyl(g, wood, s * 1.91, -13, 0, 0.22, 16.15, 9);
          box(g, wood, s * 2, 0, 0, 0.17, 0.92, 5.11);
          box(g, wood, s * 2, 2.66, 0, 0.18, 0.29, 5.12);
          rod(g, wood, [s * 2, 1.53, 0], [s * 2, 2.76, 1.42], 0.115);
          rod(g, wood, [s * 2, -2.5, 0], [-s * 2, -0.48, 0], 0.16);
          box(g, wood, s * 2.2, 0.67, 0, 0.43, 0.31, 3.85);
        }
        rod(g, wood, [-2, 2.77, 0], [2, 2.77, 0], 0.12);
      });
      d.at(x, 0, z, a, () => {
        for (let s of [-1, 1])
          for (let j = -6; j <= 6; j++) {
            d.style(lawn);
            d.sphere(s * 2.26, 1, j * 0.3, 0.26, 0.19, 0.23, 6, 4);
            d.style(
              S(
                [
                  [0.83, 0.016, 0.035],
                  [0.92, 0.67, 0.73],
                  [0.61, 0.04, 0.24],
                ][(j + i + 60) % 3],
                M.PLAIN,
              ),
            );
            d.sphere(s * 2.39, 1.12, j * 0.3, 0.16, 0.15, 0.15, 7, 4);
          }
      });
      c.block(1518 + x, 225 + z, 2.4, 2.55, a, 28.5);
    }
    cyl(g, shade, -9, -14, 0, 7.4, 28, 8, 6.68);
    cyl(g, stone, -9, 14, 0, 6.8, 5.2, 8);
    cyl(g, wood, -9, 19, 0, 7.2, 0.9, 8);
    cyl(g, roof, -9, 19.9, 0, 8.1, 12.5, 8, 0.1);
    cyl(g, gold, -9, 32.4, 0, 0.13, 2, 10);
    g.at(-9, 0, 0, 0, () =>
      spin(
        g,
        8,
        6.25,
        0,
        () => {
          box(g, iron, 0, 15, 0, 1, 2, 0.24);
          box(g, iron, 0, 6, 0.14, 0.32, 1.1, 0.24);
        },
        P / 8,
      ),
    );
    box(g, wood, -2, 0, 0, 1, 0.16, 3);
  });
  c.cyl(1509, 225, 7.4, 59);
}
function theatre(c) {
  visitors(c, 1350, 78.2, 151, 6, 2, 13, 1350, 180);
  atSite(c, 1350, 78.13, 160, (g, d) => {
    cyl(g, pave, 0, -0.24, 0, 17, 0.29, 72);
    ring(g, ivory, 13, 0.05, 0.04, 0.34, 72);
    cyl(g, stone, 0, 0.05, 0, 1.2, 0.49);
    // Stone seating wedges, cross aisle and radial stairs. The stage faces the bowl.
    for (let j = 0; j < 39; j++) {
      let r = 16 + j * 1.08 + (j >= 23 ? 2 : 0),
        y = j * 0.48;
      ring(g, shade, r, -0.17, y + 0.22, j === 23 ? 3.09 : 1.09, 84, -1.81, 1.81);
      for (let i = 0; i < 12; i++) {
        let a = -1.8 + i * 0.3,
          b = a + 0.3;
        ring(
          g,
          [stone, ivory, stone, stone, stone][(i + 3 * j) % 5],
          r,
          y + 0.05,
          0.37,
          1,
          6,
          a + 0.014,
          b - 0.014,
        );
        d.at(Math.sin(a) * r, y, Math.cos(a) * r, a, () => box(d, shade, 0, 0.05, -0.3, 0.027 * r, 0.18, 0.5));
      }
    }
    box(g, shade, 0, -0.21, -18, 52, 1.34, 8);
    for (let j = -7; j <= 7; j++) {
      let h = [4, 4, 4, 2.2, 1.5, 3, 4][Math.abs(j) % 7];
      column(g, j * 3.25, -21, h, 0.42, stone);
      if (h === 4) box(g, ivory, j * 3.25, 4, -21, 3.4, 0.74, 1.46);
    }
    for (let i = 0; i <= 36; i++) {
      let a = -1.8 + i * 0.1;
      c.block(1350 + Math.sin(a) * 51, 160 + Math.cos(a) * 51, 3, 9, a, 97);
    }
  });
}
function galata(c) {
  visitors(c, 1292, 24.23, 60, 3, 8, 23, 1310, 60);
  visitors(c, 1328, 24.23, 60, 3, 8, 16, 1310, 60);
  atSite(c, 1310, 24.13, 60, (g, d) => {
    cyl(g, pave, 0, -0.24, 0, 33, 0.33, 72);
    ring(g, ivory, 23, 0.09, 0.024, 0.43);
    cyl(g, shade, 0, 0.09, 0, 8.53, 36, 48, 8.23);
    for (let y of [2, 9, 17, 26, 34, 36]) cyl(g, stone, 0, y, 0, 8.6, 0.39, 48);
    spin(g, 14, 8.27, 0, (i) => {
      for (let y of [5, 12, 20, 29]) {
        box(g, iron, 0, y, 0, 1.24, 2.43, 0.39);
        box(g, stone, 0, y - 0.12, 0.19, 1.54, 0.16, 0.42);
        g.style(iron);
        g.sphere(0, y + 2.39, 0.04, 0.62, 0.62, 0.18, 10, 5);
      }
      if (i === 0) {
        box(g, wood, 0, 0, 0.31, 2.81, 4, 0.11);
        vault(g, ivory, 0, 3, 0.45, 1.41, 0.31, 1.75);
      }
    });
    cyl(g, stone, 0, 35, 0, 8.35, 2, 48, 9.59);
    cyl(g, stone, 0, 37, 0, 9.62, 0.46, 48);
    cyl(g, wood, 0, 37.4, 0, 7.71, 9.6, 48);
    spin(g, 16, 7.65, 37.5, () => {
      for (let y of [0, 4.6]) {
        box(g, glass, 0, y, 0, 2.18, 3.72, 0.22);
        vault(g, stone, 0, y + 2.55, 0.15, 1.08, 0.23, 1.86, 10);
        column(g, 1.46, 0.15, 2.61, 0.16);
      }
    });
    spin(d, 120, 9.4, 37.46, () => box(d, iron, 0, 0, 0, 0.065, 1.22, 0.065));
    ring(g, iron, 9.49, 38.64, 0.11, 0.15, 64);
    cyl(g, slate, 0, 47, 0, 9.42, 18.6, 48, 0.19);
    spin(g, 24, 0, 0, () => rod(g, iron, [0, 47, 9.43], [0, 65.6, 0.18], 0.067));
    cyl(g, gold, 0, 65.6, 0, 0.18, 2.1, 9, 0.02);
    g.style(gold);
    g.sphere(0, 66.45, 0, 0.34, 0.34, 0.34);
    spin(d, 10, 19, 0.1, () => bench(d));
  });
  c.cyl(1310, 60, 9, 92);
  for (let i = 0; i < 16; i++) {
    let a = (i * T) / 16;
    c.add('broad2', 1310 + 29 * Math.sin(a), null, 60 + 29 * Math.cos(a), a, 0.82);
  }
}
function sun(c) {
  visitors(c, 1700, 18.19, -286, 12, 21, 39, 1700, -399);
  // Compressed Avenue of the Dead and talud-tablero terraces, distinct from El Castillo.
  const basalt = S([0.29, 0.215, 0.145], M.ASHLAR),
    tuff = S([0.46, 0.34, 0.21], M.ROCK);
  atSite(c, 1700, 18.16, -368, (g, d) => {
    box(g, pave, 0, -0.25, 0, 208, 0.27, 223);
    function tier(x, y, z, r, h, run) {
      box(g, basalt, x, y, z, 2 * (r - run), h, 2 * (r - run));
      g.at(x, y, z, 0, () =>
        spin(g, 4, 0, 0, () => {
          g.style(tuff);
          g.quad([-r, 0, r], [r, 0, r], [r - run, h, r - run], [-r + run, h, r - run]);
          box(g, basalt, 0, h - 0.64, r - run, 2 * (r - run) + 0.82, 0.7, 0.96);
          box(g, stone, 0, h - 0.1, r - run, 2 * (r - run) + 1, 0.19, 1.14);
        }),
      );
    }
    for (let j = 0; j < 5; j++) {
      const r = 73 - 13 * j,
        y = j * 8.6;
      tier(0, y, -31, r, 8.6, 10);
      for (let a of [-1, 1]) {
        for (let k = 0; k < 30; k++)
          box(g, shade, a * 4.8, y, -31 + r + 6 - (k * 13) / 30, 8.3, ((k + 1) * 8.6) / 30, 0.51);
        for (let b of [0, 9.4])
          rod(g, stone, [a * b, y + 0.43, -31 + r + 6], [a * b, y + 9, -31 + r - 7], 0.64, 4);
      }
    }
    for (let a of [-1, 1])
      for (let j = 0; j < 4; j++) {
        let x = a * (28 + 21 * j);
        for (let i = 0; i < 2; i++) tier(x, i * 2.2, 77, 9 - i * 3, 2.2, 2);
        c.block(1700 + x, -291, 9, 9, 0, 23);
      }
    for (let j = -10; j <= 10; j++) box(g, shade, j * 9, 0.025, 87, 0.28, 0.015, 47);
  });
  for (let i = 0; i < 5; i++) c.block(1700, -399, 73 - 13 * i, 73 - 13 * i, 0, 27 + i * 8.6);
  for (let a of [-1, 1])
    for (let j = 0; j < 36; j++)
      for (let k = 0; k < 3; k++)
        c.add('agave', 1700 + a * (86 + k * 4), null, -460 + j * 3.5, j, 0.95 + 0.17 * Math.sin(j + k));
}
export const landmarks = [twins, paris, pisa, moray, chapel, theatre, galata, sun];
