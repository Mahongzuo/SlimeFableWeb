import * as T from 'three';

const { sin, cos, PI } = Math,
  tau = 2 * PI;
type Point = [number, number, number];
const tint = (hex: number) => new T.Color(hex);
const shade = (a: number, b: number, u: number) => tint(a).lerp(tint(b), T.MathUtils.clamp(u, 0, 1));

// Each colony has a single indexed, vertex-painted surface. Closed grids wrap
// their seam so that ridges and grazing highlights continue around the back.
class Colony {
  constructor(readonly far = false) {}
  private p: number[] = [];
  private c: number[] = [];
  private i: number[] = [];
  grid(cols: number, rows: number, wrap: boolean, fn: (angle: number, t: number) => [Point, T.Color]) {
    const stride = wrap ? cols : cols + 1;
    for (let j = 0; j <= rows; j++) {
      const start = this.p.length / 3;
      for (let i = 0; i < stride; i++) {
        const [v, color] = fn(i / cols, j / rows);
        this.p.push(...v);
        this.c.push(color.r, color.g, color.b);
        if (j) {
          const a = start + i,
            b = start + ((i + 1) % stride);
          if (i < cols) this.i.push(a - stride, a, b - stride, b - stride, a, b);
        }
      }
    }
  }
  // A tapered shoot with a rounded end. A fixed radial frame keeps short
  // lateral branches from twisting through their parent.
  shoot(from: Point, to: Point, r: number, end: number, base: number, top: number, curve = 0, cols = 6) {
    const axis = new T.Vector3(...to).sub(new T.Vector3(...from)).normalize();
    const x = new T.Vector3(0, 0, 1);
    if (Math.abs(axis.z) > 0.9) x.set(1, 0, 0);
    x.cross(axis).normalize();
    const z = new T.Vector3().crossVectors(x, axis);
    const spine = (t: number) =>
      new T.Vector3(...from).lerp(new T.Vector3(...to), t).addScaledVector(x, curve * sin(PI * t));
    this.grid(this.far ? 3 : cols, this.far ? 2 : 5, true, (u, v) => {
      const t = Math.min(1, v * (this.far ? 2 : 1.25)),
        a = tau * u;
      const w = v === 1 ? 0.0003 : r + (end - r) * t;
      const p = spine(t)
        .addScaledVector(x, w * cos(a))
        .addScaledVector(z, w * sin(a));
      if (v === 1) p.addScaledVector(axis, end * 0.83);
      return [p.toArray(), shade(base, top, v * v).multiplyScalar(0.93 + 0.09 * cos(a))];
    });
    return (t: number): Point =>
      this.far ? new T.Vector3(...from).lerp(new T.Vector3(...to), t).toArray() : spine(t).toArray();
  }
  finish() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

function antlers(g: Colony) {
  const rust = 0x923930,
    vermilion = 0xf05a3b,
    ivory = 0xffe4bc;
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4,
      reach = 0.16 + 0.056 * j,
      h = 1.05 - 0.056 * j + 0.09 * cos(3 * j);
    const limb = (t: number): Point => [
      cos(a) * reach * t,
      -0.1 + (h + 0.1) * t + 0.063 * sin(t * 6),
      sin(a) * reach * t,
    ];
    const fork = limb(0.55);
    const trunk = g.shoot(limb(0), fork, 0.098, 0.052, rust, vermilion, 0.035, 8);
    const branch = g.shoot(fork, limb(1), 0.058, 0.023, vermilion, ivory, 0.04, 8);
    for (let i = 0; i < 5; i++) {
      const t = 0.28 + 0.147 * i,
        b = a + (i % 2 ? 1 : -1) * 1.33;
      const [x, y, z] = t < 0.55 ? trunk(t / 0.55) : branch((t - 0.55) / 0.45),
        r = 0.166 + 0.047 * cos(i * 2 + j);
      const bud: Point = [x + cos(b) * r, y + 0.145 + 0.09 * sin(j + i), z + sin(b) * r];
      const side = g.shoot([x, y, z], bud, 0.044, 0.018, vermilion, ivory, 0.025);
      if (!g.far && i % 2 === 0)
        g.shoot(
          side(0.5),
          [bud[0] + 0.08 * cos(a), bud[1] + 0.085, bud[2] + 0.08 * sin(a)],
          0.026,
          0.013,
          0xff8d5a,
          ivory,
          -0.021,
          5,
        );
    }
  }
}

