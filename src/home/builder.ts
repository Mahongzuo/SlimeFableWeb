import {nearby} from '../audio/close-wildlife';
import {activeAnimal,field} from './ecology/seasons';
import {report as reportLesson} from '../journey/signals';
import {fairy,type FairyCue} from '../audio/fairy';
import {souvenir} from './islands/glass/holiday/craft';
import {decor as whaleDecor} from '../whale-post/secrets';
import {Station,stationKind} from '../meadow/stations';
import {openStation} from '../meadow/panel';
import {busy} from '../meadow/life';

import {changeShells} from '../life/shell-wallet';
import {bindStudioPointer} from './studio/pointer';
import {connectedSelection,landQuote,lockedLayoutItems,toggleParcel} from './studio/land';
import {createStudioLayout,STUDIO_LAYOUTS} from './studio/layouts';
import {LivingHomes,type LivingSite} from './houses/living';
import {Workshop} from './houses/workshop';
import {houseVisual} from './houses/visual';
import {BuildEffects} from './studio/build-effects';
import {YardPanel,eligibleStroke,say,scatter,exportYard,readYard,transformPoint} from './studio/yard-kit';
import {houseId,validFoundation,price as housePrice,type HouseInstance} from './houses/design';
import {L as houseL,tx as houseTx} from '../i18n/locale';
import {editModel} from './studio/model-catalog';
import {fieldAt,sourceObject} from './studio/model-collision';
import {resolveCabinLayout} from '../world/linqi/studio/cabin-layout.js';
import {createStudioVisual,updateStudioVisual,studioItemId,studioCapabilities,studioDimensionLimits,propDimensions} from './studio/models';
import {fenceType,pathType,gates,platformCells,yardCharge,yardItem} from './studio/courtyard';
import {makeStroke,moveFencePoint,studioStrokeAt,ALL_BRUSHES as STUDIO_BRUSHES,type StudioStroke,type BrushPoint} from './studio/terrain';
import {BuildHistory} from './build-history';
import {crossesWater,hitsTrunk,nativeTrunks,type Trunk} from './build-clearance';
import {groundTile} from './jiangnan';
import {AnimalNavigation,GroundAnimalSpace,facingStep,groundAnimalBody} from './animal-navigation';
import {updateGrassExclusions, type GrassExcludeBox} from './foliage/grass-ism';
import {nativeLane, quayPavilion} from './layout';
import {allOrchardTrees,TREE_SPECIES} from '../life/orchard';
import {slotForTile,isInsideHomeTerritory} from '../world/expansion';
import type {GroundFinish} from '../life/state';
import {isInPlazaNoBuild} from './build-catalog';
export type BuildTool = 'place' | 'move' | GroundFinish;
import {BUILD_CATALOG, BUILD_ITEMS, HOME_PRESETS, propCollisionParts, canPlaceProp, type BuildItemDef} from './build-catalog';
import {buildProceduralFacility} from './poi-visuals';
import {spawnPackModel, updatePackAnimations, type SpawnedPackModel} from './model-pack';
import {FrontierRenderer} from './frontier';
import {VoxelEngine} from './voxel-engine';
import {BUILTIN_VOXEL_BLUEPRINTS, VOXEL_ITEMS} from './voxel-catalog';
import {travelPose} from './ranch-models';
import {RanchRuntime} from './ranch-runtime';
import {addItem, ensureHome, type ExpandedTile, type ExpansionThemeId, type LifeData, type PlacedProp} from '../life/state';
import {freeYardItem,spendYardGift} from '../life/welcome';
import {addHomeXp, isBuildItemUnlocked, isPresetUnlocked} from '../life/unlocks';
import {recordRoutineAction} from '../life/daily-routine';
import {captureAutoBackup, deleteLayoutSnapshot, restoreLayoutSnapshot, saveLayoutSnapshot} from '../life/home-snapshots';
import {evaluateHabitats, recordVisitorInteraction, type HabitatEvaluation} from '../life/habitat';
import {chargeHomeSprinkler} from '../life/cultivation';
import {grantBuff} from '../life/cooking';
import {
  MACHINE_NAMES,
  PROP_TO_MACHINE,
  availableArtisanRecipes,
  boostMachineWithElement,
  collectMachine,
  detectNearbyHoney,
  isMachineReady,
  machineProgress,
  startBeehiveCycle,
  startMachine,
} from '../life/artisan';
import {collectFishPond, fulfillPondWish, stepFishPond, stockFishPond} from '../life/fishpond';
import {claimDriftBottle, getDailyHistoryBlessing, maxDailyDriftBottles} from '../life/daily-history-link';
import {type EncounterEnv, RANCH_SPECIES_MAP} from '../life/ranch';
import {ITEMS} from '../life/catalog';
import {
  computeDynamicFrontier,
  computeExpandedBounds,
  EXPANSION_THEMES,
  expansionGroundAt, tileKey,
  resolveExpansionSlot,
} from '../world/expansion';
import {days} from '../../content/registry';
import type {Box, Vec} from '../slime/types';
import type {Interactable, PlayerHandle} from '../zones/types';
import type {FarmRegistry} from '../zones/farm-registry';

export interface HomeBuilderHost {
  localPlacement?:(p:PlacedProp,width:number,depth:number)=>string;
  ctx: any;
  life: LifeData;
  nativeFootprints?: PlacedProp[];
  souvenirs: () => string[];
  dayKey: () => string;
  mmdd?: () => string;
  env: () => EncounterEnv;
  ground: (x: number, z: number) => number | null;
  fluid: (x: number, z: number) => number | null;
  livingSite?:LivingSite;
  animalObstacles: (x:number,z:number)=>Iterable<Box>;
  snow?: import('../world/snow/runtime').AnimalSnow;
  animalGround: (x:number,z:number)=>number|null;
  syncCollision: (boxes: Box[]) => void;
  syncExpansions?: (expansions: ExpandedTile[]) => void;
  farmRegistry?: FarmRegistry;
  openMuseum?: () => void;
  teleport?: (pos: Vec) => void;
  onFloatText?: (pos: Vec, text: string, color: string) => void;
  save: () => void;
  toast: (text: string, ms?: number) => void;
  onChange?: () => void;
}

interface LiveProp {
  data: PlacedProp;
  boxes: Box[];
  model: SpawnedPackModel;
  badge?: any;
  disposeFarmPlot?: () => void;
}

interface LiveVisitor {
  speciesId: string;
  evalData: HabitatEvaluation;
  model: SpawnedPackModel;
  anchor: [number, number];
  pos: [number, number];
  target: [number, number];
  yaw: number;
  wait: number;
  navigation: AnimalNavigation;
}

function souvenirNameById(id: string): string {
  for (const d of Object.values(days)) {
    const c = d.chapters.find(ch => ch.id === id);
    if (c) return `${c.year} · ${c.souvenir}`;
  }
  return id;
}

/**
 * Owns player-built structures/POIs, Storybook Voxel-Craft engine, Ranch & Wild Encounter runtime,
 * live habitat visitors, dynamic collision synchronization, and V-key Build Mode.
 */
export class HomeBuilder {
  bathVisit?:(site:PlacedProp,element:number)=>boolean;
  quietSpring='';
  active = false;
  selectedItemId: string = BUILD_CATALOG[0].id;
  demolishMode = false;
  expandMode = false;
  voxelMode = false;
  selectedVoxelId = 'vx-plaster';
  voxelRot = 0;
  voxelTint: number | null = null;
  voxelBlueprintId = '';
  selectedSlotId: string | null = null;
  selectedTheme: ExpansionThemeId = 'farmland';
  previewYaw = 0;
  previewScaleIdx = 1;
  readonly frontier: FrontierRenderer;
  readonly voxels: VoxelEngine;
  readonly living?:LivingHomes;
  readonly ranch: RanchRuntime;
  private readonly animalSpace: GroundAnimalSpace;

  private lastFrontierFocus: [number, number] = [-30, 142];
  private readonly scales = [0.85, 1.0, 1.2];
  private effects:BuildEffects;
  private root: any;
  private props = new Map<string, LiveProp>();
  private visitors = new Map<string, LiveVisitor>();
  private ghostGroup: any;
  private ghostRing: any;
  readonly history = new BuildHistory();
  tool: BuildTool = 'place';
  presetId = '';
  private tiles: SpawnedPackModel[] = [];
  private groupPreview: SpawnedPackModel[] = [];
  private surfacePreview: SpawnedPackModel | null = null;
  private surfaceKey = '';
  private pointerHit = true;
  private ghostPos: Vec = [0, 0, 48];
  private ghostValid = false;
  private readonly trunks:Trunk[];
  private ghostReason = '';
  private ghostMesh: SpawnedPackModel | null = null;
  private ghostAssetKey = '';
  private lastVoxelCell: [number, number, number] | null = null;
  private bounceCooldown = 0;

  // Build-mode orbit camera state
  private camFocus: Vec = [0, 0, 48];
  private camYaw = 0.35;
  private camPitch = 0.72;
  private camDist = 20;
  private keys = new Set<string>();
  private priorTouchAction = "";
  private heldInput = false;
  private pointer?:ReturnType<typeof bindStudioPointer>;
  private selectedProp = '';
  private selectedStrokeId = '';
  private pending:string[] = [];
  private layout = '';
  private playerXZ:[number,number] = [0,0];
  private brush = '';
  private brushWidth = 2;
  private strength = .6;
  private level = 0;
  private bed = .85;
  private points:BrushPoint[] = [];
  private actionStart:Vec = [0,0,0];
  private handle = '';
  private draftProp:PlacedProp|null = null;
  private picked:LiveProp|undefined;
  private toolsGroup:any;
  private trace:any;
  private handleGeo:any;
  private handleMat:any;
  private turnHeight = 0;
  private shapePreview:SpawnedPackModel|null=null;
  private redrawAt=0;
  private duplicateTemplate:PlacedProp|null=null;
  private raycaster: any;
  private pointerNDC: any;
  private T: any;
  private savedCam: {pos: any; target: any; fov: number} | null = null;
  private listeners: {target: EventTarget; type: string; fn: EventListener}[] = [];

  constructor(private host: HomeBuilderHost) {
    this.T = host.ctx.THREE;
    this.trunks=host.localPlacement?[]:nativeTrunks(host.ctx.scene);
    this.root = new this.T.Group();
    this.root.name = 'home-builder-root';
    this.effects=new BuildEffects(this.root);
    host.ctx.scene.add(this.root);

    this.raycaster = new this.T.Raycaster();
    this.pointerNDC = new this.T.Vector2(0, 0);
    this.ghostGroup = new this.T.Group();
    this.ghostGroup.visible = false;
    this.ghostRing = new this.T.Mesh(
      new this.T.RingGeometry(0.88, 1.0, 36).rotateX(-Math.PI / 2),
      new this.T.MeshBasicMaterial({color: 0x45c49e, transparent: true, opacity: 0.85, side: this.T.DoubleSide, depthWrite: false}),
    );
    this.ghostRing.position.y = 0.06;
    this.ghostRing.renderOrder = 35;
    this.ghostRing.layers.set(1);
    this.ghostGroup.add(this.ghostRing);
    this.root.add(this.ghostGroup);
    this.toolsGroup=new this.T.Group();
    this.root.add(this.toolsGroup);
    this.handleGeo=new this.T.SphereGeometry(.22,12,10);
    this.handleMat=new this.T.MeshBasicMaterial({color:0xf7b645,depthTest:false});
    this.trace=new this.T.Line(new this.T.BufferGeometry(),new this.T.LineBasicMaterial({color:0xffc95f,depthTest:false}));
    this.trace.renderOrder=30;this.trace.frustumCulled=false;this.root.add(this.trace);
    this.frontier = new FrontierRenderer(host.ctx);

    this.voxels = new VoxelEngine({
      ctx: host.ctx,
      life: host.life,
      ground: host.ground,
      siteProblem: host.localPlacement?undefined:(x,y,z)=>{
        if(this.hitsTrees(x,z,.5,.5,0))return '树干占地';
        if(crossesWater(host.ground,host.fluid,x,z,1,1,0,y))return '需要连续的陆地';
        return '';
      },
      souvenirs: host.souvenirs,
    });

    this.animalSpace = new GroundAnimalSpace(host.animalObstacles);
    this.ranch = new RanchRuntime({
      ctx: host.ctx,
      life: host.life,
      dayKey: host.dayKey,
      env: host.env,
      islandEncounters: !host.localPlacement,
      ground: host.animalGround,
      snow: host.snow,
      fluid: host.fluid,
      animalSpace: this.animalSpace,
      voxelPens: () => this.voxels.fencedPastures,
      save: host.save,
      toast: host.toast,
      onChange: host.onChange,
    });

    if(host.livingSite)this.living=new LivingHomes(host.livingSite,this.ranch,this.root,host);
    this.rebuildFromSave();
    this.bindEvents();
  }

  get currentScale() { return this.scales[this.previewScaleIdx]; }
  get currentGhostStatus() { return {valid: this.ghostValid, reason: this.ghostReason}; }

  private on(target: EventTarget, type: string, fn: (e: any) => void) {
    target.addEventListener(type, fn as EventListener);
    this.listeners.push({target, type, fn: fn as EventListener});
  }

