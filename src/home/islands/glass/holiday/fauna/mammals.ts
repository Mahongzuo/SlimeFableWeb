import { type Design, type Form, blend, ink, milk, pi, sides, cos, sin, tau } from './studio';

const chestnut = 0x9b4728,
  rust = 0xc9632c;
function whiskers(f: Form, s: number, x: number, y: number, z: number, unit: number) {
  if (!f.fine) return;
  for (let i = 0; i < 7; i++) {
    const a = i * 0.77;
    f.stem(
      i % 3 ? 0xffeed8 : 0x795648,
      [
        [s * x, y + unit * 0.11 * cos(a), z + unit * 0.06 * sin(a), unit * 0.012],
        [s * (x + 0.53 * unit), y + unit * 0.27 * cos(a), z + unit * 0.15 * sin(a), unit * 0.009],
        [s * (x + unit * (0.78 + 0.26 * sin(i * 2))), y + unit * (0.42 * cos(a) - 0.13), z - unit * 0.17, 0],
      ],
      1,
      4,
    );
  }
}
export const squirrel: Design = (studio, root, n, fine) => {
  const body = studio.piece(root, 'red-squirrel', fine, 'fur', (f) => {
    f.body(
      (x, y, z, u) =>
        blend(0xf9d4a1, blend(rust, chestnut, 0.3 + 0.21 * sin(31 * u)), (0.51 + sin(u * tau)) * 5),
      [
        [-0.164, 0.128, 0, 0],
        [-0.131, 0.124, 0.069, 0.079],
        [-0.054, 0.118, 0.089, 0.104],
        [0.033, 0.141, 0.073, 0.089],
        [0.085, 0.183, 0.056, 0.071],
        [0.118, 0.2, 0, 0],
      ],
    );
    f.bulb(0xffe1b2, 0, 0.143, 0.065, 0.055, 0.093, 0.052, 0, 0, 0.29);
    for (const s of sides) {
      f.bulb(rust, 0.062 * s, 0.094, -0.063, 0.052, 0.079, 0.075, 0, 0, 0.39);
      f.bulb(chestnut, 0.068 * s, 0.023, -0.023, 0.032, 0.022, 0.081);
      if (fine)
        for (let j = -1; j <= 1; j++)
          f.bulb(0x6d362b, 0.068 * s + j * 0.013, 0.012, 0.048, 0.007, 0.009, 0.023);
    }
  });
  const head = studio.piece(body, 'red-squirrel/head', fine, 'fur', (f) => {
    f.body(
      (x, y, z, u) => blend(milk, blend(rust, 0x913821, y * 11), 0.5 + (y + 0.036 - 0.25 * z) * 36),
      [
        [-0.09, 0.001, 0, 0],
        [-0.053, 0.009, 0.068, 0.074],
        [0.004, 0.006, 0.086, 0.083],
        [0.062, -0.002, 0.071, 0.063],
        [0.102, -0.016, 0.043, 0.034],
        [0.119, -0.02, 0, 0],
      ],
    );
    for (const s of sides) {
      f.bulb(0xffdba0, s * 0.036, -0.034, 0.062, 0.048, 0.041, 0.042);
      f.bulb(0xfbe1ac, s * 0.059, 0.009, 0.057, 0.027, 0.032, 0.029);
      f.eye(s, 0.064, 0.014, 0.065, 0.021);
      f.bulb(0xa74628, s * 0.056, 0.077, -0.021, 0.032, 0.055, 0.022, -s * 0.32);
      f.bulb(0xf29c7b, s * 0.057, 0.085, -0.007, 0.019, 0.032, 0.011, -s * 0.29);
      if (fine) {
        for (let j = -2; j <= 2; j++)
          f.stem(
            j % 2 ? chestnut : 0x893523,
            [
              [s * 0.067 + j * 0.006, 0.11, -0.02, 0.006],
              [s * 0.08 + j * 0.009, 0.158 - 0.013 * Math.abs(j), -0.04, 0],
            ],
            1,
            5,
          );
        f.stem(
          ink,
          [
            [0, -0.033, 0.113, 0.0018],
            [s * 0.011, -0.044, 0.107, 0.0016],
            [s * 0.029, -0.034, 0.104, 0],
          ],
          1,
          4,
        );
      }
      whiskers(f, s, 0.039, -0.026, 0.101, 0.071);
    }
    f.bulb(0x46232a, 0, -0.012, 0.116, 0.019, 0.012, 0.012);
    f.bulb(0xe8a373, -0.004, -0.008, 0.125, 0.006, 0.003, 0.003);
  });
  head.position.set(0, 0.223, 0.107);
  const tail = studio.piece(body, 'squirrel/plume', fine, 'fur', (f) => {
    f.stem(
      (x, y, z, u, v) => blend(blend(0x743023, rust, 0.5 + 0.45 * sin(27 * u)), 0xffcc86, v ** 8),
      [
        [0, 0, 0, 0.035],
        [0, 0.028, -0.088, 0.062],
        [0, 0.119, -0.133, 0.081],
        [0, 0.225, -0.108, 0.084],
        [0, 0.276, -0.038, 0.057],
        [0, 0.258, 0.034, 0],
      ],
      0.99,
      24,
    );
    if (fine)
      for (let j = 0; j < 66; j++) {
        const a = j * 2.4,
          v = (j % 19) / 19,
          l = 0.064 * cos(a),
          p = pi * (v * 0.9 + 0.04);
        f.stem(
          j % 3 ? 0xcf652b : 0xfa9953,
          [
            [l, 0.128 - 0.106 * cos(p), -0.055 - 0.06 * sin(p), 0.017],
            [l * 1.24, 0.13 - 0.18 * cos(p + 0.22), -0.049 - 0.164 * sin(p + 0.22), 0],
          ],
          1,
          5,
        );
      }
  });
  tail.position.set(0, 0.118, -0.122);
  const paws = sides.map((s) => {
    const arm = studio.piece(body, 'paw' + s, fine, 'fur', (f) => {
      f.stem(rust, [
        [0, 0, 0, 0.025],
        [0.012 * s, -0.037, 0.022, 0.023],
        [-0.019 * s, -0.053, 0.072, 0.017],
        [-0.027 * s, -0.051, 0.098, 0],
      ]);
      f.bulb(0x703529, -0.022 * s, -0.051, 0.078, 0.017, 0.015, 0.023);
    });
    arm.position.set(0.061 * s, 0.181, 0.042);
    return arm;
  });
  const nut = studio.piece(body, 'pinecone', fine, 'shell', (f) => {
    f.bulb(0x673b25, 0, 0, 0, 0.037, 0.061, 0.037);
    for (let j = 0; j < (fine ? 27 : 8); j++) {
      const a = j * 2.4,
        y = j / 27 - 0.5,
        r = 0.034 * cos(2.54 * y);
      f.bulb(j % 3 ? 0xbb7038 : 0xdd9056, r * cos(a), 0.109 * y, r * sin(a), 0.013, 0.018, 0.012, 0, 0, 0, 7);
    }
  });
  nut.position.set(0, 0.125, 0.148);
  return (t, rare, moving, scared, special) => {
    nut.visible = rare && special;
    const step = moving ? sin(t * 14) : 0;
    body.position.y = 0.005 * Math.abs(step);
    head.rotation.set(0.085 * sin(t * 4) + (rare ? 0.13 : 0), 0.29 * sin(t * 2), 0.071 * sin(t * 3));
    tail.rotation.set(
      moving ? -0.65 + 0.13 * step : 0.055 * sin(t * 4),
      0.18 * sin(3 * t),
      0.12 * sin(t * 2.5),
    );
    paws.forEach((m, i) => (m.rotation.x = rare ? 0 : 0.76 + 0.31 * step * sides[i]));
  };
};

