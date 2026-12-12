import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createWorld, type CollisionWorld, type GroundSurface } from '../src/slime/world';
import type { Box, Vec } from '../src/slime/types';
import { inlandSurfaces, lakeFluid } from '../src/world/map';
import { SEA_LEVEL } from '../src/home/layout';
import { riverCenter, riverLevel } from '../src/home/waterway';
import { preserveHeight, preserveRects } from '../src/world/expansion';
import { isGlass } from '../src/home/islands/glass/sites';
import { maps, toLocal, toWorld } from '../src/home/islands/outer/maps';
import cq from '../src/home/islands/cangque/placement.json';
import { anchorId, anchorSpecs, anchorStep, anchorCamera, type AnchorSpec, type PlacedAnchor } from '../src/home/anchors';
import { crystalObstacle, homeAnchorObstacles, type PlantPad } from '../src/home/anchor-clearance';

function homePack() {
  const surfaces: GroundSurface[] = [...inlandSurfaces()];
  const { boxes, pads } = homeAnchorObstacles();
  for (const r of preserveRects([])) {
    const w = r.maxX - r.minX, d = r.maxZ - r.minZ, n = Math.ceil(w / 0.7), m = Math.ceil(d / 0.7), values: number[] = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++)
      values.push(preserveHeight(r, r.minX + (w * i) / n, r.minZ + (d * j) / m));
    surfaces.push({ min: [r.minX, r.minZ], max: [r.maxX, r.maxZ], height: 0, grid: { width: n + 1, height: m + 1, values } });
  }
  const fluids = [
    ...Array.from({ length: 54 }, (_, i) => {
      const z = i - 31, x = riverCenter(Math.min(z, 18)), width = z < 18 ? 4 : Math.max(0.15, 4 - (z - 18));
      return { min: [x - width, z] as [number, number], max: [x + width, z + 1] as [number, number], level: riverLevel, sink: 0.14 };
    }),
    lakeFluid,
    ...preserveRects([]).filter(r => r.biome === 'marsh' || r.biome === 'bamboo').map(r => ({
      min: [r.minX + 0.5, r.minZ + 0.5] as [number, number],
      max: [r.maxX - 0.5, r.maxZ - 0.5] as [number, number],
      level: 0.18,
      sink: 0.14,
    })),
  ];
  return { world: createWorld({ indexBoxes: true, boxes, surfaces, fluids }), boxes, pads };
}
function loadIsland(region: 'cangque' | 'atlantis' | 'four-harbors') {
  const folder = 'public/ocean/' + region + '/';
  const [cx, cz] = region === 'cangque' ? [0, cq.z] : [maps.find(m => m.id === region)!.center[0], maps.find(m => m.id === region)!.center[1]];
  const manifest = JSON.parse(gunzipSync(readFileSync(folder + 'manifest.gz')).toString());
  const boxes: Box[] = [], surfaces: GroundSurface[] = [];
  for (const name of readdirSync(folder).filter(n => /^r-?\d+_-?\d+\.pack$/.test(n))) {
    const bytes = readFileSync(folder + name), length = bytes.readUInt32LE(), base = 4 + length;
    const dir = JSON.parse(bytes.toString('utf8', 4, base));
    for (const [key, range] of Object.entries(dir) as [string, [number, number]][]) {
      const cells = /^([bgd])(-?\d+)_(-?\d+)$/.exec(key);
      if (!cells) continue;
      const [, type, ax, az] = cells, ix = +ax, iz = +az;
      if (Math.max(Math.abs(ix), Math.abs(iz)) > 5 || (type !== 'g' && type !== (region === 'cangque' ? 'd' : 'b'))) continue;
      const raw = gunzipSync(bytes.subarray(base + range[0], base + range[0] + range[1]));
      if (type === 'g') {
        const n = Math.round(Math.sqrt(raw.byteLength / (region === 'cangque' ? 10 : 7)));
        const values = Array.from({ length: n * n }, (_, i) => raw.readFloatLE(i * 4) + SEA_LEVEL);
        surfaces.push({ min: [cx + ix * 128, cz + iz * 128], max: [cx + (ix + 1) * 128, cz + (iz + 1) * 128], height: 0, grid: { width: n, height: n, values } });
      } else {
        const data = JSON.parse(raw.toString());
        for (const [x, z, hx, hz, lo, hi, yaw] of (type === 'b' ? data : data.boxes))
          boxes.push({ name: key, min: [cx + x - hx, lo + SEA_LEVEL, cz + z - hz], max: [cx + x + hx, hi + SEA_LEVEL, cz + z + hz], yaw });
      }
    }
  }
  if (region === 'cangque') {
    const { x, z, land, bed, bands } = manifest.urban;
    surfaces.push({ min: [-x, cz - z], max: [x, cz + z], height: land + SEA_LEVEL });
    for (const [a, b, l0, l1, r0, r1] of bands)
      surfaces.push({ min: [Math.min(l0, l1), cz + a], max: [Math.max(r0, r1), cz + b], edges: [l0, l1, r0, r1], height: bed + SEA_LEVEL });
  }
  return { world: createWorld({ boxes, surfaces, indexBoxes: true }), boxes };
}
function localOf(spec: AnchorSpec, x: number, z: number): [number, number] {
  if (spec.island === 'home') return [x, z];
  if (spec.island === 'cangque') return [x, z - cq.z];
  return toLocal(maps.find(m => m.id === spec.island)!, x, z);
}
const minGap = (island: AnchorSpec['island']) => (island === 'home' ? 68 : 50);
function worldOf(spec: AnchorSpec, x: number, z: number): [number, number] {
  if (spec.island === 'home') return [x, z];
  if (spec.island === 'cangque') return [x, z + cq.z];
  return toWorld(maps.find(m => m.id === spec.island)!, x, 0, z).filter((_, i) => i !== 1) as [number, number];
}
function inside(spec: AnchorSpec, x: number, z: number, pad = 0) {
  if (x < spec.minX - pad || x > spec.maxX + pad || z < spec.minZ - pad || z > spec.maxZ + pad) return false;
  if (spec.island === 'home' && Math.hypot(x - 20, z - 64) < 13) return false;
  if (spec.island === 'home' && Math.abs(x - 20) < 3.2 && z > 52 && z < 62) return false;
  if (spec.island === 'home' && Math.hypot(x - 10, z - 17) < 10) return false;
  if (spec.island === 'home' && Math.hypot(x - 5.7, z - 9.5) < 2.6) return false;
  if (spec.island === 'atlantis' && (spec.key === 'quay' || spec.key === 'bridge') && Math.abs(x) < 12) return false;
  if (spec.island === 'four-harbors' && spec.key !== 'court' && Math.abs(spec.z) < 40 && Math.abs(z) < 8) return false;
  if (spec.island === 'four-harbors' && (spec.key === 'south' || spec.key === 'north') && Math.abs(x) < 9) return false;
  if (spec.island === 'four-harbors' && spec.key === 'west' && Math.abs(z) < 8) return false;
  return true;
}
function seek(world: CollisionWorld, spec: AnchorSpec, taken: Vec[], pad: number, boxes: Box[], pads: PlantPad[]): PlacedAnchor | undefined {
  const step = anchorStep(spec.kind), back = anchorCamera(spec.kind);
  for (let k = 0; k < 3200; k++) {
    const a = k * 2.399963, h = 3.8 * Math.pow(k, 0.68);
    const x = spec.x + Math.cos(a) * h, z = spec.z + Math.sin(a) * h;
    if (!inside(spec, x, z, pad)) continue;
    const dx = Math.cos(spec.approach), dz = Math.sin(spec.approach);
    const lx = x + step * dx, lz = z + step * dz;
    if (!inside(spec, lx, lz, pad + 2)) continue;
    const [bx, bz] = worldOf(spec, x, z), [px, pz] = worldOf(spec, lx, lz);
    const gap = minGap(spec.island);
    if (taken.some(p => Math.hypot(p[0] - bx, p[2] - bz) < gap)) continue;
    const y = world.support(bx, bz, 80, true);
    if (y === null || y < spec.minY || y > spec.maxY) continue;
    if (crystalObstacle(bx, y, bz, spec.kind, boxes, pads)) continue;
    const samples = [[bx, bz], [px, pz], [bx - 0.8, bz], [bx, bz + 0.8], [bx + 0.7, bz - 0.6]];
    if (samples.some(([u, v]) => {
      const h = world.support(u, v, y + 2.2, true);
      const wet = world.fluid(u, v);
      return h === null || Math.abs(h - y) > 0.52 || (wet !== null && wet > h - 0.1);
    })) continue;
    if (world.cast([bx, y + 0.4, bz], [bx, y + 3.5, bz], 0.18)) continue;
    const landY = world.support(px, pz, y + 2.2, true)!;
    const moved = world.moveCapsule([bx, y + 0.08, bz], [px - bx, 0, pz - bz], 0.27, 1.15);
    if (Math.hypot(moved.position[0] - px, moved.position[2] - pz) > 0.4) continue;
    const wx = px - bx, wz = pz - bz, len = Math.hypot(wx, wz) || 1;
    const eye: Vec = [px, landY + 1.55, pz];
    const cam: Vec = [px + (wx / len) * back, landY + 1.55, pz + (wz / len) * back];
    if (world.cast(eye, cam, 0.16, true)) continue;
    const approach = Math.atan2(wz, wx);
    return { id: anchorId(spec), x: round(bx), y: round(y), z: round(bz), approach: round(approach), land: [round(px), round(landY + 0.08), round(pz)] };
  }
}
const round = (n: number) => Math.round(n * 1000) / 1000;
interface IslandPack { world: CollisionWorld; boxes: Box[]; pads: PlantPad[] }
const worlds = new Map<string, IslandPack>();
function worldFor(island: AnchorSpec['island']) {
  const cached = worlds.get(island);
  if (cached) return cached;
  const pack = island === 'home' ? homePack() : { ...loadIsland(island), pads: [] as PlantPad[] };
  worlds.set(island, pack);
  return pack;
}
const previous = JSON.parse(readFileSync('src/home/anchors.placed.json', 'utf8')) as PlacedAnchor[];
const checkOnly = process.argv.includes('--check');
const placed: PlacedAnchor[] = [], taken: Vec[] = [];
const packed = anchorSpecs.filter(spec => !isGlass(spec.island));
for (const spec of packed) {
  const { world, boxes, pads } = worldFor(spec.island);
  const old = previous.find(site => site.id === anchorId(spec));
  const [lx, lz] = old ? localOf(spec, old.x, old.z) : [NaN, NaN];
  const obstacle = old ? crystalObstacle(old.x, old.y, old.z, spec.kind, boxes, pads) : 'missing';
  const crowded = !!old && taken.some(p => Math.hypot(p[0] - old.x, p[2] - old.z) < minGap(spec.island));
  if (old && !process.argv.includes(old.id) && !obstacle && !crowded && inside(spec, lx, lz, 6)) {
    placed.push(old);
    taken.push([old.x, old.y, old.z]);
    console.log('KEEP', spec.island, spec.key, old.x, old.z);
    continue;
  }
  console.log('MOVE', spec.island, spec.key, crowded ? 'close' : obstacle ?? 'outside');
  if (checkOnly) continue;
  const [cx, cz] = worldOf(spec, spec.x, spec.z);
  const center = world.support(cx, cz, 80, true);
  const site = seek(world, spec, taken, 0, boxes, pads) ?? seek(world, spec, taken, 6, boxes, pads);
  if (!site) {
    console.error('MISS', spec.island, spec.key, 'center', round(cx), round(cz), 'support', center);
    continue;
  }
  placed.push(site);
  taken.push([site.x, site.y, site.z]);
  console.log(spec.island, spec.key, site.x, site.y, site.z, '->', site.land.map(round).join(','));
}
if (checkOnly) {
  console.log(placed.length + ' clear / ' + packed.length);
  if (placed.length !== packed.length) process.exitCode = 1;
} else if (placed.length !== packed.length) {
  console.error(placed.length + '/' + packed.length);
  process.exitCode = 1;
} else {
  writeFileSync('src/home/anchors.placed.json', JSON.stringify(placed, null, 2) + '\n');
}
