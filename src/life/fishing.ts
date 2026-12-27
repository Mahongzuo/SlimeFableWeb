import {changeShells} from './shell-wallet';
import {L,type Copy} from '../i18n/locale';
import {extraFish, lures, speciesById, type FishQuality} from './fish-species';
import {addItem, ensureHome, record, type LifeData} from './state';
import {hasBuff} from './cooking';
import {isMuseumHallRestored} from './museum';
import {ITEMS} from './catalog';

/**
 * Ecological & Stardew/FF15/Animal-Crossing-inspired Fishing v3.
 * Supports 6 waters, 64 species including 4 seasonal legendaries, dynamic hotspots,
 * nibble suspense + perfect hook, fish stamina & splash-leap counters, 6-element active reel skills,
 * quality tiers (Normal/Silver/Gold/Iridium), streaks, free bait selection, and underwater Treasure Chests.
 * Preserves 100% backward compatibility with classic tension-mode tests and 64-species catalog tests.
 */
export type FishSpot = 'lake' | 'harbor' | 'canal' | 'waterfall' | 'reef' | 'offshore';
export type FishBehavior = 'smooth' | 'sinker' | 'floater' | 'dart' | 'legend';
export type HotspotKind = 'normal' | 'gold' | 'starlight';
export type CastQuality = 'normal' | 'good' | 'perfect';
export type FishStaminaState = 'active' | 'leap' | 'tired';
export type FishingEventKind =
  | 'nibble'
  | 'bite'
  | 'spook'
  | 'perfect_hook'
  | 'leap_start'
  | 'leap_counter'
  | 'leap_miss'
  | 'element_skill'
  | 'treasure_claimed';

export const BAIT_IDS = ['bait-worm', 'bait-glow', 'bait-element', 'bait-chronicle', 'bait-seasons'] as const;

export interface ElementReelSkillSpec {
  element: number;
  icon: string;
  name: Copy;
  desc: Copy;
}

export const ELEMENT_REEL_SKILLS: ElementReelSkillSpec[] = [
  {element: 0, icon: '💧', name: L('静澜缓流', 'Still Tide'), desc: L('抚平水波，鱼速降半 2.5 秒', 'Calms the water; fish -48% speed for 2.5s')},
  {element: 1, icon: '🍃', name: L('清风御条', 'Wind Catch'), desc: L('绿条拓宽 +14% 并缓降 3 秒', 'Widens catch bar +14% & softens fall for 3s')},
  {element: 2, icon: '🔥', name: L('暖焰炙线', 'Blaze Reel'), desc: L('收线进度提速 55% 持续 2.5 秒', 'Boosts reel progress speed +55% for 2.5s')},
  {element: 3, icon: '⚡', name: L('微雷定鱼', 'Volt Stun'), desc: L('电弧麻痹定住游鱼 1.6 秒，抢捞宝箱神技', 'Stuns the fish still for 1.6s — ideal for chests')},
  {element: 4, icon: '🌑', name: L('幽影汲宝', 'Shadow Siphon'), desc: L('宝箱进度瞬间 +60%（无宝箱则拉鱼 +15%）', '+60% chest progress instantly (or +15% fish progress)')},
  {element: 5, icon: '🪨', name: L('沉岩镇浪', 'Quake Anchor'), desc: L('立刻打断洗鳃狂暴并强推 +18% 进度', 'Interrupts leaps & pushes +18% catch progress')},
];

export function selectedBait(life: LifeData): string | null {
  const id = ensureHome(life).fishing?.selectedBait ?? null;
  if (!id || (life.bag[id] ?? 0) <= 0) return null;
  return id;
}

export function setSelectedBait(life: LifeData, baitId: string | null): string | null {
  const home = ensureHome(life);
  if (!baitId || !BAIT_IDS.includes(baitId as (typeof BAIT_IDS)[number]) || (life.bag[baitId] ?? 0) <= 0) {
    home.fishing!.selectedBait = null;
    return null;
  }
  home.fishing!.selectedBait = baitId;
  return baitId;
}

export interface FishRow {
  fish: string;
  spots: FishSpot[];
  weight: number;
  size: [number, number];
  fight: number;
  behavior?: FishBehavior;
  hours?: [number, number];
  seasons?: number[];
  rain?: boolean;
  snow?: boolean;
  rare?: boolean;
  legendary?: boolean;
  history?: boolean;
}

