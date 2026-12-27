import type { AtlasVehicles, PersonPoint, VehicleObstacle } from './vehicles';

type Pose = { x: number; y: number; z: number; yaw: number; hx: number; hz: number; phase: number; act: number; hidden: boolean };
export type Walker = {
  streetHold?: number;
  ctx: { i: number; c: number; s: number; rot?: number; dir: { x: number; z: number }; h(x: number, z: number): number };
  path: { length: number; closed: boolean; at(s: number, pose: Pose, lane: number): void };
  speed: number;
  s0: number;
  lane: number;
  yOff: number;
  perM: number;
  act: number;
  scale: number;
  seed: number;
  name?: string;
  type?: number;
};

export interface ExternalActor {
  x: number;
  y: number;
  z: number;
  radius: number;
  player?: boolean;
}

type Walk = {
  id: number;
  mover: Walker;
  pose: Pose;
  time: number;
  distance: number;
  lane: number;
  sidestep: number;
  direction: number;
  until: number;
  phase: number;
  vx: number;
  vz: number;
  speedFactor: number;
  lateralSpeed: number;
  blockedTime: number;
  detourSide: number;
  detourStart: number;
  bypass?: number;
  holdLaneUntil: number;
  lastStride: number;
};

type StaticPerson = {
  x: number;
  y: number;
  z: number;
  radius: number;
  name: string;
  seed: number;
};

type Cell = {
  geometry: {
    boundingBox: any;
    computeBoundingBox(): void;
    attributes: { position: { array: Float32Array } };
    index: { array: Uint32Array };
  };
};

const TAU = Math.PI * 2;
const TILE = 16;
const GRID = 4;
const STRIDE = 10; // positions and normalized up component
const BODY_HEIGHTS = [0.34, 0.88, 1.44];
const SPAWN_OFFSETS = [0.6, -0.6, 1.2, -1.2, 2.4, -2.4];
const SIDESTEP_PROBES = [0.75, -0.75, 1.45, -1.45];
const MAX_SIDESTEP = 2.25;
const PED_CELL = 2.0;
const STATIC_CELL = 4.0;
const MIN_PED_GAP = 0.68;
const COMFORT_GAP = 0.94;
const pose = (): Pose => ({ x: 0, y: 0, z: 0, yaw: 0, hx: 0, hz: 0, phase: 0, act: 0, hidden: false });
const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

class PedestrianGround {
  private readonly cells: Cell[];
  private readonly tiles = new Map<string, number[][]>();
  private readonly overhead: number[] = [];
  constructor(group: any) {
    // Treads and railings may be detail geometry, even when the player solver streams permanent cells only.
    this.cells = (group?.children ?? []).filter((m: any) => /\|(geo|detail)\|/.test(m.name) && m.geometry?.index);
  }

  private tile(i: number, j: number) {
    const key = i + ',' + j;
    const prior = this.tiles.get(key);
    if (prior) return prior;
    const bins: number[][] = Array.from({ length: GRID * GRID }, () => []);
    const x0 = i * TILE, z0 = j * TILE, width = TILE / GRID;
    for (const { geometry: g } of this.cells) {
      if (!g.boundingBox) g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      if (min.x > x0 + TILE || max.x < x0 || min.z > z0 + TILE || max.z < z0) continue;
      const p = g.attributes.position.array, index = g.index.array;
      for (let k = 0; k < index.length; k += 3) {
        const a = index[k] * 3, b = index[k + 1] * 3, c = index[k + 2] * 3;
        const u0 = Math.floor((Math.min(p[a], p[b], p[c]) - x0) / width);
        const u1 = Math.floor((Math.max(p[a], p[b], p[c]) - x0) / width);
        const v0 = Math.floor((Math.min(p[a + 2], p[b + 2], p[c + 2]) - z0) / width);
        const v1 = Math.floor((Math.max(p[a + 2], p[b + 2], p[c + 2]) - z0) / width);
        if (u0 >= GRID || u1 < 0 || v0 >= GRID || v1 < 0) continue;
        const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
        const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
        const ny = uz * vx - ux * vz;
        const area = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
        if (area < 1e-5) continue;
        for (let v = Math.max(0, v0); v <= Math.min(GRID - 1, v1); v++)
          for (let u = Math.max(0, u0); u <= Math.min(GRID - 1, u1); u++)
            bins[u + v * GRID].push(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2], ny / area);
      }
    }
    if (this.tiles.size >= 196) this.tiles.delete(this.tiles.keys().next().value!);
    this.tiles.set(key, bins);
    return bins;
  }

  private bin(u: number, v: number) {
    const i = Math.floor(u / GRID), j = Math.floor(v / GRID);
    return this.tile(i, j)[u - i * GRID + (v - j * GRID) * GRID];
  }

  support(x: number, z: number, reference: number, terrain: number, scale: number) {
    const width = TILE / GRID;
    const centre = this.bin(Math.floor(x / width), Math.floor(z / width));
    let foot = terrain <= reference + 0.47 && terrain >= reference - 0.86 ? terrain : -Infinity;
    this.overhead.length = 0;
    for (let k = 0; k < centre.length; k += STRIDE) {
      const ny = centre[k + 9];
      if (Math.abs(ny) < 0.58) continue;
      const ax = centre[k], az = centre[k + 2];
      const bx = centre[k + 3] - ax, bz = centre[k + 5] - az;
      const cx = centre[k + 6] - ax, cz = centre[k + 8] - az;
      const det = bx * cz - bz * cx;
      const u = ((x - ax) * cz - (z - az) * cx) / det;
      const v = (bx * (z - az) - bz * (x - ax)) / det;
      if (u < -1e-5 || v < -1e-5 || u + v > 1.00001) continue;
      const ay = centre[k + 1];
      const y = ay + (centre[k + 4] - ay) * u + (centre[k + 7] - ay) * v;
      if (ny > 0 && y >= reference - 0.86 && y <= reference + 0.47) foot = Math.max(foot, y);
      if (y > reference + 0.47 || (ny < 0 && y > reference + 0.14)) this.overhead.push(y);
    }
    if (!Number.isFinite(foot) || terrain > foot + 0.21) return undefined;
    for (const y of this.overhead)
      if (y > foot + 0.06 && y < foot + 1.57 * scale) return undefined;

    // Slice the side faces at shin, waist and shoulder height. A tread riser
    // below the shin is walkable, while a stair wall, pillar or railing is solid.
    const radius = 0.26 * scale;
    for (let v = Math.floor((z - radius) / width); v <= Math.floor((z + radius) / width); v++)
      for (let u = Math.floor((x - radius) / width); u <= Math.floor((x + radius) / width); u++) {
        const bin = this.bin(u, v);
        for (let k = 0; k < bin.length; k += STRIDE) {
          if (Math.abs(bin[k + 9]) >= 0.58) continue;
          if (
            Math.min(bin[k], bin[k + 3], bin[k + 6]) > x + radius ||
            Math.max(bin[k], bin[k + 3], bin[k + 6]) < x - radius ||
            Math.min(bin[k + 2], bin[k + 5], bin[k + 8]) > z + radius ||
            Math.max(bin[k + 2], bin[k + 5], bin[k + 8]) < z - radius
          )
            continue;
          for (const height of BODY_HEIGHTS) {
            if (crossesBody(bin, k, x, foot + height * scale, z, radius)) return undefined;
          }
        }
      }
    return foot + 0.04 * scale;
  }
}

