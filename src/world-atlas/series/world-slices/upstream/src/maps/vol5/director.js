import { nextShow, chooseFilm } from './sphere.js';
import { motor } from './motor.js';
import { onBridge } from './travel.js';
import { audit, planImages } from './audit.js';
import * as T from 'three';
import { poseWedges } from '../../world/disc.js';
import { G } from '../../render/uniforms.js';
import { Travel, route, carry } from './travel.js';
import { Flight, views, worldView, overview, core, apply, Spline, PLACES } from './flight.js';
import { HUD } from './hud.js';
import { smooth, clamp, sites, roads, nearest, grade, names } from './plan.js';
import { COUNTRIES } from './meta.js';
import { lots } from './districts.js';
import { global, local } from './roads.js';
import { rotY } from '../../config.js';

const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);

export class Director {
  constructor(w, c, canvas) {
    this.world = w;
    this.camera = c;
    this.canvas = canvas;
    this.t = 0;
    this.i = 0;
    this.mode = 'auto';
    this.all = true;
    this.night = this.target = 0;
    this.keys = new Set();
    this.flight = new Flight();
    this.travel = new Travel(w);
    this.hud = new HUD();
    this.indices = Array(8).fill(0);
    this.golden = false;
    this.path = null;
    this.focus = new T.Vector3(0, -140, 0);
    this.radius = 8800;
    this.az = 0.45;
    this.el = 0.54;
    this.goal = { focus: this.focus.clone(), radius: this.radius, az: this.az, el: this.el, fov: overview.fov };
    this.placeEl = document.getElementById('place');
    this.placeTimer = 0;
    this.placeIndex = -1;
    this._v = new T.Vector3();
    this._w = new T.Vector3();
    this.plans = (i) => planImages(this, i);
    this.audit = () => audit(this);
    this.frames = views;
    this.sites = sites;
    this.lots = lots;
    this.roads = roads;
    this.route = route;
    window.setTrafficSeed = (seed) => (this.world.trafficSeed = seed >>> 0);
    window.setNight = (v) => {
      this.target = +!!v;
      this.light(this.target);
    };
    window.renderDriveAt = (t) => {
      this.mode = 'replay';
      this.light(this.target);
      this.replay(t);
      window.drawWorld(t);
    };
    window.renderGoldenAt = (t) => {
      this.poseFlight(t, true);
      window.drawWorld(t);
    };
    window.cityView = (i, k = 0, t = 20) => {
      this.t = t;
      this.select(i, k);
      this.frame(t);
      window.drawWorld(t);
    };
  }

  light(v) {
    this.night = G.uNight.value = v;
    G.uLampGain.value = 2.6 + v * 12;
    G.uSunColor.value.set(4.25, 2.88, 1.72).lerp(new T.Vector3(0.18, 0.28, 0.56), v);
  }

  showPlace(i, seconds = 2.8) {
    if (!this.placeEl || this.hud.hidden || i < 0 || i >= COUNTRIES.length) return;
    this.placeEl.textContent = COUNTRIES[i] + ' · ' + names[i];
    this.placeEl.style.opacity = '1';
    this.placeTimer = seconds;
  }

  poseFlight(t, golden = false) {
    this.t = t;
    poseWedges(this.world.wedges, t, false);
    this.travel.show(t, false, this.camera);
    this.flight.pose(t, this.camera);
    this.target = golden ? 0 : smooth(52, 59, t);
    this.light(this.target);
  }

  adopt(eye, focus, fov = this.camera.fov) {
    const d = this._w.copy(eye).sub(focus);
    this.focus.copy(focus);
    this.radius = Math.max(1.3, d.length());
    this.az = Math.atan2(d.x, d.z);
    this.el = Math.asin(clamp(d.y / this.radius, -0.999, 0.999));
    this.goal.focus.copy(focus);
    this.goal.radius = this.radius;
    this.goal.az = this.az;
    this.goal.el = this.el;
    this.goal.fov = fov;
  }

