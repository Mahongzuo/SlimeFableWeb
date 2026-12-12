import type * as T from 'three';
import { carve, blend, ink, milk, pi, cos, sin, sides, tau } from './studio';
import type { Node } from '../../home/islands/glass/holiday/fauna/studio';
export const abyssIds = new Set([
  'giant-squid',
  'vampire-squid',
  'portuguese-man-o-war',
  'sea-cucumber',
  'seahorse',
  'anglerfish',
  'viperfish',
  'gulper-eel',
]);
export function abyss(root: T.Group, id: string, fine: boolean) {
  if (id === 'seahorse') return pony(root, fine);
  if (id === 'anglerfish' || id === 'gulper-eel' || id === 'viperfish') return jaws(root, id, fine);
  if (id === 'sea-cucumber') {
    const body = carve(
      root,
      'wet',
      (f) => {
        f.body(
          (x, y, z, u, v) => blend(0xa67c44, 0x67452e, 0.5 + 0.31 * sin(74 * u + sin(v * 24))),
          [
            [-0.47, 0, 0.004, 0.004],
            [-0.37, 0.042, 0.119, 0.125],
            [-0.083, 0.063, 0.165, 0.149],
            [0.31, 0.019, 0.139, 0.121],
            [0.438, 0.014, 0.068, 0.081],
            [0.462, 0.021, 0.002, 0.001],
          ],
        );
        for (let i = 0; i < 13; i++)
          for (const side of [-1, 0, 1]) {
            const z = i * 0.053 - 0.346,
              r = sin(i * 0.23 + 0.19);
            f.stem(0xd5a55c, [
              [side * 0.078, 0.085, z, 0.049],
              [side * 0.106, 0.108 + r * 0.065, z, 0.034],
              [side * 0.14, 0.154 + r * 0.116, z - 0.044, 0.003],
            ]);
            f.bulb(0x89694a, 0.071 * side, -0.078, z, 0.029, 0.043, 0.037);
          }
        for (let j = 0; j < 10; j++)
          f.stem(0xf2c672, [
            [0, 0.032, 0.417, 0.016],
            [0.047 * cos((j * tau) / 10), 0.044 + 0.047 * sin((j * tau) / 10), 0.491, 0.011],
            [0.09 * cos((j * tau) / 10), 0.039 + 0.09 * sin((j * tau) / 10), 0.505, 0.004],
          ]);
      },
      fine,
    );
    body.position.y = 0.123;
    return (t: number) => {
      body.scale.z = 1 + 0.05 * sin(t * 2);
      body.scale.y = 1 - 0.04 * sin(t * 2);
    };
  }
  const jelly = id === 'portuguese-man-o-war',
    vamp = id === 'vampire-squid',
    base = jelly ? 0x4f54be : vamp ? 0x671b43 : 0x972d36,
    glow = jelly ? 0xb6faff : vamp ? 0xf46143 : 0xffb48f;
  const mantle = carve(
    root,
    'wet',
    (f) => {
      if (jelly) {
        f.body(
          (x, y, z) => blend(0x3c65aa, 0xd1fbff, (y + 0.02) * 6),
          [
            [-0.425, 0, 0.005, 0.006],
            [-0.29, 0.055, 0.116, 0.109],
            [-0.029, 0.052, 0.15, 0.142],
            [0.216, 0.092, 0.131, 0.159],
            [0.375, 0.024, 0.055, 0.053],
            [0.389, 0.012, 0.003, 0.002],
          ],
        );
        f.sheet(
          (x, y, z, u, v) => blend(glow, 0xc753c0, 0.14 + 0.52 * v + 0.17 * cos(u * 87)),
          (u, v) => [
            0.012 * v * sin(u * 85),
            0.102 + v * 0.239 * sin(u * pi) + 0.024 * v * sin(74 * u),
            -0.312 + 0.619 * u,
          ],
          70,
          14,
        );
        return;
      }
      f.body(
        (x, y, z, u, v) => blend(base, glow, 0.25 + 0.26 * cos(u * 48 + z * 6) + 0.09 * sin(v * 88)),
        [
          [-0.627, 0, 0.004, 0.002],
          [-0.443, 0.017, vamp ? 0.162 : 0.072, vamp ? 0.173 : 0.074],
          [-0.221, 0, vamp ? 0.209 : 0.128, vamp ? 0.225 : 0.132],
          [-0.008, 0, 0.119, 0.118],
          [0.055, 0, 0.093, 0.091],
          [0.159, -0.015, 0.124, 0.113],
          [0.222, -0.018, 0.063, 0.065],
          [0.237, -0.019, 0.002, 0.001],
        ],
        48,
      );
      for (const s of sides) {
        f.eye(s, 0.11, 0.017, 0.13, vamp ? 0.069 : 0.056, vamp ? 0x4cabce : 0xf9b949);
        f.sheet(
          (x, y, z, u, v) => blend(base, glow, 0.36 + v * 0.23 + 0.087 * cos(u * 45)),
          (u, v) => [
            s * (0.016 + 0.265 * sin(pi * u) * v),
            0.057 * v * sin(7 * u),
            -0.611 + 0.409 * u + 0.092 * v * sin(u * pi),
          ],
        );
        for (let j = 0; j < 11; j++) f.bulb(glow, s * 0.101, 0.054, -0.246 + 0.022 * j, 0.005);
      }
    },
    fine,
  );
  if (jelly) {
    mantle.material.transparent = true;
    mantle.material.opacity = 0.73;
    mantle.material.forceSinglePass = true;
  }
  const limbs = Array.from({ length: 4 }, (_, k) =>
    carve(
      mantle,
      'wet',
      (f) => {
        for (const s of sides) {
          const theta = ((2 * k + (s < 0 ? 1 : 0)) * pi) / 4;
          const pt = (u: number, angle: number): [number, number, number] => {
            const r = 0.057 + 0.22 * u + 0.033 * sin(u * 8 + angle);
            return jelly
              ? [
                  (k - 0.99) * 0.046 + 0.061 * sin(13 * u + k),
                  -u * (0.73 + 0.122 * k),
                  s * 0.064 + 0.051 * cos(u * 10 + theta),
                ]
              : [cos(angle) * r, sin(angle) * r - 0.124 * u, 0.472 * u + 0.052 * sin(angle + u * 6)];
          };
          const nodes: Node[] = [];
          for (let j = 0; j <= 13; j++)
            nodes.push([...pt(j / 13, theta), (jelly ? 0.019 : 0.042) * (1 - j / 15)]);
          f.stem((x, y, z, u, v) => blend(base, glow, 0.15 + 0.42 * v), nodes, 1, 9);
          if (!jelly) {
            for (let j = 0; j < 9; j++) {
              const [x, y, z] = pt(j / 10, theta),
                r = 0.026 * (1 - j / 11);
              f.bulb(
                glow,
                x - r * cos(theta),
                y - r * sin(theta),
                z,
                r * 0.61,
                r * 0.61,
                r * 0.61,
                0,
                0,
                0,
                7,
              );
            }
            if (vamp)
              f.sheet(
                (x, y, z, u, v) => blend(base, glow, 0.08 + 0.18 * sin(u * pi) + 0.24 * v),
                (u, v) => pt(v * (0.78 - 0.2 * sin(pi * u)), theta + (pi * u) / 4),
              );
            if (!vamp && k === 0) {
              f.stem(base, [
                [s * 0.03, 0, 0, 0.021],
                [s * 0.041, -0.082, 0.362, 0.014],
                [s * 0.104, -0.169, 0.689, 0.014],
                [s * 0.138, -0.213, 0.796, 0.032],
                [s * 0.135, -0.228, 0.877, 0.001],
              ]);
            }
          }
        }
      },
      fine,
    ),
  );
  limbs.forEach((m, j) => m.position.set(0, jelly ? 0.014 : -0.016, jelly ? -0.204 + j * 0.124 : 0.174));
  return (t: number, moving: boolean) => {
    const b = t * (moving ? 4 : 2);
    mantle.scale.x = 1 + 0.044 * sin(b);
    mantle.scale.y = 1 + 0.067 * sin(b);
    limbs.forEach((l, j) => {
      l.rotation.x = 0.112 * sin(b - j * 0.43);
      l.rotation.z = 0.068 * cos(b - j * 0.66);
      l.scale.x = l.scale.y = 1 + 0.161 * sin(b - j * 0.24);
    });
  };
}
function pony(root: T.Group, fine: boolean) {
  const gold = 0xf3b74e,
    honey = 0xb3682c;
  const torso = carve(
    root,
    'scales',
    (f) => {
      f.stem(
        (x, y, z, u, v) => blend(honey, gold, 0.5 + 0.47 * cos(v * 74)),
        [
          [0, -0.254, 0.014, 0.045],
          [0, -0.137, 0.028, 0.088],
          [0, 0.011, 0.067, 0.136],
          [0, 0.136, 0.015, 0.112],
          [0, 0.204, -0.026, 0.086],
          [0, 0.32, 0.056, 0.068],
        ],
        1,
        24,
      );
      f.bulb(gold, 0, 0.309, 0.087, 0.094, 0.116, 0.118);
      f.stem(
        honey,
        [
          [0, 0.288, 0.124, 0.062],
          [0, 0.269, 0.257, 0.032],
          [0, 0.266, 0.306, 0.045],
        ],
        1,
        15,
      );
      f.bulb(ink, 0, 0.266, 0.309, 0.024, 0.022, 0.01);
      for (const s of sides) {
        f.eye(s, 0.078, 0.325, 0.122, 0.029);
        for (let j = 0; j < 8; j++)
          f.bulb(0xffda85, 0.102 * s, 0.108 - j * 0.021, 0.061, 0.016, 0.013, 0.014);
      }
      for (let j = 0; j < 6; j++)
        f.stem(gold, [
          [0, 0.336, 0.098 - j * 0.02, 0.042],
          [0.012 * sin(j), 0.472 - j * 0.022, 0.054 - j * 0.023, 0.005],
        ]);
      f.sheet(0xe9a644, (u, v) => [
        0.016 * sin(u * 54) * v,
        -0.068 + u * 0.239,
        -0.043 - 0.131 * v * sin(pi * u),
      ]);
    },
    fine,
  );
  const tail = carve(
    torso,
    'scales',
    (f) => {
      const nodes: Node[] = [[0, 0, 0, 0.048]];
      for (let j = 0; j < 25; j++) {
        const r = 0.158 - j * 0.0058,
          b = j * 0.342;
        nodes.push([0, -0.053 - r * sin(b), -0.152 + r * cos(b), 0.041 - j * 0.0015]);
      }
      f.stem((x, y, z, u, v) => blend(gold, honey, 0.5 + 0.37 * sin(v * 127)), nodes, 1, 12);
    },
    fine,
  );
  tail.position.set(0, -0.222, 0.014);
  return (t: number) => {
    tail.rotation.y = 0.36 * sin(2 * t);
    torso.rotation.x = 0.091 * sin(t * 2.5);
  };
}
function jaws(root: T.Group, id: string, fine: boolean) {
  const angler = id === 'anglerfish',
    eel = id === 'gulper-eel',
    w = angler ? 0.226 : eel ? 0.148 : 0.094,
    h = angler ? 0.219 : eel ? 0.141 : 0.104,
    c = angler ? 0x68373b : eel ? 0x252343 : 0x304359;
  const body = carve(
    root,
    'wet',
    (f) => {
      f.body(
        (x, y, z, u, v) => blend(c, 0xaaaa9d, 0.31 - y * 2 + 0.12 * cos(47 * v)),
        [
          [-0.521, 0, 0.01, 0.02],
          [-0.239, 0.018, w * 0.37, h * 0.49],
          [0.072, 0, w * 0.83, h * 0.86],
          [0.208, 0.011, w, h],
          [0.332, 0.007, w * 0.88, h * 0.94],
          [0.381, 0, w * 0.71, h * 0.76],
          [0.398, 0, 0.001, 0.001],
        ],
      );
      f.bulb(0x310f24, 0, -h * 0.186, 0.376, w * 0.808, h * 0.72, 0.049, 0, 0, 0, 26);
      for (const s of sides) {
        f.eye(s, w * 0.716, h * 0.592, 0.305, angler ? 0.043 : 0.023, 0x51e3ee);
        f.sheet(c, (u, v) => [s * w * (0.56 + u * 0.93), -0.013 + 0.14 * sin(u * 6) * v, 0.14 - u * 0.29]);
        for (let j = 0; j < 7; j++) {
          const z = 0.19 - j * 0.066;
          f.bulb(0x8fffff, w * 0.87 * s * (1 - j * 0.098), 0, z, 0.008);
        }
      }
      for (let j = 0; j < 34; j++) {
        const a = (tau * j) / 34,
          x = w * 0.8 * cos(a),
          y = h * (0.703 * sin(a) - 0.18);
        f.bulb(0x985657, x, y, 0.389, 0.021, 0.021, 0.022);
        f.stem(
          milk,
          [
            [x, y, 0.393, 0.009],
            [x * 0.89, y * 0.84, 0.423, 0.006],
            [x * 0.76, y * 0.5, 0.422, 0.0004],
          ],
          1,
          6,
        );
      }
      if (!eel) {
        f.stem(c, [
          [0, h * 0.94, 0.201, 0.015],
          [0, h + 0.146, 0.227, 0.01],
          [0, h + 0.132, 0.38, 0.009],
          [0, h + 0.057, 0.454, 0.005],
        ]);
        f.bulb(0xb9ffff, 0, h + 0.051, 0.454, 0.031);
      }
    },
    fine,
  );
  const fin = carve(
    body,
    'wet',
    (f) => {
      if (eel)
        f.stem(c, [
          [0, 0, 0, 0.03],
          [0.062, 0.071, -0.206, 0.017],
          [0, -0.094, -0.536, 0.009],
          [0.11, 0.035, -0.783, 0.002],
        ]);
      else
        f.sheet(c, (u, v) => [
          0.021 * sin(4 * u) * v,
          (u - 0.5) * v * 0.244,
          -v * (0.173 + 0.045 * sin(pi * u)),
        ]);
    },
    fine,
  );
  fin.position.z = -0.483;
  return (t: number, moving: boolean) => {
    fin.rotation.y = 0.51 * sin(t * (moving ? 5 : 2));
    body.rotation.y = 0.085 * sin(t * 3);
  };
}
