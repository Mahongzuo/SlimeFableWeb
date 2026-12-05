import {beijingDay} from '../life/clock';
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
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): {ok: boolean; error?: string} {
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
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/** localStorage can be missing, full or blocked; the game must run either way. */
export class Save {
  data: SaveData;
  recoveredFromBackup = false;
  lastError: string | null = null;
  lastBytes = 0;
  onQuotaWarn?: (bytes: number) => void;
  onWriteError?: (error: string) => void;
  private knownRevision = 0;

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
    this.knownRevision = this.data.meta?.revision ?? 0;
    if (rawPrimary) this.lastBytes = estimateSaveBytes(rawPrimary);
    if (migrated || this.recoveredFromBackup) this.write();
  }

  // Scene registries retain the LifeData object for the lifetime of the island.
  private mergeDisk(disk:SaveData){
    const next=mergeSaveData(this.data,disk);
    next.life=Object.assign(this.data.life,next.life);
    this.data=next;
  }

  /** Syncs newer changes written by another tab/page (e.g. level.html) into memory. */
  syncFromStorage(): boolean {
    const raw = safeGet(SAVE_KEY);
    const parsed = tryParseRaw(raw);
    if (!parsed) return false;
    const {data: disk} = migrateAndSanitizeSave(parsed);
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
        diskRev = disk.meta?.revision ?? 0;
        if (!skipMerge && diskRev > this.knownRevision) {
          this.mergeDisk(disk);
          this.knownRevision = diskRev;
        }
      }
    }

    compactSave(this.data);
    const now = Date.now();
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
      this.lastError = '存档序列化失败';
      this.onWriteError?.(this.lastError);
      return {ok: false, bytes: this.lastBytes, quotaWarn: false, error: this.lastError};
    }

    const bytes = estimateSaveBytes(encoded);
    const quotaWarn = bytes >= SAVE_WARN_BYTES;

    // Roll previous valid JSON into BACKUP_KEY BEFORE writing SAVE_KEY
    // (ordering also keeps key-ignoring mock localStorage in legacy tests pointing to the latest save)
    if (prevRaw && prevRaw !== encoded && tryParseRaw(prevRaw) && bytes < SAVE_QUOTA_BYTES * 0.45) {
      safeSet(BACKUP_KEY, prevRaw);
    }

    const res = safeSet(SAVE_KEY, encoded);
    if (!res.ok) {
      // If quota exceeded because backup took half the quota, drop backup and retry once
      try { localStorage.removeItem(BACKUP_KEY); } catch {}
      const retry = safeSet(SAVE_KEY, encoded);
      if (!retry.ok) {
        this.lastError = retry.error ?? '写入存档失败';
        this.onWriteError?.(this.lastError);
        return {ok: false, bytes, quotaWarn: true, error: this.lastError};
      }
    }

    this.knownRevision = nextRev;
    this.lastBytes = bytes;
    this.lastError = null;
    if (quotaWarn) this.onQuotaWarn?.(bytes);
    return {ok: true, bytes, quotaWarn};
  }

  daily(date = beijingDay()): HomeDaily {
    if (this.data.homeDaily?.date !== date) this.data.homeDaily = {date, gates: [], shards: [], spots: []};
    return this.data.homeDaily;
  }

  collectShard(id: string, date = beijingDay()) {
    const daily = this.daily(date);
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
      if (paid) this.write();
      return false;
    }
    this.data[list].push(id);
    this.write();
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
    const parsed = parseImportEnvelope(jsonText);
    if (!parsed.ok) return {ok: false, error: parsed.error};
    // Snapshot current save to backup before replacing
    const currentRaw = safeGet(SAVE_KEY);
    if (currentRaw && tryParseRaw(currentRaw)) safeSet(BACKUP_KEY, currentRaw);
    this.data = parsed.data;
    this.knownRevision = this.data.meta?.revision ?? 0;
    const wr = this.write(true);
    if (!wr.ok) return {ok: false, error: wr.error};
    if (parsed.audio) {
      for (const [k, v] of Object.entries(parsed.audio)) {
        if (typeof v === 'string') safeSet(k, v);
      }
    }
    return {ok: true};
  }

  restoreBackup(): {ok: boolean; error?: string} {
    const rawBackup = safeGet(BACKUP_KEY);
    const parsed = tryParseRaw(rawBackup);
    if (!parsed) return {ok: false, error: '当前没有可用的自动备份'};
    const {data} = migrateAndSanitizeSave(parsed);
    this.data = data;
    this.knownRevision = Math.max(this.knownRevision, this.data.meta?.revision ?? 0);
    const wr = this.write(true);
    return wr.ok ? {ok: true} : {ok: false, error: wr.error};
  }

  reset(): SaveWriteResult {
    const currentRaw = safeGet(SAVE_KEY);
    if (currentRaw && tryParseRaw(currentRaw)) safeSet(BACKUP_KEY, currentRaw);
    this.data = freshSave();
    this.knownRevision = 0;
    return this.write(true);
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
