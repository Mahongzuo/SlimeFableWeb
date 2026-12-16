import {playAccent} from '../audio/effects';
import {Workshop} from '../home/houses/workshop';
import {houseId} from '../home/houses/design';
import {L,tx} from '../i18n/locale';
import {busy} from '../meadow/life';
import * as T from 'three';
import type { Field } from './field';
import type { BuildUI } from '../ui/build-ui';
import { BUILD_ITEMS, HOME_PRESETS } from '../home/build-catalog';
import { VOXEL_ITEMS, isVoxelUnlocked, voxelUnitPrice } from '../home/voxel-catalog';
import { ensureHome } from '../life/state';
import { TREE_SPECIES, type TreeSpecies } from '../life/orchard';
import { CROPS } from '../life/catalog';
import { isPresetUnlocked, isBuildItemUnlocked, grantStarterHomeFunds, addHomeXp } from '../life/unlocks';
import { changeShells } from '../life/shell-wallet';
import { recordRoutineAction } from '../life/daily-routine';
import { PROP_TO_MACHINE } from '../life/artisan';
import { beijingDay } from '../life/clock';
import { align, V, Y, clamp } from './world';
import { space, settleColumn, column, type Site } from './settlement';
import { assetOf, footprint } from './grading';
import { editModel, type ModelParameters } from '../home/studio/model-catalog';

function inspectorProp(b?: Site) {
  if (!b) return null;
  const itemId = assetOf(b);
  if (!itemId || !BUILD_ITEMS[itemId]) return null;
  return { ...b, itemId, x: 0, y: 0, z: 0, yaw: b.yaw ?? 0, scale: b.scale ?? 1 };
}
function shape(b: ModelParameters) {
  const { width, depth, ridgeRise, wood, deck, chimney } = b;
  return { width, depth, ridgeRise, wood, deck, chimney };
}
import { disposePieces } from './specimen';

