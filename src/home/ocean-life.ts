import { PelagicPool } from './pelagic';
import {prepareStream} from './render/stream-warmup';
import type {MarineModels} from './marine-models';
import * as THREE from 'three';
import {SEA_LEVEL} from './layout';
import type {ExpandedTile} from '../life/state';
import {coastalSeabedHeightAt, collectTerritoryRects, territoryBoxSDF} from '../world/island-coast';
import {spawnSimPondActor, type SimPondActorHandle, type SimPondSpeciesId} from './simpond-assets';

export type MarineZoneId = 'shallow' | 'twilight' | 'abyss';
export type MarineSpeciesId =
  | 'clownfish'
  | 'blue-tang'
  | 'sea-turtle'
  | 'moon-jelly'
  | 'manta-ray'
  | 'reef-squid'
  | 'lantern-fish'
  | 'abyss-jelly'
  | 'oarfish';

export interface MarineSpeciesDef {
  id: MarineSpeciesId;
  name: string;
  zone: MarineZoneId;
  minDepth: number;
  maxDepth: number;
  speed: number;
  scale: [number, number];
  glow?: boolean;
}

export const MARINE_ZONES: Record<MarineZoneId, {label: string; minDepth: number; maxDepth: number}> = {
  shallow: {label: '阳光浅海', minDepth: 0.4, maxDepth: 3.6},
  twilight: {label: '珊瑚中层', minDepth: 3.6, maxDepth: 8.0},
  abyss: {label: '幽蓝深海', minDepth: 8.0, maxDepth: 16.0},
};

export const MARINE_SPECIES: MarineSpeciesDef[] = [
  {id: 'clownfish', name: '珊瑚小丑鱼', zone: 'shallow', minDepth: 0.5, maxDepth: 4.0, speed: 1.55, scale: [0.55, 0.85]},
  {id: 'blue-tang', name: '碧波蓝倒吊', zone: 'shallow', minDepth: 0.6, maxDepth: 4.5, speed: 1.75, scale: [0.65, 0.95]},
  {id: 'sea-turtle', name: '悠游绿海龟', zone: 'shallow', minDepth: 1.0, maxDepth: 6.2, speed: 1.15, scale: [0.95, 1.35]},
  {id: 'moon-jelly', name: '荧光海月水母', zone: 'twilight', minDepth: 2.6, maxDepth: 9.2, speed: 0.55, scale: [0.85, 1.25], glow: true},
  {id: 'manta-ray', name: '云翼蝠鲼', zone: 'twilight', minDepth: 3.2, maxDepth: 10.5, speed: 1.35, scale: [1.15, 1.65]},
  {id: 'reef-squid', name: '流光海鱿', zone: 'twilight', minDepth: 4.0, maxDepth: 11.5, speed: 1.45, scale: [0.85, 1.15], glow: true},
  {id: 'lantern-fish', name: '深海灯笼鱼', zone: 'abyss', minDepth: 6.5, maxDepth: 16.0, speed: 1.05, scale: [0.95, 1.35], glow: true},
  {id: 'abyss-jelly', name: '幽蓝巨水母', zone: 'abyss', minDepth: 7.2, maxDepth: 16.0, speed: 0.45, scale: [1.25, 1.80], glow: true},
  {id: 'oarfish', name: '银带深海鱼', zone: 'abyss', minDepth: 8.0, maxDepth: 16.0, speed: 1.25, scale: [1.15, 1.55], glow: true},
];

/** Classifies underwater depth (metres below SEA_LEVEL) into an ecological stratum. */
export function marineZoneForDepth(depth: number): {id: MarineZoneId; label: string; candidates: MarineSpeciesDef[]} {
  const d = Math.max(0, depth);
  const id: MarineZoneId = d < 3.6 ? 'shallow' : d < 8.0 ? 'twilight' : 'abyss';
  const candidates = MARINE_SPECIES.filter(s => d >= s.minDepth - 0.6 && d <= s.maxDepth + 1.0);
  return {
    id,
    label: MARINE_ZONES[id].label,
    candidates: candidates.length ? candidates : MARINE_SPECIES.filter(s => s.zone === id),
  };
}