export const FISH_TABLE: FishRow[] = [
  // Original 10 fish (exact weights/spots/conditions preserved!)
  {fish: 'fish-crucian', spots: ['lake', 'canal'], weight: 30, size: [8, 22], fight: .2, behavior: 'smooth'},
  {fish: 'fish-carp', spots: ['lake', 'canal'], weight: 18, size: [25, 60], fight: .45, behavior: 'smooth'},
  {fish: 'fish-goby', spots: ['harbor', 'canal'], weight: 30, size: [5, 12], fight: .15, behavior: 'smooth'},
  {fish: 'fish-mackerel', spots: ['harbor'], weight: 20, size: [20, 38], fight: .4, behavior: 'floater'},
  {fish: 'fish-perch', spots: ['lake', 'harbor'], weight: 14, size: [18, 45], fight: .5, behavior: 'dart'},
  {fish: 'fish-catfish', spots: ['lake', 'waterfall'], weight: 10, size: [30, 80], fight: .6, behavior: 'sinker', hours: [18, 4]},
  {fish: 'fish-eel', spots: ['lake', 'harbor', 'canal'], weight: 6, size: [40, 90], fight: .7, behavior: 'sinker', rain: true},
  {fish: 'fish-golden-trout', spots: ['lake', 'waterfall'], weight: 3, size: [30, 55], fight: .8, behavior: 'dart', hours: [5, 8], rare: true},
  {fish: 'fish-rainbow-trout', spots: ['lake', 'waterfall'], weight: 3, size: [25, 50], fight: .75, behavior: 'floater', rain: true, rare: true},
  {fish: 'fish-history', spots: ['lake', 'harbor', 'canal', 'waterfall'], weight: 2, size: [19, 21], fight: .9, behavior: 'legend', history: true, rare: true},
  // 14 Expanded Ecological & Seasonal Fish
  {fish: 'fish-loach', spots: ['canal', 'waterfall'], weight: 24, size: [9, 18], fight: .22, behavior: 'sinker'},
  {fish: 'fish-bitterling', spots: ['canal', 'lake'], weight: 18, size: [6, 12], fight: .25, behavior: 'floater', seasons: [0, 1]},
  {fish: 'fish-mandarin', spots: ['canal', 'lake'], weight: 10, size: [22, 46], fight: .58, behavior: 'dart', seasons: [0, 2]},
  {fish: 'fish-sweetfish', spots: ['waterfall', 'canal'], weight: 14, size: [15, 30], fight: .48, behavior: 'floater', seasons: [0, 1]},
  {fish: 'fish-river-crab', spots: ['canal', 'lake'], weight: 11, size: [10, 18], fight: .42, behavior: 'sinker', seasons: [2]},
  {fish: 'fish-sea-bream', spots: ['harbor'], weight: 12, size: [28, 55], fight: .55, behavior: 'dart'},
  {fish: 'fish-flying-fish', spots: ['harbor'], weight: 12, size: [20, 36], fight: .52, behavior: 'floater', seasons: [1]},
  {fish: 'fish-squid', spots: ['harbor'], weight: 10, size: [24, 48], fight: .62, behavior: 'sinker', hours: [19, 5]},
  {fish: 'fish-salmon', spots: ['waterfall', 'harbor'], weight: 10, size: [42, 85], fight: .68, behavior: 'dart', seasons: [2]},
  {fish: 'fish-lantern-fish', spots: ['harbor', 'lake'], weight: 6, size: [14, 28], fight: .64, behavior: 'floater', hours: [20, 4], rare: true},
  {fish: 'fish-jade-carp', spots: ['lake', 'canal'], weight: 4, size: [35, 72], fight: .72, behavior: 'smooth', rare: true},
  {fish: 'fish-moon-jelly', spots: ['harbor'], weight: 5, size: [16, 32], fight: .56, behavior: 'floater', hours: [19, 5], rare: true},
  {fish: 'fish-silver-herring', spots: ['harbor'], weight: 16, size: [18, 32], fight: .38, behavior: 'smooth', seasons: [3]},
  {fish: 'fish-snow-char', spots: ['waterfall', 'lake'], weight: 5, size: [28, 58], fight: .74, behavior: 'dart', seasons: [3], snow: true, rare: true},
  // 4 Seasonal Legendary Fish Kings
  {fish: 'fish-spring-koi', spots: ['canal', 'lake'], weight: 2, size: [65, 110], fight: .88, behavior: 'legend', seasons: [0], rare: true, legendary: true},
  {fish: 'fish-summer-marlin', spots: ['harbor'], weight: 2, size: [110, 195], fight: .92, behavior: 'legend', seasons: [1], rare: true, legendary: true},
  {fish: 'fish-autumn-sturgeon', spots: ['lake'], weight: 2, size: [95, 170], fight: .90, behavior: 'legend', seasons: [2], rare: true, legendary: true},
  {fish: 'fish-winter-icefish', spots: ['waterfall', 'lake'], weight: 2, size: [55, 92], fight: .88, behavior: 'legend', seasons: [3], rare: true, legendary: true},
  ...extraFish.map((s):FishRow=>({fish:s.id,spots:[s.water],weight:s.rarity==='mythic'?1:s.rarity==='rare'?5:12,
    size:[s.min,s.max],fight:Math.min(.94,.27+s.max/340), rare:s.rarity==='rare'||s.rarity==='mythic',
    behavior:s.shape==='cat'||s.shape==='flounder'?'sinker':s.shape==='ribbon'?'floater':'dart'})),
];

export function trophySize(id:string) {
  const row=FISH_TABLE.find(r=>r.fish===id);
  return speciesById.get(id)?.trophy ?? (row ? Math.ceil(row.size[1]-(row.size[1]-row.size[0])*.13) : Infinity);
}
export function lifetimeCatches(life:LifeData) {
  return FISH_TABLE.reduce((sum,r)=>sum+(life.dex[r.fish]?.n??0),0);
}
export function equippedLure(life:LifeData) {
  const index=ensureHome(life).fishing?.lure??0;
  return lures[index]?.count<=lifetimeCatches(life)?index:0;
}
export const FISH_BEHAVIOR_LABEL: Record<FishBehavior, Copy> = {
  smooth: L('平稳游动', 'Smooth'),
  sinker: L('贴底潜行', 'Sinker'),
  floater: L('浮面游弋', 'Floater'),
  dart: L('疾冲折返', 'Dart'),
  legend: L('传说鱼王', 'Legendary'),
};

export interface BobberDef {
  id: string;
  name: Copy;
  desc: Copy;
  price: number;
  barBonus?: number;
  treasureSpeed?: number;
  treasureChance?: number;
  fallAccel?: number;
  noBounce?: boolean;
}

