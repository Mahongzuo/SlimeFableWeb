import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createWorld, type GroundSurface } from '../src/slime/world';
import type { Vec, Box } from '../src/slime/types';
import { centres, islandSlots, galleryRoute, type OuterId } from '../src/home/people/locations';
import {
  BakedGround,
  horizontal,
  length3,
  routeLength,
  walkRoute,
  collisionRoute,
} from '../src/home/people/map-routing';
import { maps, toWorld } from '../src/home/islands/outer/maps';
import { SEA_LEVEL } from '../src/home/layout';

function loadWorld(region: OuterId) {
  const [cx, cz] = centres[region],
    folder = 'public/ocean/' + region + '/';
  const manifest = JSON.parse(gunzipSync(readFileSync(folder + 'manifest.gz')).toString());
  const boxes: Box[] = [],
    surfaces: GroundSurface[] = [];
  for (const name of readdirSync(folder).filter((n) => /^r-?\d+_-?\d+\.pack$/.test(n))) {
    const bytes = readFileSync(folder + name),
      length = bytes.readUInt32LE(),
      base = 4 + length,
      dir = JSON.parse(bytes.toString('utf8', 4, base));
    for (const [key, range] of Object.entries(dir) as [string, [number, number]][]) {
      const cells = /^([bgd])(-?\d+)_(-?\d+)$/.exec(key);
      if (!cells) continue;
      const [, type, ax, az] = cells,
        ix = +ax,
        iz = +az;
      if (
        Math.max(Math.abs(ix), Math.abs(iz)) > 5 ||
        (type !== 'g' && type !== (region === 'cangque' ? 'd' : 'b'))
      )
        continue;
      const raw = gunzipSync(bytes.subarray(base + range[0], base + range[0] + range[1]));
      if (type === 'g') {
        const n = Math.round(Math.sqrt(raw.byteLength / (region === 'cangque' ? 10 : 7)));
        const values = Array.from({ length: n * n }, (_, i) => raw.readFloatLE(i * 4) + SEA_LEVEL);
        surfaces.push({
          min: [cx + ix * 128, cz + iz * 128],
          max: [cx + (ix + 1) * 128, cz + (iz + 1) * 128],
          height: 0,
          grid: { width: n, height: n, values },
        });
      } else {
        const data = JSON.parse(raw.toString());
        for (const [x, z, hx, hz, lo, hi, yaw] of type === 'b' ? data : data.boxes)
          boxes.push({
            name: key,
            min: [cx + x - hx, lo + SEA_LEVEL, cz + z - hz],
            max: [cx + x + hx, hi + SEA_LEVEL, cz + z + hz],
            yaw,
          });
      }
    }
  }
  if (region === 'cangque') {
    const { x, z, land, bed, bands } = manifest.urban;
    surfaces.push({ min: [-x, cz - z], max: [x, cz + z], height: land + SEA_LEVEL });
    for (const [a, b, l0, l1, r0, r1] of bands)
      surfaces.push({
        min: [Math.min(l0, l1), cz + a],
        max: [Math.max(r0, r1), cz + b],
        edges: [l0, l1, r0, r1],
        height: bed + SEA_LEVEL,
      });
  }
  return createWorld({ boxes, surfaces, indexBoxes: true });
}
import { sites, dist } from '../src/whale-post/book';
import { buildField } from '../src/whale-post/runtime';
import { freshLife } from '../src/life/state';
import { islandAnchors } from '../src/home/anchors';
const run = (job: Generator<void, Vec[], void>) => {
  let r;
  do {
    r = job.next();
  } while (!r.done);
  return r.value;
};
const results = [],
  trails: Record<string, Vec[]> = {};
for (const region of Object.keys(islandSlots) as OuterId[]) {
  const raw = gunzipSync(readFileSync('src/home/people/map-' + region + '.bin.gz')),
    grid = new BakedGround(region, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2));
  const world = loadWorld(region),
    districts = sites.filter((s) => s.island === region);
  for (const site of districts) {
    const f = buildField(site, { life: freshLife() } as any);
    world.boxes.push(...f.boxes);
    f.dispose();
  }
  world.refreshBoxes();
  const start = islandAnchors.find((s) => s.island === region && s.kind === 'main')!.land;
  for (const site of districts) {
    const legs = site.id === 'firefly' ? [start, districts[0].at, site.at] : [start, site.at];
    const path = legs.slice(1).flatMap((to, j) => run(walkRoute(legs[j], to, 1.4, world, grid))),
      walked = [start];
    let p = start,
      detours = 0;
    function advance(to: Vec) {
      const n = Math.max(1, Math.ceil(dist(p, to) / 0.13)),
        prev = p;
      for (let j = 1; j <= n; j++) {
        const x = prev[0] + ((to[0] - prev[0]) * j) / n,
          z = prev[2] + ((to[2] - prev[2]) * j) / n;
        const q = world.moveCapsule(p, [x - p[0], 0, z - p[2]]).position;
        const h = world.support(q[0], q[2], p[1] + 0.325, true);
        if (h === null || h < 0.02 || h < p[1] - 0.85 || Math.hypot(q[0] - x, q[2] - z) > 0.023) return false;
        p = [q[0], h, q[2]];
      }
      walked.push(p);
      return true;
    }
    for (let k = 1; k < path.length; k++) {
      if (advance(path[k])) continue;
      let joined = false;
      walked.splice(Math.max(1, walked.length - 4));
      p = walked.at(-1)!;
      for (const offset of [4, 9, 18]) {
        const end = Math.min(k + offset, path.length - 1),
          r = run(collisionRoute(p, path[end], world));
        if (!r.length || !r.slice(1).every(advance)) continue;
        detours++;
        joined = true;
        k = end;
        break;
      }
      if (!joined) {
        console.log('stuck', k, path.slice(k - 2, k + 3));
        break;
      }
    }
    const ok = dist(p, site.at) < 2;
    const data = {
      id: site.id,
      grounded: ok,
      meters: Math.round(routeLength(walked)),
      detours,
      reached: p,
      target: site.at,
    };
    results.push(data);
    console.log(data.id, ok, data.meters, ok ? '' : data.reached);
    const stops: Vec[] = [];
    let gap = 0;
    for (let j = 1; j < walked.length; j++) {
      gap += dist(walked[j], walked[j - 1]);
      if (gap < 53 || dist(walked[j], site.at) < 32) continue;
      stops.push(walked[j].map((v) => +v.toFixed(2)) as Vec);
      gap = 0;
    }
    trails[site.id] = stops;
  }
}
writeFileSync('qa/evidence/whale-post/routes.json', JSON.stringify(results, null, 2));
if (results.every((r) => r.grounded))
  writeFileSync('src/whale-post/trails.json', JSON.stringify(trails, null, 2) + '\n');
else process.exitCode = 1;
