import type { PlacedProp } from '../../life/state';
import type { Box } from '../../slime/types';
import { furnishings } from './furniture';
export const houseId = 'custom-residence';
export interface HouseDesign {
  width: number;
  depth: number;
  floors: number;
  height: number;
  style: number;
  shape: number;
  roof: number;
  wall: number;
  trim: number;
  window: number;
  accent: number;
  hue: number;
  spacing: number;
  pane: number;
  sill: number;
  door: number;
  offset: number;
  windows: number;
  partition: number;
  passage: number;
  wing: number;
  porch: boolean;
  balcony: boolean;
  terrace: boolean;
  chimney: boolean;
  pergola: boolean;
  tower: boolean;
  gallery: boolean;
  seed: number;
  locks: string[];
}
export type Furniture = { kind: string; x: number; z: number; floor: number; turn: number; stored: boolean };
export type HouseData = { design: HouseDesign; items: Furniture[] };
export type HouseInstance = PlacedProp & { house: HouseData; paidShells: number };
export function houseDefault(style = 0): HouseDesign {
  return {
    style,
    width: 10,
    depth: 9,
    height: 3.2,
    floors: 1,
    shape: 0,
    roof: [4, 1, 5, 0, 3, 6][style],
    wall: style,
    trim: style,
    window: style,
    accent: style,
    hue: 0,
    spacing: 2,
    pane: 1.1,
    sill: 0.8,
    door: 1.6,
    offset: 0,
    windows: 0,
    partition: 65,
    passage: 55,
    wing: 3,
    porch: true,
    balcony: false,
    terrace: true,
    chimney: style === 1,
    pergola: style === 4,
    tower: style === 2,
    gallery: false,
    seed: 1,
    locks: [],
  };
}
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const snap = (n: number) => Math.round(n * 10) / 10;
export const ranges: Partial<Record<keyof HouseDesign, number[]>> = {
  width: [3, 36],
  depth: [3, 36],
  height: [2.4, 5],
  floors: [1, 5, 1],
  shape: [0, 5, 1],
  roof: [0, 6, 1],
  style: [0, 5, 1],
  wall: [0, 5, 1],
  trim: [0, 5, 1],
  window: [0, 5, 1],
  accent: [0, 5, 1],
  hue: [-40, 40, 1],
  spacing: [1.2, 4],
  pane: [0.5, 2.6],
  sill: [0.2, 1.3],
  door: [1.3, 2.5],
  offset: [-100, 100, 1],
  windows: [0, 16, 1],
  partition: [0, 85, 1],
  passage: [20, 80, 1],
  wing: [2.4, 9],
  seed: [1, 2147483646, 1],
};
export function normalize(input: Partial<HouseDesign>): HouseDesign {
  const d = houseDefault();
  for (const k of Object.keys(d) as (keyof HouseDesign)[]) {
    const v = input[k],
      r = ranges[k];
    if (r && typeof v === 'number' && Number.isFinite(v))
      Object.assign(d, { [k]: clamp(r[2] ? Math.round(v) : snap(v), r[0], r[1]) });
    if (typeof v === 'boolean' && typeof d[k] === 'boolean') Object.assign(d, { [k]: v });
  }
  d.locks = Array.isArray(input.locks) ? Object.keys(d).filter((k) => input.locks!.includes(k)) : [];
  return d;
}
export function readHouse(raw?: HouseData): HouseData | undefined {
  if (!raw?.design || typeof raw.design !== 'object') return;
  const design = normalize(raw.design);
  if (minimum(design).bad) return;
  const items = Array.isArray(raw.items)
    ? raw.items
        .filter(
          (f) => f && Object.hasOwn(furnishings, f.kind) && [f.x, f.z, f.floor, f.turn].every(Number.isFinite),
        )
        .map((f) => ({ ...f, turn: Math.round(f.turn) & 3, floor: Math.round(f.floor) }))
    : [];
  const data = { design, items };
  reconcile(data);
  return data;
}
export function minimum(d: HouseDesign) {
  const arms = d.shape === 0 ? 0 : d.shape < 3 ? 1 : 2,
    ring = d.shape === 4,
    stairs = d.floors > 1;
  const w = Math.max(stairs ? 6 : 3, arms ? arms * d.wing + 3 : 0);
  const back = stairs ? Math.max(6, Math.ceil(d.height / 0.44) * 0.29 + 3.25) : 3;
  const h = back + (arms ? (ring ? 2 * d.wing + 3 : d.wing) : 0);
  return {
    width: Math.ceil(w * 10 - 1e-6) / 10,
    depth: Math.ceil(h * 10 - 1e-6) / 10,
    bad: d.width < w - 0.001 || d.depth < h - 0.001,
    back,
  };
}
export function variant(d: HouseDesign, part = 'all', seed = (d.seed % 2147483646) + 1): HouseDesign {
  let s = seed;
  const roll = (n: number) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 4294967296) * n);
  };
  const r = { ...d, seed };
  const change = (v: Partial<HouseDesign>) => {
    for (const [k, x] of Object.entries(v)) if (!d.locks.includes(k)) Object.assign(r, { [k]: x });
  };
  if (part === 'all')
    change({
      height: 2.6 + roll(18) * 0.1,
      floors: 1 + roll(5),
      partition: roll(4) ? 48 + roll(30) : 0,
      passage: 25 + roll(50),
    });
  if (part === 'all' || part === 'yard')
    change({
      shape: roll(6),
      wing: 2.4 + roll(18) * 0.1,
      pergola: !!roll(2),
      porch: !!roll(2),
      gallery: !!roll(2),
      balcony: !!roll(2),
      terrace: !!roll(2),
    });
  if (part === 'all' || part === 'roof')
    change({
      roof: roll(3) ? houseDefault(d.style).roof : roll(7),
      tower: d.style === 2 || !roll(5),
      chimney: !!roll(2),
    });
  if (part === 'all' || part === 'face')
    change({
      hue: roll(59) - 29,
      pane: 0.7 + roll(12) * 0.1,
      spacing: 1.5 + roll(17) * 0.1,
      sill: 0.3 + roll(8) * 0.1,
      offset: roll(161) - 80,
      door: 1.3 + roll(10) * 0.1,
      window: roll(3) ? d.style : roll(6),
      trim: roll(3) ? d.style : roll(6),
    });
  for (const k of ['wing', 'shape', 'floors', 'height'] as const) if (minimum(r).bad) r[k] = d[k];
  return normalize(r);
}
// The in-game examples and the acceptance gallery share the same recipes.
export function sampleDesign(style: number, i: number): HouseDesign {
  const w = [6, 9, 14, 17, 18, 17][i],
    h = [5, 8, 11, 15, 18, 16][i],
    f = [1, 2, 2, 3, 2, 5][i];
  const base = houseDefault(style);
  const d = {
    ...variant(base, 'face', 147 + style * 32 + i),
    width: w,
    depth: h,
    shape: [0, 0, 1, 3, 4, 5][i],
    floors: f,
    wing: 3,
    height: 3,
    balcony: i % 2 === 1,
    window: style,
    trim: style,
    porch: true,
    pergola: style === 4 || i === 3,
    gallery: i === 4,
    roof: i === 2 ? [1, 2, 3, 2, 1, 5][style] : base.roof,
  };
  return d;
}
export type Rect = { x: number; z: number; w: number; d: number };
export type Part = Rect & { y: number; h: number; level: number; kind: string; face: number };
export type Opening = Part & { door: boolean };
export interface HouseLayout {
  parts: Part[];
  holes: Opening[];
  rooms: (Rect & { level: number })[];
  roofs: (Rect & { level: number })[];
  area: number;
  entrance: number;
  reserved: Rect[];
  rise: number;
}
const rect = (x: number, z: number, w: number, d: number) => ({ x, z, w, d });
export const hit = (a: Rect, b: Rect, pad = 0) =>
  Math.abs(a.x - b.x) < (a.w + b.w) * 0.5 + pad && Math.abs(a.z - b.z) < (a.d + b.d) * 0.5 + pad;
