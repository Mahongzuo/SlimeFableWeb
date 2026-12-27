import test from 'node:test';
import assert from 'node:assert/strict';
import {rng} from '../src/templates/random';
import {freshLife, addItem, ensureHome} from '../src/life/state';
import {
  ELEMENT_REEL_SKILLS,
  FishingSession,
  buyBobber,
  computeCatchQuality,
  equippedBobber,
  pickFish,
  selectedBait,
  setSelectedBait,
} from '../src/life/fishing';
import {FISH_QUALITY_LABEL, fishCatchQuip, getDailyFishingForecast, lures} from '../src/life/fish-species';

test('Fishing v3: nibbles precede bite, early hook spooks safely, and fast hook grants Perfect Hook', () => {
  const s = new FishingSession(
    'lake',
    {hour: 10, raining: false, historyDay: false, hotspot: 'gold', castQuality: 'perfect'},
    rng('nibble-test').next,
    null,
    {mode: 'stardew'},
  );
  let sawNibble = false;
  let spookedOnce = false;
  let reachedBite = false;
  for (let i = 0; i < 600; i++) {
    s.update(1 / 30, false);
    const evs = s.consumeEvents();
    if (evs.includes('nibble')) {
      sawNibble = true;
      if (!spookedOnce) {
        spookedOnce = true;
        // Early hook during nibble spooks once without losing the fish
        assert.equal(s.hook(), false);
        assert.equal(s.phase, 'wait');
        assert.equal(s.misses, 1);
      }
    }
    if (s.phase === 'bite') {
      reachedBite = true;
      // Hook within 0.1s -> Perfect Hook!
      s.update(0.05, false);
      assert.equal(s.hook(), true);
      assert.equal(s.perfectHook, true);
      assert.ok(s.progress >= 0.45, `Expected perfect hook + cast bonus progress >= 0.45, got ${s.progress}`);
      break;
    }
  }
  assert.ok(sawNibble, 'Should emit at least one nibble before bite');
  assert.ok(reachedBite, 'Should reach bite phase after nibbles');
});

test('Fishing v3: dynamic hotspots boost bite attraction, size floor, and starlight odds', () => {
  const baseEnv = {hour: 21, raining: false, historyDay: false};
  const hotEnv = {hour: 21, raining: false, historyDay: false, hotspot: 'starlight' as const, castQuality: 'perfect' as const, streak: 5};
  let baseStar = 0;
  let hotStar = 0;
  let baseSizeSum = 0;
  let hotSizeSum = 0;
  const rA = rng('hot-a').next;
  const rB = rng('hot-b').next;
  for (let i = 0; i < 600; i++) {
    const sa = new FishingSession('lake', baseEnv, rA, null, {mode: 'stardew'});
    const sb = new FishingSession('lake', hotEnv, rB, null, {mode: 'stardew'});
    if (sa.starlight) baseStar++;
    if (sb.starlight) hotStar++;
    baseSizeSum += pickFish('lake', baseEnv, null, rA).size;
    hotSizeSum += pickFish('lake', hotEnv, null, rB).size;
  }
  assert.ok(hotStar > baseStar, `Starlight hotspot should yield more starlight fish (${hotStar} vs ${baseStar})`);
  assert.ok(hotSizeSum > baseSizeSum, `Hotspot + perfect cast + streak should lift average size (${hotSizeSum} vs ${baseSizeSum})`);
});

test('Fishing v3: splash-leap QTE counter staggers fish into tired state', () => {
  // Choose an autumn lake legendary / heavy fighter guaranteed to schedule a leap threshold
  let session: FishingSession | null = null;
  const r = rng('leap-hunt').next;
  for (let i = 0; i < 300; i++) {
    const candidate = new FishingSession(
      'offshore',
      {hour: 12, season: 1, raining: false, historyDay: false, hotspot: 'gold'},
      r,
      null,
      {mode: 'stardew', rodTier: 3},
    );
    if (candidate.behavior === 'dart' || candidate.behavior === 'legend') {
      session = candidate;
      break;
    }
  }
  assert.ok(session, 'Should roll an active offshore fish');
  // Advance to bite & hook
  for (let i = 0; i < 600 && session.phase !== 'bite'; i++) session.update(1 / 30, false);
  assert.equal(session.hook(), true);
  // Push progress past the leap threshold by keeping bar on fish
  let sawLeap = false;
  for (let i = 0; i < 400 && session.phase === 'reel'; i++) {
    const needLift = session.fishPos > session.barPos + session.barSize * 0.5;
    session.update(1 / 30, needLift);
    if (session.staminaState === 'leap') {
      sawLeap = true;
      const before = session.progress;
      assert.equal(session.counterLeap(), true);
      assert.equal(session.staminaState, 'tired');
      assert.ok(session.progress >= before + 0.13);
      assert.equal(session.leapsCountered, 1);
      break;
    }
  }
  assert.ok(sawLeap, 'Active fish should trigger a splash-leap window');
});

