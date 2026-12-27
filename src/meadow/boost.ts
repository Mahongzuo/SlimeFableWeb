import {tx} from '../i18n/locale';
import { cue, wake } from './sound';
import { beijingDay } from '../life/clock';
import { CROPS, ITEMS } from '../life/catalog';
import { decideGiant, phase, estimate, stage, stages, growth } from '../life/farming';
import type { LifeData } from '../life/state';
import { SAVE_KEY, type Save } from '../game/save';
import type { FarmRegistry } from '../zones/farm-registry';
export const limit = 5;
export interface DailyCropBoost {
  day: string;
  used: number;
}
export function remaining(l: LifeData, t: number) {
  const today = beijingDay(t),
    r = l.dailyCropBoost;
  if (!r || r.day < today) return limit;
  if (r.day > today) return 0;
  return limit - Math.min(limit, Math.max(0, Math.floor(r.used) || 0));
}
export function eligible(l: LifeData, id: string, t: number) {
  const p = l.plots[id];
  if (!p || !CROPS[p.crop]) return false;
  const ph = phase(p, t);
  return ph === 'sprout' || ph === 'growing';
}
export function ripen(l: LifeData, id: string, t: number, random = Math.random) {
  const left = remaining(l, t);
  if (!left || !eligible(l, id, t)) return false;
  const p = l.plots[id]!;
  p.grown = CROPS[p.crop].growMs;
  p.ripeSince = t;
  p.dailyRipe = true;
  decideGiant(l, p, t, random);
  l.dailyCropBoost = { day: beijingDay(t), used: limit - left + 1 };
  l.cropRevision = (l.cropRevision ?? 0) + 1;
  l.cropChanges = { ...l.cropChanges, [id]: l.cropRevision };
  return true;
}
// A read/write transaction serializes tabs on HTTP previews without Web Locks.
// The actual save operation stays synchronous within the request callback.
async function exclusive(run: () => void) {
  if (navigator.locks) return navigator.locks.request(SAVE_KEY + '/ripen', run);
  await new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('slimefable-crop-queue', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('turn');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result,
        tx = db.transaction('turn', 'readwrite');
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
      tx.objectStore('turn').get(SAVE_KEY).onsuccess = () => run();
    };
  });
}
type Focus = { registry: FarmRegistry; id: string };
export function createBoostControl(save: Save, focus: () => Focus | undefined, notify: (s: string) => void) {
  const el = document.createElement('button');
  el.id = 'crop-boost';
  el.hidden = true;
  el.style.cssText =
    'position:fixed;visibility:visible!important;z-index:2147483001;left:50%;transform:translateX(-50%);bottom:max(18vh,76px);max-width:74vw;padding:9px 16px;border-radius:19px;border:2px solid #fff6cf;box-shadow:0 3px 10px #19382b49;color:#fff9d6;background:#256452;font:600 15px/1.5 system-ui;white-space:pre-line;touch-action:manipulation;pointer-events:auto!important';
  document.body.append(el);
  let pending = false;
  const current = () =>
    document.body.classList.contains('meal-open') || document.querySelector('dialog[open],.guide-modal')
      ? undefined
      : focus();
  function update() {
    const f = current(),
      t = Date.now(),
      l = save.data.life;
    if (!f || !eligible(l, f.id, t)) {
      el.hidden = true;
      return;
    }
    const p = l.plots[f.id]!,
      left = remaining(l, t),
      seconds = estimate(p, t);
    const text =
      ITEMS[CROPS[p.crop].crop].name +
      ' · ' +
      stages[stage(p, t)] +
      ' ' +
      Math.floor(growth(p, t) * 100) +
      '% · ' +
      (p.pollinated ? '已授粉 · ' : '') +
      (p.watered > t ? '湿润，约 ' + Math.floor(seconds / 60) + '分' + (seconds % 60) + '秒' : '缺水，生长暂停') +
      '\n' +
      (left ? '✦  U  立即催熟 · 今日剩余 ' + left + '/5' : tx('今日已用完 · 随每日奖励恢复'));
    if (el.textContent !== text) el.textContent = text;
    el.disabled = pending || !left;
    el.style.background = left ? '#256452' : '#6c746e';
    el.hidden = false;
  }
  async function activate() {
    const f = current();
    if (!f || pending || el.disabled || el.hidden) return;
    const old = save.data.life.plots[f.id];
    if (!old) return;
    pending = true;
    wake();
    const run = () => {
      save.syncFromStorage();
      const now = Date.now(),
        l = save.data.life,
        p = l.plots[f.id],
        active = current();
      if (
        active?.registry !== f.registry ||
        active.id !== f.id ||
        !p ||
        p.planted !== old.planted ||
        p.crop !== old.crop ||
        p.round !== old.round
      )
        return;
      const from = stage(p, now),
        before = { ...p },
        quota = l.dailyCropBoost,
        rev = l.cropRevision,
        changes = l.cropChanges,
        records = { ...l.records };
      if (!ripen(l, f.id, now)) return;
      if (!save.write().ok) {
        l.plots[f.id] = before;
        l.dailyCropBoost = quota;
        l.cropRevision = rev;
        l.cropChanges = changes;
        l.records = records;
        notify('保存失败，未扣催熟次数');
        return;
      }
      f.registry.showRipening(f.id, from);
      cue(p.giantKg ? 'giant' : 'ripen');
      notify(
        (p.giantKg ? '巨型 ' : '') +
          ITEMS[CROPS[p.crop].crop].name +
          '已成熟 · 按 F 或点按收获 · 今日剩余 ' +
          remaining(l, now) +
          '/5',
      );
    };
    try {
      await exclusive(run);
    } catch {
      notify('催熟同步出错，请刷新查看田地与剩余次数');
    } finally {
      pending = false;
      update();
    }
  }
  for (const ev of ['pointerdown', 'mousedown', 'touchstart']) el.addEventListener(ev, (e) => e.stopPropagation());
  el.onclick = (e) => {
    e.stopPropagation();
    void activate();
  };
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        e.code !== 'KeyU' ||
        el.hidden ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.isComposing ||
        (e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]')
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) void activate();
    },
    true,
  );
  return update;
}
