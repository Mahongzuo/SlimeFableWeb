import { DistrictHome } from '../gameplay/home';
import { readDistrict, type District } from '../persistence/districts';
import type { Save } from '../../game/save';
import type { SlimeCharacter } from '../../slime/character';
import type { Vec } from '../../slime/types';
import { atlasSave } from '../persistence/state';
import {
  id,
  inside,
  name,
  rebase,
  regions,
  tr as l,
  type Point,
  type Region,
  type Site,
} from '../core/catalog';
import { Terrain } from '../collision/terrain';
import { crystal } from '../anchors/crystal';
import { follow, installActor, loadStage, releaseFrame, releaseStage } from '../rendering/stage';
import { Book, button, el } from '../ui/book';
import { chart } from '../ui/chart';

export class WorldAtlas {
  local?: DistrictHome;
  districts = new Map<string, District>();
  active = false;
  loading = false;
  token = 0;
  stage: any;
  frame?: HTMLIFrameElement;
  region?: Region;
  terrain?: Terrain;
  terrains = new Map<string, Terrain>();
  models = new Map<Site, ReturnType<typeof crystal>>();
  flying = false;
  glide = false;
  tracked = '';
  time = 0;
  lastUI = -1;
  burst = 0;
  view = -1;
  tour = -1;
  night = false;
  private restore?: () => void;
  private center: Vec = [Infinity, 0, 0];
  private held = new Set<string>();
  book = new Book(this);
  hud = el(document.body, 'aside', '', 'wa-hud');
  loadingUI = el(document.body, 'div', '', 'wa-loading');
  mini!: HTMLCanvasElement;
  status!: HTMLElement;
  get data() {
    return (this.save.data.worldAtlas ??= atlasSave());
  }
  constructor(
    public ctx: any,
    public s: SlimeCharacter,
    public save: Save,
    public game: any,
  ) {
    this.hud.hidden = this.loadingUI.hidden = true;
    ctx.atlasFrame = (dt: number) => {
      if (!this.active) return false;
      try {
        this.tick(Math.min(dt, 0.05));
      } catch (e) {
        console.error(e);
        this.home();
        this.game.ui.toast(
          l('场景异常，已安全回港 ', 'Returned home after a scene error ') + String(e),
          6500,
        );
      }
      return true;
    };
    window.addEventListener(
      'keydown',
      (e) => {
        const d = this.book.dialog;
        if (!this.active && !d.open) return;
        const stop = () => {
          e.preventDefault();
          e.stopImmediatePropagation();
        };
        if (d.open) {
          e.stopImmediatePropagation();
          if (e.code === 'F1') {
            stop();
            this.book.help = !this.book.help;
            this.book.paint();
          }
          if (e.code === 'Escape' || (e.code === 'KeyM' && !(e.target instanceof HTMLInputElement))) {
            stop();
            this.book.close();
          }
          return;
        }
        if (this.local?.orchard.dialog.open) return;
        if (this.loading) {
          stop();
          if (e.code === 'Escape') this.home();
          return;
        }
        if (
          this.game.forms.busy ||
          e.target instanceof HTMLInputElement ||
          this.game.life.dexOpen ||
          this.game.oceanAdventure.angling.active ||
          this.game.state !== 'play'
        )
          return;
        if (this.local?.builder.active) {
          if (e.code === 'Escape' || e.code === 'KeyV') {
            stop();
            this.local.toggle();
          } else if (e.code === 'F1') {
            stop();
            this.book.open(true);
          }
          return;
        }
        if (['KeyM', 'Escape', 'F1', 'KeyB', 'KeyV', 'KeyF'].includes(e.code)) {
          stop();
          if (e.repeat) return;
          if (e.code === 'KeyB') this.flight(!this.flying);
          else if (e.code === 'KeyF' || e.code === 'KeyV') this.localAction(e.code);
          else if (e.code === 'Escape' && this.stage.spectate) this.watch(-1);
          else this.book.open(e.code === 'F1');
        }
      },
      true,
    );
    window.addEventListener('blur', () => this.held.clear());
    // The atlas replaces the island frame loop. A blur or lost mouse lock can
    // pause just the character without opening the game's pause panel.
    const resume = () => this.resumeAfterFocus();
    window.addEventListener('focus', resume);
    window.addEventListener('pointerdown', resume, true);
    window.addEventListener('keydown', resume, true);
  }
  private resumeAfterFocus() {
    if (
      this.active &&
      !this.loading &&
      this.game.state === 'play' &&
      this.s.mode === 'paused' &&
      !this.book.dialog.open &&
      !this.local?.builder.active &&
      !this.local?.orchard.dialog.open &&
      !this.game.forms.controls?.paused &&
      !this.stage?.spectate
    )
      this.s.play(false);
  }
  lock(on: boolean) {
    if (!on && document.hasFocus()) this.resumeAfterFocus();
    this.s.setMenuPointer('map', on);
    this.s.keys.clear();
    this.held.clear();
  }
  unlocked(r: Region, p: Point) {
    return p.kind === 'main' || (p.kind === 'beacon' && this.data.lit.includes(id(r, p)));
  }
  flash() {
    const e = el(document.body, 'div', '', 'wa-flash');
    setTimeout(() => e.remove(), 850);
    this.burst = 1;
  }
  clear() {
    this.local?.dispose();
    this.local = undefined;
    this.districts.clear();
    this.game.forms.atlasMode(false);
    this.s.releaseDeck();
    this.flying = this.glide = false;
    // Detached district buttons close over the builder and its entire terrain.
    this.hud.hidden = true;
    this.hud.replaceChildren();
    this.terrains.clear();
    this.models.clear();
    releaseStage(this.stage);
    this.stage = undefined;
    releaseFrame(this.frame);
    this.frame = undefined;
    this.region = this.terrain = undefined;
  }
  home() {
    if (this.active) this.save.write();
    this.token++;
    this.book.close();
    this.clear();
    this.restore?.();
    this.restore = undefined;
    this.active = this.loading = false;
    this.loadingUI.hidden = true;
    document.body.classList.remove('wa-away');
    this.lock(false);
    this.game.ui.prompt(null);
    this.game.refreshHud();
    this.game.sound.travel(false);
    this.s.keys.clear();
  }
  rescue() {
    const s = this.s,
      last = this.data.last[this.region!.id];
    this.flight(false);
    if (last && inside(this.region!, last[0], last[2], 1)) {
      this.stream(last);
      const [x, y, z] = last,
        h = s.world.support(x, z, y + 0.1, true);
      if (
        h != null &&
        Math.abs(h - y) < 0.45 &&
        (s.world.fluid(x, z) ?? -Infinity) < h + 0.04 &&
        !s.world.cast([x, h + 0.12, z], [x, h + 1.7, z], 0.15)
      ) {
        this.move([x, h + 0.08, z]);
        return;
      }
    }
    this.move(this.terrain!.sites[0].land);
  }
  async go(r: Region, p: Point) {
    if (!this.unlocked(r, p) || this.loading || this.game.forms.busy) return;
    const token = ++this.token;
    this.book.close();
    if (!this.active) {
      this.restore = this.s.atlasSnapshot();
      this.game.ui.setQuickMenu(false, false);
      this.game.ui.prompt(null);
      this.game.focus = null;
      this.game.sound.travel(true);
    }
    if (this.active && this.stage && !this.stage.spectate && !this.local?.builder.active) {
      this.loading = true;
      const st = this.stage,
        start = performance.now();
      while (token === this.token && performance.now() - start < 235) {
        st.departure = Math.min(1, (performance.now() - start) / 235);
        try {
          st.drawFrame(this.time);
        } catch (error) {
          console.error(error);
          this.home();
          return;
        }
        await new Promise(requestAnimationFrame);
      }
      if (token !== this.token) return;
      st.departure = 0;
    }
    this.active = this.loading = true;
    document.body.classList.add('wa-away');
    const box = this.loadingUI;
    box.replaceChildren();
    box.hidden = false;
    el(box, 'strong', l('前往 ', 'Travelling to ') + name(r));
    const bar = el(box, 'progress');
    button(box, l('取消并回港', 'Cancel and return'), () => this.home());
    try {
      if (this.region?.n !== r.n) {
        this.clear();
        const f = (this.frame = el(document.body, 'iframe', '', 'wa-frame'));
        f.tabIndex = -1;
        f.title = name(r);
        const stage = await loadStage(f, r.n, !['high', 'ultra'].includes(this.save.data.quality));
        if (token !== this.token) {
          releaseStage(stage);
          return;
        }
        this.stage = stage;
        const loaded = await Promise.all(
          regions
            .filter((q) => q.n === r.n)
            .map(async (q) => [q.id, await readDistrict(this.save, q.id)] as const),
        );
        if (token !== this.token) return;
        this.districts = new Map(loaded);
        this.game.forms.atlasMode(true);
        installActor(stage, this.s, this.ctx);
        this.night = false;
      }
      bar.value = 0.93;
      this.enter(r);
      const site = this.terrain!.sites.find((a) => a.p === p)!;
      if (!site.valid) throw Error(l('未找到安全落点', 'No safe landing'));
      this.s.yaw = Math.atan2(site.land[0] - site.x, site.land[2] - site.z);
      // Frame the gate once. The player camera owns orientation from here on,
      // even on frames where a menu or loss of focus suspends player updates.
      this.s.pitch = p.pitch ?? 0.08;
      this.s.arm = p.kind === 'main' ? 10 : 6;
      this.move(site.land);
      this.flight(false);
      this.watch(-1);
      const k = id(r, p);
      this.data.recent = [k, ...this.data.recent.filter((x) => x !== k)].slice(0, 12);
      this.save.write();
      this.stage.arrival = performance.now();
      this.loading = false;
      box.hidden = true;
      if (document.hasFocus()) this.resumeAfterFocus();
      this.flash();
    } catch (e) {
      if (token !== this.token) return;
      console.error(e);
      this.home();
      this.game.ui.toast(l('旅行失败，已回港 ', 'Travel failed, returned home ') + String(e), 6500);
    }
  }
  enter(r: Region) {
    let t = this.terrains.get(r.id);
    if (!t) {
      t = new Terrain(this.stage, r, this.districts.get(r.id)?.home);
      this.terrains.set(r.id, t);
      for (const site of t.sites)
        if (site.valid && site.p.kind !== 'poi') this.models.set(site, crystal(this.stage, r, site));
    }
    if (this.region !== r) {
      this.local?.dispose();
      this.local = undefined;
    }
    this.region = r;
    this.terrain = t;
    this.local ??= new DistrictHome(this, t, this.districts.get(r.id)!);
    this.center = [Infinity, 0, 0];
    this.lastUI = -1;
  }
  stream(p: Vec) {
    this.center = [...p];
    this.s.atlasWorld(this.terrain!.window(p), this.terrain!.sites[0].land);
  }
  move(p: Vec) {
    this.stage?.resetContact?.();
    this.stream(p);
    this.s.atlasMove(p);
  }
  flight(on: boolean) {
    if (on && (this.stage.spectate || this.game.forms.busy || this.game.oceanAdventure.angling.active))
      return;
    this.flying = on;
    this.glide = false;
    this.held.clear();
    if (!on) this.s.releaseDeck();
    this.controls();
  }
  watch(k: number) {
    if (k !== -1 && (this.game.forms.busy || this.game.oceanAdventure.angling.active)) return;
    this.view = k;
    this.tour = k === -2 ? 0 : -1;
    this.stage.spectate = k !== -1;
    if (k === -1) {
      this.frame?.contentWindow?.['setNight']?.(this.night);
      if (document.hasFocus()) this.resumeAfterFocus();
    }
    this.s.keys.clear();
    this.controls();
  }
  localAction(code: string) {
    if (code === 'KeyV') this.local?.toggle();
    else this.local?.spot?.act();
  }
  controls() {
    const h = this.hud;
    h.replaceChildren();
    h.hidden = false;
    this.mini = el(h, 'canvas');
    this.mini.width = this.mini.height = 220;
    this.mini.hidden = !!this.stage.spectate;
    this.mini.onclick = () => this.book.open();
    this.status = el(h, 'small');
    this.lastUI = -1;
    const row = () => el(h, 'div'),
      top = row();
    button(top, l('地图 M', 'Map M'), () => this.book.open());
    button(top, l('帮助', 'Help'), () => this.book.open(true));
    if (this.stage.spectate) {
      button(row(), l('结束观景', 'Resume'), () => this.watch(-1));
      button(row(), l('下一机位', 'Next view'), () => this.watch(Math.max(0, this.view + 1)));
      return;
    }
    const b = row();
    button(b, this.flying ? l('落地 B', 'Land B') : l('飞行 B', 'Fly B'), () => this.flight(!this.flying));
    if (this.flying) {
      button(b, this.glide ? l('悬停', 'Hover') : l('滑翔', 'Glide'), () => {
        this.glide = !this.glide;
        this.controls();
      });
      const f = row();
      for (const [key, title] of [
        ['Space', '↑'],
        ['KeyC', '↓'],
        ['ShiftLeft', '»'],
        ['KeyW', l('前进', 'Forward')],
      ]) {
        const btn = button(f, title, () => {});
        btn.onpointerdown = (e) => {
          btn.setPointerCapture(e.pointerId);
          this.held.add(key);
        };
        btn.onlostpointercapture = () => this.held.delete(key);
      }
    }
    if (!this.flying) this.local?.buttons(row());
    const v = row();
    button(v, l('观景', 'Views'), () => this.watch(0));
    button(v, l('导览', 'Tour'), () => this.watch(-2));
    if (this.region?.n === 5)
      button(v, l('昼夜', 'Day/night'), () => {
        this.night = !this.night;
        (this.frame!.contentWindow as any).setNight(this.night);
      });
  }
  fly(dt: number) {
    const s = this.s,
      key = (k: string) => Number(s.keys.has(k) || this.held.has(k)),
      dx = key('KeyD') - key('KeyA'),
      dz = key('KeyW') - key('KeyS') + (this.glide ? 0.7 : 0),
      dy = key('Space') - key('KeyC') - (this.glide ? 0.16 : 0);
    const v = ((key('ShiftLeft') || key('ShiftRight') ? 100 : 29) * dt) / Math.max(1, Math.hypot(dx, dy, dz)),
      c = Math.cos(s.yaw),
      b = Math.sin(s.yaw);
    let p = [...s.position] as Vec;
    const steps = Math.max(1, Math.ceil((v * Math.hypot(dx, dy, dz)) / 0.3));
    for (let i = 0; i < steps; i++) {
      const q: Vec = [
        p[0] + ((dx * c - dz * b) * v) / steps,
        Math.min(3900, p[1] + (dy * v) / steps),
        p[2] - ((dz * c + dx * b) * v) / steps,
      ];
      const floor = s.world.support(q[0], q[2], p[1], true);
      if (floor != null && q[1] < floor + 0.08) q[1] = floor + 0.08;
      const mid: Vec = [q[0], q[1] + 0.43, q[2]];
      s.world.projectPoint(mid, 0.35);
      p = [mid[0], mid[1] - 0.43, mid[2]];
    }
    if (!inside(this.region!, p[0], p[2])) {
      for (const r of regions)
        if (r.n === this.region!.n && r !== this.region) {
          const q = rebase(p, this.region!.i, r.i, this.stage.G.uOffset.value);
          if (inside(r, q[0], q[2], 1)) {
            s.yaw += ((r.i - this.region!.i) * Math.PI) / 4;
            this.enter(r);
            p = q;
            this.move(q);
            this.controls();
            break;
          }
        }
    }
    s.attachDeck(p, [0, 1, 0]);
  }
  tick(dt: number) {
    if (this.loading || !this.stage || !this.region || this.book.dialog.open) return;
    const st = this.stage,
      s = this.s;
    this.time += dt;
    if (st.spectate) {
      if (this.tour >= 0) {
        this.tour += dt;
        if (this.tour >= 100) {
          this.watch(-1);
          return;
        }
        st.world.forceShadow = true;
        (this.frame!.contentWindow as any).director.poseFlight(this.tour);
        st.drawFrame(this.tour);
      } else {
        const vs = st.views(this.region.i).filter((v) => v?.p && v?.l),
          v = vs[Math.max(0, this.view) % vs.length],
          cam = st.camera;
        st.poseWedges(st.world.wedges, this.time, false);
        const g = st.world.wedges[this.region.i].group,
          to = (p: number[]) => new st.T.Vector3(...p).applyQuaternion(g.quaternion).add(g.position);
        cam.position.copy(to(v.p));
        cam.lookAt(to(v.l));
        cam.fov = v.fov ?? 50;
        st.drawFrame(this.time);
      }
      return;
    }
    // Keep the last image stable during an actual pause, including airborne gliding.
    if (s.mode === 'paused' && !this.local?.builder.active) return;
    if (this.flying) this.fly(dt);
    if (Math.hypot(this.center[0] - s.position[0], this.center[2] - s.position[2]) > 14)
      this.stream(s.position);
    if (!this.local?.builder.active) {
      if (!this.flying) {
        const level = s.world.fluid(s.position[0], s.position[2]);
        if (level !== null && (s.swimming || s.submerged) && s.position[1] < level + 0.2) {
          const dive = s.keys.has('KeyC') || this.held.has('KeyC');
          s.submerged = dive || s.position[1] < level - 0.38;
          if (s.submerged) s.velocity[1] = dive ? -3 : s.keys.has('Space') ? 5 : 2.5;
        } else s.submerged = false;
      }
      const step = this.game.forms.prepare(dt);
      if (step > 0) s.update(this.time, step);
      this.game.forms.update(step);
    }
    this.local?.update(dt);
    const r = this.region,
      t = this.terrain!,
      [x, y, z] = s.position;
    if (y < -720 || Math.hypot(x, z) > 6000) {
      this.rescue();
      return;
    }
    this.burst = Math.max(0, this.burst - dt);
    for (const site of t.sites) {
      const d = Math.hypot(site.x - x, site.y - y, site.z - z),
        k = id(r, site.p);
      if (
        !this.flying &&
        !this.local?.builder.active &&
        !this.game.forms.busy &&
        s.grounded &&
        !s.swimming &&
        d < 7 &&
        site.valid &&
        !this.data.seen.includes(k)
      ) {
        this.data.seen.push(k);
        if (site.p.kind === 'beacon') {
          this.data.lit.push(k);
          this.flash();
          this.game.ui.toast(l('星锚已点亮 · ', 'Beacon awakened · ') + name(site.p), 2300);
        }
        this.save.write();
      }
      this.models.get(site)?.update(this.time, this.unlocked(r, site.p), d < 80, d < 12 ? this.burst : 0);
    }
    if (this.time - this.lastUI > 0.18) {
      this.lastUI = this.time;
      chart(this.mini, r, t, s.position, this.data.lit, this.tracked, true);
      const goal =
        this.tracked === r.id + '/homestead'
          ? this.local?.plot
          : t.sites.find((q) => id(r, q.p) === this.tracked);
      let hint = '';
      if (goal) {
        const a = Math.atan2(z - goal.z, x - goal.x) - s.yaw;
        hint =
          ' · ' +
          ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round((-a * 4) / Math.PI) % 8) + 8) % 8] +
          ' ' +
          name(goal.p) +
          ' ' +
          Math.round(Math.hypot(goal.x - x, goal.z - z)) +
          ' m';
      }
      this.status.textContent = name(r) + hint;
      if (!this.flying && s.grounded && !s.swimming && inside(r, x, z, 1)) this.data.last[r.id] = [x, y, z];
    }
    const group = st.world.wedges[r.i].group,
      eye = this.ctx.camera.position.clone().applyQuaternion(group.quaternion).add(group.position);
    const point = new st.T.Vector3();
    for (const model of this.models.values())
      model.distance(model.root.getWorldPosition(point).distanceTo(eye));
    follow(st, r.i, this.ctx.camera, this.time);
  }
}
