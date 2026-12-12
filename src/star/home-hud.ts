import {tx,locale} from '../i18n/locale';
import type { GameUI } from '../ui/game-ui';
import type { HistoryMap } from '../home/people/map';
import type { FormControls } from '../home/forms/controls';
import type { StarTravel } from './travel';
import { elementForKey } from '../slime/elements';
import { getRenderStyle, setRenderStyle, RENDER_STYLE_NAMES } from '../home/render/style-pref';
import { V, Y, clamp } from './world';

export interface HomeTools {
  ui: GameUI;
  build:import('../ui/build-ui').BuildUI;
  map: () => HistoryMap;
  controls: () => FormControls;
  journal: (tab?: 'fish' | 'home') => void;
  reading: () => boolean;
  close: () => void;
  refresh: () => void;
}
const actions = [
  ['map', 'M', '星球地图', '查找设施、采集物和栖息地'],
  ['split', 'G', '发射分身', '朝视线前方发射一团'],
  ['recall', 'X', '回收分身', '召回已发出的分身'],
  ['orbit', '', '环视整球', '拉远自由旋转'],
  ['build', 'V', '建造家园', '设施、果树、牧场和布局快照'],
  ['dock', 'T', '回停靠点', '回到星芽号旁'],
  ['fish', '', '鱼类图鉴', '查看凝露岛手账中的鱼类'],
  ['style', '', '切换画风', '水彩绘本 / 清透原版'],
  ['chart', '✦', '返回星图', '乘星芽号去另一颗星球'],
  ['home', '⌂', '返回凝露岛', '结束本次旅行'],
];
export class HomeHud {
  active = false;
  stick = [0, 0];
  mapAt = -1;
  mapCanvas = document.createElement('canvas');
  lastZoom = 0;
  lastPitch = 0.41;
  entries: HTMLElement[] = [];
  wasHuman = false;
  wasExploring = false;
  previousKeys: ChildNode[] = [];
  keysWereHidden = false;
  previousElement = 0;
  previousImmersive = false;
  previousMapHidden = false;
  previousStamp = '';
  held = new Map<number, string>();
  constructor(
    readonly trip: StarTravel,
    readonly host: HomeTools,
  ) {
    this.mapCanvas.width = this.mapCanvas.height = 128;
    const menu = host.ui.root.querySelector('.quick-menu')!;
    for (const [id, key, name, detail] of actions) {
      const b = document.createElement('button');
      b.className = 'qm-item planet-action';
      b.dataset.travel = id;
      b.setAttribute('role', 'menuitem');
      b.innerHTML =
        '<span class="key">' +
        key +
        '</span><span class="qm-text"><b>' +
        name +
        '</b><small>' +
        detail +
        '</small></span>';
      b.onclick = () => this.act(id);
      menu.append(b);
      this.entries.push(b);
    }
    window.addEventListener(
      'click',
      (e) => {
        if (!this.active || !trip.panel.hidden) return;
        const target = e.target as HTMLElement;
        if (trip.help && target.classList.contains('overlay') && target.closest('#game-ui')) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.act('help');
          return;
        }
        if (this.host.reading() && (target.classList.contains('dex-overlay') || target.closest('[data-dex-close]'))) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.host.close();
          trip.resumePlanetLook();
          return;
        }
        const b = target.closest<HTMLElement>('button');
        if (!b) return;
        if (b.matches('.form-jump')) {
          e.stopImmediatePropagation();
          return;
        }
        if (b.matches('[data-act=quick-menu]')) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.host.ui.toggleQuickMenu();
          trip.clear();
          if (!this.host.ui.quickMenuOpen) trip.resumePlanetLook();
          else trip.syncPlanetLook();
          return;
        }
        const id = b.matches('.guide-modal [data-act=close]')
          ? 'help'
          : b.matches('[data-act=dex]')
            ? 'journal'
            : b.matches('.hm-mini')
              ? 'map'
              : b.matches('[data-act=interact]')
                ? 'interact'
                : b.matches('[data-act=guide]')
                  ? 'help'
                  : '';
        if (id==='help'&&((window as any).__game.wild?.busy||(window as any).__game.wild?.canAct)){
          e.preventDefault();e.stopImmediatePropagation();(window as any).__game.wild.help();return;
        }
        if (id) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.act(id);
        }
      },
      true,
    );
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.active || this.paused) return;
        const b = (e.target as HTMLElement).closest<HTMLElement>('.form-jump');
        if (!b) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        b.setPointerCapture(e.pointerId);
        if (b.classList.contains('form-dash')) trip.walker?.dash();
        else {
          if (!b.dataset.travelHold) trip.jumpQueued = true;
          this.held.set(e.pointerId, b.dataset.travelHold ?? 'Space');
        }
      },
      true,
    );
    for (const event of ['pointerup', 'pointercancel'])
      window.addEventListener(event, (e) => this.held.delete((e as PointerEvent).pointerId), true);
    window.addEventListener('blur', () => this.held.clear());
  }
  get paused() {
    return (
      !!this.trip.field?.builder.busy ||
      this.trip.atlasUI.dialog.open ||
      !!this.trip.field?.ui.d.open ||
      !!this.trip.field?.fight.forms.controls.modalOpen ||
      this.trip.help ||
      this.host.reading() ||
      this.host.ui.quickMenuOpen ||
      !this.trip.panel.hidden
    );
  }
  get mapOpen() {
    return this.lastZoom > 0;
  }
  private syncStyleLabel() {
    const b = this.entries.find((el) => el.dataset.travel === 'style');
    if (!b) return;
    const cur = getRenderStyle();
    const small = b.querySelector('small');
    if (small) small.textContent = '当前：' + RENDER_STYLE_NAMES[cur];
  }
  down(k: string) {
    return [...this.held.values()].includes(k);
  }
  enter() {
    const h = this.host,
      t = this.trip;
    this.active = true;
    this.mapAt = -1;
    this.lastZoom = 0;
    this.lastPitch = t.pitch;
    this.syncStyleLabel();
    this.previousElement = t.slime.element;
    this.previousImmersive = h.ui.immersive;
    this.previousMapHidden = h.map().hud.hidden;
    this.previousStamp = h.ui.root.querySelector('#stamp-day')!.textContent!;
    h.ui.setQuickMenu(false, false);
    h.ui.setImmersive(false, false);
    const keys = h.ui.root.querySelector('.keys')!;
    this.keysWereHidden = keys.classList.contains('fade-out');
    this.previousKeys = Array.from(keys.childNodes);
    const hint = (buttons: string[], label: string) =>
      '<span class="k">' +
      buttons.map((k) => '<span class="key">' + k + '</span>').join(' ') +
      '</span><span>' +
      label +
      '</span>';
    keys.innerHTML =
      hint(['W', 'A', 'S', 'D'], '移动 · Shift 奔跑或快游 · 右键闪避') +
      hint(['鼠标'], '自由转视野 · 按住 Alt 显示光标 · 滚轮缩放') +
      hint(['空格'], '两段跳 · 空中再按化伞 · 水中上浮') +
      hint(['C'], '摊开 · 水中下潜 · 1–6 切换属性') +
      hint(['F', 'T'], '互动 / 回停靠点') +
      hint(['M', 'B'], '星球地图 / 家园手账 · Tab 幻形 · V 建造') +
      hint(['F1', 'F2', 'F3'], '帮助教程 / 快捷菜单 / 隐藏UI');
    h.ui.resetKeysHint();
    h.ui.showHud(true);
    const classes = document.body.classList;
    this.wasHuman = classes.contains('island-form-active');
    this.wasExploring = classes.contains('island-form-exploring');
    classes.remove('island-form-active');
    classes.add('island-form-exploring');
    h.map().hud.querySelector('.hm-mini b')!.textContent = '↑';
    h.map().hud.hidden = false;
    document.body.classList.add('planet-walk');
    document.body.classList.remove('st-active');
    h.controls().travel({
      walk: (x, z) => {
        this.stick = [x, -z];
      },
      element: (id) => this.element(id),
    });
    this.element(t.slime.element);
    this.update();
  }
  leave() {
    if (!this.active) return;
    this.active = false;
    const h = this.host;
    if (this.trip.help) {
      h.ui.panel(null);
      h.ui.showHud(true);
      this.trip.help = false;
    }
    h.close();
    h.ui.setQuickMenu(false, false);
    h.ui.setImmersive(this.previousImmersive, false);
    h.ui.prompt(null);
    this.held.clear();
    this.stick = [0, 0];
    h.controls().travel(null);
    h.map().hud.hidden = this.previousMapHidden;
    document.body.classList.toggle('island-form-active', this.wasHuman);
    document.body.classList.toggle('island-form-exploring', this.wasExploring);
    h.map().hud.querySelector('.hm-mini b')!.textContent = 'N';
    this.trip.slime.setElement(this.previousElement, true);
    h.ui.root.querySelector('.keys')!.replaceChildren(...this.previousKeys);
    this.previousKeys = [];
    if (this.keysWereHidden) h.ui.dismissKeysHint();
    else {
      h.ui.resetKeysHint();
      h.ui.showHud(true);
    }
    // Planet field labels bypass GameUI.paintHud. Invalidate them before repainting land.
    h.ui.root.querySelectorAll<HTMLElement>('#hud-day,#hud-sub,#hud-objective').forEach(el=>{delete el.dataset.zh});
    h.ui.stampDay(this.previousStamp);
    h.refresh();
    document.body.classList.remove('planet-walk');
    document.body.classList.add('st-active');
  }
  element(id: number) {
    this.trip.slime.setElement(id, true);
    this.host.controls().travelElement(this.trip.slime.element);
  }
  act(id: string) {
    const h = this.host,
      t = this.trip;
    h.ui.setQuickMenu(false, false);
    t.clear();
    this.held.clear();
    if (id === 'interact') return t.field?.interact();
    if (id === 'split') {
      t.body?.split(t.walker!, t.yaw);
      return;
    }
    if (id === 'recall') {
      t.recallUntil = t.time + 3;
      return;
    }
    if (id === 'build') return t.field?.builder.open();
    if (id === 'map') return t.atlasUI.open();
    if (id === 'orbit') {
      if (this.lastZoom) {
        t.zoom = this.lastZoom;
        t.pitch = clamp(this.lastPitch, -0.28, 1.35);
        this.lastZoom = 0;
        t.resumePlanetLook();
      } else {
        this.lastZoom = t.zoom;
        this.lastPitch = t.pitch;
        t.zoom = (t.walker!.ground.r * 3.45) / Math.min(1, innerWidth / innerHeight);
        if (Math.abs(t.pitch) < 0.25) t.pitch = 0.52;
        t.syncPlanetLook();
      }
    } else if (id === 'style') {
      setRenderStyle(getRenderStyle() === 'watercolor' ? 'classic' : 'watercolor');
      this.syncStyleLabel();
      t.resumePlanetLook();
    } else if (id === 'dock') {
      this.lastZoom = 0;
      void t.action(id);
      t.resumePlanetLook();
    } else if (id === 'journal' || id === 'fish') {
      t.releasePlanetLook(true);
      h.journal(id === 'fish' ? 'fish' : 'home');
    } else void t.action(id);
  }
  key(e: KeyboardEvent) {
    const h = this.host,
      id = elementForKey(e.code);
    if (h.reading()) {
      if (e.code === 'Escape' || e.code === 'KeyB') {
        h.close();
        this.trip.resumePlanetLook();
      }
      return true;
    }
    if (e.code === 'F2' || e.code === 'Escape') {
      h.ui.toggleQuickMenu();
      this.trip.clear();
      if (!h.ui.quickMenuOpen) this.trip.resumePlanetLook();
      else this.trip.syncPlanetLook();
      return true;
    }
    if (e.code === 'F3') {
      h.ui.setImmersive(!h.ui.immersive);
      return true;
    }
    if (id !== undefined) {
      this.trip.field?.fight.actor.setElement(id);
      return true;
    }
    const action = ({ KeyB: 'journal', KeyM: 'map', KeyT: 'dock', F1: 'help' } as Record<string, string>)[e.code];
    if (action) {
      this.act(action);
      return true;
    }
    return false;
  }
  update() {
    const t = this.trip,
      w = t.walker!,
      g = w.ground,
      h = this.host,
      dist = t.distance();
    const back = Y.clone().applyQuaternion(w.q.clone().invert()),
      angle = Math.atan2(back.x, -back.z) + t.yaw;
    const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8];
    const label = (id: string, text: string) => {
      const el = h.ui.root.querySelector('#' + id)!;
      if (el.textContent !== text) el.textContent = text;
    };
    // The orbit combat overlay owns the visible touch controls during exploration.
    h.controls().travelWater(w.wet);
    t.field?.fight.forms.controls.travelWater(w.wet);
    label('stamp-day', '✦');
    label('hud-day', g.p.name + ' · ' + g.p.gravity + ' g');
    label('hud-sub', g.p.bio);
    if (t.atlasUI.tracked!=='wild-io'&&!t.field?.sites.some((s) => s.id === t.atlasUI.tracked)) {
      const hint = w.wet
        ? matchMedia('(any-pointer: coarse)').matches
          ? '摇杆推满快游，按住下潜，松开上浮'
          : 'Shift 快游，C 下潜，空格上浮'
        : '自由探索 · F2 旅行菜单';
      const distance =
        locale() === 'en' ? ' Starbud ' + Math.round(dist) + ' m' : ' 星芽号 ' + Math.round(dist) + ' 米';
      label('hud-objective', arrow + distance + ' · ' + tx(hint));
    }
    const ship = g.point(Y, g.height(Y) + 3.2).project(t.camera);
    const nearby=t.field?.prompt();
    h.ui.prompt(this.paused||t.field?.fight.forms.busy?null:nearby??(
      !this.paused && t.globe?.ship.visible && dist < 6 && t.zoom < 20 && ship.z < 1 && Math.abs(ship.x) < 1.15
        ? {
            x: clamp((1 + ship.x) * innerWidth * 0.5, 115, innerWidth - 115),
            y: clamp((1 - ship.y) * innerHeight * 0.5, 165, innerHeight - 110),
            title: '登上星芽号',
            sub: '返回星露海，选择目的地',
          }
        : null)
    );
    if (t.time - this.mapAt < 0.17 && this.mapAt >= 0) return;
    this.mapAt = t.time;
    // Reuse the harbor compass canvas with an azimuthal projection centred on the player.
    const canvas = h.map().mini;
    if (!canvas.width || !canvas.height) return;
    const ctx = canvas.getContext('2d')!,
      buf = this.mapCanvas.getContext('2d')!,
      range = Math.min(34, g.r * 0.8),
      n = new V();
    const img = buf.createImageData(64, 64),
      co = Math.cos(t.yaw),
      si = Math.sin(t.yaw);
    for (let j = 0; j < 64; j++)
      for (let i = 0; i < 64; i++) {
        const x = ((i - 32) * range) / 32,
          z = ((j - 32) * range) / 32;
        n.set(x * co + z * si, g.r, z * co - x * si)
          .normalize()
          .applyQuaternion(w.q);
        const y = g.height(n),
          color = y < 0 ? g.p.water.shallow : y < 0.9 ? g.p.terrain.shoreSand : g.p.terrain.grassLight,
          k = (j * 64 + i) * 4;
        img.data.set([color >> 16, (color >> 8) & 255, color & 255, 255], k);
      }
    buf.putImageData(img, 0, 0);
    ctx.save();
    ctx.setTransform(canvas.width / 128, 0, 0, canvas.height / 128, 0, 0);
    ctx.drawImage(this.mapCanvas, 0, 0, 64, 64, 0, 0, 128, 128);
    const inv = w.q.clone().invert();
    for (const f of [...g.trees, ...g.features]) {
      n.copy(f.n).applyQuaternion(inv);
      if (n.y <= 0) continue;
      const x = 64 + ((((n.x * co - n.z * si) * g.r) / n.y) * 64) / range,
        z = 64 + ((((n.z * co + n.x * si) * g.r) / n.y) * 64) / range;
      ctx.fillStyle = f.kind === 'tree' ? '#487451' : '#955c36';
      ctx.beginPath();
      ctx.arc(x, z, f.block ? 2.6 : 1, 0, 7);
      ctx.fill();
    }
    for (const site of t.field?.sites ?? []) {
      if (site.id === 'dock') continue;
      n.fromArray(site.n).applyQuaternion(inv);
      const tracked = site.id === t.atlasUI.tracked;
      if (!tracked && n.y < 0.01) continue;
      const dx = n.x * co - n.z * si,
        dz = n.z * co + n.x * si;
      const length = Math.hypot(dx, dz) || 0.001;
      const scale = Math.min(52 / length, (64 * g.r) / (range * Math.max(0.001, n.y)));
      if (!tracked && scale * length >= 52) continue;
      const x = 64 + dx * scale,
        z = 64 + dz * scale;
      if (tracked) {
        ctx.strokeStyle = '#ffe093';
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(64, 64);
        ctx.lineTo(x, z);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = tracked ? '#b95726' : site.item ? '#68477e' : '#28665e';
      ctx.strokeStyle = '#fff2cc';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(x, z, tracked ? 6 : 4, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
    const r = clamp(dist / range) * 49;
    ctx.fillStyle = '#743723';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('✦', 56 + Math.sin(angle) * r, 70 - Math.cos(angle) * r);
    ctx.fillStyle = '#f5ac38';
    ctx.strokeStyle = '#473726';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 54);
    ctx.lineTo(72, 73);
    ctx.lineTo(64, 69);
    ctx.lineTo(56, 73);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
