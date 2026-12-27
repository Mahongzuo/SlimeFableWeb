import {markTasted} from '../world-atlas/goods/collect';
import {isKeepsake,specialtyById,specialtyEffect,specialtyEffects} from '../../content/atlas-goods';
import {ITEMS, RECIPES} from './catalog';
import {addItem, ensureHome, record, takeItem, type ActiveBuff, type BuffEffect, type LifeData} from './state';
/** Cooking at the 凝露小厨 stove. The stove needs fire: the slime must be in the fire element (2) to light it. */
export const FIRE = 2;
export const BUFF_DURATION_MS = 15 * 60_000;

export interface FoodBuffSpec {
  effect: BuffEffect;
  label: string;
  durationMs?: number;
}

export const FOOD_BUFFS: Record<string, FoodBuffSpec> = {
  'food-tomato-egg':{effect:'move_speed',label:'田园活力'},
  'food-chicken-corn':{effect:'harvest_luck',label:'金穗丰收'},
  'food-garden-soup':{effect:'harvest_luck',label:'暖汤丰收'},
  'food-garden-fry':{effect:'move_speed',label:'小炒活力'},
  'food-corn-roast': {effect: 'move_speed', label: '热腾腾提速'},
  'food-fish-soup': {effect: 'fishing_bar', label: '垂钓稳线'},
  'food-pumpkin-pie': {effect: 'harvest_luck', label: '丰收好运'},
  'food-berry-ice': {effect: 'glide_lift', label: '清风滑翔'},
  'food-radish-salad': {effect: 'move_speed', label: '轻盈步履'},
  'food-carrot-soup': {effect: 'move_speed', label: '胡萝卜疾走'},
  'food-chili-hotpot': {effect: 'artisan_speed', label: '红火加工 +25%'},
  'food-mint-tea-cake': {effect: 'glide_lift', label: '薄荷御风'},
  'food-lotus-porridge': {effect: 'fishing_bar', label: '青莲定心垂钓'},
  'food-fisherman-feast': {effect: 'fishing_bar', label: '渔夫大师 +25%'},
  'food-truffle-pasta': {effect: 'rare_encounter', label: '松露寻兽香'},
  'food-honey-toast': {effect: 'harvest_luck', label: '蜜糖丰收'},
  'food-blueberry-tart': {effect: 'artisan_speed', label: '巧匠灵思 +25%'},
  'food-mocha-cake': {effect: 'artisan_speed', label: '摩卡疾速工坊'},
  'food-cabbage-roll': {effect: 'fishing_bar', label: '港湾稳竿'},
  'food-baked-potato': {effect: 'harvest_luck', label: '田园饱满'},
  'food-watermelon-sorbet': {effect: 'glide_lift', label: '盛夏乘风'},
  'food-steamed-mandarin': {effect: 'rare_encounter', label: '桃花引灵兽'},
  'food-crab-roe-rice': {effect: 'harvest_luck', label: '秋收满仓'},
  'food-lavender-macaron': {effect: 'glide_lift', label: '花风滑翔'},
  'food-rose-jam-bun': {effect: 'rare_encounter', label: '玫瑰沁香'},
  'food-starlight-pudding': {effect: 'rare_encounter', label: '星露奇遇祝福'},
  'food-caviar-canape': {effect: 'fishing_bar', label: '沧溟垂钓祝福'},
  'food-autumn-mooncake': {effect: 'harvest_luck', label: '桂月丰年'},
  'food-matsutake-soup': {effect: 'rare_encounter', label: '林间松茸奇遇'},
  'food-lotus-tea': {effect: 'fishing_bar', label: '镜湖莲心垂钓'},
  'food-apple-pie': {effect: 'harvest_luck', label: '果园苹果丰收'},
  'food-pear-stew': {effect: 'move_speed', label: '雪梨润肺疾走'},
  'food-peach-oolong': {effect: 'glide_lift', label: '蜜桃清风滑翔'},
  'food-world-bento': {effect: 'combat_boost', label: '环游元气 +15%', durationMs: 20 * 60_000},
};

export const canCook = (life: LifeData, id: string) => { const r = RECIPES.find(x => x.id === id); return !!r && Object.entries(r.needs).every(([k, n]) => (life.bag[k] ?? 0) >= n); };
/** Cookable dishes, most valuable first. */
export const cookable = (life: LifeData) => RECIPES.filter(r => canCook(life, r.id)).sort((a, b) => ITEMS[b.id].price - ITEMS[a.id].price);
/** The dish you are closest to cooking (fewest missing ingredients), for hints. */
export function nearest(life: LifeData) {
  let best = RECIPES[0], miss = Infinity;
  for (const r of RECIPES) { const m = Object.entries(r.needs).reduce((s, [k, n]) => s + Math.max(0, n - (life.bag[k] ?? 0)), 0); if (m < miss) { miss = m; best = r; } }
  return {recipe: best, missing: miss};
}
export function cook(life: LifeData, id: string, element: number): {ok: boolean; reason?: 'fire' | 'ingredients'; first?: boolean} {
  if (element !== FIRE) return {ok: false, reason: 'fire'};
  const r = RECIPES.find(x => x.id === id); if (!r || !canCook(life, id)) return {ok: false, reason: 'ingredients'};
  for (const [k, n] of Object.entries(r.needs)) takeItem(life, k, n);
  addItem(life, id); return {ok: true, first: record(life, id)};
}

