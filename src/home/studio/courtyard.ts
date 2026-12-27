import type { BrushPoint, StudioStroke } from './terrain';
import { furnishings } from '../houses/furniture';
export const yardKinds = ['table', 'cushions', 'bowl', 'nest'] as const;
export const yardItem = (type: string) => yardKinds.find((k) => 'yard-' + k === type);
export const pathType = (type: string) => type === 'stonepath' || type === 'dirtpath';
export const fenceType = (type: string) => type === 'fence' || type === 'courtyard-wall';
export type Gate = { from: number; to: number };
export function gates(wall: StudioStroke, strokes: StudioStroke[], active?: (x: number, z: number) => boolean) {
  if (Array.isArray(wall.gates)) return wall.gates;
  const result: Gate[] = [];
  let offset = 0;
  for (let i = 1; i < wall.p.length; i++) {
    const a = wall.p[i - 1],
      b = wall.p[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      span = Math.hypot(dx, dz);
    for (const road of strokes) {
      if (!pathType(road.type) || (!wall.linked && !road.linked)) continue;
      for (let j = 1; j < road.p.length; j++) {
        const c = road.p[j - 1],
          d = road.p[j],
          u = d[0] - c[0],
          v = d[1] - c[1],
          det = dx * v - dz * u;
        if (Math.abs(det) < 0.23 * span * Math.hypot(u, v) || !det) continue;
        const t = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / det,
          s = ((c[0] - a[0]) * dz - (c[1] - a[1]) * dx) / det;
        if (
          t < 0 ||
          t > 1 ||
          s < 0 ||
          s > 1 ||
          (j === 1 && s < 0.001) ||
          (j === road.p.length - 1 && s > 0.999)
        )
          continue;
        // A path that touches a wall at a bend then turns back stays on one side.
        if (s < 0.001 || s > 0.999) {
          const k = s < 0.001 ? j - 1 : j;
          const side = ([x, z]: BrushPoint) => dx * (z - a[1]) - dz * (x - a[0]);
          if (side(road.p[k - 1]) * side(road.p[k + 1]) >= 0) continue;
        }
        if (active && !active(a[0] + dx * t, a[1] + dz * t)) continue;
        const m = offset + t * span,
          half = Math.max(1.08, road.w * 0.5 + 0.1);
        result.push({ from: m - half, to: m + half });
      }
    }
    offset += span;
  }
  const joined: Gate[] = [];
  for (const g of result.sort((a, b) => a.from - b.from)) {
    const prev = joined.at(-1);
    if (prev && prev.to + 0.36 > g.from) prev.to = Math.max(prev.to, g.to);
    else joined.push(g);
  }
  return joined.filter((g) => g.from > 0.1 && g.to < offset - 0.1);
}
export function fenceSections(wall: StudioStroke, open: Gate[]) {
  const lines: [BrushPoint, BrushPoint][] = [];
  let offset = 0;
  const portals: { x: number; z: number; angle: number; width: number }[] = [];
  for (let i = 1; i < wall.p.length; i++) {
    const a = wall.p[i - 1],
      b = wall.p[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      span = Math.hypot(dx, dz);
    if (span < 0.001) continue;
    const at = (t: number): BrushPoint => [
      a[0] + (dx * (t - offset)) / span,
      a[1] + (dz * (t - offset)) / span,
    ];
    let cursor = offset;
    for (const g of open) {
      const mid = (g.from + g.to) / 2;
      if (mid >= offset && mid < offset + span) {
        const [x, z] = at(mid);
        portals.push({ x, z, angle: -Math.atan2(dz, dx), width: g.to - g.from });
      }
      if (g.to <= offset || g.from >= offset + span) continue;
      if (cursor < g.from - 0.001) lines.push([at(cursor), at(g.from)]);
      cursor = Math.max(cursor, g.to);
    }
    if (cursor < offset + span - 0.001) lines.push([at(cursor), b]);
    offset += span;
  }
  return { lines, portals };
}
export function platformCells(strokes: StudioStroke[]) {
  const cells = new Map<string, { x: number; z: number; level: number; id: string }>();
  for (const s of strokes)
    if (s.type === 'yard-platform' && s.p.length && Number.isFinite(s.level)) {
      const [a, b] = s.p[0],
        [c, d] = s.p.at(-1)!;
      if (
        Math.max(Math.abs(c - a), Math.abs(d - b)) > 20 ||
        ![a, b, c, d].every((n) => Number.isFinite(n) && Math.abs(n) < 1e6)
      )
        continue;
      for (let x = Math.floor(Math.min(a, c)); x <= Math.floor(Math.max(a, c)); x++)
        for (let z = Math.floor(Math.min(b, d)); z <= Math.floor(Math.max(b, d)); z++) {
          const key = x + ',' + z;
          if (!cells.has(key)) cells.set(key, { x: x + 0.5, z: z + 0.5, level: s.level!, id: s.id });
        }
    }
  return cells;
}
export function yardPrice(strokes: StudioStroke[]) {
  return (
    platformCells(strokes).size +
    strokes.reduce((n, s) => n + (furnishings[yardItem(s.type) ?? '']?.price ?? 0), 0)
  );
}
export function yardPaid(strokes: StudioStroke[]) {
  return strokes.reduce(
    (n, s) =>
      n +
      (Number.isSafeInteger(s.paid) && s.paid! > 0
        ? Math.min(
            s.paid!,
            s.type === 'yard-platform'
              ? platformCells([s]).size
              : (furnishings[yardItem(s.type) ?? '']?.price ?? 0),
          )
        : 0),
    0,
  );
}
export function yardCharge(old: StudioStroke[], next: StudioStroke[], creative: boolean) {
  const oldCells = platformCells(old),
    paidKeys = new Set(old.flatMap((s) => (Array.isArray(s.paidCells) ? s.paidCells : [])));
  const indexed = new Map(next.map((s) => [s.id, s]));
  for (const s of next)
    if (s.type === 'yard-platform') {
      s.paid = 0;
      s.paidCells = [];
    } else {
      const k = yardItem(s.type);
      if (!k) continue;
      const prev = old.find((t) => t.id === s.id && t.type === s.type);
      s.paid = prev ? yardPaid([prev]) : creative ? 0 : furnishings[k].price;
    }
  for (const [key, c] of platformCells(next)) {
    if (oldCells.has(key) ? !paidKeys.has(key) : creative) continue;
    const own = indexed.get(c.id)!;
    own.paidCells!.push(key);
    own.paid!++;
  }
  return yardPaid(next) - yardPaid(old);
}
