import {clamp, type MeshFrame, type ShotView, type Vec} from './types';

export interface AbsorbedCore {
  element: number;
  power: number;
  ttl: number;
}

export interface SoftState {
  /** Normalized body flatness/compression (0 = dome/sphere, 1 = pancake/hard squash), read directly from PBF or MobileBody radii. */
  compression: number;
  /** Stored elastic jump charge (0..1) built by holding C spread or landing compression rebound. */
  squishCharge: number;
  /** Active sweep radius (metres) for slurping nearby pickups while flattened. */
  sweepRadius: number;
  /** Active damage reduction (0..0.4) while cushioned flat. */
  cushionReduction: number;
  /** Absorbed enemy energy core ready to be spit back on next attack/E. */
  absorbed: AbsorbedCore | null;
}

/**
 * Bidirectional soft-body gameplay controller shared across desktop PBF (SlimeSolver)
 * and mobile (MobileBody). Reads actual mesh radii & clone views from MeshFrame so
 * soft deformation directly drives elastic jumping, cushion mitigation, gel absorb/spit,
 * pickup sweeping, and clone-trampoline bouncing.
 */
export class SoftMechanics {
  compression = 0;
  squishCharge = 0;
  private landRebound = 0;
  private trampolineCd = 0;
  private absorbed: AbsorbedCore | null = null;
  private spreadNow = 0;

  reset() {
    this.compression = 0;
    this.squishCharge = 0;
    this.landRebound = 0;
    this.trampolineCd = 0;
    this.absorbed = null;
    this.spreadNow = 0;
  }

  /** Reads actual deformation ratio from the latest MeshFrame (PBF or MobileBody) and steps timers. */
  step(dt: number, frame: MeshFrame | null, spread: number, grounded: boolean, impact: number) {
    this.spreadNow = clamp(spread, 0, 1);
    let geomCompression = 0;
    const r0 = frame?.radii?.[0];
    if (r0 && r0[0] > 0.01 && r0[1] > 0.001) {
      const horiz = Math.max(r0[0], r0[2], 0.25);
      // Rest dome ratio ry/horiz ≈ 0.85..0.95; flattened pancake drops to < 0.15.
      const ratio = clamp(r0[1] / horiz, 0, 1.2);
      geomCompression = clamp((0.88 - ratio) / 0.72, 0, 1);
    }
    this.compression = clamp(Math.max(geomCompression, spread * 0.92, impact * 0.85), 0, 1);

    if (this.trampolineCd > 0) this.trampolineCd = Math.max(0, this.trampolineCd - dt);
    if (this.landRebound > 0) this.landRebound = Math.max(0, this.landRebound - dt);
    if (this.absorbed) {
      this.absorbed.ttl -= dt;
      if (this.absorbed.ttl <= 0) this.absorbed = null;
    }

    if (grounded && (spread >= 0.32 || this.compression >= 0.55)) {
      this.squishCharge = Math.min(1, this.squishCharge + dt / 0.35);
    } else if (this.landRebound > 0) {
      this.squishCharge = Math.max(this.squishCharge, 0.78);
    } else {
      this.squishCharge = Math.max(0, this.squishCharge - dt * 2.2);
    }
  }

  /** Primes a crisp 0.22s landing-rebound window after dropping from height. */
  onLand(fallSpeed: number) {
    if (fallSpeed >= 3.6) {
      this.landRebound = 0.22;
      this.squishCharge = Math.max(this.squishCharge, clamp((fallSpeed - 3.0) / 5.0, 0.55, 1));
    }
  }

  /** Consumes stored compression energy on jump, returning velocity multiplier (1.0 .. 1.35). */
  consumeElasticJump(): {multiplier: number; shockwave: boolean} {
    const q = Math.max(this.squishCharge, this.landRebound > 0 ? 0.78 : 0);
    this.squishCharge = 0;
    this.landRebound = 0;
    if (q < 0.45) return {multiplier: 1, shockwave: false};
    const multiplier = 1 + 0.35 * clamp((q - 0.3) / 0.7, 0.35, 1);
    return {multiplier, shockwave: multiplier >= 1.15};
  }

  /** Forgiving 40% damage cushion when flattened flat (C spread or compressed). */
  damageReduction(): number {
    return this.spreadNow >= 0.35 || this.compression >= 0.62 ? 0.4 : 0;
  }

  /** Expanded slurp radius for sweeping Time Shards & light pickups while flattened. */
  get sweepRadius(): number {
    return this.spreadNow >= 0.35 ? 3.6 : 0.85;
  }

  /** Absorbs elemental energy into the jelly core (from cushioned hits or perfect evades). */
  absorbOrb(element: number, power = 1) {
    this.absorbed = {element, power: clamp(power, 0.8, 2), ttl: 8.0};
  }

  get hasAbsorbed(): boolean {
    return this.absorbed !== null;
  }

  /** Spits back the absorbed core on the next primary hit or E skill for bonus burst & poise. */
  consumeSpit(): AbsorbedCore | null {
    const core = this.absorbed;
    this.absorbed = null;
    return core;
  }

  /** Checks if the airborne falling slime lands on one of its active clones for a trampoline bounce. */
  checkCloneBounce(pos: Vec, vy: number, shots: readonly ShotView[]): ShotView | null {
    if (this.trampolineCd > 0 || vy > 0.25 || !shots.length) return null;
    for (const shot of shots) {
      if (shot.phase !== 'active' && shot.phase !== 'flying') continue;
      const dx = pos[0] - shot.center[0];
      const dz = pos[2] - shot.center[2];
      const dy = pos[1] - shot.center[1];
      if (Math.hypot(dx, dz) <= shot.radius + 0.48 && dy >= -0.25 && dy <= 0.72) {
        this.trampolineCd = 0.45;
        return shot;
      }
    }
    return null;
  }

  snapshot(): SoftState {
    return {
      compression: this.compression,
      squishCharge: this.squishCharge,
      sweepRadius: this.sweepRadius,
      cushionReduction: this.damageReduction(),
      absorbed: this.absorbed ? {...this.absorbed} : null,
    };
  }
}
