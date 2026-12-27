import type { GroundIndex } from './ground-index';
import * as T from 'three';
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js';
import { villageLayouts } from '../world/linqi/regional-layouts.js';
import { UmbrellaLogic } from '../slime/umbrella';
import type { Vec } from '../slime/types';
import {
  clusters,
  atlas,
  planets,
  planetById,
  getPlanet,
  chartPlacement,
  MILKY_WAY_TILT_Z,
  type PlanetPreset,
} from './catalog';

export { clusters, atlas, planets, planetById, getPlanet, chartPlacement, MILKY_WAY_TILT_Z };
export type { PlanetPreset };

export interface PlanetVisitState {
  version: number;
  visits: number;
  direction: Vec;
  dock: Vec;
}
export interface TravelSave {
  launched: boolean;
  last: string | null;
  visits: Record<string, PlanetVisitState>;
}
export function travelSave(raw?: any): TravelSave {
  const out: TravelSave = { launched: raw?.launched === true, last: null, visits: {} };
  for (const p of planets) {
    const s = raw?.visits?.[p.id];
    if (!s || !Number.isSafeInteger(s.visits) || s.visits < 1) continue;
    const d = s.direction,
      ok =
        s.version === p.version &&
        Array.isArray(d) &&
        d.length === 3 &&
        d.every(Number.isFinite) &&
        Math.abs(Math.hypot(...d) - 1) < 0.001;
    out.visits[p.id] = {
      version: p.version,
      visits: s.visits,
      direction: ok ? ([...d] as Vec) : [0, 1, 0],
      dock: [0, 1, 0],
    };
    if (raw.last === p.id) out.last = p.id;
  }
  return out;
}
export const V = T.Vector3,
  Y = new V(0, 1, 0),
  X = new V(1, 0, 0),
  Z = new V(0, 0, 1);
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export function random(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
export const align = (n: any) => new T.Quaternion().setFromUnitVectors(Y, n);
export interface Feature {
  id: string;
  kind: string;
  n: any;
  size: number;
  block: number;
  yaw?: number;
  level?: number;
}

interface CraterDef {
  n: T.Vector3;
  rad: number; // angular radius in radians
  depth: number;
  rim: number;
}

function softStep(h: number, step: number, sharpness = 5.5) {
  const s = h / step;
  const f = Math.floor(s);
  const t = s - f;
  return (f + 0.5 + 0.5 * Math.tanh((t - 0.5) * sharpness) / Math.tanh(0.5 * sharpness)) * step;
}

export class PlanetSurface {
  r: number;
  noise: any;
  foundations: Feature[] = [];
  features: Feature[] = [];
  trees: Feature[] = [];
  private craters: CraterDef[] = [];

  constructor(readonly p: PlanetPreset) {
    this.r = p.radius;
    const field = new ImprovedNoise();
    this.noise = {
      noise3d: (x: number, y: number, z: number) =>
        1.53 * field.noise(x + p.seed * 0.71, y + p.seed * 0.19, z + p.seed * 0.37),
    };

    // Precompute deterministic impact craters for cratered worlds (Mercury, Pluto, Io, Saturn, Salt)
    if (p.terrain.archetype === 'crater' || p.hydrology === 'crater-oases') {
      const crng = random(p.seed + 303);
      for (let i = 0; i < 12; i++) {
        const cn = this.randomDir(crng);
        // Keep the landing site around Y clear
        if (cn.distanceTo(Y) * this.r < 22) continue;
        this.craters.push({
          n: cn,
          rad: 0.22 + crng() * 0.26,
          depth: 2.2 + crng() * 2.4,
          rim: 1.1 + crng() * 1.4,
        });
      }
    }

    const mark = (kind: string, x: number, z: number, size: number, block: number, yaw?: number) =>
      this.features.push({ id: kind + '_' + this.features.length, kind, n: this.at(x, z), size, block, yaw });
    mark('rocket', 0, 0, 6.2, 1.5);

    const studio = (id: string, x: number, z: number, width: number, radius = 0) =>
      mark('studio/' + id, x, z, width, radius);

    // Place planet-specific landmarks from catalog
    for (const lm of p.landmarks) {
      mark(lm.kind, lm.x, lm.z, lm.size, lm.block, lm.yaw);
    }

    // Preserve Sun's signature sunflower field near the dock
    if (p.id === 'sun') {
      for (let i = 0; i < 26; i++)
        studio('sunflower', -3.5 - (i % 4) * 0.68, -4 - Math.floor(i / 4) * 0.78, 0.53 + (i % 5) * 0.07);
    }

    // Ground-cover accent plants on lush worlds
    if (p.flora.grassDensity >= 0.75 && p.terrain.frost < 0.2) {
      for (const [id, x, z, w] of [
        ['hydrangea', -4, 1, 1.3],
        ['fern', 4, -4, 1.1],
        ['berry', -6, -7, 1],
        ['lavender', -3, 2, 0.8],
        ['mushroom', -5, -2, 0.5],
      ] as const)
        studio(id, x, z, w);
    }

    // Riverbank rocks along the main stream / shore
    for (let i = 0; i < 14; i++) studio('rock', 7.4 + 1.4 * Math.sin(i * 0.8), i * 1.65 - 16, 0.52 + (i % 4) * 0.22);

    this.foundations = this.features.filter((f) => f.block >= 1.5);

    // Lake / oasis shoreline props customized per planet
    const shorePool = p.shoreProps.length ? p.shoreProps : ['rock'];
    for (let i = 0; i < 22; i++) {
      const x = 11 + Math.sin(i * 2.39) * 7.15,
        z = -18 + Math.cos(i * 2.39) * 7.6;
      const pick = shorePool[i % shorePool.length];
      studio(pick, x, z, 0.55 + (i % 4) * 0.16);
    }

    // Spread themed hamlets over the far hemisphere using each planet's architectural palette
    const sites = random(p.seed + 892),
      centers: any[] = [];
    const widths: Record<string, number> = {
      'farm-barn': 5.6,
      'stone-cottage': 5,
      'forest-lodge': 6,
      alpine: 5,
      cedar: 5,
      tudor: 5.1,
      'alpine-lodge': 6.4,
      'tree-cabin': 6.4,
      'build-huizhou': 5.8,
      'build-teahall': 6.0,
      'build-red-pagoda': 5.6,
      'build-moon-gate': 5.4,
      'pack-pavilion': 5.2,
      'water-stilt': 5.4,
      'build-villa': 6.0,
      'build-chapel': 5.8,
      'build-guildhall': 5.6,
      'build-thatch': 5.4,
      'build-lighthouse': 4.8,
      'pack-windmill': 5.4,
      'pack-greenhouse': 5.4,
      'pasture-shelter': 4.8,
      tower: 4.4,
      'pack-basalt': 4.8,
      'nature-mesa': 6.8,
      well: 1.6,
      bench: 1.7,
      crate: 0.75,
      signpost: 1,
      'log-pile': 1.6,
      lavender: 0.75,
      foxglove: 0.72,
      berry: 1.2,
      rock: 1,
      fern: 1,
      bluebell: 0.62,
      sheep: 1.35,
      hen: 0.54,
      goat: 1.3,
    };
    const isColdOrBarren = p.terrain.frost > 0.5 || p.flora.grassDensity < 0.35;
    const bPool = p.hamletBuildings.length ? p.hamletBuildings : ['stone-cottage'];

    for (let attempt = 0; attempt < 240 && centers.length < p.hamletCount; attempt++) {
      const center = this.randomDir(sites);
      if (
        center.distanceTo(Y) * this.r < 36 ||
        centers.some((n) => n.distanceTo(center) * this.r < 44) ||
        this.height(center) < 1.8
      )
        continue;
      const layout = p.id === 'jade' || p.cluster === 1 ? villageLayouts.mill : villageLayouts.pasture,
        frame = align(center);
      const lot: Feature[] = [];
      let houseIdx = 0;
      for (const [type, x, z, scale, yaw] of layout.objects) {
        let id = String(type).replace('nature-', '');
        const isBuilding = ['build-thatch', 'farm-barn', 'build-guildhall', 'stone-cottage', 'forest-lodge'].includes(id);
        if (isBuilding) {
          if (p.id === 'sun' || p.id === 'jade' || p.id === 'ice') {
            if (id === 'build-thatch') id = p.id === 'ice' ? 'cedar' : 'stone-cottage';
            if (id === 'farm-barn' && p.id === 'ice') id = 'alpine';
            if (id === 'build-guildhall') id = 'forest-lodge';
          } else {
            id = bPool[houseIdx++ % bPool.length];
          }
        }
        const width = (widths[id] ?? 0) * Number(scale);
        if (!width || (isColdOrBarren && width < 1.2)) continue;
        const n = this.at(Number(x), Number(z)).applyQuaternion(frame),
          h = this.height(n);
        if (h < 1.15) continue;
        const tangent = X.clone().applyQuaternion(frame).applyQuaternion(align(n).invert());
        lot.push({
          id: 'hamlet-' + centers.length + '-' + lot.length,
          kind: 'studio/' + id,
          n,
          size: width,
          block: width > 3 ? width * 0.45 : 0,
          level: h - 0.22,
          yaw: Number(yaw) - Math.atan2(tangent.z, tangent.x),
        });
      }
      if (!lot.some((f) => f.block)) continue;
      centers.push(center);
      this.features.push(...lot);
      this.foundations.push(...lot.filter((f) => f.block));
    }

    // Hand-placed canopy silhouettes frame the landing view and leave a clear field to the west.
    for (const [x, z, size] of [
      [-6, -3, 9],
      [5, -8, 7],
      [-13, -6, 11],
      [4, -17, 8],
      [-10, 12, 9],
    ]) {
      const n = this.at(x, z);
      if (
        this.height(n) > 0.85 &&
        !this.features.some((f) => f.block > 0 && f.n.distanceTo(n) * this.r < f.block + 1.65)
      )
        this.trees.push({ id: p.id + '-grove-' + x, kind: 'tree', n, size: size * (p.flora.treeSize / 8.5), block: size * 0.052 });
    }

    const rng = random(p.seed),
      count = Math.min(2600, Math.round(this.r * this.r * p.flora.treeDensity));
    const bins = new Map<string, Feature[]>();
    for (let i = 0; i < count; i++) {
      const n = this.randomDir(rng),
        h = this.height(n),
        size = p.flora.treeSize * (0.48 + rng() * 0.94);
      // On oasis desert/mars worlds, cluster palms/flora tightly near waterways and low banks!
      if (p.terrain.oasisGrassOnly && h > 2.6 && rng() > 0.14) continue;
      if (
        h < 0.75 ||
        this.clear(n) ||
        this.arable(n) ||
        this.trees.slice(0, 5).some((t) => t.n.distanceTo(n) * this.r < 4) ||
        this.features.some((f) => n.distanceTo(f.n) * this.r < Math.max(f.block ? 4 : 1, f.size * 0.6))
      )
        continue;
      const [x, y, z] = n
        .clone()
        .multiplyScalar(this.r / 9)
        .toArray()
        .map(Math.floor);
      let near = false;
      for (let a = x - 1; a <= x + 1; a++)
        for (let b = y - 1; b <= y + 1; b++)
          for (let c = z - 1; c <= z + 1; c++)
            if (bins.get([a, b, c].join())?.some((t) => n.distanceTo(t.n) * this.r < (size + t.size) * 0.26))
              near = true;
      if (near) continue;
      const tree = { id: p.id + '-tree-' + i, kind: 'tree', n, size, block: size * 0.052 };
      const key = [x, y, z].join();
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key)!.push(tree);
      this.trees.push(tree);
    }
  }
  randomDir(rng: () => number) {
    const y = rng() * 2 - 1,
      a = rng() * Math.PI * 2,
      s = Math.sqrt(1 - y * y);
    return new V(s * Math.cos(a), y, s * Math.sin(a));
  }
  at(x: number, z: number) {
    return new V(x, this.r, z).normalize();
  }
  clear(n: any) {
    return n.y > 0 && Math.abs(n.x * this.r + 2) < 8 && Math.abs(n.z * this.r) < 10;
  }
  arable(n: any) {
    return n.y > 0 && Math.hypot(n.x * this.r + 7, n.z * this.r - 4) < 3.8 && this.height(n) > 1;
  }
  point(n: any, alt = this.height(n)) {
    return n.clone().multiplyScalar(this.r + alt);
  }

  // Continuous 3D fields have no longitude seam. Supports 10 terrain reliefs × 8 hydrological shapes.
  grade?: (n:any,raw:number)=>number;
  height(n:any){const raw=this.naturalHeight(n);return this.grade?.(n,raw)??raw}
  naturalHeight(n: any) {
    const r = this.r,
      x = n.x * r,
      y = n.y * r,
      z = n.z * r;
    const arch = this.p.terrain.archetype;
    const hydro = this.p.hydrology;
    const a = this.noise.noise3d(n.x * 1.65, n.y * 1.65, n.z * 1.65),
      b = this.noise.noise3d(n.x * 4.7 + 7, n.y * 4.7, n.z * 4.7);
    const fine =
      this.noise.noise3d(x * 0.12, y * 0.12, z * 0.12) * 0.38 +
      this.noise.noise3d(x * 0.34, y * 0.34, z * 0.34) * 0.095;
    const ridge = 1 - Math.abs(b),
      wave = 0.72 * a + 0.32 * b;

    // 1. Base global relief by terrain archetype (preserving exact formulas for sun/jade/ice)
    let h: number;
    if (arch === 'sun-hills') {
      h = 1.1 + 4.9 * n.y + 3.6 * wave + fine;
    } else if (arch === 'jade-valley') {
      h = 1.7 + 8.6 * wave + ridge * 1.3 + fine;
    } else if (arch === 'ice-alpine') {
      h = 1.55 + 10 * wave + fine + Math.max(0, a + 0.18) ** 2 * (9 + 15 * ridge);
    } else if (arch === 'mesa') {
      const raw = 2.4 + 6.8 * wave + fine * 0.65;
      h = raw > 1.2 ? 1.2 + softStep(raw - 1.2, 2.2, 6.2) : raw;
    } else if (arch === 'karst') {
      const spire = Math.pow(Math.max(0, 0.55 * a + 0.55 * ridge - 0.12), 2.15) * 11.5;
      h = 0.8 + 3.2 * wave + spire + fine;
    } else if (arch === 'atoll') {
      // Lower sea bias creates bright island archipelagos & wide shallow turquoise lagoons
      const ringAtoll = Math.exp(-Math.pow((Math.abs(n.y) - 0.42) / 0.22, 2)) * 2.1;
      h = -0.75 + 5.8 * wave + ringAtoll + fine * 0.85;
    } else if (arch === 'fjord') {
      const peak = Math.pow(Math.max(0, a + 0.15), 1.9) * (6.5 + 9.5 * ridge);
      h = 0.6 + 6.4 * wave + peak + fine;
    } else if (arch === 'crater') {
      h = 1.65 + 3.6 * wave + fine * 0.8;
      for (const cr of this.craters) {
        const ang = Math.acos(clamp(n.dot(cr.n), -1, 1));
        if (ang < cr.rad * 1.45) {
          const t = ang / cr.rad;
          if (t < 1.0) {
            h -= cr.depth * (1 - t * t);
          }
          // Raised crater rim collar
          h += cr.rim * Math.exp(-Math.pow((t - 1.04) / 0.24, 2));
        }
      }
    } else if (arch === 'dunes') {
      const duneWave = Math.abs(Math.sin(n.x * 11 + n.z * 7 + a * 2.2)) * 2.4;
      h = 1.55 + 4.2 * wave + duneWave + fine * 0.6;
    } else if (arch === 'terrace') {
      const raw = 1.5 + 5.6 * wave + fine * 0.55;
      h = raw > 0.6 ? 0.6 + softStep(raw - 0.6, 1.35, 5.0) : raw;
    } else if (arch === 'banded') {
      // Gas-giant latitudinal cloud-ridge bands + subtle swirling vortex basin
      const bands = Math.sin(n.y * 16.0 + a * 1.35) * 1.65 + Math.cos(n.y * 30.0 - b * 0.9) * 0.65;
      h = 1.4 + 4.4 * wave + bands + fine * 0.7;
    } else {
      // 'rolling'
      h = 1.55 + 5.4 * wave + ridge * 0.75 + fine;
    }

    // 2. Global hydrological carving across the whole sphere (distinct per hydrology archetype!)
    if (hydro === 'canyon-river') {
      // Great equatorial-to-polar winding canyon river (Nile, Mars Valles, Venus Lava River, Tuscany)
      const gorge = Math.abs(n.x * r - 11 - 5.2 * Math.sin(n.z * r * 0.085 + n.y * 2.2));
      const cut = gorge - 2.9 + fine * 0.65;
      if (cut < 3.4) {
        const depth = Math.max(-3.8, cut * 0.72 - 0.35);
        h = Math.min(h, depth);
      }
    } else if (hydro === 'canal-ring') {
      // Ring canal surrounding the northern landing town + orthogonal cross-canals
      const eqBand = Math.abs(n.y * r - r * 0.42) - 2.3 + fine * 0.5;
      const cross = Math.min(Math.abs(x - 11) - 2.2, Math.abs(z + 18) - 2.2);
      const canal = Math.min(eqBand, cross);
      if (canal < 2.2) h = Math.min(h, Math.max(-2.6, canal * 0.68));
    } else if (hydro === 'fjord-glacier') {
      // Deep narrow fjord arms radiating from the sea toward the highlands
      const armA = Math.abs(n.x * r - 11 + 3.8 * Math.sin(n.z * r * 0.12)) - 2.5;
      const armB = Math.abs(n.z * r + 18 - 4.2 * Math.cos(n.x * r * 0.1)) - 2.6;
      const fjord = Math.min(armA, armB) + fine * 0.6;
      if (fjord < 3.0) h = Math.min(h, Math.max(-4.2, fjord * 0.78));
    } else if (hydro === 'lotus-marsh') {
      // Braided meandering wetland channels & lily lagoons
      const meanderA = Math.abs(Math.sin(n.x * 5.2 + a * 1.4) * Math.cos(n.z * 4.8 + b * 1.1));
      if (meanderA < 0.24 && h < 2.6) {
        h -= (0.24 - meanderA) * 7.8;
      }
    }

    // 3. Northern landing meadow + guaranteed swimmable basin at (11, -18) shaped by hydrology
    if (y > 0) {
      const d = Math.hypot(x, z),
        landing = 1 - ease((d - 16) / Math.min(23, r * 0.43));
      const meadow =
        1.58 +
        0.13 * Math.sin(z * 0.3) +
        ease((d - 5) / 10) * (0.47 * Math.sin(x * 0.34) + 0.33 * Math.cos(z * 0.41) + fine);
      h += landing * (meadow - h);

      const u = x / Math.max(0.23, n.y),
        v = z / Math.max(0.23, n.y);
      let shore: number;
      if (hydro === 'canal-ring') {
        const ringCanal = Math.abs(Math.hypot(u + 1, v - 1) - 19.5) - 2.4;
        const link = Math.abs(u - 11 - 1.2 * Math.sin(v * 0.16)) + 0.3 * Math.max(0, Math.abs(v) - 22) - 2.2;
        const harbor = Math.hypot((u - 11) * 0.85, (v + 18) * 0.78, 1.5) - Math.hypot(6.7, 1.5);
        shore = Math.min(ringCanal, link, harbor) + fine * 0.65;
      } else if (hydro === 'terraced-pools') {
        const pool1 = Math.hypot((u - 11) * 0.85, (v + 18) * 0.78, 1.5) - Math.hypot(6.7, 1.5);
        const pool2 = Math.hypot(u - 14, v + 5, 1.2) - Math.hypot(4.2, 1.2);
        const pool3 = Math.hypot(u - 10, v - 8, 1.2) - Math.hypot(3.8, 1.2);
        const spill = Math.abs(u - 12 - 2.2 * Math.sin(v * 0.24)) + 0.32 * Math.max(0, Math.abs(v) - 21) - 1.8;
        shore = Math.min(pool1, pool2, pool3, spill) + fine * 0.6;
      } else if (hydro === 'crater-oases') {
        const oasis1 = Math.hypot((u - 11) * 0.82, (v + 18) * 0.82, 1.4) - Math.hypot(7.2, 1.4);
        const oasis2 = Math.hypot(u + 14, v + 14, 1.2) - Math.hypot(5.0, 1.2);
        shore = Math.min(oasis1, oasis2) + fine * 0.55;
      } else if (hydro === 'archipelago') {
        const bay = Math.hypot((u - 11) * 0.72, (v + 18) * 0.72, 1.6) - Math.hypot(8.4, 1.6);
        const cove = Math.abs(u - 13 - 3.2 * Math.sin(v * 0.15)) - 3.0;
        shore = Math.min(bay, cove) + fine * 0.75;
      } else if (hydro === 'lotus-marsh') {
        const streamA = Math.abs(u - 11 - 3.2 * Math.sin(v * 0.22)) - 2.2;
        const streamB = Math.abs(u - 16 + 2.4 * Math.cos(v * 0.26)) - 1.7;
        const lake = Math.hypot((u - 11) * 0.82, (v + 18) * 0.76, 1.5) - Math.hypot(7.1, 1.5);
        shore = Math.min(streamA, streamB, lake) + fine * 0.7;
      } else {
        // Classic 'creek-lake', 'canyon-river', 'fjord-glacier'
        const stream = Math.abs(u - 11 - 2 * Math.sin(v * 0.19)) + 0.35 * Math.max(0, Math.abs(v) - 22);
        const lake = Math.hypot((u - 11) * 0.85, (v + 18) * 0.78, 1.5) + 6.7 - Math.hypot(6.7, 1.5);
        shore = Math.min(stream - 2.1, lake - 6.7) + fine * 0.78;
      }

      const valley = Math.min(h, Math.max(-3.6, shore * 0.52) + 0.2 + 0.11 * Math.sin(z * 0.76 + x * 0.48));
      h += (valley - h) * ease(y / (r * 0.27));
    }

    // Level only the occupied footprint, with a blended apron and a dry entrance.
    for (const f of this.foundations) {
      const d = n.distanceToSquared(f.n) * r * r,
        edge = f.block + 2.3;
      if (d < edge * edge) h += ((f.level ?? 1.62) - h) * (1 - ease((Math.sqrt(d) - f.block) / 2.3));
    }

    // A rounded turf lip, exposed clay and a gentle beach share one continuous surface.
    h = Math.max(-5, h) + 0.22 * ease((h - 0.62) / 0.48);

    // Approach the last plank from either bank with one small step on Jade's river bridge.
    if (this.p.id === 'jade' && y > 0 && Math.abs(z) < 3 && x > 2 && x < 22) {
      const b = this.at(12, 0),
        radial = (r + 1.905) / n.dot(b);
      const along = Math.abs((n.x * b.y - n.y * b.x) * radial);
      const weight =
        (1 - ease((Math.abs(along - 6.62) - 0.32) / 1.45)) * (1 - ease((Math.abs(n.z * radial) - 1.35) / 1.25));
      h += (radial - r - 0.12 - h) * weight;
    }
    return h;
  }

  // Intersect the radial ray with the actual plank tops in the bridge's tangent frame.
  private bridgeAxis?: T.Vector3;
  bridgeHeight(n: any) {
    if (this.p.id !== 'jade') return -Infinity;
    const b = (this.bridgeAxis ??= this.at(12, 0)),
      d = n.dot(b);
    if (d <= 0) return -Infinity;
    const radius = (this.r + 1.905) / d;
    if (Math.abs(n.z * radius) > 1.275 || Math.abs((n.x * b.y - n.y * b.x) * radius) > 6.62) return -Infinity;
    return radius - this.r;
  }
  meshGround?: GroundIndex;
  landHeight(n: T.Vector3) {
    return this.meshGround?.height(n) ?? this.height(n);
  }
  extraFloor?: (n: any) => number;
  // Valid only immediately after floor(). A negative id requires testing
  // platform edges separately even if the underlying terrain is planar.
  lastSupportFace = -1;
  rooms?: (n:T.Vector3,alt:number,supportOnly?:boolean)=>{floor:number;blocked:boolean;ceiling:number};
  floor(n: any,alt?:number) {
    const land = this.landHeight(n),
      top = Math.max(this.bridgeHeight(n), this.extraFloor?.(n) ?? -Infinity,alt===undefined?-Infinity:this.rooms?.(n,alt,true).floor??-Infinity);
    this.lastSupportFace = land > top ? (this.meshGround?.triangle ?? -1) : -1;
    return Math.max(land, top);
  }
  extraBlock?: (n: any) => boolean;
  blocked(n: any) {
    return !!this.extraBlock?.(n) || this.naturalObstacle(n);
  }
  naturalObstacle(n: any) {
    return (
      this.features.some((f) => f.block && n.distanceToSquared(f.n) * this.r ** 2 < (f.block + 0.34) ** 2) ||
      this.trees.some((f) => n.distanceToSquared(f.n) * this.r ** 2 < (f.block + 0.34) ** 2)
    );
  }
}

