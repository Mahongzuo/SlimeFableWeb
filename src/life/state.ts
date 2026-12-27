import { islandAnchors } from '../home/anchors';

/**
 * Persistent casual-play & home-building state (farm, fishing, critters, home props, cultivation,
 * habitats, unlocks, artisan machines, voxel-craft blocks, ranching, encounters, time museum, buffs).
 * Pure data, saved with the rest. Times are real-world milliseconds (Date.now()) so crops & machines keep progressing offline.
 */
/** `watered`: when the soil dries again; `wetFrom`: start of the current wet spell; `grown`: growth ms banked before it. */
export interface PlotState {
  dailyRipe?:boolean;
  round?:number; giantKg?:number;
  crop: string;
  planted: number;
  watered: number;
  grown: number;
  wetFrom?: number;
  ripeSince?: number;
  weeds?: boolean;
  /** Fire element warmth boost (+35% growth speed). */
  warmBoost?: boolean;
  /** Steam greenhouse boost (Water + Fire combo, +45% extra growth speed). */
  steamUntil?: number;
  /** Soil fertility 0..1 (Dark/Physical boost; >=0.5 grants +1 bonus harvest). */
  fertility?: number;
  /** Last elemental strike on this plot (8s reaction window). */
  recentElement?: {el: number; at: number};
  /** Timestamp of last full elemental growth burst (prevents infinite spam). */
  lastBoostAt?: number;
  /** True when planted crop matches current season (+25% speed & bonus yield chance). */
  seasonBoost?: boolean;
  /** True when Farming Museum Hall is restored (+25% permanent growth speed). */
  museumBoost?: boolean;
  /** Snow chill debuff expiry timestamp (immune with warmBoost / greenhouse / hot spring). */
  chilledUntil?: number;
  /** Wind element pollination rolled a rare mutated variant. */
  variant?: 'normal' | 'rare';
  /** True once wind pollination has been attempted on this planting. */
  pollinated?: boolean;
}
export interface DexEntry { starlight?: boolean; bestQuality?: 0 | 1 | 2 | 3; n: number; first: number; /** biggest size (fish cm) or best time (park ms) */ best?: number}
export interface RequestState {id: string; item: string; count: number; reward: number; done: boolean}

export interface PlacedProp {
  house?:import('../home/houses/design').HouseData;
  width?: number;
  depth?: number;
  ridgeRise?: number;
  wood?: 'cedar' | 'dark' | 'pale';
  deck?: boolean;
  chimney?: boolean;
  nativeFootprint?: {width:number;depth:number;name:string};
  paidShells?: number;
  id: string;
  itemId: string;
  x: number;
  z: number;
  y: number;
  yaw: number;
  scale: number;
}

export type DailyHomeTaskKind = 'water' | 'element' | 'build' | 'visit' | 'harvest';
export interface DailyHomeTask {
  id: string;
  kind: DailyHomeTaskKind;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  done: boolean;
}

export interface VisitorRecord {
  count: number;
  first: number;
  fed: number;
  lastGiftDay?: string;
}

export type ExpansionThemeId = 'farmland' | 'jiangnan' | 'meadow' | 'coast';
export interface ExpandedTile {
  blank?: boolean;
  id: string;
  gx: number;
  gz: number;
  theme: ExpansionThemeId;
  unlockedAt: number;
}

export type GroundFinish = 'stone' | 'earth' | 'border';
export interface GroundTile {x: number; z: number; finish: GroundFinish}

/** Artisan machine / interactive POI active production slot. */
export interface MachineSlotState {
  /** Only the terrace mill integrates work from a variable-speed shaft. */
  wheel?: {at: number; ms: number};
  machineKind: string;
  recipeId: string;
  outputId: string;
  outputCount: number;
  startedAt: number;
  durationMs: number;
  /** Accumulated element boost progress in ms. */
  boostedMs: number;
  boostCount: number;
  /** Gold quality bonus (+50% sell value or +1 output) triggered by preferred element boost. */
  goldStar?: boolean;
}

