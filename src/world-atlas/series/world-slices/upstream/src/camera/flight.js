// The 100 s drone take. The camera and the point it looks at each follow their keyframes
// smoothed by a Gaussian in time: infinitely differentiable, so velocity and acceleration
// are continuous throughout, and never overshooting, so the path cannot dive past a key.
import * as THREE from 'three';
import { offsetAt, FLIGHT_SECONDS } from '../config.js';
import { HERO_WEDGE, KEYS, PLACES } from '@map/flight.js';
export { KEYS, PLACES };

// All maps share Map I's silky Gaussian path, double-Gaussian aim, and lateral-acceleration banking (up to 9 deg).
const tight = false;
const AIM_SIGMA = 0.4, AIM_STEP = 0.12;

// positions are written as
//   ['W', x, y, z]             world space
//   [w, x, y, z]               wedge-local (x outward, z clockwise)
//   ['G', i, r, y, side]       in the gap clockwise of wedge i: radius along its midline
//   ['H', name, fwd, up, right] beside a moving subject
export function resolve(spec, t, heroes, out = new THREE.Vector3()) {
  const off = offsetAt(t);
  if (spec[0] === 'W') return out.set(spec[1], spec[2], spec[3]);
  if (spec[0] === 'G') {
    const [, i, r, y, side = 0] = spec;
    const b = (i + 0.5) * Math.PI / 4;
    const ux = Math.sin(b), uz = -Math.cos(b);
    const vx = Math.cos(b), vz = Math.sin(b);
    return out.set(ux * r + vx * side, y, uz * r + vz * side);
  }
  let w, x, y, z;
  if (spec[0] === 'H') {
    const [, name, fwd, up, right] = spec;
    const [hx, hy, hz, dx, dz] = heroes[name](t);
    const l = Math.hypot(dx, dz) || 1;
    w = HERO_WEDGE[name];
    x = hx + (dx / l) * fwd - (dz / l) * right;
    y = hy + up;
    z = hz + (dz / l) * fwd + (dx / l) * right;
  } else [w, x, y, z] = spec;
  const rot = Math.PI / 2 - w * Math.PI / 4;
  const c = Math.cos(rot), s = Math.sin(rot);
  const b = w * Math.PI / 4;
  return out.set(c * x + s * z + Math.sin(b) * off, y, -s * x + c * z - Math.cos(b) * off);
}

// natural cubic spline through (ts[i], vs[i]) for vectors of any width
export class Spline {
  constructor(ts, vs) {
    this.ts = ts;
    this.vs = vs;
    const n = ts.length, d = vs[0].length;
    this.m = vs.map(() => new Float64Array(d));
    const diag = new Float64Array(n), up = new Float64Array(n), rhs = new Float64Array(n);
    for (let k = 0; k < d; k++) {
      diag[0] = 1; up[0] = 0; rhs[0] = 0;
      for (let i = 1; i < n - 1; i++) {
        const h0 = ts[i] - ts[i - 1], h1 = ts[i + 1] - ts[i];
        const lower = h0, main = 2 * (h0 + h1);
        const r = 6 * ((vs[i + 1][k] - vs[i][k]) / h1 - (vs[i][k] - vs[i - 1][k]) / h0);
        const w = lower / diag[i - 1];
        diag[i] = main - w * up[i - 1];
        up[i] = h1;
        rhs[i] = r - w * rhs[i - 1];
      }
      this.m[n - 1][k] = 0;
      for (let i = n - 2; i >= 1; i--) this.m[i][k] = (rhs[i] - up[i] * this.m[i + 1][k]) / diag[i];
      this.m[0][k] = 0;
    }
  }
  segment(t) {
    const ts = this.ts;
    let lo = 0, hi = ts.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ts[mid] <= t) lo = mid; else hi = mid - 1;
    }
    return lo;
  }
  at(t, out = []) {
    const i = this.segment(t), ts = this.ts;
    const h = ts[i + 1] - ts[i];
    const a = (ts[i + 1] - t) / h, b = (t - ts[i]) / h;
    for (let k = 0; k < this.vs[0].length; k++) {
      out[k] = a * this.vs[i][k] + b * this.vs[i + 1][k]
        + ((a * a * a - a) * this.m[i][k] + (b * b * b - b) * this.m[i + 1][k]) * (h * h) / 6;
    }
    return out;
  }
  accel(t, out = []) {
    const i = this.segment(t), ts = this.ts;
    const h = ts[i + 1] - ts[i];
    const a = (ts[i + 1] - t) / h, b = (t - ts[i]) / h;
    for (let k = 0; k < this.vs[0].length; k++) out[k] = a * this.m[i][k] + b * this.m[i + 1][k];
    return out;
  }
}

// KEYS imported from @map/flight.js