export const within = (a: Rect, x: number, z: number, m = 0) =>
  Math.abs(x - a.x) <= a.w / 2 - m && Math.abs(z - a.z) <= a.d / 2 - m;
export function layout(d: HouseDesign): HouseLayout {
  const { width: w, depth: h, height: H, floors: N, wing: A, shape: S } = d;
  const parts: Part[] = [],
    holes: Opening[] = [],
    rooms: HouseLayout['rooms'] = [],
    roofs: HouseLayout['roofs'] = [],
    reserved: Rect[] = [];
  const l = -w / 2,
    r = w / 2,
    b = -h / 2,
    f = h / 2,
    left = S === 1 || S >= 3,
    right = S === 2 || S >= 3,
    ring = S === 4;
  const u = l + (left ? A : 0),
    v = r - (right ? A : 0),
    front = ring ? f - A : f;
  const q = S ? b + Math.max(minimum(d).back, Math.min(h * 0.52, front - b - A)) : f;
  const entrance = (u + v) / 2 + (d.offset / 200) * Math.max(0, v - u - d.door - 0.55);
  const terraces = S === 5 && N > 1 && d.terrace;
  const rise = 0.23,
    steps = Math.ceil(H / 0.44),
    run = steps * 0.29,
    stairEnd = b + 1.55 + run;
  let area = 0,
    level = 0,
    y = rise;
  function part(
    kind: string,
    x: number,
    z: number,
    w: number,
    depth: number,
    low: number,
    tall: number,
    face = -1,
  ) {
    if (w > 0.0001 && depth > 0.0001 && tall > 0.001)
      parts.push({ kind, x, z, w, d: depth, y: y + low, h: tall, level, face });
  }
  // A wall is subdivided around its real openings. Faces 0..3 look south, east, north, west.
  function wall(face: number, at: number, lo: number, hi: number, door?: number, inside = false) {
    const along = face % 2 === 0,
      dir = inside ? -1 : face;
    function section(a: number, c: number, t: number, size: number, opening?: boolean) {
      const mid = (a + c) / 2,
        len = c - a;
      if (opening !== undefined)
        holes.push({
          kind: 'opening',
          x: along ? mid : at,
          z: along ? at : mid,
          w: along ? len : 0.16,
          d: along ? 0.16 : len,
          face,
          level,
          y: y + t,
          h: size,
          door: opening,
        });
      else
        part(
          inside ? 'partition' : 'wall',
          along ? mid : at,
          along ? at : mid,
          along ? len : 0.16,
          along ? 0.16 : len,
          t,
          size,
          dir,
        );
    }
    function strip(a: number, c: number) {
      const n = inside
        ? 0
        : Math.max(0, Math.min(d.windows || 16, Math.floor((c - a - 0.2) / Math.max(d.spacing, d.pane + 0.4))));
      const span = (c - a) / Math.max(n, 1);
      let prev = a;
      for (let i = 0; i < n; i++) {
        const start = a + (i + 0.5) * span - d.pane / 2,
          end = start + d.pane,
          t = d.window === 3 ? 0.18 : d.sill,
          head = H - 0.36;
        section(prev, start, 0, H - 0.14);
        section(start, end, 0, t);
        section(start, end, head, H - 0.14 - head);
        section(start, end, t, head - t, false);
        prev = end;
      }
      section(prev, c, 0, H - 0.14);
    }
    if (door === undefined) {
      strip(lo, hi);
      return;
    }
    const half = Math.min(d.door, hi - lo - 0.34) / 2,
      mid = clamp(door, lo + half + 0.14, hi - half - 0.14),
      top = Math.min(H - 0.25, 2.35);
    strip(lo, mid - half);
    strip(mid + half, hi);
    section(mid - half, mid + half, top, H - 0.14 - top);
    section(mid - half, mid + half, 0, top, true);
  }
  function slab(x0: number, x1: number, z0: number, z1: number, kind = 'floor') {
    part(kind, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, level ? -0.14 : -0.52, level ? 0.14 : 0.52);
  }
  for (level = 0; level < N; level++) {
    y = rise + level * H;
    const arms = S === 5 ? Math.max(1, N - 1) : N,
      hasLeft = left && level < arms,
      hasRight = right && level < arms;
    const room = (a: number, c: number, e: number, g: number, last = N) => {
      const t = rect((a + c) / 2, (e + g) / 2, c - a, g - e);
      rooms.push({ ...t, level });
      if (level === last - 1 && !(terraces && last < N)) roofs.push({ ...t, level: last });
      area += t.w * t.d;
    };
    room(l, r, b, q);
    const cut = l + 3.05;
    if (!level) slab(l, r, b, q);
    else {
      slab(l, cut, b, b + 0.18);
      slab(cut, r, b, q);
      slab(l, cut, stairEnd, q);
      area -= (cut - l) * (stairEnd - b - 0.18);
    }
    wall(2, b + 0.08, l, r);
    wall(3, l + 0.08, b + 0.16, q - 0.16);
    wall(1, r - 0.08, b + 0.16, q - 0.16);
    const terrace = terraces && level === N - 1;
    if (hasLeft || hasRight || terrace) {
      if (hasLeft || terrace) wall(0, q - 0.08, l, u, l + A / 2);
      if (hasRight || terrace) wall(0, q - 0.08, v, r, r - A / 2);
      wall(0, q - 0.08, u, v, level === 0 || d.balcony ? entrance : undefined);
    } else wall(0, q - 0.08, l, r, level === 0 || d.balcony ? entrance : undefined);
    for (const side of [-1, 1]) {
      const a = side < 0 ? l : v,
        c = a + A;
      if (terrace) {
        // An accessible roof over each wing. Decks replace the wing ceilings.
        slab(a, c, q, front, 'deck');
        part('rail', (a + c) / 2, front - 0.06, A, 0.1, 0, 0.86, 0);
        for (const edge of [-1, 1]) {
          const inner = side !== edge,
            start = q + (inner && d.balcony ? 1.45 : 0);
          part(
            'rail',
            edge < 0 ? a + 0.05 : c - 0.05,
            (start + front - 0.12) / 2,
            0.09,
            front - 0.12 - start,
            0,
            0.86,
            edge < 0 ? 3 : 1,
          );
        }
        continue;
      }
      if (!(side < 0 ? hasLeft : hasRight)) continue;
      room(a, c, q, front, arms);
      slab(a, c, q, front);
      wall(3, a + 0.08, q, front - 0.16);
      wall(1, c - 0.08, q, front - 0.16);
      wall(0, front - 0.08, a, c, ring ? (a + c) / 2 : undefined);
    }
    if (ring) {
      room(l, r, front, f);
      slab(l, r, front, f);
      wall(2, front + 0.08, u, v, level === 0 ? 0 : undefined);
      wall(0, f - 0.08, l, r, level === 0 ? 0 : undefined);
      wall(1, r - 0.08, front, f - 0.16);
      wall(3, l + 0.08, front, f - 0.16);
    }
    if (N > 1) {
      if (!level) reserved.push(rect(l + 1.55, (stairEnd + b) / 2 + 0.5, 3.1, stairEnd - b + 1));
      if (level < N - 1) {
        for (let i = 0; i < steps; i++) {
          part(
            'step',
            l + 0.89,
            stairEnd - (i + 0.5) * 0.29,
            1.35,
            0.29,
            ((i + 1) * H) / (2 * steps) - 0.17,
            0.17,
          );
          part(
            'step',
            l + 2.35,
            b + 1.55 + (i + 0.5) * 0.29,
            1.35,
            0.29,
            ((steps + i + 1) * H) / (2 * steps) - 0.17,
            0.17,
          );
        }
        part('step', l + 1.63, b + 0.865, 2.81, 1.37, H / 2 - 0.17, 0.17);
        part('rail', l + 1.62, b + 1.55 + run / 2, 0.09, run, 0, H - 0.14);
      }
      if (level) part('rail', l + 3.09, (b + stairEnd) / 2, 0.08, stairEnd - b, 0.01, 0.87);
    }
    const x = clamp(l + (w * d.partition) / 100, l + (N > 1 ? 4.35 : 2.3), r - 2.2);
    if (d.partition && w >= (N > 1 ? 7 : 5) && q - b >= 4.8) {
      wall(1, x, b + 0.16, q - 1.5, b + 0.16 + ((q - b - 1.66) * d.passage) / 100, true);
    }
    if ((!level && d.porch) || (level && d.balcony)) {
      const a = S ? u : l,
        c = S ? v : r,
        D = Math.min(1.45, S ? front - q : 1.45);
      slab(a, c, q, q + D, 'deck');
      if (level) part('rail', (a + c) / 2, q + D - 0.06, c - a, 0.1, 0, 0.84, 0);
      if (level && !terrace && (!S || !hasLeft || !hasRight))
        for (const side of [-1, 1].filter((s) => (s < 0 ? !hasLeft : !hasRight)))
          part(
            'rail',
            side < 0 ? a + 0.05 : c - 0.05,
            q + (D - 0.12) / 2,
            0.09,
            D - 0.12,
            0,
            0.84,
            side < 0 ? 3 : 1,
          );
    }
    if (S && d.gallery && level === 0 && front - q > 2) {
      const start = q + (d.porch ? 1.45 : 0);
      slab(u, u + 1.1, start, front, 'deck');
    }
  }
  return { parts, holes, rooms, roofs, area: Math.round(area * 100) / 100, entrance, reserved, rise };
}
export function furnitureRect(t: Furniture) {
  const a = furnishings[t.kind];
  return rect(t.x, t.z, t.turn % 2 ? a.depth : a.width, t.turn % 2 ? a.width : a.depth);
}
export function fits(plan: HouseLayout, items: Furniture[], t: Furniture) {
  const a = furnitureRect(t);
  return (
    plan.rooms.some(
      (p) =>
        p.level === t.floor &&
        within(p, t.x, t.z) &&
        Math.abs(a.x - p.x) + a.w / 2 < p.w / 2 - 0.19 &&
        Math.abs(a.z - p.z) + a.d / 2 < p.d / 2 - 0.19,
    ) &&
    !plan.reserved.some((p) => hit(p, a, 0.12)) &&
    !plan.parts.some((p) => p.level === t.floor && p.kind === 'partition' && hit(p, a, 0.4)) &&
    !plan.holes.some((p) => p.level === t.floor && p.door && hit(p, a, 1)) &&
    !items.some((p) => p !== t && !p.stored && p.floor === t.floor && hit(furnitureRect(p), a, 0.08))
  );
}
export function reconcile(data: HouseData, plan = layout(data.design)) {
  const placed: Furniture[] = [];
  for (const t of data.items)
    if (!t.stored) {
      t.stored = !fits(plan, placed, t);
      if (!t.stored) placed.push(t);
    }
}
export function price(data: HouseData) {
  return Math.ceil(layout(data.design).area) + data.items.reduce((a, t) => a + furnishings[t.kind].price, 0);
}
export function quote(data: HouseData, creative: boolean, old?: HouseData, paid = 0) {
  const diff = price(data) - (old ? price(old) : 0);
  return Math.max(0, paid + (creative ? Math.min(0, diff) : diff));
}
export function physical(data: HouseData, plan = layout(data.design)) {
  const out = plan.parts.slice();
  for (const f of data.items)
    if (!f.stored)
      out.push({
        ...furnitureRect(f),
        kind: 'furniture',
        level: f.floor,
        y: plan.rise + f.floor * data.design.height,
        h:
          (
            {
              bed: 0.5,
              chair: 0.65,
              table: 0.76,
              shelf: 1.6,
              screen: 1.63,
              scrolls: 1.28,
              desk: 0.86,
              chest: 0.75,
              lamp: 1.8,
            } as Record<string, number>
          )[f.kind] ?? 0.35,
        face: -1,
      });
  for (const t of plan.holes) if (!t.door) out.push({ ...t, kind: 'glass' });
  for (const r of plan.roofs)
    out.push({ ...r, y: plan.rise + data.design.height * r.level - 0.14, kind: 'ceiling', h: 0.14, face: -1 });
  return out;
}
export function houseBoxes(p: PlacedProp): Box[] {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  return physical(p.house!).map((t, i) => {
    const x = p.x + c * t.x + s * t.z,
      z = p.z + c * t.z - s * t.x;
    return {
      name: p.id + '-' + t.kind + i,
      min: [x - t.w / 2, p.y + t.y, z - t.d / 2],
      max: [x + t.w / 2, p.y + t.y + t.h, z + t.d / 2],
      yaw: p.yaw,
      camera: false,
    };
  });
}
