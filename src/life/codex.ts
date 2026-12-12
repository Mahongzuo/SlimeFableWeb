import {specialties} from '../../content/atlas-goods';
import {days} from '../../content/registry';
import {people} from '../../content/people';
import {atlasProfiles} from '../../content/people/atlas';
import {workers} from '../../content/workshops';
import type {SaveData} from '../game/save-codec';
import {ecologyCatalog, ecologySeen} from '../home/ecology/catalog';
import {MARINE_SPECIES} from '../home/ocean-life';
import {ITEMS} from './catalog';
import {FISH_TABLE} from './fishing';
import {RANCH_SPECIES} from './ranch';
import {changeShells} from './shell-wallet';
import {ensureHome} from './state';
import {addHomeXp} from './unlocks';

import {minerals,animals} from '../star/species';
import {species as wildSpecies} from '../invasion/book';
import {l as wildLabel} from '../invasion/species';
export type CodexCategoryId = 'wild'|'space'|'aliens'
  | 'specialty'
  | 'souvenirs'
  | 'people'
  | 'ecology'
  | 'fish'
  | 'marine'
  | 'crop'
  | 'food'
  | 'artisan'
  | 'ranch'
  | 'relic';

export interface CodexCategorySummary {
  id: CodexCategoryId;
  name: string;
  icon: string;
  found: number;
  total: number;
  percent: number;
}

export interface CodexMilestoneDef {
  id: string;
  category: CodexCategoryId | 'all';
  target: number;
  label: string;
  coins: number;
  xp: number;
}

export const CODEX_MILESTONES: readonly CodexMilestoneDef[] = [
  // Total collection milestones
  {id: 'all-25', category: 'all', target: 25, label: '全图鉴收录 25 项', coins: 25, xp: 30},
  {id: 'all-80', category: 'all', target: 80, label: '全图鉴收录 80 项', coins: 55, xp: 55},
  {id: 'all-200', category: 'all', target: 200, label: '全图鉴收录 200 项', coins: 110, xp: 90},
  {id: 'all-500', category: 'all', target: 500, label: '全图鉴收录 500 项', coins: 220, xp: 150},
  {id: 'all-1000', category: 'all', target: 1000, label: '全图鉴收录 1000 项', coins: 400, xp: 240},
  // Per-category highlights
  {id: 'marine-3', category: 'marine', target: 3, label: '深海初探 · 发现 3 种深海生物', coins: 20, xp: 25},
  {id: 'marine-9', category: 'marine', target: 9, label: '深海博物 · 集齐全部 9 种深海生物', coins: 65, xp: 60},
  {id: 'food-5', category: 'food', target: 5, label: '港湾小厨 · 烹饪 5 道料理', coins: 25, xp: 25},
  {id: 'food-15', category: 'food', target: 15, label: '江南名厨 · 烹饪 15 道料理', coins: 60, xp: 55},
  {id: 'fish-10', category: 'fish', target: 10, label: '垂钓入门 · 收集 10 种鱼谱', coins: 25, xp: 25},
  {id: 'fish-30', category: 'fish', target: 30, label: '沧溟钓客 · 收集 30 种鱼谱', coins: 70, xp: 65},
  {id: 'ecology-15', category: 'ecology', target: 15, label: '群岛行者 · 观察 15 种生态动物', coins: 35, xp: 35},
  {id: 'ecology-60', category: 'ecology', target: 60, label: '山海博物家 · 观察 60 种生态动物', coins: 95, xp: 80},
  {id: 'people-10', category: 'people', target: 10, label: '访古寻贤 · 结识 10 位历史人物', coins: 35, xp: 35},
  {id: 'people-50', category: 'people', target: 50, label: '群星交游 · 结识 50 位历史人物', coins: 90, xp: 80},
  {id: 'crop-12', category: 'crop', target: 12, label: '四季丰收 · 收获 12 种作物与果品', coins: 30, xp: 30},
  {id: 'artisan-8', category: 'artisan', target: 8, label: '百工巧匠 · 制作 8 种手工制品', coins: 40, xp: 40},
  {id: 'ranch-6', category: 'ranch', target: 6, label: '生灵之友 · 结识 6 种牧场与野外动物', coins: 35, xp: 35},
  {id: 'relic-3', category: 'relic', target: 3, label: '古港拾遗 · 收集 3 件历史遗物', coins: 45, xp: 45},
  {id: 'souvenirs-10', category: 'souvenirs', target: 10, label: '岁月拾光 · 收藏 10 件历史纪念品', coins: 45, xp: 45},
];

const pct = (found: number, total: number) => (total <= 0 ? 0 : Math.min(100, Math.round((found / total) * 100)));

