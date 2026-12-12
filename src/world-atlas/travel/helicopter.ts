import type { Vec } from '../../slime/types';
import { tr as l, inside } from '../core/catalog';
import { helix } from '../models/helix';
import { FlightPanel } from '../ui/heli';
import { clamp, ease, ground, landing, offset, padAt, sector, type Pad } from './airspace';
import type { WorldAtlas } from './atlas';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function blend(a: Vec, b: Vec, t: number, h = 0): Vec {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t) + 4 * t * (1 - t) * h, mix(a[2], b[2], t)];
}
const up: Vec = [0, 1, 0];
const doorAngle = 1.87;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export class Helicopter {
  readonly model: ReturnType<typeof helix>;
  panel!: FlightPanel;
  phase: 'pickup' | 'cruise' | 'landing' | 'depart' = 'pickup';
  elapsed = 0;
  position: Vec;
  heading: number;
  private speed = 0;
  private side = 0;
  private climb = 0;
  private steer = 0;
  private roll = 0;
  private pitch = 0;
  private view = 0;
  private look = 0;
  private warned = '';
  private approach: Vec;
  private duration = 0;
  private oldArm: number;
  private oldPitch: number;
  private nextDisplay = 0;
  private startYaw: number;
  private arm = 8;
  private target: Vec;
  private orbit = doorAngle;
  private tilt = 0.16;
  private closeup = 0;
  private seat: Vec = [0, 0, 0];
  constructor(
    private a: WorldAtlas,
    private pad: Pad,
  ) {
    const { s, stage } = a;
    this.oldArm = s.arm;
    this.oldPitch = s.pitch;
    this.startYaw = s.yaw;
    this.heading = pad.yaw;
    this.position = this.approach = pad.origin;
    this.target = [...pad.feet];
    this.model = helix(stage);
    stage.world.wedges[a.region!.i].group.add(this.model.root);
    s.velocity = [0, 0, 0];
    s.keys.clear();
    s.setGardenWalk(null);
    s.attachDeck([...(pad.start ?? pad.feet)], up);
  }
  mount() {
    this.panel = new FlightPanel(
      this.a.hud,
      () => this.land(),
      () => this.changeView(),
    );
    this.nextDisplay = 0;
  }
  changeView() {
    if (this.phase !== 'cruise') return;
    this.view = (this.view + 1) % 3;
    this.a.s.yaw = this.heading;
    this.a.s.pitch = 0.23;
  }
  land() {
    if (this.phase !== 'cruise') return;
    const a = this.a,
      pad = landing(a, this.position, this.heading);
    if (!pad) {
      a.game.ui.toast(
        l(
          '下方没有平坦空地，移到开阔的陆地再按 9',
          'No clear landing nearby. Move over open land and press 9.',
        ),
        2800,
      );
      return;
    }
    this.pad = pad;
    this.approach = this.position;
    this.duration = clamp(Math.sqrt(this.position[1] - pad.origin[1]) * 0.42, 1.45, 5.8);
    this.setPhase('landing');
    this.view = 0;
    this.speed = this.side = this.climb = this.steer = 0;
  }
  private setPhase(phase: Helicopter['phase']) {
    this.phase = phase;
    this.elapsed = 0;
    this.panel.reset();
    this.nextDisplay = 0;
  }
  private cruise(dt: number) {
    const a = this.a,
      s = a.s,
      p = this.panel;
    const key = (k: string) => p.pressed(k);
    const turn = clamp(key('KeyA') - key('KeyD') - p.stick[0], -1, 1);
    const f = clamp(key('KeyW') - key('KeyS') + p.stick[1], -1, 1),
      x = key('KeyE') - key('KeyQ');
    const y = key('Space') - key('KeyC');
    const boost = key('ShiftLeft') || key('ShiftRight');
    const alpha = 1 - Math.exp(-dt * 4.8);
    this.steer = mix(this.steer, turn, alpha);
    const delta = this.steer * 1.54 * dt;
    this.heading += delta;
    s.yaw += delta;
    const rate = (boost ? 109 : 39) / Math.max(1, Math.hypot(f, x));
    this.speed = mix(this.speed, rate * f, alpha);
    this.side = mix(this.side, rate * 0.67 * x, alpha);
    this.climb = mix(this.climb, y * (boost ? 55 : 20), alpha);
    this.pitch = mix(this.pitch, clamp(-this.speed * 0.0036, -0.19, 0.13), alpha);
    this.roll = mix(this.roll, this.steer * 0.22 - this.side * 0.003, alpha);
    this.warned = '';
    const range = Math.hypot(this.speed, this.side) * dt;
    const steps = Math.max(1, Math.ceil(range / 0.95));
    const gap = a.stage.G.uOffset.value;
    let minHeight = -500;
    for (let i = 0; i < steps; i++) {
      const q = offset(this.position, this.heading, (this.side * dt) / steps, 0, (-this.speed * dt) / steps);
      const next = sector(q, a.region!, gap);
      if (!next) {
        this.warned = l('已到外缘 · 请转向', 'Outer rim · turn back');
        this.speed = this.side = 0;
        break;
      }
      if (next.r !== a.region) {
        this.heading += next.turn;
        s.yaw += next.turn;
        a.enter(next.r);
        a.stage.world.wedges[next.r.i].group.add(this.model.root);
        a.move(next.p);
        this.position = next.p;
      }
      const [u, h, v] = next.p;
      const floor = ground(a, u, v);
      const limit = floor === null ? 6 : floor + 4.5;
      minHeight = Math.max(minHeight, limit);
      if (limit > h + 1 || a.s.world.cast([u, h + 0.85, v], [u, h + 2.4, v], 1.6)) {
        this.warned = l('前方有障碍 · 请爬升', 'Obstacle · climb');
        this.speed = this.side = 0;
        break;
      }
      this.position = next.p;
    }
    const pos = this.position;
    // Ease up in advance of hills. High towers stop horizontal motion until the pilot climbs.
    const probe = offset(pos, this.heading, this.side * 0.16, 0, -this.speed * 0.16);
    const ahead = ground(a, probe[0], probe[2]);
    const rise = ahead === null ? 0 : clamp((ahead + 7 - pos[1]) * 4, 0, 34);
    pos[1] = Math.min(
      3900,
      Math.max(Math.min(minHeight, pos[1] + dt * 38), pos[1] + dt * (rise + this.climb)),
    );
    if (!inside(a.region!, pos[0], pos[2])) this.warned = l('裂隙上空 · 禁降', 'Over the gap · no landing');
    this.look = wrap(s.yaw - this.heading);
    this.orbit += wrap(this.look + (this.view === 1 ? 1.98 : 0) - this.orbit) * (1 - Math.exp(-dt * 5));
    this.tilt = mix(this.tilt, clamp(s.pitch + 0.1, 0.07, 1.21), alpha);
    this.closeup = mix(this.closeup, this.view === 2 ? 1 : 0, alpha);
    this.arm = mix(this.arm, clamp(s.arm, 9, 25) + Math.abs(this.speed) * 0.025, alpha);
  }
  tick(dt: number) {
    const a = this.a,
      s = a.s,
      pad = this.pad;
    const t = (this.elapsed += dt);
    let open = 0,
      board = 1,
      squash = 0,
      title = '';
    let alt: number | null = 0;
    if (this.phase === 'cruise') {
      this.cruise(dt);
      const [x, y, z] = this.position;
      const base = ground(a, x, z);
      alt = base === null ? null : y - base;
      title =
        this.warned ||
        (this.view === 2
          ? l('全景', 'Panorama')
          : this.view === 1
            ? l('侧览', 'Side view')
            : Math.hypot(this.speed, this.side, this.climb) < 0.7
              ? l('悬停', 'Hover')
              : l('巡航', 'Cruise'));
    } else if (this.phase === 'pickup') {
      const descend = 1 - ease(t / 1.82),
        lift = ease((t - 3.62) / 1.96);
      alt = descend * 13 + lift * 23;
      this.position = offset(pad.origin, this.heading, 0, alt, descend * 4);
      this.pitch = 0.105 * descend - 0.09 * Math.sin(lift * Math.PI);
      this.roll = -0.095 * descend;
      open = ease((t - 1.26) / 0.62) * (1 - ease((t - 3.17) / 0.51));
      board = clamp((t - 2.07) / 1.07);
      const turn = ease((t - 3.36) / 2.22);
      const start = wrap(this.startYaw - this.heading);
      this.orbit = mix(start + wrap(doorAngle - start) * ease(t / 1.87), 0, turn);
      this.tilt = mix(0.17, 0.33, turn);
      this.arm = mix(7.2 + descend * 4.6, 13, turn);
      title =
        t < 1.85 ? l('正在接机', 'Arriving') : t < 3.65 ? l('登机', 'Boarding') : l('升空', 'Lifting off');
      if (t >= 5.58) {
        s.yaw = this.heading;
        s.arm = 13;
        s.pitch = 0.23;
        this.setPhase('cruise');
      }
    } else if (this.phase === 'landing') {
      const f = ease(t / this.duration);
      this.position = blend(this.approach, pad.origin, f);
      alt = this.position[1] - pad.origin[1];
      this.roll *= Math.exp(-dt * 6);
      this.pitch *= Math.exp(-dt * 6);
      this.orbit += wrap(doorAngle - this.orbit) * (1 - Math.exp(-dt * 2.3));
      this.tilt = mix(this.tilt, 0.17, dt * 3);
      this.closeup *= Math.exp(-dt * 6);
      this.arm = mix(this.arm, 7.4, dt * 3);
      if (t >= this.duration) {
        const check = padAt(a, pad.origin[0], pad.origin[2], pad.yaw);
        if (!check || Math.abs(check.feet[1] - pad.feet[1]) > 0.28) {
          a.game.ui.toast(l('落点被占用，重新升空', 'Landing blocked. Climbing again.'), 2400);
          this.setPhase('cruise');
        } else this.setPhase('depart');
      }
      title = l('降落', 'Landing');
    } else {
      board = 1 - clamp((t - 0.53) / 1.08);
      open = ease(t / 0.45) * (1 - ease((t - 1.76) / 0.46));
      alt = 17 * ease((t - 2.08) / 1.7);
      this.position = offset(pad.origin, this.heading, 0, alt, -alt * 0.47);
      title = board > 0 ? l('下机', 'Disembarking') : l('再会', 'Farewell');
      if (t > 3.45) {
        a.flight(false);
        return;
      }
    }
    // The same two arcs are used in reverse when alighting. Feet meet the step
    // between arcs, leaving a short compression and a second push-off.
    const root = this.model.root;
    root.position.fromArray(this.position);
    if (this.phase === 'cruise') root.position.y += 0.08 * Math.sin(a.time * 2.3);
    root.rotation.set(this.pitch, this.heading, this.roll, 'YXZ');
    this.model.animate(a.time, open, alt ?? 10);
    const point = (x: number, y: number, z: number): Vec =>
      new a.stage.T.Vector3(x, y, z).applyQuaternion(root.quaternion).add(root.position).toArray();
    this.seat = point(0, 1.22, -0.58);
    const step = point(1.41, 0.515, -0.46);
    const hop = this.phase === 'pickup' && pad.start ? ease((t - 1.02) / 0.8) : 1;
    const feet = hop < 1 ? blend(pad.start!, pad.feet, hop, 0.74) : pad.feet;
    const pos =
      board < 0.46
        ? blend(feet, step, ease(board / 0.46), 0.38)
        : blend(step, this.seat, ease((board - 0.51) / 0.49), 0.29);
    if (board > 0 && board < 1) squash = 0.21 * Math.cos(board * 4 * Math.PI);
    if (this.phase === 'pickup' && t >= 1.86 && t < 2.07) squash = 0.21 * ease((t - 1.86) / 0.21);
    if (this.phase === 'pickup' && t >= 3.14 && t < 3.48) squash = 0.21 * (1 - ease((t - 3.14) / 0.34));
    if (this.phase === 'depart' && t >= 1.61 && t < 1.88) squash = 0.21 * (1 - ease((t - 1.61) / 0.27));
    a.stage.boardSquash = squash;
    a.stage.boardScale = 1 + 0.34 * ease((board - 0.7) / 0.3);
    s.attachDeck(pos, up);
    const framing =
      this.phase === 'pickup' ? ease(t / 1.66) : this.phase === 'depart' ? 1 - ease((t - 1.8) / 1.23) : 1;
    this.target = blend(feet, offset(this.position, this.heading, 0.88 * (1 - board), 1.51, 0), framing);
    if (this.phase === 'pickup' && t < 1.82) this.target[1] -= alt! * framing * 0.67;
    if (this.phase === 'depart') {
      this.target[1] += 0.53 * (1 - framing);
      s.yaw = this.heading + this.orbit;
      s.arm = this.oldArm;
      s.pitch = this.oldPitch;
    }
    if (a.time >= this.nextDisplay) {
      this.nextDisplay = a.time + 0.08;
      this.panel.show(
        l('露滴号', 'Dewdrop') + '  ·  ' + title,
        this.phase === 'cruise',
        Math.hypot(this.speed, this.side),
        alt,
        this.heading + Math.PI / 2 - (a.region!.i * Math.PI) / 4,
      );
    }
  }
  camera() {
    const { s, ctx } = this.a,
      cam = ctx.camera;
    const az = this.heading + this.orbit,
      tilt = this.tilt;
    const aspect = Math.min(1, innerWidth / innerHeight);
    const dist = this.arm * (1 + 0.83 * (1 - aspect));
    const pivot = this.target;
    let eye = offset(pivot, az, 0, Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    const hit = s.world.cast(pivot, eye, 0.16, true);
    if (hit) eye = blend(pivot, eye, Math.max(0.05, hit.t - 0.025));
    const focus = offset(pivot, az, 0, 0.26, -0.26);
    const panoramic = offset(pivot, az, 0, 2.55, -4.3);
    const look = offset(panoramic, az, 0, -Math.sin(tilt) * 10, -Math.cos(tilt) * 10);
    const transition =
      this.phase === 'pickup'
        ? ease(this.elapsed / 0.89)
        : this.phase === 'depart'
          ? 1 - ease((this.elapsed - 2.12) / 1.33)
          : 1;
    const initial = cam.position.clone(),
      rotation = cam.quaternion.clone();
    // Arc above the blades when switching to or from the unobstructed view.
    cam.position.fromArray(blend(eye, panoramic, this.closeup, 2.3));
    cam.lookAt(...blend(focus, look, this.closeup));
    cam.position.lerp(initial, 1 - transition);
    cam.quaternion.slerp(rotation, 1 - transition);
    cam.updateMatrixWorld();
  }
  dispose() {
    const { s, stage } = this.a;
    this.model.dispose();
    stage.boardSquash = 0;
    stage.boardScale = undefined;
    s.arm = this.oldArm;
    s.pitch = this.oldPitch;
    s.velocity = [0, 0, 0];
    s.keys.clear();
    s.releaseDeck();
    document.body.classList.remove('wa-heli');
  }
}
