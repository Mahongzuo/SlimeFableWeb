// Pure CPU work shared by the module worker and the synchronous fallback.
import * as T from 'three';
import { PlanetSurface, V, Y, random, clamp, ease } from './world';

// Each cube vertex has an exact integer grid address. Weld once per source
// vertex, preserving face winding and the previous first-use index order.
export function weldedCube(segments: number) {
  const cube = new T.BoxGeometry(2, 2, 2, segments, segments, segments);
  const pos = cube.attributes.position,
    side = segments + 1;
  const xyz = new Float32Array((6 * segments * segments + 2) * 3);
  const ids = new Map<number, number>(),
    remap = new Int32Array(pos.count).fill(-1);
  const index = cube.index!;
  const grid = (x: number) => Math.round(((x + 1) * segments) / 2);
  for (let i = 0; i < index.count; i++) {
    const old = index.getX(i);
    if (remap[old] < 0) {
      const x = pos.getX(old),
        y = pos.getY(old),
        z = pos.getZ(old);
      const key = (grid(x) * side + grid(y)) * side + grid(z);
      let id = ids.get(key);
      if (id === undefined) {
        id = ids.size;
        ids.set(key, id);
        xyz[3 * id] = x;
        xyz[3 * id + 1] = y;
        xyz[3 * id + 2] = z;
      }
      remap[old] = id;
    }
    index.setX(i, remap[old]);
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position', new T.BufferAttribute(xyz, 3));
  return geo;
}

export function buildTerrain(g: PlanetSurface, mini: boolean) {
  const ts = g.p.terrain,
    snow = ts.frost >= 0.7,
    r = g.r;
  const segments = mini ? 26 : r <= 44 ? 132 : r <= 82 ? 172 : 208;
  const geo = weldedCube(segments);

  // Compress the grid around the axes, keeping all twelve cube edges welded.
  const density = snow && !mini ? 2.35 : 1.6;
  const warp = (v: number) => Math.sinh(v * density) / Math.sinh(density);
  const raw = geo.attributes.position;
  for (let i = 0; i < raw.count; i++) raw.setXYZ(i, warp(raw.getX(i)), warp(raw.getY(i)), warp(raw.getZ(i)));

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const n = new V();
  const c = new T.Color();
  const darkCol = new T.Color(ts.grassDark);
  const lightCol = new T.Color(ts.grassLight);
  const peakCol = ts.peakColor != null ? new T.Color(ts.peakColor) : null;
  const bandCol = ts.bandColor != null ? new T.Color(ts.bandColor) : null;
  const oasisCol = new T.Color(g.p.flora.grassTip);

  // Bake soft canopy & building contact AO directly into terrain vertices
  const cells = new Map<string, any[]>();
  for (const tree of [...g.trees, ...g.features.filter((f) => f.block && f.kind !== 'rocket')]) {
    const [x, y, z] = tree.n
      .clone()
      .multiplyScalar(r / 12)
      .toArray()
      .map(Math.floor);
    for (let a = x - 1; a <= x + 1; a++)
      for (let b = y - 1; b <= y + 1; b++)
        for (let d = z - 1; d <= z + 1; d++) {
          const key = [a, b, d].join();
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key)!.push(tree);
        }
  }

  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    const h = g.height(n);
    const x = n.x * r,
      z = n.z * r;
    const tint = clamp(
      0.54 +
        0.34 * g.noise.noise3d(x * 0.083, n.y * r * 0.083, z * 0.083) +
        0.12 * g.noise.noise3d(x * 0.41, n.y * r * 0.41, z * 0.41),
    );
    c.copy(darkCol).lerp(lightCol, tint);

    // Latitudinal gas-giant or sandstone strata bands
    if (ts.bandContrast > 0.01 && bandCol) {
      const bandWave = 0.5 + 0.5 * Math.sin(n.y * 18.0 + g.noise.noise3d(n.x * 2.4, n.y * 2.4, n.z * 2.4) * 1.6);
      c.lerp(bandCol, bandWave * ts.bandContrast);
    }

    // Lush oasis green strip hugging waterways on desert / Martian worlds
    if (ts.oasisGrassOnly && h > 0.2 && h < 2.25) {
      const oasisW = 1 - ease((h - 0.85) / 1.35);
      c.lerp(oasisCol, oasisW * 0.72);
    }

    let shade = 1;
    for (const tree of cells.get(
      n
        .clone()
        .multiplyScalar(r / 12)
        .toArray()
        .map(Math.floor)
        .join(),
    ) ?? []) {
      const d = (n.distanceTo(tree.n) * r) / tree.size;
      shade = Math.min(shade, 0.46 + 0.54 * ease(d / 0.56));
    }
    c.multiplyScalar(shade);
    if (peakCol && h > 6.5) c.lerp(peakCol, clamp((h - 6.5) / 5.5) * 0.55);
    c.toArray(colors, i * 3);
    n.multiplyScalar(r + h);
    pos.setXYZ(i, n.x, n.y, n.z);
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  return geo;
}