/** Picks a species weighted toward the slime's exact current depth below the water surface. */
export function pickSpeciesForDepth(depth: number, rand: () => number): MarineSpeciesDef {
  const {candidates} = marineZoneForDepth(depth);
  let total = 0;
  const weights = candidates.map(s => {
    const mid = (s.minDepth + s.maxDepth) * 0.5;
    const half = Math.max(1, (s.maxDepth - s.minDepth) * 0.5);
    const closeness = Math.max(0.15, 1 - Math.abs(depth - mid) / (half * 1.4));
    total += closeness;
    return closeness;
  });
  let r = rand() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

interface MarineActor {
  species: MarineSpeciesDef;
  group: THREE.Group;
  pose?: (time: number) => void;
  simpond?: SimPondActorHandle;
  sourceFish?: ReturnType<MarineModels['fish']>;
  fleeBoost?: number;
  centerX: number;
  centerZ: number;
  baseY: number;
  radius: number;
  phase: number;
  dir: number;
  scale: number;
  procedural: boolean;
}

const MARINE_FISH_GLB: Partial<Record<MarineSpeciesId, readonly SimPondSpeciesId[]>> = {
  'clownfish': ['madai', 'kasago', 'aji'],
  'blue-tang': ['kurodai', 'saba', 'suzuki'],
};
let marineFishVariantIdx = 0;

function makeRng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * Manages both:
 * 1) Resident marine schools around the coastal shelf.
 * 2) Procedural depth-based marine creature spawning around the slime whenever diving underwater!
 */
export class OceanLifeSystem {
  private readonly gallery = new PelagicPool();
  readonly root: THREE.Group;
  private presetActors: MarineActor[] = [];
  private proceduralActors: MarineActor[] = [];
  private discovered = new Set<MarineSpeciesId>();
  private spawnRng = makeRng(40913);
  private spawnCooldown = 0;

  constructor(
    private scene: THREE.Scene,
    private models: MarineModels,
    private onDiscover?: (species: MarineSpeciesDef) => void,
  ) {
    this.root = new THREE.Group();
    this.root.name = 'ocean-marine-life';
    this.scene.add(this.root);
    this.buildPresetEcosystem([]);
  }

  get discoveredCount(): number {
    return this.discovered.size;
  }

  get activeCreatureCount(): number {
    return this.presetActors.length + this.proceduralActors.length;
  }

  /** Rebuilds resident marine schools around the current territory. */
  buildPresetEcosystem(expansions: ExpandedTile[] = []) {
    // Release the previous residents before rebuilding their territory.
    for (const a of this.presetActors) { a.sourceFish?.dispose(); a.simpond?.dispose(); a.group.removeFromParent(); }
    this.presetActors = [];

    const rects = collectTerritoryRects(expansions);
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const r of rects) {
      minX = Math.min(minX, r.minX); minZ = Math.min(minZ, r.minZ);
      maxX = Math.max(maxX, r.maxX); maxZ = Math.max(maxZ, r.maxZ);
    }
    const pad = 62;
    const rand = makeRng(77123);

    // Preset resident marine creatures around the coastal reef & outer drop-off
    const presetPlan: MarineSpeciesId[] = [
      'clownfish', 'clownfish', 'clownfish', 'clownfish', 'clownfish',
      'blue-tang', 'blue-tang', 'blue-tang', 'blue-tang', 'blue-tang',
      'sea-turtle', 'sea-turtle', 'sea-turtle', 'sea-turtle',
      'moon-jelly', 'moon-jelly', 'moon-jelly', 'moon-jelly', 'moon-jelly', 'moon-jelly',
      'manta-ray', 'manta-ray', 'manta-ray', 'manta-ray',
      'lantern-fish', 'lantern-fish', 'lantern-fish', 'lantern-fish',
    ];