function shelves(g: Colony) {
  g.shoot([0, -0.14, 0], [0, 0.86, 0], 0.142, 0.073, 0x784039, 0xce5830);
  // Scalloped terraces, rolled outer lips and a shadowed return underneath.
  for (let j = 0; j < 7; j++) {
    const phi = j * 2.4,
      r = j === 6 ? 0.31 : 0.33 + 0.085 * sin(j * 3.8),
      off = j === 6 ? 0 : r * 0.78;
    const pattern = [
      [0.012, 0],
      [0.38, 0.013],
      [0.75, 0.06],
      [0.96, 0.129],
      [1, 0.154],
      [0.985, 0.128],
      [0.93, 0.096],
      [0.64, 0.005],
      [0.019, -0.07],
    ];
    g.grid(g.far ? 16 : 52, 8, true, (u, t) => {
      const a = tau * u,
        [w, lift] = pattern[Math.round(t * 8)];
      const radius = w * r * (1 + 0.088 * cos(7 * a + phi) + 0.032 * sin(13 * a));
      const lip = 0.044 * sin(a * 5 + phi) + 0.01 * cos(14 * a) + 0.047 * sin(a + phi);
      const y = 0.14 + 0.111 * j + lift + w * lip;
      const color = [
        0x843842, 0xcf4938, 0xf57339, 0xffb95d, 0xffedb1, 0xffb05c, 0xbd4530, 0x862f2e, 0x522434,
      ][Math.round(t * 8)];
      return [
        [cos(phi) * off + cos(a) * radius, y, sin(phi) * off + sin(a) * radius],
        tint(color).multiplyScalar(0.92 + 0.12 * sin(24 * a)),
      ];
    });
  }
}

function lace(g: Colony) {
  const base = 0x76214e,
    rose = 0xe9407d,
    pale = 0xffbbc0;
  const point = (i: number, t: number): Point => {
    const x = i / 8;
    return [
      x * (0.91 * t + 0.111 * sin(PI * t)) + 0.031 * t * sin(14 * t + i),
      0.15 + t * (1.02 - 0.45 * x * x + 0.046 * cos(i * 3)),
      0.12 * sin(x * 4) * t + 0.041 * sin(7 * t),
    ];
  };
  g.shoot([0, -0.12, 0], point(0, 0.08), 0.124, 0.084, base, rose);
  for (let i = -8; i <= 8; i++) {
    let start = point(i, 0);
    for (let k = 1; k <= 5; k++) {
      const t = k * 0.2,
        end = point(i, t);
      g.shoot(
        start,
        end,
        0.028 - 0.014 * t,
        0.024 - 0.015 * t,
        k === 1 ? base : rose,
        k === 5 ? pale : rose,
        0.014 * cos(i + k),
        5,
      );
      if (i < 8 && k > 1 && (!g.far || k % 2 === 0))
        g.shoot(end, point(i + 1, t - 0.09 + 0.048 * sin(k + i)), 0.012, 0.008, rose, 0xf47a92, 0.016, 4);
      if (!g.far && k === 5)
        g.shoot(
          point(i, 0.86),
          [end[0] + 0.066, end[1] - 0.017, end[2] - 0.01],
          0.014,
          0.009,
          rose,
          pale,
          -0.02,
          5,
        );
      start = end;
    }
  }
}

function chimneys(g: Colony) {
  const colors = [0x353065, 0x6343af, 0x9757ce, 0xdf82d5, 0xffd69b, 0xffdbb6, 0xae486a, 0x4c2149, 0x241b40];
  for (let j = 0; j < 11; j++) {
    const a = 2.4 * j,
      w = 0.119 + 0.031 * cos(7 * j),
      h = 1.02 - 0.052 * j + 0.068 * sin(4 * j),
      r = 0.153 * Math.sqrt(j);
    const profile = [
      [0.66, -0.14],
      [0.89, 0.22],
      [1, 0.59],
      [0.94, 0.91],
      [1, 0.987],
      [0.81, 1],
      [0.69, 0.97],
      [0.64, 0.82],
      [0, 0.57],
    ];
    g.grid(g.far ? 7 : 17, 8, true, (u, v) => {
      const i = Math.round(v * 8),
        [size, t] = profile[i],
        b = tau * u;
      const d = w * size * (1 + 0.062 * cos(b * 5 + t * 4 + a));
      return [
        [
          r * cos(a) * (0.49 + 0.64 * t) + cos(b) * d,
          h * t + 0.022 * sin(3 * b + a) * t,
          r * sin(a) * (0.49 + 0.64 * t) + sin(b) * d,
        ],
        tint(colors[i]).multiplyScalar(0.96 + 0.13 * sin(b * 7)),
      ];
    });
  }
}

