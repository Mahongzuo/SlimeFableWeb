import * as T from 'three';
import { patchHeight, type SupportPatch } from '../slime/support-patch';
import type { Walker } from './world';

export function samplePatch(w: Walker, spread: number): SupportPatch {
  const side = 17,
    step = (0.55 + 1.15 * spread) / 8,
    heights = new Float32Array(side * side);
  const n = new T.Vector3(),
    r = w.ground.r + w.alt;
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const x = (i - 8) * step,
        z = (j - 8) * step;
      n.set(x, r, z).normalize().applyQuaternion(w.q);
      const radius = w.ground.r + w.ground.floor(n, w.alt);
      heights[j * side + i] = (radius * r) / Math.sqrt(r * r + x * x + z * z) - r;
    }
  return { side, step, heights };
}

export class WaterContact {
  touching = false;
  submerged = false;
  exposed = 1;
  radius = 0.18;
  center = new T.Vector3();
  rear = new T.Vector3();
  low = 0;
  high = 0;
  // Intersect primary triangles only. Shots and bubbles must never change draft.
  measure(w: Walker, pos: Float32Array, slots: Float32Array, count: number, dt: number) {
    const r = w.ground.r,
      base = r + w.alt,
      dx = Math.sin(w.heading),
      dz = Math.cos(w.heading);
    let low = Infinity,
      high = -Infinity,
      x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity,
      back = Infinity;
    const dist = (i: number) => Math.sqrt(pos[i] ** 2 + (base + pos[i + 1]) ** 2 + pos[i + 2] ** 2) - r;
    for (let i = 0; i < count; i += 3) {
      if (slots[i] > 0.5) continue;
      const a = i * 3,
        d0 = dist(a),
        d1 = dist(a + 3),
        d2 = dist(a + 6);
      low = Math.min(low, d0, d1, d2);
      high = Math.max(high, d0, d1, d2);
      if (Math.min(d0, d1, d2) > 0 || Math.max(d0, d1, d2) < 0) continue;
      for (let k = 0; k < 3; k++) {
        const j = a + 3 * k,
          l = a + 3 * ((k + 1) % 3),
          s = k === 0 ? d0 : k === 1 ? d1 : d2,
          t = k === 0 ? d1 : k === 1 ? d2 : d0;
        if ((s > 0 && t > 0) || (s <= 0 && t <= 0)) continue;
        const f = s / (s - t),
          x = pos[j] + f * (pos[l] - pos[j]),
          z = pos[j + 2] + f * (pos[l + 2] - pos[j + 2]);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
        if (x * dx + z * dz < back) {
          back = x * dx + z * dz;
          this.rear.set(x, r, z);
        }
      }
    }
    this.low = low;
    this.high = high;
    this.submerged = high < 0;
    this.touching = Number.isFinite(back);
    if (high <= low) return;
    this.exposed = T.MathUtils.clamp(high / (high - low), 0, 1);
    if (w.wet && !w.grounded) {
      const draft = T.MathUtils.clamp(low - w.alt + 0.4 * (high - low), 0.09, 0.23);
      w.floatDepth += T.MathUtils.clamp((draft - w.floatDepth) * (1 - Math.exp(-7 * dt)), -0.14 * dt, 0.14 * dt);
    }
    if (!this.touching) return;
    this.radius = Math.max(0.035, (x1 - x0 + z1 - z0) / 4);
    this.center
      .set((x0 + x1) / 2, r, (z0 + z1) / 2)
      .normalize()
      .applyQuaternion(w.q);
    this.rear.normalize().applyQuaternion(w.q);
    if (w.ground.landHeight(this.center) >= 0 && w.ground.landHeight(this.rear) >= 0) this.touching = false;
  }
}

