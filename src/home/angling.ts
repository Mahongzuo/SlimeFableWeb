import {fairy} from '../audio/fairy';
import {playCue} from '../audio/effects';
import * as T from 'three';
import { OtterCompanion } from './fishing-reference.js';
import { anglingFish, disposeFish } from './angling-fish';
import {L, tx} from '../i18n/locale';
import {
  BAIT_IDS,
  ELEMENT_REEL_SKILLS,
  FISH_BEHAVIOR_LABEL,
  FishingSession,
  equipBobber,
  equippedBobber,
  equippedLure,
  fishingBonuses,
  lifetimeCatches,
  ownedBobbers,
  selectedBait,
  setSelectedBait,
  trophySize,
  type CastQuality,
  type FishSpot,
  type HotspotKind,
} from '../life/fishing';
import {
  FISH_QUALITY_LABEL,
  fishCatchQuip,
  getDailyFishingForecast,
  lures,
  speciesById,
  waterNames,
} from '../life/fish-species';
import { ensureHome, takeItem } from '../life/state';
import { recordRoutineAction } from '../life/daily-routine';
import { ITEMS } from '../life/catalog';
import { beijingSky } from './climate';
import type { OceanAdventureDeps } from './ocean-adventure';

interface Site {
  onBoat?: boolean;
  hull?: T.Object3D;
  direction: [number, number];
  castPoint?: [number, number];
  spot: (x: number, z: number) => FishSpot;
  level: (x: number, z: number) => number;
  wet: (x: number, z: number) => boolean;
  exit?: () => void;
  returnPort?: () => void;
}

interface HotspotNode {
  kind: HotspotKind;
  x: number;
  z: number;
  radius: number;
  ttl: number;
  phase: number;
  outer: T.Mesh;
  inner: T.Mesh;
}

interface SplashDrop {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  scale: number;
}

const helpText = L(
  '① 钓台按 F，船上按 R。再轻按 F、空格或「抛竿」投到推荐水点。也可直接点 12 米内的深水，或按住蓄力，松开抛竿。浅滩无效，换个落点。鱼窝和鱼饵都是可选的。B → 家园生活 → 岛上活动可用一份作物制作四季团饵，抛竿前点挂饵切换。\n' +
  '② 轻啄别按。等浮漂猛沉、红色！出现，按 F、空格或「提竿」。前 0.3 秒是完美提竿，之后仍能提。错过就等下一口。\n' +
  '③ 轻松拉线（默认）　看浮漂上方的提示，显示「按住」就收线，「松手」就放线。外圈满就入袋。「技巧」可展开压竿与元素技。提示在张力 70% 和 35% 切换。鱼往右按 A，往左按 D，可减轻张力。拉满或一直松手会跑鱼。\n' +
  '④ 抛竿前点「模式」可换竖条博弈。按住让绿条上升，松开让它下降，罩住鱼就能钓上来。宝箱可选。跃水时按 A / D / E 反制，每竿可用一次 E 元素技。\n' +
  '跑鱼或收获后按 F 重新选点，再按 F 抛竿。B 查鱼谱，F1 返回，Esc 收竿。',
  '1. Press F at a pier or R on deck. Tap F, Space or Cast for the suggested spot. You can also click deep water within 12 m or hold and release to cast. Avoid shallows. Hotspots and bait are optional. Craft four-season bait from a crop in B → Home life → Island events. Tap Bait before casting to switch.\n' +
  '2. Ignore nibbles. When the float plunges and the red ! appears, press F, Space or Hook. The first 0.3 s give a perfect hook. If you miss, wait for another bite.\n' +
  '3. Relaxed (default) — Follow Hold and Release above the float. Fill the ring to land the fish. Skills reveals extra controls. Prompts change at 70% and 35% tension. Lean A against a right run, D against a left run. A snapped or slack line loses the fish.\n' +
  '4. Switch modes before casting. In Vertical Bar, hold to lift and release to drop. Cover the fish to catch it. Chests are optional. Use A / D / E to counter a leap. E also activates a skill once per cast.\n' +
  'After a catch or escape, press F to aim again, then F to cast. B opens Fish Dex, F1 returns and Esc exits.',
);


const EL_LURE_NAMES = [
  L('💧水波聚鱼(快咬)', '💧Water Ripple (Fast Bite)'),
  L('🍃微风稳漂(宽绿条)', '🍃Wind Calm (Wide Bar)'),
  L('🔥暖流寻珍(高价鱼)', '🔥Warm Current (Value)'),
  L('⚡雷电诱稀(高稀有)', '⚡Volt Lure (Rare+)'),
  L('🌑幽影唤夜(引夜鱼)', '🌑Dark Lure (Nocturnal)'),
  L('🪨静水沉稳(常规)', '🪨Calm Water'),
];

const EL_COLORS = [0x4cc9f0, 0x76e5a8, 0xff8a4c, 0xffe066, 0x9b72ff, 0xd9c29c];

const HOTSPOT_LABEL: Record<HotspotKind, ReturnType<typeof L>> = {
  normal: L('🫧 沸水鱼窝', '🫧 Bubbling Hotspot'),
  gold: L('✨ 金光鱼窝', '✨ Golden Hotspot'),
  starlight: L('✧ 星辉鱼窝', '✧ Starlight Hotspot'),
};

const HOTSPOT_COLORS: Record<HotspotKind, number> = {
  normal: 0x8ef2e6,
  gold: 0xffd66b,
  starlight: 0x99d2ff,
};

const escHtml = (s: string) => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]!));

export class HarborAngling {
  site: Site | null = null;
  session: FishingSession | null = null;
  readonly root = new T.Group();
  private fish?: ReturnType<typeof anglingFish>;
  private otter?: OtterCompanion;
  private origin = new T.Vector3();
  private target = new T.Vector3();
  private hoverTarget = new T.Vector3();
  private hasAim = false;
  private aimValid = true;
  private aimHotspot: HotspotKind | null = null;
  private reelReachFloor = 0;
  private fishApproach = new T.Vector3();
  private fishLead = new T.Vector3();
  private fishContact = new T.Vector3();
  private fishYaw = 0;
  // A fixed horizontal frame for this spot. The raycast target never sets the view heading.
  private viewOffset = new T.Vector3();
  private viewAim = new T.Vector3();
  private cameraPos = new T.Vector3();
  private look = new T.Vector3();
  private motion = new T.Vector3();
  private otterAnchor = new T.Vector3();
  private castTime = 0;
  private held = false;
  private charging = false;
  private chargeElapsed = 0;
  private chargeValue = 0;
  private chargeQuality: CastQuality = 'normal';
  private chargeOriginDir = new T.Vector3(0, 0, 1);
  private chargePointer: number | null = null;
  private struggleAt = 0;
  private pullPointer: number | null = null;
  private leanPointer: number | null = null;
  private lean = 0;
  private finished = false;
  private journal = false;
  private help = false;
  private lureIndex = 0;
  private paintTime = 0;
  private previousLock = false;
  private previousYaw = 0;
  private previousPitch = 0;
  private streak = 0;
  private cameraShake = 0;
  private bannerUntil = 0;
  private infusedElement: number | undefined;
  private infusedAt = 0;
  private noticeUntil = 0;

  // Dynamic hotspots & 3D splash particle pool
  private hotspots: HotspotNode[] = [];
  private hotspotRespawnAt = 0;
  private drops: SplashDrop[] = [];
  private splashMesh: T.InstancedMesh;
  private dropDummy = new T.Object3D();

  // DOM HUD components (Controls, float cues and catch card)
  private panel = document.createElement('div');
  private sideHud = document.createElement('div');
  private calloutEl = document.createElement('div');
  private catchCard = document.createElement('div');

  private title: HTMLElement;
  private forecastBar: HTMLElement;
  private note: HTMLElement;
  private chargeWrap: HTMLElement;
  private chargeFill: HTMLElement;
  private chargeLabel: HTMLElement;
  private showTricks = false;
  private releaseLine = false;
  private cuePoint = new T.Vector3();
  private companionPoint = new T.Vector3();
  private cueOffset = 0;
  private cueLabel: HTMLElement;
  private cueRing: HTMLElement;

  // Optional vertical challenge
  private vTrack: HTMLElement;
  private vBarEl: HTMLElement;
  private vFishEl: HTMLElement;
  private vChestEl: HTMLElement;
  private vChestRing: HTMLElement;
  private vProgFill: HTMLElement;
  private vLeapBanner: HTMLElement;

