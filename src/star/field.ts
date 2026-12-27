import {Station,stationKind} from '../meadow/stations';
import {openStation} from '../meadow/panel';
import * as T from 'three';
import type { StarTravel } from './travel';
import { V, Y, align, clamp } from './world';
import {cycle} from '../invasion/book';
import {l} from '../invasion/species';
import { space,collect, contents, landmarks, offset, rollover, village, type Site } from './settlement';
import { specimen, part, disposePieces } from './specimen';
import { ensureHome } from '../life/state';
import { giftStarterSeeds } from '../life/farming';
import { beijingDay } from '../life/clock';
import { FarmRegistry } from '../zones/farm-registry';
import { GroundWorks, assetOf, footprint } from './grading';
import { PlanetBuilder } from './builder';
import { BUILD_ITEMS } from '../home/build-catalog';
import {travelPose} from '../home/ranch-models';
import {petAsset,maturity} from '../life/companion-care';
import { spawnPackModel, updatePackAnimations } from '../home/model-pack';
import { buildProceduralFacility } from '../home/poi-visuals';
import { buildChunkGeometryData } from '../home/voxel-mesher';
import { VOXEL_ITEMS } from '../home/voxel-catalog';
import { createStudioVisual } from '../home/studio/models';
import { StationUI } from './stations';
import { OrbitCombat } from './orbit-combat';
import { treeStage, fruitReady } from '../life/orchard';
import {houseVisual} from '../home/houses/visual';
import {planetRooms} from '../home/houses/planet';
export class Field {
  private houses:ReturnType<typeof planetRooms>[]=[];
  root = new T.Group();
  trail = new T.InstancedMesh(new T.OctahedronGeometry(0.105), new T.MeshBasicMaterial({ color: 0xffcf52 }), 24);
  nextTrail = 0;
  blocks: { n: any; inverse: any; top: number }[] = [];
  base: Site[];
  sites: Site[] = [];
  objects: { site: Site; node: any; idx: number; greet: number }[] = [];
  packs: any[] = [];
  nearest?: Site;
  last = 0;
  nextGrowth = 0;
  growthStamp = '';
  ui: StationUI;
  builder: PlanetBuilder;
  groundWorks: GroundWorks;
  private farmSupports: {site:Site,axis:InstanceType<typeof V>}[] = [];
  farms: FarmRegistry;
  unregister: (() => void)[] = [];
  farmPlayer = {
    get element() {
      return 0;
    },
    mood: () => {},
    toast: (msg: string) => this.say(msg),
  };
  wildSite?:Site;
  wildDate='';
  planWild(){
    this.wildDate=beijingDay();
    const candidates:InstanceType<typeof V>[]=[];
    for(const radius of [4.5,3,2])for(let i=0;i<800&&candidates.length<3;i++){
      const n=new V().setFromSphericalCoords(1,.26+i*.0029,i*2.39996);
      if(!this.g.blocked(n)&&space(this.g,n,radius,this.sites)&&candidates.every(v=>v.distanceTo(n)*this.g.r>8))candidates.push(n);
    }
    const n=candidates[cycle(this.wildDate)%candidates.length];
    this.wildSite=n?{id:'wild-'+this.g.p.id,kind:l('入侵','Incursion'),name:(window as any).__game.wild.title(this.g.p.id),n:n.toArray()}:undefined;
  }
  fight: OrbitCombat;
  pet?: ReturnType<typeof spawnPackModel>;
  private petYaw=0;
  private petDelta=new T.Vector3();
  private petInverse=new T.Quaternion();
  petN: any;
  get w() {
    return this.t.walker!;
  }
  get g() {
    return this.w.ground;
  }
  get l() {
    return this.t.save.data.life;
  }
  get s() {
    return village(this.l, this.g.p.id);
  }
  key(site: Site) {
    return 'planet/' + this.g.p.id + '/' + site.id;
  }
  constructor(readonly t: StarTravel, base?: Site[], grade?: import('./bake').PreparedGrade) {
    this.base = base ?? landmarks(this.g);
    this.trail.count = 0;
    this.trail.frustumCulled = false;
    t.scene!.add(this.root, this.trail);
    this.ui = new StationUI(this);
    this.fight = new OrbitCombat(this);
    this.builder = new PlanetBuilder(this, t.native.host.build);
    this.groundWorks = new GroundWorks(this.g, t.globe!.root, grade);
    const f = this;
    this.farmPlayer = {
      get element() {
        return f.t.slime.element;
      },
      mood: () => {},
      toast: (msg) => f.say(msg),
    };
    this.farms = new FarmRegistry({
      T,
      scene: this.root,
      get life() {
        return f.l;
      },
      toon: (color) => new T.MeshStandardMaterial({ color }),
      dayKey: beijingDay,
      save: () => this.save(),
      openSeedPicker: (_, pick) => this.builder.seeds(pick),
    });
    this.farms.update(0, this.farmPlayer);
    this.g.rooms=(n,alt,supportOnly)=>{
      let floor=-Infinity,ceiling=Infinity,blocked=false;
      for(const query of this.houses){
        const result=query(n,alt,supportOnly);floor=Math.max(floor,result.floor);ceiling=Math.min(ceiling,result.ceiling);blocked||=result.blocked;
      }
      return {floor,ceiling,blocked};
    };
    this.g.extraBlock = (n) =>
      this.s.built.some((b) => {
        if (b.house || b.kind === '体素' || b.kind === '农田') return false;
        const def = BUILD_ITEMS[assetOf(b) ?? ''];
        if (!def) return n.distanceTo(new V(...b.n)) * this.g.r < 0.78;
        if (!def.solid) return false;
        const axis = new V(...b.n);
        if (axis.dot(n) <= 0) return false;
        const local = n
          .clone()
          .applyQuaternion(align(axis).invert())
          .applyAxisAngle(Y, -(b.yaw ?? 0))
          .multiplyScalar(this.g.r);
        const { width, depth } = footprint(b);
        return Math.abs(local.x) < width / 2 + 0.16 && Math.abs(local.z) < depth / 2 + 0.16;
      });
    this.g.extraFloor = (n) => {
      let h = -Infinity;
      for (const b of this.blocks) {
        const dot = n.dot(b.n);
        if (dot <= 0 || n.distanceToSquared(b.n) * this.g.r ** 2 > 1.1) continue;
        const v = n
          .clone()
          .applyQuaternion(b.inverse)
          .multiplyScalar((this.g.r + b.top) / dot);
        if (Math.max(Math.abs(v.x), Math.abs(v.z)) <= 0.55) h = Math.max(h, (this.g.r + b.top) / dot - this.g.r);
      }
      for (const {site:b,axis} of this.farmSupports) {
        const dot = n.dot(axis);
        if (dot <= 0 || n.distanceToSquared(axis) * this.g.r ** 2 > ((b.r ?? 2) + 1) ** 2) continue;
        const { width, depth } = footprint(b),
          def = BUILD_ITEMS[assetOf(b)!];
        const radius = (this.g.r + this.g.height(axis) + (def?.farmBed?.soilOffsetY ?? 0.27) * (b.scale ?? 1)) / dot;
        const local = n
          .clone()
          .applyQuaternion(align(axis).invert())
          .applyAxisAngle(Y, -(b.yaw ?? 0))
          .multiplyScalar(radius);
        if (Math.abs(local.x) <= width / 2 && Math.abs(local.z) <= depth / 2) h = Math.max(h, radius - this.g.r);
      }
      return h;
    };
    this.refresh();
  }
  clear() {
    this.houses=[];
    for (const off of this.unregister.splice(0)) off();
    for (const p of this.packs) {
      p.group.removeFromParent();
      p.dispose();
    }
    this.packs = [];
    this.pet = undefined;
    this.objects = [];
    for (const n of [...this.root.children]) if (n !== this.farms.root) disposePieces(n);
  }
  dispose() {
    this.trail.dispose();
    this.trail.geometry.dispose();
    this.trail.material.dispose();
    this.trail.removeFromParent();
    this.builder.dispose();
    this.groundWorks.dispose();
    this.ui.dispose();
    this.fight.dispose();
    this.clear();
    this.farms.dispose();
    this.root.removeFromParent();
    this.g.rooms=undefined;
    this.g.extraBlock = undefined;
    this.g.extraFloor = undefined;
  }
  save() {
    this.s.updated = Date.now();
    this.t.save.write();
    this.t.native.host.refresh();
  }
  say(s: string) {
    this.t.native.host.ui.toast(s, 2400);
  }
  place(o: any, n: any, y = 0) {
    o.position.copy(this.g.point(n, this.g.height(n) + y));
    o.quaternion.copy(align(n));
  }
  refresh() {
    this.clear();
    rollover(this.s);
    this.blocks = [];
    this.groundWorks.apply([...this.base.filter((b) => b.kind === '农田'), ...this.s.built]);
    this.sites = contents(this.base, this.g.p, this.l);
    this.planWild();
    this.farmSupports = this.sites.filter(b=>b.kind==='农田').map(site=>({site,axis:new V(...site.n)}));
    this.nearest = undefined;
    for (const site of this.sites) {
      if (site.id === 'dock') continue;
      const n = new V(...site.n),
        count = site.kind === '生物' ? (this.t.slime.quality === 'balanced' ? 2 : this.g.r > 70 ? 4 : 3) : 1;
      for (let i = 0; i < count; i++) {
        const o = site.item ? specimen(site.item) : this.facility(site);
        this.root.add(o);
        this.place(o, n, site.level ?? 0);
        o.rotateY(site.yaw ?? 0);
        if(site.house)this.houses.push(planetRooms(site.house,n,o.quaternion,this.g.height(n),this.g.r));
        if (site.kind === '体素')
          this.blocks.push({
            n,
            inverse: o.quaternion.clone().invert(),
            top: this.g.height(n) + (site.level ?? 0) + 0.995,
          });
        this.objects.push({ site, node: o, idx: i, greet: 0 });
      }
    }
    for (const a of ensureHome(this.l).ranch?.animals ?? []) {
      const home = this.s.built.find((b) => this.key(b) === a.homeId);
      if (!home || a.following) continue;
      const pack = spawnPackModel(T, petAsset(a), 0.96, { companion: true, outline: false });
      pack.setAge?.(maturity(a));
      this.packs.push(pack);
      this.root.add(pack.group);
      this.place(pack.group, offset(new V(...home.n), this.g.r, 1.5, 0));
    }
    const pet = ensureHome(this.l).ranch?.animals.find((a) => a.following);
    if (pet) {
      const pack = spawnPackModel(T, petAsset(pet), 1, { companion: true, outline: false });
      pack.setAge?.(maturity(pet));
      this.packs.push(pack);
      this.pet = pack;
      this.root.add(pack.group);
      this.petYaw=0;
      this.petN = this.w.n.clone();
      this.place(pack.group,offset(this.petN,this.g.r,1.1,0));
    }
  }
  facility(b: Site, preview?: any[]) {
    const o = new T.Group(),
      key = this.key(b),
      home = ensureHome(this.l),
      def = BUILD_ITEMS[assetOf(b) ?? ''];
    if(b.house){const pack=houseVisual(b.house);o.add(pack.group);(preview??this.packs).push(pack);return o}
    const kind=stationKind(b.asset??b.kind);
    if(kind){const pack=new Station(kind,this.l,preview?'':key);o.add(pack.group);(preview??this.packs).push(pack);o.scale.setScalar(b.scale??1);return o}
    if (def) {
      const pack =
        createStudioVisual(def, b) ??
        (def.asset.startsWith('procedural-')
          ? buildProceduralFacility(T, def.asset)
          : spawnPackModel(T, def.asset, Math.max(def.width, def.depth), { outline: false, castShadow: true }));
      o.add(pack.group);
      (preview ?? this.packs).push(pack);
      if (!def.sourceId) o.scale.setScalar(b.scale ?? 1);
      if (!preview && def.farmBed)
        this.unregister.push(this.farms.registerBed(def, pack.group, { id: key, x: 0, y: 0, z: 0, parent: o }));
    } else if (b.kind === '果树') {
      const tree = home.trees.find((t) => t.id === key);
      part(o, 'rod', 0x855734, 0, 0.71, 0, 0.14, 0.85, 0.14);
      part(o, 'orb', 0x68a35b, 0, 1.72, 0, 1, 0.85, 1);
      if (tree) {
        o.scale.setScalar({ sapling: 0.4, young: 0.7, adult: 1 }[treeStage(tree, Date.now())]);
        if (fruitReady(tree, Date.now()))
          for (let i = 0; i < 9; i++)
            part(o, 'orb', 0xff9052, 0.94 * Math.sin(i * 4), 1.55 + i * 0.04, 0.94 * Math.cos(i * 4), 0.13);
      }
    } else if (b.kind === '体素') {
      const blockId = b.asset!,
        def = VOXEL_ITEMS[blockId];
      if (def)
        for (const bucket of buildChunkGeometryData(
          [{ blockId, x: 0, y: 0, z: 0, shape: def.defaultShape }],
          new Map(),
        )) {
          const geom = new T.BufferGeometry();
          geom.setAttribute('position', new T.Float32BufferAttribute(bucket.positions, 3));
          geom.setAttribute('normal', new T.Float32BufferAttribute(bucket.normals, 3));
          geom.setIndex(bucket.indices);
          geom.translate(-0.5, 0, -0.5);
          const mesh = new T.Mesh(
            geom,
            new T.MeshStandardMaterial({
              color: b.tint ?? def.color,
              roughness: def.roughness,
              transparent: def.transparent ?? false,
              opacity: def.opacity ?? 1,
              emissive: def.emissive ?? 0,
            }),
          );
          mesh.scale.setScalar(0.995);
          o.add(mesh);
        }
    } else if (!def) {
      part(o, 'rod', 0x895834, 0, 0.57, 0, 0.095, 0.79, 0.095);
      part(o, 'box', 0x346c63, 0, 1.2, 0, 0.47, 0.34, 0.11);
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 96;
      const c = canvas.getContext('2d')!;
      c.fillStyle = '#326660';
      c.fillRect(0, 0, 128, 96);
      c.fillStyle = '#fff0c7';
      c.font = 'bold 46px sans-serif';
      c.textAlign = 'center';
      c.fillText(b.kind.slice(0, 2), 64, 65);
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      for (const sign of [-1, 1]) {
        const m = new T.Mesh(new T.PlaneGeometry(0.91, 0.65), new T.MeshBasicMaterial({ map: tex }));
        m.position.set(0, 1.2, sign * 0.115);
        m.rotation.y = sign < 0 ? Math.PI : 0;
        o.add(m);
      }
      if (['厨房', '牧场', '工坊'].includes(b.kind)) {
        const wood = 0x98613e;
        part(o, 'box', wood, 0, 0.54, 0, 0.79, 0.07, 0.49);
        for (const x of [-0.66, 0.66])
          for (const z of [-0.38, 0.38]) part(o, 'box', wood, x, 0.19, z, 0.06, 0.31, 0.06);
        if (b.kind === '厨房') {
          part(o, 'rod', 0x474350, 0.38, 0.77, 0, 0.28, 0.16, 0.28);
          part(o, 'orb', 0xb14b2d, 0.38, 0.95, 0, 0.29, 0.073, 0.29);
          part(o, 'orb', 0x493b3a, 0.38, 1.05, 0, 0.058);
          for (let i = 0; i < 3; i++) part(o, 'orb', i % 2 ? 0x96be53 : 0xef8040, -0.43, 0.69, (i - 1) * 0.19, 0.086);
        } else if (b.kind === '工坊') {
          for (const x of [-0.49, 0.49]) {
            part(o, 'rod', wood, x, 0.88, 0, 0.22, 0.27, 0.22);
            for (const y of [0.72, 1.04])
              part(o, 'ring', 0xe9b85e, x, y, 0, 0.224, 0.224, 0.224).rotation.x = Math.PI / 2;
          }
        } else {
          for (const x of [-0.66, 0.66]) part(o, 'rod', wood, x, 1.08, 0, 0.042, 0.48, 0.042);
          part(o, 'cone', 0x9f5942, 0, 1.79, 0, 1.19, 0.26, 0.85);
          for (const x of [-0.48, 0.48]) part(o, 'orb', 0xe3bb58, x, 0.75, 0, 0.19, 0.15, 0.24);
        }
      }
      if (b.kind === '钓鱼' || b.kind === '鱼塘') {
        part(o, 'rod', 0x9c7049, 0, 0.07, 0, 0.79, 0.18, 0.79);
        part(o, 'rod', this.g.p.water.shallow, 0, 0.25, 0, 0.69, 0.02, 0.69);
      }
    }
    return o;
  }
  interact() {
    const b = this.nearest;
    if (!b) {
      if (this.t.distance() < 6) void this.t.action('chart');
      return;
    }
    if (b.kind === '农田') {
      if (giftStarterSeeds(this.l)) this.save();
      const key = this.key(b);
      if (!this.l.plots[key] && !this.builder.hasSeeds()) return this.builder.shop();
      this.farms.interaction(key)?.act();
      return;
    }
    if(stationKind(b.asset??b.kind))return openStation(this.l,this.key(b),()=>this.save());
    if (!b.item) return this.ui.open(b);
    if (!collect(this.l, this.g.p, b.item)) return;
    this.say((b.item.home ? '观察到 ' : '采集到 ') + b.item.name + ' · 已记入星球图鉴');
    this.save();
    if (!b.item.home) this.refresh();
    else {
      b.name = b.item.name;
      for (const o of this.objects) if (o.site === b) o.greet = this.t.time + 2;
    }
  }
  prompt() {
    const b = this.nearest;
    if (!b) return null;
    const p = b.kind === '农田' ? this.farms.interaction(this.key(b))?.prompt() : null;
    if (p?.title === '没有种子了') p.sub = '按 F 或点这里打开种子商店';
    const point = this.g.point(new V(...b.n), this.g.height(new V(...b.n)) + 1.12).project(this.t.camera);
    // On upper floors the projected ground marker can cover the player.
    // Reserve space for the guide above, or use the side on short screens.
    const short = innerHeight <= 520;
    const houseY = short ? Math.min(210, innerHeight * .52) : Math.min(260, innerHeight * .45);
    return {
      x: b.house && short ? innerWidth * .24 : clamp(((1 + point.x) * innerWidth) / 2, 115, innerWidth - 115),
      y: b.house ? houseY : clamp(((1 - point.y) * innerHeight) / 2, 155, innerHeight - 130),
      title: p?.title ?? b.name,
      sub: p?.sub ?? 'F / 点按 · ' + (b.item ? (b.item.home ? '观察' : '采集') : '互动'),
    };
  }
  updateHouses(dt: number, foot: T.Vector3, follow: boolean) {
    if (!this.houses.length) return;
    const camera = this.t.camera, player = foot.toArray();
    for (const {site,node} of this.objects) if (site.house)
      node.children[0]?.userData.playHouse?.(camera.position, player, dt, undefined, follow && !this.builder.active ? camera : undefined);
  }
  update(dt: number) {
    this.farms.update(dt, this.farmPlayer);
    const w = this.w,
      g = this.g,
      t = this.t.time;
    if (rollover(this.s)) {
      this.refresh();
      this.save();
      this.say('新的一天，星球采集物已刷新');
    }
    if (t > this.nextGrowth) {
      this.nextGrowth = t + 3;
      const stamp = this.sites
        .map((b) => {
          const key = this.key(b);
          const tree = this.l.home?.trees.find((a) => a.id === key);
          return tree ? treeStage(tree, Date.now()) + fruitReady(tree, Date.now()) : '';
        })
        .join('/');
      if (this.growthStamp && stamp !== this.growthStamp) this.refresh();
      this.growthStamp = stamp;
    }
    updatePackAnimations(dt);
    if(this.wildDate!==beijingDay()&&!(window as any).__game.wild.busy)this.planWild();
    this.fight.update(dt);
    if (this.pet) {
      this.petN.lerp(w.n, Math.min(1, dt * 1.6)).normalize();
      const normal=offset(this.petN,g.r,1.1,0),group=this.pet.group;
      const delta=this.petDelta.copy(group.position).negate();
      this.place(group,normal);
      delta.add(group.position).applyQuaternion(this.petInverse.copy(group.quaternion).invert());
      const pace=Math.hypot(delta.x,delta.z)/Math.max(dt,.001);
      if(pace>.01)this.petYaw=Math.atan2(delta.x,delta.z);
      group.rotateY(this.petYaw);
      this.pet.setPose?.(travelPose(pace,false),pace);
    }
    const previous = this.nearest;
    let near = Infinity;
    this.nearest = undefined;
    for (const o of this.objects) {
      const { site: b, node, idx: i } = o;
      let n = new V(...b.n);
      if (b.kind === '生物') {
        const d = n.distanceTo(w.n) * g.r;
        if (d > 65 && t - this.last < 0.35) continue;
        const a = t * 0.54 + i * 2.4 + b.item!.index,
          move = Math.sin(t * 0.78 + i) > -0.47,
          greet = o.greet > t;
        const v = offset(n, g.r, Math.cos(a) * (0.65 + i * 0.46), Math.sin(a) * (0.67 + i * 0.46));
        if (d < 4 && d > 0.05) v.lerp(w.n, w.speed > 4 ? -0.58 : greet ? 0 : 0.23).normalize();
        const traveling=move&&g.height(v)>.07&&!g.blocked(v);
        if (traveling) {
          const old = node.position.clone().normalize();
          n = old.lerp(v,Math.min(1,dt*3)).normalize();
          this.place(node, n);
          const dir = v.clone().applyQuaternion(align(n).invert());
          node.rotateY(Math.atan2(dir.x, dir.z));
        }else n.copy(node.position).normalize();
        node.userData.animate(t + i, traveling, greet, d);
      } else if (b.item) node.userData.animate(t);
      const dist = n.distanceTo(w.n) * g.r - (previous === b ? 0.25 : 0),
        range = Math.max(2.8, (b.r ?? 1) + 1.65);
      if (dist < range && (dist < near || (dist === near && (b.level ?? 0) > (this.nearest?.level ?? 0)))) {
        near = dist;
        this.nearest = b;
      }
    }
    if (t - this.last > 0.35) this.last = t;
    const hud = this.t.native.host.ui;
    const target = this.t.atlasUI.tracked==='wild-'+this.g.p.id?this.wildSite:this.sites.find((s) => s.id === this.t.atlasUI.tracked);
    this.trail.visible = !!target;
    if (target && t >= this.nextTrail) {
      this.nextTrail = t + 0.17;
      const end = new V(...target.n),
        q = new T.Quaternion().setFromUnitVectors(w.n, end),
        distance = w.n.angleTo(end) * g.r;
      this.trail.count = 0;
      for (let i = 1; i <= 24 && i * 0.9 < distance; i++) {
        const n = w.n.clone().applyQuaternion(new T.Quaternion().slerp(q, (i * 0.9) / distance));
        if (g.blocked(n)) continue;
        const p = g.point(n, Math.max(0, g.floor(n)) + 0.28);
        this.trail.setMatrixAt(this.trail.count++, new T.Matrix4().makeTranslation(p.x, p.y, p.z));
      }
      this.trail.instanceMatrix.needsUpdate = true;
    }
    if (target) {
      const n = new V(...target.n),
        d = Math.round(n.angleTo(w.n) * g.r);
      n.applyQuaternion(w.q.clone().invert());
      const a = Math.atan2(n.x, -n.z) + this.t.yaw;
      const el = hud.root.querySelector('#hud-objective');
      if (el)
        el.textContent =
          '↑↗→↘↓↙←↖'.charAt(((Math.round((a * 4) / Math.PI) % 8) + 8) % 8) + ' ' + target.name + ' · ' + d + ' 米';
    }
  }
}