function packLayer(items: { pos: T.Vector3; scale: number; yaw: number; seed: number; ao: number; rank: number }[]) {
  items.sort((a, b) => a.rank - b.rank);
  const rootArr = new Float32Array(items.length * 4);
  const metaArr = new Float32Array(items.length * 4);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    rootArr[i * 4] = it.pos.x;
    rootArr[i * 4 + 1] = it.pos.y;
    rootArr[i * 4 + 2] = it.pos.z;
    rootArr[i * 4 + 3] = it.scale;
    metaArr[i * 4] = it.yaw;
    metaArr[i * 4 + 1] = it.seed;
    metaArr[i * 4 + 2] = it.ao;
    metaArr[i * 4 + 3] = it.rank;
  }
  return { rootArr, metaArr };
}
export type MeadowLayer = ReturnType<typeof packLayer>;
export type MeadowData = { center: number[]; normal: number[]; radius: number; layers: MeadowLayer[] }[];
export function scatterMeadow(g: PlanetSurface): MeadowData {
  const patches: MeadowData = [];
  if (g.p.flora.grassDensity <= 0.01) return patches;
  const snow = g.p.terrain.frost >= 0.7;
  const small = g.r <= 44;
  const grid = small ? 3 : g.r <= 82 ? 5 : 6;
  // Spatial lookup for pre-baking soft canopy AO onto grass blades
  const shadeCells = new Map<string, any[]>();
  for (const tree of [...g.trees, ...g.features.filter((f) => f.block && f.kind !== 'rocket')]) {
    const [x, y, z] = tree.n
      .clone()
      .multiplyScalar(g.r / 12)
      .toArray()
      .map(Math.floor);
    for (let a = x - 1; a <= x + 1; a++)
      for (let b = y - 1; b <= y + 1; b++)
        for (let d = z - 1; d <= z + 1; d++) {
          const key = [a, b, d].join();
          if (!shadeCells.has(key)) shadeCells.set(key, []);
          shadeCells.get(key)!.push(tree);
        }
  }

  const baseSamples = snow ? 160 : small ? 2900 : 1950;
  const samplesPerPatch = Math.max(120, Math.round(baseSamples * g.p.flora.grassDensity));

  const oasisOnly = !!g.p.terrain.oasisGrassOnly;
  const hasFlowers = g.p.flora.flowerColors.length > 0;

  for (let axis = 0; axis < 3; axis++) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < grid; i++) {
        for (let j = 0; j < grid; j++) {
          const rng = random(g.p.seed + axis * 73013 + side * 701 + i * 117 + j * 15671);
          const grassItems: { pos: T.Vector3; scale: number; yaw: number; seed: number; ao: number; rank: number }[] =
            [];
          const flowerBuckets: (typeof grassItems)[] = Array.from({ length: 5 }, () => []);

          const centerA = ((i + 0.5) / grid) * 2 - 1;
          const centerB = ((j + 0.5) / grid) * 2 - 1;
          const patchNormal = new V(
            ...(axis === 0
              ? [side, centerA, centerB]
              : axis === 1
                ? [centerA, side, centerB]
                : [centerA, centerB, side]),
          ).normalize();

          const minV = new V(Infinity, Infinity, Infinity);
          const maxV = new V(-Infinity, -Infinity, -Infinity);

          for (let k = 0; k < samplesPerPatch; k++) {
            const a = ((i + rng()) / grid) * 2 - 1;
            const b = ((j + rng()) / grid) * 2 - 1;
            const n = new V(...(axis === 0 ? [side, a, b] : axis === 1 ? [a, side, b] : [a, b, side])).normalize();
            const h = g.height(n);
            if (g.p.id === 'jade' && n.y > 0 && Math.abs(n.z * g.r) < 1.65 && Math.abs(n.x * g.r - 11.8) < 7.2)
              continue;
            if (h < 0.96 || n.distanceTo(Y) * g.r < 2.35) continue;
            if (oasisOnly && h > 2.25) continue;

            const x = n.x * g.r,
              z = n.z * g.r;
            if (n.y > 0 && Math.abs(x - 0.7 * Math.sin(z)) < 1.14 && Math.abs(z) < 10) continue;

            const patchWave =
              0.5 + 0.25 * Math.sin(x * 0.55 + Math.sin(z * 0.65)) + 0.25 * Math.cos(z * 0.72 + x * 0.35);
            if (snow && patchWave < 0.68) continue;

            const pos = g.point(n, h - 0.03);
            minV.min(pos);
            maxV.max(pos);

            let ao = 1;
            const cellKey = n
              .clone()
              .multiplyScalar(g.r / 12)
              .toArray()
              .map(Math.floor)
              .join();
            for (const tree of shadeCells.get(cellKey) ?? []) {
              const d = (n.distanceTo(tree.n) * g.r) / tree.size;
              ao = Math.min(ao, 0.44 + 0.56 * ease(d / 0.55));
            }

            const isFlower = hasFlowers && (snow ? rng() < 0.68 : rng() < patchWave * 0.2);
            const rank = rng();
            if (isFlower) {
              const kind = snow ? 4 : [0, 0, 0, 1, 2, 3][Math.floor(rng() * 6)];
              const sc = (0.78 + rng() * 0.74) * (snow ? 1.05 : 1.18);
              flowerBuckets[kind].push({ pos, scale: sc, yaw: rng() * 6.283, seed: rng(), ao, rank });
            } else {
              const sc = (0.76 + rng() * 0.8) * (0.72 + patchWave * 0.48);
              grassItems.push({ pos, scale: sc, yaw: rng() * 6.283, seed: rng(), ao, rank });
            }
          }

          if (!grassItems.length && flowerBuckets.every((b) => !b.length)) continue;

          const center = minV.clone().add(maxV).multiplyScalar(0.5);
          const radius = Math.max(4, minV.distanceTo(maxV) * 0.5 + 0.8);
          patches.push({
            center: center.toArray(),
            normal: patchNormal.toArray(),
            radius,
            layers: [grassItems, ...flowerBuckets].map(packLayer),
          });
        }
      }
    }
  }
  return patches;
}

