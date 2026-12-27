import {beijingDay} from '../life/clock';
import {fairy} from '../audio/fairy';
import {report as reportLesson} from '../journey/signals';
import {L,tx} from '../i18n/locale';
import {post as postalPier, l as postLabel} from '../whale-post/book';
import type {MarineModels} from './marine-models';
import {ReefGarden} from './reef-garden';
import * as THREE from 'three';
import {SEA_LEVEL} from './layout';
import {OceanLifeSystem, marineZoneForDepth} from './ocean-life';
import {ArchipelagoEcology} from './ecology/runtime';
import {EcologyObstacleSources} from './ecology/obstacles';
import type {Box, Vec} from '../slime/types';
import {
  coastExtensionAt,
  combinedHeightWithRects,
  coastalSeabedHeightAt,
  collectTerritoryRects,
  territoryBoxSDF,
} from '../world/island-coast';
import {HarborAngling} from './angling';
import {addItem, record, type ExpandedTile, type LifeData} from '../life/state';
import {changeShells} from '../life/shell-wallet';
import {addHomeXp} from '../life/unlocks';
import {recordRoutineAction} from '../life/daily-routine';
import type {LifeUI} from '../ui/life-ui';
import type {SlimeCharacter} from '../slime/character';
import {
  approachSailingSpeed,
  sailingLog,
  depart,
  buyRounds,
  sightEnemy,
  fireBroadside,
  endEncounter,
  inBroadside,
  predictLeadAim,
  tailwindFactor,
  finishVoyage,
  type Voyage,
} from '../life/voyage';
import {VoyageShip, hullContact, walkableDeck, deckHeight, HELM_Z} from './voyage-ship';
import {coastMargin,voyageMaps as maps,toWorld,type VoyageMap as SiteMap} from './islands/outer/maps';
import cangquePlacement from './islands/cangque/placement.json';
import {islandMargin} from './islands/cangque/island';
import {VoyageIslands} from './voyage-islands';
import {gateArrivals,islandGates} from './islands/cangque/portal';
import {anchorCamera, anchorYaw, type IslandAnchor} from './anchors';
import {islandTheme, travelLoading, warmTravelBackgrounds} from '../ui/travel-loading';
import {HarborFlight} from './flight';
import {VoyageSea} from './voyage-sea';
import {DOCK, DOCK_BOLLARD, VoyageControls, formatCompassBearing} from './voyage-controls';
import type {Interactable} from '../zones/types';

export type OceanMode = 'idle' | 'deck' | 'boat' | 'fishing' | 'diving';

const DEEP_SEA_THRESHOLD = 1.55; // Metres of water depth where boat summon unlocks
const DIVE_MIN_WATER_DEPTH = 0.85; // Metres of ocean depth where boat-free diving unlocks

export interface OceanAdventureDeps {
  post?:()=>undefined|(()=>void);
  refreshOceanWorld: () => void;
  ctx: any;
  snow?: import('../world/snow/runtime').AnimalSnow;
  slime: SlimeCharacter;
  life: LifeData;
  lifeUI: LifeUI;
  save: () => void;
  toast: (text: string, ms?: number) => void;
  getExpansions: () => ExpandedTile[];
  isHistoryDay: () => boolean;
  isPlaying: () => boolean;
  setOceanSurfaceBuoyancy: (enabled: boolean) => void;
  openMap?: () => void;
  stars?:(direct:boolean)=>void;
  trackDock?: () => void;
  getTrackedIsland?: () => string | null;
}

/** Owns boarding, broadside encounters and the transition between deck and free swimming. */
export class OceanAdventure {
  mode: OceanMode = 'idle';
  private reef: ReefGarden;
  get reefBoxes(){return this.reef.boxes;}
  readonly marineLife: OceanLifeSystem;
  readonly ecology: ArchipelagoEcology;
  readonly animalObstacles: (x:number,z:number)=>Iterable<Box>;

  private boatGroup: THREE.Group;
  readonly islands: VoyageIslands;
  readonly gates:ReturnType<typeof islandGates>;
  readonly dockSpots: Interactable[] = [];
  private gateDeadline=0;
  private travelYieldFrames=0;
  private travelMinUntil=0;
  private travelLandedAt=0;
  private travelWarmFrames=0;
  private travelSteadyFrames=0;
  private destination?:SiteMap;
  private landing?:IslandAnchor;
  private landingHold?:Vec;
  private ship = new VoyageShip();
  private rival = new VoyageShip(true);
  private sea: VoyageSea;
  private controls: VoyageControls;
  get showingVoyageHelp(){return this.controls.helpOpen;}
  private berthBeacon: THREE.Group;
  private berthRingMat: THREE.MeshBasicMaterial;
  private berthBeamMat: THREE.MeshBasicMaterial;
  private berthOwned: (THREE.BufferGeometry | THREE.Material)[] = [];
  private notifiedCanLand = false;
  private readonly islandTargets: {label: string; x: number; z: number}[];
  private saveClock = 0;
  private restoreCamera = {arm: 2.6, pitch: 0.23};
  private onPageHide = () => {
    if (this.run) this.deps.save();
  };
  private get run() {
    return this.deps.life.sailing?.run;
  }
  private boatPos = new THREE.Vector3();
  private boatYaw = 0;
  private boatSpeed = 0;
  get sailingSpeed(){return Math.abs(this.boatSpeed);}
  private deckFoot = new THREE.Vector3();
  private deckHeading = 0;
  private deckWalkSpeed = 0;
  get companionDeck(){return this.onBoard ? this.boatGroup : null;}
  get shipHeading(){return this.boatYaw;}
  get activeRunPosition(): [number, number, number] | null {
    if (!this.run || !this.boatActive || this.onBoard) return null;
    return [this.run.x, this.waveHeightAt(this.run.x, this.run.z), this.run.z];
  }
  private get onBoard() { return this.mode === 'deck' || this.mode === 'boat' || this.mode === 'fishing'; }
  private nearHelm() { return Math.hypot(this.deckFoot.x, this.deckFoot.z - HELM_Z) <= 1.05; }
  private boatActive = false;

  readonly flight:HarborFlight;
  readonly angling: HarborAngling;
  private inDeepWater = false;
  private canDiveFree = false;
  get diveAvailable(){return this.onBoard?!this.run?.enemy:this.canDiveFree}
  get atSeaSurface(){return this.mode==='idle'&&this.atWater()}
  private currentDepth = 0;
  private currentWaterColumn = 0;
  private lastWaveTime = 0;

  // Reusable vectors & key state
  private keys = new Set<string>();
  private keyDownFn: (e: KeyboardEvent) => void;
  private keyUpFn: (e: KeyboardEvent) => void;

