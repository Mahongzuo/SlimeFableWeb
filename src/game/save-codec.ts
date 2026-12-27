import {progressKey as nocturneKey,reward as nocturneReward} from '../home/islands/glass/score';
import {mergeWelcome} from '../life/welcome';
import {mergePantry} from '../world-atlas/goods/collect';
import {mergeHoliday,reward as holidayReceipt,validTrace} from '../home/islands/glass/holiday/diary';
import {award as postAward,mergePost,validRace,type Id as PostId} from '../whale-post/book';
import {mergeWorkshopAward} from '../workshops/progress';
import type {WeatherMode} from '../home/climate';
import {validRoom} from '../home/houses/floor-plan';
import {furnishings as houseItems} from '../home/houses/furniture';
import {readHouse,houseId,price as housePrice} from '../home/houses/design';
import {mergeStars,readStars} from '../star/settlement';
import {readRewardPeriod,type RewardPeriod} from '../life/clock';
import {readBook,mergeBook} from '../invasion/book';
import {mergeForms, readJournal} from '../home/forms/journal';
import {initializeCare,mergeCompanions} from '../life/companion-care';
import {BEACON_REWARD_PREFIX, changeShells, ensureLedger} from '../life/shell-wallet';
import {ensureHome, freshLife, LEGACY_CRITTER_ALIAS, RANCH_TO_CRITTER_DEX, type LifeData} from '../life/state';
import type {DayId} from './calendar';
import type {QualitySetting} from './graphics';
import {GATE_SHELLS, type HomeDaily} from './home-rewards';

const sample=typeof location!=='undefined'&&['island','sun','gallery'].includes(new URLSearchParams(location.search).get('meadow')??'')?'.meadow-preview-'+new URLSearchParams(location.search).get('meadow'):'';
import {island,webKey} from './island-slot';
export const SAVE_KEY = webKey(island)+sample;
export const BACKUP_KEY = webKey(island,true)+sample;
import {steamBuild} from '../steam/bridge';
export const SAVE_QUOTA_BYTES = (steamBuild?32:5) * 1024 * 1024;
export const SAVE_WARN_BYTES = Math.round(SAVE_QUOTA_BYTES * 0.7);
export const AUDIO_PREF_KEYS = [
  'slimefable.sound.v1',
  'slimefable.combatAudioMuted',
  'slimefable-match-muted-v1',
] as const;

export interface SaveMeta {
  createdAt: number;
  updatedAt: number;
  revision: number;
  schema: 2;
}

import {travelSave,type TravelSave} from '../star/world';
import {atlasSave,mergeAtlas,type AtlasSave} from '../world-atlas/persistence/state';
import {mergeRequests} from '../life/requests';
import {mergeJourney,readJourney,type JourneyState} from '../journey/state';
export interface SaveData {
  island?: 'garden'|'studio';
  islandInstance?: string;
  steamDistricts?: Record<string,import('../world-atlas/persistence/districts').District>;
  steamAwards?: string[];
  journey?:JourneyState;
  worldAtlas?:AtlasSave;
  starTravel?:TravelSave;
  homeWeather?: WeatherMode;
  homeClockMinute?: number | null;
  homeDaily?: HomeDaily;
  rewardPeriod?: RewardPeriod;
  v: 1 | 2;
  meta?: SaveMeta;
  codexClaims?: string[];
  selectedDay: DayId | null;
  shards: string[];
  souvenirs: string[];
  visited: string[];
  quality: QualitySetting;
  seenHints: string[];
  completed: string[];
  life: LifeData;
}

export interface SaveExportEnvelope {
  format: 'slimefable-save';
  schemaVersion: 2;
  exportedAt: number;
  save: SaveData;
  audio?: Partial<Record<(typeof AUDIO_PREF_KEYS)[number], string>>;
}

export {RANCH_TO_CRITTER_DEX, LEGACY_CRITTER_ALIAS};

export function freshSave(now = Date.now()): SaveData {
  return {
    v: 2,
    meta: {createdAt: now, updatedAt: now, revision: 0, schema: 2},
    codexClaims: [],
    starTravel:travelSave(),selectedDay: null,
    shards: [],
    souvenirs: [],
    visited: [],
    quality: 'auto',
    seenHints: [],
    completed: [],
    life: freshLife(),
  };
}