test('Fishing v3: all 6 Slime active element reel skills fire once per cast and apply distinct effects', () => {
  assert.equal(ELEMENT_REEL_SKILLS.length, 6);
  for (let el = 0; el < 6; el++) {
    const s = new FishingSession(
      'lake',
      {hour: 12, raining: false, historyDay: false},
      () => 0.12, // guarantees treasure chest spawn too
      null,
      {mode: 'stardew', rodTier: 3, treasureChance: 1},
    );
    for (let i = 0; i < 600 && s.phase !== 'bite'; i++) s.update(1 / 30, false);
    assert.equal(s.hook(), true);
    const barBefore = s.barSize;
    const progBefore = s.progress;
    const chestBefore = s.treasure?.progress ?? 0;

    assert.equal(s.triggerElementSkill(el), true, `Element ${el} should trigger once`);
    assert.equal(s.triggerElementSkill(el), false, `Element ${el} cannot trigger twice in one cast`);
    if (el === 1) assert.ok(s.barSize > barBefore + 0.1, 'Wind skill widens catch bar');
    if (el === 3) {
      const posBefore = s.fishPos;
      s.update(0.1, false);
      assert.equal(s.fishPos, posBefore, 'Lightning skill freezes fish movement');
    }
    if (el === 4) assert.ok((s.treasure?.progress ?? 0) >= chestBefore + 0.55, 'Dark skill siphons treasure chest progress');
    if (el === 5) {
      assert.ok(s.progress >= progBefore + 0.17, 'Physical skill bursts progress');
      assert.equal(s.staminaState, 'tired', 'Physical skill tires fish');
    }
  }
});

test('Fishing v3: free bait selector, bobber shop, quality rating, streak & freshness shell bonus', () => {
  const life = freshLife();
  life.coins = 200;
  // Lure 0 renamed to avoid collision with bobber-cork
  assert.equal(lures[0].name, '羽翎基础钩');

  // Free bait selection does not auto-equip rare baits until player chooses
  addItem(life, 'bait-chronicle', 2);
  addItem(life, 'bait-worm', 3);
  assert.equal(selectedBait(life), null);
  assert.equal(setSelectedBait(life, 'bait-worm'), 'bait-worm');
  assert.equal(selectedBait(life), 'bait-worm');
  assert.equal(setSelectedBait(life, null), null);

  // Bobber shop purchase & equip
  assert.ok(buyBobber(life, 'bobber-cork').ok);
  assert.equal(equippedBobber(life)?.id, 'bobber-cork');

  // Quality tiers & settlement bonus shells
  const q = computeCatchQuality({
    fishId: 'fish-carp',
    size: 60,
    perfectCatch: true,
    perfectHook: true,
    starlight: false,
    hotspot: 'gold',
    castQuality: 'perfect',
  });
  assert.equal(q, 3);
  assert.ok(FISH_QUALITY_LABEL[q]['zh-CN'].includes('铱冠'));

  const s = new FishingSession(
    'lake',
    {hour: 12, raining: false, historyDay: false, hotspot: 'gold', castQuality: 'perfect', streak: 3},
    () => 0.15,
    null,
    {mode: 'stardew', rodTier: 3, bobberId: 'bobber-cork'},
  );
  for (let i = 0; i < 600 && s.phase !== 'bite'; i++) s.update(1 / 30, false);
  assert.equal(s.hook(), true);
  // Keep bar perfectly locked on fish until caught
  for (let i = 0; i < 600 && s.phase === 'reel'; i++) {
    s.barPos = Math.max(0, Math.min(1 - s.barSize, s.fishPos - s.barSize * 0.5));
    s.update(1 / 30, false);
  }
  assert.equal(s.phase, 'caught');
  const coinsBefore = life.coins;
  assert.equal(s.settle(life), true);
  assert.equal(s.settle(life), false);
  assert.ok(s.lastSettlement);
  assert.equal(s.lastSettlement!.first, true);
  assert.ok(s.lastSettlement!.bonusShells > 0);
  assert.equal(life.coins, coinsBefore + s.lastSettlement!.bonusShells);
  assert.equal(ensureHome(life).fishing!.bestStreak, 4);
});

test('Fishing v3: daily fishing forecast and bilingual catch quips work across all times/seasons', () => {
  for (const hour of [2, 6, 13, 21]) {
    for (const season of [0, 1, 2, 3]) {
      const list = getDailyFishingForecast({hour, season, raining: hour === 13, snowing: season === 3, historyDay: season === 0});
      assert.ok(list.length >= 2 && list.length <= 3);
      for (const f of list) {
        assert.ok(f.badge['zh-CN'] && f.badge.en);
        assert.ok(f.headline['zh-CN'] && f.headline.en);
        assert.ok(f.tip['zh-CN'] && f.tip.en);
      }
    }
  }
  const quip = fishCatchQuip('fish-spring-koi', 'legend', 3, true, true);
  assert.ok(quip['zh-CN'].length > 4 && quip.en.length > 4);
});
