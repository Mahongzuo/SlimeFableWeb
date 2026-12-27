import {beijingDay} from '../../life/clock';
import { type LifeData, takeItem, type PlacedProp } from '../../life/state';
import {arcHit} from './round-wing';
import { grantBuff } from '../../life/cooking';
import { type Furniture, type HouseLayout, layout } from './design';
import type { Vec } from '../../slime/types';
import { gap } from './guest-path';
import { platformCells, yardItem } from '../studio/courtyard';
export type Fixture = {
  id: string;
  point: Vec;
  kind: string;
  floor: number;
  home?: PlacedProp;
  item?: Furniture;
  windows: boolean;
  path: Vec;
  blockedBy: string;
  plan?: HouseLayout;
};
// Endpoints are in the house's local frame. A doorway permits interaction, glass never does.
export function clearLine(
  plan: HouseLayout,
  floor: number,
  a: { x: number; z: number },
  b: { x: number; z: number },
  sameRoom = false,
) {
  if(plan.wing&&arcHit(plan.wing,a,{x:b.x-a.x,z:b.z-a.z},t=>t<.999))return false;
  for (const w of plan.edges) {
    if (w.level !== floor) continue;
    const normal = w.axis === 'x' ? 'z' : 'x',
      span = w.axis,
      delta = b[normal] - a[normal];
    if (Math.abs(delta) < 0.00001) continue;
    const at = (w.at - a[normal]) / delta;
    if (at < 0.001 || at > 0.999) continue;
    const cross = a[span] + at * (b[span] - a[span]);
    if (
      cross >= w.lo &&
      cross <= w.hi &&
      (sameRoom || !w.cuts.some((t) => t.kind !== 'window' && Math.abs(t.at - cross) < t.size / 2))
    )
      return false;
  }
  return true;
}
export function canInteract(p: Vec, f: Fixture) {
  if (!f.item || !f.home || !f.plan) return true;
  const x = p[0] - f.home.x,
    z = p[2] - f.home.z,
    c = Math.cos(f.home.yaw),
    s = Math.sin(f.home.yaw);
  return clearLine(f.plan, f.floor, { x: x * c - z * s, z: x * s + z * c }, f.item);
}
export function activities(life: LifeData, ground: (x: number, z: number) => number | null) {
  const list: Fixture[] = [],
    h = life.home!;
  for (const p of h.placed)
    if (p.house) {
      const plan = layout(p.house.design),
        c = Math.cos(p.yaw),
        s = Math.sin(p.yaw),
        H = p.house.design.height;
      const world = (x: number, z: number, l: number): Vec => [
        p.x + c * x + s * z,
        p.y + plan.rise + H * l,
        p.z - s * x + c * z,
      ];
      let n = plan.parts.length;
      for (const item of p.house.items)
        if (!item.stored) {
          const floor = item.floor,
            entry = plan.holes.find((a) => a.exterior && a.door && a.level === 0 && a.face === 0);
          list.push({
            home: p,
            item,
            plan,
            id: p.id + '-' + n,
            blockedBy: p.id + '-furniture' + n++,
            point: world(item.x, item.z, floor),
            kind: item.kind,
            floor,
            windows:
              item.kind === 'desk' &&
              plan.holes.some(
                (a) => a.level === floor && !a.door && a.exterior && clearLine(plan, floor, item, a, true),
              ),
            path: world(entry?.x ?? 0, p.house.design.depth / 2 + 3, 0),
          });
        }
    }
  const cells = platformCells(h.strokes ?? []);
  for (const s of h.strokes ?? []) {
    const kind = yardItem(s.type);
    if (!kind) continue;
    const [x, z] = s.p[0],
      y = cells.get(Math.floor(x) + ',' + Math.floor(z))?.level ?? ground(x, z) ?? 0;
    list.push({
      id: s.id,
      kind,
      point: [x, y, z],
      floor: 0,
      blockedBy: 'yard-item-' + s.id,
      windows: false,
      path: [x, y, z + 3],
    });
  }
  return list;
}
export function nearby(list: Fixture[], a: Fixture, kind: string, distance = 3.5) {
  return list
    .filter(
      (p) =>
        p.home === a.home &&
        p.floor === a.floor &&
        p.kind === kind &&
        gap(p.point, a.point) <= distance &&
        (!a.plan || !p.item || !a.item || clearLine(a.plan, a.floor, a.item, p.item, true)),
    )
    .sort((p, q) => gap(a.point, p.point) - gap(a.point, q.point));
}
export function pour(life: LifeData, petId: string | undefined, ingredient: string, now: number) {
  if (ingredient && (!['crop-tea', 'forage-lotus-dew'].includes(ingredient) || !takeItem(life, ingredient)))
    return false;
  const pal = life.home?.ranch?.animals.find((a) => a.id === petId),
    key = 'cottage-tea-' + beijingDay(now);
  if (pal && !life.records[key]) {
    pal.affection = Math.min(500, pal.affection + 20);
    pal.mood = 100;
    life.records[key] = 1;
  }
  const name = ingredient ? '🍵 玉露茗茶' : '🍵 清心草茶',
    duration = (ingredient ? 15 : 8) * 60_000;
  grantBuff(life, 'fishing_bar', name, duration, 'cottage-table', now);
  grantBuff(life, 'glide_lift', name, duration, 'cottage-table', now);
  return true;
}
