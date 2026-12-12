import * as T from 'three';
import { Form, blend, cos, sin, pi, tau, ink, sides, type Node } from './islands/glass/holiday/fauna/studio';

export type Clock = { value: number };
type Point = [number, number, number];
function paint(form: Form, name: string, roughness = 0.4) {
  const mesh = new T.Mesh(
    form.finish(),
    new T.MeshStandardMaterial({ side: T.DoubleSide, roughness, vertexColors: true }),
  );
  mesh.name = name;
  mesh.layers.set(1);
  return mesh;
}

// Seam colours are evaluated on the curved shell, rather than on a stack of
// overlapping hexagons. The pale marginal shields follow the scalloped rim.
export function greenTurtle(root: T.Group) {
  const back = new Form(true);
  back.sheet(
    (x, y, z, u, v) =>
      v > 0.91
        ? blend(0x715023, 0xecc57b, 0.54 + 0.38 * cos(u * tau * 26))
        : blend(0x608557, 0xa7b059, 0.16 + 0.33 * cos(8 * z) + 0.19 * cos(10 * x)),
    (u, v) => {
      const a = u * tau,
        r = sin(v * pi * 0.5) * (1 + 0.016 * cos(26 * a) * v ** 5),
        z = 0.493 * cos(a) * r;
      return [
        0.385 * sin(a) * r * (1 + 0.35 * z),
        0.208 * cos(v * pi * 0.5) - 0.027 * v + 0.012 * cos(2 * a) * v * v,
        z,
      ];
    },
    104,
    26,
  );
  back.bulb((x, y, z) => blend(0xae8135, 0xffe0a0, -y * 7), 0, -0.035, 0, 0.357, 0.106, 0.445, 0, 0, 0, 40);
  for (let i = 0; i < 26; i++) {
    const a = (tau * i) / 26,
      z = 0.489 * cos(a);
    back.bulb(
      i % 2 ? 0xd69b49 : 0xe0bd6e,
      0.375 * sin(a) * (1 + 0.35 * z),
      -0.031 + 0.012 * cos(2 * a),
      z,
      0.058,
      0.021,
      0.028,
      0,
      a,
      0,
      10,
    );
  }
  back.stem(0x758549, [
    [0, -0.032, -0.36, 0.05],
    [0, -0.036, -0.49, 0.039],
    [0, -0.079, -0.588, 0.001],
  ]);
  const shell = paint(back, 'scutes', 0.5);
  shell.material.customProgramCacheKey = () => 'sea-scutes';
  shell.material.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 plate;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nplate=position;');
    s.fragmentShader =
      'varying vec3 plate;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    if(plate.y>-.004){
      vec2 q=vec2(plate.x*5.22/(1.+plate.z*.35),plate.z*5.75);
      float col=floor(q.x+.5);
      vec2 cell=vec2(q.x-col,fract(q.y+.5+.5*mod(col,2.))-.5);
      float d=max(abs(cell.y),abs(cell.x)*.88+.38*abs(cell.y));
      float edge=smoothstep(.415,.462,d);
      float ring=length(plate.xz/vec2(.385*(1.+.35*plate.z),.493));
      vec3 shellColor=mix(vec3(.049,.124,.069),vec3(.255,.298,.102),.47+.24*cos(31.*d+2.*plate.z)+.24*cos(9.*plate.z-12.*plate.x));
      shellColor=mix(shellColor,vec3(.57,.43,.144),edge*.79);
      shellColor*=1.-.42*smoothstep(.476,.50,d);
      diffuseColor.rgb=mix(shellColor,diffuseColor.rgb,smoothstep(.906,.952,ring));
    }
  `,
      );
  };
  root.add(shell);
  const skin = (x: number, y: number, z: number) =>
    blend(0x346943, 0xacc679, 0.46 + 0.23 * cos(118 * x + sin(42 * z)) + 0.25 * cos(86 * z + sin(y * 70)));
  const face = new Form(true);
  face.body(
    (x, y, z) => (y < -0.012 ? blend(0xb79447, 0xffe7b1, -y * 13) : skin(x, y, z)),
    [
      [-0.178, -0.018, 0.041, 0.054],
      [-0.055, 0, 0.087, 0.081],
      [0.022, 0.01, 0.093, 0.087],
      [0.118, 0.032, 0.12, 0.11],
      [0.184, 0.029, 0.108, 0.089],
      [0.238, 0.012, 0.073, 0.06],
      [0.263, 0.007, 0.002, 0.006],
    ],
    52,
  );
  for (const s of sides) {
    face.bulb(0xc7ba72, s * 0.096, 0.051, 0.172, 0.029, 0.039, 0.044);
    face.eye(s, 0.104, 0.05, 0.18, 0.026, 0x82401e);
    face.stem(0x4b4a28, [
      [s * 0.112, 0.059, 0.142, 0.005],
      [s * 0.108, 0.081, 0.169, 0.008],
      [s * 0.096, 0.075, 0.199, 0.003],
    ]);
    face.bulb(ink, s * 0.025, 0.056, 0.238, 0.008, 0.005, 0.007);
    face.stem(0x442b1b, [
      [0, -0.009, 0.26, 0.003],
      [s * 0.053, -0.018, 0.246, 0.0035],
      [s * 0.095, -0.018, 0.193, 0.004],
      [s * 0.111, -0.003, 0.166, 0.001],
    ]);
  }
  const head = paint(face, 'beak');
  head.position.set(0, -0.005, 0.407);
  root.add(head);
  const fins: T.Mesh[] = [];
  for (const rear of [false, true])
    for (const s of sides) {
      const f = new Form(true);
      f.sheet(
        (x, y, z, u, v) =>
          y < -0.055 ? 0xb7ac63 : blend(skin(x, y, z), 0xf8d482, 0.55 * Math.max(0, cos(2 * tau * u)) ** 6),
        (u, v) => {
          const a = tau * u,
            w = (0.073 + 0.058 * sin(v * pi)) * Math.sqrt(Math.max(0, 1 - v ** 4));
          return [
            s * v * (rear ? 0.217 : 0.496),
            -0.058 * v * v + 0.36 * w * sin(a),
            (rear ? -0.261 * v : 0.045 * sin(pi * v) - 0.284 * v ** 3) + w * cos(a) * (rear ? 0.68 : 1),
          ];
        },
        22,
        27,
      );
      const fin = paint(f, rear ? 'rudder' : 'paddle');
      fin.position.set(s * (rear ? 0.104 : 0.241), -0.034, rear ? -0.289 : 0.188);
      root.add(fin);
      fins.push(fin);
    }
  return (t: number) => {
    head.rotation.set(0.077 * cos(1.48 * t) - 0.05, 0.116 * sin(t * 0.8), 0.04 * sin(t * 1.12));
    for (let i = 0; i < 4; i++) {
      const s = sides[i % 2],
        a = t * 2.47 + s * 0.12;
      fins[i].rotation.set(
        0.17 * cos(a),
        s * (i < 2 ? 0.19 * cos(a) : 0.113 * sin(a - 0.57)),
        s * (i < 2 ? 0.53 * sin(a) - 0.13 + 0.094 * sin(2 * a) : 0.15 * sin(a - 0.84) - 0.12),
      );
    }
  };
}

function motion(mat: T.MeshStandardMaterial, clock: Clock, key: string, body: string, light: string) {
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (s) => {
    s.uniforms.driftTime = clock;
    s.vertexShader =
      'uniform float driftTime;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     float offset=length(modelMatrix[0].xyz)*12.;
     #ifdef USE_INSTANCING
       offset=float(gl_InstanceID)*2.399;
     #endif
     ${body}
   `,
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
     #include <emissivemap_fragment>
     ${light}
   `,
    );
  };
}

// Profile in metres, shared by the independent dive actors and instanced lagoon.
// All three surfaces undergo the identical continuous deformation at their seams.
export function medusa(clock: Clock, deep = false, fine = true) {
  const bell = new Form(fine),
    lip = new Form(fine),
    arms = new Form(fine);
  const blue = deep ? 0x5869fa : 0x53b7ed,
    pearl = deep ? 0x72ffff : 0xdbfffc,
    pink = deep ? 0xf388ff : 0xf18db4;
  const radius = (a: number) => 0.35 + 0.012 * cos(16 * a) + 0.007 * cos(8 * a);
  const rim = (a: number) => -0.053 + 0.015 * cos(16 * a) + 0.008 * sin(8 * a);
  const shape = (u: number, v: number): Point => {
    const a = u * tau,
      r = (0.34 + (radius(a) - 0.34) * v ** 6) * sin(pi * 0.5 * v);
    return [r * cos(a), rim(a) * v ** 5 + (deep ? 0.358 : 0.255) * cos(pi * 0.5 * v), r * sin(a)];
  };
  bell.sheet(
    (x, y, z, u, v) =>
      blend(blue, pearl, 0.21 + 0.51 * Math.max(0, cos(u * 16 * tau + sin(v * 7))) ** 4 + 0.23 * v),
    shape,
    fine ? 96 : 192,
    fine ? 19 : 28,
  );
  lip.sheet(
    (x, y, z, u, v) => blend(blue, pearl, 0.46 + 0.51 * sin(v * tau)),
    (u, v) => {
      const a = tau * u,
        r = radius(a) + 0.012 * cos(v * tau);
      return [r * cos(a), rim(a) + 0.016 * sin(v * tau), r * sin(a)];
    },
    fine ? 112 : 192,
    fine ? 8 : 16,
  );
  // Radial canals trace the inside of the umbrella. Both the rim and the
  // canopy use the same parametric coordinates, even at maximum contraction.
  if (fine)
    for (let i = 0; i < 16; i++) {
      const canal: Node[] = [];
      for (let j = 0; j <= 8; j++) {
        const v = 0.09 + (0.91 * j) / 8;
        const [x, y, z] = shape(i / 16 + 0.006 * sin(6 * v), v);
        canal.push([x, y, z, 0.0023 + 0.0013 * v]);
        if (j === 6 || j === 4) lip.bulb(pearl, x, y, z, 0.006, 0.006, 0.006, 0, 0, 0, 6);
      }
      lip.stem((x, y, z, u, v) => blend(blue, pearl, v * 0.76), canal, 1, 4);
    }
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2;
    const loop: Node[] = [];
    for (let j = 0; j <= 14; j++) {
      const b = -2.32 + (4.64 * j) / 14,
        r = 0.087 + 0.061 * cos(b),
        d = 0.046 * sin(b);
      loop.push([r * cos(a) - d * sin(a), 0.106 + 0.02 * sin(b), r * sin(a) + d * cos(a), 0.016]);
    }
    lip.stem(pink, loop, 0.74, 8);
    for (const s of sides) {
      arms.sheet(
        (x, y, z, u, v) => blend(pink, pearl, 0.34 + 0.29 * cos(18 * v) + 0.29 * u),
        (u, v) => {
          const b = a + 1.9 * v + 0.19 * sin(12 * v) + s * (0.034 + u * 0.48);
          const r = 0.049 + 0.043 * sin(pi * v) + u * (0.011 + 0.046 * (1 + sin(38 * v)) * (1 - v));
          return [r * cos(b), 0.112 - v * (deep ? 0.99 : 0.644) + u * 0.026 * cos(38 * v), r * sin(b)];
        },
        3,
        34,
      );
    }
  }
  for (let i = 0; i < 24; i++) {
    if (!fine && i % 3) continue;
    const a = (tau * i) / 24,
      pts: Node[] = [],
      long = i % 3 === 0;
    for (let j = 0; j <= 9; j++) {
      const v = j / 9,
        r = radius(a) * (1 - 0.41 * v) + 0.039 * v * sin(v * 9 + i),
        b = a + 0.3 * v + 0.092 * sin(v * 7 + i) * v;
      pts.push([
        cos(b) * r,
        rim(a) - v * (long ? (deep ? 1.26 : 0.803) + 0.103 * cos(i) : 0.19 + 0.062 * sin(7 * i)),
        sin(b) * r,
        (long ? 0.008 : 0.005) * (1 - 0.81 * v),
      ]);
    }
    arms.stem((x, y, z, u, v) => blend(pearl, blue, 0.64 * v), pts, 1, 5);
  }
  const dome = paint(bell, 'jelly-bell', 0.19),
    rimMesh = paint(lip, 'jelly-halo'),
    threads = paint(arms, 'jelly-train');
  dome.material.transparent = true;
  dome.material.opacity = 0.59;
  dome.material.depthWrite = false;
  dome.material.forceSinglePass = true;
  // Composite over the water surface (-20), keeping opaque depth testing.
  dome.renderOrder = -10;
  for (const m of [dome, rimMesh, threads]) {
    m.geometry.boundingSphere!.radius += 0.25;
    motion(
      m.material,
      clock,
      deep ? 'pelagic-midnight' : 'pelagic-moon',
      `
    float t=driftTime*${deep ? '1.86' : '2.62'}+offset;
    float trail=max(0.,-position.y-.046);
    float beat=sin(t-2.4*trail-.68*position.y);
    transformed.xz*=1.+(.115*beat+.028*sin(2.*t))*smoothstep(-.84,.01,position.y);
    transformed.y*=1.-.16*beat;
    transformed.xz+=trail*vec2(.105*sin(1.3*t-5.*trail)+.065,.084*cos(t-4.*trail));
   `,
      `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.09,.42,.52);`,
    );
  }
  return [dome, rimMesh, threads];
}

// Each colourway is a single deformable surface batch, including the eye and fins.
export function reefFish(clock: Clock, variant: number, fine = true) {
  const f = new Form(fine),
    dark = 0x162442,
    ivory = 0xfff2cf;
  const base = [0xff7823, 0x3361df, 0xffd65a, 0x48bfba][variant];
  const tip = [0xff9b3c, 0xffda31, 0xf58c33, 0x62ece2][variant];
  const height = [0.137, 0.157, 0.183, 0.112][variant];
  f.body(
    (x, y, z) => blend(base, ivory, 0.26 - (0.25 * y) / height),
    [
      [-0.316, 0.005, 0.006, 0.019],
      [-0.257, 0.006, 0.027, 0.034],
      [-0.127, 0.006, 0.062, height * 0.75],
      [0.024, 0.003, 0.091, height],
      [0.134, 0, 0.087, height * 0.9],
      [0.226, 0.002, 0.066, 0.081],
      [0.284, -0.014, 0.036, 0.039],
      [0.325, -0.022, 0.006, 0.008],
    ],
    24,
  );
  // Only the body gets scales. Tag the vertices before appending the eyes,
  // fins and lips so the pattern never bleeds into the face.
  const body = f.finish();
  const bodyCount = body.attributes.position.count;
  body.dispose();
  const membrane = (x: number, y: number, z: number, u: number, v: number) =>
    blend(v > 0.87 ? dark : tip, ivory, 0.28 * Math.max(0, cos(72 * u)) ** 4);
  f.sheet(
    membrane,
    (u, v) => {
      const k = 2 * u - 1;
      return [0.012 * v * sin(k * 3), 0.005 + k * (0.019 + 0.119 * v), -0.285 - v * (0.116 + 0.072 * k * k)];
    },
    20,
    6,
  );
  for (const s of sides) {
    f.sheet(
      membrane,
      (u, v) => [
        0.005 * v * sin(6 * u),
        0.002 +
          s * height * (0.33 + 0.51 * sin(pi * u) + v * (0.18 + 0.17 * sin(3 * pi * u)) * (s > 0 ? 1 : 0.61)),
        0.144 - 0.346 * u - 0.058 * v,
      ],
      27,
      7,
    );
    f.sheet(
      membrane,
      (u, v) => [
        s * (0.068 + 0.093 * v),
        -0.025 - 0.052 * v + 0.074 * (u - 0.5) * (0.24 + v),
        0.137 - 0.153 * v + 0.014 * cos(pi * u),
      ],
      14,
      6,
    );
    f.eye(s, 0.063, 0.026, 0.22, 0.023, variant === 1 ? 0x76ccef : 0xda792a);
    f.stem(
      ink,
      [
        [0, -0.022, 0.325, 0.002],
        [s * 0.03, -0.025, 0.301, 0.003],
        [s * 0.047, -0.015, 0.27, 0.001],
      ],
      1,
      5,
    );
  }
  const m = paint(f, 'reef-fish-' + variant, 0.34);
  const mask = new Float32Array(m.geometry.attributes.position.count);
  mask.fill(1, 0, bodyCount);
  m.geometry.setAttribute('scaleMask', new T.BufferAttribute(mask, 1));
  m.geometry.boundingSphere!.radius += 0.11;
  motion(
    m.material,
    clock,
    'reef-swim-' + variant,
    `
    float t=driftTime*8.+offset;
    transformed.x+=.089*smoothstep(.13,.5,-position.z)*sin(t+position.z*6.);
    transformed.y+=.02*smoothstep(.085,.145,abs(position.x))*cos(t);
 `,
    '',
  );
  const swim = m.material.onBeforeCompile;
  const markings = [
    `float d=min(abs(z-.144+.03*h),min(abs(z+.046+.038*h*h)-.018,abs(z+.226-.01*h)+.007));
      c=mix(vec3(.028,.016,.021),c,smoothstep(.036,.043,d));
      c=mix(vec3(.99,.92,.79),c,smoothstep(.023,.03,d));`,
    `float d=length(vec2((z+.088)/.123,(h-.194)/.202));
      float line=min(.69-h,abs(h-.46+z*.99)-.146);
      c=mix(vec3(.009,.017,.058),c,smoothstep(-.01,.032,min(min(line,d-1.),z+.208)));`,
    `float d=min(abs(z-.221+.073*h)-.039,length(vec2(z+.146,y-.061))-.039);
      c=mix(vec3(.019,.021,.045),c*(.9+.1*cos(115.*(z+.48*y))),smoothstep(-.003,.003,d));`,
    `c=mix(vec3(.027,.234,.251),vec3(.71,.96,.89),.49-.46*h+.05*cos(z*94.+h*4.));
      c=mix(vec3(.93,.79,.21),c,smoothstep(.104,.139,abs(h-.08)));`,
  ];
  m.material.onBeforeCompile = (shader, renderer) => {
    swim.call(m.material, shader, renderer);
    shader.vertexShader =
      'attribute float scaleMask; varying vec3 flank;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nflank=vec3(position.yz,scaleMask);',
      );
    shader.fragmentShader =
      'varying vec3 flank;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if(flank.z>.5){
        float y=flank.x, z=flank.y,h=y/${height};
        vec3 c=diffuseColor.rgb;
        ${markings[variant]}
        float fade=1.-smoothstep(.001,.007,fwidth(y)+fwidth(z));
        c*=1.+.053*fade*cos(305.*z+1.7*sin(287.*y))*cos(287.*y);
        diffuseColor.rgb=c;
      }
    `,
      );
  };
  return m;
}

