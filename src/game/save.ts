import {pendingGifts,stageWelcome,type Milestone} from '../life/welcome';
import {recordOutcome} from './outing';
import {island,creative,preview,applyIsland,canReadIsland} from './island-slot';
import {steamBuild,profile} from '../steam/bridge';
import {advanceRewards, bindRewards, readRewardPeriod, validDay} from '../life/clock';
import {changeShells} from '../life/shell-wallet';
import {completedGate, GATE_SHELLS, SHARD_SHELLS, type HomeDaily} from './home-rewards';
import {
  AUDIO_PREF_KEYS,
  BACKUP_KEY,
  compactSave,
  estimateSaveBytes,
  freshSave,
  mergeSaveData,
  migrateAndSanitizeSave,
  parseImportEnvelope,
  SAVE_KEY,
  SAVE_QUOTA_BYTES,
  SAVE_WARN_BYTES,
  type SaveData,
  type SaveExportEnvelope,
} from './save-codec';

export type {SaveData, SaveExportEnvelope, SaveMeta} from './save-codec';
export {BACKUP_KEY, SAVE_KEY, SAVE_QUOTA_BYTES, SAVE_WARN_BYTES} from './save-codec';

export interface SaveWriteResult {
  ok: boolean;
  bytes: number;
  quotaWarn: boolean;
  error?: string;
}

export interface SaveStats {
  version: number;
  bytes: number;
  quotaBytes: number;
  usageRatio: number;
  quotaWarn: boolean;
  updatedAt: number;
  createdAt: number;
  revision: number;
  hasBackup: boolean;
  recoveredFromBackup: boolean;
  lastError: string | null;
}

function safeGet(key: string): string | null {
  if(steamBuild && (key===SAVE_KEY||key===BACKUP_KEY))return profile().read(key===BACKUP_KEY);
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): {ok: boolean; error?: string} {
  if(steamBuild && key===SAVE_KEY) {
    try {
      profile().commit(value,new URLSearchParams(location.search).has('practice'));
      return {ok:true};
    } catch {
      return {ok:false,error:'存档写入失败，请检查磁盘空间和 Steam 账号。 / Save failed. Check disk space and Steam account.'};
    }
  }
  if(steamBuild && key===BACKUP_KEY)return {ok:true}; // native atomic backup
  try {
    if (typeof localStorage === 'undefined') return {ok: false, error: 'unavailable'};
    localStorage.setItem(key, value);
    return {ok: true};
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    const msg = name === 'QuotaExceededError' ? '浏览器本地存储空间已满，请先导出存档备份' : '写入本地存储失败';
    return {ok: false, error: msg};
  }
}

function tryParseRaw(raw: string | null): unknown | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && (parsed.v===1||parsed.v===2) ? parsed : null;
  } catch {
    return null;
  }
}

// Several level controllers open the same save again at settlement.
let levelSlot:{instance?:string}|undefined;

/** localStorage can be missing, full or blocked; the game must run either way. */
export class Save {
  data: SaveData;
  recoveredFromBackup = false;
  lastError: string | null = null;
  lastBytes = 0;
  onQuotaWarn?: (bytes: number) => void;
  onWriteError?: (error: string) => void;
  private knownRevision = 0;
  private stale = false;
  private expectedInstance?:string;
  readonly slot=island;
  private welcomePaid?:(amount:number,steps:Milestone[])=>void;
  startWelcome(notify:(amount:number,steps:Milestone[])=>void){
    if(preview||creative)return;
    this.welcomePaid=notify;
    if(pendingGifts(this.data).length)this.write();
  }
  private protectDisk(disk:SaveData){
    if(!canReadIsland(disk,island)||disk.islandInstance!==this.expectedInstance)this.stale=true;
    return this.stale;
  }
  /** Reset the UI baseline on imports and merges. */
  onLocalChange?:(data:SaveData,reset:boolean)=>void;

  constructor() {
    const rawPrimary = safeGet(SAVE_KEY);
    let parsed = tryParseRaw(rawPrimary);
    if (!parsed && rawPrimary) {
      // Primary key existed but was corrupt/truncated -> attempt automatic recovery from backup
      const rawBackup = safeGet(BACKUP_KEY);
      const backupParsed = tryParseRaw(rawBackup);
      if (backupParsed) {
        parsed = backupParsed;
        this.recoveredFromBackup = true;
      }
    }
    const {data, migrated} = migrateAndSanitizeSave(parsed);
    this.data = data;
    bindRewards(data.rewardPeriod);
    this.expectedInstance=data.islandInstance;
    if(typeof location!=='undefined'&&location.pathname.endsWith('/level.html')){
      levelSlot??={instance:this.expectedInstance};
      if(levelSlot.instance!==this.expectedInstance)this.stale=true;
    }
    if(!canReadIsland(data,island)&&rawPrimary)this.stale=true;
    // Preserve an unmodified local copy before retiring the old free-build switches.
    if(!steamBuild&&!preview&&rawPrimary&&parsed&&!data.island&&typeof window!=='undefined'){
      const key=SAVE_KEY+'.before-islands';
      if(!safeGet(key)&&!safeSet(key,rawPrimary).ok)this.stale=true;
    }
    applyIsland(this.data,island);
    if(!steamBuild&&typeof window!=='undefined'&&!preview){
      const q=safeGet('slimefable.island.quality');
      if(q&&['auto','low','medium','high','ultra'].includes(q))this.data.quality=q as SaveData['quality'];
    }
    if(steamBuild) this.data.quality=(safeGet('slimefable.steam.quality')??'auto') as SaveData['quality'];
    this.knownRevision = this.data.meta?.revision ?? 0;
    if (rawPrimary) this.lastBytes = estimateSaveBytes(rawPrimary);
    if (migrated || this.recoveredFromBackup) this.write();
  }

