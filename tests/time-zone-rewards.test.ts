import test, {afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {advanceRewards, bindRewards, gameDay, nextRewardTime, readRewardPeriod, rewardDay, setTimeZone, timeZone} from '../src/life/clock';
import {timeZoneOptions} from '../src/life/time-zones';
import {Save, SAVE_KEY} from '../src/game/save';
import {freshSave, mergeSaveData, migrateAndSanitizeSave} from '../src/game/save-codec';
import {GATE_SHELLS, SHARD_SHELLS} from '../src/game/home-rewards';
import {claimActivityTier, ensureDailyRoutine} from '../src/life/daily-routine';
import {deliver, today} from '../src/life/requests';
import {gather} from '../src/world-atlas/goods/collect';

const original = {now: Date.now, zone: timeZone(), storage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage')};
afterEach(() => {
  Date.now = original.now;
  bindRewards(undefined);
  setTimeZone(original.zone);
  if (original.storage) Object.defineProperty(globalThis, 'localStorage', original.storage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

function start(instant: string, zone: string) {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
    getItem: (k:string) => store.get(k) ?? null, setItem: (k:string,v:string) => store.set(k,v),
  }});
  Date.now = () => Date.parse(instant);
  assert.ok(setTimeZone(zone));
  return store;
}

test('claimed and unclaimed rewards survive every zone, a reload and a second gate settlement', () => {
  start('2026-12-31T10:30Z', 'Pacific/Kiritimati');
  let save = new Save();
  const gate = '1015-2003', food = 'local-beijing-douzhi';
  const day = rewardDay();
  assert.equal(day, '2027-01-01');
  const life = save.data.life;
  save.daily().spots = [1,2].map(n => ({id:'piece-'+n, area:'test', x:n, y:0, z:0, hint:''}));
  save.add('completed',gate);
  assert.ok(save.collectShard('piece-1'));
  ensureDailyRoutine(life).activity = 100;
  for (const tier of [25,50,100] as const) assert.ok(claimActivityTier(life,tier).ok);
  const request = today(life,day)[0];
  life.bag[request.item] = 2 * request.count;
  assert.ok(deliver(life,day,request.id).ok);
  assert.equal(gather(life,food),12);
  assert.ok(save.write().ok);
  const coins = life.coins, inventory = structuredClone(life.bag);
  for (const zone of timeZoneOptions(true)) {
    setTimeZone(zone.id);
    if (zone.id === 'Etc/GMT+12') {
      assert.equal(gameDay(),'2026-12-30');
      save = new Save();
    }
    const current = save.data.life;
    assert.equal(rewardDay(),day);
    assert.equal(save.daily().date,day);
    save.add('completed',gate);
    assert.equal(save.collectShard('piece-1'),false);
    for (const tier of [25,50,100] as const) assert.equal(claimActivityTier(current,tier).ok,false);
    assert.equal(current.checkIn?.totalDays,1);
    assert.equal(deliver(current,rewardDay(),request.id).ok,false);
    assert.equal(gather(current,food),0);
    assert.equal(current.coins,coins);
    assert.deepEqual(current.bag,inventory);
  }
  assert.ok(save.collectShard('piece-2'));
  assert.equal(save.data.life.coins, coins + SHARD_SHELLS);
  assert.ok(claimActivityTier(save.data.life,75).ok);
});

test('flying east cannot bring forward a reset, and the following day uses the new zone', () => {
  start('2026-11-30T18:20Z','America/Los_Angeles');
  const save = new Save();
  save.add('completed','1015-2003');
  setTimeZone('Asia/Shanghai');
  assert.equal(gameDay(),'2026-12-01');
  assert.equal(nextRewardTime(),Date.parse('2026-12-01T08:00Z'));
  Date.now = () => Date.parse('2026-12-01T07:59:59.999Z');
  save.add('completed','1015-2003');
  assert.equal(save.data.life.coins,GATE_SHELLS);
  Date.now = () => Date.parse('2026-12-01T08:00Z');
  save.add('completed','1015-2003');
  assert.equal(save.data.life.coins,2 * GATE_SHELLS);
  assert.equal(nextRewardTime(),Date.parse('2026-12-01T16:00Z'));
  setTimeZone('Pacific/Pago_Pago');
  save.add('completed','1015-2003');
  assert.equal(save.data.life.coins,2 * GATE_SHELLS);
  setTimeZone('Asia/Shanghai');
  Date.now = () => Date.parse('2026-12-01T16:00Z');
  assert.equal(save.daily().date,'2026-12-02');
  assert.deepEqual(save.daily().gates,[]);
});

test('westward travel and old saves cannot reopen a date already played', () => {
  const store = start('2026-12-31T18:00Z','America/Los_Angeles');
  const legacy = freshSave();
  legacy.homeDaily = {date:'2027-01-01', gates:[1], shards:['piece-1'], spots:[]};
  store.set(SAVE_KEY, JSON.stringify(legacy));
  const save = new Save();
  assert.equal(save.daily().date,'2027-01-01');
  assert.equal(nextRewardTime(),Date.parse('2027-01-02T08:00Z'));
  Date.now = () => Date.parse('2027-01-01T08:00Z');
  assert.deepEqual(save.daily().gates,[1]);
  Date.now = () => Date.parse('2027-01-02T08:00Z');
  assert.deepEqual(save.daily().gates,[]);
  assert.equal(save.daily('2027-01-01').date,'2027-01-02');
});

test('ordinary resets use real 23 and 25 hour days, and long absences do not bank resets', () => {
  start('2026-03-08T05:00Z','America/New_York');
  const spring = readRewardPeriod(undefined,Date.now());
  assert.equal(spring.resetAt-Date.now(),23*3600000);
  const fall = Date.parse('2026-11-01T04:00Z');
  assert.equal(advanceRewards(spring,fall),'2026-11-01');
  assert.equal(spring.resetAt-fall,25*3600000);
  assert.equal(advanceRewards(spring,spring.resetAt-1),'2026-11-01');
  assert.equal(advanceRewards(spring,spring.resetAt),'2026-11-02');
});

test('reading a backup never changes the active day and a stale merge never rolls it back', () => {
  start('2026-11-30T18:20Z','America/Los_Angeles');
  const save = new Save();
  const old = structuredClone(save.data);
  setTimeZone('Asia/Shanghai');
  const preview = migrateAndSanitizeSave({v:2,rewardPeriod:{day:'9999-14-32',resetAt:1}}).data;
  assert.equal(preview.rewardPeriod?.day,'2026-12-01');
  assert.equal(rewardDay(),'2026-11-30');
  Date.now = () => Date.parse('2026-12-01T08:00Z');
  save.daily();
  for (const pair of [[old,save.data],[save.data,old]]) {
    assert.equal(mergeSaveData(pair[0],pair[1]).rewardPeriod?.day,'2026-12-01');
  }
});