export function ribbonFish(clock: Clock) {
  const f = new Form(true);
  f.body(
    (x, y, z) => blend(0x365f83, 0xd2fbff, 0.64 - 0.27 * sin(64 * z + 12 * y) - 0.14 * sin(136 * y)),
    [
      [-1.38, 0, 0.002, 0.003],
      [-1.12, 0.002, 0.016, 0.04],
      [-0.45, 0.01, 0.033, 0.098],
      [0.18, 0.008, 0.055, 0.131],
      [0.55, 0, 0.062, 0.124],
      [0.67, 0, 0.051, 0.099],
      [0.75, -0.024, 0.032, 0.054],
      [0.78, -0.018, 0.003, 0.025],
    ],
  );
  f.sheet(
    (x, y, z, u, v) => blend(0xb82854, 0xff9780, 0.24 + 0.3 * v + 0.19 * cos(u * 330)),
    (u, v) => {
      const k = Math.sin(1.85 * u);
      return [
        0.012 * v * sin(u * 24),
        0.099 * k + v * (0.07 + 0.024 * sin(57 * u)) * Math.sqrt(u),
        -1.343 + 1.93 * u - 0.064 * v * u,
      ];
    },
    152,
    6,
  );
  for (const s of sides) {
    f.eye(s, 0.051, 0.026, 0.634, 0.039, 0xe4cc82);
    f.stem(ink, [
      [0, -0.029, 0.779, 0.003],
      [s * 0.039, -0.039, 0.739, 0.004],
      [s * 0.052, -0.032, 0.685, 0.002],
    ]);
    f.stem(0xe55360, [
      [0, -0.059, 0.487, 0.008],
      [s * 0.112, -0.173, 0.392, 0.007],
      [s * 0.186, -0.206, 0.07, 0.004],
      [s * 0.22, -0.12, -0.26, 0.009],
    ]);
  }
  for (let i = 0; i < 6; i++) {
    const z = 0.588 - 0.028 * i;
    f.stem(0xef5152, [
      [0, 0.099, z, 0.008],
      [0.008 * i, 0.24, z - 0.076, 0.006],
      [0.014 * i, 0.42 - 0.032 * i, z - 0.185, 0.004],
      [0.015 * i, 0.378 - 0.028 * i, z - 0.328, 0.015],
    ]);
  }
  const m = paint(f, 'ribbon', 0.26);
  m.geometry.boundingSphere!.radius += 0.23;
  motion(
    m.material,
    clock,
    'ribbon-swim',
    `
   float t=driftTime*3.+offset;
   transformed.x+=.198*smoothstep(-.47,1.28,-position.z)*sin(t+position.z*4.9);
   transformed.y+=.022*sin(t+position.z*5.);
 `,
    'totalEmissiveRadiance+=diffuseColor.rgb*.29;',
  );
  return m;
}
