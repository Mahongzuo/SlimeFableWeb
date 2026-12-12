import { sample, type Ring } from '../../home/islands/glass/holiday/fauna/studio';
import * as T from 'three';
import { carve, blend, ink, milk, sin, cos, sides, pi } from './studio';
// Back, lateral line, body depth, breadth. All species face +Z.
const fish: Record<string, number[]> = {
  'elephantnose-fish': [0x322941, 0x9e927f, 0.148, 0.076],
  'sperm-whale': [0x44495c, 0x809197, 0.149, 0.119],
  'blue-whale': [0x416887, 0x7fb4c5, 0.133, 0.12],
  orca: [0x18263b, 0x273647, 0.141, 0.112],
  'pilot-whale': [0x343948, 0x495a72, 0.144, 0.119],
  'whale-shark': [0x346180, 0x799cab, 0.113, 0.147],
  'basking-shark': [0x505651, 0xabb0a7, 0.119, 0.127],
  'ocean-sunfish': [0x657485, 0xa2b4ae, 0.317, 0.107],
  'great-white-shark': [0x345268, 0x7492a5, 0.132, 0.114],
  'scalloped-hammerhead': [0x4b646f, 0x86979b, 0.096, 0.105],
  'tiger-shark': [0x385159, 0x78a6a5, 0.129, 0.117],
  'mako-shark': [0x184773, 0x457da1, 0.104, 0.087],
  'bluefin-tuna': [0x163b62, 0x6ca2bd, 0.142, 0.11],
  'blue-marlin': [0x104066, 0x5bbed1, 0.112, 0.078],
  swordfish: [0x254061, 0x98aec1, 0.106, 0.091],
  'mahi-mahi': [0x007b83, 0xffce4d, 0.143, 0.091],
  barracuda: [0x52657a, 0xb8c5be, 0.084, 0.065],
  'flying-fish': [0x24567e, 0x6dbccc, 0.099, 0.084],
  'harbour-porpoise': [0x394963, 0x739fa6, 0.122, 0.111],
  'blue-tang': [0x131b59, 0x2274eb, 0.25, 0.077],
  sawfish: [0x4e635d, 0x9ba083, 0.081, 0.14],
  moorishidol: [0x342e33, 0xffbf3f, 0.281, 0.067],
  parrotfish: [0x19667a, 0x44c4ae, 0.218, 0.123],
  sweetlips: [0x384c61, 0xe7a933, 0.211, 0.147],
  chimaera: [0x557086, 0xb2c0ce, 0.121, 0.095],
  'grunt-sculpin': [0x84412f, 0xe3925d, 0.166, 0.168],
  plesiosaurus: [0x366664, 0x5eab9c, 0.149, 0.181],
  ichthyosaurus: [0x253847, 0x63808b, 0.122, 0.109],
  mosasaurus: [0x324f4a, 0x849678, 0.146, 0.112],
};
const rays: Record<string, number> = {
  'manta-ray': 0x263852,
  'southern-stingray': 0x917d56,
  'eagle-ray': 0x345273,
  'star-ray': 0x2482ba,
};
export const marineIds = new Set([...Object.keys(fish), ...Object.keys(rays)]);
export function glide(root: T.Group, id: string, fine = true) {
  if (rays[id]) return manta(root, id, fine);
  const [back, line, h, w] = fish[id] ?? [0x306886, 0xd3b15d, 0.164, 0.095];
  const whale = /whale$|orca|porpoise/.test(id),
    shark = /shark|hammerhead|sawfish/.test(id),
    hammer = id.includes('hammer'),
    bill = /marlin|sword|sawfish|ichthyo/.test(id);
  const big = whale || shark,
    blunt = /sperm|pilot|whale-shark|mahi/.test(id),
    sun = id === 'ocean-sunfish',
    plesio = id === 'plesiosaurus';
  const accent = /tang|sweetlips|tuna|mahi/.test(id) ? 0xffbf29 : line;
  const profile: Ring[] = [
    [-0.412, 0, 0.018, 0.027],
    [-0.287, 0, w * 0.42, h * 0.4],
    [-0.098, 0, w * 0.86, h * 0.87],
    [0.102, 0, w, h],
    [0.249, 0, w * 0.95, h * 0.91],
    [0.368, 0, w * (blunt ? 0.84 : 0.61), h * (blunt ? 0.79 : 0.53)],
    [0.439, -0.012, w * (blunt ? 0.64 : 0.24), h * (blunt ? 0.52 : 0.21)],
    [0.462, -0.016, 0.002, 0.003],
  ];
  if (id === 'basking-shark')
    profile.splice(
      5,
      3,
      [0.324, 0.008, 0.088, 0.081],
      [0.374, 0.032, 0.071, 0.06],
      [0.398, 0.037, 0.003, 0.002],
    );
  if (hammer)
    profile.splice(5, 3, [0.319, 0, 0.083, 0.052], [0.375, -0.004, 0.073, 0.04], [0.419, 0, 0.004, 0.003]);
  const skin = (v: number, a: number): [number, number, number] => [
    sample(profile, v, 2) * cos(a),
    sample(profile, v, 1) + sample(profile, v, 3) * sin(a),
    sample(profile, v, 0),
  ];
  const body = carve(
    root,
    big ? 'wet' : 'scales',
    (f) => {
      f.body(
        (x, y, z, u, v) => {
          const a = y / h,
            k = Math.sin(z * 49 + y * 8);
          if (id === 'orca') return a < -0.42 + 0.17 * k ? milk : back;
          if (id === 'tiger-shark' && a > 0.04 && z < 0.17 && k > 0.58) return back;
          if (id === 'moorishidol') return a > 0.75 ? line : k > 0.05 ? ink : milk;
          if (id === 'sweetlips' && sin(88 * y + z * 7) > 0.48) return milk;
          if (id === 'blue-tang') return a > 0.09 + 0.26 * k && z < 0.179 ? back : line;
          if (id === 'grunt-sculpin' && sin(z * 40 - y * 12) > 0.1) return back;
          return blend(blend(line, back, a + 0.05), milk, (-a - 0.25) * 2.1);
        },
        profile,
        fine ? 56 : 16,
      );
      if (hammer) {
        // A single swept cephalofoil. The lateral eye cups are seated in the same cross-section.
        f.sheet(
          (x, y, z) => blend(blend(line, back, 0.24 + y * 20), milk, -y * 31),
          (u, v) => {
            // Cluster rings around both eye sockets, including the reduced mesh.
              const x = sin((u - 0.5) * pi) * 0.279,
              t = Math.abs(x) / 0.279;
            const rim = Math.sqrt(Math.max(0, 1 - t ** 18));
            const depth = 0.085 - 0.023 * Math.sin(t * Math.PI) + 0.012 * Math.cos(t * 4 * pi);
            const front = Math.max(0, cos(v * 2 * pi));
            return [
              x,
              0.002 + 0.012 * t * t + (0.045 - 0.015 * t) * rim * sin(v * 2 * pi),
              0.366 -
                0.041 * t * t +
                rim * (cos(v * 2 * pi) * depth - 0.017 * front ** 4 * Math.exp(-t * t * 580)),
            ];
          },
          70,
          26,
        );
      }
      for (const s of sides) {
        const r = hammer ? 0.0135 : big ? 0.012 : id === 'chimaera' ? 0.036 : 0.023;
        const [ex, ey, ez] = hammer
          ? [0.267, 0.012, 0.346]
          : id === 'sperm-whale'
            ? [0.111, -0.009, 0.339]
            : skin(0.647, 0.238);
        f.bulb(blend(back, ink, 0.32), s * ex, ey, ez, r * 1.22, r * 1.37, r * 1.58, 0, 0.14 * s, 0, 18);
        f.eye(
          s,
          ex + 0.47 * r,
          ey + 0.04 * r,
          ez + 0.28 * r,
          r,
          whale ? 0x284363 : shark ? 0x4c5652 : 0xda9546,
        );
        if (hammer) {
          f.bulb(ink, 0.224 * s, -0.004, 0.379, 0.011, 0.004, 0.007);
          f.stem(back, [
            [s * 0.063, 0.018, 0.295, 0.02],
            [s * 0.122, 0.018, 0.337, 0.016],
            [s * 0.209, 0.016, 0.334, 0.012],
          ]);
        }
        if (id === 'orca')
          f.bulb(milk, s * w * 0.92, 0.048, 0.224, 0.011, 0.023, 0.058, 0, s * 0.22, 0.23 * s);
        if (!whale && !plesio) {
          for (let j = 0; j < (shark ? 5 : 1); j++) {
            const v = 0.538 - j * 0.019;
            f.stem(
              blend(ink, back, 0.33),
              Array.from({ length: 9 }, (_, k) => {
                const [x, y, z] = skin(v - 0.019 * sin((pi * k) / 8), 0.57 - k * 0.144);
                return [s * x * 0.995, y, z, 0.0012 + 0.0019 * sin((pi * k) / 8)];
              }),
              1,
              6,
            );
          }
          if (fine && !shark)
            f.stem(
              blend(line, milk, 0.49),
              Array.from({ length: 24 }, (_, j) => {
                const [x, y, z] = skin(0.066 + 0.018 * j, 0.094 + 0.12 * sin((pi * j) / 23));
                return [s * x * 0.996, y, z, 0.0017];
              }),
              1,
              5,
            );
        }
        if (!plesio && id !== 'basking-shark') {
          // Curve the mouth around the actual underside rather than projecting it onto a plane.
          f.stem(
            ink,
            Array.from({ length: 13 }, (_, j) => {
              const [x, y, z] = skin(
                (hammer ? 0.655 : 0.727) + (hammer ? 0.084 : 0.198) * sin((j * pi) / 24),
                -0.48 - (1.091 * j) / 12,
              );
              return [s * x, y, z, 0.0018 + 0.0014 * sin((j * pi) / 12)];
            }),
            1,
            7,
          );
          if (shark && fine) {
            const [x, y, z] = skin(0.818, -0.713);
            f.bulb(ink, s * x, y, z, 0.004, 0.003, 0.005);
          }
        }
        if (fine && ['whale-shark', 'mahi-mahi', 'blue-whale'].includes(id))
          for (let j = 0; j < 70; j++) {
            const [x, y, z] = skin(
              0.155 + 0.048 * (j % 11) + 0.006 * sin(j * 4),
              0.151 + 0.225 * Math.floor(j / 11) + 0.04 * sin(j),
            );
            f.bulb(
              id === 'mahi-mahi' ? back : 0xc1d7ca,
              s * x * 0.996,
              y,
              z,
              0.004,
              0.004,
              0.004,
              0,
              0,
              0,
              6,
            );
          }
      }
      if (bill)
        f.stem(
          back,
          [
            [0, 0, 0.41, 0.032],
            [0, 0.004, 0.602, 0.016],
            [0, 0.011, 0.81, 0],
          ],
          0.57,
        );
      if (id === 'sawfish')
        for (const s of sides)
          for (let j = 0; j < 14; j++)
            f.stem(milk, [
              [0, 0.003, 0.472 + 0.021 * j, 0.006],
              [s * (0.051 - 0.0016 * j), 0.007, 0.469 + j * 0.021, 0],
            ]);
      if (id === 'sperm-whale') {
        f.bulb(back, 0, 0.034, 0.355, 0.117, 0.128, 0.135);
        f.bulb(0x8e999e, 0, -0.076, 0.303, 0.063, 0.021, 0.164);
      }
      if (id === 'blue-whale')
        for (let j = -4; j <= 4; j++)
          f.stem(line, [
            [j * 0.011, -0.05, 0.401, 0.001],
            [j * 0.018, -0.107 + j * j * 0.0017, 0.258, 0.003],
            [j * 0.019, -0.134 + j * j * 0.002, 0.05, 0.002],
          ]);
      if (id === 'basking-shark') {
        f.bulb(0x211b27, 0, -0.025, 0.368, 0.078, 0.091, 0.044, 0, 0, -0.31, 32);
        f.bulb(milk, 0, -0.093, 0.328, 0.084, 0.031, 0.09, 0, 0, -0.27, 26);
        for (const s of sides) {
          f.stem(
            line,
            [
              [0, 0.051, 0.393, 0.015],
              [s * 0.062, 0.023, 0.387, 0.015],
              [s * 0.077, -0.036, 0.37, 0.012],
              [s * 0.051, -0.086, 0.39, 0.013],
              [0, -0.098, 0.394, 0.013],
            ],
            1,
            14,
          );
          f.stem(back, [
            [s * 0.031, -0.041, 0.242, 0.056],
            [s * 0.06, -0.062, 0.32, 0.041],
            [s * 0.07, -0.04, 0.36, 0.021],
          ]);
        }
      }
      if (id === 'mahi-mahi')
        f.stem(
          0x186993,
          [
            [0, 0.048, -0.296, 0.014],
            [0, 0.141, -0.143, 0.064],
            [0, 0.157, 0.168, 0.086],
            [0, 0.101, 0.318, 0.015],
          ],
          0.135,
          10,
        );
      if (id === 'elephantnose-fish')
        f.stem(back, [
          [0, -0.01, 0.425, 0.028],
          [0, -0.084, 0.512, 0.016],
          [0, -0.116, 0.574, 0.003],
        ]);
      if (plesio) {
        f.stem(line, [
          [0, 0, 0.293, 0.098],
          [0, 0.103, 0.503, 0.056],
          [0, 0.23, 0.7, 0.041],
          [0, 0.253, 0.824, 0.043],
        ]);
        f.bulb(back, 0, 0.25, 0.851, 0.062, 0.055, 0.101);
        for (const s of sides) f.eye(s, 0.052, 0.265, 0.885, 0.011);
      }
      if (id === 'bluefin-tuna' || id === 'blue-marlin' || id === 'swordfish') {
        for (let j = 0; j < 7; j++)
          for (const s of sides) {
            const z = -0.15 - 0.032 * j;
            const y = h * (0.68 - 0.065 * j);
            f.stem(
              id === 'bluefin-tuna' ? 0xeab33e : line,
              [
                [0, s * y * 0.77, z, 0.019],
                [0, s * (y + 0.013), z - 0.009, 0.012],
                [0, s * (y + 0.026), z - 0.026, 0.001],
              ],
              0.3,
            );
          }
      }
      if (shark) {
        f.stem(
          back,
          [
            [0, h * 0.31, -0.246, 0.031],
            [0, h * 0.56, -0.258, 0.019],
            [0, h * 0.77, -0.294, 0.001],
          ],
          0.21,
        );
        for (const s of sides)
          f.sheet(line, (u, v) => [
            s * (0.021 + u * 0.084),
            -h * (0.336 + 0.278 * u),
            -0.124 - u * 0.127 - v * 0.063 * (1 - u),
          ]);
      }
      if (!plesio && id !== 'mahi-mahi') {
        const height =
          id === 'sperm-whale'
            ? 0.024
            : id === 'blue-whale'
              ? 0.044
              : sun
                ? 0.29
                : id === 'orca'
                  ? 0.219
                  : id === 'moorishidol'
                    ? 0.38
                    : 0.124;
        f.stem(
          back,
          [
            [0, h * 0.55, -0.012, 0.071],
            [0, h * 0.876, -0.033, 0.081],
            [0, h + height * 0.41, -0.059, 0.043],
            [0, h + height * 0.82, -0.088, 0.019],
            [0, h + height, -0.112, 0.001],
          ],
          0.21,
          13,
        );
        if (sun)
          f.stem(
            back,
            [
              [0, -h * 0.62, 0, 0.078],
              [0, -h, -0.026, 0.065],
              [0, -h - 0.26, -0.112, 0],
            ],
            0.22,
          );
      }
    },
    fine,
  );
  const fins = sides.map((s) => {
    const m = carve(
      body,
      'scales',
      (f) => {
        const l = id === 'flying-fish' ? 0.37 : big || plesio ? 0.183 : 0.079;
        f.sheet(
          (x, y, z, u, v) => blend(back, accent, 0.2 + u * 0.5 + 0.18 * cos(v * 41)),
          (u, v) => [
            s * l * u,
            -0.036 * u - 0.027 * sin(u * pi),
            0.06 * (1 - u) - u * 0.18 - v * (0.13 - 0.113 * u),
          ],
          12,
          18,
        );
        if (plesio)
          f.stem(
            back,
            [
              [0, 0, -0.28, 0.046],
              [s * 0.118, 0, -0.407, 0.058],
              [s * 0.22, 0.008, -0.527, 0],
            ],
            0.3,
          );
      },
      fine,
    );
    m.position.set(s * w * 0.75, -h * 0.34, 0.121);
    return m;
  });
  const tail = carve(
    body,
    big ? 'wet' : 'scales',
    (f) => {
      for (const s of sides) {
        const height = sun ? 0.15 : id === 'chimaera' ? 0.056 : shark && s > 0 ? 0.191 : 0.138;
        f.sheet(
          (x, y, z, u, v) => blend(back, accent, 0.36 + 0.54 * u + 0.12 * cos(v * 42)),
          (u, v) => {
            const a = s * (0.012 + u * height - 0.012 * v),
              b = 0.007 * sin(pi * v);
            const z =
              0.043 -
              (whale ? 0.127 : shark && s > 0 ? 0.217 : 0.164) * u -
              0.131 * v * (1 - u ** 1.44) -
              0.019 * sin(pi * u) -
              (id === 'chimaera' ? 0.29 * u : 0);
            return whale ? [a, b, z] : [b, a, z];
          },
          14,
          20,
        );
      }
    },
    fine,
  );
  tail.position.z = -0.371;
  return (t: number, moving: boolean) => {
    const phase = t * (whale ? 2.22 : shark ? 3.48 : 5.58),
      beat = sin(phase) * (moving ? 0.4 : 0.138);
    if (whale) tail.rotation.x = beat;
    else tail.rotation.y = beat;
    body.rotation.y = 0.077 * sin(phase - 0.7);
    body.rotation.z = 0.034 * sin(t * 2);
    body.scale.x = 1 + 0.022 * sin(phase * 1.87);
    fins.forEach((m, i) => (m.rotation.z = sides[i] * (0.14 * sin(phase + 0.7) - 0.17)));
  };
}
function manta(root: T.Group, id: string, fine: boolean) {
  const c = rays[id],
    star = id === 'star-ray';
  const body = carve(
    root,
    'wet',
    (f) => {
      f.body(
        (x, y) => (y < -0.026 ? milk : c),
        [
          [-0.34, 0, 0.009, 0.007],
          [-0.102, 0, 0.158, 0.067],
          [0.133, 0, 0.184, 0.085],
          [0.276, 0, 0.137, 0.049],
          [0.344, -0.013, 0.007, 0.01],
        ],
      );
      f.stem(c, [
        [0, 0, -0.226, 0.034],
        [0, 0.044, -0.468, 0.015],
        [0, 0.101, -0.739, 0.001],
      ]);
      for (const d of sides) {
        f.eye(d, 0.129, 0.039, 0.231, 0.023, 0x45cbec);
        f.stem(c, [
          [d * 0.096, 0, 0.184, 0.037],
          [d * 0.109, -0.012, 0.328, 0.029],
          [d * 0.07, 0.023, 0.379, 0.004],
        ]);
      }
    },
    fine,
    star ? 0x1eb9ec : 0,
  );
  const wings = sides.map((d) => {
    const wing = carve(
      body,
      'wet',
      (f) => {
        const at = (u: number, v: number): [number, number, number] => [
          d * u * 0.537,
          0.067 * sin(pi * u) + u * u * 0.05 + 0.018 * sin(pi * v),
          0.26 - 0.32 * u - (0.482 - 0.46 * u) * v,
        ];
        f.sheet(
          (x, y, z, u, v) => blend(c, star ? 0x57ffec : 0x6989a2, 0.16 + 0.77 * u ** 5 + 0.11 * sin(v * 23)),
          at,
        );
        if (star || id === 'eagle-ray')
          for (let j = 0; j < 29; j++)
            f.bulb(milk, ...at((j % 8) * 0.109 + 0.09, (j * 0.38) % 1), 0.007, 0.007, 0.007, 0, 0, 0, 6);
      },
      fine,
      star ? 0x42f9fe : 0,
    );
    wing.position.x = 0.073 * d;
    return wing;
  });
  return (t: number) => wings.forEach((m, i) => (m.rotation.z = sides[i] * 0.46 * sin(3.7 * t)));
}