  get studioState() {
    const home=this.host.life.home!;
    return {selection:this.props.get(this.selectedProp)?.data??null,selectedStroke:this.selectedStroke??null,
      pending:[...this.pending],layout:this.layout,brush:this.brush,brushWidth:this.brushWidth,
      strength:this.strength,level:this.level,bed:this.bed,creative:!!home.creative,player:this.playerXZ};
  }
  private get selectedStroke(){return this.host.life.home?.strokes?.find(s=>s.id===this.selectedStrokeId);}
  suspendInput(suspend:boolean){this.heldInput=suspend;this.kit?.suspend(suspend);this.keys.clear();this.pointer?.reset();}
  private clearSelection(){
    this.selectedProp='';this.selectedStrokeId='';this.toolsGroup.clear();this.trace.visible=false;
  }
  private panScreen(dx:number,dy:number){
    const unit=this.camDist/Math.max(300,this.host.ctx.renderer.domElement.clientHeight);
    const c=Math.cos(this.camYaw),s=Math.sin(this.camYaw);
    this.camFocus[0]-=(c*dx+s*dy)*unit;
    this.camFocus[2]-=(-s*dx+c*dy)*unit;
    this.camFocus[1]=this.host.ground(this.camFocus[0],this.camFocus[2])??.65;
  }
  private pickProp(){
    const groups=[...this.props.values()].map(v=>v.model.group);
    this.raycaster.layers.enableAll();
    for(const hit of this.raycaster.intersectObjects(groups,true)){
      let obj=hit.object;
      while(obj && !obj.userData.placedId)obj=obj.parent;
      if(obj)return this.props.get(obj.userData.placedId);
    }
    return this.closestProp();
  }
  private drawHandles(p=this.props.get(this.selectedProp)?.data){
    this.toolsGroup.clear();
    const add=(key:string,x:number,y:number,z:number)=>{
      const mesh=new this.T.Mesh(this.handleGeo,this.handleMat);
      mesh.userData.handle=key;mesh.position.set(x,y,z);mesh.layers.set(1);
      mesh.renderOrder=35;mesh.scale.setScalar(Math.max(1,this.camDist/16));
      this.toolsGroup.add(mesh);
    };
    if(p){
      const def=BUILD_ITEMS[p.itemId], cap=studioCapabilities(p.itemId);
      const size=propDimensions(def,p),c=Math.cos(p.yaw),s=Math.sin(p.yaw);
      if(cap?.dimensions){
        for(const sign of [-1,1]){
          add('width'+sign,p.x+c*sign*size.width/2,p.y+.55,p.z-s*sign*size.width/2);
          add('depth'+sign,p.x+s*sign*size.depth/2,p.y+.55,p.z+c*sign*size.depth/2);
        }
      }
      if(cap?.ridge)add('ridge',p.x,p.y+3.25+(p.ridgeRise??size.width*.37),p.z);
    }else if(this.selectedStroke){
      const stroke=this.selectedStroke;
      if(fenceType(stroke.type))stroke.p.forEach(([x,z],i)=>add('knot'+i,x,(this.host.ground(x,z)??0)+.65,z));
      this.line(stroke.p);
    }
    this.toolsGroup.updateMatrixWorld(true);
  }
  private line(points:BrushPoint[]){
    const values=points.map(([x,z])=>new this.T.Vector3(x,Math.max(this.host.ground(x,z)??0,this.host.fluid(x,z)??-Infinity)+.12,z));
    this.trace.geometry.dispose();
    this.trace.geometry=new this.T.BufferGeometry().setFromPoints(values);
    this.trace.layers.set(1);this.trace.visible=values.length>1;
  }
  private cursorKey='';
  private brushCursor(){
    const [x,,z]=this.ghostPos,key=[x,z,this.brushWidth,this.brush].join('/');
    if(this.cursorKey===key&&this.trace.visible)return;
    this.cursorKey=key;
    this.line(Array.from({length:33},(_,i)=>[x+Math.cos(i*Math.PI/16)*this.brushWidth/2,z+Math.sin(i*Math.PI/16)*this.brushWidth/2]));
  }
  private workshop?:Workshop;
  private openWorkshop(mode:string){
    const live=mode==='house'?undefined:this.props.get(this.selectedProp),p=live?.data;
    const copy=mode==='copyHouse',old=copy?undefined:p;
    this.setTool('move');this.ghostGroup.visible=false;
    // Keep an empty plot live while the first house and island finishes load.
    const hasHouses=this.host.life.home?.placed.some(t=>t.house);
    this.workshop=new Workshop({
      life:this.host.life,scene:this.root,camera:this.host.ctx.camera,canvas:this.host.ctx.renderer.domElement,save:()=>this.host.save(),
      previewContext:this.host.ctx,
      dragPreview:(root,floors=0)=>{
        this.host.ctx.houseDrag=hasHouses||floors>1?root:undefined;
      },
      point:new this.T.Vector3(...(p?[p.x,p.y,p.z]:this.camFocus)),orientation:()=>new this.T.Quaternion(),
      ground:v=>v.setY(this.host.ground(v.x,v.z)??0),
      mask:(pos,d,yaw)=>this.syncGrassExclusionMask({x:pos.x,z:pos.z,hx:d.width/2+.28,hz:d.depth/2+(d.shape===0&&d.porch?1.65:.28),yaw}),
      frame:(q,h,span)=>{
        this.camFocus=[q.x,q.y+h*.46,q.z];this.camDist=Math.max(12,span*2.26);
      },
      initial:copy?p?.house:undefined,initialYaw:copy?p?.yaw:undefined,
      source:old?.house?{house:old.house,node:live!.model.group,yaw:old.yaw,paid:old.paidShells??0}:undefined,
      close:()=>{this.workshop=undefined;this.syncGrassExclusionMask();this.host.onChange?.()},
      apply:(data,point,yaw,paid,commit)=>{
        const h=this.host.life.home!,{width,depth}=data.design;
        const candidate:HouseInstance={itemId:houseId,id:old?.id??'',width,depth,house:data,paidShells:paid,
          x:point.x,y:point.y,z:point.z,yaw,scale:1};
        const reason=this.placementProblem(candidate,[...(this.host.nativeFootprints??[]),...h.placed.filter(t=>t.id!==candidate.id)]);
        if(reason||!commit)return houseTx(reason);
        const before=this.history.begin(this.host.life),diff=(old?.paidShells??0)-paid;
        if(diff&&!changeShells(this.host.life,diff,diff<0?'spend':'refund','build'))return houseTx(houseL('贝壳不足','Not enough shells'));
        if(old){this.unmount(old.id);h.placed[h.placed.indexOf(old)]=candidate}
        else{
          candidate.id=crypto.randomUUID();h.placed.push(candidate);
          if(!h.creative){addHomeXp(this.host.life,16);recordRoutineAction(this.host.life,'home_build',1,this.host.dayKey())}
        }
        this.mountProp(candidate);if(!old)this.effects.pop(this.props.get(candidate.id)!.model.group);this.selectedProp=candidate.id;this.finishEdit(before);return '';
      }
    });
  }
  private kit?: YardPanel;
  private grid = 0.25;
  private batchMode = 'select';
  private groupIds = new Set<string>();
  private yardMarks: any[] = [];
  private pendingYard?: { items: PlacedProp[]; paths: StudioStroke[]; move: boolean; cost: number };
  private importPlan?: ReturnType<typeof readYard>;
  private turnYard = 0;
  private centerYard?: BrushPoint;
  private clearMarks() {
    for (const mark of this.yardMarks) {
      mark.removeFromParent();
      mark.dispose();
    }
    this.yardMarks = [];
  }
  private markYard(items: PlacedProp[], valid = true) {
    this.clearMarks();
    for (const p of items) {
      const d = BUILD_ITEMS[p.itemId];
      if (!d) continue;
      const { width, depth } = propDimensions(d, p),
        height = p.house ? p.house.design.height * p.house.design.floors : d.height * p.scale;
      const mark = new this.T.Box3Helper(
        new this.T.Box3(
          new this.T.Vector3(-width / 2, 0.06, -depth / 2),
          new this.T.Vector3(width / 2, height, depth / 2)
        ),
        valid ? 0xffb32e : 0xff4526
      );
      const parent = new this.T.Group();
      parent.add(mark);
      parent.position.set(p.x, p.y, p.z);
      parent.rotation.y = p.yaw;
      this.root.add(parent);
      parent.dispose = () => mark.dispose();
      this.yardMarks.push(parent);
    }
  }
  private closeKit() {
    this.kit?.close();
    this.kit = undefined;
    this.clearMarks();
    this.groupIds.clear();
    this.turnYard = 0;
    this.centerYard = undefined;
    this.pendingYard = undefined;
    this.importPlan = undefined;
    this.points = [];
    this.trace.visible = false;
  }
  private yardAction(cmd: string) {
    const home = this.host.life.home!;
    if (cmd === 'help') {
      document.querySelector<HTMLButtonElement>('#build-ui [data-studio=help]')?.click();
      return;
    }
    if (cmd === 'motion') {
      this.effects.enabled = !this.effects.enabled;
      this.kit?.note(this.effects.enabled ? say('已开动效', 'Motion on') : say('已关动效', 'Motion off'));
      return;
    }
    if (cmd === 'exit') {
      this.closeKit();
      return;
    }
    if (cmd === 'open') {
      this.setTool('move');
      this.kit = new YardPanel((op) => this.yardAction(op));
      cmd = 'select';
    }
    const ui = this.kit;
    if (!ui) return;
    if (cmd === 'grid') {
      this.grid = this.grid === 0.25 ? 1 : this.grid ? 0 : 0.25;
      this.voxels.snapToHouse = this.grid === 1;
      ui.note(
        this.grid === 1
          ? say('1 m · 体素对齐外墙', '1 m · Snap blocks to walls')
          : this.grid
          ? this.grid + ' m'
          : say('自由移动', 'Free move')
      );
      return;
    }
    const selected = home.placed.filter((p) => this.groupIds.has(p.id));
    if (cmd === 'apply') {
      const batch = this.pendingYard;
      if (!batch) return ui.note(say('先选择目标地面', 'Pick a destination first'));
      this.stageYard(batch.items, batch.paths, batch.move, true);
      return;
    }
    if (cmd === 'reset' || cmd === 'select' || cmd === 'pick' || cmd === 'paint' || cmd === 'import') {
      this.turnYard = 0;
      this.centerYard = undefined;
      this.pendingYard = undefined;
      this.groupIds.clear();
      this.clearMarks();
      this.importPlan = undefined;
      this.batchMode = cmd === 'reset' ? 'select' : cmd;
      if (cmd === 'import') {
        try {
          this.importPlan = readYard(ui.raw);
        } catch {
          this.batchMode = 'select';
          return ui.note(say('无效或超限的蓝图', 'Invalid or oversized plan'));
        }
      }
      if (cmd === 'paint' && !['plant', 'decor'].includes(BUILD_ITEMS[this.selectedItemId]?.category)) {
        this.batchMode = 'select';
        return ui.note(
          say(
            '先在素材库选植物或小景，再打开庭院工具',
            'Select a plant or decoration first, then reopen Yard tools'
          )
        );
      }
      ui.note(
        cmd === 'pick'
          ? say('点物件或笔迹取样', 'Pick an object or brush stroke')
          : cmd === 'paint'
          ? say('按住拖出一条种植带', 'Drag a planting strip')
          : cmd === 'import'
          ? say('点落点，转向后确认', 'Pick a site, rotate and confirm')
          : say(
              '点选或拖框选择房屋与花木，也可点选围墙、路和栈台',
              'Tap or box-select homes and plants. Tap walls, paths or platforms to include.'
            )
      );
      return;
    }
    const paths = (home.strokes ?? []).filter((s) => this.groupIds.has(s.id));
    if (!this.importPlan && !selected.length && !paths.length)
      return ui.note(say('请先多选', 'Select objects first'));
    const pts = selected.map((p) => [p.x, p.z]).concat(paths.flatMap((s) => s.p));
    const cx = pts.reduce((a, p) => a + p[0], 0) / Math.max(1, pts.length),
      cz = pts.reduce((a, p) => a + p[1], 0) / Math.max(1, pts.length);
    if (cmd === 'export') {
      if (selected.filter((p) => p.house).length > 1)
        return ui.note(say('每张蓝图限一栋住宅', 'One home per plan'));
      ui.raw = exportYard(selected, paths, cx, cz);
      ui.note(say('已选中蓝图文本，可复制保存', 'Plan text selected. Copy to save.'));
      return;
    }
    if (cmd === 'move' || cmd === 'copy') {
      if (this.importPlan) return;
      this.pendingYard = undefined;
      this.batchMode = cmd;
      this.centerYard = undefined;
      ui.note(say('点地面放置整组中心', 'Tap the ground for the group centre'));
      return;
    }
    if (cmd === 'rotate') {
      this.turnYard = (this.turnYard + 1) % 24;
      if (this.batchMode === 'select') {
        this.batchMode = 'move';
        this.centerYard = [cx, cz];
      }
    }
    if (!this.centerYard) return ui.note(say('先点落点', 'Tap a destination first'));
    const move = this.batchMode === 'move';
    if (move && paths.length)
      return ui.note(say('含笔迹的组合请用复制', 'Use Copy for selections with paths'));
    const [x, z] = this.centerYard,
      yaw = (this.turnYard * Math.PI) / 12;
    try {
      const plan = this.importPlan ?? (move ? null : readYard(exportYard(selected, paths, cx, cz)));
      const items = (plan?.props ?? selected).map((p) => {
        const [u, v] = transformPoint([p.x - (move ? cx : 0), p.z - (move ? cz : 0)], x, z, yaw);
        return { ...p, x: u, z: v, yaw: p.yaw + yaw };
      });
      const strokes = (plan?.strokes ?? []).map((s) => {
        const next = makeStroke(
          s.type,
          s.p.map((a) => transformPoint(a, x, z, yaw)),
          { width: s.w },
          home.expansions,
          this.host.ground
        );
        if (!next) throw Error('bounds');
        return next;
      });
      this.stageYard(items, strokes, move);
    } catch {
      this.pendingYard = undefined;
      ui.note(say('检查蓝图尺寸、笔迹边界和住宅数量', 'Check bounds, paths and house count'));
    }
  }
  private endYard(moved: boolean) {
    const [x, , z] = this.ghostPos,
      ui = this.kit!,
      home = this.host.life.home!;
    if (!this.pointerHit) {
      this.pendingYard = undefined;
      return;
    }
    if (this.batchMode === 'paint') {
      const itemId = this.selectedItemId,
        d = BUILD_ITEMS[itemId];
      const items = scatter(
        [...this.points, [x, z]],
        Math.hypot(d.width, d.depth) * 1.2 + 0.55,
        Math.floor(2000 * x + z)
      ).map((p) => ({ ...p, itemId, id: crypto.randomUUID(), y: 0 }));
      this.points = [];
      this.trace.visible = false;
      this.stageYard(items, [], false);
      return;
    }
    if (this.batchMode === 'select' || this.batchMode === 'pick') {
      const source = this.pickProp()?.data,
        stroke = studioStrokeAt(home.strokes ?? [], x, z);
      if (this.batchMode === 'pick') {
        this.closeKit();
        if (source?.house) {
          this.selectedProp = source.id;
          this.openWorkshop('copyHouse');
        } else if (source) {
          this.selectItem(source.itemId);
          this.duplicateTemplate = { ...source };
          this.previewYaw = source.yaw;
          this.previewScaleIdx = 1;
          this.ghostAssetKey = '';
          this.refreshGhostModel();
        } else if (stroke) {
          this.studioAction('brush', stroke.type);
          this.brushWidth = stroke.w;
        }
        return;
      }
      const [a, , b] = this.actionStart;
      const ids = moved
        ? home.placed.filter((p) => (p.x - a) * (p.x - x) <= 0 && (p.z - b) * (p.z - z) <= 0).map((p) => p.id)
        : [source?.id ?? (stroke && eligibleStroke(stroke) ? stroke.id : '')];
      for (const id of ids) if (id) this.groupIds.has(id) ? this.groupIds.delete(id) : this.groupIds.add(id);
      this.markYard(home.placed.filter((p) => this.groupIds.has(p.id)));
      ui.note(say('已选 ', 'Selected ') + this.groupIds.size);
      return;
    }
    this.centerYard = [x, z];
    this.yardAction('stage');
  }
  private stageYard(items: PlacedProp[], paths: StudioStroke[], move: boolean, apply = false) {
    const life = this.host.life,
      home = life.home!,
      ui = this.kit!;
    const prev = this.pendingYard;
    this.pendingYard = undefined;
    const fail = (s: string) => {
      ui.note(s);
      this.markYard(items, false);
    };
    if (!items.length && !paths.length) return;
    const set = new Set(items.map((p) => p.id)),
      existing = [
        ...(this.host.nativeFootprints ?? []),
        ...home.placed.filter((p) => !move || !set.has(p.id)),
      ];
    const strokes = structuredClone([...(home.strokes ?? []), ...paths]);
    let cost = 0;
    for (const p of items) {
      if (!Object.hasOwn(BUILD_ITEMS, p.itemId)) return fail(say('未知素材', 'Unknown object'));
      const def = BUILD_ITEMS[p.itemId],
        old = home.placed.find((a) => a.id === p.id);
      if (
        def.farmBed ||
        def.category === 'animal' ||
        def.category === 'facility' ||
        (move && (!old || old.itemId !== p.itemId || old.house !== p.house || old.paidShells !== p.paidShells)) ||
        (!move && !!old) ||
        (!move && !p.house && !isBuildItemUnlocked(life, p.itemId, home))
      )
        return fail(
          say('请单独操作功能物件，或检查解锁', 'Use functional objects separately or check unlocks')
        );
      if (!move && !p.house) {
        const clean = editModel(
          def,
          { id: p.id, itemId: p.itemId, x: p.x, y: 0, z: p.z, yaw: p.yaw, scale: p.scale },
          { ...p }
        );
        if (clean.width !== p.width || clean.depth !== p.depth || clean.ridgeRise !== p.ridgeRise)
          return fail(say('素材尺寸无效', 'Invalid dimensions'));
      }
      p.y = this.propHeight(p);
      const reason = this.placementProblem(p, existing);
      if (reason) return fail(reason.split(' · ').map((part) => houseTx(part)).join(' · '));
      if (!move) {
        p.paidShells = home.creative ? 0 : p.house ? housePrice(p.house) : def.price;
        cost += p.paidShells;
      }
      existing.push(p);
    }
    const occupied = platformCells(home.strokes ?? []);
    for (const path of strokes.slice((home.strokes ?? []).length)) {
      if (path.type === 'yard-platform') {
        const [x, z] = path.p[0],
          base = occupied.get(Math.floor(x) + ',' + Math.floor(z)),
          g = this.host.ground(x, z);
        if (g === null || (!base && (this.host.fluid(x, z) ?? -Infinity) > g))
          return fail(say('栈台请从岸边起笔', 'Start on dry land'));
        path.level = base?.level ?? g + 0.14;
      }
      for (const [key, cell] of platformCells([path])) {
        if (
          !isInsideHomeTerritory(cell.x, cell.z, home.expansions, 0.49) ||
          existing.some((p) => {
            if (!p.house) return false;
            const dx = cell.x - p.x,
              dz = cell.z - p.z,
              c = Math.cos(p.yaw),
              s = Math.sin(p.yaw),
              pad = (Math.abs(c) + Math.abs(s)) * 0.5;
            return (
              Math.abs(dx * c - dz * s) < p.house.design.width / 2 + pad &&
              Math.abs(dx * s + dz * c) < p.house.design.depth / 2 + pad
            );
          })
        )
          return fail(say('栈台请避开地基和地块边界', 'Keep platforms clear of foundations and lot edges'));
        occupied.set(key, cell);
        const g = this.host.ground(cell.x, cell.z),
          water = this.host.fluid(cell.x, cell.z);
        if (g === null || g > cell.level - 0.02 || Math.max(g, water ?? -Infinity) < cell.level - 2.5)
          return fail(say('栈台高度无效', 'Check platform height'));
      }
      if (fenceType(path.type)) {
        for (let i = 1; i < path.p.length; i++) {
          const [x, z] = path.p[i - 1],
            [u, v] = path.p[i],
            n = Math.max(1, Math.ceil(Math.hypot(x - u, z - v) / 0.25));
          for (let j = 0; j <= n; j++)
            if (
              existing.some((p) => {
                const def = BUILD_ITEMS[p.itemId];
                if (!def) return false;
                const { width, depth } = propDimensions(def, p),
                  dx = x + ((u - x) * j) / n - p.x,
                  dz = z + ((v - z) * j) / n - p.z,
                  c = Math.cos(p.yaw),
                  s = Math.sin(p.yaw);
                return (
                  Math.abs(dx * c - dz * s) < width / 2 + 0.16 && Math.abs(dx * s + dz * c) < depth / 2 + 0.16
                );
              })
            )
              return fail(say('院墙与物件重合', 'Wall crosses an object'));
        }
      }
    }
    cost += yardCharge(home.strokes ?? [], strokes, !!home.creative);
    if (cost > life.coins) return fail(say('贝壳不足', 'Not enough shells'));
    this.markYard(items);
    if (!apply || prev?.cost !== cost) {
      this.pendingYard = { items, paths, move, cost };
      if (paths.length) this.line(paths[0].p);
      const spacing =
        this.batchMode === 'paint' && items.length > 1
          ? say(' · 最小间距 ', ' · Min gap ') +
            Math.min(
              ...items.flatMap((p, i) => items.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.z - q.z)))
            ).toFixed(2) +
            ' m'
          : '';
      ui.note(
        say('物件 / 笔迹 ', 'Objects / paths ') +
          items.length +
          ' / ' +
          paths.length +
          ' · ' +
          cost +
          ' 🐚' +
          spacing
      );
      return;
    }
    const before = this.history.begin(life);
    if (cost && !changeShells(life, -cost, 'spend', 'build')) return;
    if (move)
      for (const item of items) {
        const saved = home.placed.find((p) => p.id === item.id)!;
        this.unmount(saved.id);
        Object.assign(saved, item);
        this.mountProp(saved);
      }
    else
      for (const item of items) {
        home.placed.push(item);
        this.mountProp(item);
      }
    // Capturing history calls ensureHome, which replaces the outer home object.
    if (paths.length) {
      life.home!.strokes = strokes;
      this.syncTerrain();
    }
    if (!move) for (const p of items) this.effects.pop(this.props.get(p.id)!.model.group);
    this.closeKit();
    this.finishEdit(before, items.some((p) => BUILD_ITEMS[p.itemId].category === 'plant') ? 'plant' : 'wood');
  }
  private beginGesture(){
    if(this.kit){this.actionStart=[...this.ghostPos];this.points=[[this.ghostPos[0],this.ghostPos[2]]];return}
    if(this.workshop){if(this.pointerHit)this.workshop.begin(new this.T.Vector3(...this.ghostPos),this.raycaster);return}
    this.actionStart=[...this.ghostPos];this.turnHeight=0;this.handle='';this.draftProp=null;this.picked=undefined;
    if(this.expandMode||this.voxelMode||!this.pointerHit)return;
    if(this.brush){this.points=[[this.ghostPos[0],this.ghostPos[2]]];return;}
    this.raycaster.layers.enableAll();
    this.handle=this.raycaster.intersectObjects(this.toolsGroup.children,false)[0]?.object.userData.handle??'';
    if(!this.handle && !this.demolishMode && !this.presetId && !this.duplicateTemplate &&
      (this.tool==='move'||this.tool==='place')) this.picked=this.pickProp();
  }
  private draftScale(p:PlacedProp,draft:PlacedProp){
    const def=BUILD_ITEMS[p.itemId],live=this.props.get(p.id)!;
    const base=def.sourceId||p.house?propDimensions(def,p):{width:def.width,depth:def.depth};
    const size=propDimensions(def,draft);
    live.model.group.scale.set(size.width/base.width,def.sourceId?1:draft.scale,size.depth/base.depth);
    live.model.group.position.set(draft.x,draft.y,draft.z);
  }
  private dragGesture(dx:number,dy:number){
    if(this.kit){
      const [x,,z]=this.ghostPos,[a,,b]=this.actionStart;
      if(this.batchMode==='paint'&&this.points.length<2048){this.points.push([x,z]);this.line(this.points)}
      if(this.batchMode==='select')this.line([[x,z],[x,b],[a,b],[a,z],[x,z]]);
      return;
    }
    if(this.workshop){if(this.pointerHit)this.workshop.drag(new this.T.Vector3(...this.ghostPos),dy,this.raycaster);return}
    if(this.expandMode||this.voxelMode||!this.pointerHit)return;
    const [x,,z]=this.ghostPos;
    if(this.brush){
      const last=this.points.at(-1);
      if(this.points.length<4096 && (!last||Math.hypot(x-last[0],z-last[1])>=.25)){this.points.push([x,z]);this.line(this.points);}
      return;
    }
    const stroke=this.selectedStroke;
    if(this.handle.startsWith('knot') && stroke){
      const draft=moveFencePoint(stroke,Number(this.handle.slice(4)),x,z,this.host.life.home!.expansions);
      if(draft)this.line(draft.p);
      return;
    }
    const p=this.handle?this.props.get(this.selectedProp)?.data:this.picked?.data;
    if(!p){this.panScreen(dx,dy);return;}
    if(this.selectedProp!==p.id){this.clearSelection();this.selectedProp=p.id;this.tool='move';}
    const size=propDimensions(BUILD_ITEMS[p.itemId],p), cap=studioCapabilities(p.itemId);
    const limits=studioDimensionLimits(BUILD_ITEMS[p.itemId],p);
    const draft={...p},c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    if(this.handle==='ridge'&&cap?.ridge){
      this.turnHeight-=dy*this.camDist/550;
      draft.ridgeRise=Math.min(4,Math.max(.35,(p.ridgeRise??size.width*.37)+this.turnHeight));
    }else if(this.handle.startsWith('width')){
      draft.width=Math.max(limits.minWidth,Math.min(limits.maxWidth,size.width+2*Number(this.handle.slice(5))*((x-this.actionStart[0])*c-(z-this.actionStart[2])*s)));
    }else if(this.handle.startsWith('depth')){
      draft.depth=Math.max(limits.minDepth,Math.min(limits.maxDepth,size.depth+2*Number(this.handle.slice(5))*((x-this.actionStart[0])*s+(z-this.actionStart[2])*c)));
    }else{
      draft.x=p.x+x-this.actionStart[0];draft.z=p.z+z-this.actionStart[2];
      if(this.grid){
        let dx=.18,dz=.18;
        let tx=draft.x,tz=draft.z;
        for(const q of this.host.life.home!.placed){
          if(q.id===draft.id||Math.hypot(q.x-draft.x,q.z-draft.z)>18)continue;
          if(Math.abs(q.x-draft.x)<dx){dx=Math.abs(q.x-draft.x);tx=q.x}
          if(Math.abs(q.z-draft.z)<dz){dz=Math.abs(q.z-draft.z);tz=q.z}
        }
        draft.x=tx;draft.z=tz;
        if(dx<.18)this.line([[tx,tz-6],[tx,tz+6]]);
        else if(dz<.18)this.line([[tx-6,tz],[tx+6,tz]]);
        else this.trace.visible=false;
      }
      draft.y=this.propHeight(draft);
    }
    this.draftProp=draft;
    this.draftScale(p,draft);
    if (this.handle && BUILD_ITEMS[p.itemId].sourceId && performance.now()>=this.redrawAt){
      this.redrawAt=performance.now()+100;
      const live=this.props.get(p.id)!,preview=this.createVisual(BUILD_ITEMS[p.itemId],0,draft);
      preview.group.position.set(draft.x,draft.y,draft.z);preview.group.rotation.y=draft.yaw;
      this.shapePreview?.dispose();this.shapePreview=preview;
      this.root.add(preview.group);
      live.model.group.visible=false;
    }
    this.drawHandles(draft);
  }
  private cancelGesture(){
    if(this.workshop){this.workshop.cancel();return}
    if(this.kit){this.points=[];this.trace.visible=false;return}
    this.shapePreview?.dispose();this.shapePreview=null;this.redrawAt=0;
    if(this.draftProp){
      const live=this.props.get(this.draftProp.id);
      if(live){this.draftScale(live.data,live.data);live.model.group.visible=true;}
    }
    this.points=[];this.picked=undefined;this.handle='';this.draftProp=null;
    this.trace.visible=false;this.drawHandles();
  }
  private endGesture(e:PointerEvent,moved:boolean){
    if(this.kit){this.trace.visible=false;this.endYard(moved);return}
    if(e.altKey&&!moved&&!this.workshop&&!this.voxelMode&&!this.expandMode){
      this.yardAction('open');this.yardAction('pick');this.endYard(false);return;
    }
    if(this.workshop){if(this.pointerHit)this.workshop.end(new this.T.Vector3(...this.ghostPos),moved);else this.workshop.cancel();return}
    const [x,,z]=this.ghostPos;
    if(this.brush){
      if(!this.points.length)return;
      if(this.pointerHit)this.points.push([x,z]);
      const home=this.host.life.home!;
      const stroke=this.pointerHit&&makeStroke(this.brush,this.points,{width:this.brushWidth,strength:this.strength,level:this.level,bed:this.bed},home.expansions,this.host.ground);
      const mainland=!stroke&&this.pointerHit&&!this.host.localPlacement&&
        ['stonepath','dirtpath','flowers'].includes(this.brush)&&this.points.every(([u,v])=>isInsideHomeTerritory(u,v,[],1.5));
      const cells=mainland?Array.from(new Map(this.points.map(([u,v])=>{const cell=this.cell(u,v);return [cell.x+','+cell.z,cell]})).values()):[];
      this.cancelGesture();
      if(mainland&&cells.length){
        if(cells.some(({x,z,reason})=>reason||[...home.placed,...(this.host.nativeFootprints??[])].some(p=>{
          const def=BUILD_ITEMS[p.itemId],size=p.nativeFootprint??(def?propDimensions(def,p):{width:0,depth:0});
          return Math.hypot(x-p.x,z-p.z)<Math.hypot(size.width,size.depth)/2+1.48
        })))return this.host.toast(say('请避开建筑、水面、树木与公共道路','Keep clear of buildings, water, trees and public paths'));
        const before=this.history.begin(this.host.life),finish=this.brush==='flowers'?'border':this.brush==='stonepath'?'stone':'earth';
        for(const {x,z} of cells){
          const tile=home.paving.find(t=>t.x===x&&t.z===z);if(tile)tile.finish=finish;else home.paving.push({x,z,finish});
        }
        this.syncTiles();this.finishEdit(before,finish==='border'?'plant':'brick');return;
      }
      if(stroke)this.writeStroke(stroke);
      else this.host.toast('笔刷须完整落在已购扩建地内；湖泊请圈出面积');
      return;
    }
    if(moved){
      const draft=this.draftProp,stroke=this.selectedStroke,knot=this.handle;
      this.cancelGesture();
      if(draft)this.commitProp(draft);
      else if(stroke&&knot.startsWith('knot')){
        const updated=moveFencePoint(stroke,Number(knot.slice(4)),x,z,this.host.life.home!.expansions);
        if(updated)this.writeStroke(updated);
      }
      return;
    }
    if(this.handle){this.cancelGesture();return;}
    if(this.expandMode){
      const id=this.frontier.pickSlot(this.raycaster);if(id)this.selectFrontierSlot(id);return;
    }
    if(this.voxelMode){this.clickVoxel(e.shiftKey||e.altKey,e.altKey);return;}
    if(this.picked){
      const p=this.picked.data;this.setTool('move');this.selectedProp=p.id;if(!p.house)this.selectedItemId=p.itemId;
      this.drawHandles();this.host.onChange?.();return;
    }
    if(this.tool==='move'){
      this.clearSelection();this.selectedStrokeId=studioStrokeAt(this.host.life.home!.strokes??[],x,z)?.id??'';
      this.drawHandles();this.host.onChange?.();return;
    }
    this.clickGround();
  }
  private propHeight(p:PlacedProp){
    const ground=this.host.ground(p.x,p.z)??p.y,water=this.host.fluid(p.x,p.z);
    return BUILD_ITEMS[p.itemId].waterAllowed&&water!==null?Math.max(water,ground):ground;
  }
  private writeStroke(stroke:StudioStroke|null,removeId='',approved=false){
    const before=this.history.begin(this.host.life),home=this.host.life.home!;
    const strokes=structuredClone(home.strokes??[]),id=stroke?.id??removeId;
    const say=(zh:string,en:string)=>houseTx(houseL(zh,en));
    if(stroke?.type==='yard-platform'){
      const [x,z]=stroke.p[0],water=this.host.fluid(x,z),ground=this.host.ground(x,z);
      const old=platformCells(strokes),start=old.get(Math.floor(x)+','+Math.floor(z));
      if(ground===null||(!start&&water!==null&&water>ground))return this.host.toast(say('从干燥岸边或已有栈台起笔','Start on dry land or an existing platform'));
      stroke.level=start?.level??ground+.14;
      const cells=platformCells([stroke]);
      if(!cells.size)return;
      for(const {x,z} of cells.values()){
        const y=this.host.ground(x,z);
        if(y===null||!isInsideHomeTerritory(x,z,home.expansions,.49)||y>stroke.level-.02||Math.max(y,this.host.fluid(x,z)??-Infinity)<stroke.level-2.5)
          return this.host.toast(say('栈台超出地块或地面高差过大','Platform out of bounds or slope too steep'));
        for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const t=old.get(Math.floor(x+a)+','+Math.floor(z+b));if(t&&Math.abs(t.level-stroke.level)<.3)stroke.level=t.level;
        }
      }
    }
    const index=strokes.findIndex(s=>s.id===id);
    if(stroke && index<0)strokes.push(stroke);
    else if(index>=0)strokes.splice(index,1,...(stroke?[stroke]:[]));
    else return;
    const changed=stroke??before.strokes?.find(s=>s.id===removeId);
    const charge=yardCharge(before.strokes??[],strokes,!!home.creative),cells=platformCells(strokes);
    const yard=strokes.filter(s=>yardItem(s.type));
    for(const s of yard){
      const [x,z]=s.p[0];
      if(yard.some(t=>t!==s&&Math.hypot(t.p[0][0]-x,t.p[0][1]-z)<(s.w+t.w)/2+.08))
        return this.host.toast(say('请给家具留出空间','Leave space around furniture'));
    }
    const affectedGates=(list:StudioStroke[])=>list.filter(s=>fenceType(s.type)).flatMap(s=>gates(s,list).map(g=>[s.id,g.from,g.to]));
    const updated=affectedGates(strokes),prior=affectedGates(before.strokes??[]);
    const gateEdit=JSON.stringify(updated)!==JSON.stringify(prior);
    if(!approved&&(charge||gateEdit)){
      const notice=document.createElement('dialog');notice.className='house-guide';notice.dataset.i18nSkip='';
      const price=charge?say('贝壳变化 ','Shell change ')+(-charge>0?'+':'')+(-charge):'';
      const summary=document.createElement('p');summary.textContent=(gateEdit?say('院门数量 ','Garden gates ')+prior.length+' → '+updated.length+'  ':'')+price;
      notice.append(summary);const confirm=document.createElement('button'),cancel=document.createElement('button');
      confirm.textContent=say('确认','Confirm');cancel.textContent=say('取消','Cancel');notice.append(confirm,cancel);
      const original=home.strokes;
      confirm.onclick=()=>{notice.close();if(this.active&&original===this.host.life.home?.strokes)this.writeStroke(stroke,removeId,true)};
      cancel.onclick=()=>notice.close();notice.onclose=()=>notice.remove();document.body.append(notice);notice.showModal();return;
    }
    home.strokes=strokes;this.syncTerrain();
    // syncExpansions calls ensureHome, which replaces the outer home object.
    // Always roll back through the current save, including its rendered terrain.
    const reject=(zh:string,en:string)=>{
      this.host.life.home!.strokes=before.strokes;
      this.syncTerrain();
      this.host.toast(say(zh,en));
    };
    for(const s of yard){
      const [x,z]=s.p[0],g=this.host.ground(x,z),water=this.host.fluid(x,z);
      if(g===null||water!==null&&water>g&&!cells.has(Math.floor(x)+','+Math.floor(z)))return reject('家具需要干地或栈台','Furniture needs dry ground or a platform');
    }
    for(const p of home.placed)if(p.house){
      const d=p.house.design,c=Math.cos(p.yaw),s=Math.sin(p.yaw),base=this.host.ground(p.x,p.z);
      if(d.slope&&this.editProblem(p))return reject('改地后坡地基不稳','The slope no longer supports this house');
      if(base===null)return reject('住宅地基不可悬空','Keep the foundation supported');
      for(let i=0;i<=Math.ceil(d.width);i++)for(let j=0;j<=Math.ceil(d.depth);j++){
        const a=d.width*(i/Math.ceil(d.width)-.5),b=d.depth*(j/Math.ceil(d.depth)-.5);
        const x=p.x+c*a+s*b,z=p.z-s*a+c*b,g=this.host.ground(x,z),water=this.host.fluid(x,z);
        if(g===null||!validFoundation(g-base,b,d)||water!==null&&g<water-.04||cells.has(Math.floor(x)+','+Math.floor(z))||yard.some(t=>Math.hypot(x-t.p[0][0],z-t.p[0][1])<.76))
          return reject('请避开住宅地基，保持干燥平整','Keep foundations dry, clear and level');
      }
    }
    if(charge&&!changeShells(this.host.life,-charge,charge>0?'spend':'refund','build'))return reject('贝壳不足','Not enough shells');
    if(changed){
      const affected=[changed,before.strokes?.find(s=>s.id===changed.id)].filter((s):s is StudioStroke=>!!s);
      const extents=affected.map(s=>({
        minX:Math.min(...s.p.map(pt=>pt[0]))-s.w/2, maxX:Math.max(...s.p.map(pt=>pt[0]))+s.w/2,
        minZ:Math.min(...s.p.map(pt=>pt[1]))-s.w/2, maxZ:Math.max(...s.p.map(pt=>pt[1]))+s.w/2,
      }));
      for(const p of home.placed){
        const def=BUILD_ITEMS[p.itemId];if(!def)continue;
        const size=propDimensions(def,p),pad=Math.hypot(size.width,size.depth)/2;
        if(!extents.some(r=>p.x+pad>=r.minX&&p.x-pad<=r.maxX&&p.z+pad>=r.minZ&&p.z-pad<=r.maxZ))continue;
        const y=this.propHeight(p);
        if(Math.abs(y-p.y)<.002 && !def.sourceId)continue;
        this.unmount(p.id);p.y=y;this.mountProp(p);
      }
    }
    const family=STUDIO_BRUSHES.find(t=>t.id===stroke?.type)?.category;
    this.drawHandles();this.finishEdit(before,!stroke?'remove':family==='water'?'water':family==='grass'?'plant':pathType(stroke.type)?'brick':'wood');
  }
  private editProblem(draft:PlacedProp){
    return this.placementProblem(draft,[...(this.host.nativeFootprints??[]),...this.host.life.home!.placed.filter(p=>p.id!==draft.id)]);
  }
  private commitProp(draft:PlacedProp){
    const home=this.host.life.home!;
    const reason=this.editProblem(draft);
    if(reason){this.host.toast(reason);return;}
    const saved=home.placed.find(p=>p.id===draft.id);
    if(!saved)return;
    const before=this.history.begin(this.host.life);
    if(Math.hypot(saved.x-draft.x,saved.z-draft.z)>.01)reportLesson(this.host.life,'move-prop');
    if(saved.scale!==draft.scale)reportLesson(this.host.life,'scale');
    if(saved.yaw!==draft.yaw)reportLesson(this.host.life,'rotate');
    this.unmount(saved.id);Object.assign(saved,draft);this.mountProp(saved);this.drawHandles();this.finishEdit(before);
  }
  studioAction(action:string,value?:any){
    if(!this.active || this.heldInput)return;
    if(action==='kit'){this.yardAction('open');return}
    if(['house','remodel','copyHouse'].includes(action)){this.openWorkshop(action);return}
    const home=ensureHome(this.host.life),live=this.props.get(this.selectedProp),stroke=this.selectedStroke;
    if(action==='gateLock'&&stroke&&fenceType(stroke.type)){
      this.writeStroke({...stroke,gates:stroke.gates?undefined:gates(stroke,home.strokes??[])});return;
    }
    if(action==='creative'){window.dispatchEvent(new Event('island-library'));return;}
    else if(action==='layout')this.layout=STUDIO_LAYOUTS.some(l=>l.id===value)?value:'';
    else if(action==='cancelExpand'){this.pending=[];this.selectedSlotId=null;this.layout='';this.setExpandMode(false);}
    else if(action==='brush'){
      const def=STUDIO_BRUSHES.find(b=>b.id===value);if(!def)return;
      this.setTool('move');this.brush=def.id;this.brushWidth=def.width;
    }else if(['brushWidth','strength','level','bed'].includes(action)&&Number.isFinite(value)){
      if(action==='brushWidth')this.brushWidth=Math.min(7,Math.max(.55,value));
      if(action==='strength')this.strength=Math.min(1.5,Math.max(.1,value));
      if(action==='level')this.level=Math.min(3,Math.max(-3,value));
      if(action==='bed')this.bed=Math.min(4,Math.max(.2,value));
    }else if(['selectTool','clearSelection','deselect'].includes(action)){this.setTool('move');}
    else if(action==='duplicate'&&live){
      const source={...live.data};this.selectItem(source.itemId);this.duplicateTemplate=source;
      this.previewYaw=source.yaw;this.previewScaleIdx=1;this.ghostAssetKey='';this.refreshGhostModel();
    }else if(action==='delete'){
      if(stroke){this.clearSelection();this.writeStroke(null,stroke.id);return;}
      if(live){
        const before=this.history.begin(this.host.life);this.removeProp(live.data);this.clearSelection();this.finishEdit(before,'remove');return;
      }
    }else if(action==='edit' && live && value){
      if(live.data.house&&value.scale!==undefined){this.openWorkshop('remodel');return}
      const p=editModel(BUILD_ITEMS[live.data.itemId],live.data,value);
      this.commitProp(p);return;
    }else if(action==='strokeEdit'&&stroke&&value){
      const base=this.host.ground(...stroke.p[0])??0;
      const next=makeStroke(stroke.type,stroke.p,{width:value.w??value.width??stroke.w,
        strength:value.strength??stroke.strength,bed:value.bed??stroke.bed,
        level:0},home.expansions,this.host.ground);
      if(!next){this.host.toast('调整后笔刷超出领地');return;}
      const water=Number.isFinite(value.level)?value.level:stroke.level;
      this.writeStroke({...next,gates:stroke.gates,id:stroke.id,level:water,target:stroke.target,p:stroke.p,knots:stroke.knots});return;
    }
    this.host.onChange?.();
  }
  private removeProp(p:PlacedProp){
    if(busy(this.host.life,'home/'+p.id)){this.host.toast('请先安置鸡群或等待料理完成',2400);return}
    const home=this.host.life.home!;
    this.unmount(p.id);home.placed.splice(home.placed.findIndex(q=>q.id===p.id),1);
    delete home.souvenirSlots[p.id];delete this.host.life.plots['home-plot-'+p.id];
    if(home.machines)delete home.machines[p.id];if(home.fishing?.ponds)delete home.fishing.ponds[p.id];
    changeShells(this.host.life,p.paidShells??BUILD_ITEMS[p.itemId].price,'refund','build');
  }

  gamepadAim(x:number,y:number,place:boolean){
    if(!this.active||this.heldInput)return;
    const r=this.host.ctx.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.set((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);
    this.updatePointerWorld();
    if(place){
      this.beginGesture();
      this.endGesture(new PointerEvent('pointerup',{clientX:x,clientY:y,button:0}),false);
    }
  }

  private bindEvents() {
    const dom = this.host.ctx.renderer.domElement;
    this.on(dom,'contextmenu',e=>{if(this.active)e.preventDefault();});
    this.on(window, 'keydown', e => {
      if (!this.active || this.heldInput || (e.target as HTMLElement)?.matches?.('input,select,textarea')) return;
      if (!e.repeat && ['Delete','Backspace'].includes(e.code) && (this.selectedProp || this.selectedStrokeId)) {
        e.preventDefault();this.studioAction('delete');return;
      }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'ShiftLeft', 'ShiftRight', 'Backspace', 'Delete'].includes(e.code)) {
        this.keys.add(e.code);
      }
      if (!e.repeat && (e.ctrlKey || e.metaKey) && ['KeyZ', 'KeyY'].includes(e.code)) {
        e.preventDefault(); this.restore(e.shiftKey || e.code === 'KeyY'); return;
      }
      if (!e.repeat) {
        if(this.selectedProp && ['KeyQ','KeyE','KeyR'].includes(e.code)){
          const p=this.props.get(this.selectedProp)!.data;
          if(e.code==='KeyR')this.transform(true);
          else this.studioAction('edit',{yaw:p.yaw+(e.code==='KeyQ'?1:-1)*Math.PI/12});
          return;
        }
        if (e.code === 'KeyQ') {
          if (this.voxelMode) { this.voxelRot = (this.voxelRot + 1) % 4; this.host.toast(`积木朝向：${this.voxelRot * 90}°`, 1000); }
          else {this.previewYaw += Math.PI / 12;fairy('rotate',.64);reportLesson(this.host.life,'rotate');}
        } else if (e.code === 'KeyE') {
          if (this.voxelMode) { this.voxelRot = (this.voxelRot + 3) % 4; this.host.toast(`积木朝向：${this.voxelRot * 90}°`, 1000); }
          else {this.previewYaw -= Math.PI / 12;fairy('rotate',.64);reportLesson(this.host.life,'rotate');}
        } else if (e.code === 'KeyR' && !this.voxelMode) {
          this.previewScaleIdx = (this.previewScaleIdx + 1) % this.scales.length;reportLesson(this.host.life,'scale');
          this.host.toast(`缩放档位：${Math.round(this.currentScale * 100)}%`, 1400);
        }
      }
    });
    this.on(window, 'keyup', e => this.keys.delete(e.code));
    this.pointer=bindStudioPointer(dom,{
      active:()=>this.active&&!this.heldInput,
      aim:(x,y)=>{
        const r=dom.getBoundingClientRect();
        this.pointerNDC.set((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);
        this.updatePointerWorld();
      },
      begin:()=>this.beginGesture(),
      drag:(dx,dy)=>this.dragGesture(dx,dy),
      end:(e,moved)=>this.endGesture(e,moved),
      cancel:()=>this.cancelGesture(),
      pan:(dx,dy)=>this.panScreen(dx,dy),
      zoom:ratio=>{this.camDist=Math.max(8,Math.min(this.workshop?100:70,this.camDist*ratio));},
      orbit:(dx,dy)=>{this.camYaw-=dx*.006;this.camPitch=Math.max(.32,Math.min(1.45,this.camPitch+dy*.005));}
    });
    this.on(dom, 'wheel', e => {
      if (!this.active) return;
      e.preventDefault();
      this.camDist = Math.max(8, Math.min(this.workshop?100:46, this.camDist + Math.sign(e.deltaY) * 2.2));
    });
  }

  enter(playerPos: Vec) {
    if (this.active) return;
    this.history.clear();
    this.living?.clear();
    captureAutoBackup(this.host.life);
    this.toolsGroup.visible=true; this.active = true;
    this.keys.clear();
    const canvas=this.host.ctx.renderer.domElement;
    this.priorTouchAction=canvas.style.touchAction; canvas.style.touchAction="none";
    this.playerXZ=[playerPos[0],playerPos[2]];
    this.heldInput=false;
    this.lastVoxelCell = null;
    const cam = this.host.ctx.camera;
    this.savedCam = {pos: cam.position.clone(), target: this.host.ctx.controls.target.clone(), fov: cam.fov};
    const startX = playerPos[0], startZ = this.host.localPlacement?playerPos[2]:Math.max(playerPos[2], 32);
    this.camFocus = [startX, this.host.ground(startX, startZ) ?? 0, startZ];
    this.ghostPos = [...this.camFocus];
    this.refreshGhostModel();
    this.ghostGroup.visible = !this.demolishMode && !this.expandMode && !this.voxelMode;
    this.frontier.setPreviewVisible(this.expandMode);
    this.voxels.setPreview(false);
    this.host.onChange?.();
  }

  exit() {
    if (!this.active) return;
    this.workshop?.close();this.resetTool();
    this.history.clear();
    this.active = false;
    this.expandMode = false;
    this.voxelMode = false;
    this.keys.clear();
    this.host.ctx.renderer.domElement.style.touchAction=this.priorTouchAction;
    this.pointer?.reset(); this.pending=[]; this.layout=""; this.toolsGroup.visible=false;
    this.ghostGroup.visible = false;
    this.frontier.setPreviewVisible(false);
    this.voxels.setPreview(false);
    if (this.savedCam) {
      this.host.ctx.camera.fov = this.savedCam.fov;
      this.host.ctx.camera.updateProjectionMatrix();
      this.savedCam = null;
    }
    this.host.onChange?.();
  }

  selectItem(itemId: string) {
    if (!BUILD_ITEMS[itemId]) return;
    this.resetTool();
    this.selectedItemId = itemId;
    this.demolishMode = false;
    this.expandMode = false;
    this.voxelMode = false;
    this.frontier.setPreviewVisible(false);
    this.voxels.setPreview(false);
    this.refreshGhostModel();
    if (this.active) this.ghostGroup.visible = true;
    this.host.onChange?.();
  }

  setVoxelMode(on: boolean) {
    this.resetTool();
    this.voxelMode = on;
    if (on) {
      this.expandMode = false;
      this.demolishMode = false;
      this.frontier.setPreviewVisible(false);
      this.ghostGroup.visible = false;
      this.lastVoxelCell = null;
    } else {
      this.voxels.setPreview(false);
    }
    this.host.onChange?.();
  }

  selectVoxelBlock(id: string) {
    if (!VOXEL_ITEMS[id]) return;
    this.voxelMode = true;
    this.expandMode = false;
    this.demolishMode = false;
    this.voxelBlueprintId = '';
    this.selectedVoxelId = id;
    this.frontier.setPreviewVisible(false);
    this.ghostGroup.visible = false;
    this.host.onChange?.();
  }

  setVoxelTint(hex: number | null) {
    this.voxelTint = hex;
    this.host.onChange?.();
  }

  selectVoxelBlueprint(id: string) {
    this.voxelMode = true;
    this.expandMode = false;
    this.demolishMode = false;
    this.voxelBlueprintId = this.voxelBlueprintId === id ? '' : id;
    this.frontier.setPreviewVisible(false);
    this.ghostGroup.visible = false;
    this.host.onChange?.();
  }

  saveCurrentVoxelBlueprint(name?: string) {
    const bp = this.voxels.saveSelectionBlueprint(name ?? '', this.camFocus[0], this.camFocus[2], 6);
    if (!bp) {
      this.host.toast('镜头中心 6 米内还没有积木可保存为蓝图', 2400);
      return;
    }
    this.host.save();
    this.host.toast(`🧱 已保存自定义蓝图「${bp.name}」（共 ${bp.blocks.length} 块积木）！`, 3000);
    this.host.onChange?.();
  }

  setDemolish(on: boolean) {
    this.resetTool();
    this.demolishMode = on;
    if (on) {
      this.expandMode = false;
      this.frontier.setPreviewVisible(false);
    }
    if (this.active) this.ghostGroup.visible = !on && !this.expandMode && !this.voxelMode;
    this.host.onChange?.();
  }

  setExpandMode(on: boolean) {
    this.resetTool();
    this.expandMode = on;
    if (on) {
      this.demolishMode = false;
      this.voxelMode = false;
      this.voxels.setPreview(false);
      this.pending=[]; this.layout=''; this.selectedSlotId=null;
      this.lastFrontierFocus=[this.camFocus[0],this.camFocus[2]];
    }
    if (this.active) {
      this.ghostGroup.visible = !on && !this.demolishMode && !this.voxelMode;
      this.frontier.setPreviewVisible(on);
    }
    this.host.onChange?.();
  }

  selectFrontierSlot(slotId: string) {
    const slot = resolveExpansionSlot(slotId);
    if (!slot) return;
    this.pending=toggleParcel(this.host.life.home!.expansions,this.pending,slot.id);
    this.selectedSlotId=this.pending.at(-1)??null;
    this.frontier.setSelectedSlot(this.selectedSlotId);
    this.host.onChange?.();
  }

  selectExpansionTheme(theme: ExpansionThemeId) {
    this.selectedTheme = theme;
    const home = ensureHome(this.host.life);
    this.frontier.sync(home.expansions, theme, [this.camFocus[0], this.camFocus[2]]);
    this.frontier.setSelectedSlot(this.selectedSlotId);
    this.host.onChange?.();
  }

  toggleSandboxFreeExpand() {
    window.dispatchEvent(new Event('island-library'));
  }

  get frontierFocus(): [number, number] {
    return [this.camFocus[0], this.camFocus[2]];
  }

  private focusOnSlot(slotId: string) {
    const slot = resolveExpansionSlot(slotId);
    if (!slot) return;
    const cx = (slot.min[0] + slot.max[0]) * 0.5;
    const cz = (slot.min[1] + slot.max[1]) * 0.5;
    this.camFocus = [cx, 1.0, cz];
  }

  confirmExpand(slotId?: string, theme?: ExpansionThemeId): boolean {
    const home=ensureHome(this.host.life);
    const explicit=slotId&&resolveExpansionSlot(slotId);
    const pending=explicit?[tileKey(explicit.gx,explicit.gz)]:this.pending;
    if (!pending.length || connectedSelection(home.expansions,pending).length!==pending.length) {
      this.host.toast('请在地图上选与家园相连的地块'); return false;
    }
    const locked=lockedLayoutItems(this.host.life,this.layout);
    if(locked.length){this.host.toast('整景含未解锁物件：'+locked[0].name);return false;}
    const cost=landQuote(home.expansions,pending,this.layout,!!home.sandboxFreeExpand,!!home.creative);
    if(cost>this.host.life.coins){this.host.toast('贝壳不足，已保留选地');return false;}
    const slot={...resolveExpansionSlot(pending[pending.length-1])!,blank:!theme};
    const ground=(x:number,z:number)=>expansionGroundAt(x,z,slot,theme??'farmland');
    const design=this.layout?createStudioLayout(this.layout,slot,ground):null;
    const before=this.history.begin(this.host.life);
    if(!changeShells(this.host.life,-cost,'spend','build'))return false;
    for(const id of pending){
      const s=resolveExpansionSlot(id)!;
      home.expansions.push({id,gx:s.gx,gz:s.gz,theme:theme??'farmland',blank:!theme,unlockedAt:Date.now()});
    }
    if(design)home.strokes!.push(...design.strokes);
    this.syncTerrain();
    for(const o of design?.objects??[]){
      const itemId=studioItemId(o.type), def=BUILD_ITEMS[itemId];
      const floor=this.host.ground(o.x,o.z)??ground(o.x,o.z);
      const p:PlacedProp={id:crypto.randomUUID(),itemId,x:o.x,z:o.z,y:def.waterAllowed?Math.max(floor,this.host.fluid(o.x,o.z)??floor):floor,
        scale:o.scale,yaw:o.yaw,paidShells:home.creative?0:def.price};
      home.placed.push(p);this.mountProp(p);
    }
    if(!home.creative){
      addHomeXp(this.host.life,36*pending.length);
      recordRoutineAction(this.host.life,'home_build',1,this.host.dayKey());
    }
    this.pending=[];this.layout='';this.selectedSlotId=null;
    this.focusOnSlot(slot.id);this.camDist=27;
    this.selectItem('cedar');this.finishEdit(before);
    this.host.toast('已开垦 '+pending.length+' 块地，可以开始布置');return true;
  }

  private syncTerrain() {
    const home=this.host.life.home!;
    this.frontier.sync(home.expansions,this.selectedTheme,this.frontierFocus,home.strokes);
    this.host.syncExpansions?.(home.expansions);
  }

  private clickVoxel(lineMode: boolean, eyedropper: boolean) {
    this.raycaster.setFromCamera(this.pointerNDC, this.host.ctx.camera);
    const pick = this.voxels.pickTarget(this.raycaster, this.pointerHit ? this.ghostPos : null, this.demolishMode);
    if (!pick) return;

    if (eyedropper && pick.hitBlock) {
      this.selectedVoxelId = pick.hitBlock.blockId;
      this.voxelTint = pick.hitBlock.tint ?? null;
      this.voxelBlueprintId = '';
      this.host.toast(`🎨 已吸取积木：${VOXEL_ITEMS[this.selectedVoxelId]?.name ?? this.selectedVoxelId}`, 1400);
      this.host.onChange?.();
      return;
    }

    if (this.demolishMode) {
      if (!pick.hitCell) { this.host.toast('请点击要拆除的积木', 1500); return; }
      const before = this.history.begin(this.host.life);
      const res = this.voxels.removeBlock(pick.hitCell[0], pick.hitCell[1], pick.hitCell[2]);
      if (res.ok) {
        this.finishEdit(before);
        if (res.refunded > 0) this.host.toast(`已拆除积木 · 返还 ${res.refunded} 🐚`, 1200);
      }
      return;
    }

    const [tx, ty, tz] = pick.placeCell;
    const before = this.history.begin(this.host.life);

    // Blueprint stamping
    if (this.voxelBlueprintId) {
      const home = ensureHome(this.host.life);
      const bp = [...BUILTIN_VOXEL_BLUEPRINTS, ...(home.voxelBlueprints ?? [])].find(b => b.id === this.voxelBlueprintId);
      if (!bp) return;
      const res = this.voxels.stampBlueprint(bp, tx, ty, tz, this.voxelRot);
      if (!res.ok) { this.host.toast(res.reason ?? '无法放置蓝图', 2400); return; }
      if(!home.creative){
        addHomeXp(this.host.life, Math.min(40, res.placed * 2));
        recordRoutineAction(this.host.life, 'home_build', 1, this.host.dayKey());
      }
      this.voxelBlueprintId = '';
      this.finishEdit(before);
      const penMsg = this.voxels.fencedPastures.length ? ` · 已识别 ${this.voxels.fencedPastures.length} 座自建围栏牧场！` : '';
      this.host.toast(`🧱 已搭建蓝图「${bp.name}」（${res.placed} 块 · ${res.totalCost}🐚）${penMsg}`, 3200);
      return;
    }

    // Shift-click straight line wall/row placement from lastVoxelCell!
    const cells: [number, number, number][] = [];
    if (lineMode && this.lastVoxelCell && this.lastVoxelCell[1] === ty) {
      const [sx, , sz] = this.lastVoxelCell;
      const dx = tx - sx, dz = tz - sz;
      const steps = Math.min(16, Math.max(Math.abs(dx), Math.abs(dz)));
      for (let i = 1; i <= steps; i++) {
        cells.push([Math.round(sx + (dx * i) / steps), ty, Math.round(sz + (dz * i) / steps)]);
      }
    } else {
      cells.push([tx, ty, tz]);
    }

    let placed = 0;
    let lastReason = '';
    for (const [cx, cy, cz] of cells) {
      const res = this.voxels.placeBlock(cx, cy, cz, this.selectedVoxelId, undefined, this.voxelRot, this.voxelTint);
      if (res.ok) placed++;
      else lastReason = res.reason ?? lastReason;
    }
    if (!placed) {
      if (lastReason) this.host.toast(lastReason, 1800);
      return;
    }
    this.lastVoxelCell = [tx, ty, tz];
    if(!this.host.life.home!.creative){
      addHomeXp(this.host.life, Math.min(15, placed * 2));
      recordRoutineAction(this.host.life, 'home_build', 1, this.host.dayKey());
    }
    this.finishEdit(before);
    if (VOXEL_ITEMS[this.selectedVoxelId]?.isFence && this.voxels.fencedPastures.length) {
      this.host.toast(`🪵 栅栏已连通！当前已识别 ${this.voxels.fencedPastures.length} 座闭合围栏放牧圈`, 2400);
    }
  }

  private createVisual(def: BuildItemDef, phase = 0, prop?:PlacedProp): SpawnedPackModel {
    if(prop?.house)return houseVisual(prop.house);
    if(def.id.startsWith('holiday-'))return souvenir(Number(def.id.slice(-1)));
    if(def.id.startsWith('post-decor-'))return whaleDecor(Number(def.id.slice(-1)));
    const kind=stationKind(def.id);if(kind)return new Station(kind,this.host.life,prop?.id?"home/"+prop.id:"");
    const studio=createStudioVisual(def,prop,this.host.ground,this.host.fluid);
    if(studio)return studio;
    if (def.asset.startsWith('procedural-')) return buildProceduralFacility(this.T, def.asset);
    return spawnPackModel(this.T, def.asset, Math.max(def.width, def.depth), {
      castShadow: def.solid || def.height > 1.8,
      outline: false,
      phaseOffset: phase,
    });
  }

  private refreshGhostModel() {
    const def = BUILD_ITEMS[this.selectedItemId];
    if (!def) return;
    if (this.ghostAssetKey === def.id + (this.duplicateTemplate?.id??'') && this.ghostMesh) return;
    if (this.ghostMesh) { this.ghostMesh.dispose(); this.ghostMesh = null; }
    this.ghostAssetKey = def.id + (this.duplicateTemplate?.id??'');
    const template=this.duplicateTemplate??undefined;
    this.ghostMesh = this.createVisual(def,0,template);
    if(template && !def.sourceId){
      const size=propDimensions(def,template);
      this.ghostMesh.group.scale.set(size.width/def.width,template.scale,size.depth/def.depth);
    }
    this.ghostGroup.add(this.ghostMesh.group);
  }

  private updatePointerWorld() {
    const cam = this.host.ctx.camera;
    this.raycaster.setFromCamera(this.pointerNDC, cam);
    const origin = this.raycaster.ray.origin;
    const dir = this.raycaster.ray.direction;
    this.pointerHit = false;
    if (dir.y > -0.02) return;
    let hitX = origin.x + dir.x * 20, hitZ = origin.z + dir.z * 20, hitY = this.host.ground(hitX, hitZ) ?? 0;
    let prevDiff = origin.y - (this.host.ground(origin.x, origin.z) ?? 0);
    for (let t = 2; t <= 120; t += 1.0) {
      const px = origin.x + dir.x * t, py = origin.y + dir.y * t, pz = origin.z + dir.z * t;
      const gy = this.host.ground(px, pz);
      const fl = this.host.fluid(px, pz);
      const surf = gy === null ? fl : (fl !== null ? Math.max(gy, fl) : gy);
      if (surf === null) continue;
      const diff = py - surf;
      if (diff <= 0) {
        const frac = prevDiff > 0 ? prevDiff / (prevDiff - diff) : 1;
        const tt = t - 1 + frac;
        hitX = origin.x + dir.x * tt;
        hitZ = origin.z + dir.z * tt;
        this.pointerHit = true;
        hitY = this.host.ground(hitX, hitZ) ?? surf;
        break;
      }
      prevDiff = diff;
    }
    const snap=(n:number)=>this.grid?Math.round(n/this.grid)*this.grid:n;
    this.ghostPos = [snap(hitX), hitY, snap(hitZ)];
  }

  private resetTool() {
    if(this.kit)this.closeKit();
    this.clearSelection(); this.brush=''; this.duplicateTemplate=null;
    this.presetId = ''; this.tool = 'place';
    for (const preview of this.groupPreview) preview.dispose();
    this.groupPreview = []; this.surfacePreview?.dispose(); this.surfacePreview = null; this.surfaceKey = '';
    if (this.ghostMesh) this.ghostMesh.group.visible = true;
  }

  setTool(tool: BuildTool) {
    this.resetTool(); this.tool = tool; this.demolishMode = this.expandMode = this.voxelMode = false;
    this.frontier.setPreviewVisible(false); this.voxels.setPreview(false); this.host.onChange?.();
  }

  transform(scale: boolean) {
    if (this.voxelMode) {
      this.voxelRot = (this.voxelRot + 1) % 4;
      this.host.toast(`积木旋转：${this.voxelRot * 90}°`, 1000);
      return;
    }
    if(this.selectedProp){
      const p=this.props.get(this.selectedProp)?.data;
      if(p)this.studioAction('edit',scale?{scale:this.scales[(this.scales.indexOf(p.scale)+1)%this.scales.length]}:{yaw:p.yaw+Math.PI/12});
      return;
    }
    if(scale)reportLesson(this.host.life,'scale');
    if (scale) this.previewScaleIdx = (this.previewScaleIdx + 1) % this.scales.length;
    else {this.previewYaw += Math.PI / 12;fairy('rotate',.64);reportLesson(this.host.life,'rotate');}
  }

  restore(redo: boolean) {
    if (!this.active || !this.history.restore(this.host.life, redo)) return;
    if(!redo)reportLesson(this.host.life,'undo');
    this.resetTool(); this.rebuildFromSave(); this.host.save(); this.host.onChange?.();
  }

  saveSnapshot(name: string) {
    const res = saveLayoutSnapshot(this.host.life, name);if(res.ok)reportLesson(this.host.life,'snapshot');
    if (res.ok && res.snapshot) {
      this.host.save();
      this.host.toast(`已保存布局快照「${res.snapshot.name}」`, 2400);
      this.host.onChange?.();
    }
  }

  restoreSnapshot(id: string) {
    const before = this.history.begin(this.host.life);
    const res = restoreLayoutSnapshot(this.host.life, id);
    if (!res.ok) {
      this.host.toast(res.reason ?? '恢复布局失败', 2800);
      return;
    }
    this.resetTool();
    this.rebuildFromSave();
    this.finishEdit(before);
    const diff = res.netShells > 0 ? ` · 返还 ${res.netShells}🐚` : res.netShells < 0 ? ` · 补付 ${-res.netShells}🐚` : '';
    this.host.toast(`已恢复布局「${res.name}」${diff}`, 2800);
  }

  deleteSnapshot(id: string) {
    if (!deleteLayoutSnapshot(this.host.life, id)) return;
    this.host.save();
    this.host.toast('已删除布局快照', 1800);
    this.host.onChange?.();
  }

  applyPreset(id: string) {
    const preset = HOME_PRESETS.find(p => p.id === id);
    if (!preset || !isPresetUnlocked(this.host.life, id)) { this.host.toast('景组尚未解锁'); return; }
    this.setTool('place'); this.presetId = id; this.previewYaw = 0; this.previewScaleIdx = 1;
    for (const entry of preset.items) {
      const model = this.createVisual(BUILD_ITEMS[entry.itemId]);
      this.root.add(model.group); this.groupPreview.push(model);
    }
    this.host.onChange?.();
  }

  private hitsParcelFence(x:number,z:number,hx:number,hz:number,yaw:number){
    const extent=(axis:number,turn:number,w:number,d:number)=>Math.abs(Math.cos(axis-turn))*w+Math.abs(Math.sin(axis-turn))*d;
    return this.frontier.structuralBoxes().some(b=>{
      if(!b.name.startsWith('parcel-fence-') && !b.name.startsWith('drawn-fence-'))return false;
      const dx=x-(b.min[0]+b.max[0])*.5,dz=z-(b.min[2]+b.max[2])*.5;
      const w=(b.max[0]-b.min[0])*.5,d=(b.max[2]-b.min[2])*.5,turn=b.yaw??0;
      return [yaw,yaw+Math.PI/2,turn,turn+Math.PI/2].every(a=>
        Math.abs(dx*Math.cos(a)-dz*Math.sin(a))<extent(a,yaw,hx,hz)+extent(a,turn,w,d));
    });
  }

  private hitsTrees(x:number,z:number,hx:number,hz:number,yaw:number){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    return this.trunks.some(t=>hitsTrunk(t,x,z,hx,hz,c,s)) ||
      allOrchardTrees(this.host.life).some(t=>hitsTrunk({x:t.x,z:t.z,radius:TREE_SPECIES[t.species].trunkRadius+.12},x,z,hx,hz,c,s));
  }

  private siteProblem(x:number,z:number,width:number,depth:number,yaw:number,waterAllowed=false){
    if(!this.host.localPlacement&&!waterAllowed&&crossesWater(this.host.ground,this.host.fluid,x,z,width,depth,yaw))
      return '地基需要连续陆地';
    return this.hitsTrees(x,z,width/2,depth/2,yaw)?'树干占地':'';
  }

  private placementProblem(p:PlacedProp,existing:PlacedProp[]){
    const def=BUILD_ITEMS[p.itemId],size=propDimensions(def,p),{x,z,yaw}=p;
    const ground=this.host.ground(x,z),fluid=this.host.fluid(x,z);
    const c=Math.cos(yaw),s=Math.sin(yaw),front=p.house?.design.shape===0&&(p.house.design.porch||p.house.design.balcony)?1.45:0;
    const cx=x+s*front/2,cz=z+c*front/2,depth=size.depth+front;
    const site=this.siteProblem(cx,cz,size.width,depth,yaw,def.waterAllowed);
    if(site)return site;
    if(!this.host.localPlacement&&def.sourceId==='cedar'){
      // The landing and each stair extend past the cabin walls. Use the actual slope-dependent flight.
      const field=fieldAt(this.host.ground,this.host.fluid,p.y);
      const layout=resolveCabinLayout(sourceObject(def,p),{strokes:[]},field);
      for(const part of layout.walkable){
        const issue=this.siteProblem(x+c*part.x+s*part.z,z-s*part.x+c*part.z,part.w,part.d,yaw+part.a);
        if(issue)return issue;
      }
    }
    if(p.house){
      const slope=p.house.design.slope,slots=slope?this.host.life.home!.expansions.map(slotForTile):[];
      const n=Math.ceil(size.width),m=Math.ceil((size.depth+front)*(slope?4:1));
      for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
        const a=size.width*(i/n-.5),b=(size.depth+front)*j/m-size.depth/2;
        const px=x+c*a+s*b,pz=z-s*a+c*b,g=this.host.ground(px,pz),water=this.host.fluid(px,pz);
        if(g===null||ground===null||water!==null&&g<water-.04||!validFoundation(g-ground,b,p.house.design)||
          slope&&(this.host.localPlacement||!slots.some(r=>r&&px>=r.min[0]&&px<=r.max[0]&&pz>=r.min[1]&&pz<=r.max[1])))
          return slope?houseTx(houseL('前廊需朝扩建地缓坡下方，平地请关闭坡地基','Face the porch downhill on an expanded lot, or disable Slope base on flat land')):
          houseTx(houseL('地基需要连续平地，请整平或换个位置','Choose flat, dry ground or grade the site first'));
      }
      if(front){
        const extra=canPlaceProp({...def,width:size.width,depth},cx,cz,1,existing,ground,fluid,this.host.life.home!.expansions,yaw,!!this.host.localPlacement);
        if(!extra.ok)return extra.reason??'';
        if(this.host.localPlacement){
          const message=this.host.localPlacement({...p,x:cx,z:cz},size.width,depth);
          if(message)return message;
        }
        if(this.hitsParcelFence(cx,cz,size.width/2,depth/2,yaw))return '地块栅栏占地';
      }
    }
    const check=canPlaceProp({...def,...size},x,z,1,existing,ground,fluid,this.host.life.home!.expansions,yaw,!!this.host.localPlacement);
    if(!check.ok)return p.house?houseTx(check.reason??''):def.name+' · '+check.reason;
    if(this.host.localPlacement){const reason=this.host.localPlacement(p,size.width,size.depth);if(reason)return reason}
    if(this.hitsParcelFence(x,z,size.width/2,size.depth/2,yaw))return '地块栅栏占地';
    if(!def.waterAllowed){
      for(const side of [-.5,.5])for(const end of [-.5,.5]){
        const dx=side*size.width,dz=end*size.depth,px=x+dx*c+dz*s,pz=z-dx*s+dz*c;
        const floor=this.host.ground(px,pz),water=this.host.fluid(px,pz);
        if(floor===null||water!==null&&floor<water-.08)return def.name+' · 地基需要连续陆地';
        if(ground!==null&&Math.abs(floor-ground)>.55)return def.name+' · 地基高差太大';
      }
    }
    return '';
  }

  /** Only move the overhead camera on an explicit plan selection. No prop is placed here. */
  focusDesign(items:string[]){
    if(!this.active||this.host.localPlacement)return;
    const home=this.host.life.home!,existing=[...(this.host.nativeFootprints??[]),...home.placed];
    const anchor=home.placed.find(p=>items.includes(p.itemId));
    const focus=(x:number,z:number)=>{
      this.camFocus=[x,this.host.ground(x,z)??0,z];
      this.ghostPos=[...this.camFocus];
    };
    if(anchor){focus(anchor.x,anchor.z);return}
    // Validate a small test arrangement against the same rules as manual placement.
    for(let i=0;i<90;i++){
      // Start on the open lawn beyond the playground, clear of the market street.
      const x=14-(i%9)*4,z=80-Math.floor(i/9)*4;
      const group:PlacedProp[]=[];
      for(let k=0;k<items.length;k++){
        const u=x+(k-1)*4.8,v=z+(k===1?2:-1);
        const p={id:'',itemId:items[k],x:u,y:this.host.ground(u,v)??0,z:v,yaw:0,scale:1};
        if(this.placementProblem(p,existing.concat(group)))break;
        group.push(p);
      }
      if(group.length===items.length){focus(x,z);return}
    }
  }

  private propPlan() {
    const home = this.host.life.home!;
    const preset = HOME_PRESETS.find(p => p.id === this.presetId);
    const entries = preset?.items ?? [{itemId: this.selectedItemId, dx: 0, dz: 0, yaw: 0, scale: 1}];
    const items: PlacedProp[] = [];
    const gifted=!preset&&freeYardItem(this.host.life,this.selectedItemId);
    const cost = home.creative||gifted ? 0 : (preset?.discountPrice ?? BUILD_ITEMS[this.selectedItemId].price);
    let reason = cost > this.host.life.coins ? '贝壳不足' : '';
    if (!preset && !isBuildItemUnlocked(this.host.life, this.selectedItemId,home)) reason = '物件尚未解锁';
    const existing = [...(this.host.nativeFootprints ?? []), ...home.placed];
    for (const entry of entries) {
      const def = BUILD_ITEMS[entry.itemId], copied = this.duplicateTemplate;
      const scale = (entry.scale ?? 1) * this.currentScale * (copied?.scale ?? 1);
      const c = Math.cos(this.previewYaw), s = Math.sin(this.previewYaw);
      const x = this.ghostPos[0] + (entry.dx * c + entry.dz * s) * this.currentScale;
      const z = this.ghostPos[2] + (entry.dz * c - entry.dx * s) * this.currentScale;
      const ground = this.host.ground(x, z), fluid = this.host.fluid(x, z);
      const yaw = this.previewYaw + entry.yaw;
      const y = def.waterAllowed && fluid !== null ? Math.max(ground ?? fluid, fluid) : ground ?? 0;
      const item:PlacedProp = {...(copied??{}),id: '', itemId: def.id, x, y, z, yaw, scale};
      if(copied?.width)item.width=copied.width*this.currentScale;
      if(copied?.depth)item.depth=copied.depth*this.currentScale;
      if(!reason)reason=this.placementProblem(item,existing);
      items.push(item); existing.push(item);
    }
    return {items, cost, reason};
  }

  private closestProp() {
    const [x, , z] = this.ghostPos;
    const hits = [...this.props.values()].filter(({data: p}) => {
      const d = BUILD_ITEMS[p.itemId], dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      const size=propDimensions(d,p);
      return Math.abs(dx*c-dz*s)<=size.width/2+.18 && Math.abs(dx*s+dz*c)<=size.depth/2+.18;
    });
    return hits.sort((a, b) => Math.hypot(a.data.x - x, a.data.z - z) - Math.hypot(b.data.x - x, b.data.z - z))[0];
  }

  private clickGround() {
    if (!this.pointerHit) return;
    const home = ensureHome(this.host.life);
    if (this.demolishMode) {
      const live = this.closestProp(), cell = this.cell();
      const tile = home.paving.find(t => t.x === cell.x && t.z === cell.z);
      if (!live && !tile) { this.host.toast('请点选自建物件或地面'); return; }
      const before = this.history.begin(this.host.life);
      if (live) {
        this.removeProp(live.data);
      } else { home.paving.splice(home.paving.indexOf(tile!), 1); this.syncTiles(); }
      this.finishEdit(before,'remove'); return;
    }
    if (this.tool !== 'place' && this.tool !== 'move') {
      const {x, z, reason} = this.cell();
      if (reason) { this.host.toast(reason); return; }
      const before = this.history.begin(this.host.life);
      const tile = home.paving.find(t => t.x === x && t.z === z);
      if (tile) tile.finish = this.tool; else home.paving.push({x, z, finish: this.tool});
      this.syncTiles(); this.finishEdit(before,'brick'); return;
    }
    const plan = this.propPlan();
    if (plan.reason) { this.host.toast(plan.reason); return; }
    const before = this.history.begin(this.host.life);
    if(!changeShells(this.host.life,-plan.cost,'spend','build'))return;
    if(!this.presetId&&!home.creative&&plan.cost===0)spendYardGift(this.host.life,this.selectedItemId);
    const listTotal = plan.items.reduce((sum, item) => sum + BUILD_ITEMS[item.itemId].price, 0);
    let listSpent = 0, allocated = 0;
    for (const item of plan.items) {
      listSpent += BUILD_ITEMS[item.itemId].price;
      const paid = Math.round(plan.cost * listSpent / Math.max(1, listTotal));
      item.paidShells = paid - allocated; allocated = paid;
      item.id = crypto.randomUUID(); home.placed.push(item);
      this.mountProp(item);this.effects.pop(this.props.get(item.id)!.model.group);
    }
    if (!home.creative) {
      addHomeXp(this.host.life, this.presetId ? 28 : BUILD_ITEMS[this.selectedItemId].category === 'house' ? 16 : 8);
      recordRoutineAction(this.host.life, 'home_build', 1, this.host.dayKey());
    }
    const placed=plan.items.length===1 ? plan.items[0].id : '';
    this.resetTool();
    if(placed){this.selectedProp=placed;this.tool='move';this.drawHandles();}
    this.finishEdit(before,BUILD_ITEMS[plan.items[0].itemId].category==='plant'?'plant':/stone|brick|rock/.test(plan.items[0]?.itemId)?'brick':/wood|fence|cedar|house|pine/.test(plan.items[0]?.itemId)?'wood':'place');
  }

  private finishEdit(before: ReturnType<BuildHistory['begin']>,sound:FairyCue='place') {
    this.history.commit(this.host.life, before); this.syncAfterMutation();this.effects.play(sound,this.ghostPos);
  }

  private unmount(id: string) {
    const live = this.props.get(id);
    live?.disposeFarmPlot?.(); live?.model.dispose(); this.props.delete(id);
  }

  private cell(px=this.ghostPos[0],pz=this.ghostPos[2]) {
    const home = ensureHome(this.host.life), x = Math.round(px / 2) * 2, z = Math.round(pz / 2) * 2;
    let reason = '';
    if (this.host.localPlacement?!!this.host.localPlacement({id:'tile',itemId:'',x,z,y:0,scale:1,yaw:0},2,2):!isInsideHomeTerritory(x, z, home.expansions, 1.1)) reason = '超出领土';
    if (isInPlazaNoBuild(x, z, 1.42, false) || (x === nativeLane.x && z >= nativeLane.firstZ && z <= nativeLane.lastZ)) reason = '公共石埠与岸路';
    const heights: number[] = [];
    for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
      const y = this.host.ground(x + dx, z + dz), water = this.host.fluid(x + dx, z + dz);
      if (y === null || (water !== null && y < water - .05)) reason = '需要连续的陆地';
      else heights.push(y);
    }
    if (Math.max(...heights) - Math.min(...heights) > .7) reason = '坡差太大';
    if(this.hitsParcelFence(x,z,1,1,0))reason='地块栅栏占地';
    if(!this.host.localPlacement&&crossesWater(this.host.ground,this.host.fluid,x,z,2,2,0))reason='需要连续的陆地';
    if(this.hitsTrees(x,z,1,1,0))reason='树干占地';
    if (home.paving.some(t => t.x === x && t.z === z && t.finish === this.tool)) reason = '已经铺设';
    return {x, z, reason};
  }

  private syncTiles() {
    for (const m of this.tiles) m.dispose();
    this.tiles = ensureHome(this.host.life).paving.map(t => {
      const m = groundTile(this.host.ctx, t.finish, t.x, t.z, (x, z) => this.host.ground(x, z) ?? 0);
      this.root.add(m.group); return m;
    });
    this.syncGrassExclusionMask();
  }

  private mountProp(prop: PlacedProp) {
    const def = BUILD_ITEMS[prop.itemId];
    if (!def) return;
    const model = this.createVisual(def, Math.random(), prop);
    model.group.position.set(prop.x, prop.y, prop.z);
    model.group.rotation.y = prop.yaw;
    if(!def.sourceId&&!prop.house){
      const size=propDimensions(def,prop);
      model.group.scale.set(size.width/def.width,prop.scale,size.depth/def.depth);
    }
    model.group.userData.placedId=prop.id;
    this.root.add(model.group);
    let disposeFarmPlot: (() => void) | undefined;
    if (def.farmBed && this.host.farmRegistry) {
      disposeFarmPlot=this.host.farmRegistry.registerBed(def,model.group,{id:'home-plot-'+prop.id,x:prop.x,y:prop.y,z:prop.z,yaw:prop.yaw},prop.scale);
    }
    const boxes=propCollisionParts(prop,this.host.ground,this.host.fluid);
    this.props.set(prop.id, {data: prop, model, boxes, disposeFarmPlot});
  }

  rebuildFromSave() {
    for (const live of this.props.values()) {
      live.disposeFarmPlot?.();
      live.model.dispose();
    }
    this.props.clear();
    const home = ensureHome(this.host.life);
    this.syncTerrain();
    for (const p of home.placed) this.mountProp(p);
    this.voxels.rebuildAll();
    this.syncTiles();
    this.syncCollisionAndHabitats();
  }

  private syncAfterMutation() {
    this.syncCollisionAndHabitats();
    this.host.save();
    this.host.onChange?.();
  }

  syncGrassExclusionMask(preview?:GrassExcludeBox) {
    const home = ensureHome(this.host.life);
    const exclusions: GrassExcludeBox[] = [
      {x:22,z:-23,hx:4.15,hz:4.15,yaw:0},{x:22,z:-17.9,hx:1.23,hz:1.25,yaw:0},
      {x:27,z:-26,hx:2.4,hz:2.5,yaw:0},
    ];
    if(preview)exclusions.unshift(preview);
    const cottage=this.host.nativeFootprints?.find(p=>p.id==='native-personal-cottage');
    if(cottage?.nativeFootprint)exclusions.push({x:cottage.x,z:cottage.z,hx:cottage.nativeFootprint.width/2,hz:cottage.nativeFootprint.depth/2,yaw:0});
    // 1. Highest priority: ALL farm beds (wood/stone/large) so crops never compete with wild meadow grass
    for (const p of home.placed) {
      const def = BUILD_ITEMS[p.itemId];
      if (!def?.farmBed) continue;
      exclusions.push({
        x: p.x,
        z: p.z,
        hx: def.width * p.scale * 0.5 + 0.34,
        hz: def.depth * p.scale * 0.5 + 0.34,
        yaw: p.yaw,
      });
    }
    // 2. Player-placed solid buildings / machines / facilities
    for (const p of home.placed) {
      const def = BUILD_ITEMS[p.itemId];
      if (!def || def.farmBed || !def.solid) continue;
      exclusions.push({
        x: p.x,
        z: p.z,
        hx: propDimensions(def,p).width * 0.5 + 0.22,
        hz: propDimensions(def,p).depth * 0.5 + (p.house?.design.shape===0&&p.house.design.porch?1.65:.22),
        yaw: p.yaw,
      });
    }
    for(const s of home.strokes??[]){
      if(s.type==='yard-platform'){
        const [a,b]=s.p[0],[c,d]=s.p.at(-1)!;
        exclusions.push({x:(Math.floor(a)+Math.floor(c)+1)/2,z:(Math.floor(b)+Math.floor(d)+1)/2,
          hx:Math.abs(Math.floor(a)-Math.floor(c))/2+.55,hz:Math.abs(Math.floor(b)-Math.floor(d))/2+.55,yaw:0});
      }else if(yardItem(s.type))exclusions.push({x:s.p[0][0],z:s.p[0][1],hx:s.w/2+.08,hz:s.w/2+.08,yaw:0});
    }
    // 3. Player-placed paving tiles (stone & dirt paths suppress grass cleanly)
    for (const t of home.paving) {
      if (t.finish === 'border') continue;
      exclusions.push({x: t.x, z: t.z, hx: 1.06, hz: 1.06, yaw: 0});
    }
    // 4. Native architectural footprints (pavilion, teahouses, huts — skip trees/aquatic handled statically)
    if (this.host.nativeFootprints) {
      for (const p of this.host.nativeFootprints) {
        if(p===cottage)continue;
        const def = BUILD_ITEMS[p.itemId];
        if (!def?.solid || def.id.startsWith('nature-') || def.id.startsWith('waterside-')) continue;
        const millPad=p.id.startsWith('native-mill-')?p.nativeFootprint:undefined;
        exclusions.push({
          x: p.x,
          z: p.z,
          hx: (millPad?.width ?? def.width * p.scale) * 0.5 + 0.20,
          hz: (millPad?.depth ?? def.depth * p.scale) * 0.5 + 0.20,
          yaw: p.yaw,
        });
      }
    }
    // 5. Player-placed ornamental trees (keep bark bases free of grass poking through)
    for (const p of home.placed) {
      const def = BUILD_ITEMS[p.itemId];
      if (!def || def.farmBed || def.solid) continue;
      if (!def.tags?.includes('tree') && !/willow|ginkgo|bamboo|wisteria|palm/.test(def.id)) continue;
      const r = Math.max(0.68, Math.min(1.15, def.width * p.scale * 0.24 + 0.24));
      exclusions.push({x: p.x, z: p.z, hx: r, hz: r, yaw: p.yaw});
    }
    for(const tree of allOrchardTrees(this.host.life)){
      const r=TREE_SPECIES[tree.species].trunkRadius+.12;
      exclusions.push({x:tree.x,z:tree.z,hx:r,hz:r});
    }
    updateGrassExclusions(exclusions);
    this.host.ctx.grassField?.syncExclusions(exclusions);
  }

  private syncCollisionAndHabitats() {
    this.living?.load();
    // Note: quayPavilion is already registered in base world boxes by buildQuay() with its exact width scale.
    const boxes: Box[] = [];
    for (const live of this.props.values()) boxes.push(...live.boxes);
    boxes.push(...this.voxels.collisionBoxes,...this.frontier.structuralBoxes());
    this.host.syncCollision(boxes);
    this.syncGrassExclusionMask();
    this.refreshVisitors();
    this.ranch.sync();
  }

  /** Elemental melee slashes or skills accelerate nearby Artisan POIs & heat Hot Springs! */
  handleElementAttack(ev: {origin: Vec; forward?: Vec; range?: number; radius: number; element: number; contact?:boolean},blocked?:(from:Vec,to:Vec)=>boolean) {
    const home = ensureHome(this.host.life);
    const now = Date.now();
    const reach = (ev.range ?? 0) * 0.5;
    const cx = ev.origin[0] + (ev.forward?.[0] ?? 0) * reach;
    const cz = ev.origin[2] + (ev.forward?.[2] ?? 0) * reach;
    let changed = false;
    for (const prop of home.placed) {
      const d = Math.hypot(prop.x - cx, prop.z - cz);
      if (d > ev.radius + reach + 2.2) continue;
      if (ev.contact && (Math.abs(prop.y-ev.origin[1])>2 || blocked?.(ev.origin,[prop.x,prop.y,prop.z]))) continue;
      if (PROP_TO_MACHINE[prop.itemId] && home.machines?.[prop.id]) {
        const res = boostMachineWithElement(this.host.life, prop.id, ev.element, now);
        if (res.ok) {
          changed = true;
          const pct = Math.round(res.progress * 100);
          this.host.onFloatText?.([prop.x, prop.y + 1.6, prop.z], res.goldStar ? `✨ 金标加速 ${pct}%` : `⚡ 加速 ${pct}%`, res.goldStar ? '#ffd166' : '#7ef0c4');
        }
      } else if (prop.itemId === 'poi-hotspring' && (ev.element === 2 || ev.element === 0)) {
        if(this.bathVisit?.(prop,ev.element)===false&&(home.hotSpringUntil??0)>now)continue;
        home.hotSpringUntil = now + 6 * 3600_000;
        grantBuff(this.host.life, 'move_speed', '♨️ 温泉活力 +10%', 10 * 60_000, 'poi-hotspring', now);
        grantBuff(this.host.life, 'artisan_speed', '♨️ 温泉工坊加速', 10 * 60_000, 'poi-hotspring', now);
        changed = true;
      } else if (prop.itemId === 'facility-flowerbed' && ev.element === 1) {
        let boostedHive = 0;
        for (const other of home.placed) {
          if (other.itemId === 'poi-beehive' && home.machines?.[other.id] && Math.hypot(other.x - prop.x, other.z - prop.z) <= 9.5) {
            if (boostMachineWithElement(this.host.life, other.id, 1, now).ok) boostedHive++;
          }
        }
        changed = true;
        this.host.onFloatText?.([prop.x, prop.y + 1.1, prop.z], boostedHive ? `🌸 花瓣随风起舞 · 加速 ${boostedHive} 座蜂箱！` : '🌸 花瓣随清风漫舞！', '#ff9ec4');
      }
    }
    if (changed) {
      recordRoutineAction(this.host.life, 'artisan_work', 1, this.host.dayKey());
      recordRoutineAction(this.host.life, 'farm_element', 1, this.host.dayKey());
      this.host.save();
    }
    return changed;
  }

  /** Called each play frame to drive bounce-pad voxels & ranch pets following the slime. */
  stepPlayer(player: PlayerHandle, time: number, dt: number) {
    const visitor=this.living?.visitorPosition;
    for(const {data,model} of this.props.values())if(data.house){
      model.group.userData.playHouse(this.host.ctx.camera.position,player.position,dt,visitor,this.active ? undefined : this.host.ctx.camera);
      model.group.userData.lightWindows?.(Math.min(1,Math.max(0,(.52-(this.host.ctx.U?.uDaylight?.value??1))*3)));
    }
    this.ranch.update(time, dt, player.position);
    for(const v of this.visitors.values()){
      const group=v.model.group;
      if(group.visible)nearby(v.speciesId,group.position,player.position,this.host.ctx.camera);
    }
    this.living?.update(dt,[...player.position]);
    this.bounceCooldown = Math.max(0, this.bounceCooldown - dt);
    if (this.bounceCooldown <= 0 && player.grounded) {
      const [px, py, pz] = player.position;
      for (const pad of this.voxels.bouncePads) {
        if (px >= pad.x - 0.15 && px <= pad.x + 1.15 && pz >= pad.z - 0.15 && pz <= pad.z + 1.15 && Math.abs(py - (pad.y + 0.58)) < 0.45) {
          this.bounceCooldown = 0.7;
          player.launch([player.velocity[0] * 1.1, 13.8, player.velocity[2] * 1.1]);
          player.mood('Surprised', 0.9);
          this.host.toast('🟢 弹跳起飞！空中连按空格可展开滑翔伞', 1800);
          break;
        }
      }
    }
  }

  private visitorActivity = -1;
  private activeVisitors(){
    return (field.season*2+Number(field.snow))*2+Number(field.hour>=6&&field.hour<19);
  }
  private refreshVisitors() {
    this.visitorActivity=this.activeVisitors();
    const evals = evaluateHabitats(this.host.life);
    const wanted = new Set<string>();
    for (const ev of evals) {
      if (!ev.ready || !ev.anchor || !activeAnimal(ev.species.id)) continue;
      wanted.add(ev.species.id);
      if (!this.visitors.has(ev.species.id)) {
        const model = spawnPackModel(this.T, ev.species.asset, ev.species.size, {visitor:true,
          outline: false, phaseOffset: Math.random(),
        });
        const [ax, az] = ev.anchor;
        const ay = this.host.ground(ax, az) ?? 0;
        model.group.position.set(ax, ay, az);
        this.root.add(model.group);
        this.visitors.set(ev.species.id, {
          speciesId: ev.species.id, evalData: ev, model,
          anchor: [ax, az], pos: [ax, az], target: [ax, az], yaw: Math.random() * Math.PI * 2, wait: 1.5,
          navigation: new AnimalNavigation(),
        });
      }
    }
    for (const [id, v] of this.visitors) {
      if (!wanted.has(id)) {
        v.model.dispose();
        this.visitors.delete(id);
      }
    }
  }

  /** Dynamic interactables for all Living POIs, Artisan Machines, Fish Ponds, Ranch Pets & Encounters. */
  getInteractables(player: PlayerHandle): Interactable[] {
    const out: Interactable[] = this.living?.spots([...player.position])??[];
    const home = ensureHome(this.host.life);
    const now = Date.now();
    const dayKey = this.host.dayKey();
    const mmdd = this.host.mmdd?.() ?? `${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}`;
    const waystones = home.placed.filter(p => p.itemId === 'poi-waystone');

    for (const prop of home.placed) {
      const kind=stationKind(prop.itemId);
      if(kind)out.push({id:'meadow-'+prop.id,position:[prop.x,prop.y,prop.z],radius:Math.max(2.8,3.3*prop.scale),prompt:()=>({title:kind==='poultry'?'照料田园鸡舍':'凝露小厨',sub:'按 F 或点按 · '+(kind==='poultry'?'饲养、孵蛋与收获':'选菜、配料与烹饪')}),act:()=>openStation(this.host.life,'home/'+prop.id,()=>{this.host.save();this.host.onChange?.()})});
      const machineKind = PROP_TO_MACHINE[prop.itemId];
      if (machineKind) {
        const meta = MACHINE_NAMES[machineKind];
        const slot = home.machines?.[prop.id];
        out.push({
          id: `home-machine-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 2.8,
          prompt: () => {
            if (slot) {
              const ready = isMachineReady(this.host.life, slot, now);
              const outItem = ITEMS[slot.outputId];
              if (ready) {
                return {title: `收取 ${outItem?.icon ?? '✨'}${outItem?.name ?? slot.outputId}×${slot.outputCount}${slot.goldStar ? ' ★金标' : ''}`, sub: `${meta.name}已完工！按 F 收取`};
              }
              const pct = Math.round(machineProgress(slot, now) * 100);
              return {title: `${meta.icon}${meta.name}加工中（${pct}%）`, sub: `正在制作${outItem?.name ?? ''} · 按 F 或挥砍元素加速（${meta.elementHint}）`};
            }
            if (machineKind === 'beehive') {
              const honey = ITEMS[detectNearbyHoney(this.host.life, prop)];
              return {title: `🐝 启动蜂箱采蜜（预计：${honey?.icon ?? '🍯'}${honey?.name ?? '野蜜'}）`, sub: '周围 9m 内种植青莲/星露花可酿出高价花蜜！'};
            }
            const craftable = availableArtisanRecipes(this.host.life, machineKind);
            if (!craftable.length) {
              return {title: `${meta.icon}${meta.name}（空闲）`, sub: `背包缺少原料 · ${meta.elementHint}`};
            }
            const pickIdx = (this.host.life.records['machine-pick-' + prop.id] ?? 0) % craftable.length;
            const chosen = craftable[pickIdx];
            const cycleHint = craftable.length > 1 ? ` · 共 ${craftable.length} 种可做（蹲下 C 按 F 切换配方）` : '';
            return {title: `${meta.icon} 投入加工：${chosen.name}`, sub: `消耗 ${ITEMS[chosen.inputId]?.icon ?? ''}${ITEMS[chosen.inputId]?.name ?? ''}×${chosen.inputCount} → ${ITEMS[chosen.outputId]?.icon ?? ''}${ITEMS[chosen.outputId]?.name ?? ''}×${chosen.outputCount}${cycleHint}`};
          },
          act: () => {
            const cur = home.machines?.[prop.id];
            if (cur) {
              if (isMachineReady(this.host.life, cur, now)) {
                const col = collectMachine(this.host.life, prop.id, now);
                if (col.ok) {
                  const def = ITEMS[col.outputId!];
                  addHomeXp(this.host.life, col.goldStar ? 22 : 14);
                  recordRoutineAction(this.host.life, 'artisan_work', 1, dayKey);
                  this.host.save();
                  player.mood('Happy', 1.2);
                  this.host.toast(`🎉 收获 ${def?.icon ?? ''}${def?.name ?? col.outputId}×${col.count}${col.goldStar ? `（★金标赏金 +${col.bonusCoins}🐚）` : ''}`, 3400);
                  this.host.onChange?.();
                }
                return;
              }
              const boost = boostMachineWithElement(this.host.life, prop.id, player.element, now);
              if (boost.ok) {
                recordRoutineAction(this.host.life, 'artisan_work', 1, dayKey);
                recordRoutineAction(this.host.life, 'farm_element', 1, dayKey);
                this.host.save();
                player.mood('Happy', 0.8);
                this.host.toast(`${boost.goldStar ? '✨ 完美元素共鸣！已升级金标品质 · ' : '⚡ 元素加速成功 · '}进度 ${Math.round(boost.progress * 100)}%`, 2600);
              } else {
                this.host.toast('本批元素加速已达上限，静候片刻即可收获！', 2200);
              }
              return;
            }
            if (machineKind === 'beehive') {
              const res = startBeehiveCycle(this.host.life, prop, now);
              if (res.ok) {
                this.host.save();
                this.host.toast(`🐝 小蜜蜂出动啦！正在采撷${ITEMS[res.honeyId]?.name ?? '花蜜'}`, 2600);
              }
              return;
            }
            const craftable = availableArtisanRecipes(this.host.life, machineKind);
            if (!craftable.length) {
              this.host.toast(`${meta.name}需要对应作物、渔获或牧场原料（可在 B 键「工坊集市」查看配方）`, 3200);
              return;
            }
            const pickKey = 'machine-pick-' + prop.id;
            const curIdx = (this.host.life.records[pickKey] ?? 0) % craftable.length;
            if (craftable.length > 1 && player.spread > 0.35) {
              const nextIdx = (curIdx + 1) % craftable.length;
              this.host.life.records[pickKey] = nextIdx;
              const nextR = craftable[nextIdx];
              this.host.save();
              this.host.toast(`${meta.icon} 已切换加工配方为「${nextR.name}」（松开 C 按 F 开始加工）`, 2600);
              return;
            }
            const chosen = craftable[curIdx];
            const res = startMachine(this.host.life, prop.id, chosen.id, now);
            if (res.ok) {
              recordRoutineAction(this.host.life, 'artisan_work', 1, dayKey);
              this.host.save();
              this.host.toast(`${meta.icon} 已开始「${chosen.name}」，再按 F 或挥砍元素可主动提速！`, 3000);
              this.host.onChange?.();
            }
          },
        });
      } else if (prop.itemId === 'poi-hotspring') {
        const warm = (home.hotSpringUntil ?? 0) > now;
        if(warm&&this.quietSpring===prop.id)continue;
        out.push({
          id: `home-hotspring-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 3.0,
          prompt: () => warm
            ? {title: '♨️ 泡露天温泉（暖意融融）', sub: '放松身心，水豚会自动来泡澡并产出双倍温泉暖露！'}
            : {title: '♨️ 露天温泉池（微凉）', sub: houseTx(houseL('切火或水属性按 F 注入热泉水','Switch to Fire or Water and press F to fill the spring'))},
          act: () => {
            if (!warm && player.element !== 2 && player.element !== 0) {
              this.host.toast(houseTx(houseL('切火或水属性按 F 注入热泉水','Switch to Fire or Water and press F to fill the spring')), 1800);
              return;
            }
            this.bathVisit?.(prop,player.element);
            home.hotSpringUntil = now + 6 * 3600_000;
            grantBuff(this.host.life, 'move_speed', '♨️ 温泉活力 +10%', 10 * 60_000, 'poi-hotspring', now);
            grantBuff(this.host.life, 'artisan_speed', '♨️ 温泉工坊加速', 10 * 60_000, 'poi-hotspring', now);
            this.host.save();
            player.mood('Happy', 1.6);
            this.host.toast('♨️ 泡温泉获 10 分钟「温泉活力」（移速与工坊加速）！水豚也会来享暖～', 3400);
          },
        });
      } else if (prop.itemId === 'facility-flowerbed') {
        out.push({
          id: `home-flowerbed-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 2.3,
          prompt: () => player.element === 1
            ? {title: houseTx(houseL('🌸 吹拂花圃起风', '🌸 Breeze Over Flowerbed')), sub: houseTx(houseL('按 F 扬起花瓣雨，加速 9.5m 内蜂箱产蜜', 'Press F for petal shower & +beehive speed'))}
            : {title: houseTx(houseL('🌸 霓裳花圃', '🌸 Ribbon Flowerbed')), sub: houseTx(houseL('切风属性(2)吹拂花瓣并加速周边蜂箱', 'Switch to Wind (2) to scatter petals & boost hives'))},
          act: () => {
            if (player.element !== 1) {
              this.host.toast(houseTx(houseL('切风属性(2)即可吹起满园花瓣雨！', 'Switch to Wind (2) to scatter petals!')), 2400);
              return;
            }
            let boostedHive = 0;
            for (const other of home.placed) {
              if (other.itemId === 'poi-beehive' && home.machines?.[other.id] && Math.hypot(other.x - prop.x, other.z - prop.z) <= 9.5) {
                if (boostMachineWithElement(this.host.life, other.id, 1, now).ok) boostedHive++;
              }
            }
            grantBuff(this.host.life, 'glide_lift', '🌸 花风轻盈', 5 * 60_000, 'facility-flowerbed', now);
            this.host.save();
            player.mood('Happy', 1.3);
            this.host.onFloatText?.([prop.x, prop.y + 1.1, prop.z], boostedHive ? `🌸 花风催蜜 ×${boostedHive}` : '🌸 花瓣漫舞', '#ff9ec4');
            this.host.toast(boostedHive ? `🌸 花风拂过！加速 ${boostedHive} 座蜂箱并获「花风轻盈」滑翔祝福！` : '🌸 花瓣随风漫舞，获 5 分钟「花风轻盈」滑翔祝福！', 3000);
          },
        });
      } else if (prop.itemId === 'poi-observatory') {
        const blessing = getDailyHistoryBlessing(mmdd);
        const claimed = home.lastStargazeDay === dayKey;
        out.push({
          id: `home-observatory-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 2.8,
          prompt: () => ({
            title: claimed ? '🔭 观星授时台 · 查看今日生态预报' : '🔭 观星授时台 · 每日观星领馈赠',
            sub: `${blessing.icon} ${blessing.title} · 按 F 查看今日稀兽出没方位`,
          }),
          act: () => {
            const spots = this.ranch.availableEncounters();
            const list = this.host.localPlacement ? houseTx(houseL('当地有自己的野生动物，回凝露港可结识牧场稀兽。','Local wildlife lives here. Visit Ninglu Harbor to meet wild ranch animals.')) : spots.map(s => `${RANCH_SPECIES_MAP[s.speciesId]?.icon ?? ''}${RANCH_SPECIES_MAP[s.speciesId]?.name ?? ''}(${s.zone})`).join('、');
            if (!claimed) {
              home.lastStargazeDay = dayKey;
              addItem(this.host.life, 'seed-starlight', 1);
              addHomeXp(this.host.life, 18);
              recordRoutineAction(this.host.life, 'stargaze_or_museum', 1, dayKey);
              this.host.save();
              this.host.toast(`🔭 观星获赠 🌟星露荧光花种子 ×1！今日野外稀兽：${list || houseTx(houseL('当前暂无出没','No sightings right now'))}`, 4800);
            } else {
              this.host.toast(`🔭 ${blessing.title} · 今日尚未结识的野外稀兽：${list || houseTx(houseL('当前暂无出没','No sightings right now'))}`, 4400);
            }
            player.mood('Happy', 1.2);
          },
        });
      } else if (prop.itemId === 'poi-glider-tower') {
        out.push({
          id: `home-glider-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 2.8,
          prompt: () => (player.element === 1 || player.element === 2)
            ? {title: houseTx(houseL('🎈 元素热气流升空！', '🎈 Elemental Thermal Launch!')), sub: houseTx(houseL('火/风属性点燃强热气流直冲 32m 高空！', 'Fire/Wind ignites a 32m golden thermal!'))}
            : {title: houseTx(houseL('🎈 乘风热气球升空', '🎈 Glider Balloon Launch')), sub: houseTx(houseL('按 F 升空（切火/风属性可点燃强热气流飞得更高）', 'Press F to launch (Fire/Wind boosts higher)'))},
          act: () => {
            const boosted = player.element === 1 || player.element === 2;
            player.launch([0, boosted ? 24.5 : 19.5, 0]);
            if (boosted) grantBuff(this.host.life, 'glide_lift', '🎈 热风滑翔', 4 * 60_000, 'poi-glider-tower', now);
            player.mood('Surprised', 1.2);
            this.host.toast(boosted ? '🔥🎈 火/风点燃金色强热气流！直冲云霄，展开滑翔伞翱翔凝露岛！' : '🎈 热气球升空！在空中按空格展开滑翔伞（切火/风属性可飞得更高）！', 3000);
          },
        });
      } else if (prop.itemId === 'poi-waystone') {
        out.push({
          id: `home-waystone-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 2.4,
          prompt: () => waystones.length >= 2
            ? {title: '🎐 传送风铃柱（水泡快传）', sub: `已连通 ${waystones.length} 座风铃节点 · 按 F 传送至下一站`}
            : {title: '🎐 传送风铃柱', sub: '在远处扩建领土再放一座风铃柱即可双向传送！'},
          act: () => {
            if (waystones.length < 2) {
              this.host.toast('再摆放一座「传送风铃柱」即可跨区域快速水泡传送！', 2800);
              return;
            }
            const idx = waystones.findIndex(w => w.id === prop.id);
            const next = waystones[(idx + 1) % waystones.length];
            this.host.teleport?.([next.x + 1.6, next.y + 0.5, next.z + 1.6]);
            player.mood('Happy', 1.0);
            this.host.toast('🎐 清风传铃！已抵达下一座风铃节点', 2200);
          },
        });
      } else if (prop.itemId === 'poi-museum-altar') {
        out.push({
          id: `home-museum-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 2.8,
          prompt: () => ({title: '🏛️ 凝露港 · 时光博物苑', sub: '按 F 打开六大展厅捐献界面，修复永久家园奇迹！'}),
          act: () => this.host.openMuseum?.(),
        });
      } else if (prop.itemId === 'poi-fishpond') {
        const pond = home.fishing?.ponds[prop.id];
        out.push({
          id: `home-pond-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 3.0,
          prompt: () => {
            if (!pond) {
              const anyFish = Object.keys(this.host.life.bag).find(id => ITEMS[id]?.kind === 'fish' && (this.host.life.bag[id] ?? 0) > 0);
              return anyFish
                ? {title: `🐟 投放 ${ITEMS[anyFish].icon}${ITEMS[anyFish].name} 入池养殖`, sub: '活鱼会自动繁育并每日产出高价鲜鱼籽！'}
                : {title: '🐟 生态养殖鱼塘（空池）', sub: '先去水边钓一条活鱼，再回来按 F 投放养殖'};
            }
            stepFishPond(pond, now);
            const fishDef = ITEMS[pond.fishId];
            if (pond.lastCollectDay !== dayKey) {
              return {title: `🟠 收获鱼塘产出（${fishDef?.name ?? ''} ${pond.count}/${pond.capacity} 条）`, sub: '按 F 收取今日鲜鱼籽（稀有鱼额外产河珠/遗物！）'};
            }
            if (pond.wishItem && (this.host.life.bag[pond.wishItem] ?? 0) >= (pond.wishCount ?? 1)) {
              return {title: `✨ 满足鱼群心愿扩容（${ITEMS[pond.wishItem]?.name}×${pond.wishCount}）`, sub: `当前 ${pond.count}/${pond.capacity} 条 · 按 F 扩容鱼塘！`};
            }
            return {title: `🐟 ${fishDef?.name ?? ''}鱼塘（${pond.count}/${pond.capacity} 条）`, sub: pond.wishItem ? `鱼群心愿：${ITEMS[pond.wishItem]?.name ?? ''}×${pond.wishCount}（集齐可扩容）` : '已满级繁育中，明日继续收获鱼籽'};
          },
          act: () => {
            const pState = home.fishing?.ponds[prop.id];
            if (!pState) {
              const fishId = Object.keys(this.host.life.bag).find(id => ITEMS[id]?.kind === 'fish' && (this.host.life.bag[id] ?? 0) > 0);
              if (!fishId) { this.host.toast('背包里还没有活鱼，先去水巷或镜湖钓一条吧！', 2600); return; }
              const res = stockFishPond(this.host.life, prop.id, fishId, now);
              if (res.ok) {
                this.host.save();
                this.host.toast(`🐟 已将「${ITEMS[fishId].name}」放养进鱼塘！它会随时间自动繁育`, 3000);
                this.host.onChange?.();
              }
              return;
            }
            if (pState.lastCollectDay !== dayKey) {
              const col = collectFishPond(this.host.life, prop.id, dayKey, now);
              if (col.ok) {
                const txt = col.rewards.map(r => `${ITEMS[r.id]?.icon ?? ''}${ITEMS[r.id]?.name ?? r.id}×${r.count}`).join(' + ');
                this.host.save();
                player.mood('Happy', 1.2);
                this.host.toast(`🐟 鱼塘大丰收：${txt}！`, 3200);
                this.host.onChange?.();
                return;
              }
            }
            if (pState.wishItem && (this.host.life.bag[pState.wishItem] ?? 0) >= (pState.wishCount ?? 1)) {
              const exp = fulfillPondWish(this.host.life, prop.id);
              if (exp.ok) {
                this.host.save();
                player.mood('Happy', 1.3);
                this.host.toast(`🎉 鱼群很开心！鱼塘已扩容至 ${exp.newCapacity} 条！`, 3200);
                this.host.onChange?.();
                return;
              }
            }
            this.host.toast(pState.wishItem ? `鱼群想要 ${ITEMS[pState.wishItem]?.name}×${pState.wishCount} 来扩大水域` : '鱼儿正悠闲游动，明天再来收获鱼籽吧！', 2800);
          },
        });
      } else if (prop.itemId === 'build-lighthouse') {
        const claimed = home.driftBottles?.day === dayKey ? home.driftBottles.claimed : 0;
        const maxB = maxDailyDriftBottles(this.host.life);
        out.push({
          id: `home-lighthouse-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 3.2,
          prompt: () => claimed < maxB
            ? {title: `🍾 拾取潮汐历史漂流瓶（${claimed}/${maxB}）`, sub: '海潮冲来一枚岁月漂流瓶，内藏史事微笺与珍稀宝物！'}
            : {title: '🗼 海岬灯塔（今日漂流瓶已拾取）', sub: '明天潮汐涨落时再来灯塔下看看吧'},
          act: () => {
            const res = claimDriftBottle(this.host.life, dayKey, mmdd);
            if (!res.ok) { this.host.toast('今天的潮汐漂流瓶已经全部捡完啦，明天再来！', 2400); return; }
            const rItem = ITEMS[res.rewardId!];
            recordRoutineAction(this.host.life, 'drift_bottle', 1, dayKey);
            this.host.save();
            player.mood('Happy', 1.4);
            this.host.toast(`🍾 获得 ${rItem?.icon ?? '🎁'}${rItem?.name ?? ''}！${res.note}`, 5200);
            this.host.onChange?.();
          },
        });
      } else if (prop.itemId === 'facility-sprinkler') {
        const active = home.sprinklerChargedUntil > now;
        const hrs = Math.max(0, Math.ceil((home.sprinklerChargedUntil - now) / 3600_000));
        out.push({
          id: `home-sprinkler-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 2.6,
          prompt: () => player.element === 3
            ? {title: '雷属性充能洒水泉', sub: active ? `已充能（剩余约 ${hrs} 小时），再次充能刷新` : '充能后自动为梯田全部作物保水 12 小时'}
            : {title: active ? `元素洒水泉运转中（余 ${hrs}h）` : '元素洒水泉（未充能）', sub: '切雷属性（4）按 F 即可充能自动浇水'},
          act: () => {
            if (player.element !== 3) {
              this.host.toast('切到雷属性（按 4）就能给洒水泉充能！');
              return;
            }
            const watered = chargeHomeSprinkler(this.host.life, Date.now());
            const ev = recordRoutineAction(this.host.life, 'farm_element', 1, dayKey);
            this.host.save();
            player.mood('Happy', 1.0);
            this.host.toast(`⚡ 洒水泉已满电！${watered > 0 ? `已自动浇透 ${watered} 块作物，` : ''}12 小时自动保水${ev.completedTasks.length ? ' · 今日手账完成！' : ''}`, 3600);
          },
        });
      } else if (prop.itemId === 'facility-pedestal') {
        out.push({
          id: `home-pedestal-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 2.4,
          prompt: () => {
            const current = home.souvenirSlots[prop.id];
            const owned = this.host.souvenirs();
            if (!owned.length) return {title: '史书纪念展台', sub: '通关任意历史关卡获得纪念品后，可在这里展出'};
            return {
              title: current ? `正在展出：${souvenirNameById(current)}` : '摆放历史纪念品',
              sub: `已收集 ${owned.length} 件纪念品 · 按 F 轮换展品`,
            };
          },
          act: () => {
            const owned = this.host.souvenirs();
            if (!owned.length) {
              this.host.toast('先去凝露港时光门通关任意历史关卡，拿回你的第一件纪念品吧！', 3200);
              return;
            }
            const cur = home.souvenirSlots[prop.id];
            const idx = cur ? (owned.indexOf(cur) + 1) % owned.length : 0;
            const next = owned[idx];
            home.souvenirSlots[prop.id] = next;
            this.host.save();
            player.mood('Happy', 0.9);
            this.host.toast(`✦ 展台已换上：${souvenirNameById(next)}`, 2800);
          },
        });
      }
    }

    for (const v of this.visitors.values()) {
      if(!activeAnimal(v.speciesId))continue;
      if(!v.model.group.visible)continue;
      const sp = v.evalData.species;
      const fav = ITEMS[sp.favoriteCrop];
      const hasFav = (this.host.life.bag[sp.favoriteCrop] ?? 0) > 0;
      const y = this.host.ground(v.pos[0], v.pos[1]) ?? 0;
      out.push({
        id: `visitor-${sp.id}`,
        position: [v.pos[0], y, v.pos[1]],
        radius: 2.5,
        prompt: () => hasFav
          ? {title: `投喂${sp.icon}${sp.name}（${fav?.name ?? '零食'}）`, sub: '它会很开心，并回赠稀有种子与家园经验！'}
          : {title: `观察来客：${sp.icon}${sp.name}`, sub: `最爱吃${fav?.name ?? '自种作物'} · 按 F 记入栖地手账`},
        act: () => {
          let fed = false;
          if (hasFav) {
            this.host.life.bag[sp.favoriteCrop]--;
            if (this.host.life.bag[sp.favoriteCrop] <= 0) delete this.host.life.bag[sp.favoriteCrop];
            fed = true;
          }
          reportLesson(this.host.life,'visitor');
          const res = recordVisitorInteraction(this.host.life, sp.id, dayKey, fed);
          const xp = addHomeXp(this.host.life, fed ? 18 : 10);
          const ev = recordRoutineAction(this.host.life, 'wildlife_meet', 1, dayKey);
          if (res.giftedSeed) addItem(this.host.life, res.giftedSeed, 1);
          this.host.save();
          player.mood('Happy', 1.1);
          const giftName = res.giftedSeed ? ITEMS[res.giftedSeed]?.name : null;
          const parts = [
            fed ? `${sp.icon}${sp.name}开心地吃掉了${fav?.name}！` : `已记录栖地来客 ${sp.icon}${sp.name}`,
          ];
          if (giftName) parts.push(`回赠 ${giftName} 🌱`);
          if (xp.leveledUp || ev.xpResult.leveledUp) parts.push(`家园升至 Lv.${Math.max(xp.newLevel, ev.xpResult.newLevel)}！`);
          this.host.toast(parts.join(' · '), 3600);
          this.host.onChange?.();
        },
      });
    }

    // Add wild encounters & adopted ranch pets
    out.push(...this.ranch.getInteractables(player));

    return out;
  }

  update(time: number, dt: number) {
    if(this.visitorActivity!==this.activeVisitors())this.refreshVisitors();
    updatePackAnimations(dt,this.host.ctx.camera);
    this.effects.update(dt);

    for (const live of this.props.values()) {
      const p=live.data;
      if(p.house && this.active)live.model.group.userData.showHouse?.(this.host.ctx.camera.position,undefined,undefined,undefined,!!this.workshop?.dragging);
      if(BUILD_ITEMS[p.itemId]?.sourceId){
        updateStudioVisual(live.model,p,time,dt,this.host.ctx.camera.position,this.host.ground,this.host.fluid);
        continue;
      }
      const crystal = p.itemId.startsWith('poi-')?live.model.group.getObjectByName('spin-crystal'):null;
      if (crystal) {
        const running = !!ensureHome(this.host.life).machines?.[live.data.id];
        crystal.rotation.y = time * (running ? 3.8 : 1.4);
      }
    }

    const camera=this.host.ctx.camera.position;
    for (const v of this.visitors.values()) {
      if(!activeAnimal(v.speciesId))continue;
      const group=v.model.group;
      if(Math.hypot(camera.x-v.pos[0],camera.z-v.pos[1])>68)continue;
      this.animalSpace.refresh(time,[camera.x,camera.y,camera.z]);
      const body=groundAnimalBody(v.evalData.species.size);
      const height=(x:number,z:number)=>{
        const ground=this.host.animalGround(x,z);
        return ground===null?null:Math.max(ground,this.host.fluid(x,z)??ground);
      };
      const [x,z]=v.pos,y=height(x,z);
      let from:Vec|undefined=y===null?undefined:[x,y,z];
      if(!from||this.animalSpace.blocked(from,from,body)){
        from=this.animalSpace.placement(x,z,body,height);
        v.navigation.reset();
        if(from)v.target=[from[0],from[2]];
      }
      group.visible=!!from;
      if(!from)continue;
      const start=from;
      let next=v.navigation.advance(start,v.target,.72,dt,.14,(px,pz)=>this.animalSpace.probe(start,px,pz,body,height));
      const oldYaw=v.yaw;
      if(next){
        const turn=facingStep(start,next,v.yaw,dt);
        v.yaw=turn.yaw;
        if(!turn.aligned)next=undefined;
        v.wait=2.5;
      }else if((v.wait-=dt)<=0){
        v.wait=2.4+Math.random()*3.2;
        const angle=Math.random()*Math.PI*2,r=.8+Math.random()*2.6;
        v.target=[v.anchor[0]+Math.cos(angle)*r,v.anchor[1]+Math.sin(angle)*r];
        v.navigation.reset();
      }
      const end=next??start;
      v.pos=[end[0],end[2]];
      group.position.set(...end);
      if(next&&this.host.snow?.depth(end[0],end[2],this.host.ground(end[0],end[2])??end[1]))
        this.host.snow.footstep(group,end[0],end[2],v.evalData.species.size);
      group.rotation.y=v.yaw;
      const pace=(next?Math.hypot(end[0]-start[0],end[2]-start[2])/v.evalData.species.size:.16*Math.abs(v.yaw-oldYaw))/Math.max(.001,dt);
      v.model.setPose?.(travelPose(pace,false),pace);
    }

    if (!this.active || this.heldInput) return;

    const mx = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const mz = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    if (mx || mz) {
      const home = ensureHome(this.host.life);
      const b = this.host.localPlacement?{min:[-4100,0,-4100],max:[4100,0,4100]}:computeExpandedBounds(home.expansions);
      const len = Math.hypot(mx, mz) || 1;
      const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw);
      const rx = Math.cos(this.camYaw), rz = -Math.sin(this.camYaw);
      const panSpeed = this.camDist * 0.9 * dt;
      this.camFocus[0] = Math.max(b.min[0] - 55, Math.min(b.max[0] + 55, this.camFocus[0] + ((rx * mx + fx * mz) / len) * panSpeed));
      this.camFocus[2] = Math.max(b.min[2] - 20, Math.min(b.max[2] + 55, this.camFocus[2] + ((rz * mx + fz * mz) / len) * panSpeed));
      this.camFocus[1] = this.host.ground(this.camFocus[0], this.camFocus[2]) ?? 0.6;
      if (this.expandMode && Math.hypot(this.camFocus[0] - this.lastFrontierFocus[0], this.camFocus[2] - this.lastFrontierFocus[1]) > 18) {
        this.lastFrontierFocus = [this.camFocus[0], this.camFocus[2]];
        this.frontier.refreshFrontierAround(home.expansions, this.selectedTheme, this.lastFrontierFocus);
        this.host.onChange?.();
      }
    }

    const cam = this.host.ctx.camera;
    const cx = this.camFocus[0] + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const cy = this.camFocus[1] + Math.sin(this.camPitch) * this.camDist;
    const cz = this.camFocus[2] + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    cam.position.set(cx, cy, cz);
    cam.lookAt(this.camFocus[0], this.camFocus[1] + 0.5, this.camFocus[2]);
    cam.updateMatrixWorld();

    if(this.kit){this.ghostGroup.visible=false;this.updatePointerWorld();return}
    this.workshop?.updateCamera();
    if(this.workshop||this.expandMode){this.ghostGroup.visible=false;this.voxels.setPreview(false);return;}
    this.updatePointerWorld();

    if(this.brush || this.selectedProp || this.selectedStrokeId){
      this.ghostGroup.visible=false;
      this.ghostReason=this.draftProp?this.editProblem(this.draftProp):'';
      this.ghostValid=!!this.draftProp&&!this.ghostReason;
      this.handleMat.color.setHex(this.ghostReason?0xcb5944:0xf7b645);
      if(this.brush && !this.points.length && this.pointerHit)this.brushCursor();
      return;
    }
    // Voxel mode preview
    if (this.voxelMode) {
      this.ghostGroup.visible = false;
      this.raycaster.setFromCamera(this.pointerNDC, cam);
      const pick = this.voxels.pickTarget(this.raycaster, this.pointerHit ? this.ghostPos : null, this.demolishMode);
      if (pick) {
        if (this.demolishMode) {
          this.voxels.setPreview(!!pick.hitCell, pick.hitCell ?? pick.placeCell, true, true);
          this.ghostValid = !!pick.hitCell;
          this.ghostReason = pick.hitCell ? '' : '请指向要拆除的积木';
        } else if (this.voxelBlueprintId) {
          const bp=[...BUILTIN_VOXEL_BLUEPRINTS,...(this.host.life.home!.voxelBlueprints??[])].find(b=>b.id===this.voxelBlueprintId);
          const check=bp&&this.voxels.stampBlueprint(bp,...pick.placeCell,this.voxelRot,true);
          this.ghostValid=!!check?.ok;
          this.ghostReason=check?.reason??'';
          this.voxels.setPreview(true,pick.placeCell,this.ghostValid,false);
        } else {
          const check = this.voxels.canPlaceAt(pick.placeCell[0], pick.placeCell[1], pick.placeCell[2], this.selectedVoxelId);
          this.voxels.setPreview(true, pick.placeCell, check.ok, false);
          this.ghostValid = check.ok;
          this.ghostReason = check.reason ?? '';
        }
      } else {
        this.voxels.setPreview(false);
        this.ghostValid = false;
        this.ghostReason = '';
      }
      return;
    }

    this.voxels.setPreview(false);
    const show = !this.demolishMode && !this.expandMode && this.pointerHit;
    this.ghostGroup.visible = show;
    this.ghostReason = '';
    if (this.surfacePreview) this.surfacePreview.group.visible = show;
    for (const m of this.groupPreview) m.group.visible = show;
    if (!show) return;
    let [x, y, z] = this.ghostPos;
    const painting = this.tool !== 'place' && this.tool !== 'move';
    const selecting = this.tool === 'move';
    if (this.ghostMesh) this.ghostMesh.group.visible = !this.presetId && !painting && !selecting;
    let radius = 1;
    if (painting) {
      const cell = this.cell(); x = cell.x; z = cell.z; y = this.host.ground(x, z) ?? 0;
      this.ghostReason = cell.reason;
      const key = [this.tool, x, z, cell.reason].join('/');
      if (this.surfaceKey !== key) {
        this.surfacePreview?.dispose(); this.surfacePreview = null; this.surfaceKey = key;
        if (!cell.reason) {
          this.surfacePreview = groundTile(this.host.ctx, this.tool as GroundFinish, x, z, (xx, zz) => this.host.ground(xx, zz) ?? 0);
          this.root.add(this.surfacePreview.group);
        }
      }
    } else if (selecting) { this.ghostReason = '点选要移动的物件'; }
    else {
      const plan = this.propPlan();
      this.ghostReason = plan.reason;
      if (this.presetId) {
        plan.items.forEach((p, i) => { const g = this.groupPreview[i].group; g.visible=!plan.reason; g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; g.scale.setScalar(p.scale); });
      } else {
        const p = plan.items[0]; y = p.y;
        if(this.ghostMesh)this.ghostMesh.group.visible=!plan.reason;
        const size=propDimensions(BUILD_ITEMS[p.itemId],p);
        radius = Math.max(size.width,size.depth) * .55 / this.currentScale;
      }
    }
    this.ghostValid = !this.ghostReason;
    const blocked=!this.ghostValid&&!selecting;
    if(blocked)y=Math.max(y,this.host.fluid(x,z)??-Infinity);
    this.ghostRing.material.depthTest=!blocked;
    this.ghostGroup.position.set(x, y, z); this.ghostGroup.rotation.y = this.previewYaw;
    this.ghostGroup.scale.setScalar(painting ? 1 : this.currentScale);
    this.ghostRing.scale.set(radius, 1, radius);
    this.ghostRing.material.color.setHex(this.ghostValid || selecting ? 0x39806d : 0xcb5944);
  }

  dispose() {
    this.closeKit();this.effects.dispose();
    this.pointer?.dispose();this.handleGeo.dispose();this.handleMat.dispose();this.trace.geometry.dispose();this.trace.material.dispose();
    for (const {target, type, fn} of this.listeners) target.removeEventListener(type, fn);
    for (const live of this.props.values()) {
      live.disposeFarmPlot?.();
      live.model.dispose();
    }
    for (const v of this.visitors.values()) v.model.dispose();
    this.voxels.dispose();
    this.living?.dispose();
    this.ranch.dispose();
    this.frontier.dispose();
    this.ghostMesh?.dispose();
    this.root.removeFromParent();
  }
}
