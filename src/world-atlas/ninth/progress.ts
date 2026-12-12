import type { AtlasSave } from '../persistence/state';

export const towns = [
  'new-york',
  'chicago',
  'miami',
  'new-orleans',
  'las-vegas',
  'los-angeles',
  'san-francisco',
  'seattle',
];
export const keys = towns.map((t) => 'world-slices/vol05/' + t);
export interface Tape {
  order: number[];
  melody: number;
  bpm: number;
  beats: number[];
  edition: number;
  walks: number[];
  visits: Record<string, number>;
  heard: boolean;
  display: boolean;
}
export function readTape(value?: Partial<Tape>): Tape {
  const order = value?.order;
  const visits = Object.entries(value?.visits ?? {}).filter(
    ([k, n]) => /^[0-7]-[0-4]$/.test(k) && Number.isSafeInteger(n) && n > 0,
  );
  return {
    order:
      Array.isArray(order) &&
      order.length === 8 &&
      new Set(order).size === 8 &&
      order.every((i) => Number.isInteger(i) && i >= 0 && i < 8)
        ? order.slice()
        : towns.map((_, i) => i),
    melody: value?.melody === 1 ? 1 : 0,
    bpm: value?.bpm === 112 ? 112 : 88,
    beats: Array.isArray(value?.beats) ? value.beats.filter((i) => [0, 1, 2].includes(i)).slice(0, 8) : [],
    edition: Number.isSafeInteger(value?.edition) && value!.edition! > 0 ? value!.edition! : 0,
    walks: towns.map((_, i) => {
      const n = value?.walks?.[i] ?? 0;
      return Number.isInteger(n) && n >= 0 && n <= 7 ? n : 0;
    }),
    visits: Object.fromEntries(visits),
    heard: value?.heard === true,
    display: value?.display === true,
  };
}
export function combineTape(a?: Tape, b?: Tape) {
  const x = readTape(a),
    y = readTape(b),
    base = y.edition > x.edition ? y : x;
  const visits = { ...x.visits };
  for (const [k, n] of Object.entries(y.visits)) visits[k] = Math.max(visits[k] ?? 0, n);
  return {
    ...base,
    walks: x.walks.map((n, i) => Math.max(n, y.walks[i])),
    visits,
    heard: x.heard || y.heard,
  };
}
// A completion is the master recording. Old hoops and brass saves already own it.
export function recorded(s: AtlasSave, i: number) {
  return (s.cities?.[keys[i]]?.completions ?? 0) > 0;
}
export function count(s: AtlasSave) {
  return towns.filter((_, i) => recorded(s, i)).length;
}
