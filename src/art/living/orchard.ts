import type * as T from 'three';
import { carve, blend, ink, milk, pi, cos, sin, sides } from './studio';
import type { Node } from '../../home/islands/glass/holiday/fauna/studio';

const palette: Record<string, number[]> = {
  ladybug: [0xb31117, 0xfa4b24],
  wasp: [0x392015, 0xf4ae22],
  'house-fly': [0x233339, 0x759789],
  grasshopper: [0x49682a, 0xabbe49],
  'praying-mantis': [0x458236, 0x9fce63],
  ant: [0x351e22, 0x98472a],
  firefly: [0x222539, 0xff783c],
  cicada: [0x273938, 0x8f9b52],
  'stag-beetle': [0x291622, 0x97452d],
  'rhinoceros-beetle': [0x291725, 0x834836],
};
export const insectIds = new Set(Object.keys(palette));

// Long axis +Z. The thorax carries both tripod pivots, a rolling head and the wing hinges.
export function insect(root: T.Group, id: string, fine: boolean) {
  const [base, accent] = palette[id],
    wasp = id === 'wasp',
    fly = id === 'house-fly',
    ant = id === 'ant',
    fire = id === 'firefly',
    mantis = id === 'praying-mantis',
    hopper = id === 'grasshopper',
    cicada = id === 'cicada',
    stag = id === 'stag-beetle',
    rhino = id === 'rhinoceros-beetle',
    lady = id === 'ladybug';
  const airborne = wasp || fly || cicada || fire;
  const beetle = stag || rhino || lady || fire,
    emerald = mantis || hopper,
    leg = emerald ? base : wasp ? 0xa85919 : 0x372026;
  const width = lady
      ? 0.259
      : mantis
        ? 0.064
        : ant
          ? 0.086
          : hopper
            ? 0.103
            : fire
              ? 0.112
              : cicada
                ? 0.138
                : 0.142,
    height = lady ? 0.209 : mantis ? 0.077 : ant ? 0.086 : 0.135;
  const headZ = mantis ? 0.346 : lady ? 0.18 : ant ? 0.212 : 0.207,
    neckY = mantis ? 0.206 : hopper ? 0.097 : 0.046;
  const body = carve(
    root,
    'chitin',
    (f) => {
      f.body(
        (x, y, z) => {
          if (cicada || wasp) {
            const saddle = Math.abs(x) + y * 0.34 + 0.013 * sin(42 * z);
            const collar = z > 0.088 && z < 0.11 && y > 0.012;
            return blend(
              base,
              accent,
              collar || Math.abs(saddle - 0.082) < 0.009 ? 0.92 : 0.14 + 0.12 * cos(74 * z + 16 * y),
            );
          }
          return blend(base, accent, y > 0.04 && cos(x * 38) > 0.1 ? 0.42 : 0.09);
        },
        [
          [-0.129, 0, 0.021, 0.019],
          [-0.059, 0, width * 0.78, height * 0.64],
          [0.065, 0.026, width * 0.95, height * 0.86],
          [headZ * 0.77, neckY * 0.79, mantis ? 0.043 : width * 0.68, mantis ? 0.043 : height * 0.6],
          [headZ, neckY, 0.039, 0.047],
        ],
      );
      if (ant || wasp) f.bulb(base, 0, 0, -0.099, 0.048, 0.052, 0.069);
      for (const s of sides) {
        if (wasp || cicada || fly || emerald)
          f.stem(emerald ? 0xffefac : accent, [
            [s * width * 0.37, 0.091, -0.029, 0.006],
            [s * width * 0.57, 0.117, 0.052, 0.014],
            [s * width * 0.51, 0.093, 0.116, 0.004],
          ]);
        if (fly || cicada)
          for (let j = 0; j < 8; j++)
            f.stem(
              base,
              [
                [s * 0.077, 0.099, 0.027 + 0.01 * j, 0.0027],
                [s * 0.117, 0.142, 0.022 + 0.01 * j, 0.0005],
              ],
              1,
              4,
            );
      }
    },
    fine,
  );
  body.position.y = mantis ? 0.195 : hopper ? 0.185 : 0.163;
  const belly = carve(
    body,
    'chitin',
    (f) => {
      const w = width,
        h = height * 0.89,
        end = emerald ? -0.544 : lady ? -0.366 : -0.406;
      f.body(
        (x, y, z, u, v) => {
          if (wasp) return sin(34 * z + 2 * y + sin(6 * u * pi) * 0.58) > 0.09 ? accent : ink;
          if (fire && z < -0.263) return 0xd8fc67;
          if (lady) {
            if (Math.abs(x) < 0.009 && y > 0.04) return 0x3d1c1c;
            for (const [cx, cz, r] of [
              [0.11, -0.23, 0.047],
              [0.176, -0.128, 0.046],
              [0.096, -0.028, 0.045],
              [0, -0.104, 0.04],
            ])
              if (y > 0.045 && (Math.abs(x) - cx) ** 2 + (z - cz) ** 2 < r * r) return ink;
          }
          if (y < 0) return blend(base, ink, 0.25 + 0.21 * sin(v * 40));
          return blend(
            base,
            accent,
            lady
              ? 0.87
              : fire
                ? 0.09
                : ant
                  ? 0.13
                  : beetle
                    ? 0.39 + 0.12 * cos(76 * x)
                    : 0.33 + 0.19 * sin(v * 38),
          );
        },
        [
          [end, 0.009, 0.002, 0.003],
          [end * 0.89, 0, w * 0.59, h * 0.57],
          [end * 0.64, 0.003, w * 0.91, h * 0.91],
          [end * 0.44, 0.014, w, h],
          [-0.061, 0.012, w * 0.86, h * 0.85],
          [0.006, 0.009, w * (ant || wasp ? 0.18 : 0.65), h * (wasp || ant ? 0.19 : 0.66)],
          [lady ? 0.118 : 0.065, 0.018, 0.012, 0.013],
        ],
        lady ? 72 : 44,
      );
      if (beetle && !lady)
        f.stem(ink, [
          [0, 0.037, -0.383, 0.003],
          [0, h * 0.96, -0.257, 0.005],
          [0, h + 0.013, -0.164, 0.005],
          [0, h * 0.82, -0.046, 0.004],
        ]);
      if (wasp)
        f.stem(ink, [
          [0, 0.001, -0.371, 0.024],
          [0, -0.014, -0.445, 0.003],
        ]);
    },
    fine,
  );
  belly.position.z = wasp || ant ? -0.119 : lady ? 0.013 : -0.038;
  const head = carve(
    body,
    'chitin',
    (f) => {
      const w = cicada ? 0.148 : mantis ? 0.115 : hopper ? 0.091 : lady ? 0.111 : 0.112;
      const face = wasp ? accent : emerald ? 0x91c446 : fire ? 0xce4424 : base;
      f.body(
        (x, y, z) => {
          if (cicada)
            return blend(
              base,
              accent,
              0.21 + 0.19 * cos(66 * x + 8 * z) + 0.33 * Math.max(0, sin(92 * y + 15 * z)),
            );
          if (wasp && z > 0.08 && Math.abs(x) < 0.013 + 0.009 * cos(118 * y)) return base;
          return blend(base, face, z > 0.032 ? 0.92 : 0.28);
        },
        [
          [-0.101, 0, 0.009, 0.01],
          [-0.055, 0, w * 0.81, 0.07],
          [0.012, 0.002, w, 0.097],
          [0.063, -0.015, w * 0.78, 0.079],
          [0.102, -0.03, w * 0.29, 0.031],
          [0.109, -0.032, 0.002, 0.001],
        ],
        32,
      );
      for (const s of sides) {
        if (cicada) {
          // Ribbed clypeus and the three small ocelli between the compound eyes.
          if (s === 1)
            f.bulb(
              (x, y) => blend(0x695230, 0xe4bc69, 0.46 + 0.41 * cos(y * 385)),
              0,
              -0.019,
              0.091,
              0.039,
              0.052,
              0.027,
              0,
              0,
              0,
              28,
            );
          f.bulb(0x9d321b, s * 0.027, 0.084, 0.032, 0.009);
          if (s === 1) f.bulb(0xb44526, 0, 0.073, 0.049, 0.008);
        }
        const ex = w * (cicada || mantis ? 0.89 : 0.72),
          ey = fly ? 0.014 : 0.026,
          ez = fly ? 0.049 : 0.043,
          er = fly ? 0.063 : cicada ? 0.035 : mantis ? 0.047 : 0.039;
        f.bulb(
          blend(leg, base, 0.58),
          s * ex * 0.95,
          ey - 0.003,
          ez - 0.007,
          er * 1.13,
          er * 1.44,
          er * 0.92,
          0,
          s * 0.19,
          0,
          18,
        );
        const iris = fly ? 0xae3024 : mantis ? 0xbfdb75 : cicada ? 0x894326 : 0x212032;
        f.bulb(
          (x, y, z, u, v) => blend(iris, ink, 0.16 + 0.13 * cos(69 * v + sin(36 * u)) + 0.16 * cos(u * 62)),
          s * ex,
          ey,
          ez,
          er,
          er * 1.26,
          er * 0.89,
          0,
          s * 0.19,
          0,
          22,
        );
        if (mantis) f.bulb(ink, s * (ex + 0.011), ey + 0.002, ez + 0.037, 0.011);
        f.bulb(milk, s * (ex + 0.008), ey + er * 0.68, ez + er * 0.67, er * 0.155);
        if (lady) f.bulb(milk, s * 0.08, 0.062, -0.017, 0.026, 0.016, 0.033);
        const length = mantis || ant || hopper ? 0.246 : beetle ? 0.103 : fly || cicada ? 0.047 : 0.158;
        const tip: Node = [s * (0.058 + length * 0.64), 0.086 + length * 0.36, 0.073 + length, 0.005];
        f.stem(leg, [
          [s * 0.033, 0.048, 0.064, 0.011],
          [s * 0.056, 0.094, 0.071, 0.008],
          [s * (0.054 + length * 0.44), 0.096 + length * 0.42, 0.082 + length * 0.5, 0.006],
          tip,
        ]);
        if (ant || beetle) f.bulb(base, tip[0], tip[1], tip[2], 0.012, 0.012, 0.022);
        f.stem(base, [
          [0.036 * s, -0.058, 0.069, 0.022],
          [0.034 * s, -0.074, 0.112, 0.016],
          [0.009 * s, -0.074, 0.123, 0.003],
        ]);
        if (stag) {
          f.stem(
            base,
            [
              [s * 0.064, 0, 0.058, 0.039],
              [s * 0.128, 0, 0.168, 0.031],
              [s * 0.112, 0.035, 0.273, 0.019],
              [s * 0.052, 0.062, 0.295, 0.001],
            ],
            0.73,
            14,
          );
          f.stem(accent, [
            [s * 0.121, 0, 0.173, 0.02],
            [s * 0.073, 0.017, 0.196, 0.002],
          ]);
        }
      }
      if (rhino) {
        f.stem(
          base,
          [
            [0, 0, 0.021, 0.063],
            [0, 0.037, 0.138, 0.036],
            [0, 0.123, 0.221, 0.026],
            [0, 0.203, 0.232, 0.016],
          ],
          1,
          14,
        );
        for (const s of sides)
          f.stem(base, [
            [0, 0.187, 0.23, 0.017],
            [s * 0.054, 0.222, 0.246, 0.003],
          ]);
      }
    },
    fine,
  );
  head.position.set(0, neckY, headZ);
  const legs = sides.map((tripod) =>
    carve(
      body,
      'chitin',
      (f) => {
        for (const j of [-1, 0, 1]) {
          const s = j === 0 ? -tripod : tripod,
            jump = hopper && j === -1,
            grab = mantis && j === 1;
          const z = j * 0.096 + (grab ? 0.144 : 0.018),
            h = body.position.y;
          const coxa: Node = [s * width * 0.42, grab ? 0.125 : 0, z, 0.023];
          const knee: Node = [
            s * (grab ? 0.15 : width + 0.082),
            grab ? 0.06 : jump ? 0.203 : 0.045 - j * 0.023,
            z + j * (jump ? 0.183 : 0.077),
            grab || jump ? 0.037 : 0.016,
          ];
          const ankle: Node = [
            s * (width + (grab ? 0.066 : j === 0 ? 0.175 : 0.112)),
            grab ? 0.204 : -h + 0.011,
            z + j * (grab ? 0.223 : 0.164) - 0.026,
            grab ? 0.019 : 0.009,
          ];
          const toe: Node = [
            s * (width + (j === 0 ? 0.219 : 0.143)),
            grab ? 0.124 : -h + 0.005,
            z + j * (grab ? 0.272 : 0.19) + 0.014,
            0.004,
          ];
          f.stem(
            jump || grab ? accent : leg,
            [coxa, [s * (width + 0.033), knee[1] * 0.56, z + j * 0.043, jump || grab ? 0.045 : 0.023], knee],
            1,
            9,
          );
          f.bulb(leg, knee[0], knee[1], knee[2], 0.018);
          f.stem(
            (x, y, z, u, v) =>
              blend(leg, wasp ? accent : cicada ? 0xba8652 : base, v < 0.19 || v > 0.83 ? 0.19 : 0.83),
            [
              knee,
              [
                knee[0] * 0.79 + ankle[0] * 0.21,
                knee[1] * 0.79 + ankle[1] * 0.21,
                knee[2] * 0.79 + ankle[2] * 0.21,
                0.011,
              ],
              [
                (knee[0] + ankle[0]) * 0.5 + s * 0.01,
                (knee[1] + ankle[1]) * 0.5,
                (knee[2] + ankle[2]) * 0.5 - 0.006,
                0.014,
              ],
              ankle,
            ],
            1,
            8,
          );
          f.stem(leg, [
            ankle,
            [(ankle[0] + toe[0]) * 0.5, ankle[1] + 0.004, (ankle[2] + toe[2]) * 0.5, 0.006],
            toe,
          ]);
          if (fine)
            for (const d of sides)
              f.stem(ink, [toe, [toe[0] + 0.009 * s, toe[1] + 0.003, toe[2] + d * 0.008, 0.001]], 1, 5);
          if (jump || grab)
            for (let l = 1; l < 7; l++) {
              const v = l / 8,
                x = knee[0] * (1 - v) + ankle[0] * v,
                y = knee[1] * (1 - v) + ankle[1] * v,
                z = knee[2] * (1 - v) + ankle[2] * v;
              f.stem(
                base,
                [
                  [x, y, z, 0.007],
                  [x - 0.019 * s, y + 0.021, z + 0.01, 0.001],
                ],
                1,
                4,
              );
            }
        }
      },
      fine,
    ),
  );
  const wings =
    wasp || fly || cicada || fire || emerald
      ? sides.map((s) => {
          const wing = carve(
            body,
            'plume',
            (f) => {
              const folded = emerald;
              const line = (u: number, v: number): [number, number, number] => [
                s * ((folded ? 0.098 : 0.412) * u + (0.056 + 0.158 * sin(pi * u) ** 0.7) * v),
                0.065 * sin(u * pi) + 0.031 * u - 0.056 * v,
                -(folded ? 0.533 : 0.288) * u - 0.164 * v * sin(u * pi) ** 0.54,
              ];
              f.sheet(
                (x, y, z, u, v) =>
                  blend(emerald ? accent : 0x90abac, 0xffecd2, 0.38 + 0.23 * cos(u * 23 + v * 9)),
                line,
                28,
                16,
              );
              for (const v of [0, 0.32, 0.61, 1]) {
                const points: Node[] = [];
                for (let j = 0; j <= 10; j++) points.push([...line(j / 10, v), v === 0 ? 0.004 : 0.002]);
                f.stem(emerald ? base : 0x735c46, points, 1, 5);
              }
              for (const u of [0.28, 0.53, 0.73])
                f.stem(leg, [
                  [...line(u, 0.32), 0.002],
                  [...line(u + 0.078, 0.61), 0.0015],
                  [...line(u + 0.062, 1), 0.001],
                ]);
            },
            fine,
          );
          wing.position.set(s * 0.059, 0.095, 0.077);
          if (!emerald) {
            wing.material.transparent = true;
            wing.material.opacity = 0.63;
            wing.material.depthWrite = false;
            wing.material.forceSinglePass = true;
          }
          return wing;
        })
      : [];
  return (t: number, moving: boolean) => {
    const phase = t * (airborne ? 15 : moving ? 12 : 3);
    head.rotation.y = 0.14 * sin(phase * 0.39);
    head.rotation.x = 0.078 * cos(phase * 0.52);
    belly.rotation.x = 0.076 * sin(t * 4);
    legs.forEach((m, i) => {
      if (airborne) {
        m.rotation.y = sides[i] * 0.18;
        m.position.y = 0.036;
        return;
      }
      m.rotation.y = sides[i] * sin(phase) * (moving ? 0.21 : 0.018);
      m.position.y = Math.max(0, sides[i] * cos(phase)) * (moving ? 0.03 : 0.001);
    });
    wings.forEach(
      (m, i) =>
        (m.rotation.z =
          sides[i] *
          (emerald ? 0.046 * sin(phase) : 0.17 + 0.64 * sin(phase * 2))),
    );
  };
}
