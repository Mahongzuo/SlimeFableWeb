import {clamp, mix, smooth} from './types';

/**
 * UE USlimeUmbrellaComponent port (metres, Y-up).
 * Parameters mirror UE defaults:
 *  - FallSpeed = 180 cm/s -> 1.8 m/s
 *  - BrakeSeconds = 0.28 s
 *  - GlideAirControl = 0.65
 *  - OpenSeconds = 0.28 s, CloseSeconds = 0.22 s
 *  - ShotOpenHeight = 120 cm -> 1.2 m
 */
export const UMBRELLA = {
  fallSpeed: 1.8,
  brakeSeconds: 0.28,
  glideAirControl: 0.65,
  openSeconds: 0.28,
  closeSeconds: 0.22,
  shotOpenHeight: 1.2,
  shotFollowSpeed: 4.2,
  shotFallSpeed: 1.8,
  shotMaxFallSpeed: 2.6,
  /** Hold Space in mid-air to summon an upward airflow, then open into an umbrella and rise. */
  holdChargeSeconds: 0.16,
  holdOpenSeconds: 0.28,
  updraftSpeed: 5.2,
  updraftAccel: 18.0,
  updraftPreBrakeSpeed: 1.2,
  updraftFadeIn: 0.14,
  updraftFadeOut: 0.36,
};

/** Pure state machine so physics and tests can run without Three.js. */
export class UmbrellaLogic {
  open = false;
  openAmount = 0;
  /** True while holding Space is actively summoning the upward airflow. */
  updraft = false;
  /** True once the umbrella has opened and is riding the updraft upward. */
  lifting = false;
  /** Smoothed 0..1 intensity for the rising airflow visual effect. */
  updraftAmount = 0;
  /** Elapsed hold duration for the current Space press while airborne. */
  holdTime = 0;
  /** True once the current press has triggered the updraft (distinguishes tap-close from hold-lift). */
  holdTriggered = false;
  private brakeStart = -1;
  private brakeInitialSpeed = UMBRELLA.fallSpeed;

  canUse(grounded: boolean, clinging: boolean, swimming: boolean): boolean {
    return !grounded && !clinging && !swimming;
  }

  toggle(grounded: boolean, clinging: boolean, swimming: boolean, jumps: number, maxJumps = 2): boolean {
    if (!this.canUse(grounded, clinging, swimming)) return false;
    if (!this.open && jumps < maxJumps) return false;
    if (this.open) {
      this.cancel();
    } else {
      this.open = true;
      this.brakeStart = -1;
    }
    return true;
  }

  cancel(immediate = false) {
    this.open = false;
    this.updraft = false;
    this.lifting = false;
    this.holdTime = 0;
    this.holdTriggered = false;
    this.brakeStart = -1;
    if (immediate) {
      this.openAmount = 0;
      this.updraftAmount = 0;
    }
  }

  /** Step open/close animation, optional Space-hold updraft flight, and glide braking. */
  step(
    dt: number,
    now: number,
    vy: number,
    grounded: boolean,
    clinging: boolean,
    swimming: boolean,
    holdSpace = false,
  ) {
    const usable = this.canUse(grounded, clinging, swimming);
    if (!usable) {
      if (this.open || this.updraft || this.lifting || this.holdTime > 0) this.cancel();
    } else if (holdSpace) {
      this.holdTime += dt;
      if (this.holdTime >= UMBRELLA.holdChargeSeconds) {
        this.updraft = true;
        this.holdTriggered = true;
      }
      if (this.updraft && (this.open || this.holdTime >= UMBRELLA.holdOpenSeconds)) {
        if (!this.open) {
          this.open = true;
          this.brakeStart = -1;
        }
        this.lifting = true;
        this.brakeStart = -1;
      } else {
        this.lifting = false;
      }
    } else {
      this.updraft = false;
      this.lifting = false;
      this.holdTime = 0;
      this.holdTriggered = false;
    }
    if (this.open && !this.lifting && vy <= 0 && this.brakeStart < 0) {
      this.brakeStart = now;
      this.brakeInitialSpeed = Math.max(UMBRELLA.fallSpeed, -vy);
    }
    this.openAmount = advanceGlideForm(this.openAmount, this.open, dt);
    this.updraftAmount = this.updraft
      ? Math.min(1, this.updraftAmount + dt / UMBRELLA.updraftFadeIn)
      : Math.max(0, this.updraftAmount - dt / UMBRELLA.updraftFadeOut);
  }

  /** Smoothly accelerates upward while riding the updraft, or softens drop during initial charge. */
  applyUpdraftVelocity(vy: number, dt: number, gravityScale = 1): number {
    if (this.lifting && this.open) {
      const target = UMBRELLA.updraftSpeed * Math.sqrt(Math.max(0.2, gravityScale));
      const accel = UMBRELLA.updraftAccel * Math.max(0.5, Math.sqrt(Math.max(0.2, gravityScale)));
      if (vy < target) return Math.min(target, vy + accel * dt);
      return Math.max(target, vy - accel * 0.45 * dt);
    }
    if (this.updraft && vy < -UMBRELLA.updraftPreBrakeSpeed) {
      return Math.min(-UMBRELLA.updraftPreBrakeSpeed, vy + UMBRELLA.updraftAccel * 0.9 * dt);
    }
    return vy;
  }

  /** Clamps downward speed smoothly over BrakeSeconds without adding upward lift. */
  limitFallVelocity(vy: number, now: number): number {
    if (!this.open || this.lifting || vy >= 0 || this.brakeStart < 0) return vy;
    const t = clamp((now - this.brakeStart) / Math.max(UMBRELLA.brakeSeconds, 0.01), 0, 1);
    const limit = mix(this.brakeInitialSpeed, Math.max(UMBRELLA.fallSpeed, 0.3), smooth(t));
    return Math.max(vy, -limit);
  }
}

export function advanceGlideForm(amount:number,open:boolean,dt:number){
  return open ? Math.min(1,amount+dt/UMBRELLA.openSeconds) : Math.max(0,amount-dt/UMBRELLA.closeSeconds);
}