/** Consumes 1 cooked dish from bag to grant a 15-minute lifestyle buff. */
export function eatFood(life: LifeData, foodId: string, now = Date.now()): {ok: boolean; buff?: ActiveBuff} {
  if(isKeepsake(foodId))return {ok:false};
  const def = ITEMS[foodId];
  const local=specialtyById.get(foodId);
  const effect=local && specialtyEffect(local);
  const spec:FoodBuffSpec|undefined=effect?{effect,label:specialtyEffects[effect][0]}:FOOD_BUFFS[foodId];
  if (!def || (def.kind !== 'food' && !local) || !spec) return {ok: false};
  const fine=life.meadow?.fine, count=fine?.[foodId]??0;
  if (!takeItem(life, foodId, 1)) return {ok: false};
  if(local)markTasted(life,foodId);
  const home = ensureHome(life);
  const list = (home.activeBuffs ?? []).filter(b => b.until > now && b.effect !== spec.effect);
  const premium=count>0;
  if(premium)fine![foodId]=count-1;
  const buff: ActiveBuff = {
    id: `${spec.effect}-${now}`,
    foodId,
    effect: spec.effect,
    label: `${def.icon} ${spec.label}`,
    until: now + (premium ? 1200000 : spec.durationMs ?? BUFF_DURATION_MS),
  };
  list.push(buff);
  if (foodId === 'food-world-bento') {
    const filtered = list.filter(b => b.effect !== 'move_speed');
    filtered.push({
      id: `move_speed-${now}`,
      foodId,
      effect: 'move_speed',
      label: '🍱 旅途轻盈 +12%',
      until: buff.until,
    });
    home.activeBuffs = filtered;
  } else {
    home.activeBuffs = list;
  }
  return {ok: true, buff};
}

export function countPlanetMinerals(life: LifeData): number {
  let n = 0;
  for (const [id, count] of Object.entries(life.bag)) {
    if (count > 0 && ITEMS[id]?.kind === 'space') n += count;
  }
  return n;
}

export function countSpecialtyFoods(life: LifeData): number {
  let n = 0;
  for (const [id, count] of Object.entries(life.bag)) {
    if (count > 0 && ITEMS[id]?.kind === 'specialty' && !isKeepsake(id)) n += count;
  }
  return n;
}

/** Crafts a Star Candy from any planet mineral in the player's bag (casual cross-island link). */
export function craftStarCandy(life: LifeData, mineralId?: string): {ok: boolean; usedId?: string} {
  const chosen = mineralId && ITEMS[mineralId]?.kind === 'space' && (life.bag[mineralId] ?? 0) > 0
    ? mineralId
    : Object.keys(life.bag).find(id => (life.bag[id] ?? 0) > 0 && ITEMS[id]?.kind === 'space');
  if (!chosen || !takeItem(life, chosen, 1)) return {ok: false};
  addItem(life, 'treat-star-candy', 1);
  record(life, 'treat-star-candy');
  return {ok: true, usedId: chosen};
}

/** Crafts a World Bento from any non-keepsake atlas specialty food in the player's bag. */
export function craftWorldBento(life: LifeData, specialtyId?: string): {ok: boolean; usedId?: string} {
  const chosen = specialtyId && ITEMS[specialtyId]?.kind === 'specialty' && !isKeepsake(specialtyId) && (life.bag[specialtyId] ?? 0) > 0
    ? specialtyId
    : Object.keys(life.bag).find(id => (life.bag[id] ?? 0) > 0 && ITEMS[id]?.kind === 'specialty' && !isKeepsake(id));
  if (!chosen || !takeItem(life, chosen, 1)) return {ok: false};
  markTasted(life, chosen);
  addItem(life, 'food-world-bento', 1);
  record(life, 'food-world-bento');
  return {ok: true, usedId: chosen};
}

export function getActiveBuffs(life: LifeData, now = Date.now()): ActiveBuff[] {
  const home = ensureHome(life);
  const active = (home.activeBuffs ?? []).filter(b => b.until > now);
  if (active.length !== (home.activeBuffs?.length ?? 0)) home.activeBuffs = active;
  return active;
}

export function hasBuff(life: LifeData, effect: BuffEffect, now = Date.now()): boolean {
  return getActiveBuffs(life, now).some(b => b.effect === effect);
}

/** Grants or refreshes a timed lifestyle buff from non-food island activities (hot spring, treats, rest, projects). */
export function grantBuff(
  life: LifeData,
  effect: BuffEffect,
  label: string,
  durationMs: number,
  sourceId = 'island-buff',
  now = Date.now(),
): ActiveBuff {
  const home = ensureHome(life);
  const list = (home.activeBuffs ?? []).filter(b => b.until > now && b.effect !== effect);
  const buff: ActiveBuff = {id: `${effect}-${now}`, foodId: sourceId, effect, label, until: now + durationMs};
  list.push(buff);
  home.activeBuffs = list;
  return buff;
}
