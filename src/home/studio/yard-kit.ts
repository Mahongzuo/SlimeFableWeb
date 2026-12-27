import { L, tx } from '../../i18n/locale';
import { houseId, readHouse } from '../houses/design';
import type { PlacedProp } from '../../life/state';
import { pathType, fenceType } from './courtyard';
import type { BrushPoint, StudioStroke } from './terrain';

export const say = (zh: string, en: string) => tx(L(zh, en));
export const eligibleStroke = (s: StudioStroke) =>
  pathType(s.type) || fenceType(s.type) || s.type === 'yard-platform';
export function transformPoint([x, z]: BrushPoint, dx: number, dz: number, yaw: number): BrushPoint {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return [dx + c * x + s * z, dz - s * x + c * z];
}
export function scatter(points: BrushPoint[], space: number, seed: number) {
  const result: { x: number; z: number; scale: number; yaw: number }[] = [];
  const roll = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const [x, z] of points) {
    if (result.length === 48) break;
    if (result.some((a) => Math.hypot(a.x - x, a.z - z) < space)) continue;
    result.push({ x, z, scale: 0.85 + roll() * 0.33, yaw: roll() * Math.PI * 2 });
  }
  return result;
}
export function exportYard(items: PlacedProp[], paths: StudioStroke[], cx: number, cz: number) {
  return JSON.stringify({
    v: 1,
    items: items.map((p) => ({
      itemId: p.itemId,
      x: p.x - cx,
      z: p.z - cz,
      scale: p.scale,
      yaw: p.yaw,
      width: p.width,
      depth: p.depth,
      wood: p.wood,
      deck: p.deck,
      chimney: p.chimney,
      ridgeRise: p.ridgeRise,
      house: p.house
        ? {
            design: p.house.design,
            items: p.house.items.map(({ kind, x, z, floor, turn, stored, support, sill, hanging }) => ({
              kind,
              x,
              z,
              floor,
              turn,
              stored,
              sill,
              hanging,
              parent: support ? p.house!.items.findIndex((f) => f.id === support) : undefined,
            })),
          }
        : undefined,
    })),
    paths: paths
      .filter(eligibleStroke)
      .map((s) => ({ type: s.type, w: s.w, p: s.p.map(([x, z]) => [x - cx, z - cz]) })),
  });
}
export function readYard(raw: string) {
  if (raw.length > 160000) throw Error('size');
  const { v, items, paths } = JSON.parse(raw, (key, value) => {
    if (
      key === '__proto__' ||
      key === 'prototype' ||
      key === 'constructor' ||
      (typeof value === 'number' && !Number.isFinite(value)) ||
      (typeof value === 'string' && (value.length > 128 || /[<>"'&]/.test(value)))
    )
      throw Error('value');
    return value;
  });
  if (
    v !== 1 ||
    !Array.isArray(items) ||
    !Array.isArray(paths) ||
    items.length + paths.length === 0 ||
    items.length > 96 ||
    paths.length > 48
  )
    throw Error('count');
  const valid = (n: number, max = 96) => Number.isFinite(n) && Math.abs(n) <= max;
  const props: PlacedProp[] = items.map((p: PlacedProp) => {
    if (
      !p ||
      typeof p.itemId !== 'string' ||
      !valid(p.x) ||
      !valid(p.z) ||
      !valid(p.yaw, 10000) ||
      !valid(p.scale, 1.5) ||
      p.scale < 0.7
    )
      throw Error('placement');
    const prop: PlacedProp = {
      id: crypto.randomUUID(),
      x: p.x,
      z: p.z,
      y: 0,
      scale: p.scale,
      yaw: p.yaw,
      itemId: p.itemId,
    };
    if (p.itemId === houseId) {
      if (!Array.isArray(p.house?.items) || p.house.items.length > 150 || p.scale !== 1) throw Error('house');
      const ids = p.house.items.map(() => crypto.randomUUID());
      const house = readHouse({
        design: p.house.design,
        items: p.house.items.map((f, i) => {
          const { kind, x, z, floor, turn, stored } = f,
            parent = (f as { parent?: number }).parent;
          if (
            typeof kind !== 'string' ||
            !Number.isInteger(floor) ||
            floor < 0 ||
            !Number.isInteger(turn) ||
            turn < 0 ||
            !valid(x) ||
            !valid(z) ||
            !valid(floor, 4) ||
            !valid(turn, 3) ||
            typeof stored !== 'boolean'
          )
            throw Error('item');
          if (parent !== undefined && (!Number.isInteger(parent) || !ids[parent] || parent === i))
            throw Error('parent');
          if (f.hanging !== undefined && (!valid(f.hanging, 1.28) || f.hanging < 0.35 || kind !== 'painting'))
            throw Error('height');
          return {
            id: ids[i],
            kind,
            x,
            z,
            floor,
            turn,
            stored,
            sill: f.sill === true || undefined,
            hanging: f.hanging,
            support: parent !== undefined ? ids[parent] : undefined,
          };
        }),
      });
      if (
        !house ||
        house.recovery ||
        house.items.length !== p.house.items.length ||
        house.items.some((item,i) => {
          const source = p.house!.items[i] as {stored:boolean; parent?:number};
          return source.stored!==item.stored || (source.parent!==undefined && item.support!==ids[source.parent]);
        }) ||
        house.design.width !== p.house.design.width ||
        house.design.depth !== p.house.design.depth ||
        house.design.round !== p.house.design.round ||
        house.design.radius !== p.house.design.radius
      )
        throw Error('plan');
      prop.house = house;
      prop.width = house.design.width;
      prop.depth = house.design.depth;
    } else {
      for (const k of ['width', 'depth', 'ridgeRise'] as const)
        if (p[k] !== undefined) {
          if (!valid(p[k]!, k === 'ridgeRise' ? 4 : 36) || p[k]! < 0.35) throw Error('bounds');
          prop[k] = p[k];
        }
      if (p.wood && ['cedar', 'pale', 'dark'].includes(p.wood)) prop.wood = p.wood;
      if (typeof p.deck === 'boolean') prop.deck = p.deck;
      if (typeof p.chimney === 'boolean') prop.chimney = p.chimney;
    }
    return prop;
  });
  if (props.filter((p) => p.house).length > 1) throw Error('houses');
  const strokes = paths.map((s: StudioStroke) => {
    if (
      !eligibleStroke(s) ||
      !valid(s.w, 7) ||
      s.w < 0.55 ||
      !Array.isArray(s.p) ||
      !s.p.length ||
      s.p.length > 400 ||
      !s.p.every((a) => Array.isArray(a) && a.length === 2 && valid(a[0]) && valid(a[1]))
    )
      throw Error('path');
    return { type: s.type, w: s.w, p: s.p };
  }) as Pick<StudioStroke, 'type' | 'w' | 'p'>[];
  return { props, strokes };
}

export class YardPanel {
  private el = document.createElement('section');
  private status = document.createElement('output');
  private field = document.createElement('textarea');
  get raw() {
    return this.field.value;
  }
  set raw(v: string) {
    this.field.value = v;
    this.field.hidden = false;
    this.field.select();
  }
  note(s: string) {
    this.status.textContent = s;
  }
  suspend(on: boolean) {
    this.el.hidden = on;
  }
  close() {
    this.el.remove();
  }
  constructor(run: (cmd: string) => void) {
    const box = this.el;
    box.className = 'yard-kit';
    box.dataset.i18nSkip = '';
    const btn = (id: string, zh: string, en: string) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = say(zh, en);
      b.dataset.kit = id;
      b.onclick = () => run(id);
      box.append(b);
    };
    btn('pick', '吸管', 'Pick');
    btn('paint', '沿线种植', 'Scatter');
    btn('select', '多选', 'Select');
    btn('grid', '网格', 'Grid');
    btn('motion', '动效', 'Motion');
    btn('help', 'F1 帮助', 'F1 Help');
    btn('exit', '关闭', 'Close');
    box.append(document.createElement('hr'));
    btn('move', '整组搬移', 'Move');
    btn('copy', '复制到…', 'Copy to…');
    btn('rotate', '转 15°', 'Turn 15°');
    btn('export', '导出', 'Export');
    btn('import', '导入', 'Import');
    this.field.placeholder = say('粘贴庭院 JSON，点导入后选位置', 'Paste JSON, tap Import, then pick a site');
    this.field.rows = 2;
    box.append(this.field, this.status);
    btn('apply', '确认整批', 'Apply batch');
    btn('reset', '重选', 'Reset');
    document.body.append(box);
  }
}