  // Hand control smoothly to damped orbit right where the camera currently sits.
  takeOver() {
    if (this.mode === 'orbit') return;
    if (this.mode === 'auto') {
      this.mode = 'orbit';
      this.world.forceShadow = true;
      return;
    }
    const cam = this.camera;
    const dir = cam.getWorldDirection(this._v);
    let reach;
    if (this.mode === 'fly' && this.path) {
      const l = this.path.look.at(ease(this.path.s));
      reach = clamp(cam.position.distanceTo(this._w.set(l[0], l[1], l[2])), 40, 6500);
    } else {
      const gd = this.world.groundDistance(cam.position);
      reach = clamp(Math.max(gd * 1.4, cam.position.length() * 0.35), 80, 4500);
    }
    const focus = cam.position.clone().addScaledVector(dir, reach);
    this.adopt(cam.position, focus, clamp(cam.fov, 40, 64));
    this.mode = 'orbit';
    this.path = null;
    this.anchor = undefined;
    this.all = this.radius > 3200;
    this.world.forceShadow = true;
  }

  orbit(v) {
    this.world.forceShadow = true;
    this.mode = 'orbit';
    this.path = null;
    let a = worldView(v, this.t);
    this.adopt(a.p, a.l, a.fov);
    apply(this.camera, a);
    this.anchor = v.w;
    this.all = v.w === undefined;
  }

  select(i, k = 0) {
    this.i = i;
    this.orbit(views(i)[k]);
    this.hud.big = false;
  }

  floorAt(p) {
    const W = this.world;
    const L = W.locate(p);
    if (W.edgeDistance(L.x, L.z) <= 0) return -Infinity;
    return Math.max(W.surfaceHeight(L.w, L.x, L.z, 2), grade(L.w, L.x, L.z), 0);
  }

  // Midpoint high enough to clear skyscrapers, hills and Mt. Rainier between two views.
  arc(a, b) {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const span = a.distanceTo(b);
    mid.y = Math.max(a.y, b.y) + span * 0.16;
    for (let k = 1; k < 20; k++) {
      this._w.copy(a).lerp(b, k / 20);
      const floor = this.floorAt(this._w);
      if (floor > mid.y - 80) mid.y = floor + 80;
    }
    return mid;
  }

  // Smooth cubic-spline eased flight through [eye, target, fov] stops in world space.
  fly(stops, seconds, { anchor = undefined, all = false } = {}) {
    const cam = this.camera;
    const here = cam.position.clone();
    let hereLook;
    if (this.mode === 'orbit' || this.mode === 'auto') {
      hereLook = this.focus.clone();
    } else if (this.mode === 'fly' && this.path) {
      const l = this.path.look.at(ease(this.path.s));
      hereLook = new T.Vector3(l[0], l[1], l[2]);
    } else {
      const dir = cam.getWorldDirection(this._v);
      hereLook = here.clone().addScaledVector(dir, Math.max(60, here.length() * 0.5));
    }
    const allStops = [[here, hereLook, cam.fov], ...stops];
    const ts = [0];
    for (let i = 1; i < allStops.length; i++) {
      ts.push(ts[i - 1] + Math.max(1, Math.sqrt(allStops[i][0].distanceTo(allStops[i - 1][0]))));
    }
    const total = ts[ts.length - 1];
    const unit = ts.map((u) => u / total);
    const last = stops[stops.length - 1];
    this.path = {
      eye: new Spline(
        unit,
        allStops.map((s) => s[0].toArray()),
      ),
      look: new Spline(
        unit,
        allStops.map((s) => s[1].toArray()),
      ),
      fov: new Spline(
        unit,
        allStops.map((s) => [s[2]]),
      ),
      s: 0,
      seconds: Math.max(0.25, seconds),
      lastLook: last[1].clone(),
      lastFov: last[2],
      anchor,
      all,
    };
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.mode = 'fly';
    this.all = all;
    this.world.forceShadow = true;
  }

