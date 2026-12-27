import { ITEMS, RECIPES } from '../life/catalog';
import { addItem, record, takeItem, type LifeData } from '../life/state';
import { changeShells } from '../life/shell-wallet';
import { recordRoutineAction } from '../life/daily-routine';
export const minute = 60000,
  adult = 15 * minute,
  cycle = 8 * minute;
export interface Bird {
  id: number;
  name: string;
  age: number;
  eggs: number;
  bond: number;
  locked?: boolean;
  petAt?: number;
}
export interface Coop {
  at: number;
  feed: number;
  water: number;
  birds: Bird[];
  nest?: { parents: number[]; left: number };
}
export interface CookingSession {
  start: number;
  food: string;
  n: number;
  fine?: boolean;
  tried?: boolean;
  fry: boolean;
}
export interface Meadow {
  revision?: number;
  seq: number;
  gift?: boolean;
  pens: Record<string, Coop>;
  jobs: Record<string, CookingSession>;
  fine: Record<string, number>;
}
export function data(l: LifeData): Meadow {
  return (l.meadow ??= { seq: 0, pens: {}, jobs: {}, fine: {} });
}
export function busy(l: LifeData, key: string) {
  const m = l.meadow;
  return !!(m?.jobs[key] || m?.pens[key]?.birds.length);
}
export function safeLayout(l: LifeData, next: { id: string; itemId: string }[]) {
  return (l.home?.placed ?? []).every(
    (p) => !busy(l, 'home/' + p.id) || next.some((n) => n.id === p.id && n.itemId === p.itemId),
  );
}
export function pen(l: LifeData, key: string, t: number) {
  const c = (data(l).pens[key] ??= { at: t, feed: 0, water: 0, birds: [] });
  // Supplies are measured in bird-milliseconds. Settle before changing the flock.
  const count = c.birds.length,
    dt = count ? Math.max(0, Math.min(t - c.at, c.feed / count, c.water / count)) : 0;
  c.at = Math.max(t, c.at);
  c.feed = Math.max(0, c.feed - dt * count);
  c.water = Math.max(0, c.water - dt * count);
  for (const b of c.birds) {
    const old = b.age;
    b.age += dt;
    b.eggs = Math.min(
      6,
      b.eggs + Math.max(0, Math.floor((b.age - adult) / cycle)) - Math.max(0, Math.floor((old - adult) / cycle)),
    );
  }
  if (c.nest) c.nest.left = Math.max(0, c.nest.left - dt);
  return c;
}
function chick(l: LifeData, c: Coop) {
  const id = ++data(l).seq;
  c.birds.push({
    id,
    name: ['小米', '蛋黄', '栗子', '麦芽', '团团', '桃酥'][(id - 1) % 6] + ' ' + id,
    age: 0,
    bond: 0,
    eggs: 0,
  });
}
export function tend(l: LifeData, key: string, t: number, action: string, id = 0) {
  const c = pen(l, key, t),
    m = data(l),
    b = c.birds.find((x) => x.id === id),
    cap = Math.max(1, c.birds.length) * 720 * minute;
  m.revision = (m.revision ?? 0) + 1;
  if (action === 'gift' && !m.gift && !l.records['meadow-gift'] && c.birds.length + Number(!!c.nest) <= 4) {
    m.gift = true;
    l.records['meadow-gift'] = 1;
    chick(l, c);
    chick(l, c);
    for (const k of ['seed-corn', 'seed-cabbage', 'seed-tomato', 'art-grain']) addItem(l, k, 3);
    c.feed += 60 * minute;
    c.water += 60 * minute;
    return '两只幼鸡已入住，种子和谷粮已放入背包';
  }
  if (
    action === 'buy' &&
    c.birds.length + Number(!!c.nest) < 6 &&
    l.coins >= 20 &&
    changeShells(l, -20, 'spend', 'shop')
  ) {
    chick(l, c);
    return '幼鸡入住';
  }
  if (action === 'water') {
    c.water = cap;
    return '清水已添满';
  }
  if (action === 'mill' && (takeItem(l, 'crop-corn') || takeItem(l, 'crop-wheat'))) {
    addItem(l, 'art-grain', 2);
    return '磨得两份谷粮';
  }
  if (action === 'feed' && c.feed < cap) {
    let n = 0;
    while (c.feed < cap && takeItem(l, 'art-grain')) {
      c.feed = Math.min(cap, c.feed + 60 * minute);
      n++;
    }
    if (n) return '已添加谷粮 ×' + n;
  }
  if (action === 'collect') {
    let n = 0;
    for (const a of c.birds) {
      n += a.eggs;
      a.eggs = 0;
    }
    if (n) {
      addItem(l, 'prod-egg', n);
      record(l, 'prod-egg', n);
      addItem(l, 'prod-feather', n);
      record(l, 'prod-feather', n);
      return '收获鲜蛋和羽毛各 ' + n + ' 份';
    }
  }
  if (action === 'breed' && !c.nest && c.birds.length < 6 && c.feed > 0 && c.water > 0) {
    const pair = c.birds.filter((a) => a.age >= adult && a.bond > 0).slice(0, 2);
    if (pair.length === 2) {
      c.nest = { parents: pair.map((a) => a.id), left: adult };
      return '种蛋开始孵化，已预留床位';
    }
  }
  if (action === 'hatch' && c.nest?.left === 0 && c.birds.length < 6) {
    delete c.nest;
    chick(l, c);
    return '新生命破壳了';
  }
  if (b) {
    if (action === 'pet' && t - (b.petAt ?? -minute) >= minute) {
      b.petAt = t;
      b.bond = Math.min(5, b.bond + 1);
      return b.name + ' 亲近了你';
    }
    if (action === 'lock') {
      b.locked = !b.locked;
      return b.locked ? '已保护' : '已解除保护';
    }
    if (action === 'ship' && b.age >= adult && !b.locked && !c.nest?.parents.includes(id)) {
      c.birds = c.birds.filter((a) => a !== b);
      addItem(l, 'prod-chicken', 2);
      record(l, 'prod-chicken', 2);
      if (b.eggs) {
        addItem(l, 'prod-egg', b.eggs);
        record(l, 'prod-egg', b.eggs);
        addItem(l, 'prod-feather', b.eggs);
        record(l, 'prod-feather', b.eggs);
      }
      return '已出栏，获得鸡肉 ×2，余蛋已收取';
    }
  }
  return '条件不足，请查看饲料、余额、成长、亲密度或空位';
}
export function edible(k: string) {
  return (
    (['crop', 'fish'].includes(ITEMS[k]?.kind) &&
      !['crop-wisteria', 'crop-nightbloom', 'crop-rose'].includes(k)) ||
    [
      'prod-egg',
      'prod-milk',
      'prod-chicken',
      'prod-truffle',
      'prod-roe',
      'art-flour',
      'art-cheese',
      'art-polished-rice',
    ].includes(k) ||
    RECIPES.some((r) => k in r.needs)
  );
}
export function combine(keys: string[], fry: boolean) {
  if (!keys.length || keys.length > 5 || !keys.every(edible)) return;
  const needs: Record<string, number> = {};
  for (const k of keys) needs[k] = (needs[k] ?? 0) + 1;
  const match = RECIPES.find(
    (r) =>
      Object.keys(r.needs).length === Object.keys(needs).length &&
      Object.entries(r.needs).every(([k, n]) => needs[k] === n),
  );
  if (match) return match;
  // Flavor-profile free cooking: synthesize thematic Buff dishes instead of collapsing everything into 2 generic bowls
  const has = (fn: (k: string) => boolean) => keys.some(fn);
  if (keys.length >= 2) {
    if (has(k => k === 'forage-matsutake' || k === 'crop-mushroom')) return {id: 'food-matsutake-soup', needs};
    if (has(k => k === 'forage-lotus-dew' || k === 'crop-lotus')) return {id: 'food-lotus-tea', needs};
    if (has(k => k === 'orchard-apple') && has(k => k === 'art-flour' || k === 'prod-egg' || k === 'prod-milk')) return {id: 'food-apple-pie', needs};
    if (has(k => k === 'orchard-pear')) return {id: 'food-pear-stew', needs};
    if (has(k => k === 'orchard-peach')) return {id: 'food-peach-oolong', needs};
    if (has(k => ITEMS[k]?.kind === 'fish')) return {id: fry ? 'food-cabbage-roll' : 'food-fish-soup', needs};
    if (has(k => k === 'crop-strawberry' || k === 'crop-blueberry' || k === 'crop-watermelon')) return {id: 'food-berry-ice', needs};
    if (has(k => k === 'crop-chili')) return {id: 'food-chili-hotpot', needs};
    if (has(k => k === 'prod-milk' || k === 'art-cheese')) return {id: 'food-carrot-soup', needs};
  }
  return { id: fry ? 'food-garden-fry' : 'food-garden-soup', needs };
}
export function begin(l: LifeData, key: string, t: number, recipe: string | string[], n = 1, fry = false) {
  const m = data(l),
    r = Array.isArray(recipe) ? combine(recipe, fry) : RECIPES.find((x) => x.id === recipe);
  if (
    !r ||
    m.jobs[key] ||
    !Number.isInteger(n) ||
    n < 1 ||
    n > 20 ||
    Object.entries(r.needs).some(([k, v]) => (l.bag[k] ?? 0) < v * n)
  )
    return false;
  for (const [k, v] of Object.entries(r.needs)) takeItem(l, k, v * n);
  m.revision = (m.revision ?? 0) + 1;
  m.jobs[key] = { start: t, food: r.id, n, fry: r.id === 'food-tomato-egg' || r.id === 'food-garden-fry' };
  return true;
}
export function timeHeat(j: CookingSession, t: number) {
  const d = t - j.start;
  if (!j.tried && d >= 3500 && d < 7000) {
    j.tried = true;
    j.fine = d >= 5000 && d <= 6100;
  }
}
export function finish(l: LifeData, key: string, t: number, skip = false) {
  const m = data(l),
    j = m.jobs[key];
  if (!j || (!skip && t - j.start < 9000)) return;
  m.revision = (m.revision ?? 0) + 1;
  delete m.jobs[key];
  addItem(l, j.food, j.n);
  record(l, j.food, j.n);
  if (j.fine && !skip) m.fine[j.food] = (m.fine[j.food] ?? 0) + j.n;
  recordRoutineAction(l, 'cook_dish', j.n);
  return j;
}
