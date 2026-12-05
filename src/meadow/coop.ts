import { adult, type Bird } from './life';
// Metres in the coop's own frame. The centre aisle and the single ramp are
// transit-only. Reserve a complete path before moving, so two hens cannot
// meet halfway through the narrow doorway, even when their ages change.
type Point = [number, number];
const nodes: Record<string, Point> = {
  fork: [0, 0.81],
  gate: [0, 1.43],
  outside: [0, 1.83],
  foot: [0, 0.53],
  door: [0, -0.18],
  front: [0, -0.49],
  back: [0, -0.975],
  nest: [1.53, -0.24],
  hatch: [1.52, 0.105],
  west: [-1.52, 0.105],
  drink: [1.5, 0.34],
};
const edges: Record<string, string[]> = {};
function link(...ids: string[]) {
  for (let i = 1; i < ids.length; i++) {
    const a = ids[i - 1],
      b = ids[i];
    (edges[a] ??= []).push(b);
    (edges[b] ??= []).push(a);
  }
}
link('outside', 'gate', 'fork', 'foot', 'door', 'front', 'back');
for (const [side, s] of [
  ['L', -1],
  ['R', 1],
] as const) {
  for (let i = 0; i < 3; i++) {
    const z = [0.105, 0.58, 1.055][i];
    nodes[side + i] = [s * 0.925, z];
    nodes[side + 'a' + i] = [s * 0.47, z];
    link(side + i, side + 'a' + i);
  }
  nodes[side + 'turn'] = [s * 0.47, 0.81];
  link(side + 'a0', side + 'a1', side + 'turn', side + 'a2');
  link(side + 'turn', 'fork');
  for (const row of ['front', 'back']) {
    nodes[row + side] = [s * 0.555, nodes[row][1]];
    link(row, row + side);
  }
}
link('L0', 'west');
link('R0', 'hatch', 'nest');
link('hatch', 'drink');
const yard = ['L0', 'R1', 'L1', 'R2', 'L2', 'west'],
  beds = ['backL', 'backR', 'back', 'frontL', 'frontR', 'front'];
