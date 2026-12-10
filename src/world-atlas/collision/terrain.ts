import { trunks, Foundations } from './landscape';
import type { HomeBuildState } from '../../life/state';
import { BUILD_ITEMS } from '../../home/build-catalog';
import { propDimensions } from '../../home/studio/model-catalog';
import { approachDistance, inside, type Region, type Site } from '../core/catalog';
import type { Vec, Box } from '../../slime/types';
import type { WorldDefinition, FluidVolume } from '../../slime/world';
import { HeightField, NO_FLOOR } from '../../slime/height-field';

// Read permanent geometry cells only. Detail meshes and view-dependent LOD never change support.
export class Terrain {
  trees: ReturnType<typeof trunks>;
  foundations: Foundations;
  orchard: Box[] = [];
  cells: any[];
  sites: Site[] = [];
  extra: Box[] = [];
  constructor(
    public stage: any,
    public r: Region,
    home?: HomeBuildState,
  ) {
    const occupied = (home?.placed ?? []).flatMap((p) => {
      const def = BUILD_ITEMS[p.itemId];
      if (!def) return [];
      const dim = propDimensions(def, p);
      return [{ x: p.x, z: p.z, r: Math.hypot(dim.width, dim.depth) / 2 }];
    });
    for (const tree of home?.trees ?? []) occupied.push({ x: tree.x, z: tree.z, r: 2 });
    this.trees = trunks(stage, r);
    this.foundations = new Foundations(stage, r);
    this.cells = stage.world.wedges[r.i].group.children.filter(
      (m) => m.name.includes('|geo|') && m.geometry?.index,
    );
    for (const p of r.points) {
      const site: Site = {
        p,
        x: p.x,
        z: p.z,
        y: this.height(p.x, p.z),
        land: [p.x, 0, p.z],
        valid: p.kind === 'poi',
      };
      if (p.kind !== 'poi') this.place(site, occupied);
      this.sites.push(site);
    }
    this.clearApproaches();
  }
  // Thin procedural blades along the short path to the plinth. The terrain
  // and mature trees stay intact. This mask belongs to the loaded disc only.
  private clearApproaches() {
    const grass = this.stage.world.terrain.grass;
    if (!grass) return;
    const { c, s } = this.stage.world.ctx[this.r.i],
      step = (this.r.n === 5 ? 7168 : 4480) / 4096;
    for (const site of this.sites) {
      if (!site.valid || site.p.kind === 'poi') continue;
      const cx = c * site.x + s * site.z,
        cz = -s * site.x + c * site.z;
      for (let j = Math.floor((cz - 19) / step) + 2048; j <= Math.ceil((cz + 19) / step) + 2048; j++)
        for (let i = Math.floor((cx - 19) / step) + 2048; i <= Math.ceil((cx + 19) / step) + 2048; i++) {
          if (i < 0 || j < 0 || i >= 4096 || j >= 4096) continue;
          const u = (i - 2047.5) * step,
            v = (j - 2047.5) * step;
          const d = approachDistance(
            c * u - s * v,
            s * u + c * v,
            site.x,
            site.z,
            site.p.approach ?? 0,
            site.p.kind === 'main',
          );
          grass[i + j * 4096] *= Math.max(0, Math.min(1, (d - 1.35) / 1.7));
        }
    }
    this.stage.G.uGrassMask.value.needsUpdate = true;
  }
  height(x: number, z: number) {
    return this.stage.world.terrain.height(this.r.i, x, z) as number;
  }
  water(x: number, z: number) {
    for (const area of this.r.water ?? [])
      if (x >= area.minX && x <= area.maxX && z >= area.minZ && z <= area.maxZ)
        return area.level ?? undefined;
    return this.stage.world.water.levelAt(this.r.i, x, z)?.level as number | undefined;
  }
  nearby(x: number, z: number, d: number) {
    return this.cells.filter((m) => {
      const b = m.geometry.boundingSphere;
      return Math.hypot(b.center.x - x, b.center.z - z) < b.radius + d;
    });
  }
  // Local downward ray, independent of whether the renderer currently culls this district.
  top(x: number, z: number, base: number, limit = 500) {
    const T = this.stage.T,
      ray = new T.Raycaster(new T.Vector3(x, base + limit, z), new T.Vector3(0, -1, 0), 0, limit + 2);
    let y = base;
    for (const m of this.nearby(x, z, 1)) {
      const proxy = new T.Mesh(m.geometry, m.material);
      const hit = ray.intersectObject(proxy, false)[0];
      if (hit) y = Math.max(y, hit.point.y);
    }
    return y;
  }
  place(s: Site, occupied: { x: number; z: number; r: number }[] = []) {
    const main = s.p.kind === 'main',
      d = main ? 4 : 2.3,
      w = this.stage.world,
      yaw = s.p.approach ?? 0,
      dx = Math.cos(yaw),
      dz = Math.sin(yaw);
    for (let k = 0; k < 3200; k++) {
      const a = k * 2.399963,
        h = 3.8 * Math.pow(k, 0.68),
        x = s.p.x + Math.cos(a) * h,
        z = s.p.z + Math.sin(a) * h;
      if (
        !inside(this.r, x, z, 12) ||
        this.trees(x, z, main ? 5 : 3).length ||
        this.trees(x + dx * (d + 2), z + dz * (d + 2), main ? 10 : 7).some(
          (b) => approachDistance(b.min[0], b.min[2], x, z, yaw, main) < 2.6,
        ) ||
        occupied.some((b) => approachDistance(b.x, b.z, x, z, yaw, main) < b.r + 2.6) ||
        this.sites.some((q) => Math.hypot(q.x - x, q.z - z) < 55)
      )
        continue;
      const y = this.height(x, z),
        points = [
          [x, z],
          [x + d * dx, z + d * dz],
          [x - d * 0.5, z],
          [x, z + d * 0.6],
          [x, z - d * 0.6],
        ];
      if (
        points.some(
          ([u, v]) =>
            Math.abs(this.height(u, v) - y) > (k < 450 ? 0.52 : 1.2) ||
            (this.water(u, v) ?? -Infinity) > this.height(u, v) - 0.1 ||
            w.surfaceHeight(this.r.i, u, v, 1.4) > this.height(u, v) + 0.5,
        )
      )
        continue;
      const tops = points.map(([u, v]) => this.top(u, v, this.height(u, v), 850));
      if (tops.some((t) => t > y + 1.4) || Math.max(...tops) - Math.min(...tops) > 1.2) continue;
      // The solver interpolates gentle ground but snaps steep cells. Test its
      // exact support as well as the visual surface before admitting a landing.
      const u = x + d * dx,
        v = z + d * dz,
        ix = Math.floor(u),
        iz = Math.floor(v);
      const data = new Float32Array(9);
      let wet = false;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const px = ix + i,
            pz = iz + j,
            h = this.height(px, pz);
          data[i + 1 + (j + 1) * 3] = h;
          if ((this.water(px, pz) ?? -Infinity) > h - 0.05) wet = true;
        }
      if (wet) continue;
      const hf = new HeightField({ x0: ix - 1.5, z0: iz - 1.5, cell: 1, w: 3, h: 3, data });
      const floor = this.top(u, v, hf.at(u, v)!, 850);
      if (Math.abs(floor - tops[1]) > 0.19) continue;
      Object.assign(s, { x, z, y: tops[0], land: [u, floor + 0.08, v], valid: true });
      return;
    }
  }
  triangles(x: number, z: number, d = 25) {
    const out: number[] = [];
    for (const m of this.nearby(x, z, d * 1.5)) {
      const g = m.geometry,
        p = g.attributes.position.array,
        ix = g.index.array;
      for (let i = 0; i < ix.length; i += 3) {
        const a = ix[i] * 3,
          b = ix[i + 1] * 3,
          c = ix[i + 2] * 3;
        if (
          Math.min(p[a], p[b], p[c]) > x + d ||
          Math.max(p[a], p[b], p[c]) < x - d ||
          Math.min(p[a + 2], p[b + 2], p[c + 2]) > z + d ||
          Math.max(p[a + 2], p[b + 2], p[c + 2]) < z - d
        )
          continue;
        const ux = p[b] - p[a],
          uy = p[b + 1] - p[a + 1],
          uz = p[b + 2] - p[a + 2],
          vx = p[c] - p[a],
          vy = p[c + 1] - p[a + 1],
          vz = p[c + 2] - p[a + 2];
        if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 0.3) continue;
        out.push(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]);
      }
    }
    return out;
  }
  window(pos: Vec): WorldDefinition {
    const x = Math.round(pos[0]),
      z = Math.round(pos[2]),
      w = 73,
      x0 = x - 36,
      z0 = z - 36,
      data = new Float32Array(w * w),
      fluids: FluidVolume[] = [];
    for (let j = 0; j < w; j++) {
      let run: FluidVolume | undefined;
      for (let i = 0; i < w; i++) {
        const u = x0 + i,
          v = z0 + j,
          ok = inside(this.r, u, v),
          y = (data[j * w + i] = ok ? this.height(u, v) : NO_FLOOR);
        const l = ok ? this.water(u, v) : undefined;
        if (l === undefined || l < y - 0.05) {
          run = undefined;
          continue;
        }
        if (run && Math.abs(l - run.level) < 0.1) run.max[0] = u + 0.5;
        else {
          run = { min: [u - 0.5, v - 0.5], max: [u + 0.5, v + 0.5], level: l, sink: 0.14 };
          fluids.push(run);
        }
      }
    }
    const boxes = [...this.r.boxes, ...this.extra, ...this.orchard, ...this.trees(x, z, 34)];
    for (const a of this.sites)
      if (a.valid && a.p.kind !== 'poi') {
        const d = a.p.kind === 'main' ? 1.2 : 0.5;
        boxes.push({
          name: a.p.key,
          min: [a.x - d, a.y - 0.6, a.z - d],
          max: [a.x + d, a.y + d * 0.5, a.z + d],
          camera: true,
        });
      }
    return {
      boxes,
      fluids,
      indexBoxes: true,
      surfaces: [],
      height: { x0: x0 - 0.5, z0: z0 - 0.5, w, h: w, cell: 1, data },
      triangles: this.triangles(x, z),
      bounds: { min: [-6000, -850, -6000], max: [6000, 5000, 6000] },
    };
  }
}
