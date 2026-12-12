// Fictional street reactions. All state belongs to the current visit, never to a save.
import type { SwingAreaEvent } from '../../slime/combat';
import type { Box, Vec } from '../../slime/types';

export type Face = { x: number; y: number; z: number; yaw: number; hidden?: boolean };
export type Source = { name: string; seed: number; mover?: any; mesh?: any };
export type RenderPose = Face & { action: number };
export type Overrides = Map<string, Map<number, RenderPose | null>>;
const midpoint = (a: number, b: number) => (a + b) * 0.5;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export const roadVehicle = (name: string) =>
  /^v:(road|car|hatch|suv|taxi|bus|camper|rv|safari|rickshaw|cart|tractor|farmtractor|trailer|bike)$/.test(name);

export function center(box: Box): Vec {
  return [midpoint(box.min[0], box.max[0]), midpoint(box.min[1], box.max[1]), midpoint(box.min[2], box.max[2])];
}
// Work in the car's frame. A hit on a bumper counts even when the centre is out of range.
export function nearest(box: Box, point: Vec): Vec {
  const [x, , z] = center(box),
    a = box.yaw || 0,
    c = Math.cos(a),
    s = Math.sin(a);
  const dx = point[0] - x,
    dz = point[2] - z;
  const u = clamp(dx * c - dz * s, box.min[0] - x, box.max[0] - x);
  const v = clamp(dx * s + dz * c, box.min[2] - z, box.max[2] - z);
  return [x + c * u + s * v, clamp(point[1], box.min[1], box.max[1]), z - s * u + c * v];
}
export function touches(box: Box, event: SwingAreaEvent) {
  const { origin, forward, range, radius } = event;
  const q = nearest(box, origin),
    dy = Math.abs(origin[1] - q[1]);
  if (event.exec === 'AoE' && event.shape !== 'Cone')
    return Math.hypot(q[0] - origin[0], dy, q[2] - origin[2]) <= radius + 0.1;
  if (dy > 1) return false;
  // Clip the oriented rectangle against the four planes of the swing or thrust.
  const a = box.yaw || 0,
    c = Math.cos(a),
    s = Math.sin(a),
    [x, , z] = center(box);
  let shape = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => {
    const u = i * (box.max[0] - x),
      v = j * (box.max[2] - z);
    const X = x + c * u + s * v - origin[0],
      Z = z - s * u + c * v - origin[2];
    return [X * forward[0] + Z * forward[2], Z * forward[0] - X * forward[2]];
  });
  const cone = event.shape === 'Cone',
    k = cone ? 1.3 : 0,
    d = cone ? 0.25 : radius + 0.1;
  for (const [a, b, h] of [
    [1, 0, 0.1],
    [-1, 0, range + 0.1],
    [k, 1, d],
    [k, -1, d],
  ]) {
    const next: number[][] = [];
    for (let j = 0; j < shape.length; j++) {
      const p = shape[j],
        q = shape[(j + 1) % shape.length],
        f = a * p[0] + b * p[1] + h,
        g = a * q[0] + b * q[1] + h;
      if (f >= 0) next.push(p);
      if (f < 0 !== g < 0) {
        const t = f / (f - g);
        next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    shape = next;
  }
  return shape.length > 0;
}

export type Footing = (x: number, z: number, y: number) => number | undefined;
export type ObstacleClear = (x: number, y: number, z: number) => boolean;
export function escapePath(p: Face, origin: Vec, seed: number, foot: Footing, clear?: ObstacleClear) {
  const angle = Math.atan2(p.z - origin[2], p.x - origin[0]) + ((seed % 1) - 0.5) * 0.65;
  let best = [{ ...p }];
  const length = 17 + Math.floor((seed % 1) * 8);
  for (const turn of [0, 0.72, -0.72, 1.35, -1.35, 2.1, -2.1]) {
    const dx = 0.24 * Math.cos(angle + turn),
      dz = 0.24 * Math.sin(angle + turn),
      yaw = Math.atan2(-dz, dx);
    const path = [{ ...p, yaw }];
    for (let j = 1; j <= length; j++) {
      const x = p.x + dx * j,
        z = p.z + dz * j,
        prev = path[j - 1].y,
        y = foot(x, z, prev);
      if (y === undefined || !Number.isFinite(y) || Math.abs(y - prev) > 0.36) break;
      if (clear && !clear(x, y, z)) break;
      path.push({ x, y, z, yaw });
    }
    if (path.length > best.length) best = path;
    if (best.length >= length * 0.77) break;
  }
  return best;
}
export function retreat(path: Face[], age: number): RenderPose {
  const last = path.length - 1,
    out = (last * 0.24) / 4.7,
    back = (last * 0.24) / 1.64;
  const returning = age > out + 0.96;
  const index = clamp(returning ? last - ((age - out - 0.96) * 1.64) / 0.24 : (age * 4.7) / 0.24, 0, last);
  const j = Math.floor(index),
    a = path[j],
    b = path[Math.min(last, j + 1)],
    u = index - j;
  const action = age < out ? 2 : !returning ? 5 : age < out + 0.96 + back ? 1 : 0;
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    z: a.z + (b.z - a.z) * u,
    yaw: a.yaw + (returning ? Math.PI : 0),
    action: action * 16 + (((returning ? last - index : index) * 0.24 * (returning ? 4.1 : 2.6)) % (Math.PI * 2)),
  };
}

