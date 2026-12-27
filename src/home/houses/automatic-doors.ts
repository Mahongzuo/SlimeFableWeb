import * as T from 'three';
import type { Opening } from './design';

type Part = {
  side: number;
  start: number;
  end: number;
  y: number;
  height: number;
  depth: number;
  offset: number;
  matrix: T.Matrix4;
};

// All motion is local to the existing opening. The doorway remains traversable
// during animation, when streaming a model, and when a player spawns on the sill.
export class AutomaticDoor {
  readonly sliding: boolean;
  private readonly along: boolean;
  private readonly half: number;
  private readonly parts: Part[] = [];
  // Main slabs in house coordinates. The camera follows the same transforms as the renderer.
  readonly leaves: T.Matrix4[] = [];
  private readonly first: number;
  private mesh?: T.InstancedMesh;
  private phase = 0;
  private hold = 0;
  private direction = 1;
  get openness() {
    return this.phase * this.phase * (3 - 2 * this.phase);
  }

  constructor(
    readonly opening: Opening,
    style: number,
    trim: number,
    hue: number,
    poses: T.Matrix4[],
    colors: T.Color[]
  ) {
    this.first = poses.length;
    this.along = opening.face % 2 === 0;
    const width = this.along ? opening.w : opening.d;
    // Allow clearance for the jamb, hinge barrel and raised trim.
    const half = (this.half = width / 2 - 0.078);
    this.sliding = style === 3 || width > 2.6 || width < 1;
    const panel = [0x963e27, 0xb57944, 0x71422e, 0x6aabad, 0x237c86, 0x697337][style];
    const metal = style === 2 ? 0x292930 : style === 3 ? 0xe0e9eb : 0xffc65e;
    const top = opening.h - 0.022;
    for (const side of [-1, 1]) {
      const box = (
        start: number,
        end: number,
        bottom: number,
        up: number,
        depth: number,
        offset: number,
        color: number
      ) => {
        if (end <= start || up <= bottom) return;
        const matrix = new T.Matrix4();
        this.parts.push({
          side,
          start,
          end,
          y: opening.y + (bottom + up) / 2,
          height: up - bottom,
          depth,
          offset,
          matrix,
        });
        poses.push(matrix);
        colors.push(new T.Color(color).offsetHSL(hue / 360, 0, 0));
      };
      const w = half - 0.009;
      box(0, w, 0.026, top, 0.062, 0, panel);
      this.leaves.push(this.parts[this.parts.length - 1].matrix);
      // Applied stiles, cross rails and handles read from inside and outside.
      // The rails end between the stiles. Each depth has its own exposed face.
      const rail = Math.min(0.052, w * 0.13);
      for (const face of [-1, 1]) {
        const strip = (a: number, b: number, y: number, h: number, color = trim) =>
          box(a, b, y, h, 0.021, face * 0.0415, color);
        strip(0, rail, 0.026, top);
        strip(w - rail, w, 0.026, top);
        strip(rail, w - rail, 0.026, 0.124);
        strip(rail, w - rail, top - 0.091, top);
        if (!this.sliding) {
          strip(rail, w - rail, 0.76, 0.82);
          if (style === 0) {
            strip(rail, w - rail, 1.82, 1.86);
            for (const fraction of [0.27, 0.5, 0.73]) {
              const x = w * fraction;
              strip(x - 0.012, x + 0.012, 1.25, 1.82);
            }
            strip(rail, w - rail, 1.21, 1.25);
          } else if (style === 2) {
            for (const h of [0.38, 1.69]) strip(rail, w * 0.76, h, h + 0.071, metal);
          } else if (style === 1 || style === 5) {
            strip(w * 0.49, w * 0.51, 0.82, top - 0.091);
          } else strip(rail, w - rail, 1.62, 1.68);
        }
        const grip = w - Math.min(0.117, w * 0.28);
        box(grip - 0.024, grip + 0.024, 0.91, this.sliding ? 1.36 : 1.11, 0.042, face * 0.052, metal);
        if (!this.sliding) box(grip - 0.045, grip + 0.045, 0.973, 1.048, 0.024, face * 0.085, metal);
      }
    }
    this.pose();
  }

  // Reuse the frame's existing instance batch, material, cutaway and lifetime.
  bind(mesh: T.InstancedMesh) {
    this.mesh = mesh;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }

  private distance(v: T.Vector3) {
    const p = this.opening,
      dy = v.y - p.y;
    if (dy < -0.65 || dy > p.h - 0.12) return Infinity;
    const x = v.x - p.x,
      z = v.z - p.z;
    const lateral = Math.abs(this.along ? x : z) - this.half;
    if (lateral > (this.hold > 0 ? 0.62 : 0.4)) return Infinity;
    return this.along ? z : -x;
  }

  update(dt: number, player?: T.Vector3, guest?: T.Vector3) {
    const previous = this.phase;
    if (!player) {
      this.phase = this.hold = 0;
    } else {
      let normal = this.distance(player);
      if (guest) {
        const other = this.distance(guest);
        if (Math.abs(other) < Math.abs(normal)) normal = other;
      }
      const distance = Math.abs(normal);
      if (distance <= (this.hold > 0 ? 2.35 : 2.05)) {
        // Keep the hinges on the same arc if someone turns around mid-close.
        if (previous === 0) this.direction = normal < 0 ? -1 : 1;
        this.hold = 0.95;
      } else this.hold = Math.max(0, this.hold - dt);
      if (this.hold > 0) {
        // A fast dash or a save loaded in the doorway must never catch a leaf.
        this.phase = Math.min(1, Math.max(previous + dt / 0.28, (2.05 - distance) / 1.24));
      } else this.phase = Math.max(0, previous - dt / 0.42);
    }
    if (this.phase !== previous) this.pose();
  }

  private pose() {
    const p = this.opening,
      f = this.openness;
    const angle = this.sliding ? 0 : (this.direction * f * Math.PI) / 2;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (let i = 0; i < this.parts.length; i++) {
      const part = this.parts[i],
        { side, offset, matrix } = part;
      // Pocket doors disappear behind the jamb. Clip each detail independently
      // so hardware never slides across an adjacent window or narrow return.
      const shift = this.sliding ? this.half * f : 0;
      const lo = Math.max(0, part.start - shift),
        hi = Math.max(0, part.end - shift);
      const u = (lo + hi) * 0.5;
      const x = side * (this.half - u * c - offset * s),
        z = offset * c - u * s;
      const cx = this.along ? c : -side * s,
        sz = this.along ? -side * s : -c;
      const w = hi - lo;
      matrix.set(
        cx * w,
        0,
        sz * part.depth,
        p.x + (this.along ? x : -z),
        0,
        part.height,
        0,
        part.y,
        -sz * w,
        0,
        cx * part.depth,
        p.z + (this.along ? z : x),
        0,
        0,
        0,
        1
      );
      if (!w) matrix.makeScale(0, 0, 0);
      this.mesh?.setMatrixAt(this.first + i, matrix);
    }
    if (this.mesh) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
