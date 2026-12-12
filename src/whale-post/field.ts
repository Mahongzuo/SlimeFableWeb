import type { SlimeCharacter } from '../slime/character';
import type { Vec } from '../slime/types';
import type { LifeData } from '../life/state';
import type { Interactable } from '../zones/types';
import { beijingDay } from '../life/clock';
import {
  world,
  local,
  dist,
  nameOf,
  l,
  read,
  mark,
  record,
  area,
  decorations,
  stories,
  relics,
  type Pair,
  type Site,
} from './book';
import { Kit, aqua, gold, cream, red, wood, lantern, villager, sin, cos, tau } from './kit';

export interface Host {
  slime: SlimeCharacter;
  life: LifeData;
  save: () => void;
  toast: (msg: string, ms: number) => void;
  preparePier: () => void;
  home: () => void;
  boost: () => void;
  sync: () => void;
  track: (id: string) => void;
  sound: (note: number) => void;
}
export const zero: Vec = [0, 0, 0];
export class Field extends Kit {
  ticks: ((dt: number, t: number) => void)[] = [];
  spots: Interactable[] = [];
  active = false;
  elapsed = 0;
  day = beijingDay();
  clock = 0;
  night = 0;
  sun = 0;
  p: Vec = [0, 0, 0];
  hint = '';
  target?: Vec;
  finishAt = -100;
  tipFor = 0;
  reward = 0;
  ride = false;
  diving = false;
  id = this.s.id;
  get life() {
    return this.host.life;
  }
  get actor() {
    return this.host.slime;
  }
  get clear() {
    return !!read(this.life, 'paid/' + this.id);
  }
  get speed() {
    const v = this.actor.velocity;
    return Math.hypot(v[0], v[2]);
  }
  private readonly pointAtTarget: (t: number) => void;
  constructor(
    s: Site,
    public host: Host,
  ) {
    super(s);
    this.root.position.fromArray(s.at);
    this.root.rotation.y = (-s.dir * Math.PI) / 2;
    this.root.name = 'Whale Post · ' + s.id;
    const pointer = this.part();
    pointer.hoop(aqua, 0, 0.17, 0, 2.3, true);
    pointer.draw('gem', gold, 0, 2, 0, 0.5, 0.94, 0.5, 0, 0, 0, 1);
    this.pointAtTarget = (t) => {
      const v = this.target;
      pointer.root.visible = !!v;
      if (v) {
        pointer.root.position.set(v[0], v[1] + 0.09 * sin(t * 3), v[2]);
        pointer.root.rotation.y = t;
      }
    };
  }
  tick(cb: (dt: number, t: number) => void) {
    this.ticks.push(cb);
  }
  update(dt: number, night: number, sun: number) {
    this.p = local(this.s, this.actor.position);
    this.clock += dt;
    this.animate(this.clock);
    this.night = night;
    this.sun = sun;
    if (this.active) this.elapsed += dt;
    this.hint = '';
    this.target = undefined;
    for (const fn of this.ticks) fn(dt, this.clock);
    this.pointAtTarget(this.clock);
  }
  spot(p: Vec, title: () => string, act: () => void, enabled = () => true, radius = 2.15, sub?: () => string) {
    const id = 'whale-' + this.id + '-' + this.spots.length;
    const spot: Interactable = {
      id,
      radius,
      position: world(this.s, ...p),
      act: () => {
        if (enabled()) act();
      },
      prompt: () =>
        enabled() ? { title: title(), sub: sub?.() ?? l('F 或轻触互动', 'F or tap to interact') } : null,
    };
    this.spots.push(spot);
    return spot;
  }
  near(p: Vec, r = 1.7, h = 2) {
    return dist(this.p, p) < r && Math.abs(this.p[1] - p[1]) < h;
  }
  clone(p: Vec, r = 1.55) {
    const a = this.actor,
      q = world(this.s, ...p);
    return (
      a.latest?.generation === a.generation &&
      a.latest.shots.some(
        (v) => v.phase === 'active' && dist(v.center, q) < r && Math.abs(v.center[1] - q[1]) < 1.5,
      )
    );
  }
  pad(p: Vec, r = 2.6) {
    this.pipe(wood, p[0], p[1] + 0.09, p[2], r, 0.22);
    this.hoop(gold, p[0], p[1] + 0.22, p[2], r * 0.9, true);
    const glow = this.part(...p);
    glow.orb(aqua, 0, 0.25, 0, r * 0.76, 0.15, r * 0.76, 1);
    this.tick(() => (glow.root.visible = this.clone(p) || this.near(p, r * 0.48, 0.8)));
  }
  goal(p: Vec, text: string) {
    this.target = p;
    this.hint = text;
  }
  clue(text: string, ms = 3600) {
    this.host.toast(text, ms);
  }
  keep(key: string, n = 1) {
    if (mark(this.life, key, n)) this.host.save();
  }
  start(reset: () => void, line: Pair, who: Pair, color = red, where: Vec = zero) {
    const [x, y, z] = where;
    const person = this.part(x - 1.35, y, z - 0.35);
    villager(person, color);
    this.pipe(wood, x + 1.15, y + 1, z, 0.16, 2.2);
    lantern(this, x + 1.15, y + 2.2, z, color);
    this.hoop(gold, x, y + 0.23, z, 3.4, true);
    this.tick((dt, t) => {
      person.root.position.y = y - 0.02 + 0.02 * sin(t * 3);
      person.root.rotation.y = 0.36 + 0.25 * sin(t);
      if (
        !this.active &&
        !this.ride &&
        this.clock - this.finishAt > 4 &&
        !this.hint &&
        this.near(where, 45, 24)
      )
        this.goal(where, l(...who) + ' · ' + l('靠近灯笼，按 F 或点互动', 'Approach the lantern · F or tap'));
    });
    this.spot(
      where,
      () =>
        l(...who) +
        ' · ' +
        (this.active ? l('重新开始', 'Restart') : this.clear ? l('再玩一次', 'Replay') : nameOf(this.id)),
      () => {
        this.active = true;
        this.day = beijingDay();
        this.elapsed = 0;
        this.finishAt = -100;
        reset();
        this.clue(l(...line), 4500);
      },
      () => !this.ride,
      2.4,
    );
  }
  win(score = 100) {
    if (!this.active) return;
    this.active = false;
    this.finishAt = this.clock;
    const n = (this.reward = record(
      this.life,
      this.id,
      this.elapsed,
      Math.max(1, Math.round(score)),
      this.day,
    ));
    if (this.id === 'post') decorations(this.life);
    const result = stories.includes(this.id)
      ? l(...relics[area(this.s)])
      : this.id === 'post'
        ? l('纸鸟伙伴 · 星鲸装饰', 'Courier companion · Star whale décor')
        : Math.round(score) + l(' 分', ' pts') + ' · ' + this.elapsed.toFixed(1) + 's';
    this.host.save();
    this.host.sound(4);
    this.clue(nameOf(this.id) + ' · ' + result + (n ? l(' · 贝壳 +', ' · Shells +') + n : ''), 5200);
  }
  fail(text: string) {
    this.active = false;
    this.clue(text + l(' · 回到灯笼旁重试', ' · Retry by the lantern'));
  }
  lift(speed = 10) {
    this.actor.velocity[1] = speed;
    this.actor.grounded = false;
  }
  ring(x: number, y: number, z: number, r: number, c = aqua) {
    this.hoop(c, x, y, z, r);
    for (let i = 0; i < 8; i++)
      this.draw('gem', cream, x + cos((i * tau) / 8) * r * 0.5, y + sin((i * tau) / 8) * r * 0.5, z, 0.22);
  }
  transport(label: Pair, at: Vec, open: () => boolean, path: (t: number) => Vec, seconds: number) {
    let t = 0,
      arm = 0;
    const end = () => {
      this.ride = false;
      this.actor.arm = arm;
      this.actor.atlasMove(world(this.s, at[0], at[1] + 0.2, at[2]));
    };
    this.spot(
      at,
      () => l(...label),
      () => {
        arm = this.actor.arm;
        this.actor.arm = 9;
        t = 0;
        this.ride = true;
        this.active = false;
      },
      () => open() && !this.ride,
    );
    const exit = this.spot(
      at,
      () => l('结束观光', 'End ride'),
      end,
      () => this.ride,
      3,
    );
    this.tick((dt) => {
      if (!this.ride) return;
      if (dist(this.actor.position, this.s.at) > 54) {
        this.ride = false;
        this.actor.arm = arm;
        return;
      }
      t += dt;
      if (t >= seconds) {
        end();
        return;
      }
      const p = world(this.s, ...path(t / seconds));
      this.actor.position = p;
      this.actor.velocity = [0, 0, 0];
      exit.position = p;
    });
    return () => (this.ride ? t / seconds : 0);
  }
}