function muzzle(f: Form, length: number, width: number, scale: number, coat: number, otter = false) {
  for (const s of sides) {
    f.bulb(coat, width * 0.47 * s, 0, length, width * 0.69, width * 0.62, width * 0.64);
    if (f.fine) {
      for (let j = 0; j < 8; j++) {
        const a = j * 2.4;
        f.bulb(
          0x674d41,
          s * width * (0.53 + 0.28 * cos(a)),
          width * 0.31 * sin(a),
          length + width * 0.56,
          width * 0.037,
        );
      }
      whiskers(f, s, 0.84 * width, 0, length + 0.35 * width, width * 1.47);
      f.stem(ink, [
        [0, -width * 0.06, length + 0.51 * width, 0.003],
        [s * width * 0.19, -0.4 * width, length + 0.52 * width, 0.003],
        [s * width * 0.67, -width * 0.34, length + 0.53 * width, 0],
      ]);
    }
  }
  f.bulb(0x241e25, 0, width * 0.31, length + 0.49 * width, scale, 0.64 * scale, 0.52 * scale);
  f.bulb(
    0x887478,
    -scale * 0.16,
    width * 0.31 + 0.39 * scale,
    length + width * 0.49 + scale * 0.37,
    0.31 * scale,
    0.111 * scale,
    0.11 * scale,
  );
  if (!otter)
    for (const s of sides)
      f.bulb(
        0x0f1014,
        0.44 * scale * s,
        width * 0.3,
        length + width * 0.49 + scale * 0.4,
        scale * 0.13,
        scale * 0.29,
        scale * 0.15,
        s * 0.56,
      );
}

