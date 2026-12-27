import * as T from 'three';
import { batchAnimal } from '../../art/living/batch';
import type { FourBehavior } from './four-behavior';
export const ink = 0x211b29,
  ivory = 0xfff4d8,
  gold = 0xefaa42;
export type Joint = T.Group;
export type Point = [number, number, number];
export type Pose = {
  t: number;
  step: number;
  walk: number;
  feed: number;
  alert: number;
  look: number;
  fly: number;
  beat: number;
};
export const sides = [-1, 1];
export const { sin, cos, PI } = Math;
export const sat = (v: number) => Math.min(1, Math.max(0, v));
export function joint(parent: T.Object3D, x = 0, y = 0, z = 0, name = '') {
  const o = new T.Group();
  o.position.set(x, y, z);
  parent.add(o);
  o.name = name;
  return o;
}
// Local axes: forward +Z. Each mesh is a rigid link, baked to one vertex-colour skin.
export class Rig {
  root = new T.Group();
  private materials = new Map<number, T.MeshStandardMaterial>();
  private shapes = new Set<T.BufferGeometry>();
  readonly animate: ((p: Pose) => void)[] = [];
  private sphere: T.SphereGeometry;
  constructor(readonly far: boolean) {
    this.sphere = new T.SphereGeometry(1, far ? 8 : 16, far ? 6 : 11);
  }
  mesh(p: T.Object3D, g: T.BufferGeometry, c: number, x = 0, y = 0, z = 0) {
    let m = this.materials.get(c);
    if (!m) this.materials.set(c, (m = new T.MeshStandardMaterial({ color: c, roughness: 0.71 })));
    const o = new T.Mesh(g, m);
    this.shapes.add(g);
    o.position.set(x, y, z);
    o.castShadow = !this.far;
    o.receiveShadow = true;
    p.add(o);
    return o;
  }
  oval(p: T.Object3D, c: number, x: number, y: number, z: number, w: number, h = w, d = w, rx = 0, ry = 0, rz = 0) {
    const o = this.mesh(p, this.sphere, c, x, y, z);
    o.scale.set(w, h, d);
    o.rotation.set(rx, ry, rz, 'YXZ');
    return o;
  }
  link(p: T.Object3D, c: number, a: Point, b: Point, r: number, end = r) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      len = from.distanceTo(to);
    const o = this.mesh(p, new T.CylinderGeometry(end, r, len, this.far ? 5 : 9), c);
    o.position.lerpVectors(from, to, 0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.sub(from).normalize());
    return o;
  }
  arc(p: T.Object3D, c: number, r: number, ...points: Point[]) {
    const path = new T.CatmullRomCurve3(points.map((q) => new T.Vector3(...q)));
    return this.mesh(p, new T.TubeGeometry(path, points.length * (this.far ? 2 : 4), r, this.far ? 4 : 7, false), c);
  }
  // Elliptical sections along the spine, with a vertical offset and variable girth.
  loft(p: T.Object3D, c: number, ...rows: [number, number, number, number][]) {
    const n = this.far ? 9 : 20,
      xyz: number[] = [],
      idx: number[] = [];
    const path = new T.CatmullRomCurve3(
      rows.map(([z, y, w]) => new T.Vector3(z, y, w)),
      false,
      'catmullrom',
    );
    const profile = new T.CatmullRomCurve3(
      rows.map(([z, , w, h]) => new T.Vector3(z, h, w)),
      false,
      'catmullrom',
    );
    const k = (rows.length - 1) * (this.far ? 1 : 3);
    for (let j = 0; j <= k; j++) {
      const { x: z, y, z: w } = path.getPoint(j / k),
        h = profile.getPoint(j / k).y;
      for (let i = 0; i < n; i++) {
        const a = (i * PI * 2) / n;
        xyz.push(Math.max(0.001, w) * cos(a), y + Math.max(0.001, h) * sin(a), z);
        const u = j * n + i,
          v = j * n + ((i + 1) % n);
        if (j) idx.push(u - n, v - n, u, u, v - n, v);
      }
    }
    for (let i = 1; i < n - 1; i++) idx.push(0, i + 1, i, k * n, k * n + i, k * n + i + 1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return this.mesh(p, g, c);
  }
  eyes(p: Joint, x: number, y: number, z: number, r: number, rim: number = ink) {
    for (const s of sides) {
      const eye = joint(p, s * x, y, z, 'eye');
      this.oval(eye, rim, 0, 0, 0, r * 1.14, r * 1.14, r * 1.14);
      this.oval(eye, 0x171220, s * r * 0.28, 0, r * 0.38, r);
      this.oval(eye, 0xfffbed, s * r * 0.78, r * 0.42, r * 1.12, r * 0.3);
      this.animate.push(({ t }) => {
        eye.scale.y = 1 - 0.83 * Math.pow(Math.max(0, cos(t * 1.93 + 0.75)), 230);
      });
    }
  }
  finish(id: string, length: number, phase: number) {
    const { root } = this;
    const fixed = id.startsWith('perch-');
    batchAnimal(root, !fixed);
    // Perches never animate. Release the source nodes as soon as the static mesh is baked.
    if (fixed) for (const child of [...root.children]) if (child.name !== 'living-batch') root.remove(child);
    if (id === 'katydid') {
      const leaf = root.getObjectByName('living-batch') as T.SkinnedMesh;
      (leaf.material as T.MeshStandardMaterial).emissive.setHex(0x142509);
    }
    root.name = 'guest-' + id;
    root.scale.setScalar(length);
    root.traverse((o) => o.layers.set(1));
    let stride = 0;
    const update = (dt: number, time: number, moving: boolean, m?: FourBehavior) => {
      const t = time + phase;
      if (moving) stride += dt * 13;
      const walk = m?.walk ?? +moving;
      const pose: Pose = {
        t,
        step: m
          ? m.stridePhase(length, id === 'mountain-hare' ? 0.82 : id === 'little-egret' ? 0.5 : 0.47) * 2 * PI
          : stride,
        walk,
        alert: m?.alert ?? 0,
        look: m?.look ?? 0.25 * sin(t * 2),
        feed: m?.feed ?? sat(1.6 * sin(t * 1.45)),
        fly: m?.airborne ?? 1,
        beat: m?.beat ?? t * 14,
      };
      for (const fn of this.animate) fn(pose);
    };
    update(0, 0, false);
    return {
      root,
      update,
      dispose: () => {
        root.traverse((o) => {
          if (o instanceof T.Mesh && o.name === 'living-batch') {
            if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
            o.geometry.dispose();
            o.material.dispose();
          }
        });
        for (const g of this.shapes) g.dispose();
        for (const m of this.materials.values()) m.dispose();
        root.clear();
        this.animate.length = 0;
      },
    };
  }
}