function uniqueStrings(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    if (typeof item === 'string' && item && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

const round2 = (n: number) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : 0);

export function compactSave(data: SaveData) {
  const strokes = data.life.home?.strokes;
  if (Array.isArray(strokes)) {
    for (const s of strokes) {
      if (!Array.isArray(s.p)) continue;
      for (let i = 0; i < s.p.length; i++) {
        const pt = s.p[i];
        if (Array.isArray(pt) && pt.length >= 2) {
          s.p[i] = [round2(pt[0]), round2(pt[1])];
        }
      }
      if (typeof s.w === 'number') s.w = round2(s.w);
    }
  }
}

export function migrateAndSanitizeSave(raw: unknown, now = Date.now()): {data: SaveData; migrated: boolean} {
  const base = freshSave(now);
  const obj = raw && typeof raw === 'object' ? (raw as Partial<SaveData>) : null;
  const validVersion = !!obj && (obj.v === 1 || obj.v === 2);
  const loaded = validVersion ? obj : null;
  const migrated = !!(loaded && (loaded.v === 1 || !loaded.meta || loaded.life?.earnedShells === undefined));

  const data: SaveData = {
    ...base,
    ...(loaded ?? {}),
    v: 2,
    starTravel:travelSave(loaded?.starTravel),
    ...(loaded?.journey?{journey:readJourney(loaded.journey)}:{}),
    ...(loaded?.worldAtlas?{worldAtlas:atlasSave(loaded.worldAtlas)}:{}),
    selectedDay: typeof loaded?.selectedDay === 'string' ? loaded.selectedDay : null,
    shards: uniqueStrings(loaded?.shards),
    souvenirs: uniqueStrings(loaded?.souvenirs),
    visited: uniqueStrings(loaded?.visited),
    seenHints: uniqueStrings(loaded?.seenHints),
    completed: uniqueStrings(loaded?.completed),
    codexClaims: uniqueStrings(loaded?.codexClaims),
    life: {...freshLife(), ...(loaded?.life && typeof loaded.life === 'object' ? loaded.life : {})},
  };

  // Meta normalization
  const rawMeta = loaded?.meta;
  data.meta = {
    createdAt: typeof rawMeta?.createdAt === 'number' && Number.isFinite(rawMeta.createdAt) ? rawMeta.createdAt : now,
    updatedAt: typeof rawMeta?.updatedAt === 'number' && Number.isFinite(rawMeta.updatedAt) ? rawMeta.updatedAt : now,
    revision: typeof rawMeta?.revision === 'number' && Number.isSafeInteger(rawMeta.revision) && rawMeta.revision >= 0 ? rawMeta.revision : 0,
    schema: 2,
  };

  // Quality normalization (older saves had only high / balanced)
  if ((data.quality as string) === 'balanced') data.quality = 'medium';
  else if (!['auto', 'low', 'medium', 'high', 'ultra'].includes(data.quality)) data.quality = 'auto';

  // Sanitize coins, bag, dex, plots, records
  const life = data.life;
  const quota=life.dailyCropBoost;
  if(quota&&typeof quota.day==='string'&&/^\d{4}-\d\d-\d\d$/.test(quota.day))life.dailyCropBoost={day:quota.day,used:Math.min(5,Math.max(0,Math.floor(quota.used)||0))};
  else delete life.dailyCropBoost;
  if(!Number.isSafeInteger(life.cropRevision)||(life.cropRevision??0)<0)delete life.cropRevision;
  if(life.housePlans)life.housePlans=Array.isArray(life.housePlans)?life.housePlans.map(readHouse).filter(h=>!!h):[];
  if(life.roomPlans)life.roomPlans=Array.isArray(life.roomPlans)?life.roomPlans.filter(p=>p&&validRoom(p.room)&&Array.isArray(p.items)&&p.items.every(f=>f&&Object.hasOwn(houseItems,f.kind)&&[f.x,f.z,f.turn].every(Number.isFinite))):[];
  readStars(life);
  if(life.invasion)life.invasion=readBook(life.invasion);
  if(life.forms)life.forms=readJournal(life.forms);
  if (typeof life.coins !== 'number' || !Number.isFinite(life.coins) || life.coins < 0) life.coins = 0;
  else life.coins = Math.floor(life.coins);

  if (!life.bag || typeof life.bag !== 'object') life.bag = {};
  for (const [k, v] of Object.entries(life.bag)) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) delete life.bag[k];
    else life.bag[k] = Math.floor(v);
  }

  if (!life.dex || typeof life.dex !== 'object') life.dex = {};
  if (!life.plots || typeof life.plots !== 'object') life.plots = {};
  if (!life.records || typeof life.records !== 'object') life.records = {};
  if(life.glassRelay)life.glassRelay=Object.fromEntries(Object.entries(life.glassRelay).filter(([key,v])=>(key==='0'||key==='1')&&validTrace(v)));
  if(life.whaleRace&&!validRace(life.whaleRace))delete life.whaleRace;

  const home = ensureHome(life);
  for(const snapshot of [home,home.autoBackup,...home.snapshots??[]]){
    if(!Array.isArray(snapshot?.placed))continue;
    snapshot.placed=snapshot.placed.filter(p=>{
      if(p.itemId!==houseId)return true;
      const data=readHouse(p.house);if(!data)return false;
      p.house=data;p.width=data.design.width;p.depth=data.design.depth;p.scale=1;
      p.paidShells=Number.isSafeInteger(p.paidShells)?Math.max(0,Math.min(p.paidShells!,housePrice(data))):0;
      return true;
    });
  }
  const hadLegacyPets = !!loaded && home.ranch!.animals.some(a => !a.care);
  initializeCare(life, now);

  // Backfill canonical critter-* dex entries from discovered ranch species & legacy alias keys
  for (const [legacyKey, canonicalKey] of Object.entries(LEGACY_CRITTER_ALIAS)) {
    if (life.dex[legacyKey] && !life.dex[canonicalKey]) {
      life.dex[canonicalKey] = {...life.dex[legacyKey]};
    }
  }
  for (const speciesId of home.ranch?.discovered ?? []) {
    const dexKey = RANCH_TO_CRITTER_DEX[speciesId];
    if (dexKey && !life.dex[dexKey]) {
      life.dex[dexKey] = {n: 1, first: now};
    }
  }

  // Clean orphan machine slots whose placed prop no longer exists (keep native-* ids intact)
  if (home.machines) {
    const placedIds = new Set(home.placed.map(p => p.id));
    for (const id of Object.keys(home.machines)) {
      if (!id.startsWith('native-') && !placedIds.has(id)) {
        // Keep slots only if prop exists or id looks like a test/custom machine id without home props
        if (home.placed.length > 0 && id.startsWith('prop-')) delete home.machines[id];
      }
    }
  }

  // Initialize wallet ledger day lazily only if already present (avoid mutating minimal fresh saves needlessly)
  data.rewardPeriod = readRewardPeriod(loaded?.rewardPeriod, now, [
    data.homeDaily?.date, life.dailyRoutine?.day, life.requests?.day, life.checkIn?.lastDay,
    life.home?.daily?.day, life.dailyCropBoost?.day, life.wallet?.day,
  ]);
  if (life.wallet) ensureLedger(life, data.rewardPeriod.day);

  compactSave(data);
  return {data, migrated: migrated || hadLegacyPets};
}