/** Single placed storybook voxel block (1m grid coordinates, integer gx/gy/gz). */
export type VoxelShape = 'cube' | 'slab' | 'slope' | 'stairs' | 'pillar' | 'fence' | 'lantern' | 'water';
export interface VoxelBlockData {
  x: number;
  y: number;
  z: number;
  blockId: string;
  shape?: VoxelShape;
  /** Quarter-turn yaw 0..3 (0, 90, 180, 270 deg). */
  rot?: number;
  /** Optional custom tint hex unlocked by Master Craft Hall. */
  tint?: number;
  paidShells?: number;
}

export interface VoxelBlueprint {
  id: string;
  name: string;
  blocks: Omit<VoxelBlockData, 'paidShells'>[];
  createdAt: number;
}

/** Adopted animal residing in a player ranch / fenced pen. */
export interface AdoptedAnimal {
  id: string;
  speciesId: string;
  name: string;
  adoptedAt: number;
  /** Affection 0..500 (100 per heart, max 5 hearts). */
  affection: number;
  /** Mood 0..100. */
  mood: number;
  lastFedDay?: string;
  lastPetDay?: string;
  lastProduceDay?: string;
  /** Optional home prop ID (coop/barn) or 'free' for voxel-fenced pasture. */
  homeId?: string;
  /** True when the animal is currently set to follow the slime around Home. */
  following?: boolean;
  care?: {born: number; due: number; reserve: number; rescueMs: number; notified: boolean; outings?: string[]; tending?: string[]; resting?: boolean; resumeFollow?: boolean; lastTrip?: string};
  station?: [number, number];
}

export interface RanchState {
  starter?: 'later' | 'claimed';
  memorials?: {id: string; speciesId: string; name: string; at: number}[];
  animals: AdoptedAnimal[];
  /** Species IDs discovered & befriended in wild encounters (unlocks adoption). */
  discovered: string[];
  /** Daily encounter seed date (YYYY-MM-DD) & already-claimed encounter spot IDs. */
  encounterDay?: string;
  claimedEncounters: string[];
}

export interface FishPondState {
  fishId: string;
  count: number;
  capacity: number;
  /** Last real-world day YYYY-MM-DD when roe/treasure was collected. */
  lastCollectDay?: string;
  /** Last timestamp ms when population grew. */
  lastGrowAt: number;
  /** Current wish item ID needed to expand capacity (3 -> 5 -> 7 -> 10). */
  wishItem?: string;
  wishCount?: number;
}

export interface FishingProgressState {
  lure?: number;
  /** 1: 竹竿, 2: 碳素元素竿, 3: 沧溟星竿 */
  rodTier: number;
  bobberId: string | null;
  /** Player-selected bait ID (null = no bait; avoids auto-burning rare baits). */
  selectedBait?: string | null;
  /** Lifetime best consecutive catch streak. */
  bestStreak?: number;
  /** Lifetime perfect catch counter. */
  perfectCatches?: number;
  ponds: Record<string, FishPondState>;
  treasuresFound: number;
}

export type BuffEffect =
  | 'fishing_bar'
  | 'rare_encounter'
  | 'artisan_speed'
  | 'glide_lift'
  | 'harvest_luck'
  | 'move_speed'
  | 'combat_boost';

export interface ActiveBuff {
  id: string;
  foodId: string;
  effect: BuffEffect;
  label: string;
  until: number;
}

export type ShellSource =
  | 'gate' | 'shard' | 'daily' | 'request' | 'farm' | 'fish' | 'artisan'
  | 'ranch' | 'sport' | 'voyage' | 'people' | 'ecology' | 'marine' | 'museum'
  | 'codex' | 'build' | 'cottage' | 'shop' | 'anchor' | 'specialty' | 'invasion' | 'welcome' | 'other';

export interface ShellLedgerEntry {
  at: number;
  delta: number;
  kind: 'earn' | 'spend' | 'refund' | 'grant';
  source: ShellSource;
}

export interface ShellLedger {
  day: string;
  todayEarned: number;
  todaySpent: number;
  todayRefunded?: number;
  todayBuilding?: number;
  todayGranted?: number;
  todayBySource: Partial<Record<ShellSource, number>>;
  totalSpent: number;
  totalBySource: Partial<Record<ShellSource, number>>;
  recent: ShellLedgerEntry[];
}

