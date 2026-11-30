import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSave} from '../src/game/save-codec';
import {
  claimActivityTier,
  claimCheckInMilestone,
  dailyChecklist,
  ensureDailyRoutine,
  recordRoutineAction,
  syncDailyActivity,
} from '../src/life/daily-routine';
import {today as todayRequests, deliver} from '../src/life/requests';
import {addItem, freshLife} from '../src/life/state';

test('daily routine deterministically picks 5 tasks across 5 distinct non-gate tracks per Beijing day', () => {
  const lifeA = freshLife();
  const lifeB = freshLife();
  const rA = ensureDailyRoutine(lifeA, '2026-11-30');
  const rB = ensureDailyRoutine(lifeB, '2026-11-30');
  assert.equal(rA.tasks.length, 5);
  assert.deepEqual(rA.tasks.map(t => t.kind), rB.tasks.map(t => t.kind));
  assert.equal(new Set(rA.tasks.map(t => t.track)).size, 5);

  // Next day rotates cleanly
  const next = ensureDailyRoutine(lifeA, '2026-12-01');
  assert.equal(next.day, '2026-12-01');
  assert.equal(next.activity, 0);
  assert.equal(next.tasks.length, 5);
});

test('routine tasks, harbor requests, shards and gates accumulate activity up to 100 and unlock 4 claimable chests + check-in', () => {
  const save = freshSave();
  const day = '2026-11-30';
  const routine = ensureDailyRoutine(save.life, day);

  // Complete 2 routine tasks -> +40 activity
  const e1 = recordRoutineAction(save.life, routine.tasks[0].kind, routine.tasks[0].target, day);
  const e2 = recordRoutineAction(save.life, routine.tasks[1].kind, routine.tasks[1].target, day);
  assert.equal(e1.completedTasks.length, 1);
  assert.equal(e2.completedTasks.length, 1);
  assert.equal(save.life.dailyRoutine!.activity, 40);

  // Complete 1 harbor request (+15), 6 shards (+20), 2 gates (+30) -> capped at 100
  const reqs = todayRequests(save.life, day);
  addItem(save.life, reqs[0].item, reqs[0].count);
  assert.equal(deliver(save.life, day, reqs[0].id).ok, true);
  save.homeDaily = {date: day, gates: [1, 2], shards: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'], spots: []};

  assert.equal(syncDailyActivity(save, day), 100);
  // Idempotent re-sync does not exceed 100
  assert.equal(syncDailyActivity(save, day), 100);

  // Claim all 4 tiers; duplicates rejected
  const t25 = claimActivityTier(save.life, 25, day);
  assert.equal(t25.ok, true);
  assert.equal(claimActivityTier(save.life, 25, day).ok, false);

  const t50 = claimActivityTier(save.life, 50, day);
  assert.equal(t50.ok, true);
  assert.ok(t50.giftId && (save.life.bag[t50.giftId] ?? 0) >= 1);

  const t75 = claimActivityTier(save.life, 75, day);
  assert.equal(t75.ok, true);
  assert.equal(save.life.bag['bait-element'], 2);

  const t100 = claimActivityTier(save.life, 100, day);
  assert.equal(t100.ok, true);
  assert.equal(t100.checkedIn, true);
  assert.equal(save.life.checkIn?.totalDays, 1);

  // Reach 3 cumulative check-in days (no streak reset) and claim milestone
  save.life.checkIn!.totalDays = 3;
  const ms = claimCheckInMilestone(save.life, 3);
  assert.equal(ms.ok, true);
  assert.equal(ms.title, '初识凝露港');
  assert.equal(claimCheckInMilestone(save.life, 3).ok, false);

  const list = dailyChecklist(save, day);
  assert.equal(list.activities.find(a => a.id === 'gates')?.progress, '2 / 6');
  assert.equal(list.activities.find(a => a.id === 'shards')?.progress, '6 / 12');
  assert.equal(list.requests[0].done, true);
});
