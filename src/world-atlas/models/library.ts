import type { Overrides } from '../collision/reactions';
import { dress, mix, type PersonAppearance } from './wardrobe';
import { human } from './person';
import { automobile, profiles, supported, usa, vehicle, type VehicleAppearance } from './vehicle';
import { rgb } from './shapes';

const motors = `
 if(axle.w>0.0){
   float roll=-iTint.w/axle.w;
   mat2 spin=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
   p.xy=axle.xy+spin*(p.xy-axle.xy);n.xy=spin*n.xy;
   if(axle.x>0.0){
    float angle=-motion.x;
    mat2 steer=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    p.xz=axle.xz+steer*(p.xz-axle.xz);n.xz=steer*n.xz;
   }
 }else p.y+=motion.w*0.012*sin(iTint.w*1.4);
 if(vMat.x==36.0){
  int lamp=int(vMat.y*10.0+0.5);
  bool indicator=lamp>=3&&abs(motion.x)>0.05&&(motion.x>0.0)==(lamp==3)&&fract(uTime*1.6)<0.56;
  if(lamp==2&&motion.y>0.0 || indicator) { vMat.z=1.0;vColor*=2.4; }
  else if(lamp>=3||iTint.w==0.0) vMat.z=-1.0/22.0;
  else vMat.z=mix(lamp==1 ? 0.022 : -0.035, lamp==1 ? 0.48 : 0.23, smoothstep(0.05,0.85,uNight));
 }
 if(vMat.x==33.0)vColor*=iTint.rgb;
 mat2 grade=mat2(cos(motion.z),sin(motion.z),-sin(motion.z),cos(motion.z));
 p.xy=grade*p.xy;n.xy=grade*n.xy;
`;
function roadMaterial(prop: any) {
  const base = prop({ instanced: true }),
    result: any = {};
  for (const pass of ['color', 'depth']) {
    const m = (result[pass] = base[pass].clone());
    m.uniforms = base[pass].uniforms;
    const shader = m.vertexShader,
      start = shader.indexOf('// tint only the surfaces'),
      end = shader.indexOf('vObj = p;', start);
    if (start < 0 || end < 0) throw Error('Missing atlas vehicle vertex hook');
    m.vertexShader =
      'uniform float uNight; attribute vec4 axle; attribute vec4 motion;\n' +
      shader.slice(0, start) +
      motors +
      shader.slice(end);
  }
  return result;
}
interface Subject {
  data: Float32Array;
  index: number;
  run?: any;
  mesh?: any;
  kind: string;
  distance: number;
  area: number;
  seed: number;
  geometry: any;
}
type Batch = {
  mesh: any; geo: any; buffer: any; last: number;
  stride?: { pose: number; weight: number; time: number };
};

// A detail batch belongs to one seed. Ease through a neutral stance when
// yielding or starting again without changing the route or its stride clock.
export function easeStride(batch: Pick<Batch, 'stride'>, dst: Float32Array, offset: number, t: number) {
  const pose = dst[offset + 11], action = Math.floor(pose / 16);
  const old = batch.stride;
  if (action > 2 && action !== 16) {
    batch.stride = undefined;
    return;
  }
  if (!old || t < old.time || t - old.time > 0.3) {
    batch.stride = { pose, time: t, weight: 1 };
    return;
  }
  const dt = t - old.time;
  old.time = t;
  if (Math.floor(old.pose / 16) !== action) {
    old.weight = Math.max(0, old.weight - dt * 8);
    if (old.weight === 0) old.pose = pose;
  } else {
    old.weight = Math.min(1, old.weight + dt * 5);
    old.pose = pose;
  }
  dst[offset + 9] = old.weight * old.weight * (3 - 2 * old.weight);
  dst[offset + 11] = old.pose;
}
const stride = 16,
  capacity = 32;