export const pinniped: Design = (studio, root, n, fine) => {
  const lion = n === 9,
    k = lion ? 'sea-lion' : 'seal',
    back = lion ? 0x462e29 : 0x596367,
    bib = lion ? 0xc09565 : 0xe6d7ba;
  const coat = (x: number, y: number, z: number, u: number, v: number) => {
    let c = blend(bib, back, 0.41 + 0.62 * sin(tau * u) + 0.069 * sin(20 * z + 4 * u));
    if (!lion && sin(27 * z + 2 * cos(49 * x)) * cos(47 * x + 1.3 * sin(y * 47)) * cos(y * 25) > 0.51)
      c = blend(c, 0x222e39, 0.82);
    return c;
  };
  const torso = studio.piece(root, k, fine, 'wet', (f) => {
    f.body(
      coat,
      lion
        ? [
            [-0.94, 0, 0, 0],
            [-0.79, 0, 0.095, 0.085],
            [-0.4, -0.022, 0.17, 0.148],
            [0.005, 0, 0.228, 0.215],
            [0.296, 0.055, 0.207, 0.23],
            [0.49, 0.207, 0.16, 0.21],
            [0.566, 0.389, 0.137, 0.18],
            [0.648, 0.488, 0.118, 0.139],
            [0.712, 0.53, 0, 0],
          ]
        : [
            [-0.755, -0.033, 0, 0],
            [-0.642, -0.023, 0.091, 0.092],
            [-0.332, 0.015, 0.197, 0.18],
            [-0.07, 0.002, 0.249, 0.228],
            [0.191, 0.008, 0.237, 0.22],
            [0.402, 0.045, 0.179, 0.188],
            [0.547, 0.086, 0.152, 0.152],
            [0.611, 0.08, 0, 0],
          ],
      56,
    );
  });
  const head = studio.piece(torso, k + '/head', fine, 'wet', (f) => {
    f.body(
      (x, y, z, u) => blend(bib, lion ? 0x5a3828 : 0x8f9387, 0.5 + 3.9 * y - 0.6 * z + 0.042 * sin(61 * x)),
      [
        [-0.177, 0, 0, 0],
        [-0.12, 0.009, 0.113, 0.113],
        [-0.02, 0.014, 0.162, 0.155],
        [0.069, 0.009, 0.151, 0.139],
        [0.142, -0.009, 0.112, 0.101],
        [lion ? 0.229 : 0.187, -0.015, 0, 0],
      ],
    );
    const length = lion ? 0.22 : 0.169;
    for (const s of sides) {
      f.eye(s, 0.098, 0.046, 0.111, lion ? 0.025 : 0.034, 0x443738);
      if (lion) f.bulb(0x543426, s * 0.149, 0.015, -0.036, 0.022, 0.043, 0.024, 0, 0, -0.45);
    }
    muzzle(f, length, 0.077, 0.042, lion ? 0x9c7856 : 0xe5d4b2);
  });
  head.position.set(0, lion ? 0.513 : 0.105, lion ? 0.651 : 0.532);
  const fins = sides.map((s) => {
    const fin = studio.piece(torso, k + '/fore' + s, fine, 'wet', (f) => {
      f.stem(
        back,
        [
          [0, 0, 0, 0.093],
          [s * 0.129, -0.033, -0.074, 0.116],
          [s * 0.23, -0.04, -0.22, 0.074],
          [s * 0.26, -0.043, -0.351, 0],
        ],
        0.31,
        14,
      );
      if (fine)
        for (let j = 0; j < 4; j++)
          f.stem(
            blend(back, ink, 0.3),
            [
              [s * (0.165 + j * 0.024), -0.046, -0.161, 0.019],
              [s * (0.175 + 0.029 * j), -0.045, -0.316 - 0.01 * j, 0],
            ],
            0.55,
          );
    });
    fin.position.set(s * 0.173, lion ? 0 : -0.056, 0.208);
    return fin;
  });
  const flukes = studio.piece(torso, k + '/hind', fine, 'wet', (f) => {
    for (const s of sides) {
      f.stem(
        back,
        [
          [0, 0, 0, 0.056],
          [s * 0.049, 0.011, -0.082, 0.067],
          [s * 0.111, 0, -0.199, 0.048],
          [s * 0.16, -0.011, -0.26, 0],
        ],
        0.42,
        12,
      );
    }
  });
  flukes.position.z = lion ? -0.83 : -0.688;
  const marks = lion
    ? null
    : studio.piece(head, 'seal/mark', fine, 'fur', (f) => {
        for (const s of sides)
          for (let i = 0; i < 3; i++)
            f.bulb(milk, s * (0.049 + 0.018 * i), 0.131 - i * 0.008, 0.078, 0.012, 0.009, 0.012);
      });
  return (t, rare, moving, scared, unlocked) => {
    if (marks) marks.visible = unlocked;
    const swim = moving || lion || !rare,
      phase = t * (scared ? 6 : 3.5);
    flukes.rotation.x = 0.32 * sin(phase);
    fins.forEach((m, i) => {
      m.rotation.z = sides[i] * (swim ? -0.14 + 0.52 * cos(phase) : -0.24);
      m.scale.z = lion ? 1.34 : 0.82;
    });
    head.rotation.set(0.074 * sin(t * 2.4) - (swim ? 0 : 0.21), 0.24 * sin(t * 1.73), 0.09 * sin(2 * t));
  };
};

