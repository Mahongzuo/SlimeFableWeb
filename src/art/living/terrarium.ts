import type * as T from 'three';
import type { Node } from '../../home/islands/glass/holiday/fauna/studio';
import { carve, blend, ink, milk, pi, cos, sin, sides, tau } from './studio';
const colors: Record<string, number[]> = {
  'komodo-dragon': [0x6d7263, 0xa89a72],
  'bearded-dragon': [0xc48347, 0xf9c86f],
  'leopard-gecko': [0xfcbd45, 0x513344],
  'gila-monster': [0x342735, 0xfa9453],
  'tokay-gecko': [0x618ea0, 0xe06a31],
  'american-bullfrog': [0x537942, 0xb1bb51],
  axolotl: [0xf4c5bd, 0xcf5073],
  'galapagos-giant-tortoise': [0x675546, 0xa88659],
  'king-cobra': [0x695032, 0xdfb862],
  rattlesnake: [0x704634, 0xc49a6a],
  'corn-snake': [0xb63719, 0xffa038],
  'reticulated-python': [0x352936, 0xc49550],
  'emperor-scorpion': [0x263047, 0x415362],
  'mexican-red-knee-tarantula': [0x372732, 0xda6132],
  'giant-centipede': [0x58212a, 0xed8741],
  'giant-isopod': [0x896968, 0xcc9f8a],
};
export const terrariumIds = new Set(Object.keys(colors));
export function terrarium(root: T.Group, id: string, fine: boolean) {
  const [c, a] = colors[id];
  if (/snake|python|cobra/.test(id)) return coils(root, id, c, a, fine);
  if (/scorpion|tarantula|centipede|isopod/.test(id)) return manyFeet(root, id, c, a, fine);
  const tort = id.includes('tortoise'),
    frog = id.includes('frog'),
    pink = id === 'axolotl',
    beard = id === 'bearded-dragon',
    gecko = id.includes('gecko'),
    big = id === 'komodo-dragon';
  const w = tort ? 0.31 : frog ? 0.231 : beard ? 0.191 : 0.129,
    h = tort ? 0.257 : frog ? 0.161 : 0.104,
    y0 = tort ? 0.206 : frog ? 0.16 : 0.126;
  const paint = (x: number, y: number, z: number) => {
    const flecks = sin(x * 51 + sin(z * 19)) * cos(z * 58 - y * 31);
    return y < -0.053
      ? blend(milk, c, 0.31)
      : blend(
          c,
          a,
          gecko
            ? flecks > 0.56
              ? 0.96
              : 0
            : id === 'gila-monster'
              ? 0.45 + 0.74 * sin(33 * z + sin(x * 37 + y * 22))
              : frog
                ? 0.35 + flecks * 0.64
                : 0.16 + 0.22 * flecks,
        );
  };
  const body = carve(
    root,
    pink || frog ? 'wet' : 'scales',
    (f) => {
      f.body(
        paint,
        [
          [-0.39, 0, 0.001, 0.001],
          [-0.312, 0, w * 0.74, h * 0.81],
          [-0.14, 0, w, h],
          [0.071, 0, w * 0.94, h * 0.92],
          [0.193, 0.023, w * 0.69, h * 0.73],
          [0.31, 0.056, w * 0.59, h * 0.69],
          [0.378, 0.068, 0.002, 0.003],
        ],
        52,
      );
      if (tort) {
        f.bulb(
          (x, y, z, u, v) => blend(c, a, 0.18 + 0.47 * Math.pow(cos(11 * pi * v), 10)),
          0,
          0.048,
          -0.058,
          0.348,
          0.276,
          0.396,
          0,
          0,
          0,
          44,
        );
        for (let j = -2; j <= 2; j++)
          for (const d of [-1, 0, 1]) {
            const z = j * 0.131 - 0.05,
              x = d * 0.159;
            f.bulb(
              blend(c, a, 0.34 + 0.13 * cos(j * 8)),
              x,
              0.038 + 0.272 * Math.sqrt(1 - (x / 0.35) ** 2 - ((z + 0.058) / 0.398) ** 2),
              z,
              0.11,
              0.031,
              0.096,
              -d * 0.45,
              0,
              j * 0.39,
              12,
            );
          }
      }
      if (beard)
        for (const s of sides)
          for (let j = 0; j < 15; j++) {
            const z = -0.27 + j * 0.03,
              x = w * (0.98 - 0.22 * ((z + 0.08) / 0.25) ** 2);
            f.stem(
              a,
              [
                [s * (x - 0.046), 0.005, z, 0.024],
                [s * (x + 0.026), 0.016, z - 0.032, 0.001],
              ],
              1,
              6,
            );
          }
    },
    fine,
  );
  body.position.y = y0;
  const head = carve(
    body,
    'wet',
    (f) => {
      const w = tort ? 0.096 : frog || pink ? 0.186 : beard ? 0.173 : gecko ? 0.134 : 0.11;
      f.body(
        paint,
        [
          [-0.121, 0, 0.023, 0.021],
          [-0.074, 0.007, w * 0.79, 0.079],
          [0.012, 0, w, 0.101],
          [0.083, -0.006, w * 0.91, 0.086],
          [0.16, -0.012, w * 0.72, 0.052],
          [0.197, -0.019, w * 0.48, 0.03],
          [0.21, -0.019, 0.002, 0.001],
        ],
        44,
      );
      for (const s of sides) {
        const x = w * (frog ? 0.68 : 0.88),
          y = frog ? 0.071 : 0.036,
          z = 0.074;
        f.bulb(c, x * s, y, z, 0.053, 0.054, 0.058);
        if (pink) f.eye(s, x + 0.019, y, 0.11, 0.021);
        else {
          f.bulb(ink, s * (x + 0.022), y + 0.004, z + 0.018, 0.045, 0.046, 0.045);
          f.bulb(gecko ? 0xfad350 : 0xbc8838, s * (x + 0.029), y + 0.006, z + 0.023, 0.043, 0.043, 0.041);
          f.bulb(
            ink,
            s * (x + 0.053),
            y + 0.007,
            z + 0.051,
            0.013,
            gecko ? 0.033 : frog ? 0.015 : 0.023,
            frog ? 0.035 : 0.024,
            0,
            -s * 0.59,
          );
          f.bulb(milk, s * (x + 0.051), y + 0.025, z + 0.054, 0.007);
        }
        f.bulb(ink, s * w * 0.38, 0.013, 0.18, 0.007, 0.004, 0.009);
        f.stem(ink, [
          [s * w * 0.95, -0.025, 0.048, 0.002],
          [s * w * 0.79, -0.033, 0.132, 0.004],
          [s * w * 0.51, -0.032, 0.19, 0.003],
          [0, -0.027, 0.21, 0.001],
        ]);
        if (pink)
          for (let j = 0; j < 3; j++) {
            const b = 0.21 + j * 0.048,
              top = 0.193 - j * 0.068;
            f.stem(a, [
              [s * 0.098, 0, -0.041, 0.032],
              [s * (b - 0.063), 0.044, -0.082, 0.021],
              [s * b, top, -0.11, 0.008],
            ]);
            for (let k = 0; k < 9; k++) {
              const u = k / 9,
                xx = s * (b - 0.067 + u * 0.067),
                yy = 0.04 + u * (top - 0.04);
              f.stem(
                0xf37990,
                [
                  [xx, yy, -0.099, 0.007],
                  [xx + s * 0.021, yy + 0.031, -0.127, 0.001],
                ],
                1,
                6,
              );
            }
          }
        if (beard)
          for (let j = 0; j < 9; j++)
            f.stem(a, [
              [s * w * 0.77, -0.021, 0.085 - j * 0.014, 0.02],
              [s * w * 1.1, -0.078 - j * 0.003, 0.054 - j * 0.019, 0.001],
            ]);
      }
      if (frog) f.bulb(0xe7d787, 0, -0.06, 0.032, 0.107, 0.074, 0.112);
    },
    fine,
  );
  head.position.set(0, frog ? 0.083 : 0.058, tort ? 0.355 : 0.281);
  const legs: T.Mesh[] = [];
  for (const s of sides)
    for (const k of [-1, 1]) {
      const m = carve(
        body,
        'scales',
        (f) => {
          const strong = frog && k < 0,
            reach = tort ? 0.09 : strong ? 0.154 : 0.132;
          const r = tort ? 0.077 : strong ? 0.085 : big ? 0.049 : 0.04;
          f.stem(
            c,
            [
              [0, 0, 0, r],
              [s * reach * 0.64, -y0 * 0.2, -k * 0.062, r * 1.15],
              [s * reach, -y0 * 0.36, -k * (strong ? 0.14 : 0.096), r * 0.81],
              [s * reach * 1.27, -y0 * 0.79, -0.031, r * 0.67],
              [s * reach * 1.32, -y0 + 0.017, 0.012, r * 0.57],
            ],
            1,
            14,
          );
          f.bulb(c, s * reach * 1.32, -y0 + 0.02, 0.021, r, 0.021, r * 1.23);
          for (let j = -2; j <= 2; j++) {
            const x = reach * 1.32 + 0.019 * j,
              z = (tort ? 0.092 : 0.125) - j * j * 0.009;
            f.stem(tort ? 0xdbb97e : blend(milk, c, 0.78), [
              [s * reach * 1.32, -y0 + 0.021, 0.032, 0.013],
              [s * x, -y0 + 0.012, z, 0.008],
            ]);
            if (gecko || frog) f.bulb(a, s * x, -y0 + 0.012, z, 0.013, 0.008, 0.017);
          }
        },
        fine,
      );
      m.position.set(s * w * 0.59, 0, k * 0.201);
      legs.push(m);
    }
  const tail = carve(
    body,
    'scales',
    (f) => {
      const l = tort ? 0.13 : big ? 0.781 : 0.587;
      f.stem(
        (x, y, z) => blend(c, a, 0.48 + 0.48 * cos(39 * z)),
        [
          [0, 0, 0, 0.072],
          [0.018, -0.012, -l * 0.27, 0.066],
          [0.142, -0.065, -l * 0.63, gecko ? 0.072 : 0.034],
          [0.195, -0.089, -l * 0.89, 0.022],
          [0.158, -0.068, -l, 0.001],
        ],
        pink ? 1.6 : 0.91,
        18,
      );
      if (pink)
        f.sheet(0xe88b99, (u, v) => [
          0.102 - 0.104 * cos(pi * u),
          -0.036 + (v - 0.5) * 0.292 * sin(u * pi),
          -0.562 * u,
        ]);
    },
    fine,
  );
  tail.position.z = -0.291;
  tail.visible = !frog;
  return (t: number, moving: boolean) => {
    const phase = t * (tort ? 3 : 8);
    tail.rotation.y = (moving ? 0.45 : 0.09) * sin(phase);
    body.scale.y = 1 + 0.024 * sin(t * 3);
    head.rotation.set(0.062 * sin(t * 2), 0.187 * sin(t * 1.9), 0.043 * sin(t * 1.24));
    legs.forEach((o, j) => {
      o.rotation.y = moving ? 0.38 * sin(phase + (j % 2 ? pi : 0)) : 0;
      o.position.y = moving ? 0.036 * Math.max(0, cos(phase + (j === 0 || j === 3 ? pi : 0))) : 0;
    });
  };
}
function coils(root: T.Group, id: string, c: number, a: number, fine: boolean) {
  const cobra = id === 'king-cobra',
    rattle = id === 'rattlesnake',
    r = id === 'reticulated-python' ? 0.073 : 0.052;
  const trunk = carve(
    root,
    'scales',
    (f) => {
      const path: Node[] = [];
      for (let i = 0; i <= 64; i++) {
        const v = i / 64,
          turn = v * tau * 1.55 + 0.35,
          rad = 0.406 - 0.164 * v;
        path.push([
          rad * sin(turn),
          r + 0.006 + v * v * r * 2.25,
          rad * cos(turn),
          r * Math.min(1, 0.1 + v * 6),
        ]);
      }
      path.push([-0.16, 0.151, 0.035, r], [-0.121, 0.123, 0.203, r], [0, 0.169, 0.28, r]);
      f.stem(
        (x, y, z, u, v) => blend(c, a, 0.45 + 0.83 * cos(v * 164 + Math.cos(u * 19) * 1.93)),
        path,
        0.91,
        16,
      );
      if (rattle)
        for (let j = 0; j < 6; j++)
          f.bulb(0xe2c894, 0.138 - j * 0.029, 0.061 + j * 0.01, 0.382 + j * 0.012, 0.026, 0.02, 0.022);
    },
    fine,
  );
  const head = carve(
    trunk,
    'scales',
    (f) => {
      const high = cobra ? 0.386 : 0.116;
      f.stem(c, [
        [0, -0.035, -0.018, r],
        [0.038, 0.058, 0.049, r],
        [0.026, high * 0.8, 0.004, r],
        [0, high, 0.078, r],
      ]);
      if (cobra) {
        f.bulb(
          (x, y, z) => (z > 0.046 ? blend(0xd0a367, milk, 0.21 + 0.19 * cos(146 * y)) : c),
          0,
          0.247,
          0.011,
          0.169,
          0.161,
          0.056,
          0,
          0,
          -0.12,
          36,
        );
        for (const s of sides) f.bulb(ink, 0.101 * s, 0.283, 0.051, 0.032, 0.056, 0.014, s * 0.4);
      }
      f.bulb(c, 0, high, 0.117, 0.094, 0.063, 0.139);
      f.bulb(a, 0, high - 0.032, 0.154, 0.078, 0.034, 0.101);
      for (const s of sides) {
        f.eye(s, 0.072, high + 0.02, 0.171, 0.019, 0xdda144);
        f.stem(ink, [
          [0.078 * s, high - 0.017, 0.14, 0.003],
          [0.058 * s, high - 0.017, 0.218, 0.003],
          [0, high - 0.021, 0.254, 0.002],
        ]);
        f.stem(0xb0394e, [
          [0, high - 0.022, 0.238, 0.006],
          [0, high - 0.031, 0.314, 0.004],
          [0.028 * s, high - 0.014, 0.369, 0.001],
        ]);
      }
    },
    fine,
  );
  head.position.set(0, 0.169, 0.28);
  return (t: number, moving: boolean) => {
    head.rotation.y = sin(3 * t) * 0.28;
    head.rotation.x = cos(2.1 * t) * 0.066;
    trunk.rotation.y = sin(t * 2) * (moving ? 0.21 : 0.027);
  };
}
function manyFeet(root: T.Group, id: string, c: number, a: number, fine: boolean) {
  const sc = id === 'emperor-scorpion',
    spider = id.includes('tarantula'),
    cent = id.includes('centipede'),
    pill = id === 'giant-isopod';
  const n = cent ? 15 : pill ? 7 : 4,
    w = cent ? 0.06 : pill ? 0.202 : 0.14,
    h = cent ? 0.04 : spider ? 0.168 : 0.091;
  const body = carve(
    root,
    spider ? 'pelt' : 'chitin',
    (f) => {
      if (spider) {
        f.bulb(c, 0, 0.035, -0.145, 0.147, 0.132, 0.176);
        f.bulb(c, 0, 0.011, 0.107, 0.139, 0.092, 0.136);
        for (let j = 0; j < 42; j++) {
          const phi = j * 2.4,
            x = cos(phi),
            z = sin(phi);
          f.stem(
            blend(c, a, 0.24),
            [
              [x * 0.107, 0.072, -0.145 + z * 0.12, 0.008],
              [x * 0.152, 0.138, -0.145 + z * 0.163, 0.001],
            ],
            1,
            5,
          );
        }
      } else
        for (let j = 0; j < n; j++) {
          const z = (j / (n - 1) - 0.5) * (cent ? 0.81 : 0.54),
            r = w * (0.7 + 0.3 * sin((pi * j) / (n - 1)));
          f.bulb(
            (x, y) => blend(c, a, 0.33 + 0.31 * cos(x * 32)),
            0,
            0,
            z,
            r,
            r * (pill ? 0.66 : 0.73),
            cent ? 0.051 : sc ? 0.133 : 0.094,
            0,
            0,
            0.202,
            18,
          );
        }
      for (const s of sides) {
        const z = cent ? 0.405 : spider ? 0.165 : 0.259;
        f.bulb(c, s * w * 0.26, 0, z + 0.04, w * 0.48, w * 0.431, w * 0.51);
        f.eye(s, w * 0.49, w * 0.337, z + 0.064, w * 0.115);
        if (spider) for (let j = 0; j < 3; j++) f.bulb(ink, s * (0.022 + j * 0.016), 0.077, 0.186, 0.011);
        if (cent || pill)
          f.stem(a, [
            [s * w * 0.24, 0.021, z + 0.05, 0.012],
            [s * 0.105, 0.041, z + 0.121, 0.009],
            [s * 0.147, 0.008, z + 0.187, 0.002],
          ]);
        if (sc) {
          f.stem(c, [
            [s * 0.066, 0, 0.124, 0.039],
            [s * 0.221, 0.061, 0.167, 0.044],
            [s * 0.261, 0.116, 0.292, 0.036],
          ]);
          f.bulb(a, s * 0.248, 0.12, 0.32, 0.066, 0.047, 0.089);
          for (const d of sides)
            f.stem(c, [
              [s * 0.25, 0.124, 0.325, 0.042],
              [s * (0.24 + d * 0.06), 0.132, 0.392, 0.018],
              [s * (0.22 + d * 0.017), 0.135, 0.464, 0.001],
            ]);
        }
      }
      if (sc) {
        for (let j = 0; j <= 8; j++) {
          const u = j * 0.35;
          f.bulb(
            j === 8 ? 0x92432a : c,
            0,
            0.181 * (1 - cos(u)),
            -0.27 - 0.177 * sin(u),
            0.051,
            0.058,
            0.058,
          );
        }
        f.stem(ink, [
          [0, 0.349, -0.344, 0.042],
          [0, 0.38, -0.251, 0.028],
          [0, 0.314, -0.214, 0.001],
        ]);
      }
    },
    fine,
  );
  body.position.y = h;
  const legs = sides.map((d) =>
    carve(
      body,
      'chitin',
      (f) => {
        for (let j = 0; j < n; j++) {
          const v = j / (n - 1) - 0.5,
            z = v * (cent ? 0.81 : spider ? 0.257 : 0.48),
            s = j % 2 ? -d : d;
          const k = spider ? 0.35 : cent ? 0.134 : 0.247,
            r = cent ? 0.012 : spider ? 0.029 : 0.019;
          const elbow: Node = [s * k, h * 0.58, z + v * k * 0.76, r],
            foot: Node = [s * k * 1.28, -h + 0.008, z + v * k * 1.28, 0.004];
          f.stem(
            cent ? a : c,
            [[s * w * 0.43, 0, z, r], [s * k * 0.71, h * 0.36, z + v * k * 0.4, r * 1.16], elbow],
            1,
            9,
          );
          f.bulb(spider ? a : c, elbow[0], elbow[1], elbow[2], r * 1.29);
          f.stem(cent ? a : c, [elbow, [s * k * 1.13, -h * 0.14, z + v * k, r * 0.83], foot], 1, 9);
        }
      },
      fine,
    ),
  );
  return (t: number, moving: boolean) =>
    legs.forEach((o, j) => {
      o.rotation.y = sin(t * 10) * sides[j] * (moving ? 0.133 : 0.01);
      o.position.y = moving ? 0.018 * Math.max(0, cos(t * 10) * sides[j]) : 0;
    });
}