export function coralGeometry(kind: number, far = false) {
  const g = new Colony(far);
  [antlers, shelves, lace, chimneys][kind](g);
  return g.finish();
}

export function plantGeometry(kind: number, far = false) {
  const g = new Colony(far),
    tall = kind === 1,
    fern = kind === 3;
  const base = [0x144946, 0x275137, 0x10645d, 0x6a2947][kind];
  const end = [0x96da71, 0xe0bf4d, 0x9edfb2, 0xff7872][kind];
  const total = tall ? 4 : fern ? 7 : kind === 2 ? 25 : 13;
  for (let j = 0; j < total; j += far && !tall ? 2 : 1) {
    const a = j * 2.39996,
      dx = cos(a),
      dz = sin(a);
    const h =
      (tall ? 1.63 : fern ? 0.74 : kind === 2 ? 0.47 : 1.04) * (1 - (0.52 * j) / total + 0.07 * cos(j * 5));
    const reach = (tall ? 0.35 : kind === 2 ? 0.39 : 0.48) * Math.sqrt((j + 0.5) / total);
    const point = (t: number): Point => {
      const d = reach * (0.13 + 0.99 * t * t);
      return [
        dx * d + 0.048 * t * sin(t * 9 + j),
        -0.11 + t * (h + 0.11),
        dz * d + 0.06 * t * cos(t * 7 + j),
      ];
    };
    if (tall || fern) {
      const stalk = Array.from({ length: 4 }, (_, k) =>
        g.shoot(
          point(k * 0.25),
          point((k + 1) * 0.25),
          0.016 - k * 0.002,
          0.014 - k * 0.002,
          base,
          base,
          0,
          5,
        ),
      );
      for (let leaf = 0; leaf < (fern ? 14 : 10); leaf++) {
        const t = 0.18 + leaf * (fern ? 0.054 : 0.079),
          l = (fern ? 0.21 : 0.38) * (1.17 - 0.57 * t),
          b = a + PI * leaf + sin(leaf) * 0.49;
        const section = Math.floor(t * 4),
          [x, y, z] = stalk[section](t * 4 - section);
        g.grid(far ? 1 : 2, far ? 3 : 7, false, (u, v) => {
          const across = (u - 0.5) * (fern ? 0.092 : 0.151) * sin(PI * v) ** 0.68;
          const d = l * (0.97 * v + 0.079 * sin(v * PI));
          return [
            [
              x + cos(b) * d - sin(b) * across,
              y + l * (v * 0.65 + sin(v * PI) * 0.21) + across * 0.62 + 0.015 * sin(v * 12 + t * 6),
              z + sin(b) * d + cos(b) * across,
            ],
            shade(base, end, 0.14 + t * 0.37 + v * 0.48).multiplyScalar(u === 0.5 ? 1.14 : 0.83),
          ];
        });
      }
    } else {
      g.grid(far ? 1 : 2, far ? 5 : 10, false, (u, v) => {
        const [x, y, z] = point(v),
          b = a + v * 1.76 + 0.43 * sin(7 * v + j);
        const width =
          (kind === 2 ? 0.041 : 0.092) * (u - 0.5) * (0.69 + 0.47 * sin(v * PI)) * (1 - 0.997 * v ** 6);
        return [
          [x + sin(b) * width, y + 0.46 * width, z - cos(b) * width],
          shade(base, end, 0.06 + v * 0.85).multiplyScalar(u === 0.5 ? 1.19 : 0.87),
        ];
      });
    }
  }
  const geo = g.finish();
  // The renderer culls the unbent instance, so reserve space for its tip.
  geo.boundingSphere!.radius += tall ? 0.36 : 0.19;
  return geo;
}