const copy = (a: Site[]) => structuredClone(a);
const price = (sites: Site[]) => sites.reduce((n, s) => n + (s.paid ?? 0), 0);
const extras: [string, string][] = [
  ...['厨房', '工坊', '牧场', '鱼塘'].map((k): [string, string] => [k, k]),
  ...Object.entries(TREE_SPECIES)
    .filter(([, d]) => d.fruitId)
    .map(([k, d]): [string, string] => ['tree:' + k, d.name + ' · 树苗或 ' + d.price + ' 贝壳']),
];
export class PlanetBuilder {
  active = false;
  item = 'farm-bed-wood';
  mode: 'place' | 'select' | 'remove' = 'place';
  selected = '';
  yaw = 0;
  scale = 1;
  snap = false;
  tint?: number;
  center = new V();
  basis = new T.Quaternion();
  zoom = 18;
  angle = 0;
  pitch = 0.98;
  private layer = document.createElement('div');
  private help = document.createElement('dialog');
  private restore: () => void;
  private template?: ModelParameters;
  private hover?: [number, number];
  private ghost?: T.Group;
  private ghostPack: any[] = [];
  private workshop?:Workshop;
  private editHouse(mode:string){
    const g=this.f.g,source=mode==='house'?undefined:this.old,old=mode==='copyHouse'?undefined:source;
    const item=this.f.objects.find(o=>o.site.id===old?.id);
    this.hideGhost();this.hover=undefined;
    this.workshop=new Workshop({
      life:this.l,scene:this.t.scene!,camera:this.t.camera,save:()=>this.f.save(),
      point:g.point(source?new V(...source.n):this.center),
      frame:(p,h,span)=>{
        this.center.copy(p).normalize();this.basis.copy(align(this.center));this.zoom=2.35*span+h*.5;
      },
      initial:mode==='copyHouse'?source?.house:undefined,initialYaw:source?.yaw,
      source:old?.house&&item?{house:old.house,yaw:old.yaw??0,paid:old.paid??0,node:item.node}:undefined,
      orientation:p=>align(p.clone().normalize()),ground:p=>g.point(p.normalize()),
      close:()=>{this.workshop=undefined;this.render()},
      apply:(house,p,yaw,paid,commit)=>{
        const n=p.clone().normalize(),{width,depth,shape,porch,balcony}=house.design,
          r=Math.hypot(width/2,depth/2+(!shape&&(porch||balcony)?1.45:0)),
          list=this.s.built.filter(o=>o!==old);
        if(r>g.r*.31||!space(g,n,r,[...this.f.base,...list])||n.distanceTo(this.f.w.n)*g.r<r+.35)
          return tx(L('请缩小地基或避开角色、水面、陡坡与其他设施','Use a smaller base or move away from your character, water, slopes and buildings'));
        if(commit){
          const id=old?.id??crypto.randomUUID();
          const site:Site={id,name:'自建住宅',asset:houseId,kind:'建筑',n:n.toArray(),r,width,depth,yaw,scale:1,house,paid};
          this.selected=id;this.mode='select';this.commit([...list,site],true);
          if(!this.s.built.includes(site))return tx(L('无法确认改建','Cannot confirm remodel'));
        }
        return '';
      }
    });
  }
  private houseRay(x:number,y:number){
    const ray=new T.Raycaster();ray.layers.enableAll();
    ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),this.t.camera);
    const hit=ray.intersectObject(this.t.globe!.root.getObjectByName('星球地表')!,false)[0];
    return hit?{p:hit.point,ray}:undefined;
  }
  private ghostKey = '';
  private past: Site[][] = [];
  private future: Site[][] = [];
  get preset() {
    return this.mode === 'place' ? HOME_PRESETS.find((p) => p.id === this.item) : undefined;
  }
  private fingers = new Map<number, { x: number; y: number; button: number }>();
  private dragged = false;
  private keys = new Set<string>();
  private last = 0;
  get busy() {
    return this.active || this.ui.isShopOpen || this.help.open;
  }
  get s() {
    return this.f.s;
  }
  get l() {
    return this.f.l;
  }
  get t() {
    return this.f.t;
  }
  get old() {
    return this.s.built.find((b) => b.id === this.selected);
  }
  constructor(
    readonly f: Field,
    readonly ui: BuildUI,
  ) {
    this.layer.className = 'planet-build-view';
    this.layer.hidden = true;
    ui.root.prepend(this.layer);
    this.help.className = 'star-station';
    this.help.innerHTML =
      '<header><h2>星球建造与种植</h2><button>关闭 F1</button></header><section><p>按 V 或从旅行菜单进入建造。拖动地面平移，右键拖动旋转，滚轮或双指缩放。选素材后点绿色预览位置放置。Q / E 旋转，R 缩放。红色表示临水、有遮挡、过陡或尚未解锁。</p><p>选择编辑后点已有物件，再点地面搬迁。可在面板修改朝向、尺寸，或复制到新位置。拆除后恢复原地形。撤销或重做会同时结算贝壳。起步田固定保留。</p><p>素材库的农田与主岛相同。完成建造后靠近田垄按 F 或点提示，选种后自动浇水。缺种时打开种子商店。按提示补水、风授粉、火除草催生或收获。</p></section>';
    document.body.append(this.help);
    this.help.querySelector('button')!.onclick = () => this.help.close();
    this.restore = ui.bindPlanet({
      exit: () => this.close(),
      openOrchardHelp: () => this.help.showModal(),
      selectItem: (id) => this.choose(id),
      selectVoxelBlock: (id) => this.choose(id),
      setVoxelTint: (t) => {
        this.tint = t ?? undefined;
        this.render();
      },
      setTool: () => this.choose('farm-bed-wood'),
      applyPreset: (id) => this.choose(id),
      setVoxelMode: () => this.choose('vx-plaster'),
      toggleDemolish: () => {
        this.mode = this.mode === 'remove' ? 'select' : 'remove';
        this.selected = '';
        this.render();
      },
      transform: (scale) => this.transform(scale ? 0 : Math.PI / 12, scale),
      restore: (redo) => this.history(redo),
      studio: (action, value) => {
        const old = this.old,
          prop = inspectorProp(old);
        if(['house','remodel','copyHouse'].includes(action))return this.editHouse(action);
        if (action === 'delete' && old) return this.remove(old);
        if (action === 'deselect') {
          this.selected = '';
          this.mode = 'select';
        }
        if (action === 'duplicate' && prop) {
          this.choose(prop.itemId);
          this.template = shape(prop);
          this.yaw = prop.yaw;
          this.scale = prop.scale;
        }
        if (action === 'edit' && old && prop) {
          const p = editModel(BUILD_ITEMS[prop.itemId], prop, value);
          const result = this.candidate(new V(...old.n), { ...old, ...shape(p), yaw: p.yaw, scale: p.scale });
          if (typeof result === 'string') {
            this.render();
            return this.status(result);
          }
          this.yaw = p.yaw;
          this.scale = p.scale;
          return this.commit(result, true);
        }
        if (action === 'help') this.help.showModal();
        if (action === 'creative') {
          ensureHome(this.l).creative = !!value;
          f.save();
        }
        if (action === 'selectTool') {
          this.mode = 'select';
          this.selected = '';
        }
        if (action === 'center') this.focus();
        if (action === 'snap') this.snap = !this.snap;
        if (action === 'seeds') this.shop();
        this.render();
      },
      saveSnapshot: (name) => {
        const plans = this.plans();
        if (plans.length >= 3) return this.status('每星最多保存三份布局');
        plans.push({
          id: crypto.randomUUID(),
          name: name.trim() || '布局 ' + (plans.length + 1),
          sites: copy(this.s.built),
        });
        f.save();
        this.render();
      },
      restoreSnapshot: (id) => {
        const p = this.plans().find((a) => a.id === id);
        if (p) this.commit(copy(p.sites));
      },
      deleteSnapshot: (id) => {
        this.s.plans = this.plans().filter((a) => a.id !== id);
        f.save();
        this.render();
      },
    });
    this.layer.onpointerleave = () => {
      this.hover = undefined;
      this.hideGhost();
    };
    this.layer.oncontextmenu = (e) => e.preventDefault();
    this.layer.onwheel = (e) => {
      e.preventDefault();
      this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.001), 5, Math.max(45, f.g.r * 2));
    };
    this.layer.onpointerdown = (e) => {
      this.layer.setPointerCapture(e.pointerId);
      this.dragged = !!this.fingers.size;
      if(this.workshop){
        if(this.dragged)this.workshop.cancel();
        else if(!e.button){const h=this.houseRay(e.clientX,e.clientY);if(h)this.workshop.begin(h.p,h.ray)}
      }
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
    };
    this.layer.onpointermove = (e) => {
      const p = this.fingers.get(e.pointerId),
        x = e.clientX,
        y = e.clientY;
      if (p) {
        const dx = x - p.x,
          dy = y - p.y;
        if (!this.dragged && Math.hypot(dx, dy) < 4) return;
        this.dragged = true;
        const other = [...this.fingers.values()].find((q) => q !== p);
        if (other) {
          const prev = Math.hypot(p.x - other.x, p.y - other.y),
            next = Math.hypot(x - other.x, y - other.y);
          if (next > 2) this.zoom = clamp((this.zoom * prev) / next, 5, Math.max(45, f.g.r * 2));
          this.pan(-dx * 0.5, -dy * 0.5);
        } else if (p.button === 2) {
          this.angle -= dx * 0.008;
          this.pitch = clamp(this.pitch + dy * 0.006, 0.35, 1.48);
        } else if(this.workshop){
          const h=this.houseRay(x,y);if(h)this.workshop.drag(h.p,dy);
        } else this.pan(-dx, -dy);
        p.x = x;
        p.y = y;
        this.hideGhost();
      } else {
        if(this.workshop)return;
        this.hover = [x, y];
        this.point(x, y, false);
      }
    };
    this.layer.onpointerup = (e) => {
      if(this.workshop&&!e.button){
        const h=this.houseRay(e.clientX,e.clientY);if(h)this.workshop.end(h.p,this.dragged);else this.workshop.cancel();
      }else if (this.fingers.has(e.pointerId) && !this.dragged && e.button === 0) this.point(e.clientX, e.clientY, true);
      this.fingers.delete(e.pointerId);
    };
    this.layer.onlostpointercapture = (e) => {if(this.fingers.delete(e.pointerId))this.workshop?.cancel()};
  }
  plans() {
    return (this.s.plans ??= this.s.snap ? [{ id: 'legacy', name: '原星球快照', sites: copy(this.s.snap) }] : []);
  }
  hasSeeds() {
    return Object.keys(this.l.bag).some((k) => CROPS[k] && this.l.bag[k] > 0);
  }
  seeds(pick: (id: string) => void) {
    this.t.clear();
    this.t.releasePlanetLook(true);
    this.ui.openSeedPicker(
      this.l,
      pick,
      () => this.resume(),
      () => this.shop(),
    );
  }
  shop() {
    this.t.clear();
    this.t.releasePlanetLook(true);
    this.ui.openSeedShop(
      this.l,
      beijingDay(),
      (msg) => {
        this.f.save();
        this.f.say(msg);
      },
      () => this.resume(),
    );
  }
  resume() {
    if (this.active) this.render();
    else this.t.resumePlanetLook();
  }
  focus() {
    this.center.copy(this.f.w.n);
    this.basis.copy(this.f.w.q);
    this.angle = this.t.yaw;
    this.hideGhost();
  }
  open(b?: Site) {
    if (this.f.fight.forms.busy) return;
    this.t.clear();
    this.t.releasePlanetLook(true);
    this.active = true;
    this.layer.hidden = false;
    this.focus();
    document.body.classList.add('planet-building');
    if (grantStarterHomeFunds(this.l)) this.f.save();
    this.choose('farm-bed-wood');
    if (b) this.select(b);
  }
  close() {
    this.workshop?.close();this.help.close();
    this.ui.closeSeedShop();
    this.active = false;
    this.layer.hidden = true;
    this.hover = undefined;
    this.fingers.clear();
    this.keys.clear();
    this.hideGhost();
    this.ui.show(false);
    document.body.classList.remove('planet-building');
    this.t.clear();
    this.t.resumePlanetLook();
  }
  dispose() {
    if (this.active) this.close();
    this.restore();
    this.layer.remove();
    this.help.remove();
  }
  choose(id: string) {
    this.selected = '';
    this.template = undefined;
    this.item = id;
    this.mode = 'place';
    this.scale = 1;
    this.yaw = 0;
    this.render();
  }
  select(b: Site) {
    this.selected = b.id;
    this.mode = 'select';
    this.scale = b.scale ?? 1;
    this.yaw = b.yaw ?? 0;
    this.render();
  }
  status(s: string) {
    this.ui.setStatus(s);
  }
  render() {
    this.hideGhost();
    if (!this.active) return;
    const h = ensureHome(this.l),
      old = this.old;
    this.ui.show(true, this.l, {
      selectedId: this.item,
      presetId: this.preset?.id,
      expandMode: false,
      voxelMode: !!VOXEL_ITEMS[this.item] && this.mode === 'place',
      selectedVoxelId: this.item,
      voxelTint: this.tint ?? null,
      souvenirCount: this.t.save.data.souvenirs.length,
      studio: { creative: h.creative, selection: inspectorProp(old) },
      demolish: this.mode === 'remove',
      canUndo: !!this.s.undo,
      canRedo: !!this.s.redo,
      planet: {
        items: extras,
        plans: this.plans(),
        snap: this.snap,
        hint:
          this.mode === 'remove'
            ? '点已建物拆除并恢复地形'
            : this.mode === 'select' && !old
              ? '点选已有建筑或田垄'
              : (old
                  ? '搬迁 ' + old.name
                  : (this.preset?.name ??
                    BUILD_ITEMS[this.item]?.name ??
                    VOXEL_ITEMS[this.item]?.name ??
                    extras.find((a) => a[0] === this.item)?.[1])) +
                ' · ' +
                Math.round((this.yaw * 180) / Math.PI) +
                '° · ' +
                this.scale.toFixed(2) +
                ' 倍 · 点地面放置，自动整平。拖动平移，滚轮或双指缩放。',
      },
    });
  }
  pan(dx: number, dy: number) {
    const v = new V(dx, 0, dy / Math.sin(this.pitch)).applyAxisAngle(Y, this.angle).applyQuaternion(this.basis);
    const next = this.center
      .clone()
      .addScaledVector(v, this.zoom / (innerHeight * this.f.g.r))
      .normalize();
    this.basis.premultiply(new T.Quaternion().setFromUnitVectors(this.center, next)).normalize();
    this.center.copy(next);
  }
  camera(c: T.PerspectiveCamera) {
    if (!this.active) return;
    const now = performance.now(),
      d = Math.min(40, now - this.last) * 0.34;
    this.last = now;
    const dx = +this.keys.has('KeyD') - +this.keys.has('KeyA'),
      dy = +this.keys.has('KeyS') - +this.keys.has('KeyW');
    if (dx || dy) {
      this.pan(dx * d, dy * d);
      this.hideGhost();
    }
    const target = this.f.g.point(this.center);
    c.position
      .copy(
        new V()
          .setFromSphericalCoords(this.zoom, Math.PI / 2 - this.pitch, this.angle)
          .applyQuaternion(this.basis),
      )
      .add(target);
    c.up.copy(this.center);
    c.lookAt(target);
    this.workshop?.updateCamera();
  }
  key(e: KeyboardEvent, on: boolean) {
    if (!this.busy) return false;
    e.stopImmediatePropagation();
    if (!on) {
      this.keys.delete(e.code);
      return true;
    }
    if (
      (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) &&
      !['Escape', 'F1'].includes(e.code)
    )
      return true;
    e.preventDefault();
    if (e.repeat) return true;
    if (e.code === 'F1') {
      this.help.open ? this.help.close() : this.help.showModal();
      return true;
    }
    if (this.help.open) {
      if (e.code === 'Escape') this.help.close();
      return true;
    }
    if (this.ui.isShopOpen) {
      if (e.code === 'Escape') {
        this.ui.closeSeedShop();
        this.resume();
      }
      return true;
    }
    if (['Escape', 'KeyV'].includes(e.code)) this.close();
    else if ((e.ctrlKey || e.metaKey) && ['KeyZ', 'KeyY'].includes(e.code))
      this.history(e.shiftKey || e.code === 'KeyY');
    else if (e.code === 'KeyQ' || e.code === 'KeyE')
      this.transform(((e.code === 'KeyQ' ? 1 : -1) * Math.PI) / 12, false);
    else if (e.code === 'KeyR') this.transform(0, true);
    else if (['Delete', 'Backspace'].includes(e.code) && this.old) this.remove(this.old);
    else this.keys.add(e.code);
    return true;
  }
  transform(delta: number, resize: boolean) {
    if(resize&&this.old?.house)return this.editHouse('remodel');
    const old = this.old,
      scale = resize ? (this.scale === 1 ? 1.2 : this.scale === 1.2 ? 0.85 : 1) : this.scale;
    this.yaw += delta;
    this.scale = scale;
    if (old) {
      const result = this.candidate(new V(...old.n));
      if (typeof result === 'string') {
        this.scale = old.scale ?? 1;
        this.yaw = old.yaw ?? 0;
        return this.status(result);
      }
      this.commit(result, true);
    } else {
      this.render();
      if (this.hover) this.point(...this.hover, false);
    }
  }
  hideGhost() {
    for (const p of this.ghostPack.splice(0)) {
      p.group.removeFromParent();
      p.dispose();
    }
    if (this.ghost) disposePieces(this.ghost);
    this.ghost = undefined;
    this.ghostKey = '';
  }
  point(x: number, y: number, apply: boolean) {
    const ray = new T.Raycaster();
    ray.layers.enable(1);
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.t.camera);
    const ground = this.t.globe!.root.getObjectByName('星球地表')!;
    const hit = ray.intersectObject(ground, false)[0];
    if (!hit) {
      this.hideGhost();
      return;
    }
    const n = hit.point.clone().normalize();
    if (this.mode !== 'place' && (!this.old || this.mode === 'remove')) {
      if (!apply) return;
      let best: Site | undefined,
        dist = Infinity;
      for (const o of this.f.objects) {
        if (!this.s.built.includes(o.site)) continue;
        const h = ray.intersectObject(o.node, true)[0];
        const d =
          h?.distance ??
          (n.distanceTo(new V(...o.site.n)) * this.f.g.r < (o.site.r ?? 1) ? hit.distance : Infinity);
        if (d < dist) {
          dist = d;
          best = o.site;
        }
      }
      if (!best) return this.status('请点本星已建造的物件。起步田固定保留。');
      if (this.mode === 'remove') this.remove(best);
      else this.select(best);
      return;
    }
    if (this.snap) n.multiplyScalar(this.f.g.r).round().normalize();
    const result = this.candidate(n);
    if (apply) {
      if (typeof result === 'string') return this.status(result);
      this.commit(result);
      return;
    }
    const ok = typeof result !== 'string',
      count = this.preset?.items.length ?? 1;
    const models = ok ? result.slice(-count) : this.preset ? this.group(n) : [this.draft(n)];
    const key = [this.item, this.selected, ok, models[0].level].join('/');
    if (this.ghostKey !== key) {
      this.hideGhost();
      this.ghostKey = key;
      this.ghost = new T.Group();
      this.t.scene!.add(this.ghost);
      for (const b of models) {
        const o = this.f.facility(b, this.ghostPack);
        const { width, depth } = footprint(b);
        const ring = new T.Mesh(
          new T.RingGeometry(0.96, 1, 64),
          new T.MeshBasicMaterial({
            color: ok ? 0x38f1ae : 0xff4631,
            side: T.DoubleSide,
            depthTest: false,
            transparent: true,
            depthWrite: false,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.scale.set((width * 0.73) / o.scale.x, (depth * 0.73) / o.scale.z, 1);
        ring.position.y = 0.13;
        ring.renderOrder = 800;
        o.add(ring);
        this.ghost.add(o);
      }
    }
    models.forEach((b, i) => {
      const o = this.ghost!.children[i];
      this.f.place(o, new V(...b.n), (b.level ?? 0) + 0.06);
      o.rotateY(b.yaw ?? 0);
    });
    this.status(ok ? '可放置 · 地表将沿建筑底面整平' : result);
  }
  // Transport the group's axes to each footprint, including across the south pole.
  group(n: T.Vector3) {
    const p = this.preset!,
      rotation = align(n).multiply(new T.Quaternion().setFromAxisAngle(Y, this.yaw));
    let allocated = 0,
      total = 0;
    const cost = ensureHome(this.l).creative ? 0 : p.discountPrice,
      full = p.items.reduce((s, a) => s + BUILD_ITEMS[a.itemId].price, 0);
    return p.items.map((a, i) => {
      const axis = new V(a.dx * this.scale, this.f.g.r, a.dz * this.scale).normalize().applyQuaternion(rotation);
      const dir = new V(Math.sin(a.yaw), 0, Math.cos(a.yaw))
        .applyQuaternion(rotation)
        .applyQuaternion(new T.Quaternion().setFromUnitVectors(n, axis))
        .applyQuaternion(align(axis).invert());
      const b = this.draft(axis, a.itemId, this.scale * (a.scale ?? 1));
      b.yaw = Math.atan2(dir.x, dir.z);
      total += BUILD_ITEMS[a.itemId].price;
      const paid = i === p.items.length - 1 ? cost : Math.round((cost * total) / Math.max(1, full));
      b.paid = paid - allocated;
      allocated = paid;
      return b;
    });
  }
  draft(n: T.Vector3, k = this.item, scale = this.scale): Site {
    const old = this.old,
      d = BUILD_ITEMS[k],
      v = VOXEL_ITEMS[k],
      tree = k.startsWith('tree:') ? TREE_SPECIES[k.slice(5) as TreeSpecies] : undefined;
    const kind = d?.farmBed
      ? '农田'
      : v
        ? '体素'
        : tree
          ? '果树'
          : !d
            ? k
            : PROP_TO_MACHINE[k]
              ? '工坊'
              : /pond/.test(k)
                ? '鱼塘'
                : /coop|barn/.test(k)
                  ? '牧场'
                  : '建筑';
    const b: Site = old
      ? { ...old }
      : {
          ...this.template,
          id: crypto.randomUUID(),
          n: [],
          kind,
          name: d?.name ?? v?.name ?? tree?.name ?? kind,
          asset: tree ? k.slice(5) : d || v ? k : undefined,
          tint: v ? this.tint : undefined,
        };
    b.n = n.toArray();
    b.yaw = this.yaw;
    b.scale = b.kind === '体素' ? 1 : scale;
    const { width, depth } = footprint(b);
    b.r = b.kind === '体素' ? 0.49 : Math.hypot(width, depth) / 2;
    return b;
  }
  candidate(n: T.Vector3, edited?: Site): Site[] | string {
    if (this.preset) {
      if (!ensureHome(this.l).creative && !isPresetUnlocked(this.l, this.item)) return '景组尚未解锁';
      const group = this.group(n),
        g = this.f.g;
      if (price(group) > this.l.coins) return '贝壳不足';
      for (const b of group) {
        const p = new V(...b.n);
        if (!space(g, p, b.r!, [...this.f.base, ...this.s.built]) || p.distanceTo(this.f.w.n) * g.r < b.r! + 0.35)
          return '景组需要一片连续空地，请换位置或缩小';
      }
      return [...this.s.built, ...group];
    }
    const b = edited ?? this.draft(n),
      old = this.old,
      g = this.f.g,
      others = copy(this.s.built.filter((a) => a.id !== b.id)),
      h = ensureHome(this.l);
    if (edited) {
      const { width, depth } = footprint(b);
      b.r = Math.hypot(width, depth) / 2;
    }
    if (!old && !h.creative) {
      const k = this.item,
        d = BUILD_ITEMS[k],
        v = VOXEL_ITEMS[k],
        tree = b.kind === '果树' ? TREE_SPECIES[b.asset as TreeSpecies] : undefined;
      if (
        (d && !isBuildItemUnlocked(this.l, k, h)) ||
        (v && !isVoxelUnlocked(this.l, k, this.t.save.data.souvenirs.length))
      )
        return '尚未解锁，提升等级或切换创造模式';
      b.paid = d?.price ?? (v ? voxelUnitPrice(this.l, k) : tree && !this.l.bag[tree.saplingId] ? tree.price : 0);
      if (b.paid > this.l.coins) return '贝壳不足';
    }
    if (old?.kind === '体素') settleColumn(others, new V(...old.n), g.r);
    if (b.kind === '体素') {
      const stack = column(others, n, g.r);
      b.level = stack.length;
      if (stack.length) b.n = n.fromArray(stack[0].n).toArray();
    }
    if (
      !space(g, n, b.r!, [...this.f.base, ...others], b.kind === '体素') ||
      (n.distanceTo(this.f.w.n) * g.r < b.r! + 0.35 &&
        !(old?.kind === '农田' && n.distanceTo(new V(...old.n)) < 1e-6))
    )
      return '请避开水面、陡坡、角色和已有设施';
    return [...others, b];
  }
  remove(b: Site) {
    const next = copy(this.s.built.filter((x) => x.id !== b.id));
    if (b.kind === '体素') settleColumn(next, new V(...b.n), this.f.g.r);
    this.commit(next);
  }
  history(redo: boolean) {
    const next = redo ? this.s.redo : this.s.undo;
    if (next) this.commit(copy(next), false, redo ? 'redo' : 'undo');
  }
  commit(next: Site[], keep = false, action: 'edit' | 'undo' | 'redo' = 'edit') {
    const s = this.s,
      h = ensureHome(this.l);
    for (const b of s.built)
      if (!next.some((a) => a.id === b.id)) {
        const k = this.f.key(b);
        if (
          busy(this.l,k)||this.l.plots[k] ||
          h.machines?.[k] ||
          h.fishing?.ponds[k] ||
          h.ranch?.animals.some((a) => a.homeId === k)
        )
          return this.status('请先收获、领取或安置住户。搬迁会保留生产。');
      }
    const delta = price(s.built) - price(next);
    if (delta && !changeShells(this.l, delta, delta > 0 ? 'refund' : 'spend', 'build'))
      return this.status('贝壳不足，无法恢复布局');
    for (const b of next)
      if (b.kind === '果树' && !h.trees.some((t) => t.id === this.f.key(b))) {
        const species = b.asset as TreeSpecies,
          seed = TREE_SPECIES[species].saplingId;
        if (!h.creative && !b.paid && this.l.bag[seed]) this.l.bag[seed]--;
        h.trees.push({
          id: this.f.key(b),
          tileId: 'planet/' + this.f.g.p.id,
          species,
          x: 0,
          z: 0,
          plantedAt: Date.now(),
        });
      }
    if (action === 'edit' && next.length > s.built.length && !h.creative) {
      recordRoutineAction(this.l, 'home_build');
      addHomeXp(this.l, 2);
    }
    if (action === 'undo') {
      if (s.redo) this.future.push(s.redo);
      s.redo = s.built;
      s.undo = this.past.pop();
    } else {
      if (s.undo) this.past.push(s.undo);
      if (this.past.length > 39) this.past.shift();
      s.undo = s.built;
      if (action === 'edit') this.future = [];
      s.redo = this.future.pop();
    }
    s.built = next;
    if (!keep) this.selected = '';
    this.hideGhost();
    this.f.refresh();
    this.f.save();
    playAccent('place');
    this.render();
  }
}
