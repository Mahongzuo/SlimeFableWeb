import * as T from 'three';
import type { Vec } from '../../../../slime/types';
import type { Build } from '../build';
import { ivory, bronze, iron, green } from '../palette';
import { palace } from '../sites';
export const red = 0xb44838,
  blue = 0x286d80,
  wood = 0x995436,
  oak = 0x623929,
  leaf = 0x4c7e45,
  rose = 0xe07c86,
  cream = 0xffecc3,
  sun = 0xffc156,
  foam = 0x8cffe6;
export const pi = Math.PI,
  tau = 2 * pi,
  sin = Math.sin,
  cos = Math.cos;
// Bake small articulated props into one vertex-colour mesh per moving part.
const shapes = {
  box: new T.BoxGeometry(),
  ball: new T.SphereGeometry(0.5, 9, 6),
  pole: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  cap: new T.CylinderGeometry(0.32, 0.5, 1, 12),
  ring: new T.TorusGeometry(0.46, 0.04, 5, 26),
  gem: new T.OctahedronGeometry(0.5),
  gore: new T.CylinderGeometry(0.02, 0.5, 1, 3, 1, true, 0, pi / 6),
};
const mat = new T.Matrix4(),
  q = new T.Quaternion(),
  e = new T.Euler(),
  v = new T.Vector3(),
  col = new T.Color();
