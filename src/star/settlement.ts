import {readHouse,houseId,type HouseData} from '../home/houses/design';
import { animals, entries, daily, seeded, type Entry } from './species';
import { planets, PlanetSurface, V, Y, align, type PlanetPreset } from './world';
import { addItem, record, type LifeData } from '../life/state';
import { beijingDay } from '../life/clock';
import { recordRoutineAction } from '../life/daily-routine';
import type { ModelParameters } from '../home/studio/model-catalog';
export type Site = ModelParameters & {
  house?:HouseData;
  id: string;
  name: string;
  kind: string;
  n: number[];
  yaw?: number;
  item?: Entry;
  asset?: string;
  r?: number;
  level?: number;
  scale?: number;
  tint?: number;
  paid?: number;
};
export interface Settlement {
  updated: number;
  day: string;
  taken: string[];
  built: Site[];
  snap?: Site[];
  undo?: Site[];
  redo?: Site[];
  plans?: { id: string; name: string; sites: Site[] }[];
  found: Record<string, number>;
  counts: Record<string, number>;
}
export function village(l: LifeData, id: string): Settlement {
  return ((l.stars ??= {})[id] ??= { updated: 0, day: '', taken: [], built: [], found: {}, counts: {} });
}
export function rollover(s: Settlement, day = beijingDay()) {
  if (s.day !== day) {
    s.day = day;
    s.taken = [];
    return true;
  }
  return false;
}
export function collect(l: LifeData, p: PlanetPreset, e: Entry, day = beijingDay()) {
  const s = village(l, p.id);
  rollover(s, day);
  if (e.home ? e.home !== p.id : !daily(p, day).some((d) => d.id === e.id) || s.taken.includes(e.id)) return false;
  if (!e.home) {
    s.taken.push(e.id);
    addItem(l, e.id);
  }
  s.updated = Date.now();
  s.found[e.id] ??= s.updated;
  s.counts[e.id] = (s.counts[e.id] ?? 0) + 1;
  record(l, e.id);
  if (!e.home) recordRoutineAction(l, 'star_explore', 1, day);
  return true;
}
const validIds = new Set(entries.map((e) => e.id));
function readSites(raw: unknown): Site[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (b) =>
        b &&
        (b.asset!==houseId||!!readHouse(b.house)) &&
        typeof b.id === 'string' &&
        /^[a-z0-9-]+$/i.test(b.id) &&
        typeof b.name === 'string' &&
        !/[<>&"']/.test(b.name) &&
        typeof b.kind === 'string' &&
        /^[\u4e00-\u9fff]+$/.test(b.kind) &&
        Array.isArray(b.n) &&
        b.n.length === 3 &&
        b.n.every(Number.isFinite) &&
        Math.abs(Math.hypot(...b.n) - 1) < 0.001 &&
        [b.r ?? 1, b.yaw ?? 0, b.level ?? 0].every(Number.isFinite),
    )
    .map(
      ({
        id,
        name,
        kind,
        n,
        r,
        yaw,
        level,
        asset,
        scale,
        tint,
        paid,
        width,
        depth,
        ridgeRise,
        wood,
        deck,
        chimney,house,
      }) => ({
        ...(asset===houseId?{house:readHouse(house)}:{}),
        scale: Number.isFinite(scale) ? Math.min(4, Math.max(0.2, scale)) : 1,
        width: Number.isFinite(width) && width > 0 ? Math.min(64, width) : undefined,
        depth: Number.isFinite(depth) && depth > 0 ? Math.min(64, depth) : undefined,
        ridgeRise: Number.isFinite(ridgeRise) ? Math.max(0.35, Math.min(4, ridgeRise)) : undefined,
        wood: ['cedar', 'dark', 'pale'].includes(wood) ? wood : undefined,
        deck: typeof deck === 'boolean' ? deck : undefined,
        chimney: typeof chimney === 'boolean' ? chimney : undefined,
        tint: Number.isInteger(tint) ? tint : undefined,
        paid: Number.isFinite(paid) ? Math.max(0, Math.floor(paid)) : 0,
        id,
        name,
        kind,
        n,
        r,
        yaw,
        level,
        asset: typeof asset === 'string' && /^[a-z0-9_-]+$/i.test(asset) ? asset : undefined,
      }),
    );
}
export function readStars(l: LifeData) {
  if (!l.stars) return;
  const raw = l.stars;
  l.stars = {};
  for (const p of planets) {
    const b = raw[p.id];
    if (!b || typeof b !== 'object') continue;
    const s = village(l, p.id);
    s.updated = Number.isFinite(b.updated) ? b.updated : 0;
    s.day = typeof b.day === 'string' ? b.day : '';
    s.taken = Array.isArray(b.taken) ? b.taken.filter((k) => validIds.has(k)) : [];
    s.built = readSites(b.built);
    if (b.snap) s.snap = readSites(b.snap);
    if (b.redo) s.redo = readSites(b.redo);
    if (Array.isArray(b.plans))
      s.plans = b.plans
        .filter((p) => p && typeof p.name === 'string' && typeof p.id === 'string' && /^[a-z0-9-]+$/i.test(p.id))
        .slice(0, 3)
        .map((p) => ({ id: p.id, name: p.name.slice(0, 18), sites: readSites(p.sites) }));
    if (b.undo) s.undo = readSites(b.undo);
    for (const [k, v] of Object.entries(b.found ?? {}))
      if (validIds.has(k) && Number.isFinite(v)) {
        s.found[k] = v;
        s.counts[k] = Number.isSafeInteger(b.counts?.[k]) ? Math.max(1, b.counts[k]) : 1;
      }
  }
}
export function mergeStars(l: LifeData, other: LifeData) {
  for (const [id, b] of Object.entries(other.stars ?? {})) {
    const a = village(l, id),
      s = b.updated > a.updated ? structuredClone(b) : a;
    if (b.updated > a.updated) {
      const prefix = 'planet/' + id + '/';
      for (const [key, v] of Object.entries(other.plots))
        if (key.startsWith(prefix)) l.plots[key] = structuredClone(v);
      if (l.home && other.home) {
        l.home.trees = [
          ...l.home.trees.filter((t) => !t.id.startsWith(prefix)),
          ...structuredClone(other.home.trees.filter((t) => t.id.startsWith(prefix))),
        ];
        const sync = (dest: Record<string, unknown>, src: Record<string, unknown>) => {
          for (const k of Object.keys(dest)) if (k.startsWith(prefix)) delete dest[k];
          for (const [k, v] of Object.entries(src)) if (k.startsWith(prefix)) dest[k] = structuredClone(v);
        };
        sync((l.home.machines ??= {}), other.home.machines ?? {});
        if (l.home.fishing && other.home.fishing) sync(l.home.fishing.ponds, other.home.fishing.ponds);
      }
    }
    if (b.day === a.day) s.taken = [...new Set([...a.taken, ...b.taken])];
    else if (b.day > a.day) {
      s.day = b.day;
      s.taken = [...b.taken];
    } else {
      s.day = a.day;
      s.taken = [...a.taken];
    }
    for (const key of new Set([...Object.keys(a.found), ...Object.keys(b.found)])) {
      s.found[key] = Math.min(a.found[key] ?? Infinity, b.found[key] ?? Infinity);
      s.counts[key] = Math.max(a.counts[key] ?? 0, b.counts[key] ?? 0);
    }
    l.stars![id] = s;
  }
  const totals: Record<string, number> = {};
  for (const s of Object.values(l.stars ?? {}))
    for (const [k, v] of Object.entries(s.counts)) totals[k] = (totals[k] ?? 0) + v;
  for (const [k, n] of Object.entries(totals)) {
    if (k.startsWith('space-')) l.bag[k] = Math.max(l.bag[k] ?? 0, n);
    const d = l.dex[k] ?? other.dex[k];
    if (d) l.dex[k] = { ...d, n: Math.max(n, d.n) };
  }
  for (const k of Object.keys(other.bag))
    if (k.startsWith('space-')) l.bag[k] = Math.max(l.bag[k] ?? 0, other.bag[k]);
  for (const [k, v] of Object.entries(other.plots))
    if (k.startsWith('planet/') && !(k in l.plots)) l.plots[k] = structuredClone(v);
}
export function offset(n: any, r: number, x: number, z: number) {
  return new V(x, r, z).normalize().applyQuaternion(align(n));
}
// The preview and placement share the same footprint test. A column has one
// radial axis so that repeated snapping cannot gradually offset upper blocks.
export function column(sites: Site[], n: any, radius: number) {
  return sites.filter((b) => b.kind === '体素' && n.distanceTo(new V(...b.n)) * radius < 0.12);
}
export function settleColumn(sites: Site[], n: any, radius: number) {
  column(sites, n, radius)
    .sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
    .forEach((b, i) => (b.level = i));
}
export function space(g: PlanetSurface, n: any, r: number, sites: Site[], voxel = false) {
  if (
    g.naturalHeight(n) < 0.14 ||
    g.naturalObstacle(n) ||
    (!voxel && g.trees.some((t) => n.distanceTo(t.n) * g.r < r + Math.max(0.6, t.size * 0.24))) ||
    g.features.some((f) => f.block > 0 && n.distanceTo(f.n) * g.r < r + f.block + 0.15) ||
    sites.some((s) => {
      const d = n.distanceTo(new V(...s.n)) * g.r;
      if (voxel && s.kind === '体素') return d >= 0.12 && d < 0.97;
      return d < (s.r ?? 1) + r + 0.65;
    })
  )
    return false;
  for (let i = 0; i < 8; i++) {
    const u = offset(n, g.r, r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4));
    if (
      g.naturalObstacle(u) ||
      g.naturalHeight(u) < 0.04 ||
      Math.abs(g.naturalHeight(u) - g.naturalHeight(n)) > (voxel ? 0.34 + r * 0.14 : 0.65 + r * 0.45)
    )
      return false;
  }
  return true;
}
// Stable sites keep construction and navigation valid across midnight.
export function landmarks(g: PlanetSurface) {
  const sites: Site[] = [{ id: 'dock', kind: '交通', name: '星芽号', n: Y.toArray(), r: 5 }];
  const rand = seeded(g.p.id + '/sites');
  const candidates = Array.from({ length: 3400 }, (_, i) => {
    const d = i < 1600 ? (6 + rand() * Math.min(40, g.r * 1.2)) / g.r : Math.acos(rand() * 2 - 1),
      a = rand() * 6.283;
    return new V().setFromSphericalCoords(1, d, a);
  }).sort((a, b) => b.y - a.y);
  function put(id: string, name: string, kind: string, r: number, near: boolean, shore = false) {
    const pool = near ? candidates : [...candidates].sort((a, b) => a.x - b.x);
    const start = near ? 0 : Math.floor(rand() * pool.length);
    let best: any,
      score = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const n = pool[(i + start) % pool.length],
        h = g.height(n);
      if (h < 0.14 || g.blocked(n) || sites.some((s) => n.distanceTo(new V(...s.n)) * g.r < (s.r ?? 1) + r + 0.8))
        continue;
      const coast =
        shore &&
        Array.from({ length: 12 }, (_, k) =>
          g.height(offset(n, g.r, 3 * Math.cos(k * 0.524), 3 * Math.sin(k * 0.524))),
        ).some((y) => y < 0);
      const crowd =
        id === 'legacy-clearing'
          ? [...g.trees, ...g.features].reduce(
              (sum, o) => sum + Math.max(0, 5 + o.block - n.distanceTo(o.n) * g.r),
              0,
            )
          : 0;
      const v =
        crowd +
        (shore && !coast ? 100 : 0) +
        (space(g, n, r, sites) ? 0 : 10) +
        (near ? 1 - n.y : i / pool.length);
      if (v < score) {
        best = n;
        score = v;
      }
      if (v < 1.9) break;
    }
    if (!best) throw Error(g.p.name + ' 缺少可达位置 ' + id);
    sites.push({ id, name, kind, n: best.toArray(), r });
  }
  put('fish', '岸边钓台', '钓鱼', 0.55, true, true);
  put('farm', '起步农田', '农田', 1, true);
  // Reserve the old footprint only while seeding later sites. Moving ore or
  // wildlife could place them inside buildings from an existing save.
  put('legacy-clearing', '', '', 3, true);
  for (let i = 0; i < 2; i++) put('ore' + i, '未知采集物', '采集', 0.55, i === 0);
  for (const e of animals.filter((a) => a.home === g.p.id)) put(e.id, '未知生物', '生物', 1.2, false);
  return sites.filter(site => site.id !== 'legacy-clearing');
}
export function contents(base: Site[], p: PlanetPreset, l: LifeData, day = beijingDay()) {
  const s = village(l, p.id),
    pair = daily(p, day);
  return base
    .map((a) => {
      const item = a.kind === '采集' ? pair[Number(a.id.slice(-1))] : animals.find((e) => e.id === a.id);
      return item ? { ...a, item, name: l.dex[item.id] ? item.name : a.name } : a;
    })
    .filter((a) => !(a.kind === '采集' && s.day === day && s.taken.includes(a.item!.id)))
    .concat(s.built);
}
