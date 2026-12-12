import * as T from 'three';
import type { Vec } from '../../../../../slime/types';

export const { cos, sin, PI: pi } = Math,
  tau = pi * 2,
  sides = [-1, 1];
export const ink = 0x241b22,
  milk = 0xffefd2;
type Tint = number | ((x: number, y: number, z: number, u: number, v: number) => number);
export type Ring = [z: number, y: number, width: number, depth: number];
export type Node = [x: number, y: number, z: number, radius: number];
const colour = new T.Color();
const tmp = new T.Vector3();
const axisZ = new T.Vector3(0, 0, 1);
export function blend(a: number, b: number, f: number) {
  f = Math.min(1, Math.max(0, f));
  const g = 1 - f;
  return (
    (Math.round((a >> 16) * g + (b >> 16) * f) << 16) |
    (Math.round(((a >> 8) & 255) * g + ((b >> 8) & 255) * f) << 8) |
    Math.round((a & 255) * g + (b & 255) * f)
  );
}
export function sample(points: number[][], t: number, k: number) {
  const u = Math.min(points.length - 1.00001, t * (points.length - 1)),
    i = Math.floor(u),
    v = u - i;
  const a = points[Math.max(0, i - 1)][k],
    b = points[i][k],
    c = points[i + 1][k],
    d = points[Math.min(i + 2, points.length - 1)][k];
  return b + 0.5 * v * (c - a + v * (2 * a - 5 * b + 4 * c - d + v * (3 * (b - c) + d - a)));
}

// One vertex-painted mesh per articulated part. Wrap the angular seam by index.
export class Form {
  private vertices: number[] = [];
  private colours: number[] = [];
  private faces: number[] = [];
  constructor(readonly fine: boolean) {}
  private grid(
    cols: number,
    rows: number,
    closed: boolean,
    tint: Tint,
    point: (u: number, v: number) => Vec,
    reverse = false,
  ) {
    const start = this.vertices.length / 3,
      step = closed ? cols : cols + 1;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < step; i++) {
        const u = i / cols,
          v = j / rows,
          [x, y, z] = point(u, v);
        this.vertices.push(x, y, z);
        colour.setHex(typeof tint === 'function' ? tint(x, y, z, u, v) : tint);
        this.colours.push(colour.r, colour.g, colour.b);
        if (j < rows && i < cols) {
          const a = start + j * step + i,
            b = start + j * step + ((i + 1) % step);
          if (reverse) this.faces.push(a, a + step, b, b, a + step, b + step);
          else this.faces.push(a, b, a + step, b, b + step, a + step);
        }
      }
  }
  bulb(c: Tint, x: number, y: number, z: number, w: number, h = w, d = w, rz = 0, ry = 0, rx = 0, steps = 14) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'));
    const count = this.fine ? steps : Math.max(6, Math.round(steps * 0.48));
    this.grid(count, Math.ceil(count * 0.61), true, c, (u, v) => {
      const r = sin(pi * v);
      tmp.set(w * r * cos(tau * u), h * r * sin(tau * u), -d * cos(pi * v)).applyQuaternion(q);
      return [x + tmp.x, y + tmp.y, z + tmp.z];
    });
    return this;
  }
  body(c: Tint, rings: Ring[], facets = 36) {
    this.grid(this.fine ? facets : 12, (rings.length - 1) * (this.fine ? 5 : 2), true, c, (u, v) => [
      Math.max(0.00001, sample(rings, v, 2)) * cos(u * tau),
      sample(rings, v, 1) + Math.max(0.00001, sample(rings, v, 3)) * sin(u * tau),
      sample(rings, v, 0),
    ]);
    return this;
  }
  // Transport an orthogonal frame down a tapered curve. Flatten the second axis for fins.
  stem(c: Tint, nodes: Node[], flat = 1, sides = 8) {
    const rows = (nodes.length - 1) * (this.fine ? 4 : 2);
    const normal = new T.Vector3(),
      tangent = new T.Vector3(),
      binormal = new T.Vector3();
    let x = 0,
      y = 0,
      z = 0,
      r = 0;
    this.grid(this.fine ? sides : Math.max(4, Math.floor(sides / 2)), rows, true, c, (u, v) => {
      if (u === 0) {
        const a = Math.max(0, v - 0.008),
          b = Math.min(1, v + 0.008);
        tangent
          .set(
            sample(nodes, b, 0) - sample(nodes, a, 0),
            sample(nodes, b, 1) - sample(nodes, a, 1),
            sample(nodes, b, 2) - sample(nodes, a, 2),
          )
          .normalize();
        if (!v) {
          if (Math.abs(tangent.x) > 0.9) normal.copy(axisZ);
          else normal.set(1, 0, 0);
        }
        binormal.crossVectors(tangent, normal).normalize();
        normal.crossVectors(binormal, tangent).normalize();
        x = sample(nodes, v, 0);
        y = sample(nodes, v, 1);
        z = sample(nodes, v, 2);
        r = Math.max(0.00001, sample(nodes, v, 3));
      }
      const l = r * cos(u * tau),
        h = r * sin(u * tau) * flat;
      return [
        x + l * normal.x + h * binormal.x,
        y + l * normal.y + h * binormal.y,
        z + l * normal.z + h * binormal.z,
      ];
    });
    return this;
  }
  sheet(c: Tint, point: (u: number, v: number) => Vec, cols = 18, rows = 14, reverse = false) {
    this.grid(
      this.fine ? cols : Math.max(4, cols >> 2),
      this.fine ? rows : Math.max(3, rows >> 2),
      false,
      c,
      point,
      reverse,
    );
  }
  eye(s: number, x: number, y: number, z: number, r: number, iris = 0x8e5634) {
    this.bulb(0x392633, x * s, y, z, r * 1.06, r * 1.13, r);
    this.bulb(iris, (x + 0.14 * r) * s, y - 0.035 * r, z + 0.18 * r, r, r, r);
    this.bulb(0x13131f, (x + 0.35 * r) * s, y + 0.07 * r, z + 0.39 * r, r * 0.82, r * 0.87, r * 0.84);
    if (this.fine) {
      this.bulb(
        0xfffefa,
        (x + 0.78 * r) * s,
        y + 0.54 * r,
        z + 0.916 * r,
        r * 0.245,
        r * 0.25,
        r * 0.224,
        0,
        0,
        0,
        9,
      );
      this.bulb(0x96cde3, (x + 1.03 * r) * s, y - 0.19 * r, z + 0.82 * r, r * 0.104);
    }
  }
  finish() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3));
    geo.setIndex(this.faces);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
}