    for (const spId of presetPlan) {
      const species = MARINE_SPECIES.find(s => s.id === spId)!;
      for (let tries = 0; tries < 80; tries++) {
        const x = minX - pad + rand() * (maxX - minX + pad * 2);
        const z = minZ - pad + rand() * (maxZ - minZ + pad * 2);
        const dBox = territoryBoxSDF(x, z, rects);
        if (dBox < 10) continue;
        const bedY = coastalSeabedHeightAt(x, z, expansions);
        const waterDepth = SEA_LEVEL - bedY;
        if (waterDepth < species.minDepth + 0.45) continue;
        const targetDepth = Math.min(waterDepth - 0.45, species.minDepth + rand() * Math.max(0.5, Math.min(waterDepth - 0.5, species.maxDepth) - species.minDepth));
        const y = SEA_LEVEL - targetDepth;
        this.spawnActor(species, x, y, z, 2.2 + rand() * 3.8, rand() * Math.PI * 2, false, rand);
        break;
      }
    }
  }

  private spawnActor(
    species: MarineSpeciesDef,
    x: number,
    y: number,
    z: number,
    radius: number,
    phase: number,
    procedural: boolean,
    rand: () => number,
  ) {
    const useSource = species.id === 'blue-tang' && rand() < .55;
    const built = useSource ? {group: new THREE.Group()} : this.gallery.acquire(species.id);
    const scale = species.scale[0] + rand() * (species.scale[1] - species.scale[0]);
    built.group.scale.setScalar(scale);
    built.group.position.set(x, y, z);
    // Stream in CC0 SimPond Fish Kit GLBs with GPU spine-wave swim shader for reef fish species
    let simpond: SimPondActorHandle | undefined;
    const glbVariants = MARINE_FISH_GLB[species.id];
    const sourceFish = useSource ? this.models.fish(built.group, .85, rand()) : undefined;
    if (!useSource && glbVariants?.length) {
      const modelId = glbVariants[marineFishVariantIdx++ % glbVariants.length];
      const fallbackChildren = [...built.group.children];
      simpond = spawnSimPondActor(modelId, {
        scale: 1.35,
        layer: 1,
        groundOnFeet: false,
        onReady: () => {
          const detail=simpond?.group;
          if(!detail)return;
          detail.visible=false;
          prepareStream(detail,()=>{
            for(const ch of fallbackChildren)ch.visible=false;
            detail.visible=true;
          });
        },
      });
      built.group.add(simpond.group);
    }
    this.root.add(built.group);
    const actor: MarineActor = {
      species,
      ...built,
      simpond, sourceFish,
      fleeBoost: 0,
      centerX: x,
      centerZ: z,
      baseY: y,
      radius,
      phase,
      dir: rand() > 0.5 ? 1 : -1,
      scale,
      procedural,
    };
    if (procedural) this.proceduralActors.push(actor);
    else this.presetActors.push(actor);
  }

  /**
   * Animates all marine creatures and—when diving—procedurally spawns & recycles
   * depth-appropriate creatures within a ring around the slime's current water depth.
   */
  update(t: number, dt: number, slimePos: readonly [number, number, number] | null, isDiving: boolean, expansions: ExpandedTile[] = []) {
    this.gallery.clock.value = t;
    if (isDiving && slimePos) {
      const slimeDepth = Math.max(0.4, SEA_LEVEL - slimePos[1]);
      // Recycle procedural creatures that drifted too far or no longer belong to this depth band
      for (let i = this.proceduralActors.length - 1; i >= 0; i--) {
        const a = this.proceduralActors[i];
        const dist = Math.hypot(a.group.position.x - slimePos[0], a.group.position.z - slimePos[2]);
        const dDepth = Math.abs((SEA_LEVEL - a.baseY) - slimeDepth);
        if (dist > 25 || dDepth > 5.5) {
          a.sourceFish?.dispose(); a.simpond?.dispose();
          a.group.removeFromParent();
          this.proceduralActors.splice(i, 1);
        }
      }

      // Procedurally spawn depth-appropriate marine creatures around the slime
      this.spawnCooldown -= dt;
      const targetCount = 16;
      if (this.proceduralActors.length < targetCount && this.spawnCooldown <= 0) {
        this.spawnCooldown = 0.22;
        const rand = this.spawnRng;
        for (let tries = 0; tries < 10; tries++) {
          const ang = rand() * Math.PI * 2;
          const dist = 5.0 + rand() * 13.0;
          const sx = slimePos[0] + Math.cos(ang) * dist;
          const sz = slimePos[2] + Math.sin(ang) * dist;
          const bedY = coastalSeabedHeightAt(sx, sz, expansions);
          const colDepth = SEA_LEVEL - bedY;
          if (colDepth < 1.1) continue;
          const desiredDepth = Math.max(0.65, Math.min(colDepth - 0.55, slimeDepth + (rand() - 0.5) * 3.4));
          const species = pickSpeciesForDepth(desiredDepth, rand);
          const sy = SEA_LEVEL - desiredDepth;
          this.spawnActor(species, sx, sy, sz, 1.8 + rand() * 3.2, rand() * Math.PI * 2, true, rand);
          break;
        }
      }
    } else if (this.proceduralActors.length > 0) {
      // Clean up temporary dive-ring spawns once back on surface
      for (const a of this.proceduralActors) { a.sourceFish?.dispose(); a.simpond?.dispose(); a.group.removeFromParent(); }
      this.proceduralActors = [];
    }

    const animateList = (list: MarineActor[]) => {
      for (const a of list) {
        // Reactive flee-dart burst when the diving slime gets close to schooling fish
        const prox = slimePos ? Math.hypot(a.group.position.x - slimePos[0], a.group.position.y - slimePos[1], a.group.position.z - slimePos[2]) : Infinity;
        if (isDiving && prox < 3.2) a.fleeBoost = Math.min(1.6, (a.fleeBoost ?? 0) + dt * 3.5);
        else a.fleeBoost = Math.max(0, (a.fleeBoost ?? 0) - dt * 1.4);
        const speedMult = 1 + (a.fleeBoost ?? 0);
        a.sourceFish?.update(dt * speedMult);
        a.phase += dt * (a.species.speed / Math.max(1.5, a.radius)) * a.dir * (speedMult - 1);

        const omega = (a.species.speed / Math.max(1.5, a.radius)) * a.dir;
        const ang = t * omega + a.phase;
        const x = a.centerX + Math.cos(ang) * a.radius;
        const z = a.centerZ + Math.sin(ang) * a.radius;
        const isJelly = a.species.id === 'moon-jelly' || a.species.id === 'abyss-jelly';
        const bob = isJelly ? Math.sin(t * 1.9 + a.phase) * 0.42 : Math.sin(t * 1.3 + a.phase) * 0.22;
        const y = Math.min(SEA_LEVEL - 0.55, a.baseY + bob);
        a.group.position.set(x, y, z);

        a.pose?.(t + a.phase);
        if (isJelly) {
          a.group.rotation.y = ang * 0.25;
        } else {
          const dx = -Math.sin(ang) * omega;
          const dz = Math.cos(ang) * omega;
          a.group.rotation.y = Math.atan2(dx, dz);
          if (a.simpond) {
            a.simpond.update(dt, (6.5 + a.species.speed * 2.2) * speedMult, 0.13 + (a.fleeBoost ?? 0) * 0.08);
          }
        }

        // Proximity discovery while diving
        if (isDiving && slimePos && !this.discovered.has(a.species.id)) {
          const d3 = Math.hypot(slimePos[0] - x, slimePos[1] - y, slimePos[2] - z);
          if (d3 < 2.6) {
            this.discovered.add(a.species.id);
            this.onDiscover?.(a.species);
          }
        }
      }
    };

    animateList(this.presetActors);
    animateList(this.proceduralActors);
  }

  dispose() {
    for (const a of [...this.presetActors, ...this.proceduralActors]) { a.sourceFish?.dispose(); a.simpond?.dispose(); a.group.removeFromParent(); }
    this.gallery.dispose();
    this.proceduralActors.length = this.presetActors.length = 0;
    this.root.removeFromParent();
  }
}
