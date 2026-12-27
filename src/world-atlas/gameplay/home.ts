import {field as wildlifeClimate} from '../../home/ecology/seasons';
import { HouseClearance } from './house-clearance';
import { AtlasPlants } from '../climate/plants';
import { VegetationMotion } from '../climate/vegetation';
import { islandMagicUniforms,magicTexture } from '../../magic/environment-surfaces';
import {ShadowCity} from '../china/city';
import {WorkshopField} from '../../workshops/field';
import {atlasGround} from '../../workshops/placement';
import {streetPhoto} from '../../workshops/notebook';
import {SpecialtyStands} from '../goods/field';
import { approachDistance } from '../core/catalog';
import { BUILD_ITEMS } from '../../home/build-catalog';
import { propDimensions } from '../../home/studio/model-catalog';
import { drawBorrowed } from '../rendering/borrowed';
import { wake } from '../rendering/wake';
import { Orchard } from './orchard';
import { clearing, forage } from './field';
import { HomeBuilder } from '../../home/builder';
import { FarmRegistry } from '../../zones/farm-registry';
import { beijingDay } from '../../life/clock';
import type { LifeData, PlacedProp } from '../../life/state';
import type { WorldAtlas } from '../travel/atlas';
import { inside, tr as l } from '../core/catalog';
import { writeDistrict, type District } from '../persistence/districts';
import type { Terrain } from '../collision/terrain';
import {Ninth} from '../ninth/field';
import { USActivity } from './us-activity';
import { CityActivity } from './city-activity';
import type { SwingAreaEvent } from '../../slime/combat';
import type { Box } from '../../slime/types';
import { StreetEffects } from '../collision/street-effects';
import { StreetTraffic } from '../collision/traffic';
import { ClassicGame } from './classic-game';
import { courseFor } from '../core/classic';
import { Residents } from './residents';
import { anchorObstacleCircles } from '../anchors/colliders';