  constructor(private deps: OceanAdventureDeps) {
    const {ctx} = deps;
    const models: MarineModels = ctx.islandCoast.marineModels;
    this.reef = new ReefGarden(models);
    ctx.scene.add(this.reef.root);
    this.marineLife = new OceanLifeSystem(ctx.scene, models, (sp) => {
      const first = record(deps.life, `marine-${sp.id}`);
      if (first) {
        changeShells(deps.life, 3, 'earn', 'marine');
        addHomeXp(deps.life, 8);
      }
      const ev = recordRoutineAction(deps.life, 'marine_spot');
      deps.save();
      deps.lifeUI.refresh(deps.life);
      deps.toast(
        `🌊 发现${sp.name}（${marineZoneForDepth(this.currentDepth).label}）${first ? ' · 深海图鉴新增 +3🐚' : ''}${ev.completedTasks.length ? ' · 今日日常完成！' : ''}`,
        2800,
      );
      deps.slime.setMood('Happy', 1.1, 65);
    });
    const wildlifeObstacles=new EcologyObstacleSources(ctx.scene,deps.life,(x,z)=>deps.slime.world.terrain(x,z));
    this.animalObstacles=(x,z)=>wildlifeObstacles.boxes(deps.slime.world.boxes,this.islands.magicSite.plantsNear(x,z,57),x,z);
    this.ecology = new ArchipelagoEcology({
      scene:ctx.scene,camera:ctx.camera,life:deps.life,save:deps.save,toast:deps.toast,
      snow:deps.snow,
      seed:sailingLog(deps.life).waters,
      ground:(x,z)=>this.islands.siteBed(x,z),
      terrain:(x,z)=>deps.slime.world.terrain(x,z),
      bed:(x,z)=>this.bed(x,z),
      isSea:(x,z)=>ctx.ocean?.isOceanAt(x,z)!==false,
      obstacles:this.animalObstacles,
    });

    this.boatGroup = this.ship.group;
    ctx.scene.add(this.ship.group, this.rival.group);
    this.berthBeacon = new THREE.Group();
    this.berthBeacon.name = 'harbor-berth-beacon';
    this.berthBeacon.visible = false;
    const ringGeo = new THREE.TorusGeometry(2.2, 0.14, 8, 36);
    ringGeo.rotateX(Math.PI / 2);
    this.berthRingMat = new THREE.MeshBasicMaterial({color: 0xffcf6e, transparent: true, opacity: 0.85, depthWrite: false});
    const ringMesh = new THREE.Mesh(ringGeo, this.berthRingMat);
    ringMesh.position.y = 0.2;
    const beamGeo = new THREE.CylinderGeometry(0.42, 1.35, 14, 16, 1, true);
    this.berthBeamMat = new THREE.MeshBasicMaterial({
      color: 0xffcf6e,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamMesh = new THREE.Mesh(beamGeo, this.berthBeamMat);
    beamMesh.position.y = 7.25;
    this.berthBeacon.add(ringMesh, beamMesh);
    this.berthBeacon.traverse((o) => o.layers.set(1));
    ctx.scene.add(this.berthBeacon);
    this.berthOwned.push(ringGeo, beamGeo, this.berthRingMat, this.berthBeamMat);

    this.islandTargets = [
      {label: '沧阙', x: 60, z: cangquePlacement.z + 474},
      ...maps.map((m) => {
        const [wx, , wz] = toWorld(m, m.berth[0], 0, m.berth[1]);
        return {label: m.id === 'atlantis' ? '亚特兰' : m.id==='four-harbors'?'四津':m.name, x: wx, z: wz};
      }),
    ];

    this.islands = new VoyageIslands(ctx.scene, true, models,()=>ctx.grassField,ctx);
    warmTravelBackgrounds();
    window.addEventListener('keydown', e => {
      if (e.code === 'Escape' && this.gateDeadline && travelLoading.active) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.cancelTravel();
      }
    }, true);
    this.flight=new HarborFlight({
      scene:ctx.scene,camera:ctx.camera,slime:deps.slime,berth:()=>this.berth(),
      available:()=>this.mode==='idle' && !this.gateDeadline && !deps.slime.inputLock && !this.angling.active,
      ground:(x,z)=>Math.max(deps.slime.world.support(x,z,10000,true)??SEA_LEVEL,this.islands.siteBed(x,z)??SEA_LEVEL),
      water:(x,z)=>this.waveHeightAt(x,z),stream:(x,z)=>this.syncSea(x,z),
      goAshore:(island,map)=>{
        const [x,,z]=deps.slime.position,arrive=this.deps.post?.();
        if(arrive&&Math.hypot(x-postalPier.at[0],z-postalPier.at[2])<65)arrive();
        else this.enterGate(island,map);
      },
      defaultTarget:()=>this.deps.getTrackedIsland?.() ?? null,
    });
    this.gates=islandGates(
      ctx.scene,
      (toIsland,map)=>this.enterGate(toIsland,map),
      ()=>this.mode==='idle' && !this.gateDeadline && !this.deps.slime.inputLock,
      active=>this.deps.slime.setMenuPointer('gate',active),
      ()=>{this.controls.hide();this.keys.clear();this.flight.board(0);recordRoutineAction(this.deps.life,'voyage_sail');this.deps.save();this.deps.lifeUI.refresh(this.deps.life);},
      {stars:this.deps.stars,post:this.deps.post,trackDock:()=>this.deps.trackDock?.(), hasBoatOut:()=>!!this.run},
    );
    const bollardY = deps.slime.world.support(DOCK_BOLLARD.x, DOCK_BOLLARD.z, Infinity, true) ?? 0.35;
    this.dockSpots.push({
      id: 'harbor-sail',
      position: [DOCK_BOLLARD.x, bollardY, DOCK_BOLLARD.z],
      radius: 2.15,
      prompt: () => {
        if (this.mode !== 'idle' || this.gateDeadline || this.deps.slime.inputLock || this.angling.active) return null;
        if (!this.run) return {title: '驾驶史莱姆号出海', sub: '按 F 启航 · P 补给炮弹'};
        if (!this.run.enemy) {
          return {
            title: '召回史莱姆号并结算',
            sub: '按 F 安全回港' + (this.run.cargo ? ' · 贝壳 +' + this.run.cargo : ''),
          };
        }
        return null;
      },
      act: () => {
        if (this.mode !== 'idle' || this.gateDeadline || this.deps.slime.inputLock || this.angling.active) return;
        if (!this.run) this.action('launch');
        else if (!this.run.enemy) this.action('recall');
      },
    });
    this.sea = new VoyageSea(ctx.scene, models, (x, z) => this.openWaterDepth(x, z) >= 1.15, (x, z, size) => ctx.ocean?.voyageWake?.impact(x, z, size));
    this.controls = new VoyageControls(
      (id) => this.action(id),
      (id, down) => this.touch(id, down),
      (active) => deps.slime.setMenuPointer('voyage', active),
    );
    window.addEventListener('pagehide', this.onPageHide);

    this.angling = ctx.angling = new HarborAngling(deps);

    this.keyDownFn = (e: KeyboardEvent) => this.onKeyDown(e);
    this.keyUpFn = (e: KeyboardEvent) => this.onKeyUp(e);
    window.addEventListener('keydown', this.keyDownFn, true);
    window.addEventListener('keyup', this.keyUpFn);
  }

  syncExpansions(expansions: ExpandedTile[]) {
    this.reef.invalidate();
    this.islands.clear();
    this.deps.ctx.ocean?.setOffshoreIslands([]);
    this.marineLife.buildPresetEcosystem(expansions);
  }

  private onKeyDown(e: KeyboardEvent) {
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
    if (!this.deps.isPlaying() || this.angling.active) return;
    if (!this.controls.el.hidden && (e.code === 'F1' || (e.code === 'Escape' && this.controls.helpOpen))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.controls.toggleHelp();
      return;
    }
    if (this.controls.helpOpen) {
      if (
        !['Tab', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home', 'Enter', 'Space'].includes(
          e.code,
        )
      )
        e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (this.mode === 'idle' && this.atDock() && e.code === 'KeyP') {
      if (!e.repeat) this.action('buy');
      return;
    }
    if (this.mode === 'idle' && this.atDock() && e.code === 'KeyH') {
      e.preventDefault();
      if (!e.repeat) this.action(this.run ? 'recall' : 'launch');
      return;
    }
    if (this.onBoard && e.code === 'KeyH') {
      e.preventDefault();
      if (!e.repeat) this.action('land');
      return;
    }
    this.keys.add(e.code);
    if (this.mode === 'deck' || this.mode === 'boat') {
      const actions: Record<string, string> = {
        KeyF: 'helm', KeyR: 'fish', Space: 'leave', KeyC: 'dive',
        KeyQ: 'port', KeyE: 'starboard',
      };
      if (actions[e.code] || e.code === 'KeyT' || e.code === 'KeyV') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && actions[e.code]) this.action(actions[e.code]);
        return;
      }
    }
    if (this.mode === 'idle' && this.nearBoat() && e.code === 'KeyF') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.board();
      return;
    }
    if (this.mode === 'idle') {
      if (e.code === 'KeyF' && !e.repeat && this.inDeepWater) {
        e.preventDefault();
        this.summonBoat();
      } else if (e.code === 'KeyC' && !e.repeat && this.canDiveFree) {
        e.preventDefault();
        this.startDiving(false);
      }
      return;
    }