export type RoutineTrack = 'farm' | 'craft' | 'companion' | 'sport' | 'explore' | 'harbor';
export type RoutineActionKind =
  | 'farm_water'
  | 'farm_element'
  | 'farm_harvest'
  | 'orchard_action'
  | 'fish_catch'
  | 'cook_dish'
  | 'artisan_work'
  | 'pet_care'
  | 'wildlife_meet'
  | 'sport_match'
  | 'park_rings'
  | 'ecology_spot'
  | 'marine_spot'
  | 'voyage_sail'
  | 'people_meet'
  | 'people_duel'
  | 'drift_bottle'
  | 'stargaze_or_museum'
  | 'home_build'
  | 'star_explore'
  | 'atlas_explore'
  | 'wild_battle';

export interface DailyRoutineTask {
  id: string;
  track: RoutineTrack;
  kind: RoutineActionKind;
  title: string;
  hint: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  activity: number;
  done: boolean;
}

export interface DailyRoutineState {
  day: string;
  tasks: DailyRoutineTask[];
  activity: number;
  /** Claimed activity tier thresholds: 25 | 50 | 75 | 100 */
  claimedTiers: number[];
  /** Number of extra activity grants from requests / shards / gates / free roam today */
  requestActivity: number;
  shardBuckets: number;
  gateActivity: number;
  freeActivity?: number;
  /** Tracks whether today already counted toward checkIn.totalDays */
  checkedIn?: boolean;
}

export interface CheckInState {
  totalDays: number;
  lastDay?: string;
  claimedMilestones: number[];
}

export interface HomeLayoutSnapshot {
  id: string;
  name: string;
  savedAt: number;
  placed: PlacedProp[];
  paving: GroundTile[];
  strokes: import('../home/studio/terrain').StudioStroke[];
  voxels: VoxelBlockData[];
  souvenirSlots: Record<string, string>;
}

export interface HomeBuildState {
  welcomeUsed?:string[];
  creative?: boolean;
  strokes?: import('../home/studio/terrain').StudioStroke[];
  trees: import('./orchard').OrchardTree[];
  nativeTreeHarvests: Record<string, number>;
  gardenTerrain?: 1;
  paving: GroundTile[];
  placed: PlacedProp[];
  expansions: ExpandedTile[];
  xp: number;
  level: number;
  unlocks: string[];
  daily: {day: string; tasks: DailyHomeTask[]; claimedBonus: boolean} | null;
  visitors: Record<string, VisitorRecord>;
  souvenirSlots: Record<string, string>;
  /** Lightning-charged sprinkler/greenhouse keeps plots watered until this timestamp (ms). */
  sprinklerChargedUntil: number;
  bodyShape: 'dome' | 'ball';
  /** Remembers the last seed chosen in the Seed Picker for 1-click replanting. */
  lastSeed?: string;
  /** Optional creative sandbox toggle: allows 0-cost infinite territory expansion. */
  sandboxFreeExpand?: boolean;
  /** Active artisan processing machines keyed by PlacedProp.id (or native POI id). */
  machines?: Record<string, MachineSlotState>;
  terraceMill?: {closed: boolean; iceUntil: number; rushUntil: number};
  /** Storybook Voxel-Craft blocks placed across buildable territory. */
  voxels?: VoxelBlockData[];
  /** Saved player voxel blueprints. */
  voxelBlueprints?: VoxelBlueprint[];
  /** Ranching & wild encounter state. */
  ranch?: RanchState;
  /** Time Museum 6-hall donation slots (hallId -> array of donated slotIds). */
  museum?: Record<string, string[]>;
  /** Upgraded fishing rods, bobbers, ponds & treasure counter. */
  fishing?: FishingProgressState;
  /** Active food buffs with real-world expiry timestamps. */
  activeBuffs?: ActiveBuff[];
  /** Daily tide drift bottle claims. */
  driftBottles?: {day: string; claimed: number; notes: string[]} | null;
  /** Active hot spring heat expiry timestamp (ms). */
  hotSpringUntil?: number;
  /** Last day a weather prayer was offered at the Time Observatory / Chime. */
  lastStargazeDay?: string;
  /** Up to 3 manually saved layout snapshots. */
  snapshots?: HomeLayoutSnapshot[];
  /** Automatic snapshot captured upon entering build mode. */
  autoBackup?: HomeLayoutSnapshot | null;
  /** Beacon ids lit by standing beside them. Main anchors are always open. */
  anchorsLit?: string[];
}

