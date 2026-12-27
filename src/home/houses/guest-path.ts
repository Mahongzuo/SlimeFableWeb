import type { Box, Vec } from '../../slime/types';
export interface SiteField {
  ground: (x: number, z: number) => number | null;
  fluid: (x: number, z: number) => number | null;
  boxes: readonly Box[];
}
export type Trail = { points: Vec[]; arrived: boolean; bridge: boolean; blocker?: string };
export const gap = (p: Vec, q: Vec) => Math.hypot(p[0] - q[0], p[2] - q[2]);
type Cell = { p: Vec; i: number; j: number; score: number; cost: number; prev?: Cell; bridge: boolean };
function overlaps(b: Box, x: number, z: number, r: number) {
  const dx = x - (b.max[0] + b.min[0]) / 2,
    dz = z - (b.max[2] + b.min[2]) / 2,
    c = Math.cos(b.yaw || 0),
    s = Math.sin(b.yaw || 0);
  const u = Math.abs(dx * c - dz * s) - (b.max[0] - b.min[0]) / 2,
    v = Math.abs(dx * s + dz * c) - (b.max[2] - b.min[2]) / 2;
  return r === 0 ? u <= 0 && v <= 0 : Math.max(0, u) ** 2 + Math.max(0, v) ** 2 < r * r;
}
// Only structural floors can support a visitor. A low coffee table is still an obstacle.
export function guestField(
  field: SiteField,
  near: Vec,
  radius: number,
  ignore: ReadonlySet<string> = new Set(),
) {
  const buckets = new Map<number, Box[]>(),
    key = (x: number, z: number) => Math.floor(x / 2) * 100000 + Math.floor(z / 2);
  for (const b of field.boxes) {
    const x = (b.max[0] + b.min[0]) / 2,
      z = (b.max[2] + b.min[2]) / 2;
    const r = Math.hypot(b.max[0] - x, b.max[2] - z) + radius + 0.04;
    if (Math.abs(x - near[0]) > 48 + r || Math.abs(z - near[2]) > 48 + r || ignore.has(b.name ?? '')) continue;
    for (
      let i = Math.floor(Math.max(near[0] - 48, x - r) / 2);
      i <= Math.floor(Math.min(near[0] + 48, x + r) / 2);
      i++
    )
      for (
        let j = Math.floor(Math.max(near[2] - 48, z - r) / 2);
        j <= Math.floor(Math.min(near[2] + 48, z + r) / 2);
        j++
      ) {
        const k = i * 100000 + j;
        let list = buckets.get(k);
        if (!list) buckets.set(k, (list = []));
        list.push(b);
      }
  }
  return (x: number, z: number, y: number) => {
    const nearby = buckets.get(key(x, z)) ?? [],
      water = field.fluid(x, z);
    let floor = field.ground(x, z) ?? -Infinity,
      bridge = false;
    for (const b of nearby)
      if (
        /-(floor|deck)\d+$|drawn-footbridge|yard-platform/.test(b.name ?? '') &&
        overlaps(b, x, z, 0) &&
        b.max[1] <= y + 0.38
      ) {
        floor = Math.max(floor, b.max[1]);
        if (b.name?.includes('footbridge') && water !== null) bridge = true;
      }
    if (water !== null && water > floor + 0.003) return { reason: 'water' };
    if (!Number.isFinite(floor) || Math.abs(y - floor) > 0.38) return { reason: 'step' };
    for (const b of nearby)
      if (
        b.max[1] > floor + 0.035 &&
        b.min[1] < floor + Math.max(0.56, radius * 1.75) &&
        overlaps(b, x, z, radius)
      ) {
        if (/-(floor|deck)\d+$|drawn-footbridge|yard-platform/.test(b.name ?? '') && b.max[1] <= floor + 0.38)
          continue;
        return { reason: b.name || 'obstacle' };
      }
    return { point: [x, floor, z] as Vec, bridge };
  };
}
export type Probe = ReturnType<typeof guestField>;
// A bounded search yields between batches. Midpoint checks keep the animal on the bridge and out of walls.
export function* guestPath(start: Vec, goal: Vec, probe: Probe): Generator<void, Trail> {
  const step = 0.32,
    first = probe(start[0], start[2], start[1]);
  if (!first.point || gap(start, goal) > 40)
    return { points: [], arrived: false, bridge: false, blocker: first.reason || 'distance' };
  let best: Cell = { p: first.point, i: 0, j: 0, score: 0, cost: 0, bridge: !!first.bridge },
    blocked = '';
  const open = [best],
    costs = new Map([[0, 0]]);
  function result(n: Cell, arrived: boolean): Trail {
    const points: Vec[] = [];
    for (let t: Cell | undefined = n; t; t = t.prev) points.push(t.p);
    return { points: points.reverse(), arrived, bridge: n.bridge, blocker: arrived ? undefined : blocked };
  }
  for (let count = 0; open.length && count < 5800; count++) {
    if (count && count % 64 === 0) yield;
    let index = 0;
    for (let k = 1; k < open.length; k++) if (open[k].score < open[index].score) index = k;
    const cur = open[index],
      last = open.pop()!;
    if (index < open.length) open[index] = last;
    if (cur.cost > costs.get(cur.i * 1000 + cur.j)!) continue;
    if (gap(cur.p, goal) < gap(best.p, goal)) best = cur;
    if (gap(cur.p, goal) < 0.27) {
      const end = probe(goal[0], goal[2], cur.p[1]);
      if (end.point) return result({ ...cur, p: end.point, prev: cur }, true);
    }
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        const i = cur.i + di,
          j = cur.j + dj,
          key = i * 1000 + j,
          cost = cur.cost + Math.hypot(di, dj) * step;
        if (cost >= (costs.get(key) ?? Infinity) - 1e-6 || Math.hypot(i, j) * step > 43) continue;
        const x = start[0] + step * i,
          z = start[2] + step * j;
        const mid = probe(x - di * step * 0.5, z - dj * step * 0.5, cur.p[1]),
          end = mid.point ? probe(x, z, mid.point[1]) : mid;
        if (!end.point) {
          if (cur === best) blocked = end.reason ?? '';
          continue;
        }
        costs.set(key, cost);
        open.push({
          i,
          j,
          cost,
          p: end.point,
          prev: cur,
          bridge: !!(cur.bridge || mid.bridge || end.bridge),
          score: cost + gap(end.point, goal) * 1.12,
        });
      }
  }
  return result(best, false);
}
export function traceGuest(start: Vec, goal: Vec, probe: Probe) {
  const iter = guestPath(start, goal, probe);
  let s = iter.next();
  while (!s.done) s = iter.next();
  return s.value;
}