    if (this.mode === 'diving') {
      if (e.code === 'KeyF' && !e.repeat && this.currentDepth < 2.2) {
        e.preventDefault();
        this.exitDiving(true);
      }
    }
  }

  private onKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private sampleWave(x: number, z: number, t = this.lastWaveTime) {
    const ocean = this.deps.ctx.ocean;
    if (ocean?.sampleWave) return ocean.sampleWave(x, z, t);
    return {
      height: 0,
      dx: 0,
      dz: 0,
      normal: [0, 1, 0] as [number, number, number],
      velocityY: 0,
      seaLevel: SEA_LEVEL,
    };
  }

  private waveHeightAt(x: number, z: number, t = this.lastWaveTime) {
    return SEA_LEVEL + this.sampleWave(x, z, t).height;
  }

  private atDock() {
    const [x, , z] = this.deps.slime.position;
    return Math.hypot(x - DOCK.x, z - DOCK.z) < 4.8;
  }
  private nearBoat(atWater?: boolean) {
    if (!this.boatActive || !(atWater ?? this.atWater())) return false;
    const p = this.boatGroup.worldToLocal(this.contactPoint.fromArray(this.deps.slime.position));
    return Math.abs(p.z) < 2.0 && Math.abs(p.x) <= 3.25 && p.y >= -2.2 && p.y < 1.5;
  }
  private openWaterDepth(x: number, z: number) {
    if (this.deps.ctx.ocean?.isOceanAt(x, z) === false) return 0;
    const solid = this.deps.slime.world.support(x, z, Infinity, true);
    return SEA_LEVEL - Math.max(this.bed(x, z), solid ?? -Infinity);
  }
  private atWater() {
    const [x, y, z] = this.deps.slime.position;
    return this.openWaterDepth(x, z) > .12 && y <= this.waveHeightAt(x, z) + .65;
  }
  private coast(x: number, z: number) {
    return Math.max(
      0,
      territoryBoxSDF(x, z, collectTerritoryRects(this.deps.getExpansions())) - coastExtensionAt(x, z),
    );
  }
  private bed(x: number, z: number) {
    return this.islands.bed(x, z, coastalSeabedHeightAt(x, z, this.deps.getExpansions()));
  }
  hullClear(x:number,z:number){
    return this.bed(x,z)<SEA_LEVEL-.88 && !this.islands.siteAt(x,z)?.hullObstacle(x,z);
  }
  berth() {
    const x = DOCK.x;
    let z = -50;
    while (this.coast(x, z) < 12 || this.bed(x, z) > SEA_LEVEL - 1.4) z -= 6;
    return {x, z};
  }
  private touch(id: string, down: boolean) {
    if (id === 'clear') {
      this.keys.clear();
      this.deps.slime.keys.clear();
      return;
    }
    if (this.controls.helpOpen || !this.deps.isPlaying()) return;
    if (down) this.keys.add(id);
    else this.keys.delete(id);
    if (this.mode === 'idle' || this.mode === 'diving') {
      if (down) this.deps.slime.keys.add(id);
      else this.deps.slime.keys.delete(id);
    }
  }
  private action(id: string) {
    if (!this.deps.isPlaying() || this.controls.helpOpen) return;
    const run = this.run;
    if (id === 'buy' && this.atDock() && !run) {
      const ok = buyRounds(this.deps.life);
      this.deps.toast(ok ? '补给装船 · 炮弹 +6' : '需要 6 贝壳，额外弹药上限 24 发');
      if (ok) {
        this.deps.save();
        this.deps.lifeUI.refresh(this.deps.life);
      }
      return;
    }
    if (id === 'launch' && this.atDock() && !run) {
      const berth = this.berth();
      this.begin(berth.x, berth.z, Math.PI, true);
      return;
    }
    if (id === 'recall' && this.atDock() && run && !run.enemy) {
      this.returnHome(true);
      return;
    }
    if (id === 'map') {
      this.deps.openMap?.();
      return;
    }
    if (id === 'summon') {
      this.summonBoat();
      return;
    }
    if (id === 'board' && !this.onBoard && this.nearBoat()) {
      this.board();
      return;
    }
    if (id === 'surface') {
      this.exitDiving(this.nearBoat());
      return;
    }
    if (id === 'cancel') {
      this.stopBoatFishing();
      return;
    }
    if (id === 'helm') {
      if (this.mode === 'boat') {
        this.standOnDeck(.05, -2.68);
      } else if (this.mode === 'deck') {
        this.enterHelm();
      }
      return;
    }
    if (id === 'dive' && !run?.enemy && (this.onBoard || this.canDiveFree)) {
      this.startDiving(this.onBoard);
      return;
    }
    if ((this.mode !== 'deck' && this.mode !== 'boat') || !run) return;
    if (id === 'port' || id === 'starboard') {
      if (this.mode === 'boat') this.fire(run, id === 'port' ? 1 : -1);
      return;
    }
    if (run.enemy) {
      this.deps.toast('先驶离敌船或赢得遭遇战');
      return;
    }
    if (id === 'fish') this.startBoatFishing();
    if (id === 'leave') this.leaveBoat();
    if (id === 'land') {
      if (this.canLand(run)) this.returnHome(true);
      else this.deps.toast('距离凝露港泊位较远 · 请跟随金色泊位信标或罗盘「返港」驶回近海', 2800);
    }
  }
  private enterHelm() {
    this.mode = 'boat';fairy('depart');
    this.deps.slime.arm = 9.7;
    this.deps.slime.pitch = .32;
    this.deps.slime.yaw = this.boatYaw + Math.PI + .47;
    this.keepSlimeOnBoat();
  }
  private canLand(run: Voyage) {
    const p = this.berth();
    return Math.hypot(run.x - p.x, run.z - p.z) < 45 || (this.coast(run.x, run.z) < 28 && run.z < 55);
  }
  private standOnDeck(x: number, z: number) {
    if(this.mode==='boat')reportLesson(this.deps.life,'deck');
    this.mode = 'deck';
    this.deckWalkSpeed = 0;
    this.deckFoot.set(x, deckHeight(x, z), z);
    this.deps.slime.arm = 4.2;
    this.keepSlimeOnBoat();
  }
  private board(fromDock = false) {
    if (!this.run) return;
    const {slime} = this.deps;
    if (this.mode === 'diving') this.deps.setOceanSurfaceBuoyancy(true);
    const side = this.boatGroup.worldToLocal(this.contactPoint.fromArray(slime.position)).x < 0 ? -1 : 1;
    slime.submerged = slime.swimming = false;
    slime.inputLock = true;
    slime.umbrella.cancel(true);
    slime.cling = null;
    if (fromDock) slime.yaw = this.boatYaw;
    this.deckHeading = Math.PI + slime.yaw - this.boatYaw;
    if(!fromDock){
      if(this.mode==='diving'){reportLesson(this.deps.life,'surface');fairy('surface');}
      reportLesson(this.deps.life,'board');
    }
    fairy('board',.83);
    this.standOnDeck(fromDock ? .36 : side * 1.05, fromDock ? -.72 : .25);
  }
  private begin(x: number, z: number, yaw: number, startAtHelm = false) {
    depart(this.deps.life, x, z, yaw);
    recordRoutineAction(this.deps.life, 'voyage_sail');
    this.notifiedCanLand = false;
    this.restoreVoyage(startAtHelm);
    this.deps.save();
    this.deps.lifeUI.refresh(this.deps.life);
    this.deps.toast(
      startAtHelm
        ? '已掌舵启航 · WASD 航行 · 按 F 松舵可在甲板走动'
        : '已登上史莱姆号 · 按 F 即可掌舵启航',
      3600,
    );
  }
  /** A saved hull may now lie on a procedural island. Move only stranded hulls to adjacent water. */
  private refloat(hull: {x: number; z: number; yaw: number}) {
    const clear = (x: number,z: number) => [-3.7,0,4.1].every(offset =>
      this.hullClear(x+Math.sin(hull.yaw)*offset,z+Math.cos(hull.yaw)*offset));
    if (clear(hull.x,hull.z)) return false;
    for(let radius=4;radius<=192;radius+=4) {
      for(let step=0;step<16;step++) {
        const angle=hull.yaw+step*Math.PI/8;
        const x=hull.x+Math.sin(angle)*radius,z=hull.z+Math.cos(angle)*radius;
        if(clear(x,z)){hull.x=x;hull.z=z;return true;}
      }
    }
    return false;
  }
  private checkSavedIslandBerth=false;
  restoreVoyage(startAtHelm = false) {
    const run = this.run;
    if (!run) return;
    this.restoreCamera = {arm: this.deps.slime.arm, pitch: this.deps.slime.pitch};
    this.syncSea(run.x, run.z);
    this.checkSavedIslandBerth=Math.min(islandMargin(run.x,run.z),...maps.map(m=>coastMargin(m,run.x,run.z)))<155;
    const moved=this.refloat(run);
    const rivalMoved=run.enemy ? this.refloat(run.enemy) : false;
    if(moved || rivalMoved){
      this.syncSea(run.x,run.z);
      this.deps.save();
    }
    this.boatPos.set(run.x, SEA_LEVEL, run.z);
    this.boatYaw = run.yaw;
    this.boatSpeed = 0;
    this.ship.setFlag(sailingLog(this.deps.life).flag);
    this.rival.setFlag(run.seed);
    document.body.classList.add('sailing-voyage');
    this.boatActive = this.boatGroup.visible = true;
    this.deps.slime.teleport([run.x, this.waveHeightAt(run.x, run.z) + 1.25, run.z]);
    this.rockHull(this.ship.group, run.x, run.z, run.yaw, this.lastWaveTime);
    this.board(true);
    if (startAtHelm) this.enterHelm();
  }
  summonBoat() {
    if (this.run) {
      if (this.nearBoat()) this.board();
      return;
    }
    if (!this.inDeepWater) return;
    const s = this.deps.slime;
    this.begin(s.position[0], s.position[2], s.yaw + Math.PI);
  }
  // Load the destination's bounded water cells before the character takes its first step there.
  preparePostalPier() {
    const [x,,z]=postalPier.at;
    this.syncSea(x,z);
  }
  private syncSea(x: number, z: number) {
    const distance = this.coast(x,z);
    if (!this.islands.offshore && distance < 50) return;
    const rects = collectTerritoryRects(this.deps.getExpansions());
    const sdf = this.deps.ctx.islandCoast.sdf;
    const left = Math.floor(sdf.minX) | 1, back = Math.floor(sdf.minZ) | 1;
    const islandChanged=this.islands.updateSites(x,z,this.deps.ctx.U?.uGrassDensity?.value??1);
    if(islandChanged&&this.checkSavedIslandBerth&&this.run){
      const point=this.islands.siteAt(this.run.x,this.run.z)?.restorePoint(this.run.x,this.run.z);
      if(point!==undefined){
        this.checkSavedIslandBerth=false;
        if(point){Object.assign(this.run,point);this.boatSpeed=0;this.deps.save();}
      }
    }
    if (this.islands.sync(x,z,sailingLog(this.deps.life).waters,
      (a,b)=>territoryBoxSDF(a,b,rects)-coastExtensionAt(a,b),
      (a,b)=>combinedHeightWithRects(a,b,rects),
      [left,back,left+2*Math.ceil((sdf.maxX-left)/2),back+2*Math.ceil((sdf.maxZ-back)/2)]) || islandChanged) {
      this.reef.invalidate();
      this.deps.ctx.ocean?.setOffshoreIslands(this.islands.shores);
      this.deps.refreshOceanWorld();
    }
  }
  private resetBoatState() {
    const {slime} = this.deps;
    if (this.angling.active) this.angling.stop();
    document.body.classList.remove('sailing-voyage');
    this.boatActive = this.ship.group.visible = this.rival.group.visible = false;
    this.mode = 'idle';
    this.notifiedCanLand = false;
    this.sea.reset();
    this.deps.ctx.ocean?.endVoyageWake();
    this.reef.invalidate();
    this.islands.clear();
    this.deps.ctx.ocean?.setOffshoreIslands([]);
    this.deps.setOceanSurfaceBuoyancy(true);
    slime.releaseDeck();
    slime.inputLock = slime.submerged = slime.swimming = false;
    this.normalCamera();
    this.keys.clear();
  }
  private cancelTravel() {
    if (!this.gateDeadline) return;
    const {slime} = this.deps;
    if (this.landingHold) {
      slime.position = [...this.landingHold];
      slime.velocity = [0, 0, 0];
    }
    this.gateDeadline = 0;
    this.travelYieldFrames = 0;
    this.travelMinUntil = 0;
    this.travelLandedAt = 0;
    this.travelWarmFrames = 0;
    this.travelSteadyFrames = 0;
    this.landing = undefined;
    this.landingHold = undefined;
    this.destination = undefined;
    slime.inputLock = false;
    this.deps.ctx.pipeline?.setTravelWarmup?.(false);
    this.syncSea(slime.position[0], slime.position[2]);
    travelLoading.hideImmediate();
    this.deps.toast(tx(L('已取消传送', 'Travel cancelled')), 1800);
  }
  private enterGate(toIsland:boolean,map?:SiteMap){
    this.destination=map;
    const {slime,toast,life}=this.deps;
    if(toIsland){
      this.landing=undefined;
      this.landingHold=[...slime.position];
      this.gateDeadline=performance.now()+45000;fairy('portal');
      this.travelYieldFrames=2;
      this.travelMinUntil=performance.now()+650;
      this.travelLandedAt=0;
      this.travelWarmFrames=0;
      this.travelSteadyFrames=0;
      slime.inputLock=true;slime.keys.clear();slime.velocity=[0,0,0];
      this.deps.ctx.pipeline?.setTravelWarmup?.(true);
      const theme=islandTheme(map?map.id:'cangque');
      const title=map
        ? tx(L('前往 '+map.name+' · '+map.port, 'Travelling to '+map.name+' · '+map.port))
        : tx(L('前往 沧阙岛 · 南港', 'Travelling to Cangque Isle · South Quay'));
      travelLoading.show({
        theme,
        title,
        cancelLabel: tx(L('取消传送', 'Cancel travel')),
        onCancel: () => this.cancelTravel(),
        initialProgress: 0.14,
      });
    }else{
      fairy('portal');
      let settleMsg='';
      if(this.run){
        if(this.run.enemy)endEncounter(this.run,false);
        const payout=finishVoyage(life,true);
        this.resetBoatState();
        this.deps.save();
        this.deps.lifeUI.refresh(life);
        settleMsg=payout>0?` · 已同步收回海舟，贝壳 +${payout}`:' · 史莱姆号已同步回港';
      }
      const [x,,z]=gateArrivals.home;
      slime.inputLock=true;slime.keys.clear();slime.velocity=[0,0,0];
      this.deps.ctx.pipeline?.setTravelWarmup?.(true);
      travelLoading.show({
        theme: 'home',
        title: tx(L('返回 凝露港', 'Returning to Dewdrop Harbor')),
        initialProgress: 0.35,
      });
      requestAnimationFrame(() => {
        this.syncSea(x,z);
        fairy('through');slime.teleport([x,(slime.world.support(x,z,Infinity,true)??0)+.08,z]);
        slime.yaw=Math.atan2(5.7-x,9.5-z)+Math.PI;
        travelLoading.setStage(tx(L('正在编译着色器与预热画面…', 'Compiling shaders and warming up the scene…')));
        travelLoading.setProgress(0.75);
        this.deps.ctx.pipeline?.prepareScenePrograms?.();
        let warmFrames = 0;
        const waitWarm = () => {
          warmFrames++;
          travelLoading.setProgress(Math.min(0.98, 0.75 + warmFrames * 0.05));
          const busy = !!this.deps.ctx.pipeline?.streamBusy;
          if (warmFrames < 6 || (busy && warmFrames < 30)) {
            requestAnimationFrame(waitWarm);
            return;
          }
          this.deps.ctx.pipeline?.setTravelWarmup?.(false);
          slime.inputLock=false;
          travelLoading.setProgress(1);
          travelLoading.hide(true);fairy('exit');
          toast('已回到凝露港传送门广场'+settleMsg,2800);
        };
        requestAnimationFrame(waitWarm);
      });
    }
  }
  travelTo(site:IslandAnchor){
    if(this.flight.motion){this.deps.toast('飞行途中还不能传送',2000);return;}
    if(this.gateDeadline)return;
    const {slime,life}=this.deps;
    if(this.run){
      if(this.run.enemy)endEncounter(this.run,false);
      const payout=finishVoyage(life,true);
      this.resetBoatState();
      this.deps.save();
      this.deps.lifeUI.refresh(life);
      if(payout>0)this.deps.toast('贝壳 +'+payout,1600);
    }else if(this.angling.active)this.angling.stop();
    if(this.mode==='diving'){this.mode='idle';this.deps.setOceanSurfaceBuoyancy(true);slime.submerged=false;}
    this.landing=site;this.landingHold=[...slime.position];this.destination=undefined;
    this.gateDeadline=performance.now()+45000;fairy('portal');
    this.travelYieldFrames=2;
    this.travelMinUntil=performance.now()+600;
    this.travelLandedAt=0;
    this.travelWarmFrames=0;
    this.travelSteadyFrames=0;
    slime.inputLock=true;slime.keys.clear();slime.velocity=[0,0,0];
    this.deps.ctx.pipeline?.setTravelWarmup?.(true);
    travelLoading.show({
      theme: islandTheme(site.island),
      title: tx(L('前往 '+site.zh, 'Travelling to '+site.en)),
      cancelLabel: tx(L('取消传送', 'Cancel travel')),
      onCancel: () => this.cancelTravel(),
      initialProgress: 0.14,
    });
  }
  private warmSettled(islandId:string,x:number,z:number,dt:number){
    const q=this.deps.ctx.U?.uGrassDensity?.value??1;
    this.syncSea(x,z);
    const sceneDone=this.islands.sceneReady(islandId,x,z,q);
    const pipeline=this.deps.ctx.pipeline;
    if(sceneDone && this.travelWarmFrames===1)pipeline?.prepareScenePrograms?.();
    this.travelWarmFrames++;
    if(dt<0.055)this.travelSteadyFrames++;
    else this.travelSteadyFrames=0;
    const elapsed=performance.now()-this.travelLandedAt;
    const streamBusy=!!pipeline?.streamBusy;
    const progress=0.76+0.23*Math.min(1,this.travelWarmFrames/10);
    travelLoading.setProgress(streamBusy||!sceneDone?Math.min(0.94,progress):progress);
    const ready=(sceneDone&&!streamBusy&&this.travelWarmFrames>=6&&this.travelSteadyFrames>=3&&performance.now()>=this.travelMinUntil)
      || (elapsed>8000&&this.travelWarmFrames>=6);
    if(ready)travelLoading.setStage(tx(L('场景已就绪，即将抵达…','Scene ready, arriving…')));
    return ready;
  }
  private finishLanding(dt:number){
    const site=this.landing;
    if(!site){this.gateDeadline=0;this.landingHold=undefined;this.deps.ctx.pipeline?.setTravelWarmup?.(false);travelLoading.hideImmediate();return;}
    const {slime,toast}=this.deps;
    const [x,y,z]=site.land;
    // Let the browser paint the illustrated loading screen first before heavy island streaming begins.
    if(this.travelYieldFrames>0){this.travelYieldFrames--;travelLoading.advance(dt,0.2);return;}
    if(this.travelLandedAt){
      if(this.warmSettled(site.island,x,z,dt)){
        this.deps.ctx.pipeline?.setTravelWarmup?.(false);
        slime.inputLock=false;
        this.gateDeadline=0;this.landing=undefined;this.landingHold=undefined;this.travelLandedAt=0;
        travelLoading.hide(true);fairy('exit');
        reportLesson(this.deps.life,'warp');
        toast(tx(L('已抵达'+site.zh,'Arrived at '+site.en)),2400);
      }
      return;
    }
    if(this.landingHold){slime.position=[...this.landingHold];slime.velocity=[0,0,0];}
    const q=this.deps.ctx.U?.uGrassDensity?.value??1;
    this.syncSea(x,z);
    const sceneLoaded=this.islands.sceneReady(site.island,x,z,q);
    const loadPct=this.islands.loadingProgress(site.island);
    travelLoading.setProgress(0.16+loadPct*0.58);
    const floor=slime.world.support(x,z,y+2,true,true);
    const wet=slime.world.fluid(x,z);
    if(sceneLoaded&&floor!==null&&Math.abs(floor-site.y)<.6&&!(wet!==null&&wet>floor-.05)){
      slime.yaw=anchorYaw(site.approach);slime.pitch=.08;slime.arm=anchorCamera(site.kind);
      slime.atlasMove([x,(slime.world.support(x,z,y+2,true)??floor)+.08,z]);slime.grounded=true;
      this.travelLandedAt=performance.now();fairy('through');
      this.travelWarmFrames=0;
      this.travelSteadyFrames=0;
      travelLoading.setStage(tx(L('正在编译着色器与预热画面…','Compiling shaders and warming up the scene…')));
      travelLoading.setProgress(0.76);
      this.deps.ctx.pipeline?.prepareScenePrograms?.();
      this.travelMinUntil=Math.max(this.travelMinUntil,this.travelLandedAt+320);
    }else if(performance.now()>this.gateDeadline){
      this.deps.ctx.pipeline?.setTravelWarmup?.(false);
      slime.inputLock=false;this.gateDeadline=0;this.landing=undefined;this.landingHold=undefined;this.travelLandedAt=0;
      this.syncSea(slime.position[0],slime.position[2]);
      travelLoading.hideImmediate();
      toast(tx(L('锚点还没载入好，可以再试一次','Beacon did not finish loading. Please try again.')),3200);
    }
  }
  private arriveAtQuay(dt:number){
    const {slime,toast}=this.deps,m=this.destination,[x,y,z]=m?toWorld(m,m.arrival[0],m.arrival[1],m.arrival[2]):gateArrivals.island;
    const islandId=m?m.id:'cangque';
    if(this.travelYieldFrames>0){this.travelYieldFrames--;travelLoading.advance(dt,0.2);return;}
    if(this.travelLandedAt){
      if(this.warmSettled(islandId,x,z,dt)){
        this.deps.ctx.pipeline?.setTravelWarmup?.(false);
        slime.inputLock=false;this.gateDeadline=0;this.landingHold=undefined;this.travelLandedAt=0;
        travelLoading.hide(true);fairy('exit');
        toast(m?m.name+' · '+m.port+'　沿台阶进城，身旁的凝露港门可回家':'沧阙岛 · 南港码头　沿石道向北进城，身旁的凝露港门可回家',4200);
      }
      return;
    }
    const q=this.deps.ctx.U?.uGrassDensity?.value??1;
    this.syncSea(x,z);
    const sceneLoaded=this.islands.sceneReady(islandId,x,z,q);
    const loadPct=this.islands.loadingProgress(islandId);
    travelLoading.setProgress(0.16+loadPct*0.58);
    const floor=slime.world.support(x,z,y+.25,true,true);
    if(sceneLoaded&&floor!==null && Math.abs(floor-y)<.15){
      slime.teleport([x,(slime.world.support(x,z,y+.25,true)??floor)+.08,z]);slime.yaw=m?(m.id==='four-harbors'?Math.PI/2:m.yaw):0;
      slime.swimming=slime.submerged=false;
      this.travelLandedAt=performance.now();fairy('through');
      this.travelWarmFrames=0;
      this.travelSteadyFrames=0;
      travelLoading.setStage(tx(L('正在编译着色器与预热画面…','Compiling shaders and warming up the scene…')));
      travelLoading.setProgress(0.76);
      this.deps.ctx.pipeline?.prepareScenePrograms?.();
      this.travelMinUntil=Math.max(this.travelMinUntil,this.travelLandedAt+320);
    }else if(performance.now()>this.gateDeadline){
      this.deps.ctx.pipeline?.setTravelWarmup?.(false);
      slime.inputLock=false;this.gateDeadline=0;this.landingHold=undefined;this.travelLandedAt=0;
      this.syncSea(slime.position[0],slime.position[2]);
      travelLoading.hideImmediate();
      toast(tx(L('码头未能载入，可再次使用航图或传送门','Quay did not finish loading. Try the sea chart or gate again.')),3200);
    }
  }
  private normalCamera() {
    this.deps.slime.arm = this.restoreCamera.arm;
    this.deps.slime.pitch = this.restoreCamera.pitch;
  }
  private returnHome(safe: boolean) {
    const {slime, life} = this.deps;
    const payout = finishVoyage(life, safe);
    if(safe){reportLesson(life,'dock');fairy('dock');}
    this.lessonDistance=0;this.lessonTurn=0;this.lessonBraked=false;
    this.resetBoatState();
    slime.teleport([DOCK.x, (slime.world.support(DOCK.x, DOCK.z) ?? 0) + 0.1, DOCK.z]);
    this.deps.save();
    this.deps.lifeUI.refresh(life);
    this.deps.toast(
      safe ? '已靠港卸货 · 贝壳 +' + payout : '船员已撤回柳岸钓台 · 鱼获已保住，本趟货箱和余弹遗失',
      4800,
    );
  }
  leaveBoat() {
    const {slime, toast} = this.deps;
    if (this.run?.enemy) return;
    this.normalCamera();
    if (this.mode === 'fishing') this.stopBoatFishing();
    this.mode = 'idle';
    slime.submerged = false;
    slime.inputLock = false;
    slime.releaseDeck();
    // Place slime cleanly beside the boat on the current wave surface
    const sideX = -Math.cos(this.boatYaw) * 2.3;
    const sideZ = Math.sin(this.boatYaw) * 2.3;
    const wx = this.boatPos.x + sideX,
      wz = this.boatPos.z + sideZ;
    slime.position = [wx, this.waveHeightAt(wx, wz) - 0.1, wz];
    slime.velocity = [0, 0.8, 0];
    slime.grounded = true;
    slime.swimming = true;
    slime.setSurfaceJumpLock(0.25);
    toast('已离船入水', 1600);
  }

  startDiving(fromBoat = this.onBoard) {
    const {slime, toast, setOceanSurfaceBuoyancy} = this.deps;
    if (this.run?.enemy) return;
    if (fromBoat) this.normalCamera();
    if (this.mode === 'fishing') this.stopBoatFishing();
    if(this.onBoard)reportLesson(this.deps.life,'boatdive');
    this.mode = 'diving';reportLesson(this.deps.life,'dive');fairy('dive');
    slime.inputLock = false;
    slime.releaseDeck();
    slime.submerged = true;
    setOceanSurfaceBuoyancy(false);
    let sx: number, sz: number, startY: number;
    if (fromBoat && this.boatActive) {
      // Enter water right beside the moored skiff
      const dx = -Math.cos(this.boatYaw) * 2.3;
      const dz = Math.sin(this.boatYaw) * 2.3;
      sx = this.boatPos.x + dx;
      sz = this.boatPos.z + dz;
      const bedY = this.bed(sx, sz);
      startY = Math.max(bedY + 0.45, this.waveHeightAt(sx, sz) - 1.05);
      slime.velocity = [0, -1.8, 0];
    } else {
      // Seamless boat-free dive directly from current ocean swimming position
      sx = slime.position[0];
      sz = slime.position[2];
      const bedY = this.bed(sx, sz);
      const surfY = this.waveHeightAt(sx, sz);
      startY = Math.max(bedY + 0.28, Math.min(slime.position[1] - 0.3, surfY - 0.52));
      slime.velocity = [slime.velocity[0] * 0.65, -2.5, slime.velocity[2] * 0.65];
    }
    slime.position = [sx, startY, sz];
    slime.grounded = false;
    slime.swimming = true;
    slime.jumps = 0;
    slime.umbrella.cancel(true);
    slime.setMood('Surprised', 0.9, 65);
    toast('🫧 潜入水下！WASD 游动 · 空格上浮 · C/Shift 下潜 · 松手悬停', 3600);
  }

  exitDiving(preferBoardBoat = false) {
    const {slime, toast, setOceanSurfaceBuoyancy} = this.deps;
    if(this.mode==='diving'){reportLesson(this.deps.life,'surface');fairy('surface');}
    if (preferBoardBoat && this.nearBoat()) {
      this.board();
      slime.setMood('Happy', 0.9, 60);
      toast('⛵ 已回到海舟甲板', 2000);
    } else {
      slime.submerged = false;
      setOceanSurfaceBuoyancy(true);
      this.mode = 'idle';
      slime.inputLock = false;
      const surfY = this.waveHeightAt(slime.position[0], slime.position[2]);
      slime.position[1] = Math.max(slime.position[1], surfY - 0.1);
      slime.velocity[1] = 0.35;
      slime.grounded = true;
      slime.swimming = true;
      slime.setSurfaceJumpLock(0.28);
      toast('🌊 已浮出海面', 1800);
    }
  }

  startBoatFishing() {
    if (this.angling.active || !this.onBoard || this.run?.enemy) return;
    this.mode='fishing';
    this.controls.hide();
    this.angling.start({
      onBoat:true, hull:this.boatGroup,
      direction:[-Math.cos(this.boatYaw),Math.sin(this.boatYaw)],
      spot:(x,z)=>this.islands.shores.some(i=>Math.hypot(i.x-x,i.z-z)<i.r+55)?'reef':
        this.coast(x,z)>290 || this.openWaterDepth(x,z)>38?'offshore':'harbor',
      wet:(x,z)=>{
        const local=this.boatGroup.worldToLocal(new THREE.Vector3(x,this.boatPos.y,z));
        return !(Math.abs(local.x)<1.55 && Math.abs(local.z)<3.75) && this.openWaterDepth(x,z)>.25;
      },
      level:(x,z)=>this.waveHeightAt(x,z),
      returnPort:()=>{if(this.run && this.canLand(this.run))this.returnHome(true);},
      exit:()=>{if(this.mode==='fishing'){if(this.boatActive)this.standOnDeck(-1.12,-1.63);else this.mode='idle';}},
    });
  }

  private stopBoatFishing(msg?:string) {
    this.angling.stop();if(msg)this.deps.toast(msg,2000);
  }
  private fire(run: Voyage, side: 1 | -1) {
    const target = run.enemy && {...run.enemy};
    const result = fireBroadside(run, side);
    if (result === 'empty' || result === 'loading') {
      this.deps.toast(result === 'empty' ? '弹仓已空 · 满帆拉开距离可脱离，或捞取海上补给箱' : '船员正在装填');
      return;
    }
    const rx = Math.cos(run.yaw) * side,
      rz = -Math.sin(run.yaw) * side;
    const hit = result === 'hit' || result === 'won';
    if (tailwindFactor(run.yaw) > 1.08) run.reload[side === 1 ? 0 : 1] *= 0.84;
    fairy('cannon');
    window.setTimeout(()=>fairy(result==='won'?'navalWin':hit?'damage':'miss',.82),420);
    this.sea.shoot(
      run.x + rx * 1.9,
      run.z + rz * 1.9,
      hit && target ? target.x : run.x + rx * 45,
      hit && target ? target.z : run.z + rz * 45,
    );
    if (result === 'won' && target) {
      this.spawnSupplyCrate(target.x, target.z);
      this.deps.toast('敌船降帆！海面浮起补给箱（靠近打捞回弹 +4 & 贝壳），靠港可兑换 ' + run.cargo + ' 贝壳', 3600);
    }
    this.deps.save();
  }
  private supplyCrates: {x: number; z: number; mesh: THREE.Mesh}[] = [];
  private diveOxygen = 100;
  private diveOxygenWarned = false;
  private diveTreasures: {id: string; x: number; y: number; z: number; item: string; shells: number; mesh: THREE.Mesh; bubble: THREE.Mesh}[] = [];
  private diveTreasuresBuilt = false;

  private spawnSupplyCrate(x: number, z: number) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.85, 1.15),
      new THREE.MeshStandardMaterial({color: 0xe6a84c, emissive: 0xb86e18, emissiveIntensity: 0.45, roughness: 0.4}),
    );
    mesh.name = 'voyage-supply-crate-fx';
    mesh.position.set(x, SEA_LEVEL + 0.15, z);
    this.deps.ctx.scene.add(mesh);
    this.supplyCrates.push({x, z, mesh});
    if (this.supplyCrates.length > 6) {
      const old = this.supplyCrates.shift()!;
      old.mesh.removeFromParent();
      old.mesh.geometry.dispose();
    }
  }

  private ensureDiveTreasures() {
    if (this.diveTreasuresBuilt) return;
    this.diveTreasuresBuilt = true;
    const spots: [string, number, number, string, number][] = [
      ['dive-coral-1', 42, -16, 'diving-coral-dew', 6],
      ['dive-pearl-1', 50, 8, 'prod-pearl', 8],
      ['dive-coral-2', 26, -42, 'diving-coral-dew', 6],
      ['dive-relic-1', 64, -28, 'relic-bronze-bell', 12],
      ['dive-pearl-2', -4, -48, 'prod-pearl', 8],
      ['dive-coral-3', 56, 26, 'diving-coral-dew', 8],
    ];
    for (const [id, x, z, item, shells] of spots) {
      const y = Math.min(SEA_LEVEL - 1.2, this.bed(x, z) + 0.38);
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({color: 0x7ef5e8, emissive: 0x35d4c6, emissiveIntensity: 0.78, roughness: 0.2}),
      );
      mesh.position.set(x, y, z);
      mesh.name = 'dive-treasure-fx';
      const bubble = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.42, 4.8, 10, 1, true),
        new THREE.MeshBasicMaterial({color: 0xb8f4ff, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide}),
      );
      bubble.position.set(x, y + 2.4, z);
      bubble.name = 'dive-bubble-vent-fx';
      this.deps.ctx.scene.add(mesh, bubble);
      this.diveTreasures.push({id, x, y, z, item, shells, mesh, bubble});
    }
  }
  private fight(run: Voyage, dt: number) {
    const e = run.enemy;
    if (!e) return;
    const dx = run.x - e.x,
      dz = run.z - e.z,
      range = Math.hypot(dx, dz);
    if (range > 100) {
      endEncounter(run, false);
      this.deps.toast('已甩开敌船 · 原路返港安全');
      this.deps.save();
      return;
    }
    const bearing = Math.atan2(dx, dz),
      side = run.cleared % 2 ? -1 : 1;
    const desired = bearing + side * (range > 33 ? 0.38 : run.cleared < 2 ? 1.5 : 1.95);
    const diff = Math.atan2(Math.sin(desired - e.yaw), Math.cos(desired - e.yaw));
    e.yaw += Math.sign(diff) * Math.min(Math.abs(diff), dt * Math.min(1.35, 0.5 + run.cleared * 0.12));
    const speed = range > 45 ? 10 : 4 + Math.min(5, run.cleared);
    const nx = e.x + Math.sin(e.yaw) * speed * dt,
      nz = e.z + Math.cos(e.yaw) * speed * dt;
    if (this.bed(nx, nz) < SEA_LEVEL - 1.25) {
      e.x = nx;
      e.z = nz;
      this.sea.wake(1, nx, nz, e.yaw, speed, dt);
      this.deps.ctx.ocean?.setVoyageHull(1, nx, nz, e.yaw, speed);
    } else e.yaw += dt * 1.6;
    if (e.aim) {
      e.aim.remaining -= dt;
      if (e.aim.remaining <= 0) {
        const hit = Math.hypot(run.x - e.aim.x, run.z - e.aim.z) < 4.5;
        fairy(hit?'damage':'miss');
        if (hit) run.hp--;
        e.aim = null;
        e.reload = Math.max(2.5, 5.6 - run.cleared * 0.35);
        if (run.hp <= 0) {
          this.returnHome(false);
          return;
        }
        if (hit) this.deps.toast('船体中弹 · 剩余耐久 ' + run.hp + '/6');
        this.deps.save();
      }
    } else if ((e.reload -= dt) <= 0 && range < 63) {
      const lead = predictLeadAim(run.x, run.z, run.yaw, this.boatSpeed, 0.85, 14);
      e.aim = {x: lead.x, z: lead.z, remaining: 1.8};
      fairy('cannon',Math.max(.3,1-range/90),.91);
      this.sea.shoot(e.x, e.z, lead.x, lead.z, 1.8);
    }
  }
  private rockHull(group: THREE.Group, x: number, z: number, yaw: number, t: number) {
    const fx = Math.sin(yaw),
      fz = Math.cos(yaw),
      wave = (a: number, b: number) => this.waveHeightAt(x + fx * a + fz * b, z + fz * a - fx * b, t);
    const bow = wave(3.9, 0),
      stern = wave(-3.7, 0),
      port = wave(0, 1.35),
      starboard = wave(0, -1.35);
    group.position.set(x, (bow + stern + port + starboard) * 0.25, z);
    group.rotation.set(Math.atan2(stern - bow, 7.6), yaw, Math.atan2(port - starboard, 2.7), 'YXZ');
  }
  private compassSummary(fromX: number, fromZ: number, refYaw: number, includeIslands = true) {
    const berth = this.berth();
    const run = this.run;
    const ready = !!run && this.canLand(run);
    const home = ready
      ? '✅ 已到泊位 · 按 H 靠港结算'
      : '返港 ' + formatCompassBearing(fromX, fromZ, refYaw, berth.x, berth.z).label;
    if (!includeIslands) return home;
    const islands = this.islandTargets
      .map((t) => `${tx(t.label)}${formatCompassBearing(fromX, fromZ, refYaw, t.x, t.z).label}`)
      .join(' · ');
    return `${home} ｜ ${islands}`;
  }
  update(t: number, dt: number) {
    if(this.flight.ports.length===maps.length+2&&this.deps.post?.()){
      const [x,,z]=postalPier.at;
      const postIndex=this.flight.ports.length;
      this.flight.ports.push({x:x+29,z:z+11,name:'◌',yaw:0,island:true});
      this.flight.controls.destination.add(new Option('◌',String(postIndex)));
      this.flight.spots.push({id:'whale-plane',position:[x+3,1.8,z+2],radius:1.7,
        prompt:()=>({title:postLabel('登上潮燕号','Board the seaplane'),sub:postLabel('飞回群岛','Fly to the islands')}),
        act:()=>this.flight.board(postIndex)});
    }
    this.lastWaveTime = t;
    this.islands.update(t, this.deps.ctx.U?.uGrassDensity?.value ?? 1);
    const {slime, life} = this.deps,
      playing = this.deps.isPlaying(),
      exp = this.deps.getExpansions();
    if(playing)this.islands.updateGlass(t,dt,slime.position,slime.velocity,!slime.inputLock&&!this.gateDeadline);
    this.marineLife.update(t, dt, playing ? slime.position : null, this.mode === 'diving', exp);
    this.ecology.update(t,dt,playing&&!this.gateDeadline&&!this.controls.helpOpen?slime.position:null,
      this.deps.ctx.U?.uGrassDensity?.value??1,!slime.inputLock||this.onBoard);
    if (!playing) {
      if(this.gateDeadline||this.landing){this.gateDeadline=0;this.travelYieldFrames=0;this.travelLandedAt=0;this.travelWarmFrames=0;this.travelSteadyFrames=0;this.landing=undefined;this.landingHold=undefined;slime.inputLock=false;this.deps.ctx.pipeline?.setTravelWarmup?.(false);travelLoading.hideImmediate();}
      this.berthBeacon.visible = false;
      this.controls.hide();
      this.keys.clear();
      return;
    }
    this.flight.parkNear(slime.position[0],slime.position[2]);
    if(this.gateDeadline){this.landing?this.finishLanding(dt):this.arriveAtQuay(dt);return;}
    if (this.controls.helpOpen) return;
    const [px, py, pz] = slime.position,
      bed = this.bed(px, pz),
      surface = this.waveHeightAt(px, pz, t);
    const ocean = territoryBoxSDF(px, pz, collectTerritoryRects(exp)) > 0.5;
    this.currentWaterColumn = Math.max(0, surface - bed);
    this.currentDepth = Math.max(0, surface - py);
    this.canDiveFree =
      ocean && this.currentWaterColumn >= DIVE_MIN_WATER_DEPTH && (slime.swimming || py <= surface + 0.18);
    this.inDeepWater = this.canDiveFree && this.currentWaterColumn >= DEEP_SEA_THRESHOLD;
    const run = this.run;
    const berth = this.berth();
    const showBeacon = !this.flight.motion && !run?.enemy && (!!run || (this.mode === 'idle' && this.atDock()));
    this.berthBeacon.visible = showBeacon;
    if (showBeacon) {
      const waveY = this.waveHeightAt(berth.x, berth.z, t);
      const ready = !!run && this.canLand(run);
      this.berthBeacon.position.set(berth.x, waveY, berth.z);
      const color = ready ? 0x4de6a8 : 0xffcf6e;
      this.berthRingMat.color.setHex(color);
      this.berthBeamMat.color.setHex(color);
      this.berthBeamMat.opacity = ready ? 0.24 + 0.06 * Math.sin(t * 4) : 0.14;
    }
    if (!run || !this.boatActive) this.syncSea(px,pz);
    let inWater = false;
    if (run && this.boatActive) {
      const onDeck = this.onBoard;
      this.syncSea(onDeck ? run.x : px, onDeck ? run.z : pz);
      inWater = !onDeck && this.atWater();
      if (!onDeck) this.resolveHullContact(inWater);
      document.body.classList.toggle('sailing-voyage', onDeck);
      run.reload[0]=Math.max(0,run.reload[0]-dt);
      run.reload[1]=Math.max(0,run.reload[1]-dt);
      if (this.onBoard) {
        if (sightEnemy(run, this.coast(run.x, run.z), (x, z) => this.bed(x, z) < SEA_LEVEL - 2)) {
          if(this.mode==='fishing')this.stopBoatFishing();
          this.deps.toast('野兔发现敌帆！转动船身，炮位亮起时开火', 3600);
          this.deps.save();
        }

        this.fight(run, dt);
        if (!this.run) return;
      }
      if (!run.enemy && this.onBoard) {
        const ready = this.canLand(run);
        if (ready && !this.notifiedCanLand) {
          this.notifiedCanLand = true;
          this.deps.toast('✅ 已进入凝露港泊位 · 按 H 或点「靠港结算」回港', 3200);
        } else if (!ready) {
          this.notifiedCanLand = false;
        }
      }
      const e = run.enemy,
        wind = 2 + 8 * (this.deps.ctx.weather?.wind ?? 0.4);
      if(e&&!this.rival.group.visible)fairy('enemy');
      this.rival.group.visible = !!e;
      if (e) {
        this.rockHull(this.rival.group, e.x, e.z, e.yaw, t);
        this.rival.animate(t, dt, 5, e.yaw, wind, null, false, run.reload);
      }
      this.ship.animate(
        t,
        dt,
        this.boatSpeed,
        run.yaw,
        wind,
        e ? Math.atan2(e.x - run.x, e.z - run.z) - run.yaw : null,
        this.angling.session?.phase === 'bite',
        run.reload,
      );
      this.deps.ctx.ocean?.setVoyageHull(0, run.x, run.z, run.yaw, this.boatSpeed);
      if (!e) this.deps.ctx.ocean?.voyageWake?.hideHull(1);
      this.sea.wake(0, run.x, run.z, run.yaw, this.boatSpeed, dt);
      this.sea.update(t, dt, run.x, run.z, run.yaw, (x, z) => this.waveHeightAt(x, z, t), onDeck || inWater, e?.aim ?? null);
      if ((this.saveClock += dt) >= 2) {
        this.saveClock = 0;
        this.deps.save();
      }
    }
    this.reef.update(t, px, py, pz, sailingLog(life).waters, this.deps.ctx.U?.uGrassDensity?.value ?? 1,
      (x,z) => this.deps.ctx.ocean?.isOceanAt(x,z) === false ? undefined : (this.deps.ctx.islandCoast.surfaceAt(x,z) ?? this.islands.renderedBed(x,z)));
    const landLabel = run && run.cargo > 0 ? `靠港结算 (+${run.cargo} 贝壳) H` : '靠港返航 H';
    if (this.mode === 'deck' && run) {
      const actions = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'helm'];
      if (!run.enemy) {
        actions.push('fish', 'dive', 'leave', 'map');
        if (this.canLand(run)) actions.push('land');
      }
      const info =
        (this.nearHelm() ? '船尾舵轮 · 按 F 掌舵' : '甲板漫步 · 按 F 掌舵') +
        (run.enemy ? ' · 敌船接近中！' : ' ｜ ' + this.compassSummary(run.x, run.z, this.boatYaw));
      this.controls.show(info, actions, '', '', 'deck', {land: landLabel});
      return;
    }
    if (this.mode === 'boat' && run) {
      const e = run.enemy;
      const label = (side: 1 | -1) =>
        (side === 1 ? '左舷 Q' : '右舷 E') +
        (run.reload[side === 1 ? 0 : 1] > 0 ? ' · 装填' : inBroadside(run, side) ? ' · 可命中' : '');
      const nav = e
        ? '第 ' + (run.cleared + 1) + ' 波 · 敌船 ' + e.hp + ' 耐久 · ' + (e.aim ? '避开橙色落点！' : '转舷迎战')
        : this.compassSummary(run.x, run.z, run.yaw);
      const info =
        '史莱姆号 · ' + Math.abs(this.boatSpeed).toFixed(1) + ' m/s · 船况 ' + run.hp + '/6 · 弹 ' + run.ammo + ' · 货 ' + run.cargo + ' 贝壳 ｜ ' + nav;
      const acts = ['KeyA', 'KeyW', 'KeyS', 'KeyD', 'helm', 'port', 'starboard'];
      if (!e) {
        acts.push('fish', 'dive', 'leave', 'map');
        if (this.canLand(run)) acts.push('land');
      }
      this.controls.show(info, acts, label(1), label(-1), 'sailing', {land: landLabel});
      return;
    }
    if (this.mode === 'fishing') {
      if(run?.enemy)this.stopBoatFishing();
      this.controls.hide();
      return;
    }
    const waterNav=(zone:string,depth?:number)=>{
      const course=(name:string,x:number,z:number)=>({name,bearing:formatCompassBearing(px,pz,slime.yaw+Math.PI,x,z)});
      const routes=[course('返港',berth.x,berth.z),...this.islandTargets.map(t=>course(t.label,t.x,t.z))];
      if(run)routes.unshift(course('回船梯',run.x,run.z));
      return {zone,depth,routes};
    };
    if (this.mode === 'diving') {
      this.updateDivingControl(t, dt, bed, surface);
      if (this.mode !== 'diving') { this.controls.hide(); return; }
      const acts = ['KeyA', 'KeyW', 'KeyS', 'KeyD', 'Space', 'KeyC'];
      if (this.currentDepth < 2.2) acts.push('surface');
      this.controls.showWater(waterNav(marineZoneForDepth(this.currentDepth).label,this.currentDepth),acts);
      return;
    }
    if (this.nearBoat(inWater)) {
      this.controls.showWater(waterNav('史莱姆号 · 舷侧船梯'),[
        'board',...(this.canDiveFree&&!run?.enemy?['dive']:[]),'KeyA','KeyW','KeyS','KeyD',
      ]);
      return;
    }
    if (this.atDock()) {
      if (!run) {
        this.controls.show(
          '柳岸钓台 · 史莱姆号 · 弹药 ' + (12 + (life.sailing?.reserve ?? 0)) + ' 发 · 贝壳 ' + life.coins,
          ['buy', 'launch', 'map'],
        );
        return;
      }
      if (!run.enemy) {
        const recallLabel = run.cargo > 0 ? `召回结算 (+${run.cargo} 贝壳) H` : '召回海舟 H';
        this.controls.show(
          '柳岸钓台 · 史莱姆号在外海待命（可召回结算或游回登船）',
          ['recall', 'map'],
          '',
          '',
          'sailing',
          {recall: recallLabel},
        );
        return;
      }
    }
    if (run ? inWater : this.canDiveFree && this.atWater()) {
      const ids = run ? ['KeyA', 'KeyW', 'KeyS', 'KeyD', 'map'] : ['map'];
      if (this.canDiveFree&&!run?.enemy) ids.push('dive');
      if (!run && this.inDeepWater) ids.push('summon');
      this.controls.showWater(waterNav('开放海域'),ids);
      return;
    }
    this.controls.hide();
  }
  private seat = new THREE.Vector3();
  private contactPoint = new THREE.Vector3();
  private hullNormal = new THREE.Vector3();

  // Move the support before input, camera and worker sampling for this frame.
  prepareFlight(t:number,dt:number){
    this.lastWaveTime=t;this.flight.prepare(dt);
    this.ecology.update(t,dt,null);
  }

  prepareHull(t: number, dt: number) {
    const run = this.run;
    if (!run || !this.boatActive || !this.deps.isPlaying() || this.controls.helpOpen) return;
    this.lastWaveTime = t;
    if (this.mode === 'boat' || this.boatSpeed !== 0) this.updateBoatControl(run, dt);
    this.rockHull(this.ship.group, run.x, run.z, run.yaw, t);
    if (this.mode === 'deck') this.walkDeck(dt);
    if (this.onBoard) this.keepSlimeOnBoat();
  }

  private resolveHullContact(inWater: boolean) {
    const slime = this.deps.slime, [x, y, z] = slime.position;
    if (Math.hypot(x - this.boatPos.x, z - this.boatPos.z) > 6) return;
    const p = this.boatGroup.worldToLocal(this.contactPoint.set(x, y, z));
    const c = hullContact(p.x, p.y, p.z);
    if (!c || c.distance > .38) return;
    const normal = this.hullNormal.set(c.nx, 0, c.nz).applyQuaternion(this.boatGroup.quaternion);
    const inward = slime.velocity[0] * normal.x + slime.velocity[2] * normal.z;
    const swimmingIntoLadder = Math.abs(p.z) <= .7 && p.y > -.58 &&
      (inward < -.12 || this.keys.has('Space')) && inWater;
    if (swimmingIntoLadder || (p.y >= .91 && c.distance <= 0 && slime.velocity[1] <= 0)) {
      this.board();
      return;
    }
    const push = .23 - c.distance;
    if (push <= 0) return;
    if (p.y < c.keel && p.y + .42 - c.keel < push) {
      p.y = c.keel - .42;
      slime.velocity[1] = Math.min(0, slime.velocity[1]);
    } else {
      p.x += c.nx * push;
      p.z += c.nz * push;
      if (inward < 0) {
        slime.velocity[0] -= normal.x * inward;
        slime.velocity[2] -= normal.z * inward;
      }
    }
    this.boatGroup.localToWorld(p);
    slime.position = [p.x, p.y, p.z];
  }

  private walkDeck(dt: number) {
    const side = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'));
    const ahead = Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS'));
    const length = Math.hypot(side, ahead);
    this.deckWalkSpeed = 0;
    if (!length || dt <= 0) return;
    const angle = this.deps.slime.yaw - this.boatYaw;
    const dx = (Math.cos(angle) * side - Math.sin(angle) * ahead) / length;
    const dz = (-Math.sin(angle) * side - Math.cos(angle) * ahead) / length;
    const p = this.deckFoot, step = 2.55 * Math.min(dt, .05);
    const oldX = p.x, oldZ = p.z;
    // Resolve each axis independently so walking into the rail or mast slides along it.
    if (walkableDeck(p.x + dx * step, p.z)) p.x += dx * step;
    if (walkableDeck(p.x, p.z + dz * step)) p.z += dz * step;
    p.y = deckHeight(p.x, p.z);
    this.deckWalkSpeed = Math.hypot(p.x - oldX, p.z - oldZ) / dt;
    if (this.deckWalkSpeed > 0) this.deckHeading = Math.atan2(p.x - oldX, p.z - oldZ);
  }

  private keepSlimeOnBoat() {
    const {slime} = this.deps;
    if (this.mode === 'fishing') this.seat.set(-1.12, 0.98, -1.63);
    else if (this.mode === 'deck') this.seat.copy(this.deckFoot);
    else this.seat.set(0.05, 1.29, -2.68);
    this.boatGroup.localToWorld(this.seat);
    this.hullNormal.set(0, 1, 0).applyQuaternion(this.boatGroup.quaternion);
    slime.attachDeck([this.seat.x, this.seat.y, this.seat.z], [this.hullNormal.x, this.hullNormal.y, this.hullNormal.z]);
    slime.grounded = true;
    slime.swimming = false;
    const heading = this.boatYaw + (this.mode === 'deck' ? this.deckHeading : 0);
    slime.forward = [Math.sin(heading), 0, Math.cos(heading)];
    const speed = this.mode === 'deck' ? this.deckWalkSpeed : 0;
    slime.velocity = [slime.forward[0] * speed, 0, slime.forward[2] * speed];
  }
  private lessonDistance=0;
  private lessonTurn=0;
  private lessonBraked=false;
  private updateBoatControl(run: Voyage, dt: number) {
    const steering = this.mode === 'boat';
    const fwd = steering ? Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS')) : 0;
    const turn = steering ? Number(this.keys.has('KeyA')) - Number(this.keys.has('KeyD')) : 0;
    const dy = turn * 1.08 * dt;
    run.yaw += dy;
    this.boatYaw = run.yaw;
    this.deps.slime.yaw += dy;
    const depth = SEA_LEVEL - this.bed(run.x, run.z);
    const windMul = fwd > 0 ? tailwindFactor(run.yaw) : 1;
    const target = fwd * (fwd < 0 ? 4 : Math.min(27, Math.max(5, depth * 2.8) * windMul));
    const before=this.boatSpeed;
    this.boatSpeed = approachSailingSpeed(before, target, dt);
    for (let i = this.supplyCrates.length - 1; i >= 0; i--) {
      const c = this.supplyCrates[i];
      c.mesh.position.y = this.waveHeightAt(c.x, c.z) + 0.15;
      c.mesh.rotation.y += dt * 0.9;
      if (Math.hypot(run.x - c.x, run.z - c.z) < 9.5) {
        run.ammo += 4;
        run.cargo += 6;
        addItem(this.deps.life, 'prod-pearl', 1);
        record(this.deps.life, 'prod-pearl', 1);
        c.mesh.removeFromParent();
        c.mesh.geometry.dispose();
        this.supplyCrates.splice(i, 1);
        this.deps.save();
        this.deps.toast('📦 打捞海上补给箱！炮弹 +4 · 货箱 +6🐚 · 珍珠 ×1！', 3000);
      }
    }
    if(steering&&Math.abs(before)>1&&this.lessonTurn<.22){
      this.lessonTurn+=Math.abs(dy);
      if(this.lessonTurn>=.22)reportLesson(this.deps.life,'turn');
    }
    if(!this.lessonBraked&&fwd<0&&before>1&&this.boatSpeed<before){
      this.lessonBraked=true;reportLesson(this.deps.life,'brake');
    }
    const fx = Math.sin(run.yaw),
      fz = Math.cos(run.yaw);
    const nx = run.x + fx * this.boatSpeed * dt,
      nz = run.z + fz * this.boatSpeed * dt;
    const end = this.boatSpeed < 0 ? -3.7 : 4.1;
    if (this.hullClear(nx + fx * end, nz + fz * end) && this.hullClear(nx,nz)) {
      if(steering&&this.lessonDistance<10){
        this.lessonDistance+=Math.hypot(nx-run.x,nz-run.z);
        if(this.lessonDistance>=10)reportLesson(this.deps.life,'sail');
      }
      run.x = nx;
      run.z = nz;
    } else this.boatSpeed = 0;
    this.boatPos.set(run.x, SEA_LEVEL, run.z);
  }

  private updateDivingControl(t: number, dt: number, bedY: number, surfaceY: number) {
    const {slime, life, toast, save} = this.deps;
    this.ensureDiveTreasures();
    slime.jumps = 0;
    slime.umbrella.cancel(true);
    slime.swimming = true;
    slime.submerged = true;

    const ascend = this.keys.has('Space');
    const descend = this.keys.has('KeyC') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const desiredVy = ascend ? 3.8 : descend ? -3.8 : 0.0;
    slime.velocity[1] += (desiredVy - slime.velocity[1]) * (1 - Math.exp(-dt * 9.5));
    slime.position[1] = Math.max(bedY + 0.04, Math.min(surfaceY - 0.16, slime.position[1]));

    const drainRate = slime.element === 0 ? 1.5 : 3.0;
    this.diveOxygen = Math.max(0, this.diveOxygen - drainRate * dt);
    const dayKey = beijingDay();
    const [sx, sy, sz] = slime.position;
    for (const tr of this.diveTreasures) {
      const recKey = 'dive-loot-' + tr.id + '-' + dayKey;
      const taken = (life.records[recKey] ?? 0) > 0;
      tr.mesh.visible = !taken;
      tr.mesh.rotation.y = t * 1.4;
      tr.bubble.rotation.y = -t * 0.8;
      if (Math.hypot(sx - tr.x, sz - tr.z) < 2.2 && sy < tr.y + 4.8) {
        if (this.diveOxygen < 92) {
          this.diveOxygen = 100;
          this.diveOxygenWarned = false;
          toast('🫧 触碰海底气泡柱，氧气已补满！', 1800);
        }
      }
      if (!taken && Math.hypot(sx - tr.x, sy - tr.y, sz - tr.z) < 2.3) {
        life.records[recKey] = 1;
        addItem(life, tr.item, 1);
        record(life, tr.item, 1);
        changeShells(life, tr.shells, 'earn', 'marine');
        addHomeXp(life, 14);
        save();
        toast(`🪸 海底寻宝收获！获得珍品 ×1 +${tr.shells}🐚（气泡柱已为你补满氧气）`, 3200);
        this.diveOxygen = 100;
        this.diveOxygenWarned = false;
      }
    }
    if (this.diveOxygen < 25 && !this.diveOxygenWarned) {
      this.diveOxygenWarned = true;
      toast('🫧 氧气偏低！游向发光气泡柱续气，或按空格浮出水面', 2400);
    }
    if (this.diveOxygen <= 0) {
      this.diveOxygen = 100;
      this.diveOxygenWarned = false;
      toast('🫧 换气时间到，温柔浮回海面～', 2200);
      this.exitDiving(false);
      return;
    }

    // Auto-surface cleanly onto the waves when ascending up to the waterline OR swimming onto shallow sand
    if ((ascend && slime.position[1] >= surfaceY - 0.26) || surfaceY - bedY < 0.42) {
      this.diveOxygen = 100;
      this.diveOxygenWarned = false;
      this.exitDiving(false);
    }
  }

  dispose() {
    window.removeEventListener('keydown', this.keyDownFn, true);
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('keyup', this.keyUpFn);
    this.deps.ctx.ocean?.endVoyageWake();
    this.flight.dispose();
    this.gates.dispose();
    this.controls.dispose();
    this.islands.dispose();
    this.ship.dispose();
    this.rival.dispose();
    this.sea.dispose();
    this.marineLife.dispose();
    this.ecology.dispose();
    this.reef.dispose();
    this.boatGroup.removeFromParent();
    this.berthBeacon.removeFromParent();
    for (const r of this.berthOwned) r.dispose();
    this.angling.dispose();
  }
}
