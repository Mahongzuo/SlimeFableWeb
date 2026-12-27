const key = 'slimefable.timezone.v1';
const fallback = 'Asia/Shanghai';

function formatter(zone: string) {
  return new Intl.DateTimeFormat('en-US', {timeZone: zone, timeZoneName: 'longOffset'});
}

function readOffset(fmt: Intl.DateTimeFormat, now: number) {
  const name = fmt.formatToParts(now).find(part => part.type === 'timeZoneName')!.value;
  if (name === 'GMT') return 0;
  const m = /^GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!m) throw new RangeError(name);
  return (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]);
}

export const zoneOffset = (zone: string, now: number) => readOffset(formatter(zone), now);
export function offsetLabel(minutes: number) {
  const n = Math.abs(minutes);
  return 'UTC' + (minutes < 0 ? '-' : '+') + String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
}

let choice = 'auto';
let selected: Intl.DateTimeFormat | undefined;
let lastMinute = NaN, offset = 0;
export const timeZone = () => choice;

function useZone(zone: string) {
  try {
    const fmt = zone === 'auto' ? undefined : formatter(zone);
    if (fmt) readOffset(fmt, Date.now());
    selected = fmt;
    choice = zone;
    lastMinute = NaN;
    return true;
  } catch { return false; }
}

if (typeof window === 'undefined') useZone(fallback); // Deterministic offline tools and fixtures.
else {
  try { useZone(localStorage.getItem(key) || 'auto'); } catch { /* Storage is optional. */ }
}

export function setTimeZone(zone: string) {
  if (!useZone(zone)) return false;
  try { localStorage.setItem(key, zone); } catch { /* Keep the session preference. */ }
  return true;
}

// Shared by the renderer and daily systems. Only resolve the offset once per UTC minute.
export function clockOffset(now = Date.now()) {
  const minute = Math.floor(now / 60000);
  if (minute !== lastMinute) {
    offset = selected ? readOffset(selected, now) : -new Date(now).getTimezoneOffset();
    lastMinute = minute;
  }
  return offset;
}

/** Civil fields read with UTC getters. Never use this shifted value for elapsed time. */
export const civilTime = (now = Date.now()) => now + clockOffset(now) * 60000;
export const clockMinute = (now = Date.now()) => Math.floor(civilTime(now) / 60000) % 1440;
export const gameDay = (now = Date.now()) => new Date(civilTime(now)).toISOString().slice(0, 10);

export interface RewardPeriod {
  day: string;
  startedAt: number;
  /** Earliest rollover, in real milliseconds. Changing the display zone cannot move this earlier. */
  resetAt: number;
}

const dayMs = 86400000;
export function validDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const t = Date.parse(value);
  return Number.isFinite(t) && new Date(t).toISOString().startsWith(value);
}

/** First instant after this civil date. DST can skip midnight or change the offset during the day. */
function midnightAfter(day: string) {
  const target = Date.parse(day) + dayMs;
  const guess = target - clockOffset(target) * 60000;
  if (civilTime(guess) === target && civilTime(guess - 1) < target) return guess;
  let lo = target - dayMs, hi = target + dayMs;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (civilTime(mid) < target) lo = mid;
    else hi = mid;
  }
  return hi;
}

export function readRewardPeriod(saved: RewardPeriod | undefined, now: number, legacyDays: unknown[] = []): RewardPeriod {
  if (saved && validDay(saved.day) && Number.isSafeInteger(saved.resetAt)) {
    const end = Date.parse(saved.day) + dayMs;
    if (Math.abs(saved.resetAt - end) <= 14 * 3600000 &&
        Number.isSafeInteger(saved.startedAt) && saved.startedAt < saved.resetAt) {
      const copy = {day: saved.day, startedAt: saved.startedAt, resetAt: saved.resetAt};
      advanceRewards(copy, now);
      return copy;
    }
  }
  // On upgrade, keep recent receipts even if the player is already west of the saved date.
  let day = gameDay(now);
  for (const prior of legacyDays) {
    if (validDay(prior) && prior > day && Date.parse(prior) <= now + 14 * 3600000) day = prior;
  }
  return {day, startedAt: now, resetAt: midnightAfter(day)};
}

export function advanceRewards(period: RewardPeriod, now = Date.now()) {
  if (now >= period.resetAt) {
    const local = gameDay(now);
    if (local > period.day) {
      period.day = local;
      period.startedAt = now;
    }
    // If travel took us west, wait for the first date we haven't played yet.
    period.resetAt = midnightAfter(period.day);
  }
  return period.day;
}

// Each game page has one active island. Only live saves bind here, never backup previews or disk reads.
let active: RewardPeriod | undefined;
export function bindRewards(period: RewardPeriod | undefined) { active = period; }
export function rewardDay(instant?: number) {
  const now = instant ?? Date.now();
  // Historical queries (e.g. ledger entries) predate the active reward period.
  if (!active || (instant !== undefined && instant < active.startedAt)) return gameDay(now);
  return advanceRewards(active, now);
}
export function nextRewardTime(now = Date.now()) {
  const day = rewardDay(now);
  return Math.max(active?.resetAt ?? 0, midnightAfter(day));
}
// Existing daily gameplay hooks all share the reward calendar.
export {rewardDay as beijingDay};
