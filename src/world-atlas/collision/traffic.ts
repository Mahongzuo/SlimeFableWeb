import type { SwingAreaEvent } from '../../slime/combat';
import { StreetReactions, center, nearest, touches, roadVehicle, type Source } from './reactions';
import type { Box, Vec } from '../../slime/types';
import type { Terrain } from './terrain';
import { inside } from '../core/catalog';

type Pose = { x: number; y: number; z: number; yaw: number; hidden?: boolean };
type Body = {
  name: string;
  halfX: number;
  halfZ: number;
  height: number;
  bottom: number;
  offsetX: number;
  offsetZ: number;
};

const STREET_VEHICLES = new Set([
  'bike',
  'car',
  'hatch',
  'suv',
  'taxi',
  'bus',
  'metro',
  'cablecar',
  'camper',
  'rv',
  'bullet_head',
  'bullet_car',
  'alpineloco',
  'alpinecar',
  'safari',
  'rickshaw',
  'cart',
  'tractor',
  'farmtractor',
  'trailer',
]);

function bodyFor(stage: any, name: string): Body | undefined {
  const [category, kind] = name.split(':');
  if (category === 'p') return { name, halfX: 0.24, halfZ: 0.24, height: 1.63, bottom: 0, offsetX: 0, offsetZ: 0 };
  if (category !== 'v' || !STREET_VEHICLES.has(kind)) return;
  const geo = stage.world.life.levels(category, kind)[0].geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  return {
    name,
    halfX: (max.x - min.x) / 2,
    halfZ: (max.z - min.z) / 2,
    bottom: min.y,
    height: kind === 'bike' ? 1.65 : max.y - min.y,
    offsetX: (min.x + max.x) / 2,
    offsetZ: (min.z + max.z) / 2,
  };
}

// Include the distance travelled since the previous frame in the vehicle footprint.
export function trafficBox(body: Body, pose: Pose, scale: number, prev?: Pose): Box {
  const c = Math.cos(pose.yaw),
    s = Math.sin(pose.yaw);
  const dx = prev ? prev.x - pose.x : 0,
    dz = prev ? prev.z - pose.z : 0;
  const x = pose.x + (body.offsetX * c + body.offsetZ * s) * scale + dx / 2;
  const z = pose.z + (body.offsetZ * c - body.offsetX * s) * scale + dz / 2;
  const hx = body.halfX * scale + Math.abs(dx * c - dz * s) / 2,
    hz = body.halfZ * scale + Math.abs(dx * s + dz * c) / 2;
  const bottom = pose.y + body.bottom * scale;
  return {
    name: body.name,
    min: [x - hx, bottom, z - hz],
    max: [x + hx, bottom + body.height * scale, z + hz],
    yaw: pose.yaw,
    climbable: false,
    walkable: false,
    stepUp: false,
    camera: false,
  };
}