export const BOBBERS: BobberDef[] = [
  {id: 'bobber-cork', name: L('软木缓降浮标', 'Cork Float'), desc: L('松手下落更柔和，适合新手控条。', 'Gentler gravity when released.'), price: 25, fallAccel: -1.32},
  {id: 'bobber-lead', name: L('加重铅坠', 'Lead Sinker'), desc: L('触底不反弹，对付贴底潜行鱼更稳。', 'Zero bottom bounce against sinkers.'), price: 45, noBounce: true},
  {id: 'bobber-treasure', name: L('寻宝流光浮标', 'Treasure Bobber'), desc: L('宝箱出现率 +10%，捞取进度 +38%。', '+10% chest rate & faster chest claim.'), price: 70, treasureChance: 0.10, treasureSpeed: 0.76},
  {id: 'bobber-element', name: L('六相灵韵浮标', 'Elemental Bobber'), desc: L('捕获绿条额外加宽 +4%。', '+4% wider catch bar.'), price: 90, barBonus: 0.04},
];

export function ownedBobbers(life: LifeData): string[] {
  return BOBBERS.filter(b => (life.bag[b.id] ?? 0) > 0 || (life.records['bobber-' + b.id] ?? 0) > 0).map(b => b.id);
}

export function unlockBobber(life: LifeData, bobberId: string): boolean {
  if (!BOBBERS.some(b => b.id === bobberId)) return false;
  if ((life.records['bobber-' + bobberId] ?? 0) > 0) return false;
  life.records['bobber-' + bobberId] = 1;
  const home = ensureHome(life);
  if (!home.fishing!.bobberId) home.fishing!.bobberId = bobberId;
  return true;
}

export function buyBobber(life: LifeData, bobberId: string): {ok: boolean; reason?: string} {
  const def = BOBBERS.find(b => b.id === bobberId);
  if (!def) return {ok: false, reason: '未知浮标'};
  if (ownedBobbers(life).includes(bobberId)) return {ok: false, reason: '已拥有该浮标'};
  if (life.coins < def.price) return {ok: false, reason: `贝壳不足（需要 ${def.price} 🐚）`};
  changeShells(life, -def.price, 'spend', 'shop');
  unlockBobber(life, bobberId);
  ensureHome(life).fishing!.bobberId = bobberId;
  return {ok: true};
}

export function equippedBobber(life: LifeData): BobberDef | null {
  const id = ensureHome(life).fishing?.bobberId ?? null;
  if (!id || !ownedBobbers(life).includes(id)) return null;
  return BOBBERS.find(b => b.id === id) ?? null;
}

export function equipBobber(life: LifeData, bobberId: string | null): boolean {
  const home = ensureHome(life);
  if (bobberId === null) { home.fishing!.bobberId = null; return true; }
  if (!ownedBobbers(life).includes(bobberId)) return false;
  home.fishing!.bobberId = bobberId;
  return true;
}

export const ROD_TIERS = [
  {tier: 1, name: '江南青竹竿', price: 0, barBonus: 0, treasureChance: 0.22, desc: '轻便好上手的基础钓竿。'},
  {tier: 2, name: '碳素元素竿', price: 65, barBonus: 0.06, treasureChance: 0.34, desc: '收线更快，发现宝箱的几率提高。'},
  {tier: 3, name: '沧溟星轨竿', price: 145, barBonus: 0.12, treasureChance: 0.48, desc: '收线最快，有更大机会发现沉船宝箱。'},
] as const;

export const TREASURE_LOOT_TABLE = [
  'relic-bronze-bell',
  'relic-celadon-shard',
  'relic-compass',
  'relic-scroll',
  'relic-astrolabe',
  'prod-pearl',
  'seed-starlight',
  'seed-lotus',
  'bait-chronicle',
  'bait-element',
];

const inHours = (h: number, [a, b]: [number, number]) => a <= b ? h >= a && h < b : h >= a || h < b;

export interface FishEnv {
  lure?:number;
  hour: number;
  raining: boolean;
  historyDay: boolean;
  season?: number;
  snowing?: boolean;
  /** Optional element recently cast on water (0 Water, 1 Wind, 2 Fire, 3 Lightning, 4 Dark, 5 Physical). */
  waterElement?: number;
  /** Optional visible water hotspot landed in. */
  hotspot?: HotspotKind | null;
  /** Precision cast rating from charged casting. */
  castQuality?: CastQuality;
  /** Consecutive catch streak (raises size floor & rare weight gently). */
  streak?: number;
}

