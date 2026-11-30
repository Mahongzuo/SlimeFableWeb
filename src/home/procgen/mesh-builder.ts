import * as THREE from 'three';
import {DEG, TAU, clamp, vcross, vnorm, type Vec3} from './math';

/**
 * Mesh builder for generated Home scenery (TypeScript port of the outer islands' `MB`).
 * Vertex, 20 bytes: position (3 floats), normal + baked occlusion (4 snorm8), material id + 3 parameters (4 unorm8).
 * `build()` winds triangles to match their vertex normals. No three.js objects are used until `toGeometry`,
 * so meshes can be built in a Worker and their buffers transferred.
 */
export interface BuiltMesh {vb: ArrayBuffer; ib: Uint32Array; nv: number; rad: number}
export type TubePoint = [x: number, y: number, z: number, radius: number];
export type ProfilePoint = [r: number, y: number, mat?: number];
export interface LatheOptions {seg?: number; a0?: number; a1?: number; flat?: boolean; ao?: (r: number, y: number) => number; cx?: number; cy?: number; cz?: number; crease?: number}

export class MeshBuilder {
  private vb: ArrayBuffer;
  private f: Float32Array;
  private b: Uint8Array;
  private sb: Int8Array;
  private ib: Uint32Array;
  nv = 0;
  ni = 0;
  /** Material id, occlusion and three free parameters written to every vertex added next. */
  mat = 0; ao = 1; ea = 0; eb = 0; ec = 0;

