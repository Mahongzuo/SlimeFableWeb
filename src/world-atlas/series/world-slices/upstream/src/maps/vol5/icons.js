import { arena } from './sphere.js';
import { park } from './parks.js';
import { hollywood } from './landscape.js';
import { gardenArena } from './skyline.js';
import * as K from './kit.js';
import { sites, parks } from './plan.js';
import { cream, classical, dome, tiers, liberty, needle, eiffel, cathedral, pier, towerClock } from './monuments.js';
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
  bronze,
  sand,
  copper,
  gold,
  red,
  brick,
  wood,
  amber,
  pink,
  cyan,
  slate,
  cement,
  pave,
  stone,
  green,
  sign,
  rail,
  water,
} = K;
const dark = paint('#303742', 51),
  silver = paint('#91acbb', 51),
  rose = paint('#ef9e99', 53),
  mint = paint('#96dfce', 53);
export function icons(c) {
  let i = c.i;
  for (let p of sites[i]) {
    let { x, y, z, id } = p,
      g = c.geo(x, z),
      h = 0,
      w = 32,
      d = 25;
    g.at(x, y, z, 0, () => {
      if (id !== 'Hollywood') box(g, pave, 0, -0.28, 0, 100, 0.26, 94);
      switch (id) {
        case 'CentralPark':
        case 'GoldenPark':
        case 'Jackson':
        case 'Millennium':
        case 'RainierPark':
          park(c, g, p);
          h = 17;
          w = 0;
          break;
        case 'Liberty':
          liberty(g);
          h = 93;
          break;
        case 'GardenArena':
          gardenArena(c, g);
          w = d = 51;
          h = 44;
          break;
        case 'Empire':
          h = tiers(g, paint('#c2ad8a', 54), [
            [91, 72, 23],
            [74, 54, 39],
            [57, 42, 187],
            [49, 36, 33],
            [39, 30, 24],
            [29, 23, 14],
            [18, 18, 17],
          ]);
          // Continuous limestone piers, recessed dark spandrels and a lit mooring mast.
          for (const [W, D, Y, H] of [
            [91, 72, 0, 23],
            [74, 54, 23, 39],
            [57, 42, 62, 187],
            [49, 36, 249, 33],
            [39, 30, 282, 24],
            [29, 23, 306, 14],
            [18, 18, 320, 17],
          ]) {
            for (let a = 0; a < 4; a++)
              g.at(0, Y, 0, (a * Math.PI) / 2, () => {
                let w = a % 2 ? D : W,
                  d = a % 2 ? W : D,
                  n = Math.floor(w / 4.14);
                for (let j = 0; j <= n; j++)
                  box(
                    g,
                    stone,
                    (w - 0.8) * (j / n - 0.5),
                    0,
                    d / 2 + 0.13,
                    j === 0 || j === n ? 0.87 : 0.39,
                    H - 0.14,
                    0.48,
                  );
                if (Y >= 249) box(g, amber, 0, H - 0.72, d / 2 + 0.3, w - 0.4, 0.23, 0.15);
              });
          }
          for (let side of [-1, 1]) {
            box(g, paint('#ad997e', 54), side * 30, 62, 0, 4, 143, 29);
            box(g, stone, side * 30, 205, 0, 4.23, 0.58, 29.25);
            box(g, paint('#b29d7f', 54), 0, 62, side * 23, 35, 128, 4);
          }
          for (let j = 0; j < 12; j++) {
            let a = (j * Math.PI) / 6;
            rod(
              g,
              ivory,
              [7.2 * Math.sin(a), 337, 7.2 * Math.cos(a)],
              [2.1 * Math.sin(a), 381, 2.1 * Math.cos(a)],
              0.21,
            );
          }
          for (let j = 0; j < 4; j++) cyl(g, amber, 0, 340 + j * 9, 0, 7.21 - j * 1.04, 0.48, 24);
          cyl(g, silver, 0, h, 0, 7, 44, 16, 2);
          mast(g, 0, 381, 0, 62);
          h = 443;
          break;
        case 'Chrysler':
          tiers(g, cream, [
            [63, 52, 34],
            [52, 43, 61],
            [38, 37, 125],
          ]);
          for (let j = 0; j < 7; j++) {
            let r = 19 - 2.5 * j,
              Y = 220 + j * 9;
            // Stepped stainless arches and radial triangular windows on all four faces.
            box(g, steel, 0, Y, 0, 2 * r, 9.18, 2 * r);
            for (let a = 0; a < 4; a++)
              g.at(0, Y, 0, (a * Math.PI) / 2, () => {
                const point = (t, f, z) => [r * Math.sin(t) * f, 1 + 11.5 * Math.cos(t) * f, z];
                for (let k = 0; k < 24; k++) {
                  let t = (k / 24 - 0.5) * Math.PI,
                    u = t + Math.PI / 24;
                  g.style(steel);
                  g.triangle([0, 0.3, r + 0.05], point(u, 1, r + 0.05), point(t, 1, r + 0.05));
                  rod(g, ivory, point(t, 1, r + 0.08), point(u, 1, r + 0.08), 0.16);
                  if (k % 3 === 0) {
                    g.style(iron);
                    g.triangle(
                      point(t + 0.14, 0.28, r + 0.11),
                      point(t + 0.29, 0.86, r + 0.11),
                      point(t + 0.035, 0.86, r + 0.11),
                    );
                  }
                }
              });
          }
          mast(g, 0, 286, 0, 33);
          h = 319;
          break;
        case 'OneWorld':
          box(g, dark, 0, 0, 0, 64, 60, 64);
          for (let j = 0; j < 4; j++)
            g.at(0, 60, 0, (j * Math.PI) / 2, () => {
              g.style(silver);
              g.triangle([-32, 0, 32], [32, 0, 32], [0, 357, 32]);
              g.style(blueGlass);
              g.triangle([32, 0, 32], [32, 357, 0], [0, 357, 32]);
              rod(g, steel, [-32, 0, 32], [0, 357, 32], 0.52);
            });
          cyl(g, steel, 0, 417, 0, 31, 0.7, 4);
          mast(g, 0, 417, 0, 124);
          h = 541;
          break;
        case 'Times':
          for (let j of [-1, 1]) {
            box(g, dark, j * 33, 0, 0, 29, 111 + j * 24, 73);
            for (let k = 0; k < 5; k++)
              g.at(j * 17.9, 7 + 15 * k, 0, (-j * Math.PI) / 2, () => {
                box(g, paint(['#df2171', '#30c8ff', '#e9aa11'][k % 3], 56), 0, 0, 0, 62, 14, 0.5);
                sign(c, g, ['TIMES SQUARE', 'BROADWAY', 'RECORDS'][k % 3], 0, 7, 0.42, 39, 8, 0.85);
              });
          }
          h = 127;
          w = 0;
          break;
        case 'Flatiron':
          g.style(cream);
          g.prism(
            [
              [-29, -34],
              [29, -34],
              [2, 39],
              [-2, 39],
            ],
            0,
            87,
          );
          h = 87;
          break;
        case 'Rockefeller':
          h = tiers(g, paint('#c2ad8a', 54), [
            [84, 53, 27],
            [75, 26, 157],
            [66, 24, 45],
          ]);
          break;
        case 'HighLine':
          box(g, green, 0, 8, 0, 96, 1, 16);
          for (let j = -4; j <= 4; j++) {
            box(g, iron, j * 10, 0, 0, 1, 8, 9);
            ball(g, green, j * 10, 10, -5, 3, 2, 3);
          }
          h = 12;
          break;
        case 'Willis':
          for (let a = -1; a <= 1; a++)
            for (let b = -1; b <= 1; b++)
              box(
                g,
                dark,
                a * 22.2,
                0,
                b * 22.2,
                22.1,
                [154, 281, 204, 354, 442, 442, 204, 281, 154][(a + 1) * 3 + b + 1],
                22.1,
              );
          for (let t of [0, 22]) mast(g, 0, 442, t, 85);
          h = 527;
          break;
        case 'Hancock':
          frustum(g, dark, 0, 0, 0, 76, 51, 42, 30, 344);
          for (let s of [-1, 1]) {
            mast(g, s * 15, 344, 0, 105);
            for (let j = 0; j < 5; j++)
              for (let u of [-1, 1]) {
                let a = j / 5,
                  b = (j + 1) / 5;
                rod(
                  g,
                  iron,
                  [u * (38 - a * 17), a * 344, s * (26 - a * 10.5)],
                  [-u * (38 - b * 17), b * 344, s * (26 - b * 10.5)],
                  1.6,
                );
              }
          }
          h = 449;
          break;
        case 'Marina':
          for (let x of [-25, 25]) {
            cyl(g, dark, x, 0, 0, 15, 178, 32);
            for (let j = 1; j <= 60; j++) {
              let y = j * 2.95;
              cyl(g, cement, x, y, 0, 17, 0.38, 24);
              for (let k = 0; k < 16; k++) {
                let a = (k * Math.PI) / 8;
                cyl(g, ivory, x + Math.sin(a) * 16, y, Math.cos(a) * 16, 3.45, j < 19 ? 0.39 : 0.78, 8);
              }
            }
          }
          h = 180;
          break;
        case 'Wrigley':
        case 'Ferry':
        case 'Smith':
        case 'Freedom':
          towerClock(g, id === 'Smith' ? 128 : id === 'Wrigley' ? 116 : 68);
          h = id === 'Smith' ? 149 : 106;
          break;
        case 'Tribune':
          tiers(g, cream, [
            [67, 52, 27],
            [38, 36, 95],
            [29, 29, 17],
          ]);
          spin(g, 12, 19, 122, () => spire(g, 0, 0, 0, 28, 3, stone));
          h = 150;
          break;
        case 'Bean':
          ball(g, steel, 0, 6, 0, 11, 5.8, 7, 40);
          h = 12;
          w = 11;
          d = 7;
          break;
        case 'Buckingham':
          K.fountain(g, 0, 0, 0, 24);
          h = 11;
          break;
        case 'GreatWheel':
        case 'HighRoller':
        case 'SantaMonica':
        case 'NavyPier':
          pier(g);
          K.wheel(c, x, y, z, id === 'HighRoller' ? 74 : 34);
          h = id === 'HighRoller' ? 152 : 72;
          break;
        case 'Brickell':
        case 'Salesforce':
          profile(
            g,
            blueGlass,
            0,
            0,
            [
              [0, 28],
              [134, 28],
              [247, 23],
              [296, 17],
              [326, 11],
            ],
            40,
          );
          for (let j = 0; j < 49; j++) ring(g, steel, 28 - Math.max(0, j - 23) * 0.42, j * 5.7, 0.33, 0.49, 32);
          h = 326;
          break;
        case 'MarinaHotel':
        case 'Collins':
        case 'Bayside':
          for (let j = 0; j < 3; j++) {
            box(g, j === 1 ? mint : rose, (j - 1) * 26, 0, 0, 25, 29 + j * 6, 45);
            for (let y = 4; y < 29 + j * 6; y += 4) box(g, j % 2 ? cyan : pink, (j - 1) * 26, y, 22.7, 25, 0.34, 0.52);
          }
          sign(c, g, 'OCEAN DRIVE', 0, 25, 23.2, 24, 5);
          K.poolDeck(g, 0, 0, 33, 37, 12);
          h = 41;
          break;
        case 'StarIsland':
        case 'Vizcaya':
        case 'Garden':
        case 'Plantation':
          classical(g, 49, 27, 12, id === 'Garden' ? mint : cream);
          K.poolDeck(g, 0, 0, 32, 28, 12);
          K.pergola(g, 26, 0, 32, 13, 10);
          h = 20;
          break;
        case 'Cathedral':
          cathedral(g);
          h = 71;
          break;
        case 'Superdome':
          cyl(g, ivory, 0, 0, 0, 46, 23, 48, 49);
          ball(g, white, 0, 23, 0, 49, 17, 49, 48);
          h = 40;
          w = d = 48;
          break;
        case 'Cabildo':
          classical(g, 65, 30, 14);
          dome(g, 20, 7);
          h = 41;
          break;
        case 'Sphere':
          arena(c, g, p);
          h = 101;
          w = d = 56;
          break;
        case 'Bellagio':
          for (let j = -5; j <= 5; j++)
            g.at(j * 8.4, 0, -22 + j * j * 0.42, -j * 0.09, () => {
              box(g, cream, 0, 0, 0, 8.7, 85, 22);
              box(g, amber, 0, 84, 0, 8.8, 0.45, 22.1);
            });
          sign(c, g, 'BELLAGIO', 0, 72, -9, 34, 7);
          K.poolDeck(g, 0, 0, 22, 83, 35);
          for (let j = -15; j <= 15; j++)
            K.move(
              c,
              x + j * 2.4,
              y + 0.28,
              z + 22 + 6 * Math.sin(j * 0.2),
              (q) => cyl(q, cyan, 0, 0, 0, 0.29, 1, 8, 0.075),
              (t, m) =>
                (m.scale.y = 1 + Math.pow(0.5 + 0.5 * Math.sin(t * 2 + j * 0.35), 2) * (13 + 9 * Math.cos(j * 0.32))),
            );
          h = 85;
          break;
        case 'Caesars':
          classical(g, 71, 40, 24);
          box(g, cream, 0, 0, -29, 78, 98, 19);
          dome(g, 31, 13);
          sign(c, g, 'CAESARS PALACE', 0, 25, 22, 42, 4);
          h = 99;
          break;
        case 'Venetian':
          arcade(g, ivory, 0, 0, 16, 10, 8, 13, 5);
          box(g, cream, 0, 0, -12, 82, 64, 43);
          box(g, brick, 32, 0, 25, 10, 64, 10);
          spire(g, 32, 64, 25, 21, 8, copper, 4);
          K.poolDeck(g, -7, 0, 31, 60, 10);
          sign(c, g, 'THE VENETIAN', 0, 43, 10, 43, 6);
          h = 85;
          break;
        case 'Paris':
          eiffel(g);
          ball(g, blueGlass, -36, 22, 35, 10);
          sign(c, g, 'PARIS', -36, 22, 45, 17, 5);
          h = 165;
          break;
        case 'Luxor':
          frustum(g, dark, 0, 0, 0, 96, 90, 0.25, 0.25, 105);
          cyl(g, cyan, 0, 105, 0, 0.46, 216, 8, 0.92);
          h = 105;
          break;
        case 'NYNY':
          for (let j = -2; j <= 2; j++) box(g, j % 2 ? cream : bronze, j * 18, 0, 0, 17, 83 + 31 * Math.cos(j * 2), 34);
          g.at(0, 0, 32, 0, () => liberty(g), 0.45);
          h = 114;
          break;
        case 'Excalibur':
          box(g, ivory, 0, 0, 0, 74, 28, 54);
          for (let u of [-1, 1])
            for (let v of [-1, 1]) {
              cyl(g, cream, u * 35, 0, v * 25, 9, 40);
              spire(g, u * 35, 40, v * 25, 27, 11, u === v ? red : K.blue);
            }
          h = 67;
          break;
        case 'Wynn':
          for (let j = -8; j <= 8; j++)
            g.at(j * 4.7, 0, j * j * 0.21, -j * 0.086, () => {
              box(g, bronze, 0, 0, 0, 5.1, 175, 26);
              for (let y = 6; y < 175; y += 6) box(g, gold, 0, y, 13, 5, 0.29, 0.25);
            });
          sign(c, g, 'WYNN', 0, 154, 16, 29, 9);
          h = 175;
          break;
        case 'Fremont':
          for (let j = -8; j <= 8; j++) {
            let a = j * 0.15;
            box(g, paint(j % 2 ? '#d82672' : '#2673ec', 56), 23 * Math.sin(a), 16 + 13 * Math.cos(a), 0, 3.6, 0.8, 90);
          }
          for (let u of [-1, 1]) box(g, rose, u * 33, 0, 0, 23, 23, 91);
          sign(c, g, 'FREMONT', 0, 18, 45, 33, 5);
          h = 31;
          w = 0;
          break;
        case 'Strat':
          profile(g, white, 0, 0, [
            [0, 14],
            [212, 6],
            [222, 23],
            [246, 19],
            [252, 4],
          ]);
          mast(g, 0, 252, 0, 98);
          h = 350;
          break;
        case 'Welcome':
          for (let u of [-1, 1]) cyl(g, cyan, u * 6, 0, 0, 0.32, 10);
          sign(c, g, 'WELCOME TO LAS VEGAS', 0, 9, 0, 19, 5, 0.9);
          ball(g, pink, 0, 13, 0, 1.4);
          h = 15;
          w = 9;
          d = 1;
          break;
        case 'Dam':
          for (let j = -10; j <= 10; j++) box(g, cement, j * 8, -21, j * j * 0.27, 8.1, 53, 8);
          for (let u of [-1, 1]) cyl(g, stone, u * 29, -18, -9, 5, 58);
          h = 40;
          break;
        case 'Griffith':
          box(g, cream, 0, 0, 0, 82, 11, 32);
          for (let u of [-1, 1]) {
            cyl(g, ivory, u * 37, 0, 0, 11, 15);
            ball(g, copper, u * 37, 15, 0, 11, 9, 11);
          }
          dome(g, 11, 16);
          arcade(g, ivory, 0, 0, 18, 7, 5, 10);
          h = 36;
          break;
        case 'Hollywood':
          hollywood(g);
          h = 17;
          w = 45;
          d = 1;
          break;
        case 'Chinese':
          box(g, red, 0, 0, 0, 59, 17, 40);
          for (let u of [-1, 1]) cyl(g, red, u * 19, 0, 22, 1.7, 22);
          K.hipRoof(g, 57, 44, 17, 14, 4, green, { flare: 3, curve: 1.7 });
          sign(c, g, 'HOLLYWOOD', 0, 13, 23, 20, 3);
          h = 32;
          break;
        case 'Dolby':
          box(g, cream, 0, 0, 0, 80, 27, 45);
          arcade(g, ivory, 0, 0, 25, 7, 10, 22, 4);
          sign(c, g, 'DOLBY', 0, 22, 28, 28, 5);
          h = 28;
          break;
        case 'Columbia':
          for (let j = 0; j < 3; j++) cyl(g, dark, (j - 1) * 14, 0, (j % 2) * 9, 17, 284 - j * 29, 26);
          h = 284;
          break;
        case 'CityHall':
          tiers(g, cream, [
            [86, 45, 27],
            [36, 32, 80],
            [27, 27, 12],
          ]);
          frustum(g, stone, 0, 119, 0, 27, 27, 4, 4, 19);
          h = 138;
          break;
        case 'USBank':
          for (let j = 0; j < 7; j++) cyl(g, silver, 0, j * 42, 0, 37 - j * 2, 42, 16);
          cyl(g, cyan, 0, 294, 0, 21, 11, 20);
          h = 305;
          break;
        case 'Disney':
        case 'MoPop':
          for (let j = 0; j < 9; j++)
            g.at(
              26 * Math.sin(j * 2),
              14,
              16 * Math.cos(j * 2),
              j,
              () => ball(g, id === 'Disney' ? steel : [pink, bronze, red, silver][j % 4], 0, 0, 0, 22, 31, 9, 24),
              1,
              0.24,
              j * 0.39,
            );
          h = 43;
          break;
        case 'Getty':
          for (let j = 0; j < 4; j++)
            g.at(j % 2 ? 24 : -24, 0, j < 2 ? -22 : 22, j * 0.22, () => {
              box(g, ivory, 0, 0, 0, 37, 17, 28);
              box(g, blueGlass, 0, 8, 0, 38, 3, 29);
            });
          h = 17;
          break;
        case 'Studio':
          for (let u of [-1, 1]) box(g, cream, u * 24, 0, 0, 34, 15, 66);
          cyl(g, steel, 0, 0, 0, 2, 23);
          cyl(g, ivory, 0, 23, 0, 8, 12);
          sign(c, g, 'HOLLYWOOD STUDIOS', 0, 16, 34, 27, 4);
          h = 35;
          break;
        case 'Transamerica':
          frustum(g, cream, 0, 0, 0, 52, 52, 1, 1, 260);
          for (let u of [-1, 1]) box(g, ivory, u * 9, 108, 0, 4, 64, 8);
          h = 260;
          break;
        case 'Coit':
          cyl(g, ivory, 0, 0, 0, 9, 57, 18, 7);
          cyl(g, cream, 0, 57, 0, 9, 6);
          h = 63;
          w = d = 10;
          break;
        case 'CityHallSF':
          classical(g, 87, 54, 25);
          dome(g, 33, 21);
          spire(g, 0, 59, 0, 13, 3, gold);
          h = 72;
          break;
        case 'Palace':
          spin(g, 12, 19, 0, () => cyl(g, stone, 0, 0, 0, 1.4, 26));
          ring(g, stone, 21, 26, 5, 5);
          ball(g, copper, 0, 31, 0, 21, 14, 21);
          h = 45;
          break;
        case 'Alcatraz':
          box(g, cream, 0, 0, 0, 82, 19, 36);
          cyl(g, ivory, 31, 0, 24, 3, 31);
          cyl(g, dark, 31, 31, 24, 4, 5);
          mast(g, 31, 36, 24, 8);
          h = 44;
          break;
        case 'Painted':
          for (let j = -3; j <= 3; j++)
            g.at(j * 12, 0, 0, 0, () => {
              box(g, [mint, rose, cream][(j + 3) % 3], 0, 0, 0, 11.5, 11, 25);
              K.gableRoof(g, 11.5, 25, 11, 5, 0.24, slate, { gable: ivory });
              box(g, ivory, -2, 0, 13, 5, 10, 2);
              box(g, silver, -2, 1, 14, 4.4, 8, 0.15);
              K.steps(g, 2, 0, 12.6, 2, 1.5, 4);
            });
          h = 16;
          break;
        case 'Lombard':
          for (let j = 0; j < 150; j++) {
            let a = j / 149,
              X = 25 * Math.sin(a * 24),
              Q = a * 82 - 41,
              Y = 3 + a * 15;
            box(g, brick, X, -0.2, Q, 9, Y, 0.72);
            for (let u of [-1, 1]) ball(g, j % 4 ? green : pink, X + u * 6, Y, Q, 1.8, 1, 1.2, 6);
          }
          h = 19;
          w = 0;
          break;
        case 'Needle':
          needle(g);
          h = 184;
          w = d = 18;
          break;
        case 'Spheres':
          for (let j = -1; j <= 1; j++) {
            let r = j ? 15 : 21,
              X = j * 29;
            ball(g, blueGlass, X, 13, 0, r, r, r, 32);
            for (let k = 0; k < 12; k++)
              g.at(X, 13, 0, (k * Math.PI) / 12, () => {
                for (let l = 0; l < 22; l++) {
                  let p = (a) => [r * Math.sin(a), r * Math.cos(a), 0];
                  rod(g, steel, p(l * 0.15), p((l + 1) * 0.15), 0.19);
                }
              });
          }
          h = 34;
          break;
        case 'SeattleLibrary':
          frustum(g, blueGlass, 0, 0, 0, 55, 42, 83, 56, 31);
          frustum(g, silver, 0, 31, 0, 83, 56, 42, 32, 26);
          for (let j = -6; j <= 6; j++) rod(g, steel, [j * 4, 0, 21], [j * 6, 31, 28], 0.35);
          h = 57;
          break;
        case 'GasWorks':
          for (let j = -2; j <= 2; j++) {
            cyl(g, brick, j * 14, 0, 0, 5, 17 + j * 3);
            cyl(g, iron, j * 14, 15 + j * 3, 0, 2, 18);
            rod(g, wood, [j * 14, 12, 0], [0, 12, 21], 0.72);
          }
          h = 39;
          break;
        case 'Yachts':
        case 'Pier39':
        case 'Wharf':
        case 'FerryPort':
        case 'FloatHomes':
          pier(g);
          sign(c, g, id === 'Pier39' ? 'PIER 39' : 'FERRY', 0, 6, 20, 17, 3);
          h = 9;
          break;
        case 'Wynwood':
        case 'Havana':
        case 'Pike':
        case 'Jazz':
        case 'FrenchMarket':
        case 'CafeMonde':
        case 'Bourbon':
        case 'Chinatown':
        case 'Rodeo':
        case 'Venice':
        case 'Crescent':
        case 'Malibu':
          for (let j = -3; j <= 3; j++) {
            box(g, [mint, rose, cream, bronze][(j + 3) % 4], j * 13, 0, 0, 12.9, 12 + ((j + 3) % 4) * 3, 29);
            K.awning(g, j * 13, 3, 14.6, 11, 2, 0.45, j % 2 ? red : green);
            if (i === 3) {
              box(g, iron, j * 13, 5, 15.7, 12.9, 0.15, 3);
              rail(g, j * 13, 5.15, 17.1, 12.9);
              for (let u of [-4, 0, 4]) K.bloom(g, j * 13 + u, 5.17, 16.6, j + 4);
            }
          }
          sign(
            c,
            g,
            [
              'TIMES SQUARE',
              'CHICAGO',
              'OCEAN DRIVE',
              'JAZZ',
              'WYNN',
              'BEVERLY HILLS',
              'PIER 39',
              'PUBLIC MARKET CENTER',
            ][i],
            0,
            14,
            15,
            29,
            4,
            0.54,
          );
          h = 21;
          break;
        default:
          if (parks.includes(id)) {
            K.fountain(g, 0, 0, 0, 9);
            for (let j = 0; j < 44; j++) {
              let a = j * 2.4,
                r = 15 + (j % 28);
              c.add(i === 7 ? 'cedar' : 'broad', x + r * Math.sin(a), y, z + r * Math.cos(a), a, 0.9);
            }
            h = 9;
            w = d = 8;
          } else {
            classical(g, 76, 41, 23);
            h = 31;
            if (id === 'GrandCentral') sign(c, g, 'GRAND CENTRAL', 0, 23, 22, 26, 3);
          }
      }
    });
    p.h = h;
    if (w) c.block(x, z, w, d, 0, y + h);
  }
}