export function pickFish(spot: FishSpot, env: FishEnv, bait: string | null, rand: () => number): {fish: string; size: number} {
  const rows = FISH_TABLE.filter(r =>
    r.spots.includes(spot) &&
    (!r.hours || inHours(env.hour, r.hours) || (env.waterElement === 4 && r.hours[0] >= 18)) &&
    (!r.rain || env.raining) &&
    (!r.snow || !!env.snowing) &&
    (!r.seasons || env.season === undefined || r.seasons.includes(env.season) || (r.legendary && bait === 'bait-seasons')) &&
    (!r.history || env.historyDay),
  );
  const w = (r: FishRow) => {
    const phases=speciesById.get(r.fish)?.phases;
    const phase=env.hour<5 || env.hour>=20?'starlight':env.hour<9?'dawn':env.hour<16?'midday':'golden';
    let mul = phases && !phases.includes(phase) ? .28 : 1;
    if(env.raining && speciesById.get(r.fish)?.rainBonus) mul *= 1.45;
    if(r.rare) mul *= lures[env.lure??0]?.rare??1;
    if (r.rare && bait === 'bait-glow') mul *= 3;
    if (r.rare && bait === 'bait-element') mul *= 2.2;
    if (r.history && bait === 'bait-chronicle') mul *= 5;
    if (r.legendary && bait === 'bait-seasons') {
      mul *= env.season !== undefined && r.seasons?.includes(env.season) ? 5 : 1.6;
    }
    if (r.legendary && (bait === 'bait-element' || bait === 'bait-chronicle')) mul *= 2.5;
    if (env.waterElement === 2 && (ITEMS[r.fish]?.price ?? 0) >= 14) mul *= 1.35;
    if (env.waterElement === 3 && r.rare) mul *= 1.35;
    if (env.waterElement === 4 && r.hours && r.hours[0] >= 18) mul *= inHours(env.hour, r.hours) ? 1.3 : 0.65;
    if (env.hotspot === 'gold' && (r.rare || r.legendary)) mul *= 1.85;
    else if (env.hotspot === 'normal' && r.rare) mul *= 1.3;
    else if (env.hotspot === 'starlight' && (r.rare || (r.hours && r.hours[0] >= 18))) mul *= 1.75;
    if (env.castQuality === 'perfect' && r.rare) mul *= 1.25;
    if ((env.streak ?? 0) >= 3 && r.rare) mul *= Math.min(1.5, 1 + (env.streak! - 2) * 0.08);
    return r.weight * mul;
  };
  const total = rows.reduce((s, r) => s + w(r), 0);
  let x = rand() * total, row = rows[rows.length - 1];
  for (const r of rows) { x -= w(r); if (x < 0) { row = r; break; } }
  let sizeT = rand();
  // Hotspot / perfect cast / streak gently lift fish size toward trophy specimens without altering classic deterministic rolls
  const lift = (env.hotspot === 'gold' ? 0.16 : env.hotspot ? 0.08 : 0)
    + (env.castQuality === 'perfect' ? 0.10 : env.castQuality === 'good' ? 0.04 : 0)
    + ((env.streak ?? 0) >= 3 ? Math.min(0.14, (env.streak! - 2) * 0.03) : 0);
  if (lift > 0) sizeT = Math.min(1, sizeT + (1 - sizeT) * lift);
  return {fish: row.fish, size: Math.round(row.size[0] + sizeT * (row.size[1] - row.size[0]))};
}

export type FishPhase = 'cast' | 'wait' | 'bite' | 'reel' | 'caught' | 'escaped';
export const GREEN: [number, number] = [.25, .8];

export interface FishingSessionOptions {
  /** 'classic' preserves original tension needle physics (default for legacy tests); 'stardew' enables dynamic chasing bar + AI + treasure! */
  mode?: 'classic' | 'stardew' | 'angling';
  rodTier?: number;
  barBonus?: number;
  treasureChance?: number;
  bobberId?: string | null;
}

export interface FishingTreasure {
  active: boolean;
  pos: number;
  progress: number;
  claimed: boolean;
  rewardId: string;
}

export interface FishingSettlement {
  first: boolean;
  newBest: boolean;
  quality: FishQuality;
  bonusShells: number;
  treasureId: string | null;
  perfectCatch: boolean;
  perfectHook: boolean;
  streak: number;
}

export function computeCatchQuality(params: {
  fishId: string;
  size: number;
  perfectCatch: boolean;
  perfectHook: boolean;
  starlight: boolean;
  hotspot?: HotspotKind | null;
  castQuality?: CastQuality;
}): FishQuality {
  let score = 0;
  if (params.size >= trophySize(params.fishId)) score += 2;
  else {
    const row = FISH_TABLE.find(r => r.fish === params.fishId);
    if (row && params.size >= row.size[0] + (row.size[1] - row.size[0]) * 0.62) score += 1;
  }
  if (params.perfectCatch) score += 1;
  if (params.perfectHook) score += 0.5;
  if (params.starlight || params.hotspot === 'gold' || params.hotspot === 'starlight') score += 0.5;
  if (params.castQuality === 'perfect') score += 0.5;
  if (score >= 3) return 3;
  if (score >= 2) return 2;
  if (score >= 1) return 1;
  return 0;
}

/** One cast, from the throw to a fish in the bag (or not). Drive it with update(dt, reeling) and hook(). */
export class FishingSession {
  phase: FishPhase = 'cast';
  timer = .6;
  misses = 0;
  tension = .3;
  progress = 0;
  readonly catch: {fish: string; size: number};
  readonly behavior: FishBehavior;
  readonly mode: 'classic' | 'stardew' | 'angling';
  readonly hotspot: HotspotKind | null;
  readonly castQuality: CastQuality;
  readonly streakBefore: number;

  // Stardew chasing-bar state (0..1 track)
  fishPos = 0.45;
  fishTarget = 0.5;
  barPos = 0.35;
  barVel = 0;
  barSize = 0.28;
  treasure: FishingTreasure | null = null;

  // Nibble suspense & perfect hook (active when mode !== 'classic')
  nibblesLeft = 0;
  nibblesDone = 0;
  nibblePulse = 0;
  biteElapsed = 0;
  perfectHook = false;

  // Stamina, splash-leap QTE & active Slime element reel skill
  staminaState: FishStaminaState = 'active';
  leapTimer = 0;
  tiredTimer = 0;
  leapsCountered = 0;
  elementSkillUsed = false;
  elementSkillActive: {element: number; remaining: number} | null = null;

  // Perfect catch tracking & settlement summary
  private reelElapsed = 0;
  private onTargetElapsed = 0;
  private hitDangerTension = false;
  private leapCoverAccum = 0;
  private leapThresholds: number[] = [];
  private baseBarSize = 0.28;
  private pendingEvents: FishingEventKind[] = [];
  lastSettlement: FishingSettlement | null = null;