function crossesBody(p: number[], k: number, x: number, y: number, z: number, radius: number) {
  let ax = 0, az = 0, hits = 0;
  for (let e = 0; e < 3; e++) {
    const a = k + e * 3, b = k + ((e + 1) % 3) * 3;
    const dy = y - p[a + 1], other = y - p[b + 1];
    if ((dy < 0) === (other < 0)) continue;
    const f = dy / (dy - other);
    const bx = p[a] + (p[b] - p[a]) * f - x;
    const bz = p[a + 2] + (p[b + 2] - p[a + 2]) * f - z;
    if (hits++) {
      const dx = bx - ax, dz = bz - az;
      const s = Math.max(0, Math.min(1, -(ax * dx + az * dz) / (dx * dx + dz * dz || 1)));
      const px = ax + dx * s, pz = az + dz * s;
      return px * px + pz * pz < radius * radius;
    }
    ax = bx;
    az = bz;
  }
  return false;
}

/** Shared by the instanced renderer and the player's street contact boxes. */
export class AtlasPedestrians {
  private readonly ground = new Map<number, PedestrianGround>();
  private readonly walks = new WeakMap<Walker, Walk>();
  private readonly activeWalks: Walk[] = [];
  private readonly blockedSpawns = new WeakMap<Walker, number>();
  private readonly staticByWedge = new Map<number, Map<string, StaticPerson[]>>();
  private readonly walkerGrid = new Map<number, Map<string, Walk[]>>();
  private readonly externalByWedge = new Map<number, ExternalActor[]>();
  private readonly probe = pose();
  private readonly probe2 = pose();
  private readonly nearbyVehicles: VehicleObstacle[] = [];
  private view?: { x: number; y: number; z: number };
  private offset = 0;
  private vehicles?: AtlasVehicles;
  private walkers?: Walker[];
  private lastStepTime = -Infinity;
  private nextWalkId = 1;

  constructor(private readonly world: any) {}

  setVehicles(vehicles: AtlasVehicles) {
    this.vehicles = vehicles;
  }

  setExternalActors(wedge: number, actors: readonly ExternalActor[]) {
    let list = this.externalByWedge.get(wedge);
    if (!list) this.externalByWedge.set(wedge, (list = []));
    list.length = 0;
    for (let i = 0; i < actors.length; i++) list.push(actors[i]);
  }

  frame(camera: { position: { x: number; y: number; z: number } }, offset: number) {
    this.view = camera.position;
    this.offset = offset;
  }

