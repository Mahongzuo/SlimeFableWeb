import { L, tx } from '../i18n/locale';

type Localized = ReturnType<typeof L>;

export type TravelThemeId =
  | 'home'
  | 'cangque'
  | 'atlantis'
  | 'four-harbors'
  | 'crystal-palace'
  | 'cliff-house'
  | 'vol01'
  | 'vol02'
  | 'vol03'
  | 'vol04'
  | 'vol05';

interface TravelThemeMeta {
  bg: string;
  eyebrow: Localized;
  tip: Localized;
  accent: string;
}

const THEMES: Record<TravelThemeId, TravelThemeMeta> = {
  home: {
    bg: 'assets/travel-bg/home.jpg',
    eyebrow: L('凝露群岛 · 归港航线', 'Dewdrop Archipelago · Homeward'),
    tip: L('风车丘与六座时光门正沐浴在海风与晨光里。', 'Windmill hill and the six time gates await in the morning sea breeze.'),
    accent: '#7eead2',
  },
  cangque: {
    bg: 'assets/travel-bg/cangque.jpg',
    eyebrow: L('凝露群岛 · 沧阙岛', 'Dewdrop Archipelago · Cangque Isle'),
    tip: L('朱红古阙依崖而立，沿南港石道登临照潮门。', 'Vermilion pavilions crown the sea cliffs above South Quay.'),
    accent: '#ff9473',
  },
  atlantis: {
    bg: 'assets/travel-bg/atlantis.jpg',
    eyebrow: L('凝露群岛 · 沉星花园', 'Dewdrop Archipelago · Starlit Garden'),
    tip: L('白石穹廊与莲座石桥浮于碧蓝水镜之上。', 'White marble colonnades and lotus bridges float above azure canals.'),
    accent: '#8cd6ff',
  },
  'four-harbors': {
    bg: 'assets/travel-bg/four-harbors.jpg',
    eyebrow: L('凝露群岛 · 四津嘉年华', 'Dewdrop Archipelago · Four Harbors'),
    tip: L('四湾灯火相连，摩天轮与钟塔在晚霞中缓缓转动。', 'Four bays glow beneath the Ferris wheel, carousel, and bell tower.'),
    accent: '#ffd07d',
  },
  'crystal-palace': {
    bg: 'assets/travel-bg/crystal-palace.jpg',
    eyebrow: L('凝露群岛 · 水晶宫岛', 'Dewdrop Archipelago · Crystal Palace Isle'),
    tip: L('穿过玫瑰花境与双层喷泉，玻璃穹顶里回荡着乐声。', 'Past rose gardens and twin fountains, music echoes under the glass dome.'),
    accent: '#ffe999',
  },
  'cliff-house': {
    bg: 'assets/travel-bg/cliff-house.jpg',
    eyebrow: L('凝露群岛 · 悬崖城堡岛', 'Dewdrop Archipelago · Cliff House Isle'),
    tip: L('赤顶红塔高踞海崖，七池浴场与潮池礁湾正候游人。', 'Crimson towers overlook the seven-pool glass bathhouse and rocky tide pools.'),
    accent: '#ffb290',
  },
  vol01: {
    bg: 'assets/travel-bg/vol01.jpg',
    eyebrow: L('世界地图册 · 经典八国', 'World Atlas · Classic Eight'),
    tip: L('从樱雪富士到极光冰原，跨越八方风土人情。', 'From cherry-blossom Fuji to northern lights across eight iconic horizons.'),
    accent: '#82ebd5',
  },
  vol02: {
    bg: 'assets/travel-bg/vol02.jpg',
    eyebrow: L('世界地图册 · 八国地标', 'World Atlas · World Landmarks'),
    tip: L('漫步古桥水城与山海奇观，聆听千年的风声。', 'Wander ancient arches, sunlit domes, and timeless coastal landmarks.'),
    accent: '#ffd88a',
  },
  vol03: {
    bg: 'assets/travel-bg/vol03.jpg',
    eyebrow: L('世界地图册 · 中国八城', 'World Atlas · Cities of China'),
    tip: L('宫墙金瓦、外滩江潮与烟雨湖山，八城画卷正徐徐展开。', 'Golden palace eaves, riverfront skylines, and misty lotus lakes unfold.'),
    accent: '#ffd073',
  },
  vol04: {
    bg: 'assets/travel-bg/vol04.jpg',
    eyebrow: L('世界地图册 · 世界八景', 'World Atlas · World Landscapes'),
    tip: L('碧蓝峡湾、金顶古寺与碧海梯田，尽收山海之间。', 'Deep Nordic fjords, gilded spires, and emerald island terraces await.'),
    accent: '#7fe6d2',
  },
  vol05: {
    bg: 'assets/travel-bg/vol05.jpg',
    eyebrow: L('世界地图册 · 美国八城', 'World Atlas · Cities of America'),
    tip: L('穿过海湾红桥与摩天光影，沿着滨海大道自由探索。', 'Cross crimson bay bridges and twilight avenues across eight coastal cities.'),
    accent: '#ffa878',
  },
};