type Vec = T.Vector3;
export type PadPlane = {
  n: Vec;
  x: Vec;
  z: Vec;
  r: number;
  margin: number;
  range: number;
  width: number;
  depth: number;
};
export function gradeFromPads(pads: PadPlane[], g: PlanetSurface) {
  function sample(n: Vec, raw: number, grass = false) {
    let weight = 0,
      delta = 0,
      max = 0;
    for (const p of pads) {
      const dot = n.dot(p.n);
      if (dot <= 0 || n.distanceToSquared(p.n) * g.r * g.r > p.range * p.range * 1.6) continue;
      const r = p.r / dot,
        d = Math.max(Math.abs(n.dot(p.x) * r) - p.width / 2, Math.abs(n.dot(p.z) * r) - p.depth / 2);
      if (grass && d < 0.35) return -Infinity;
      if (d <= 0.26) return r - g.r;
      const t = Math.min(1, (d - 0.26) / p.margin),
        w = 1 - t * t * (3 - 2 * t);
      if (w <= 0) continue;
      const k = w / (1 - w);
      weight += k;
      delta += (r - g.r - raw) * k;
      max = Math.max(max, w);
    }
    return weight ? raw + (max * delta) / weight : raw;
  }
  return { sample, pads };
}
// Split an edge using only its endpoints. Both adjacent triangles therefore
// share exactly the same subdivision, including at cube seams.
export function gradedMesh(base: T.BufferGeometry, g: PlanetSurface, grade: ReturnType<typeof gradeFromPads>) {
  const pos = base.getAttribute('position'),
    colors = base.getAttribute('color'),
    idx = base.index!;
  const xyz = Array.from(pos.array as Float32Array),
    rgb = Array.from(colors.array as Float32Array),
    faces: number[] = [],
    mid = new Map<number, number>();
  const a = new V(),
    b = new V(),
    c = new V(),
    m = new V();
  const near = (p: Vec, extra: number) =>
    grade.pads.some((s) => p.distanceToSquared(s.n) * (g.r * g.r) < (s.range * 1.3 + extra) ** 2);
  function midpoint(u: number, v: number, lengthSq: number) {
    if (lengthSq < 0.24 ** 2) return -1;
    m.copy(a.fromArray(xyz, 3 * u).normalize())
      .add(b.fromArray(xyz, 3 * v).normalize())
      .normalize();
    if (!near(m, 0)) return -1;
    const key = Math.min(u, v) * 16777216 + Math.max(u, v);
    let h = mid.get(key);
    if (h === undefined) {
      h = xyz.length / 3;
      mid.set(key, h);
      m.multiplyScalar(g.r + g.naturalHeight(m));
      xyz.push(m.x, m.y, m.z);
      for (let t = 0; t < 3; t++) rgb.push((rgb[u * 3 + t] + rgb[v * 3 + t]) / 2);
    }
    return h;
  }
  // Split all marked sides in a single round. Bisecting just one at
  // a time can generate ever thinner slivers along the grading boundary.
  function split(i: number, j: number, k: number, depth = 0) {
    a.fromArray(xyz, 3 * i).setLength(g.r);
    b.fromArray(xyz, 3 * j).setLength(g.r);
    c.fromArray(xyz, 3 * k).setLength(g.r);
    const ab = a.distanceToSquared(b),
      bc = b.distanceToSquared(c),
      ca = c.distanceToSquared(a);
    const len = Math.sqrt(Math.max(ab, bc, ca));
    if (depth >= 10 || len < 0.24 || !near(m.copy(a).add(b).add(c).normalize(), len)) {
      faces.push(i, j, k);
      return;
    }
    const x = midpoint(i, j, ab),
      y = midpoint(j, k, bc),
      z = midpoint(k, i, ca),
      d = depth + 1;
    if (x >= 0 && y >= 0 && z >= 0) {
      split(i, x, z, d);
      split(j, y, x, d);
      split(k, z, y, d);
      split(x, y, z, d);
    } else if (x >= 0 && y >= 0) pair(i, j, k, x, y, d);
    else if (y >= 0 && z >= 0) pair(j, k, i, y, z, d);
    else if (z >= 0 && x >= 0) pair(k, i, j, z, x, d);
    else if (x >= 0) {
      split(i, x, k, d);
      split(x, j, k, d);
    } else if (y >= 0) {
      split(j, y, i, d);
      split(y, k, i, d);
    } else if (z >= 0) {
      split(k, z, j, d);
      split(z, i, j, d);
    } else faces.push(i, j, k);
  }
  function pair(i: number, j: number, k: number, x: number, y: number, d: number) {
    split(x, j, y, d);
    split(i, x, k, d);
    split(x, y, k, d);
  }
  for (let i = 0; i < idx.count; i += 3) split(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
  for (let i = 0; i < xyz.length; i += 3) {
    m.fromArray(xyz, i);
    const radius = m.length();
    m.normalize();
    if (near(m, 0)) m.multiplyScalar(g.r + grade.sample(m, radius - g.r)).toArray(xyz, i);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function packGeometry(geo: T.BufferGeometry) {
  return {
    position: geo.attributes.position.array as Float32Array,
    color: geo.attributes.color.array as Float32Array,
    normal: geo.attributes.normal.array as Float32Array,
    index: geo.index!.array as Uint16Array | Uint32Array,
  };
}
type Packed = ReturnType<typeof packGeometry>;
export function unpackGeometry(data: Packed) {
  const geo = new T.BufferGeometry();
  for (const key of ['position', 'normal', 'color'] as const)
    geo.setAttribute(key, new T.BufferAttribute(data[key], 3));
  geo.setIndex(new T.BufferAttribute(data.index, 1));
  return geo;
}
export type PreparedGrade = { stamp: string; mesh: Packed };
export type BakedPlanet = { land: Packed; meadow?: MeadowData; grade?: PreparedGrade };
export type BakeRequest = { id: string; grade?: { stamp: string; pads: PadPlane[] } };
export function bake(g: PlanetSurface, request: BakeRequest): BakedPlanet {
  const land = buildTerrain(g, !request.grade);
  const result: BakedPlanet = { land: packGeometry(land) };
  if (request.grade) {
    const pads = request.grade.pads.map((p) => ({
      ...p,
      n: new V().copy(p.n),
      x: new V().copy(p.x),
      z: new V().copy(p.z),
    }));
    result.grade = { stamp: request.grade.stamp, mesh: packGeometry(gradedMesh(land, g, gradeFromPads(pads, g))) };
    result.meadow = scatterMeadow(g);
  }
  return result;
}