type Run = { source: Source; path: Face[]; start: number; end: number; pose: RenderPose };
export class StreetReactions {
  readonly overrides: Overrides = new Map();
  readonly hidden = new Map<Source, number>();
  readonly running = new Map<Source, Run>();
  private disabledMeshes = new Set<any>();
  constructor(
    private ctx: any,
    private models: any,
  ) {
    models.overrides = this.overrides;
    models.disabledMeshes = this.disabledMeshes;
  }
  private override(s: Source, value: RenderPose | null | undefined) {
    let map = this.overrides.get(s.name);
    if (!map) this.overrides.set(s.name, (map = new Map()));
    const key = Math.fround(s.seed);
    if (value === undefined) {
      map.delete(key);
      if (!map.size) this.overrides.delete(s.name);
    } else map.set(key, value);
  }
  private visibility(s: Source, hidden: boolean) {
    if (s.mesh) {
      if (hidden) this.disabledMeshes.add(s.mesh);
      else this.disabledMeshes.delete(s.mesh);
    } else this.override(s, hidden ? null : undefined);
    for (const rider of s.mover?.riders ?? []) this.override(rider, hidden ? null : undefined);
  }
  destroy(s: Source, time: number) {
    if (!roadVehicle(s.name) || this.hidden.has(s)) return false;
    this.hidden.set(s, time + 12);
    this.visibility(s, true);
    return true;
  }
  flee(s: Source, p: Face, origin: Vec, time: number, foot: Footing, clear?: ObstacleClear) {
    if (this.running.has(s)) return;
    const path = escapePath(p, origin, s.seed, foot, clear);
    const run = {
      source: s,
      path,
      start: time,
      end: time + 0.96 + (path.length - 1) * 0.24 * (1 / 4.7 + 1 / 1.64),
      pose: retreat(path, 0),
    };
    this.running.set(s, run);
    if (s.mover) s.mover.streetHold = run.end;
    this.advance(run, time);
  }
  private advance(run: Run, time: number) {
    const p = (run.pose = retreat(run.path, time - run.start));
    this.override(run.source, { ...p, x: this.ctx.X(p.x, p.z), z: this.ctx.Z(p.x, p.z), yaw: p.yaw + this.ctx.rot });
  }
  tick(time: number) {
    for (const [s, end] of this.hidden)
      if (time >= end) {
        this.visibility(s, false);
        this.hidden.delete(s);
      }
    for (const [s, run] of this.running) {
      if (time >= run.end) {
        if (s.mover) delete s.mover.streetHold;
        this.running.delete(s);
        this.override(s, undefined);
      } else this.advance(run, time);
    }
  }
  dispose() {
    for (const s of this.running.keys()) if (s.mover) delete s.mover.streetHold;
    this.running.clear();
    this.hidden.clear();
    this.disabledMeshes.clear();
    this.overrides.clear();
    if (this.models.overrides === this.overrides) {
      this.models.overrides = undefined;
      this.models.disabledMeshes = undefined;
    }
  }
}
