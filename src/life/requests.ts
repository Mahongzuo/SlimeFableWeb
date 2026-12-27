import {changeShells} from './shell-wallet';
import {ITEMS, RECIPES, RESIDENT_FISH} from './catalog';
import {isMuseumHallRestored} from './museum';
import {rng} from '../templates/random';
import {takeItem, type LifeData, type RequestState} from './state';
import {addHomeXp} from './unlocks';
/**
 * The 委托板: three requests a day from the harbour folk, the same for everyone on the same date.
 * Rewards pay half again over the shop price, plus a tip, so delivering beats selling.
 */
const POOL = [
  ...Object.values(ITEMS)
    .filter(i => i.kind === 'crop' || i.kind === 'artisan' || i.kind === 'animal_product' || (i.kind === 'fish' && !RESIDENT_FISH.has(i.id)))
    .map(i => i.id),
  ...RECIPES.map(r => r.id),
];
const RARE = new Set(['fish-golden-trout', 'fish-rainbow-trout', 'fish-history', 'fish-eel']);
const WHO = ['码头的阿海叔', '渔社的林阿姨', '候船室的小卖部', '凝露小学的孩子们', '灯塔看守老周', '汤圆岛来的游客', '茶水摊的阿婆', '渡轮船长'];
export function dailyRequests(day: string): RequestState[] {
  const r = rng('requests-' + day), picked: RequestState[] = [], used = new Set<string>();
  while (picked.length < 3) {
    const item = r.pick(POOL.filter(id => !RARE.has(id))); if (used.has(item)) continue; used.add(item);
    const count = ITEMS[item].kind === 'food' ? 1 : r.int(1, ITEMS[item].kind === 'fish' ? 2 : 4);
    picked.push({id: `${day}-${picked.length}`, item, count, reward: Math.round(ITEMS[item].price * count * 1.5) + 5, done: false});
  }
  return picked;
}
export const requester = (req: RequestState) => WHO[Math.abs([...req.id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)) % WHO.length];
/** Today's list, regenerated when the date changes (finished ones stay finished for the day). */
export function today(life: LifeData, day: string) {
  if (life.requests && life.requests.day > day) return life.requests.list;
  if (life.requests?.day !== day) life.requests = {day, list: dailyRequests(day)};
  return life.requests.list;
}
// A request is a unique receipt for one Beijing day. Apply only the missing
// deduction and reward when merging independent tabs of the same save.
export function mergeRequests(life:LifeData,other:LifeData,bagReplaced=false){
  const source=other.requests;
  if(!source||!/^\d{4}-\d{2}-\d{2}$/.test(source.day)||!Array.isArray(source.list))return;
  if(life.requests&&life.requests.day>source.day)return;
  for(const req of today(life,source.day)){
    const remote=source.list.find(r=>r?.id===req.id);
    if(!remote?.done||req.done)continue;
    if(!bagReplaced){
      const left=(life.bag[req.item]??0)-req.count;
      if(left>0)life.bag[req.item]=left;else delete life.bag[req.item];
    }
    req.done=true;
    changeShells(life,req.reward,'earn','request');
  }
}
export function deliver(life: LifeData, day: string, id: string, bonusGiftId?: string): {ok: boolean; reward?: number; giftBonus?: number} {
  const req = today(life, day).find(q => q.id === id); if (!req || req.done || (life.bag[req.item] ?? 0) < req.count) return {ok: false};
  takeItem(life, req.item, req.count);
  req.done = true;
  const historyMul = isMuseumHallRestored(life, 'history') ? 1.25 : 1;
  const fairMul = (life.records['project-fair-blessing'] ?? 0) > Date.now() ? 1.3 : 1;
  const lvMul = (life.home?.level ?? 1) >= 10 ? 1.2 : 1;
  let reward = Math.round(req.reward * historyMul * fairMul * lvMul);
  let giftBonus = 0;
  if (bonusGiftId) {
    const gift = ITEMS[bonusGiftId];
    if (gift && (gift.kind === 'space' || gift.kind === 'specialty') && takeItem(life, bonusGiftId, 1)) {
      giftBonus = 15;
      reward += giftBonus;
      addHomeXp(life, 15);
    }
  }
  changeShells(life, reward, 'earn', 'request');
  return {ok: true, reward, giftBonus};
}