  flyTo(v, seconds = null, cityIndex = null) {
    const here = this.camera.position.clone();
    const est = worldView(v, this.t);
    const span = here.distanceTo(est.p);
    const dur = seconds ?? clamp(1.4 + span / 1800, 1.5, 3.8);
    const dest = worldView(v, this.t + dur);
    const stops = [];
    if (v === overview) {
      const mid = here.clone().lerp(dest.p, 0.36);
      mid.y = Math.max(mid.y, here.y + 460);
      stops.push([mid, dest.l.clone(), (this.camera.fov + dest.fov) * 0.5]);
    } else if (span > 240) {
      const mid = this.arc(here, dest.p);
      stops.push([mid, dest.l.clone().lerp(mid, 0.15).setY(dest.l.y), (this.camera.fov + dest.fov) * 0.5]);
    }
    stops.push([dest.p, dest.l, dest.fov]);
    if (cityIndex !== null) {
      this.i = cityIndex;
      this.hud.big = false;
      this.showPlace(cityIndex, 2.6);
    }
    this.fly(stops, dur, { anchor: v.w, all: v.w === undefined });
  }

  // Smooth dive down the nearest radial gap into the molten core.
  flyCore() {
    const c = this.camera.position;
    const bearing = Math.atan2(c.x, -c.z);
    const g = ((Math.round(bearing / (Math.PI / 4) - 0.5) % 8) + 8) % 8;
    const b = ((g + 0.5) * Math.PI) / 4;
    const ux = Math.sin(b),
      uz = -Math.cos(b);
    const gapAt = (r, y) => new T.Vector3(ux * r, y, uz * r);
    const dest = worldView(core, this.t);
    const stops = [
      [gapAt(1900, 420), gapAt(900, -80), 54],
      [gapAt(1250, 20), gapAt(520, -140), 60],
      [gapAt(580, -115), dest.l.clone(), 68],
      [dest.p, dest.l, dest.fov],
    ];
    this.fly(stops, 5.8, { anchor: undefined, all: true });
  }

  play(i = this.i) {
    this.mode = 'play';
    this.path = null;
    this.all = false;
    this.i = i;
    this.travel.spawn(i, this.t);
  }

  free() {
    this.mode = 'free';
    this.path = null;
    this.all = false;
    let v = this.camera.getWorldDirection(new T.Vector3());
    this.az = Math.atan2(v.x, v.z);
    this.el = Math.asin(clamp(v.y, -1, 1));
  }

  replay(t) {
    this.t = t;
    poseWedges(this.world.wedges, t, false);
    let r = route(t),
      p = this.travel,
      u = t / 720; // Replay follows road elevations between control points, including the two viaducts.
    let q = r.at(u),
      v = r.at(u + 0.00018).sub(r.at(u - 0.00018)),
      i = this.world.locate(q).w,
      [x, z] = local(i, q, t);
    q.y = onBridge(q, t) ? 10 : grade(i, x, z) + 0.04;
    if ([1, 5].includes(i) && Math.abs(z) < 570) q.y += 0.12 + 12 * Math.min(1, (570 - Math.abs(z)) / 148);
    p.p.copy(q);
    p.steer = 0;
    p.under = -1;
    p.yaw = Math.atan2(v.x, v.z);
    p.car = p.cars[0];
    p.turn = 0;
    p.pitch = 0.19;
    p.first = false;
    p.walk = u * r.length;
    p.speed = r.length / 720;
    this.i = this.world.locate(p.p).w;
    p.show(t, true, this.camera);
    this.camera.updateProjectionMatrix();
  }

