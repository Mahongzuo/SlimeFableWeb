import type {FourBehavior} from '../../home/ecology/four-behavior';
import * as T from 'three';
import { blend, carve, cos, ink, milk, pi, sides, sin, tau, type Form } from './studio';
// Profiles are measured in a common local frame, +Z is the nose. The island
// adapter fits the complete bind pose to the length recorded in the field guide.
const coats: Record<string, number> = {
  rhino: 0x7a838b,
  elephant: 0x8494a2,
  lion: 0xd89644,
  eland: 0xcb915d,
  poitoudonkey: 0x685044,
  'highland-cow': 0xb36031,
  sheep: 0xf4e4c2,
  koala: 0x9a9a9f,
  mole: 0x463543,
  'tasmanian-devil': 0x302832,
  'aye-aye': 0x685e57,
  chinchilla: 0x938795,
  proboscismonkey: 0xb77741,
  tiger: 0xe6872e,
  tarsier: 0x976342,
  'wild-boar': 0x6a4c3d,
  marmot: 0xab7543,
  horse: 0x974528,
  gorilla: 0x413b42,
  capegroundsquirrel: 0xb08052,
  mouflon: 0x876246,
  rat: 0x896e63,
  platypus: 0x694332,
  'black-sheep': 0x453d48,
};
const flock: Record<string, number> = {
  ostrich: 0x322b34,
  pigeon: 0x77889a,
  quail: 0xb38559,
  hoopoe: 0xde9653,
  'barn-owl': 0xaa7142,
  greathornbill: 0x272538,
  turaco: 0x439041,
  'bird-of-paradise': 0xb04a30,
  bat: 0x503846,
  pterodactylus: 0x447670,
};
const fossils: Record<string, number> = {
  triceratops: 0x729576,
  stegosaurus: 0x488e8c,
  ankylosaurus: 0xa67d51,
};
export const meadowIds = new Set([...Object.keys(coats), ...Object.keys(flock), ...Object.keys(fossils)]);
export function meadow(root: T.Group, id: string, fine = true) {
  if (flock[id]) return avian(root, id, fine);
  const dino = !!fossils[id],
    c = coats[id] ?? fossils[id] ?? 0xa4673c,
    brown = blend(c, ink, 0.42),
    light = blend(c, milk, 0.55);
  const is = (...names: string[]) => names.includes(id);
  const wool = is('sheep', 'black-sheep', 'mouflon'),
    ram = id === 'mouflon',
    rhino = id === 'rhino',
    ele = id === 'elephant',
    cat = is('tiger', 'lion'),
    horse = is('horse', 'poitoudonkey', 'eland'),
    bull = id === 'highland-cow',
    pig = id === 'wild-boar',
    duck = id === 'platypus',
    ape = is('gorilla', 'proboscismonkey', 'aye-aye', 'tarsier');
  const small = !dino && !wool && !rhino && !ele && !cat && !horse && !bull && !pig;
  const h = horse ? 0.51 : small ? 0.226 : 0.366,
    thick = rhino || ele || wool ? 0.24 : small ? 0.164 : 0.186;
  const hide = (x: number, y: number, z: number) => {
    const stripe = sin(z * 49 + 0.96 * sin(17 * y) + x * 11);
    const base =
      id === 'tiger' && y > -0.025 && stripe > 0.39
        ? ink
        : id === 'tasmanian-devil' && z > 0.105 && z < 0.188
          ? milk
          : c;
    return blend(base, light, Math.max(0, -y * 5) + 0.09 * sin(19 * z + 8 * x));
  };
  const coat = dino ? 'scales' : 'pelt';
  const body = carve(
    root,
    coat,
    (f) => {
      f.body(
        hide,
        [
          [-0.39, 0.012, 0.006, 0.01],
          [-0.32, 0, 0.128, 0.146],
          [-0.18, 0.01, thick, thick],
          [0.086, 0, thick, thick * 0.98],
          [0.27, 0.034, thick * 0.74, thick * 0.81],
          [0.35, 0.073, 0.033, 0.045],
        ],
        32,
      );
      if (wool)
        for (let j = 0; j < (fine ? 63 : 20); j++) {
          const a = j * 2.4,
            b = (j / 63) * 2 - 1,
            z = fine ? b * 0.34 : ((j / 20) * 2 - 1) * 0.33;
          f.bulb(
            blend(c, light, 0.36 * cos(j)),
            sin(a) * (0.201 - z * z * 0.78),
            0.042 + cos(a) * 0.185,
            z,
            0.083,
            0.085,
            0.099,
            0,
            a,
            0,
            8,
          );
        }
      if (horse || bull)
        f.stem(
          c,
          [
            [0, 0, 0.175, 0.153],
            [0, 0.158, 0.276, 0.138],
            [0, 0.264, 0.353, 0.108],
          ],
          0.94,
          18,
        );
      if (horse)
        for (let j = 0; j < 12; j++)
          f.bulb(
            brown,
            0,
            0.151 + j * 0.018,
            0.102 + j * 0.014,
            0.053,
            0.095,
            0.058,
            0.29 * sin(j),
            0,
            -0.46,
            9,
          );
      if (id === 'gorilla')
        for (const s of sides) f.bulb(0x413a43, s * 0.125, 0.058, 0.151, 0.176, 0.178, 0.17);
      if (id === 'marmot') f.bulb(0xe1b77d, 0, -0.029, 0.201, 0.132, 0.134, 0.106);
      if (id === 'capegroundsquirrel')
        for (const s of sides)
          f.stem(milk, [
            [s * 0.124, 0.055, -0.265, 0.003],
            [s * 0.165, 0.043, -0.089, 0.012],
            [s * 0.16, 0.044, 0.129, 0.013],
            [s * 0.12, 0.044, 0.231, 0.004],
          ]);
      if (id === 'tasmanian-devil')
        f.stem(milk, [
          [-0.146, 0.019, 0.18, 0.012],
          [0, -0.057, 0.291, 0.021],
          [0.146, 0.019, 0.18, 0.012],
        ]);
      if (id === 'ankylosaurus')
        for (let j = 0; j < 7; j++)
          for (let l = -1; l <= 1; l++)
            f.bulb(
              0x78533e,
              l * 0.086,
              0.162 - l * l * 0.018,
              0.198 - j * 0.076,
              0.061,
              0.058,
              0.071,
              0,
              0,
              0,
              8,
            );
      if (dino)
        for (let i = 0; i < 11; i++) {
          const z = -0.272 + i * 0.046,
            r = (id === 'stegosaurus' ? 0.13 : 0.043) * sin((pi * (i + 1)) / 12);
          f.stem(
            id === 'stegosaurus' ? 0xe68943 : brown,
            [
              [0, 0.086, z, 0.037],
              [0, 0.2 + r * 0.55, z, 0.028],
              [0, 0.2 + r, z - 0.032, 0],
            ],
            0.75,
          );
        }
      if (id === 'gorilla') f.bulb(0x827b7a, 0, 0.081, -0.12, 0.174, 0.149, 0.21);
    },
    fine,
  );
  body.position.y = h;
  const long = horse || pig || rhino,
    primate = ape || id === 'koala',
    nose = long ? 0.308 : duck ? 0.278 : 0.192;
  const face = carve(
    body,
    coat,
    (f) => {
      if (id === 'lion')
        for (let j = 0; j < 16; j++)
          f.bulb(
            blend(0x72341f, 0xc06130, 0.45 + 0.3 * cos(j)),
            0.188 * sin((j * pi) / 8),
            0.203 * cos((j * pi) / 8),
            -0.05,
            0.092,
            0.119,
            0.123,
            (-j * pi) / 8,
            0,
            0,
            11,
          );
      const faceColor = wool ? 0x674636 : c;
      f.body(
        (x, y, z) =>
          id === 'tiger' && sin(64 * x + 2 * sin(y * 32)) > 0.55 && y > 0.04
            ? ink
            : blend(faceColor, light, Math.max(0, -y * 4)),
        [
          [-0.165, 0, 0.004, 0.003],
          [-0.091, 0.025, 0.14, 0.142],
          [0.047, 0.021, 0.164, 0.155],
          [0.129, 0, 0.139, 0.106],
          [nose, -0.039, 0.079, 0.069],
          [nose + 0.047, -0.042, 0.002, 0.005],
        ],
        32,
      );
      // Eye cups, brow ridges and muzzle all share the head pivot.
      for (const s of sides) {
        const x = long ? 0.131 : 0.116,
          z = long ? 0.119 : 0.109;
        f.bulb(
          blend(faceColor, brown, 0.19),
          s * x,
          0.044,
          z,
          small ? 0.044 : 0.037,
          small ? 0.048 : 0.042,
          0.043,
          0,
          s * 0.21,
          0,
          18,
        );
        if (fine) {
          f.stem(blend(brown, faceColor, 0.31), [
            [s * (x - 0.04), 0.078, z + 0.018, 0.003],
            [s * x, 0.083, z + 0.022, 0.011],
            [s * (x + 0.026), 0.063, z, 0.004],
          ]);
          if (!dino && !long && !duck && !ele) {
            for (let j = 0; j < 3; j++)
              f.bulb(
                brown,
                s * (0.035 + j * 0.016),
                -0.032 + (j % 2) * 0.011,
                nose + 0.039 - j * 0.002,
                0.0048,
              );
            f.stem(brown, [
              [0.002 * s, -0.024, nose + 0.034, 0.004],
              [s * 0.026, -0.046, nose + 0.041, 0.004],
              [s * 0.055, -0.039, nose + 0.038, 0.002],
            ]);
          }
        }
      }
      if (id === 'triceratops') f.bulb(brown, 0, 0.06, -0.105, 0.253, 0.237, 0.058, 0, 0, -0.34);
      for (const s of sides) {
        const r = ele ? 0.111 : primate ? 0.082 : horse || wool ? 0.055 : 0.043;
        if (!dino && id !== 'mole' && !duck) {
          const tall = horse || id === 'chinchilla',
            earY = ele ? 0.042 : wool ? 0.085 : 0.149;
          const x = (ele ? 0.19 : wool ? 0.187 : 0.134) * s;
          f.bulb(
            faceColor,
            x,
            earY,
            -0.035,
            r,
            tall ? 0.126 : ele ? 0.16 : r * 1.18,
            0.041,
            -s * (wool ? 1.2 : 0.52),
          );
          f.bulb(
            blend(faceColor, 0xf39a92, 0.5),
            x,
            earY,
            0.002,
            r * 0.64,
            tall ? 0.089 : ele ? 0.109 : r * 0.76,
            0.013,
            -s * (wool ? 1.2 : 0.52),
          );
        }
        if (wool) f.bulb(c, s * 0.062, 0.136, 0.041, 0.112, 0.069, 0.093);
        if (!is('mole', 'platypus') && !long)
          f.bulb(wool ? 0xbc8c65 : light, s * 0.042, -0.039, nose - 0.017, 0.069, 0.06, 0.061);
        const er = id === 'tarsier' ? 0.071 : id === 'mole' ? 0.018 : small ? 0.036 : 0.029;
        f.eye(s, long ? 0.144 : 0.129, 0.042, long ? 0.143 : 0.133, er, cat ? 0x908635 : 0x7d4926);
        if (!dino && !ele && !duck && fine)
          for (let i = 0; i < 3; i++)
            f.stem(
              0xe9cdad,
              [
                [0.058 * s, -0.04, nose + 0.014, 0.0023],
                [0.14 * s, -0.022 - i * 0.022, nose + 0.036, 0.0014],
                [0.22 * s, -0.018 - i * 0.038, nose + 0.044, 0],
              ],
              1,
              5,
            );
        if (ele || pig)
          f.stem(milk, [
            [s * 0.081, -0.062, 0.125, 0.026],
            [s * 0.111, -0.092, 0.223, 0.018],
            [s * 0.123, pig ? 0.03 : -0.042, 0.289, 0],
          ]);
        if (bull || id === 'eland' || id === 'triceratops')
          f.stem(milk, [
            [0.099 * s, 0.116, 0.03, 0.042],
            [s * (bull ? 0.227 : 0.137), 0.183, 0.07, 0.029],
            [s * (bull ? 0.297 : 0.15), 0.289, dino ? 0.294 : 0.008, 0],
          ]);
        if (ram)
          f.stem(0xcea877, [
            [s * 0.11, 0.1, -0.06, 0.045],
            [s * 0.2, 0.163, -0.058, 0.05],
            [s * 0.245, 0.074, 0.02, 0.047],
            [s * 0.211, -0.008, 0.077, 0.035],
            [s * 0.19, 0.033, 0.119, 0.007],
          ]);
        if (horse || pig || rhino || dino) f.bulb(ink, 0.044 * s, -0.011, nose + 0.028, 0.012, 0.016, 0.009);
      }
      if (rhino)
        f.stem(0xf1deb3, [
          [0, 0.051, 0.163, 0.047],
          [0, 0.134, 0.162, 0.022],
          [0, 0.174, 0.152, 0.001],
        ]);
      if (id === 'triceratops')
        f.stem(milk, [
          [0, 0.022, 0.163, 0.04],
          [0, 0.14, 0.239, 0],
        ]);
      if (id === 'koala' || id === 'gorilla') f.bulb(0x261e29, 0, 0.024, 0.211, 0.055, 0.065, 0.043);
      if (id === 'marmot' || id === 'rat' || id === 'chinchilla')
        for (const s of sides) f.bulb(milk, s * 0.012, -0.079, 0.211, 0.011, 0.023, 0.008);
      if (ape)
        for (const s of sides)
          f.bulb(
            id === 'gorilla' ? 0x272329 : 0xc29269,
            s * 0.071,
            0.091,
            0.105,
            0.079,
            0.03,
            0.042,
            -s * 0.27,
          );
      if (horse || pig) {
        f.bulb(pig ? 0x68413b : 0x63453b, 0, -0.049, 0.286, 0.096, 0.074, 0.089);
        for (const s of sides) f.bulb(ink, s * 0.044, -0.032, 0.364, 0.018, 0.016, 0.009);
      }
      if (duck) for (const s of sides) f.bulb(ink, 0.067 * s, -0.014, 0.34, 0.012, 0.005, 0.014);
      if (rhino)
        f.stem(0xdacbb1, [
          [0, 0.013, 0.241, 0.061],
          [0, 0.092, 0.257, 0.042],
          [0, 0.21, 0.284, 0],
        ]);
      if (ele)
        f.stem(
          c,
          [
            [0, 0, 0.143, 0.097],
            [0, -0.12, 0.234, 0.064],
            [0, -0.32, 0.292, 0.044],
            [0, -0.335, 0.406, 0.033],
            [0, -0.28, 0.438, 0.036],
          ],
          1,
          18,
        );
      else if (duck) f.bulb(0x453643, 0, -0.047, 0.283, 0.136, 0.043, 0.159);
      else if (!long && !dino && !is('gorilla', 'koala'))
        f.bulb(
          is('rat', 'mole') ? 0xcc7876 : ink,
          0,
          id === 'proboscismonkey' ? -0.036 : 0.005,
          nose + 0.034,
          0.039,
          id === 'proboscismonkey' ? 0.086 : 0.026,
          0.03,
        );
      if (bull)
        for (let j = -4; j <= 4; j++)
          f.bulb(0xae542e, j * 0.032, 0.139, 0.11, 0.029, 0.082 + 0.019 * sin(j), 0.032, 0.13 * j);
    },
    fine,
  );
  face.position.set(0, horse || bull ? 0.288 : small ? 0.095 : 0.128, 0.317);
  const legs: T.Mesh[] = [];
  for (const z of [-1, 1])
    for (const s of sides) {
      const l = h,
        r = rhino || ele ? 0.073 : id === 'gorilla' && z > 0 ? 0.084 : dino ? 0.065 : small ? 0.044 : 0.052;
      const foot = carve(
        body,
        coat,
        (f) => {
          f.stem(
            c,
            [
              [0, 0.041, 0, r],
              [0, -l * 0.21, -z * 0.027, r * 1.24],
              [0, -l * 0.51, -z * 0.035, r * 0.85],
              [0, -l * 0.81, 0.004, r * 0.71],
              [0, -l + 0.019, 0.016, r * 0.72],
            ],
            1,
            12,
          );
          f.bulb(horse || wool || bull ? ink : brown, 0, -l + 0.037, 0.033, r * 1.14, 0.037, r * 1.57);
          if (duck || id === 'mole') f.bulb(duck ? ink : 0xd38b77, 0, -l + 0.021, 0.066, 0.069, 0.019, 0.078);
          if (id === 'aye-aye' && z > 0) f.bulb(brown, 0, -l + 0.037, 0.129, 0.009, 0.01, 0.092);
          if (fine && !horse && !wool)
            for (let j = -1; j <= 1; j++)
              f.bulb(
                dino ? milk : light,
                j * r * 0.54,
                -l + 0.024,
                r * 1.52 + 0.015,
                r * 0.29,
                0.014,
                r * 0.42,
                0,
                0,
                0,
                7,
              );
        },
        fine,
      );
      foot.position.set(s * (thick * 0.73), 0, z * 0.21);
      legs.push(foot);
    }
  const tail = carve(
    body,
    coat,
    (f) => {
      const r = id === 'rat' ? 0.016 : dino || duck ? 0.107 : horse ? 0.054 : 0.029;
      f.stem(
        id === 'rat' ? 0xbe8478 : brown,
        [
          [0, 0, 0, r],
          [0, 0, -0.147, r],
          [0.034, dino ? 0.02 : horse ? -0.197 : 0.041, -0.24, r * 0.74],
          [
            0.052,
            dino ? 0.084 : horse ? -0.357 : small ? 0.165 : 0.006,
            dino ? -0.63 : horse ? -0.23 : -0.391,
            0.002,
          ],
        ],
        duck ? 0.29 : 1,
        12,
      );
      if (id === 'lion') f.bulb(0x61341c, 0.043, 0.003, -0.37, 0.04, 0.054, 0.073);
      if (id === 'tiger')
        for (let j = 0; j < 6; j++) {
          const u = j / 6;
          f.bulb(
            ink,
            0.047 * u,
            0.031 * sin(u * pi),
            -0.065 - 0.276 * u,
            0.031 - 0.013 * u,
            0.032 - 0.013 * u,
            0.012,
          );
        }
      if (id === 'rat' || id === 'tarsier')
        f.stem(id === 'rat' ? 0xc08580 : c, [
          [0.052, 0.165, -0.39, 0.007],
          [0.097, 0.184, -0.513, 0.006],
          [0.188, 0.173, -0.577, 0.001],
        ]);
      if (id === 'capegroundsquirrel' || id === 'chinchilla')
        f.stem(c, [
          [0, 0, 0, 0.023],
          [0, 0.118, -0.179, 0.056],
          [0, 0.314, -0.214, 0.083],
          [0, 0.477, -0.111, 0.049],
          [0, 0.512, -0.048, 0],
        ]);
      if (id === 'ankylosaurus') f.bulb(brown, 0.052, 0.082, -0.57, 0.071, 0.065, 0.112);
    },
    fine,
  );
  tail.position.set(0, 0.046, -0.302);
  tail.visible = !is('koala', 'gorilla', 'mole', 'marmot');
  return (t: number, moving: boolean, motion?:FourBehavior) => {
    const phase=motion?tau*motion.stridePhase(root.scale.x,h*1.55):t*(small?10:6);
    const gait=sin(phase),walk=motion?.walk??Number(moving);
    body.position.y=h+.013*walk*Math.abs(gait)+.006*(1-walk)*sin(2.54*t);
    face.rotation.set(
      moving ? 0.04 * gait : 0.071 + 0.13 * cos(t * 1.86),
      0.18 * sin(t * 1.23),
      0.048 * sin(t * 2.7),
    );
    tail.rotation.y = 0.42 * sin(t * (cat ? 2 : 3.7));
    legs.forEach((leg,j)=>{
      const side=j===0||j===3?1:-1;
      const swing=side*gait;
      leg.rotation.x=walk*.4*swing;
      leg.position.y=h*Math.cos(leg.rotation.x)-body.position.y+walk*.16*h*Math.max(0,-side*cos(phase));
    });
  };
}

