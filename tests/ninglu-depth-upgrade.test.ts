import test from 'node:test';
import assert from 'node:assert/strict';
import {freshLife, addItem, ensureHome} from '../src/life/state';
import {
  BOBBERS,
  FishingSession,
  buyBobber,
  equipBobber,
  equippedBobber,
  fishingBonuses,
  pickFish,
  unlockBobber,
} from '../src/life/fishing';
import {growth, plant, syncPlotEnvironment, water, WATER_MS} from '../src/life/farming';
import {applyElementAttackToPlot, harvestEnhanced} from '../src/life/cultivation';
import {adoptRanchAnimal, feedStarCandyToRanch, interactWildEncounter, RANCH_SPECIES_MAP} from '../src/life/ranch';
import {CRITTER_KINDS, rewardCritterCatch, spawnCritter, stepCritter} from '../src/life/critters';
import {ISLAND_SECRETS, claimIslandSecret, evaluateSecretElementHit, isSecretSolved, secretsProgress} from '../src/home/island-secrets';
import {ARTISAN_RECIPES, availableArtisanRecipes, isMachineReady, startMachine} from '../src/life/artisan';
import {elementCareTree, gatherOrnamentalDrop, ornamentalDropReady, plantTree} from '../src/life/orchard';
import {combine} from '../src/meadow/life';
import {addHomeXp, HOME_LEVEL_PERKS} from '../src/life/unlocks';
import {dailyRequests, deliver, today} from '../src/life/requests';
import {predictLeadAim, tailwindFactor} from '../src/life/voyage';
import {cupProgress, entrants, settleSport} from '../src/life/sports';
import {SportsMatch} from '../src/home/sports-match';
import {makeExpansionSlot} from '../src/world/expansion';
import {ITEMS} from '../src/life/catalog';

test('P0: Stardew fishing bobbers, element lures, and chasing-bar physics work cleanly', () => {
  const life = freshLife();
  life.coins = 200;
  assert.ok(buyBobber(life, 'bobber-treasure').ok);
  assert.equal(equippedBobber(life)?.id, 'bobber-treasure');
  assert.ok(unlockBobber(life, 'bobber-element'));
  assert.ok(equipBobber(life, 'bobber-element'));
  assert.equal(BOBBERS.length, 4);

  const bonus = fishingBonuses(life);
  assert.equal(bonus.bobberId, 'bobber-element');

  const s = new FishingSession(
    'lake',
    {hour: 12, raining: false, historyDay: false, waterElement: 1},
    () => 0.2,
    null,
    {mode: 'stardew', bobberId: 'bobber-element'},
  );
  assert.ok(s.barSize >= 0.36, 'Wind lure + Elemental bobber widens catch bar');
  // Dark water element allows nocturnal fish even during midday
  let sawNight = false;
  for (let i = 0; i < 400; i++) {
    const f = pickFish('lake', {hour: 12, raining: false, historyDay: false, waterElement: 4}, null, () => (i * 0.6180339887) % 1);
    if (f.fish === 'fish-catfish' || f.fish === 'fish-lantern-fish') { sawNight = true; break; }
  }
  assert.ok(sawNight, 'Dark element lures nocturnal fish in daytime');
});