export function volumeTheme(n: number): TravelThemeId {
  if (n === 1) return 'vol01';
  if (n === 2) return 'vol02';
  if (n === 3) return 'vol03';
  if (n === 4) return 'vol04';
  return 'vol05';
}

export function islandTheme(id?: string): TravelThemeId {
  if (id === 'cangque' || id === 'atlantis' || id === 'four-harbors' || id === 'crystal-palace' || id === 'cliff-house') {
    return id;
  }
  return 'home';
}

const STYLE_ID = 'sf-travel-loading-style';

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
.tl-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  padding: 0 24px max(7vh, 42px);
  box-sizing: border-box;
  overflow: hidden;
  background: #102430;
  color: #fff6e0;
  font-family: var(--sans, 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif);
  opacity: 0;
  transition: opacity 0.28s ease;
  pointer-events: auto;
}
.tl-overlay.tl-visible {
  opacity: 1;
}
.tl-overlay[hidden] {
  display: none !important;
}
.tl-bg {
  position: absolute;
  inset: -4%;
  background-size: cover;
  background-position: center 42%;
  background-repeat: no-repeat;
  transform: scale(1.03);
  animation: tl-kenburns 16s ease-out forwards;
  will-change: transform;
}
@keyframes tl-kenburns {
  from { transform: scale(1.03) translate3d(0, 0, 0); }
  to { transform: scale(1.11) translate3d(0, -1.4%, 0); }
}
.tl-scrim {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse at 50% 42%, rgba(12, 26, 36, 0.08) 0%, rgba(10, 22, 32, 0.56) 100%),
    linear-gradient(180deg, rgba(12, 24, 34, 0.16) 0%, rgba(12, 24, 34, 0.1) 42%, rgba(9, 20, 29, 0.72) 74%, rgba(7, 16, 24, 0.92) 100%);
  pointer-events: none;
}
.tl-sparkles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    radial-gradient(2px 2px at 18% 28%, rgba(255, 246, 204, 0.72), transparent),
    radial-gradient(2.5px 2.5px at 78% 22%, rgba(180, 250, 236, 0.65), transparent),
    radial-gradient(2px 2px at 64% 62%, rgba(255, 235, 176, 0.6), transparent),
    radial-gradient(1.8px 1.8px at 32% 68%, rgba(255, 246, 214, 0.55), transparent),
    radial-gradient(2.2px 2.2px at 86% 52%, rgba(176, 244, 232, 0.58), transparent);
  animation: tl-twinkle 4.2s ease-in-out infinite alternate;
}
@keyframes tl-twinkle {
  0% { opacity: 0.35; transform: translateY(0px); }
  100% { opacity: 0.85; transform: translateY(-6px); }
}
.tl-panel {
  position: relative;
  z-index: 2;
  width: min(560px, 92vw);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 11px;
  padding: 20px 26px 22px;
  border-radius: 18px;
  background: linear-gradient(180deg, rgba(13, 29, 39, 0.52), rgba(10, 22, 31, 0.72));
  border: 1px solid rgba(255, 234, 184, 0.28);
  box-shadow: 0 18px 48px rgba(4, 12, 18, 0.45);
  backdrop-filter: blur(8px);
}
.tl-compass {
  width: 44px;
  height: 44px;
  color: var(--tl-accent, #7eead2);
  filter: drop-shadow(0 0 10px rgba(255, 232, 168, 0.45));
  animation: tl-spin 9s linear infinite;
}
@keyframes tl-spin {
  to { transform: rotate(360deg); }
}
.tl-eyebrow {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--tl-accent, #7eead2);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.55);
}
.tl-title {
  margin: 0;
  font: 700 clamp(22px, 3vw, 29px) / 1.24 var(--serif, Georgia, 'Songti SC', serif);
  letter-spacing: 0.04em;
  color: #fff7e2;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.65);
}
.tl-tip {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: rgba(247, 237, 214, 0.88);
  max-width: 46ch;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.6);
}
.tl-track {
  position: relative;
  width: min(380px, 78vw);
  height: 7px;
  margin-top: 4px;
  border-radius: 999px;
  overflow: hidden;
  background: rgba(255, 245, 224, 0.18);
  border: 1px solid rgba(255, 240, 200, 0.24);
}
.tl-stage {
  font-size: 12px;
  letter-spacing: 0.04em;
  color: rgba(255, 244, 214, 0.78);
  min-height: 18px;
}
.tl-fill {
  position: relative;
  height: 100%;
  width: 12%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--tl-accent, #7eead2), #fff2bd, var(--tl-accent, #7eead2));
  background-size: 200% 100%;
  transition: width 0.28s ease-out;
  animation: tl-shimmer 1.8s linear infinite;
  box-shadow: 0 0 12px var(--tl-accent, #7eead2);
}
@keyframes tl-shimmer {
  0% { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
}
.tl-cancel {
  margin-top: 6px;
  font: 600 13.5px/1.3 var(--sans, 'Microsoft YaHei', system-ui, sans-serif);
  cursor: pointer;
  touch-action: manipulation;
  border: 1.2px solid rgba(255, 235, 190, 0.48);
  border-radius: 999px;
  background: rgba(255, 249, 236, 0.12);
  color: #fff5dc;
  padding: 7px 20px;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.14s ease;
}
.tl-cancel:hover {
  background: rgba(255, 249, 236, 0.24);
  border-color: rgba(255, 240, 204, 0.85);
}
.tl-flash {
  position: fixed;
  inset: 0;
  z-index: 9998;
  pointer-events: none;
  background: radial-gradient(circle, rgba(255, 252, 224, 0.9), rgba(142, 234, 218, 0.38), transparent 74%);
  animation: tl-arrive 0.72s ease-out forwards;
}
@keyframes tl-arrive {
  from { opacity: 0.92; transform: scale(0.96); }
  to { opacity: 0; transform: scale(1.45); }
}
@media (prefers-reduced-motion: reduce) {
  .tl-bg, .tl-sparkles, .tl-compass, .tl-fill { animation: none !important; }
  .tl-overlay { transition: none !important; }
}
`;
  document.head.append(style);
}

const COMPASS_SVG = `<svg class="tl-compass" viewBox="0 0 48 48" fill="none" aria-hidden="true">
  <circle cx="24" cy="24" r="20" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.72"/>
  <circle cx="24" cy="24" r="13.5" stroke="#fff4ce" stroke-width="1.2" opacity="0.88"/>
  <path d="M24 3 L26.6 20.5 L45 24 L26.6 27.5 L24 45 L21.4 27.5 L3 24 L21.4 20.5 Z" fill="currentColor" opacity="0.9"/>
  <circle cx="24" cy="24" r="3.4" fill="#fff8df"/>
</svg>`;

export interface TravelLoadingOptions {
  theme: TravelThemeId;
  title: string;
  eyebrow?: string;
  tip?: string;
  cancelLabel?: string;
  onCancel?: () => void;
  initialProgress?: number;
}

class TravelLoadingScreen {
  private root?: HTMLDivElement;
  private bg?: HTMLDivElement;
  private eyebrowEl?: HTMLDivElement;
  private titleEl?: HTMLHeadingElement;
  private tipEl?: HTMLParagraphElement;
  private stageEl?: HTMLDivElement;
  private fillEl?: HTMLDivElement;
  private cancelBtn?: HTMLButtonElement;
  private cancelHandler?: () => void;
  private hideTimer?: ReturnType<typeof setTimeout>;
  private progress = 0;
  private shown = false;

  private ensureDom() {
    if (typeof document === 'undefined') return undefined;
    ensureStyles();
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'tl-overlay';
    root.hidden = true;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');

    const bg = document.createElement('div');
    bg.className = 'tl-bg';
    const scrim = document.createElement('div');
    scrim.className = 'tl-scrim';
    const sparkles = document.createElement('div');
    sparkles.className = 'tl-sparkles';

    const panel = document.createElement('div');
    panel.className = 'tl-panel';
    panel.innerHTML = COMPASS_SVG;

    const eyebrowEl = document.createElement('div');
    eyebrowEl.className = 'tl-eyebrow';
    const titleEl = document.createElement('h2');
    titleEl.className = 'tl-title';
    const tipEl = document.createElement('p');
    tipEl.className = 'tl-tip';

    const track = document.createElement('div');
    track.className = 'tl-track';
    const fillEl = document.createElement('div');
    fillEl.className = 'tl-fill';
    track.append(fillEl);

    const stageEl = document.createElement('div');
    stageEl.className = 'tl-stage';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'tl-cancel';
    cancelBtn.onclick = () => this.cancelHandler?.();

    panel.append(eyebrowEl, titleEl, tipEl, track, stageEl, cancelBtn);
    root.append(bg, scrim, sparkles, panel);
    document.body.append(root);

    this.root = root;
    this.bg = bg;
    this.eyebrowEl = eyebrowEl;
    this.titleEl = titleEl;
    this.tipEl = tipEl;
    this.stageEl = stageEl;
    this.fillEl = fillEl;
    this.cancelBtn = cancelBtn;
    return root;
  }

  get active() {
    return this.shown;
  }

  show(opts: TravelLoadingOptions) {
    const root = this.ensureDom();
    if (!root) return;
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = undefined;
    }
    const meta = THEMES[opts.theme] ?? THEMES.home;
    const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
    const bgUrl = (base.endsWith('/') ? base : base + '/') + meta.bg;

    root.style.setProperty('--tl-accent', meta.accent);
    if (this.bg) {
      this.bg.style.animation = 'none';
      this.bg.style.backgroundImage = `url("${bgUrl}")`;
      // Restart gentle Ken Burns motion on each travel
      void this.bg.offsetWidth;
      this.bg.style.animation = '';
    }
    if (this.eyebrowEl) this.eyebrowEl.textContent = opts.eyebrow ?? tx(meta.eyebrow);
    if (this.titleEl) this.titleEl.textContent = opts.title;
    if (this.tipEl) this.tipEl.textContent = opts.tip ?? tx(meta.tip);
    if (this.stageEl) this.stageEl.textContent = tx(L('正在载入场景地形与建筑…', 'Loading terrain and landmarks…'));
    this.cancelHandler = opts.onCancel;
    if (this.cancelBtn) {
      this.cancelBtn.hidden = !opts.onCancel;
      this.cancelBtn.textContent = opts.cancelLabel ?? tx(L('取消', 'Cancel'));
    }

    this.progress = Math.max(0.08, Math.min(0.95, opts.initialProgress ?? 0.18));
    if (this.fillEl) this.fillEl.style.width = `${Math.round(this.progress * 100)}%`;

    root.hidden = false;
    this.shown = true;
    requestAnimationFrame(() => {
      if (this.shown && this.root) this.root.classList.add('tl-visible');
    });
  }

  setStage(text: string) {
    if (this.stageEl) this.stageEl.textContent = text;
  }

  setProgress(value: number) {
    this.progress = Math.max(this.progress, Math.min(1, value));
    if (this.fillEl) this.fillEl.style.width = `${Math.round(this.progress * 100)}%`;
  }

  advance(dt: number, ceiling = 0.88) {
    if (!this.shown) return;
    const next = this.progress + (ceiling - this.progress) * Math.min(1, dt * 1.45);
    this.setProgress(next);
  }

  hide(withFlash = false) {
    if (!this.root) return;
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = undefined;
    }
    this.shown = false;
    this.cancelHandler = undefined;
    if (withFlash) {
      this.setProgress(1);
      const flash = document.createElement('div');
      flash.className = 'tl-flash';
      document.body.append(flash);
      setTimeout(() => flash.remove(), 780);
    }
    this.root.classList.remove('tl-visible');
    const root = this.root;
    this.hideTimer = setTimeout(() => {
      if (!this.shown) root.hidden = true;
    }, 280);
  }

  hideImmediate() {
    if (!this.root) return;
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = undefined;
    }
    this.shown = false;
    this.cancelHandler = undefined;
    this.root.classList.remove('tl-visible');
    this.root.hidden = true;
  }
}

export const travelLoading = new TravelLoadingScreen();

/** Preload island & atlas background art quietly after idle so first travel opens instantaneously. */
export function warmTravelBackgrounds() {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  const run = () => {
    const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
    const prefix = base.endsWith('/') ? base : base + '/';
    for (const meta of Object.values(THEMES)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = prefix + meta.bg;
    }
  };
  if ('requestIdleCallback' in window) {
    (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(run, { timeout: 4000 });
  } else {
    setTimeout(run, 2500);
  }
}