const step = Math.PI / 4;
export class AtlasModelLibrary {
  overrides?: Overrides;
  disabledMeshes?: Set<any>;
  private humanMat: any;
  private vehicleMat: any;
  private prop: any;
  private frame = 0;
  private batches = new Map<string, Batch>();
  private actors?: any[];
  private sizes = new WeakMap<any, number[]>();
  private history = new Map<
    string,
    { x: number; z: number; yaw: number; speed: number; roll: number; t: number; last: number; turn: number }
  >();
  // Pack four albedos into three exact 24-bit float integers for the far crowd.
  swatch(name: string, raw: number, action: number) {
    const seed = mix(Math.round(Math.fround(raw) * 1e7) + this.volume * 9173);
    const look = dress(seed, name.slice(2), this.volume, Math.floor(raw), Math.floor(action / 16));
    const compact = (c: number) => ((c >> 12) & 3840) | ((c >> 8) & 240) | ((c >> 4) & 15);
    return [
      -look.colors[0],
      look.top >= 36 ? look.colors[0] : look.colors[1],
      compact(look.skin) + 4096 * compact(look.dye),
    ];
  }
  private looks = new Map<number, PersonAppearance>();
  private mobile =
    typeof matchMedia !== 'undefined' &&
    matchMedia('(pointer: coarse)').matches &&
    matchMedia('(max-width: 1024px)').matches;
  stats = { people: 0, cars: 0, fine: 0, cache: 0 };
  constructor(
    private world: any,
    private T: any,
    private Geo: any,
    rig: any,
    prop: any,
    private volume: number,
  ) {
    this.prop = prop;
    this.humanMat = rig('human', [0, 0, 1e9, 2e9]);
    // A soft diffuse bounce keeps the face readable under hats and in
    // building shadows. Attenuate in direct light and at night.
    const material = this.humanMat.color;
    const fog = 'gl_FragColor = vec4(applyFog(col, vW), 1.0);';
    if (!material.fragmentShader.includes(fog)) throw Error('Missing atlas portrait shading hook');
    material.fragmentShader = material.fragmentShader.replace(fog, `
      if (vMat.x == 0.0 && vObj.y > 1.4) {
        float fill = smoothstep(1.4,1.55,vObj.y)*(1.0-0.9*uNight)
          *(1.0-smoothstep(0.02,0.18,max(col.r,max(col.g,col.b))));
        col += min(s.alb*0.42,vec3(0.036))*fill*(0.8+0.2*N.y);
      }
      ${fog}`);
    this.vehicleMat = roadMaterial(prop);
  }
  // Use the same geometry for authored casts, with linear vertex colours for their local Three scene.
  person(kind: string, seed: number, coat?: string, role = '', look?: number, lod = 0) {
    const p = dress(seed, kind, this.volume, seed % 8, 0, look);
    if (coat) p.colors[0] = parseInt(coat.slice(1), 16);
    if (role === 'granny')
      Object.assign(p, { hair: 30, dye: 0xdcd5c7, accessory: 1, top: 26, bottom: 16, frame: 4, skin: 0xd29471 });
    if (role === 'band') Object.assign(p, { top: [24, 25, 22][seed % 3], accessory: seed % 3 === 1 ? 23 : 0 });
    const geo = human(new this.Geo(), p, lod);
    this.linear(geo);
    return geo;
  }
  preview(kind: string, seed: number, lod = 0) {
    const geo = automobile(new this.Geo(), vehicle(kind, seed), lod, this.T);
    this.linear(geo);
    return geo;
  }
  get types() {
    return Object.keys(profiles);
  }
  private linear(geo: any) {
    const a = geo.attributes.aColor,
      out = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = (a.array[i * 4 + j] / 255) ** 2;
    geo.setAttribute('color', new this.T.BufferAttribute(out, 3));
  }
  crowd(kind: string, level: number) {
    const p = dress(375, kind, this.volume, 0, 0, kind === 'woman' ? 102 : 3);
    p.accessory = 0;
    const geo = human(new this.Geo(), p, level === 2 ? 3 : 2, true);
    const a = geo.attributes.aColor,
      f = geo.attributes.aMat;
    const codes = [p.skin, p.colors[0], p.colors[1], p.dye].map((c) =>
      rgb(c).map((v) => Math.round(Math.sqrt(v) * 255)),
    );
    for (let i = 0; i < a.count; i++) {
      const slot = codes.findIndex((row) => row.every((c, j) => c === a.array[i * 4 + j]));
      if (slot < 0) continue;
      f.setY(i, Math.round((slot + 1) * 25.5));
      if (slot === 1) a.setXYZ(i, 255, 255, 255);
    }
    return geo;
  }
  levels(category: string, kind: string, list: any[]) {
    if (category !== 'v' || !supported(kind) || list.length < 2) return list;
    const [x, y, z] = this.dimensions(list[0].geometry);
    const v = vehicle(kind, 0, this.volume);
    const geo = automobile(new this.Geo(), { ...v, body: kind === 'taxi' ? v.body : 0xffffff }, 3, this.T);
    geo.scale(x / v.length, y / v.height, z / v.width);
    for (const l of list.slice(1)) {
      const n = l.near,
        f = l.far;
      l.geometry = geo;
      l.material = this.prop({ instanced: true, lod: [n * 0.92, n * 1.08, f * 0.92, f * 1.08] });
    }
    return list;
  }
  private batch(key: string, build: () => any, person: boolean) {
    let b = this.batches.get(key);
    if (!b) {
      const T = this.T,
        base = build(),
        geo = new T.InstancedBufferGeometry();
      for (const name in base.attributes) geo.setAttribute(name, base.attributes[name]);
      geo.setIndex(base.index);
      const buffer = new T.InstancedInterleavedBuffer(new Float32Array(capacity * stride), stride, 1);
      buffer.setUsage(T.DynamicDrawUsage);
      ['iPos', 'iScale', 'iTint', 'motion'].forEach((name, j) =>
        geo.setAttribute(name, new T.InterleavedBufferAttribute(buffer, 4, 4 * j)),
      );
      const mat = person ? this.humanMat : this.vehicleMat,
        mesh = new T.Mesh(geo, mat.color);
      mesh.name = 'atelier/' + key;
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      geo.instanceCount = 0;
      this.world.scene.add(mesh);
      this.world.shadows.register(mesh, mat.depth, 3);
      this.batches.set(key, (b = { mesh, geo, buffer, last: 0 }));
    }
    b.last = this.frame;
    return b;
  }
  private dimensions(geometry: any) {
    let size = this.sizes.get(geometry);
    if (!size) {
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      size = [max.x - min.x, max.y - min.y, max.z - min.z, min.y];
      this.sizes.set(geometry, size);
    }
    return size;
  }
  private place(s: Subject, lod: number, t: number, people: boolean) {
    const { kind, area, seed, geometry, index: i, data: a, mesh } = s;
    let b: Batch, v: VehicleAppearance | undefined;
    if (people) {
      let p = this.looks.get(seed);
      if (!p) {
        p = dress(seed, kind, this.volume, area, Math.floor(a[i + 11] / 16));
        this.looks.set(seed, p);
      }
      b = this.batch('p/' + seed + '/' + lod, () => human(new this.Geo(), p!, lod, true), true);
    } else {
      const car = (v = vehicle(kind, seed, this.volume, area));
      const spec = { ...car, body: 0xffffff, seed: car.rim + 6 };
      b = this.batch(
        'v/' + car.kind + '/' + (lod < 2 ? car.rim : 0) + '/' + lod,
        () => automobile(new this.Geo(), spec, lod, this.T),
        false,
      );
    }
    if (b.geo.instanceCount >= capacity) return false;
    const dst = b.buffer.array,
      off = b.geo.instanceCount++ * stride;
    dst.set(a.subarray(i, i + 12), off);
    if (people) {
      // Custom meshes already carry their colours. Reserve positive tint.x
      // for the leg proportion, leaving the negative crowd palette intact.
      dst[off + 8] = this.looks.get(seed)!.leg;
      dst[off + 9] = dst[off + 10] = 1;
      if (!off) easeStride(b, dst, off, t);
    }
    if (v) {
      const dim = this.dimensions(geometry),
        swap = mesh && this.volume === 5;
      const extended = kind === 'cablecar';
      const scale = dim[swap ? 2 : 0] / v.length;
      dst[off + 4] *= scale;
      dst[off + 5] *= dim[1] / v.height;
      dst[off + 6] *= dim[swap ? 0 : 2] / v.width;
      if (extended) dst[off + 1] += dim[3];
      dst.set(rgb(v.body), off + 8);
      const id = kind + seed,
        prev = this.history.get(id);
      const x = a[i],
        z = a[i + 2],
        yaw = a[i + 3],
        dt = prev ? t - prev.t : 0;
      const distance = prev ? Math.hypot(x - prev.x, z - prev.z) : 0;
      const moving = prev && dt > 0 && dt < 0.75 && distance < 38;
      const speed = moving ? distance / dt : (prev?.speed ?? 0);
      const turn = moving
        ? Math.min(0.47, Math.max(-0.47, (Math.sin(yaw - prev.yaw) * v.length * 0.6) / Math.max(distance, 0.15)))
        : (prev?.turn ?? 0);
      const roll = (prev?.roll ?? 0) + (moving ? distance : 0);
      dst[off + 11] = (mesh ? roll : a[i + 11]) / Math.max(0.1, scale);
      dst[off + 12] = turn;
      dst[off + 13] = moving && speed + 0.08 < prev.speed ? 1 : 0;
      dst[off + 14] = swap ? -mesh.rotation.x : 0;
      dst[off + 15] = Math.min(1, speed * 0.3);
      this.history.set(id, { x, z, yaw, speed, roll, t, last: this.frame, turn });
    }
    return true;
  }
  update(t: number, camera: any, offset: number) {
    const w = this.world,
      cam = camera.position,
      humans: Subject[] = [],
      cars: Subject[] = [];
    this.frame++;
    for (const { geo, mesh } of this.batches.values()) {
      mesh.visible = false;
      geo.instanceCount = 0;
    }
    const changedMap = new Map<any, Set<number>>();
    const scan = (data: Float32Array, i: number, kind: string, geo: any, people: boolean, run?: any, mesh?: any) => {
      const x = data[i],
        z = data[i + 2],
        a = Math.round(Math.atan2(x, -z) / step) * step;
      const dx = x + Math.sin(a) * offset - cam.x,
        dz = z - Math.cos(a) * offset - cam.z;
      const distance = dx * dx + dz * dz + (data[i + 1] - cam.y) ** 2;
      if (distance > (people ? 45 : run ? 120 : 225) ** 2) return;
      // Keep off-camera shadow casters in the shared crowd batches. Pad the view for
      // swinging limbs and long vehicles, so entering the frame never clips their ends.
      if (distance > 16) {
        w.sphere.center.set(cam.x + dx, data[i + 1] + (people ? 0.92 : 1.1), cam.z + dz);
        w.sphere.radius = people ? 2.35 : Math.max(4, (geo.boundingSphere?.radius || 4) + 1.5);
        if (!w.frustum.intersectsSphere(w.sphere)) return;
      }
      const area = people ? Math.floor(data[i + 7]) : (Math.round(a / step) + 8) % 8;
      const seed = mix(Math.round(data[i + 7] * 1e7) + this.volume * 9173);
      (people ? humans : cars).push({ data, index: i, run, mesh, area, seed, kind, distance, geometry: geo });
    };
    for (const map of [w.sets, w.dynamics])
      for (const [name, set] of map) {
        const people = name.startsWith('p:'),
          kind = name.slice(2);
        if (!people && (!name.startsWith('v:') || !supported(kind))) continue;
        const changedActors = this.overrides?.get(name);
        // Before detail selection, override only the scratch stream. Apply to both
        // sides of each distance fade so a destroyed car cannot leave a ghost.
        if (changedActors)
          for (const { run } of set.levels) {
            if (!run?.mesh.visible) continue;
            const a = run.out;
            let changed = false;
            for (let i = 0; i < run.geo.instanceCount * 12; i += 12) {
              const pose = changedActors.get(a[i + 7]);
              if (pose === undefined) continue;
              changed = true;
              if (pose === null) {
                if (!changedMap.has(run)) changedMap.set(run, new Set());
                changedMap.get(run)!.add(i);
              } else {
                a[i] = pose.x;
                a[i + 1] = pose.y;
                a[i + 2] = pose.z;
                a[i + 3] = pose.yaw;
                a[i + 11] = pose.action;
              }
            }
            if (changed) {
              run.sig = -1;
              run.buffer.needsUpdate = true;
            }
          }
        const level = set.levels[0],
          r = level.run;
        if (!r?.mesh.visible) continue;
        for (let j = 0; j < r.geo.instanceCount; j++)
          if (!changedMap.get(r)?.has(j * 12)) scan(r.out, 12 * j, kind, level.geometry, people, r);
      }
    this.actors ??= w.ctx.flatMap((c: any) =>
      c.group.children
        .filter((m: any) => m.userData.atlasTraffic)
        .map((m: any, i: number) => ({ m, c, mask: m.layers.mask, data: new Float32Array(12), id: i * 0.001 + c.i })),
    );
    for (const { m, c, mask, data, id } of this.actors!) {
      if (this.disabledMeshes?.has(m)) {
        m.layers.mask = 0;
        continue;
      }
      m.layers.mask = mask;
      if (!m.visible || !c.group.visible) continue;
      const { x, y, z } = m.position;
      const [length] = this.dimensions(m.geometry);
      const kind =
        m.userData.atlasTraffic !== 'road'
          ? 'metro'
          : this.volume === 5
            ? usa[m.userData.atlasVariant ?? 0]
            : length > 7
              ? 'double'
              : length < 3.5
                ? 'trike'
                : 'car';
      data.set([
        c.X(x, z),
        y,
        c.Z(x, z),
        m.rotation.y + c.rot - (this.volume === 5 ? Math.PI / 2 : 0),
        m.scale.x,
        m.scale.y,
        m.scale.z,
        id,
      ]);
      scan(data, 0, kind, m.geometry, false, null, m);
    }
    const draw = (items: Subject[], people: boolean, max: number, fine: number) => {
      items.sort((a, b) => a.distance - b.distance);
      let count = 0,
        high = 0;
      for (const s of items) {
        if (count >= max) break;
        const lod = s.distance <= 225 && high < fine ? 0 : s.distance <= 2025 ? 1 : s.distance <= 14400 ? 2 : 3;
        if (!this.place(s, lod, t, people)) continue;
        if (!lod) high++;
        count++;
        if (s.mesh) s.mesh.layers.mask = 0;
        else {
          if (!changedMap.has(s.run)) changedMap.set(s.run, new Set());
          changedMap.get(s.run)!.add(s.index);
        }
      }
      this.stats.fine += high;
      return count;
    };
    this.stats.fine = 0;
    this.stats.people = draw(humans, true, this.mobile ? 36 : 80, this.mobile ? 12 : 24);
    this.stats.cars = draw(cars, false, this.mobile ? 18 : 44, this.mobile ? 6 : 12);
    // Compact only the renderer's scratch stream. Static sorted poses remain intact for traffic contacts.
    for (const [r, removed] of changedMap) {
      let k = 0;
      for (let i = 0; i < r.geo.instanceCount * 12; i += 12)
        if (!removed.has(i)) {
          if (i !== k) r.out.copyWithin(k, i, i + 12);
          k += 12;
        }
      r.geo.instanceCount = k / 12;
      r.mesh.visible = k > 0;
      r.buffer.needsUpdate = true;
      r.sig = -1;
    }
    for (const [key, b] of this.batches) {
      if (b.last === this.frame) {
        b.mesh.visible = true;
        b.buffer.needsUpdate = true;
      } else if (this.batches.size > 152 || this.frame - b.last > 360) this.release(key, b);
    }
    if (this.frame % 90 === 0)
      for (const [id, last] of this.history) if (this.frame - last.last > 180) this.history.delete(id);
    this.stats.cache = this.batches.size;
  }
  private release(key: string, b: Batch) {
    b.mesh.removeFromParent();
    b.geo.dispose();
    this.batches.delete(key);
    const casters = this.world.shadows.casters,
      j = casters.indexOf(b.mesh);
    if (j >= 0) casters.splice(j, 1);
  }
  dispose() {
    for (const [key, b] of this.batches) this.release(key, b);
    for (const m of [this.humanMat, this.vehicleMat]) {
      m.color.dispose();
      m.depth.dispose();
    }
    this.looks.clear();
    this.history.clear();
  }
}