  /**
   * Gently de-overlap randomly scattered standing figures (`mill()` / `life.person()`)
   * before `world.finalize()` packs static instance buffers.
   * Seated/lying/special poses are untouched so people remain on benches, boats and mats.
   */
  relaxStatic() {
    const sets = this.world?.sets;
    const ctxs = this.world?.ctx;
    if (!sets || !ctxs) return;
    type Entry = {
      order: number;
      data: number[];
      idx: number;
      wedge: number;
      x: number;
      y: number;
      z: number;
      ox: number;
      oz: number;
      origH: number;
      seed: number;
    };
    let nextOrder = 1;
    const byWedge = new Map<number, Entry[]>();
    const parkedByWedge = new Map<number, { x: number; y: number; z: number; hx: number; hz: number; halfL: number; halfW: number }[]>();

    for (const [name, set] of sets) {
      if (typeof name !== 'string' || !Array.isArray(set?.data) || !set.data.length) continue;
      if (name.startsWith('p:')) {
        const data: number[] = set.data;
        for (let idx = 0; idx < data.length; idx += 12) {
          const wVal = data[idx + 11] ?? 0;
          const act = Math.floor(wVal / 16);
          // Only relax standing/idle/wave/photo figures; preserve seated/lying/working/sports figures
          if (act !== 0 && act !== 5 && act !== 6) continue;
          const seed = data[idx + 7] ?? 0;
          const wedge = Math.floor(seed);
          const ctx = ctxs[wedge];
          if (!ctx) continue;
          const X = data[idx], y = data[idx + 1], Z = data[idx + 2];
          const x = ctx.c * X - ctx.s * Z;
          const z = ctx.s * X + ctx.c * Z;
          let list = byWedge.get(wedge);
          if (!list) byWedge.set(wedge, (list = []));
          list.push({
            order: nextOrder++,
            data,
            idx,
            wedge,
            x,
            y,
            z,
            ox: x,
            oz: z,
            origH: typeof ctx.h === 'function' ? ctx.h(x, z) : y,
            seed,
          });
        }
      } else if (name.startsWith('v:')) {
        const kind = name.slice(2);
        if (!/^(car|hatch|suv|taxi|bus|camper|rv|safari|rickshaw|cart|tractor|farmtractor|trailer|bike)$/.test(kind)) continue;
        const data: number[] = set.data;
        const halfL = kind === 'bus' ? 5.5 : kind === 'bike' ? 0.9 : 2.35;
        const halfW = kind === 'bus' ? 1.25 : kind === 'bike' ? 0.35 : 0.95;
        for (let idx = 0; idx < data.length; idx += 12) {
          const X = data[idx], y = data[idx + 1], Z = data[idx + 2];
          for (let wi = 0; wi < ctxs.length; wi++) {
            const ctx = ctxs[wi];
            const x = ctx.c * X - ctx.s * Z;
            const z = ctx.s * X + ctx.c * Z;
            if (x < 0 || Math.abs(z) > x * 0.43 + 8) continue;
            const yaw = data[idx + 3] - ctx.rot;
            const sc = data[idx + 4] || 1;
            let list = parkedByWedge.get(wi);
            if (!list) parkedByWedge.set(wi, (list = []));
            list.push({ x, y, z, hx: Math.cos(yaw), hz: -Math.sin(yaw), halfL: halfL * sc, halfW: halfW * sc });
            break;
          }
        }
      }
    }

    const minSep = 0.74;
    const maxDrift = 0.62;
    const cell = 1.6;
    for (const [wedge, entries] of byWedge) {
      if (entries.length < 2 && !(parkedByWedge.get(wedge)?.length)) continue;
      const ctx = ctxs[wedge];
      const cars = parkedByWedge.get(wedge) ?? [];
      const tryMove = (e: Entry, nx: number, nz: number, driftCap: number) => {
        const ddx = nx - e.ox, ddz = nz - e.oz;
        const drift = Math.hypot(ddx, ddz);
        if (drift > driftCap) {
          nx = e.ox + (ddx / drift) * driftCap;
          nz = e.oz + (ddz / drift) * driftCap;
        }
        if (typeof ctx.h === 'function') {
          const nh = ctx.h(nx, nz);
          if (!Number.isFinite(nh) || Math.abs(nh - e.origH) > 0.25) return;
        }
        e.x = nx;
        e.z = nz;
      };

      // Push standing figures out of parked cars first
      if (cars.length) {
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          for (let c = 0; c < cars.length; c++) {
            const v = cars[c];
            if (Math.abs(e.y - v.y) > 1.8) continue;
            const dx = e.x - v.x, dz = e.z - v.z;
            const along = dx * v.hx + dz * v.hz;
            const across = -dx * v.hz + dz * v.hx;
            const padL = v.halfL + 0.45, padW = v.halfW + 0.45;
            if (Math.abs(along) < padL && Math.abs(across) < padW) {
              const side = across >= 0 ? 1 : -1;
              const push = padW - Math.abs(across) + 0.08;
              tryMove(e, e.x - v.hz * side * push, e.z + v.hx * side * push, 1.5);
            }
          }
        }
      }

      const grid = new Map<string, Entry[]>();
      for (let iter = 0; iter < 3; iter++) {
        grid.clear();
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          const key = `${Math.floor(e.x / cell)},${Math.floor(e.z / cell)}`;
          let list = grid.get(key);
          if (!list) grid.set(key, (list = []));
          list.push(e);
        }
        for (let i = 0; i < entries.length; i++) {
          const a = entries[i];
          const cx = Math.floor(a.x / cell), cz = Math.floor(a.z / cell);
          for (let ox = -1; ox <= 1; ox++) {
            for (let oz = -1; oz <= 1; oz++) {
              const list = grid.get(`${cx + ox},${cz + oz}`);
              if (!list) continue;
              for (let j = 0; j < list.length; j++) {
                const b = list[j];
                if (b.order <= a.order) continue;
                if (Math.abs(a.y - b.y) > 1.2) continue;
                const dx = b.x - a.x, dz = b.z - a.z;
                const d = Math.hypot(dx, dz);
                if (d >= minSep) continue;
                let nx: number, nz: number;
                if (d < 1e-4) {
                  const ang = (a.seed * 23.7) % TAU;
                  nx = Math.cos(ang);
                  nz = Math.sin(ang);
                } else {
                  nx = dx / d;
                  nz = dz / d;
                }
                const half = Math.min(0.24, (minSep - d) * 0.52);
                tryMove(a, a.x - nx * half, a.z - nz * half, maxDrift);
                tryMove(b, b.x + nx * half, b.z + nz * half, maxDrift);
              }
            }
          }
        }
      }
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        e.data[e.idx] = ctx.X(e.x, e.z);
        e.data[e.idx + 2] = ctx.Z(e.x, e.z);
      }
    }
    this.staticByWedge.clear();
  }

  private staticGrid(wedge: number): Map<string, StaticPerson[]> {
    let cells = this.staticByWedge.get(wedge);
    if (cells) return cells;
    cells = new Map();
    this.staticByWedge.set(wedge, cells);
    const sets = this.world?.sets;
    const ctx = this.world?.ctx?.[wedge];
    if (!sets || !ctx) return cells;
    for (const [name, set] of sets) {
      if (typeof name !== 'string' || !name.startsWith('p:')) continue;
      const data: Float32Array | number[] | undefined = set.levels?.[0]?.run?.sorted ?? set.data;
      if (!data) continue;
      for (let k = 0; k < data.length; k += 12) {
        const seed = data[k + 7];
        if (Math.floor(seed) !== wedge) continue;
        const X = data[k], y = data[k + 1], Z = data[k + 2];
        const x = ctx.c * X - ctx.s * Z;
        const z = ctx.s * X + ctx.c * Z;
        const scale = data[k + 4] || 1;
        const key = `${Math.floor(x / STATIC_CELL)},${Math.floor(z / STATIC_CELL)}`;
        let list = cells.get(key);
        if (!list) cells.set(key, (list = []));
        list.push({ x, y, z, radius: 0.34 * scale, name, seed });
      }
    }
    return cells;
  }

  private staticOverride(name: string, seed: number) {
    const map = this.world?.models?.overrides?.get(name);
    if (!map) return undefined;
    return map.get(Math.fround(seed));
  }

  private path(m: Walker, s: number, direction: number, out: Pose, lane = m.lane, sidestep = 0) {
    m.path.at(s, out, 0);
    // Open paths already reverse their tangent. Keep a person's lane on the
    // same side at the endpoint, so turning cannot jump across the stairway.
    const baseSide = m.path.closed || mod(s, 2 * m.path.length) <= m.path.length ? lane : -lane;
    const dirSign = direction < 0 ? -1 : 1;
    const side = baseSide + dirSign * sidestep;
    out.x -= out.hz * side;
    out.z += out.hx * side;
    out.y += m.yOff;
    if (direction < 0) {
      out.hx = -out.hx;
      out.hz = -out.hz;
      out.yaw += Math.PI;
    }
  }

  private crossesEnd(m: Walker, from: number, to: number) {
    const len=m.path.length;
    return !m.path.closed && (mod(from,2*len)>len) !== (mod(to,2*len)>len);
  }

  private support(m: Walker, out: Pose, reference = out.y) {
    return this.footing(m.ctx, out.x, out.z, reference, m.scale);
  }

  footing(ctx: Walker['ctx'], x: number, z: number, y: number, scale: number) {
    const i = ctx.i;
    let ground = this.ground.get(i);
    if (!ground) {
      ground = new PedestrianGround(this.world?.wedges?.[i]?.group);
      this.ground.set(i, ground);
    }
    return ground.support(x, z, y, ctx.h(x, z), scale);
  }

  private insertWalker(w: Walk) {
    const wedge = w.mover.ctx.i;
    let map = this.walkerGrid.get(wedge);
    if (!map) this.walkerGrid.set(wedge, (map = new Map()));
    const key = `${Math.floor(w.pose.x / PED_CELL)},${Math.floor(w.pose.z / PED_CELL)}`;
    let list = map.get(key);
    if (!list) map.set(key, (list = []));
    list.push(w);
  }

  private rebuildWalkerGrid() {
    for (const map of this.walkerGrid.values()) map.clear();
    for (let i = 0; i < this.activeWalks.length; i++) {
      const w = this.activeWalks[i];
      if (!w.pose.hidden) this.insertWalker(w);
    }
  }

  /** Supplies active walking (and fleeing) pedestrians to AtlasVehicles for braking/yielding. */
  queryPeople(wedge: number, x: number, z: number, radius: number, out: PersonPoint[]) {
    const pad = radius + 1.0;
    const map = this.walkerGrid.get(wedge);
    if (map) {
      const i0 = Math.floor((x - pad) / PED_CELL), i1 = Math.floor((x + pad) / PED_CELL);
      const j0 = Math.floor((z - pad) / PED_CELL), j1 = Math.floor((z + pad) / PED_CELL);
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const list = map.get(`${i},${j}`);
          if (!list) continue;
          for (let k = 0; k < list.length; k++) {
            const w = list[k];
            const p = w.pose;
            if (Math.abs(p.x - x) > pad || Math.abs(p.z - z) > pad) continue;
            out.push({ x: p.x, y: p.y, z: p.z, radius: 0.34 * w.mover.scale, dynamic: true });
          }
        }
      }
    }
    // Include actively fleeing pedestrians from StreetReactions overrides
    const overrides = this.world?.models?.overrides;
    const ctx = this.world?.ctx?.[wedge];
    if (overrides && ctx) {
      for (const [name, entries] of overrides) {
        if (!name.startsWith('p:')) continue;
        for (const [seed, poseVal] of entries) {
          if (!poseVal || Math.floor(seed) !== wedge) continue;
          const lx = ctx.c * poseVal.x - ctx.s * poseVal.z;
          const lz = ctx.s * poseVal.x + ctx.c * poseVal.z;
          if (Math.abs(lx - x) <= pad && Math.abs(lz - z) <= pad) {
            out.push({ x: lx, y: poseVal.y, z: lz, radius: 0.36, dynamic: true });
          }
        }
      }
    }
  }

  private initWalker(m: Walker, time: number, out: Pose, force: boolean): Walk | undefined {
    const s = m.s0 + m.speed * time;
    this.path(m, s, 1, out);
    out.act = m.act;
    out.phase = mod(s * m.perM, TAU);
    out.hidden = false;
    const { c, s: sin, dir } = m.ctx;
    if (
      !force &&
      (!this.view ||
        Math.hypot(
          this.view.x - (c * out.x + sin * out.z + dir.x * this.offset),
          this.view.y - out.y,
          this.view.z - (-sin * out.x + c * out.z + dir.z * this.offset),
        ) > 112)
    )
      return undefined;
    const retry = this.blockedSpawns.get(m);
    if (retry !== undefined && time >= retry - 0.45 && time < retry) {
      out.hidden = true;
      return undefined;
    }
    let distance = s, lane = m.lane, sidestep = 0;
    let y = this.support(m, out);
    if (y === undefined && lane !== 0) {
      lane = 0;
      this.path(m, distance, 1, out, lane, 0);
      y = this.support(m, out);
    }
    if (y === undefined)
      for (const offset of SPAWN_OFFSETS) {
        distance = s + offset;
        this.path(m, distance, 1, out, lane, 0);
        y = this.support(m, out);
        if (y !== undefined) break;
      }
    if (y === undefined) {
      // An actor initialized inside a solid should enter from a clear part
      // of its route on a later sample, never walk out through the wall.
      out.hidden = true;
      this.blockedSpawns.set(m, time + 0.45);
      return undefined;
    }
    // If initial spawn lands inside a vehicle or right on another person, try a supported sidestep.
    if (this.spawnCrowded(m.ctx.i, out.x, y, out.z)) {
      for (const probeSide of SIDESTEP_PROBES) {
        // out can itself be this.probe. Failed candidates must not corrupt the spawn.
        this.path(m, distance, 1, this.probe2, lane, probeSide);
        const py = this.support(m, this.probe2);
        if (py !== undefined && Math.abs(py - y) <= 0.42 && !this.spawnCrowded(m.ctx.i, this.probe2.x, py, this.probe2.z)) {
          sidestep = probeSide;
          Object.assign(out, this.probe2);
          y = py;
          break;
        }
      }
    }
    this.blockedSpawns.delete(m);
    out.y = y;
    const w: Walk = {
      id: this.nextWalkId++,
      mover: m,
      pose: { ...out },
      time,
      distance,
      lane,
      sidestep,
      direction: 1,
      until: time,
      phase: out.phase,
      vx: out.hx * m.speed,
      vz: out.hz * m.speed,
      speedFactor: 1,
      lateralSpeed: 0,
      blockedTime: 0,
      detourSide: 0,
      detourStart: distance,
      holdLaneUntil: time,
      lastStride: time,
    };
    this.walks.set(m, w);
    return w;
  }

  private spawnCrowded(wedge: number, x: number, y: number, z: number): boolean {
    if (this.vehicles?.isPointBlocked(wedge, x, y, z, 0.48)) return true;
    const map = this.walkerGrid.get(wedge);
    if (map) {
      const cx = Math.floor(x / PED_CELL), cz = Math.floor(z / PED_CELL);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const list = map.get(`${cx + ox},${cz + oz}`);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const p = list[i].pose;
            if (Math.abs(p.y - y) < 1.2 && Math.hypot(p.x - x, p.z - z) < MIN_PED_GAP) return true;
          }
        }
      }
    }
    const stat = this.staticGrid(wedge);
    if (stat.size) {
      const cx = Math.floor(x / STATIC_CELL), cz = Math.floor(z / STATIC_CELL);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const list = stat.get(`${cx + ox},${cz + oz}`);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const sp = list[i];
            if (Math.abs(sp.y - y) < 1.2 && Math.hypot(sp.x - x, sp.z - z) < MIN_PED_GAP) return true;
          }
        }
      }
    }
    return false;
  }

  private collectWalkers(): Walker[] {
    if (this.walkers) return this.walkers;
    const movers = this.world?.life?.movers ?? [];
    this.walkers = movers.filter((m: any) => m.type === 0 && typeof m.name === 'string' && m.name.startsWith('p:'));
    return this.walkers!;
  }

  private pedBlocked(self: Walk, x: number, y: number, z: number, minGap = 0.56): boolean {
    const map = this.walkerGrid.get(self.mover.ctx.i);
    if (map) {
      const cx = Math.floor(x / PED_CELL), cz = Math.floor(z / PED_CELL);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const list = map.get(`${cx + ox},${cz + oz}`);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const other = list[i];
            if (other === self || other.pose.hidden) continue;
            const op = other.pose;
            if (Math.abs(op.y - y) < 1.25 && Math.hypot(op.x - x, op.z - z) < minGap) return true;
          }
        }
      }
    }
    return false;
  }

  // Search once on contact. A clear point on the far side of a wall is not
  // a detour: each lateral segment and the first forward steps must be safe.
  private findBypass(w: Walk, dir: number) {
    const m=w.mover, p=this.probe2;
    const clear=(distance:number, side:number, from:number)=>{
      this.path(m,distance,dir,p,w.lane,side);
      const y=this.support(m,p,from);
      return y!==undefined && Math.abs(y-from)<=.42 ? y : undefined;
    };
    let best: number | undefined, span=Infinity;
    for(const sign of [1,-1]){
      if(w.detourSide && sign!==w.detourSide)continue;
      let foot=w.pose.y;
      for(let shift=.18;shift<span;shift+=.18){
        const side=w.sidestep+sign*shift;
        if(Math.abs(side)>MAX_SIDESTEP)break;
        const y=clear(w.distance,side,foot);
        if(y===undefined)break;
        foot=y;
        // Include the very next footfall. Sampling only distant points can
        // miss narrow obstacles and send a walker back and forth forever.
        let ahead:number|undefined=y;
        for(let i=1;i<=8 && ahead!==undefined;i++)
          ahead=clear(w.distance+.06*i*dir,side,ahead);
        if(ahead===undefined)continue;
        best=side;
        span=shift;
        break;
      }
    }
    return best;
  }

  private stepWalker(w: Walk, time: number, dt: number) {
    const m = w.mover;
    const prev = w.pose;
    const oldX = prev.x, oldZ = prev.z;
    const dirSign = w.direction * (Math.sign(m.speed) || 1);
    const baseSpeed = Math.abs(m.speed);
    if (Math.abs(w.distance-w.detourStart) > .8) w.detourSide = 0;
    this.path(m, w.distance, dirSign, this.probe, w.lane, w.sidestep);
    const fx = this.probe.hx, fz = this.probe.hz;
    const rx = -fz, rz = fx; // walker's own right vector

    if (m.streetHold !== undefined && time < m.streetHold) {
      w.vx = 0;
      w.vz = 0;
      return;
    }

    const canMove = time >= w.until;
    let steerLat = 0;
    let slowCap = 1;
    let blockedByActor = false;
    let mustYieldVehicle = false;

    const wedge = m.ctx.i;

    // 1. Dynamic walker-to-walker predictive avoidance (right-hand passing + overtaking/following)
    const wMap = this.walkerGrid.get(wedge);
    if (wMap) {
      const cx = Math.floor(oldX / PED_CELL), cz = Math.floor(oldZ / PED_CELL);
      for (let ox = -2; ox <= 2; ox++) {
        for (let oz = -2; oz <= 2; oz++) {
          const list = wMap.get(`${cx + ox},${cz + oz}`);
          if (!list) continue;
          for (let k = 0; k < list.length; k++) {
            const other = list[k];
            if (other === w || other.pose.hidden) continue;
            const op = other.pose;
            if (Math.abs(op.y - prev.y) > 1.35) continue;
            const dx = op.x - oldX, dz = op.z - oldZ;
            const dist = Math.hypot(dx, dz);
            if (dist > 3.5) continue;
            const along = dx * fx + dz * fz;
            const across = dx * rx + dz * rz; // + = other is to our right
            const align = fx * op.hx + fz * op.hz;
            const otherSpeed = Math.hypot(other.vx, other.vz);

            // Immediate personal space
            if (dist < COMFORT_GAP) {
              const overlap = (COMFORT_GAP - dist) / COMFORT_GAP;
              if (align < -0.3) {
                // Head-on: always keep right to guarantee opposite-side pass without deadlock
                steerLat += (1.1 + 1.8 * overlap);
              } else {
                const side = Math.abs(across) < 0.14 ? (w.sidestep > 1.1 ? -1 : 1) : -Math.sign(across);
                steerLat += side * (0.95 + 1.9 * overlap);
              }
              if (along > 0.04 && Math.abs(across) < 0.56 && dist < 0.84) {
                blockedByActor = true;
                if (align > 0.35) {
                  slowCap = Math.min(slowCap, clamp((otherSpeed - 0.05) / Math.max(0.25, baseSpeed), 0, 0.85));
                } else {
                  slowCap = Math.min(slowCap, dist < 0.72 ? 0.08 : 0.35);
                }
              }
            }

            // Predictive TTC steering
            if (along > -0.2 && along < 3.4) {
              const rvx = other.vx - w.vx, rvz = other.vz - w.vz;
              const rvSq = rvx * rvx + rvz * rvz;
              const tc = rvSq > 1e-4 ? clamp(-(dx * rvx + dz * rvz) / rvSq, 0, 2.2) : 0;
              const px = dx + rvx * tc, pz = dz + rvz * tc;
              const dMin = Math.hypot(px, pz);
              if (dMin < COMFORT_GAP) {
                const urgency = ((COMFORT_GAP - dMin) / COMFORT_GAP) * (1 - tc / 2.5);
                if (align < -0.35) {
                  // Head-on: keep right
                  steerLat += 0.9 + 1.35 * urgency;
                  if (along < 1.3 && Math.abs(across) < 0.52) slowCap = Math.min(slowCap, 0.55);
                } else if (align > 0.35) {
                  // Same-direction overtaking
                  if (along > 0.08 && baseSpeed > otherSpeed + 0.04) {
                    const passSide =
                      Math.abs(across) < 0.14
                        ? w.sidestep > 1.1
                          ? -1
                          : 1
                        : across > 0
                          ? -1
                          : 1;
                    steerLat += passSide * (0.85 + 1.25 * urgency);
                    if (along < 1.05 && Math.abs(across) < 0.55) {
                      blockedByActor = true;
                      slowCap = Math.min(slowCap, clamp(otherSpeed / Math.max(0.25, baseSpeed), 0.1, 0.9));
                    }
                  }
                } else {
                  // Crossing paths
                  const pAcross = px * rx + pz * rz;
                  const side = Math.abs(pAcross) < 0.14 ? 1 : -Math.sign(pAcross);
                  steerLat += side * (0.8 + 1.2 * urgency);
                  if (along > 0 && along < 1.15 && Math.abs(across) < 0.62) {
                    blockedByActor = true;
                    slowCap = Math.min(slowCap, 0.25);
                  }
                }
              }
            }
          }
        }
      }
    }

    // 2. Static standing people & external actors (player, residents, workshops, story NPCs)
    const avoidPoint = (px: number, py: number, pz: number, radius: number) => {
      if (Math.abs(py - prev.y) > 1.35) return;
      const dx = px - oldX, dz = pz - oldZ;
      const along = dx * fx + dz * fz;
      if (along < -0.25 || along > 2.7) return;
      const across = dx * rx + dz * rz;
      const comfort = radius + 0.52;
      if (Math.abs(across) > comfort + 0.3) return;
      const side = Math.abs(across) < 0.12 ? (w.sidestep > 1.1 ? -1 : 1) : -Math.sign(across);
      const prox = clamp(1 - Math.max(0, along) / 2.7, 0.15, 1);
      const pen = clamp((comfort + 0.3 - Math.abs(across)) / comfort, 0.25, 1.35);
      steerLat += side * (1.15 + 1.45 * prox) * pen;
      if (along > 0 && along < comfort + 0.22 && Math.abs(across) < radius + 0.32) {
        blockedByActor = true;
        slowCap = Math.min(slowCap, along < radius + 0.42 ? 0.08 : 0.35);
      }
    };

    const sMap = this.staticGrid(wedge);
    if (sMap.size) {
      const cx = Math.floor(oldX / STATIC_CELL), cz = Math.floor(oldZ / STATIC_CELL);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const list = sMap.get(`${cx + ox},${cz + oz}`);
          if (!list) continue;
          for (let k = 0; k < list.length; k++) {
            const sp = list[k];
            const ov = this.staticOverride(sp.name, sp.seed);
            if (ov !== undefined) continue; // hidden or actively fleeing elsewhere
            avoidPoint(sp.x, sp.y, sp.z, sp.radius);
          }
        }
      }
    }
    const ext = this.externalByWedge.get(wedge);
    if (ext) {
      for (let k = 0; k < ext.length; k++) {
        const e = ext[k];
        avoidPoint(e.x, e.y, e.z, e.radius);
      }
    }

    // 3. Vehicle avoidance (yield before moving car corridor, sidestep off shared road/bikeway, route around parked cars)
    if (this.vehicles) {
      const cars = this.vehicles.query(wedge, oldX, oldZ, 7.5, this.nearbyVehicles);
      for (let k = 0; k < cars.length; k++) {
        const v = cars[k];
        if (Math.abs(v.y - prev.y) > 2.1) continue;
        const dx = oldX - v.x, dz = oldZ - v.z;
        const vAlong = dx * v.hx + dz * v.hz;
        const vAcross = -dx * v.hz + dz * v.hx;
        const sidePad = v.halfW + 0.62;
        const bodyLong = v.halfL + 0.65;

        // Already inside or grazing vehicle envelope: step off laterally immediately
        if (vAlong > -bodyLong && vAlong < bodyLong + 0.7 && Math.abs(vAcross) < sidePad + 0.35) {
          const outSign = vAcross >= 0 ? 1 : -1;
          const outX = -v.hz * outSign, outZ = v.hx * outSign;
          const latProj = outX * rx + outZ * rz;
          steerLat += (Math.abs(latProj) > 0.2 ? Math.sign(latProj) : outSign) * 2.8;
          if (Math.abs(vAcross) < v.halfW + 0.42 && vAlong > -v.halfL - 0.35 && vAlong < v.halfL + 0.45) {
            mustYieldVehicle = true;
            slowCap = Math.min(slowCap, 0.2);
          }
          continue;
        }

        if (v.moving) {
          // Predict walker position 0.9s ahead against vehicle's forward swept corridor
          const predX = oldX + fx * Math.min(1.3, baseSpeed * 0.9);
          const predZ = oldZ + fz * Math.min(1.3, baseSpeed * 0.9);
          const pAlong = (predX - v.x) * v.hx + (predZ - v.z) * v.hz;
          const pAcross = -(predX - v.x) * v.hz + (predZ - v.z) * v.hx;
          const frontReach = v.halfL + Math.min(11, v.speed * 1.65 + 2.4);
          if (pAlong > -v.halfL - 0.4 && pAlong < frontReach && Math.abs(pAcross) < sidePad) {
            // If walking roughly parallel to the car/bike (e.g. Shanghai Bund), step off sideways; if crossing, stop & wait
            const parallel = Math.abs(fx * v.hx + fz * v.hz) > 0.6;
            if (parallel) {
              const outSign = vAcross >= 0 ? 1 : -1;
              const outX = -v.hz * outSign, outZ = v.hx * outSign;
              const latProj = outX * rx + outZ * rz;
              steerLat += (Math.abs(latProj) > 0.15 ? Math.sign(latProj) : outSign) * 2.4;
              if (pAlong < v.halfL + 2.4 && Math.abs(vAcross) < v.halfW + 0.52) {
                mustYieldVehicle = true;
                slowCap = Math.min(slowCap, 0.15);
              }
            } else {
              mustYieldVehicle = true;
              slowCap = 0;
            }
          }
        } else {
          // Parked vehicle: steer around if ahead
          const cdx = v.x - oldX, cdz = v.z - oldZ;
          const along = cdx * fx + cdz * fz;
          const across = cdx * rx + cdz * rz;
          const rad = Math.max(v.halfL, v.halfW) + 0.65;
          if (along > -0.3 && along < rad + 2.2 && Math.abs(across) < rad) {
            const side = across >= 0 ? -1 : 1;
            steerLat += side * 2.1;
            if (along < v.halfW + 0.9 && Math.abs(across) < v.halfW + 0.5) {
              blockedByActor = true;
              slowCap = Math.min(slowCap, 0.25);
            }
          }
        }
      }
    }

    // Integrate speedFactor and sidestep smoothly
    const targetFactor = canMove ? slowCap : 0;
    const rate = targetFactor < w.speedFactor ? 7.5 : 2.8;
    w.speedFactor += clamp(targetFactor - w.speedFactor, -rate * dt, rate * dt);
    if (w.speedFactor < 0.02 && targetFactor < 0.05) w.speedFactor = 0;

    // Gently relax sidestep back toward home lane when clear
    // Keep the passing lane briefly when the neighbour drops out of the
    // comfort radius. Immediately recentering would trigger avoidance again.
    if (Math.abs(steerLat) < .05) steerLat = time < w.holdLaneUntil ? 0 : -w.sidestep * .95;
    else w.holdLaneUntil = time + .42;
    w.lateralSpeed += (clamp(steerLat,-2.1,2.1)-w.lateralSpeed)*(1-Math.exp(-11*dt));
    const latStep = w.bypass === undefined ? w.lateralSpeed*dt : clamp(w.bypass-w.sidestep,-1.5*dt,1.5*dt);
    const targetSidestep = clamp(w.sidestep + latStep, -MAX_SIDESTEP, MAX_SIDESTEP);

    const step = baseSpeed * w.speedFactor * dt;
    const totalMove = Math.hypot(step, targetSidestep - w.sidestep);
    const count = Math.max(1, Math.ceil(totalMove / 0.12));
    let walked = 0;
    let hitStaticWall = false;
    const lateralDelta = (targetSidestep-w.sidestep)/count;

    if (canMove && totalMove > 1e-5) {
      for (let i = 0; i < count; i++) {
        const deltaS = step / count;
        const deltaLat = lateralDelta;
        const nextDist = w.distance + deltaS * dirSign;
        const flippedOpen = this.crossesEnd(m, w.distance, nextDist);
        const curSide = flippedOpen ? -w.sidestep : w.sidestep;
        const nextLat = clamp(curSide + (flippedOpen ? -deltaLat : deltaLat), -MAX_SIDESTEP, MAX_SIDESTEP);

        this.path(m, nextDist, dirSign, this.probe, w.lane, nextLat);
        let y = this.support(m, this.probe, prev.y);
        let chosenDist = nextDist;
        let chosenLat = nextLat;

        const carBlocked = (px: number, py: number | undefined, pz: number) =>
          py === undefined ||
          Math.abs(py - prev.y) > 0.42 ||
          (this.vehicles ? this.vehicles.isPointBlocked(wedge, px, py, pz, 0.36) : false);

        const moveBlocked = (px: number, py: number | undefined, pz: number) =>
          carBlocked(px, py, pz) || this.pedBlocked(w, px, py!, pz, 0.56);

        if (moveBlocked(this.probe.x, y, this.probe.z)) {
          // Slide parallel to a rail first. Never kick sideways by a fixed amount per frame.
          this.path(m, nextDist, dirSign, this.probe, w.lane, curSide);
          y = this.support(m, this.probe, prev.y);
          chosenLat = curSide;
          if (moveBlocked(this.probe.x, y, this.probe.z)) {
            hitStaticWall = y === undefined || Math.abs(y - prev.y) > .42;
            if (hitStaticWall && w.bypass === undefined && w.blockedTime === 0) {
              w.bypass = this.findBypass(w, dirSign);
              if (w.bypass !== undefined) {
                w.detourSide = Math.sign(w.bypass-w.sidestep);
                w.detourStart = w.distance;
              }
            }
            if (hitStaticWall && w.bypass === undefined) break;
            chosenDist = w.distance;
            chosenLat = w.sidestep + (w.bypass === undefined ? deltaLat :
              clamp(w.bypass - w.sidestep, -1.5 * dt / count, 1.5 * dt / count));
            if (Math.abs(chosenLat - w.sidestep) < 1e-5) break;
            this.path(m, chosenDist, dirSign, this.probe, w.lane, chosenLat);
            y = this.support(m, this.probe, prev.y);
            if (moveBlocked(this.probe.x, y, this.probe.z)) break;
          } else {
            w.lateralSpeed = 0;
            w.holdLaneUntil = time + .4;
          }
        }
        if (chosenDist !== w.distance && flippedOpen) {
          w.lateralSpeed *= -1;
          w.bypass = undefined;
        }
        if (w.bypass !== undefined && Math.abs(chosenLat-w.bypass) < .01) {
          w.bypass = undefined;
          w.lateralSpeed = 0;
          w.holdLaneUntil = time + .65;
        }
        const segMoved = Math.hypot(this.probe.x - prev.x, this.probe.z - prev.z);
        w.distance = chosenDist;
        w.sidestep = chosenLat;
        prev.x = this.probe.x;
        prev.y = y!;
        prev.z = this.probe.z;
        prev.hx = this.probe.hx;
        prev.hz = this.probe.hz;
        walked += segMoved;
      }
    }

    w.blockedTime = hitStaticWall && walked < .05*dt && !mustYieldVehicle && !blockedByActor
      ? w.blockedTime + dt : 0;
    if (w.blockedTime >= .32) {
      w.direction *= -1;
      w.detourSide = 0;
      // Sidestep is relative to the direction of travel. Keep the same world point.
      w.sidestep *= -1;
      w.lateralSpeed = 0;
      w.blockedTime = 0;
      w.bypass = undefined;
      w.until = time + 0.7 + (m.seed % 1) * 0.8;
      w.speedFactor = 0;
    }

    // Update velocity, facing yaw, and stride phase from actual ground motion
    const mx = prev.x - oldX, mz = prev.z - oldZ;
    const blend = 1 - Math.exp(-10 * dt);
    w.vx += ((dt > 1e-4 ? mx / dt : 0) - w.vx) * blend;
    w.vz += ((dt > 1e-4 ? mz / dt : 0) - w.vz) * blend;

    this.path(m, w.distance, w.direction * (Math.sign(m.speed) || 1), this.probe, w.lane, w.sidestep);
    const targetYaw = Math.hypot(w.vx,w.vz) > .14 ? Math.atan2(-w.vz, w.vx) : this.probe.yaw;
    const turn = mod(targetYaw - prev.yaw + Math.PI, TAU) - Math.PI;
    const limit = 5.2 * dt;
    prev.yaw += clamp(turn, -limit, limit);
    prev.hx = Math.cos(prev.yaw);
    prev.hz = -Math.sin(prev.yaw);

    w.phase = mod(w.phase + walked * m.perM, TAU);
    if (walked > (prev.act ? .035 : .16)*dt) w.lastStride = time;
    prev.act = time - w.lastStride < .14 ? m.act : 0;
    prev.phase = w.phase;
  }

  /** Project a horizontal separation nudge onto (distance, sidestep) and accept only on supported ground. */
  private nudgeWalker(w: Walk, pushX: number, pushZ: number) {
    const m = w.mover;
    const prev = w.pose;
    const scale = Math.min(1, .075 / Math.hypot(pushX,pushZ));
    pushX *= scale;
    pushZ *= scale;
    const dirSign = w.direction * (Math.sign(m.speed) || 1);
    this.path(m, w.distance, dirSign, this.probe2, w.lane, w.sidestep);
    const fx = this.probe2.hx, fz = this.probe2.hz;
    const rx = -fz, rz = fx;
    const dForward = pushX * fx + pushZ * fz;
    const dRight = pushX * rx + pushZ * rz;
    const candidates: [number, number][] = [
      [w.distance + dForward * dirSign, clamp(w.sidestep + dRight, -MAX_SIDESTEP, MAX_SIDESTEP)],
      // If pinned against a railing/curb laterally, separate purely along the walkway instead.
      [w.distance + dForward * dirSign, w.sidestep],
      [w.distance, clamp(w.sidestep + dRight, -MAX_SIDESTEP, MAX_SIDESTEP)],
    ];
    for (let i = 0; i < candidates.length; i++) {
      const [nextDist, nextSide] = candidates[i];
      const flippedOpen = this.crossesEnd(m, w.distance, nextDist);
      const effSide = flippedOpen ? -nextSide : nextSide;
      this.path(m, nextDist, dirSign, this.probe2, w.lane, effSide);
      const dx=this.probe2.x-prev.x, dz=this.probe2.z-prev.z;
      if (dx*pushX+dz*pushZ<=0 || dx*dx+dz*dz>.12*.12) continue;
      const y = this.support(m, this.probe2, prev.y);
      if (y === undefined || Math.abs(y - prev.y) > 0.42) continue;
      if (this.vehicles?.isPointBlocked(m.ctx.i, this.probe2.x, y, this.probe2.z, 0.34)) continue;
      w.distance = nextDist;
      w.sidestep = effSide;
      if (flippedOpen) { w.bypass=undefined; w.lateralSpeed *= -1; }
      prev.x = this.probe2.x;
      prev.y = y;
      prev.z = this.probe2.z;
      return;
    }
  }

  /** Post-step hard separation relaxation to guarantee zero residual overlap in dense plazas. */
  private separateActive() {
    for (let iter = 0; iter < 3; iter++) {
      this.rebuildWalkerGrid();
      for (let i = 0; i < this.activeWalks.length; i++) {
        const a = this.activeWalks[i];
        if (a.pose.hidden || (a.mover.streetHold !== undefined && a.time < a.mover.streetHold)) continue;
        const wedge = a.mover.ctx.i;
        const ap = a.pose;

        // Walker vs Walker
        const map = this.walkerGrid.get(wedge);
        if (map) {
          const cx = Math.floor(ap.x / PED_CELL), cz = Math.floor(ap.z / PED_CELL);
          for (let ox = -1; ox <= 1; ox++) {
            for (let oz = -1; oz <= 1; oz++) {
              const list = map.get(`${cx + ox},${cz + oz}`);
              if (!list) continue;
              for (let j = 0; j < list.length; j++) {
                const b = list[j];
                if (b.id <= a.id || b.pose.hidden) continue;
                const bp = b.pose;
                if (Math.abs(ap.y - bp.y) > 1.3) continue;
                const dx = bp.x - ap.x, dz = bp.z - ap.z;
                const d = Math.hypot(dx, dz);
                if (d >= MIN_PED_GAP) continue;
                let nx: number, nz: number;
                if (d < 1e-4) {
                  const ang = (a.mover.seed * 19.1) % TAU;
                  nx = Math.cos(ang);
                  nz = Math.sin(ang);
                } else {
                  nx = dx / d;
                  nz = dz / d;
                }
                const half = Math.min(0.22, (MIN_PED_GAP - d) * 0.52);
                this.nudgeWalker(a, -nx * half, -nz * half);
                if (!(b.mover.streetHold !== undefined && b.time < b.mover.streetHold)) {
                  this.nudgeWalker(b, nx * half, nz * half);
                }
              }
            }
          }
        }

        // Walker vs Static standing people
        const sMap = this.staticGrid(wedge);
        if (sMap.size) {
          const cx = Math.floor(ap.x / STATIC_CELL), cz = Math.floor(ap.z / STATIC_CELL);
          for (let ox = -1; ox <= 1; ox++) {
            for (let oz = -1; oz <= 1; oz++) {
              const list = sMap.get(`${cx + ox},${cz + oz}`);
              if (!list) continue;
              for (let j = 0; j < list.length; j++) {
                const sp = list[j];
                if (this.staticOverride(sp.name, sp.seed) !== undefined) continue;
                if (Math.abs(ap.y - sp.y) > 1.3) continue;
                const dx = ap.x - sp.x, dz = ap.z - sp.z;
                const d = Math.hypot(dx, dz);
                if (d >= MIN_PED_GAP) continue;
                const nx = d > 1e-4 ? dx / d : Math.cos(a.mover.seed * 13);
                const nz = d > 1e-4 ? dz / d : Math.sin(a.mover.seed * 13);
                const push = Math.min(0.26, MIN_PED_GAP - d);
                this.nudgeWalker(a, nx * push, nz * push);
              }
            }
          }
        }

        // Walker vs External fixed actors / player
        const ext = this.externalByWedge.get(wedge);
        if (ext) {
          for (let j = 0; j < ext.length; j++) {
            const e = ext[j];
            if (Math.abs(ap.y - e.y) > 1.3) continue;
            const minD = e.radius + 0.34;
            const dx = ap.x - e.x, dz = ap.z - e.z;
            const d = Math.hypot(dx, dz);
            if (d >= minD) continue;
            const nx = d > 1e-4 ? dx / d : Math.cos(a.mover.seed * 11);
            const nz = d > 1e-4 ? dz / d : Math.sin(a.mover.seed * 11);
            this.nudgeWalker(a, nx * Math.min(0.28, minD - d), nz * Math.min(0.28, minD - d));
          }
        }

        // Walker vs Vehicles (push outside OBB along shortest side)
        if (this.vehicles) {
          const cars = this.vehicles.query(wedge, ap.x, ap.z, 3.2, this.nearbyVehicles);
          for (let j = 0; j < cars.length; j++) {
            const v = cars[j];
            if (Math.abs(ap.y - v.y) > 2.0) continue;
            const dx = ap.x - v.x, dz = ap.z - v.z;
            const along = dx * v.hx + dz * v.hz;
            const across = -dx * v.hz + dz * v.hx;
            const padL = v.halfL + 0.38, padW = v.halfW + 0.42;
            if (Math.abs(along) < padL && Math.abs(across) < padW) {
              const side = across >= 0 ? 1 : -1;
              const push = Math.min(0.45, padW - Math.abs(across) + 0.08);
              this.nudgeWalker(a, -v.hz * side * push, v.hx * side * push);
            }
          }
        }
      }
    }
    this.rebuildWalkerGrid();
  }

  /** Advance all near-camera pedestrians together once per frame so they steer around each other and vehicles. */
  step(time: number, camera?: { position: { x: number; y: number; z: number } }, offset = 0) {
    if (camera) this.frame(camera, offset);
    if (time === this.lastStepTime) return;
    this.lastStepTime = time;

    const walkers = this.collectWalkers();
    this.activeWalks.length = 0;
    const toStep: { w: Walk; dt: number }[] = [];

    for (let i = 0; i < walkers.length; i++) {
      const m = walkers[i];
      let w = this.walks.get(m);
      if (!w || time < w.time || time - w.time > 0.6) {
        w = this.initWalker(m, time, this.probe, !this.view);
        if (w) {
          this.activeWalks.push(w);
          this.insertWalker(w);
        }
        continue;
      }
      const { c, s: sin, dir } = m.ctx;
      if (
        this.view &&
        Math.hypot(
          this.view.x - (c * w.pose.x + sin * w.pose.z + dir.x * this.offset),
          this.view.y - w.pose.y,
          this.view.z - (-sin * w.pose.x + c * w.pose.z + dir.z * this.offset),
        ) > 140
      ) {
        this.walks.delete(m);
        continue;
      }
      const dt = Math.min(Math.max(0, time - w.time), 0.1);
      w.time = time;
      this.activeWalks.push(w);
      toStep.push({ w, dt });
    }

    this.rebuildWalkerGrid();

    for (let i = 0; i < toStep.length; i++) {
      const { w, dt } = toStep[i];
      if (dt > 0) this.stepWalker(w, time, dt);
    }

    if (toStep.length > 0) {
      this.separateActive();
    }
  }

  sample(m: Walker, time: number, out: Pose, force = false) {
    // Street contacts can request one pose before the renderer visits the crowd.
    // Resolve everyone first so contacts and instances see the same separation.
    if (!force && this.view && time !== this.lastStepTime) this.step(time);
    let w = this.walks.get(m);
    if (w && time === w.time) {
      Object.assign(out, w.pose);
      return;
    }
    if (!w || time < w.time || time - w.time > 0.6) {
      const created = this.initWalker(m, time, out, force);
      if (created) {
        this.activeWalks.push(created);
        this.insertWalker(created);
      }
      return;
    }
    const { pose: prev } = w;
    const { c, s: sin, dir } = m.ctx;
    if (
      !force &&
      this.view &&
      Math.hypot(
        this.view.x - (c * prev.x + sin * prev.z + dir.x * this.offset),
        this.view.y - prev.y,
        this.view.z - (-sin * prev.x + c * prev.z + dir.z * this.offset),
      ) > 140
    ) {
      this.walks.delete(m);
      this.sample(m, time, out);
      return;
    }
    const dt = Math.min(Math.max(0, time - w.time), 0.1);
    w.time = time;
    if (dt > 0) this.stepWalker(w, time, dt);
    Object.assign(out, w.pose);
  }
}