// Transport the tangent frame by the same rotation as the foot. No pole-dependent yaw.
export class Walker {
  q = new T.Quaternion();
  n = Y.clone();
  alt = 0;
  vy = 0;
  combatHang = 0;
  combatDive = false;
  onCombatJump?:()=>boolean;
  wet = false;
  floatDepth = 0.155;
  private diveHeld = false;
  private diving = false;
  private readonly downhill = new V();
  private readonly inverse = new T.Quaternion();
  grounded = true;
  spread = 0;
  speed = 0;
  heading = 0;
  impact = 0;
  jumps = 0;
  pressed = false;
  private umbrellaCloseOnTap = false;
  clock = 0;
  onDashStart?:()=>void;
  dashTime = 0;
  cooldown = 0;
  umbrella = new UmbrellaLogic();
  dash() {
    if (!this.cooldown) {
      this.dashTime = 0.18;
      this.onDashStart?.();
      this.cooldown = 0.5;
    }
  }
  constructor(readonly ground: PlanetSurface) {
    this.reset();
  }
  reset(n = this.ground.at(0, 4)) {
    if (this.ground.blocked(n)) n = this.ground.at(0, 4);
    this.q.copy(align(n));
    this.n.copy(n);
    const floor = this.ground.floor(n);
    this.floatDepth = 0.155;
    this.alt = Math.max(-this.floatDepth, floor);
    this.wet = floor < -this.floatDepth;
    this.diving = this.diveHeld = false;
    this.speed = this.spread = this.impact = 0;
    this.vy = 0;
    this.grounded = !this.wet;
    this.jumps = 0;
    this.pressed = false;
    this.umbrellaCloseOnTap = false;
    this.dashTime = 0;
    this.umbrella.cancel(true);
  }
  advance(dx: number, dz: number, collide = true) {
    const d = Math.hypot(dx, dz);
    if (!d) return;
    if (collide && d > 0.14) {
      const steps = Math.ceil(d / 0.14);
      for (let i = 0; i < steps; i++) this.advance(dx / steps, dz / steps, true);
      return;
    }
    const tangent = new V(dx, 0, dz).normalize().applyQuaternion(this.q);
    const rot = new T.Quaternion().setFromAxisAngle(this.n.clone().cross(tangent).normalize(), d / this.ground.r);
    const next = this.n.clone().applyQuaternion(rot).normalize();
    const here = Math.max(this.alt, this.ground.floor(this.n,this.alt));
    const blocked = (n: T.Vector3) => {
      if (this.ground.rooms?.(n,this.alt).blocked || this.ground.blocked(n) || (this.ground.extraFloor?.(n) ?? -Infinity) > this.alt + 0.32) return true;
      // Limit rise per metre even at low frame rates. A jumping foot can clear a lip.
      const rise = this.ground.landHeight(n) - here;
      return rise > Math.max(0.035, 1.55 * n.distanceTo(this.n) * this.ground.r);
    };
    if (collide && blocked(next)) {
      // Slide around trunks instead of trapping diagonal input against a round obstacle.
      for (const sign of [1, -1]) {
        const slide = tangent.clone().applyAxisAngle(this.n, sign * 0.86),
          q = new T.Quaternion().setFromAxisAngle(this.n.clone().cross(slide).normalize(), (d * 0.58) / this.ground.r);
        const side = this.n.clone().applyQuaternion(q).normalize();
        if (!blocked(side)) {
          this.q.premultiply(q).normalize();
          this.n.copy(side);
          break;
        }
      }
      return;
    }
    this.q.premultiply(rot).normalize();
    this.n.copy(next);
  }
  step(dt: number, x: number, z: number, run: boolean, jump: boolean, dive: boolean, spread: boolean, allowUpdraft = false) {
    this.clock += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.dashTime = Math.max(0, this.dashTime - dt);
    if (this.dashTime && !x && !z) {
      x = Math.sin(this.heading);
      z = Math.cos(this.heading);
    }
    const g = this.ground,
      mag = Math.hypot(x, z);
    this.spread += (+spread - this.spread) * Math.min(1, dt * 7);
    this.speed =
      Math.min(1, mag) * (this.dashTime ? 17.5 : run ? 6.4 : 3.3) * (1 - this.spread * 0.55) * (this.wet ? 0.79 : 1);
    if (mag) {
      this.heading = Math.atan2(x, z);
      this.advance((x / mag) * this.speed * dt, (z / mag) * this.speed * dt);
    }
    // A radial height field also hits nearly vertical canyon walls. Let the
    // foot slip downhill there instead of treating the wall as a resting pad.
    // Bridges, floors, ordinary hills and swimming retain their normal controls.
    if (this.grounded && !this.wet && g.meshGround) {
      const normal = this.downhill;
      const land = g.meshGround.height(this.n, normal);
      const up = normal.dot(this.n);
      if (land !== undefined && up < 0.52 && Math.abs(g.floor(this.n) - land) < 0.001 && this.alt <= land + 0.04) {
        normal.applyQuaternion(this.inverse.copy(this.q).invert());
        const slip = Math.max(0.42, 4.8 * up) * dt;
        this.advance(normal.x * slip, normal.z * slip);
      }
    }
    const floor = g.floor(this.n,this.alt);
    const wasWet = this.wet;
    const canSwim = floor < -this.floatDepth + (wasWet ? 0.025 : -0.015);
    this.wet = canSwim && (wasWet ? this.alt < 0.12 : this.alt + Math.min(0, this.vy) * dt < 0.04);
    // A held land flatten must be released before it can start a dive.
    if (!dive || !this.wet || jump) this.diving = false;
    else if (!this.diveHeld) this.diving = true;
    this.diveHeld = dive;
    if (this.wet) {
      this.umbrellaCloseOnTap = false;
      if (!wasWet) this.vy = Math.max(-1.6, this.vy);
      const error = -this.floatDepth - this.alt;
      const desired = this.diving ? -2.7 : clamp(error * (jump ? 12 : 6), -1.6, jump ? 3.4 : 2.6);
      this.vy += (desired - this.vy) * (1 - Math.exp(-18 * dt));
    } else if (jump && !this.pressed) {
      if (allowUpdraft && this.umbrella.open && !this.grounded) {
        this.umbrellaCloseOnTap = true;
      } else {
        this.umbrellaCloseOnTap = false;
        if (this.grounded || this.jumps < 2) {
          this.vy = this.onCombatJump?.()?6.65:5.8;
          this.grounded = false;
          this.jumps++;
        } else this.umbrella.toggle(false, false, false, this.jumps);
      }
    } else if (!jump && this.pressed) {
      if (this.umbrellaCloseOnTap && !this.umbrella.holdTriggered && this.umbrella.open) {
        this.umbrella.cancel();
      }
      this.umbrellaCloseOnTap = false;
    }
    this.pressed = jump;
    this.umbrella.step(dt, this.clock, this.vy, this.grounded, false, this.wet, allowUpdraft && !this.wet && jump);
    const flightTime=this.wet?dt:Math.max(0,dt-this.combatHang);
    this.combatHang=0;
    if (!this.wet) {
      if (this.umbrella.lifting) {
        this.vy = this.umbrella.applyUpdraftVelocity(this.vy, flightTime, g.p.gravity);
      } else {
        this.vy -= 16 * g.p.gravity * flightTime;
        if (this.umbrella.updraft) this.vy = this.umbrella.applyUpdraftVelocity(this.vy, flightTime, g.p.gravity);
      }
    }
    if(this.combatDive&&!this.wet&&!this.grounded)this.vy=Math.min(this.vy,-11*Math.sqrt(g.p.gravity));
    this.vy = this.umbrella.limitFallVelocity(this.vy, this.clock);
    const ceiling=Math.min(g.rooms?.(this.n,this.alt).ceiling??Infinity, 32);
    this.alt += this.vy * flightTime;
    if(this.vy>0&&this.alt+.59>ceiling){this.alt=ceiling-.59;this.vy=0}
    const followSlope =
      this.grounded && !this.wet && this.vy <= 0 && this.alt - floor < Math.min(0.22, 0.025 + this.speed * dt);
    this.grounded = this.alt <= floor + 0.015 || followSlope;
    this.impact *= Math.exp(-8 * dt);
    if (this.grounded || this.wet) this.jumps = 0;
    if (this.grounded) {
      if (this.vy < -3) this.impact = 1;
      this.alt = floor;
      this.vy = 0;
    }
  }
}

/** Pitch bounds (radians) for walking vs zoomed-out planet map orbit: smoothly opens full south-to-north globe orbit. */
export function planetPitchBounds(zoom: number, radius: number): [number, number] {
  const k = ease((zoom / Math.max(1, radius) - 0.45) / 1.7);
  const orbit = ease((k - 0.12) / 0.58);
  return [-0.28 - 1.14 * orbit, 1.35 + 0.07 * orbit];
}