  // 3D Rod / Bobber / Aim / Ripple / Line meshes
  private bobMat = new T.MeshStandardMaterial({ color: 0xe15d3f, roughness: 0.42 });
  private bob = new T.Mesh(new T.SphereGeometry(0.093, 14, 12), this.bobMat);
  private bobCollarMat = new T.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.45 });
  private bobCollar = new T.Mesh(new T.TorusGeometry(0.096, 0.018, 8, 16).rotateX(Math.PI / 2), this.bobCollarMat);
  private shaftMat = new T.MeshStandardMaterial({ color: 0x976839, roughness: 0.62 });
  private shaft = new T.InstancedMesh(new T.CylinderGeometry(0.022, 0.032, 1, 8), this.shaftMat, 8);
  private rodTipOrbMat = new T.MeshStandardMaterial({ color: 0x8be9fd, emissive: 0x62d9ff, emissiveIntensity: 0.85, roughness: 0.25 });
  private rodTipOrb = new T.Mesh(new T.SphereGeometry(0.038, 10, 8), this.rodTipOrbMat);
  private spoolMat = new T.MeshStandardMaterial({ color: 0x54676a, metalness: 0.5, roughness: 0.38 });
  private spool = new T.Mesh(new T.CylinderGeometry(0.084, 0.084, 0.07, 12), this.spoolMat);
  private ripple = new T.Mesh(
    new T.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0xd2f4ec,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  private aimRingMat = new T.MeshBasicMaterial({
    color: 0x7ef2c8,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: T.DoubleSide,
  });
  private aimRing = new T.Mesh(new T.RingGeometry(0.32, 0.44, 32).rotateX(-Math.PI / 2), this.aimRingMat);
  private infuseRingMat = new T.MeshBasicMaterial({
    color: 0x4cc9f0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: T.DoubleSide,
  });
  private infuseRing = new T.Mesh(new T.RingGeometry(0.76, 1, 36).rotateX(-Math.PI / 2), this.infuseRingMat);
  private segment = new T.Object3D();
  private line: T.Line;
  private abort = new AbortController();

  constructor(private deps: OceanAdventureDeps) {
    this.root.name = 'harbor-angling';
    this.root.visible = false;
    this.shaft.name = 'bamboo-angling-rod';
    this.shaft.frustumCulled = false;
    this.shaft.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.spool.rotation.z = Math.PI / 2;
    this.bob.add(this.bobCollar);
    this.rodTipOrb.visible = false;
    this.aimRing.visible = false;
    this.infuseRing.visible = false;
    this.line = this.polyline(0xfff1c7);

    // 24-droplet 3D splash pool (instanced, zero GC churn)
    const dropMat = new T.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.85, depthWrite: false });
    this.splashMesh = new T.InstancedMesh(new T.SphereGeometry(0.055, 7, 6), dropMat, 24);
    this.splashMesh.frustumCulled = false;
    this.splashMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < 24; i++) {
      this.drops.push({ active: false, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.4, scale: 1 });
      this.dropDummy.position.set(0, -99, 0);
      this.dropDummy.scale.setScalar(0.001);
      this.dropDummy.updateMatrix();
      this.splashMesh.setMatrixAt(i, this.dropDummy.matrix);
    }
    this.splashMesh.instanceMatrix.needsUpdate = true;

    this.root.add(
      this.bob,
      this.shaft,
      this.rodTipOrb,
      this.spool,
      this.ripple,
      this.aimRing,
      this.infuseRing,
      this.splashMesh,
      this.line,
    );
    deps.ctx.scene.add(this.root);
    this.root.traverse((o) => o.layers.set(1));

    // 1. Compact Bottom Control Panel
    this.panel.className = 'card grain';
    this.panel.id = 'harbor-angling';
    this.panel.hidden = true;
    this.panel.style.cssText =
      'position:fixed;z-index:35;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(500px,94vw);box-sizing:border-box;padding:9px 13px;text-align:center;pointer-events:auto;max-height:48dvh;overflow:auto;color:#302c26;background:rgba(247,240,222,.96);border:2px solid #8a7356;border-radius:14px;box-shadow:0 6px 20px rgba(32,26,18,.22)';
    this.panel.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap">' +
        '<strong style="font-size:15px"></strong>' +
        '<span data-forecast style="font-size:11px;padding:2px 8px;border-radius:99px;background:#e6dec8;color:#4f4331"></span>' +
      '</div>' +
      '<div data-note style="margin:4px 0;font-size:12.5px;line-height:1.45;white-space:pre-line"></div>' +
      '<div data-charge-wrap hidden style="margin:5px auto;width:90%;text-align:left">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;color:#5a4d3b;margin-bottom:2px">' +
          '<span>🎯 <span data-charge-label></span></span>' +
          '<span>0m — 12m</span>' +
        '</div>' +
        '<div style="position:relative;height:12px;border-radius:99px;background:#204457;border:1.5px solid #84a8b0;overflow:hidden">' +
          '<div style="position:absolute;top:0;bottom:0;left:64%;width:18%;background:rgba(255,214,107,.42);border-left:1px dashed #ffe699;border-right:1px dashed #ffe699"></div>' +
          '<div data-charge-fill style="position:absolute;top:0;bottom:0;left:0;width:100%;transform-origin:left center;transform:scaleX(0);background:linear-gradient(90deg,#5ce082,#ffd66b);will-change:transform"></div>' +
        '</div>' +
      '</div>' +
      '<div data-buttons style="margin-top:6px;display:flex;flex-wrap:wrap;gap:5px;justify-content:center">' +
        '<button data-act="pull" style="font-weight:700"></button>' +
        '<button data-act="tricks" hidden></button>' +
        '<button data-act="counter" hidden style="background:#f5c542;color:#2b1e0a;font-weight:700"></button>' +
        '<button data-act="skill" hidden style="background:#4b7ec2;color:#fff;font-weight:700"></button>' +
        '<button data-act="left" hidden></button>' +
        '<button data-act="right" hidden></button>' +
        '<button data-act="infuse"></button>' +
        '<button data-act="bait"></button>' +
        '<button data-act="lure"></button>' +
        '<button data-act="bobber"></button>' +
        '<button data-act="mode"></button>' +
        '<button data-act="journal"></button>' +
        '<button data-act="help"></button>' +
        '<button data-act="exit"></button>' +
      '</div>';
    this.title = this.panel.querySelector('strong')!;
    this.forecastBar = this.panel.querySelector('[data-forecast]')!;
    this.note = this.panel.querySelector('[data-note]')!;
    this.chargeWrap = this.panel.querySelector('[data-charge-wrap]')!;
    this.chargeFill = this.panel.querySelector('[data-charge-fill]')!;
    this.chargeLabel = this.panel.querySelector('[data-charge-label]')!;
    this.sideHud.id = 'harbor-angling-bar';
    this.sideHud.hidden = true;
    this.sideHud.innerHTML =
      '<div data-reel-cue><span data-ring><b>F</b></span><strong></strong></div>' +
      '<div data-vleap hidden></div>' +
      '<div data-chase>' +
        // Stardew vertical water column
        '<div data-vtrack style="position:relative;width:36px;height:100%;border-radius:18px;' +
          'background:linear-gradient(180deg,#4eb5c9 0%,#236d8a 52%,#133952 100%);border:2px solid #7ea9b5;' +
          'box-shadow:inset 0 2px 10px rgba(0,0,0,.42);overflow:hidden">' +
          '<div data-vbar style="position:absolute;left:2px;right:2px;bottom:0;height:28%;border-radius:12px;' +
            'background:linear-gradient(180deg,#a6ff82,#49d173);opacity:.88;box-shadow:0 0 10px rgba(108,245,148,.75);will-change:transform"></div>' +
          '<div data-vchest hidden style="position:absolute;left:50%;bottom:0;width:24px;height:24px;margin-left:-12px;margin-bottom:-12px;' +
            'display:none;align-items:center;justify-content:center;font-size:15px;will-change:transform">' +
            '<span data-vchest-ring style="position:absolute;inset:-2px;border-radius:50%;border:2px solid #ffd66b;opacity:.85"></span>' +
            '<span style="position:relative;filter:drop-shadow(0 1px 2px rgba(0,0,0,.7))">🧰</span>' +
          '</div>' +
          '<div data-vfish style="position:absolute;left:50%;bottom:0;width:26px;height:26px;margin-left:-13px;margin-bottom:-13px;' +
            'display:flex;align-items:center;justify-content:center;font-size:18px;filter:drop-shadow(0 1px 3px rgba(0,0,0,.75));will-change:transform">🐟</div>' +
        '</div>' +
        // Vertical catch progress column
        '<div style="position:relative;width:12px;height:100%;border-radius:99px;background:#1e2c36;border:1.5px solid #7f9499;overflow:hidden">' +
          '<div data-vprog style="position:absolute;left:0;right:0;bottom:0;height:100%;transform-origin:bottom center;transform:scaleY(0.28);' +
            'background:linear-gradient(180deg,#a6ff7a,#4ad674,#f0c24d);will-change:transform"></div>' +
        '</div>' +
      '</div>';
    this.cueLabel = this.sideHud.querySelector('[data-reel-cue] strong')!;
    this.cueRing = this.sideHud.querySelector('[data-ring]')!;
    this.vTrack = this.sideHud.querySelector('[data-vtrack]')!;
    this.vBarEl = this.sideHud.querySelector('[data-vbar]')!;
    this.vFishEl = this.sideHud.querySelector('[data-vfish]')!;
    this.vChestEl = this.sideHud.querySelector('[data-vchest]')!;
    this.vChestRing = this.sideHud.querySelector('[data-vchest-ring]')!;
    this.vProgFill = this.sideHud.querySelector('[data-vprog]')!;
    this.vLeapBanner = this.sideHud.querySelector('[data-vleap]')!;

    // 3. Center-top Crisp Callout Banner (! Bite / PERFECT CAST / PERFECT HOOK / STAGGER)
    this.calloutEl.hidden = true;
    this.calloutEl.style.cssText =
      'position:fixed;z-index:37;left:50%;top:max(72px,14dvh);transform:translateX(-50%);pointer-events:none;' +
      'padding:6px 16px;border-radius:99px;font-size:16px;font-weight:800;letter-spacing:.03em;' +
      'color:#231b10;background:rgba(255,244,204,.95);border:2px solid #c78f24;box-shadow:0 6px 20px rgba(0,0,0,.28);text-align:center';

    // 4. Storybook Catch & Treasure Showcase Card
    this.catchCard.id = 'harbor-angling-catch';
    this.catchCard.className = 'card grain';
    this.catchCard.hidden = true;
    this.catchCard.style.cssText =
      'position:fixed;z-index:37;left:50%;top:max(18px,8dvh);transform:translateX(-50%);width:min(380px,90vw);' +
      'box-sizing:border-box;padding:12px 15px;border-radius:16px;color:#2e271e;background:rgba(250,244,228,.96);' +
      'border:2px solid #b58d4b;box-shadow:0 12px 32px rgba(24,18,12,.34);pointer-events:auto;text-align:left;overflow:auto';

    document.body.append(this.panel, this.sideHud, this.calloutEl, this.catchCard);

    const opts = { capture: true, signal: this.abort.signal };
    window.addEventListener('keydown', (e) => this.key(e, true), opts);
    window.addEventListener('keyup', (e) => this.key(e, false), opts);
    window.addEventListener('pointerdown', (e) => this.pointer(e), opts);
    // A catch changes the toolbar under a held finger. Suppress the synthetic
    // tap on whatever control replaces Reel when the finger is released.
    window.addEventListener('touchstart', (e) => {
      if (!this.site || this.help || this.journal) return;
      const el = e.target as HTMLElement;
      if (el === this.deps.ctx.renderer.domElement || this.button('pull').contains(el)) e.preventDefault();
    }, {...opts, passive:false});
    window.addEventListener('pointermove', (e) => this.pointerMove(e), opts);
    const releasePointer = (event: PointerEvent) => {
      if (this.chargePointer === event.pointerId) {
        this.chargePointer = null;
        if (event.type === 'pointercancel') { this.charging = false; this.chargeWrap.hidden = true; }
        else if (this.charging) this.releaseCharge();
      }
      if (this.pullPointer === event.pointerId) {
        this.pullPointer = null;
        this.held = false;
      }
      if (this.leanPointer === event.pointerId) {
        this.leanPointer = null;
        this.lean = 0;
      }
    };
    window.addEventListener('pointerup', releasePointer, opts);
    window.addEventListener('pointercancel', releasePointer, opts);
    window.addEventListener(
      'blur',
      () => {
        this.held = false;
        this.lean = 0;
        this.charging = false;
        this.chargePointer = this.pullPointer = this.leanPointer = null;
      },
      opts,
    );
    this.panel.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset.act;
      if (act === 'journal') this.toggleJournal();
      if (act === 'exit') this.stop();
      if (act === 'help') this.toggleHelp();
      if (act === 'lure') this.cycleLure();
      if (act === 'bobber') this.cycleBobber();
      if (act === 'bait') this.cycleBait();
      if (act === 'mode') this.toggleMode();
      if (act === 'infuse') this.infuseWaterElement();
      if (act === 'tricks') { this.showTricks = !this.showTricks; this.paint(); }
      if (act === 'skill') this.useElementSkill();
      if (act === 'counter') this.useLeapCounter();
      if (act === 'pull' && (e as MouseEvent).detail === 0) this.action();
    });
    this.catchCard.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset.act;
      if (act === 'again') this.aim();
      if (act === 'dex') this.toggleJournal();
    });
  }

  private button(id: string) {
    return this.panel.querySelector<HTMLButtonElement>('[data-act="' + id + '"]')!;
  }

  private polyline(color: number) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(30), 3));
    const l = new T.Line(g, new T.LineBasicMaterial({ color }));
    l.frustumCulled = false;
    return l;
  }

  get active() {
    return !!this.site;
  }

  private setSideHudVisible(visible: boolean) {
    if (this.sideHud.hidden === visible) this.sideHud.hidden = !visible;
  }

  private showBanner(text: string, color = '#ffd66b', ms = 1400) {
    if (this.help || this.journal) return;
    this.bannerUntil = performance.now() + ms;
    this.calloutEl.textContent = text;
    this.calloutEl.style.borderColor = color;
    this.calloutEl.hidden = false;
  }

  private spawnSplash(x: number, y: number, z: number, count: number, power = 1, colorHex = 0xe6fbff) {
    (this.splashMesh.material as T.MeshBasicMaterial).color.setHex(colorHex);
    let spawned = 0;
    for (let i = 0; i < this.drops.length && spawned < count; i++) {
      const d = this.drops[i];
      if (d.active) continue;
      const angle = (spawned / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.55;
      const spd = (0.7 + Math.random() * 1.1) * power;
      d.active = true;
      d.x = x + (Math.random() - 0.5) * 0.12;
      d.y = y + 0.05;
      d.z = z + (Math.random() - 0.5) * 0.12;
      d.vx = Math.cos(angle) * spd;
      d.vy = (1.55 + Math.random() * 1.25) * power;
      d.vz = Math.sin(angle) * spd;
      d.age = 0;
      d.life = 0.34 + Math.random() * 0.24;
      d.scale = (0.7 + Math.random() * 0.65) * Math.min(1.5, 0.7 + power * 0.35);
      spawned++;
    }
  }

  private updateSplashes(dt: number) {
    let any = false;
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (!d.active) continue;
      d.age += dt;
      if (d.age >= d.life) {
        d.active = false;
        this.dropDummy.position.set(0, -99, 0);
        this.dropDummy.scale.setScalar(0.001);
        this.dropDummy.updateMatrix();
        this.splashMesh.setMatrixAt(i, this.dropDummy.matrix);
        any = true;
        continue;
      }
      d.vy -= 6.8 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      const fade = 1 - d.age / d.life;
      this.dropDummy.position.set(d.x, d.y, d.z);
      this.dropDummy.scale.setScalar(Math.max(0.001, d.scale * fade));
      this.dropDummy.updateMatrix();
      this.splashMesh.setMatrixAt(i, this.dropDummy.matrix);
      any = true;
    }
    if (any) this.splashMesh.instanceMatrix.needsUpdate = true;
  }

  private clearHotspots() {
    for (const h of this.hotspots) {
      h.outer.geometry.dispose();
      (h.outer.material as T.Material).dispose();
      h.outer.removeFromParent();
      h.inner.geometry.dispose();
      (h.inner.material as T.Material).dispose();
      h.inner.removeFromParent();
    }
    this.hotspots = [];
  }

  private spawnHotspots() {
    this.clearHotspots();
    const site = this.site;
    if (!site) return;
    const [dx, dz] = site.direction;
    const hour = this.deps.ctx.anglingHour();
    const isNight = hour >= 19 || hour < 5;
    const candidates: [number, number][] = [];
    for (const angle of [-0.55, -0.28, 0, 0.28, 0.55, -0.82, 0.82]) {
      for (const dist of [5.2, 7.2, 9.2, 4.2, 10.6]) {
        const x = this.origin.x + dist * (dx * Math.cos(angle) - dz * Math.sin(angle));
        const z = this.origin.z + dist * (dz * Math.cos(angle) + dx * Math.sin(angle));
        if (this.canCast(x, z)) candidates.push([x, z]);
      }
    }
    if (!candidates.length) return;
    for (let slot = 0; slot < 2 && candidates.length > 0; slot++) {
      const idx = Math.floor(Math.random() * candidates.length);
      const [x, z] = candidates.splice(idx, 1)[0];
      if (this.hotspots.some((h) => Math.hypot(h.x - x, h.z - z) < 2.6)) continue;
      const roll = Math.random();
      const kind: HotspotKind =
        slot === 0 && isNight && roll < 0.55
          ? 'starlight'
          : roll < 0.36
            ? 'gold'
            : 'normal';
      const color = HOTSPOT_COLORS[kind];
      const outer = new T.Mesh(
        new T.RingGeometry(0.74, 0.96, 36).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, side: T.DoubleSide }),
      );
      const inner = new T.Mesh(
        new T.RingGeometry(0.24, 0.44, 28).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide }),
      );
      outer.layers.set(1);
      inner.layers.set(1);
      const y = site.level(x, z) + 0.032;
      outer.position.set(x, y, z);
      inner.position.set(x, y + 0.005, z);
      this.root.add(outer, inner);
      this.hotspots.push({
        kind,
        x,
        z,
        radius: 1.45,
        ttl: 45 + Math.random() * 25,
        phase: Math.random() * Math.PI * 2,
        outer,
        inner,
      });
    }
    this.hotspotRespawnAt = performance.now() + 48_000;
  }

  private hotspotAt(x: number, z: number): HotspotKind | null {
    for (const h of this.hotspots) {
      if (Math.hypot(h.x - x, h.z - z) <= h.radius) return h.kind;
    }
    return null;
  }

  private syncTackleVisuals() {
    const home = ensureHome(this.deps.life);
    const tier = home.fishing?.rodTier ?? 1;
    if (tier >= 3) {
      this.shaftMat.color.setHex(0x27395c);
      this.shaftMat.roughness = 0.28;
      this.shaftMat.metalness = 0.38;
      this.spoolMat.color.setHex(0xd9ae4f);
      this.spoolMat.metalness = 0.72;
      this.rodTipOrb.visible = true;
      this.rodTipOrbMat.color.setHex(0xffe68a);
      this.rodTipOrbMat.emissive.setHex(0xffc94d);
    } else if (tier === 2) {
      this.shaftMat.color.setHex(0x2f5368);
      this.shaftMat.roughness = 0.38;
      this.shaftMat.metalness = 0.28;
      this.spoolMat.color.setHex(0x88b4b8);
      this.spoolMat.metalness = 0.58;
      this.rodTipOrb.visible = true;
      this.rodTipOrbMat.color.setHex(0x8be9fd);
      this.rodTipOrbMat.emissive.setHex(0x4fc8ff);
    } else {
      this.shaftMat.color.setHex(0x976839);
      this.shaftMat.roughness = 0.62;
      this.shaftMat.metalness = 0.05;
      this.spoolMat.color.setHex(0x54676a);
      this.spoolMat.metalness = 0.45;
      this.rodTipOrb.visible = false;
    }

    const bobber = equippedBobber(this.deps.life);
    this.bobMat.emissive.setHex(0x000000);
    this.bobMat.emissiveIntensity = 0;
    if (!bobber) {
      this.bobMat.color.setHex(0xe15d3f);
      this.bobCollarMat.color.setHex(0xf7f1e3);
    } else if (bobber.id === 'bobber-cork') {
      this.bobMat.color.setHex(0xd49c62);
      this.bobCollarMat.color.setHex(0x62b886);
    } else if (bobber.id === 'bobber-lead') {
      this.bobMat.color.setHex(0x4f5e6e);
      this.bobCollarMat.color.setHex(0xd9914e);
    } else if (bobber.id === 'bobber-treasure') {
      this.bobMat.color.setHex(0xf2ba38);
      this.bobMat.emissive.setHex(0xd98a18);
      this.bobMat.emissiveIntensity = 0.35;
      this.bobCollarMat.color.setHex(0xfff4c2);
    } else {
      const el = this.deps.slime.element ?? 0;
      const c = EL_COLORS[el % EL_COLORS.length];
      this.bobMat.color.setHex(c);
      this.bobMat.emissive.setHex(c);
      this.bobMat.emissiveIntensity = 0.45;
      this.bobCollarMat.color.setHex(0xffffff);
    }
  }

  start(site: Site) {
    if (this.active) return;
    const slime = this.deps.slime;
    this.site = site;
    this.origin.fromArray(slime.position);
    this.previousLock = slime.inputLock;
    this.previousYaw = slime.yaw;
    this.previousPitch = slime.pitch;
    slime.inputLock = true;
    slime.keys.clear();
    document.body.classList.add('home-angling');
    this.root.visible = true;
    this.panel.hidden = false;
    this.setSideHudVisible(false);
    this.catchCard.hidden = true;
    this.calloutEl.hidden = true;
    this.cameraPos.copy(this.deps.ctx.camera.position);
    this.look.copy(this.origin);
    this.help = false;
    this.streak = 0;
    this.syncTackleVisuals();
    this.spawnHotspots();
    this.aim();
  }

  private aim() {
    const site = this.site!;
    this.session = null;
    this.showTricks = this.releaseLine = false;
    this.cueOffset = 0;
    this.finished = false;
    this.held = false;
    this.charging = false;
    this.chargeElapsed = 0;
    this.chargeValue = 0;
    this.chargeQuality = 'normal';
    this.lean = 0;
    this.castTime = 0;
    this.setSideHudVisible(false);
    this.catchCard.hidden = true;
    if (this.fish) {
      disposeFish(this.fish);
      this.fish = undefined;
    }
    const [dx, dz] = site.direction;
    this.chargeOriginDir.set(dx, 0, dz).normalize();
    this.lureIndex = equippedLure(this.deps.life);
    this.target.copy(this.origin).add(new T.Vector3(dx * 5, 0, dz * 5));
    this.hasAim = false;
    if (site.castPoint) this.selectAim(...site.castPoint);
    for (const angle of [0, 0.24, -0.24, 0.52, -0.52, 0.85, -0.85]) {
      if (this.hasAim) break;
      for (const d of [5.5, 7.2, 4.2, 8.8, 3.4]) {
        const x = this.origin.x + d * (dx * Math.cos(angle) - dz * Math.sin(angle));
        const z = this.origin.z + d * (dz * Math.cos(angle) + dx * Math.sin(angle));
        if (this.selectAim(x, z)) break;
      }
    }
    this.viewAim.copy(this.target).sub(this.origin);
    const bearing = this.viewAim.clone().setY(0);
    if (bearing.lengthSq() < 0.001) bearing.set(dx, 0, dz);
    bearing.normalize();
    const along = site.onBoat || site.castPoint ? 3.4 : -2.2;
    this.viewOffset.set(bearing.z * 3.4 + bearing.x * along, 0, -bearing.x * 3.4 + bearing.z * along);
    this.aimValid = this.hasAim;
    this.aimHotspot = this.hasAim ? this.hotspotAt(this.target.x, this.target.z) : null;
    this.bob.visible = false;
    this.line.visible = false;
    this.ripple.visible = false;
    this.aimRing.visible = this.hasAim;
    this.syncTackleVisuals();
    if (this.hotspots.length === 0 || performance.now() > this.hotspotRespawnAt) {
      this.spawnHotspots();
    }
    this.chooseOtterWater();
    if (!this.otter) {
      this.otter = new OtterCompanion(this.root, {
        emit: (_name: string, p: any) => this.deps.ctx.ocean?.voyageWake?.impact(p.x, p.z, 0.12),
      });
      this.otter.group.traverse((o) => o.layers.set(1));
    }
    this.otter.setPositionImmediate(this.otterAnchor.x, this.otterAnchor.z, Math.atan2(this.viewOffset.x, this.viewOffset.z));
    this.deps.slime.setMenuPointer('angling', true);
    this.paint();
  }

  private canCast(x: number, z: number) {
    return Math.hypot(x - this.origin.x, z - this.origin.z) <= 12 && this.site!.wet(x, z);
  }

  private selectAim(x: number, z: number) {
    if (!this.canCast(x, z)) return false;
    this.target.set(x, this.site!.level(x, z), z);
    this.hasAim = true;
    this.aimValid = true;
    this.aimHotspot = this.hotspotAt(x, z);
    return true;
  }

  private prepareFishPath() {
    const site = this.site!, path = this.target.clone().sub(this.origin).setY(0);
    const steps = Math.max(1, Math.ceil(path.length() / 0.35));
    this.reelReachFloor = 1;
    for (let i = steps - 1; i > 0; i--) {
      const reach = i / steps;
      if (!site.wet(this.origin.x + path.x * reach, this.origin.z + path.z * reach)) break;
      this.reelReachFloor = reach;
    }
    path.normalize();
    const side = new T.Vector3(path.z, 0, -path.x);
    this.fishApproach.copy(this.target);
    approach: for (const distance of [1.55, 0.8]) {
      for (const direction of [path, side, side.clone().negate()]) {
        if (![0.25, 0.5, 0.75, 1].every((step) =>
          site.wet(this.target.x + direction.x * distance * step, this.target.z + direction.z * distance * step),
        )) continue;
        this.fishApproach.addScaledVector(direction, distance);
        break approach;
      }
    }
    this.fishLead.copy(this.fishApproach);
    this.fishYaw = Math.atan2(this.fishApproach.z - this.target.z, this.target.x - this.fishApproach.x);
  }

  private chooseOtterWater() {
    const site = this.site!;
    const heading = this.target.clone().sub(this.origin).setY(0).normalize();
    const side = new T.Vector3(-heading.z, 0, heading.x);
    this.otterAnchor.copy(this.target);
    for (const width of [1.8, -1.8, 1.15, -1.15, 2.6, -2.6]) {
      for (const fraction of [0.66, 0.85, 0.45]) {
        const p = this.origin.clone().lerp(this.target, fraction).addScaledVector(side, width);
        if (site.wet(p.x, p.z)) {
          this.otterAnchor.copy(p);
          return;
        }
      }
    }
  }

  noteWaterElement(element: number, now = performance.now()) {
    this.infusedElement = element;
    this.infusedAt = now;
  }

  private activeWaterElement(): number | undefined {
    if (this.infusedElement === undefined) return undefined;
    if (performance.now() - this.infusedAt > 20_000) return undefined;
    return this.infusedElement;
  }

  private isStardewMode() {
    return this.deps.life.records['angling-mode'] === 0;
  }

  private toggleMode() {
    if (this.session && !this.finished) return;
    this.deps.life.records['angling-mode'] = this.isStardewMode() ? 1 : 0;
    this.deps.save();
    this.paint();
  }

  private infuseWaterElement() {
    if (this.session || this.help) return;
    const el = this.deps.slime.element ?? 0;
    this.noteWaterElement(el);
    playCue('elementSkill');
    this.deps.ctx.ocean?.voyageWake?.impact(this.target.x, this.target.z, 0.28);
    this.spawnSplash(this.target.x, this.target.y, this.target.z, 10, 0.9, EL_COLORS[el % EL_COLORS.length]);
    this.infuseRingMat.color.setHex(EL_COLORS[el % EL_COLORS.length]);
    this.infuseRingMat.opacity = 0.72;
    this.infuseRing.visible = true;
    this.infuseRing.position.set(this.target.x, this.target.y + 0.04, this.target.z);
    this.infuseRing.scale.setScalar(0.35);
    this.syncTackleVisuals();
    this.showBanner(tx(EL_LURE_NAMES[el]), '#' + EL_COLORS[el % EL_COLORS.length].toString(16).padStart(6, '0'), 1400);
    this.paint();
  }

  private cycleBait() {
    if (this.session || this.help) return;
    const life = this.deps.life;
    const available = BAIT_IDS.filter((id) => (life.bag[id] ?? 0) > 0);
    if (!available.length) {
      this.noticeUntil = performance.now() + 1800;
      this.note.textContent = tx(L('背包暂无鱼饵，可在 B 手账 → 集市购买。', 'No bait in bag — buy bait in Journal → Market.'));
      return;
    }
    const cur = selectedBait(life);
    const idx = cur ? available.indexOf(cur as (typeof BAIT_IDS)[number]) : -1;
    const next = idx + 1 < available.length ? available[idx + 1] : null;
    setSelectedBait(life, next);
    this.deps.save();
    this.paint();
  }

  private cycleBobber() {
    if (this.session || this.help) return;
    const owned = ownedBobbers(this.deps.life);
    if (!owned.length) return;
    const cur = equippedBobber(this.deps.life)?.id ?? null;
    const idx = cur ? owned.indexOf(cur) : -1;
    const next = idx + 1 < owned.length ? owned[idx + 1] : null;
    equipBobber(this.deps.life, next);
    this.syncTackleVisuals();
    this.deps.save();
    this.paint();
  }

  private cycleLure() {
    if (this.session || this.help) return;
    const life = this.deps.life;
    const unlocked = lures.filter((l) => l.count <= lifetimeCatches(life)).length;
    ensureHome(life).fishing!.lure = (equippedLure(life) + 1) % unlocked;
    this.lureIndex = equippedLure(life);
    this.deps.save();
    this.paint();
  }

  private useElementSkill() {
    const s = this.session;
    if (!s || s.phase !== 'reel' || s.elementSkillUsed || this.help) return;
    const el = this.deps.slime.element ?? 0;
    if (!s.triggerElementSkill(el)) return;
    playCue('elementSkill');
    this.cameraShake = 0.22;
    this.spawnSplash(this.bob.position.x, this.bob.position.y, this.bob.position.z, 14, 1.25, EL_COLORS[el % EL_COLORS.length]);
    const spec = ELEMENT_REEL_SKILLS[el % ELEMENT_REEL_SKILLS.length];
    this.showBanner(`${spec.icon} ${tx(spec.name)}!`, '#' + EL_COLORS[el % EL_COLORS.length].toString(16).padStart(6, '0'), 1500);
    this.paint();
  }

  private useLeapCounter() {
    const s = this.session;
    if (!s || s.phase !== 'reel' || s.staminaState !== 'leap' || this.help) return;
    s.counterLeap();
  }

  private beginCharge() {
    if (!this.site || this.session || this.help || this.journal) return;
    this.charging = true;
    this.chargeElapsed = 0;
    this.chargeValue = 0.22;
    this.chargeQuality = 'normal';
    const dir = this.target.clone().sub(this.origin).setY(0);
    if (dir.lengthSq() > 0.04) this.chargeOriginDir.copy(dir.normalize());
    else this.chargeOriginDir.set(this.site.direction[0], 0, this.site.direction[1]).normalize();
    this.chargeWrap.hidden = false;
    this.paint();
  }

  private releaseCharge() {
    if (!this.charging) return;
    const elapsed = this.chargeElapsed;
    this.charging = false;
    this.chargeWrap.hidden = true;
    if (elapsed < 0.16) {
      // Quick tap: cast at currently aimed point
      this.cast(this.target, 'normal');
      return;
    }
    this.cast(this.target, this.chargeQuality);
  }

  private rejectCast() {
    this.note.textContent = tx(L('请选择十二米内较深的水面，避开浅滩、岸石和甲板', 'Pick deep water within 12m, clear of shore rocks or deck'));
    this.noticeUntil = performance.now() + 1600;
  }

  private cast(point = this.target, castQuality: CastQuality = 'normal') {
    const site = this.site!;
    if (!this.canCast(point.x, point.z)) {
      this.rejectCast();
      return;
    }
    this.noticeUntil = 0;
    this.target.copy(point);
    this.chooseOtterWater();
    this.target.y = site.level(point.x, point.z);
    this.prepareFishPath();

    const hotspot = this.hotspotAt(point.x, point.z);
    const { life, ctx } = this.deps;
    const historyDay = this.deps.isHistoryDay();
    const bonus = fishingBonuses(life);
    const bait = selectedBait(life);
    const now = Date.now();
    const hour = ctx.anglingHour();
    playCue('cast');

    const waterEl = this.activeWaterElement();
    const mode = this.isStardewMode() ? 'stardew' : 'angling';
    this.session = new FishingSession(
      site.spot(point.x, point.z),
      {
        hour,
        historyDay,
        season: beijingSky(now).season,
        raining: ctx.weather?.rain > 0.3,
        snowing: ctx.weather?.snow > 0.3,
        lure: equippedLure(life),
        waterElement: waterEl,
        hotspot,
        castQuality,
        streak: this.streak,
      },
      Math.random,
      bait,
      { mode, ...bonus, treasureChance: 0.22 + (bonus.rodTier - 1) * 0.12 + bonus.treasureBonus },
    );

    if (bait) {
      takeItem(life, bait);
      if ((life.bag[bait] ?? 0) <= 0) setSelectedBait(life, null);
      this.deps.save();
    }

    if (hotspot) {
      this.showBanner(`${tx(HOTSPOT_LABEL[hotspot])}!`, '#' + HOTSPOT_COLORS[hotspot].toString(16).padStart(6, '0'), 1400);
    } else if (castQuality === 'perfect') {
      this.showBanner(tx(L('🎯 精准抛竿！', '🎯 PERFECT CAST!')), '#ffd66b', 1200);
    }

    this.fish = anglingFish(this.session.catch.fish, this.session.starlight);
    this.root.add(this.fish);
    this.deps.slime.setMood('Squash', 0.38, 75);
    this.castTime = 0;
    this.aimRing.visible = false;
    this.bob.visible = this.line.visible = true;
    this.paint();
  }

  private action() {
    if (!this.site || this.help || this.journal) return;
    if (this.finished) {
      this.aim();
      return;
    }
    if (!this.session) {
      this.cast(this.target, 'normal');
      return;
    }
    if (this.session.phase === 'bite' || this.session.phase === 'wait') {
      this.held = this.session.hook();
      if (this.held) {
        this.calloutEl.hidden = true;
        playCue(this.session.perfectHook ? 'perfectHook' : 'reel');
        this.cameraShake = this.session.perfectHook ? 0.28 : 0.14;
        this.spawnSplash(this.bob.position.x, this.bob.position.y, this.bob.position.z, this.session.perfectHook ? 16 : 10, 1.3);
      }
      this.paint();
      return;
    }
    this.held = true;
  }

  private toggleJournal() {
    if (this.session && !this.finished) return;
    this.journal = !this.journal;
    this.help = false;
    if (this.journal) {
      this.catchCard.hidden = true;
      this.deps.lifeUI.openTab('fish', this.deps.life, undefined, {
        onRequestClose: () => {
          if (this.journal) this.toggleJournal();
        },
      });
    } else {
      this.deps.lifeUI.dex(null);
      if (this.finished && this.session?.phase === 'caught') this.catchCard.hidden = false;
    }
    this.paint();
  }

  private toggleHelp() {
    this.help = !this.help;
    this.held = false;
    this.charging = false;
    this.chargeWrap.hidden = true;
    this.lean = 0;
    if (this.help) {
      this.catchCard.hidden = true;
      this.calloutEl.hidden = true;
    } else if (this.finished && this.session?.phase === 'caught') this.catchCard.hidden = false;
    this.paint();
    this.paintReelFrame();
  }

  private key(e: KeyboardEvent, down: boolean) {
    if (!this.site || e.code.startsWith('Alt')) return;
    if (this.journal && (e.code === 'Escape' || e.code === 'KeyB')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (down && !e.repeat) this.toggleJournal();
      return;
    }
    if (
      (this.journal || this.help) &&
      ['Tab', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', 'Enter'].includes(e.code)
    )
      return;
    if (
      ![
        'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight',
        'KeyF', 'F1', 'Escape', 'Space',
        'KeyR', 'KeyC', 'KeyV', 'KeyJ', 'KeyE', 'KeyQ', 'KeyH', 'KeyB', 'KeyW', 'KeyS',
        'Digit8', 'Numpad8', 'F2', 'F3',
      ].includes(e.code)
    )
      return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (down && !e.repeat && (e.code === 'F1' || (e.code === 'Escape' && this.help))) {
      this.toggleHelp();
      return;
    }
    if (this.help || this.journal) return;
    if (e.code === 'KeyB' && down && !e.repeat) {
      this.toggleJournal();
      return;
    }
    if (e.code === 'KeyH' && down && !e.repeat) this.site?.returnPort?.();
    if (e.code === 'Escape' && down && !e.repeat) this.stop();
    if (e.code === 'KeyE' && down && !e.repeat) {
      if (this.session?.phase === 'reel') {
        if (this.session.staminaState === 'leap') this.useLeapCounter();
        if (!this.session.elementSkillUsed) this.useElementSkill();
      } else if (!this.session) {
        this.infuseWaterElement();
      }
      return;
    }
    if (e.code === 'KeyF' || e.code === 'Space') {
      if (!this.session && !this.finished) {
        if (down && !e.repeat) this.beginCharge();
        else if (!down && this.charging) this.releaseCharge();
        return;
      }
      if (down && !e.repeat) this.action();
      if (!down) this.held = false;
    }
    if (['KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight'].includes(e.code)) {
      this.lean = down ? (['KeyA', 'ArrowLeft'].includes(e.code) ? -1 : 1) : 0;
      if (down && !e.repeat && this.session?.phase === 'reel' && this.session.staminaState === 'leap') {
        this.useLeapCounter();
      }
    }
  }

  private raycastWater(clientX: number, clientY: number): { point: T.Vector3; valid: boolean } | null {
    const site = this.site;
    if (!site) return null;
    const dom = this.deps.ctx.renderer.domElement;
    const rect = dom.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2),
      this.deps.ctx.camera,
    );
    const p = new T.Vector3();
    const plane = new T.Plane(new T.Vector3(0, 1, 0), -site.level(this.target.x, this.target.z));
    if (!ray.ray.intersectPlane(plane, p)) return null;
    ray.far = ray.ray.origin.distanceTo(p) - 0.035;
    ray.layers.enableAll();
    const blocked = this.deps.slime.world.cast(ray.ray.origin.toArray(), p.toArray(), 0);
    const hitHull = !!(site.hull && ray.intersectObject(site.hull).length);
    const valid = !((blocked && blocked.point[1] > p.y + 0.045) || hitHull) && this.canCast(p.x, p.z);
    return { point: p, valid };
  }

  private pointerMove(e: PointerEvent) {
    if (!this.site || this.session || this.charging || this.help || this.journal) return;
    if (e.target !== this.deps.ctx.renderer.domElement) return;
    const hit = this.raycastWater(e.clientX, e.clientY);
    if (!hit) return;
    this.hoverTarget.copy(hit.point);
    this.aimValid = hit.valid;
    if (hit.valid) {
      this.target.copy(hit.point);
      this.target.y = this.site.level(hit.point.x, hit.point.z);
      this.hasAim = true;
      this.aimHotspot = this.hotspotAt(hit.point.x, hit.point.z);
    } else {
      this.aimHotspot = null;
    }
    this.aimRing.visible = true;
    this.aimRing.position.set(hit.point.x, this.site.level(hit.point.x, hit.point.z) + 0.036, hit.point.z);
  }

  private pointer(e: PointerEvent) {
    if (!this.site || e.button !== 0) return;
    const target = e.target as HTMLElement;
    const act = target.closest<HTMLButtonElement>('button')?.dataset.act;
    if (this.catchCard.contains(target)) return;
    if (this.panel.contains(target)) {
      if (act === 'pull' && !this.help) {
        if (!this.session && !this.finished) {
          this.chargePointer = e.pointerId;
          this.beginCharge();
        } else {
          this.pullPointer = e.pointerId;
          this.action();
        }
      }
      if (!this.help && (act === 'left' || act === 'right')) {
        this.leanPointer = e.pointerId;
        this.lean = act === 'left' ? -1 : 1;
        if (this.session?.staminaState === 'leap') this.useLeapCounter();
      }
      return;
    }
    if (target !== this.deps.ctx.renderer.domElement || this.help || this.journal) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (this.session) {
      if (!this.finished) {
        this.pullPointer = e.pointerId;
        this.action();
      }
      return;
    }
    const hit = this.raycastWater(e.clientX, e.clientY);
    if (!hit || !hit.valid) {
      this.rejectCast();
      return;
    }
    const hotspot = this.hotspotAt(hit.point.x, hit.point.z);
    this.cast(hit.point, hotspot ? 'good' : 'normal');
  }

  private renderCatchCard() {
    const s = this.session;
    const settle = s?.lastSettlement;
    if (!s || !settle || s.phase !== 'caught') {
      this.catchCard.hidden = true;
      return;
    }
    const item = ITEMS[s.catch.fish];
    const spec = speciesById.get(s.catch.fish);
    const qualityLabel = tx(FISH_QUALITY_LABEL[settle.quality]);
    const qualityColor = settle.quality === 3 ? '#8e44ad' : settle.quality === 2 ? '#c48617' : settle.quality === 1 ? '#577b96' : '#6c6252';
    const isTrophy = s.catch.size >= trophySize(s.catch.fish);
    const badges: string[] = [];
    if (settle.first) badges.push(`<span style="background:#d94f3d;color:#fff;padding:1px 6px;border-radius:99px;font-size:11px;font-weight:700">${escHtml(tx(L('新登录 NEW!', 'NEW!')))}</span>`);
    if (settle.newBest) badges.push(`<span style="background:#e69b22;color:#fff;padding:1px 6px;border-radius:99px;font-size:11px;font-weight:700">${escHtml(tx(L('破纪录!', 'NEW BEST!')))}</span>`);
    if (isTrophy) badges.push(`<span style="background:#c48617;color:#fff;padding:1px 6px;border-radius:99px;font-size:11px;font-weight:700">♛ ${escHtml(tx(L('皇冠体型', 'Crown Size')))}</span>`);
    if (s.starlight) badges.push(`<span style="background:#3a7ec7;color:#fff;padding:1px 6px;border-radius:99px;font-size:11px;font-weight:700">✧ ${escHtml(tx(L('星光变种', 'Starlight')))}</span>`);
    if (settle.perfectCatch) badges.push(`<span style="background:#2e9e5b;color:#fff;padding:1px 6px;border-radius:99px;font-size:11px;font-weight:700">★ PERFECT</span>`);

    const thumb = spec?.portrait
      ? `<img alt="" src="${escHtml(spec.portrait)}" style="width:62px;height:48px;object-fit:contain;border-radius:10px;background:#e8dfca;padding:4px;border:1px solid #cbb793">`
      : `<div style="width:54px;height:48px;display:flex;align-items:center;justify-content:center;font-size:28px;border-radius:10px;background:#e8dfca;border:1px solid #cbb793">${item?.icon ?? '🐟'}</div>`;

    const quip = tx(fishCatchQuip(s.catch.fish, s.behavior, settle.quality, settle.first, s.starlight));
    const treasureItem = settle.treasureId ? ITEMS[settle.treasureId] : null;
    const treasureHtml = treasureItem
      ? `<div style="margin-top:8px;padding:7px 10px;border-radius:10px;background:linear-gradient(90deg,#fff3cc,#fae4a8);border:1.5px solid #d49f35;display:flex;align-items:center;gap:8px">` +
          `<span style="font-size:20px">🧰</span>` +
          `<div style="font-size:12px;line-height:1.35"><b>${escHtml(tx(L('沉船宝箱开箱', 'Treasure Chest')))}</b>：${treasureItem.icon} <b>${escHtml(treasureItem.name)} ×1</b><div style="color:#6c5322">${escHtml(tx(L('已收入背包，可捐入时光博物苑或集市出售', 'Added to bag — donate to Museum or sell at Market')))}</div></div>` +
        `</div>`
      : '';

    this.catchCard.innerHTML =
      `<div style="display:flex;align-items:center;gap:10px">` +
        thumb +
        `<div style="flex:1;min-width:0">` +
          `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:6px">` +
            `<b style="font-size:16px">${escHtml(item?.name ?? s.catch.fish)}</b>` +
            `<span style="font-size:12px;font-weight:700;color:${qualityColor}">${escHtml(qualityLabel)}</span>` +
          `</div>` +
          `<div style="font-size:12.5px;color:#5a4d3a;margin-top:2px">` +
            `${s.catch.size} cm · ${escHtml(tx(FISH_BEHAVIOR_LABEL[s.behavior]))}` +
            (settle.streak >= 2 ? ` · 🔥 ${settle.streak}${escHtml(tx(L(' 连钓', ' Streak')))}` : '') +
          `</div>` +
          (badges.length ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">${badges.join('')}</div>` : '') +
        `</div>` +
      `</div>` +
      `<div style="margin-top:8px;padding:6px 9px;border-radius:9px;background:#efe7d3;font-size:12px;color:#4a3f30;font-style:italic">“${escHtml(quip)}”</div>` +
      (settle.bonusShells > 0
        ? `<div style="margin-top:6px;font-size:12px;color:#3d6b3c;font-weight:700">🐚 ${escHtml(tx(L(`品质与连钓赏金 +${settle.bonusShells} 贝壳`, `Quality & Streak Bonus +${settle.bonusShells} Shells`)))}</div>`
        : '') +
      treasureHtml +
      `<div style="margin-top:9px;display:flex;gap:8px;justify-content:flex-end">` +
        `<button data-act="dex" style="font-size:12px">${escHtml(tx(L('查看鱼谱', 'Fish Dex')))}</button>` +
        `<button data-act="again" style="font-size:12px;font-weight:700;background:#4b8a62;color:#fff;border-color:#356947">${escHtml(tx(L('继续垂钓 (F)', 'Cast Again (F)')))}</button>` +
      `</div>`;
    this.catchCard.hidden = this.help || this.journal;
  }

  /** High-frequency 60fps UI transform painter (zero layout thrash). */
  private paintReelFrame() {
    if (this.charging) {
      this.chargeFill.style.transform = `scaleX(${this.chargeValue.toFixed(3)})`;
      this.chargeLabel.textContent =
        this.aimHotspot
          ? tx(HOTSPOT_LABEL[this.aimHotspot])
          : this.chargeQuality === 'perfect'
            ? tx(L('金色甜区！松手抛竿', 'Sweet Zone! Release'))
            : tx(L('蓄力调整抛投距离…', 'Charging cast distance…'));
    }

    const s = this.session;
    const show = !this.help && !this.journal && (s?.phase === 'reel' || s?.phase === 'bite');
    this.setSideHudVisible(show);
    if (!show || !s) return;

    const bite = s.phase === 'bite';
    const vertical = !bite && s.mode === 'stardew';
    if (s.tension >= .70) this.releaseLine = true;
    if (s.tension <= .35) this.releaseLine = false;
    const cue = bite ? 'hook' : vertical ? 'chase' : this.releaseLine ? 'release' : 'hold';
    if (this.sideHud.dataset.cue !== cue) {
      this.sideHud.dataset.cue = cue;
      this.cueLabel.textContent = bite ? tx(L('提竿！','Hook!')) :
        this.releaseLine ? tx(L('松手','Release')) : tx(L('按住','Hold'));
      if (!vertical) this.button('pull').textContent = this.cueLabel.textContent;
    }
    // The bobber is in world coordinates. Keep the cue outside the fish silhouette.
    const p = this.cuePoint.copy(this.bob.position).project(this.deps.ctx.camera);
    const w = innerWidth, h = innerHeight;
    const x = (1 + p.x) * w / 2, y = (1 - p.y) * h / 2;
    const dx = Math.min(104, w * .19);
    const half = Math.min(100, h * .15);
    let cx = vertical ? T.MathUtils.clamp(x + (x + dx < w - 44 ? dx : -dx), 42, w - 42)
      : T.MathUtils.clamp(x, 64, w - 64);
    const cy = vertical ? T.MathUtils.clamp(y, half + 16, Math.max(half + 16,h - half - 84))
      : T.MathUtils.clamp(y - Math.min(64,h * .12), 32, h - 100);
    if (!vertical && this.otter) {
      const friend = this.companionPoint.copy(this.otter.group.position);
      friend.y += .5;
      friend.project(this.deps.ctx.camera);
      const gap = cx - (1 + friend.x) * w / 2;
      const near = T.MathUtils.clamp((86 - Math.abs(cy - (1 - friend.y) * h / 2)) / 40, 0, 1);
      const offset = Math.max(0, 82 - Math.abs(gap)) * near;
      const direction = Math.abs(gap) < 16 && this.cueOffset ? Math.sign(this.cueOffset) : gap < 0 ? -1 : 1;
      this.cueOffset += (offset * direction - this.cueOffset) * .16;
      cx = T.MathUtils.clamp(cx + this.cueOffset, 64, w - 64);
    }
    this.sideHud.style.transform = `translate3d(${Math.round(cx)}px,${Math.round(cy)}px,0) translate(-50%,-50%)`;
    const progress = T.MathUtils.clamp(s.progress, 0, 1);
    if (!vertical) {
      this.cueRing.style.setProperty('--catch', `${(progress*100).toFixed(1)}%`);
      return;
    }
    this.vProgFill.style.transform = `scaleY(${progress.toFixed(3)})`;
    {
      const h = this.vTrack.clientHeight || 240;
      const barPx = Math.max(24, s.barSize * h);
      const barY = -s.barPos * h;
      this.vBarEl.style.height = `${barPx.toFixed(1)}px`;
      this.vBarEl.style.transform = `translate3d(0,${barY.toFixed(1)}px,0)`;

      const onFish = s.fishPos >= s.barPos - 0.025 && s.fishPos <= s.barPos + s.barSize + 0.025;
      if (s.elementSkillActive?.element === 3) {
        this.vBarEl.style.background = 'linear-gradient(180deg,#fff38c,#f5c542)';
      } else if (onFish) {
        this.vBarEl.style.background = 'linear-gradient(180deg,#a8ff85,#44d474)';
      } else {
        this.vBarEl.style.background = 'linear-gradient(180deg,#f5c96e,#d98b38)';
      }

      const fishY = -s.fishPos * h;
      const leapScale = s.staminaState === 'leap' ? 1.28 : s.staminaState === 'tired' ? 0.92 : 1;
      this.vFishEl.style.transform = `translate3d(0,${fishY.toFixed(1)}px,0) scale(${leapScale})`;
      this.vFishEl.textContent = s.staminaState === 'leap' ? '💥' : s.elementSkillActive?.element === 3 ? '⚡' : '🐟';

      const showChest = !!(s.treasure?.active && !s.treasure.claimed);
      this.vChestEl.hidden = !showChest;
      this.vChestEl.style.display = showChest ? 'flex' : 'none';
      if (showChest && s.treasure) {
        const chestY = -s.treasure.pos * h;
        const cScale = 0.95 + s.treasure.progress * 0.35;
        this.vChestEl.style.transform = `translate3d(0,${chestY.toFixed(1)}px,0) scale(${cScale.toFixed(2)})`;
        this.vChestRing.style.opacity = `${(0.35 + s.treasure.progress * 0.65).toFixed(2)}`;
      }
    }

    const leapOn = s.staminaState === 'leap';
    this.vLeapBanner.hidden = !leapOn;
    if (leapOn) this.vLeapBanner.textContent = tx(L('⚡洗鳃！A/D/E', '⚡LEAP! A/D/E'));
  }

  private paint() {
    if (!this.site) return;
    const s = this.session;
    const phase = s?.phase ?? 'aim';
    if (phase === 'caught') {
      // Keep the otter's face clear on phones held sideways, even after a rotation.
      const compact = window.matchMedia('(max-height: 620px) and (orientation: landscape)').matches;
      Object.assign(this.catchCard.style, compact ? {
        left: 'max(8px,env(safe-area-inset-left))', top: '8px', transform: 'none',
        width: 'min(38vw,340px)', maxHeight: 'calc(52dvh - 24px)', padding: '8px 10px',
      } : {
        left: '50%', top: 'max(18px,8dvh)', transform: 'translateX(-50%)',
        width: 'min(380px,90vw)', maxHeight: '40dvh', padding: '12px 15px',
      });
    }
    const stardew = s ? s.mode === 'stardew' : this.isStardewMode();
    const waterEl = this.activeWaterElement();
    const curSpot = this.site.spot(this.target.x, this.target.z);

    // Compact live forecast pill in aim state
    if (!this.help && !s) {
      const now = Date.now();
      const fc = getDailyFishingForecast({
        hour: this.deps.ctx.anglingHour(),
        season: beijingSky(now).season,
        raining: this.deps.ctx.weather?.rain > 0.3,
        snowing: this.deps.ctx.weather?.snow > 0.3,
        historyDay: this.deps.isHistoryDay(),
      });
      const hit = fc.find((f) => f.spot === curSpot) ?? fc[0];
      this.forecastBar.hidden = false;
      this.forecastBar.textContent = `${tx(hit.badge)} · ${tx(hit.headline)}`;
    } else {
      this.forecastBar.hidden = true;
    }

    this.title.textContent = this.help
      ? tx(L('垂钓帮助', 'Fishing Help'))
      : {
          aim: `${waterNames[curSpot]} · ${tx(L('选点抛竿', 'Ready to Cast'))}${this.streak >= 2 ? ` 🔥${this.streak}` : ''}`,
          cast: tx(L('抛竿入水…', 'Casting…')),
          wait: s && s.nibblesDone > 0 ? tx(L('鱼在试探轻啄…忍住别提！', 'Nibbling… wait for the plunge!')) : tx(L('等鱼靠近浮漂…', 'Waiting for a Bite…')),
          bite: tx(L('❗ 黑漂猛沉！立刻提竿！', '❗ BITE! HOOK NOW!')),
          reel: stardew && s
            ? `${tx(L('搏鱼', 'Reeling'))} · ${tx(FISH_BEHAVIOR_LABEL[s.behavior])}`
            : tx(L('轻松搏鱼', 'Relaxed Reel')),
          caught: `${ITEMS[s?.catch.fish ?? '']?.name ?? ''} · ${s?.catch.size ?? 0} cm`,
          escaped: tx(L('鱼挣脱游走了', 'The fish got away')),
        }[phase];

    if (this.help || performance.now() > this.noticeUntil) {
      this.note.textContent = this.help
        ? tx(helpText)
        : phase === 'aim'
          ? (this.aimHotspot ? `${tx(HOTSPOT_LABEL[this.aimHotspot])} · ` : '') +
            (waterEl !== undefined ? `${tx(EL_LURE_NAMES[waterEl])} · ` : '') +
            tx(L('轻按 F 直接抛竿，长按蓄力。也可点深水。', 'Tap F to cast, hold to charge, or click deep water.'))
          : phase === 'reel'
            ? stardew ? tx(L('按住升，松手降，罩住鱼', 'Hold to rise, release to drop. Cover the fish.')) :
              `${tx(L('张力 ', 'Tension '))}${Math.round(s!.tension * 100)}% · ` +
              (s!.fishPos > 0.5 ? tx(L('向左压竿 A', 'Lean left A')) : tx(L('向右压竿 D', 'Lean right D')))
            : this.finished
              ? tx(L('按 F 重新选点，再按一次抛竿', 'Press F to aim, then F again to cast'))
              : phase === 'bite'
                ? tx(L('现在按 F / 空格或点提竿！', 'Press F / Space or tap Hook now!'))
                : tx(L('留意水面涟漪与轻啄声，黑漂再提竿', 'Watch ripples & listen for the real plunge'));
    }

    this.chargeWrap.hidden = !this.charging || this.help;

    // Action buttons: streamlined per phase
    const inReel = !this.help && !this.journal && phase === 'reel' && !!s;
    const inAim = !this.help && !this.journal && !s;
    const compact = inReel || (!this.help && !this.journal && (phase === 'cast' || phase === 'wait' || phase === 'bite'));
    this.panel.classList.toggle('float-controls', compact);
    this.panel.classList.toggle('tricks-open', inReel && this.showTricks);
    const tricks = this.button('tricks');
    tricks.hidden = !inReel;
    tricks.setAttribute('aria-expanded', String(this.showTricks));
    tricks.textContent = this.showTricks ? tx(L('收起','Less')) : tx(L('技巧','Skills'));
    const pullBtn = this.button('pull');
    pullBtn.hidden = this.help || this.journal;
    pullBtn.textContent = this.finished
      ? tx(L('继续垂钓', 'Cast Again'))
      : phase === 'aim'
        ? this.charging
          ? tx(L('松手抛竿', 'Release'))
          : tx(L('抛竿(长按蓄力)', 'Cast (Hold)'))
        : phase === 'cast' || phase === 'wait'
          ? tx(L('等黑漂…', 'Wait for bite…'))
        : phase === 'bite'
          ? tx(L('❗ 提竿', '❗ Hook!'))
          : stardew
            ? tx(L('按住上浮', 'Hold Lift'))
            : this.releaseLine ? tx(L('松手', 'Release')) : tx(L('按住', 'Hold'));

    const counterBtn = this.button('counter');
    counterBtn.hidden = !(inReel && s!.staminaState === 'leap');
    counterBtn.textContent = tx(L('⚡ 压制洗鳃', '⚡ Counter Leap'));

    const el = this.deps.slime.element ?? 0;
    const skillSpec = ELEMENT_REEL_SKILLS[el % ELEMENT_REEL_SKILLS.length];
    const skillBtn = this.button('skill');
    skillBtn.hidden = !inReel || !this.showTricks;
    skillBtn.disabled = !!s?.elementSkillUsed;
    skillBtn.style.opacity = s?.elementSkillUsed ? '0.45' : '1';
    skillBtn.textContent = s?.elementSkillUsed
      ? tx(L('元素技已用', 'Skill Used'))
      : `${skillSpec.icon} E ${tx(skillSpec.name)}`;

    for (const id of ['left', 'right']) {
      const btn = this.button(id);
      btn.hidden = !(inReel && this.showTricks && !stardew);
      btn.textContent = id === 'left' ? tx(L('压左 A', 'Left A')) : tx(L('压右 D', 'Right D'));
    }

    this.button('infuse').hidden = !inAim;
    this.button('infuse').textContent = waterEl !== undefined ? tx(L('✨已注元素', '✨Infused')) : tx(L('E 元素引鱼', 'E Element Lure'));

    const baitBtn = this.button('bait');
    baitBtn.hidden = !inAim;
    const curBait = selectedBait(this.deps.life);
    baitBtn.textContent = curBait
      ? `${ITEMS[curBait]?.icon ?? '🪱'} ${ITEMS[curBait]?.name ?? ''} ×${this.deps.life.bag[curBait] ?? 0}`
      : tx(L('挂饵：无', 'Bait: None'));

    this.button('lure').hidden = !inAim;
    this.button('lure').textContent = `🪝 ${lures[this.lureIndex].name}`;

    const ownedB = ownedBobbers(this.deps.life);
    const curBobber = equippedBobber(this.deps.life);
    this.button('bobber').hidden = !inAim || ownedB.length === 0;
    this.button('bobber').textContent = curBobber ? `🎈 ${tx(curBobber.name)}` : tx(L('🎈 普通浮标', '🎈 Basic Bobber'));

    this.button('mode').hidden = !inAim && !this.finished;
    this.button('mode').textContent = this.isStardewMode()
      ? tx(L('模式：竖条博弈', 'Mode: Vertical Bar'))
      : tx(L('模式：轻松拉线', 'Mode: Relaxed'));

    this.button('journal').hidden = this.help || (!!s && !this.finished);
    this.button('journal').textContent = this.journal ? tx(L('收起鱼谱', 'Close Dex')) : tx(L('鱼谱', 'Fish Dex'));

    this.button('help').hidden = this.journal;
    this.button('help').textContent = this.help ? tx(L('返回垂钓', 'Back')) : tx(L('F1 帮助', 'F1 Help'));

    this.button('exit').hidden = this.journal;
    this.button('exit').textContent = tx(L('收竿', 'Stop'));
  }

  private handleSessionEvents(s: FishingSession) {
    const events = s.consumeEvents();
    for (const ev of events) {
      if (ev === 'nibble') {
        playCue('nibble');
        this.spawnSplash(this.bob.position.x, this.bob.position.y, this.bob.position.z, 5, 0.55);
        this.deps.ctx.ocean?.voyageWake?.impact(this.bob.position.x, this.bob.position.z, 0.08);
      } else if (ev === 'bite') {
        playCue('bite');
        this.cameraShake = 0.24;
        this.spawnSplash(this.bob.position.x, this.bob.position.y, this.bob.position.z, 14, 1.35);
        this.deps.ctx.ocean?.voyageWake?.impact(this.bob.position.x, this.bob.position.z, 0.28);
        this.calloutEl.hidden = true;
        this.paint();
      } else if (ev === 'spook') {
        playCue('float');
        this.showBanner(tx(L('太急了，惊动了鱼群…再等等', 'Too early! Wait for the real plunge…')), '#d99838', 1100);
        this.paint();
      } else if (ev === 'perfect_hook') {
        // The progress ring already includes the hook bonus.
        if (s.mode === 'stardew') this.showBanner(tx(L('⚡ 完美起竿！+16% 进度', '⚡ PERFECT HOOK! +16%')), '#ffd66b', 1350);
      } else if (ev === 'leap_start') {
        playCue('splashLeap');
        this.cameraShake = 0.26;
        this.spawnSplash(this.bob.position.x, this.bob.position.y, this.bob.position.z, 16, 1.45, 0xfff0b8);
        this.showBanner(tx(L('🐟 跃水洗鳃！按 A/D/E 压制破防！', '🐟 SPLASH LEAP! Press A/D/E!')), '#f5b73b', 950);
        this.paint();
      } else if (ev === 'leap_counter') {
        playCue('perfectHook');
        this.cameraShake = 0.2;
        this.spawnSplash(this.bob.position.x, this.bob.position.y, this.bob.position.z, 14, 1.2, 0x9cf7a4);
        this.showBanner(tx(L('💥 破防压制！鱼进入力竭期', '💥 STAGGERED! Fish tired out!')), '#5ce082', 1300);
        this.paint();
      } else if (ev === 'treasure_claimed') {
        playCue('treasure');
        this.spawnSplash(this.bob.position.x, this.bob.position.y, this.bob.position.z, 12, 1.0, 0xffd66b);
        this.showBanner(tx(L('🧰 水底宝箱已稳住！钓起鱼即可开箱', '🧰 Chest secured! Land the fish to open!')), '#ffd66b', 1500);
        this.paint();
      }
    }
  }

  update(t: number, dt: number) {
    const site = this.site;
    if (!site) return;
    if (!this.deps.isPlaying()) {
      this.stop();
      return;
    }

    if (this.bannerUntil > 0 && performance.now() > this.bannerUntil) {
      this.bannerUntil = 0;
      this.calloutEl.hidden = true;
    }

    this.motion.fromArray(this.deps.slime.position).sub(this.origin).setY(0);
    this.origin.fromArray(this.deps.slime.position);
    if (site.onBoat) {
      this.otterAnchor.add(this.motion);
      if (!this.session) this.target.add(this.motion);
      this.otter?.position.add(this.motion);
      for (const h of this.hotspots) {
        h.x += this.motion.x;
        h.z += this.motion.z;
      }
    }

    // Update charged cast distance & aim reticle along water
    if (this.charging && !this.session && !this.help) this.chargeElapsed += dt;
    if (this.charging && !this.session && !this.help && this.chargeElapsed >= .16) {
      // Smooth ping-pong 0.18..1.0 over 1.15s so player can time the sweet spot or a hotspot
      const cycle = ((this.chargeElapsed - .16) / 1.15) % 2;
      this.chargeValue = cycle <= 1 ? 0.18 + cycle * 0.82 : 0.18 + (2 - cycle) * 0.82;
      const dist = 2.6 + this.chargeValue * 8.9;
      const cx = this.origin.x + this.chargeOriginDir.x * dist;
      const cz = this.origin.z + this.chargeOriginDir.z * dist;
      if (this.canCast(cx, cz)) {
        this.target.set(cx, site.level(cx, cz), cz);
        this.hasAim = true;
        this.aimValid = true;
        this.aimHotspot = this.hotspotAt(cx, cz);
      } else {
        this.aimValid = false;
        this.aimHotspot = null;
      }
      this.chargeQuality =
        this.aimHotspot || (this.chargeValue >= 0.64 && this.chargeValue <= 0.82)
          ? 'perfect'
          : this.chargeValue >= 0.45 && this.chargeValue <= 0.90
            ? 'good'
            : 'normal';
      this.aimRing.visible = true;
      this.aimRing.position.set(this.target.x, site.level(this.target.x, this.target.z) + 0.036, this.target.z);
    }

    // Animate 3D aim reticle & hotspots
    if (this.aimRing.visible && !this.session) {
      const pulse = 1 + Math.sin(t * 5) * 0.08;
      this.aimRing.scale.setScalar(pulse);
      this.aimRingMat.color.setHex(!this.aimValid ? 0xe85d4a : this.aimHotspot ? 0xffd66b : 0x7ef2c8);
    }
    if (this.infuseRing.visible) {
      this.infuseRing.scale.addScalar(dt * 1.45);
      this.infuseRingMat.opacity = Math.max(0, this.infuseRingMat.opacity - dt * 0.72);
      if (this.infuseRingMat.opacity <= 0.01) this.infuseRing.visible = false;
    }
    for (const h of this.hotspots) {
      h.phase += dt * (h.kind === 'gold' ? 2.4 : 1.7);
      const y = site.level(h.x, h.z) + 0.032;
      const p1 = (h.phase % 1);
      const p2 = ((h.phase + 0.5) % 1);
      h.outer.position.set(h.x, y, h.z);
      h.outer.scale.setScalar(0.55 + p1 * 0.95);
      (h.outer.material as T.MeshBasicMaterial).opacity = 0.62 * (1 - p1);
      h.inner.position.set(h.x, y + 0.005, h.z);
      h.inner.scale.setScalar(0.45 + p2 * 0.75);
      (h.inner.material as T.MeshBasicMaterial).opacity = 0.58 * (1 - p2);
    }

    const direction = this.target.clone().sub(this.origin).setY(0).normalize();
    const [dx, , dz] = direction.lengthSq() > 0 ? direction.toArray() : [site.direction[0], 0, site.direction[1]];
    const s = this.session;
    if (!this.help) {
      const previous = s?.phase;
      s?.update(dt, this.held, this.lean);
      if (s) this.handleSessionEvents(s);
      if (previous !== s?.phase) this.paintTime = 0;
      if (previous === 'cast' && s?.phase === 'wait') {
        playCue('float');
        this.spawnSplash(this.target.x, this.target.y, this.target.z, 9, 0.85);
        this.deps.ctx.ocean?.voyageWake?.impact(this.target.x, this.target.z, 0.16);
      }
      if (s?.phase === 'reel' && s.tension > 0.67 && performance.now() > this.struggleAt) {
        this.struggleAt = performance.now() + 1130;
        fairy('struggle', s.tension);
      }
      if (s?.phase === 'reel' && this.held) playCue('reel');
      this.castTime += dt;
      if (s?.phase === 'cast') this.deps.slime.fishingCastPose(this.castTime);
    }

    if (!this.finished && (s?.phase === 'caught' || s?.phase === 'escaped')) {
      this.finished = true;
      this.held = false;
      this.setSideHudVisible(false);
      if (s.phase === 'escaped') {
        this.streak = 0;
        fairy('escape');
      }
      if (s.settle(this.deps.life)) {
        this.streak++;
        recordRoutineAction(this.deps.life, 'fish_catch');
        playCue('caught');
        this.spawnSplash(this.bob.position.x, this.bob.position.y, this.bob.position.z, 18, 1.35, s.starlight ? 0x99d2ff : 0xfff2c2);
        this.otter?.celebrateCatch();
        this.deps.slime.setMood('Happy', 2, 75);
        this.deps.save();
        this.deps.lifeUI.refresh(this.deps.life);
        this.renderCatchCard();
      }
      this.deps.slime.setMenuPointer('angling', true);
      this.paint();
    }

    this.updateSplashes(this.help ? 0 : dt);

    const ot = this.otter!;
    const heading = Math.atan2(this.viewOffset.x, this.viewOffset.z);
    const follow = this.otterAnchor;
    const water = site.level(ot.position.x, ot.position.z);
    ot.update(this.help ? 0 : dt, t, follow, heading, 0, {
      height: 0,
      slopeX: site.level(ot.position.x + 0.5, ot.position.z) - water,
      slopeZ: site.level(ot.position.x, ot.position.z + 0.5) - water,
    });
    ot.group.position.y = ot.position.y + water;
    ot.consumeWaveImpulses();

    const reach = s?.phase === 'reel' ? Math.max(this.reelReachFloor, 1 - 0.74 * T.MathUtils.clamp(s.progress, 0, 1)) : 1;
    const cast = Math.min(1, this.castTime / 0.6);
    const u = cast * reach;
    this.bob.position.copy(this.origin).lerp(this.target, u);
    if (s?.phase === 'reel') {
      const spread = (s.fishPos - 0.5) * 1.18;
      const x = this.bob.position.x + dz * spread;
      const z = this.bob.position.z - dx * spread;
      if (site.wet(x, z)) {
        this.bob.position.x = x;
        this.bob.position.z = z;
      } else if (!site.wet(this.bob.position.x, this.bob.position.z)) {
        this.bob.position.copy(this.target);
      }
    }
    const nibbleDip = s?.phase === 'wait' ? -s.nibblePulse * 0.085 : 0;
    const biteDip = s?.phase === 'bite' ? -0.14 : 0.055;
    this.bob.position.y =
      T.MathUtils.lerp(this.origin.y + 0.95, site.level(this.bob.position.x, this.bob.position.z), cast) +
      Math.sin(cast * Math.PI) * 1.32 +
      biteDip +
      nibbleDip;

    const pivot = this.origin.clone().add(new T.Vector3(dx * 0.2, 0.32, dz * 0.2));
    const tip = new T.Vector3();
    const jitter = s?.phase === 'reel' && s.staminaState !== 'tired' ? Math.sin(t * 28) * 0.045 : 0;
    const bend = s?.phase === 'reel' ? Math.min(1.1, s.tension + (s.staminaState === 'leap' ? 0.28 : 0)) : this.charging ? 0.18 + this.chargeValue * 0.25 : 0;
    const previous = pivot.clone();
    const axis = new T.Vector3(0, 1, 0);
    const delta = new T.Vector3();
    this.spool.position.copy(pivot).add(new T.Vector3(dx * 0.14 + 0.025, 0.16, dz * 0.14));
    for (let j = 1; j <= 8; j++) {
      const f = j / 8;
      const backSwing = this.charging ? -this.chargeValue * 0.52 : 0;
      const stretch = (1.22 + 0.44 * bend + backSwing - (s?.phase === 'cast' ? (1 - cast) * 1.7 : 0)) * f;
      tip
        .copy(pivot)
        .add(
          new T.Vector3(
            dx * stretch + dz * (this.lean * 0.45 + jitter) * f,
            f * 1.55 - f * f * (0.36 + 0.74 * bend),
            dz * stretch - dx * (this.lean * 0.45 + jitter) * f,
          ),
        );
      delta.copy(tip).sub(previous);
      this.segment.position.copy(previous).lerp(tip, 0.5);
      this.segment.scale.set(1.45 - f, delta.length() + 0.003, 1.45 - f);
      this.segment.quaternion.setFromUnitVectors(axis, delta.normalize());
      this.segment.updateMatrix();
      this.shaft.setMatrixAt(j - 1, this.segment.matrix);
      previous.copy(tip);
    }
    this.shaft.instanceMatrix.needsUpdate = true;
    if (this.rodTipOrb.visible) this.rodTipOrb.position.copy(tip);

    const mouth = this.updateFish(t, dt, dx, dz);
    this.ripple.visible = this.hasAim && (!s || (cast >= 1 && !this.finished));
    if (this.ripple.visible) {
      const rate = s?.phase === 'bite' ? 2.6 : s?.nibblePulse ? 2.0 : 1;
      const pulse = (this.castTime * rate) % 1;
      this.ripple.scale.setScalar(0.12 + 0.56 * pulse);
      this.ripple.material.opacity = 0.52 * (1 - pulse);
      this.ripple.position.copy(s ? this.bob.position : this.target);
      this.ripple.position.y = site.level(this.ripple.position.x, this.ripple.position.z) + 0.028;
    }

    const lineEnd = mouth ?? this.bob.position;
    const floatPos = this.bob.position;
    const rope = this.line.geometry.attributes.position;
    for (let j = 0; j < 9; j++) {
      const f = j / 8;
      rope.setXYZ(
        j,
        T.MathUtils.lerp(tip.x, floatPos.x, f),
        T.MathUtils.lerp(tip.y, floatPos.y, f) - Math.sin(f * Math.PI) * (0.25 - 0.22 * Math.min(1, bend)),
        T.MathUtils.lerp(tip.z, floatPos.z, f),
      );
    }
    rope.setXYZ(9, lineEnd.x, lineEnd.y, lineEnd.z);
    rope.needsUpdate = true;

    // Fixed orientation avoids the pointer -> raycast -> camera feedback loop.
    // Move with the deck. Only reframe the bobber once a cast has been committed.
    const victory = s?.phase === 'caught';
    const portrait = this.deps.ctx.camera.aspect < 1;
    const frame = s ? this.target.clone().sub(this.origin) : this.viewAim;
    const focus = victory
      ? ot.group.position.clone().add(new T.Vector3(0, .31, 0))
      : this.origin.clone().addScaledVector(frame, .40);
    const desired = focus.clone().addScaledVector(this.viewOffset, victory ? .57 : 1);
    desired.y += victory ? 1.46 : Math.max(5.4, frame.length() * 1.06) * (portrait ? 1.52 : 1);
    const factor = 1 - Math.exp(-5 * dt);
    this.cameraPos.lerp(desired, factor);
    this.look.lerp(focus, factor);
    const camera = this.deps.ctx.camera;
    camera.position.copy(this.cameraPos);
    if (this.cameraShake > 0.005) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.6);
      camera.position.x += Math.sin(t * 58) * this.cameraShake * 0.024;
      camera.position.y += Math.cos(t * 64) * this.cameraShake * 0.028;
    }
    camera.lookAt(this.look);
    camera.updateMatrixWorld();

    // 60fps high-precision reel/charge visual update every single frame!
    this.paintReelFrame();

    // Low-frequency text/button refresh
    if (t >= this.paintTime || t < this.paintTime - 1) {
      this.paintTime = t + 0.18;
      this.paint();
    }
  }

  private updateFish(t: number, dt: number, dx: number, dz: number) {
    const fish = this.fish;
    const s = this.session;
    if (!fish || !s) return;
    fish.visible = s.phase !== 'cast' && s.phase !== 'escaped';
    if (!fish.visible) return;
    const size = T.MathUtils.clamp(s.catch.size / 90, 0.38, 1.65);
    fish.scale.setScalar(size);
    if (s.phase === 'caught') {
      fish.position.copy(this.otter!.group.position);
      fish.position.x += this.viewOffset.z * .15;
      fish.position.y += 0.56 + Math.sin(t * 3) * 0.04;
      fish.position.z -= this.viewOffset.x * .15;
      fish.rotation.set(0, Math.atan2(this.viewOffset.x, this.viewOffset.z) + Math.sin(t * 5) * 0.12, 0);
      this.bob.visible = this.line.visible = false;
      return;
    }
    const contact = this.fishContact.copy(this.bob.position);
    if (s.phase === 'wait') {
      const remaining = T.MathUtils.clamp(s.nibblesDone > 0 ? 0.16 : s.timer / 2.6, 0, 1);
      contact.x = T.MathUtils.lerp(contact.x, this.fishApproach.x, remaining);
      contact.z = T.MathUtils.lerp(contact.z, this.fishApproach.z, remaining);
    }
    contact.y -= 0.16 + Math.sin(t * 3) * 0.025;
    let rollZ = 0;
    if (s.phase === 'reel') {
      if (s.staminaState === 'leap') {
        const leapArc = Math.sin(T.MathUtils.clamp(1 - s.leapTimer / 0.85, 0, 1) * Math.PI);
        contact.y += 0.18 + leapArc * 1.15;
        rollZ = Math.sin(t * 22) * 0.45;
      } else {
        contact.y += Math.max(0, Math.sin(this.castTime * 3.4) - 0.71) * 4.4 * Math.abs(s.fishPos - 0.5);
      }
      this.bob.position.y = Math.max(this.bob.position.y, contact.y + 0.08);
    }
    const vx = contact.x - this.fishLead.x;
    const vz = contact.z - this.fishLead.z;
    if (vx * vx + vz * vz > 1e-8) {
      const turn = Math.atan2(-vz, vx) - this.fishYaw;
      this.fishYaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-20 * dt));
    }
    this.fishLead.copy(contact);
    fish.rotation.set(0, this.fishYaw + Math.sin(t * (s.staminaState === 'tired' ? 3 : 6.5)) * 0.14, rollZ);
    fish.position.copy(fish.mouth).multiplyScalar(size).applyQuaternion(fish.quaternion).negate().add(contact);
    return s.phase === 'bite' || s.phase === 'reel' ? contact : undefined;
  }

  stop() {
    if (!this.site) return;
    if (this.journal) {
      this.journal = false;
      this.deps.lifeUI.dex(null);
    }
    const { slime } = this.deps;
    const site = this.site;
    this.site = null;
    this.session = null;
    this.root.visible = false;
    this.panel.hidden = true;
    this.setSideHudVisible(false);
    this.catchCard.hidden = true;
    this.calloutEl.hidden = true;
    this.charging = false;
    this.chargeWrap.hidden = true;
    document.body.classList.remove('home-angling');
    slime.inputLock = this.previousLock;
    slime.yaw = this.previousYaw;
    slime.pitch = this.previousPitch;
    slime.keys.clear();
    this.held = false;
    this.lean = 0;
    this.clearHotspots();
    if (this.fish) {
      disposeFish(this.fish);
      this.fish = undefined;
    }
    this.otter?.dispose();
    this.otter = undefined;
    this.chargePointer = this.leanPointer = this.pullPointer = null;
    site.exit?.();
    slime.setMenuPointer('angling', false);
  }

  dispose() {
    this.stop();
    this.abort.abort();
    this.panel.remove();
    this.sideHud.remove();
    this.calloutEl.remove();
    this.catchCard.remove();
    disposeFish(this.root);
    this.shaft.dispose();
    this.splashMesh.dispose();
    this.line.geometry.dispose();
    (this.line.material as T.Material).dispose();
  }
}
