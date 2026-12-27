import {beijingDay} from './clock';
import type {LifeData, ShellLedger, ShellSource} from './state';

const tiers = [[0,1],[100,2],[350,3],[900,5],[2200,8],[5000,12]] as const;
const MAX_RECENT = 30;
export const BEACON_SHELLS = 5;
export const BEACON_REWARD_PREFIX = 'shells/beacon/';

export const SHELL_SOURCE_LABELS: Record<ShellSource, string> = {
  gate: '时光门首胜',
  shard: '时光碎片',
  daily: '每日日常',
  request: '港湾委托',
  farm: '田园收获',
  fish: '垂钓渔获',
  artisan: '工坊集市',
  ranch: '牧场伙伴',
  sport: '运动公园',
  voyage: '远海航运',
  people: '历史访客',
  ecology: '生态观察',
  marine: '深海探索',
  museum: '时光博物苑',
  codex: '图鉴里程碑',
  build: '家园建造',
  cottage: '寒露小院',
  shop: '商店采买',
  specialty: '五卷风物采集',
  anchor: '传送锚解锁',
  invasion: '万灵入侵',
  welcome: '凝露岛迎新礼',
  other: '其他',
};

export function ensureLedger(life: LifeData, day = beijingDay()): ShellLedger {
  const cur = life.wallet;
  if (!cur || typeof cur !== 'object') {
    life.wallet = {
      day,
      todayEarned: 0,
      todaySpent: 0,
      todayBySource: {},
      totalSpent: 0,
      totalBySource: {},
      recent: [],
    };
    return life.wallet;
  }
  if (cur.day !== day) {
    cur.day = day;
    cur.todayEarned = 0;
    cur.todaySpent = 0;
    cur.todayRefunded = cur.todayBuilding = cur.todayGranted = 0;
    cur.todayBySource = {};
  }
  cur.todayBySource ??= {};
  cur.totalBySource ??= {};
  if (!Array.isArray(cur.recent)) cur.recent = [];
  if (!Number.isFinite(cur.totalSpent) || cur.totalSpent < 0) cur.totalSpent = 0;
  return cur;
}

export function initializeWallet(life: LifeData) {
  if (life.earnedShells === undefined) {
    life.earnedShells = Math.max(0, Math.floor(Number.isFinite(life.coins) ? life.coins : 0));
    life.capacityFloor = life.home?.ranch?.animals.length ?? 0;
  }
  return life.earnedShells;
}

export function changeShells(
  life: LifeData,
  delta: number,
  kind: 'earn'|'spend'|'refund'|'grant',
  source: ShellSource = 'other',
  now = Date.now(),
) {
  const earned = initializeWallet(life);
  if (!Number.isSafeInteger(delta) || delta + life.coins < 0) return false;
  if ((kind==='earn'||kind==='grant') && delta<0 || kind==='spend' && delta>0) return false;
  life.coins += delta;
  if (kind === 'earn' && delta > 0) life.earnedShells = earned + delta;
  if (delta !== 0) {
    const ledger = ensureLedger(life, beijingDay(now));
    if (kind === 'earn' && delta > 0) {
      ledger.todayEarned += delta;
      ledger.todayBySource[source] = (ledger.todayBySource[source] ?? 0) + delta;
      ledger.totalBySource[source] = (ledger.totalBySource[source] ?? 0) + delta;
    } else if (kind === 'spend' && delta < 0) {
      const cost = -delta;
      ledger.todaySpent += cost;
      ledger.totalSpent += cost;
      if(source==='build'||source==='cottage')ledger.todayBuilding=(ledger.todayBuilding??0)+cost;
    } else if(kind==='refund') {
      ledger.todayRefunded=(ledger.todayRefunded??0)+delta;
    } else if(kind==='grant') {
      ledger.todayGranted=(ledger.todayGranted??0)+delta;
    }
    ledger.recent.unshift({at: now, delta, kind, source});
    if (ledger.recent.length > MAX_RECENT) ledger.recent.length = MAX_RECENT;
  }
  return true;
}

export function unlockBeacon(life: LifeData, lit: string[], id: string) {
  const key = BEACON_REWARD_PREFIX + id;
  if (lit.includes(id) || life.records[key] !== undefined ||
      !changeShells(life, BEACON_SHELLS, 'earn', 'anchor')) return false;
  life.records[key] = BEACON_SHELLS;
  lit.push(id);
  return true;
}

export function capacityProgress(life: LifeData) {
  const earned = initializeWallet(life);
  let total = Math.max(1,life.capacityFloor ?? 0);
  for (const [threshold,count] of tiers) if (earned >= threshold) total = Math.max(total,count);
  const next = tiers.find(([,count]) => count > total);
  const left = next ? next[0] - earned : 0;
  return {total, earned, left, next: next?.[1], hint: next ? '再赚 '+left+' 贝壳可养第 '+next[1]+' 只' : '已解锁全部名额'};
}

export function walletSummary(life: LifeData, day = beijingDay()) {
  const earned = initializeWallet(life);
  const ledger = ensureLedger(life, day);
  const topSources = (Object.entries(ledger.todayBySource) as [ShellSource, number][])
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([source, amount]) => ({source, label: SHELL_SOURCE_LABELS[source] ?? source, amount}));
  return {
    coins: life.coins,
    earned,
    totalSpent: ledger.totalSpent,
    todayEarned: ledger.todayEarned,
    todaySpent: ledger.todaySpent,
    topSources,
    recent: ledger.recent.slice(0, 12).map(r => ({...r, label: SHELL_SOURCE_LABELS[r.source] ?? r.source})),
    capacity: capacityProgress(life),
  };
}