test('P0: Museum halls, preferredSeason, rain watering, snow chill, element boost cooldown, and Star Candy cap=500 work', () => {
  const life = freshLife();
  const home = ensureHome(life);
  const now = 10_000_000;
  addItem(life, 'seed-radish', 2);
  plant(life, 'p-env', 'seed-radish', now);
  // Restore farming + astronomy museum halls
  home.museum.farming = ['farm-flour', 'farm-tea', 'farm-wine', 'farm-honey'];
  home.museum.astronomy = ['astro-astrolabe', 'astro-scroll', 'astro-star-tea'];
  // Rain + spring (preferredSeason = 0 for radish) auto-waters with double retention + boosts speed
  const changed = syncPlotEnvironment(life, 'p-env', {raining: true, snowing: false, season: 0}, now);
  assert.equal(changed, true);
  const plot = life.plots['p-env']!;
  assert.equal(plot.seasonBoost, true);
  assert.equal(plot.museumBoost, true);
  assert.ok(plot.watered >= now + 2 * WATER_MS - 1000, 'Astronomy hall grants double rain retention');
  const gBoosted = growth(plot, now + 60_000);
  // Base 3m radish would be 1/3 at 1 min; with season (1.25) * museum (1.25) = 1.5625x -> > 0.50!
  assert.ok(gBoosted > 0.5, `Expected boosted growth > 0.5, got ${gBoosted}`);

  // Snow chills unprotected plots
  syncPlotEnvironment(life, 'p-env', {raining: false, snowing: true, season: 3, hasWarmShield: false}, now + 1000);
  assert.ok((plot.chilledUntil ?? 0) > now + 1000);
  // Greenhouse / warm shield removes chill
  syncPlotEnvironment(life, 'p-env', {raining: false, snowing: true, season: 3, hasWarmShield: true}, now + 2000);
  assert.equal(plot.chilledUntil, undefined);

  // Element boost cooldown throttles repeated instant-ripen spam within 20s
  plant(life, 'p-cd', 'seed-radish', now);
  water(life, 'p-cd', now, 0, () => 1);
  applyElementAttackToPlot(life, 'p-cd', 0, now + 100, false, () => 0.5);
  const firstG = growth(life.plots['p-cd']!, now + 100);
  applyElementAttackToPlot(life, 'p-cd', 2, now + 500, false, () => 0.5);
  const afterSteam = growth(life.plots['p-cd']!, now + 500);
  applyElementAttackToPlot(life, 'p-cd', 0, now + 900, false, () => 0.5);
  const afterSpam = growth(life.plots['p-cd']!, now + 900);
  assert.ok(afterSteam - firstG > 0.08, 'First combo gets full burst');
  assert.ok(afterSpam - afterSteam < 0.04, 'Repeated spam within 20s is throttled');

  // Star Candy preserves high affection up to 500 (never downgrades to 100!)
  life.coins = 500;
  home.ranch!.discovered.push('ranch-hare');
  const ad = adoptRanchAnimal(life, 'ranch-hare', '绒绒', []);
  assert.ok(ad.ok);
  ad.animal!.affection = 260;
  addItem(life, 'treat-star-candy', 1);
  const fed = feedStarCandyToRanch(life, ad.animal!.id);
  assert.equal(fed.ok, true);
  assert.equal(ad.animal!.affection, 310);

  // Restore spring so preferredSeason bonus triggers on harvest
  syncPlotEnvironment(life, 'p-env', {raining: false, snowing: false, season: 0}, now + 3000);
  const ripe = harvestEnhanced(life, 'p-env', now + 5 * 60_000, () => 0.1);
  assert.ok(ripe && ripe.n >= 3);
});

test('P1: 3D critter vertical catch check blocks ground-catching flying owls and grants stealth rewards', () => {
  const owl = CRITTER_KINDS.find(k => k.id === 'critter-owl')!;
  const c = spawnCritter(owl, [0, 0]);
  // Player directly underneath on ground (y=0) cannot catch owl flying at y=3
  const missed = stepCritter(c, {pos: [0.2, 0.2], y: 0, speed: 0, spread: 1}, 0.016, () => 0.5, undefined, 3.0);
  assert.equal(missed, null);
  // Jumping/gliding up to y=2.5 catches it
  const caught = stepCritter(c, {pos: [0.2, 0.2], y: 2.5, speed: 0, spread: 1}, 0.016, () => 0.5, undefined, 3.0);
  assert.equal(caught, 'caught');

  const life = freshLife();
  const r = rewardCritterCatch(life, 'critter-owl', true, '2026-12-26');
  assert.equal(r.item, 'prod-feather');
  assert.equal(r.shells, 9);
  assert.equal(life.bag['prod-feather'], 1);
});

test('P2: Ten six-element island secrets evaluate elemental/combo rules and grant milestone rewards', () => {
  assert.equal(ISLAND_SECRETS.length, 10);
  const life = freshLife();
  const volt = ISLAND_SECRETS.find(s => s.id === 'secret-harbor-volt')!;
  const st = {step: 0, lastEl: -1, lastAt: 0};
  // Dry lightning fails
  assert.equal(evaluateSecretElementHit(volt, st, 3, 1000, {raining: false}).solved, false);
  // Water -> Lightning solves
  assert.equal(evaluateSecretElementHit(volt, st, 0, 2000, {raining: false}).solved, false);
  assert.equal(evaluateSecretElementHit(volt, st, 3, 5000, {raining: false}).solved, true);

  // Claim 3 secrets to trigger tier-3 milestone
  const first3 = ISLAND_SECRETS.slice(0, 3);
  let milestone: any;
  for (const s of first3) {
    const res = claimIslandSecret(life, s);
    assert.equal(res.claimed, true);
    if (res.milestone) milestone = res.milestone;
  }
  assert.equal(secretsProgress(life).solved, 3);
  assert.ok(isSecretSolved(life, first3[0].id));
  assert.ok(milestone && milestone.count === 3 && milestone.shells === 30);
});