type Finish = 'fur' | 'wet' | 'wing' | 'shell';
export class Atelier {
  private shapes = new Map<string, T.BufferGeometry>();
  private finishes = new Map<Finish, T.MeshStandardMaterial>();
  private finish(type: Finish) {
    let m = this.finishes.get(type);
    if (m) return m;
    const fur = type === 'fur',
      wing = type === 'wing';
    m = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: fur ? 0.83 : wing ? 0.48 : type === 'wet' ? 0.39 : 0.58,
      side: T.DoubleSide,
    });
    // Small directional flecks follow the model, not the camera. Fade below pixel resolution.
    m.customProgramCacheKey = () => 'glass-wild-' + type;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 coatPos;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncoatPos=position;');
      shader.fragmentShader =
        'varying vec3 coatPos;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 vec3 fibre = coatPos * ${fur ? 'vec3(345.,360.,91.)' : wing ? 'vec3(210.,184.,158.)' : 'vec3(126.,160.,100.)'};
 float cover=1.-smoothstep(.38,1.65,length(fwidth(fibre)));
 vec3 seed=fract(floor(fibre)*vec3(.1031,.1030,.0973));
 seed+=dot(seed,seed.yzx+33.33);
 float stipple=fract((seed.x+seed.y)*seed.z);
 diffuseColor.rgb*=1.+(stipple-.5)*cover*${fur ? '.28' : '.16'};
 `,
        );
    };
    this.finishes.set(type, m);
    return m;
  }
  piece(parent: T.Object3D, key: string, fine: boolean, type: Finish, build: (f: Form) => void) {
    const id = key + (fine ? '/near' : '/far');
    let g = this.shapes.get(id);
    if (!g) {
      const f = new Form(fine);
      build(f);
      g = f.finish();
      this.shapes.set(id, g);
    }
    const m = new T.Mesh(g, this.finish(type));
    m.name = id;
    m.castShadow = fine;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
}
export type Pose = (t: number, rare: boolean, moving: boolean, scared: boolean, special: boolean) => void;
export type Design = (studio: Atelier, root: T.Group, n: number, fine: boolean) => Pose;