// standard normal density and distribution
const phi = (x) => 0.3989422804014327 * Math.exp(-0.5 * x * x);
function Phi(x) {
  const z = Math.abs(x) / Math.SQRT2;
  const k = 1 / (1 + 0.3275911 * z);
  const e = 1 - ((((1.061405429 * k - 1.453152027) * k + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-z * z);
  return x < 0 ? 0.5 * (1 - e) : 0.5 * (1 + e);
}

// keyframes joined by straight lines and convolved with a Gaussian, in closed form
export class SmoothPath {
  constructor(ts, vs, sigma = 0.5) {
    const n = ts.length;
    // run on past both ends at the end slopes, so the first and last keys are not flattened
    const ext = (a, b, t) => vs[a].map((v, k) => v + (vs[b][k] - v) / (ts[b] - ts[a]) * (t - ts[a]));
    this.ts = [ts[0] - 5, ...ts, ts[n - 1] + 5];
    this.vs = [ext(0, 1, ts[0] - 5), ...vs, ext(n - 2, n - 1, ts[n - 1] + 5)];
    this.sigma = sigma;
  }
  at(t, out = []) {
    const { ts, vs, sigma } = this;
    const dim = vs[0].length;
    for (let k = 0; k < dim; k++) out[k] = 0;
    let total = 0;
    for (let i = 0; i < ts.length - 1; i++) {
      const a = (ts[i] - t) / sigma, b = (ts[i + 1] - t) / sigma;
      if (b < -5 || a > 5) continue;
      const mass = Phi(b) - Phi(a);
      const moment = sigma * (phi(a) - phi(b));
      const span = ts[i + 1] - ts[i];
      for (let k = 0; k < dim; k++) {
        const slope = (vs[i + 1][k] - vs[i][k]) / span;
        out[k] += (vs[i][k] + slope * (t - ts[i])) * mass + slope * moment;
      }
      total += mass;
    }
    for (let k = 0; k < dim; k++) out[k] /= total;
    return out;
  }
}

// PLACES imported from @map/flight.js

export class Flight {
  constructor(heroes, keys = KEYS) {
    const ts = keys.map((k) => k[0]);
    const v = new THREE.Vector3();
    this.pos = new SmoothPath(ts, keys.map((k) => resolve(k[1], k[0], heroes, v).toArray()), tight ? .21 : 0.42);
    this.look = new SmoothPath(ts, keys.map((k) => resolve(k[2], k[0], heroes, v).toArray()), tight ? .24 : 0.5);
    this.fov = new SmoothPath(ts, keys.map((k) => [k[3]]), 0.6);
    if (tight) {
      // Interpolate unwrapped bearings across narrow gaps. A moving look point
      // can otherwise cross the lens and turn the camera through 180° in a frame.
      let last;
      const angles = keys.map(([t, p, l]) => {
        const d = resolve(l, t, heroes).sub(resolve(p, t, heroes));
        let a = Math.atan2(d.x, d.z);
        if (last !== undefined) a = last + Math.atan2(Math.sin(a-last), Math.cos(a-last));
        last = a;
        return [a, Math.atan2(d.y, Math.hypot(d.x, d.z))];
      });
      this.bearings = new SmoothPath(ts, angles, .36);
    }
    this.p = [0, 0, 0];
    this.l = [0, 0, 0];
    this.f = [0];
    this.a = [0, 0, 0];
    this.b = [0, 0, 0];
  }

  // yaw and pitch at time u, each averaged under a second Gaussian: a fixed blend of smooth
  // functions, so still smooth, which spreads every pan out enough to read the subject
  aim(u) {
    if (this.bearings) { const out=[0,0]; this.bearings.at(u,out); return out; }
    let yaw = 0, pitch = 0, total = 0, last = null;
    for (let k = -7; k <= 7; k++) {
      const s = u + k * AIM_STEP;
      this.pos.at(s, this.a);
      this.look.at(s, this.b);
      const dx = this.b[0] - this.a[0], dy = this.b[1] - this.a[1], dz = this.b[2] - this.a[2];
      let h = Math.atan2(dx, dz);
      if (last !== null) h = last + Math.atan2(Math.sin(h - last), Math.cos(h - last));
      last = h;
      const w = Math.exp(-0.5 * (k * AIM_STEP / AIM_SIGMA) ** 2);
      yaw += w * h;
      pitch += w * Math.atan2(dy, Math.hypot(dx, dz));
      total += w;
    }
    return [yaw / total, pitch / total];
  }

  // set the camera for time t; the horizon stays level apart from a gentle bank into turns
  pose(t, camera) {
    const u = Math.min(FLIGHT_SECONDS, Math.max(0, t));
    const [yaw, pitch] = this.aim(u);
    this.pos.at(u, this.p);
    this.look.at(u, this.l);
    camera.position.set(this.p[0], this.p[1], this.p[2]);
    camera.up.set(0, 1, 0);
    const flat = Math.cos(pitch);
    camera.lookAt(this.p[0] + Math.sin(yaw) * flat, this.p[1] + Math.sin(pitch), this.p[2] + Math.cos(yaw) * flat);
    const dx = this.l[0] - this.p[0], dz = this.l[2] - this.p[2];
    const len = Math.hypot(dx, dz) || 1;
    const rx = -dz / len, rz = dx / len;
    // sideways acceleration over a short window
    const h = 0.4;
    this.pos.at(u - h, this.a);
    this.pos.at(u + h, this.b);
    const lateral = ((this.a[0] + this.b[0] - 2 * this.p[0]) * rx + (this.a[2] + this.b[2] - 2 * this.p[2]) * rz) / (h * h);
    if (this.bearings) {
      const rate = (this.bearings.at(u + .35)[0] - this.bearings.at(u - .35)[0]) / .7;
      camera.rotateZ(-Math.tanh(rate) * .055);
    } else camera.rotateZ(-Math.tanh(lateral / 160) * (9 * Math.PI / 180));
    camera.fov = this.fov.at(u, this.f)[0];
    camera.updateProjectionMatrix();
  }
}