export class Craft {
  p: number[] = [];
  c: number[] = [];
  indices: number[] = [];
  add(
    key: keyof typeof shapes,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    rz = 0,
    ry = 0,
    rx = 0,
  ) {
    const g = shapes[key],
      a = g.attributes.position,
      n = this.p.length / 3;
    mat.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), new T.Vector3(w, h, d));
    col.set(color);
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i);
      const dim = 0.91 + v.y * 0.17;
      this.c.push(col.r * dim, col.g * dim, col.b * dim);
      v.applyMatrix4(mat);
      this.p.push(v.x, v.y, v.z);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.indices.push(n + g.index.getX(i));
    else for (let i = 0; i < a.count; i++) this.indices.push(n + i);
    return this;
  }
  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    return this.add('box', c, x, y, z, w, h, d, r);
  }
  ball(c: number, x: number, y: number, z: number, w: number, h = w, d = w) {
    return this.add('ball', c, x, y, z, w, h, d);
  }
  rod(c: number, x: number, y: number, z: number, w: number, h: number) {
    return this.add('pole', c, x, y, z, w, h, w);
  }
  bouquet(x = 0, y = 0, z = 0, c = rose) {
    this.add('cap', green, x, y + 0.2, z, 0.32, 0.45, 0.32, pi);
    for (let j = 0; j < 6; j++) {
      const u = x + 0.17 * sin(j * 2.4),
        v = z + 0.17 * cos(j * 2.4);
      this.add('ball', leaf, u, y + 0.42, v, 0.19, 0.36, 0.14, sin(j));
      this.ball(j % 3 ? c : cream, u, y + 0.58 + 0.08 * cos(j), v, 0.193);
    }
    return this;
  }
  mesh(root?: T.Object3D, pos: Vec = [0, 0, 0], bright = false) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    const opts = { vertexColors: true, side: T.DoubleSide };
    const m = new T.Mesh(
      g,
      bright ? new T.MeshBasicMaterial(opts) : new T.MeshStandardMaterial({ ...opts, roughness: 0.68 }),
    );
    m.position.fromArray(pos);
    m.name = 'Holiday craft';
    m.userData.walkThrough = true;
    m.castShadow = m.receiveShadow = !bright;
    root?.add(m);
    return m;
  }
}
export function hat() {
  return new Craft()
    .rod(oak, 0, 0.03, 0, 1, 0.067)
    .add('cap', 0xb68952, 0, 0.19, 0, 0.68, 0.32, 0.68)
    .rod(red, 0, 0.119, 0, 0.65, 0.094);
}
export function cone() {
  const k = new Craft().ball(wood, 0, 0, 0, 0.94, 1.28, 0.94);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      r = 0.411 - 0.16 * (i / 26) ** 2;
    k.add(
      'ball',
      i % 2 ? 0xaa6c3f : 0x83432f,
      r * sin(a),
      -0.48 + i * 0.04,
      r * cos(a),
      0.39,
      0.44,
      0.19,
      0.06,
      a,
      -0.39,
    );
  }
  return k.rod(oak, 0, 0.63, 0, 0.131, 0.28);
}
export function cart(c: number, flower: boolean) {
  const k = new Craft().box(wood, 0, 0.94, 0, 2.55, 1.08, 1.3).box(oak, 0, 1.54, 0, 2.76, 0.16, 1.52);
  for (const s of [-1, 1]) {
    k.box(c, 0, 0.96, s * 0.667, 2.31, 0.78, 0.071);
    for (let j = -3; j <= 3; j++) k.add('gem', bronze, j * 0.316, 0.96, s * 0.719, 0.17, 0.29, 0.082);
    for (const d of [-1, 1]) {
      k.add('ring', iron, s * 0.88, 0.435, d * 0.77, 0.86, 0.86, 1.2);
      for (let j = 0; j < 4; j++) k.box(wood, s * 0.88, 0.435, d * 0.77, 0.79, 0.061, 0.06, (j * pi) / 4);
      k.ball(bronze, s * 0.88, 0.435, d * 0.823, 0.157);
      k.rod(oak, s * 1.14, 2.08, d * 0.58, 0.073, 1.6);
    }
    for (let j = 0; j < 9; j++) {
      const shade = j % 2 ? ivory : c;
      k.add('box', shade, (j - 4) * 0.35, 2.97, s * 0.47, 0.35, 0.067, 1.01, 0, 0, s * 0.32);
      k.ball(shade, (j - 4) * 0.35, 2.79, s * 0.94, 0.35, 0.35, 0.1);
    }
  }
  for (let i = -2; i <= 2; i++)
    if (flower) k.bouquet(i * 0.46, 1.62, 0.14 * sin(i), [rose, sun, red, blue, rose][i + 2]);
    else
      k.add('cap', 0xcb945c, i * 0.47, 1.87, 0, 0.33, 0.5, 0.33, pi).ball(
        [rose, cream, green, red, sun][i + 2],
        i * 0.47,
        2.16,
        0,
        0.366,
      );
  return k;
}
export function souvenir(n: number) {
  const k = new Craft().rod(wood, 0, 0.11, 0, 1.27, 0.22).rod(bronze, 0, 0.244, 0, 1.31, 0.067);
  if (!n)
    k.bouquet(0, 0.29, 0)
      .add('ring', bronze, 0, 1.17, 0, 1.23, 1.23, 1)
      .ball(rose, -0.15, 1.25, 0, 0.31, 0.48, 0.09)
      .ball(rose, 0.15, 1.25, 0, 0.31, 0.48, 0.09)
      .ball(oak, 0, 1.24, 0, 0.08, 0.45, 0.12);
  else
    k.add('cap', ivory, 0, 0.85, 0, 0.74, 1.2, 0.74)
      .rod(red, 0, 1.41, 0, 0.71, 0.12)
      .rod(sun, 0, 1.64, 0, 0.44, 0.34)
      .add('cap', red, 0, 1.88, 0, 0.76, 0.19, 0.76);
  return k.mesh();
}
// A continuous bark shell with a cut end, growth rings and a dark hollow.
// All adjacent strips share coordinates. No disks or decals across the opening.
function pantry(k: Craft) {
  const nodes = 32;
  function ringPoint(i: number, band: number, side: number): Vec {
    const a = ((i % nodes) * tau) / nodes;
    const bark = 1.25 + 0.075 * sin(7 * a) + 0.035 * cos(13 * a);
    const radius = [0.655, 0.78, 0.82, 1.035, 1.066, bark - 0.12, bark][band];
    return [
      -87 + radius * cos(a),
      2.43 + radius * sin(a) * 0.94,
      17 + side * (1.51 + 0.067 * cos(a * 3) + 0.021 * sin(a * 7)),
    ];
  }
  function face(a: Vec, b: Vec, c: Vec, d: Vec, tint: number) {
    const offset = k.p.length / 3;
    col.setHex(tint);
    for (const pt of [a, b, c, d]) {
      k.p.push(...pt);
      k.c.push(col.r, col.g, col.b);
    }
    k.indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
  }
  const cut = [0xac7346, 0x8e5535, 0xc48a53, 0x995e3a, 0xc58c5e, 0x5a3623];
  for (let j = 0; j < nodes; j++) {
    for (const sign of [-1, 1])
      for (let u = 0; u < cut.length; u++) {
        const a = sign > 0 ? j : j + 1,
          b = sign > 0 ? j + 1 : j;
        face(
          ringPoint(a, u, sign),
          ringPoint(a, u + 1, sign),
          ringPoint(b, u + 1, sign),
          ringPoint(b, u, sign),
          cut[u],
        );
      }
    face(ringPoint(j, 0, 1), ringPoint(j + 1, 0, 1), ringPoint(j + 1, 0, -1), ringPoint(j, 0, -1), 0x452c21);
    face(
      ringPoint(j, 6, -1),
      ringPoint(j + 1, 6, -1),
      ringPoint(j + 1, 6, 1),
      ringPoint(j, 6, 1),
      [oak, 0x674931, 0x523420, 0x795035][j % 4],
    );
  }
  for (let j = 0; j < 14; j++) {
    const a = 0.85 + 0.43 * sin(j * 1.6);
    k.ball(
      j % 3 ? 0x5e7136 : leaf,
      -87 + 1.19 * cos(a),
      2.43 + 1.15 * sin(a),
      15.72 + j * 0.19,
      0.43,
      0.24,
      0.35,
    );
  }
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4;
    k.add(
      'cap',
      j % 2 ? 0x4e3024 : oak,
      -84 + 0.51 * cos(a),
      2.57,
      24 + 0.51 * sin(a),
      0.38,
      1.37,
      0.39,
      -1.11,
      -a,
    );
    for (let d = 0; d < 3; d++)
      k.add(
        'ball',
        d % 2 ? leaf : 0x748141,
        -84 + 1.21 * cos(a),
        2.54,
        24 + 1.21 * sin(a),
        0.13,
        0.46,
        0.09,
        d * 0.54 - 0.54,
        a,
      );
  }
}
export function furniture(b: Build) {
  const garden = b.id === palace,
    k = new Craft(),
    accent = garden ? green : red;
  function bench(x: number, y: number, z: number) {
    for (const s of [-1, 1]) {
      k.box(iron, x + s * 1.05, y + 0.32, z, 0.14, 0.73, 0.74);
      k.box(iron, x + s * 1.05, y + 0.74, z - 0.36, 0.13, 0.91, 0.12);
    }
    for (let i = -1; i <= 1; i++) k.box(wood, x, y + 0.69, z + 0.225 * i, 2.84, 0.11, 0.206);
    k.box(wood, x, y + 1.08, z - 0.373, 2.84, 0.26, 0.13);
  }
  function cafe(x: number, y: number, z: number, chess = false) {
    k.rod(iron, x, y + 0.46, z, 0.17, 0.95).rod(wood, x, y + 0.99, z, 1.9, 0.15);
    for (const d of [-1, 1])
      k.rod(iron, x + d * 1.32, y + 0.26, z, 0.09, 0.53).rod(accent, x + d * 1.32, y + 0.55, z, 0.68, 0.12);
    if (chess) {
      for (let i = 0; i < 64; i++)
        k.box(
          (i + Math.floor(i / 8)) % 2 ? cream : oak,
          x + ((i % 8) - 3.5) * 0.1375,
          y + 1.1,
          z + (Math.floor(i / 8) - 3.5) * 0.1375,
          0.1375,
          0.07,
          0.1375,
        );
      for (let i = 0; i < 8; i++)
        for (const d of [-1, 1])
          k.rod(d > 0 ? bronze : iron, x + (i - 3.5) * 0.1375, y + 1.23, z + d * 0.37, 0.092, 0.22);
    } else {
      k.rod(oak, x, y + 2, z, 0.083, 2.98).ball(bronze, x, y + 3.55, z, 0.21);
      for (let j = 0; j < 12; j++)
        k.add('gore', j % 2 ? ivory : accent, x, y + 3.09, z, 4.72, 0.76, 4.72, 0, (j * pi) / 6);
      for (const d of [-1, 1])
        k.rod(cream, x + 0.57 * d, y + 1.2, z, 0.23, 0.28).rod(oak, x + 0.57 * d, y + 1.35, z, 0.186, 0.021);
      k.bouquet(x, y + 1.073, z + 0.43);
    }
  }
  function picnic(x: number, z: number) {
    for (let j = -3; j <= 3; j++) k.box(j % 2 ? ivory : accent, x + j * 0.48, 2.49, z, 0.48, 0.15, 2.44);
    k.add('cap', wood, x, 2.85, z, 0.83, 0.58, 0.74, pi).add('ring', oak, x, 3.15, z, 0.66, 0.84, 0.68);
    for (let j = 0; j < 5; j++)
      k.ball(j % 2 ? red : sun, x + 0.27 * sin(j * 2), 3.15, z + 0.25 * cos(j * 2), 0.23);
  }
  const u = garden ? -1 : 1;
  k.box(oak, u * 4.67, 1.49, 93, 1.31, 0.82, 0.7).box(wood, u * 4.67, 2.19, 93, 1, 0.61, 0.61);
  for (const d of [-1, 1]) k.box(bronze, u * 4.67 + d * 0.34, 1.88, 93, 0.079, 1.59, 0.746);
  const cartBody = cart(accent, garden).mesh(b.root, [u * 3.66, 1.1, 86]);
  if (cartBody.material instanceof T.MeshStandardMaterial) b.finishSurface?.(cartBody.material, 'craft');
  if (garden) {
    bench(25, 2.4, 58);
    bench(-26, 2.4, 58);
    picnic(-64, 58);
    cafe(35, 2.4, 59);
    cafe(44, 2.4, 58);
    cafe(55, 2.4, 56);
    for (const x of [-86, -79, -73]) {
      k.rod(oak, x, 3.65, 31, 0.25, 2.75)
        .box(wood, x, 5, 31, 0.91, 1, 0.83)
        .ball(iron, x, 5.08, 31.41, 0.38, 0.38, 0.16);
      for (const d of [-1, 1]) k.box(green, x + d * 0.29, 5.59, 31, 0.75, 0.12, 1.12, -d * 0.54);
    }
    for (let j = 0; j < 28; j++) {
      const x = -82 + 8 * sin(j * 7),
        z = 29 + 2 * cos(j * 2.4);
      k.rod(ivory, x, 2.6, z, 0.12, 0.53).ball(j % 2 ? red : wood, x, 2.88, z, 0.48, 0.31, 0.48);
    }
    // Two sides and lintel leave a real opening for the spread body.
    for (const d of [-1, 1]) {
      b.hit(-87 + d * 0.99, 2.98, 17, 0.65, 1.25, 3);
    }
    pantry(k);
    b.hit(-87, 3.37, 17, 1.39, 0.75, 3);
    k.add('cap', oak, -84, 5.31, 24, 1.07, 5.87, 1.07);
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4;
      k.add(
        'cap',
        oak,
        -84 + 0.74 * cos(a),
        6.7 + 0.24 * sin(j),
        24 + 0.74 * sin(a),
        0.35,
        2.43,
        0.35,
        -0.76,
        -a,
      );
    }
    for (let j = 0; j < 7; j++)
      k.ball(
        j % 2 ? leaf : green,
        -84 + 1.35 * cos(j),
        8 + 0.4 * sin(j * 2),
        24 + 1.3 * sin(j),
        3.29,
        2.19,
        3.03,
      );
    k.rod(bronze, 63, 3.04, 50, 0.22, 1.47)
      .add('cap', bronze, 63, 3.84, 50, 2.25, 0.52, 2.25, pi)
      .rod(blue, 63, 4.09, 50, 2.14, 0.074);
    for (const d of [-1, 1]) k.box(oak, 49 + d * 0.62, 3.42, 44, 0.13, 2.44, 0.15, -d * 0.33);
    k.box(wood, 49, 4.51, 44, 2.32, 1.71, 0.14).box(cream, 49, 4.51, 44.1, 2.11, 1.51, 0.082);
    for (const d of [-1, 1]) for (const j of [0, 1, 2]) bench(d * 5.33, 7.4, -11 - j * 3);
  } else {
    cafe(39, 2.4, 33);
    cafe(48, 2.4, 30, true);
    picnic(76, 31);
    bench(32, 2.4, 38);
    bench(79, 10.4, 10);
    k.rod(bronze, 72, 11.39, 10, 0.134, 2.05).add('pole', iron, 72, 12.43, 10, 0.37, 2, 0.37, 0, 0.45, 1.36);
    k.rod(wood, 13, 3.56, 47, 0.16, 2.06)
      .add('ring', red, 13, 4.06, 47.12, 1.38, 1.38, 2)
      .add('cap', wood, 14, 2.96, 47, 0.88, 0.79, 0.88, pi);
    for (let j = 0; j < 5; j++) {
      k.box(oak, -54, 4.2 + j * 0.35, 20, 0.97, 0.128, 0.47);
    }
    k.box(red, -54, 5.96, 20, 1.5, 0.25, 1.22);
    for (const d of [-1, 1]) k.box(ivory, -54 + d * 0.57, 5.08, 20, 0.16, 2.45, 0.17);
    for (let i = 0; i < 18; i++) {
      const x = -92 + cos(i * 0.9) * 5,
        z = 11 + sin(i * 0.9) * 4;
      k.ball(i % 2 ? 0x74695a : 0x928474, x, 2.59, z, 2.15, 0.77, 1.85);
      k.add('ball', leaf, x + 0.54, 2.9, z, 0.41, 1.29, 0.24, 0.42 * i);
      k.ball(cream, x + 0.8, 2.87, z, 0.36, 0.16, 0.27);
    }
    k.add('ball', 0x625851, -114, -0.29, 4, 2.85, 1.18, 2.32, 0, 0.7);
    k.ball(0x307c84, -92, 2.54, 11, 10.3, 0.24, 8.32);
    for (const d of [-1, 1]) k.ball(0x615550, -95 + d * 2.16, 3.23, 19, 3.46, 3.69, 4.1);
    k.ball(0x75654f, -95, 5.39, 19, 6.49, 2, 3.92);
    k.add('pole', wood, -81, 2.88, 20, 0.87, 5, 0.84, pi / 2);
    for (let j = 0; j < 3; j++) {
      const x = 18 + 8 * j,
        y = 3.36 + j * 0.69;
      k.box(wood, x, y, 39, 3.15, 0.31, 2.88);
      b.hit(x, y, 39, 3.15, 0.31, 2.88);
      for (const d of [-1, 1]) k.rod(oak, x + d * 1.12, (y + 2.39) / 2, 39, 0.22, y - 2.3);
    }
  }
  const x = garden ? -79 : -80,
    z = garden ? 36 : 10;
  k.box(wood, x, 3.07, z, 6, 0.34, 4);
  b.hit(x, 3.07, z, 6, 0.34, 4);
  for (const d of [-1, 1]) for (const s of [-1, 1]) k.rod(oak, x + 2.7 * d, 2.98, z + 1.65 * s, 0.17, 1.42);
  const props = k.mesh(b.root);
  if (props.material instanceof T.MeshStandardMaterial) b.finishSurface?.(props.material, 'craft');
}
