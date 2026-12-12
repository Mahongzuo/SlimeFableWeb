import { dusk } from './surfaces';
import pathways from './trails.json';
import * as T from 'three';
import type { Vec, Box } from '../slime/types';
import type { MapMarker } from '../home/people/locations';
import type { Interactable } from '../zones/types';
import { preferences, output } from '../audio/mix';
import { area, dist, l, mark, nameOf, read, post, sites, stories, unlocked, world, type Site } from './book';
import { Field, type Host } from './field';
import {
  Kit,
  aqua,
  bird,
  blue,
  cream,
  gold,
  jade,
  pink,
  red,
  shades,
  swarm,
  tau,
  whale,
  cos,
  sin,
  roof,
  bronze,
  wood,
} from './kit';
import { cangque } from './cangque';
import { atlantis } from './atlantis';
import { harbors } from './harbors';
import { office, stop } from './secrets';

let bells: AudioContext | undefined;
export function chime(n: number) {
  if (typeof AudioContext === 'undefined' || preferences.muted || !preferences.effects) return;
  const c = (bells ??= new AudioContext());
  if (c.state === 'suspended') void c.resume();
  for (const k of [1, 2.01, 3.98]) {
    const osc = c.createOscillator(),
      gain = c.createGain(),
      t = c.currentTime;
    osc.frequency.value = [330, 392, 440, 494, 660][n % 5] * k;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.105 / k, t + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.55 / k);
    osc.connect(gain);
    gain.connect(output(c, 'effects'));
    osc.start();
    osc.stop(t + 1.6);
  }
}
function habitat(f: Field) {
  const i = area(f.s),
    bits = swarm(
      f,
      52,
      i === 1 ? 'gem' : 'leaf',
      i === 0 ? [gold, cream, pink] : i === 1 ? [aqua, cream, blue] : [red, gold, jade],
      i === 1,
    );
  let scatter = 0,
    lastWater = false;
  const lights = f.part();
  for (let j = 0; j < 23; j++) {
    const x = j - 11,
      y = 4 + 0.01 * x * x;
    const z = i === 1 ? 4 : 8;
    if (j) f.beam(wood, [x - 1, 4 + 0.01 * (x - 1) ** 2, z], [x, y, z], 0.046);
    if (j % 2 === 0) lights.orb(shades[j % 5], x, y - 0.16, z, 0.26, 0.38, 0.26, 1);
    if (j === 0 || j === 22) f.pipe(wood, x, 2.51, z, 0.14, 5.52);
  }
  f.tick((dt, t) => {
    if (f.actor.swimming !== lastWater || f.speed > 4.4) scatter = 1;
    lastWater = f.actor.swimming;
    scatter = Math.max(0, scatter - dt * 0.6);
    lights.root.scale.y = 0.99 + 0.01 * sin(t);
    lights.root.visible = f.night > 0.2 || i === 2;
    bits((j, o) => {
      const r = 3 + (j % 10) + scatter * 4,
        a = j * 2.4 + t * 0.24;
      o.position.set(cos(a) * r, 0.48 + 0.44 * sin(t * 3 + j) + scatter * (1 + (j % 5)), sin(a) * r);
      o.scale.set(0.17, 0.053, 0.1);
      o.rotation.z = sin(t * 7 + j);
    });
  });
}
export function buildField(s: Site, h: Host) {
  const f = new Field(s, h);
  if (s === post) office(f);
  else {
    if (area(s) === 0) cangque(f);
    else if (area(s) === 1) atlantis(f);
    else harbors(f);
    habitat(f);
  }
  f.finish();
  return f;
}
const pin = (s: Site) => 'whale-site-' + s.id;
export class WhalePost {
  fields = new Map<Site, Field>();
  here?: Field;
  boxes: Box[] = [];
  private mini = sites.flatMap((s) =>
    s.stops.map((v, j) => ({ s, j, site: { ...s, at: v.at, dir: 0, stops: [] } })),
  );
  private courier = new Kit(post);
  private farWhale = new Kit(post);
  private trails: Site[] = [];
  private hud = document.createElement('div');
  private distant = new Map<Site, Kit>();
  private visible = false;
  private time = 0;
  private boosted = 0;
  constructor(
    private scene: T.Scene,
    private h: Host,
  ) {
    for (const s of sites)
      for (const p of pathways[s.id as keyof typeof pathways] as Vec[]) {
        if (
          this.trails.some((v) => dist(p, v.at) < 16) ||
          sites.some((v) => dist(p, v.at) < 25) ||
          this.mini.some((v) => dist(p, v.site.at) < 9)
        )
          continue;
        this.trails.push({ ...s, at: p, stops: [] });
      }
    bird(this.courier);
    whale(this.farWhale, 32);
    this.farWhale.root.rotation.y = Math.PI / 2;
    for (const k of [this.courier, this.farWhale]) {
      scene.add(k.finish());
      k.root.visible = false;
    }
    this.hud.className = 'wp-goal';
    this.hud.dataset.i18nSkip = '';
    this.hud.hidden = true;
    document.body.append(this.hud);
    for (const s of sites) {
      const k = new Kit(s);
      k.root.position.fromArray(s.at);
      k.root.rotation.y = (-s.dir * Math.PI) / 2;
      // Keep skyline proxies at their actual positions as detail streams in.
      if (s.id === 'bell') {
        for (const d of [-1, 1]) {
          k.draw('band', roof, 0, 12, -13 + d * 1.45, 20);
          k.draw('band', bronze, 0, 12, -13 + d * 1.45, 18.36);
          for (const side of [-1, 1])
            k.beam(roof, [side * 5.9, 0.59, -13 + d * 3.56], [0, 12, -13 + d * 1.96], 0.48);
        }
        k.orb(bronze, 0, 12, -13, 3.3, 3.3, 4.42);
        k.draw('cone', red, 13, 5, 3, 11, 3, 11);
        k.pipe(wood, 13, 2, 3, 0.82, 4);
        for (let i = 0; i < 12; i++) {
          const a = (i * tau) / 12,
            x = 10 * cos(a),
            y = 12 + 10 * sin(a);
          k.beam(blue, [0, 12, -13], [x, y, -13], 0.21);
          k.draw('cap', wood, x, y - 0.934, -13, 2.12, 0.764, 2.08, Math.PI);
          k.draw('cone', shades[i % 6], x, y + 1.04, -13, 2.82, 0.86, 2.82);
        }
      } else if (s.id === 'kite') {
        for (let i = 0; i < 23; i++)
          k.orb(i % 3 ? red : gold, 4 * sin(i * 0.42), 11 + 0.2 * i, -22 - i, 2.2 - i * 0.04);
      } else if (s.id === 'flock') {
        k.orb(red, 12, 9, 5, 8.5, 10, 8.5);
        k.hoop(gold, 12, 9, 5, 8.5, true);
      } else if (s.id === 'bloom') {
        for (let i = 1; i < 16; i++) {
          const a = (i * tau) / 16,
            x = sin(a) * 14,
            z = cos(a) * 14;
          k.pipe(cream, x, 4, z, 0.65, 8);
          k.beam(bronze, [x, 8, z], [x * 0.8, 13, z * 0.8], 0.21);
          k.beam(bronze, [x * 0.8, 13, z * 0.8], [x * 0.5, 15, z * 0.5], 0.21);
        }
        k.draw('band', gold, 0, 15, 0, 14, 14, 14, 0, 0, Math.PI / 2);
      } else if (s.id === 'ray') {
        for (let i = 0; i < 10; i++) {
          const a = (i * tau) / 10;
          k.draw('gem', i % 2 ? blue : aqua, 6 * cos(a), 6, -12 + 6 * sin(a), 3, 13, 3, -0.51, a);
        }
      } else if (s.id === 'dock') {
        k.pipe(wood, 4.8, 2, -16, 0.55, 20);
        k.box(cream, 0, 9, -16, 11, 6, 0.3);
      } else if (s.id === 'firefly') {
        k.pipe(wood, 0, 6, 11, 1, 12);
        k.orb(jade, 0, 12, 11, 12, 6, 12);
      }
      if (s.id === 'ball' || s.id === 'tea' || s.id === 'cook') {
        const fair = s.id === 'ball';
        for (const side of [-1, 1])
          for (let j = 0; j < (fair ? 3 : 2); j++) {
            const x = side * (fair ? 11 : 6 - j),
              z = fair ? 5 - 9 * j : -5.5 - j * 7;
            k.box(wood, x, 1, z, 4, 2, 2.9);
            for (const d of [-1, 1])
              k.box(s.id === 'cook' ? red : roof, x + d * 1.62, 3.76, z, 3.5, 0.25, 5.4, -d * 0.41);
          }
      }
      if (s.id === 'chess' || s.id === 'tide') {
        const chess = s.id === 'chess';
        for (const d of [-1, 1])
          for (let j = 0; j < 5; j++) {
            const x = chess ? d * 10 : d * (9.5 + sin(j * 0.79) * 2.06),
              z = chess ? -13 + j * 5 : -6 - j * 5.71;
            const h = chess ? 5.7 : 4.22 + 1.45 * cos(j * Math.PI);
            k.pipe(chess && d < 0 ? '#323d45' : cream, x, h / 2, z, chess ? 2.48 : 0.87, h);
            if (!chess) k.draw('gem', blue, x, h + 0.91, z, 1.27, 1.92, 1.27);
          }
      }
      k.root.visible = false;
      scene.add(k.finish());
      this.distant.set(s, k);
    }
  }
  boost() {
    this.boosted = 90;
  }
  get open() {
    return unlocked(this.h.life);
  }
  get spots(): Interactable[] {
    return !this.visible ? [] : Array.from(this.fields.values()).flatMap((f) => f.spots);
  }
  markers(): MapMarker[] {
    const life = this.h.life;
    const markers = sites.map((s): MapMarker => {
      const known = read(life, 'visit/' + s.id),
        note = area(s) === 2 && read(life, 'bellStart') && !read(life, 'note/' + (sites.indexOf(s) - 8));
      const p = this.h.slime.position;
      const waypoint =
        s.id === 'firefly' && p[2] > -2150 && p[0] > -246 ? { destination: sites[0].at, radius: 4 } : undefined;
      return {
        id: pin(s),
        searchArea: waypoint,
        kind: 'activity',
        label: (known ? '✧ ' : '? ') + nameOf(s.id) + (note ? ' ♫' : ''),
        island: s.island,
        position: s.at,
        radius: 3,
        detail: note
          ? l('听一听灯笼附近的小铜钟。', 'Play the small bell near the lantern.')
          : known
            ? l('已发现，可再次来访。', 'Discovered. Return any time.')
            : l('外海奇遇 · 找到灯笼下的居民。', 'Outer Isles · Look for a local by the lantern.'),
      };
    });
    if (this.open)
      markers.push({
        id: pin(post),
        kind: 'travel',
        label: read(life, 'rise') ? nameOf('post') : '◌ · · ·',
        position: post.at,
        island: 'sea',
        radius: 8,
        detail: l('抵达浮台，敲响铜钟。', 'Ring the bell on the pontoon.'),
      });
    return markers;
  }
  destination(id: string) {
    return (
      sites.find((s) => pin(s) === id && read(this.h.life, 'visit/' + s.id)) ??
      (id === pin(post) && this.open ? post : undefined)
    );
  }
  arrive() {
    if (!this.open) return;
    this.h.preparePier();
    const a = this.h.slime;
    a.yaw = 0;
    a.pitch = 0.12;
    a.arm = 7;
    a.atlasMove(world(post, 0, 0.3, 1));
    this.stream(a.position);
  }
  private sync() {
    this.boxes = Array.from(this.fields.values()).flatMap((f) => f.boxes);
    this.h.sync();
  }
  private stream(p: Vec) {
    let changed = false;
    const load = (s: Site, r: number, create: () => Field) => {
      const d = dist(s.at, p),
        old = this.fields.get(s);
      if (d < r && !old) {
        const f = create();
        // Initialise animated parts even if streaming started outside the ticking radius.
        f.update(0, 0, 0);
        this.fields.set(s, f);
        this.scene.add(f.root);
        changed = true;
      } else if (old && d > r + 16) {
        if (old.diving) this.h.slime.submerged = false;
        if (old.ride) this.h.slime.arm = 6;
        old.dispose();
        this.fields.delete(s);
        changed = true;
      }
    };
    const host = { ...this.h, sync: () => this.sync() };
    for (const s of sites) {
      load(s, 114, () => buildField(s, host));
      this.distant.get(s)!.root.visible = !this.fields.has(s) && dist(p, s.at) < 355;
    }
    if (this.open) load(post, 190, () => buildField(post, host));
    for (const { s, j, site } of this.mini)
      load(site, 58, () => {
        const f = new Field(site, host);
        stop(f, s, j);
        f.finish();
        return f;
      });
    for (const s of this.trails)
      load(s, 67, () => {
        const f = new Field(s, host),
          b = f.part();
        bird(b);
        b.root.scale.setScalar(1.25);
        f.tick((dt, t) => {
          const d = dist(s.at, f.actor.position);
          b.root.position.set(
            0.6 * sin(t),
            1.64 + 0.28 * sin(3 * t) + Math.max(0, 2 - d) * 0.68,
            0.38 * cos(t),
          );
          b.root.rotation.z = 0.3 * sin(t * 3);
          b.root.rotation.y = t;
        });
        f.spot(
          [0, 0, 0],
          () => l('纸鸟驿站 · 借一阵风', 'Courier stop · Catch a breeze'),
          () => {
            this.boosted = 21;
            this.h.sound(1);
            this.h.toast(l('顺风 21 秒 · ', 'Tailwind for 21 s · ') + nameOf(s.id), 1800);
          },
          () => true,
          2.8,
        );
        f.finish();
        return f;
      });
    if (changed) this.sync();
  }
  hide() {
    this.visible = false;
    this.hud.hidden = true;
    this.courier.root.visible = false;
    this.farWhale.root.visible = false;
  }
  update(dt: number, play: boolean, sky: { daylight: number; east: number }) {
    dusk.value = 1 - sky.daylight;
    const { slime: a, life } = this.h,
      p = a.position;
    this.stream(p);
    if (!play) {
      this.hide();
      return;
    }
    this.time += dt;
    const t = this.time;
    this.visible = true;
    this.here = undefined;
    if (this.boosted > 0) {
      this.boosted -= dt;
      if (!a.swimming && a.grounded) {
        const speed = Math.hypot(a.velocity[0], a.velocity[2]);
        if (speed > 2 && speed < 8) {
          const q = a.world.moveCapsule(p, [a.velocity[0] * dt * 0.31, 0, a.velocity[2] * dt * 0.31]).position;
          const y = a.world.support(q[0], q[2], p[1] + 0.25, true);
          if (y != null && Math.abs(y - p[1]) < 0.24) {
            p[0] = q[0];
            p[2] = q[2];
            p[1] = y;
          }
        }
      }
    }
    for (const [s, f] of this.fields) {
      const d = dist(p, s.at);
      if (d > 90 && s !== post) continue;
      f.update(Math.min(dt, 0.08), 1 - sky.daylight, sky.east);
      if (!s.stops.length && s !== post) continue;
      if (d < 49) {
        this.here = f;
        if (s !== post && d < 23 && mark(life, 'visit/' + s.id)) {
          if (mark(life, 'bird'))
            this.h.toast(
              l(
                '湿透的纸鸟掉下一封信。收信人：第一次离开家的人。地址：一直往海的另一边走。',
                'A wet paper bird drops a letter. To the first-time traveller, beyond the sea.',
              ),
              7000,
            );
          else this.h.toast(l('发现 · ', 'Discovered · ') + nameOf(s.id), 2450);
          this.h.save();
        }
      }
    }
    const f = this.here;
    this.courier.root.visible = !!read(life, 'bird') && (!!f || !!read(life, 'paid/post'));
    if(this.courier.root.visible)this.courier.animate(t);
    if(this.farWhale.root.visible)this.farWhale.animate(t);
    this.courier.root.position.set(
      p[0] + 1.09 * cos(t * 0.83),
      p[1] +
        (read(life, 'paid/post')
          ? 1.42 + 0.31 * sin(t * 4)
          : 0.22 + 0.83 * Math.pow(Math.max(0, sin(t * 2.7)), 0.6)),
      p[2] + 1.08 * sin(t * 0.83),
    );
    this.courier.root.rotation.set(0.22 * sin(t * 8), -t * 0.83, 0.34 * cos(t * 6));
    this.farWhale.root.visible = !!read(life, 'paid/post') && !!f && f.id !== 'post' && t % 160 < 34;
    if (this.farWhale.root.visible && f)
      this.farWhale.root.position.set(
        f.s.at[0] - 128 + (t % 160) * 7,
        f.s.at[1] + 46 + sin(t * 0.4) * 4,
        f.s.at[2] - 110,
      );
    this.hud.hidden = !f?.hint || !!f.ride;
    if (f?.hint) {
      const range = f.target ? Math.round(dist(f.target, f.p)) : 0;
      const value = nameOf(f.id) + (range > 2 ? ' · ' + range + ' m' : '') + '  |  ' + f.hint;
      if (this.hud.textContent !== value) this.hud.textContent = value;
      if (f.target && range >= 3) {
        const dx = f.target[0] - f.p[0],
          dz = f.target[2] - f.p[2],
          angle = Math.atan2(dx, -dz) + a.yaw + (f.s.dir * Math.PI) / 2;
        this.hud.style.setProperty('--bearing', angle + 'rad');
      } else this.hud.style.setProperty('--bearing', '0rad');
    }
  }
}
