import type { Vec } from '../../slime/types';
import { inside, radius, rebase, regions, type Region } from '../core/catalog';
import type { WorldAtlas } from './atlas';

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export function ease(t: number) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}
export function offset(p: Vec, yaw: number, x: number, y: number, z: number): Vec {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return [p[0] + x * c + z * s, p[1] + y, p[2] + z * c - x * s];
}
export function sector(p: Vec, r: Region, gapOffset: number) {
  if (inside(r, p[0], p[2])) return { r, p, turn: 0 };
  for (const other of regions) {
    if (other.n !== r.n || other.i === r.i) continue;
    const q = rebase(p, r.i, other.i, gapOffset);
    if (inside(other, q[0], q[2])) return { r: other, p: q, turn: ((other.i - r.i) * Math.PI) / 4 };
  }
  // A small flyable apron outside the rim also covers the moving gaps.
  if (Math.hypot(p[0] + gapOffset, p[2]) < radius(r.n) + gapOffset + 45) return { r, p, turn: 0 };
}
export type Pad = { origin: Vec; feet: Vec; yaw: number; start?: Vec };
type Environment = Pick<WorldAtlas, 's' | 'region' | 'terrain' | 'stage'>;
export function ground(a: Environment, x: number, z: number) {
  if (!inside(a.region!, x, z)) return null;
  const t = a.terrain!;
  return Math.max(
    t.height(x, z),
    a.s.world.support(x, z, Infinity, true) ?? -Infinity,
    t.water(x, z) ?? -Infinity,
    a.stage.world.surfaceHeight(t.r.i, x, z, 1.65),
  );
}
function dry(a: Environment, x: number, z: number) {
  if (!inside(a.region!, x, z, 2)) return;
  const w = a.s.world,
    y = w.support(x, z, Infinity, true);
  if (
    y == null ||
    !Number.isFinite(y) ||
    y < -600 ||
    (a.terrain!.water(x, z) ?? -Infinity) > y - 0.04 ||
    (w.fluid(x, z) ?? -Infinity) > y - 0.04
  )
    return;
  return y;
}
export function padAt(a: Environment, x: number, z: number, yaw: number): Pad | undefined {
  if (!inside(a.region!, x, z, 6)) return;
  const y = dry(a, x, z);
  if (y == null) return;
  const t = a.terrain!,
    w = a.s.world;
  if (
    t.sites.some((q) => q.valid && q.p.kind !== 'poi' && Math.hypot(x - q.x, z - q.z) < 5) ||
    t.trees(x, z, 4).length ||
    a.stage.world.surfaceHeight(t.r.i, x, z, 3.8) > y + 1.75
  )
    return;
  const origin: Vec = [x, y, z];
  let high = y;
  for (const dx of [-1, 0, 1])
    for (const dz of [-1.55, 0, 1.55]) {
      const [u, , v] = offset(origin, yaw, dx, 0, dz);
      const h = dry(a, u, v);
      if (h == null || Math.abs(y - h) > 0.48) return;
      high = Math.max(high, h);
    }
  // Check the passenger's route, the tail and the rotor disc separately.
  origin[1] = high + 0.06;
  const feet = offset(origin, yaw, 2.52, 0, -0.46);
  const foot = dry(a, feet[0], feet[2]);
  if (foot == null || Math.abs(foot - high) > 0.66) return;
  feet[1] = foot;
  if (
    w.cast([feet[0], foot + 0.36, feet[2]], [feet[0], foot + 2, feet[2]], 0.29) ||
    w.cast([feet[0], foot + 0.65, feet[2]], [x, high + 1.35, z], 0.31) ||
    w.cast([x, high + 1.5, z], offset(origin, yaw, 0, 2, 5.35), 0.78)
  )
    return;
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 6;
    if (w.cast(offset(origin, angle, -3.95, 2.95, 0), offset(origin, angle, 3.95, 2.95, 0), 0.43)) return;
  }
  return { origin, feet, yaw };
}
export function pickup(a: Environment) {
  const s = a.s;
  // At a sloped gate (notably San Francisco) a level patch can be one hop
  // away. Test the extra hop for clearance before moving the passenger.
  for (const walk of [0, 1.45, 2.8, 4.1]) {
    for (let i = 0; i < 16; i++) {
      const yaw = s.yaw - 2.13 + (Math.ceil(i / 2) * (i % 2 === 1 ? 1 : -1) * Math.PI) / 8;
      const [x, , z] = offset(s.position, yaw, -2.52 - walk, 0, 0.46);
      const pad = padAt(a, x, z, yaw);
      if (!pad || Math.abs(pad.feet[1] - s.position[1]) > (walk ? 0.98 : 0.39)) continue;
      if (!walk) pad.feet = [...s.position];
      else {
        const from = offset(s.position, 0, 0, 0.68, 0),
          to = offset(pad.feet, 0, 0, 0.68, 0);
        if (s.world.cast(from, to, 0.26)) continue;
        pad.start = [...s.position];
      }
      return pad;
    }
  }
}
export function landing(a: Environment, p: Vec, yaw: number) {
  if (!inside(a.region!, p[0], p[2], 1)) return;
  for (let i = 0; i < 48; i++) {
    const d = Math.sqrt(i) * 1.78,
      b = i * 2.39996;
    const x = p[0] + Math.cos(b) * d,
      z = p[2] + Math.sin(b) * d;
    const pad = padAt(a, x, z, yaw);
    if (pad && pad.origin[1] + 1 < p[1] && !a.s.world.cast(p, [x, p[1], z], 1)) return pad;
  }
}
