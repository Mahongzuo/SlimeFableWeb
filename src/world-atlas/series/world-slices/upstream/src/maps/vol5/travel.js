import * as T from 'three';
import { rotY } from '../../config.js';
import { grade, inside, loop, nearest, sites, entrances, clamp } from './plan.js';
import { global, local, bridge } from './roads.js';
import { cavityFrame } from '../../world/countries/common.js';
import { upperRoad } from './quarters.js';
import { deckHeight } from './landscape.js';
import { person, playerCar, models } from './vehicles.js';
const V = T.Vector3;
export function route(t) {
  let p = [];
  for (let i = 0; i < 8; i++) for (let [x, z] of loop(i)) p.push(global(i, x, grade(i, x, z), z, t));
  p.push(p[0]);
  let lens = [0];
  for (let j = 1; j < p.length; j++) lens.push(lens[j - 1] + p[j].distanceTo(p[j - 1]));
  let length = lens.at(-1);
  return {
    length,
    p,
    lens,
    at(u) {
      let d = (((u % 1) + 1) % 1) * length,
        j = lens.findIndex((v) => v > d);
      return p[j - 1].clone().lerp(p[j], (d - lens[j - 1]) / (lens[j] - lens[j - 1]));
    },
  };
}
export function onBridge(p, t) {
  let i = (Math.round((Math.atan2(p.x, -p.z) * 4) / Math.PI) + 8) % 8;
  for (let k of [i, (i + 7) % 8]) {
    let b = bridge(k, t),
      v = p.clone().sub(b.a),
      u = v.dot(b.v) / b.length,
      d = v.dot(b.n);
    if (u >= 0 && u <= 1 && Math.abs(d) < 13) return { i: k, u, d, b };
  }
  return null;
}
export function carry(p, a, t) {
  let q = onBridge(p, a);
  if (q) {
    let b = bridge(q.i, t);
    return b.a.clone().lerp(b.b, q.u).addScaledVector(b.n, q.d).setY(p.y);
  }
  let i = (Math.round((Math.atan2(p.x, -p.z) * 4) / Math.PI) + 8) % 8,
    [x, z] = local(i, p, a);
  return global(i, x, p.y, z, t);
}
// Index shared static footprints for character, vehicle and camera queries.
export function blocked(w, i, x, z, y, r) {
  w.collisionGrid ??= [];
  if (!w.collisionGrid[i]) {
    let cells = (w.collisionGrid[i] = new Map());
    for (let b of w.colliders[i]) {
      let R = b.r + 2;
      for (let u = Math.floor((b.x - R) / 64); u <= Math.floor((b.x + R) / 64); u++)
        for (let v = Math.floor((b.z - R) / 64); v <= Math.floor((b.z + R) / 64); v++) {
          let k = u * 512 + v;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push(b);
        }
    }
  }
  for (let b of w.collisionGrid[i].get(Math.floor(x / 64) * 512 + Math.floor(z / 64)) || []) {
    let a = x - b.x,
      d = z - b.z;
    if (y > b.top || Math.abs(a) > b.r + r || Math.abs(d) > b.r + r) continue;
    if (
      b.round
        ? Math.hypot(a, d) < b.r + r
        : Math.abs(a * b.c - d * b.s) < b.hw + r && Math.abs(a * b.s + d * b.c) < b.hd + r
    )
      return true;
  }
  return false;
}
export function floor(w, p, t, drive = false, under = -1) {
  if (under >= 0) {
    let [x, z] = local(under, p, t),
      f = cavityFrame(under),
      a = x - f.px,
      b = z - f.pz,
      d = -a * f.nx - b * f.nz,
      u = a * Math.cos(f.yaw) - b * Math.sin(f.yaw);
    return Math.abs(u) < 24 && d > 1.5 && d < 10.4 ? -44.83 : null;
  }
  let br = onBridge(p, t);
  if (br) return Math.abs(br.d) < (drive ? 7 : 10.9) ? 10 + (Math.abs(br.d) > 7.6 ? 0.14 : 0) : null;
  let i = (Math.round((Math.atan2(p.x, -p.z) * 4) / Math.PI) + 8) % 8,
    [x, z] = local(i, p, t),
    r = nearest(i, x, z);
  if (!inside(x, z, -0.2)) return null;
  let upper = upperRoad(i, x, z, p.y);
  if (upper !== null) return upper;
  if (!drive) {
    let deck = deckHeight(i, x, z, p.y);
    if (deck !== null) return deck;
  }
  if (r.d < (drive ? 7.6 : 11.46)) {
    let y = grade(i, x, z) + (r.d > 7.6 ? 0.12 : 0.04);
    return blocked(w, i, x, z, y, drive ? 0.91 : 0.33) ? null : y;
  }
  if (drive) return null;
  let y = w.ctx[i].h(x, z);
  if (y < 0.18 || blocked(w, i, x, z, y, 0.38)) return null;
  for (let s of sites[i])
    if (Math.abs(s.x - x) < 50 && Math.abs(s.z - z) < 47) {
      y = Math.max(y, s.y);
      if (['CentralPark', 'GoldenPark', 'RainierPark'].includes(s.id)) {
        let u = x - s.x,
          v = z - s.z;
        if (Math.abs(u) < 1.68 && Math.abs(v) < 16) y = s.y + 0.12 + 1.65 * Math.cos((v * Math.PI) / 32.2);
        else if ((u / 23) ** 2 + (v / 14) ** 2 < 1) return null;
      }
    }
  return y;
}
export class Travel {
  constructor(w) {
    this.w = w;
    this.avatar = person(w.ctx[0]);
    this.cars = [0, 1, 2, 3, 4, 5, 6, 2].map((k, i) => ({
      ...playerCar(w.ctx[i], k),
      i,
      x: 2685.5,
      z: -24,
      yaw: rotY(i),
    }));
    this.p = new V();
    this.speed = 0;
    this.under = -1;
    this.car = null;
    this.first = false;
    this.turn = 0;
    this.pitch = 0.19;
    this.walk = 0;
    this.last = 0;
  }
  spawn(i, t) {
    this.car = null;
    this.under = -1;
    this.speed = 0;
    this.last = t;
    this.p.copy(global(i, 2688.4, grade(i, 2688, -24) + 0.12, -24, t));
    this.yaw = rotY(i);
    this.turn = 0;
    this.pitch = 0.16;
  }
  nearby(t) {
    return this.cars.find((a) => this.park(a, t).distanceTo(this.p) < 5);
  }
  park(a, t) {
    return global(a.i, a.x, a.y ?? grade(a.i, a.x, a.z) + 0.04, a.z, t);
  }
  interact(t, i) {
    if (this.under >= 0) {
      let e = entrances[i];
      this.p.copy(global(i, e.x, e.y, e.z + 2, t));
      this.under = -1;
      return;
    }
    if (this.car) {
      let a = this.car;
      if (Math.abs(this.speed) > 1) return;
      if (onBridge(this.p, t)) return;
      let exit = null;
      for (let d of [1, -1]) {
        let p = this.p.clone().add(new V(Math.cos(this.yaw) * 2 * d, 0, -Math.sin(this.yaw) * 2 * d)),
          y = floor(this.w, p, t);
        if (y !== null && Math.abs(y - this.p.y) < 0.45) {
          exit = p.setY(y);
          break;
        }
      }
      if (!exit) return;
      a.y = this.p.y;
      a.i = i;
      [a.x, a.z] = local(i, this.p, t);
      a.yaw = this.yaw;
      this.p.copy(exit);
      this.car = null;
      this.speed = 0;
      return;
    }
    let e = entrances[i];
    if (this.p.distanceTo(global(i, e.x, e.y, e.z, t)) < 5) {
      this.under = i;
      this.p.copy(global(i, ...cavityFrame(i).pt(0, -9.83, 6), t));
      this.yaw = rotY(i) + cavityFrame(i).yaw + Math.PI;
      this.turn = 0;
      return;
    }
    let a = this.nearby(t);
    if (a) {
      this.car = a;
      this.p.copy(this.park(a, t));
      this.yaw = a.yaw;
      this.turn = 0;
      this.pitch = 0.18;
    }
  }
  move(delta, t) {
    let n = Math.max(1, Math.ceil(delta.length() / 0.16));
    delta.multiplyScalar(1 / n);
    for (let j = 0; j < n; j++) {
      for (let d of [delta, new V(delta.x, 0, 0), new V(0, 0, delta.z)]) {
        if (!d.lengthSq()) continue;
        let p = this.p.clone().add(d),
          y = floor(this.w, p, t, !!this.car, this.under);
        if (y === null || Math.abs(y - this.p.y) > 0.47) continue;
        this.p.copy(p.setY(y));
        break;
      }
    }
  }
  tick(dt, t, keys) {
    this.p.copy(carry(this.p, this.last, t));
    this.last = t;
    let f = +keys.has('KeyW') - keys.has('KeyS'),
      s = +keys.has('KeyD') - keys.has('KeyA'),
      fast = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (this.car) {
      let brake = keys.has('Space');
      this.speed = clamp(this.speed + dt * (f * (this.speed * f < 0 ? 19 : 9) - this.speed * 0.15), -11, 43);
      if (!f || brake) this.speed = Math.sign(this.speed) * Math.max(0, Math.abs(this.speed) - dt * (brake ? 29 : 2.2));
      this.yaw -= s * dt * Math.sign(this.speed) * Math.min(1.48, Math.abs(this.speed) * 0.28) * (brake ? 1.5 : 1);
      this.steer = s;
      let old = this.p.clone();
      this.move(new V(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(dt * this.speed), t);
      if (dt > 0 && old.distanceTo(this.p) < Math.abs(dt * this.speed) * 0.2) this.speed *= 0.62;
      this.walk += dt * this.speed;
    } else {
      let a = this.yaw + this.turn,
        v = new V(f * Math.sin(a) - s * Math.cos(a), 0, f * Math.cos(a) + s * Math.sin(a)).normalize();
      this.speed = v.length() * (fast ? 6 : 2.4);
      this.move(v.multiplyScalar(dt * this.speed), t);
      this.walk += this.speed * dt * 3.1;
    }
  }
  show(t, active, cam) {
    for (let a of this.cars) {
      let m = a.root,
        driving = active && a === this.car;
      m.visible = !(driving && this.first);
      m.position.copy(driving ? this.p : this.park(a, t));
      m.rotation.order = 'YXZ';
      m.rotation.y = driving ? this.yaw : a.yaw;
      let p = m.position.clone().add(new V(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y))),
        y = floor(this.w, p, t, true);
      m.rotation.x =
        (y === null ? 0 : -Math.atan(y - m.position.y)) +
        (driving ? Math.sin(this.walk * 0.42) * Math.min(0.006, Math.abs(this.speed) * 0.0003) : 0);
      m.rotation.z = driving ? (this.steer || 0) * this.speed * 0.001 : 0;
      for (let w of a.wheels) {
        w.m.rotation.x = driving ? this.walk / w.r : 0;
        w.m.rotation.y = driving && w.z > 0 ? -(this.steer || 0) * 0.39 : 0;
      }
    }
    let m = this.avatar.root;
    m.visible = active && !this.car && !this.first;
    if (!active) return;
    m.position.copy(this.p);
    m.rotation.y = this.yaw + this.turn;
    this.avatar.animate(this.walk, Math.min(1, this.speed * 0.26), t);
    let a = this.yaw + this.turn,
      dir = new V(Math.sin(a) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(a) * Math.cos(this.pitch)),
      target = this.p.clone().add(new V(0, this.car ? 1.55 : 1.57, 0));
    if (this.first) {
      cam.position.copy(target).addScaledVector(dir, this.car ? 1.12 : 0.1);
      cam.lookAt(cam.position.clone().add(dir));
    } else {
      let length = this.car ? 8.4 : 4.6,
        i = (Math.round((Math.atan2(this.p.x, -this.p.z) * 4) / Math.PI) + 8) % 8;
      for (let d = 0.35; d < length; d += 0.24) {
        let p = target.clone().addScaledVector(dir, -d),
          [x, z] = local(i, p, t);
        if (this.under < 0 && (blocked(this.w, i, x, z, p.y, 0.22) || this.w.ctx[i].h(x, z) > p.y - 0.23)) {
          length = d - 0.2;
          break;
        }
      }
      cam.position.copy(target).addScaledVector(dir, -length);
      cam.lookAt(target);
    }
    cam.fov = this.car ? 68 : 63;
  }
}
