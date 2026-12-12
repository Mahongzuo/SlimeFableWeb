import {cityKeys,combineShadows,readShadows,type Shadows} from '../china/progress';
import {keys as usKeys, readTape, combineTape, type Tape} from '../ninth/progress';
import type { Vec } from '../../slime/types';
import { atlasCourses,courseRegion } from '../core/classic';
export interface ClassicScore { first: number; best: number }
export function recordClassic(previous: ClassicScore | undefined, seconds:number): ClassicScore {
  return {first:previous?.first ?? seconds, best:Math.min(previous?.best ?? seconds,seconds)};
}
export type CityProgress = { step: number; elapsed: number; completions: number; best: number };
export const newCityProgress = (): CityProgress => ({ step: 0, elapsed: 0, completions: 0, best: 0 });
export interface AtlasSave {
  ninth?:Tape;
  shadows?:Shadows;
  classic?: Record<string, ClassicScore>;
  cities?: Record<string, CityProgress>;
  lit: string[];
  seen: string[];
  favorites: string[];
  recent: string[];
  last: Record<string, Vec>;
  districts: Record<string, string>;
}
export function atlasSave(s?: Partial<AtlasSave>): AtlasSave {
  const strings = (a?: string[]) =>
    Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string'))] : [];
  return {
    ...(s?.ninth?{ninth:readTape(s.ninth)}:{}),
    ...(s?.shadows?{shadows:readShadows(s.shadows)}:{}),
    classic: Object.fromEntries(atlasCourses.flatMap(c=>{
      const key=courseRegion(c)+'/'+c.key, score=s?.classic?.[key];
      return score && [score.first,score.best].every(n=>Number.isFinite(n)&&n>0)
        ? [[key,recordClassic({first:score.first,best:score.first},score.best)]] : [];
    })),
    cities: Object.fromEntries(
      Object.entries(s?.cities ?? {}).flatMap(([key, v]) => {
        if (![...cityKeys, ...usKeys].includes(key) || !v) return [];
        const positive = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);
        return [
          [
            key,
            {
              step: Math.min(4, Math.floor(positive(v.step))),
              elapsed: positive(v.elapsed),
              completions: Math.floor(positive(v.completions)),
              best: positive(v.best),
            },
          ],
        ];
      }),
    ),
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
    ...(x.ninth||y.ninth?{ninth:combineTape(x.ninth,y.ninth)}:{}),
    ...(x.shadows||y.shadows?{shadows:combineShadows(x.shadows,y.shadows)}:{}),
    classic: Object.fromEntries([...new Set([...Object.keys(x.classic!),...Object.keys(y.classic!)])].map(k=>{
      const left=x.classic![k], right=y.classic![k];
      return [k,left && right ? recordClassic(left,right.best) : left ?? right];
    })),
    cities: Object.fromEntries(
      [...new Set([...Object.keys(x.cities!), ...Object.keys(y.cities!)])].map((key) => {
        const a = x.cities![key],
          b = y.cities![key];
        if (!a || !b) return [key, a ?? b];
        const latest =
          a.completions === b.completions
            ? a.step >= b.step
              ? a
              : b
            : a.completions > b.completions
              ? a
              : b;
        return [key, { ...latest, best: a.best && b.best ? Math.min(a.best, b.best) : a.best || b.best }];
      }),
    ),
    districts: { ...y.districts, ...x.districts },
    lit: [...new Set([...x.lit, ...y.lit])],
    seen: [...new Set([...x.seen, ...y.seen])],
    last: { ...y.last, ...x.last },
  };
}
