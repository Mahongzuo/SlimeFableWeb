import type { Box } from '../../slime/types';
import type { PlacedProp } from '../../life/state';
import { BUILD_ITEMS } from '../../home/build-catalog';
import { propDimensions } from '../../home/studio/model-catalog';
import { inside, type Region } from '../core/catalog';

// Instance positions are stored in closed-disc coordinates, before the radial offset.
export function trunks(stage: any, r: Region) {
  const out = new Map<string, Box[]>(),
    { c, s } = stage.world.ctx[r.i];
  for (const [name, set] of stage.world.sets) {
    if (
      !/^(bamboo|willow|spruce|fir|redwood|mangrove|birch|baobab|poplar|ginkgo|cedar|broad|cherry|maple|datepalm|coconut|acacia|eucalypt|juniper|pinyon|cypress|jungle|emergent|pine|oak|palm)/i.test(
        name,
      )
    )
      continue;
    const data = set.levels[0]?.run?.sorted;
    if (!data) continue;
    for (let i = 0; i < data.length; i += 12) {
      const x = c * data[i] - s * data[i + 2],
        z = s * data[i] + c * data[i + 2];
      if (!inside(r, x, z)) continue;
      const y = data[i + 1],
        h = Math.max(2, 6 * data[i + 5]),
        d = Math.max(0.14, Math.min(0.7, 0.23 * data[i + 4]));
      const key = Math.floor(x / 32) + ',' + Math.floor(z / 32),
        list = out.get(key) ?? [];
      list.push({ name, min: [x - d, y - 0.4, z - d], max: [x + d, y + h, z + d], camera: true, walkable: false });
      out.set(key, list);
    }
  }
  return (x: number, z: number, d: number) => {
    const result: Box[] = [];
    for (let i = Math.floor((x - d) / 32); i <= Math.floor((x + d) / 32); i++)
      for (let j = Math.floor((z - d) / 32); j <= Math.floor((z + d) / 32); j++)
        for (const b of out.get(i + ',' + j) ?? [])
          if (b.max[0] >= x - d && b.min[0] <= x + d && b.max[2] >= z - d && b.min[2] <= z + d) result.push(b);
    return result;
  };
}
// Restore the untouched samples before replaying footprints, so moving or
// removing a building never accumulates height changes.
export class Foundations {
  original = new Map<number, [number, number]>();
  stamp = '';
  constructor(
    public stage: any,
    public r: Region,
  ) {}
  apply(placed: PlacedProp[]) {
    const stamp = JSON.stringify(placed.map((p) => [p.itemId, p.x, p.y, p.z, p.scale, p.yaw, p.width, p.depth]));
    if (this.stamp === stamp) return;
    this.stamp = stamp;
    const { terrain: t, ctx } = this.stage.world,
      { c, s } = ctx[this.r.i],
      step = (this.r.n === 5 ? 7168 : 4480) / 4096;
    const changed = this.original.size > 0;
    for (const [k, [h, g]] of this.original) {
      t.heights[k] = h;
      t.grass[k] = g;
    }
    this.original.clear();
    for (const p of placed) {
      const def = BUILD_ITEMS[p.itemId];
      if (!def || def.waterAllowed || (!def.solid && !def.farmBed)) continue;
      const dim = propDimensions(def, p),
        d = Math.hypot(dim.width, dim.depth) / 2 + 2.5,
        co = Math.cos(p.yaw),
        si = Math.sin(p.yaw);
      const cx = c * p.x + s * p.z,
        cz = -s * p.x + c * p.z;
      for (let j = Math.floor((cz - d) / step) + 2048; j <= Math.ceil((cz + d) / step) + 2048; j++)
        for (let i = Math.floor((cx - d) / step) + 2048; i <= Math.ceil((cx + d) / step) + 2048; i++) {
          const dx = (i - 2047.5) * step - cx,
            dz = (j - 2047.5) * step - cz,
            x = c * dx - s * dz,
            z = s * dx + c * dz;
          const edge = Math.max(
            Math.abs(co * x - si * z) - dim.width / 2,
            Math.abs(si * x + co * z) - dim.depth / 2,
          );
          if (edge > 2 || !inside(this.r, p.x + x, p.z + z, 2)) continue;
          const k = i + j * 4096,
            h = t.heights[k];
          if (Math.abs(h - p.y) > 1.2) continue;
          if (!this.original.has(k)) this.original.set(k, [h, t.grass[k]]);
          const w = Math.min(1, Math.max(0, (2 - edge) / 1.5));
          t.heights[k] = h + (p.y - h) * w * w * (3 - 2 * w);
          if (edge < 0.5) t.grass[k] = 0;
        }
    }
    if (changed || this.original.size) {
      this.stage.G.uHeight.value.needsUpdate = true;
      this.stage.G.uGrassMask.value.needsUpdate = true;
      this.stage.world.forceShadow = true;
    }
  }
}
