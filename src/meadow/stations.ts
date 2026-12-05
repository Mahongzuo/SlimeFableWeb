import { tools } from './chef';
import { CoopWalk, floorAt } from './coop';
import * as T from 'three';
import { models, orb, puff } from './models';
import { adult, pen, type CookingSession } from './life';
import type { LifeData } from '../life/state';
const clamp = (x: number) => Math.max(0, Math.min(1, x)),
  V = T.Vector3;
export const stationKind = (id?: string) =>
  id === 'meadow-coop' ? 'poultry' : id === 'meadow-kitchen' || id === '厨房' ? 'kitchen' : null;
const stations = new Set<Station>();
let cloud: any;
export class Station {
  group = new T.Group();
  lib: any;
  disposed = false;
  birds = new Map<number, any>();
  parts: Record<string, any> = {};
  steam: any[] = [];
  bits: any[] = [];
  bubbles: any[] = [];
  last?: CookingSession;
  constructor(
    readonly kind: string,
    readonly l: LifeData,
    readonly key: string,
  ) {
    this.group.name = 'meadow-' + kind;
    stations.add(this);
    const placeholder = orb(this.group, 0x63ae8a, 0, 0.43, 0, 0.85, 0.43, 0.55);
    models(kind).then((lib) => {
      if (!lib || this.disposed) return;
      this.lib = lib;
      placeholder.removeFromParent();
      placeholder.material.dispose();
      if (kind === 'poultry') this.group.add(lib.getObjectByName('coop').clone());
      else this.kitchen();
    });
  }
  dispose = () => {
    this.disposed = true;
    stations.delete(this);
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.userData.fx) o.material.dispose();
    });
  };
  kitchen() {
    const g = this.group,
      p = this.parts;
    for (const k of ['cart', 'pot', 'pan', 'step', 'prep', 'lid', 'spoon', 'tray', 'eggs', 'soup'])
      g.add((p[k] = this.lib.getObjectByName(k).clone()));
    // Thin wooden cutting surface set into the portable tray.
    const board = new T.Mesh(p.tray.geometry, new T.MeshStandardMaterial({ color: 0xd49b59, roughness: 0.76 }));
    board.scale.set(0.96, 0.28, 0.94);
    board.position.y = 0.02;
    board.userData.fx = true;
    p.tray.add(board);
    p.sparks = Array.from({ length: 18 }, () => {
      const m = orb(g, 0x8fffea, 0, 0, 0, 0.014);
      m.material.emissive.setHex(0x33ceac);
      m.userData.fx = true;
      return m;
    });
    p.step.visible = false;
    p.stock = orb(g, 0xf7a634, 0, 1.354, 0, 0.316, 0.012, 0.316);
    p.flame = orb(g, 0xff9316, 0, 1.113, 0, 0.207, 0.038, 0.207);
    p.flame.material.emissive.setHex(0xff8010);
    for (let i = 0; i < 15; i++) {
      const m = new T.Sprite(
        new T.SpriteMaterial({ map: (cloud ??= puff()), transparent: true, depthWrite: false, color: 0xfff7e2 }),
      );
      m.userData.fx = true;
      g.add(m);
      this.steam.push(m);
      const v = orb(g, 0xffed8c, 0, 0, 0, 0.012);
      this.bubbles.push(v);
      const b = orb(g, 0xf89b32, 0, 0, 0, 0.043, 0.031, 0.038);
      this.bits.push(b);
    }
    p.glow = orb(g, 0xffdc60, 0, 0, 0, 0.048);
    p.glow.material.emissive.setHex(0xffb036);
    for (const m of [p.stock, p.flame, p.glow, ...this.bits, ...this.bubbles]) m.userData.fx = true;
    this.cook(undefined, 0);
  }
  cook(job: CookingSession | undefined, t: number) {
    const p = this.parts;
    if (!p.lid) return;
    if (job) this.last = job;
    const j = job ?? this.last,
      s = j ? Math.max(0, Math.min(9, (t - j.start) / 1000)) : 0,
      fry = j?.fry;
    const cold = !!j && /ice|salad|sorbet/.test(j.food),
      hot = !cold && s > 2.52 && s < 7.6;
    const up = clamp(s / 0.8) - (fry ? 0 : clamp((s - 3.55) / 0.65) - clamp((s - 6) / 0.58));
    p.lid.position.set(0.67 * up, 1.422 + 0.31 * Math.sin(up * Math.PI) - 0.455 * up, -0.1 * up);
    p.lid.rotation.set(0, 0, 0.32 * Math.sin(up * Math.PI) + (!up && hot ? 0.019 * Math.sin(s * 31) : 0));
    p.pan.visible = !!fry;
    p.pot.visible = !fry;
    p.lid.visible = !fry && up < 0.98;
    p.prep.visible = s > 0.35 && s < 1.95;
    p.prep.position.set(-0.86 + 0.06 * Math.sin(s * 4), 1.105 + 0.084 * Math.abs(Math.sin(s * 14)), 0.25);
    p.stock.visible = s > 2.57 && s < 7.75 && !fry;
    p.flame.visible = hot;
    p.flame.scale.y = 0.037 + 0.009 * Math.sin(s * 31);
    const pour = clamp((s - 2) / 0.7),
      lift = clamp((s - 1.63) / 0.79),
      serve = clamp((s - 7) / 1.1);
    p.tray.visible = s < 3.42;
    p.tray.position.set(-0.85 + 0.47 * lift + 0.21 * pour, 1.005 + 0.75 * lift, -0.24 * lift + 0.28 * (1 - lift));
    p.tray.rotation.set(0, 0, -1.18 * pour);
    p.prep.rotation.x = 0;
    const reach = clamp(s / 0.74) * (1 - lift);
    p.tray.position.add(new V(0.46, 0.39, -0.48).multiplyScalar(reach));
    p.prep.position.copy(p.tray.position);
    p.prep.position.y += 0.092 + 0.084 * Math.abs(Math.sin(s * 14));
    p.spoon.scale.y = 1;
    p.spoon.visible = s > 3 && s < 8.24 && (fry || s < 3.65 || s > 6.4);
    const a = s * 5.7,
      stir = fry ? 0.19 : 0.115;
    p.spoon.position.set(
      stir * Math.sin(a) + serve * 0.58,
      (fry ? 1.23 : 1.36) + 0.035 * Math.cos(a * 2) + 0.32 * Math.sin(serve * Math.PI) - 0.26 * serve,
      stir * Math.cos(a) + 0.19 * serve,
    );
    p.spoon.rotation.set(-0.86, 0.1 * Math.cos(a), -0.42 + 0.25 * Math.sin(a));
    p.glow.visible = p.spoon.visible || (s > 0.75 && p.tray.visible);
    p.glow.position.copy(p.spoon.visible ? p.spoon.position : p.tray.position);
    p.glow.position.y += 0.08;
    p.sparks.forEach((m, i) => {
      m.visible = p.step.visible && p.glow.visible;
      const u = (s * 0.8 + i / 18) % 1;
      m.position.set(-0.56, 1.48, -0.89).lerp(p.glow.position, u);
      m.position.y += 0.23 * Math.sin(u * Math.PI);
      m.position.x += 0.035 * Math.cos(u * 17 + s * 6);
      m.scale.setScalar(0.008 + 0.011 * Math.sin(u * Math.PI));
    });
    for (const k of ['eggs', 'soup']) {
      const m = p[k];
      m.visible = s >= 7.52 && k === (fry ? 'eggs' : 'soup');
      m.position.set(0.604, 0.953 + 0.09 * Math.sin(serve * Math.PI), 0.22);
      m.scale.setScalar(0.5 + 0.5 * serve);
    }
    if (p.human) tools(p, s, !!fry);
    else {
      p.pan.rotation.y = 0;
      p.stock.position.z = p.pot.position.z = 0;
    }
    p.tray.updateMatrixWorld();
    this.bits.forEach((m, i) => {
      const u = i * 2.4,
        r = 0.049 * Math.sqrt(i),
        fall = clamp((s - 2.48 - i * 0.024) / 0.53);
      m.visible = s < 7.71;
      m.scale.set(fry ? 0.06 : 0.043, fry ? 0.021 : 0.031, fry ? 0.044 : 0.038);
      m.material.color.setHex((fry ? [0xff4521, 0xffc828, 0x77ae34] : [0xffcc26, 0xffdcb1, 0x6fbc3c])[i % 3]);
      m.position
        .set(0.77 * r * Math.cos(u), 0.041, 0.63 * r * Math.sin(u))
        .applyQuaternion(p.tray.quaternion)
        .add(p.tray.position)
        .lerp(
          new V(
            r * Math.cos(u + s),
            (fry ? 1.22 : 1.365) + (fry ? 0.14 * Math.max(0, Math.sin(a * 2 + i)) : 0),
            r * Math.sin(u + s) + p.pot.position.z,
          ),
          fall * fall,
        );
      if (i < 5 && s >= 7 && s < 8.12) {
        m.visible = true;
        m.position.copy(p.spoon.position);
        m.position.x += 0.035 * Math.cos(u);
        m.position.y += 0.036;
        m.position.z += 0.035 * Math.sin(u);
      }
      m.rotation.set(u + s, 0, fall * a);
      const b = this.bubbles[i],
        f = (s * 1.55 + i * 0.31) % 1;
      b.visible = hot && !fry;
      b.position.set(0.24 * Math.cos(u), 1.352 + 0.066 * f, 0.24 * Math.sin(u) + p.pot.position.z);
      b.scale.setScalar(0.024 * Math.sin(Math.PI * f));
      const sp = this.steam[i],
        v = (s * 0.82 + i * 0.373) % 1,
        release = Math.max(0, 1 - Math.abs(s - 6.47) * 1.6),
        served = s > 7.65;
      sp.visible = !!j && !cold && s > 2.6 && t - j.start < 14000;
      const time = t / 1000,
        w = (time * 0.7 + i * 0.373) % 1;
      sp.position.set(
        (served ? p[fry ? 'eggs' : 'soup'].position.x : 0) + (0.18 + w * 0.12) * Math.cos(u + time * 0.65),
        (served ? p[fry ? 'eggs' : 'soup'].position.y + 0.12 : 1.43) + w * (served ? 0.55 : 1.04),
        (served ? p[fry ? 'eggs' : 'soup'].position.z : p.pot.position.z) + 0.13 * Math.sin(u + time),
      );
      sp.scale.setScalar((0.15 + w * 0.46 + release * 0.36) * (served ? 0.6 : 1));
      sp.material.opacity = Math.sin(w * Math.PI) * (fry ? 0.085 : 0.23 + 0.26 * release) * (served ? 0.55 : 1);
    });
  }
  walk = new CoopWalk();
  previousTime?: number;
  flock(t: number, time: number) {
    if (!this.lib || !this.key) return;
    const c = pen(this.l, this.key, t);
    const dt = Math.max(0, time - (this.previousTime ?? time));
    this.previousTime = time;
    this.walk.update(c.birds, dt);
    for (const [id, o] of this.birds)
      if (!this.walk.birds.has(id)) {
        o.removeFromParent();
        this.birds.delete(id);
      }
    for (const v of this.walk.birds.values()) {
      const b = c.birds.find((x) => x.id === v.id);
      let o = this.birds.get(v.id);
      const k = b ? 'bird' + (b.age >= adult ? 2 : b.age >= adult * 0.5 ? 1 : 0) : o?.name;
      if (!k) continue;
      if (o?.name !== k) {
        o?.removeFromParent();
        o = new T.Group();
        o.name = k;
        for (const suffix of ['', 'head', 'leg0', 'leg1']) o.add(this.lib.getObjectByName(k + suffix).clone());
        this.group.add(o);
        this.birds.set(v.id, o);
      }
      const phase = this.walk.clock * 4 + v.id,
        step = v.walking ? Math.sin(v.stride) : 0;
      const dip = ['peck', 'feed', 'drink'].includes(v.action) ? Math.max(0, Math.sin(phase)) : 0;
      const smooth = 1 - Math.exp(-14 * dt);
      o.userData.dip = T.MathUtils.lerp(o.userData.dip ?? 0, dip, smooth);
      const bend = o.userData.dip,
        rest = v.rest || v.action === 'lay',
        floor = floorAt(v.x, v.z);
      const size = 0.61 * (v.away ? clamp((1.83 - v.z) / 0.28) : 1);
      o.position.set(v.x, floor, v.z);
      o.rotation.y = v.angle;
      o.scale.set(size, size * (rest ? 0.77 : 1 + 0.012 * Math.sin(phase)), size);
      const [body, head, left, right] = o.children;
      // Pitch the body around the hips. Keep the feet planted while the beak dips.
      const pitch = bend * (v.action === 'peck' ? 0.91 : 0.27),
        hip = [0.238, 0.285, 0.325][Number(k.slice(-1))];
      body.rotation.x = pitch;
      body.position.set(0, hip * (1 - Math.cos(pitch)) - 0.044 * bend, -hip * Math.sin(pitch));
      const pivot = (head.userData.pivot ??= head.position.clone());
      head.position
        .copy(pivot)
        .applyAxisAngle(new V(1, 0, 0), pitch)
        .add(body.position);
      head.rotation.x = rest ? 0.55 : pitch + bend * 0.72 + 0.06 * step;
      for (const [i, leg] of [left, right].entries()) {
        const s = i ? step : -step;
        leg.rotation.x = 0.36 * s;
        const home = (leg.userData.home ??= leg.position.clone());
        const side = home.x * size,
          forward = (0.045 - 0.065 * s) * size;
        const y = floorAt(
          v.x + side * Math.cos(v.angle) + forward * Math.sin(v.angle),
          v.z - side * Math.sin(v.angle) + forward * Math.cos(v.angle),
        );
        leg.position.y = home.y + 0.042 * Math.max(0, s) + (y - floor) / Math.max(0.25, o.scale.y);
      }
      o.userData.action = v.action;
    }
    const n = Math.min(
      6,
      c.birds.reduce((s, b) => {
        const o = this.walk.birds.get(b.id);
        return s + Math.max(0, b.eggs - Number(!!(o?.lay || o?.path.includes('nest'))));
      }, 0) + Number(!!c.nest),
    );
    for (let i = 0; i < 6; i++) {
      let e = this.parts[i];
      if (!e && i < n) {
        e = this.parts[i] = this.lib.getObjectByName('egg').clone();
        this.group.add(e);
        e.visible = false;
        e.position.set(1.38 + (i % 3) * 0.14, 0.262, -0.63 + Math.floor(i / 3) * 0.14);
      }
      if (e) {
        if (!e.visible && i < n) e.userData.laid = time;
        e.visible = i < n;
        const u = Math.min(1, (time - (e.userData.laid ?? -10)) / 0.65);
        e.position.y = 0.295 + 0.14 * Math.sin(u * Math.PI);
        e.rotation.z = 0.32 * Math.sin(u * Math.PI * 4) * (1 - u);
      }
    }
  }
}
export function station(l: LifeData, key: string) {
  return [...stations].find((s) => s.l === l && s.key === key);
}
export function animateStations(scene: any, t: number, time: number) {
  for (const s of stations) {
    let root = s.group;
    while (root.parent) root = root.parent;
    if (root !== scene) continue;
    if (s.kind === 'poultry') s.flock(t, time);
    else s.cook(s.l.meadow?.jobs[s.key], t);
  }
}