export class StreetTraffic {
  readonly reactions: StreetReactions;
  private ctx: any;
  private sources = new WeakMap<Box, Source>();
  private movers: { source: Source; mover: any; body: Body; pose: Pose; prior: Pose; sampled: boolean }[] = [];
  private roadMeshes: { source: Source; mesh: any; previous?: Pose }[] = [];
  private parked = new Map<string, Box[]>();
  private readonly life: any;
  constructor(t: Terrain) {
    const w = t.stage.world,
      ctx = w.ctx[t.r.i],
      bodies = new Map<string, Body | undefined>();
    this.life = w.life;
    this.ctx = ctx;
    this.reactions = new StreetReactions(ctx, w.models);
    this.roadMeshes = ctx.group.children
      .filter((mesh: any) => mesh.userData.atlasTraffic)
      .map((mesh: any, seed: number) => ({ mesh, source: { mesh, seed, name: 'v:' + mesh.userData.atlasTraffic } }));
    const shape = (name: string) => {
      if (!bodies.has(name)) bodies.set(name, bodyFor(t.stage, name));
      return bodies.get(name);
    };
    for (const mover of w.life.movers) {
      if (mover.ctx !== ctx) continue;
      const body = shape(mover.name);
      if (body)
        this.movers.push({
          mover,
          source: { name: mover.name, seed: mover.seed, mover },
          body,
          pose: { x: 0, y: 0, z: 0, yaw: 0 },
          prior: { x: 0, y: 0, z: 0, yaw: 0 },
          sampled: false,
        });
    }
    for (const [name, set] of w.sets) {
      const body = shape(name),
        data = set.levels[0]?.run?.sorted;
      if (!body || !data) continue;
      for (let k = 0; k < data.length; k += 12) {
        const x = ctx.c * data[k] - ctx.s * data[k + 2],
          z = ctx.s * data[k] + ctx.c * data[k + 2];
        if (!inside(t.r, x, z)) continue;
        const box = trafficBox(body, { x, y: data[k + 1], z, yaw: data[k + 3] - ctx.rot }, data[k + 4]);
        this.sources.set(box, { name, seed: data[k + 7] });
        const cell = Math.floor(x / 24) + ',' + Math.floor(z / 24);
        const list = this.parked.get(cell) ?? [];
        list.push(box);
        this.parked.set(cell, list);
      }
    }
  }
  near(time: number, p: Vec, radius = 0) {
    this.reactions.tick(time);
    const query = Math.max(20, radius + 12);
    const result: Box[] = [];
    const [x, y, z] = p;
    for (let i = Math.floor((x - query) / 24); i <= Math.floor((x + query) / 24); i++)
      for (let j = Math.floor((z - query) / 24); j <= Math.floor((z + query) / 24); j++)
        for (const box of this.parked.get(i + ',' + j) ?? [])
          if (y < box.max[1] + 3 && y > box.min[1] - 3) {
            const s = this.sources.get(box)!;
            if (this.reactions.hidden.has(s)) continue;
            const run = this.reactions.running.get(s);
            if (!run) {
              result.push(box);
              continue;
            }
            const moved = trafficBox(
              { name: s.name, halfX: 0.24, halfZ: 0.24, height: 1.63, bottom: 0, offsetX: 0, offsetZ: 0 },
              run.pose,
              (box.max[1] - box.min[1]) / 1.63,
            );
            this.sources.set(moved, s);
            result.push(moved);
          }
    for (const entry of this.movers) {
      const { mover: m, body, pose, prior } = entry;
      if (this.reactions.hidden.has(entry.source)) {
        entry.sampled = false;
        continue;
      }
      Object.assign(prior, pose);
      pose.hidden = false;
      if (m.type === 0 && body.name.startsWith('p:')) this.life.samplePedestrian(m, time, pose);
      else if (m.type === 2) m.pose(time, pose);
      else if (m.type === 1 && this.life.sampleVehicle?.(m, time, pose)) {
        // Pose already updated by AtlasVehicles (includes lane sidestep and bob)
      } else {
        m.path.at(m.s0 + m.speed * time, pose, m.lane);
        pose.y += m.yOff + (m.bob ? Math.sin(time * 1.7 + m.seed * 9) * m.bob : 0);
      }
      const run = this.reactions.running.get(entry.source);
      if (run) Object.assign(pose, run.pose);
      const continuous = !radius && entry.sampled && Math.hypot(prior.x - pose.x, prior.z - pose.z) < 3;
      entry.sampled = !pose.hidden;
      const reach = Math.max(8, radius + 1) + (body.halfX + body.halfZ) * m.scale;
      if (
        pose.hidden ||
        Math.abs(pose.y - y) > body.height * m.scale + 3 ||
        Math.abs(pose.x - x) > reach ||
        Math.abs(pose.z - z) > reach
      )
        continue;
      const box = trafficBox(body, pose, m.scale, continuous ? prior : undefined);
      this.sources.set(box, entry.source);
      result.push(box);
    }
    for (const entry of this.roadMeshes) {
      const mesh = entry.mesh,
        pos = mesh.position;
      if (
        this.reactions.hidden.has(entry.source) ||
        !mesh.visible ||
        Math.abs(pos.x - x) > 28 + radius ||
        Math.abs(pos.z - z) > 28 + radius ||
        Math.abs(pos.y - y) > 16
      ) {
        entry.previous = undefined;
        continue;
      }
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const { min, max } = mesh.geometry.boundingBox;
      // Road models face local +Z and pitch with the street grade.
      const c = Math.cos(mesh.rotation.x),
        b = Math.sin(mesh.rotation.x);
      const midY = (min.y + max.y) / 2,
        midZ = (min.z + max.z) / 2;
      const hy = (max.y - min.y) / 2,
        hz = (max.z - min.z) / 2;
      const halfY = Math.abs(c) * hy + Math.abs(b) * hz;
      const shape: Body = {
        name: 'v:' + mesh.userData.atlasTraffic,
        halfX: (max.x - min.x) / 2,
        halfZ: Math.abs(c) * hz + Math.abs(b) * hy,
        bottom: midY * c - midZ * b - halfY,
        height: halfY * 2,
        offsetX: (max.x + min.x) / 2,
        offsetZ: midY * b + midZ * c,
      };
      const pose = { x: pos.x, y: pos.y, z: pos.z, yaw: mesh.rotation.y };
      const prev = entry.previous;
      if (pos.y + shape.bottom < y + 3 && pos.y + shape.bottom + shape.height > y - 3) {
        result.push(
          trafficBox(
            shape,
            pose,
            1,
            !radius && prev && Math.hypot(prev.x - pos.x, prev.z - pos.z) < 4 ? prev : undefined,
          ),
        );
        this.sources.set(result[result.length - 1], entry.source);
      }
      entry.previous = pose;
    }
    return result;
  }

