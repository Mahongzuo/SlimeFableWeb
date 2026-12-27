import {fairy} from '../audio/fairy';
import type { Field } from './field';
import { offset, type Site } from './settlement';
import * as T from 'three';
import { disposePieces, part } from './specimen';
import { V } from './world';
import { addItem, ensureHome, type RoutineActionKind } from '../life/state';
import { ITEMS, RECIPES } from '../life/catalog';
import { beijingDay, clockMinute } from '../life/clock';
import { recordRoutineAction } from '../life/daily-routine';
import { FishingSession, fishingBonuses, equippedLure } from '../life/fishing';
import { harvestTree } from '../life/orchard';
import { cook, canCook } from '../life/cooking';
import { ARTISAN_RECIPES, PROP_TO_MACHINE, startMachine, collectMachine } from '../life/artisan';
import {
  adoptRanchAnimal,
  careForAnimal,
  collectAnimalProduct,
  RANCH_SPECIES,
  toggleAnimalFollow,
} from '../life/ranch';
import { buyRation } from '../life/companion-care';
import { collectFishPond, stockFishPond, stepFishPond, fulfillPondWish } from '../life/fishpond';
import { L, tx } from '../i18n/locale';

export class StationUI {
  d = document.createElement('dialog');
  body = document.createElement('section');
  message = document.createElement('p');
  fish?: FishingSession;
  held = false;
  current?: Site;
  preview?: any;
  removePreview() {
    this.restoreView?.();
    this.restoreView = undefined;
    if (this.preview) disposePieces(this.preview);
    this.preview = undefined;
  }
  constructor(readonly f: Field) {
    this.d.className = 'star-station';
    document.body.append(this.d);
    this.d.onclose = () => {
      this.removePreview();
      this.fish = undefined;
      this.held = false;
      this.f.t.resumePlanetLook();
    };
  }
  dispose() {
    this.removePreview();
    this.fish = undefined;
    this.d.remove();
  }
  close() {
    this.d.close();
  }
  button(title: string, act: () => void, el = this.body) {
    const b = document.createElement('button');
    b.textContent = title;
    b.onclick = act;
    el.append(b);
    return b;
  }
  text(s: string) {
    const p = document.createElement('p');
    p.textContent = s;
    this.body.append(p);
    return p;
  }
  select(rows: [string, string][], change?: (id: string) => void) {
    const s = document.createElement('select');
    for (const [id, n] of rows) s.add(new Option(n, id));
    s.onchange = () => change?.(s.value);
    this.body.append(s);
    return s;
  }
  start(title: string) {
    const d = this.d;
    this.f.t.clear();
    this.f.t.releasePlanetLook(true);
    const header = document.createElement('header'),
      h = document.createElement('h2');
    h.textContent = title;
    header.append(h);
    this.button('F1 帮助', () => this.help(), header);
    this.button('关闭', () => this.close(), header);
    this.body.replaceChildren();
    d.replaceChildren(header, this.message, this.body);
    if (!d.open) d.showModal();
  }
  help() {
    const p = this.d.querySelector('.station-help');
    if (p) {
      p.remove();
      return;
    }
    const a = document.createElement('p');
    a.className = 'station-help';
    a.textContent = tx(L(
      '按 M 定位农田和钓台，靠近按 F 或点提示。种下后浇水，成熟再收。鱼咬钩时点提竿，按住收线、松开减压。按 V 打开素材库，选中田垄或建筑后点地面放置，地形自动整平。用选择编辑搬迁。关闭帮助会保留进度。',
      'Use M to find the farm and fishing pier. Approach and press F or tap the prompt. Water crops after planting and harvest when ripe. When a fish bites, tap to hook it, hold to reel in and release to ease the tension. Press V to select a bed or building and tap the ground to place it. The ground levels automatically. Use Select to move it. Closing help keeps your progress.',
    ));
    this.d.insertBefore(a, this.body);
  }
  done(msg: string, kind?: RoutineActionKind) {
    this.message.textContent = msg;
    if (kind) recordRoutineAction(this.f.l, kind);
    this.f.save();
    this.f.refresh();
    if (this.current) this.open(this.current);
  }
  open(b: Site) {
    this.d.classList.remove('placing');
    this.current = b;
    const f = this.f,
      l = f.l,
      h = ensureHome(l),
      key = f.key(b),
      day = beijingDay(),
      el = f.t.slime.element;
    this.start(b.name);
    if (b.kind === '钓鱼') {
      this.text('抛竿后等咬钩。按住收线，松开减压，保持张力在绿区。');
      this.button('抛竿', () => this.cast());
      return;
    }
    if (b.kind === '果树')
      this.button('采摘', () => {
        const v = harvestTree(l, key, Date.now());
        this.done(v ? ITEMS[v.item].name + ' × ' + v.n : '还没有成熟果实', v ? 'orchard_action' : undefined);
      });
    if (b.kind === '厨房') {
      const s = this.select(
        RECIPES.map((r) => [r.id, ITEMS[r.id].name + ' · ' + (canCook(l, r.id) ? '可制作' : '缺材料')]),
      );
      this.button('烹饪', () => {
        const v = cook(l, s.value, el);if(v.ok)fairy('cook');
        this.done(v.ok ? '料理已放入背包' : '需要火元素和对应食材', v.ok ? 'cook_dish' : undefined);
      });
    }
    if (b.kind === '工坊') {
      const slot = h.machines?.[key];
      if (slot) {
        this.text(ITEMS[slot.outputId].name + ' · 加工中或待领取');
        this.button('领取', () => {
          const v = collectMachine(l, key);
          this.done(v.ok ? '已领取' : '加工尚未完成', v.ok ? 'artisan_work' : undefined);
        });
      } else {
        const s = this.select(
          ARTISAN_RECIPES.filter((r) => !b.asset || r.machine === PROP_TO_MACHINE[b.asset]).map((r) => [
            r.id,
            r.name + ' · ' + ITEMS[r.inputId].name + ' × ' + r.inputCount,
          ]),
        );
        this.button('开始加工', () => {
          const v = startMachine(l, key, s.value);
          this.done(v.ok ? '开始加工' : '请检查材料', v.ok ? 'artisan_work' : undefined);
        });
      }
    }
    if (b.kind === '鱼塘') {
      const pond = h.fishing!.ponds[key];
      if (pond) {
        stepFishPond(pond);
        this.text(ITEMS[pond.fishId]?.name + ' × ' + pond.count);
        this.button('收取', () => {
          const v = collectFishPond(l, key, day);
          this.done(v.ok ? '收取成功' : (v.reason ?? '稍后再来'));
        });
        this.button('满足心愿', () => {
          const v = fulfillPondWish(l, key);
          this.done(v.ok ? '已扩容' : (v.reason ?? '材料不足'));
        });
      }
      const s = this.select(
        Object.keys(l.bag)
          .filter((k) => ITEMS[k]?.kind === 'fish')
          .map((k) => [k, ITEMS[k].name]),
      );
      this.button('放鱼', () => {
        if (!s.value) {
          this.message.textContent = '先去钓鱼吧';
          return;
        }
        const v = stockFishPond(l, key, s.value);
        this.done(v.ok ? '已放养' : (v.reason ?? '无法放养'));
      });
    }
    if (b.kind === '牧场') {
      const s = this.select(RANCH_SPECIES.map((a) => [a.id, a.name]));
      this.button('领养', () => {
        const v = adoptRanchAnimal(l, s.value);
        if (v.animal) v.animal.homeId = key;
        this.done(v.ok ? '欢迎新伙伴' : (v.reason ?? '尚未解锁'));
      });
      for (const a of h.ranch!.animals) {
        this.text(a.name);
        this.button('照料', () => this.done(careForAnimal(l, a.id, day).message, 'pet_care'));
        this.button('备粮', () => this.done(buyRation(l, a.id) ? '已备粮' : '检查贝壳和存粮'));
        this.button('领取产物', () => {
          const v = collectAnimalProduct(l, a.id, day);
          this.done(v.ok ? '已领取' : (v.reason ?? '今日暂无产物'));
        });
        this.button(a.following ? '停止跟随' : '召来', () => {
          toggleAnimalFollow(l, a.id);
          this.done('已更新跟随状态');
        });
      }
    }
    if (f.s.built.some((x) => x.id === b.id)) {
      this.button('在建造模式中编辑', () => {
        this.close();
        f.builder.open(b);
      });
    }
  }