export const otter: Design = (studio, root, n, fine) => {
  const coat = 0x614033;
  const torso = studio.piece(root, 'otter', fine, 'fur', (f) => {
    f.body(
      (x, y, z) => blend(0x432d29, 0x94664a, 0.44 + 2.3 * y + 0.21 * cos(z * 16)),
      [
        [-0.5, 0.07, 0, 0],
        [-0.383, 0.079, 0.102, 0.098],
        [-0.18, 0.084, 0.145, 0.135],
        [0.151, 0.097, 0.153, 0.153],
        [0.296, 0.104, 0.11, 0.108],
        [0.34, 0.124, 0, 0],
      ],
    );
    for (const s of sides) f.bulb(0x392527, 0.087 * s, 0.116, -0.427, 0.053, 0.031, 0.114, 0, -s * 0.25, 0.34);
    f.stem(coat, [
      [0, 0.03, -0.415, 0.059],
      [0, -0.032, -0.525, 0.04],
      [0.084, -0.011, -0.65, 0],
    ]);
  });
  const head = studio.piece(torso, 'otter/head', fine, 'fur', (f) => {
    f.bulb(
      (x, y, z) => blend(0x725140, 0xd8b28a, 0.38 + z * 4.5 + y * 2),
      0,
      0,
      0,
      0.147,
      0.131,
      0.127,
      0,
      0,
      0,
      32,
    );
    for (const s of sides) {
      f.bulb(coat, s * 0.126, 0.057, -0.022, 0.034, 0.039, 0.03);
      f.bulb(0x442621, s * 0.132, 0.055, 0, 0.02, 0.025, 0.013);
      f.eye(s, 0.077, 0.032, 0.089, 0.021);
    }
    muzzle(f, 0.121, 0.062, 0.033, 0xf0d8ae, true);
  });
  head.position.set(0, 0.192, 0.342);
  const paws = studio.piece(torso, 'otter/paws', fine, 'fur', (f) => {
    for (const s of sides) {
      f.stem(coat, [
        [0.117 * s, -0.116, 0.023, 0.039],
        [0.152 * s, -0.034, 0.042, 0.046],
        [0.07 * s, 0.013, 0, 0.044],
        [0.037 * s, 0.018, 0, 0.024],
      ]);
      for (let j = -1; j <= 1; j++) f.bulb(0x422927, s * 0.049, 0.026, j * 0.018, 0.027, 0.022, 0.012);
    }
    f.bulb(0xbcc4b9, 0, 0.004, 0, 0.065, 0.048, 0.06);
    for (let i = -3; i <= 3; i++)
      f.bulb(0xffd8a5, i * 0.011, -0.058, -0.073, 0.009, 0.037, 0.067, 0, i * 0.127);
  });
  paws.position.set(0, 0.245, 0.091);
  return (t, rare) => {
    head.rotation.set(-0.62 + 0.09 * sin(2 * t), 0.13 * sin(1.7 * t), 0.12 * cos(1.8 * t));
    paws.rotation.x = rare ? 0.48 * sin(7 * t) : -0.17;
    paws.position.y = 0.245 + (rare ? 0.041 * Math.abs(sin(7 * t)) : 0.01);
  };
};
