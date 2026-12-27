import test from 'node:test';
import assert from 'node:assert/strict';
import {ITEMS} from '../src/life/catalog';
import {sellItem} from '../src/life/artisan';
import {craftStarCandy, craftWorldBento, eatFood, hasBuff} from '../src/life/cooking';
import {addItem, ensureHome, freshLife} from '../src/life/state';
import {deliver, today} from '../src/life/requests';
import {adoptRanchAnimal, feedStarCandyToRanch, ranchCapacity} from '../src/life/ranch';
import {harvestEnhanced, shopSeedList} from '../src/life/cultivation';
import {plant, water} from '../src/life/farming';
import {ensureDailyRoutine, recordRoutineAction} from '../src/life/daily-routine';
import {essence, feedStarCandyToWild, finish, grantPetBond, journal, mergeBook, raise, readBook} from '../src/invasion/book';
import {minerals} from '../src/star/species';
import {isKeepsake, specialties} from '../content/atlas-goods';

test('M1: planet minerals and atlas specialties have real prices, sellability, and casual craft recipes', () => {
  const life = freshLife();
  const mineral = minerals[0].id;
  const foodSpec = specialties.find(s => !isKeepsake(s.id))!.id;
  const keepsake = specialties.find(s => isKeepsake(s.id))!.id;

  assert.ok(ITEMS[mineral].price >= 18);
  assert.ok(ITEMS[foodSpec].price >= 20);
  assert.ok(ITEMS[keepsake].price >= 28);

  addItem(life, mineral, 2);
  addItem(life, foodSpec, 2);

  const soldMineral = sellItem(life, mineral, 1);
  assert.equal(soldMineral.ok, true);
  assert.equal(soldMineral.earned, ITEMS[mineral].price);

  const candy = craftStarCandy(life);
  assert.equal(candy.ok, true);
  assert.equal(life.bag['treat-star-candy'], 1);

  const bento = craftWorldBento(life);
  assert.equal(bento.ok, true);
  assert.equal(life.bag['food-world-bento'], 1);

  const now = 5_000_000;
  const ate = eatFood(life, 'food-world-bento', now);
  assert.equal(ate.ok, true);
  assert.equal(hasBuff(life, 'combat_boost', now), true);
  assert.equal(hasBuff(life, 'move_speed', now), true);
});

test('M1: wild pets grow casually via repeat bond or Star Candy without 7-day gate, and strollHome persists', () => {
  const life = freshLife();
  const book = journal(life);
  assert.equal(finish(book, 'mantis', '2026-12-20', 42), true);
  // First win grants 3 essence (Lv.1 -> Lv.4)
  for (let i = 0; i < 3; i++) assert.equal(raise(book, 'mantis'), true);
  assert.equal(book.pages.mantis!.level, 4);

  // Casual repeat bond or Star Candy reaches Lv.5 immediately on day 1
  grantPetBond(book, 'mantis', 1);
  assert.equal(raise(book, 'mantis'), true);
  assert.equal(book.pages.mantis!.level, 5);

  addItem(life, 'treat-star-candy', 1);
  const fed = feedStarCandyToWild(life, 'mantis');
  assert.equal(fed.ok, true);
  assert.equal(essence(book.pages.mantis), 3);

  book.strollHome = true;
  book.chosen = 'mantis';
  book.changed = Date.now();
  const restored = readBook(JSON.parse(JSON.stringify(book)));
  assert.equal(restored.strollHome, true);
  assert.equal(restored.pages.mantis!.level, 5);
  assert.equal(restored.pages.mantis!.bonusEssence, 4);

  const merged = mergeBook(restored, readBook(null));
  assert.equal(merged.pages.mantis!.bonusEssence, 4);
});

test('M1: ranch buildings/fences add real capacity, Star Candy boosts ranch pets, harvest_luck & history hall & free-roam activity work', () => {
  const life = freshLife();
  const home = ensureHome(life);
  home.placed.push({id: 'c1', itemId: 'poi-coop', x: 10, z: 50, y: 0, yaw: 0, scale: 1});
  const cap = ranchCapacity(life, [{id: 'p1', center: [10, 50], y: 0, area: 20, capacityBonus: 2}]);
  assert.equal(cap.total, 1 + 4 + 2);

  life.coins = 500;
  home.ranch!.discovered.push('ranch-hare');
  const adopted = adoptRanchAnimal(life, 'ranch-hare', '小团', []);
  assert.equal(adopted.ok, true);
  addItem(life, 'treat-star-candy', 1);
  const fed = feedStarCandyToRanch(life, adopted.animal!.id);
  assert.equal(fed.ok, true);
  assert.equal(adopted.animal!.mood, 100);

  // Farming hall unlocks rare seeds in shop
  home.museum.farming = ['farm-flour', 'farm-tea', 'farm-wine', 'farm-honey'];
  assert.ok(shopSeedList(life, '2026-12-20').some(s => s.id === 'seed-starlight'));

  // harvest_luck adds +1 yield when triggered
  const t0 = 1_000_000;
  addItem(life, 'seed-radish', 1);
  addItem(life, 'food-pumpkin-pie', 1);
  eatFood(life, 'food-pumpkin-pie', t0);
  plant(life, 'farm-1-0', 'seed-radish', t0);
  water(life, 'farm-1-0', t0, 0, () => 1);
  const res = harvestEnhanced(life, 'farm-1-0', t0 + 600_000, () => 0.1);
  assert.ok(res && res.n >= 3);

  // Request optional travel gift bonus
  const day = '2026-12-20';
  const req = today(life, day)[0];
  addItem(life, req.item, req.count);
  const mineral = minerals[1].id;
  addItem(life, mineral, 1);
  const del = deliver(life, day, req.id, mineral);
  assert.equal(del.ok, true);
  assert.equal(del.giftBonus, 15);
  assert.equal(del.reward, req.reward + 15);

  // Casual free-roam actions fill daily activity even if not on today's 5 random tasks
  const r = ensureDailyRoutine(life, day);
  const before = r.activity;
  recordRoutineAction(life, 'star_explore', 1, day);
  assert.ok(r.activity > before);
});
