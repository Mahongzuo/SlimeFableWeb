import type { Furniture, HouseLayout, Rect, HouseData } from './design';
export type Cut = { at: number; size: number; kind: 'door' | 'window' | 'arch'; style?: number };
export type Wall = {
  id: string;
  axis: 'x' | 'z';
  at: number;
  lo: number;
  hi: number;
  cuts: Cut[];
  color?: number;
};
export type Suite = Rect & { id: string; open: Cut[][]; color?: number; omit?: number[] };
export type Module = { room: Suite; items: Furniture[] };
export type Storey = {
  rooms: Suite[];
  walls: Wall[];
  changes: Record<string, Cut[]>;
  blank?: boolean;
  roof?: number;
  paint?: number;
  facades?: Record<string, number>;
};
export type Draft = { version: 1; levels: Record<number, Storey>; retreat?: number };
export const emptyFloor = (): Storey => ({ rooms: [], walls: [], changes: {} });
export function getFloor(data: HouseData, level: number) {
  const draft = (data.design.draft ??= { version: 1, levels: {} });
  return (draft.levels[level] ??= emptyFloor());
}
export function validCuts(v: Cut[]): boolean {
  return (
    Array.isArray(v) &&
    v.length <= 64 &&
    v.every(
      (c) =>
        c &&
        Number.isFinite(c.at) &&
        Math.abs(c.at) <= 40 &&
        Number.isFinite(c.size) &&
        c.size >= 0.35 &&
        c.size <= 8 &&
        ['door', 'window', 'arch'].includes(c.kind) &&
        (c.style === undefined || (Number.isInteger(c.style) && c.style >= 0 && c.style < 6))
    )
  );
}
const numbers = (...v: number[]) => v.every((n) => Number.isFinite(n) && Math.abs(n) <= 40);
const finish = (n?: number, max = 5) => n === undefined || (Number.isInteger(n) && n >= 0 && n <= max);
export function validRoom(r: Suite) {
  return (
    !!r &&
    finish(r.color) &&
    typeof r.id === 'string' &&
    numbers(r.x, r.z, r.w, r.d) &&
    Math.min(r.w, r.d) >= 1.6 &&
    Array.isArray(r.open) &&
    r.open.length === 4 &&
    r.open.every(validCuts) &&
    (!r.omit || (Array.isArray(r.omit) && r.omit.every((n) => [0, 1, 2, 3].includes(n))))
  );
}
export function validDraft(v: Draft) {
  return (
    !!v &&
    v.version === 1 &&
    v.levels &&
    typeof v.levels === 'object' &&
    (!v.retreat || (numbers(v.retreat) && v.retreat >= 0)) &&
    Object.entries(v.levels).every(
      ([i, l]) =>
        /^[0-4]$/.test(i) &&
        l &&
        finish(l.paint) &&
        (!l.facades || Object.entries(l.facades).every(([k, c]) => /^edge\d+$/.test(k) && finish(c))) &&
        finish(l.roof, 7) &&
        Array.isArray(l.rooms) &&
        l.rooms.length <= 48 &&
        l.rooms.every(validRoom) &&
        Array.isArray(l.walls) &&
        l.walls.length <= 120 &&
        l.walls.every(
          (w) =>
            w &&
            finish(w.color) &&
            typeof w.id === 'string' &&
            ['x', 'z'].includes(w.axis) &&
            numbers(w.lo, w.hi, w.at) &&
            w.hi > w.lo &&
            validCuts(w.cuts)
        ) &&
        l.changes &&
        Object.values(l.changes).every(validCuts)
    )
  );
}
export const round = (n: number) => Math.round(n * 1000) / 1000;
export function suiteEdges(r: Suite): Wall[] {
  return r.open.map((cuts, i) => {
    const horizontal = i % 2 === 0,
      center = horizontal ? r.x : r.z,
      span = (horizontal ? r.w : r.d) / 2;
    return {
      axis: horizontal ? 'x' : 'z',
      at: round((horizontal ? r.z : r.x) + ((i < 2 ? 1 : -1) * (horizontal ? r.d : r.w)) / 2),
      lo: round(center - span),
      hi: round(center + span),
      id: r.id + ':' + i,
      cuts: cuts.map((c) => ({ ...c, at: round(center + c.at) })),
      color: r.color,
    };
  });
}
export function suite(id: string, x: number, z: number, w: number, d: number): Suite {
  return { id, x, z, w, d, open: [[{ at: 0, size: Math.min(1.45, w - 0.34), kind: 'door' }], [], [], []] };
}
export function available(c: Cut, lo: number, hi: number, others: Cut[]) {
  return (
    c.at - c.size / 2 >= lo + 0.12 &&
    c.at + c.size / 2 <= hi - 0.12 &&
    others.every((o) => Math.abs(o.at - c.at) >= (o.size + c.size) / 2 + 0.24)
  );
}
export function interior(l: Storey) {
  const raw = [...l.rooms.flatMap((r) => suiteEdges(r).filter((_, i) => !r.omit?.includes(i))), ...l.walls];
  const merged: Wall[] = [];
  for (const w of raw) {
    const a = { ...w, cuts: w.cuts.slice() };
    for (let i = merged.length - 1; i >= 0; i--) {
      const b = merged[i];
      if (b.axis !== a.axis || Math.abs(b.at - a.at) > 0.001 || b.hi < a.lo - 0.001 || b.lo > a.hi + 0.001)
        continue;
      a.lo = Math.min(a.lo, b.lo);
      a.hi = Math.max(a.hi, b.hi);
      for (const c of b.cuts) if (available(c, a.lo, a.hi, a.cuts)) a.cuts.push(c);
      merged.splice(i, 1);
    }
    merged.push(a);
  }
  // The horizontal member owns the junction. Vertical members terminate at its side faces.
  return merged.flatMap((w) => {
    if (w.axis === 'x') return [w];
    let pieces = [w];
    for (const cross of merged.filter(
      (p) => p.axis === 'x' && p.lo <= w.at + 0.001 && p.hi >= w.at - 0.001
    )) {
      pieces = pieces.flatMap((a) =>
        cross.at < a.lo || cross.at > a.hi
          ? [a]
          : [
              { ...a, hi: cross.at - 0.08 },
              { ...a, lo: cross.at + 0.08 },
            ]
              .filter((s) => s.hi - s.lo > 0.01)
              .map((s) => ({ ...s, cuts: s.cuts.filter((c) => c.at >= s.lo && c.at <= s.hi) }))
      );
    }
    return pieces;
  });
}
export function wallRect(w: Wall): Rect {
  const a = w.axis === 'x',
    m = (w.lo + w.hi) / 2;
  return { x: a ? m : w.at, z: a ? w.at : m, w: a ? w.hi - w.lo : 0.16, d: a ? 0.16 : w.hi - w.lo };
}
export const inside = (r: Rect, p: { x: number; z: number }, margin = 0) =>
  Math.abs(p.x - r.x) <= r.w / 2 - margin + 0.0001 && Math.abs(p.z - r.z) <= r.d / 2 - margin + 0.0001;
