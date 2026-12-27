import {noSnowFaces} from '../../world/snow/receivers';
import { trunks, Foundations } from './landscape';
import { Structures, localPositions } from './structures';
import type { HomeBuildState } from '../../life/state';
import { BUILD_ITEMS } from '../../home/build-catalog';
import { propDimensions } from '../../home/studio/model-catalog';
import { approachDistance, inside, type Region, type Site } from '../core/catalog';
import type { Vec, Box } from '../../slime/types';
import type { WorldDefinition, FluidVolume, GroundSurface } from '../../slime/world';
import { HeightField, NO_FLOOR } from '../../slime/height-field';
import { courseFor } from '../core/classic';
import { onRoad, vehicleClearance } from './anchor-roads';
import { anchorCollisionBoxes } from '../anchors/colliders';
import { blocks as chinaBlocks } from '../china/layout';

// Always use the source buffers, including hidden detail cells, not the current draw list.
export class Terrain {
  private readonly clearOfVehicles: ReturnType<typeof vehicleClearance>;
  structures: Structures;
  trees: ReturnType<typeof trunks>;
  foundations: Foundations;
  orchard: Box[] = [];
  cells: any[];
  sites: Site[] = [];
  activity: Box[] = [];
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
    if (r.n === 3) {
      for (const room of chinaBlocks[r.i] ?? []) occupied.push({ x: room[0], z: room[2], r: 10.5 });
    }
    this.clearOfVehicles = vehicleClearance(stage.world, r.i);
    this.trees = trunks(stage, r);
    this.structures = new Structures(stage, r);
    this.foundations = new Foundations(stage, r);
    this.cells = stage.world.wedges[r.i].group.children.filter(
      (m) => /\|(geo|detail|micro)\|/.test(m.name) && m.geometry?.index,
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
      const course=courseFor(r.id);
      if(course?.key===p.key){
        const x=p.x+course.approach[0],z=p.z+course.approach[1];
        site.land=[x,this.top(x,z,this.height(x,z),4)+.09,z];
        site.y=Math.max(site.y,this.water(p.x,p.z)??-Infinity);
      }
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
          const radius = site.p.kind === 'main' ? 3.35 : 1.65;
          const edge = Math.min(d - 1.35, Math.hypot(u - cx, v - cz) - radius);
          grass[i + j * 4096] *= Math.max(0, Math.min(1, edge / 1.7));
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
    for (const m of [...this.nearby(x, z, 1), ...this.structures.nearby(x,z,0)]) {
      const proxy = new T.Mesh(m.geometry, m.material);
      if (m.matrix) proxy.matrixWorld.copy(m.matrix);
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
        occupied.some((b) => approachDistance(b.x, b.z, x, z, yaw, main) < b.r + (main ? 3.5 : 2.6)) ||
        this.sites.some((q) => Math.hypot(q.x - x, q.z - z) < 55)
      )
        continue;
      const y = this.height(x, z), radius = main ? 3.35 : 1.65,
        cells = this.nearby(x, z, d + 2);
      // Include the feet and the last step out of the arrival, on either
      // side of the kerb. A painted stripe can hide the actual road surface.
      if (!this.clearOfVehicles(x,y,z,radius) || !this.clearOfVehicles(x+dx*d,y,z+dz*d,1.8) ||
          onRoad(cells,x,y,z,radius+.45) ||
          onRoad(cells,x+dx*d,y,z+dz*d,1.8)) continue;
      const points = [
          [x, z],
          [x + d * dx, z + d * dz],
          [x + (d+1)*dx, z + (d+1)*dz],
          [x + d*dx-dz, z + d*dz+dx],
          [x + d*dx+dz, z + d*dz-dx],
          [x + d*.5*dx, z + d*.5*dz],
        ];
      for (let j=0; j<8; j++) {
        const angle = yaw + j*Math.PI/4;
        points.push([x + radius*Math.cos(angle), z + radius*Math.sin(angle)]);
      }
      // The China disc also paints minor streets directly into terrain
      // channel 7. They have no road mesh, kerb or vehicle path to query.
      const paved = this.r.n === 3 || this.r.id.endsWith('/japan');
      if (paved && points.some(([u,v]) => w.terrain.material?.(this.r.i,u,v,7) > .35)) continue;
      // Thin waterfront rails may fit between two downward samples. Follow
      // the same sinuous bank as vol3/streets, including the arrival path.
      if (this.r.id.endsWith('/shanghai') &&
          points.some(([u,v]) => Math.abs(u - (1192 + 75*Math.sin(v / 240))) < 1.9)) continue;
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
      if (tops.some((t) => t > y + 1.4) || Math.max(...tops) - Math.min(...tops) > .65 ||
          tops.slice(6).some(t => Math.abs(t-tops[0]) > (main ? .31 : .29))) continue;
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
      // Sink the skirt, but keep the uphill edge of the inlay visible.
      const base = Math.max(tops[0], Math.max(...tops.slice(6)) - (main ? .28 : .13));
      if (base - Math.min(...tops.slice(6)) > (main ? .78 : .32)) continue;
      Object.assign(s, { x, z, y: base, land: [u, floor + 0.08, v], valid: true });
      return;
    }
  }
  // Solid river stairway in the imported mesh. Its 360 adjoining boxes have
  // internal caps every 34 cm. Keep the outside walls and sample the tread run
  // as one walkable slope so the capsule cannot catch on those internal faces.
  private readonly stairStart = -156 + 25*Math.sin(1522/165) + 89;
  private stairSurface():GroundSurface[] {
    if(this.r.n!==3 || this.r.i!==6)return [];
    const start=this.stairStart-.15, length=128;
    const values=new Array<number>((length+1)*2);
    for(let j=0;j<=length;j++)for(let i=0;i<2;i++){
      const z=start+j;
      values[j*2+i]=this.stairHeight(1522,z,this.height(1522+(i?2:-2),z))+.03;
    }
    return [{min:[1519.05,start],max:[1524.95,start+length],height:0,grid:{width:2,height:length+1,values}}];
  }
  private stairHeight(x:number,z:number,ground:number){
    if(this.r.n!==3 || this.r.i!==6 || Math.abs(x-1522)>2.99)return ground;
    const run=z-this.stairStart;
    if(run<-.16 || run>126)return ground;
    const tread=7+Math.max(0,Math.min(359,run/.34))*.2+.09;
    const blend=Math.max(0,Math.min(1,(126-run)/4));
    return Math.max(ground,ground+(tread-ground)*blend);
  }
  // palace.js builds tapered marble posts with a ten-sided cap. Keep the
  // original facets for the slime. Animals sweep boxes, so cache the wider
  // base only for posts actually found in the source mesh.
  readonly animalPosts = new Map<string, Box>();
  private palaceCap(p: ArrayLike<number>, a: number, b: number, c: number) {
    const x = Math.round(p[a]), z = Math.round(p[a+2]);
    if ((x !== 1137 && x !== 1454) || Math.abs(z) < 13 || Math.abs(z) > 43 || (Math.abs(z)-13)%6) return false;
    for (const k of [a,b,c]) {
      if (Math.abs(Math.hypot(p[k]-x,p[k+2]-z)-.30) > .001) return false;
    }
    const name = 'palace-post:' + x + ',' + z;
    if (!this.animalPosts.has(name))
      this.animalPosts.set(name, {name, min:[x-.39,3,z-.39], max:[x+.39,p[a+1],z+.39]});
    return true;
  }
  triangles(x: number, z: number, d = 25) {
    const out: number[] = [],omit=new Set<number>();
    const palace = this.r.id.endsWith('/beijing');
    for (const m of [...this.nearby(x, z, d * 1.5), ...this.structures.nearby(x,z,d)]) {
      const g = m.geometry,
        p = m.minX !== undefined ? localPositions(m) : g.attributes.position.array,
        ix = g.index.array,
        mat = g.attributes.aMat?.array;
      for (let i = 0; i < ix.length; i += 3) {
        // Planted leaves, water, decals and particles don't form a solid wall.
        const id = mat?.[ix[i]*4];
        if (id === 32 || id === 44 || id === 45 || id === 47) continue;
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
        if(this.r.n===3 && this.r.i===6 && [a,b,c].every(k=>
          p[k]>=1518.99 && p[k]<=1525.01 && p[k+2]>=this.stairStart-.2 &&
          p[k+2]<=this.stairStart+122.5 && p[k+1]<=7.5+(p[k+2]-this.stairStart)*.2/.34
        ) && !(p[a]===p[b] && p[b]===p[c]))continue;
        const ux = p[b] - p[a],
          uy = p[b + 1] - p[a + 1],
          uz = p[b + 2] - p[a + 2],
          vx = p[c] - p[a],
          vy = p[c + 1] - p[a + 1],
          vz = p[c + 2] - p[a + 2];
        const area2 = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
        // Retain narrow posts/railings while skipping small decorative facets.
        const cap = palace && id === 8 && Math.abs(p[a+1]-4.24)<.001 && uy===0 && vy===0 && this.palaceCap(p,a,b,c);
        if (area2 < 1e-7 || (!cap && !m.solid && area2 < .3 &&
          (area2 < .045 || Math.max(Math.abs(uy), Math.abs(vy), Math.abs(uy-vy)) < .55))) continue;
        // Keep every collider for gameplay. Only uninstanced ground faces
        // can carry a deformable layer. Roof materials follow the actual mesh.
        if(cap || m.minX!==undefined || (id!==undefined&&(
          id===4||id===5||id===14||id===15||id===16||id===21||id===22||
          id>=24&&id!==29&&id!==46)) || Math.abs(uz*vx-ux*vz)<area2*.68)
          omit.add(out.length);
        out.push(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]);
      }
    }
    if(omit.size)noSnowFaces.set(out,omit);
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
          y = (data[j * w + i] = ok ? this.height(u,v) : NO_FLOOR);
      if(this.r.n===3 && this.r.i===6 && Math.abs(u-1522)<3 && v>this.stairStart && v<this.stairStart+127)
        data[j*w+i]-=1.4;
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
    const boxes = [...this.r.boxes, ...this.activity, ...this.extra, ...this.orchard, ...this.trees(x, z, 34)];
    for (const a of this.sites)
      if (a.valid && a.p.kind !== 'poi') {
        boxes.push(...anchorCollisionBoxes({
          x: a.x,
          y: a.y,
          z: a.z,
          kind: a.p.kind,
          approach: a.p.approach,
          name: 'anchor:' + a.p.key,
        }));
      }
    return {
      boxes,
      fluids,
      indexBoxes: true,
      surfaces: this.stairSurface(),
      height: { x0: x0 - 0.5, z0: z0 - 0.5, w, h: w, cell: 1, data },
      triangles: this.triangles(x, z),
      bounds: { min: [-6000, -850, -6000], max: [6000, 5000, 6000] },
    };
  }
}
