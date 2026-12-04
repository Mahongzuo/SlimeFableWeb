import * as T from 'three';
import type { Interactable } from '../zones/types';
import type { SlimeCharacter } from '../slime/character';
import type { Save } from '../game/save';
import {
  PlanetSurface,
  Walker,
  V,
  Y,
  clamp,
  ease,
  planets,
  atlas,
  clusters,
  travelSave,
  planetPitchBounds,
  chartPlacement,
  MILKY_WAY_TILT_Z,
  type PlanetPreset,
} from './world';
import {
  globe,
  createPlanetLights,
  bakePlanetIBL,
  planetPalette,
  syncPlanetMaterialStyle,
  model,
  release,
  sky,
  type PlanetLightRig,
} from './art';
import { Pad, Score, arrival, createRocketPlume, type RocketPlume } from './pad';
import { PlanetBody } from './body';
import { PlanetOptics, type PlanetOpticsState } from './optics';
import { PlanetFX, PlanetMeadowMotion, PlanetWaterRipples } from './fx';
import { HomeHud, type HomeTools } from './home-hud';
import { starGuide } from '../ui/guide-catalog';
import { desktopGame, desktopLookActive, desktopMouseDelta, setDesktopLook } from '../ui/desktop-window';
import './travel.css';

type Phase = 'home' | 'confirm' | 'launch' | 'loading' | 'cruise' | 'chart' | 'landing' | 'walk' | 'error';
const btn = (id: string, label: string) => '<button data-star="' + id + '">' + label + '</button>';
const help =
  '<h2>' +
  starGuide.title +
  '</h2><p>' +
  starGuide.subtitle +
  '</p>' +
  starGuide.cards.map((c) => '<h3>' + c.title + '</h3><p>' + c.summary + '</p>').join('') +
  '<p>' +
  starGuide.tip +
  '</p>';

export class StarTravel {
  native: HomeHud;
  pad: Pad;
  spot: Interactable;
  phase: Phase = 'home';
  elapsed = 0;
  time = 0;
  token = 0;
  help = false;
  index = false;
  error = '';
  ui = document.createElement('div');
  hud = document.createElement('div');
  veil = document.createElement('div');
  panel = document.createElement('div');
  camera = new T.PerspectiveCamera(48, 1, 0.035, 3000);
  scene?: T.Scene;
  rig?: PlanetLightRig;
  sun: any;
  ibl?: ReturnType<typeof bakePlanetIBL>;
  optics?: PlanetOptics;
  sky?: ReturnType<typeof sky>;
  score?: Score;
  chart: any[] = [];
  craft: any;
  spacePlume?: RocketPlume;
  warpStreaks?: T.Group;
  constellationLines: T.Line[] = [];
  selected = 0;
  yaw = 0;
  pitch = 0.22;
  zoom = 8;
  globe?: Awaited<ReturnType<typeof globe>>;
  walker?: Walker;
  body?: PlanetBody;
  fx?: PlanetFX;
  lastSave = 0;
  pendingResume = false;
  bearing?: any;
  depart?: { position: any; rotation: any; ship: any };
  keys = new Set<string>();
  altKeys = new Set<string>();
  pointers = new Map<number, { x: number; y: number }>();
  jumpQueued = false;
  drag = 0;
  homeCamera: any;
  private gesturesEl!: HTMLElement;
  private hadPointerLock = false;
  private unlockPending = false;
  private wantAutoLock = false;
  private lastPaused = false;
  private lastMapView = false;

  private readonly opticsState: PlanetOpticsState = {
    sunDir: new V(0.55, 0.72, -0.28).normalize(),
    sunColor: new T.Color(0xffebc2),
    skyHorizon: new T.Color(0xaadce8),
    skyZenith: new T.Color(0x2f82ca),
    daylight: 1,
    time: 0,
    ice: false,
    underwater: 0,
    underwaterDepth: 0,
    globeZoom: 0,
    isChart: false,
    gtaoEnabled: true,
    painterlyTier: 2,
  };