export class DistrictHome {
  residents:Residents;
  goods:SpecialtyStands;
  workshops:WorkshopField;
  trail: ReturnType<typeof wake>;
  orchard: Orchard;
  lastTree = -1;
  visitors = new Set<string>();
  plot?: ReturnType<typeof clearing>;
  patches: any[] = [];
  builder: HomeBuilder;
  farms: FarmRegistry;
  life: LifeData;
  scene: any;
  keyLight:any;
  fill:any;
  plants:AtlasPlants;
  vegetation:VegetationMotion;
  private releaseMagic:()=>void;
  undoUI?: () => void;
  spot: any;
  private pendingPrompt = false;
  shadows?:ShadowCity;
  ninth?:Ninth;
  city?: CityActivity | USActivity;
  classic?: ClassicGame;
  traffic: StreetTraffic;
  private effects: StreetEffects;
  private hadTraffic=false;
  private externalActors: { x: number; y: number; z: number; radius: number; player?: boolean }[] = [];
  dirty = false;
  constructor(
    public a: WorldAtlas,
    public t: Terrain,
    public data: District,
  ) {
    const { game: g, ctx, s, stage } = a,
      T = ctx.THREE,
      r = t.r;
    const global = a.save.data.life;
    // Inventory, currency and codex stay live. Local layouts and crops are separate.
    const life = (this.life = new Proxy(global, {
      get: (o, k) => (k === 'home' ? data.home : k === 'plots' ? data.plots : Reflect.get(o, k)),
      set: (o, k, v) => {
        if (k === 'home') data.home = v;
        else if (k === 'plots') data.plots = v;
        else Reflect.set(o, k, v);
        return true;
      },
    }));
    this.scene = new T.Scene();
    this.trail = wake(T, this.scene);
    const local = { ...ctx, scene: this.scene, grassField: undefined, groundY: (x, z) => t.height(x, z) };
    const save = () => this.persist(),
      toast = (msg, ms = 2500) => g.ui.toast(msg, ms);
    const ground = (x, z) => (inside(r, x, z) ? t.height(x, z) : null),
      fluid = (x, z) => t.water(x, z) ?? null;
    for (const pet of global.home?.ranch?.animals ?? [])
      if (pet.following && !data.home.ranch!.animals.some((q) => q.id === pet.id)) {
        this.visitors.add(pet.id);
        data.home.ranch!.animals.push(pet);
      }
    this.farms = new FarmRegistry({
      magicContext: local,
      T,
      scene: this.scene,
      life,
      toon: (c, o) => ctx.mats.toon(c, o),
      save,
      dayKey: beijingDay,
      openSeedPicker: (_, pick) => g.openSeedPicker(pick),
      onSaveChange: () => g.life.refresh(global),
    });
    // Recheck saved footprints against the current upstream before grading land.
    // Keep the layout editable even when a later import moves the ground.
    const conflicts = data.home.placed.filter((p) => {
      const def = BUILD_ITEMS[p.itemId];
      if (!def || def.waterAllowed || (!def.solid && !def.farmBed)) return false;
      const dim = propDimensions(def, p);
      return !!this.problem(p, dim.width, dim.depth) || Math.abs(t.height(p.x, p.z) - p.y) > 1.5;
    });
    if (conflicts.length)
      toast(
        l('原景或保护区与已有建筑重叠，请在建造中检查 ', 'Review buildings after landscape changes ') +
          conflicts.length,
        5500,
      );
    this.builder = new HomeBuilder({
      env:()=>({season:wildlifeClimate.season,hour:wildlifeClimate.hour,weather:g.app.director.target,
        historyDay:!!(g.showing?.isToday && g.showing.shown.chapters.some(c=>c.status==='web'))}),
      ctx: local,
      life,
      dayKey: beijingDay,
      souvenirs: () => a.save.data.souvenirs,
      ground,
      fluid,
      animalObstacles: () => t.animalPosts.size ? [...s.world.boxes, ...t.animalPosts.values()] : s.world.boxes,
      animalGround: (x,z) => {
        const land = ground(x,z);
        if (land === null) return null;
        const floor = s.world.support(x,z,land,true,true) ?? land;
        return floor + g.snow.depth(x,z,floor);
      },
      snow: g.snow,
      localPlacement: (p, w, d) => this.problem(p, w, d),
      syncCollision: (boxes) => {
        t.foundations.apply(data.home.placed);
        this.clearance.apply(t,data.home.placed);
        if (this.plants) this.clearHousePlants(data.home.placed);
        t.extra = boxes;
        this.dirty = true;
      },
      farmRegistry: this.farms,
      save,
      toast,
      teleport: (p) => a.move(p),
      onFloatText: (p, text, c) => s.spawnFloatingText(p, text, c, 1.1),
      onChange: () => this.refresh(),
    });
    this.plot = clearing(this);
    this.patches = forage(this);
    this.orchard = new Orchard(this);
    const course=courseFor(r.id);
    if(course){
      this.classic=new ClassicGame(this,course);
      t.activity=this.classic.toys.art.boxes;
    }
    this.traffic=new StreetTraffic(t);
    this.effects=new StreetEffects(T,this.scene);
    if(r.n===3){
      if(r.i===5 || r.i===6){
        this.city=new CityActivity(this,r.i===5);
        t.activity=this.city.art.boxes;
      }
    }
    if(r.n===3){
      this.shadows=new ShadowCity(this);
      t.activity=[...t.activity,...this.shadows.art.boxes];
    }
    if(r.n===5 && (r.i===0 || r.i===3)) {
      this.city=new USActivity(this, r.i===0);
      t.activity=this.city.art.boxes;
    }
    this.residents=new Residents(this);
    this.goods=new SpecialtyStands(this);
    this.workshops=new WorkshopField(r.id.split('/').pop()!,this.scene,life,g.people.panel,atlasGround(this),false,([x,y,z])=>{
      // Both Paris tripods face the same block of façades from opposite ends of the street.
      const camera=stage.camera,original=camera.clone(),spectate=stage.spectate;
      const sector=stage.world.wedges[r.i].group;
      const worldPoint=(px:number,py:number,pz:number)=>new stage.T.Vector3(px,py,pz).applyQuaternion(sector.quaternion).add(sector.position);
      try{
        stage.spectate=true;
        camera.position.copy(worldPoint(x,y+1.6,z));
        camera.lookAt(worldPoint(1705,20,110));camera.fov=62;camera.aspect=16/9;
        stage.drawFrame(a.time);
        return streetPhoto(stage.renderer.domElement);
      }finally{
        camera.copy(original);stage.spectate=spectate;
        stage.drawFrame(a.time);
      }
    });
    if(r.n===5){this.ninth=new Ninth(this);t.activity=[...t.activity,...this.ninth.art.boxes]}
    const light = new T.DirectionalLight(0xffead2, 2);
    light.position.set(7, 14, 6);
    this.scene.add(this.keyLight=light, this.fill=new T.HemisphereLight(0xfff4e7, 0xb8a28d, 1.7));
    const plants=this.plants=new AtlasPlants(t);
    this.clearHousePlants(data.home.placed);
    const vegetation=this.vegetation=new VegetationMotion(plants);
    const {c,s:sin}=plants;
    const magic={
      scene:this.scene, camera:ctx.camera, atlasPlants:true, U:stage.G,
      magicIsland:Object.assign(plants,{plantImpulse:vegetation.spell.bind(vegetation),breeze:(x:number,z:number)=>{
        stage.G.uBreeze.value.set(stage.G.uBreeze.value.x,c*x+sin*z,-sin*x+c*z,1);
      }})
    };
    const field=islandMagicUniforms(magic);
    stage.magicOrigin=field.uMagicOrigin.value;
    stage.G.uAtlasField.value=field.uWildMagic.value;
    stage.G.uAtlasGrid.value.set(c,sin,1e7,1e7);
    s.magic?.enterDistrict(r.id,magic,(origin,def,radius)=>this.strike({
      origin,element:def.element,forward:[...s.forward],comboIndex:3,range:0,radius,
      shape:'Sphere',exec:'AoE',isFinisher:true,contact:true,
    }));
    // Home reserves touch drags for camera control. Only treat a short, still tap as an attack.
    const tap=new AbortController();
    const canvas=ctx.renderer.domElement;
    let touch:PointerEvent|undefined;
    const allowed=()=>s.canChannel&&s.magicInputAvailable&&!s.magic?.cutting&&!s.humanoid&&
      !a.flying&&!a.stage.spectate&&!this.builder.active&&!a.book.dialog.open&&!g.ui.quickMenuOpen&&g.state==='play';
    canvas.addEventListener('pointerdown',(e:PointerEvent)=>{
      if(e.pointerType==='touch'&&e.isPrimary&&allowed())touch=e;
    },{signal:tap.signal});
    canvas.addEventListener('pointermove',(e:PointerEvent)=>{
      if(touch?.pointerId===e.pointerId&&Math.hypot(e.clientX-touch.clientX,e.clientY-touch.clientY)>8)touch=undefined;
    },{signal:tap.signal});
    canvas.addEventListener('pointercancel',()=>{touch=undefined},{signal:tap.signal});
    canvas.addEventListener('pointerup',(e:PointerEvent)=>{
      if(!touch||touch.pointerId!==e.pointerId)return;
      const down=touch;touch=undefined;
      if(e.timeStamp-down.timeStamp<=320&&Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)<=8&&allowed())s.attack();
    },{signal:tap.signal});
    this.releaseMagic=()=>{
      tap.abort();
      s.magic?.leaveDistrict();
      vegetation.dispose();
      stage.G.uAtlasField.value=stage.magicOrigin=null;
      field.uWildMagic.value.dispose();
      magicTexture(magic).dispose();
    };
    const cam = new stage.T.PerspectiveCamera();
    const pin = new stage.T.Vector3();
    stage.pipeline.local = () => {
      const { camera: c } = ctx;
      if (stage.spectate) return;
      this.city?.art.faceSigns(c.position.x, c.position.z);
      cam.position.copy(c.position);
      cam.quaternion.copy(c.quaternion);
      cam.projectionMatrix.copy(stage.camera.projectionMatrix);
      cam.projectionMatrixInverse.copy(stage.camera.projectionMatrixInverse);
      cam.near = stage.camera.near;
      cam.far = stage.camera.far;
      cam.layers.enableAll();
      const borrowed = [
        ...g.forms.atlasObjects(),
        g.oceanAdventure.angling.root,
        a.s.slashVfx.root,
        a.s.skillVfx.root,
        a.s.updraftVfx.root,
        a.s.magic?.districtEffects,
      ].filter((o) => o?.visible && o.parent === ctx.scene);
      for (const o of borrowed) this.scene.add(o);
      try {
        drawBorrowed(stage, this.scene, cam);
        // This camera has the local sector transform and the current atlas FOV/aspect.
        // Consume only this tick's request so a paused scene can't restore a stale button.
        if (this.pendingPrompt) {
          this.pendingPrompt = false;
          const q = this.spot, label = q?.prompt();
          if (!label) g.ui.prompt(null);
          else if (q.position === s.position) {
            // Beat input and other portable actions have no world target.
            g.ui.prompt({ x: innerWidth / 2, y: innerHeight * .76, ...label });
          } else {
            const anchor = q.promptAnchor?.();
            pin.fromArray(anchor ?? q.position);
            if (!anchor) pin.y += .95;
            pin.project(cam);
            const behind = !Number.isFinite(pin.z) || Math.abs(pin.z) > 1;
            g.ui.prompt({ ...label, overhead: true,
              x: behind ? innerWidth / 2 : (1 + pin.x) * innerWidth / 2,
              y: behind ? -1 : (1 - pin.y) * innerHeight / 2 });
          }
        }
      } finally {
        for (const o of borrowed) ctx.scene.add(o);
      }
    };
  }
  private readonly clearance = new HouseClearance();
  private readonly hiddenPlants: {run: {sorted: Float32Array; sig: number}; index: number; y: number}[] = [];

  // The terrain grass mask does not cover instanced crops and shrubs. Only
  // lower small plants rooted inside a home and restore them on move/unload.
  private clearHousePlants(placed: PlacedProp[]) {
    for (const {run,index,y} of this.hiddenPlants) {
      run.sorted[index] = y;
      run.sig = -1;
    }
    this.hiddenPlants.length = 0;
    const {c,s,species} = this.plants;
    for (const p of placed) {
      if (!p.house) continue;
      const {width,depth} = p.house.design;
      const X = c*p.x + s*p.z, Z = c*p.z - s*p.x;
      const radius = Math.hypot(width,depth)/2 + .35;
      const co = Math.cos(p.yaw), si = Math.sin(p.yaw);
      for (const {name,levels} of species) {
        if (!/^(scrub|bush|drybush|rice|crop|reed|fern|lavender|flowers|lupin|tuft|tallgrass)/i.test(name)) continue;
        for (const {run,size} of levels) {
          const a = run.sorted;
          for (const cell of run.cells) {
            if (Math.abs(cell.cx-X)>radius+size || Math.abs(cell.cz-Z)>radius+size) continue;
            for (let k = cell.start*12; k < (cell.start+cell.n)*12; k+=12) {
              const u = a[k]-X, v = a[k+2]-Z, y = a[k+1];
              const dx = c*u-s*v, dz = s*u+c*v;
              if (Math.abs(y-p.y)>1.5 || Math.abs(co*dx-si*dz)>width/2+.35 ||
                  Math.abs(si*dx+co*dz)>depth/2+.35) continue;
              this.hiddenPlants.push({run,index:k+1,y});
              a[k+1] = p.y-6;
              run.sig = -1;
            }
          }
        }
      }
    }
  }

  problem(p: PlacedProp, w: number, d: number) {
    const t = this.t,
      r = Math.hypot(w, d) / 2,
      x = p.x,
      z = p.z;
    if(this.ninth && (this.ninth.places.some(q=>Math.hypot(q[0]-x,q[2]-z)<r+4)||this.ninth.main.path.some(q=>Math.hypot(q[0]-x,q[2]-z)<r+5)))return l('请留出第九轨活动空间','Leave room for Track Nine');
    if(this.workshops?.entries.some(e=>Math.hypot(e.x-x,e.z-z)<r+2))return l('请留出工坊操作空间','Leave room around the workbench');
    if(this.goods?.entries.some(e=>Math.hypot(e.x-x,e.z-z)<r+3.7))return l('请为风物采集留出空间','Leave room to collect the local specialty');
    if(this.residents?.entries.some(e=>Math.hypot(e.x-x,e.z-z)<r+2.5))return l('请为访客留出交谈空间','Leave space to meet the local guest');
    for (const zone of t.r.building?.protected ?? [])
      if (Math.hypot(zone.x - x, zone.z - z) < zone.radius + r) return l(zone.reason.zh, zone.reason.en);
    if(t.activity.some(b=>x+r>b.min[0] && x-r<b.max[0] && z+r>b.min[2] && z-r<b.max[2]))
      return l('请留出城市活动通道','Leave the city activity route clear');
    if (!inside(t.r, x, z, r + 6)) return l('靠近圆盘边缘', 'Too close to the rim');
    if (
      t.sites.some(
        (q) =>
          Math.hypot(q.x - x, q.z - z) < r + (q.p.kind === 'main' ? 10 : 5) ||
          (q.p.kind !== 'poi' &&
            approachDistance(x, z, q.x, q.z, q.p.approach ?? 0, q.p.kind === 'main') < r + 2.4),
      )
    )
      return l('请避开传送锚点和景点', 'Keep clear of landmarks and gates');
    if (this.data.home.trees.some((q) => Math.hypot(q.x - x, q.z - z) < r + 2) || t.trees(x, z, r + 1).length)
      return l('请避开树木', 'Keep trees clear');
    for (const b of t.stage.world.colliders[t.r.i])
      if (Math.hypot(b.x - x, b.z - z) < r + b.r + 1) return l('原有建筑保护区', 'Protected building');
    for (const dx of [-0.5, 0, 0.5])
      for (const dz of [-0.5, 0, 0.5]) {
        const u = x + dx * w * Math.cos(p.yaw) + dz * d * Math.sin(p.yaw),
          v = z - dx * w * Math.sin(p.yaw) + dz * d * Math.cos(p.yaw),
          y = t.height(u, v);
        if (t.top(u, v, y, 500) > y + 0.15)
          return l('请避开原有道路或建筑', 'Keep roads and structures clear');
      }
    return '';
  }
  persist() {
    this.a.save.write();
    const ranch = this.data.home.ranch!;
    const local = {
      ...this.data,
      home: {
        ...this.data.home,
        ranch: { ...ranch, animals: ranch.animals.filter((q) => !this.visitors.has(q.id)) },
      },
    };
    void writeDistrict(this.a.save, this.t.r.id, local).catch((e) =>
      this.a.game.ui.toast(l('地区存档失败 ', 'District save failed ') + String(e), 5000),
    );
  }
  refresh() {
    const b = this.builder,
      g = this.a.game;
    if (!b?.active) return;
    g.buildUI.show(true, this.life, {
      studio: b.studioState,
      selectedId: b.selectedItemId,
      tool: b.tool,
      presetId: b.presetId,
      canUndo: b.history.canUndo,
      canRedo: b.history.canRedo,
      demolish: b.demolishMode,
      expandMode: false,
      voxelMode: b.voxelMode,
      selectedVoxelId: b.selectedVoxelId,
      voxelTint: b.voxelTint,
      voxelBlueprintId: b.voxelBlueprintId,
      souvenirCount: this.a.save.data.souvenirs.length,
    });
  }
  toggle() {
    const a = this.a,
      b = this.builder,
      g = a.game,
      ui = g.buildUI;
    if (b.active) {
      b.exit();
      this.undoUI?.();
      this.undoUI = undefined;
      a.s.play(false);
      g.ui.showHud(true);
      a.controls();
      return;
    }
    if (g.state !== 'play' || a.flying || a.stage.spectate || g.oceanAdventure.angling.active) return;
    this.ninth?.suspend();this.city?.suspend();this.shadows?.suspend();
    this.classic?.suspend();
    g.ui.setQuickMenu(false, false);
    g.ui.showHud(false);
    a.s.pause();
    a.hud.hidden = true;
    const unavailable = () =>
      g.ui.toast(l('圆盘没有主岛扩地格', 'Island expansion tiles are unavailable here'), 2200);
    this.undoUI = ui.bindPlanet({
      exit: () => this.toggle(),
      studio: (k, v) => (k === 'help' ? a.book.open(true) : b.studioAction(k, v)),
      openOrchardHelp: () => a.book.open(true),
      selectItem: (k) => b.selectItem(k),
      setTool: (k) => b.setTool(k),
      restore: (v) => b.restore(v),
      transform: (v) => b.transform(v),
      toggleDemolish: () => b.setDemolish(!b.demolishMode),
      applyPreset: (k) => b.applyPreset(k),
      setExpandMode: unavailable,
      selectFrontierSlot: unavailable,
      selectExpansionTheme: unavailable,
      toggleSandboxFreeExpand: unavailable,
      confirmExpand: unavailable,
      setVoxelMode: unavailable,
      selectVoxelBlock: unavailable,
      setVoxelTint: unavailable,
      selectVoxelBlueprint: unavailable,
      saveVoxelBlueprint: unavailable,
      saveSnapshot: (k) => b.saveSnapshot(k),
      restoreSnapshot: (k) => b.restoreSnapshot(k),
      deleteSnapshot: (k) => b.deleteSnapshot(k),
    });
    b.enter(a.s.position);
    this.refresh();
  }
  fish() {
    const a = this.a,
      [x, , z] = a.s.position,
      t = this.t;
    const wet = (u, v) => (t.water(u, v) ?? -Infinity) > t.height(u, v) + 0.18;
    for (let i = 0; i < 16; i++) {
      const q = (i * Math.PI) / 8 - a.s.yaw,
        dx = Math.sin(q),
        dz = -Math.cos(q);
      for (let d = 3; d <= 10; d += 2)
        if (wet(x + dx * d, z + dz * d)) {
          a.game.oceanAdventure.angling.start({
            direction: [dx, dz],
            castPoint: [x + dx * d, z + dz * d],
            wet,
            level: (u, v) => t.water(u, v) ?? 0,
            spot: (u, v) => (Math.abs(t.water(u, v) ?? 0) < 0.1 ? 'harbor' : 'lake'),
          });
          return;
        }
    }
    a.game.ui.toast(l('请靠近有水的岸边', 'Move closer to open water'), 2400);
  }
  strike(event: SwingAreaEvent) {
    const { a } = this;
    if (a.loading || a.stage.spectate || a.flying || this.builder.active || a.game.state !== 'play') return;
    this.vegetation.strike(event,(from,to)=>a.s.world.cast(from,to,.025,true)?.t??1);
    this.traffic.strike(a.time,event,
      (from,to) => !!a.s.world.cast(from,to,.025,true),
      (at,size) => this.effects.burst(at,size,a.time));
    // Remove broken vehicles from the worker in the impact frame too.
    this.contacts();
  }
  contacts() {
    const {a}=this;
    const [px,py,pz]=a.s.position;
    this.externalActors.length=0;
    if(!a.flying&&!a.heli){
      this.externalActors.push({x:px,y:py,z:pz,radius:.52,player:true});
      a.stage.world.life.vehicles?.setPlayer(this.t.r.i,px,py,pz,.52);
    }else{
      a.stage.world.life.vehicles?.clearPlayer();
    }
    const boxes: Box[]=[];
    const solid=(x:number,y:number,z:number)=>{
      this.externalActors.push({x,y,z,radius:.36});
      if(Math.abs(x-px)>6||Math.abs(z-pz)>6||Math.abs(y-py)>3)return;
      boxes.push({name:'p:local',min:[x-.23,y,z-.23],max:[x+.23,y+1.63,z+.23],
        camera:false,climbable:false,walkable:false,stepUp:false});
    };
    for(const e of this.residents.entries)solid(e.x,e.y,e.z);
    for(const e of this.workshops.entries){
      if(e.slot<0)solid(e.x,e.y,e.z);
      else this.externalActors.push({x:e.x,y:e.y,z:e.z,radius:.82});
    }
    for(const e of this.goods.entries)this.externalActors.push({x:e.x,y:e.y,z:e.z,radius:.92});
    for(const group of [this.shadows?.art.people,this.ninth?.art.people]){
      if(group)for(const model of group){
        if(!model.visible||!model.parent?.visible)continue;
        const {x,y,z}=model.position;
        solid(x,y,z);
      }
    }
    for(const site of this.t.sites){
      if(!site.valid||site.p.kind==='poi')continue;
      for(const c of anchorObstacleCircles({x:site.x,y:site.y,z:site.z,kind:site.p.kind,approach:site.p.approach}))
        this.externalActors.push(c);
    }
    a.stage.world.life.pedestrians?.setExternalActors(this.t.r.i,this.externalActors);
    boxes.push(...this.traffic.near(a.time,a.s.position));
    this.effects.update(a.time);
    this.shadows?.contacts(boxes);
    const hull=this.city?.hull();
    if(hull && Math.abs(a.s.position[0]-hull.min[0])<14 && Math.abs(a.s.position[2]-hull.min[2])<14)boxes.push(hull);
    if(boxes.length || this.hadTraffic)a.s.setDynamicBoxes(boxes);
    this.hadTraffic=!!boxes.length;
  }
  private nearbyService(){
    const {a,t}=this,p=a.s.position;
    const spot=(id:string,position:number[],title:string,act:()=>void)=>({id,position,radius:3,prompt:()=>({title,sub:l(t.r.zh,t.r.en)}),act});
    if(this.plot && Math.hypot(p[0]-this.plot.x,p[2]-this.plot.z)<5)return spot('orchard',[this.plot.x,this.plot.y,this.plot.z],l('照料果园','Tend orchard'),()=>this.orchard.open());
    if(!a.s.swimming && a.s.grounded){
      for(const [dx,dz] of [[4,0],[-4,0],[0,4],[0,-4]]){
        const x=p[0]+dx,z=p[2]+dz,w=t.water(x,z);
        if(w!==undefined && t.height(x,z)<w-.18 && Math.abs(w-p[1])<4)return spot('fish',[x,w,z],l('岸边垂钓','Fish from shore'),()=>this.fish());
      }
    }
  }
  update(dt: number) {
    this.pendingPrompt = false;
    const { a, builder: b } = this,
      g = a.game,
      s = a.s;
    this.vegetation.update(dt,a.flying||a.heli||b.active||s.submerged||s.humanoid?undefined:s);
    if (a.time - this.lastTree > 1) {
      this.lastTree = a.time;
      this.orchard.sync();
    }
    this.trail.update(a.flying && !a.heli, s.position, s.yaw);
    b.update(a.time, dt);
    if (this.dirty) {
      a.stream(s.position);
      this.dirty = false;
    }
    if (b.active) {
      g.ui.prompt(null);
      g.buildUI.setStatus(b.currentGhostStatus.reason);
      return;
    }
    if (g.oceanAdventure.angling.active) {
      g.ui.prompt(null);
      g.oceanAdventure.angling.update(a.time, dt);
      return;
    }
    const guest=this.residents.update();
    const goods=this.goods.update();
    const work=this.workshops.update(s.position,a.time);
    if (g.state !== 'play' || a.flying || g.life.dexOpen || g.people.panel.open || g.ui.quickMenuOpen || a.book.dialog.open) return;
    // Direct ?city= entry bypasses the island HUD tick, including its skill cooldowns.
    g.ui.updateCharacterHud();
    this.city?.tick(dt);this.ninth?.tick(dt,a.surfAxis());this.shadows?.tick(dt);
    this.classic?.tick(dt);
    b.stepPlayer(g.player, a.time, dt);
    this.farms.update(dt, g.player);
    const [x, y, z] = s.position;
    let best = Infinity;
    this.spot = undefined;
    for (const q of [...this.patches, ...this.farms.getInteractables(), ...b.getInteractables(g.player)]) {
      const d = Math.hypot(q.position[0] - x, q.position[2] - z);
      if (d < q.radius && d < best && Math.abs(q.position[1] - y) < 2.4 && q.prompt()) {
        this.spot = q;
        best = d;
      }
    }
    this.spot=this.ninth?.interactable() ?? this.city?.interactable() ?? this.shadows?.spot() ?? (this.shadows?.playing || this.ninth?.main.playing || (this.ninth?.side??-1)>=0 ? undefined : this.spot ?? work ?? guest ?? goods ?? this.nearbyService());
    g.focus = this.spot ? { kind: 'spot', spot: this.spot } : null;
    this.pendingPrompt = !!this.spot;
    if (!this.spot) g.ui.prompt(null);
  }
  dispose() {
    const a = this.a;
    if (this.builder.active) this.toggle();
    a.game.oceanAdventure.angling.stop();
    a.game.focus = null;
    a.game.ui.prompt(null);
    a.stage.pipeline.local = undefined;
    this.data.home.ranch!.animals = this.data.home.ranch!.animals.filter((q) => !this.visitors.has(q.id));
    this.ninth?.dispose();this.classic?.dispose();this.city?.dispose();this.shadows?.dispose();this.t.activity=[];
    this.workshops.dispose();this.goods.dispose();this.residents.dispose();
    a.stage.world.life.vehicles?.clearPlayer();
    a.stage.world.life.pedestrians?.setExternalActors(this.t.r.i,[]);
    this.traffic.reactions.dispose();
    this.effects.dispose();
    this.trail.dispose();
    this.orchard.dispose();
    this.builder.dispose();
    this.clearHousePlants([]);
    this.clearance.restore();
    this.releaseMagic();
    this.scene.clear();
  }
}