  start() {
    this.orbit(overview);
    this.mode = 'auto';
    let c = this.canvas,
      h = this.hud,
      p = this.travel;
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      let k = e.code;
      if (['Tab', 'Space'].includes(k)) e.preventDefault();
      this.keys.add(k);
      if (e.repeat) return;
      const digit = /^(?:Digit|Numpad)([1-8])$/.exec(k);
      if (digit) {
        let i = +digit[1] - 1;
        let idx = e.shiftKey ? (this.indices[i] = (this.indices[i] % (views(i).length - 1)) + 1) : 0;
        this.flyTo(views(i)[idx], null, i);
        return;
      }
      switch (k) {
        case 'Digit0':
        case 'Numpad0':
          this.flyTo(overview, 3.0);
          break;
        case 'KeyK':
          this.flyTo(views(this.i)[views(this.i).length - 1], null, this.i);
          break;
        case 'KeyC':
          this.flyCore();
          break;
        case 'KeyF':
          if (this.mode === 'free') this.takeOver();
          else this.free();
          break;
        case 'KeyG':
          if (this.mode === 'play') this.select(this.i);
          else this.play();
          break;
        case 'Escape':
          if (h.big) h.big = false;
          else if (this.mode === 'play' || this.mode === 'replay') this.select(this.i);
          else if (this.mode !== 'orbit') this.takeOver();
          break;
        case 'KeyE':
          if (this.mode === 'play') p.interact(this.t, this.i);
          break;
        case 'KeyR':
          if (this.mode === 'play') {
            if (p.under < 0) {
              let [x, z] = local(this.i, p.p, this.t),
                s = nearest(this.i, x, z);
              p.p.copy(global(this.i, s.x, grade(this.i, s.x, s.z), s.z, this.t));
              p.yaw = rotY(this.i) + s.yaw;
              p.speed = 0;
              p.turn = 0;
            } else this.play();
          }
          break;
        case 'KeyV':
          p.first = !p.first;
          break;
        case 'KeyJ':
          nextShow();
          break;
        case 'KeyU':
          chooseFilm();
          break;
        case 'KeyN':
          if (this.mode === 'tour') this.free();
          this.target = this.target > 0.5 ? 0 : 1;
          break;
        case 'KeyT':
          this.mode = 'tour';
          this.t = 0;
          this.path = null;
          this.placeIndex = -1;
          this.golden = e.shiftKey;
          break;
        case 'KeyB':
          this.mode = 'replay';
          this.path = null;
          this.t = 0;
          this.all = false;
          break;
        case 'Tab':
          h.big = !h.big;
          break;
        case 'KeyH':
          h.help = !h.help;
          break;
        case 'KeyP':
          h.hidden = !h.hidden;
          break;
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    c.oncontextmenu = (e) => e.preventDefault();
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId);
      if (this.mode === 'play' && e.pointerType === 'mouse') {
        c.requestPointerLock?.()?.catch(() => {});
        return;
      }
      if (this.mode === 'auto' || this.mode === 'tour' || this.mode === 'fly') this.takeOver();
    };
    c.onpointermove = (e) => {
      if (!e.buttons && document.pointerLockElement !== c) return;
      let dx = e.movementX,
        dy = e.movementY;
      if (this.mode === 'play') {
        p.turn -= dx * 0.003;
        p.pitch = clamp(p.pitch + dy * 0.003, -0.92, 1.16);
      } else if (this.mode === 'free') {
        this.az -= dx * 0.003;
        this.el = clamp(this.el - dy * 0.003, -1.55, 1.55);
      } else if (this.mode === 'orbit') {
        const g = this.goal;
        if (e.buttons === 2 || e.shiftKey) {
          g.focus.addScaledVector(
            this._v.set(1, 0, 0).applyQuaternion(this.camera.quaternion),
            -dx * g.radius * 0.0011,
          );
          g.focus.addScaledVector(
            this._v.set(0, 1, 0).applyQuaternion(this.camera.quaternion),
            dy * g.radius * 0.0011,
          );
        } else {
          g.az -= dx * 0.0045;
          g.el = clamp(g.el + dy * 0.004, -1.5, 1.54);
        }
      }
    };
    c.addEventListener(
      'wheel',
      (e) => {
        if (this.mode === 'play' || this.mode === 'free') return;
        e.preventDefault();
        if (this.mode === 'auto' || this.mode === 'tour' || this.mode === 'fly') this.takeOver();
        if (this.mode === 'orbit') {
          const step = clamp(e.deltaY * (e.deltaMode === 1 ? 33 : 1), -240, 240);
          this.goal.radius = clamp(this.goal.radius * Math.exp(step * 0.0014), 1.3, 18000);
        }
      },
      { passive: false },
    );
  }

  frame(t, dt = 0) {
    let cam = this.camera,
      p = this.travel,
      old = this.t;
    this.t = t;
    poseWedges(this.world.wedges, t, false);
    if (this.mode !== 'play' && document.pointerLockElement) document.exitPointerLock();
    if (this.mode === 'tour') {
      this.poseFlight(t, this.golden);
      this.i = this.world.locate(cam.position).w;
      let pi = -1;
      for (let k = 0; k < PLACES.length; k++) if (t >= PLACES[k][0]) pi = PLACES[k][1];
      if (pi !== this.placeIndex) {
        this.placeIndex = pi;
        if (pi >= 0) this.showPlace(pi, 2.8);
      }
    } else {
      this.light(this.night + (this.target - this.night) * (dt > 0 ? 1 - Math.exp(-dt * 3) : 1));
      if (this.mode === 'replay') this.replay(t);
      else {
        if (this.mode === 'fly' && this.path) {
          const f = this.path;
          f.s = Math.min(1, f.s + dt / f.seconds);
          const e = ease(f.s);
          const pos = f.eye.at(e),
            look = f.look.at(e),
            fov = f.fov.at(e)[0];
          cam.position.set(pos[0], pos[1], pos[2]);
          cam.up.set(0, 1, 0);
          cam.lookAt(look[0], look[1], look[2]);
          cam.fov = fov;
          if (f.s >= 1) {
            this.adopt(cam.position, f.lastLook, f.lastFov);
            this.anchor = f.anchor;
            this.all = f.all;
            this.mode = 'orbit';
            this.path = null;
          }
        } else if (this.mode === 'orbit' || this.mode === 'auto') {
          const g = this.goal;
          if (this.mode === 'auto') {
            g.az += dt * 0.028;
            this.az = g.az;
          }
          if (this.anchor !== undefined) {
            let [x, z] = local(this.anchor, this.focus, old);
            this.focus.copy(global(this.anchor, x, this.focus.y, z, t));
            let [gx, gz] = local(this.anchor, g.focus, old);
            g.focus.copy(global(this.anchor, gx, g.focus.y, gz, t));
          }
          const k = dt > 0 ? 1 - Math.exp(-dt * 9) : 1;
          this.az += (g.az - this.az) * k;
          this.el += (g.el - this.el) * k;
          this.radius *= Math.pow(g.radius / this.radius, k);
          this.focus.lerp(g.focus, k);
          cam.fov += (g.fov - cam.fov) * (dt > 0 ? 1 - Math.exp(-dt * 5) : 1);
          cam.position.setFromSphericalCoords(this.radius, Math.PI / 2 - this.el, this.az).add(this.focus);
          cam.up.set(0, 1, 0);
          cam.lookAt(this.focus);
        } else if (this.mode === 'free') {
          let f = new T.Vector3(
              Math.sin(this.az) * Math.cos(this.el),
              Math.sin(this.el),
              Math.cos(this.az) * Math.cos(this.el),
            ),
            right = new T.Vector3(-Math.cos(this.az), 0, Math.sin(this.az)),
            key = (a) => +this.keys.has('Key' + a),
            speed = dt * (this.keys.has('ShiftLeft') ? 320 : 48);
          cam.position
            .addScaledVector(f, speed * (key('W') - key('S')))
            .addScaledVector(right, speed * (key('D') - key('A')));
          cam.position.y += speed * (key('E') - key('Q'));
          cam.up.set(0, 1, 0);
          cam.lookAt(cam.position.clone().add(f));
          this.i = this.world.locate(cam.position).w;
        } else if (this.mode === 'play') {
          p.tick(dt, t, this.keys);
          this.i = this.world.locate(p.p).w;
        }
        p.show(t, this.mode === 'play', cam);
      }
    }
    cam.updateProjectionMatrix();
    if (this.placeEl) {
      if (this.hud.hidden) {
        this.placeEl.style.opacity = '0';
        this.placeTimer = 0;
      } else if (this.placeTimer > 0 && (this.placeTimer -= dt) <= 0) {
        this.placeEl.style.opacity = '0';
      }
    }
    const moving = (this.mode === 'play' || this.mode === 'replay') && p.car;
    this.world.prefetch = moving ? { x: Math.sin(p.yaw) * p.speed * 2.5, z: Math.cos(p.yaw) * p.speed * 2.5 } : null;
    motor(this);
    this.hud.draw(this);
  }

  update(dt) {
    let t = this.t + dt;
    if (this.mode === 'tour' && t >= 120) {
      this.orbit(overview);
      this.mode = 'auto';
      t = 120;
    }
    this.frame(t, dt);
    return t;
  }
}
