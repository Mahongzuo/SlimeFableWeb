import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat} from '../src/slime/combat';
import {ELEMENT_SWITCH_COOLDOWN, SkillRuntime} from '../src/slime/skills';
import {TargetLock} from '../src/invasion/target-lock';

test('M2/M3: combat chains queued attacks early via recovery cancel window and preserves element switch retargeting', () => {
  const combat = new Combat([[0, 0, -1.2]]);
  combat.attack(2, [0, 0, -1]);
  assert.equal(combat.active, true);
  assert.equal(combat.index, 0);

  // Advance into hit window and queue next attack, then retarget element to Water (0)
  combat.update(0.16, [0, 0, 0], 1.0, () => {});
  combat.attack(2, [0, 0, -1]);
  combat.retargetQueuedElement(0);

  // Advance just past hitEnd + 0.35 * recovery -> should seamlessly cancel into Water step 0
  let switched = false;
  for (let i = 0; i < 30; i++) {
    combat.update(0.02, [0, 0, 0], 1.2 + i * 0.02, () => {});
    if (combat.element === 0 && combat.active) {
      switched = true;
      break;
    }
  }
  assert.equal(switched, true);
});

test('M3: Overload AOE splash + knockback, Swirl aura spread, ElectroCharge DoT, BreakPoise pressure, and skill knockback all fire', () => {
  const combat = new Combat([
    [0, 0, -2],
    [1.6, 0, -2],
    [10, 0, -2],
  ], false);
  for (const t of combat.targets) {
    t.health = 500;
    t.maxHealth = 500;
  }

  let pressureA = 0, pressureB = 0;
  let impulseA = 0, impulseB = 0;
  combat.targets[0].onPressure = amount => { pressureA += amount; };
  combat.targets[1].onPressure = amount => { pressureB += amount; };
  combat.targets[0].onImpulse = (_d, s) => { impulseA += s; };
  combat.targets[1].onImpulse = (_d, s) => { impulseB += s; };

  // 1. Fire aura on target 0 -> Lightning hit triggers Overload -> splashes target 1 (not target 2)
  combat.applyHitToTarget(combat.targets[0], 10, 2, 1.0, () => {}, [0, 0, 0]);
  const hp1Before = combat.targets[1].health;
  const hp2Before = combat.targets[2].health;
  combat.applyHitToTarget(combat.targets[0], 20, 3, 1.2, () => {}, [0, 0, 0]);
  assert.ok(combat.targets[1].health < hp1Before, 'Overload should splash nearby target');
  assert.equal(combat.targets[2].health, hp2Before, 'Far target outside aoeRadius untouched');
  assert.ok(pressureA >= 18 && pressureB >= 14, 'Overload applies poise pressure');
  assert.ok(impulseA > 0 && impulseB > 0, 'Overload applies knockback impulse');

  // 2. Water aura on target 0 -> Wind triggers MistSpread -> spreads Water aura to target 1
  combat.targets[1].aura = null;
  combat.applyHitToTarget(combat.targets[0], 10, 0, 2.0, () => {}, [0, 0, 0]);
  combat.applyHitToTarget(combat.targets[0], 15, 1, 2.2, () => {}, [0, 0, 0]);
  assert.equal(combat.targets[1].aura, 0, 'Swirl spreads Water aura to nearby enemy');

  // 3. Physical hitting elemental aura triggers real BreakPoise (+28 pressure)
  const pBefore = pressureA;
  combat.applyHitToTarget(combat.targets[0], 20, 5, 2.4, () => {}, [0, 0, 0]);
  assert.ok(pressureA >= pBefore + 28, 'BreakPoise adds real poise damage');

  // 4. Water + Lightning triggers ElectroCharge DoT ticks on combat.update()
  combat.applyHitToTarget(combat.targets[0], 10, 0, 3.0, () => {}, [0, 0, 0]);
  combat.applyHitToTarget(combat.targets[0], 10, 3, 3.1, () => {}, [0, 0, 0]);
  const hp0BeforeDot = combat.targets[0].health;
  combat.update(0.8, [0, 0, 0], 3.9, () => {});
  assert.ok(combat.targets[0].health < hp0BeforeDot, 'ElectroCharge deals periodic DoT');

  // 5. Skill knockback propagates to target.onImpulse
  const impBefore = impulseA;
  combat.hitTargetsInRadius([0, 0, -2], 3.0, 5, 25, 4.5, () => {}, false, 'E', undefined, 6.0);
  assert.equal(impulseA, impBefore + 6.0);

  // 6. Fast 0.25s switch cooldown
  assert.equal(ELEMENT_SWITCH_COOLDOWN, 0.25);
  const rt = new SkillRuntime();
  assert.equal(rt.trySwitchElement(0, 2).ok, true);
  rt.step(0.26);
  assert.equal(rt.trySwitchElement(2, 3).ok, true);
});

test('M2: TargetLock supports manual hard lock, cycling across boss/scouts, and seamless fallback on death', () => {
  const lock = new TargetLock();
  const units: any[] = [
    {t: {id: 1, health: 100}, p: [0, 0, 4], radius: 1},
    {t: {id: 2, health: 100}, p: [0, 0, 2], radius: 0.7},
    {t: {id: 3, health: 100}, p: [0, 0, 6], radius: 0.7},
  ];
  // Unlocked resolves nearest (id 2) with hard=false
  let res = lock.resolve(units, [0, 0, 0]);
  assert.equal(res.unit?.t.id, 2);
  assert.equal(res.hard, false);

  // Toggle locks nearest (id 2) with hard=true
  lock.toggle(units, [0, 0, 0]);
  res = lock.resolve(units, [0, 0, 0]);
  assert.equal(res.unit?.t.id, 2);
  assert.equal(res.hard, true);

  // Cycle moves to next unit (id 3)
  lock.cycle(units, [0, 0, 0]);
  res = lock.resolve(units, [0, 0, 0]);
  assert.equal(res.unit?.t.id, 3);
  assert.equal(res.hard, true);

  // If locked target dies, lock seamlessly transfers to nearest living foe
  units[2].t.health = 0;
  res = lock.resolve(units, [0, 0, 0]);
  assert.equal(res.unit?.t.id, 2);
  assert.equal(res.hard, true);
});
