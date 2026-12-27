import * as T from 'three';
import type { PlacedProp } from '../../life/state';
import { layout, type Rect } from '../../home/houses/design';
import type { Terrain } from '../collision/terrain';

type Vertex = { point: T.Vector3; id: number };
type Cut = { a: number; b: number; t: number };

// A thin wall can pass between every terrain probe on a valid old lot. Subtract
// just the occupied volume from indexed scenery. Terrain.window reads the same
// mesh, so contact and rendering agree even after the streaming window moves.
export function trimRoom(geo: T.BufferGeometry, toLocal: T.Matrix4, box: T.Box3) {
  const idx = geo.index?.array;
  if (!idx || geo.groups.length) return geo;
  const position = geo.attributes.position;
  const tri = new T.Triangle(),
    cuts: Cut[] = [];
  let indices: number[] | undefined;
  const read = (p: T.Vector3, i: number) => p.fromBufferAttribute(position, i).applyMatrix4(toLocal);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i],
      b = idx[i + 1],
      c = idx[i + 2];
    read(tri.a, a);
    read(tri.b, b);
    read(tri.c, c);
    if (!box.intersectsTriangle(tri)) {
      indices?.push(a, b, c);
      continue;
    }
    indices ??= Array.from(idx.subarray(0, i));
    let inside: Vertex[] = [
      { id: a, point: tri.a },
      { id: b, point: tri.b },
      { id: c, point: tri.c },
    ];
    // Peel off the outside polygon at each plane, preserving winding and UVs.
    for (const axis of ['x', 'z', 'y'] as const)
      for (const sign of [-1, 1]) {
        if (!inside.length) break;
        const edge = sign === 1 ? box.max[axis] : box.min[axis];
        const keep: Vertex[] = [],
          next: Vertex[] = [];
        let prev = inside[inside.length - 1];
        for (const cur of inside) {
          const d = (cur.point[axis] - edge) * sign,
            before = (prev.point[axis] - edge) * sign;
          if (d * before < 0) {
            const t = before / (before - d);
            const v = { point: prev.point.clone().lerp(cur.point, t), id: position.count + cuts.length };
            cuts.push({ a: prev.id, b: cur.id, t });
            next.push(v);
            keep.push(v);
          }
          if (d <= 0) next.push(cur);
          if (d >= 0) keep.push(cur);
          prev = cur;
        }
        if (keep.some((v) => (v.point[axis] - edge) * sign > 0))
          for (let j = 2; j < keep.length; j++) indices.push(keep[0].id, keep[j - 1].id, keep[j].id);
        inside = next;
      }
  }
  if (!indices) return geo;
  // Keep index arrays in the atlas renderer's realm (the stage is in an iframe).
  const result = new (geo.constructor as typeof T.BufferGeometry)();
  for (const name of Object.keys(geo.attributes)) {
    const attr = geo.getAttribute(name);
    const interleaved = 'data' in attr;
    const stride = interleaved ? attr.data.stride : attr.itemSize;
    const raw = attr.array;
    const array = new (raw.constructor as new (n: number) => typeof raw)(raw.length + cuts.length * stride);
    array.set(raw);
    const buffer = interleaved
      ? new T.InterleavedBufferAttribute(
          new T.InterleavedBuffer(array, stride),
          attr.itemSize,
          attr.offset,
          attr.normalized
        )
      : new T.BufferAttribute(array, attr.itemSize, attr.normalized);
    for (let i = 0; i < cuts.length; i++) {
      const { a, b, t } = cuts[i];
      for (let k = 0; k < attr.itemSize; k++) {
        // Avoid rounding a constant integer material ID down at a seam.
        const start = buffer.getComponent(a, k);
        const value = start + (buffer.getComponent(b, k) - start) * t;
        buffer.setComponent(
          position.count + i,
          k,
          !attr.normalized && !raw.constructor.name.startsWith('Float') ? Math.round(value) : value
        );
      }
    }
    result.setAttribute(name, buffer);
  }
  result.setIndex(indices);
  result.boundingSphere = geo.boundingSphere?.clone() ?? null;
  result.boundingBox = geo.boundingBox?.clone() ?? null;
  return result;
}

export class HouseClearance {
  private original = new Map<T.Mesh, T.BufferGeometry>();
  private stamp = '';
  restore() {
    for (const [mesh, geo] of this.original) {
      mesh.geometry.dispose();
      mesh.geometry = geo;
    }
    this.original.clear();
    this.stamp = '';
  }
  apply(t: Terrain, placed: PlacedProp[]) {
    const homes = placed.filter((p) => p.house);
    const stamp = JSON.stringify(homes.map((p) => [p.x, p.y, p.z, p.yaw, p.house!.design]));
    if (stamp === this.stamp) return;
    this.restore();
    this.stamp = stamp;
    for (const p of homes) {
      const d = p.house!.design,
        plan = layout(d);
      const inverse = new T.Matrix4()
        .makeRotationY(-p.yaw)
        .multiply(new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
      const boxes: T.Box3[] = [];
      const reserve = (r: Rect, h: number) => {
        boxes.push(
          new T.Box3(
            // Preserve walkable curbs below the deck, including the approach outside the door.
            new T.Vector3(r.x - r.w / 2, plan.rise - 0.02, r.z - r.d / 2),
            new T.Vector3(r.x + r.w / 2, h, r.z + r.d / 2)
          )
        );
      };
      for (const room of plan.rooms) if (!room.level) reserve(room, plan.rise + d.height);
      for (const door of plan.holes)
        if (door.exterior && door.door && !door.level)
          reserve(
            { ...door, w: door.w + (door.face % 2 ? 2 : 0), d: door.d + (door.face % 2 ? 0 : 2) },
            door.y + door.h
          );
      for (const mesh of t.nearby(p.x, p.z, Math.hypot(d.width, d.depth) / 2 + 1.5)) {
        if (!mesh.geometry.attributes.aMat) continue;
        const bounds = mesh.geometry.boundingBox?.clone().applyMatrix4(inverse);
        for (const box of boxes) {
          if (bounds && !bounds.intersectsBox(box)) continue;
          const geo = trimRoom(mesh.geometry, inverse, box);
          if (geo === mesh.geometry) continue;
          if (!this.original.has(mesh)) this.original.set(mesh, mesh.geometry);
          else mesh.geometry.dispose();
          mesh.geometry = geo;
        }
      }
    }
  }
}