export function codexOverview(save: SaveData) {
  const life = save.life;
  const home = ensureHome(life);

  const webChapters = Object.values(days).flatMap(d => d.chapters).filter(c => c.status === 'web');
  const souvenirFound = save.souvenirs.length;
  const souvenirTotal = Math.max(webChapters.length, souvenirFound);

  const peopleFound = Object.keys(life.people?.known ?? {}).length;
  const peopleTotal = people.length + atlasProfiles.filter(p=>!p.old).length + workers.length;

  const ecologyFound = ecologyCatalog.filter(s => ecologySeen(life, s)).length;
  const ecologyTotal = ecologyCatalog.length;

  const fishItems = Object.values(ITEMS).filter(i => i.kind === 'fish' && FISH_TABLE.some(r => r.fish === i.id));
  const residentFish = Object.values(ITEMS).filter(i => i.kind === 'fish' && !FISH_TABLE.some(r => r.fish === i.id));
  const fishAll = [...fishItems, ...residentFish];
  const fishFound = fishAll.filter(i => !!life.dex[i.id]).length;

  const marineFound = MARINE_SPECIES.filter(s => !!life.dex[`marine-${s.id}`]).length;
  const marineTotal = MARINE_SPECIES.length;

  const cropItems = Object.values(ITEMS).filter(i => i.kind === 'crop');
  const cropFound = cropItems.filter(i => !!life.dex[i.id]).length;

  const foodItems = Object.values(ITEMS).filter(i => i.kind === 'food');
  const foodFound = foodItems.filter(i => !!life.dex[i.id]).length;
  const specialtyFound = specialties.filter(p=>life.dex[p.id]).length;

  const artisanItems = Object.values(ITEMS).filter(i => i.kind === 'artisan');
  const artisanFound = artisanItems.filter(i => !!life.dex[i.id]).length;

  const ranchFound = new Set([
    ...(home.ranch?.discovered ?? []),
    ...(home.ranch?.animals.map(a => a.speciesId) ?? []),
  ]).size;
  const ranchTotal = RANCH_SPECIES.length;

  const relicItems = Object.values(ITEMS).filter(i => i.kind === 'relic');
  const relicFound = relicItems.filter(i => !!life.dex[i.id]).length;

  const wildFound=wildSpecies.filter(id=>life.invasion?.pages[id]).length;
  const categories: CodexCategorySummary[] = [
    ...(wildFound?[{id:'wild' as const,name:wildLabel('万灵图鉴','Bestiary'),icon:'✧',found:wildFound,total:wildSpecies.length,percent:pct(wildFound,wildSpecies.length)}]:[]),
    ...([['space','星球采集物',minerals],['aliens','星球生物',animals]] as const).map(([id,name,list])=>{const found=list.filter(e=>life.dex[e.id]).length;return {id,name,icon:'✦',found,total:list.length,percent:pct(found,list.length)}}),
    {id:'specialty',name:'五卷风物',icon:'🍽',found:specialtyFound,total:specialties.length,percent:pct(specialtyFound,specialties.length)},
    {id: 'souvenirs', name: '史书纪念品', icon: '📜', found: souvenirFound, total: souvenirTotal, percent: pct(souvenirFound, souvenirTotal)},
    {id: 'people', name: '历史人物', icon: '🧭', found: peopleFound, total: peopleTotal, percent: pct(peopleFound, peopleTotal)},
    {id: 'ecology', name: '群岛生态', icon: '🌿', found: ecologyFound, total: ecologyTotal, percent: pct(ecologyFound, ecologyTotal)},
    {id: 'fish', name: '凝露鱼谱', icon: '🎣', found: fishFound, total: fishAll.length, percent: pct(fishFound, fishAll.length)},
    {id: 'marine', name: '深海潜游', icon: '🌊', found: marineFound, total: marineTotal, percent: pct(marineFound, marineTotal)},
    {id: 'crop', name: '作物果品', icon: '🌾', found: cropFound, total: cropItems.length, percent: pct(cropFound, cropItems.length)},
    {id: 'food', name: '凝露食谱', icon: '🍳', found: foodFound, total: foodItems.length, percent: pct(foodFound, foodItems.length)},
    {id: 'artisan', name: '工坊制品', icon: '⚙️', found: artisanFound, total: artisanItems.length, percent: pct(artisanFound, artisanItems.length)},
    {id: 'ranch', name: '牧场生灵', icon: '🦌', found: ranchFound, total: ranchTotal, percent: pct(ranchFound, ranchTotal)},
    {id: 'relic', name: '历史遗物', icon: '🏺', found: relicFound, total: relicItems.length, percent: pct(relicFound, relicItems.length)},
  ];

  const totalFound = categories.reduce((s, c) => s + c.found, 0);
  const totalItems = categories.reduce((s, c) => s + c.total, 0);
  const byCat = Object.fromEntries(categories.map(c => [c.id, c.found])) as Record<CodexCategoryId, number>;
  const claimed = new Set(save.codexClaims ?? []);

  const milestones = CODEX_MILESTONES.map(m => {
    const current = m.category === 'all' ? totalFound : byCat[m.category];
    const done = claimed.has(m.id);
    const ready = !done && current >= m.target;
    return {...m, current, done, ready};
  });

  return {
    totalFound,
    totalItems,
    totalPercent: pct(totalFound, totalItems),
    categories,
    milestones,
    claimableCount: milestones.filter(m => m.ready).length,
  };
}

export function claimCodexMilestone(
  save: SaveData,
  milestoneId: string,
): {ok: boolean; label?: string; coins: number; xp: number; reason?: string} {
  const overview = codexOverview(save);
  const m = overview.milestones.find(x => x.id === milestoneId);
  if (!m) return {ok: false, coins: 0, xp: 0, reason: '未知里程碑'};
  if (m.done) return {ok: false, coins: 0, xp: 0, reason: '该里程碑已领取'};
  if (!m.ready) return {ok: false, coins: 0, xp: 0, reason: `进度不足（${m.current}/${m.target}）`};

  save.codexClaims ??= [];
  save.codexClaims.push(m.id);
  changeShells(save.life, m.coins, 'earn', 'codex');
  addHomeXp(save.life, m.xp);
  return {ok: true, label: m.label, coins: m.coins, xp: m.xp};
}