function isMinRecordKey(key: string) {
  return key === 'park-rings' || key.endsWith('-ms');
}

/**
 * Merges an external newer revision (typically written by a level.html tab) into the local in-memory save
 * so neither Home progress nor newly completed levels/souvenirs/records are clobbered.
 */
export function mergeSaveData(local: SaveData, incoming: SaveData): SaveData {
  const merged = structuredClone(local);
  const current = merged.rewardPeriod, otherPeriod = incoming.rewardPeriod;
  if (otherPeriod && (!current || otherPeriod.day > current.day ||
      (otherPeriod.day === current.day && otherPeriod.resetAt > current.resetAt))) {
    merged.rewardPeriod = {...otherPeriod};
  }
  if (steamBuild && incoming.steamDistricts)
    merged.steamDistricts={...local.steamDistricts,...incoming.steamDistricts};
  mergeCompanions(merged.life,incoming.life);
  mergeWelcome(merged.life,incoming.life);
  if(local.journey||incoming.journey)merged.journey=mergeJourney(local.journey,incoming.journey);
  if(local.worldAtlas||incoming.worldAtlas)merged.worldAtlas=mergeAtlas(local.worldAtlas,incoming.worldAtlas);
  const stars=merged.starTravel=travelSave(local.starTravel),other=travelSave(incoming.starTravel);
  stars.launched ||= other.launched;
  stars.last ??= other.last;
  for(const [id,v] of Object.entries(other.visits))if(v.visits>(stars.visits[id]?.visits??0))stars.visits[id]=v;
  const unionInto = (target: string[], extra: string[]) => {
    const set = new Set(target);
    for (const id of extra) if (!set.has(id)) { set.add(id); target.push(id); }
  };

  unionInto(merged.completed, incoming.completed);
  unionInto(merged.souvenirs, incoming.souvenirs);
  unionInto(merged.visited, incoming.visited);
  unionInto(merged.seenHints, incoming.seenHints);
  unionInto(merged.shards, incoming.shards);
  unionInto(merged.codexClaims ??= [], incoming.codexClaims ?? []);

  // Merge homeDaily & reconcile any gate first-win shells earned in another tab
  if (incoming.homeDaily) {
    const loc = merged.homeDaily;
    const inc = incoming.homeDaily;
    if (!loc || inc.date > loc.date) {
      const gainedGates = inc.gates.length;
      merged.homeDaily = structuredClone(inc);
      if (gainedGates > 0) {
        const delta = gainedGates * GATE_SHELLS;
        merged.life.coins += delta;
        merged.life.earnedShells = (merged.life.earnedShells ?? 0) + delta;
      }
    } else if (inc.date === loc.date) {
      const newGates = inc.gates.filter(g => !loc.gates.includes(g));
      for (const g of newGates) loc.gates.push(g);
      if (newGates.length > 0) {
        const delta = newGates.length * GATE_SHELLS;
        merged.life.coins += delta;
        merged.life.earnedShells = (merged.life.earnedShells ?? 0) + delta;
      }
      for (const s of inc.shards) if (!loc.shards.includes(s)) loc.shards.push(s);
      if (inc.lastWin && !loc.lastWin) loc.lastWin = inc.lastWin;
      if (!loc.spots.length && inc.spots.length) loc.spots = structuredClone(inc.spots);
    }
  }

  const islandAnchors = incoming.life.home?.anchorsLit;
  if (islandAnchors?.length) {
    const home = ensureHome(merged.life);
    unionInto(home.anchorsLit ??= [], islandAnchors);
  }

  // The same beacon may have been lit in two tabs. Credit only a receipt
  // missing from this tab's balance, as with the first-win gate rewards.
  if(incoming.life.invasion)merged.life.invasion=mergeBook(merged.life.invasion,incoming.life.invasion);
  if(incoming.life.forms)mergeForms(merged.life,incoming.life.forms);
  for (const [k, v] of Object.entries(incoming.life.records ?? {})) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    const cur = merged.life.records[k];
    if(k===nocturneKey){
      if(!Number.isInteger(v)||v<1||v>3)continue;
      if(v===3&&(cur??0)<3)changeShells(merged.life,nocturneReward,'earn','voyage');
      merged.life.records[k]=Math.max(cur??0,v);
      continue;
    }
    if(k.startsWith('glass-life/paid/')){if(v===1&&/^glass-life\/paid\/(?:[0-9]|1[01])$/.test(k))holidayReceipt(merged.life,Number(k.split('/')[2]));continue;}
    if(k.startsWith('whale/paid/')){if(v===1)postAward(merged.life,k.slice(11) as PostId);continue;}
    if(k.startsWith('studio-paid/')||k.startsWith('studio-met/')){
      if(v===1)mergeWorkshopAward(merged.life,k);
      continue;
    }
    if (k.startsWith(BEACON_REWARD_PREFIX)) {
      if (cur === undefined && v > 0 && changeShells(merged.life, v, 'earn', 'anchor')) merged.life.records[k] = v;
      continue;
    }
    if (cur === undefined) merged.life.records[k] = v;
    else if (isMinRecordKey(k)) merged.life.records[k] = Math.min(cur, v);
    else merged.life.records[k] = Math.max(cur, v);
  }
  // Preserve newer match-3 round rolling ring slots when incoming played more rounds
  for (const [k, v] of Object.entries(incoming.life.records ?? {})) {
    if (!k.endsWith('-round') || typeof v !== 'number') continue;
    const cur = local.life.records[k] ?? 0;
    if (v > cur) {
      merged.life.records[k] = v;
      for (let i = 0; i < 10; i++) {
        const slot = `${k}-${i}`;
        if (incoming.life.records[slot] !== undefined) merged.life.records[slot] = incoming.life.records[slot];
      }
    }
  }

  mergeStars(merged.life,incoming.life);
  // A kitchen reservation and its ingredients, or a shipped bird and its meat,
  // must travel together. Never union live animals or pending jobs across revisions.
  let bagReplaced=false;
  if((incoming.life.meadow?.revision??0)>(local.life.meadow?.revision??0) && (incoming.meta?.revision??0)>(local.meta?.revision??0)){
    const newer=structuredClone(incoming.life);
    merged.life.meadow=newer.meadow;
    merged.life.bag=newer.bag;bagReplaced=true;
    merged.life.plots=newer.plots;
    if(merged.life.home&&newer.home)merged.life.home.activeBuffs=newer.home.activeBuffs;
  }
  // Merge the allowance even when the older tab has a newer unrelated save.
  const a=local.life.dailyCropBoost,b=incoming.life.dailyCropBoost;
  if(b&&(!a||b.day>a.day||(b.day===a.day&&b.used>a.used)))merged.life.dailyCropBoost={...b};
  if((incoming.life.cropRevision??0)>(local.life.cropRevision??0)){
    merged.life.cropRevision=incoming.life.cropRevision;
    // Only replace plots touched since the last local transaction. Ripening
    // consumes no inventory, so a quota sync must not undo unrelated purchases.
    for(const [id,rev] of Object.entries(incoming.life.cropChanges??{})){
      if(!Number.isSafeInteger(rev)||rev<=(local.life.cropRevision??0)||!Object.hasOwn(incoming.life.plots,id))continue;
      (merged.life.cropChanges??={})[id]=rev;
      merged.life.plots[id]=structuredClone(incoming.life.plots[id]);
    }
    if((incoming.life.cropHarvestRevision??0)>(local.life.cropHarvestRevision??0)){
      merged.life.cropHarvestRevision=incoming.life.cropHarvestRevision;
      merged.life.bag=structuredClone(incoming.life.bag);bagReplaced=true;
    }
  }
  // Merge dex entries
  for (const [k, entry] of Object.entries(incoming.life.dex ?? {})) {
    const cur = merged.life.dex[k];
    if (!cur) merged.life.dex[k] = {...entry};
    else {
      cur.n = Math.max(cur.n, entry.n);
      cur.first = Math.min(cur.first, entry.first);
      if (entry.starlight) cur.starlight = true;
      if (entry.best !== undefined) cur.best = cur.best === undefined ? entry.best : Math.max(cur.best, entry.best);
    }
  }

  // Merge known historical people
  if(incoming.life.workshopPhotos)merged.life.workshopPhotos={...incoming.life.workshopPhotos,...merged.life.workshopPhotos};
  if (incoming.life.people?.known) {
    merged.life.people ??= structuredClone(incoming.life.people);
    for (const [id, entry] of Object.entries(incoming.life.people.known)) {
      if (!merged.life.people.known[id]) merged.life.people.known[id] = {...entry};
    }
  }

  mergeRequests(merged.life,incoming.life,bagReplaced);
  mergePantry(merged.life,local.life,incoming.life);
  merged.meta = {
    createdAt: Math.min(merged.meta?.createdAt ?? Date.now(), incoming.meta?.createdAt ?? Date.now()),
    updatedAt: Math.max(merged.meta?.updatedAt ?? 0, incoming.meta?.updatedAt ?? 0),
    revision: Math.max(merged.meta?.revision ?? 0, incoming.meta?.revision ?? 0),
    schema: 2,
  };
  mergePost(merged.life,incoming.life);
  mergeHoliday(merged.life,incoming.life);
  return merged;
}

