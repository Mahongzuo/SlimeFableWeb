import * as T from 'three';
import { carve, blend, sin, cos, sides, ink, milk, pi, tau } from './studio';
import type { Kit } from '../../whale-post/kit';
import { createPersonModel } from '../../home/people/model';
import { baseLook, type PersonLook } from '../../../content/people/types';
const brass = 0xe5b666,
  navy = 0x244664,
  sky = 0x79dada;
export function artisan(k: Kit, color: string, hat = true) {
  const east = k.s.island === 'cangque',
    reef = k.s.island === 'atlantis';
  const look: PersonLook = {
    ...baseLook,
    cloth: new T.Color(color).getHex(),
    trim: reef ? sky : brass,
    accent: reef ? milk : 0xb24b35,
    hair: east ? 'topknot' : reef ? 'waves' : 'curls',
    cap: hat && east ? 'straw' : 'none',
    dress: east ? 'cross-robe' : reef ? 'shawl' : 'jacket',
    accessory: east ? 'sash' : reef ? 'pendant' : 'scarf',
    age: east ? 'elder' : reef ? 'mature' : 'young',
    beard: east && hat ? 'pointed' : 'none',
    hairColor: east ? 0x554b45 : reef ? 0x30536b : 0x693d2b,
    presentation: reef ? 'feminine' : 'masculine',
    tool: hat ? (east ? 'brush' : reef ? 'prism' : 'compass') : 'none',
  };
  const p = createPersonModel({ id: 'post/' + k.s.id + '/' + k.s.island + color + hat, look });
  p.group.scale.setScalar(east ? 1.1 : reef ? 1.08 : 1);
  const head = p.group.getObjectByName('head')!;
  if (hat && !east)
    carve(head, reef ? 'mineral' : 'weave', (f) => {
      if (reef) {
        for (let i = -3; i <= 3; i++) {
          const a = i * 0.41;
          f.bulb(brass, 0.152 * sin(a), 0.217, 0.145 * cos(a), 0.041, 0.019, 0.014, 0, a);
          f.bulb(
            i === 0 ? sky : milk,
            0.151 * sin(a),
            0.246,
            0.15 * cos(a),
            0.014,
            i === 0 ? 0.046 : 0.022,
            0.015,
            -a * 0.38,
          );
        }
      } else {
        f.bulb(milk, 0, 0.303, -0.01, 0.198, 0.068, 0.165, 0.09);
        f.bulb(navy, 0, 0.258, 0, 0.161, 0.031, 0.155);
        f.bulb(navy, 0, 0.236, 0.129, 0.149, 0.013, 0.088);
        f.bulb(brass, 0, 0.262, 0.154, 0.022, 0.022, 0.008);
      }
    });
  k.root.add(p.group);
  k.motion = (t) => p.pose('ambient', t + (look.cloth % 13), true);
  k.cleanup = () => {
    head.traverse((m) => {
      if (m instanceof T.Mesh && m.userData.living) {
        m.geometry.dispose();
        m.material.dispose();
      }
    });
    p.dispose();
  };
}
export function courier(k: Kit) {
  const paper = 0xffebbf,
    umber = 0x8c4933;
  const body = carve(k.root, 'paper', (f) => {
    // Creased keel, folded throat and an upturned paired tail.
    for (const d of sides) {
      f.sheet(
        (x, y, z, u, v) => blend(0xc79659, paper, 0.44 + 0.44 * v),
        (u, v) => [
          d * 0.174 * (1 - Math.abs(2 * u - 1)) * (0.48 + 0.52 * v),
          -0.185 + v * 0.29 + 0.24 * Math.abs(u * 2 - 1),
          -0.47 + u * 0.812,
        ],
        6,
        1,
      );
      f.sheet(
        d < 0 ? 0xe8b966 : paper,
        (u, v) => [
          d * (0.014 + 0.079 * v + 0.09 * u),
          0.022 + 0.287 * u - 0.049 * v,
          -0.167 - 0.428 * u + 0.042 * v,
        ],
        1,
        1,
      );
    }
    f.body(
      paper,
      [
        [0.023, 0.032, 0.132, 0.096],
        [0.217, 0.11, 0.151, 0.142],
        [0.364, 0.145, 0.005, 0.005],
      ],
      6,
    );
    f.stem(
      0xe59737,
      [
        [0, 0.132, 0.277, 0.09],
        [0, 0.125, 0.397, 0.061],
        [0, 0.113, 0.53, 0],
      ],
      0.7,
      5,
    );
    for (const d of sides) {
      f.eye(d, 0.122, 0.158, 0.262, 0.027);
      f.stem(brass, [
        [d * 0.06, 0.125, -0.13, 0.012],
        [d * 0.176, 0.02, -0.08, 0.012],
        [d * 0.103, -0.153, -0.022, 0.011],
      ]);
      f.stem(umber, [
        [d * 0.049, -0.13, 0, 0.012],
        [d * 0.053, -0.225, -0.048, 0.009],
        [d * 0.05, -0.226, 0.03, 0],
      ]);
    }
  });
  const bag = carve(body, 'leather', (f) => {
    f.bulb(0x613124, 0, 0.073, 0, 0.171, 0.046, 0.114, 0, 0, 0, 10);
    f.bulb(umber, 0, 0, 0, 0.161, 0.104, 0.104, 0, 0, 0, 10);
    f.bulb(0xbb6b3b, 0, 0.046, -0.035, 0.164, 0.062, 0.093);
    f.bulb(brass, 0, 0.011, -0.125, 0.034, 0.032, 0.013);
    for (let i = -5; i <= 5; i++) f.bulb(milk, i * 0.022, 0.006, -0.11 + 0.004 * i * i, 0.006, 0.003, 0.004);
  });
  bag.position.set(0, 0.19, -0.121);
  const wings = sides.map((d) =>
    carve(body, 'paper', (f) => {
      for (let j = 0; j < 4; j++) {
        f.sheet(
          (x, y, z, u, v) => blend(j % 2 ? 0xefd395 : paper, 0xb57945, u ** 6 + 0.15 * v),
          (u, v) => [
            d * (0.104 + u * (0.58 - 0.058 * j)),
            0.043 + u * (0.25 - 0.03 * j) + 0.034 * sin(v * pi) * (1 - 0.62 * u),
            0.178 - (j + v) * 0.106 - u * (0.195 + 0.09 * j) + u * v * 0.068,
          ],
          9,
          4,
          d < 0,
        );
      }
    }),
  );
  k.motion = (t) => {
    wings.forEach((wing, i) => (wing.rotation.z = sides[i] * (0.44 * sin(t * 9) + 0.15 * sin(t * 4))));
    bag.rotation.x = 0.17 * sin(t * 8 - 0.7);
    body.rotation.x = 0.075 * sin(t * 8);
  };
}
export function leviathan(k: Kit, w: number) {
  const pivot = new T.Group();
  pivot.scale.setScalar(w);
  k.root.add(pivot);
  const body = carve(
    pivot,
    'wet',
    (f) => {
      f.body(
        (x, y, z) =>
          blend(blend(0x244887, 0x338aa3, 0.45 + 0.36 * sin(11 * z + 4 * x)), 0x9ce4d6, (-y - 0.045) * 20),
        [
          [-0.55, 0.014, 0.029, 0.018],
          [-0.38, 0.005, 0.095, 0.089],
          [-0.18, 0, 0.228, 0.178],
          [0.04, 0, 0.292, 0.2],
          [0.24, 0.004, 0.264, 0.176],
          [0.42, -0.008, 0.166, 0.124],
          [0.498, -0.018, 0.006, 0.006],
        ],
        64,
      );
      for (const s of sides) {
        f.eye(s, 0.206, 0.009, 0.343, 0.029, 0x41bbb7);
        f.stem(0x203357, [
          [s * 0.221, -0.026, 0.33, 0.002],
          [s * 0.171, -0.056, 0.406, 0.004],
          [s * 0.081, -0.056, 0.477, 0.003],
          [0, -0.05, 0.492, 0.002],
        ]);
        for (let j = 0; j < 8; j++) {
          const x = j * 0.018;
          f.stem(0x74c6c9, [
            [s * x, -0.078, 0.47 - x * 0.42, 0.001],
            [s * x * 1.27, -0.16 + x * 0.31, 0.285, 0.0025],
            [s * x * 1.45, -0.197 + x * 0.4, 0.08, 0.001],
          ]);
        }
      }
    },
    true,
    0x133985,
  );
  // Sample stars from the actual skin, along the flanks only. Keep the deck clear.
  const g = body.geometry,
    v = g.attributes.position;
  carve(
    pivot,
    'mineral',
    (f) => {
      for (let j = 0; j < (w > 10 ? 178 : 48); j++) {
        const q = (5 + ((j * 31) % 29)) * 64 + (j % 2 ? 32 : 0) + (((j * 13) % 16) - 5);
        const x = v.getX(q),
          y = v.getY(q),
          z = v.getZ(q);
        f.bulb(
          j % 4 ? sky : milk,
          x * 1.006,
          y * 1.006,
          z,
          j % 7 ? 0.0029 : 0.0055,
          undefined,
          undefined,
          0,
          0,
          0,
          6,
        );
      }
    },
    true,
    0x75dfff,
  );
  const fins = sides.map((s) => {
    const fin = carve(pivot, 'wet', (f) =>
      f.stem(
        (x, y) => (y < 0 ? 0x73bbcd : 0x2e639b),
        [
          [0, 0, 0, 0.042],
          [s * 0.103, -0.027, -0.013, 0.066],
          [s * 0.214, -0.075, -0.119, 0.044],
          [s * 0.275, -0.081, -0.19, 0],
        ],
        0.29,
        16,
      ),
    );
    fin.position.set(0.199 * s, -0.048, 0.086);
    return fin;
  });
  const tail = carve(pivot, 'wet', (f) => {
    for (const s of sides)
      f.stem(
        0x306594,
        [
          [0, 0, 0, 0.023],
          [s * 0.048, 0.004, -0.037, 0.062],
          [s * 0.144, 0.021, -0.092, 0.044],
          [s * 0.222, 0.04, -0.176, 0],
        ],
        0.32,
        18,
      );
  });
  tail.position.z = -0.532;
  k.motion = (t) => {
    tail.rotation.x = 0.35 * sin(t * 1.04);
    fins.forEach((m, i) => (m.rotation.z = sides[i] * 0.17 * sin(t * 0.94 - 0.4)));
  };
}
