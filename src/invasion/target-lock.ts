import * as T from 'three';
import type {Vec} from '../slime/types';
import type {Unit} from './battle';
import {gap} from './battle';

/** Manages manual hard lock-on and target cycling for open-world Wild Incursion encounters. */
export class TargetLock {
  private lockedId: number | null = null;
  private ring?: T.Mesh;
  private pulse = 0;

  get active() {
    return this.lockedId !== null;
  }

  clear() {
    this.lockedId = null;
    if (this.ring) this.ring.visible = false;
  }

  dispose() {
    this.clear();
    if (this.ring) {
      this.ring.parent?.remove(this.ring);
      this.ring.geometry.dispose();
      (this.ring.material as T.Material).dispose();
      this.ring = undefined;
    }
  }

  /** Toggles manual lock-on; locks the nearest living unit if currently unlocked. */
  toggle(units: Unit[], from: Vec): Unit | undefined {
    const alive = units.filter(u => u.t.health > 0);
    if (!alive.length) {
      this.clear();
      return undefined;
    }
    if (this.lockedId !== null && alive.some(u => u.t.id === this.lockedId)) {
      this.clear();
      return undefined;
    }
    const nearest = [...alive].sort((a, b) => gap(a.p, from) - gap(b.p, from))[0];
    this.lockedId = nearest.t.id;
    return nearest;
  }

  /** Cycles hard lock to the next living enemy (boss or scouts). */
  cycle(units: Unit[], from: Vec, dir = 1): Unit | undefined {
    const alive = units.filter(u => u.t.health > 0);
    if (!alive.length) {
      this.clear();
      return undefined;
    }
    if (this.lockedId === null) {
      const nearest = [...alive].sort((a, b) => gap(a.p, from) - gap(b.p, from))[0];
      this.lockedId = nearest.t.id;
      return nearest;
    }
    const ordered = [...alive].sort((a, b) => a.t.id - b.t.id);
    const idx = ordered.findIndex(u => u.t.id === this.lockedId);
    const next = ordered[(idx + (dir >= 0 ? 1 : ordered.length - 1)) % ordered.length];
    this.lockedId = next.t.id;
    return next;
  }

  /** Resolves current target (auto-falls back to nearest living foe if locked foe fell). */
  resolve(units: Unit[], from: Vec): {unit?: Unit; hard: boolean} {
    const alive = units.filter(u => u.t.health > 0);
    if (!alive.length) {
      this.clear();
      return {unit: undefined, hard: false};
    }
    if (this.lockedId !== null) {
      const found = alive.find(u => u.t.id === this.lockedId);
      if (found) return {unit: found, hard: true};
      // Locked foe died: seamlessly lock next nearest living foe so focus stays crisp.
      const next = [...alive].sort((a, b) => gap(a.p, from) - gap(b.p, from))[0];
      this.lockedId = next.t.id;
      return {unit: next, hard: true};
    }
    const nearest = [...alive].sort((a, b) => gap(a.p, from) - gap(b.p, from))[0];
    return {unit: nearest, hard: false};
  }

  /** Updates the pulsing golden ground ring under the hard-locked target. */
  render(root: T.Group, unit: Unit | undefined, hard: boolean, dt: number) {
    if (!hard || !unit || unit.t.health <= 0) {
      if (this.ring) this.ring.visible = false;
      return;
    }
    if (!this.ring) {
      const geo = new T.RingGeometry(0.86, 1.04, 36);
      geo.rotateX(-Math.PI / 2);
      const mat = new T.MeshBasicMaterial({
        color: 0xffe28a,
        transparent: true,
        opacity: 0.85,
        side: T.DoubleSide,
        depthWrite: false,
      });
      this.ring = new T.Mesh(geo, mat);
      this.ring.renderOrder = 12;
      root.add(this.ring);
    }
    if (this.ring.parent !== root) root.add(this.ring);
    this.pulse += dt * 4.5;
    const r = Math.max(0.75, unit.radius * 1.15);
    const s = r * (1 + 0.06 * Math.sin(this.pulse));
    this.ring.visible = true;
    this.ring.position.set(unit.p[0], unit.p[1] + 0.06, unit.p[2]);
    this.ring.scale.set(s, 1, s);
    this.ring.rotation.y += dt * 1.4;
  }
}