  fishingView() {
    const f = this.f,
      g = f.g,
      w = f.w,
      t = f.t,
      shore = new V(...this.current!.n);
    let end = g.point(shore, 0.34 + g.height(shore)),
      found = false;
    for (let radius = 2; radius < 10 && !found; radius += 0.5)
      for (let i = 0; i < 32; i++) {
        const n = offset(shore, g.r, radius * Math.sin((i * Math.PI) / 16), radius * Math.cos((i * Math.PI) / 16));
        if (g.height(n) < -0.25) {
          end = g.point(n, 0.04);
          found = true;
          break;
        }
      }
    const root = (this.preview = new T.Group());
    t.scene!.add(root);
    const start = g.point(w.n, w.alt + 0.48),
      dir = end.clone().sub(start).projectOnPlane(w.n);
    if (dir.lengthSq() < 0.01) dir.set(1, 0, 0).applyQuaternion(w.q);
    dir.normalize();
    start.addScaledVector(dir, 0.33);
    const local = dir.clone().applyQuaternion(w.q.clone().invert());
    const before = [t.yaw, t.pitch, t.zoom];
    t.yaw = Math.atan2(-local.x, -local.z);
    t.pitch = 0.62;
    t.zoom = 6.8;
    const rod = part(root, 'rod', 0xb67736, 0, 0, 0, 0.027, 1, 0.027),
      line = part(root, 'rod', 0xfdf3d1, 0, 0, 0, 0.007, 1, 0.007),
      bob = part(root, 'orb', 0xff5746, 0, 0, 0, 0.09, 0.14, 0.09, 0.28);
    const link = (o, a, b) => {
      const v = b.clone().sub(a);
      o.position.copy(a).lerp(b, 0.5);
      o.scale.y = v.length() / 2;
      o.quaternion.setFromUnitVectors(new V(0, 1, 0), v.normalize());
    };
    const begin = performance.now();
    this.restoreView = () => {
      [t.yaw, t.pitch, t.zoom] = before;
      this.d.classList.remove('casting');
    };
    this.d.classList.add('casting');
    return (now: number, s: FishingSession) => {
      const age = (now - begin) / 1000,
        k = Math.min(1, age / 0.6),
        tug = s.phase === 'bite' || s.phase === 'reel';
      const tip = start
        .clone()
        .addScaledVector(dir, 1.24)
        .addScaledVector(w.n, 1.1 + (tug ? 0.16 * Math.sin(age * 13) : 0));
      bob.position
        .copy(tip)
        .lerp(end, k)
        .addScaledVector(w.n, 3 * k * (1 - k) + (tug ? 0.13 : 0.025) * Math.sin(age * (tug ? 16 : 4)));
      link(rod, start, tip);
      link(line, tip, bob.position);
    };
  }
  restoreView?: () => void;
  cast() {
    const f = this.f,
      l = f.l,
      s = (this.fish = new FishingSession(
        f.g.p.cluster === 2 ? 'reef' : 'lake',
        {
          hour: Math.floor(clockMinute() / 60),
          raining: false,
          historyDay: false,
          lure: equippedLure(l),
        },
        Math.random,
        null,
        { ...fishingBonuses(l), mode: 'angling' },
      ));
    this.body.replaceChildren();
    const animate = this.fishingView();
    const label = this.text('抛竿'),
      bar = document.createElement('meter');
    bar.min = 0;
    bar.max = 1;
    bar.low = 0.25;
    bar.high = 0.8;
    bar.optimum = 0.5;
    bar.style.width = '100%';
    this.body.append(bar);
    const button = this.button('提竿 / 按住收线', () => s.hook());
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId);
      s.hook();
      this.held = true;
    };
    button.onlostpointercapture = () => (this.held = false);
    let last = performance.now();
    const step = (now: number) => {
      if (this.fish !== s || !this.d.open) return;
      s.update(Math.min(0.08, (now - last) / 1000), this.held);
      last = now;
      animate(now, s);
      bar.value = s.tension;
      label.textContent = {
        cast: '抛竿中',
        wait: '等候鱼讯…',
        bite: '咬钩了！快提竿',
        reel: '张力 ' + Math.round(s.tension * 100) + '% · 收线 ' + Math.round(s.progress * 100) + '%',
        caught: '上钩',
        escaped: '跑掉了',
      }[s.phase];
      if (s.phase === 'caught' || s.phase === 'escaped') {
        this.fish = undefined;
        this.removePreview();
        const ok = s.settle(l);
        this.done(
          ok ? '钓到 ' + ITEMS[s.catch.fish].name + ' · ' + s.catch.size + ' cm' : '鱼跑掉了，再试一次',
          ok ? 'fish_catch' : undefined,
        );
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
