import { type Design, blend, ink, milk, sides, cos, sin, pi, tau } from './studio';

function mosaic(x: number, z: number) {
  const j = Math.round(z / 0.866),
    a = x - 0.5 * (j % 2),
    b = z - j * 0.866,
    u = a - Math.round(a);
  const d = Math.max(Math.abs(u), Math.abs(u) * 0.5 + Math.abs(b) * 0.866);
  return d > 0.46
    ? 0xe6cf87
    : blend(0x4d5028, 0xb99141, 0.36 + 0.29 * cos(29 * d) + 0.18 * sin(x * 6.32 + z * 3));
}
export const turtle: Design = (studio, root, n, fine) => {
  studio.piece(root, 'turtle', fine, 'shell', (f) => {
    f.bulb(0xe3bd76, 0, -0.034, 0, 0.291, 0.077, 0.382, 0, 0, 0, 24);
    f.bulb(
      (x, y, z) => (y < 0.022 ? 0xe4b461 : mosaic(x * 7, z * 6)),
      0,
      0,
      0,
      0.316,
      0.164,
      0.412,
      0,
      0,
      0,
      76,
    );
    for (let j = 0; j < 32; j++) {
      const a = (j * tau) / 32;
      f.bulb(
        j % 2 ? 0xb68c40 : 0x968044,
        0.304 * cos(a),
        -0.002,
        0.397 * sin(a),
        0.047,
        0.023,
        0.037,
        0,
        -a,
        0,
        9,
      );
    }
  });
  const head = studio.piece(root, 'turtle/head', fine, 'shell', (f) => {
    f.body(
      (x, y, z) => (y < -0.015 ? 0xf9da94 : mosaic(x * 22, z * 19)),
      [
        [-0.114, 0, 0, 0],
        [0, 0, 0.066, 0.068],
        [0.098, 0.027, 0.094, 0.092],
        [0.161, 0.024, 0.081, 0.076],
        [0.21, 0.015, 0, 0],
      ],
    );
    for (const s of sides) {
      f.eye(s, 0.066, 0.045, 0.148, 0.019);
      f.stem(
        ink,
        [
          [0, -0.012, 0.209, 0.002],
          [0.045 * s, -0.017, 0.194, 0.003],
          [0.079 * s, -0.004, 0.155, 0],
        ],
        1,
        5,
      );
      f.bulb(ink, 0.019 * s, 0.045, 0.203, 0.005);
    }
  });
  head.position.set(0, 0.011, 0.36);
  const fins = sides.map((s) => {
    const m = studio.piece(root, 'turtle/fins' + s, fine, 'shell', (f) => {
      const pattern = (x: number, y: number, z: number) => mosaic(x * 29, z * 24);
      f.stem(
        pattern,
        [
          [0, 0, 0, 0.057],
          [s * 0.111, 0.014, 0.022, 0.084],
          [s * 0.231, -0.01, -0.006, 0.079],
          [s * 0.337, -0.053, -0.109, 0.047],
          [s * 0.392, -0.068, -0.19, 0],
        ],
        0.36,
        24,
      );
      f.stem(
        pattern,
        [
          [-0.068 * s, 0, -0.407, 0.064],
          [0.014 * s, 0, -0.508, 0.06],
          [0.057 * s, 0.02, -0.587, 0],
        ],
        0.42,
        17,
      );
    });
    m.position.set(0.184 * s, -0.028, 0.208);
    return m;
  });
  return (t, rare) => {
    fins.forEach((m, i) => (m.rotation.z = sides[i] * (sin(t * 2.4) * 0.56 - 0.17)));
    head.rotation.x = (rare ? -0.39 : 0) + 0.077 * cos(t * 2);
  };
};
export const crab: Design = (studio, root, n, fine) => {
  const red = 0xaa3827,
    coral = 0xe26d37;
  const body = studio.piece(root, 'crab', fine, 'shell', (f) => {
    f.bulb(
      (x, y, z) => blend(red, coral, 0.36 + y * 7 + 0.24 * sin(x * 95) * cos(z * 95)),
      0,
      0,
      0,
      0.145,
      0.059,
      0.109,
      0,
      0,
      0,
      30,
    );
    f.bulb(0xf6af69, 0, -0.021, 0, 0.126, 0.046, 0.096);
    for (const s of sides) {
      for (let i = 0; i < 5; i++)
        f.bulb(red, s * (0.115 + 0.022 * sin(i * 0.78)), 0.016, -0.047 + i * 0.023, 0.022, 0.012, 0.021);
      f.stem(red, [
        [s * 0.049, 0.027, 0.071, 0.016],
        [s * 0.056, 0.083, 0.1, 0.012],
      ]);
      f.eye(s, 0.056, 0.087, 0.103, 0.017, 0x3a1b12);
      if (fine)
        for (let i = 0; i < 21; i++) {
          const x = s * (0.04 + 0.056 * sin(i * 2.4)),
            z = 0.064 * cos(i);
          f.bulb(0xffbe82, x, 0.058 * Math.sqrt(1 - (x / 0.145) ** 2 - (z / 0.109) ** 2), z, 0.004);
        }
    }
  });
  const arms = sides.map((s) => {
    const m = studio.piece(body, 'pincer' + s, fine, 'shell', (f) => {
      f.stem(red, [
        [0, 0, 0, 0.026],
        [s * 0.108, 0.016, 0.021, 0.029],
        [s * 0.085, 0.032, 0.093, 0.023],
      ]);
      f.bulb(coral, s * 0.07, 0.044, 0.109, 0.051, 0.048, 0.043);
      for (const d of sides)
        f.stem(
          (x, y, z) => (z > 0.17 ? milk : red),
          [
            [s * 0.054, 0.045 + d * 0.023, 0.136, 0.022],
            [s * 0.033, 0.04 + d * 0.028, 0.168, 0.014],
            [s * 0.014, 0.038 + d * 0.013, 0.194, 0],
          ],
        );
    });
    m.position.set(0.081 * s, 0, 0.056);
    return m;
  });
  const feet = sides.map((s) =>
    studio.piece(body, 'crab/feet' + s, fine, 'shell', (f) => {
      for (let i = 0; i < 4; i++) {
        const z = i * 0.041 - 0.068,
          x = 0.218 + 0.029 * sin(i);
        f.stem(
          (x, y) => (y < -0.064 ? ink : coral),
          [
            [0.099 * s, 0, z, 0.02],
            [x * s, 0.039, z * 1.83, 0.014],
            [s * (x + 0.039), -0.009, z * 2.27, 0.011],
            [s * (x + 0.066), -0.091, z * 2.53, 0],
          ],
        );
        f.bulb(red, x * s, 0.039, z * 1.83, 0.017);
      }
    }),
  );
  return (t, rare, moving) => {
    body.position.y = 0.088 + 0.004 * sin(t * 5);
    arms.forEach((m, i) => (m.rotation.x = rare ? -0.68 + 0.29 * cos(t * 6 + i) : 0.065 * sin(t * 3)));
    feet.forEach((m, i) => (m.rotation.y = moving ? 0.132 * sides[i] * sin(t * 19) : 0));
  };
};
export const star: Design = (studio, root, n, fine) => {
  const body = studio.piece(root, 'star', fine, 'shell', (f) => {
    const radial = (a: number) => 0.087 + 0.18 * Math.pow(0.5 + 0.5 * cos(5 * a), 2.8);
    const height = (r: number) => 0.007 + 0.047 * Math.sqrt(1 - r);
    f.sheet(
      (x, y, z, u, v) => blend(0xa72347, 0xff854e, 0.5 + 0.44 * cos(10 * pi * u) + 0.21 * v),
      (u, v) => {
        const a = u * tau,
          r = radial(a) * v;
        return [r * cos(a), height(v), r * sin(a)];
      },
      120,
      12,
    );
    if (fine)
      for (let j = 0; j < 5; j++) {
        const a = (j * tau) / 5;
        for (let i = 1; i < 15; i++)
          for (let k = -1; k <= 1; k++) {
            const t = i / 15,
              r = 0.267 * t,
              d = k * (1 - t) * 0.031;
            f.bulb(
              k ? 0xffb686 : 0xffe8bb,
              r * cos(a) + d * sin(a),
              height(t) - 0.004 * Math.abs(k),
              r * sin(a) - d * cos(a),
              0.008 - 0.004 * t,
              0.007 - 0.003 * t,
              0.008 - 0.004 * t,
              0,
              0,
              0,
              6,
            );
          }
      }
  });
  return (t, rare) => {
    body.scale.y = 1 + (rare ? 0.15 : 0.034) * sin(2.1 * t);
  };
};
