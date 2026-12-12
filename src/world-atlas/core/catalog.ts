import { volumes as source } from '../series/world-slices';
import type { Box, Vec } from '../../slime/types';
import { locale } from '../../i18n/locale';
import { arrivalPoint } from './anchor-sites';
import { courseFor } from './classic';
export type Label = { zh: string; en: string };
export type Point = Label & {
  key: string;
  kind: 'main' | 'beacon' | 'poi';
  approach?: number;
  pitch?: number;
  x: number;
  z: number;
};
export type Region = Label & {
  id: string;
  n: number;
  i: number;
  eye: number[];
  target: number[];
  points: readonly Point[];
  art: { glow: string; stone: string; sides: number; crest?: string };
  boxes: Box[];
  building?: {
    plots?: readonly { x: number; z: number; size: number }[];
    protected?: readonly { x: number; z: number; radius: number; reason: Label }[];
  };
  water?: readonly { minX: number; maxX: number; minZ: number; maxZ: number; level: number | null }[];
  ecology?: { forage: readonly [string, ...string[]] };
  activities?: { spar?: 'phoebe' | 'guardian' | 'florolo' };
};
export const volumes: (Label & { n: number; regions: Region[] })[] = source.map(volume => ({
  ...volume, regions: volume.regions.map(region => {
    const course = courseFor(region.id);
    const points = region.points.map(p => arrivalPoint(region.id, p));
    if (!course) return { ...region, points };
    const [zh,en] = course.title, [x,z] = course.origin;
    return {...region, points:[...points,{key:course.key, kind:'poi' as const, zh,en,x,z}]};
  }),
}));
const shelfOrder = [3, 5, 1, 2, 4];
export const shelfNumber = (volume: number) => shelfOrder.indexOf(volume) + 1;
export const shelfVolumes = [...volumes].sort((a, b) => shelfNumber(a.n) - shelfNumber(b.n));
export const regions = volumes.flatMap((v) => v.regions);
export const tr = (zh: string, en: string) => (locale() === 'en' ? en : zh);
export const name = (a: Label) => tr(a.zh, a.en);
export const id = (r: Region, p: Point) => r.id + '/' + p.key;
export const radius = (n: number) => (n === 5 ? 3500 : 2200);
export const inside = (r: Region, x: number, z: number, m = 0) =>
  x > 24 + m && Math.hypot(x, z) < radius(r.n) - m && Math.abs(z) + m < x * Math.tan(Math.PI / 8);
export function rebase(p: Vec, from: number, to: number, offset: number): Vec {
  const a = ((to - from) * Math.PI) / 4,
    c = Math.cos(a),
    s = Math.sin(a);
  return [(p[0] + offset) * c + p[2] * s - offset, p[1], -(p[0] + offset) * s + p[2] * c];
}
// The approach runs from the base through the landing to the initial camera.
export function approachDistance(x: number, z: number, bx: number, bz: number, yaw: number, main: boolean) {
  const dx = x - bx,
    dz = z - bz,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  const t = Math.max(0, Math.min(main ? 14 : 8.3, dx * c + dz * s));
  return Math.hypot(dx - t * c, dz - t * s);
}
export type Site = { p: Point; x: number; y: number; z: number; land: Vec; valid: boolean };
