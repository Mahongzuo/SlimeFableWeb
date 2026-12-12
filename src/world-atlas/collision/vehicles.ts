// Road vehicle car-following, intersection yielding, and pedestrian/player braking for World Atlas.

export interface VehiclePose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  hx: number;
  hz: number;
  s: number;
  bobY?: number;
  hidden?: boolean;
}

export interface VehicleObstacle {
  wedge: number;
  x: number;
  y: number;
  z: number;
  hx: number;
  hz: number;
  halfL: number;
  halfW: number;
  height: number;
  speed: number;
  moving: boolean;
  bike: boolean;
  id: number;
  mover?: any;
  mesh?: any;
}

export interface PersonPoint {
  x: number;
  y: number;
  z: number;
  radius: number;
  dynamic: boolean;
  player?: boolean;
}

export interface RoadMeshSpec {
  ctx: any;
  mesh: any;
  id: number;
  halfL: number;
  halfW: number;
  height: number;
  baseRate: number; // parameter units per second
  period: number; // wrap period (e.g. 4 for vol5 circuits, TAU for vol4 ovals)
  initialParam: (t: number) => number;
  apply: (param: number, out: { x: number; y: number; z: number; hx: number; hz: number; speedScale: number }) => void;
}

const ROAD_KINDS = new Set([
  'bike',
  'car',
  'hatch',
  'suv',
  'taxi',
  'bus',
  'camper',
  'rv',
  'safari',
  'rickshaw',
  'cart',
  'tractor',
  'farmtractor',
  'trailer',
]);

// Fallback [halfL, halfW, height] matching src/world-atlas/models/vehicle.ts profiles
const DEFAULT_DIMS: Record<string, [number, number, number]> = {
  bike: [0.9, 0.35, 1.65],
  hatch: [2.0, 0.9, 1.55],
  car: [2.35, 0.94, 1.55],
  taxi: [2.27, 0.92, 1.6],
  suv: [2.4, 0.98, 1.8],
  bus: [5.5, 1.25, 3.25],
  camper: [3.55, 1.23, 3.1],
  rv: [3.55, 1.23, 3.1],
  safari: [2.22, 0.96, 1.98],
  rickshaw: [1.46, 0.68, 1.87],
  cart: [1.46, 0.68, 1.87],
  tractor: [4.5, 1.25, 3.55],
  farmtractor: [1.9, 0.97, 2.56],
  trailer: [6.0, 1.25, 3.8],
};

const ACTIVE_ENTER = 160;
const ACTIVE_EXIT = 186;
const CELL = 8;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const mod = (a: number, n: number) => ((a % n) + n) % n;

export function isRoadVehicleMover(m: any): boolean {
  if (!m || m.type !== 1 || typeof m.name !== 'string' || !m.name.startsWith('v:')) return false;
  return ROAD_KINDS.has(m.name.slice(2));
}

type MoverState = {
  mover: any;
  kind: string;
  id: number;
  halfL: number;
  halfW: number;
  height: number;
  bike: boolean;
  coupledTo?: any;
  coupleOffset?: number;
  active: boolean;
  time: number;
  s: number;
  speed: number;
  lateral: number;
  stall: number;
  pose: VehiclePose;
};

type RoadMeshState = {
  spec: RoadMeshSpec;
  active: boolean;
  time: number;
  param: number;
  speedFactor: number;
  approxSpeed: number;
  stall: number;
  pose: { x: number; y: number; z: number; hx: number; hz: number; speedScale: number };
};

export class AtlasVehicles {
  private readonly states = new WeakMap<any, MoverState>();
  private readonly moverList: MoverState[] = [];
  private readonly roadMeshes: RoadMeshState[] = [];
  private readonly staticByWedge = new Map<number, Map<string, VehicleObstacle[]>>();
  private readonly grid = new Map<number, Map<string, VehicleObstacle[]>>();
  private readonly activeByWedge = new Map<number, VehicleObstacle[]>();
  private readonly scratchPose = { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, pitch: 0 };
  private readonly probe = { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, pitch: 0 };
  private prepared = false;
  private lastStepTime = -Infinity;
  private view?: { x: number; y: number; z: number };
  private offset = 0;
  private player?: { wedge: number; x: number; y: number; z: number; radius: number };
  private personSource?: (wedge: number, x: number, z: number, radius: number, out: PersonPoint[]) => void;
  private readonly nearbyPeople: PersonPoint[] = [];
  private readonly nearbyVehicles: VehicleObstacle[] = [];
  private nextId = 1;
  yieldToPlayer = true;

