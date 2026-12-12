import { type Design, type Form, ink, milk, sin, cos, pi, sides, blend } from './studio';

// Each lobe has its own leading edge, scalloped margin, veins and eyespots.
function swallowtail(f: Form, s: number, hind: boolean) {
  const tint = (x: number, y: number, z: number, u: number, v: number) => {
    const a = u + 0.021 * sin(8 * v + u * 7);
    const bands = Math.abs(sin(pi * (a * 7 + 0.17 * v)));
    const dot = Math.hypot((u - 0.36) * 0.98, v - 0.65);
    const spot = Math.hypot((u - 0.74) * 1.3, v - 0.72);
    if (hind && dot < 0.176) return dot < 0.042 ? milk : dot < 0.105 ? 0x1e1830 : dot < 0.144 ? 0x48c3ca : ink;
    if (!hind && spot < 0.118) return spot < 0.085 ? 0xffc870 : ink;
    if (v > 0.805 && v < 0.925 && bands > 0.55) return hind ? 0x80dfdc : milk;
    if (v > 0.765 || u < 0.04 || u > 0.96 || bands < 0.119 + 0.15 * (1 - v)) return 0x2a2035;
    return blend(0xffbd57, hind ? 0xd53759 : 0xe84f5a, 0.16 + 0.76 * v + 0.13 * sin(19 * u));
  };
  f.sheet(
    tint,
    (u, v) => {
      const a = hind ? -0.12 - u * 1.37 : 0.93 - u * 0.99;
      const l = hind
        ? 0.125 + 0.019 * sin(pi * u) + 0.047 * Math.exp(-260 * (u - 0.72) ** 2)
        : 0.18 + 0.056 * sin(pi * u) - u * 0.028;
      const d = (l + 0.004 * sin(14 * pi * u)) * v;
      return [
        s * (0.009 + d * cos(a)),
        0.024 * sin(pi * v) - 0.019 * u * v + (hind ? -0.008 : 0.006),
        d * sin(a) + (hind ? -0.021 : 0.012),
      ];
    },
    56,
    36,
    s < 0,
  );
}
function membrane(f: Form, s: number, dragon: boolean, hind: boolean) {
  const len = dragon ? (hind ? 0.172 : 0.192) : hind ? 0.081 : 0.113;
  f.sheet(
    (x, y, z, u, v) => {
      const ridge = sin(26 * v + 4 * sin(u * 3.8) + u * 8);
      if (dragon && v > 0.73 && v < 0.87 && u < 0.2) return 0x582f2c;
      if (u < 0.045 || u > 0.948 || v > 0.953 || Math.abs(ridge) < 0.12 || Math.abs(sin(9.42 * u + v)) < 0.11)
        return dragon ? 0x326979 : 0xad7640;
      return blend(dragon ? 0x6bcece : 0xeabb80, 0xfff8e5, 0.48 + 0.32 * sin(9 * v + u * 3.2));
    },
    (u, v) => {
      const l = v * len;
      const w = Math.pow(sin(pi * v), 0.62) * (dragon ? 0.022 : 0.028);
      return [
        s * (0.012 + l * (hind ? 0.93 : 1)),
        0.006 + 0.009 * sin(v * pi) + 0.004 * sin(u * pi),
        w * (1 - 2 * u) + l * (hind ? -0.46 : dragon ? 0.078 : -0.15) + (hind ? -0.01 : 0.014),
      ];
    },
    23,
    37,
    s > 0,
  );
}
export const insect: Design = (studio, root, n, fine) => {
  const butterfly = n === 4,
    dragon = n === 6,
    bee = n === 5;
  const key = 'insect' + n;
  studio.piece(root, key, fine, 'fur', (f) => {
    if (dragon) {
      f.body(
        (x, y, z, u, v) =>
          v < 0.71 && cos(z * 237) > 0.49 ? 0x1c364b : blend(0x16415b, 0x33cbca, 0.66 + y * 19),
        [
          [-0.248, 0, 0, 0],
          [-0.23, 0, 0.01, 0.01],
          [-0.16, 0.004, 0.007, 0.008],
          [-0.067, 0.001, 0.011, 0.01],
          [-0.016, 0.003, 0.019, 0.02],
          [0.02, 0.003, 0.018, 0.022],
          [0.045, 0, 0, 0],
        ],
        fine ? 24 : 12,
      );
      for (let i = 0; i < 7; i++)
        f.bulb(i < 5 ? 0x183a4c : 0x32c9c4, 0, 0.002, -0.052 - i * 0.027, 0.011, 0.011, 0.003);
    } else if (bee) {
      f.body(
        (x, y, z) =>
          z < -0.068
            ? ink
            : z < -0.048
              ? 0xe9a227
              : z < -0.032
                ? ink
                : z < -0.013
                  ? 0xffbe37
                  : z < 0.003
                    ? ink
                    : 0xd89325,
        [
          [-0.097, -0.014, 0, 0],
          [-0.08, -0.01, 0.021, 0.021],
          [-0.055, -0.004, 0.031, 0.029],
          [-0.027, 0, 0.032, 0.031],
          [-0.004, 0.002, 0.02, 0.02],
          [0.006, 0, 0, 0],
        ],
      );
      f.bulb(0x8d4e24, 0, 0.006, 0.018, 0.036, 0.037, 0.035);
      if (fine)
        for (let j = 0; j < 90; j++) {
          const x = sin(j * 2.4),
            y = cos(j * 2.4),
            z = ((j % 9) - 4) * 0.006,
            r = Math.sqrt(0.036 ** 2 - z * z);
          f.stem(
            j % 4 ? 0xeea933 : 0xffdf7c,
            [
              [r * x, 0.006 + r * y, z + 0.018, 0.0033],
              [(r + 0.009) * x, 0.006 + (r + 0.009) * y, z + 0.011, 0],
            ],
            1,
            4,
          );
        }
    } else {
      f.bulb(ink, 0, 0, -0.032, 0.012, 0.013, 0.068);
      f.bulb(0x593536, 0, 0, 0.014, 0.019, 0.02, 0.034);
      for (let j = 0; j < 7; j++) f.bulb(0xeab26a, 0, 0, -0.01 - j * 0.012, 0.0124, 0.0134, 0.002);
    }
    const z = dragon ? 0.041 : bee ? 0.063 : 0.052;
    f.bulb(ink, 0, 0.003, z, bee ? 0.03 : 0.022, 0.022, 0.022);
    for (const s of sides) {
      f.eye(
        s,
        bee ? 0.021 : 0.014,
        0.009,
        z + 0.006,
        bee ? 0.014 : dragon ? 0.016 : 0.009,
        dragon ? 0x21aaad : 0x634239,
      );
      if (!fine) continue;
      if (!dragon) {
        f.stem(ink, [
          [s * 0.006, 0.016, z + 0.014, 0.002],
          [s * 0.018, 0.038, z + 0.031, 0.0013],
          [s * 0.035, 0.043, z + 0.048, 0.0014],
        ]);
        f.bulb(butterfly ? 0xffbb4d : ink, s * 0.035, 0.043, z + 0.048, 0.003, 0.003, 0.006);
      }
      for (let j = 0; j < 3; j++) {
        const a = 0.035 - j * 0.029;
        f.stem(ink, [
          [s * 0.007, 0, 0.012, 0.003],
          [s * 0.035, -0.016, a, 0.002],
          [s * 0.043, -0.041, a - 0.012, 0.001],
          [s * 0.05, -0.047, a - 0.004, 0],
        ]);
        if (bee && j === 2) f.bulb(0xffaf11, s * 0.037, -0.023, a, 0.01, 0.015, 0.012);
      }
    }
  });
  const wings = sides.map((s) =>
    studio.piece(root, key + '/wing' + s, fine, 'wing', (f) => {
      for (const back of [false, true])
        if (butterfly) swallowtail(f, s, back);
        else membrane(f, s, dragon, back);
    }),
  );
  return (t, rare) => {
    const flap = butterfly
      ? rare
        ? 0.82 + 0.32 * sin(t * 2.8)
        : 0.42 + 0.87 * sin(15 * t)
      : dragon
        ? 0.14 + 0.14 * sin(t * 28)
        : 0.46 + 0.55 * sin(t * 44);
    wings.forEach((m, i) => (m.rotation.z = sides[i] * flap));
  };
};

