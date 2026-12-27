import { inWing } from './round-wing';
import { clearLine } from './activities';
import { layout, type HouseData, type Furniture } from './design';
import { L, tx } from '../../i18n/locale';

export function themeAt(home: HouseData, f: Furniture, plan = layout(home.design)) {
  if (f.stored) return '';
  const near = home.items.filter(
    (o) => !o.stored && o.floor === f.floor && clearLine(plan, f.floor, f, o, true)
  );
  const has = (...k: string[]) => near.some((t) => k.includes(t.kind));
  if (f.kind === 'table' && has('chair', 'cushions') && has('lamp', 'screen')) return 'tea';
  if (
    f.kind === 'desk' &&
    has('shelf') &&
    has('lamp') &&
    (inWing(plan.wing, f.x, f.z) ||
      plan.holes.some(
        (t) => t.exterior && !t.door && t.level === f.floor && clearLine(plan, f.floor, f, t, true)
      ))
  )
    return 'study';
  if (f.kind === 'bed' && has('lamp', 'hearth') && has('table', 'lowTable', 'dining')) return 'inn';
  if (f.kind === 'nest' && has('bowl') && has('bonsai', 'peony', 'plum')) return 'pet';
  return '';
}
export function roomTitle(id: string) {
  const themes = {
    tea: L('雅致茶室', 'Tea room'),
    study: L('观星书斋', 'Study'),
    inn: L('暖炉客栈', 'Guest room'),
    pet: L('萌宠暖窝', 'Pet nook'),
  };
  return id ? tx(themes[id as keyof typeof themes]) : '';
}
export function stamps(home: HouseData, level: number) {
  const plan = layout(home.design);
  return [
    ...new Set(
      home.items
        .filter((f) => !f.stored && f.floor === level && ['desk', 'table', 'bed', 'nest'].includes(f.kind))
        .map((f) => roomTitle(themeAt(home, f, plan)))
        .filter(Boolean)
    ),
  ].join(' · ');
}