  constructor(private readonly world: any) {}

  setPersonSource(fn: (wedge: number, x: number, z: number, radius: number, out: PersonPoint[]) => void) {
    this.personSource = fn;
  }

  setPlayer(wedge: number, x: number, y: number, z: number, radius = 0.52) {
    this.player = { wedge, x, y, z, radius };
  }

  clearPlayer() {
    this.player = undefined;
  }

  registerRoadMesh(spec: RoadMeshSpec): RoadMeshState {
    const st: RoadMeshState = {
      spec,
      active: false,
      time: -Infinity,
      param: 0,
      speedFactor: 1,
      approxSpeed: 8,
      stall: 0,
      pose: { x: 0, y: 0, z: 0, hx: 1, hz: 0, speedScale: 1 },
    };
    this.roadMeshes.push(st);
    return st;
  }

  private dimsFor(kind: string, scale: number): [number, number, number] {
    try {
      const geo = this.world?.life?.levels?.('v', kind)?.[0]?.geometry;
      if (geo) {
        if (!geo.boundingBox) geo.computeBoundingBox();
        const { min, max } = geo.boundingBox;
        if (max.x > min.x && max.z > min.z) {
          return [
            ((max.x - min.x) * 0.5) * scale,
            ((max.z - min.z) * 0.5) * scale,
            (kind === 'bike' ? 1.65 : max.y - min.y) * scale,
          ];
        }
      }
    } catch {
      // Fall back to profile dimensions in minimal test environments.
    }
    const base = DEFAULT_DIMS[kind] ?? [2.35, 0.94, 1.6];
    return [base[0] * scale, base[1] * scale, base[2] * scale];
  }

  prepare() {
    if (this.prepared) return;
    this.prepared = true;
    const movers = this.world?.life?.movers ?? [];
    const tractors: any[] = [];
    for (const m of movers) {
      if (!isRoadVehicleMover(m)) continue;
      const kind = m.name.slice(2);
      if (kind === 'tractor') tractors.push(m);
      const [halfL, halfW, height] = this.dimsFor(kind, m.scale ?? 1);
      const st: MoverState = {
        mover: m,
        kind,
        id: this.nextId++,
        halfL,
        halfW,
        height,
        bike: kind === 'bike',
        active: false,
        time: -Infinity,
        s: m.s0 ?? 0,
        speed: Math.abs(m.speed ?? 0),
        lateral: 0,
        stall: 0,
        pose: { x: 0, y: 0, z: 0, yaw: 0, hx: 1, hz: 0, s: m.s0 ?? 0 },
      };
      this.states.set(m, st);
      this.moverList.push(st);
    }
    // Bind road-train trailers (e.g. Australia tractor + 3 trailers) to their lead tractor.
    for (const st of this.moverList) {
      if (st.kind !== 'trailer') continue;
      const m = st.mover;
      let best: any;
      let bestDist = Infinity;
      for (const tr of tractors) {
        if (tr.ctx !== m.ctx || tr.path !== m.path || Math.abs((tr.lane ?? 0) - (m.lane ?? 0)) > 0.5) continue;
        if (Math.abs((tr.speed ?? 0) - (m.speed ?? 0)) > 0.2) continue;
        const delta = tr.s0 - m.s0;
        if (delta > 0 && delta < 60 && delta < bestDist) {
          best = tr;
          bestDist = delta;
        }
      }
      if (best) {
        st.coupledTo = best;
        st.coupleOffset = m.s0 - best.s0;
      }
    }
  }

  private staticGrid(wedge: number): Map<string, VehicleObstacle[]> {
    let cells = this.staticByWedge.get(wedge);
    if (cells) return cells;
    cells = new Map();
    this.staticByWedge.set(wedge, cells);
    const sets = this.world?.sets;
    const ctx = this.world?.ctx?.[wedge];
    if (!sets || !ctx) return cells;
    for (const [name, set] of sets) {
      if (typeof name !== 'string' || !name.startsWith('v:')) continue;
      const kind = name.slice(2);
      if (!ROAD_KINDS.has(kind)) continue;
      const data: Float32Array | undefined = set.levels?.[0]?.run?.sorted;
      if (!data) continue;
      const [baseL, baseW, baseH] = this.dimsFor(kind, 1);
      for (let k = 0; k < data.length; k += 12) {
        const X = data[k], y = data[k + 1], Z = data[k + 2];
        const x = ctx.c * X - ctx.s * Z;
        const z = ctx.s * X + ctx.c * Z;
        // Rough sector membership check (wedge interior: x > 0 and |z| < x * tan(pi/8) + margin)
        if (x < 0 || Math.abs(z) > x * 0.43 + 12) continue;
        const yaw = data[k + 3] - ctx.rot;
        const scale = data[k + 4] || 1;
        const hx = Math.cos(yaw), hz = -Math.sin(yaw);
        const obs: VehicleObstacle = {
          wedge,
          x,
          y,
          z,
          hx,
          hz,
          halfL: baseL * scale,
          halfW: baseW * scale,
          height: baseH * scale,
          speed: 0,
          moving: false,
          bike: kind === 'bike',
          id: -(k + 1),
          mover: { name, seed: data[k + 7] },
        };
        const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
        let list = cells.get(key);
        if (!list) cells.set(key, (list = []));
        list.push(obs);
      }
    }
    return cells;
  }

