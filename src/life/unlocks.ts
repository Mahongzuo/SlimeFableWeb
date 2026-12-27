import {L, tx, type Copy} from '../i18n/locale';
import {BUILD_CATALOG, BUILD_ITEMS, HOME_PRESETS} from '../home/build-catalog';
import {ensureHome, type LifeData} from './state';
import {unlockBobber} from './fishing';

/** Home level XP thresholds (Lv.1 -> Lv.10). */
export const HOME_LEVEL_XP = [0, 0, 40, 100, 180, 280, 400, 550, 730, 940, 1200];
export const MAX_HOME_LEVEL = 10;

export const HOME_LEVEL_PERKS: Record<number, Copy> = {
  7: L('解锁「六相灵韵浮标」，全工坊加工速度 +15%', 'Unlock Elemental Bobber & +15% artisan speed'),
  8: L('凝露小院床榻小憩与品茗祝福时长翻倍', 'Homestead rest & tea buff duration doubled'),
  9: L('全工坊加工速度提升至 +25%', 'All artisan machines run +25% faster'),
  10: L('「凝露大管家」港务委托与工坊收益 +20%', 'Harbor Master: +20% request & artisan shell income'),
};

export function levelForXp(xp: number): number {
  let lv = 1;
  for (let i = 2; i <= MAX_HOME_LEVEL; i++) {
    if (xp >= HOME_LEVEL_XP[i]) lv = i;
  }
  return lv;
}

export function nextLevelXp(level: number): number | null {
  return level < MAX_HOME_LEVEL ? HOME_LEVEL_XP[level + 1] : null;
}

export interface XpGainResult {
  leveledUp: boolean;
  newLevel: number;
  newlyUnlocked: string[];
}

export function addHomeXp(life: LifeData, amount: number): XpGainResult {
  const home = ensureHome(life);
  const oldLevel = levelForXp(home.xp);
  home.xp = Math.max(0, home.xp + Math.round(amount));
  const newLevel = levelForXp(home.xp);
  home.level = newLevel;
  const newlyUnlocked: string[] = [];
  if (newLevel > oldLevel) {
    for (const item of BUILD_CATALOG) {
      if (item.unlockLevel > oldLevel && item.unlockLevel <= newLevel) {
        if (!home.unlocks.includes(item.id)) home.unlocks.push(item.id);
        newlyUnlocked.push(item.name);
      }
    }
    for (const p of HOME_PRESETS) {
      if (p.unlockLevel > oldLevel && p.unlockLevel <= newLevel) {
        newlyUnlocked.push(`预设「${p.name}」`);
      }
    }
    for (const lv of [7, 8, 9, 10]) {
      if (lv > oldLevel && lv <= newLevel) {
        if (lv === 7) unlockBobber(life, 'bobber-element');
        newlyUnlocked.push(`Lv.${lv} 特权：${tx(HOME_LEVEL_PERKS[lv])}`);
      }
    }
  }
  return {leveledUp: newLevel > oldLevel, newLevel, newlyUnlocked};
}

export function isBuildItemUnlocked(life: LifeData, itemId: string, home=ensureHome(life)): boolean {
  const def = BUILD_ITEMS[itemId];
  if (!def) return false;
  const lv = Math.max(home.level, levelForXp(home.xp));
  return !!home.creative || lv >= def.unlockLevel || home.unlocks.includes(itemId);
}

export function isPresetUnlocked(life: LifeData, presetId: string): boolean {
  const p = HOME_PRESETS.find(x => x.id === presetId);
  if (!p) return false;
  const home = ensureHome(life);
  const lv = Math.max(home.level, levelForXp(home.xp));
  return !!home.creative || lv >= p.unlockLevel;
}