export const overlap = (a: Rect, b: Rect, m = 0.001) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 - m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - m;
export function draftProblem(data: HouseData, plan: HouseLayout): string {
  const d = data.design,
    v = d.draft;
  if (!v) return '';
  if (!validDraft(v)) return 'invalid';
  if (
    v.retreat &&
    (d.shape ||
      d.round ||
      d.floors < 2 ||
      d.depth - v.retreat < Math.max(6, Math.ceil(d.height / 0.44) * 0.29 + 3.25))
  )
    return 'terrace';
  for (const [key, f] of Object.entries(v.levels)) {
    const i = +key,
      areas = plan.rooms.filter((a) => a.level === i);
    if (i >= d.floors) return 'level';
    const divider = plan.edges.find((w) => w.level === i && w.inside && w.id.startsWith('edge'));
    for (const r of f.rooms) {
      if (divider && overlap(r, wallRect(divider))) return 'divider';
      if (
        !areas.some(
          (a) =>
            Math.abs(r.x - a.x) + r.w / 2 <= a.w / 2 - 0.23 && Math.abs(r.z - a.z) + r.d / 2 <= a.d / 2 - 0.23
        )
      )
        return 'edge';
      if (f.rooms.some((t) => t !== r && overlap(t, r)) || plan.reserved.some((t) => overlap(t, r)))
        return 'clash';
    }
    for (const w of interior(f)) {
      const rect = wallRect(w);
      if (
        !areas.some(
          (a) =>
            Math.abs(rect.x - a.x) + rect.w / 2 <= a.w / 2 - 0.155 &&
            Math.abs(rect.z - a.z) + rect.d / 2 <= a.d / 2 - 0.155
        )
      )
        return 'edge';
      if (divider && overlap(rect, wallRect(divider))) return 'divider';
      if (plan.reserved.some((t) => overlap(rect, t))) return 'stairs';
      if (
        w.cuts.some(
          (c) =>
            !available(
              c,
              w.lo,
              w.hi,
              w.cuts.filter((t) => t !== c)
            )
        )
      )
        return 'cut';
    }
    for (const id of Object.keys(f.changes)) {
      const w = plan.edges.find((e) => e.level === i && e.id === id);
      if (w && !w.inside && i > 0)
        for (const c of f.changes[id]) {
          if (c.kind === 'window') continue;
          const side = w.at + (w.face >= 2 ? -0.4 : 0.4);
          for (const along of [c.at - c.size / 2, c.at, c.at + c.size / 2]) {
            if (
              !plan.parts.some(
                (t) =>
                  t.level === i &&
                  ['floor', 'deck'].includes(t.kind) &&
                  inside(t, w.axis === 'x' ? { x: along, z: side } : { x: side, z: along })
              )
            )
              return 'support';
          }
        }
      if (
        !w ||
        f.changes[id].some(
          (c) =>
            !available(
              c,
              w.lo,
              w.hi,
              f.changes[id].filter((t) => t !== c)
            )
        )
      )
        return 'cut';
    }
  }
  if (!plan.holes.some((h) => !h.level && h.door && h.exterior)) return 'entry';
  return '';
}
export function snapshotRoom(data: HouseData, level: number, r: Suite): Module {
  return {
    room: structuredClone({ ...r, x: 0, z: 0 }),
    items: data.items
      .filter((t) => !t.stored && t.floor === level && inside(r, t))
      .map((t) => ({ ...t, x: t.x - r.x, z: t.z - r.z, floor: 0 })),
  };
}
export function turnRoom(m: Module) {
  const r = m.room;
  [r.w, r.d] = [r.d, r.w];
  const open = r.open;
  r.open = [3, 0, 1, 2].map((i) => open[i].map((c) => ({ ...c, at: i % 2 ? c.at : -c.at })));
  if (r.omit) r.omit = r.omit.map((i) => (i + 1) % 4);
  for (const t of m.items) {
    [t.x, t.z] = [t.z, -t.x];
    t.turn = (t.turn + 1) % 4;
  }
}