export function estimateSaveBytes(raw: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(raw).length;
  return raw.length * 2;
}

export function parseImportEnvelope(jsonText: string, now = Date.now()): {ok: true; data: SaveData; audio?: SaveExportEnvelope['audio']} | {ok: false; error: string} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {ok: false, error: '文件不是有效的 JSON 格式'};
  }
  if (!parsed || typeof parsed !== 'object') {
    return {ok: false, error: '存档内容为空或格式不正确'};
  }
  const rec = parsed as Record<string, unknown>;
  let rawSave: unknown;
  let audio: SaveExportEnvelope['audio'];
  if (rec.format === 'slimefable-save' && rec.save && typeof rec.save === 'object') {
    rawSave = rec.save;
    if (rec.audio && typeof rec.audio === 'object') {
      audio = {};
      for (const k of AUDIO_PREF_KEYS) {
        const val = (rec.audio as Record<string, unknown>)[k];
        if (typeof val === 'string') audio[k] = val;
      }
    }
  } else if (rec.v === 1 || rec.v === 2) {
    // Also accept raw SaveData JSON directly
    rawSave = rec;
  } else {
    return {ok: false, error: '无法识别的史莱姆寓言存档文件'};
  }

  const candidate = rawSave as Partial<SaveData>;
  if (candidate.v !== 1 && candidate.v !== 2) {
    return {ok: false, error: `不支持的存档版本：${String(candidate.v)}`};
  }
  const {data} = migrateAndSanitizeSave(candidate, now);
  return {ok: true, data, audio};
}
