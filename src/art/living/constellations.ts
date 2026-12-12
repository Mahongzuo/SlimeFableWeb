import * as T from 'three';
import type { Entry } from '../../star/species';
import { carve, blend, sides, ink, milk, pi, sin, cos, tau } from './studio';
import { detailLevel } from './finish';
// Dominant hide, accent and the silhouette carried by all three inhabitants of a planet.
const worlds = [
  'e79236 fff58d sun',
  '44aa84 92ebbf leaf',
  '79aed8 bafaff ice',
  'dd8199 ffe2ae blossom',
  'ce8436 f4da75 grain',
  '6466ab ffe592 bell',
  'de8740 ffbf57 honey',
  '518897 a4e4df rain',
  '47816c c5e47a bamboo',
  'ea898b ffd4de blossom',
  'cd6544 f3d054 fan',
  '3185ad a7ffeb foam',
  'eb7b64 61e0d0 coral',
  '9a7569 75fff7 magnet',
  '288e89 f5e9b6 lotus',
  'a74a74 ffa19a rose',
  '74b5d4 e3fdff ice',
  'a24f84 ffdd8b cap',
  '6753ad 7de0ab vine',
  '337baf fde1ab wave',
  '778da0 cbf2ff chrome',
  'bf6e23 fce05e sun',
  'ae4831 ffa25d dust',
  '432f42 ff7538 lava',
  '805659 eeb688 storm',
  'a46d46 ffc167 orbit',
  '67a4cc a8fffb orbit',
  '375dbe 70e6ff wave',
  '5b6299 90cbec flame',
  '986fd2 ffd1c6 dream',
];
type Sample = ReturnType<typeof sculpt>;
const shared = new Map<string, Sample>();
function sculpt(e: Entry, fine: boolean) {
  const root = new T.Group(),
    i = e.index,
    p = Math.floor(i / 3),
    f = e.family,
    n = e.name;
  const [base, highlight, motif] = worlds[p].split(' '),
    c = blend(parseInt(base, 16), milk, (i % 3) * 0.104),
    a = parseInt(highlight, 16),
    dark = blend(c, ink, 0.51);
  const air = f === 11,
    person = f === 12,
    jelly = /水母|泡灵|伞灵|幽灵|孢浮/.test(n),
    whale = /鲸|鲲|鱼|游兽/.test(n),
    ray = /鳐/.test(n),
    snail = /螺|蜗/.test(n),
    shell = /甲|犰狳|蟹|竹节|蜗|螺/.test(n),
    butterfly = /蝶|蜂/.test(n),
    avian = /鸟|雀|羽灵/.test(n);
  const fur = /兔|狐|狸|鼠|鼹|绵|绒|鹿|獭|麒麟|猬|兽/.test(n),
    rock = /石|汞|火山|冰|磁|铬/.test(n);
  const hue = motif === 'lava' || motif === 'ice' || motif === 'flame' || motif === 'dream' ? a : 0;
  const tall = person ? 0.84 : air ? 0.52 : shell ? 0.368 : 0.595,
    radius = 0.239 + 0.013 * ((p * 5 + f) % 5);
  const body = carve(
    root,
    person ? 'weave' : rock ? 'mineral' : fur ? 'pelt' : 'wet',
    (o) => {
      if (person) {
        const hem = 0.236 + (i % 4) * 0.027;
        o.stem(
          (x, y, z, u, v) => (v < 0.12 || v > 0.87 ? a : blend(c, dark, 0.13 + 0.12 * sin(u * 44))),
          [
            [0, 0.155, 0, hem],
            [0, 0.231, 0, hem * 0.95],
            [0, 0.48, 0, 0.186],
            [0, 0.591, 0, 0.239],
            [0, 0.71, 0, 0.115],
          ],
          0.88,
          26,
        );
        o.bulb(a, 0, 0.593, 0, 0.268, 0.065, 0.227);
        o.bulb(dark, 0, 0.549, 0.205, 0.063, 0.076, 0.036);
        o.bulb(a, 0, 0.555, 0.233, 0.041, 0.044, 0.021);
        for (const s of sides) o.bulb(dark, s * 0.117, 0.102, 0.058, 0.094, 0.103, 0.134);
        // Each home has a distinct hem, ornaments, and an occupational silhouette.
        const bands = 1 + (p % 3);
        for (let j = 0; j < bands; j++)
          o.bulb(j % 2 ? dark : a, 0, 0.178 + j * 0.035, 0, hem * (1.017 - j * 0.013), 0.016, hem * 0.91);
        if (/潜客|骑士|守望|铬壳/.test(n))
          for (const d of sides) o.bulb(dark, 0.217 * d, 0.535, 0, 0.105, 0.093, 0.156);
        if (/歌|吟|笛|乐/.test(n))
          for (let j = -2; j <= 2; j++)
            o.bulb(milk, j * 0.044, 0.386 + 0.009 * j * j, 0.19, 0.012, 0.046 + 0.009 * j, 0.024);
        if (/旅|行者|学者|访客/.test(n)) {
          o.bulb(dark, 0, 0.396, -0.197, 0.197, 0.184, 0.106);
          o.stem(dark, [
            [-0.167, 0.584, 0.15, 0.022],
            [0, 0.427, 0.201, 0.022],
            [0.171, 0.277, 0.172, 0.022],
          ]);
          o.bulb(a, 0.161, 0.263, 0.153, 0.106, 0.087, 0.09);
        }
      } else if (whale || ray) {
        o.body(
          (x, y, z) => blend(c, milk, (0.45 - y) * 10),
          [
            [-0.65, 0.535, 0.018, 0.024],
            [-0.294, 0.514, 0.168, 0.119],
            [0.021, 0.492, ray ? 0.334 : 0.256, 0.214],
            [0.274, 0.513, 0.226, 0.211],
            [0.448, 0.506, 0.035, 0.022],
          ],
        );
        for (let j = 0; j < 6; j++)
          for (const s of sides)
            o.bulb(a, s * 0.213, 0.529 + 0.028 * sin(j), 0.191 - 0.063 * j, 0.019, 0.019, 0.016, 0, 0, 0, 7);
      } else if (!jelly) {
        o.bulb(
          (x, y, z) => blend(c, dark, 0.15 + 0.12 * cos(19 * y + z * 7)),
          0,
          shell ? 0.306 : 0.358,
          shell ? -0.079 : -0.071,
          shell ? 0.326 : 0.251,
          shell ? 0.213 : 0.274,
          shell ? 0.409 : 0.261,
          0,
          0,
          0,
          22,
        );
        o.bulb(blend(a, milk, 0.54), 0, 0.313, 0.095, 0.191, 0.209, 0.123);
        if (/狐|狸|鼠|獭|麒麟|蜥|长足|跑鸟|鹿|刺猬/.test(n)) {
          o.stem(
            c,
            [
              [0, 0.262, -0.171, 0.071],
              [0.131, 0.309, -0.352, 0.111],
              [0.203, 0.462, -0.464, 0.093],
              [0.194, 0.582, -0.485, 0.032],
            ],
            0.89,
            13,
          );
          o.bulb(a, 0.194, 0.569, -0.485, 0.063, 0.083, 0.062);
        }
        if (/长足|跑鸟|鹿|麒麟/.test(n))
          for (const d of sides) {
            o.stem(c, [
              [d * 0.114, 0.39, -0.139, 0.081],
              [d * 0.191, 0.194, -0.202, 0.056],
              [d * 0.203, 0.05, -0.228, 0.041],
            ]);
            o.bulb(dark, d * 0.201, 0.039, -0.213, 0.059, 0.041, 0.073);
          }
        if (/蜥|竹节/.test(n))
          for (let j = 0; j < 5; j++)
            o.bulb(
              j % 2 ? a : dark,
              0,
              0.307,
              -0.312 - j * 0.064,
              0.15 - 0.023 * j,
              0.128 - 0.018 * j,
              0.116,
            );
        if (/绵|绒|团子|霜/.test(n))
          for (let j = 0; j < 13; j++)
            o.bulb(
              blend(c, milk, 0.46),
              0.211 * sin(j * 2.4),
              0.351 + 0.116 * cos(j * 2.1),
              0.176 * cos(j * 2.4),
              0.086,
              0.074,
              0.069,
              0,
              0,
              0,
              8,
            );
        if (snail) {
          o.bulb(a, 0, 0.523, -0.193, 0.278, 0.298, 0.277);
          for (const s of sides)
            for (let j = 0; j < 23; j++) {
              const r = 0.01 * j;
              o.bulb(
                dark,
                s * (0.284 - r * r * 1.93),
                0.521 + r * sin(0.48 * j),
                -0.193 + r * cos(0.48 * j),
                0.029,
                0.039,
                0.034,
                0,
                0,
                0,
                7,
              );
            }
        } else if (shell || /刺猬/.test(n))
          for (let j = 0; j < 14; j++) {
            const z = -0.35 + 0.024 * j;
            o.bulb(j % 2 ? a : dark, 0, 0.39 + 0.03 * sin(j * 0.4), z, 0.254, 0.168, 0.067, 0, 0, -0.46, 9);
          }
      }
    },
    fine,
    hue,
  );
  const head = carve(
    body,
    rock ? 'mineral' : fur ? 'pelt' : 'wet',
    (o) => {
      // Keep the eyelids on a continuous facial surface, even on diving and turning poses.
      if (whale || ray) {
        o.bulb(
          (x, y) => blend(c, milk, Math.max(0, 0.12 - y * 4)),
          0,
          0,
          0.018,
          0.216,
          0.168,
          0.208,
          0,
          0,
          0,
          32,
        );
      } else
        o.bulb(
          (x, y, z) => {
            const cheek = Math.exp(-((Math.abs(x) - 0.134) ** 2 + (y + 0.047) ** 2) * 760);
            const mask = z > 0 ? Math.max(0, 1 - ((Math.abs(x) - 0.104) ** 2 + (y - 0.021) ** 2) * 98) : 0;
            return blend(
              blend(blend(c, milk, 0.21 - y * 2.1), fur ? milk : dark, mask * (fur ? 0.68 : 0.18)),
              0xf7a091,
              z > 0.09 ? 0.54 * cheek : 0,
            );
          },
          0,
          0,
          0,
          radius,
          jelly ? 0.249 : 0.23,
          0.223,
          0,
          0,
          0,
          40,
        );
      for (const s of sides) {
        if (fine) {
          const aquatic = whale || ray;
          const zAt = (x: number, y: number) =>
            (aquatic ? 0.018 : 0) +
            (aquatic ? 0.208 : 0.223) *
              Math.sqrt(
                Math.max(
                  0.02,
                  1 -
                    (x / (aquatic ? 0.216 : radius)) ** 2 -
                    (y / (aquatic ? 0.168 : jelly ? 0.249 : 0.23)) ** 2,
                ),
              );
          if (!/飞眼|雷眼/.test(n)) {
            o.stem(blend(c, dark, 0.79), [
              [s * 0.071, 0.086, zAt(0.071, 0.086) - 0.003, 0.003],
              [s * 0.105, 0.101, zAt(0.105, 0.101), 0.009],
              [s * 0.144, 0.088, zAt(0.144, 0.088) - 0.003, 0.002],
            ]);
          }
          for (let j = 0; j < 3; j++) {
            const x = 0.134 + 0.017 * j,
              y = -0.043 - 0.009 * (j % 2);
            o.bulb(blend(milk, a, 0.32), x * s, y, zAt(x, y) - 0.002, 0.008, 0.007, 0.007, 0, 0, 0, 7);
          }
        }
        if (/兔|双耳|狸|飞狐|绵|鼠|麒麟/.test(n)) {
          const high = /兔|双耳/.test(n) ? 0.196 : 0.115;
          o.bulb(c, s * 0.169, 0.206, 0, 0.064, high, 0.064, -s * 0.37);
          o.bulb(a, s * 0.169, 0.212, 0.041, 0.044, high * 0.77, 0.032, -s * 0.37);
        }
        if (/鹿|角|麒麟|珊瑚/.test(n)) {
          o.stem(a, [
            [s * 0.121, 0.12, 0.003, 0.038],
            [s * 0.218, 0.258, 0, 0.023],
            [s * 0.258, 0.389, -0.015, 0.003],
          ]);
          o.stem(a, [
            [s * 0.203, 0.239, 0, 0.02],
            [s * 0.291, 0.292, 0.005, 0.005],
          ]);
        }
        if (shell || butterfly)
          o.stem(a, [
            [s * 0.081, 0.136, 0.047, 0.02],
            [s * 0.124, 0.254, 0.063, 0.013],
            [s * 0.201, 0.31, 0.087, 0.021],
          ]);
        o.bulb(0xf39a91, s * 0.148, -0.05, 0.161, 0.042, 0.016, 0.023);
        if (fur && !air) o.bulb(milk, s * 0.044, -0.055, 0.196, 0.058, 0.043, 0.051);
      }
      if (avian)
        o.stem(
          a,
          [
            [0, -0.03, 0.179, 0.064],
            [0, -0.04, 0.265, 0.044],
            [0, -0.072, 0.34, 0],
          ],
          0.66,
        );
      else if (fur) o.bulb(dark, 0, -0.03, 0.232, 0.032, 0.018, 0.019);
      else
        o.stem(dark, [
          [-0.051, -0.051, 0.218, 0.003],
          [0, -0.068, 0.211, 0.007],
          [0.051, -0.051, 0.218, 0.003],
        ]);
    },
    fine,
  );
  head.position.set(0, tall, person ? 0 : whale || ray ? 0.206 : shell ? 0.247 : jelly ? 0 : 0.117);
  const eyes = carve(
    head,
    'wet',
    (o) => {
      if (/飞眼|雷眼/.test(n)) o.eye(1, 0, 0.022, 0.209, 0.084, dark);
      else for (const s of sides) o.eye(s, 0.102, 0.016, 0.192, 0.044 + (p % 3) * 0.005, dark);
      if (/多眼/.test(n)) for (const s of sides) o.eye(s, 0.178, 0.094, 0.126, 0.039, a);
    },
    fine,
  );
  const crown = carve(
    head,
    rock ? 'mineral' : 'chitin',
    (o) => {
      const r = person ? 0.297 : air ? 0.142 : 0.17,
        m = 5 + ((p + f) % 6);
      if (/风车/.test(n)) {
        o.stem(dark, [
          [0, 0.162, 0, 0.023],
          [0, 0.321, 0, 0.019],
        ]);
        for (let j = 0; j < 4; j++)
          o.bulb(
            j % 2 ? a : milk,
            0.126 * sin((j * pi) / 2),
            0.326 + 0.126 * cos((j * pi) / 2),
            0,
            0.047,
            0.109,
            0.021,
            (-j * pi) / 2 + 0.32,
          );
      } else if (/竹|笋/.test(n)) {
        for (let j = 0; j < 5; j++)
          o.bulb(
            j % 2 ? c : a,
            0,
            0.182 + 0.046 * j,
            0,
            0.278 - 0.05 * j,
            0.052,
            0.271 - 0.05 * j,
            0,
            0,
            0,
            10,
          );
      } else if (/雪灯|冥灯|火尘|熔核|星孢|电|镜|雷眼|钟角|汞滴/.test(n)) {
        o.stem(dark, [
          [0, 0.191, 0, 0.022],
          [0, 0.298, 0, 0.016],
          [0.054, 0.368, 0, 0.019],
        ]);
        o.bulb(a, 0.069, 0.371, 0.014, 0.068, 0.077, 0.068, 0, 0, 0, 9);
        o.bulb(milk, 0.087, 0.399, 0.072, 0.017);
      } else if (/帽|菇|伞|笠/.test(n) || motif === 'cap' || jelly) {
        o.bulb(a, 0, 0.163, 0, 0.367, 0.067, 0.367);
        o.bulb(dark, 0, 0.206, 0, 0.31, 0.158, 0.31);
        for (let j = 0; j < m; j++)
          o.bulb(milk, 0.247 * sin((tau * j) / m), 0.296, 0.247 * cos((tau * j) / m), 0.028);
      } else if (/orbit|sun|magnet|chrome|storm|dream/.test(motif)) {
        o.sheet(
          (x, y, z, u) => (sin(24 * u) > 0.8 ? milk : a),
          (u, v) => [
            (r + 0.094 + 0.016 * cos(tau * v)) * cos(tau * u),
            0.155 + 0.094 * cos(tau * u) + 0.016 * sin(tau * v),
            (r + 0.094 + 0.016 * cos(tau * v)) * sin(tau * u),
          ],
          44,
          7,
        );
        for (let j = 0; j < 3; j++)
          o.bulb(
            a,
            (r + 0.09) * sin(j * 2),
            0.156 + 0.094 * sin(j * 2),
            (r + 0.09) * cos(j * 2),
            0.035 - j * 0.005,
          );
      } else {
        const petals = /blossom|lotus|leaf|rose|vine|fan|grain|bamboo/.test(motif);
        for (let j = 0; j < m; j++) {
          const angle = (tau * j) / m,
            x = sin(angle),
            z = cos(angle);
          if (petals)
            o.bulb(
              j % 2 ? a : blend(a, c, 0.41),
              x * r * 0.56,
              0.193,
              z * r * 0.56,
              0.054,
              0.053,
              r * 0.65,
              0,
              angle,
              -0.21,
              10,
            );
          else
            o.stem(
              j % 2 ? a : milk,
              [
                [x * r * 0.286, 0.128, z * r * 0.286, 0.038],
                [x * r * 0.497, 0.194, z * r * 0.497, 0.048],
                [x * r * 0.682, 0.252 + 0.087 * cos(j * 3.1), z * r * 0.682, 0.005],
              ],
              0.77,
              6,
            );
        }
        o.bulb(a, 0, 0.229, 0, 0.061, 0.065, 0.067);
      }
    },
    fine,
    hue,
  );
  const arms = sides.map((s) => {
    const limb = carve(
      body,
      air ? 'plume' : person ? 'weave' : 'pelt',
      (o) => {
        if (/蟹/.test(n)) {
          o.stem(c, [
            [0, 0, 0, 0.054],
            [s * 0.194, 0, 0.021, 0.05],
            [s * 0.276, 0.083, 0.161, 0.054],
          ]);
          for (const t of sides)
            o.bulb(a, 0.286 * s, 0.104 + 0.027 * t, 0.22, 0.079, 0.046, 0.12, 0, 0, -0.4 * t);
        } else if (jelly) {
          for (let j = -2; j <= 2; j++)
            o.stem(j % 2 ? a : c, [
              [s * 0.029, 0.057, j * 0.074, 0.029],
              [s * 0.082, -0.103, j * 0.091, 0.021],
              [s * 0.034, -0.304, j * 0.08, 0.016],
              [s * 0.083, -0.38 + 0.026 * j, j * 0.114, 0.007],
            ]);
        } else if (air || avian) {
          if (avian)
            for (let j = 0; j < 6; j++)
              o.bulb(
                blend(c, a, j / 6),
                s * 0.227,
                0,
                0.15 - 0.055 * j,
                0.291 - j * 0.021,
                0.034,
                0.049,
                0,
                s * 0.13 * j,
                0,
                10,
              );
          else if (butterfly) {
            for (const d of sides) {
              o.bulb(d > 0 ? a : c, s * 0.222, 0, d * 0.145, 0.279, 0.031, 0.164, 0, -s * d * 0.46);
              o.bulb(dark, s * 0.309, 0.028, d * 0.177, 0.083, 0.012, 0.061);
              o.bulb(milk, s * 0.309, 0.038, d * 0.177, 0.044, 0.011, 0.034);
            }
          } else
            o.sheet(
              (x, y, z, u, v) => blend(a, dark, u ** 3 + 0.125 * sin(22 * v)),
              (u, v) => [s * 0.512 * u, 0.087 * sin(pi * u), 0.168 - 0.22 * u - 0.386 * v * (1 - u * 0.94)],
            );
        } else {
          o.stem(c, [
            [0, 0, 0, 0.065],
            [s * 0.082, -0.117, 0, 0.072],
            [s * 0.11, -0.206, 0.058, 0.05],
          ]);
          o.bulb(a, s * 0.108, -0.213, 0.059, 0.064, 0.074, 0.062);
          if (person && s > 0) {
            const length = 0.22 + (p % 5) * 0.055;
            o.stem(dark, [
              [0.122, -0.334, 0.08, 0.018],
              [0.122, length, 0.08, 0.019],
            ]);
            o.bulb(a, 0.122, length, 0.08, 0.066, 0.08, 0.06, 0, 0, 0, 7);
            if (/笛|歌|吟/.test(n)) for (let j = 0; j < 4; j++) o.bulb(milk, 0.122, 0.041 * j, 0.099, 0.011);
          }
        }
      },
      fine,
      hue,
    );
    limb.position.set((jelly ? 0.061 : ray ? 0.192 : 0.179) * s, person ? 0.559 : air ? 0.491 : 0.414, 0);
    return limb;
  });
  const feet = sides.map((s) => {
    const m = carve(
      body,
      'pelt',
      (o) => {
        if (whale || ray) o.bulb(a, s * 0.083, 0, -0.022, 0.181, 0.031, 0.089, 0, s * 0.43);
        else if (air) o.bulb(a, s * 0.068, 0, -0.069, 0.073, 0.06, 0.143);
        else
          for (let j = 0; j < (shell ? 3 : 1); j++)
            o.bulb(dark, s * (shell ? 0.197 : 0.133), 0, shell ? 0.18 * (j - 1) : 0, 0.075, 0.11, 0.108);
      },
      fine,
    );
    m.position.set(0, air ? 0.492 : 0.109, air ? -0.504 : 0.029);
    m.visible = !person && !jelly && (!air || whale || ray);
    return m;
  });
  const parts: T.Object3D[] = [];
  root.traverse((o) => parts.push(o));
  const rate = 1.18 + i * 0.015,
    phase = i * 2.4;
  return {
    root,
    parts,
    users: 0,
    animate(t: number, moving: boolean, greet: boolean) {
      const b = t * (moving ? 6.3 : 1.64) + phase,
        k = sin(b),
        pulse = sin(rate * t + phase);
      body.position.y =
        (air ? 0.238 + 0.139 * pulse : moving ? 0.054 * Math.abs(k) : 0) + (greet ? 0.199 * Math.abs(k) : 0);
      body.rotation.z = (greet ? 0.171 : 0.034) * k;
      body.scale.y = 1 + (jelly ? 0.145 : 0.026) * pulse;
      head.rotation.y = 0.23 * sin(rate * t * 0.66 + phase);
      head.rotation.z = 0.075 * pulse;
      eyes.scale.y = Math.max(0.082, Math.min(1, Math.abs(((t + phase) % 3.65) - 0.13) * 10));
      eyes.position.y = 0.016 * (1 - eyes.scale.y);
      crown.rotation.y = /orbit|magnet|chrome|storm|dream/.test(motif) ? t * rate * 0.64 : 0.112 * pulse;
      crown.position.y = 0.015 * pulse;
      if (/风车/.test(n)) {
        crown.rotation.z = 0.19 * k;
        crown.rotation.y = t * rate;
      } else if (/花|樱|瓣|扇|莲|藤|叶/.test(n)) crown.scale.setScalar(1 + 0.128 * pulse);
      else if (/灯|晶|镜|火|熔|雷|星/.test(n)) crown.material.emissiveIntensity = 0.24 + 0.212 * pulse;
      if (/飞鼠|飞狐|双尾|鲲|鲸/.test(n)) body.rotation.x = 0.22 * pulse;
      if (/跳|兔|鼹/.test(n) && moving) body.position.y += 0.11 * Math.max(0, k);
      if (/甲|石|壳/.test(n)) head.position.y = tall - 0.036 * Math.max(0, pulse);
      if (/舞者|歌者|风车/.test(n)) body.rotation.y = 0.41 * sin(t * rate);
      if (/伞灵|孢浮|水母/.test(n)) crown.scale.x = crown.scale.z = 1 - 0.12 * pulse;
      arms.forEach((m, j) => {
        m.rotation.z =
          sides[j] *
          (greet && !air
            ? 1.89 + 0.26 * k
            : air
              ? (jelly ? 0.13 : butterfly ? 0.91 : 0.48) * sin(rate * t * 3.22)
              : 0.126 * k);
        m.rotation.x = person ? 0.185 * k : 0;
      });
      feet.forEach((m, j) => {
        m.position.z = air ? -0.504 : 0.029 + (moving ? 0.082 * sides[j] * k : 0);
        m.rotation.x = air ? 0.411 * k : 0;
      });
    },
  };
}
export function resident(e: Entry) {
  const root = new T.Group();
  let level = 0,
    stamp = '',
    active: Sample | undefined,
    copy: T.Object3D[] = [];
  function drop() {
    if (!active) return;
    if (--active.users === 0) {
      shared.delete(stamp);
      for (const p of active.parts)
        if (p instanceof T.Mesh) {
          p.geometry.dispose();
          p.material.dispose();
        }
    }
    active = undefined;
    root.clear();
    copy = [];
  }
  root.userData.releaseResident = drop;
  root.userData.animate = (t: number, moving = true, greet = false, distance = 0) => {
    level = detailLevel(distance, level);
    const fine = level < 2,
      key = e.id + '/' + fine;
    if (stamp !== key || !active) {
      drop();
      stamp = key;
      active = shared.get(key) ?? sculpt(e, fine);
      shared.set(key, active);
      active.users++;
      const instance = active.root.clone();
      root.add(instance);
      instance.traverse((o) => copy.push(o));
    }
    if (level === 3) t = Math.floor(t * 6) / 6;
    active.animate(t, moving, greet);
    for (let i = 1; i < copy.length; i++) {
      const m = copy[i],
        p = active.parts[i];
      m.position.copy(p.position);
      m.quaternion.copy(p.quaternion);
      m.scale.copy(p.scale);
    }
  };
  root.userData.animate(0, false);
  return root;
}