  private settled=false;
  private attraction=1;
  readonly starlight:boolean;
  get perfectCatch(): boolean {
    if (this.phase !== 'caught') return false;
    if (this.mode === 'stardew') return this.reelElapsed > 0.2 && this.onTargetElapsed / this.reelElapsed >= 0.88;
    if (this.mode === 'angling') return !this.hitDangerTension;
    return false;
  }
  get effectiveBarSize(): number {
    const windBoost = this.elementSkillActive?.element === 1 ? 0.14 : 0;
    return Math.min(0.62, this.baseBarSize + windBoost);
  }
  consumeEvents(): FishingEventKind[] {
    if (!this.pendingEvents.length) return [];
    const out = this.pendingEvents;
    this.pendingEvents = [];
    return out;
  }
  settle(life:LifeData) {
    if(this.settled || this.phase!=='caught') return false;
    this.settled=true;
    const prevBest = life.dex[this.catch.fish]?.best ?? 0;
    const treasureId = this.claimedTreasureId();
    const first = landCatch(life,this.catch,treasureId);
    const entry = life.dex[this.catch.fish];
    if(this.starlight) entry.starlight=true;
    const perfect = this.perfectCatch;
    const quality = computeCatchQuality({
      fishId: this.catch.fish,
      size: this.catch.size,
      perfectCatch: perfect,
      perfectHook: this.perfectHook,
      starlight: this.starlight,
      hotspot: this.hotspot,
      castQuality: this.castQuality,
    });
    if ((entry.bestQuality ?? 0) < quality) entry.bestQuality = quality;
    const home = ensureHome(life);
    const newStreak = this.streakBefore + 1;
    if (perfect) home.fishing!.perfectCatches = (home.fishing!.perfectCatches ?? 0) + 1;
    if (newStreak > (home.fishing!.bestStreak ?? 0)) home.fishing!.bestStreak = newStreak;
    let bonusShells = 0;
    if (this.mode !== 'classic') {
      const qualityBonus = quality === 3 ? 10 : quality === 2 ? 5 : quality === 1 ? 2 : 0;
      const perfectBonus = perfect ? 3 : 0;
      const streakBonus = newStreak >= 3 ? Math.min(6, newStreak - 2) : 0;
      bonusShells = qualityBonus + perfectBonus + streakBonus;
      if (bonusShells > 0) changeShells(life, bonusShells, 'earn', 'fish');
    }
    this.lastSettlement = {
      first,
      newBest: !first && this.catch.size > prevBest,
      quality,
      bonusShells,
      treasureId,
      perfectCatch: perfect,
      perfectHook: this.perfectHook,
      streak: newStreak,
    };
    return true;
  }
  private fight: number;
  private surge = 0;
  private aiTimer = 0.5;
  private fishVel = 0;
  private bobber: BobberDef | null = null;
  readonly waterElement?: number;

  constructor(
    readonly spot: FishSpot,
    env: FishEnv,
    private rand: () => number,
    bait: string | null = null,
    opts: FishingSessionOptions = {},
  ) {
    this.mode = opts.mode ?? 'classic';
    this.waterElement = env.waterElement;
    this.hotspot = env.hotspot ?? null;
    this.castQuality = env.castQuality ?? 'normal';
    this.streakBefore = env.streak ?? 0;
    this.bobber = opts.bobberId ? (BOBBERS.find(b => b.id === opts.bobberId) ?? null) : null;
    this.catch = pickFish(spot, env, bait, rand);
    const starBase = env.waterElement === 3 ? 0.06 : 0.025;
    const starMul = this.hotspot === 'starlight' ? 3.2 : this.hotspot === 'gold' ? 1.8 : 1;
    this.starlight = this.mode !== 'classic' && rand() < starBase * starMul;
    const hotspotAttract = this.hotspot === 'gold' || this.hotspot === 'starlight' ? 1.48 : this.hotspot === 'normal' ? 1.32 : 1;
    const castAttract = this.castQuality === 'perfect' ? 1.25 : this.castQuality === 'good' ? 1.12 : 1;
    const baitAttract = bait === 'bait-worm' ? 1.2 : bait ? 1.12 : 1;
    this.attraction = (lures[env.lure ?? 0]?.attraction ?? 1) * (env.waterElement === 0 ? 1.33 : 1) * hotspotAttract * castAttract * baitAttract;
    const row = FISH_TABLE.find(r => r.fish === this.catch.fish)!;
    this.fight = Math.min(0.98, row.fight + (env.waterElement === 3 ? 0.08 : 0));
    this.behavior = row.behavior ?? 'smooth';

    const rod = ROD_TIERS.find(t => t.tier === (opts.rodTier ?? 1)) ?? ROD_TIERS[0];
    const windBonus = env.waterElement === 1 ? 0.05 : 0;
    this.baseBarSize = Math.min(0.48, 0.28 + rod.barBonus + (opts.barBonus ?? 0) + (this.bobber?.barBonus ?? 0) + windBonus + (bait === 'bait-element' ? 0.04 : 0));
    this.barSize = this.baseBarSize;

    // Schedule splash-leap QTE windows for medium/large/legendary fish in non-classic modes
    if (this.mode !== 'classic') {
      if (this.behavior === 'legend' || this.fight >= 0.78) this.leapThresholds = [0.42, 0.76];
      else if (this.fight >= 0.48) this.leapThresholds = [0.56];
    }

    // Roll underwater treasure chest in stardew/angling mode
    if (this.mode !== 'classic') {
      const hotspotChest = this.hotspot === 'gold' ? 0.14 : this.hotspot ? 0.06 : 0;
      const chance = (opts.treasureChance ?? rod.treasureChance) + (this.bobber?.treasureChance ?? 0) + hotspotChest + (bait === 'bait-element' || bait === 'bait-chronicle' ? 0.16 : 0);
      if (rand() < chance) {
        const rewardId = TREASURE_LOOT_TABLE[Math.floor(rand() * TREASURE_LOOT_TABLE.length)];
        this.treasure = {
          active: true,
          pos: 0.15 + rand() * 0.70,
          progress: 0,
          claimed: false,
          rewardId,
        };
      }
    }
  }