export function reefMaterial(
  kind: 'stone' | 'leaf' | 'coral',
  clock = { value: 0 },
  source?: T.MeshStandardMaterial,
) {
  const mat = source?.clone() ?? new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.roughness = kind === 'leaf' ? 0.68 : 0.89;
  mat.metalness = 0;
  const waving = kind === 'leaf';
  mat.customProgramCacheKey = () => 'tidal-' + kind;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.reefTime = clock;
    const vary = 'varying vec3 vTidal; varying float vSubmersion;\n';
    shader.vertexShader =
      vary +
      'uniform float reefTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   vTidal=position;
   vSubmersion=0.;
   #ifdef USE_INSTANCING
    vSubmersion=max(0.,-(modelMatrix*instanceMatrix*vec4(position,1.)).y-.38);
    vTidal+=mod(instanceMatrix[3].xyz,vec3(17.0));
    ${
      waving
        ? `
      float h=max(0.,position.y);
      float swell=reefTime*1.18+dot(instanceMatrix[3].xz,vec2(.27,.18))-.94*h;
      transformed.xz+=h*vec2(.108*sin(swell)+.036*h*cos(2.21*swell),.059*cos(.83*swell+.76*h));
    `
        : ''
    }
   #endif
  `,
      );
    shader.fragmentShader =
      vary +
      `
  float tidalHash(vec3 p){
    p=fract(p*vec3(.1031,.11369,.13787));
    p+=dot(p,p.yzx+19.19);
    return fract((p.x+p.y)*p.z);
  }
  float tidalNoise(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(mix(tidalHash(i),tidalHash(i+vec3(1,0,0)),f.x),
                   mix(tidalHash(i+vec3(0,1,0)),tidalHash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(tidalHash(i+vec3(0,0,1)),tidalHash(i+vec3(1,0,1)),f.x),
                   mix(tidalHash(i+vec3(0,1,1)),tidalHash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   float detail=1.-smoothstep(.005,.035,length(fwidth(vTidal)));
   float fleck=tidalHash(floor(vTidal*127.));
   ${
     kind === 'stone'
       ? `
    float patchiness=tidalNoise(vTidal*3.9);
    float grit=tidalNoise(vTidal*17.);
    float vein=sin(66.*vTidal.y+11.*vTidal.x+9.*patchiness+3.*grit);
    diffuseColor.rgb*=vec3(.90,1.,1.04)*(.83+.26*patchiness+.15*grit);
    diffuseColor.rgb+=vec3(.14,.109,.076)*smoothstep(.83,.99,vein)*(.25+.75*detail);
    float crust=patchiness+.25*grit+.085*detail*fleck;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.135,.281,.114)*(.67+.53*grit),.79*smoothstep(.68,.91,crust));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.135,.188)*(.62+.6*grit),.68*(1.-smoothstep(.28,.45,crust)));
    diffuseColor.rgb*=1.+detail*(fleck-.5)*.32;
   `
       : kind === 'coral'
         ? `
    vec3 q=vTidal*36.;
    vec3 pits=abs(fract(q)-.5);
    float d=length(pits);
    diffuseColor.rgb*=1.+detail*(.19*(fleck-.5)+.34*exp(-105.*(d-.31)*(d-.31))-.43*(1.-smoothstep(.09,.22,d)));
   `
         : `
    diffuseColor.rgb*=1.+.12*(fleck-.5)*detail;
   `
   }
  `,
      );
    if (kind !== 'stone')
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
    #include <emissivemap_fragment>
    // Warm fluorescence is local to the polyp or blade. Spectral absorption
    // and distance fog remain in the ocean pass, including at night.
    float deep=smoothstep(3.,13.,vSubmersion);
    vec3 pigment=diffuseColor.rgb;
    float edge=smoothstep(.08,.92,max(max(pigment.r,pigment.g),pigment.b));
    totalEmissiveRadiance+=pigment*(${kind === 'leaf' ? '.085' : '.16'}+deep*vec3(${kind === 'leaf' ? '1.65,.39,.29' : '5.6,.38,.18'})*(.29+.71*edge));
  `,
      );
  };
  return mat;
}

// Worn limestone with two terraces and a buried skirt. The top terminates
// below the base of the crown so its holdfast remains embedded.
export function limestone() {
  const g = new Colony();
  const rings = [
    [0.56, -0.88],
    [0.91, -0.34],
    [1, 0.03],
    [0.94, 0.23],
    [0.77, 0.32],
    [0.79, 0.44],
    [0.69, 0.59],
    [0.39, 0.69],
    [0.001, 0.73],
  ];
  g.grid(23, 8, true, (u, v) => {
    const a = u * tau,
      [r, y] = rings[Math.round(v * 8)];
    const radius = r * (1 + 0.123 * cos(3 * a) + 0.061 * cos(7 * a + v) + 0.038 * sin(12 * a - v));
    return [
      [radius * cos(a) + 0.087 * y, y + r * (0.043 * sin(4 * a + v * 2) + 0.069 * sin(a)), radius * sin(a)],
      shade(0x263747, 0x939269, v * 0.86 + 0.094 * cos(a * 4)),
    ];
  });
  return g.finish();
}