function avian(root: T.Group, id: string, fine: boolean) {
  const c = flock[id],
    owl = id === 'barn-owl',
    horn = id === 'greathornbill',
    bat = id === 'bat',
    ptero = id === 'pterodactylus',
    ostrich = id === 'ostrich',
    hoop = id === 'hoopoe';
  const beak = horn || ptero ? 0.374 : hoop ? 0.245 : bat ? 0.055 : 0.1;
  const h = ostrich ? 0.56 : 0.24;
  const body = carve(
    root,
    'plume',
    (f) => {
      f.body(
        (x, y, z) => blend(c, milk, Math.max(0, -y * 4)),
        [
          [-0.351, 0.02, 0.015, 0.014],
          [-0.127, 0, 0.153, 0.16],
          [0.083, 0.011, 0.17, 0.203],
          [0.23, 0.046, 0.06, 0.083],
          [0.274, 0.064, 0.001, 0.001],
        ],
      );
      if (ostrich)
        f.stem(0xdebfa2, [
          [0, 0.02, 0.133, 0.068],
          [0, 0.27, 0.218, 0.042],
          [0, 0.56, 0.268, 0.044],
        ]);
      if (!bat)
        for (let j = -3; j <= 3; j++)
          f.bulb(
            id === 'bird-of-paradise' ? 0xd99633 : blend(c, ink, 0.45),
            j * 0.032,
            0.063,
            -0.339,
            0.039,
            0.025,
            id === 'bird-of-paradise' ? 0.47 : 0.162,
            0,
            -j * 0.106,
            0.14,
          );
    },
    fine,
  );
  const feet=sides.map(s=>{
    const foot=carve(body,'plume',f=>{
        f.stem(0x9d5a36, [
          [s * 0.079, 0, 0.01, 0.023],
          [s * 0.079, -h * 0.65, -0.027, 0.019],
          [s * 0.079, -h + 0.021, 0.014, 0.012],
        ]);
        for (let j = -1; j <= 1; j++)
          f.stem(0xc78342, [
            [s * 0.079, -h + 0.025, 0.014, 0.013],
            [s * 0.079 + j * 0.027, -h + 0.014, 0.072, 0.009],
            [s * 0.079 + j * 0.045, -h + 0.009, 0.107, 0],
          ]);
    },fine);
    return foot;
  });
  body.position.y = h;
  const head = carve(
    body,
    'plume',
    (f) => {
      f.bulb(id === 'pigeon' ? 0x447078 : c, 0, 0, 0, 0.149, 0.15, 0.148);
      for (const s of sides) {
        if (owl) f.bulb(milk, 0.056 * s, -0.008, 0.081, 0.104, 0.133, 0.061, s * -0.28);
        if (bat) {
          f.bulb(c, 0.099 * s, 0.127, 0, 0.061, 0.111, 0.027, -s * 0.39);
          f.bulb(0xb87470, 0.099 * s, 0.129, 0.019, 0.041, 0.086, 0.016, -s * 0.39);
          f.bulb(0x904c4c, 0.022 * s, -0.026, 0.134, 0.026, 0.026, 0.023);
        } else {
          f.bulb(
            owl ? 0x9e653b : blend(c, ink, 0.44),
            s * 0.072,
            0.011,
            owl ? 0.129 : 0.104,
            owl ? 0.054 : 0.041,
            owl ? 0.059 : 0.041,
            0.027,
          );
          if (fine)
            for (let j = 0; j < 7; j++) {
              const angle = -0.48 + (1.91 * j) / 6;
              f.bulb(
                owl ? 0xecce9a : blend(c, milk, 0.32),
                s * (0.067 + 0.051 * cos(angle)),
                0.011 + 0.055 * sin(angle),
                owl ? 0.119 : 0.086,
                0.012,
                0.015,
                0.024,
                0,
                s * 0.33,
                0,
                8,
              );
            }
        }
        f.eye(s, 0.072, 0.011, owl ? 0.141 : 0.119, owl ? 0.044 : 0.03, horn ? 0xe05938 : 0x804a28);
      }
      if (id === 'quail')
        for (const s of sides) f.bulb(milk, s * 0.096, 0.044, 0.11, 0.059, 0.014, 0.023, -s * 0.265);
      if (id === 'quail')
        f.stem(ink, [
          [0, 0.128, 0, 0.012],
          [0, 0.218, 0.019, 0.015],
          [0, 0.244, 0.078, 0.019],
          [0, 0.23, 0.123, 0.01],
        ]);
      if (hoop || id === 'turaco' || ptero)
        for (let j = 0; j < 6; j++)
          f.bulb(
            j % 2 ? c : blend(c, ink, 0.36),
            0,
            0.154 - j * 0.012,
            0.04 - 0.036 * j,
            0.025,
            0.109,
            0.026,
            0,
            0,
            -0.22 * j,
          );
      if (ptero)
        f.stem(0xca8353, [
          [0, 0.04, 0, 0.078],
          [0, 0.095, -0.163, 0.053],
          [0, 0.181, -0.444, 0],
        ]);
      f.stem(
        bat || hoop ? ink : 0xffb639,
        [
          [0, -0.024, 0.104, horn ? 0.082 : 0.047],
          [0, -0.042, 0.127 + beak * 0.55, horn ? 0.054 : 0.026],
          [0, -0.072, 0.151 + beak, 0],
        ],
        0.85,
        12,
      );
      if (horn) f.bulb(0xee8227, 0, 0.055, 0.219, 0.062, 0.046, 0.147, 0, 0, 0.16);
    },
    fine,
  );
  head.position.set(0, ostrich ? 0.588 : 0.201, ostrich ? 0.268 : 0.126);
  const wings = sides.map((s) => {
    const wing = carve(
      body,
      bat ? 'leather' : 'plume',
      (f) => {
        if (bat || ptero) {
          for (let j = 0; j < 5; j++) {
            const u = 0.16 + j * 0.166;
            f.stem(blend(c, ink, 0.3), [
              [0, 0, 0.1, 0.014],
              [0.5 * u * s * 0.53, 0.11 * sin(pi * 0.5 * u), 0.11 - 0.1 * u, 0.008],
              [
                u * s * 0.53,
                0.11 * sin(pi * u),
                0.124 - 0.18 * u - (1 - u) * (0.41 + 0.039 * cos(u * 29)),
                0.002,
              ],
            ]);
          }
          f.sheet(
            (x, y, z, u, v) => blend(c, 0xcc8472, 0.28 + 0.18 * cos(v * 24)),
            (u, v) => [
              u * s * 0.53,
              0.11 * sin(pi * u),
              0.124 - 0.18 * u - (1 - u) * v * (0.41 + 0.039 * cos(u * 29)),
            ],
            27,
            8,
          );
        } else
          for (let j = 0; j < 9; j++)
            f.bulb(
              hoop && j % 2 ? milk : blend(c, j < 4 ? milk : ink, 0.12 + j * 0.062),
              s * (0.195 + 0.067 * sin(j * 0.43)),
              0.018 - 0.01 * j,
              0.084 - 0.046 * j,
              0.273 - 0.003 * j,
              0.025,
              0.056,
              0,
              s * 0.048 * j,
              0,
              10,
            );
      },
      fine,
    );
    wing.position.set(0.11 * s, 0.049, 0.02);
    return wing;
  });
  return (t: number, moving: boolean, motion?:FourBehavior) => {
    const ground=id==='quail'||ostrich;
    const flap = !ground && (moving || bat);
    const phase=motion?tau*motion.stridePhase(root.scale.x,h*1.55):t*10;
    feet.forEach((foot,i)=>{
      const walk=ground?(motion?.walk??Number(moving)):0;
      foot.rotation.x=flap?.96:.4*sides[i]*sin(phase)*walk;
      foot.position.y=ground?walk*(.15*h*Math.max(0,-sides[i]*cos(phase))-h*(1-cos(foot.rotation.x))):0;
    });
    wings.forEach((m, i) => {
      m.rotation.y = sides[i] * (flap ? 0.07 : 1.26);
      m.rotation.z = sides[i] * (flap ? 0.69 * sin(7.6 * t) : -0.42 + 0.036 * sin(t * 4));
    });
    body.position.y = h + (flap ? 0.04 * sin(7.6 * t) : 0.006 * sin(t * 3));
    head.rotation.y = 0.31 * sin(t * 2);
    head.rotation.x = flap ? -0.08 : 0.19 * sin(t * 3);
  };
}