  strike(
    time: number,
    event: SwingAreaEvent,
    cast: (from: Vec, to: Vec) => boolean,
    burst: (at: Vec, size: number) => void,
  ) {
    const reach = Math.max(event.range, event.radius, 1);
    const boxes = this.near(time, event.origin, reach * 1.75 + 10);
    const noise: Vec[] = [];
    const clear = (b: Box, from: Vec) => {
      const start: Vec = [from[0], from[1] + 0.46, from[2]];
      const end = nearest(b, start);
      end[1] = Math.max(end[1], b.min[1] + 0.35);
      return !cast(start, end);
    };
    for (const b of boxes) {
      if (!roadVehicle(b.name) || !touches(b, event) || !clear(b, event.origin)) continue;
      if (!this.reactions.destroy(this.sources.get(b)!, time)) continue;
      const at = center(b);
      noise.push(at);
      burst(at, Math.min(1.65, Math.max(0.58, Math.sqrt((b.max[0] - b.min[0]) * (b.max[2] - b.min[2])) * 0.4)));
    }
    const scared = (b: Box, o: Vec, r: number) => {
      const pt = nearest(b, o);
      return Math.hypot(pt[0] - o[0], pt[2] - o[2]) <= r && Math.abs(pt[1] - o[1]) < 2.15 && clear(b, o);
    };
    for (const b of boxes) {
      if (!b.name.startsWith('p:')) continue;
      const s = this.sources.get(b)!;
      if (this.reactions.running.has(s)) continue;
      const origin =
        noise.find((pos) => scared(b, pos, 9)) ??
        (scared(b, event.origin, Math.min(12, reach + 3.6)) ? event.origin : null);
      if (!origin) continue;
      const [x, , z] = center(b),
        scale = (b.max[1] - b.min[1]) / 1.63;
      this.reactions.flee(
        s,
        { x, y: b.min[1], z, yaw: b.yaw ?? 0 },
        origin,
        time,
        (u, v, y) => this.life.pedestrians.footing(this.ctx, u, v, y, scale),
        this.life.vehicles
          ? (u, y, v) => !this.life.vehicles.isPointBlocked(this.ctx.i, u, y, v, 0.45)
          : undefined,
      );
    }
  }
}