export interface LifeData {
  roomPlans?:import('../home/houses/floor-plan').Module[];
  housePlans?:import('../home/houses/design').HouseData[];
  glassRelay?: Record<number,{ms:number;path:[number,number,number][]}>;
  whaleRace?: {time:number;path:[number,number,number][]};
  workshopPhotos?:{reference?:string;print?:string};
  dailyCropBoost?:import('../meadow/boost').DailyCropBoost;
  cropRevision?:number;
  cropChanges?:Record<string,number>;
  cropHarvestRevision?:number;
  meadow?:import('../meadow/life').Meadow;
  stars?:Record<string,import('../star/settlement').Settlement>;
  invasion?:import('../invasion/book').WildBook;
  forms?:import('../home/forms/journal').FormJournal;
  people?: import('./people').PeopleJournal;
  sports?: import('./sports').SportsLog;
  sailing?: import('./voyage').SailingLog;
  earnedShells?: number;
  capacityFloor?: number;
  wallet?: ShellLedger;
  dailyRoutine?: DailyRoutineState;
  checkIn?: CheckInState;
  cottage?: {ninglu?:boolean; furnished?: boolean; furniture: {id: string; kind: string; x: number; z: number; turn: number; stored?: boolean; paidShells?: number}[]; plants: {asset: string; x: number; z: number}[]};
  coins: number;
  bag: Record<string, number>;
  dex: Record<string, DexEntry>;
  plots: Record<string, PlotState | null>;
  requests: {day: string; list: RequestState[]} | null;
  records: Record<string, number>;
  home?: HomeBuildState;
}

export const freshRanch = (): RanchState => ({
  animals: [],
  discovered: [],
  claimedEncounters: [],
});

export const freshFishing = (): FishingProgressState => ({
  rodTier: 1,
  bobberId: null,
  selectedBait: null,
  bestStreak: 0,
  perfectCatches: 0,
  ponds: {},
  treasuresFound: 0,
});

export const freshHome = (): HomeBuildState => ({
  strokes: [],
  trees: [],
  nativeTreeHarvests: {},
  paving: [],
  placed: [],
  expansions: [],
  xp: 0,
  level: 1,
  unlocks: [],
  daily: null,
  visitors: {},
  souvenirSlots: {},
  sprinklerChargedUntil: 0,
  bodyShape: 'dome',
  machines: {},
  voxels: [],
  voxelBlueprints: [],
  ranch: freshRanch(),
  museum: {},
  fishing: freshFishing(),
  activeBuffs: [],
  driftBottles: null,
  hotSpringUntil: 0,
  snapshots: [],
  autoBackup: null,
});

