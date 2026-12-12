import { Form } from '../../home/islands/glass/holiday/fauna/studio';

// Atlas scenes own a separate Three runtime. Transfer only vertex data into it.
function shape(T: any, parent: any, draw: (f: Form) => void, wet = false) {
  const f = new Form(true);
  draw(f);
  const raw = f.finish();
  const g = new T.BufferGeometry();
  for (const key of ['position', 'normal', 'color'])
    g.setAttribute(key, new T.BufferAttribute(raw.getAttribute(key).array, 3));
  g.setIndex(new T.BufferAttribute(raw.index!.array, 1));
  raw.dispose();
  const mesh = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: wet ? 0.33 : 0.83, side: T.DoubleSide }),
  );
  parent.add(mesh);
  return mesh;
}

export function roofCat(root: any, T: any, coat: number) {
  const stripe = coat === 0xdedacf ? 0x8d8684 : 0xa64a22,
    cream = 0xfff2d9;
  const body = shape(T, root, (f) => {
    f.body(
      (x, y, z) => (y < 0.3 ? cream : y > 0.39 && Math.cos(z * 45 + x * 11) > 0.5 ? stripe : coat),
      [
        [-0.343, 0.335, 0.01, 0.01],
        [-0.265, 0.33, 0.138, 0.149],
        [-0.14, 0.324, 0.161, 0.17],
        [0.03, 0.327, 0.14, 0.144],
        [0.172, 0.38, 0.146, 0.18],
        [0.26, 0.429, 0.084, 0.12],
        [0.293, 0.43, 0.01, 0.02],
      ],
    );
    f.bulb(
      (x, y, z) => (y < 0.495 || (Math.abs(x) < 0.028 && z > 0.402) ? cream : coat),
      0,
      0.548,
      0.28,
      0.2,
      0.173,
      0.178,
      0,
      0,
      0,
      26,
    );
    for (const s of [-1, 1]) {
      f.stem(
        coat,
        [
          [s * 0.1, 0.624, 0.269, 0.097],
          [s * 0.135, 0.713, 0.259, 0.066],
          [s * 0.169, 0.797, 0.264, 0.008],
        ],
        0.61,
        16,
      );
      f.stem(
        0xe39c8b,
        [
          [s * 0.119, 0.669, 0.319, 0.036],
          [s * 0.147, 0.731, 0.298, 0.025],
          [s * 0.163, 0.777, 0.285, 0.003],
        ],
        0.4,
        10,
      );
      f.eye(s, 0.086, 0.565, 0.434, 0.035, 0x6d9e80);
      f.bulb(cream, s * 0.038, 0.506, 0.442, 0.055, 0.041, 0.036);
      for (let j = 0; j < 3; j++) {
        f.stem(
          cream,
          [
            [s * 0.054, 0.504, 0.469, 0.0026],
            [s * 0.143, 0.517 - 0.011 * j, 0.48, 0.002],
            [s * 0.226, 0.529 - 0.031 * j, 0.466, 0.0004],
          ],
          1,
          5,
        );
        f.bulb(
          stripe,
          s * (0.049 + j * 0.025),
          0.68 - j * 0.009,
          0.385 - j * 0.001,
          0.008,
          0.035,
          0.008,
          -s * 0.24,
          0,
          -0.88,
        );
      }
    }
    f.bulb(0x8d4747, 0, 0.526, 0.472, 0.024, 0.015, 0.014);
    f.stem(cream, [
      [0, 0.42, 0.204, 0.08],
      [0, 0.35, 0.24, 0.068],
      [0, 0.245, 0.241, 0.01],
    ]);
  });
  const tail = shape(T, root, (f) =>
    f.stem(
      (x, y, z, u, v) => (v > 0.91 ? cream : Math.cos(v * 29) > 0.32 ? stripe : coat),
      [
        [0, 0, 0, 0.04],
        [0.06, 0.063, -0.13, 0.054],
        [0.095, 0.21, -0.188, 0.049],
        [0.1, 0.369, -0.187, 0.045],
        [0.073, 0.45, -0.12, 0.039],
        [0.043, 0.45, -0.062, 0.007],
      ],
      1,
      15,
    ),
  );
  tail.position.set(0, 0.335, -0.24);
  const legs: any[] = [];
  for (const s of [-1, 1])
    for (const end of [-1, 1]) {
      const leg = shape(T, root, (f) => {
        f.stem(
          (x, y) => (y < -0.218 ? cream : coat),
          [
            [0, 0.05, 0, 0.045],
            [0, -0.028, 0, end < 0 ? 0.082 : 0.064],
            [0, -0.141, -0.024, 0.05],
            [0, -0.275, 0.004, 0.035],
          ],
          1,
          12,
        );
        f.bulb(cream, 0, -0.267, 0.026, 0.05, 0.034, 0.065);
      });
      leg.position.set(0.102 * s, 0.301, 0.187 * end);
      legs.push(leg);
    }
  root.userData.stride = (t: number) => {
    tail.rotation.z = 0.38 * Math.sin(t * 0.76);
    body.position.y = 0.009 * Math.sin(t * 2);
    legs.forEach((m, i) => {
      m.rotation.x = (i === 0 || i === 3 ? 1 : -1) * 0.36 * Math.sin(t);
      m.position.y = 0.301 + 0.015 * Math.abs(Math.sin(t));
    });
  };
}
export function pondCarp(root: any, T: any, index: number) {
  const paint = index % 3 === 2 ? 0xe4ab39 : 0xca4427;
  const fish = shape(
    T,
    root,
    (f) => {
      f.body(
        (x, y, z) =>
          y < -0.056
            ? 0xfff0d7
            : Math.sin(14 * z + 3 * index + 7 * x) + Math.cos(14 * x + 7 * y) > 0.58
              ? paint
              : 0xf7e5c3,
        [
          [-0.443, 0, 0.026, 0.043],
          [-0.302, 0.01, 0.061, 0.089],
          [-0.087, 0.013, 0.129, 0.151],
          [0.123, 0.018, 0.151, 0.171],
          [0.33, 0.006, 0.115, 0.122],
          [0.48, -0.011, 0.028, 0.025],
        ],
      );
      for (const s of [-1, 1]) {
        f.eye(s, 0.099, 0.043, 0.354, 0.026, 0xd29848);
        f.sheet(
          (x, y, z, u, v) => (Math.cos(u * 44) > 0.63 ? 0xffcf91 : paint),
          (u, v) => [
            s * (0.078 + v * (0.15 + 0.065 * Math.sin(u * 3.14))),
            -0.039 - 0.065 * v + 0.026 * Math.sin(u * 3),
            0.225 - 0.112 * u - v * (0.137 + 0.102 * u),
          ],
        );
        f.sheet(
          (x, y, z, u, v) => (Math.cos(u * 54) > 0.67 ? 0xffcf91 : paint),
          (u, v) => [
            0.023 * Math.sin(4 * v),
            s * (0.039 * u + v * 0.128 * u),
            -0.39 - v * (0.128 + 0.175 * Math.sin(u * 2.1)),
          ],
        );
        f.stem(0xd99a5d, [
          [s * 0.025, -0.019, 0.451, 0.006],
          [s * 0.075, -0.064, 0.477, 0.004],
          [s * 0.116, -0.078, 0.455, 0.001],
        ]);
      }
      f.bulb(0x9a4330, 0, -0.02, 0.477, 0.032, 0.008, 0.007);
      f.sheet(paint, (u, v) => [
        0.012 * Math.sin(6 * u),
        0.092 + 0.075 * Math.sin(3 * u) + 0.056 * v,
        0.22 - 0.45 * u - 0.065 * v,
      ]);
    },
    true,
  );
  fish.rotation.y = Math.PI / 2;
  fish.material.onBeforeCompile = (shader: any) => {
    shader.vertexShader =
      'uniform float koiPhase;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.x+=.097*sin(koiPhase+position.z*6.)*smoothstep(.06,.65,-position.z);',
      );
    shader.uniforms.koiPhase = phase;
  };
  const phase = { value: index * 1.9 };
  root.userData.stride = (t: number) => {
    phase.value = index * 1.9 + t * 5;
  };
  fish.onBeforeRender = () => {
    if (root.parent?.isGroup) root.userData.stride(root.parent.rotation.y / 0.65);
  };
}