  private toWait(shortReset = false) {
    this.phase = 'wait';
    this.biteElapsed = 0;
    if (this.mode === 'classic') {
      this.timer = (1.8 + this.rand() * 5.2) / this.attraction;
      return;
    }
    this.nibblesLeft = shortReset ? 1 : 1 + Math.floor(this.rand() * 3); // 1..3 nibbles
    this.nibblesDone = 0;
    const baseWait = shortReset ? (0.75 + this.rand() * 0.85) : (1.15 + this.rand() * 2.15);
    this.timer = baseWait / this.attraction;
  }

  hook() {
    if (this.phase === 'wait' && this.mode !== 'classic' && this.nibblesDone > 0) {
      // Early hook on a nibble: spooks the fish into a short retry instead of instant escape
      this.pendingEvents.push('spook');
      if (++this.misses >= 3) {
        this.phase = 'escaped';
      } else {
        this.toWait(true);
      }
      return false;
    }
    if (this.phase !== 'bite') return false;
    this.phase = 'reel';
    this.tension = .35;
    this.perfectHook = this.mode !== 'classic' && this.biteElapsed <= 0.30;
    const baseProg = this.mode === 'stardew' ? 0.28 : 0;
    const castBonus = this.mode !== 'classic' && this.castQuality === 'perfect' ? 0.06 : 0;
    this.progress = Math.min(0.65, baseProg + (this.perfectHook ? 0.16 : 0) + castBonus);
    if (this.perfectHook) this.pendingEvents.push('perfect_hook');
    this.fishPos = 0.48;
    this.barSize = this.effectiveBarSize;
    this.barPos = Math.max(0, this.fishPos - this.barSize * 0.5);
    this.barVel = 0;
    this.staminaState = 'active';
    this.leapTimer = 0;
    this.tiredTimer = 0;
    return true;
  }

  /** Counter an active splash-leap QTE to deal stagger damage and tire the fish out. */
  counterLeap(): boolean {
    if (this.phase !== 'reel' || this.staminaState !== 'leap') return false;
    this.staminaState = 'tired';
    this.leapTimer = 0;
    this.leapCoverAccum = 0;
    this.tiredTimer = 2.2;
    this.leapsCountered++;
    this.progress = Math.min(1, this.progress + 0.14);
    this.tension = Math.max(0.18, this.tension - 0.18);
    this.pendingEvents.push('leap_counter');
    if (this.progress >= 1) this.phase = 'caught';
    return true;
  }

  /** Trigger once-per-cast Slime 6-element active reel skill. */
  triggerElementSkill(element: number): boolean {
    if (this.phase !== 'reel' || this.elementSkillUsed) return false;
    const el = ((Math.floor(element) % 6) + 6) % 6;
    this.elementSkillUsed = true;
    this.pendingEvents.push('element_skill');
    if (el === 0) {
      this.elementSkillActive = {element: 0, remaining: 2.5};
    } else if (el === 1) {
      this.elementSkillActive = {element: 1, remaining: 3.0};
      this.barSize = this.effectiveBarSize;
      this.barPos = Math.min(1 - this.barSize, this.barPos);
    } else if (el === 2) {
      this.elementSkillActive = {element: 2, remaining: 2.5};
    } else if (el === 3) {
      this.elementSkillActive = {element: 3, remaining: 1.6};
      this.fishVel = 0;
    } else if (el === 4) {
      this.elementSkillActive = {element: 4, remaining: 1.0};
      if (this.treasure && this.treasure.active && !this.treasure.claimed) {
        this.treasure.progress = Math.min(1, this.treasure.progress + 0.60);
        if (this.treasure.progress >= 1) {
          this.treasure.claimed = true;
          this.pendingEvents.push('treasure_claimed');
        }
      } else {
        this.progress = Math.min(1, this.progress + 0.15);
      }
    } else {
      this.elementSkillActive = {element: 5, remaining: 1.2};
      if (this.staminaState === 'leap') {
        this.counterLeap();
      } else {
        this.staminaState = 'tired';
        this.tiredTimer = Math.max(this.tiredTimer, 1.8);
      }
      this.progress = Math.min(1, this.progress + 0.18);
      this.tension = Math.max(0.16, this.tension - 0.15);
    }
    if (this.progress >= 1) this.phase = 'caught';
    return true;
  }

  private stepStaminaAndSkill(dt: number) {
    if (this.elementSkillActive) {
      this.elementSkillActive.remaining -= dt;
      if (this.elementSkillActive.remaining <= 0) {
        this.elementSkillActive = null;
        this.barSize = this.effectiveBarSize;
      }
    }
    if (this.staminaState === 'tired') {
      this.tiredTimer -= dt;
      if (this.tiredTimer <= 0) {
        this.staminaState = 'active';
        this.tiredTimer = 0;
      }
    } else if (this.staminaState === 'leap') {
      this.leapTimer -= dt;
      if (this.leapTimer <= 0) {
        this.staminaState = 'active';
        this.leapTimer = 0;
        this.leapCoverAccum = 0;
        this.progress = Math.max(0.05, this.progress - 0.06);
        this.pendingEvents.push('leap_miss');
      }
    } else if (this.leapThresholds.length > 0 && this.progress >= this.leapThresholds[0]) {
      this.leapThresholds.shift();
      this.staminaState = 'leap';
      this.leapTimer = 0.85;
      this.leapCoverAccum = 0;
      this.pendingEvents.push('leap_start');
    }
  }

