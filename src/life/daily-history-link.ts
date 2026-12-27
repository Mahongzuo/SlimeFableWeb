import {L,tx} from '../i18n/locale';
import {days} from '../../content/registry';
import {ITEMS} from './catalog';
import {isMuseumHallRestored} from './museum';
import {addItem, ensureHome, record, type LifeData} from './state';
import {rng} from '../templates/random';

/**
 * Daily History ↔ Home Linkage:
 * Reads today's "History Today" chapters from content/registry.ts to compute:
 * 1) A thematic home gift for the first bottle of the Beijing day.
 * 2) Daily Tide Drift Bottles washed ashore at the Harbor Lighthouse with historical notes & rare gifts.
 */
export type HistoryThemeKind = 'cosmos' | 'heritage' | 'nature' | 'engineering';

export const historyGifts = {
  cosmos: 'seed-starlight', heritage: 'seed-tea', nature: 'bait-glow', engineering: 'art-grain',
} as const;
export interface DailyHistoryBlessing {
  theme: HistoryThemeKind;
  title: string;
  icon: string;
  desc: string;
  featuredYear?: number;
  featuredTitle?: string;
}

export function getDailyHistoryBlessing(mmdd: string): DailyHistoryBlessing {
  const day = days[mmdd];
  const text = day
    ? day.chapters.map(c => `${c.event} ${c.quest} ${c.souvenir}`).join(' ')
    : '';
  const lead = day?.chapters[0];

  if (/航天|卫星|飞船|火星|月球|火箭|太空|星|望远镜|行星|彗星|宇宙/.test(text)) {
    return {
      theme: 'cosmos', icon: '🚀', title: tx(L('星辰探索日祝福', 'Star day')),
      desc: tx(L('今天在海岬灯塔拾取的第一个漂流瓶额外赠送星露荧光花种子 ×1。','Your first bottle at the cape lighthouse today includes one extra starlight seed.')),
      featuredYear: lead?.year, featuredTitle: lead?.event,
    };
  }
  if (/茶|非遗|诗|词|画|博物|故宫|敦煌|曲|剧|书|印|文|琴|瓷/.test(text)) {
    return {
      theme: 'heritage', icon: '🏮', title: tx(L('文脉非遗日祝福', 'Heritage day')),
      desc: tx(L('今天在海岬灯塔拾取的第一个漂流瓶额外赠送嫩茶叶种子 ×1。','Your first bottle at the cape lighthouse today includes one extra tea seed.')),
      featuredYear: lead?.year, featuredTitle: lead?.event,
    };
  }
  if (/海|湖|山|公园|自然|动物|森林|生态|植物|生物|保护|极/.test(text)) {
    return {
      theme: 'nature', icon: '🌿', title: tx(L('山海博物日祝福', 'Nature day')),
      desc: tx(L('今天在海岬灯塔拾取的第一个漂流瓶额外赠送发光饵 ×1。','Your first bottle at the cape lighthouse today includes one extra glow bait.')),
      featuredYear: lead?.year, featuredTitle: lead?.event,
    };
  }
  return {
    theme: 'engineering', icon: '⚙️', title: tx(L('巧匠筑梦日祝福', 'Craft day')),
    desc: tx(L('今天在海岬灯塔拾取的第一个漂流瓶额外赠送混合谷粮 ×1。','Your first bottle at the cape lighthouse today includes one extra mixed grain.')),
    featuredYear: lead?.year, featuredTitle: lead?.event,
  };
}

const DRIFT_REWARDS = [
  'relic-bronze-bell',
  'relic-celadon-shard',
  'relic-compass',
  'relic-scroll',
  'relic-astrolabe',
  'seed-starlight',
  'seed-lotus',
  'bait-chronicle',
  'bait-element',
];

export function maxDailyDriftBottles(life: LifeData): number {
  return isMuseumHallRestored(life, 'astronomy') ? 2 : 1;
}

/** Claims a tide drift bottle at the Harbor Lighthouse / Pier, gifting a historical mini-note & rare item. */
export function claimDriftBottle(
  life: LifeData,
  dayKey: string,
  mmdd: string,
): {ok: boolean; rewardId?: string; note?: string; remaining: number} {
  const max = maxDailyDriftBottles(life);
  const home = ensureHome(life);
  if (home.driftBottles?.day !== dayKey) {
    home.driftBottles = {day: dayKey, claimed: 0, notes: []};
  }
  if (home.driftBottles.claimed >= max) {
    return {ok: false, remaining: 0};
  }
  const idx = home.driftBottles.claimed;
  const r = rng(`drift-${dayKey}-${idx}`);
  const rewardId = DRIFT_REWARDS[Math.floor(r.next() * DRIFT_REWARDS.length)];
  const day = days[mmdd];
  const ch = day?.chapters[idx % Math.max(1, day.chapters.length)];
  const note = ch
    ? `【${ch.year}年 · 潮汐漂流笺】${ch.event} — ${ch.quest.slice(0, 72)}${ch.quest.length > 72 ? '…' : ''}`
    : '【岁月漂流笺】海潮从远方送来了一枚时光信物。';

  if (!idx) {
    const gift = historyGifts[getDailyHistoryBlessing(mmdd).theme];
    addItem(life, gift);
    record(life, gift);
    life.records['history-gift/'+dayKey] = Object.values(historyGifts).indexOf(gift) + 1;
  }
  home.driftBottles.claimed++;
  home.driftBottles.notes.push(note);
  addItem(life, rewardId, 1);
  if (ITEMS[rewardId]?.kind === 'relic') record(life, rewardId, 1);
  return {ok: true, rewardId, note, remaining: max - home.driftBottles.claimed};
}
