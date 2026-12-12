import type * as T from 'three';
import { carve, blend, ink, milk, cos, sin, sides, pi } from './studio';

const hides: Record<string, number> = {
  tyrannosaurus: 0x728149,
  carnotaurus: 0xb0553b,
  oviraptor: 0x427988,
  pachycephalosaurus: 0xb2914f,
  velociraptor: 0xb27643,
  allosaurus: 0x697854,
  parasaurolophus: 0x77955a,
  brachiosaurus: 0x6b845f,
};
export const saurianIds = new Set(Object.keys(hides));
export function saurian(root: T.Group, id: string, fine: boolean) {
  const rex = id === 'tyrannosaurus',
    bull = id === 'carnotaurus',
    bird = id === 'oviraptor',
    swift = id === 'velociraptor',
    feather = swift || bird,
    crest = id === 'parasaurolophus',
    long = id === 'brachiosaurus',
    dome = id === 'pachycephalosaurus',
    duck = dome || bird || crest || long,
    c = hides[id],
    dark = blend(c, ink, 0.47),
    light = blend(c, milk, 0.59);
  const h = long ? 0.523 : swift ? 0.334 : feather ? 0.405 : 0.456,
    w = long ? 0.252 : feather ? 0.124 : 0.19,
    thick = long ? 0.252 : feather ? 0.142 : 0.209;
  const zHead = long ? 0.626 : crest ? 0.593 : dome ? 0.499 : swift ? 0.616 : 0.544;
  const yHead = long ? 1.044 : crest ? 0.394 : dome ? 0.226 : bird ? 0.45 : swift ? 0.116 : 0.175;
  const hide = (x: number, y: number, z: number, u: number, v: number) => {
    const stripe = sin(z * (swift ? 51 : 33) + 2.8 * y + sin(19 * x));
    const hue = blend(c, dark, 0.23 + 0.47 * stripe + 0.1 * sin(u * 53) * cos(v * 91));
    return blend(hue, light, (-y / thick) * 1.6 - 0.41);
  };
  const body = carve(
    root,
    feather ? 'plume' : 'scales',
    (f) => {
      f.body(
        hide,
        [
          [-0.446, 0, 0.042, 0.051],
          [-0.305, 0.017, 0.73 * w, thick * 0.68],
          [-0.153, 0, w, thick],
          [0.063, 0.014, w * 0.983, thick * 1.07],
          [0.246, 0.045, w * 0.814, thick * 0.81],
          [0.356, 0.081, w * 0.51, thick * 0.51],
          [0.397, 0.095, 0.025, 0.028],
        ],
        48,
      );
      const r = long ? 0.104 : feather ? 0.068 : 0.126;
      f.stem(
        (x, y, z, u) => blend(c, light, 0.28 + 0.34 * sin(u * pi * 2)),
        [
          [0, 0.027, 0.21, r * 1.28],
          [0, yHead * 0.25, 0.34, r],
          [0, yHead * 0.69, zHead * 0.75, r * 0.79],
          [0, yHead, zHead, r * 0.74],
        ],
        1,
        22,
      );
      if (!feather)
        for (let j = 0; j < 13; j++) {
          const u = j / 12,
            z = -0.279 + 0.58 * u,
            y = thick * (0.74 + 0.426 * sin(pi * u)) + 0.034 * u;
          f.stem(
            dark,
            [
              [0, y - 0.075, z, 0.023],
              [0, y - 0.01, z - 0.011, 0.018],
              [0, y + 0.019, z - 0.032, 0.002],
            ],
            0.66,
            9,
          );
        }
      for (const s of sides) f.bulb(hide, s * w * 0.59, -0.027, -0.13, w * 0.55, thick * 0.89, 0.163);
    },
    fine,
  );
  body.position.y = h;
  const face = carve(
    body,
    feather ? 'plume' : 'scales',
    (f) => {
      f.body(
        (x, y, z, u, v) => blend(c, light, -y * 5 + 0.12 * sin(42 * x + v * 7)),
        [
          [-0.134, 0.016, 0.001, 0.01],
          [-0.09, 0.029, 0.113, 0.103],
          [0.015, 0.041, 0.132, 0.119],
          [0.101, 0.039, 0.114, 0.093],
          [0.21, 0.021, 0.095, 0.067],
          [0.273, 0.017, 0.073, 0.057],
          [0.303, 0.003, 0.012, 0.017],
        ],
        44,
      );
      f.bulb(ink, 0, -0.035, 0.16, 0.092, 0.024, 0.132);
      f.bulb(light, 0, -0.062, 0.131, 0.093, 0.035, 0.168, 0, 0, 0.043, 24);
      if (duck)
        f.bulb(
          bird ? 0xe0a74d : dark,
          0,
          -0.011,
          0.244,
          crest ? 0.128 : 0.092,
          0.047,
          0.095,
          0,
          0,
          0.158,
          20,
        );
      if (crest)
        f.stem(
          0xd98545,
          [
            [0, 0.077, 0.087, 0.064],
            [0, 0.167, -0.053, 0.059],
            [0, 0.21, -0.228, 0.043],
            [0, 0.219, -0.341, 0.011],
          ],
          1,
          16,
        );
      if (dome || long)
        f.bulb(dome ? 0xe8bf75 : c, 0, 0.128, 0.004, 0.125, dome ? 0.122 : 0.065, 0.13, 0, 0, 0, 24);
      if (bird) f.bulb(0xd55332, 0, 0.146, 0.043, 0.051, 0.131, 0.092, 0, 0, 0.41);
      for (const s of sides) {
        f.eye(s, 0.119, 0.064, 0.057, feather ? 0.043 : 0.028, 0xda8624);
        f.stem(dark, [
          [s * 0.082, 0.113, -0.026, 0.024],
          [s * 0.118, 0.109, 0.036, 0.018],
          [s * 0.119, 0.087, 0.103, 0.012],
        ]);
        f.bulb(ink, 0.065 * s, 0.043, 0.253, 0.012, 0.009, 0.016);
        if (bull || id === 'allosaurus')
          f.stem(bull ? 0xf0cf9d : 0xb04b27, [
            [s * 0.086, 0.096, 0.015, 0.051],
            [s * 0.122, 0.138, 0.019, 0.037],
            [s * (bull ? 0.205 : 0.137), bull ? 0.207 : 0.161, -0.022, 0.002],
          ]);
        if (!duck)
          for (let j = 0; j < 9; j++) {
            const z = 0.088 + j * 0.023,
              x = 0.106 - j * 0.0046;
            f.stem(
              milk,
              [
                [s * x, -0.014, z, 0.01],
                [s * x, -0.039, z, 0.007],
                [s * x * 0.943, -0.057 - 0.009 * (j % 2), z - 0.007, 0.0006],
              ],
              1,
              7,
            );
          }
        if (feather)
          for (let j = 0; j < 6; j++)
            f.stem(
              blend(c, dark, j * 0.14),
              [
                [s * 0.083, 0.086, 0.016 - j * 0.015, 0.027],
                [s * 0.091, 0.132, -0.042 - j * 0.026, 0.026],
                [s * 0.072, 0.18, -0.139 - j * 0.027, 0.001],
              ],
              0.65,
            );
      }
    },
    fine,
  );
  face.position.set(0, yHead, zHead);
  face.scale.setScalar(long ? 0.62 : feather ? 0.66 : crest || dome ? 0.747 : bull ? 0.93 : 1.063);
  const tail = carve(
    body,
    feather ? 'plume' : 'scales',
    (f) => {
      f.stem(
        (x, y, z) => blend(c, dark, 0.32 + 0.363 * cos(z * 38)),
        [
          [0, 0, 0, w * 0.73],
          [0, 0.012, -0.224, w * 0.53],
          [0.035, 0.051, -0.491, w * 0.296],
          [0.062, 0.096, swift ? -0.913 : -0.726, 0.024],
          [0.044, 0.128, swift ? -1.141 : -0.842, 0.002],
        ],
        1,
        18,
      );
      if (feather)
        for (let j = -4; j <= 4; j++)
          f.stem(
            j % 2 ? dark : light,
            [
              [0.052, 0.083, -0.514, 0.022],
              [0.057 + 0.031 * j, 0.115, -0.757, 0.045],
              [0.051 + 0.046 * j, 0.213, -1.014 + 0.008 * j * j, 0.002],
            ],
            0.39,
            9,
          );
    },
    fine,
  );
  tail.position.set(0, 0, -0.32);
  const feet: T.Mesh[] = [];
  for (const end of [-1, 1])
    for (const s of sides) {
      const arm = end > 0 && !long && !crest,
        small = arm && (rex || bull),
        l = small ? 0.135 : arm ? 0.254 : h,
        r = small ? 0.038 : arm ? 0.052 : long ? 0.091 : 0.078;
      const m = carve(
        body,
        feather ? 'plume' : 'scales',
        (f) => {
          f.stem(
            (x, y) => blend(c, dark, (-y / l) * 0.74),
            [
              [0, 0.046, 0, r],
              [s * r * 0.29, -0.145 * l, -end * 0.055, r * 1.22],
              [s * r * 0.42, -0.431 * l, -end * 0.091, r * 0.911],
              [s * r * 0.36, -l * 0.711, end * 0.033, r * 0.58],
              [s * r * 0.29, -l + 0.023, 0.013, r * 0.52],
            ],
            0.95,
            16,
          );
          f.bulb(dark, s * r * 0.29, -l + 0.032, 0.052, r * 0.866, 0.031, r * 1.29);
          for (let j = -1; j <= 1; j++)
            f.stem(
              long ? light : ink,
              [
                [s * r * 0.29 + j * r * 0.47, -l + 0.033, 0.073, r * 0.24],
                [s * r * 0.29 + j * r * 0.68, -l + 0.016, r * 1.88, 0.012],
                [s * r * 0.29 + j * r * 0.82, -l + 0.003, r * 2.14, 0.001],
              ],
              1,
              8,
            );
          if (arm && feather)
            for (let j = 0; j < 6; j++)
              f.stem(
                j % 2 ? dark : c,
                [
                  [0, -0.036 * j, 0, 0.04],
                  [s * 0.085, -0.041 * j, -0.118, 0.036],
                  [s * 0.144, -0.052 * j, -0.179, 0.001],
                ],
                0.45,
              );
        },
        fine,
      );
      m.position.set(s * w * 0.848, 0, end * (end < 0 && !long ? 0.114 : 0.212));
      feet.push(m);
    }
  return (t: number, moving: boolean) => {
    const b = t * (long ? 2.8 : swift ? 8.54 : 5.3),
      stride = moving ? 0.342 : 0.021;
    face.rotation.set(0.078 * sin(2.1 * t), 0.218 * sin(t * 1.36), 0.044 * cos(t * 1.93));
    tail.rotation.y = 0.218 * sin(b * 0.51);
    body.position.y = h + (moving ? 0.021 * Math.abs(sin(b)) : 0.005 * sin(t * 2));
    feet.forEach((m, j) => {
      m.rotation.x = stride * sin(b + (j === 0 || j === 3 ? 0 : pi));
    });
  };
}
