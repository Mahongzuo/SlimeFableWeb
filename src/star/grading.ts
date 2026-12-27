import { GroundIndex } from './ground-index';
import * as T from 'three';
import { gradeFromPads, gradedMesh, unpackGeometry, type PreparedGrade } from './bake';
export { gradedMesh } from './bake';
import { BUILD_ITEMS } from '../home/build-catalog';
import { align, Y, V, type PlanetSurface } from './world';
import type { Site } from './settlement';

export const assetOf = (b: Site) => b.asset ?? (b.kind === '农田' ? 'farm-bed-wood' : undefined);
export function footprint(b: Site) {
  const d = BUILD_ITEMS[assetOf(b) ?? ''],
    scale = b.scale ?? 1;
  return { width: b.width ?? (d?.width ?? 2) * scale, depth: (b.depth ?? (d?.depth ?? 2) * scale)+(b.house&&!b.house.design.shape&&(b.house.design.porch||b.house.design.balcony)?2.9:0) };
}

// Intersect a radial ray with the building's tangent plane. A constant radius
// would still be a curved floor, especially near the corners of a large house.
export function grading(g: PlanetSurface, sites: Site[]) {
  const pads = sites
    .filter(
      (b) =>
        ['建筑', '农田', '厨房', '工坊', '牧场', '鱼塘'].includes(b.kind) &&
        BUILD_ITEMS[assetOf(b) ?? '']?.category !== 'plant',
    )
    .map((b) => {
      const n = new V(...b.n),
        q = align(n).multiply(new T.Quaternion().setFromAxisAngle(Y, b.yaw ?? 0)),
        { width, depth } = footprint(b);
      const x = new V(1, 0, 0).applyQuaternion(q),
        z = new V(0, 0, 1).applyQuaternion(q),
        r = g.r + g.naturalHeight(n);
      const margin = 1.4 + Math.min(2, Math.max(width, depth) * 0.12),
        range = Math.hypot(width, depth) / 2 + margin + 1;
      return { n, x, z, r, margin, range, width, depth };
    });
  return gradeFromPads(pads, g);
}

export class GroundWorks {
  private land: T.Mesh;
  private original: T.BufferGeometry;
  private grass = new Map<T.BufferAttribute, Float32Array>();
  private flowers = new Map<T.InstancedMesh, Float32Array>();
  private stamp = '';
  constructor(
    private g: PlanetSurface,
    root: T.Object3D,
    private prepared?: PreparedGrade,
  ) {
    this.land = root.getObjectByName('星球地表') as T.Mesh;
    this.original = this.land.geometry;
    root.traverse((o) => {
      if (o instanceof T.InstancedMesh && ['花野星群 · 花坡', 'Local flora', 'Fallen petals'].includes(o.name))
        this.flowers.set(o, new Float32Array(o.instanceMatrix.array));
      const attr = (o as T.Mesh).geometry?.getAttribute('aRoot');
      if (attr) this.grass.set(attr, new Float32Array(attr.array));
    });
  }
  apply(sites: Site[]) {
    const stamp = gradeStamp(sites);
    if (stamp === this.stamp) return;
    this.stamp = stamp;
    const grade = grading(this.g, sites);
    this.g.grade = grade.sample;
    if (this.land.geometry !== this.original) this.land.geometry.dispose();
    const ready = this.prepared;
    this.prepared = undefined;
    this.land.geometry =
      ready && ready.stamp === stamp ? unpackGeometry(ready.mesh) : gradedMesh(this.original, this.g, grade);
    this.g.meshGround = new GroundIndex(this.land.geometry, this.g.r);
    const v = new V();
    // The persistent flower drifts use instance transforms instead of grass roots.
    // Reapply the original matrices on remodel/removal so plants can return.
    for (const [mesh, raw] of this.flowers) {
      const matrices = mesh.instanceMatrix;
      matrices.array.set(raw);
      for (let i = 0; i < raw.length; i += 16) {
        v.fromArray(raw, i + 12);
        const r = v.length();
        if (!Number.isFinite(grade.sample(v.normalize(), r - this.g.r, true)))
          matrices.array.fill(0, i, i + 12);
      }
      matrices.needsUpdate = true;
    }
    for (const [attr, raw] of this.grass) {
      let dirty = false;
      for (let i = 0; i < raw.length; i += 4) {
        v.fromArray(raw, i);
        const r = v.length();
        v.normalize();
        const h = grade.sample(v, r - this.g.r, true);
        const removed = !Number.isFinite(h);
        const k = removed || Math.abs(h + this.g.r - r) < 1e-6 ? 1 : (this.g.r + h) / r;
        if (
          attr.array[i + 3] !== (removed ? 0 : raw[i + 3]) ||
          Math.abs(attr.array[i] - raw[i] * k) +
            Math.abs(attr.array[i + 1] - raw[i + 1] * k) +
            Math.abs(attr.array[i + 2] - raw[i + 2] * k) >
            1e-5
        ) {
          attr.setXYZW(i / 4, raw[i] * k, raw[i + 1] * k, raw[i + 2] * k, removed ? 0 : raw[i + 3]);
          dirty = true;
        }
      }
      if (dirty) attr.needsUpdate = true;
    }
  }
  dispose() {
    this.g.meshGround = undefined;
    this.g.grade = undefined;
    if (this.land.geometry !== this.original) this.land.geometry.dispose();
    this.land.geometry = this.original;
    this.grass.clear();
    for (const [mesh, raw] of this.flowers) {
      mesh.instanceMatrix.array.set(raw);
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.flowers.clear();
  }
}

export const gradeStamp = (sites: Site[]) =>
  JSON.stringify(sites.map((b) => [b.kind, b.asset, b.n, b.yaw, b.scale, b.width, b.depth, b.house?footprint(b).depth:null]));