export const gull: Design = (studio, root, n, fine) => {
  const white = 0xf6f4e7,
    slate = 0x8293a5,
    tip = 0x293349,
    beak = 0xf6ae24;
  const torso = studio.piece(root, 'gull', fine, 'fur', (f) => {
    f.body(
      (x, y, z) => blend(white, slate, (y - 0.023) * 19),
      [
        [-0.38, 0.036, 0, 0],
        [-0.29, 0.028, 0.067, 0.048],
        [-0.115, 0.003, 0.122, 0.105],
        [0.069, 0, 0.127, 0.134],
        [0.165, 0.04, 0.092, 0.117],
        [0.203, 0.089, 0.045, 0.074],
        [0.205, 0.105, 0, 0],
      ],
    );
    for (let i = -4; i <= 4; i++)
      f.bulb(
        i % 2 ? 0xdbdfe1 : white,
        0.022 * i,
        0.035 + 0.002 * Math.abs(i),
        -0.326,
        0.029,
        0.012,
        0.134,
        0,
        -i * 0.046,
        0.1,
        9,
      );
  });
  const head = studio.piece(torso, 'gull/head', fine, 'fur', (f) => {
    f.bulb(white, 0, 0.032, 0, 0.097, 0.105, 0.105, 0, 0, 0, 24);
    f.bulb(white, 0, -0.029, -0.022, 0.093, 0.106, 0.095);
    f.stem(
      beak,
      [
        [0, 0.023, 0.076, 0.036],
        [0, 0.012, 0.141, 0.024],
        [0, 0.007, 0.204, 0.015],
        [0, -0.012, 0.217, 0],
      ],
      0.83,
      14,
    );
    f.stem(
      0xe29828,
      [
        [0, -0.014, 0.062, 0.033],
        [0, -0.019, 0.17, 0.019],
        [0, -0.008, 0.206, 0],
      ],
      0.52,
    );
    for (const s of sides) {
      f.eye(s, 0.078, 0.04, 0.056, 0.016, 0xe19724);
      f.bulb(0xcb4325, 0.017 * s, -0.021, 0.162, 0.005, 0.009, 0.016);
      f.bulb(0x7f4620, 0.024 * s, 0.018, 0.126, 0.004, 0.003, 0.009);
    }
  });
  head.position.set(0, 0.115, 0.179);
  const feet = studio.piece(torso, 'webbed', fine, 'shell', (f) => {
    for (const s of sides) {
      f.stem(0xcc7629, [
        [s * 0.049, -0.072, -0.014, 0.011],
        [s * 0.06, -0.166, -0.044, 0.009],
        [s * 0.063, -0.241, 0.009, 0.007],
      ]);
      f.sheet(
        0xf49836,
        (u, v) => [
          s * 0.063 + 0.084 * (u - 0.5) * v,
          -0.241 - 0.01 * v,
          0.009 + v * (0.087 - 0.011 * sin(2 * pi * u) ** 2),
        ],
        10,
        4,
      );
      for (let i = -1; i <= 1; i++)
        f.stem(beak, [
          [s * 0.063, -0.238, 0.009, 0.007],
          [s * 0.063 + i * 0.042, -0.249, 0.095, 0.002],
        ]);
    }
  });
  const wings = sides.map((s) => {
    const part = studio.piece(torso, 'gull/wing' + s, fine, 'fur', (f) => {
      // Cambered leading edge. Fingered primaries and a pale trailing edge.
      f.sheet(
        (x, y, z, u, v) => (v > 0.89 ? white : u > 0.74 ? tip : slate),
        (u, v) => [
          s * 0.78 * u,
          0.096 * sin(u * pi) + 0.016 * sin(v * pi),
          0.052 - 0.175 * v * (1 - u * 0.53) - 0.22 * u * u + 0.061 * sin(u * pi),
        ],
        24,
        8,
        s < 0,
      );
      for (let j = 0; j < 13; j++) {
        const a = j / 13,
          x = 0.075 + 0.662 * a;
        const y = 0.095 * sin(a * pi) + 0.0018 * j,
          z = -0.092 - 0.148 * a * a;
        const r = 0.114 + 0.068 * a;
        f.bulb(
          j >= 9 ? tip : j % 2 ? 0xa3b2c1 : 0xb7c2cc,
          s * x,
          y,
          z,
          0.044,
          0.012,
          r,
          0,
          -s * (0.19 + 0.81 * a),
          -0.07,
          10,
        );
        if (j > 8)
          f.bulb(
            white,
            s * (x + 0.8 * r * sin(0.19 + 0.81 * a)),
            y - 0.009,
            z - 0.8 * r * cos(0.19 + 0.81 * a),
            0.016,
            0.006,
            0.026,
            0,
            -s * (0.19 + 0.81 * a),
            0,
            8,
          );
      }
    });
    part.position.set(s * 0.083, 0.043, 0.04);
    return part;
  });
  let last = -1,
    fold = 0;
  return (t, rare, moving, scared, special) => {
    const goal = rare && !special ? 1 : 0;
    fold = last < 0 ? goal : fold + (goal - fold) * (1 - Math.exp(-Math.max(0, t - last) * 6));
    last = t;
    torso.position.y = 0.252 * fold + 0.025 * sin(t * 5) * (1 - fold);
    head.rotation.y = 0.27 * sin(t * 1.6);
    head.rotation.x = 0.13 * sin(t * 2.1);
    feet.rotation.x = 1.32 * (1 - fold);
    wings.forEach((w, i) => {
      const s = sides[i];
      w.rotation.set(
        0,
        s * (0.02 + fold * 1.29),
        s * ((0.2 + 0.57 * sin(t * 5.7)) * (1 - fold) - 0.04 * fold),
        'YXZ',
      );
      w.scale.set(1 - 0.49 * fold, 1 - 0.4 * fold, 1 - 0.55 * fold);
    });
  };
};