const bed = (n: string) => beds.includes(n);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export function floorAt(x: number, z: number) {
  if (Math.abs(x) < 1.04 && z <= -0.18) return 0.535;
  if (Math.abs(x) < 0.29 && z < 0.53) return 0.173 + (0.362 * (0.53 - z)) / 0.71;
  return 0.173;
}
export type Motion = {
  id: number;
  x: number;
  z: number;
  angle: number;
  at: string;
  path: string[];
  size: number;
  away: boolean;
  walking: boolean;
  eggs: number;
  lay: boolean;
  hold: number;
  rest: boolean;
  action: string;
  stride: number;
};
export const radius = (age: number) => (age >= adult ? 0.212 : age >= adult * 0.5 ? 0.183 : 0.153);
function clear(a: Point, b: Point, o: Motion, r: number) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    u = Math.min(1, Math.max(0, ((o.x - a[0]) * dx + (o.z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a[0] + dx * u - o.x, a[1] + dz * u - o.z) >= r + o.size + 0.012;
}
export class CoopWalk {
  birds = new Map<number, Motion>();
  clock = 0;
  private acc = 0;
  private initialized = false;
  private turn = 0;
  private sleep = false;
  private wake = false;
  private wait = 0;
  private route(o: Motion, to: string) {
    const q = [[o.at]],
      seen = new Set<string>([o.at]);
    for (const path of q) {
      const a = path[path.length - 1];
      if (a === to) {
        o.path = path.slice(1);
        o.rest = false;
        return true;
      }
      for (const b of edges[a] ?? []) {
        if (seen.has(b) || [...this.birds.values()].some((v) => v !== o && !clear(nodes[a], nodes[b], v, o.size)))
          continue;
        seen.add(b);
        q.push([...path, b]);
      }
    }
    return false;
  }
  update(list: Bird[], dt: number) {
    const ids = new Set(list.map((b) => b.id));
    for (const o of this.birds.values()) o.away = !ids.has(o.id);
    for (const b of list) {
      let o = this.birds.get(b.id);
      if (!o) {
        if (this.initialized && [...this.birds.values()].some((v) => v.path.length)) continue;
        const free = (k: string) =>
          ![...this.birds.values()].some((v) => !clear(nodes[k], nodes[k], v, 0.212) || v.path.includes(k));
        const at = (!this.initialized ? yard : [...(b.age < 10000 ? ['hatch'] : []), ...yard]).find(free);
        if (!at) continue;
        const [x, z] = nodes[at];
        o = {
          id: b.id,
          x,
          z,
          at,
          angle: 0,
          path: [],
          size: radius(b.age),
          away: false,
          walking: false,
          eggs: b.eggs,
          lay: false,
          hold: 0,
          rest: false,
          action: 'idle',
          stride: 0,
        };
        this.birds.set(b.id, o);
      }
      o.size = radius(b.age);
      o.lay ||= b.eggs > o.eggs;
      o.eggs = b.eggs;
    }
    this.initialized = true;
    this.acc += Math.max(0, Math.min(dt, 0.25));
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      this.step(1 / 60);
    }
  }
  private schedule(all: Motion[]) {
    const inside = all.filter((o) => bed(o.at)),
      out = all.filter((o) => !bed(o.at));
    if (this.clock > this.wait && !this.sleep && !this.wake && this.clock > 13) {
      this.sleep = true;
    }
    if (inside.some((o) => o.away)) {
      this.sleep = false;
      this.wake = true;
    }
    for (const o of out) if (o.away && this.route(o, 'outside')) return;
    if (out.some((o) => o.at === 'west' && o.away) && !inside.some((o) => o.away)) {
      this.sleep = true;
      this.wake = false;
    }
    if (this.wake) {
      if (!inside.length) {
        this.wake = false;
        this.wait = this.clock + 26;
        return;
      }
      for (const k of [...beds].reverse()) {
        const o = inside.find((v) => v.at === k);
        if (!o) continue;
        if (o.away && this.route(o, 'outside')) return;
        for (const y of [...yard].reverse()) if (this.route(o, y)) return;
      }
      return;
    }
    // Return from an errand or the hatching corner before allocating another trip.
    for (const o of out)
      if (!yard.includes(o.at)) {
        for (const y of yard) if (this.route(o, y)) return;
      }
    for (const o of out)
      if (o.lay && this.route(o, 'nest')) {
        o.lay = false;
        return;
      }
    if (this.sleep) {
      if (!out.length) {
        this.sleep = false;
        this.wake = true;
        this.wait = this.clock + 5;
        for (const o of inside) o.hold = 5;
        return;
      }
      for (const k of beds) for (const o of out) if (this.route(o, k)) return;
      return;
    }
    if (!out.length) return;
    const o = out[this.turn++ % out.length];
    this.route(o, this.turn % 2 ? 'drink' : 'hatch');
  }
  private step(dt: number) {
    this.clock += dt;
    const all = [...this.birds.values()];
    if (!all.length) return;
    if (!all.some((o) => o.path.length || o.hold > 0)) this.schedule(all);
    for (const o of all) {
      o.walking = false;
      o.hold = Math.max(0, o.hold - dt);
      const next = o.path[0],
        dest = nodes[next],
        dx = dest ? dest[0] - o.x : 0,
        dz = dest ? dest[1] - o.z : 0;
      const trough = o.at === 'L1' || o.at === 'R1' || o.at === 'drink',
        peck = Math.sin(this.clock * 1.65 + o.id) > 0.1;
      let heading = next
        ? Math.atan2(dx, dz)
        : o.at === 'nest'
          ? Math.PI
          : o.at === 'drink'
            ? 0
            : trough
              ? (o.x < 0 ? -1 : 1) * 1.17
              : 0.64 * Math.sin(this.clock * 0.72 + o.id);
      const delta = wrap(heading - o.angle);
      o.angle += Math.max(-dt * 7, Math.min(dt * 7, delta));
      o.action = o.rest
        ? 'sleep'
        : o.at === 'nest'
          ? 'lay'
          : trough
            ? o.x < 0
              ? 'feed'
              : 'drink'
            : peck
              ? 'peck'
              : 'idle';
      if (!next) continue;
      o.action = 'turn';
      if (Math.abs(delta) > 0.36) continue;
      const dist = Math.hypot(dx, dz),
        d = Math.min(dist, dt * (Math.abs(o.x) < 0.3 && o.z < 0.6 ? 0.72 : 1.02)),
        f = d / (dist || 1);
      const target: Point = [o.x + dx * f, o.z + dz * f];
      if (all.some((v) => v !== o && !clear([o.x, o.z], target, v, o.size))) continue;
      o.walking = true;
      o.action = 'walk';
      o.stride += d * 17;
      o.x = target[0];
      o.z = target[1];
      if (dist <= d + 1e-7) {
        o.at = o.path.shift()!;
        if (!o.path.length) {
          o.rest = bed(o.at);
          o.hold = o.at === 'nest' || o.at === 'drink' ? 1.3 : 0.16;
          if (o.at === 'outside') this.birds.delete(o.id);
        }
      }
    }
  }
}