  // Scene registries retain the LifeData object for the lifetime of the island.
  private mergeDisk(disk:SaveData){
    const next=mergeSaveData(this.data,disk);
    next.life=Object.assign(this.data.life,next.life);
    this.data=next;
    bindRewards(next.rewardPeriod);
    this.onLocalChange?.(next,true);
  }

  /** Syncs newer changes written by another tab/page (e.g. level.html) into memory. */
  syncFromStorage(): boolean {
    const raw = safeGet(SAVE_KEY);
    const parsed = tryParseRaw(raw);
    if (!parsed) return false;
    const {data: disk} = migrateAndSanitizeSave(parsed);
    if(this.protectDisk(disk))return false;
    const diskRev = disk.meta?.revision ?? 0;
    if (diskRev <= this.knownRevision) return false;
    this.mergeDisk(disk);
    this.knownRevision = diskRev;
    if (raw) this.lastBytes = estimateSaveBytes(raw);
    return true;
  }

  write(skipMerge = false): SaveWriteResult {
    // Check if another tab/page advanced the on-disk save before overwriting
    const prevRaw = safeGet(SAVE_KEY);
    let diskRev = 0;
    if (prevRaw) {
      const prevParsed = tryParseRaw(prevRaw);
      if (prevParsed) {
        const {data: disk} = migrateAndSanitizeSave(prevParsed);
        this.protectDisk(disk);
        diskRev = disk.meta?.revision ?? 0;
        if (!this.stale && !skipMerge && diskRev > this.knownRevision) {
          this.mergeDisk(disk);
          this.knownRevision = diskRev;
        }
      }
    }

    if(this.stale){
      const error='存档已更换或备份空间不足，请导出并重新载入。 / Save changed or storage full. Export and reload.';
      this.onWriteError?.(error);
      return {ok:false,bytes:this.lastBytes,quotaWarn:false,error};
    }
    applyIsland(this.data,island);
    const gifts=this.welcomePaid&&!skipMerge?stageWelcome(this.data):undefined;
    this.onLocalChange?.(this.data,skipMerge);
    compactSave(this.data);
    const now = Date.now();
    this.data.rewardPeriod ??= readRewardPeriod(undefined, now);
    advanceRewards(this.data.rewardPeriod, now);
    const nextRev = Math.max(this.knownRevision, diskRev, this.data.meta?.revision ?? 0) + 1;
    this.data.v = 2;
    this.data.meta = {
      createdAt: this.data.meta?.createdAt ?? now,
      updatedAt: now,
      revision: nextRev,
      schema: 2,
    };

    let encoded = '';
    try {
      encoded = JSON.stringify(this.data);
    } catch {
      gifts?.rollback();
      this.lastError = '存档序列化失败';
      this.onLocalChange?.(this.data,true);
      this.onWriteError?.(this.lastError);
      return {ok: false, bytes: this.lastBytes, quotaWarn: false, error: this.lastError};
    }

    const bytes = estimateSaveBytes(encoded);
    const quotaWarn = bytes >= SAVE_WARN_BYTES;

    // Roll previous valid JSON into BACKUP_KEY BEFORE writing SAVE_KEY
    // (ordering also keeps key-ignoring mock localStorage in legacy tests pointing to the latest save)
    if (!steamBuild && prevRaw && prevRaw !== encoded && tryParseRaw(prevRaw) && bytes < SAVE_QUOTA_BYTES * 0.45) {
      safeSet(BACKUP_KEY, prevRaw);
    }

    const res = safeSet(SAVE_KEY, encoded);
    if (!res.ok) {
      gifts?.rollback();
      this.lastError = res.error ?? '写入存档失败';
      this.onLocalChange?.(this.data,true);
      this.onWriteError?.(this.lastError);
      return {ok: false, bytes, quotaWarn: true, error: this.lastError};
    }

    this.expectedInstance=this.data.islandInstance;
    bindRewards(this.data.rewardPeriod);
    this.knownRevision = nextRev;
    this.lastBytes = bytes;
    this.lastError = null;
    if(gifts?.amount)this.welcomePaid?.(gifts.amount,gifts.steps);
    if (quotaWarn) this.onQuotaWarn?.(bytes);
    return {ok: true, bytes, quotaWarn};
  }

  daily(date = advanceRewards(this.data.rewardPeriod!)): HomeDaily {
    const previous = this.data.homeDaily;
    if (previous && validDay(previous.date) && previous.date > date) return previous;
    if (this.data.homeDaily?.date !== date) this.data.homeDaily = {date, gates: [], shards: [], spots: []};
    return this.data.homeDaily;
  }