test('P3: Orchard ornamental drops, elemental care, flavor cooking, artisan recipes, requests, and Lv.7-10 perks', () => {
  const life = freshLife();
  const tile = makeExpansionSlot(-3, -1);
  ensureHome(life).expansions.push({id: tile.id, gx: tile.gx, gz: tile.gz, theme: 'meadow', unlockedAt: 0});
  addItem(life, 'sapling-ginkgo', 1);
  const tree = plantTree(life, 'ginkgo', tile.id, tile.min[0] + 10, tile.min[1] + 10, 0)!;
  assert.equal(ornamentalDropReady(tree, 14 * 60_000), false);
  assert.equal(ornamentalDropReady(tree, 15 * 60_000), true);
  // Wind element shakes ornamental tree for +1 bonus drop (2 + 1 = 3)
  const wind = elementCareTree(life, tree.id, 1, 15 * 60_000);
  assert.equal(wind.kind, 'wind_harvest');
  assert.equal(wind.item, 'forage-ginkgo-leaf');
  assert.equal(wind.n, 3);
  assert.equal(gatherOrnamentalDrop(life, tree.id, 16 * 60_000), null);

  // Flavor-profile free cooking
  const mDish = combine(['forage-matsutake', 'crop-carrot'], false);
  assert.equal(mDish?.id, 'food-matsutake-soup');
  const pDish = combine(['orchard-pear', 'crop-radish'], false);
  assert.equal(pDish?.id, 'food-pear-stew');

  // Orchard apple -> Keg Apple Cider artisan recipe
  addItem(life, 'orchard-apple', 3);
  const kegList = availableArtisanRecipes(life, 'keg');
  assert.ok(kegList.some(r => r.id === 'keg-apple-cider'));
  assert.ok(ARTISAN_RECIPES.some(r => r.id === 'pres-pine-oil'));
  const started = startMachine(life, 'm1', 'keg-apple-cider', 1000);
  assert.equal(started.ok, true);

  // Lv.7-10 unlocks & artisan speed perk
  const xp = addHomeXp(life, 1200);
  assert.equal(xp.newLevel, 10);
  assert.ok(HOME_LEVEL_PERKS[10]);
  assert.equal(isMachineReady(life, started.slot!, 1000 + 5 * 60_000), true, 'Lv.9+ +25% artisan speed finishes 6m recipe in 4.8m');

  // Expanded requests + Fair blessing payout
  const reqs = dailyRequests('2026-12-26');
  assert.equal(reqs.length, 3);
  const req0 = today(life, '2026-12-26')[0];
  assert.ok(ITEMS[req0.item]);
  addItem(life, req0.item, req0.count);
  life.records['project-fair-blessing'] = Date.now() + 3600_000;
  const del = deliver(life, '2026-12-26', req0.id);
  assert.equal(del.ok, true);
  assert.ok(del.reward! > req0.reward, 'Fair blessing + Lv.10 perk increases request payout');
});

test('P4: Voyage tailwind & lead aim, Ranch element resonance, and Sports green-zone & Ninglu Cup work', () => {
  // Tailwind vs headwind
  const down = tailwindFactor(Math.atan2(0.84, 0.54));
  const up = tailwindFactor(Math.atan2(-0.84, -0.54));
  assert.ok(down > 1.18 && up < 0.92);
  // Lead aim predicts forward velocity
  const lead = predictLeadAim(0, 0, 0, 10, 1.0, 14);
  assert.ok(lead.z > 9.5 && Math.abs(lead.x) < 0.01);

  // Ranch wild encounter elemental resonance without item
  const life = freshLife();
  const sp = RANCH_SPECIES_MAP['ranch-otter']!;
  const res = interactWildEncounter(life, 'enc-test-otter', sp.id, {
    element: sp.resonateElement,
    feedFavorite: false,
    allowResonance: true,
  });
  assert.equal(res.tamed, true);
  assert.equal(res.resonated, true);
  assert.ok(life.home!.ranch!.discovered.includes('ranch-otter'));

  // Sports basketball green-zone sweet spot beats non-sweet-spot while keeping 0.5 === 1.0
  const pool = entrants(freshLife(), 'basketball');
  const countMakes = (charge: number) => {
    let made = 0;
    for (let i = 0; i < 100; i++) {
      const m = new SportsMatch('basketball', pool.slice(0, 3), pool.slice(3, 6), () => (i + 0.5) / 100);
      m.waiting = 0; m.players[0].x = 7.5;
      for (const d of m.players.slice(3)) Object.assign(d, {x: 1, z: 7});
      m.action(charge, false, {dx: 0, dz: 0, held: false});
      if (Math.hypot(m.flight!.to.x - 12.425, m.flight!.to.z) < 0.1) made++;
    }
    return made;
  };
  assert.ok(countMakes(0.70) > countMakes(0.50) + 8, 'Green-zone release [0.58..0.82] improves accuracy');
  assert.equal(countMakes(0.50), countMakes(1.0), 'Legacy 0.5 vs 1.0 invariant preserved');

  // Ninglu Cup 3-tier championship progression
  const cLife = freshLife();
  const w1 = settleSport(cLife, 1, 'tennis', 1, '2026-12-26');
  assert.equal(w1?.cupTitle, '凝露铜杯');
  assert.equal(w1?.cupBonus, 15);
  assert.equal(cupProgress(cLife, 'tennis'), 1);
});