  private isDestroyed(name: string, seed: number, mesh?: any): boolean {
    const models = this.world?.models;
    if (!models) return false;
    if (mesh && models.disabledMeshes?.has(mesh)) return true;
    const map = models.overrides?.get(name);
    if (!map) return false;
    return map.get(Math.fround(seed)) === null;
  }

  private camDist(ctx: any, x: number, y: number, z: number): number {
    if (!this.view) return 0;
    const { c, s, dir } = ctx;
    const wx = c * x + s * z + (dir?.x ?? 0) * this.offset;
    const wz = -s * x + c * z + (dir?.z ?? 0) * this.offset;
    return Math.hypot(this.view.x - wx, this.view.y - y, this.view.z - wz);
  }

  private insertGrid(obs: VehicleObstacle) {
    let g = this.grid.get(obs.wedge);
    if (!g) this.grid.set(obs.wedge, (g = new Map()));
    const key = `${Math.floor(obs.x / CELL)},${Math.floor(obs.z / CELL)}`;
    let list = g.get(key);
    if (!list) g.set(key, (list = []));
    list.push(obs);
    let act = this.activeByWedge.get(obs.wedge);
    if (!act) this.activeByWedge.set(obs.wedge, (act = []));
    act.push(obs);
  }

  query(wedge: number, x: number, z: number, radius: number, out: VehicleObstacle[]): VehicleObstacle[] {
    out.length = 0;
    const pad = radius + 6.5;
    const i0 = Math.floor((x - pad) / CELL), i1 = Math.floor((x + pad) / CELL);
    const j0 = Math.floor((z - pad) / CELL), j1 = Math.floor((z + pad) / CELL);
    const dyn = this.grid.get(wedge);
    if (dyn) {
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const list = dyn.get(`${i},${j}`);
          if (!list) continue;
          for (let k = 0; k < list.length; k++) {
            const v = list[k];
            if (Math.abs(v.x - x) <= pad && Math.abs(v.z - z) <= pad) out.push(v);
          }
        }
      }
    }
    const stat = this.staticGrid(wedge);
    if (stat.size) {
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const list = stat.get(`${i},${j}`);
          if (!list) continue;
          for (let k = 0; k < list.length; k++) {
            const v = list[k];
            if (Math.abs(v.x - x) <= pad && Math.abs(v.z - z) <= pad) {
              if (v.mover && this.isDestroyed(v.mover.name, v.mover.seed)) continue;
              out.push(v);
            }
          }
        }
      }
    }
    return out;
  }

  isPointBlocked(wedge: number, x: number, y: number, z: number, pad = 0.45): boolean {
    const list = this.query(wedge, x, z, pad + 1.5, this.nearbyVehicles);
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      if (y > v.y + v.height + 0.5 || y + 1.6 < v.y - 0.5) continue;
      const dx = x - v.x, dz = z - v.z;
      const along = dx * v.hx + dz * v.hz;
      const across = -dx * v.hz + dz * v.hx;
      if (Math.abs(along) <= v.halfL + pad && Math.abs(across) <= v.halfW + pad) return true;
    }
    return false;
  }

  private evalMoverPose(st: MoverState, s: number, lateral: number, t: number, out: VehiclePose) {
    const m = st.mover;
    m.path.at(s, this.scratchPose, (m.lane ?? 0) + lateral);
    const bob = m.bob ? Math.sin(t * 1.7 + m.seed * 9) * m.bob : 0;
    out.x = this.scratchPose.x;
    out.y = this.scratchPose.y + (m.yOff ?? 0) + bob;
    out.z = this.scratchPose.z;
    out.yaw = this.scratchPose.yaw;
    out.hx = this.scratchPose.hx;
    out.hz = this.scratchPose.hz;
    out.s = s;
    out.hidden = false;
  }

  private computeTargetSpeed(
    wedge: number,
    id: number,
    x: number,
    y: number,
    z: number,
    hx: number,
    hz: number,
    halfL: number,
    halfW: number,
    curSpeed: number,
    cruiseSpeed: number,
    bike: boolean,
    stall: number,
    ignoreMover?: any,
    ignoreMesh?: any,
  ): { targetSpeed: number; maxStep: number; lateralBias: number; blockedByVehicle: boolean } {
    const lookahead = Math.max(5.5, curSpeed * 1.6 + 3.2);
    const candidates = this.query(wedge, x + hx * (lookahead * 0.45), z + hz * (lookahead * 0.45), lookahead * 0.65 + halfL + 4, this.nearbyVehicles);
    let targetSpeed = cruiseSpeed;
    let maxStep = Infinity;
    let lateralBias = 0;
    let blockedByVehicle = false;

    for (let i = 0; i < candidates.length; i++) {
      const b = candidates[i];
      if (b.id === id) continue;
      if (ignoreMover && b.mover === ignoreMover) continue;
      if (ignoreMesh && b.mesh === ignoreMesh) continue;
      if (Math.abs(b.y - y) > 2.6) continue;

      const dx = b.x - x, dz = b.z - z;
      const along = dx * hx + dz * hz;
      const across = -dx * hz + dz * hx; // + = right of self
      const dot = hx * b.hx + hz * b.hz;
      const cross = hx * b.hz - hz * b.hx;
      const bProjL = Math.abs(dot) * b.halfL + Math.abs(cross) * b.halfW;
      const bProjW = Math.abs(cross) * b.halfL + Math.abs(dot) * b.halfW;
      const latClear = halfW + bProjW + (bike && b.bike ? 0.28 : 0.42);

      if (dot > 0.45) {
        // Same-direction car-following
        if (Math.abs(across) < latClear) {
          const gap = along - halfL - bProjL;
          if (gap > -halfL - bProjL && gap < lookahead) {
            const minGap = bike && b.bike ? 0.95 : 1.75;
            if (gap <= minGap) {
              targetSpeed = 0;
              maxStep = Math.min(maxStep, Math.max(0, gap - minGap * 0.55));
              blockedByVehicle = true;
            } else {
              const eff = gap - minGap;
              const brakeCap = Math.sqrt(2 * 5.2 * eff);
              const followCap = b.speed + eff / 0.65;
              const safe = Math.max(0, Math.min(brakeCap + b.speed * 0.55, followCap));
              if (safe < targetSpeed) {
                targetSpeed = safe;
                if (safe < 0.4) blockedByVehicle = true;
              }
            }
            if (bike && gap < 4.5 && b.speed < cruiseSpeed * 0.85) {
              lateralBias += across >= 0 ? -0.75 : 0.75;
            }
          }
        }
      } else if (dot < -0.45) {
        // Head-on conflict on shared lane
        if (along > -0.5 && along < Math.max(8, curSpeed * 1.4 + 4) && Math.abs(across) < latClear - 0.08) {
          const overlap = latClear - Math.abs(across);
          lateralBias += Math.min(bike ? 0.85 : 1.15, overlap * 0.65 + 0.35);
          if (along - halfL - bProjL < 2.2) {
            targetSpeed = Math.min(targetSpeed, cruiseSpeed * 0.35);
          }
        }
      } else {
        // Crossing / intersection conflict
        if (along > -halfL && along < lookahead + bProjL + 2.5) {
          // Case A: B is already physically occupying our forward lane
          if (along > halfL - 0.8 && Math.abs(across) < latClear + 0.15) {
            const gap = along - halfL - bProjL;
            const minGap = 1.45;
            if (gap <= minGap) {
              targetSpeed = 0;
              maxStep = Math.min(maxStep, Math.max(0, gap - 0.6));
              blockedByVehicle = true;
            } else {
              const safe = Math.sqrt(2 * 5.5 * (gap - minGap));
              if (safe < targetSpeed) {
                targetSpeed = safe;
                if (safe < 0.4) blockedByVehicle = true;
              }
            }
            continue;
          }
          // Case B: Predicted trajectory intersection
          if (b.moving && Math.abs(cross) > 0.18) {
            const tA = (dx * b.hz - dz * b.hx) / cross;
            const tB = (dx * hz - dz * hx) / cross;
            const reachA = halfL + b.halfW + Math.max(5.5, curSpeed * 1.9 + 2.5);
            const reachB = b.halfL + halfW + Math.max(4.5, b.speed * 1.9 + 2.0);
            if (tA > 0 && tA < reachA && tB > -b.halfL - 1.2 && tB < reachB) {
              const distA = Math.max(0, tA - halfL - b.halfW);
              const distB = Math.max(0, tB - b.halfL - halfW);
              const etaA = distA / Math.max(1.8, curSpeed);
              const etaB = distB / Math.max(1.8, b.speed);
              if (Math.abs(etaA - etaB) < 1.75) {
                const bInside = distB <= 0.6;
                const aInside = distA <= 0.6;
                // Yield if B is inside, or B arrives clearly earlier, or right-hand rule / lower id tie-break
                const shouldYield =
                  !aInside &&
                  (bInside ||
                    etaB + 0.25 < etaA ||
                    (Math.abs(etaA - etaB) <= 0.25 && (cross < -0.15 || (Math.abs(cross) <= 0.15 && b.id < id))));
                if (shouldYield) {
                  const stopDist = distA - 1.7;
                  if (stopDist <= 0.1) {
                    targetSpeed = 0;
                    maxStep = Math.min(maxStep, Math.max(0, distA - 0.8));
                    blockedByVehicle = true;
                  } else {
                    const safe = Math.sqrt(2 * 5.2 * stopDist);
                    if (safe < targetSpeed) {
                      targetSpeed = safe;
                      if (safe < 0.4) blockedByVehicle = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    // Pedestrian & player yielding
    const pedLook = Math.max(4.2, curSpeed * 1.35 + 2.2);
    this.nearbyPeople.length = 0;
    if (this.personSource) {
      this.personSource(wedge, x + hx * (pedLook * 0.45), z + hz * (pedLook * 0.45), pedLook * 0.6 + halfL + 1.8, this.nearbyPeople);
    }
    if (this.yieldToPlayer && this.player && this.player.wedge === wedge) {
      const p = this.player;
      if (Math.abs(p.x - x) < pedLook + halfL + 2 && Math.abs(p.z - z) < pedLook + halfL + 2) {
        this.nearbyPeople.push({ x: p.x, y: p.y, z: p.z, radius: p.radius, dynamic: true, player: true });
      }
    }
    for (let i = 0; i < this.nearbyPeople.length; i++) {
      const p = this.nearbyPeople[i];
      if (Math.abs(p.y - y) > 1.9) continue;
      const dx = p.x - x, dz = p.z - z;
      const along = dx * hx + dz * hz;
      const across = -dx * hz + dz * hx;
      const latNeed = halfW + p.radius + (p.player ? 0.38 : 0.34);
      if (along < halfL - 0.35 || along > halfL + pedLook) continue;
      if (Math.abs(across) > latNeed) continue;
      const gap = along - halfL - p.radius;
      if (bike && !p.player) {
        // Bikes on shared promenades (e.g. Shanghai Bund) gently steer around pedestrians first.
        lateralBias += across >= 0 ? -0.95 : 0.95;
        if (gap < 1.15 && Math.abs(across) < halfW + p.radius + 0.12) {
          targetSpeed = Math.min(targetSpeed, gap <= 0.45 ? 0 : 1.1);
          if (gap <= 0.45) maxStep = Math.min(maxStep, 0);
        }
      } else {
        const stopGap = p.player ? 1.5 : 1.25;
        if (gap <= stopGap) {
          targetSpeed = 0;
          maxStep = Math.min(maxStep, Math.max(0, gap - 0.45));
        } else {
          const safe = Math.sqrt(2 * 6.2 * (gap - stopGap));
          targetSpeed = Math.min(targetSpeed, safe);
        }
      }
    }

    // Deadlock breaker for mutually stalled vehicles (never overrides player yield)
    if (blockedByVehicle && stall > 2.8 && targetSpeed < 0.25) {
      // Only let higher-priority (odd/lower hash) vehicle creep cautiously to dissolve symmetry
      if (id % 2 === 0 || stall > 4.4) {
        targetSpeed = Math.max(targetSpeed, Math.min(1.3, cruiseSpeed * 0.25));
        maxStep = Math.max(maxStep, 0.14);
      }
    }

    return { targetSpeed, maxStep, lateralBias: clamp(lateralBias, -1.2, 1.2), blockedByVehicle };
  }

  step(time: number, camera?: { position: { x: number; y: number; z: number } }, offset = 0) {
    this.prepare();
    if (camera) {
      this.view = camera.position;
      this.offset = offset;
    }
    if (time === this.lastStepTime) return;
    const rawDt = Number.isFinite(this.lastStepTime) ? time - this.lastStepTime : 0;
    const dt = rawDt > 0 && rawDt <= 0.6 ? Math.min(rawDt, 0.1) : 0;
    const reset = !Number.isFinite(this.lastStepTime) || rawDt < 0 || rawDt > 0.6;
    this.lastStepTime = time;

    // 1. Rebuild spatial hash from previous-frame active poses (and initialize newly active vehicles).
    for (const map of this.grid.values()) map.clear();
    for (const list of this.activeByWedge.values()) list.length = 0;

    for (let i = 0; i < this.moverList.length; i++) {
      const st = this.moverList[i];
      const m = st.mover;
      if (this.isDestroyed(m.name, m.seed)) {
        st.active = false;
        st.pose.hidden = true;
        st.time = time;
        continue;
      }
      if (st.coupledTo) {
        // Coupled trailers mirror their tractor's state in phase 2.
        continue;
      }
      if (!st.active || reset) {
        const s0 = m.s0 + m.speed * time;
        this.evalMoverPose(st, s0, 0, time, st.pose);
        const d = this.camDist(m.ctx, st.pose.x, st.pose.y, st.pose.z);
        if (d > ACTIVE_ENTER) {
          st.active = false;
          st.s = s0;
          st.speed = Math.abs(m.speed);
          st.lateral = 0;
          st.time = time;
          continue;
        }
        // Space out newly activated vehicles if spawned on top of an already-active same-lane vehicle.
        let sInit = s0;
        const dirSign = Math.sign(m.speed) || 1;
        for (let attempt = 0; attempt < 4; attempt++) {
          const near = this.query(m.ctx.i, st.pose.x, st.pose.z, st.halfL + 7, this.nearbyVehicles);
          let pushed = false;
          for (let j = 0; j < near.length; j++) {
            const b = near[j];
            if (Math.abs(b.y - st.pose.y) > 2.4) continue;
            const dx = b.x - st.pose.x, dz = b.z - st.pose.z;
            const dot = st.pose.hx * b.hx + st.pose.hz * b.hz;
            if (dot < 0.5) continue;
            const across = -dx * st.pose.hz + dz * st.pose.hx;
            if (Math.abs(across) > st.halfW + b.halfW + 0.45) continue;
            const along = dx * st.pose.hx + dz * st.pose.hz;
            const need = st.halfL + b.halfL + 1.8;
            if (Math.abs(along) < need) {
              const shift = (along >= 0 ? need - along : need + along) + 0.2;
              sInit -= dirSign * shift;
              this.evalMoverPose(st, sInit, 0, time, st.pose);
              pushed = true;
              break;
            }
          }
          if (!pushed) break;
        }
        st.active = true;
        st.s = sInit;
        st.speed = Math.abs(m.speed);
        st.lateral = 0;
        st.stall = 0;
        st.time = time;
      } else {
        const d = this.camDist(m.ctx, st.pose.x, st.pose.y, st.pose.z);
        if (d > ACTIVE_EXIT) {
          st.active = false;
          st.s = m.s0 + m.speed * time;
          st.speed = Math.abs(m.speed);
          st.lateral = 0;
          this.evalMoverPose(st, st.s, 0, time, st.pose);
          st.time = time;
          continue;
        }
      }
      this.insertGrid({
        wedge: m.ctx.i,
        x: st.pose.x,
        y: st.pose.y,
        z: st.pose.z,
        hx: st.pose.hx,
        hz: st.pose.hz,
        halfL: st.halfL,
        halfW: st.halfW,
        height: st.height,
        speed: st.speed,
        moving: st.speed > 0.25,
        bike: st.bike,
        id: st.id,
        mover: m,
      });
    }

    // Also include coupled trailers in spatial hash using their current tractor position
    for (let i = 0; i < this.moverList.length; i++) {
      const st = this.moverList[i];
      if (!st.coupledTo) continue;
      const leader = this.states.get(st.coupledTo);
      if (!leader || !leader.active || st.pose.hidden) continue;
      this.evalMoverPose(st, leader.s + (st.coupleOffset ?? 0), leader.lateral, time, st.pose);
      st.active = true;
      st.speed = leader.speed;
      st.time = time;
      this.insertGrid({
        wedge: st.mover.ctx.i,
        x: st.pose.x,
        y: st.pose.y,
        z: st.pose.z,
        hx: st.pose.hx,
        hz: st.pose.hz,
        halfL: st.halfL,
        halfW: st.halfW,
        height: st.height,
        speed: st.speed,
        moving: st.speed > 0.25,
        bike: false,
        id: st.id,
        mover: st.mover,
      });
    }

    // Include registered vol4 / vol5 roadMeshes
    for (let i = 0; i < this.roadMeshes.length; i++) {
      const rm = this.roadMeshes[i];
      const { spec } = rm;
      if (this.isDestroyed('v:road', 0, spec.mesh)) {
        rm.active = false;
        rm.time = time;
        continue;
      }
      if (!rm.active || reset) {
        rm.param = mod(spec.initialParam(time), spec.period);
        spec.apply(rm.param, rm.pose);
        const d = this.camDist(spec.ctx, rm.pose.x, rm.pose.y, rm.pose.z);
        if (d > ACTIVE_ENTER) {
          rm.active = false;
          rm.speedFactor = 1;
          rm.time = time;
          continue;
        }
        rm.active = true;
        rm.speedFactor = 1;
        rm.stall = 0;
        rm.time = time;
      } else {
        const d = this.camDist(spec.ctx, rm.pose.x, rm.pose.y, rm.pose.z);
        if (d > ACTIVE_EXIT) {
          rm.active = false;
          rm.param = mod(spec.initialParam(time), spec.period);
          spec.apply(rm.param, rm.pose);
          rm.speedFactor = 1;
          rm.time = time;
          continue;
        }
      }
      this.insertGrid({
        wedge: spec.ctx.i,
        x: rm.pose.x,
        y: rm.pose.y,
        z: rm.pose.z,
        hx: rm.pose.hx,
        hz: rm.pose.hz,
        halfL: spec.halfL,
        halfW: spec.halfW,
        height: spec.height,
        speed: rm.approxSpeed * rm.speedFactor * rm.pose.speedScale,
        moving: rm.speedFactor * rm.pose.speedScale > 0.15,
        bike: false,
        id: spec.id,
        mesh: spec.mesh,
      });
    }

    if (dt <= 0) return;

    // 2. Integrate active movers with car-following, intersection yielding, and pedestrian/player braking.
    for (let i = 0; i < this.moverList.length; i++) {
      const st = this.moverList[i];
      if (!st.active || st.coupledTo) continue;
      const m = st.mover;
      const cruise = Math.abs(m.speed);
      const dirSign = Math.sign(m.speed) || 1;
      const { targetSpeed, maxStep, lateralBias, blockedByVehicle } = this.computeTargetSpeed(
        m.ctx.i,
        st.id,
        st.pose.x,
        st.pose.y,
        st.pose.z,
        st.pose.hx,
        st.pose.hz,
        st.halfL,
        st.halfW,
        st.speed,
        cruise,
        st.bike,
        st.stall,
        m,
      );
      const accel = targetSpeed < st.speed ? (targetSpeed < 0.3 ? 10.5 : 6.2) : 3.8;
      st.speed += clamp(targetSpeed - st.speed, -accel * dt, accel * dt);
      if (st.speed < 0.02 && targetSpeed < 0.05) st.speed = 0;
      st.stall = blockedByVehicle && st.speed < 0.25 ? st.stall + dt : 0;

      const maxLat = st.bike ? 1.15 : 0.9;
      const latRate = (st.bike ? 2.2 : 1.4) * dt;
      const desiredLat = clamp(lateralBias, -maxLat, maxLat);
      st.lateral += clamp(desiredLat - st.lateral, -latRate, latRate);

      const moveDist = Math.min(st.speed * dt, maxStep);
      st.s += dirSign * Math.max(0, moveDist);
      this.evalMoverPose(st, st.s, st.lateral, time, st.pose);
      st.time = time;
    }

    // Update coupled trailers to stay rigidly locked behind their tractor
    for (let i = 0; i < this.moverList.length; i++) {
      const st = this.moverList[i];
      if (!st.coupledTo) continue;
      const leader = this.states.get(st.coupledTo);
      if (!leader) continue;
      st.s = leader.s + (st.coupleOffset ?? 0);
      st.speed = leader.speed;
      st.lateral = leader.lateral;
      st.active = leader.active;
      st.time = time;
      if (!st.pose.hidden) this.evalMoverPose(st, st.s, st.lateral, time, st.pose);
    }

    // 3. Integrate active vol4 / vol5 roadMeshes
    for (let i = 0; i < this.roadMeshes.length; i++) {
      const rm = this.roadMeshes[i];
      if (!rm.active) continue;
      const { spec } = rm;
      const nominalSpeed = Math.max(1.5, rm.approxSpeed);
      const curSpeed = nominalSpeed * rm.speedFactor * Math.max(0.05, rm.pose.speedScale);
      const { targetSpeed, maxStep, blockedByVehicle } = this.computeTargetSpeed(
        spec.ctx.i,
        spec.id,
        rm.pose.x,
        rm.pose.y,
        rm.pose.z,
        rm.pose.hx,
        rm.pose.hz,
        spec.halfL,
        spec.halfW,
        curSpeed,
        nominalSpeed,
        false,
        rm.stall,
        undefined,
        spec.mesh,
      );
      const targetFactor = clamp(targetSpeed / nominalSpeed, 0, 1);
      const rate = targetFactor < rm.speedFactor ? (targetFactor < 0.05 ? 2.4 : 1.5) : 0.75;
      rm.speedFactor += clamp(targetFactor - rm.speedFactor, -rate * dt, rate * dt);
      if (rm.speedFactor < 0.01 && targetFactor < 0.02) rm.speedFactor = 0;
      rm.stall = blockedByVehicle && rm.speedFactor < 0.08 ? rm.stall + dt : 0;

      const prevX = rm.pose.x, prevZ = rm.pose.z;
      let stepParam = spec.baseRate * rm.speedFactor * dt;
      if (Number.isFinite(maxStep) && nominalSpeed > 0.1) {
        const maxParam = (maxStep / nominalSpeed) * spec.baseRate;
        stepParam = Math.min(stepParam, Math.max(0, maxParam));
      }
      rm.param = mod(rm.param + stepParam, spec.period);
      spec.apply(rm.param, rm.pose);
      const moved = Math.hypot(rm.pose.x - prevX, rm.pose.z - prevZ);
      if (rm.speedFactor * rm.pose.speedScale > 0.35 && dt > 0.001 && moved < 12) {
        const est = moved / (dt * rm.speedFactor * rm.pose.speedScale);
        if (est > 1 && est < 25) rm.approxSpeed += (est - rm.approxSpeed) * 0.15;
      }
      rm.time = time;
    }

    // 4. Refresh spatial hash with post-step poses so AtlasPedestrians sees the exact current-frame cars.
    for (const map of this.grid.values()) map.clear();
    for (const list of this.activeByWedge.values()) list.length = 0;
    for (let i = 0; i < this.moverList.length; i++) {
      const st = this.moverList[i];
      if (!st.active || st.pose.hidden) continue;
      this.insertGrid({
        wedge: st.mover.ctx.i,
        x: st.pose.x,
        y: st.pose.y,
        z: st.pose.z,
        hx: st.pose.hx,
        hz: st.pose.hz,
        halfL: st.halfL,
        halfW: st.halfW,
        height: st.height,
        speed: st.speed,
        moving: st.speed > 0.25,
        bike: st.bike,
        id: st.id,
        mover: st.mover,
      });
    }
    for (let i = 0; i < this.roadMeshes.length; i++) {
      const rm = this.roadMeshes[i];
      if (!rm.active) continue;
      this.insertGrid({
        wedge: rm.spec.ctx.i,
        x: rm.pose.x,
        y: rm.pose.y,
        z: rm.pose.z,
        hx: rm.pose.hx,
        hz: rm.pose.hz,
        halfL: rm.spec.halfL,
        halfW: rm.spec.halfW,
        height: rm.spec.height,
        speed: rm.approxSpeed * rm.speedFactor * rm.pose.speedScale,
        moving: rm.speedFactor * rm.pose.speedScale > 0.15,
        bike: false,
        id: rm.spec.id,
        mesh: rm.spec.mesh,
      });
    }
  }

  sample(m: any, time: number, out: VehiclePose): boolean {
    if (!isRoadVehicleMover(m)) return false;
    this.prepare();
    if (time !== this.lastStepTime) this.step(time);
    const st = this.states.get(m);
    if (!st) return false;
    if (st.time !== time) {
      const s = m.s0 + m.speed * time;
      this.evalMoverPose(st, s, 0, time, st.pose);
      st.time = time;
    }
    Object.assign(out, st.pose);
    return true;
  }

  /** Helper for unit tests and telemetry: inspect all active vehicles in a wedge. */
  activeInWedge(wedge: number): readonly VehicleObstacle[] {
    return this.activeByWedge.get(wedge) ?? [];
  }
}