  collectShard(id: string, date = advanceRewards(this.data.rewardPeriod!)) {
    const daily = this.daily(date);
    if (daily.date !== date) return false;
    if (!daily.spots.some(p => p.id === id) || daily.shards.includes(id)) return false;
    daily.shards.push(id);
    changeShells(this.data.life, SHARD_SHELLS, 'earn', 'shard');
    this.write();
    return true;
  }

  add(list: 'shards' | 'souvenirs' | 'visited' | 'seenHints' | 'completed', id: string) {
    let paid = false;
    if (list === 'completed') {
      const gate = completedGate(id);
      if (gate) {
        const daily = this.daily();
        if (!daily.gates.includes(gate)) {
          daily.gates.push(gate);
          daily.lastWin = id;
          changeShells(this.data.life, GATE_SHELLS, 'earn', 'gate');
          paid = true;
        }
      }
    }
    if (this.data[list].includes(id)) {
      if (list === 'completed' && (!paid || this.write().ok))
        recordOutcome(this.data,id,list,false,paid ? GATE_SHELLS : 0);
      return false;
    }
    this.data[list].push(id);
    const saved = this.write();
    if (saved.ok && (list === 'completed' || list === 'souvenirs'))
      recordOutcome(this.data,id,list,true,paid ? GATE_SHELLS : 0);
    return true;
  }

  exportEnvelope(): SaveExportEnvelope {
    const audio: SaveExportEnvelope['audio'] = {};
    for (const k of AUDIO_PREF_KEYS) {
      const v = safeGet(k);
      if (v !== null) audio[k] = v;
    }
    compactSave(this.data);
    return {
      format: 'slimefable-save',
      schemaVersion: 2,
      exportedAt: Date.now(),
      save: structuredClone(this.data),
      audio,
    };
  }

  importEnvelope(jsonText: string): {ok: boolean; error?: string} {
    if(steamBuild)return {ok:false,error:'Steam 版不支持外部存档。 / External saves are disabled on Steam.'};
    const parsed = parseImportEnvelope(jsonText);
    if (!parsed.ok) return {ok: false, error: parsed.error};
    if(!canReadIsland(parsed.data,island))return {ok:false,error:'请在对应的岛上导入此存档 / Import this save on the matching island.'};
    const previous=this.data, rev=this.knownRevision;
    this.data = parsed.data;
    this.data.islandInstance=crypto.randomUUID();
    const wr = this.write(true);
    if (!wr.ok) {this.data=previous;this.knownRevision=rev;return {ok: false, error: wr.error};}
    if (parsed.audio) {
      for (const [k, v] of Object.entries(parsed.audio)) {
        if (typeof v === 'string') safeSet(k, v);
      }
    }
    return {ok: true};
  }

  archivedIsland():SaveData|null {
    if(preview||steamBuild)return null;
    const parsed=tryParseRaw(safeGet(SAVE_KEY+(creative?'.before-copy':'.before-islands')));
    if(!parsed)return null;
    const {data}=migrateAndSanitizeSave(parsed);
    if(!canReadIsland(data,island))return null;
    applyIsland(data,island);
    return data;
  }

  restoreBackup(): {ok: boolean; error?: string} {
    const rawBackup = safeGet(BACKUP_KEY);
    const parsed = tryParseRaw(rawBackup);
    if (!parsed) return {ok: false, error: '当前没有可用的自动备份'};
    const {data} = migrateAndSanitizeSave(parsed);
    if(!canReadIsland(data,island))return {ok:false,error:'备份属于另一座岛 / Backup belongs to another island.'};
    const previous=this.data;
    this.data = data;
    this.data.islandInstance=crypto.randomUUID();
    this.knownRevision = Math.max(this.knownRevision, this.data.meta?.revision ?? 0);
    const wr = this.write(true);
    if(!wr.ok)this.data=previous;
    return wr.ok ? {ok: true} : {ok: false, error: wr.error};
  }

  reset(): SaveWriteResult {
    const prior=this.data;
    this.data = freshSave();
    this.data.islandInstance=crypto.randomUUID();
    const result=this.write(true);
    if(!result.ok)this.data=prior;
    return result;
  }

  stats(): SaveStats {
    const encoded = safeGet(SAVE_KEY) ?? JSON.stringify(this.data);
    const bytes = estimateSaveBytes(encoded);
    const hasBackup = !!tryParseRaw(safeGet(BACKUP_KEY));
    return {
      version: this.data.v,
      bytes,
      quotaBytes: SAVE_QUOTA_BYTES,
      usageRatio: bytes / SAVE_QUOTA_BYTES,
      quotaWarn: bytes >= SAVE_WARN_BYTES,
      updatedAt: this.data.meta?.updatedAt ?? Date.now(),
      createdAt: this.data.meta?.createdAt ?? Date.now(),
      revision: this.data.meta?.revision ?? 0,
      hasBackup,
      recoveredFromBackup: this.recoveredFromBackup,
      lastError: this.lastError,
    };
  }
}
