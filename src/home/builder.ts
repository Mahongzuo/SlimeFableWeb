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
import {Workshop} from './houses/workshop';
import {houseVisual} from './houses/visual';
import {houseId,type HouseInstance} from './houses/design';
import {L as houseL,tx as houseTx} from '../i18n/locale';
import {editModel} from './studio/model-catalog';
import {createStudioVisual,updateStudioVisual,studioItemId,studioCapabilities,studioDimensionLimits,propDimensions} from './studio/models';
import {makeStroke,moveFencePoint,studioStrokeAt,STUDIO_BRUSHES,type StudioStroke,type BrushPoint} from './studio/terrain';
import {BuildHistory} from './build-history';
import {groundTile} from './jiangnan';
import {AnimalNavigation,GroundAnimalSpace,facingStep,groundAnimalBody} from './animal-navigation';
import {updateGrassExclusions, type GrassExcludeBox} from './foliage/grass-ism';
import {nativeLane, quayPavilion} from './layout';
import {allOrchardTrees,TREE_SPECIES} from '../life/orchard';
import {isInsideHomeTerritory} from '../world/expansion';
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
import {addHomeXp, grantStarterHomeFunds, isBuildItemUnlocked, isPresetUnlocked} from '../life/unlocks';
import {recordRoutineAction} from '../life/daily-routine';
import {captureAutoBackup, deleteLayoutSnapshot, restoreLayoutSnapshot, saveLayoutSnapshot} from '../life/home-snapshots';
import {evaluateHabitats, recordVisitorInteraction, type HabitatEvaluation} from '../life/habitat';
import {chargeHomeSprinkler} from '../life/cultivation';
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
import {type EncounterEnv, generateDailyEncounters, RANCH_SPECIES_MAP} from '../life/ranch';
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
  env?: () => EncounterEnv;
  ground: (x: number, z: number) => number | null;
  fluid: (x: number, z: number) => number | null;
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
  readonly ranch: RanchRuntime;
  private readonly animalSpace: GroundAnimalSpace;

  private lastFrontierFocus: [number, number] = [-30, 142];
  private readonly scales = [0.85, 1.0, 1.2];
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
    this.root = new this.T.Group();
    this.root.name = 'home-builder-root';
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
      souvenirs: host.souvenirs,
    });

    this.animalSpace = new GroundAnimalSpace(host.animalObstacles);
    this.ranch = new RanchRuntime({
      ctx: host.ctx,
      life: host.life,
      dayKey: host.dayKey,
      env: () => host.env?.() ?? {season: 0, weather: 'clear', hour: new Date().getHours(), historyDay: true},
      ground: host.animalGround,
      snow: host.snow,
      fluid: host.fluid,
      animalSpace: this.animalSpace,
      voxelPens: () => this.voxels.fencedPastures,
      save: host.save,
      toast: host.toast,
      onChange: host.onChange,
    });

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
  suspendInput(suspend:boolean){this.heldInput=suspend;this.keys.clear();this.pointer?.reset();}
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
      if(stroke.type==='fence')stroke.p.forEach(([x,z],i)=>add('knot'+i,x,(this.host.ground(x,z)??0)+.65,z));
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
    this.workshop=new Workshop({
      life:this.host.life,scene:this.root,camera:this.host.ctx.camera,save:()=>this.host.save(),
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
        this.mountProp(candidate);this.selectedProp=candidate.id;this.finishEdit(before);return '';
      }
    });
  }
  private beginGesture(){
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
    if(this.workshop){if(this.pointerHit)this.workshop.drag(new this.T.Vector3(...this.ghostPos),dy);return}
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
      draft.x=p.x+x-this.actionStart[0];draft.z=p.z+z-this.actionStart[2];draft.y=this.propHeight(draft);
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
    this.shapePreview?.dispose();this.shapePreview=null;this.redrawAt=0;
    if(this.draftProp){
      const live=this.props.get(this.draftProp.id);
      if(live){this.draftScale(live.data,live.data);live.model.group.visible=true;}
    }
    this.points=[];this.picked=undefined;this.handle='';this.draftProp=null;
    this.trace.visible=false;this.drawHandles();
  }
  private endGesture(e:PointerEvent,moved:boolean){
    if(this.workshop){if(this.pointerHit)this.workshop.end(new this.T.Vector3(...this.ghostPos),moved);else this.workshop.cancel();return}
    const [x,,z]=this.ghostPos;
    if(this.brush){
      if(!this.points.length)return;
      if(this.pointerHit)this.points.push([x,z]);
      const home=this.host.life.home!;
      const stroke=this.pointerHit&&makeStroke(this.brush,this.points,{width:this.brushWidth,strength:this.strength,level:this.level,bed:this.bed},home.expansions,this.host.ground);
      this.cancelGesture();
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
  private writeStroke(stroke:StudioStroke|null,removeId=''){
    const before=this.history.begin(this.host.life),home=this.host.life.home!;
    const strokes=home.strokes??(home.strokes=[]),id=stroke?.id??removeId;
    const index=strokes.findIndex(s=>s.id===id);
    if(stroke && index<0)strokes.push(stroke);
    else if(index>=0)strokes.splice(index,1,...(stroke?[stroke]:[]));
    else return;
    this.syncTerrain();
    const changed=stroke??before.strokes?.find(s=>s.id===removeId);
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
    this.drawHandles();this.finishEdit(before);
  }
  private commitProp(draft:PlacedProp){
    const home=this.host.life.home!;
    const reason=this.placementProblem(draft,[...(this.host.nativeFootprints??[]),...home.placed.filter(p=>p.id!==draft.id)]);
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
    if(['house','remodel','copyHouse'].includes(action)){this.openWorkshop(action);return}
    const home=ensureHome(this.host.life),live=this.props.get(this.selectedProp),stroke=this.selectedStroke;
    if(action==='creative'){home.creative=value===undefined?!home.creative:!!value;this.host.save();}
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
      this.writeStroke({...next,id:stroke.id,level:water,target:stroke.target,p:stroke.p,knots:stroke.knots});return;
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
    if (!this.host.localPlacement&&grantStarterHomeFunds(this.host.life)) {
      this.host.save();
      this.host.toast('欢迎开启家园建造！已发放 40 🐚 开垦启动金', 3800);
    }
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
    const home = ensureHome(this.host.life);
    home.sandboxFreeExpand = !home.sandboxFreeExpand;
    this.host.save();
    this.host.toast(
      home.sandboxFreeExpand
        ? '🏖️ 已开启创意沙盒扩建：无限领土 0 贝壳自由开垦'
        : '🐚 已切回常规养成模式（攒贝壳开垦领土与采买 POI）',
      3000,
    );
    this.host.onChange?.();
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
    if(!changeShells(this.host.life,-cost,'spend'))return false;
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
    this.ghostPos = [Math.round(hitX * 4) / 4, hitY, Math.round(hitZ * 4) / 4];
  }

  private resetTool() {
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

  private hitsOrchard(x:number,z:number,hx:number,hz:number,yaw:number){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    return allOrchardTrees(this.host.life).some(t=>{
      const dx=t.x-x,dz=t.z-z;
      const ax=Math.max(0,Math.abs(dx*c-dz*s)-hx),az=Math.max(0,Math.abs(dx*s+dz*c)-hz);
      return Math.hypot(ax,az)<TREE_SPECIES[t.species].trunkRadius+.12;
    });
  }

  private placementProblem(p:PlacedProp,existing:PlacedProp[]){
    const def=BUILD_ITEMS[p.itemId],size=propDimensions(def,p),{x,z,yaw}=p;
    const ground=this.host.ground(x,z),fluid=this.host.fluid(x,z);
    if(p.house){
      const c=Math.cos(yaw),s=Math.sin(yaw),front=p.house.design.shape===0&&(p.house.design.porch||p.house.design.balcony)?1.45:0;
      const n=Math.ceil(size.width),m=Math.ceil(size.depth+front);
      for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
        const a=size.width*(i/n-.5),b=(size.depth+front)*j/m-size.depth/2;
        const px=x+c*a+s*b,pz=z-s*a+c*b,g=this.host.ground(px,pz),water=this.host.fluid(px,pz);
        if(g===null||ground===null||water!==null&&g<water-.04||Math.abs(g-ground)>.24)
          return houseTx(houseL('地基需要连续平地，请整平或换个位置','Choose flat, dry ground or grade the site first'));
      }
      if(front){
        const extra=canPlaceProp({...def,width:size.width,depth:size.depth+front},x+s*front/2,z+c*front/2,1,existing,ground,fluid,this.host.life.home!.expansions,yaw,!!this.host.localPlacement);
        if(!extra.ok)return extra.reason??'';
        const projection={...p,x:x+s*front/2,z:z+c*front/2};
        if(this.host.localPlacement){
          const message=this.host.localPlacement(projection,size.width,size.depth+front);
          if(message)return message;
        }
        if(this.hitsParcelFence(projection.x,projection.z,size.width/2,(size.depth+front)/2,yaw))return '地块栅栏占地';
        if(this.hitsOrchard(projection.x,projection.z,size.width/2,(size.depth+front)/2,yaw))return '树干占地';
      }
    }
    const check=canPlaceProp({...def,...size},x,z,1,existing,ground,fluid,this.host.life.home!.expansions,yaw,!!this.host.localPlacement);
    if(!check.ok)return p.house?houseTx(check.reason??''):def.name+' · '+check.reason;
    if(this.host.localPlacement){const reason=this.host.localPlacement(p,size.width,size.depth);if(reason)return reason}
    if(this.hitsParcelFence(x,z,size.width/2,size.depth/2,yaw))return '地块栅栏占地';
    if(this.hitsOrchard(x,z,size.width/2,size.depth/2,yaw))return '树干占地';
    if(!def.waterAllowed){
      const c=Math.cos(yaw),s=Math.sin(yaw);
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
    const cost = home.creative ? 0 : (preset?.discountPrice ?? BUILD_ITEMS[this.selectedItemId].price);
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
    changeShells(this.host.life, -(plan.cost), 'spend', 'build');
    const listTotal = plan.items.reduce((sum, item) => sum + BUILD_ITEMS[item.itemId].price, 0);
    let listSpent = 0, allocated = 0;
    for (const item of plan.items) {
      listSpent += BUILD_ITEMS[item.itemId].price;
      const paid = Math.round(plan.cost * listSpent / Math.max(1, listTotal));
      item.paidShells = paid - allocated; allocated = paid;
      item.id = crypto.randomUUID(); home.placed.push(item);
      this.mountProp(item);
    }
    if (!home.creative) {
      addHomeXp(this.host.life, this.presetId ? 28 : BUILD_ITEMS[this.selectedItemId].category === 'house' ? 16 : 8);
      recordRoutineAction(this.host.life, 'home_build', 1, this.host.dayKey());
    }
    const placed=plan.items.length===1 ? plan.items[0].id : '';
    this.resetTool();
    if(placed){this.selectedProp=placed;this.tool='move';this.drawHandles();}
    this.finishEdit(before,/stone|brick|rock/.test(plan.items[0]?.itemId)?'brick':/wood|fence|cedar|house|pine/.test(plan.items[0]?.itemId)?'wood':'place');
  }

  private finishEdit(before: ReturnType<BuildHistory['begin']>,sound:FairyCue='place') {
    this.history.commit(this.host.life, before); this.syncAfterMutation();fairy(sound);
  }

  private unmount(id: string) {
    const live = this.props.get(id);
    live?.disposeFarmPlot?.(); live?.model.dispose(); this.props.delete(id);
  }

  private cell() {
    const home = ensureHome(this.host.life), x = Math.round(this.ghostPos[0] / 2) * 2, z = Math.round(this.ghostPos[2] / 2) * 2;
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
    if(this.hitsOrchard(x,z,1,1,0))reason='树干占地';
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
        exclusions.push({
          x: p.x,
          z: p.z,
          hx: def.width * p.scale * 0.5 + 0.20,
          hz: def.depth * p.scale * 0.5 + 0.20,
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
        home.hotSpringUntil = now + 6 * 3600_000;
        changed = true;
        this.host.onFloatText?.([prop.x, prop.y + 1.4, prop.z], '♨️ 温泉已注满暖意！', '#ffae52');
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
    for(const {data,model} of this.props.values())if(data.house)model.group.userData.showHouse(this.host.ctx.camera.position,player.position);
    this.ranch.update(time, dt, player.position);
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

  private refreshVisitors() {
    const evals = evaluateHabitats(this.host.life);
    const wanted = new Set<string>();
    for (const ev of evals) {
      if (!ev.ready || !ev.anchor) continue;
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
    const out: Interactable[] = [];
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
            const best = craftable[0];
            return {title: `${meta.icon} 投入加工：${best.name}`, sub: `消耗 ${ITEMS[best.inputId]?.icon ?? ''}${ITEMS[best.inputId]?.name ?? ''}×${best.inputCount} → ${ITEMS[best.outputId]?.icon ?? ''}${ITEMS[best.outputId]?.name ?? ''}×${best.outputCount}`};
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
            const res = startMachine(this.host.life, prop.id, craftable[0].id, now);
            if (res.ok) {
              recordRoutineAction(this.host.life, 'artisan_work', 1, dayKey);
              this.host.save();
              this.host.toast(`${meta.icon} 已开始「${craftable[0].name}」，再按 F 或挥砍元素可主动提速！`, 3000);
              this.host.onChange?.();
            }
          },
        });
      } else if (prop.itemId === 'poi-hotspring') {
        const warm = (home.hotSpringUntil ?? 0) > now;
        out.push({
          id: `home-hotspring-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 3.0,
          prompt: () => warm
            ? {title: '♨️ 泡露天温泉（暖意融融）', sub: '放松身心，水豚会自动来泡澡并产出双倍温泉暖露！'}
            : {title: '♨️ 露天温泉池（微凉）', sub: '切火属性(3)或水属性(1)按 F 注入热泉水'},
          act: () => {
            if (!warm && player.element !== 2 && player.element !== 0) {
              this.host.toast('切火属性(3)或水属性(1)即可为露天温泉注入热泉！', 2600);
              return;
            }
            home.hotSpringUntil = now + 6 * 3600_000;
            this.host.save();
            player.mood('Happy', 1.6);
            this.host.toast('♨️ 温泉水汽氤氲！水豚们闻讯而来，家园充满惬意暖意～', 3200);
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
            const spots = generateDailyEncounters(this.host.life, dayKey, this.host.env?.() ?? {season: 0, weather: 'clear', hour: new Date().getHours(), historyDay: true});
            const list = spots.map(s => `${RANCH_SPECIES_MAP[s.speciesId]?.icon ?? ''}${RANCH_SPECIES_MAP[s.speciesId]?.name ?? ''}(${s.zone})`).join('、');
            if (!claimed) {
              home.lastStargazeDay = dayKey;
              addItem(this.host.life, 'seed-starlight', 1);
              addHomeXp(this.host.life, 18);
              recordRoutineAction(this.host.life, 'stargaze_or_museum', 1, dayKey);
              this.host.save();
              this.host.toast(`🔭 观星获赠 🌟星露荧光花种子 ×1！今日野外稀兽：${list || '已被你全部结识！'}`, 4800);
            } else {
              this.host.toast(`🔭 ${blessing.title} · 今日尚未结识的野外稀兽：${list || '已全部结识！'}`, 4400);
            }
            player.mood('Happy', 1.2);
          },
        });
      } else if (prop.itemId === 'poi-glider-tower') {
        out.push({
          id: `home-glider-${prop.id}`,
          position: [prop.x, prop.y, prop.z],
          radius: 2.8,
          prompt: () => ({title: '🎈 乘风热气球升空', sub: '按 F 直冲 24 米高空，连按空格展开滑翔伞俯瞰凝露港！'}),
          act: () => {
            player.launch([0, 19.5, 0]);
            player.mood('Surprised', 1.2);
            this.host.toast('🎈 热气球升空！在空中按空格展开滑翔伞自由翱翔！', 2800);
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
    updatePackAnimations(dt,this.host.ctx.camera);

    for (const live of this.props.values()) {
      const p=live.data;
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

    this.workshop?.updateCamera();
    if(this.workshop||this.expandMode){this.ghostGroup.visible=false;this.voxels.setPreview(false);return;}
    this.updatePointerWorld();

    if(this.brush || this.selectedProp || this.selectedStrokeId){
      this.ghostGroup.visible=false;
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
          this.voxels.setPreview(true, pick.placeCell, true, false);
          this.ghostValid = true;
          this.ghostReason = '';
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
        plan.items.forEach((p, i) => { const g = this.groupPreview[i].group; g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; g.scale.setScalar(p.scale); });
      } else {
        const p = plan.items[0]; y = p.y;
        const def = BUILD_ITEMS[p.itemId]; radius = Math.max(def.width, def.depth) * .55;
      }
    }
    this.ghostValid = !this.ghostReason;
    this.ghostGroup.position.set(x, y, z); this.ghostGroup.rotation.y = this.previewYaw;
    this.ghostGroup.scale.setScalar(painting ? 1 : this.currentScale);
    this.ghostRing.scale.set(radius, 1, radius);
    this.ghostRing.material.color.setHex(this.ghostValid || selecting ? 0x39806d : 0xcb5944);
  }

  dispose() {
    this.pointer?.dispose();this.handleGeo.dispose();this.handleMat.dispose();this.trace.geometry.dispose();this.trace.material.dispose();
    for (const {target, type, fn} of this.listeners) target.removeEventListener(type, fn);
    for (const live of this.props.values()) {
      live.disposeFarmPlot?.();
      live.model.dispose();
    }
    for (const v of this.visitors.values()) v.model.dispose();
    this.voxels.dispose();
    this.ranch.dispose();
    this.frontier.dispose();
    this.ghostMesh?.dispose();
    this.root.removeFromParent();
  }
}