  constructor(cap = 1024) {
    this.vb = new ArrayBuffer(cap * 20);
    this.f = new Float32Array(this.vb); this.b = new Uint8Array(this.vb); this.sb = new Int8Array(this.vb);
    this.ib = new Uint32Array(cap * 3);
  }

  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, ao = this.ao) {
    if (this.nv * 20 >= this.vb.byteLength) {
      const n = new ArrayBuffer(this.vb.byteLength * 2);
      new Uint8Array(n).set(this.b);
      this.vb = n; this.f = new Float32Array(n); this.b = new Uint8Array(n); this.sb = new Int8Array(n);
    }
    const i = this.nv++, o = i * 5, q = i * 20, l = 127 / (Math.hypot(nx, ny, nz) || 1);
    this.f[o] = x; this.f[o + 1] = y; this.f[o + 2] = z;
    this.sb[q + 12] = Math.round(nx * l); this.sb[q + 13] = Math.round(ny * l); this.sb[q + 14] = Math.round(nz * l);
    this.sb[q + 15] = Math.round(clamp(ao, 0, 1) * 127);
    this.b[q + 16] = this.mat; this.b[q + 17] = this.ea; this.b[q + 18] = this.eb; this.b[q + 19] = this.ec;
    return i;
  }

  tri(a: number, b: number, c: number) {
    if (this.ni + 3 > this.ib.length) { const n = new Uint32Array(this.ib.length * 2); n.set(this.ib); this.ib = n; }
    this.ib[this.ni++] = a; this.ib[this.ni++] = b; this.ib[this.ni++] = c;
  }

  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }

  /** Flat polygon fan (convex, or star-shaped around its first point) with normal n. */
  poly(pts: Vec3[], n: Vec3, ao?: number) {
    const i0 = this.nv;
    for (const p of pts) this.v(p[0], p[1], p[2], n[0], n[1], n[2], ao);
    for (let i = 1; i < pts.length - 1; i++) this.tri(i0, i0 + i, i0 + i + 1);
  }

  /** Surface of revolution around y. The profile runs up the outside; corners sharper than `crease` stay sharp. */
  lathe(prof: ProfilePoint[], o: LatheOptions = {}) {
    const seg = o.seg || 24, cx = o.cx || 0, cy = o.cy || 0, cz = o.cz || 0, cr = Math.cos((o.crease || 50) * DEG), n = prof.length;
    const a0 = o.a0 || 0, a1 = o.a1 === undefined ? TAU : o.a1;
    const sn: [number, number][] = [];
    for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]); }
    const m0 = this.mat;
    for (let i = 0; i < n - 1; i++) {
      if (prof[i][0] === prof[i + 1][0] && prof[i][1] === prof[i + 1][1]) continue;
      if (prof[i][2] !== undefined) this.mat = prof[i][2]!;
      const en = (k: number) => {
        const a = sn[i], b = sn[k];
        if (k < 0 || k >= n - 1 || a[0] * b[0] + a[1] * b[1] < cr) return a;
        const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1;
        return [x / l, y / l] as [number, number];
      };
      const n0 = en(i - 1), n1 = en(i + 1), p0 = prof[i], p1 = prof[i + 1];
      const ring = (p: ProfilePoint, nn: [number, number], s: number, flatA?: number) => {
        const a = a0 + (a1 - a0) * s / seg, c = Math.cos(a), sa = Math.sin(a), fa = flatA === undefined ? a : flatA;
        return this.v(cx + p[0] * c, cy + p[1], cz + p[0] * sa, nn[0] * Math.cos(fa), nn[1], nn[0] * Math.sin(fa), o.ao ? o.ao(p[0], p[1]) : this.ao);
      };
      if (o.flat) {
        for (let s = 0; s < seg; s++) {
          const am = a0 + (a1 - a0) * (s + 0.5) / seg, k = Math.cos(Math.PI / seg), fx = sn[i][0], fy = sn[i][1] * k, l = Math.hypot(fx, fy) || 1, fn: [number, number] = [fx / l, fy / l];
          this.quad(ring(p0, fn, s, am), ring(p0, fn, s + 1, am), ring(p1, fn, s + 1, am), ring(p1, fn, s, am));
        }
      } else {
        let a = ring(p0, n0, 0), b = ring(p1, n1, 0);
        for (let s = 1; s <= seg; s++) { const c = ring(p0, n0, s), d = ring(p1, n1, s); this.quad(a, c, d, b); a = c; b = d; }
      }
    }
    this.mat = m0;
  }

  /** Box with chamfered edges (`bv`) that shade round; `bot = false` leaves out the bottom. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, bv = 0, bot = true) {
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], id: number[] = [];
    bv = Math.min(bv, h[0] * 0.49, h[1] * 0.49, h[2] * 0.49);
    for (let a = 0; a < 3; a++) for (let s = -1; s <= 1; s += 2) for (let u = -1; u <= 1; u += 2) for (let w = -1; w <= 1; w += 2) {
      const p = [0, 0, 0], n = [0, 0, 0], b = (a + 1) % 3, d = (a + 2) % 3;
      p[a] = c[a] + s * h[a]; p[b] = c[b] + u * (h[b] - bv); p[d] = c[d] + w * (h[d] - bv); n[a] = s;
      id.push(this.v(p[0], p[1], p[2], n[0], n[1], n[2]));
    }
    const F = (a: number, s: number, u: number, w: number) => id[a * 8 + (s > 0 ? 4 : 0) + (u > 0 ? 2 : 0) + (w > 0 ? 1 : 0)];
    for (let a = 0; a < 3; a++) for (let s = -1; s <= 1; s += 2) {
      if (a === 1 && s < 0 && !bot) continue;
      this.quad(F(a, s, -1, -1), F(a, s, 1, -1), F(a, s, 1, 1), F(a, s, -1, 1));
    }
    if (bv > 0) {
      for (let a = 0; a < 3; a++) { const b = (a + 1) % 3; for (let s = -1; s <= 1; s += 2) for (let t = -1; t <= 1; t += 2) this.quad(F(a, s, t, -1), F(a, s, t, 1), F(b, t, 1, s), F(b, t, -1, s)); }
      for (let s = -1; s <= 1; s += 2) for (let t = -1; t <= 1; t += 2) for (let r = -1; r <= 1; r += 2) this.tri(F(0, s, t, r), F(1, t, r, s), F(2, r, s, t));
    }
  }

  /** Tube along points with radii (trunks, branches, rails), capped with a cone. `ec` runs 0–255 around it. */
  tube(pts: TubePoint[], sides: number, capEnd = true) {
    let up: Vec3 = [0.13, 0.97, 0.2], prev = -1;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)], t = vnorm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const x = vnorm(vcross(up, t)), y = vcross(t, x), ring = this.nv; up = y;
      for (let s = 0; s <= sides; s++) {
        const an = s / sides * TAU, c = Math.cos(an), sn = Math.sin(an), nx = x[0] * c + y[0] * sn, ny = x[1] * c + y[1] * sn, nz = x[2] * c + y[2] * sn;
        this.ec = Math.round(s / sides * 255);
        this.v(p[0] + nx * p[3], p[1] + ny * p[3], p[2] + nz * p[3], nx, ny, nz);
      }
      if (prev >= 0) for (let s = 0; s < sides; s++) this.quad(prev + s, prev + s + 1, ring + s + 1, ring + s);
      prev = ring;
    }
    if (capEnd) {
      const p = pts[pts.length - 1], a = pts[pts.length - 2], t = vnorm([p[0] - a[0], p[1] - a[1], p[2] - a[2]]);
      const tip = this.v(p[0] + t[0] * p[3], p[1] + t[1] * p[3], p[2] + t[2] * p[3], t[0], t[1], t[2]);
      for (let s = 0; s < sides; s++) this.tri(prev + s, prev + s + 1, tip);
    }
    this.ec = 0;
  }

  /** Leaf card at c spanned by half-axes r and u; n is the crown's shading normal. Corners carry 0/255 in ea, eb. */
  card(c: Vec3, r: Vec3, u: Vec3, n: Vec3, ao?: number) {
    const m = this.eb;
    const P = (sx: number, sy: number, a: number, b: number) => { this.ea = a; this.eb = b; return this.v(c[0] + r[0] * sx + u[0] * sy, c[1] + r[1] * sx + u[1] * sy, c[2] + r[2] * sx + u[2] * sy, n[0], n[1], n[2], ao); };
    const a = P(-1, -1, 0, 255), b = P(1, -1, 255, 255), d = P(1, 1, 255, 0), e = P(-1, 1, 0, 0);
    this.ea = 0; this.eb = m;
    // Cards are two-sided and keep the order they were given, so they never depend on the shading normal.
    this.tri(a, b, d); this.tri(a, d, e);
  }

  /** Append a built mesh placed by position, yaw and scale. */
  add(m: BuiltMesh, x = 0, y = 0, z = 0, yaw = 0, k = 1) {
    const c = Math.cos(yaw), s = Math.sin(yaw), i0 = this.nv, f = new Float32Array(m.vb), sb = new Int8Array(m.vb), b = new Uint8Array(m.vb);
    const saved = [this.mat, this.ea, this.eb, this.ec];
    for (let i = 0; i < m.nv; i++) {
      const o = i * 5, q = i * 20, X = f[o] * k, Z = f[o + 2] * k, nx = sb[q + 12], nz = sb[q + 14];
      this.mat = b[q + 16]; this.ea = b[q + 17]; this.eb = b[q + 18]; this.ec = b[q + 19];
      this.v(x + X * c + Z * s, y + f[o + 1] * k, z - X * s + Z * c, nx * c + nz * s, sb[q + 13], -nx * s + nz * c, sb[q + 15] / 127);
    }
    for (let i = 0; i < m.ib.length; i += 3) this.tri(i0 + m.ib[i], i0 + m.ib[i + 1], i0 + m.ib[i + 2]);
    [this.mat, this.ea, this.eb, this.ec] = saved;
  }

  /** Finished mesh. Triangles facing against their normals are flipped (`twoSided` meshes keep their order). */
  build(twoSided = false): BuiltMesh {
    const f = this.f, sb = this.sb, ib = this.ib.slice(0, this.ni);
    let rad = 0;
    if (!twoSided) for (let i = 0; i < this.ni; i += 3) {
      const a = ib[i] * 5, b = ib[i + 1] * 5, c = ib[i + 2] * 5;
      const ux = f[b] - f[a], uy = f[b + 1] - f[a + 1], uz = f[b + 2] - f[a + 2], vx = f[c] - f[a], vy = f[c + 1] - f[a + 1], vz = f[c + 2] - f[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, A = a * 4 + 12, B = b * 4 + 12, C = c * 4 + 12;
      if (nx * (sb[A] + sb[B] + sb[C]) + ny * (sb[A + 1] + sb[B + 1] + sb[C + 1]) + nz * (sb[A + 2] + sb[B + 2] + sb[C + 2]) < 0) { const t = ib[i + 1]; ib[i + 1] = ib[i + 2]; ib[i + 2] = t; }
    }
    for (let i = 0; i < this.nv * 5; i += 5) rad = Math.max(rad, f[i] * f[i] + f[i + 1] * f[i + 1] + f[i + 2] * f[i + 2]);
    return {vb: this.vb.slice(0, this.nv * 20), ib, nv: this.nv, rad: Math.sqrt(rad)};
  }
}