// Keep a CPU copy because the worker recycles transferred buffers. Reproject
// from this unmodified frame even when the worker is still simulating a dash.
export class BodySurface {
  private source = new Float32Array(0);
  private normals = new Float32Array(0);
  private n = new T.Vector3();
  private local = new T.Vector3();
  private cache = new Int32Array(8192);
  private faces = new Int32Array(0);
  capture(pos: Float32Array, normals: Float32Array, count: number) {
    if (this.source.length < count * 3) {
      this.faces = new Int32Array(count);
      this.source = new Float32Array(count * 3);
      this.normals = new Float32Array(count * 3);
    }
    this.source.set(pos.subarray(0, count * 3));
    this.normals.set(normals.subarray(0, count * 3));
  }
  // The 17x17 patch already contains exact mesh samples at ~7 cm spacing
  // for a closed dome. Only interpolate when both slopes and changes of
  // slope are small. Steps, narrow ridges and wide sheets take the exact path.
  private gentle(p: SupportPatch) {
    const { side, heights: h } = p;
    for (let i = 0; i < h.length; i++) {
      const x = i % side;
      if (x && Math.abs(h[i] - h[i - 1]) > 0.032) return false;
      if (i >= side && Math.abs(h[i] - h[i - side]) > 0.032) return false;
      if (x >= 2 && Math.abs(h[i] - 2 * h[i - 1] + h[i - 2]) > 0.018) return false;
      if (i >= 2 * side && Math.abs(h[i] - 2 * h[i - side] + h[i - 2 * side]) > 0.018) return false;
    }
    return true;
  }
  private fitGentle(p: SupportPatch, pos: Float32Array, normals: Float32Array, slots: Float32Array, count: number) {
    const d = p.step,
      extent = d * (p.side - 1) * 0.5;
    for (let i = 0; i < count; i++) {
      if (slots[i] > 0.5) continue;
      const j = 3 * i,
        x = this.source[j],
        y = this.source[j + 1],
        z = this.source[j + 2];
      if (Math.abs(x) > extent || Math.abs(z) > extent) return false;
      const h = patchHeight(p, x, z);
      pos[j] = x;
      pos[j + 2] = z;
      pos[j + 1] = Math.max(h - 0.003, y + h * T.MathUtils.clamp(1 - Math.max(0, y - 0.05) * 2, 0, 1));
      const ny = this.normals[j + 1],
        s = ny / (2 * d);
      this.n
        .set(
          this.normals[j] - s * (patchHeight(p, x + d, z) - patchHeight(p, x - d, z)),
          ny,
          this.normals[j + 2] - s * (patchHeight(p, x, z + d) - patchHeight(p, x, z - d)),
        )
        .normalize()
        .toArray(normals, j);
    }
    return true;
  }
  fit(
    w: Walker,
    p: SupportPatch,
    pos: Float32Array,
    normals: Float32Array,
    slots: Float32Array,
    count: number,
    spread: number,
  ) {
    if (
      w.grounded &&
      !w.wet &&
      spread < 0.05 &&
      p.step < 0.08 &&
      this.gentle(p) &&
      this.fitGentle(p, pos, normals, slots, count)
    )
      return;
    // A triangle can straddle a ridge even if all three vertices clear it.
    // Apply the same continuous correction to coincident vertices, so the
    // non-indexed marching surface stays closed. Never lift the whole actor.
    const cuts: { x: number; z: number; d: number }[] = [],
      bumps: { x: number; z: number; h: number }[] = [];
    const r = w.ground.r + w.alt,
      src = this.source,
      n = this.n,
      local = this.local;
    for (let pass = 0; pass < 12; pass++) {
      const follow = w.grounded && !w.wet;
      const center = p.heights[(p.heights.length - 1) / 2],
        margin = 0.19 + 0.42 * spread;
      this.cache.fill(-1);
      for (let i = 0; i < count; i++) {
        if (slots[i] > 0.5) continue;
        const j = 3 * i,
          x = src[j],
          y = src[j + 1],
          z = src[j + 2];
        // Marching cubes repeats edge vertices. Reuse exact matches across triangles.
        const key = (((x * 133731) | 0) ^ ((y * 371213) | 0) ^ ((z * 93157) | 0)) & 8191,
          k = this.cache[key];
        if (k >= 0 && src[k] === x && src[k + 1] === y && src[k + 2] === z) {
          this.faces[i] = this.faces[k / 3];
          for (let a = 0; a < 3; a++) {
            pos[j + a] = pos[k + a];
            normals[j + a] = normals[k + a];
          }
          continue;
        }
        this.cache[key] = j;
        let px = x,
          pz = z;
        for (const cut of cuts) {
          const along = px * cut.x + pz * cut.z;
          if (along > cut.d) {
            const push = along - cut.d;
            px -= push * cut.x;
            pz -= push * cut.z;
          }
        }
        local.set(px, r + y, pz);
        n.copy(local).normalize().applyQuaternion(w.q);
        let floor = w.ground.floor(n, w.alt) - w.alt;
        // Fold the edge inward at cliffs and platform sides. Radial projection
        // preserves the chosen triangle even near a pole or a very steep bank.
        const limit = Math.max(0, center) + margin + Math.max(y, 0);
        if (floor > limit) {
          let lo = 0,
            hi = 1;
          for (let b = 0; b < 8; b++) {
            const t = (lo + hi) * 0.5;
            n.set(px * t, r + y, pz * t)
              .normalize()
              .applyQuaternion(w.q);
            if (w.ground.floor(n, w.alt) - w.alt > limit) hi = t;
            else lo = t;
          }
          local.set(px * lo, r + y, pz * lo);
          floor = w.ground.floor(n.copy(local).normalize().applyQuaternion(w.q), w.alt) - w.alt;
        }
        this.faces[i] = w.ground.lastSupportFace;
        const h = follow
          ? y + Math.max(-margin, floor) * T.MathUtils.clamp(1 - Math.max(0, y - 0.05) * 2, 0, 1)
          : local.length() - r;
        let lift = 0;
        for (const b of bumps) {
          const d2 = (local.x - b.x) ** 2 + (local.z - b.z) ** 2;
          lift += b.h * Math.max(0, 1 - d2 / 0.04);
        }
        local.setLength(r + Math.max(h, floor - 0.006) + lift);
        pos[j] = local.x;
        pos[j + 1] = local.y - r;
        pos[j + 2] = local.z;
        const ny = this.normals[j + 1],
          d = p.step;
        const slope = follow ? ny / (2 * d) : 0;
        const nx = this.normals[j] - slope * (patchHeight(p, x + d, z) - patchHeight(p, x - d, z));
        const nz = this.normals[j + 2] - slope * (patchHeight(p, x, z + d) - patchHeight(p, x, z - d));
        n.set(nx, ny, nz).normalize().toArray(normals, j);
      }
      if (!follow || pass === 11) return;
      let worst = 0.022,
        cx = 0,
        cz = 0;
      for (let i = 0; i < count; i += 3) {
        if (slots[i] > 0.5) continue;
        // On one planar face the whole triangle clears the ground if its
        // vertices do. Only straddling triangles need interior queries.
        if (this.faces[i] >= 0 && this.faces[i] === this.faces[i + 1] && this.faces[i] === this.faces[i + 2]) continue;
        const a = 3 * i;
        for (let edge = 0; edge < 4; edge++) {
          const b = a + 3 * (edge % 3),
            c = a + 3 * ((edge + 1) % 3),
            d = a + 3 * ((edge + 2) % 3);
          const third = edge === 3 ? 1 : 0,
            scale = 1 / (2 + third);
          const x = (pos[b] + pos[c] + third * pos[d]) * scale;
          const y = (pos[b + 1] + pos[c + 1] + third * pos[d + 1]) * scale;
          const z = (pos[b + 2] + pos[c + 2] + third * pos[d + 2]) * scale;
          n.set(x, r + y, z);
          const radius = n.length(),
            depth = w.ground.floor(n.normalize().applyQuaternion(w.q), w.alt) + w.ground.r - radius;
          if (depth > worst) {
            worst = depth;
            cx = x;
            cz = z;
          }
        }
      }
      if (worst <= 0.022) return;
      const distance = Math.hypot(cx, cz);
      if (worst > 0.055 && distance > 0.012) cuts.push({ x: cx / distance, z: cz / distance, d: distance * 0.64 });
      else bumps.push({ x: cx, z: cz, h: Math.min(0.085, worst + 0.009) });
    }
  }
}
