import type { Vec } from '../../slime/types';
export interface AtlasSave {
  lit: string[];
  seen: string[];
  favorites: string[];
  recent: string[];
  last: Record<string, Vec>;
  districts: Record<string, string>;
}
export function atlasSave(s?: Partial<AtlasSave>): AtlasSave {
  const strings = (a?: string[]) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string'))] : []);
  return {
    lit: strings(s?.lit),
    seen: strings(s?.seen),
    favorites: strings(s?.favorites),
    recent: strings(s?.recent).slice(0, 12),
    last: Object.fromEntries(
      Object.entries(s?.last ?? {}).filter(
        ([, v]) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite),
      ),
    ),
    districts: Object.fromEntries(
      Object.entries(s?.districts ?? {}).filter(
        ([k, v]) => /^world-slices\/vol\d+\/[a-z0-9-]+$/.test(k) && typeof v === 'string',
      ),
    ),
  };
}
export function mergeAtlas(a?: AtlasSave, b?: AtlasSave) {
  const x = atlasSave(a),
    y = atlasSave(b);
  return {
    ...x,
    districts: { ...y.districts, ...x.districts },
    lit: [...new Set([...x.lit, ...y.lit])],
    seen: [...new Set([...x.seen, ...y.seen])],
    last: { ...y.last, ...x.last },
  };
}