  constructor(
    readonly ctx: any,
    readonly slime: SlimeCharacter,
    readonly save: Save,
    readonly audio: (on: boolean) => void,
    tools: HomeTools,
  ) {
    this.native = new HomeHud(this, tools);
    this.camera.layers.enable(1);
    this.pad = new Pad(ctx.scene);
    this.spot = {
      id: 'star-pad',
      position: arrival,
      radius: 3.5,
      prompt: () => ({ title: '登上星芽号', sub: '按 F 或点按 · 探索 30 座小星球' }),
      act: () => this.open(),
    };
    this.ui.id = 'star-trip';
    this.ui.hidden = true;
    this.ui.innerHTML = '<div class="st-gestures"></div>';
    this.gesturesEl = this.ui.firstChild as HTMLElement;
    this.veil.className = 'st-veil';
    this.hud.className = 'st-hud';
    this.panel.className = 'st-panel';
    this.ui.append(this.veil, this.hud, this.panel);
    document.body.append(this.ui);
    ctx.starFrame = (dt: number) => this.frame(dt);
    window.addEventListener('keydown', (e) => this.key(e, true), true);
    window.addEventListener('keyup', (e) => this.key(e, false), true);
    window.addEventListener('blur', () => {
      this.clear();
      this.syncPlanetLook();
    });
    window.addEventListener('pagehide', () => {
      this.releasePlanetLook(false);
      this.persist();
    });
    document.addEventListener('visibilitychange', () => this.syncPlanetLook());
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.gesturesEl;
      const lost = this.hadPointerLock && !locked;
      this.hadPointerLock = locked;
      this.updateLookCursor();
      if (locked) {
        if (!this.wantsPlanetLook()) this.releasePlanetLook(false);
        return;
      }
      const intentional = this.unlockPending || !this.wantsPlanetLook();
      this.unlockPending = false;
      if (lost && !intentional && this.phase === 'walk' && this.native.active && !this.native.paused) {
        this.wantAutoLock = false;
        this.native.host.ui.setQuickMenu(true);
        this.clear();
      }
    });
    document.addEventListener(desktopGame ? 'pointermove' : 'mousemove', (e: any) => {
      if (this.phase !== 'walk' || !this.native.active || this.native.paused || this.altKeys.size || this.inMapView) return;
      if (desktopGame && e.pointerType !== 'mouse') return;
      const locked = desktopGame ? desktopLookActive() : document.pointerLockElement === this.gesturesEl;
      if (!locked) return;
      const [dx, dy] = desktopGame ? desktopMouseDelta(e) : [e.movementX, e.movementY];
      this.yaw -= dx * 0.0024;
      this.pitch = clamp(this.pitch + dy * 0.0022, -0.28, 1.35);
    });
    this.ui.addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-star]')?.dataset.star;
      if (id) this.action(id);
    });
    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        if (!this.panel.hidden || (this.native.active && this.native.paused)) return;
        e.preventDefault();
        this.scale(Math.exp(clamp(e.deltaY, -150, 150) * 0.002));
      },
      { passive: false },
    );
    this.ui.oncontextmenu = (e) => e.preventDefault();
    this.ui.onpointerdown = (e) => {
      if (this.native.active && this.native.paused) return;
      if (e.button === 1) e.preventDefault();
      if (this.native.active && e.button === 2) {
        this.walker?.dash();
        return;
      }
      if (e.target !== this.gesturesEl || !this.panel.hidden) return;
      if (this.phase === 'walk' && e.pointerType === 'mouse' && e.button === 0 && !this.altKeys.size && !this.inMapView) {
        this.wantAutoLock = true;
        this.requestPlanetLook();
      }
      this.ui.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.drag = this.pointers.size > 1 ? 100 : 0;
    };
    this.ui.onpointermove = (e) => {
      const a = this.pointers.get(e.pointerId);
      if (!a) {
        if (this.phase === 'chart' && e.pointerType === 'mouse' && this.panel.hidden && !this.bearing && e.target === this.gesturesEl) {
          const i = this.hit(e);
          if (i >= 0) this.select(i);
        }
        return;
      }
      if (e.pointerType === 'mouse' && (document.pointerLockElement === this.gesturesEl || (desktopGame && desktopLookActive()))) {
        a.x = e.clientX;
        a.y = e.clientY;
        return;
      }
      const dx = e.clientX - a.x,
        dy = e.clientY - a.y;
      this.drag += Math.abs(dx) + Math.abs(dy);
      const b = [...this.pointers.values()].find((v) => v !== a);
      if (b)
        this.scale(
          Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)) / Math.max(1, Math.hypot(b.x - e.clientX, b.y - e.clientY)),
        );
      else {
        this.bearing = undefined;
        const mouse = this.native.active && e.pointerType === 'mouse';
        const [minP, maxP] = this.phase === 'chart' ? [-1.15, 1.15] : this.pitchBounds();
        this.yaw -= dx * (mouse ? 0.0038 : 0.006);
        this.pitch = clamp(this.pitch + dy * (mouse ? 0.0036 : 0.005), minP, maxP);
      }
      a.x = e.clientX;
      a.y = e.clientY;
    };
    this.ui.onpointerup = (e) => {
      if (this.pointers.has(e.pointerId) && this.drag < 9 && this.phase === 'chart') {
        const i = this.hit(e);
        if (i >= 0) this.fly(i);
      }
      this.pointers.delete(e.pointerId);
    };
    this.ui.onpointercancel = (e) => {
      this.pointers.delete(e.pointerId);
    };
  }

  get data() {
    return (this.save.data.starTravel ??= travelSave());
  }
  get active() {
    return this.phase !== 'home';
  }
  get inMapView() {
    return this.phase === 'walk' && (this.native.mapOpen || this.zoom > (this.walker?.ground.r ?? 32) * 0.85);
  }
  pitchBounds(): [number, number] {
    return planetPitchBounds(this.zoom, this.walker?.ground.r ?? 32);
  }
  resumePlanetLook() {
    this.wantAutoLock = true;
    this.syncPlanetLook();
  }
  private wantsPlanetLook() {
    return this.phase === 'walk' && this.native.active && !this.native.paused && !this.altKeys.size && !this.inMapView && !document.hidden;
  }
  private updateLookCursor() {
    const active = this.wantsPlanetLook() && (desktopGame ? desktopLookActive() : document.pointerLockElement === this.gesturesEl);
    document.documentElement.classList.toggle('planet-camera-look', active);
  }
  requestPlanetLook() {
    if (!this.wantsPlanetLook()) return;
    if (desktopGame) {
      setDesktopLook(true);
      this.updateLookCursor();
      return;
    }
    if (document.pointerLockElement === this.gesturesEl) {
      this.updateLookCursor();
      return;
    }
    try {
      this.gesturesEl.requestPointerLock?.()?.catch?.(() => {});
    } catch {}
    this.updateLookCursor();
  }
  releasePlanetLook(keepAuto = true) {
    if (!keepAuto) this.wantAutoLock = false;
    if (desktopGame) setDesktopLook(false);
    if (document.pointerLockElement === this.gesturesEl && !this.unlockPending) {
      this.unlockPending = true;
      try {
        document.exitPointerLock?.();
      } catch {
        this.unlockPending = false;
      }
    }
    document.documentElement.classList.remove('planet-camera-look');
  }
  syncPlanetLook() {
    if (this.wantsPlanetLook()) {
      if (desktopGame || this.wantAutoLock) this.requestPlanetLook();
      else this.updateLookCursor();
    } else {
      this.releasePlanetLook(true);
    }
  }
  clear() {
    this.keys.clear();
    this.altKeys.clear();
    this.jumpQueued = false;
    this.pointers.clear();
  }
  down(k: string) {
    return this.native.down(k) || this.keys.has(k);
  }
  key(e: KeyboardEvent, on: boolean) {
    if (!this.active) return;
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      if (on) {
        this.altKeys.add(e.code);
        this.releasePlanetLook(true);
      } else {
        this.altKeys.delete(e.code);
        if (!this.altKeys.size) this.syncPlanetLook();
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (this.native.active && this.native.host.reading() && e.code !== 'Escape' && e.code !== 'KeyB') return;
    if (e.code === 'Tab' || (e.code === 'Enter' && document.activeElement?.tagName === 'BUTTON')) {
      e.stopImmediatePropagation();
      return;
    }
    e.stopImmediatePropagation();
    e.preventDefault();
    if (!on) {
      this.keys.delete(e.code);
      return;
    }
    if (e.repeat || (this.help && !['Escape', 'F1'].includes(e.code))) return;
    if (this.native.active && !this.help && this.native.key(e)) return;
    if (e.code === 'F1') this.action('help');
    else if (e.code === 'Escape') {
      if (this.help) this.action('help');
      else if (this.index) this.action('index');
      else if (this.phase === 'confirm') this.home();
      else this.action('help');
    } else if (this.panel.hidden && e.code === 'KeyF' && this.phase === 'walk' && this.distance() < 6)
      this.action('chart');
    else if (!this.help && this.phase === 'confirm' && e.code === 'Enter') this.action('go');
    else if (this.panel.hidden) {
      this.keys.add(e.code);
      if (e.code === 'Space') this.jumpQueued = true;
      if (this.wantAutoLock && this.wantsPlanetLook() && !desktopGame && document.pointerLockElement !== this.gesturesEl) {
        this.requestPlanetLook();
      }
    }
  }
  phaseTo(p: Phase) {
    if (p !== 'walk') {
      this.releasePlanetLook(false);
      document.body.classList.remove('planet-map-open');
      this.native.leave();
    }
    this.clear();
    this.phase = p;
    this.elapsed = 0;
    this.help = this.index = false;
    this.paint();
  }
  open() {
    if (this.active) return;
    this.homeCamera = this.ctx.camera.clone();
    this.slime.inputLock = true;
    this.slime.keys.clear();
    this.slime.setMenuPointer('star', true);
    document.body.classList.add('st-active');
    this.ui.hidden = false;
    this.phaseTo('confirm');
  }
  persist() {
    if (!this.walker || this.phase !== 'walk') return;
    const id = this.walker.ground.p.id,
      v = this.data.visits[id];
    if (v) {
      v.direction = this.walker.n.toArray();
      this.save.write();
    }
  }
  private ensureOptics() {
    if (!this.optics) this.optics = new PlanetOptics(this.ctx.renderer);
    return this.optics;
  }
  disposeScene() {
    this.token++;
    this.body?.dispose();
    this.body = undefined;
    this.fx?.dispose();
    this.fx = undefined;
    this.ibl?.dispose();
    this.ibl = undefined;
    if (this.scene) release(this.scene);
    this.scene = this.rig = this.sun = this.globe = this.walker = this.sky = this.craft = undefined;
    this.spacePlume = undefined;
    this.warpStreaks = undefined;
    this.constellationLines = [];
    this.chart = [];
  }
  home() {
    const moved = this.phase !== 'confirm';
    this.releasePlanetLook(false);
    document.body.classList.remove('planet-map-open');
    this.persist();
    this.native.leave();
    this.disposeScene();
    this.optics?.dispose();
    this.optics = undefined;
    this.score?.close();
    this.score = undefined;
    this.audio(false);
    this.pad.reset();
    this.ctx.camera.copy(this.homeCamera);
    this.ctx.camera.aspect = innerWidth / innerHeight;
    this.ctx.camera.updateProjectionMatrix();
    this.slime.inputLock = false;
    this.slime.setMenuPointer('star', false, true);
    if (moved) {
      this.slime.teleport([...arrival]);
      this.slime.play(false);
    }
    this.ui.hidden = true;
    document.body.classList.remove('st-active');
    this.phaseTo('home');
  }
  fail(e: unknown) {
    this.error = String(e);
    console.error(e);
    this.phaseTo('error');
  }
  async action(id: string) {
    if (id.startsWith('world')) return this.fly(Number(id.slice(5)));
    if (id === 'home') return this.home();
    if (id === 'help' && this.native.active) {
      this.clear();
      this.help = !this.help;
      const ui = this.native.host.ui;
      if (this.help) {
        this.releasePlanetLook(true);
        ui.guide(starGuide.id);
      } else {
        ui.panel(null);
        ui.showHud(true);
        this.wantAutoLock = true;
        this.syncPlanetLook();
      }
      return;
    }
    if (id === 'help' || id === 'index') {
      this.clear();
      if (id === 'help') this.help = !this.help;
      else this.index = !this.index;
      this.paint();
      return;
    }
    if (id === 'go' || id === 'continue') {
      this.audio(true);
      try {
        this.score = new Score();
      } catch {}
      const ticket = this.token;
      this.phaseTo('loading');
      await this.pad.ready;
      if (ticket !== this.token) return;
      if (this.pad.error) return this.fail('星芽号模型加载失败');
      if (id === 'continue') {
        const p = planets.find((p) => p.id === this.data.last);
        if (p) return this.land(p, true);
      }
      this.phaseTo('launch');
      return;
    }
    if (id === 'chart') return this.showChart();
    if (id === 'dock') {
      this.walker?.reset();
      this.yaw = this.walker?.ground.p.id === 'sun' ? 0.76 : -0.68;
      this.pitch = 0.41;
      this.zoom = 8.7;
    }
    if (id === 'in' || id === 'out') this.scale(id === 'in' ? 0.65 : 1.6);
    if (id === 'land') return this.fly(this.selected);
    if (id === 'prev' || id === 'next') {
      const i = (this.selected + (id === 'next' ? 1 : -1) + planets.length) % planets.length;
      this.select(i);
      this.bearing = this.chart[i].root.position.clone().normalize();
      this.zoom = 7.2;
      return;
    }
    if (id.startsWith('cluster')) {
      const ci = Number(id.slice(7));
      const members = planets.map((p, idx) => (p.cluster === ci ? idx : -1)).filter((idx) => idx >= 0);
      if (members.length) {
        const curPos = members.indexOf(this.selected);
        const nextIdx = curPos >= 0 ? members[(curPos + 1) % members.length] : members[0];
        this.select(nextIdx);
        this.bearing = this.chart[nextIdx].root.position.clone().normalize();
        this.zoom = 7.4;
      }
      return;
    }
    if (id.startsWith('find')) {
      const i = Number(id.slice(4));
      this.select(i);
      this.bearing = this.chart[i].root.position.clone().normalize();
      this.zoom = 6.4;
      this.index = false;
      this.paint();
    }
  }
  scale(f: number) {
    this.zoom = clamp(
      this.zoom * f,
      this.phase === 'chart' ? 2.6 : 1.45,
      this.phase === 'chart' ? 20 : ((this.walker?.ground.r ?? 32) * 6) / Math.min(1, this.camera.aspect),
    );
    if (this.phase === 'walk') {
      if (this.native.mapOpen && this.zoom <= (this.walker?.ground.r ?? 32) * 0.85) this.native.lastZoom = 0;
      this.syncPlanetLook();
    }
  }
  paint() {
    const p = this.phase,
      walk = p === 'walk',
      chart = p === 'chart';
    this.veil.classList.remove('warp');
    this.veil.style.cssText = '';
    this.veil.innerHTML = '';
    this.hud.innerHTML =
      '<div class="st-top"><div class="st-title"></div><nav>' +
      btn('help', 'F1 帮助') +
      btn('home', p === 'confirm' ? '取消' : '返岛') +
      '</nav></div>';
    if (chart)
      this.hud.insertAdjacentHTML('beforeend', '<div class="st-zoom">' + btn('in', '＋') + btn('out', '−') + '</div>');
    if (chart)
      this.hud.insertAdjacentHTML(
        'beforeend',
        '<div class="st-names"></div><div class="st-clusters">' +
          clusters.map((name, ci) => btn('cluster' + ci, name)).join('') +
          '</div><div class="st-bottom">' +
          btn('prev', '◀') +
          btn('index', '星名索引 · 30') +
          btn('land', '降落') +
          btn('next', '▶') +
          '</div>',
      );
    if (walk) this.hud.innerHTML = '<div class="st-pin st-me">● 我</div><div class="st-pin st-dock">✦ 星芽号</div>';
    if (p === 'launch' && this.data.launched)
      this.hud.insertAdjacentHTML('beforeend', '<div class="st-bottom">' + btn('chart', '跳过升空') + '</div>');
    if (chart)
      this.hud.querySelector('.st-names')!.innerHTML = planets.map((p, i) => btn('world' + i, p.name)).join('');
    let content = '';
    if (p === 'confirm')
      content =
        '<small>✦　摘 星 发 射 台　 /　 星 芽 号</small><h2>准备好开启星球旅行了吗？</h2><p>升空约 10 秒。星露海 6 大星群、30 座风格迥异的小星球均可自由探索，随时能回家。</p>' +
        btn('go', '确认升空') +
        (this.data.last ? btn('continue', '继续上次探索') : '') +
        btn('home', '暂不出发');
    if (p === 'error')
      content =
        '<h2>航程暂时中断</h2><p>场景或角色未能加载。可以先回岛，检查资源后再出发。</p>' + btn('home', '安全返岛');
    if (this.index)
      content =
        '<h2>星露海 · ' +
        planets.length +
        ' / ' +
        planets.length +
        '</h2><p>6 大星群共 ' +
        planets.length +
        ' 座星球全部开放，包含太阳系灵感星球、中西文化地标与特色湖海地貌。点击任意星球即可定位。</p>' +
        clusters
          .map((clusterName, ci) => {
            const groupPlanets = planets.filter((p) => p.cluster === ci);
            return (
              '<h3>' +
              clusterName +
              '星群</h3><div class="st-index-grid">' +
              groupPlanets
                .map((p) => {
                  const j = planets.indexOf(p);
                  const visited = (this.data.visits[p.id]?.visits ?? 0) > 0;
                  return (
                    '<button class="st-planet-btn' +
                    (j === this.selected ? ' is-current' : '') +
                    '" data-star="find' +
                    j +
                    '"><b>' +
                    p.name +
                    (visited ? ' ✓' : '') +
                    '</b><small>' +
                    p.tag +
                    ' · ' +
                    p.gravity +
                    'g</small></button>'
                  );
                })
                .join('') +
              '</div>'
            );
          })
          .join('') +
        btn('index', '收起索引');
    if (this.help) content = help + btn('help', '继续旅行 · F1');
    this.panel.hidden = !content;
    this.panel.innerHTML = content ? '<section role="dialog" aria-modal="true">' + content + '</section>' : '';
    this.ui.classList.toggle('st-reading', !!content);
    this.labels();
  }
  labels() {
    const title = this.hud.querySelector('.st-title');
    if (!title) return;
    const p = this.phase,
      star = planets[this.selected],
      n = this.data.visits[star.id]?.visits ?? 0;
    title.innerHTML =
      p === 'chart'
        ? '<b>' +
          clusters[star.cluster] +
          '　·　' +
          star.name +
          '</b><small>' +
          star.tag +
          ' · ' +
          star.bio +
          '　' +
          star.gravity +
          ' g　' +
          (n ? '到访 ' + n + ' 次' : '未到访') +
          '</small>'
        : p === 'walk'
          ? '<b>' +
            this.walker!.ground.p.name +
            '　·　' +
            this.walker!.ground.p.gravity +
            ' g</b><small class="st-nav"></small>'
          : (
              {
                launch: '星芽号 · 正在升空',
                cruise: '星际航行 · 前往' + star.name,
                landing: '正在降落 · ' + star.name,
                loading: '正在准备航程…',
                confirm: '凝露星旅',
                home: '',
                error: '航程中断',
              } as any
            )[p];
    if (p === 'chart') {
      const b = this.hud.querySelector('[data-star=land]');
      if (b) b.textContent = '降落 · ' + star.name;
      clusters.forEach((_, ci) => {
        const cb = this.hud.querySelector('[data-star=cluster' + ci + ']');
        if (cb) cb.classList.toggle('is-active', ci === star.cluster);
      });
    }
  }
  select(i: number) {
    if (this.selected !== i) {
      this.selected = i;
      this.labels();
    }
  }
  setup(planetId = 'sun') {
    this.scene = new T.Scene();
    this.rig = createPlanetLights(this.scene, planetId === 'chart' ? 'sun' : planetId);
    this.sun = this.rig.sun;
    this.ibl = bakePlanetIBL(this.ctx.renderer, planetId);
    this.scene.environment = this.ibl.texture;
    this.sky = sky(this.scene, planetId);
  }
  private buildMilkyWayBackdrop(scene: T.Scene) {
    const galaxy = new T.Group();
    galaxy.rotation.z = MILKY_WAY_TILT_Z;

    // 1. Soft glowing galactic nebula band wrapping 360° along the tilted Milky Way plane
    const bandMat = new T.ShaderMaterial({
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          float lon = atan(vDir.x, -vDir.z);
          float lat = asin(clamp(vDir.y, -1.0, 1.0));
          float wave = 0.08 * sin(lon * 2.0 + 0.4) + 0.045 * cos(lon * 3.0 - 0.9);
          float dLat = lat - wave;
          float core = exp(-dLat * dLat / 0.028);
          float halo = exp(-dLat * dLat / 0.14);
          float wisp = 0.68 + 0.32 * sin(lon * 5.0 + dLat * 9.0) * cos(lon * 3.0 - dLat * 6.0);
          float dustRift = 1.0 - 0.32 * exp(-pow((dLat + 0.025 * sin(lon * 4.0)) / 0.045, 2.0));
          vec3 colHalo = vec3(0.26, 0.56, 0.72);
          vec3 colCore = vec3(0.95, 0.87, 0.68);
          vec3 col = mix(colHalo, colCore, core * 0.65) * wisp * dustRift;
          float alpha = (halo * 0.15 + core * 0.16) * wisp;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const bandMesh = new T.Mesh(new T.SphereGeometry(360, 48, 28), bandMat);
    galaxy.add(bandMesh);

    // 2. Layered star-dust particles concentrated along the Milky Way ribbon (2,200 stars)
    const count = 2200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new T.Color(0xfff6dc),
      new T.Color(0xcff4ff),
      new T.Color(0xffe19c),
      new T.Color(0xd8d0ff),
      new T.Color(0xffffff),
    ];
    let seed = 133791;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const lon = rand() * Math.PI * 2;
      // Box-Muller-like sum of 3 uniforms for natural dense galactic core fading smoothly outward
      const gauss = (rand() + rand() + rand() - 1.5) * 0.34;
      const wave = 0.08 * Math.sin(lon * 2 + 0.4);
      const lat = clamp(gauss + wave, -1.25, 1.25);
      const dist = 210 + rand() * 145;
      const cl = Math.cos(lat);
      positions[i * 3] = Math.sin(lon) * cl * dist;
      positions[i * 3 + 1] = Math.sin(lat) * dist;
      positions[i * 3 + 2] = -Math.cos(lon) * cl * dist;
      const c = palette[Math.floor(rand() * palette.length)];
      const bright = 0.52 + 0.48 * rand();
      colors[i * 3] = c.r * bright;
      colors[i * 3 + 1] = c.g * bright;
      colors[i * 3 + 2] = c.b * bright;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.BufferAttribute(colors, 3));

    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 64;
    spriteCanvas.height = 64;
    const sctx = spriteCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,248,225,0.82)');
    grad.addColorStop(0.65, 'rgba(180,232,255,0.22)');
    grad.addColorStop(1, 'rgba(180,232,255,0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 64);
    const spriteMap = new T.CanvasTexture(spriteCanvas);

    const dust = new T.Points(
      geo,
      new T.PointsMaterial({
        size: 3.1,
        map: spriteMap,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    galaxy.add(dust);
    scene.add(galaxy);
  }
  private buildConstellationLines(scene: T.Scene) {
    this.constellationLines = [];
    const ct = Math.cos(-MILKY_WAY_TILT_Z);
    const st = Math.sin(-MILKY_WAY_TILT_Z);
    for (let ci = 0; ci < clusters.length; ci++) {
      const members = planets
        .map((p, idx) => ({
          p,
          idx,
          pos: this.chart[idx].root.position as T.Vector3,
          dir: (this.chart[idx].root.position as T.Vector3).clone().normalize(),
        }))
        .filter((m) => m.p.cluster === ci);
      // Chain constellation stars by angular nearest neighbor starting from leftmost longitude
      members.sort((a, b) => {
        const ax = a.dir.x * ct - a.dir.y * st;
        const bx = b.dir.x * ct - b.dir.y * st;
        return Math.atan2(ax, -a.dir.z) - Math.atan2(bx, -b.dir.z);
      });
      const ordered = [members.shift()!];
      while (members.length) {
        const prev = ordered[ordered.length - 1];
        let bestIdx = 0;
        let bestDot = -2;
        for (let k = 0; k < members.length; k++) {
          const d = prev.dir.dot(members[k].dir);
          if (d > bestDot) {
            bestDot = d;
            bestIdx = k;
          }
        }
        ordered.push(members.splice(bestIdx, 1)[0]);
      }
      const pts = ordered.map((m) => m.pos.clone());
      const geo = new T.BufferGeometry().setFromPoints(pts);
      const mat = new T.LineBasicMaterial({
        color: ci === 0 ? 0xffebad : 0x9bdcf0,
        transparent: true,
        opacity: ci === 0 ? 0.18 : 0.05,
        depthWrite: false,
      });
      const line = new T.Line(geo, mat);
      line.renderOrder = 1;
      scene.add(line);
      this.constellationLines.push(line);
    }
  }
  private buildHyperspaceStreaks(scene: T.Scene) {
    const group = new T.Group();
    const streakGeo = new T.CylinderGeometry(0.007, 0.024, 1, 5);
    const palette = [0xfff6d2, 0xa8eeff, 0xffd27a, 0xffffff, 0x7ddcff];
    let seed = 42421;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 140; i++) {
      const mat = new T.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
      const m = new T.Mesh(streakGeo, mat);
      const angle = rand() * Math.PI * 2;
      // Keep an open cylindrical corridor around the rocket so streaks frame it without slicing across its face
      const rad = 4.6 + rand() * 14.0;
      m.userData = {
        x: Math.cos(angle) * rad,
        z: Math.sin(angle) * rad - 4,
        phase: rand(),
        speed: 0.8 + rand() * 1.15,
        len: 0.9 + rand() * 2.2,
      };
      group.add(m);
    }
    scene.add(group);
    return group;
  }
  async showChart() {
    if (this.phase === 'launch') {
      this.data.launched = true;
      this.save.write();
    }
    this.persist();
    this.disposeScene();
    this.pad.reset();
    this.phaseTo('loading');
    const ticket = this.token;
    try {
      const optics = this.ensureOptics();
      this.setup('chart');
      this.buildMilkyWayBackdrop(this.scene!);
      for (const [i, p] of planets.entries()) {
        const m = await globe(new PlanetSurface(p), true, this.ctx.pipeline.water, undefined, {
          waterOpaque: optics.waterOpaque,
        });
        if (ticket !== this.token) {
          release(m.root);
          return;
        }
        const { dir, distance, radius } = chartPlacement(i);
        m.root.scale.setScalar(radius / p.radius);
        m.root.userData.radius = radius;
        m.root.position.set(dir[0], dir[1], dir[2]).normalize().multiplyScalar(distance);
        this.scene!.add(m.root);
        this.chart.push(m);
      }
      this.buildConstellationLines(this.scene!);
      const ship = await model('starbud');
      if (ticket !== this.token) return;
      this.craft = ship;
      this.scene!.add(ship);
      ship.scale.setScalar(0.064);
      this.yaw = 0;
      this.pitch = 0;
      this.zoom = 8;
      this.selected = 0;
      this.bearing = undefined;
      this.phaseTo('chart');
    } catch (e) {
      if (ticket === this.token) this.fail(e);
    }
  }
  async land(p: PlanetPreset, resume = false) {
    this.persist();
    this.disposeScene();
    const ticket = this.token;
    this.selected = planets.indexOf(p);
    this.phaseTo('loading');
    try {
      const optics = this.ensureOptics();
      const g = new PlanetSurface(p);
      const meadowMotion = new PlanetMeadowMotion();
      const ripples = new PlanetWaterRipples();
      const m = await globe(g, false, this.ctx.pipeline.water, this.ctx.islandCoast?.marineModels, {
        ripples,
        waterOpaque: optics.waterOpaque,
        meadowMotion,
      });
      if (ticket !== this.token) {
        release(m.root);
        return;
      }
      this.camera.fov = 48;
      this.setup(p.id);
      this.globe = m;
      this.scene!.add(m.root);
      this.walker = new Walker(g);
      this.fx = new PlanetFX(this.scene!, g, m.light, meadowMotion, ripples);
      this.body = new PlanetBody(this.ctx.renderer, optics);
      this.yaw = p.id === 'sun' ? 0.76 : -0.68;
      this.pitch = 0.41;
      this.zoom = 8.7;
      this.pendingResume = resume;
      this.phaseTo('landing');
    } catch (e) {
      if (ticket === this.token) this.fail(e);
    }
  }
  arrive() {
    const w = this.walker!,
      id = w.ground.p.id,
      v = this.data.visits[id];
    if (this.pendingResume && v) w.reset(new V(...v.direction));
    this.data.last = id;
    this.data.visits[id] = {
      visits: (v?.visits ?? 0) + 1,
      direction: w.n.toArray(),
      dock: [0, 1, 0],
      version: w.ground.p.version,
    };
    this.save.write();
    this.phaseTo('walk');
    this.native.enter();
    this.lastPaused = false;
    this.lastMapView = false;
    this.resumePlanetLook();
  }
  distance() {
    const w = this.walker!;
    return Math.acos(clamp(w.n.y, -1, 1)) * w.ground.r;
  }
  hit(e: PointerEvent) {
    const ray = new T.Raycaster();
    ray.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, this.camera);
    let best = Infinity,
      index = -1;
    this.chart.forEach((m, i) => {
      const p = ray.ray.intersectSphere(new T.Sphere(m.root.position, m.root.userData.radius * 1.12), new V());
      if (p && p.distanceTo(this.camera.position) < best) {
        best = p.distanceTo(this.camera.position);
        index = i;
      }
    });
    return index;
  }
  pin(el: any, pos: any) {
    if (!el) return;
    const p = pos.clone().project(this.camera);
    el.hidden = p.z > 1 || p.z < -1;
    el.style.left = 50 + 50 * p.x + '%';
    el.style.top = 50 - 50 * p.y + '%';
  }
  fly(i: number) {
    if (this.phase !== 'chart') return;
    this.selected = i;
    this.depart = {
      position: this.camera.position.clone(),
      rotation: this.camera.quaternion.clone(),
      ship: this.craft.position.clone(),
    };
    this.phaseTo('cruise');
  }
  chartFrame(dt: number) {
    const c = this.camera,
      flight = this.phase === 'cruise',
      target = this.chart[this.selected].root;
    c.up.copy(Y);
    c.fov = clamp((48 * this.zoom) / 8, 18, 85);
    c.updateProjectionMatrix();
    if (this.bearing) {
      const to = Math.atan2(this.bearing.x, -this.bearing.z),
        f = 1 - Math.exp(-dt * 5);
      const dYaw = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw));
      const dPitch = Math.asin(this.bearing.y) - this.pitch;
      this.yaw += dYaw * f;
      this.pitch += dPitch * f;
      if (Math.abs(dYaw) < 0.025 && Math.abs(dPitch) < 0.025) this.bearing = undefined;
    }
    const view = new V(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    c.position.set(0, 0, 0);
    c.lookAt(view);
    if (flight) {
      const start = this.depart!,
        f = ease(this.elapsed / 3.2),
        turn = ease(this.elapsed / 0.86),
        r = target.userData.radius;
      const dir = target.position.clone().normalize(),
        end = target.position.clone().addScaledVector(dir, -r * 2.9);
      c.position.lerpVectors(start.position, end, f);
      c.lookAt(target.position);
      c.quaternion.slerpQuaternions(start.rotation, c.quaternion.clone(), turn);
      this.veil.style.background = 'rgba(204,243,255,' + ease((this.elapsed - 2.89) / 0.31) + ')';
      if (this.elapsed >= 3.2) {
        void this.land(planets[this.selected]);
        return;
      }
    }
    c.updateMatrixWorld();

    // Soft top-left-front storybook key light casting gentle tree/hill shadows across the hero planet
    const sunDir = new V(-0.46, 0.72, 0.52).normalize();
    const heroR = target.userData.radius;
    const rig = this.rig!;
    rig.sun.castShadow = true;
    rig.sun.target.position.copy(target.position);
    rig.sun.position.copy(target.position).addScaledVector(sunDir, heroR * 4.5);
    rig.sun.color.set(0xfff0cc);
    rig.sun.intensity = 2.35;
    const span = heroR * 1.48;
    Object.assign(rig.sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: heroR * 12 });
    rig.sun.shadow.camera.updateProjectionMatrix();
    rig.sun.shadow.radius = 3.2;
    rig.sun.shadow.normalBias = 0.045;
    rig.bounce.target.position.copy(target.position);
    rig.bounce.position.copy(target.position).addScaledVector(sunDir, -heroR * 3).add(new V(0, -heroR, 0));
    rig.bounce.color.set(0x7ac4d6);
    rig.bounce.intensity = 0.62;

    // Subtle constellation silk filament highlighting only the active Milky Way cluster
    const activeCluster = planets[this.selected]?.cluster ?? 0;
    this.constellationLines.forEach((line, ci) => {
      const mat = line.material as T.LineBasicMaterial;
      const active = ci === activeCluster;
      mat.color.set(active ? 0xffebad : 0x9bdcf0);
      mat.opacity = flight ? 0.03 : active ? 0.18 + 0.04 * Math.sin(this.time * 2.2) : 0.05;
    });

    // Update all 30 mini planets and collect candidate 2D screen labels for overlap-free display
    const labelCandidates: { i: number; el: HTMLElement; sx: number; sy: number; dist: number; prio: number }[] = [];
    this.chart.forEach((m, i) => {
      m.root.rotation.set(
        i === 0 ? 0.48 : 0.35 + (i % 5) * 0.12,
        this.time * 0.029 + i * 0.63 + (i === 0 ? -0.53 : 0),
        -0.22 + (i % 3) * 0.09,
      );
      m.setEnvironment(sunDir, 1, 1);
      m.update(this.time);
      const label = this.hud.querySelector<HTMLElement>('[data-star=world' + i + ']');
      if (!label) return;
      label.classList.toggle('st-selected', i === this.selected);
      if (flight) {
        label.hidden = true;
        return;
      }
      const offset = new V(0, -m.root.userData.radius * 1.32, 0).applyQuaternion(c.quaternion);
      const pLabel = m.root.position.clone().add(offset).project(c);
      const pCenter = m.root.position.clone().project(c);
      if (pLabel.z > 1 || pLabel.z < -1 || Math.abs(pCenter.x) > 0.92 || pCenter.y > 0.82 || pCenter.y < -0.72) {
        label.hidden = true;
        return;
      }
      const sx = (0.5 + 0.5 * pLabel.x) * innerWidth;
      const sy = (0.5 - 0.5 * pLabel.y) * innerHeight;
      if (sy < 74 || sy > innerHeight - 118 || sx < 44 || sx > innerWidth - 44) {
        label.hidden = true;
        return;
      }
      labelCandidates.push({
        i,
        el: label,
        sx,
        sy,
        dist: m.root.position.distanceTo(c.position),
        prio: i === this.selected ? 0 : planets[i].cluster === activeCluster ? 1 : 2,
      });
    });
    labelCandidates.sort((a, b) => a.prio - b.prio || a.dist - b.dist);
    const placed: { sx: number; sy: number }[] = [];
    const minDx = innerWidth < 600 ? 74 : 96;
    const minDy = innerWidth < 600 ? 28 : 34;
    for (const item of labelCandidates) {
      const collides =
        item.prio > 0 && placed.some((q) => Math.abs(q.sx - item.sx) < minDx && Math.abs(q.sy - item.sy) < minDy);
      item.el.hidden = collides;
      if (!collides) {
        item.el.style.left = (item.sx / innerWidth) * 100 + '%';
        item.el.style.top = (item.sy / innerHeight) * 100 + '%';
        placed.push({ sx: item.sx, sy: item.sy });
      }
    }

    const f = flight ? ease(this.elapsed / 3.2) : 0,
      scale = Math.tan((c.fov * Math.PI) / 360) / 0.445;
    this.craft.position
      .set(
        -1.15 * Math.min(1, c.aspect) * (1 - f) * scale,
        (-0.66 + 0.03 * Math.sin(this.time) + 0.56 * f) * scale,
        -2.95 - f * 1.6,
      )
      .applyMatrix4(c.matrixWorld);
    this.craft.scale.setScalar((c.aspect < 0.85 ? 0.038 : 0.06) * scale);
    this.craft.quaternion.copy(c.quaternion);
    this.craft.rotateZ(-0.56 * (1 - f));
    this.craft.rotateX(-1.52 * ease(f * 2.7));
    this.craft.rotateY(-0.36);

    // Sync optics state for chart / cruise
    this.opticsState.sunDir.copy(sunDir);
    this.opticsState.sunColor.set(0xfff0cc);
    this.opticsState.skyHorizon.set(0x6eb6c8);
    this.opticsState.skyZenith.set(0x215d82);
    this.opticsState.daylight = 0.92;
    this.opticsState.time = this.time;
    this.opticsState.ice = false;
    this.opticsState.underwater = 0;
    this.opticsState.underwaterDepth = 0;
    this.opticsState.globeZoom = 1;
    this.opticsState.isChart = true;
    this.opticsState.gtaoEnabled = false;
    this.opticsState.painterlyTier = this.ctx.pipeline?.painterlyTier ?? 2;
  }
  surfaceFrame(dt: number) {
    const w = this.walker!,
      g = w.ground,
      m = this.globe!,
      c = this.camera,
      landing = this.phase === 'landing';
    const pal = planetPalette(g.p.id);
    const slimeQuality = this.slime.quality ?? 'balanced';

    const a = +this.down('KeyD') - +this.down('KeyA') + this.native.stick[0],
      b = +this.down('KeyS') - +this.down('KeyW') + this.native.stick[1],
      co = Math.cos(this.yaw),
      si = Math.sin(this.yaw);
    if (!landing && dt > 0)
      w.step(
        dt,
        a * co + b * si,
        b * co - a * si,
        this.down('ShiftLeft') || this.down('ShiftRight'),
        this.jumpQueued || this.down('Space'),
        this.down('KeyC') || this.down('ShiftLeft') || this.down('ShiftRight'),
        this.down('KeyC') && !w.wet,
      );
    if (dt > 0) this.jumpQueued = false;
    if (dt) this.body!.step(w, dt, slimeQuality);
    if (this.body!.error) throw Error(this.body!.error);

    const foot = g.point(w.n, w.alt),
      target = foot.clone().addScaledVector(w.n, 0.68);
    const k = ease((this.zoom / g.r - 0.45) / 1.7);
    target.multiplyScalar(1 - k);
    // Allow full vertical orbit (south to north hemisphere) on planet map & globe zoom instead of locking pitch.
    const [pitchMin, pitchMax] = this.pitchBounds();
    this.pitch = clamp(this.pitch, pitchMin, pitchMax);
    const arm = new V()
      .setFromSphericalCoords(this.zoom, Math.PI / 2 - this.pitch, this.yaw)
      .applyQuaternion(w.q);
    c.position.copy(target).add(arm);
    c.up.copy(w.n);
    document.body.classList.toggle('planet-map-open', this.inMapView);

    let underwater = 0;
    let underwaterDepth = 0;
    if (landing) {
      const f = ease(this.elapsed / 6),
        r = g.r,
        far = (3.5 * r) / Math.min(1, c.aspect);
      const start = new V(-0.36 * far, 0.84 * far, 0.58 * far);
      c.position.lerp(start, (1 - f) ** 2);
      target.multiplyScalar(1 - (1 - f) ** 3);
      m.ship.position.copy(g.point(Y, g.height(Y) - 0.08 + far * 0.49 * (1 - f) ** 2));
      m.ship.traverse((o: any) => {
        if (o.name.startsWith('Passenger')) o.visible = f < 0.98;
      });
      this.veil.style.background =
        'rgba(232,248,255,' +
        (1 - ease(this.elapsed / 0.48) + 0.54 * Math.exp(-((this.elapsed - 3.2) ** 2) / 0.13)) +
        ')';
      if (this.elapsed >= 6) this.arrive();
    } else {
      // Keep the near camera above the same radial ground used for contact.
      const n = c.position.clone().normalize(),
        min = g.r + g.height(n) + 0.24;
      if (c.position.length() < min) c.position.setLength(min);
      // Cut away the parked ship only while it sits between the eye and the slime.
      const sight = new T.Line3(target, c.position),
        base = m.ship.position;
      m.ship.visible =
        this.zoom >= 20 ||
        ![1, 2.4, 3.8, 5].some((y) => {
          const point = base.clone().addScaledVector(Y, y);
          return sight.closestPointToPoint(point, true, new V()).distanceTo(point) < (y < 2 ? 1.8 : 1.35);
        });
      const camLen = c.position.length();
      if (camLen < g.r) {
        underwater = 1;
        underwaterDepth = g.r - camLen;
      }
      this.scene!.fog = underwater
        ? new T.FogExp2(g.p.water.deep, 0.085)
        : new T.FogExp2(g.p.atmo.fogColor, g.p.atmo.fogDensity * (1 - k));
      this.veil.style.background = '';

      if (this.time - this.lastSave > 12) {
        this.lastSave = this.time;
        this.persist();
      }
    }
    c.lookAt(target);
    c.updateMatrixWorld();

    // Globe zoom factor (0 = walking on surface, 1 = orbiting miniature globe view)
    const camAltRatio = c.position.length() / g.r - 1;
    const globeZoom = clamp(ease((camAltRatio - 0.35) / 1.15));

    // Three-point sun + sky-bounce rig with dynamic frustum scaling so shadows stay lush at ALL zoom levels!
    const sunDir = new V(0.54, 0.76, -0.32).normalize().applyQuaternion(w.q);
    const rig = this.rig!;
    const focusCenter = foot.clone().multiplyScalar(1 - globeZoom);
    const shadowSpan = 38 + (g.r * 1.34 - 38) * globeZoom;
    rig.sun.target.position.copy(focusCenter);
    rig.sun.position.copy(focusCenter).addScaledVector(sunDir, shadowSpan * 1.65 + 24);
    rig.sun.color.set(pal.sunColor);
    rig.sun.intensity = pal.sunIntensity;
    rig.sun.castShadow = true;
    Object.assign(rig.sun.shadow.camera, {
      left: -shadowSpan,
      right: shadowSpan,
      top: shadowSpan,
      bottom: -shadowSpan,
      near: 0.5,
      far: shadowSpan * 5 + 90,
    });
    rig.sun.shadow.camera.updateProjectionMatrix();
    rig.sun.shadow.radius = 2.4 + globeZoom * 1.8;
    rig.sun.shadow.normalBias = 0.032 + globeZoom * (g.r * 0.0014);

    const bounceDir = sunDir.clone().negate().addScaledVector(w.n, 0.45).normalize();
    rig.bounce.target.position.copy(focusCenter);
    rig.bounce.position.copy(focusCenter).addScaledVector(bounceDir, 55);
    rig.bounce.color.set(pal.bounceColor);
    rig.bounce.intensity = pal.bounceIntensity;

    // Update spherical slime interactions (grass parting, 6-element trail, water splashes/ripples, shadow proxy)
    if (!landing && this.fx) {
      this.fx.update(
        dt,
        w,
        this.slime.element,
        this.time,
        this.body?.primaryRadii,
        this.body?.primaryCenterY ?? 0.24,
        this.zoom < g.r * 1.15,
      );
    }

    const quality = this.ctx.U?.uGrassDensity?.value ?? 1;
    m.setEnvironment(sunDir, globeZoom, quality);
    m.update(this.time, c, foot);

    if (!landing) {
      this.native.update();
      const me = this.hud.querySelector<HTMLElement>('.st-me')!,
        dock = this.hud.querySelector<HTMLElement>('.st-dock')!;
      this.pin(me, foot);
      this.pin(dock, g.point(Y, 8));
      me.hidden ||= this.zoom < 20;
      dock.hidden ||= this.zoom < 20;
    }

    // Sync unified post-processing & slime lighting state
    this.opticsState.sunDir.copy(sunDir);
    this.opticsState.sunColor.set(pal.sunColor);
    this.opticsState.skyHorizon.set(pal.skyHorizon);
    this.opticsState.skyZenith.set(pal.skyZenith);
    this.opticsState.daylight = pal.daylight;
    this.opticsState.time = this.time;
    this.opticsState.ice = g.p.terrain.frost >= 0.7;
    this.opticsState.underwater = underwater;
    this.opticsState.underwaterDepth = underwaterDepth;
    this.opticsState.globeZoom = globeZoom;
    this.opticsState.isChart = false;
    this.opticsState.gtaoEnabled = this.ctx.pipeline?.gtaoEnabled ?? true;
    this.opticsState.painterlyTier = this.ctx.pipeline?.painterlyTier ?? 2;
  }
  frame(dt: number) {
    if (!this.active) return false;
    const paused = !this.panel.hidden || (this.native.active && this.native.paused) || document.hidden;
    if (this.phase === 'walk' && this.native.active) {
      const mapView = this.inMapView;
      if (paused !== this.lastPaused || mapView !== this.lastMapView) {
        this.lastPaused = paused;
        this.lastMapView = mapView;
        this.syncPlanetLook();
      }
    }
    if (paused) dt = 0;
    this.elapsed += dt;
    this.time += dt;
    this.score?.update(this.phase === 'launch' ? this.elapsed : this.time, this.phase === 'launch', paused);
    if (this.phase === 'confirm') return false;
    if (this.phase === 'launch') {
      const t = this.elapsed;
      this.pad.launch(t, this.ctx.camera);
      // Clean atmospheric cloud-break flash around t = 7.35, then luminous star-warp bloom into Star Chart
      const cloudBreak = Math.exp(-((t - 7.35) ** 2) / 0.085);
      const bloomOut = ease((t - 9.48) / 0.52);
      const warpK = ease((t - 7.8) / 2.2);
      this.veil.style.background =
        'radial-gradient(circle at 50% 48%, rgba(255,248,220,' +
        (bloomOut * 0.95).toFixed(3) +
        ') 0%, rgba(160,235,255,' +
        (bloomOut * 0.68).toFixed(3) +
        ') 54%, rgba(18,52,86,' +
        (bloomOut * 0.25).toFixed(3) +
        ') 100%), rgba(236,249,255,' +
        (cloudBreak * 0.92).toFixed(3) +
        ')';
      if (t > 8.15) {
        this.veil.style.setProperty('--warp', String(warpK));
        this.veil.classList.add('warp');
      } else this.veil.classList.remove('warp');
      if (t >= 10) {
        this.veil.classList.remove('warp');
        void this.showChart();
        return true;
      }
      if (t < 7.35) return false;
      if (!this.scene) {
        this.ensureOptics();
        this.setup('dream');
        this.buildMilkyWayBackdrop(this.scene!);
        this.craft = this.pad.ship.clone(true);
        // Remove any nested pad plume cloned from pad.ship and mount a fresh layer-0 volumetric plume
        const oldPlume = this.craft.getObjectByName('RocketPlume');
        if (oldPlume) oldPlume.parent?.remove(oldPlume);
        this.craft.traverse((o: any) => {
          o.layers.set(0);
          o.userData.library = true;
        });
        this.spacePlume = createRocketPlume(0, true);
        this.spacePlume.root.position.set(0, 0.36, 0);
        this.craft.add(this.spacePlume.root);
        this.scene!.add(this.craft);
        this.warpStreaks = this.buildHyperspaceStreaks(this.scene!);
      }
      const spaceT = clamp((t - 7.35) / 2.65, 0, 1);
      const surge = ease(spaceT);
      // Animate volumetric Mach-diamond plasma plume & engine vibration
      const rumbleX = Math.sin(t * 72) * 0.035 * (1 - surge * 0.3);
      const rumbleY = Math.cos(t * 89) * 0.035 * (1 - surge * 0.3);
      this.craft.position.set(rumbleX - surge * 0.65, -2.1 + surge * 1.15 + rumbleY, -surge * 2.4);
      this.craft.rotation.set(0.14 * surge, 0.18 + spaceT * 0.32, -0.32 * ease(spaceT * 1.1));
      this.spacePlume?.update(t, 1.05 + 0.32 * surge);

      // Animate 160 3D radial hyperspace starlight streaks streaming past the climbing rocket
      if (this.warpStreaks) {
        this.warpStreaks.rotation.z = this.craft.rotation.z;
        const speedMult = 18 + 64 * surge * surge;
        this.warpStreaks.children.forEach((o) => {
          const d = o.userData;
          const cycle = (d.phase + (t - 7.35) * d.speed * (0.45 + 1.9 * surge)) % 1;
          const y = 24 - cycle * 48;
          o.position.set(d.x, y, d.z);
          o.scale.set(1, d.len * (0.65 + (speedMult / 24) * 1.35), 1);
          const fade = Math.sin(cycle * Math.PI);
          ((o as T.Mesh).material as T.MeshBasicMaterial).opacity = fade * (0.28 + 0.65 * surge);
        });
      }

      // Dynamic wide-angle tracking camera with hyperspace FOV surge
      const c = this.camera,
        r = this.ctx.renderer;
      c.aspect = innerWidth / innerHeight;
      c.fov = 48 + 18 * surge * surge;
      c.updateProjectionMatrix();
      c.up.copy(Y);
      c.position.set(
        4.1 - surge * 1.1 + Math.sin(t * 51) * 0.04,
        -0.3 + surge * 0.9 + Math.cos(t * 67) * 0.03,
        13.8 - surge * 2.6,
      );
      c.lookAt(this.craft.position.x * 0.5, this.craft.position.y + 1.8, this.craft.position.z);
      c.updateMatrixWorld();

      // Warm key sunlight on the ascending ship
      if (this.rig) {
        const sunDir = new V(-0.48, 0.68, 0.55).normalize();
        this.rig.sun.castShadow = false;
        this.rig.sun.position.copy(sunDir).multiplyScalar(28);
        this.rig.sun.target.position.copy(this.craft.position);
        this.rig.sun.intensity = 2.35;
        this.opticsState.sunDir.copy(sunDir);
      }
      this.sky?.(this.time, c, 0);
      this.opticsState.time = this.time;
      this.opticsState.daylight = 0.85;
      this.opticsState.globeZoom = 1;
      this.opticsState.isChart = true;
      this.opticsState.gtaoEnabled = false;
      this.opticsState.painterlyTier = this.ctx.pipeline?.painterlyTier ?? 2;
      r.setRenderTarget(null);
      if (this.optics) this.optics.draw(r, this.scene!, c, this.opticsState);
      else r.render(this.scene!, c);
      return true;
    }
    if (this.phase === 'loading' || this.phase === 'error') return true;
    syncPlanetMaterialStyle();
    const r = this.ctx.renderer,
      c = this.camera,
      auto = r.autoClear,
      shadow = r.shadowMap.enabled,
      refresh = r.shadowMap.autoUpdate;
    try {
      c.aspect = innerWidth / innerHeight;
      c.far = 4000;
      c.updateProjectionMatrix();
      r.autoClear = true;
      r.shadowMap.enabled = true;
      r.shadowMap.autoUpdate = true;
      r.setRenderTarget(null);
      if (this.phase === 'chart' || this.phase === 'cruise') {
        this.chartFrame(dt);
        if (!this.scene) return true;
      } else this.surfaceFrame(dt);
      const atmo = this.walker ? 1 - ease((c.position.length() / this.walker.ground.r - 1.18) / 0.95) : 0;
      this.sky?.(this.time, c, atmo, this.opticsState.sunDir);
      if (this.phase === 'walk' && this.body) {
        this.body.draw(
          this.scene!,
          c,
          this.walker!,
          this.time,
          this.slime.element,
          this.opticsState,
          this.slime.quality ?? 'balanced',
        );
      } else if (this.optics && this.scene) {
        this.optics.draw(r, this.scene, c, this.opticsState);
      } else if (this.scene) {
        r.render(this.scene, c);
      }
    } catch (e) {
      this.fail(e);
    } finally {
      r.setRenderTarget(null);
      r.autoClear = auto;
      r.shadowMap.enabled = shadow;
      r.shadowMap.autoUpdate = refresh;
    }
    return true;
  }
}