/** FNV-1a over vertex and index bytes: the same seed must give the same hash on every machine. */
export function meshHash(m: BuiltMesh) {
  let h = 0x811c9dc5;
  for (const bytes of [new Uint8Array(m.vb), new Uint8Array(m.ib.buffer, m.ib.byteOffset, m.ib.byteLength)]) {
    for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193); }
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export interface GeometryOptions {
  /** Float normals re-normalised to unit length (leaf crowns); default is the packed Int8 normal. */
  floatNormals?: boolean;
  /** `uv` from each vertex's (mat, ea, eb, ec) and its position; default is (ec / 255, y), which suits tubes. */
  uv?: (mat: number, ea: number, eb: number, ec: number, x: number, y: number, z: number) => [number, number];
  /** Per-vertex colour from occlusion and material; default is grey occlusion. */
  color?: (ao: number, mat: number) => [number, number, number];
}

/**
 * BufferGeometry for the Home materials: `position`, `normal`, `color` (Uint8, occlusion) and `uv`,
 * plus `sourceMat` / `sourceAO` in the layout the outer-island shaders read.
 */
export function toGeometry(m: BuiltMesh, o: GeometryOptions = {}) {
  const f = new Float32Array(m.vb), sb = new Int8Array(m.vb), b = new Uint8Array(m.vb), n = m.nv;
  const position = new Float32Array(n * 3), color = new Uint8Array(n * 3), sourceMat = new Uint8Array(n * 4), sourceAO = new Uint8Array(n);
  const normal = o.floatNormals ? new Float32Array(n * 3) : new Int8Array(n * 3);
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const p = i * 5, q = i * 20, j = i * 3;
    position[j] = f[p]; position[j + 1] = f[p + 1]; position[j + 2] = f[p + 2];
    const nx = sb[q + 12], ny = sb[q + 13], nz = sb[q + 14];
    if (o.floatNormals) { const l = 1 / (Math.hypot(nx, ny, nz) || 1); normal[j] = nx * l; normal[j + 1] = ny * l; normal[j + 2] = nz * l; }
    else { normal[j] = nx; normal[j + 1] = ny; normal[j + 2] = nz; }
    const ao = sb[q + 15] / 127, mat = b[q + 16];
    const c = o.color ? o.color(ao, mat) : [ao, ao, ao];
    color[j] = Math.round(clamp(c[0], 0, 1) * 255); color[j + 1] = Math.round(clamp(c[1], 0, 1) * 255); color[j + 2] = Math.round(clamp(c[2], 0, 1) * 255);
    sourceMat.set(b.subarray(q + 16, q + 20), i * 4); sourceAO[i] = Math.round(ao * 255);
    if (o.uv) { const t = o.uv(mat, b[q + 17], b[q + 18], b[q + 19], f[p], f[p + 1], f[p + 2]); uv[i * 2] = t[0]; uv[i * 2 + 1] = t[1]; }
    else { uv[i * 2] = b[q + 19] / 255; uv[i * 2 + 1] = f[p + 1]; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3, !o.floatNormals));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('sourceMat', new THREE.BufferAttribute(sourceMat, 4));
  g.setAttribute('sourceAO', new THREE.BufferAttribute(sourceAO, 1, true));
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? m.ib : new Uint16Array(m.ib), 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