  update(dt: number, reeling: boolean, lean=0) {
    if (this.phase === 'caught' || this.phase === 'escaped') return;
    if (this.nibblePulse > 0) this.nibblePulse = Math.max(0, this.nibblePulse - dt * 3.4);
    if (this.phase !== 'reel') {
      if (this.phase === 'bite') this.biteElapsed += dt;
      this.timer -= dt; if (this.timer > 0) return;
      if (this.phase === 'cast') this.toWait();
      else if (this.phase === 'wait') {
        if (this.mode !== 'classic' && this.nibblesLeft > 0) {
          this.nibblesLeft--;
          this.nibblesDone++;
          this.nibblePulse = 1;
          this.timer = (0.58 + this.rand() * 0.68) / Math.max(1, this.attraction * 0.85);
          this.pendingEvents.push('nibble');
          return;
        }
        this.phase = 'bite';
        this.biteElapsed = 0;
        this.timer = this.mode === 'classic' ? .95 : 1.15;
        this.pendingEvents.push('bite');
      }
      else if (++this.misses >= 3) this.phase = 'escaped'; else this.toWait(true);
      return;
    }

    this.reelElapsed += dt;

    if(this.mode==='angling') {
      this.stepStaminaAndSkill(dt);
      const speedMul = this.elementSkillActive?.element === 3 ? 0 : this.elementSkillActive?.element === 0 ? 0.52 : this.staminaState === 'tired' ? 0.5 : 1;
      const gainMul = this.elementSkillActive?.element === 2 ? 1.55 : 1;
      this.aiTimer-=dt*Math.max(0.2,speedMul);
      if(this.aiTimer<=0){this.fishTarget=this.rand();this.aiTimer=.65+this.rand()*1.35;}
      if(speedMul>0) this.fishPos+=(this.fishTarget-this.fishPos)*(1-Math.exp(-dt*3*speedMul));
      const run=(this.fishPos-.5)*2, counter=Math.max(0,-run*lean);
      if(this.staminaState==='leap' && counter>0.25){
        this.leapCoverAccum+=dt;
        if(this.leapCoverAccum>=0.22) this.counterLeap();
      }
      this.tension=Math.max(0,this.tension+dt*((reeling?.39:-.46)+Math.abs(run)*this.fight*.35*speedMul-counter*.23));
      if(this.tension>=0.88) this.hitDangerTension=true;
      if(this.tension>=1){this.phase='escaped';return;}
      if(reeling && this.tension>.14) this.progress+=dt*(.17+this.effectiveBarSize*.18+counter*.10)*gainMul;
      else if(this.tension<.12) this.progress-=dt*.12;
      if(this.progress<-.25){this.phase='escaped';return;}
      if(this.treasure && !this.treasure.claimed && this.tension>.26 && this.tension<.72){
        this.treasure.progress+=dt*.28;if(this.treasure.progress>=1){this.treasure.claimed=true;this.pendingEvents.push('treasure_claimed');}
      }
      if(this.progress>=1)this.phase='caught';
      return;
    }
    if (this.mode === 'stardew') {
      this.stepStardewReel(dt, reeling);
      return;
    }

    // Classic tension-needle mode (100% preserved for legacy tests)
    this.surge -= dt; if (this.surge <= 0) this.surge = .4 + this.rand() * 1.2;
    const pull = this.surge < .35 ? this.fight * 1.1 : this.fight * .15;
    this.tension = Math.max(0, this.tension + ((reeling ? .55 : -.7) + pull) * dt);
    if (this.tension >= 1) { this.phase = 'escaped'; return; }
    if (this.tension >= GREEN[0] && this.tension <= GREEN[1]) this.progress += dt * (reeling ? .28 : .1) * (1.2 - this.fight * .6);
    if (this.progress >= 1) this.phase = 'caught';
  }