export function ensureHome(life: LifeData): HomeBuildState {
  if (!life.home) life.home = freshHome();
  else {
    const base = freshHome();
    const rawRanch = life.home.ranch;
    const rawFishing = life.home.fishing;
    life.home = {
      ...base,
      ...life.home,
      trees: Array.isArray(life.home.trees) ? life.home.trees : [],
      nativeTreeHarvests: life.home.nativeTreeHarvests ?? {},
      bodyShape: life.home.bodyShape === 'ball' ? 'ball' : 'dome',
      placed: Array.isArray(life.home.placed) ? life.home.placed : [],
      strokes: Array.isArray(life.home.strokes) ? life.home.strokes : [],
      paving: Array.isArray(life.home.paving) ? life.home.paving : [],
      expansions: Array.isArray(life.home.expansions) ? life.home.expansions : [],
      unlocks: Array.isArray(life.home.unlocks) ? life.home.unlocks : [],
      visitors: life.home.visitors ?? {},
      souvenirSlots: life.home.souvenirSlots ?? {},
      machines: life.home.machines && typeof life.home.machines === 'object' ? life.home.machines : {},
      voxels: Array.isArray(life.home.voxels) ? life.home.voxels : [],
      voxelBlueprints: Array.isArray(life.home.voxelBlueprints) ? life.home.voxelBlueprints : [],
      ranch: {
        ...rawRanch,
        animals: Array.isArray(rawRanch?.animals) ? rawRanch.animals : [],
        discovered: Array.isArray(rawRanch?.discovered) ? rawRanch.discovered : [],
        encounterDay: rawRanch?.encounterDay,
        claimedEncounters: Array.isArray(rawRanch?.claimedEncounters) ? rawRanch.claimedEncounters : [],
      },
      museum: life.home.museum && typeof life.home.museum === 'object' ? life.home.museum : {},
      fishing: {
        rodTier: typeof rawFishing?.rodTier === 'number' && rawFishing.rodTier >= 1 ? rawFishing.rodTier : 1,
        lure: Math.max(0,Math.min(2,Math.floor(rawFishing?.lure ?? 0))),
        bobberId: rawFishing?.bobberId ?? null,
        selectedBait: typeof rawFishing?.selectedBait === 'string' ? rawFishing.selectedBait : null,
        bestStreak: typeof rawFishing?.bestStreak === 'number' && rawFishing.bestStreak >= 0 ? rawFishing.bestStreak : 0,
        perfectCatches: typeof rawFishing?.perfectCatches === 'number' && rawFishing.perfectCatches >= 0 ? rawFishing.perfectCatches : 0,
        ponds: rawFishing?.ponds && typeof rawFishing.ponds === 'object' ? rawFishing.ponds : {},
        treasuresFound: typeof rawFishing?.treasuresFound === 'number' ? rawFishing.treasuresFound : 0,
      },
      activeBuffs: Array.isArray(life.home.activeBuffs) ? life.home.activeBuffs : [],
      driftBottles: life.home.driftBottles ?? null,
      hotSpringUntil: typeof life.home.hotSpringUntil === 'number' ? life.home.hotSpringUntil : 0,
      snapshots: Array.isArray(life.home.snapshots) ? life.home.snapshots.slice(0, 3) : [],
      autoBackup: life.home.autoBackup && typeof life.home.autoBackup === 'object' ? life.home.autoBackup : null,
      anchorsLit: [...new Set((Array.isArray(life.home.anchorsLit) ? life.home.anchorsLit : []).filter((id): id is string => typeof id === 'string' && islandAnchors.some(site => site.id === id && site.kind === 'beacon')))],
    };
  }
  return life.home;
}

/** Maps ranch species IDs to canonical ITEMS critter-* dex keys. */
export const RANCH_TO_CRITTER_DEX: Record<string, string> = {
  'ranch-pheasant': 'critter-golden-pheasant',
  'ranch-hare': 'critter-rabbit',
  'ranch-red-panda': 'critter-spirit-panda',
  'ranch-snow-fox': 'critter-snow-fox',
  'ranch-white-deer': 'critter-white-deer',
  'ranch-otter': 'critter-otter',
  'ranch-crane': 'critter-crane',
  'ranch-nine-deer': 'critter-nine-deer',
  'ranch-hedgehog': 'critter-hedgehog',
  'ranch-lop-eared-rabbit': 'critter-rabbit',
  'ranch-great-horned-owl': 'critter-owl',
  'ranch-chipmunk': 'critter-squirrel',
};

export const LEGACY_CRITTER_ALIAS: Record<string, string> = {
  'critter-pheasant': 'critter-golden-pheasant',
  'critter-hare': 'critter-rabbit',
  'critter-red-panda': 'critter-spirit-panda',
};

export const freshLife = (): LifeData => ({coins: 0, bag: {}, dex: {}, plots: {}, requests: null, records: {}, home: freshHome()});
export function addItem(life: LifeData, id: string, n = 1) { life.bag[id] = (life.bag[id] ?? 0) + n; if (life.bag[id] <= 0) delete life.bag[id];
  // Sales, requests and transfers cannot leave premium portions in an empty stack.
  const fine=life.meadow?.fine;
  if(n<0&&fine?.[id])fine[id]=Math.min(fine[id],life.bag[id]??0);
}
export function takeItem(life: LifeData, id: string, n = 1) { if ((life.bag[id] ?? 0) < n) return false; addItem(life, id, -n); return true; }
export function observeFish(life:LifeData,id:string){
  if(life.dex[id])return false;
  life.dex[id]={n:0,first:Date.now()};return true;
}
/** Returns true the first time something enters the collection book. */
export function record(life: LifeData, id: string, value?: number, better: 'max' | 'min' = 'max') {
  const e = life.dex[id], first = !e;
  if (!e) life.dex[id] = {n: 1, first: Date.now(), best: value};
  else { e.n++; if (value !== undefined && (e.best === undefined || (better === 'max' ? value > e.best : value < e.best))) e.best = value; }
  return first;
}
