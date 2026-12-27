import test, {afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {clockMinute, clockOffset, gameDay, setTimeZone, timeZone} from '../src/life/clock';
import {timeZoneOptions} from '../src/life/time-zones';
import {realToday} from '../src/game/calendar';
import {HomeClimate} from '../src/home/climate';
import {harvestDay} from '../src/world-atlas/goods/collect';

const initial = timeZone();
afterEach(() => { setTimeZone(initial); });

test('changing zones in one frame updates calendar, sky, and harvest but preserves a fixed sun', () => {
  const now = Date.parse('2026-12-31T18:20:00Z');
  setTimeZone('America/Los_Angeles');
  const climate = new HomeClimate(now);
  climate.setTime(720);
  climate.update(0, now);
  const day = harvestDay(now);
  assert.equal(climate.sky.date, '2026-12-31');
  assert.equal(clockMinute(now), 620);
  assert.deepEqual(realToday(new Date(now)), {id:'1231', year:2026, weekday:'星期四'});
  setTimeZone('Asia/Shanghai');
  climate.update(0, now);
  assert.equal(climate.sky.date, '2027-01-01');
  assert.equal(gameDay(now), climate.sky.date);
  assert.equal(harvestDay(now), day + 1);
  assert.deepEqual(realToday(new Date(now)), {id:'0101', year:2027, weekday:'星期五'});
  assert.equal(climate.minute, 720);
  assert.equal(climate.sky.daylight, 1);
  climate.setTime(null);
  climate.update(0, now);
  assert.equal(climate.sky.daylight, 0);
  assert.equal(clockMinute(now), 140);
});

test('New York skips and repeats the right hour without changing the reward day', () => {
  setTimeZone('America/New_York');
  for (const [at, minute] of [['2026-03-08T07:00Z', 180], ['2026-11-01T06:00Z', 60]] as const) {
    const now = Date.parse(at);
    assert.equal(clockMinute(now - 1), 119);
    assert.equal(clockMinute(now), minute);
    assert.equal(gameDay(now - 1), gameDay(now));
  }
});

test('fractional offsets, rejected input and device mode', () => {
  const now = Date.parse('2026-02-28T18:15Z');
  setTimeZone('Asia/Kathmandu');
  assert.equal(setTimeZone('Bad/Zone'), false);
  assert.equal(gameDay(now - 1), '2026-02-28');
  assert.equal(gameDay(now), '2026-03-01');
  assert.equal(clockMinute(now), 0);
  setTimeZone('Asia/Kolkata');
  assert.equal(clockMinute(now), 1425);
  setTimeZone('auto');
  assert.equal(clockOffset(now), -new Date(now).getTimezoneOffset());
});

test('representative places are ordered by current offset in both languages', () => {
  const now = Date.UTC(2026, 6, 1);
  const zh = timeZoneOptions(false, now), en = timeZoneOptions(true, now);
  assert.equal(zh[0].id, 'auto');
  assert.deepEqual(zh.map(o => o.id), en.map(o => o.id));
  assert.equal(new Set(zh.map(o => o.id)).size, zh.length);
  assert.ok(zh.slice(2).every((o, i) => o.offset >= zh[i + 1].offset));
  assert.match(zh.find(o => o.id === 'Asia/Shanghai')!.label, /UTC\+08:00.*中国 · 北京/);
  assert.match(en.find(o => o.id === 'America/New_York')!.label, /UTC-04:00.*US · New York/);
  assert.ok(en.every(o => !/[\u4e00-\u9fff]/.test(o.label)));
});