  private stepStardewReel(dt: number, reeling: boolean) {
    this.stepStaminaAndSkill(dt);
    this.barSize = this.effectiveBarSize;

    const stunned = this.elementSkillActive?.element === 3;
    const calmed = this.elementSkillActive?.element === 0 ? 0.52 : 1;
    const tiredMul = this.staminaState === 'tired' ? 0.46 : this.staminaState === 'leap' ? 1.25 : 1;
    const fishSpeedMul = stunned ? 0 : calmed * tiredMul;

    // 1. Update fish swimming AI according to its personality & stamina phase
    if (!stunned) {
      this.aiTimer -= dt * Math.max(0.45, fishSpeedMul);
      if (this.aiTimer <= 0) {
        if (this.behavior === 'smooth') {
          this.aiTimer = 0.9 + this.rand() * 1.1;
          this.fishTarget = Math.max(0.08, Math.min(0.92, this.fishPos + (this.rand() - 0.5) * 0.35));
        } else if (this.behavior === 'sinker') {
          this.aiTimer = 0.7 + this.rand() * 0.9;
          this.fishTarget = this.rand() < 0.65 ? 0.08 + this.rand() * 0.28 : 0.45 + this.rand() * 0.40;
        } else if (this.behavior === 'floater') {
          this.aiTimer = 0.7 + this.rand() * 0.9;
          this.fishTarget = this.rand() < 0.65 ? 0.62 + this.rand() * 0.30 : 0.15 + this.rand() * 0.35;
        } else if (this.behavior === 'dart') {
          this.aiTimer = 0.42 + this.rand() * 0.55;
          this.fishTarget = 0.08 + this.rand() * 0.84;
        } else {
          // legend
          this.aiTimer = 0.34 + this.rand() * 0.48;
          this.fishTarget = 0.06 + this.rand() * 0.88;
        }
      }
      const fishAccel = (1.2 + this.fight * 2.4) * fishSpeedMul;
      const maxSpeed = 0.95 * fishSpeedMul;
      const desiredVel = Math.max(-maxSpeed, Math.min(maxSpeed, (this.fishTarget - this.fishPos) * (2.2 + this.fight * 2.0) * fishSpeedMul));
      this.fishVel += (desiredVel - this.fishVel) * Math.min(1, dt * Math.max(0.8, fishAccel * 2.2));
      this.fishPos = Math.max(0.04, Math.min(0.96, this.fishPos + this.fishVel * dt));
    }

    // 2. Update player catch bar with buoyant acceleration & soft bottom bounce
    const windFeather = this.elementSkillActive?.element === 1 ? 0.72 : 1;
    const fallAccel = (this.bobber?.fallAccel ?? -1.65) * windFeather;
    const accel = reeling ? 1.88 : fallAccel;
    this.barVel = Math.max(-1.12, Math.min(1.12, this.barVel + accel * dt));
    this.barPos += this.barVel * dt;
    const maxBar = 1 - this.barSize;
    if (this.barPos < 0) { this.barPos = 0; this.barVel = this.bobber?.noBounce ? 0 : Math.abs(this.barVel) * 0.25; }
    else if (this.barPos > maxBar) { this.barPos = maxBar; this.barVel = 0; }

    // 3. Check overlap with fish & optional treasure chest
    const barEnd = this.barPos + this.barSize;
    const onFish = this.fishPos >= this.barPos - 0.025 && this.fishPos <= barEnd + 0.025;
    this.tension = this.fishPos; // expose fishPos for unified HUD compatibility

    if (onFish && this.staminaState === 'leap') {
      this.leapCoverAccum += dt;
      if (this.leapCoverAccum >= 0.26) this.counterLeap();
    }

    const blazeMul = this.elementSkillActive?.element === 2 ? 1.55 : 1;
    const gainRate = (0.24 - this.fight * 0.06) * blazeMul;
    const drainRate = (0.14 + this.fight * 0.08) * (this.staminaState === 'tired' ? 0.55 : 1);
    if (onFish) {
      this.onTargetElapsed += dt;
      this.progress = Math.min(1, this.progress + gainRate * dt);
    } else {
      // Slightly gentler drain when player is actively going for the treasure chest!
      const goingForTreasure = !!(this.treasure?.active && !this.treasure.claimed && this.treasure.pos >= this.barPos && this.treasure.pos <= barEnd);
      if (goingForTreasure) this.onTargetElapsed += dt * 0.85;
      this.progress = Math.max(0, this.progress - (goingForTreasure ? drainRate * 0.45 : drainRate) * dt);
    }

    if (this.treasure?.active && !this.treasure.claimed) {
      const onTreasure = this.treasure.pos >= this.barPos - 0.025 && this.treasure.pos <= barEnd + 0.025;
      if (onTreasure) {
        const tRate = this.bobber?.treasureSpeed ?? 0.55;
        this.treasure.progress = Math.min(1, this.treasure.progress + tRate * dt);
        if (this.treasure.progress >= 1) {
          this.treasure.claimed = true;
          this.pendingEvents.push('treasure_claimed');
        }
      } else {
        this.treasure.progress = Math.max(0, this.treasure.progress - 0.15 * dt);
      }
    }

    if (this.progress >= 1) this.phase = 'caught';
    else if (this.progress <= 0) this.phase = 'escaped';
  }

  result() { return this.phase === 'caught' ? this.catch : null; }
  claimedTreasureId() { return this.phase === 'caught' && this.treasure?.claimed ? this.treasure.rewardId : null; }
}

/** Upgrades player's fishing rod tier (1 -> 2 -> 3). */
export function upgradeFishingRod(life: LifeData): {ok: boolean; tier: number; reason?: string} {
  const home = ensureHome(life);
  const f = home.fishing!;
  const next = ROD_TIERS.find(r => r.tier === f.rodTier + 1);
  if (!next) return {ok: false, tier: f.rodTier, reason: '已拥有最高级钓竿'};
  if (life.coins < next.price) return {ok: false, tier: f.rodTier, reason: `贝壳不足（升级「${next.name}」需要 ${next.price} 🐚）`};
  changeShells(life, -(next.price), 'spend', 'shop');
  f.rodTier = next.tier;
  return {ok: true, tier: f.rodTier};
}

/** Computes Stardew session bonuses from rod, bobber, buffs, Public Project music blessing, and Fishing Museum Hall. */
export function fishingBonuses(life: LifeData, now = Date.now()): {rodTier: number; barBonus: number; treasureBonus: number; bobberId: string | null} {
  const home = ensureHome(life);
  let barBonus = 0;
  let treasureBonus = 0;
  if (hasBuff(life, 'fishing_bar', now)) { barBonus += 0.08; treasureBonus += 0.12; }
  if (isMuseumHallRestored(life, 'fishing')) { barBonus += 0.06; treasureBonus += 0.10; }
  if ((life.records['project-music-blessing'] ?? 0) > now) { treasureBonus += 0.18; }
  const bobber = equippedBobber(life);
  return {rodTier: home.fishing?.rodTier ?? 1, barBonus, treasureBonus, bobberId: bobber?.id ?? null};
}

/** Put the catch in the bag; true the first time this fish is caught. Also records any claimed underwater treasure! */
export function landCatch(life: LifeData, c: {fish: string; size: number}, treasureId?: string | null) {
  addItem(life, c.fish);
  if (treasureId) {
    addItem(life, treasureId, 1);
    record(life, treasureId, 1);
    const home = ensureHome(life);
    home.fishing!.treasuresFound = (home.fishing!.treasuresFound ?? 0) + 1;
  }
  return record(life, c.fish, c.size);
}
