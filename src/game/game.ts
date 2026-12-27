import {fairy,detailedSound} from '../audio/fairy';
import {AnimalPlay} from '../home/animal-play/runtime';
import {post as whalePier,nameOf} from '../whale-post/book';
import {Holiday} from '../home/islands/glass/holiday/manager';
import {Nocturne} from '../home/islands/glass/nocturne';
import {WhalePost,chime} from '../whale-post/runtime';
import {islandAnchors} from '../home/anchors';
import {giftStarterSeeds} from '../life/farming';
import {hasBuff} from '../life/cooking';
import {createBoostControl} from '../meadow/boost';
import {meadowFrame} from '../meadow/panel';
import {riverDistance} from '../home/waterway';
import {ExplorationAudio} from '../audio/exploration';
import {playCombatCue,playCue,playAccent} from '../audio/effects';
import type {Island} from '../audio/score';
import {coastMargin,voyageMaps} from '../home/islands/outer/maps';
import {islandMargin} from '../home/islands/cangque/island';
import {collectTerritoryRects,territoryBoxSDF,coastBeachWeight,coastExtensionAt} from '../world/island-coast';
import {MagicRuntime} from '../magic/runtime';
import {MagicEnvironment} from '../magic/environment';
import {dailyLocations,SHARD_SHELLS,SHARD_COUNT,GATE_SHELLS} from './home-rewards';
import {seasonNames,weatherNames,weatherMode} from '../home/climate';
import {SlimeCharacter} from '../slime/character';
import type {SwingAreaEvent} from '../slime/combat';
import type {FluidVolume,GroundSurface} from '../slime/world';
import {type Box,Vec} from '../slime/types';
import {HanluVisits} from '../home/hanlu-visits';
import {houseLot} from '../home/ninglu-layout';
import {Homestead,HOUSE} from '../home/homestead';
import {SportsPark} from '../home/sports-park';
import {TerraceMill} from '../home/terrace-mill';
import {SportsSession} from '../home/sports-session';
import {DuckHop} from '../home/duck-hop/runtime';
import {Neighborhood} from '../home/neighbors/runtime';
import {HistoryVisitors} from '../home/people/visitors';
import {HistoryMap,type MapMarker} from '../home/people/map';
import {IslandAnchors} from '../home/anchor-field';
import {HistoryDuel} from '../home/people/duel';
import {IslandForms} from '../home/forms/island';
import {beginPractice,finishPractice} from '../life/people';
import {bindSportSite} from '../world/expansion';
import {BiomePreserves} from '../home/biome-preserves';
import {CompanionPanel} from '../ui/companion-panel';
import {settleRest} from '../life/companion-care';
import {HomeOrchard} from '../home/orchard';
import {buildHomeWorld} from '../world/home-world';
import {inland, WORLD} from '../world/map';
import {buildCoastalCollisionSurfaces, buildOceanFluidVolumes} from '../world/island-coast';
import {buildExpansionSurface, computeExpandedBounds} from '../world/expansion';
import {OceanAdventure} from '../home/ocean-adventure';
import type {BuiltZones} from '../zones';
import {FarmRegistry} from '../zones/farm-registry';
import {LifeUI} from '../ui/life-ui';
import {BuildUI} from '../ui/build-ui';
import {HomeBuilder} from '../home/builder';
import {ensureHome, type ExpandedTile} from '../life/state';
import {Graphics, PRESET_NAMES} from './graphics';
import type {Interactable, PlayerHandle} from '../zones/types';
import {homeSpawn, plazaCenter, portalSlots, spawnYaw,SEA_LEVEL} from '../home/layout';
import {TimePortal} from '../home/portals';
import {PortalParticleField} from '../home/portal-vfx';
import {Lectern, Shards} from '../home/props';
import {bindStudioTerrain,studioTile} from '../home/studio/terrain';
import {WaterFish,lotusPond} from '../home/water-fish';
import {SimPondEcosystem} from '../home/simpond-ai';
import {IslandSecretsRuntime} from '../home/island-secrets';
import {ITEMS} from '../life/catalog';
import {observeFish} from '../life/state';
import {SeaFX} from '../home/sea-fx';
import {GameUI, type SaveManagerSummary} from '../ui/game-ui';
import {takeOuting} from './outing';
import {progressId} from '../../content/daily-modes';
import {gatesFor, gateContains, defaultEntry, gateTitle, gateSummary, journeyFor} from './mode-gates';
import {Save, SAVE_KEY} from './save';
import {installIslandGuide,openLibrary} from '../ui/island-library';
import {installKeepsakes} from '../keepsakes';
import {island} from './island-slot';
import {rewardDay, gameDay, clockMinute} from '../life/clock';
import {ensureCheckIn, recordRoutineAction} from '../life/daily-routine';
import {codexOverview} from '../life/codex';
import {buildAssetSummary} from '../life/home-snapshots';
import {initializeWallet} from '../life/shell-wallet';
import {Showing, resolveShowing} from './schedule';
import {DayId, dayLabel, realToday} from './calendar';
import {days} from '../../content/registry';

import {portable,importPortable} from '../world-atlas/persistence/districts';
import {WorldAtlas} from '../world-atlas/travel/atlas';
import {onLocale as onAtlasLocale} from '../i18n/locale';
import {tr as atlasText} from '../world-atlas/core/catalog';
import {StarTravel} from '../star/travel';
import {arrival,padBoxes} from '../star/pad';

type State = 'loading' | 'title' | 'play' | 'pause' | 'book' | 'guide' | 'door' | 'build' | 'shop' | 'sky' | 'save';
const TITLE_CAM = {pos: [-12, 10, 33] as Vec, target: [8, 1.25, 15] as Vec};

const localDayKey = () => rewardDay();

/** Home = 凝露港. Owns the state machine; the slime, harbour, home builder and UI only talk through here. */
import {SnowRuntime} from '../world/snow/runtime';
import {BuildCoach} from '../journey/design';
import {JourneyDirector} from '../journey/director';
import {goal} from '../journey/guide';
import {L,tx as journeyText} from '../i18n/locale';
import {InvasionDirector} from '../invasion/director';
export class Game {
  readonly wild:InvasionDirector;
  readonly journey:JourneyDirector;
  readonly snow=new SnowRuntime();
  private updateSnow(dt:number){
    const s=this.slime,cover=this.app.director.weather.cover;
    if(this.atlas?.active)return;
    if(cover<.024||this.stars.active||this.state==='title'){this.snow.clear(s);return;}
    const [x,,z]=s.position,islands=this.oceanAdventure?.islands,site=islands?.siteAt(x,z);
    const id=site&&'map' in site?site.map.id:islandMargin(x,z)<100?'cangque':Math.hypot(x,z)<440?'home':'sea';
    this.snow.tick(s,dt,{parent:this.app.ctx.scene,cover,preset:this.graphics.preset,
      district:{id,land:(a,b)=>site?.bed(a,b),grass:site&&'cover' in site?(a,b)=>site.cover(a,b):undefined},
      flying:!!this.oceanAdventure?.flight?.motion||this.state!=='play'||this.sports.active||this.duel.active,
      crunch:l=>this.sound.surface('snow',l)});
  }
  private whale!:WhalePost;
  private holiday!:Holiday;
  private nocturne!:Nocturne;
  readonly atlas:WorldAtlas;
  readonly stars:StarTravel;
  state: State = 'loading'; private panelFrom: State = 'play'; private ui: GameUI; readonly slime: SlimeCharacter; private save = new Save();
  private showing!: Showing; private portals: TimePortal[]; private portalParticles!: PortalParticleField; private lectern: Lectern; private shards: Shards; private fx: SeaFX;
  private zones!: BuiltZones; private graphics!: Graphics; private life: LifeUI; private buildUI!: BuildUI; readonly builder!: HomeBuilder; readonly farmRegistry!: FarmRegistry;
  private focus: {kind: 'portal'; portal: TimePortal} | {kind: 'lectern'} | {kind: 'spot'; spot: Interactable} | null = null;
  private nativeFluids:FluidVolume[];
  readonly cottage:Homestead;
  readonly visits:HanluVisits;
  readonly sportsPark:SportsPark;
  readonly terraceMill?:TerraceMill;
  readonly sports:SportsSession;
  readonly people:HistoryVisitors;
  readonly neighbors:Neighborhood;
  readonly duckHop:DuckHop;
  readonly animalPlay:AnimalPlay;
  readonly historyMap:HistoryMap;
  readonly anchors:IslandAnchors;
  readonly duel:HistoryDuel;
  readonly forms:IslandForms;
  readonly preserves:BiomePreserves;
  readonly companions:CompanionPanel;
  private guideFromCompanions=false;
  private lastCareSave=0;
  private currentExpansions: ExpandedTile[] = [];
  private coastalSurfaces: GroundSurface[] = [];
  private oceanBuoyancy = true;
  private oceanAdventure!: OceanAdventure;
  private fish:WaterFish;
  private pondLife:SimPondEcosystem;
  private secrets!:IslandSecretsRuntime;
  private waterImpact=0;
  private sound=new ExplorationAudio();
  private soundRects=collectTerritoryRects();
  private soundElapsed=0;
  private heardUmbrella=false;
  private heardCling=false;
  private climbDistance=0;
  private bubbleAt=0;
  private audioIsland:Island|'palace'|'cliff'|null='home';
  private soundWet=false;
  private shardLayoutDirty=false;
  readonly orchard: HomeOrchard;
  private builderBoxes: Box[] = [];
  private orchardBoxes: Box[] = [];
  private hudTimer = 0; private doorLatch = new Set<number>(); private T: any;

  constructor(private app: any) {
    if(giftStarterSeeds(this.save.data.life))this.save.write();
    const ctx = app.ctx; this.T = ctx.THREE;
    const climate=app.director;
    climate.mode=weatherMode(this.save.data.homeWeather);
    climate.setTime(this.save.data.homeClockMinute);
    this.ui = new GameUI({
      openSky:()=>this.openSky(),getTime:()=>climate.minute,
      setTime:minute=>{climate.setTime(minute);this.save.data.homeClockMinute=climate.minute;this.save.write();},
      weather: mode => {climate.mode=mode; this.save.data.homeWeather=mode;this.save.write();},
      getWeather: () => climate.mode,
      start: () => this.start(), resume: () => this.resume(true), pause: () => this.pauseGame(), openBook: () => this.openBook(), openGuide: () => this.openGuide(), openDex: () => this.toggleDex(true), openSave: () => this.openSaveManager(), closePanel: () => this.closePanel(true),
      islandBook:()=>this.showIslands(),
      photos:()=>this.keepsakes?.open(true),
      canSplit:()=>this.state==='play'&&!this.slime.humanoid&&!this.atlas?.active&&!this.stars?.active&&
        !this.slime.inputLock&&!this.builder.active&&this.oceanAdventure.mode==='idle'&&!this.wild.fighting&&!this.sports.active,
      islandSplit:recall=>{
        if(this.state!=='play'||this.slime.humanoid||this.atlas?.active||this.stars?.active||!this.slime.magicInputAvailable)return;
        if(recall)this.slime.recallSplits();else this.slime.fire();
      },
      exportSave: () => this.exportSaveFile(),
      importSave: text => this.importSaveFile(text),
      restoreBackup: () => this.restoreSaveBackup(),
      resetSave: () => this.resetAllSave(),
      showDay: id => this.showDay(id), showToday: () => this.showDay(null), respawn: () => this.respawn(), quality: q => { this.graphics.set(q); if(this.slime.mobileBody)this.ui.toast(journeyText(q==='auto'?L('移动端 · 轻量模型 · 目标 30 帧','Mobile · Lightweight model · Target 30 FPS'):L('移动端 · 轻量模型','Mobile · Lightweight model')),2200); this.save.data.quality = q; try{localStorage.setItem('slimefable.island.quality',q)}catch{} this.save.write(); },
      toTitle: () => this.toTitle(), go: id => this.go(id),
      toggleBuild: () => this.toggleBuildMode(),
      openOrchard: () => {
        if (this.orchardPlaying()) {
          this.orchard.update(0, true);
          this.orchard.open();
        }
      },
      interact: () => this.useFocusedSpot(),
      onQuickMenuChange: (open, restore = true) => this.slime.setMenuPointer('quickMenu', open, restore),
    });
    ctx.camera.position.fromArray(TITLE_CAM.pos); ctx.controls.target.fromArray(TITLE_CAM.target); ctx.controls.update();
    // plaza pieces exist before the bake so their meshes become part of the height field
    this.portals = portalSlots.map(s => new TimePortal(ctx, s));
    this.portalParticles = new PortalParticleField(portalSlots);
    ctx.scene.add(this.portalParticles.points);
    this.lectern = new Lectern(ctx);
    this.life = new LifeUI(); this.life.show(false);
    this.farmRegistry = new FarmRegistry({
      magicContext: ctx,
      T: ctx.THREE,
      scene: ctx.scene,
      life: this.save.data.life,
      toon: (c, o) => ctx.mats.toon(c, o),
      save: () => this.save.write(),
      dayKey: () => localDayKey(),
      openSeedPicker: (_plotId, onPick) => this.openSeedPicker(onPick),
      onSaveChange: () => this.life.refresh(this.save.data.life),
    });
    ctx.magicCropAt=(x:number,z:number)=>this.farmRegistry.containsSoil(x,z)||!!ctx.magicWheatAt?.(x,z);
    const home = buildHomeWorld(ctx, this.save.data.life, () => this.save.write(), {
      hud: this.life,
      historyDay: () => this.showing?.isToday && this.showing.shown.chapters.some(c => c.status === 'web'),
      openSeedShop: () => this.openSeedShop(),
      openSeedPicker: (_plotId, onPick) => this.openSeedPicker(onPick),
      farmRegistry: this.farmRegistry,
      dayKey: () => localDayKey(),
    }), world = home.world;
    this.zones = home.zones;
    const mill=this.zones.roots.find(r=>r.name==='zone-farm')?.getObjectByName('garden-watermill');
    if(mill){
      this.terraceMill=new TerraceMill(mill,this.save.data.life,()=>{
        this.save.write();this.life.refresh(this.save.data.life);
      },ctx.pipeline);
      world.boxes.push(...this.terraceMill.scenery.boxes);
      world.fluids?.unshift(...this.terraceMill.scenery.fluids);
      home.footprints.push(...this.terraceMill.scenery.footprints);
      this.zones.interactables.push(...this.terraceMill.spots);
      ctx.millMagic=(kind,point,radius)=>{
        if(!this.atlas?.active&&!this.stars?.active)this.terraceMill?.magic(kind,point,radius);
      };
    }
    this.cottage=new Homestead(ctx,this.save.data.life);
    this.sportsPark=new SportsPark(ctx,this.save.data.life,c=>this.sports.open(c));
    world.boxes.push(...this.sportsPark.boxes);home.footprints.push(...this.sportsPark.footprints);
    world.boxes.push(...this.cottage.boxes);
    home.footprints.push({id:'native-personal-cottage',itemId:'build-huizhou',x:HOUSE.x,y:HOUSE.y,z:HOUSE.z-.12*HOUSE.scale,yaw:0,scale:1,nativeFootprint:houseLot});
    this.preserves=new BiomePreserves(ctx,this.save.data.life,()=>this.save.write(),s=>this.ui.toast(s,3500));
    // Keep only inland river/lake fluids as base; outer ocean fluids are dynamically composed with expansions & diving
    this.nativeFluids=(world.fluids??[]).filter(f=>f.min[0]>=WORLD.min[0]-1&&f.max[0]<=WORLD.max[0]+1&&f.min[1]>=WORLD.min[1]-1&&f.max[1]<=WORLD.max[1]+1);
    this.fx = new SeaFX(ctx);
    this.fish=new WaterFish(ctx.scene,id=>{
      if(!observeFish(this.save.data.life,id))return;
      this.save.write();this.life.refresh(this.save.data.life);
      this.ui.toast(`发现${ITEMS[id].name} · 已收入农鱼图鉴（B）`,3000);
    });
    this.fish.sync(ensureHome(this.save.data.life).expansions);
    this.pondLife = new SimPondEcosystem(ctx.scene);
    this.secrets = new IslandSecretsRuntime({
      scene: ctx.scene,
      life: this.save.data.life,
      save: () => { this.save.write(); this.life.refresh(this.save.data.life); },
      toast: (msg, ms) => this.ui.toast(msg, ms ?? 3200),
      onFloatText: (pos, text, color) => this.slime?.spawnFloatingText(pos, text, color, 1.15),
      weather: () => ({rain: this.app.director.weather.rain, night: (ctx.U.uSun?.value ?? 1) < 0.25}),
    });
    world.boxes.push(...this.secrets.boxes);
    // 3 ARPG elemental training dummies at the open park lawn for testing E/R/Q skills & 11 reactions
    const trainingTargets: Vec[] = [
      [10.2, inland(10.2, 48.0), 48.0],
      [13.0, inland(13.0, 48.8), 48.8],
      [11.5, inland(11.5, 51.4), 51.4],
    ];
    this.slime = new SlimeCharacter(ctx, {
      world, spawn: homeSpawn, ui: false, trainingTargets, showCollisionBoxes: false, title: '凝露港', homeDash: true,
      elementCombat:true,onCombatCue:playCombatCue,
      onAction:action=>{if(action!=='jump'||!this.slime.humanoid)playCue(action);this.journey?.action(action)},
      onUpdraft:()=>playCue('updraft'),
      onRecall:()=>{playAccent('recall');this.journey?.action('recall')},
      onFire:()=>{playCue('shot');this.journey?.action('clone')},
      onPracticeHit:(basic,el,id,air,step)=>this.journey?.practice(basic,el,id,air,step),
      onNativeCast:()=>this.journey?.action('spell'),
      onSwitch:id=>{playAccent('shift');this.journey?.switched(id)},
      createMagic: actor => new MagicRuntime(actor, owner => new MagicEnvironment(owner)),
      rescueGroundAt:(x,z)=>x>=WORLD.min[0]&&x<=WORLD.max[0]&&z>=WORLD.min[1]&&z<=WORLD.max[1]
        ?this.slime.world.terrain(x,z)??undefined:this.oceanAdventure?.islands.siteAt(x,z)?.cityFloor(x,z),
      onToast: text => this.ui.toast(text, 2200),
      onReady: () => this.ready(),
      onLand: (speed, swimming) => {
        if(swimming && speed>1.2)this.waterImpact=speed;
        if(!swimming && !this.slime.humanoid && this.state==='play' && speed>1.2 && !this.sports?.active && !this.duel?.active)
          playCue('land',Math.min(1.2,speed/7));
      },
      onElementAttack: ev => this.handleElementAttack(ev),
      buffBonus: () => {
        const life = this.save.data.life, now = Date.now();
        return {
          moveSpeed: (hasBuff(life, 'move_speed', now) ? 1.12 : 1)*(this.animalPlay?.boost??1),
          glideLift: hasBuff(life, 'glide_lift', now) ? 1.25 : 1,
          combatBoost: hasBuff(life, 'combat_boost', now) ? 1.15 : 1,
        };
      },
      primarySceneryContact:(from,to,radius,limit)=> (this.atlas?.local?.farms??this.farmRegistry).primaryContact(from,to,radius,limit),
    }).attach();
    ctx.pipeline.waterBed=(x:number,z:number)=>this.slime.world.terrain(x,z)??inland(x,z);
    this.slime.arm=4.8;
    this.sports=new SportsSession({ctx,slime:this.slime,life:this.save.data.life,day:localDayKey,
      save:()=>{this.save.write();this.life.refresh(this.save.data.life);},
      splash:(x,z,y)=>this.fx.splash([x,y,z],2.5,y)});
    this.save.write();
    this.slime.oceanWaveSampler=(x,z,t)=>this.sampleOceanWave(x,z,t);
    this.ui.bindCharacter(this.slime);
    ctx.reflectActor=(renderer:any,camera:any,target:any)=>{
      if(this.slime.running&&!this.slime.humanoid)this.slime.renderer.renderReflection(renderer,camera,target);
    };
    ctx.weatherBlocked=()=>{
      const eye=ctx.camera.position;
      return this.cottage.inside||eye.y<(this.slime.world.fluid(eye.x,eye.z)??-Infinity);
    };
    ctx.rainSurface=(x:number,z:number)=>{
      const world=this.slime.world;
      const solid=world.support(x,z,Infinity,true)??ctx.groundY(x,z);
      const water=world.fluid(x,z);
      if(water!==null && water>solid+.008){
        const wave=this.sampleOceanWave(x,z);
        return {height:wave?wave.seaLevel+wave.height:water,water:true};
      }
      return {height:ctx.grassField.rainHeight(x,z,solid),water:false};
    };
    ctx.rainBody=()=>{
      const s=this.slime, frame=s.latest;
      if(!s.running || !frame?.count || frame.generation!==s.generation || !frame.centers[0])return null;
      const g=s.renderer.geometry;
      return {positions:g.attributes.position.array, clusters:g.attributes.cluster.array,
        count:g.drawRange.count,center:frame.centers[0],radii:frame.radii[0],offset:s.surfaceOffset(),generation:s.generation};
    };

    this.buildUI = new BuildUI({
      studio: (action, value) => {
        if (action === 'help') this.openGuide('building');
        else this.builder.studioAction(action, value);
      },
      openOrchardHelp: () => this.openGuide('orchard'),
      setTool: tool => this.builder.setTool(tool),
      restore: redo => this.builder.restore(redo),
      transform: scale => this.builder.transform(scale),
      selectItem: id => this.builder.selectItem(id),
      toggleDemolish: () => this.builder.setDemolish(!this.builder.demolishMode),
      applyPreset: id => this.builder.applyPreset(id),
      setExpandMode: on => this.builder.setExpandMode(on),
      selectFrontierSlot: id => this.builder.selectFrontierSlot(id),
      selectExpansionTheme: th => this.builder.selectExpansionTheme(th),
      toggleSandboxFreeExpand: () => this.builder.toggleSandboxFreeExpand(),
      confirmExpand: () => this.builder.confirmExpand(),
      setVoxelMode: on => this.builder.setVoxelMode(on),
      selectVoxelBlock: id => this.builder.selectVoxelBlock(id),
      setVoxelTint: hex => this.builder.setVoxelTint(hex),
      selectVoxelBlueprint: id => this.builder.selectVoxelBlueprint(id),
      saveVoxelBlueprint: () => this.builder.saveCurrentVoxelBlueprint(),
      saveSnapshot: name => this.builder.saveSnapshot(name),
      restoreSnapshot: id => this.builder.restoreSnapshot(id),
      deleteSnapshot: id => this.builder.deleteSnapshot(id),
      exit: () => this.toggleBuildMode(false),
    });

    // The farm sign has two posts across the old sample ramp. Reserve its actual
    // footprint, using the gate category for the builder's solid exclusion.
    home.footprints.push({id:'native-terrace-sign',itemId:'build-moon-gate',x:-33,y:0,z:8,yaw:-Math.PI/2,scale:.6,nativeFootprint:{width:2,depth:.24,name:'梯田农场路牌'}});
    this.builder = new HomeBuilder({
      ctx,
      life: this.save.data.life,
      nativeFootprints: home.footprints,
      souvenirs: () => this.save.data.souvenirs,
      dayKey: () => localDayKey(),
      mmdd: () => this.showing?.shown?.day ?? realToday().id,
      env: () => ({
        season: this.app.director.sky.season,
        weather: this.app.director.target,
        hour: Math.floor((this.app.director.minute ?? clockMinute()) / 60),
        historyDay: !!(this.showing?.isToday && this.showing.shown.chapters.some(c => c.status === 'web')),
      }),
      ground: (x, z) => this.slime.world.terrain(x, z),
      fluid: (x, z) => this.slime.world.fluid(x, z),
      livingSite:{
        teaGuest:turn=>this.neighbors?.borrowTeaGuest(turn),
        day:()=>localDayKey(),
        boxes:()=>this.slime.world.boxes,
        hour:()=>Math.floor((this.app.director.minute??clockMinute())/60),
        setHour:h=>{this.app.director.setTime(h*60);this.save.data.homeClockMinute=h*60},
        enabled:()=>this.state==='play'&&!this.stars?.active&&!this.atlas?.active&&this.oceanAdventure?.mode==='idle'&&!this.sports?.active&&!this.duel?.active
      },
      animalObstacles: (x,z) => this.oceanAdventure?.animalObstacles(x,z) ?? this.slime.world.boxes,
      snow: this.snow,
      animalGround: (x,z) => {
        const world=this.slime.world,terrain=world.terrain(x,z);
        return terrain===null?null:world.support(x,z,terrain-.10,true);
      },
      syncCollision: boxes => {this.builderBoxes = boxes; this.syncHomeBoxes();},
      syncExpansions: exps => this.syncExpansions(exps),
      farmRegistry: this.farmRegistry,
      openMuseum: () => this.openDexTab('museum'),
      teleport: pos => this.slime.teleport(pos),
      onFloatText: (pos, text, color) => this.slime.spawnFloatingText(pos, text, color, 1.1),
      save: () => this.save.write(),
      toast: (t, ms) => this.ui.toast(t, ms),
      onChange: () => {
        this.buildUI.show(this.builder.active, this.save.data.life, this.builderUIState());
        this.life.refresh(this.save.data.life);
      },
    });

    this.orchard = new HomeOrchard({
      ctx, slime: this.slime, life: this.save.data.life,
      openHelp: () => this.openGuide('orchard'),
      save: () => { this.save.write(); this.life.refresh(this.save.data.life); },
      toast: (msg, ms) => this.ui.toast(msg, ms),
      onBoxes: boxes => {
        this.orchardBoxes = boxes;
        this.syncHomeBoxes();
        this.builder.syncGrassExclusionMask();
      },
    });
    ctx.anglingHour=()=>Math.floor((this.app.director.minute??clockMinute())/60);
    ctx.anglingSupport=(x:number,z:number)=>this.slime.world.support(x,z,Infinity,true);
    this.player = this.makePlayer();
    this.wild=new InvasionDirector(this);
    this.stars=new StarTravel(ctx,this.slime,this.save,on=>{this.sound.travel(on,'stars');this.forms?.setTravelling(on)},{
      ui:this.ui,build:this.buildUI,map:()=>this.historyMap,controls:()=>this.forms.controls,
      journal:tab=>tab==='fish'?this.openDexTab(tab):this.openDexTab(),reading:()=>this.life.dexOpen,close:()=>this.closeDex(false),refresh:()=>this.refreshHud(),
    },id=>this.sound.setDestination(id));
    this.syncHomeBoxes(false);
    this.oceanAdventure = new OceanAdventure({
      post:()=>this.whale?.open?()=>this.whale.arrive():undefined,
      stars:direct=>{
        if(direct){this.slime.teleport([...arrival]);this.slime.yaw=0;this.ui.toast('摘星发射台 · 靠近星芽号按 F 登舱',3000)}
        else{this.historyMap.track('star-pad');this.ui.toast('跟随地面光点前往摘星发射台',3000)}
      },
      ctx,
      slime: this.slime, snow: this.snow,
      life: this.save.data.life,
      lifeUI: this.life,
      save: () => this.save.write(),
      toast: (msg, ms) => this.ui.toast(msg, ms),
      getExpansions: () => this.currentExpansions,
      isHistoryDay: () => !!(this.showing?.isToday && this.showing.shown.chapters.some(c => c.status === 'web')),
      isPlaying: () => this.state === 'play' && !this.duel?.active && !this.nocturne?.open && !this.people?.panel.open && !this.historyMap?.open,
      refreshOceanWorld: () => this.applyDynamicWorld(),
      setOceanSurfaceBuoyancy: enabled => {
        this.oceanBuoyancy = enabled;
        this.applyDynamicWorld();
      },
      openMap: () => this.historyMap?.show(),
      trackDock: () => {
        this.historyMap?.track('harbor-dock');
        this.ui.toast('已标出柳岸码头路线 · 跟随地面光点前往乘船', 3200);
      },
      getTrackedIsland: () => this.historyMap?.trackedRegion ?? null,
    });
    ctx.magicIsland=this.oceanAdventure.islands.magicSite;
    const near=()=>Math.hypot(this.slime.position[0]-HOUSE.x,this.slime.position[2]-HOUSE.z)<9;
    this.companions=new CompanionPanel({sync:()=>this.save.syncFromStorage(),life:this.save.data.life,biomes:this.preserves,ranch:this.builder.ranch,near,
      help:()=>{this.guideFromCompanions=true;this.openGuide('companions');},
      position:()=>this.slime.position,change:()=>{this.save.write();this.builder.ranch.sync();this.life.refresh(this.save.data.life);},
      furniture:()=>{this.cottage.sync();this.syncHomeBoxes();},toast:s=>this.ui.toast(s,3500),lock:on=>{this.slime.setMenuPointer('companions',on);this.slime.inputLock=on||!!this.oceanAdventure.companionDeck;if(on)this.slime.keys.clear();}});
    window.addEventListener('home-companions',()=>{this.closeDex(false);this.companions.open();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.save.write();});
    window.addEventListener('pagehide',()=>this.save.write());
    window.addEventListener('pagehide', () => this.slime.magic?.endExploration());
    (window as any).__ocean = this.oceanAdventure;
    this.graphics = new Graphics(ctx, this.slime, this.zones.roots); this.graphics.set(this.save.data.quality);
    ctx.adjustMobile=()=>this.graphics.adjustMobile();
    const life=this.save.data.life;
    const changed=()=>{this.save.write();this.life.refresh(life);};
    const makeLock=(menu:'people'|'map')=>{
      let beforeLock=false,locked=false;
      return (open:boolean)=>{
        if(locked===open)return;
        if(open)beforeLock=this.slime.inputLock;
        locked=open;
        this.slime.inputLock=open||beforeLock;
        this.slime.setMenuPointer(menu,open);this.slime.keys.clear();
      };
    };
    this.terraceMill?.bindLock(makeLock('people'));
    this.visits=new HanluVisits({scene:ctx.scene,life,position:()=>this.slime.position,
      furniture:this.cottage.furnitureBoxes,lock:makeLock('people'),save:()=>this.save.write()});
    this.duel=new HistoryDuel({slime:this.slime,
      beginMatch:id=>{const seq=beginPractice(life,id);changed();return seq;},
      finishMatch:(id,seq,won)=>{const amount=finishPractice(life,id,seq,won);recordRoutineAction(life,'people_duel');changed();return amount;}});
    ctx.historyDuelActive=()=>this.duel.active;
    this.duckHop=new DuckHop(ctx.scene,this.slime,this.builder.ranch,life,()=>this.save.write().ok);
    this.animalPlay=new AnimalPlay(ctx.scene,this.slime,life,this.builder,ctx.camera,()=>this.save.write().ok,
      ()=>this.ui.immersive||this.journey?.intro.hidden||!!this.save.data.journey?.choices['learn/quiet']?.value);
    this.neighbors=new Neighborhood({scene:ctx.scene,slime:this.slime,player:this.player,life,
      save:()=>this.save.write(),low:()=>this.graphics.preset==='low'||!!this.slime.mobileBody,
      hour:ctx.anglingHour,climate:this.app.director});
    ctx.neighborEvent=this.neighbors.event;
    ctx.neighborKiteHold=this.neighbors.kiteHold;
    this.people=new HistoryVisitors({scene:ctx.scene,slime:this.slime,life,ocean:this.oceanAdventure,swing:ctx.companionSwing,
      low:()=>this.graphics.preset==='low',save:changed,toast:text=>this.ui.toast(text,2600),lock:makeLock('people'),duel:(p,el)=>this.duel.open(p.id,el)});
    this.forms=new IslandForms({slime:this.slime,scene:ctx.scene,camera:ctx.camera,renderer:ctx.renderer,daylight:ctx.U.uDaylight,
      shoePrint:side=>this.snow.shoePrint(this.slime,side),
      life:()=>this.save.data.life,seed:()=>String(this.save.data.meta?.createdAt??0),
      save:()=>{this.save.write();this.life.refresh(this.save.data.life);},sync:()=>{this.save.syncFromStorage();},
      toast:t=>this.ui.toast(t,3000),
      available:()=>this.state==='play' && this.slime.mode==='play' && !this.life.dexOpen && !this.ui.quickMenuOpen &&
        !this.historyMap?.open && !this.people.panel.open && !this.companions.visible && !this.slime.inputLock,
      special:()=>this.state==='build'||this.sports.active||this.duel.active||this.oceanAdventure.mode!=='idle'||
        !!this.oceanAdventure.flight.motion||!!this.oceanAdventure.companionDeck||this.oceanAdventure.angling.active||
        !!ctx.companionSwing?.rider||!!this.slime.ridePlane||this.orchard.state.mode!=='idle',
      occupied:(x,z)=>this.sportsPark.courts.some(c=>Math.abs(c.x-x)<c.w/2+5&&Math.abs(c.z-z)<c.d/2+5)||
        this.portals.some(p=>Math.hypot(p.slot.position[0]-x,p.slot.position[2]-z)<12)||
        this.builderBoxes.some(b=>x>=b.min[0]-3&&x<=b.max[0]+3&&z>=b.min[2]-3&&z<=b.max[2]+3),
    });
    this.anchors=new IslandAnchors({scene:ctx.scene,life,player:()=>this.slime,
      busy:()=>this.state!=='play'||this.duel.active||this.sports.active||!!this.oceanAdventure.companionDeck||!!this.oceanAdventure.flight.motion||this.oceanAdventure.angling.active||this.oceanAdventure.mode!=='idle'||!!this.historyMap?.open||this.slime.inputLock,
      toast:text=>this.ui.toast(text,2300),save:()=>{this.save.write();this.life.refresh(this.save.data.life);}});
    this.syncHomeBoxes(false);
    this.holiday=new Holiday(ctx,life,this.slime,changed,text=>this.ui.toast(text,3500),chime);
    this.nocturne=new Nocturne(ctx,life,changed,makeLock('people'),chime,text=>this.ui.toast(text,2600));
    this.whale=new WhalePost(ctx.scene,{life,slime:this.slime,save:changed,sound:chime,
      toast:(msg,ms)=>this.ui.toast(msg,ms),sync:()=>this.syncHomeBoxes(false),boost:()=>this.whale.boost(),
      preparePier:()=>this.oceanAdventure.preparePostalPier(),track:id=>this.historyMap.track(id),home:()=>this.oceanAdventure.travelTo(this.anchors.byId('home/gate')!)});
    this.historyMap=new HistoryMap({scene:ctx.scene,world:this.slime.world,player:()=>this.slime.position,
      heading:()=>this.oceanAdventure.companionDeck?this.oceanAdventure.shipHeading+Math.PI:Math.atan2(-this.slime.forward[0],-this.slime.forward[2]),
      homeBerth:()=>{const {x,z}=this.oceanAdventure.berth();return [x,SEA_LEVEL,z];},
      canSail:(x,z)=>this.oceanAdventure.hullClear(x,z),
      sailing:()=>!!this.oceanAdventure.companionDeck,available:()=>this.canViewMap(),
      menu:makeLock('map'),markers:()=>this.mapMarkers(),notify:text=>this.ui.toast(text,2400),
      canTravel:id=>this.anchors.unlocked(id)||!!this.whale.destination(id),travel:id=>{
        const site=this.anchors.byId(id),next=this.whale.destination(id);
        if(site)this.oceanAdventure.travelTo(site);
        else if(next===whalePier){if(this.oceanAdventure.mode==='idle'&&!this.oceanAdventure.companionDeck)this.whale.arrive()}
        else if(next&&next.island!=='sea'){
          const [x,y,z]=next.at,base=islandAnchors.find(v=>v.island===next.island&&v.kind==='main')!;
          this.oceanAdventure.travelTo({...base,x,y,z,zh:nameOf(next.id),en:nameOf(next.id),land:next.at,approach:Math.PI/2+next.dir*Math.PI/2});
        }
      }});
    this.historyMap.addStars(()=>this.stars.atlasUI.open(''));
    this.atlas=new WorldAtlas(ctx,this.slime,this.save,this);
    this.forms.visitors=this.wild.root;
    this.ui.dismissKeysHint();
    this.journey=new JourneyDirector({
      scene:ctx.scene,save:this.save,s:this.slime,ui:this.ui,atlas:this.atlas,stars:this.stars,map:this.historyMap,
      native:()=>this.state==='play'&&this.slime.mode==='play'&&!this.slime.humanoid&&!this.slime.inputLock&&
        !this.wild?.busy&&this.canToggleWorldOverlay()&&this.oceanAdventure.mode==='idle'&&!this.oceanAdventure.companionDeck&&
        !this.life.dexOpen&&!this.ui.quickMenuOpen&&this.orchard.state.mode==='idle',
      session:()=>({state:this.state,sport:this.sports.court?.sport,playing:this.sports.active,mode:this.oceanAdventure.mode,
        canDive:this.oceanAdventure.diveAvailable,seaSurface:this.oceanAdventure.atSeaSurface,
        flight:this.oceanAdventure.flight.motion?.phase,fish:this.oceanAdventure.angling.session?.phase??(this.oceanAdventure.angling.active?'aim':undefined),
        building:this.builder.active,buildGuide:this.builder.active?this.buildUI.guideSlot:undefined,reading:this.life.dexOpen,pet:this.companions.visible,
        ally:this.slime.humanoid,manual:this.ui.immersive||this.ui.quickMenuOpen||this.forms.busy||this.duel.active||this.cottage.inside}),
      help:()=>this.openGuide('journey'),focused:()=>!!this.focus||!!this.wild?.canAct,driving:()=>this.oceanAdventure.mode==='boat'&&(this.save.data.life.sailing?.run?.farthest??0)>0,racing:()=>this.sports.court?.sport==='swim',
      summoned:()=>!!this.wild?.pet,react:()=>this.builder.ranch.celebrate(),adopt:()=>this.companions.open('starter'),
      pets:()=>this.companions.open(),build:()=>this.toggleBuildMode(true),
      open:()=>this.openDexTab('journey'),close:()=>this.closeDex(true),
      available:()=>this.state==='play'&&!this.life.dexOpen&&this.canToggleWorldOverlay()&&!this.atlas.loading&&
        (!this.stars.active||this.stars.phase==='walk'&&this.stars.panel.hidden&&!this.stars.inMapView)&&!this.ui.quickMenuOpen&&!this.ui.immersive&&!document.querySelector('dialog[open]')&&
        !this.atlas.book.dialog.open&&!this.atlas.local?.builder.active&&!this.atlas.flying&&!this.atlas.heli&&
        this.oceanAdventure.mode==='idle'&&!this.oceanAdventure.companionDeck&&!this.stars.field?.fight.forms.busy&&this.orchard.state.mode==='idle',
      busy:()=>!!this.wild?.fighting||!!this.atlas.local?.shadows?.playing||!!this.atlas.local?.city?.playing||
        !!this.atlas.local?.ninth?.main.playing||(this.atlas.local?.ninth?.side??-1)>=0||this.atlas.local?.classic?.state==='playing'||
        !this.atlas.active&&!this.stars.active&&(!!this.holiday.here?.hint||!!document.querySelector('.wp-goal:not([hidden])')),
      visit:id=>{const site=islandAnchors.find(v=>v.island===id&&v.kind==='main');if(site)this.oceanAdventure.travelTo(site)},
      markers:()=>this.mapMarkers(),weather:()=>String(this.app.director.target),
      sites:()=>[...this.zones.interactables,...this.farmRegistry.getInteractables(),...this.preserves.spots()],
      daily:()=>gatesFor(this.showing.shown).flatMap((g,i)=>g&&(g.type!=='mode'||g.challenge)?[
        goal('time-gate-'+(i+1),journeyText(gateTitle(g)),journeyText(gateSummary(g)),'porch',!!this.save.data.homeDaily?.gates.includes(i+1))]:[]),
      lead:v=>{this.builder.ranch.journeyTarget=v;}
    });
    window.addEventListener('journey-requests',()=>this.journey.intro.open('orders'));
    const design=new BuildCoach(this.journey,this.builder,this.buildUI.root);
    let receipt=this.save.data.life.wallet?.recent[0];
    ctx.onUpdate((t:number)=>{
      design.frame(t);
      const next=this.save.data.life.wallet?.recent[0];
      if(!next||receipt===next)return;
      receipt=next;
      if(detailedSound()||['build','shard','fish','sport'].includes(next.source))return;
      if(next.kind==='spend')playAccent('ink',.75);
      else if(next.kind==='earn'){
        if(next.source==='anchor')playAccent('wake',.75);
        else fairy('reward',.74);
      }
    });
    this.life.journey=el=>this.journey.journal.mount(el);
    // The atlas and the star renderer bypass garden-stage's normal update hooks.
    ctx.journeyFrame=(t:number,dt:number)=>{
      this.journey.intro.pulse(dt);
      this.journey.frame(t,dt);
    };
    const atlasTab=this.historyMap.addAtlas(atlasText('世界地图册','World atlas'),()=>this.atlas.book.open());
    onAtlasLocale(()=>{atlasTab.textContent=atlasText('世界地图册','World atlas');if(this.atlas.book.dialog.open)this.atlas.book.paint();if(this.atlas.stage)this.atlas.controls()});
    window.addEventListener('history-journal',()=>{if(this.state==='play'&&!this.duel.active&&!this.sports.active){this.closeDex(false);this.people.panel.list();}});
    this.graphics.onAutoChange = p => this.ui.status(`画面有点吃力，已自动调到「${PRESET_NAMES[p]}」画质 · 暂停菜单里可以改`, 3600);
    (window as any).__graphics = this.graphics;
    window.__slime = this.slime; (window as any).__game = this;
    this.shards=new Shards(ctx);this.refreshShards();
    this.shards.onCollect=(spot,n)=>{
      if(!this.save.collectShard(spot.id))return;
      this.journey.action('shard');playCue('shell');
      this.slime.setMood('Happy',1,70);this.life.refresh(this.save.data.life);
      this.ui.toast(`✦ 今日碎片 ${n}/${SHARD_COUNT} · ${spot.hint} · 贝壳 +${SHARD_SHELLS}`);
    };
    const query = new URLSearchParams(location.search);
    const linkedDay = query.get('date') ?? query.get('from')?.split('-')[0];
    this.applyShowing(linkedDay && days[linkedDay] ? linkedDay : this.save.data.selectedDay);
    const boost=createBoostControl(this.save,()=>{
      if(this.atlas?.local){const local=this.atlas.local,spot=local.spot;return spot?.id?.startsWith('home-plot-')?{registry:local.farms,id:spot.id}:undefined}
      const trip=this.stars,f=trip.field;
      if(trip.active){
        const site=f?.nearest;
        if(trip.phase==='walk'&&trip.panel.hidden&&!(trip.native.active&&trip.native.paused)&&!trip.inMapView&&f&&!f.fight.forms.busy&&site?.kind==='农田')return {registry:f.farms,id:f.key(site)};
      }else if(this.orchardPlaying()&&!this.companions.visible&&this.orchard.state.mode==='idle'&&this.focus?.kind==='spot'){
        const spot=this.focus.spot;
        if(this.farmRegistry.interaction(spot.id)===spot)return {registry:this.farmRegistry,id:spot.id};
      }
    },s=>this.stars.active?this.stars.field?.say(s):this.ui.toast(s,2400));
    ctx.updateCropBoost=boost;
    ctx.onUpdate((t: number, dt: number) => {this.update(t,dt);this.journey.intro.pulse(dt);if(this.state==='play'&&!this.atlas.active&&!this.stars.active)this.journey.frame(t,dt);boost();if(!this.stars.active)meadowFrame(ctx.scene,ctx.camera,this.save.data.life,()=>this.save.write(),this.slime,this.forms.cookingActor,undefined,boxes=>{this.kitchenStep=boxes;this.syncHomeBoxes(false)})}); ctx.renderSlime = (pass: any) => {if(this.stars.phase!=='launch')this.slime.render(pass)};
    ctx.renderCombat=(draw:()=>void)=>this.slime.renderCombat(draw);
    this.save.onQuotaWarn = bytes => this.ui.toast(`⚠️ 存档已占用 ${(bytes / 1024).toFixed(0)} KB，建议在暂停菜单导出备份`, 4800,true);
    this.save.onWriteError = err => this.ui.toast(`❌ ${err}`, 4800);
    window.addEventListener('storage', e => {
      if (e.key !== SAVE_KEY) return;
      if (this.save.syncFromStorage()) {
        this.life.refresh(this.save.data.life);
        this.applyShowing();
        this.refreshHud();
      }
    });
    this.keepsakes=installKeepsakes(this);
    this.life.openAppearance=()=>{this.closeDex(false);this.keepsakes.open()};
    this.life.openAchievements=()=>this.showIslands('awards');
    installIslandGuide();
    window.addEventListener('island-library',()=>this.showIslands());
    window.addEventListener('keydown', e => this.key(e));
  }
  private keepsakes:ReturnType<typeof installKeepsakes>;
  private showIslands(start:'awards'|'islands'='islands'){
    if(document.querySelector('dialog[open]'))return;
    this.ui.setQuickMenu(false,false);
    const building=this.builder.active,locked=this.dexLocked;
    if(building)this.builder.suspendInput(true);
    if(this.state==='play'&&!locked)this.setDexLock(true);
    const atHome=!this.atlas.active&&!this.stars.active&&!this.oceanAdventure.flight.motion;
    openLibrary(this.save,start,atHome&&this.canToggleWorldOverlay(),()=>{
      if(building)this.builder.suspendInput(false);
      if(!locked)this.setDexLock(false,false);
    });
  }

  private info() { const today = realToday(); return {ready: this.slime.ready, todayId: today.id, year: today.year, weekday: today.weekday, shown: this.showing.shown, isToday: this.showing.isToday, quality: this.save.data.quality}; }
  private ready() { if (this.state === 'loading') { this.start(); } }
  private titleScreen() { this.ui.title(this.info()); }
  private showingDate = '';
  private applyShowing(selected = this.save.data.selectedDay) {
    this.showingDate = gameDay();
    this.showing = resolveShowing(selected);
    const gates = gatesFor(this.showing.shown);
    this.portals.forEach((p, i) => {
      const g = gates[i];
      const complete = g?.type === 'story' ? g.stories.every(c => this.save.data.completed.includes(c.id)) && g.archive.every(m=>this.save.data.completed.includes(m.saveId)) :
        !!g?.challenge && this.save.data.completed.includes(g.challenge.saveId);
      p.setGate(g, complete);
    });
    this.ui.stampDay(String(Number(this.showing.today.slice(2))));
  }

  private dexLocked = false;
  private dexBeforeLock = false;
  private setDexLock(open: boolean, restore = true) {
    if (this.dexLocked === open) return;
    if (open) this.dexBeforeLock = this.slime.inputLock;
    this.dexLocked = open;
    this.slime.inputLock = open || this.dexBeforeLock || !!this.oceanAdventure?.companionDeck;
    this.slime.setMenuPointer('dex', open, restore);
    this.slime.keys.clear();
  }
  private canToggleWorldOverlay() {
    return !this.forms?.busy && !this.duel?.active && !this.sports?.active && !this.oceanAdventure?.angling.active &&
      !this.oceanAdventure?.flight.motion && !this.nocturne?.open && !this.people?.panel.open && !this.historyMap?.open &&
      !this.companions?.visible && !this.app.ctx.companionSwing?.rider;
  }
  private openSky(){
    this.ui.setQuickMenu(false, false);
    if(this.state==='sky'){this.resume(true);return;}
    if(this.state!=='play' || !this.canToggleWorldOverlay())return;
    this.closeDex(false);
    this.state='sky';this.slime.pause();this.ui.skyPanel();
  }
  private openDexTab(tab?: 'journey' | 'home' | 'museum' | 'ranch' | 'artisan' | 'dex' | 'fish') {
    if (this.state !== 'play' || !this.canToggleWorldOverlay()) return;
    this.ui.setQuickMenu(false, false);
    this.setDexLock(true);
    if (tab) this.life.openTab(tab, this.save.data.life, localDayKey(), this.lifeUIContext());
    else {this.journey.journal.open();this.life.openTab('journey',this.save.data.life,localDayKey(),this.lifeUIContext());}
  }
  private closeDex(restore = true) {
    if (this.life.dexOpen) this.life.dex(null);
    this.setDexLock(false, restore);
  }
  private toggleDex(restore = true) {
    if (this.state !== 'play') return;
    if (this.life.dexOpen) this.closeDex(restore);
    else this.openDexTab();
  }
  private refreshShards(){
    const daily=this.save.daily();
    const spots=dailyLocations(daily,this.save.data.life.home?.expansions??[],this.slime.world);
    // On a new island only, put the first real daily piece on the route to the pavilion.
    // Existing daily placements, rewards and the following day's seed remain untouched.
    if(!daily.spots.length&&!daily.shards.length&&['arrival','welcome'].includes(this.journey.intro.current?.id??'')&&!this.journey.j.marks.includes('learn/v1')){
      const first=spots.find(v=>v.id==='piece-1'),world=this.slime.world;
      for(const [x,z] of [[5.4,21],[5.1,23.6],[4.8,19.4]]){
        const y=world.support(x,z),ground=world.terrain(x,z);
        if(!first||y===null||ground===null||Math.abs(ground-y)>.35||(world.fluid(x,z)??-Infinity)>ground+.06)continue;
        if(spots.some(v=>v!==first&&Math.hypot(x-v.x,z-v.z)<2))continue;
        if([[.45,0],[-.45,0],[0,.45],[0,-.45]].some(([dx,dz])=>Math.abs((world.support(x+dx,z+dz)??Infinity)-y)>.34))continue;
        Object.assign(first,{x,y,z});break;
      }
    }
    daily.spots=spots;this.shards.arrange(spots,daily.shards);this.shardLayoutDirty=false;this.save.write();
  }

  private builderUIState() {
    return {
      studio: this.builder.studioState,
      selectedId: this.builder.selectedItemId,
      tool: this.builder.tool, presetId: this.builder.presetId,
      canUndo: this.builder.history.canUndo, canRedo: this.builder.history.canRedo,
      demolish: this.builder.demolishMode,
      expandMode: this.builder.expandMode,
      voxelMode: this.builder.voxelMode,
      selectedVoxelId: this.builder.selectedVoxelId,
      voxelTint: this.builder.voxelTint,
      voxelBlueprintId: this.builder.voxelBlueprintId,
      souvenirCount: this.save.data.souvenirs.length,
      selectedSlotId: this.builder.selectedSlotId,
      selectedTheme: this.builder.selectedTheme,
      frontierFocus: this.builder.frontierFocus,
    };
  }

  private lifeUIContext() {
    return {
      saveData: this.save.data,
      souvenirCount: this.save.data.souvenirs.length,
      mmdd: this.showing?.shown?.day ?? realToday().id,
      voxelPens: this.builder.voxels.fencedPastures,
      onMutate: () => {
        this.builder.ranch.sync();
        this.save.write();
        this.life.refresh(this.save.data.life);
      },
      toast: (msg: string, ms?: number) => this.ui.toast(msg, ms),
      onRequestClose: () => this.closeDex(true),
    };
  }

  private islandBoxes:Box[]|undefined;
  private coastalReefBoxes:Box[]|undefined;
  private seabedReefBoxes:Box[]|undefined;
  private sampleOceanWave(x:number,z:number,time?:number){
    const ocean=this.app.ctx.ocean;
    if(this.sportsPark.fluids.some(f=>x>=f.min[0]&&x<=f.max[0]&&z>=f.min[1]&&z<=f.max[1]))return null;
    if(this.oceanAdventure?.islands.siteAt(x,z)?.inlandLevel(x,z)!==undefined)return null;
    return ocean?.isOceanAt?.(x,z)?ocean.sampleWave(x,z,time):null;
  }
  private kitchenStep:Box[]=[];
  private syncHomeBoxes(layoutChanged=true) {
    if(layoutChanged)this.snow.invalidate();
    this.islandBoxes=this.oceanAdventure?.islands.boxes;
    this.coastalReefBoxes=this.app.ctx.islandCoast?.reefBoxes;
    this.seabedReefBoxes=this.oceanAdventure?.reefBoxes;
    this.slime.setDynamicBoxes([...(this.terraceMill?.shoreBoxes??[]),...(this.anchors?.boxes??[]),...(this.whale?.boxes??[]),...this.kitchenStep,...padBoxes,...this.builderBoxes,...this.orchardBoxes,...this.cottage.furnitureBoxes,...this.preserves.boxes,
      ...(this.islandBoxes??[]),...(this.coastalReefBoxes??[]),...(this.seabedReefBoxes??[])]);
    if(layoutChanged)this.shardLayoutDirty=true;
  }
  private syncStreamedBoxes() {
    if(this.preserves&&(this.islandBoxes!==this.oceanAdventure?.islands.boxes||
      this.coastalReefBoxes!==this.app.ctx.islandCoast?.reefBoxes||this.seabedReefBoxes!==this.oceanAdventure?.reefBoxes))this.syncHomeBoxes(false);
  }

  private orchardPlaying() {
    return !this.forms?.busy && !this.sports?.active && !this.historyMap?.open && !this.nocturne?.open && !this.people?.panel.open && !this.duel?.active && !this.app.ctx.companionSwing?.rider && this.state === 'play' && !this.life.dexOpen && !this.ui.quickMenuOpen &&
      this.oceanAdventure?.mode === 'idle' && !this.oceanAdventure.angling.active;
  }

  private useFocusedSpot() {
    if(this.atlas?.active){this.atlas.localAction("KeyF");return}
    if(this.forms?.busy)return;
    if (!this.orchardPlaying() || this.orchard.action() || !this.focus) return;
    if (this.focus.kind === 'lectern') this.openBook();
    else if (this.focus.kind === 'spot') this.focus.spot.act();
    else this.openDoor(this.focus.portal);
  }

  private lastTerritoryShape: string | undefined;
  private syncExpansions(expansions: ExpandedTile[]) {
    bindStudioTerrain(expansions,ensureHome(this.save.data.life).strokes??[]);
    bindSportSite(expansions,this.save.data.life.sports?.site);
    // Build undo restores a cloned tile array, so rebind before baking its coast and previews.
    if(this.builder && expansions!==this.currentExpansions)
      this.builder.frontier.sync(expansions,this.builder.selectedTheme);
    this.currentExpansions = expansions;
    const shape=JSON.stringify([this.save.data.life.sports?.site,expansions.map(t=>[t.id,t.gx,t.gz,t.theme,!!t.blank])]);
    if(shape!==this.lastTerritoryShape){
      this.lastTerritoryShape=shape;
      this.soundRects=collectTerritoryRects(expansions);
      this.preserves?.sync();
      if(this.preserves)this.syncHomeBoxes();
      this.coastalSurfaces = buildCoastalCollisionSurfaces(expansions, 96);
      this.oceanAdventure?.syncExpansions(expansions);
    }
    this.fish.sync(expansions);
    this.applyDynamicWorld();
    this.shardLayoutDirty=true;
  }

  private applyDynamicWorld() {
    this.syncStreamedBoxes();
    const expansions = this.currentExpansions;
    if(!this.coastalSurfaces.length)this.coastalSurfaces=buildCoastalCollisionSurfaces(expansions,96);
    const surfaces = [...this.coastalSurfaces];
    const fluids: FluidVolume[] = [...this.nativeFluids];
    for (const tile of expansions) {
      const pond=lotusPond(tile);
      const edited=studioTile(tile);
      if(edited)fluids.push(...edited.fluids);
      else if(pond)fluids.push({min:[pond.x-pond.radius,pond.z-pond.radius],max:[pond.x+pond.radius,pond.z+pond.radius],level:pond.level,circle:true,sink:.12});
      const s = buildExpansionSurface(tile);
      if (s) surfaces.push(s);
    }
    if (this.oceanBuoyancy) {
      fluids.push(...buildOceanFluidVolumes(expansions, 76));
    }
    const bounds=computeExpandedBounds(expansions);
    surfaces.push(...this.sportsPark.surfaces);fluids.unshift(...this.sportsPark.fluids);
    bounds.max[0]=Math.max(bounds.max[0],this.sportsPark.courts[4].x+116);
    if(this.preserves){
      surfaces.push(...this.preserves.surfaces);
      fluids.unshift(...this.preserves.fluids);
      for(const r of this.preserves.rects)bounds.max[2]=Math.max(bounds.max[2],r.maxZ+55);
    }
    this.oceanAdventure?.islands.extend(surfaces,fluids,bounds,this.oceanBuoyancy);
    this.slime.setDynamicSurfaces(surfaces, bounds, fluids);
  }

  private handleElementAttack(ev: SwingAreaEvent) {
    if (this.atlas?.active) this.atlas.local?.strike(ev);
    const blocked=ev.contact?this.slime.combat.blocked:undefined;
    const plots=(this.atlas?.local?.farms??this.farmRegistry).hitArea(ev, Date.now(), (pos, outcome) => {
      this.slime.slashVfx.spawnBurst(pos, ev.element, outcome.destroyed ? 24 : 14, outcome.destroyed ? 3.2 : 2.2);
      this.slime.spawnFloatingText(pos, outcome.label, outcome.color, 1.15);
      if (outcome.destroyed) {
        this.slime.setMood('Wicked', 0.65, 55);
      } else if (outcome.rare) {
        this.slime.setMood('Happy', 0.9, 60);
      }
    },blocked);
    const prop=(this.atlas?.local?.builder??this.builder).handleElementAttack(ev,blocked);
    const sec=!this.atlas?.active && this.secrets.handleElementHit(ev.origin, ev.radius + (ev.range ?? 0) * 0.6, ev.element);
    const orch=!this.atlas?.active && this.orchard.handleElementHit(ev.origin, ev.radius + (ev.range ?? 0) * 0.6, ev.element);
    if(!this.atlas?.active) this.oceanAdventure?.angling.noteWaterElement(ev.element);
    if(ev.contact&&(plots||prop||sec||orch))this.slime.combatImpact?.hit(ev.isFinisher?'heavy':'contact',ev.element,ev.origin);
  }

  private toggleBuildMode(force?: boolean) {
    if(this.atlas?.active){this.atlas.local?.toggle();return}
    const want = force ?? (this.state !== 'build');
    if (want) {
      if ((this.state !== 'play' && this.state !== 'pause') || !this.canToggleWorldOverlay() || this.oceanAdventure?.mode !== 'idle' || this.oceanAdventure?.companionDeck || this.orchard?.state.mode !== 'idle') return;
      this.state = 'build';
      this.ui.panel(null);
      this.ui.prompt(null);
      this.closeDex(false);
      this.slime.pause();
      this.ui.showHud(false);
      this.builder.enter(this.slime.position);
      this.buildUI.show(true, this.save.data.life, this.builderUIState());
    } else if (this.state === 'build') {
      this.builder.exit();
      this.buildUI.show(false);
      this.resume(true);
    }
  }

  private openSeedShop() {
    if (this.state !== 'play') return;
    this.ui.setQuickMenu(false, false);
    this.closeDex(false);
    this.state = 'shop';
    this.slime.pause();
    this.ui.prompt(null);
    this.buildUI.openSeedShop(
      this.save.data.life,
      localDayKey(),
      msg => { this.save.write(); this.life.refresh(this.save.data.life); this.ui.toast(msg, 2200); },
      () => { if (this.state === 'shop') this.resume(true); },
    );
  }

  private openSeedPicker(onPick: (seedId: string) => void) {
    if (this.state !== 'play') return;
    this.ui.setQuickMenu(false, false);
    this.closeDex(false);
    this.state = 'shop';
    this.slime.pause();
    this.ui.prompt(null);
    this.buildUI.openSeedPicker(
      this.save.data.life,
      seedId => onPick(seedId),
      () => { if (this.state === 'shop') this.resume(true); },
    );
  }

  private start() {
    if (!this.slime.ready || (this.state !== 'title' && this.state !== 'loading')) return;
    this.ui.title(null); this.ui.panel(null); this.slime.play(); this.slime.yaw = spawnYaw; this.slime.pitch = .10; this.state = 'play'; this.ui.showHud(true); this.life.show(true); this.refreshHud();
    if (this.returnFrom) {
      const origin = this.returnFrom;
      const portal = this.portals.find(p => gateContains(p.gate, origin));
      if (portal) { const fx = Math.sin(portal.slot.yaw), fz = Math.cos(portal.slot.yaw); this.slime.teleport([portal.slot.position[0] + fx * 2.3, 0, portal.slot.position[2] + fz * 2.3]); this.slime.yaw = Math.atan2(-fx, -fz); this.doorLatch.add(portal.slot.slot); }
      const id=progressId(origin);
      const receipt=takeOuting(origin,id,this.save.data);
      const daily=this.save.daily();
      if(daily.lastWin===id){delete daily.lastWin;this.save.write();}
      if(receipt&&!this.save.recoveredFromBackup)this.journey.returning(receipt);
      else if(!this.save.recoveredFromBackup)this.ui.toast(journeyText(L('回到凝露港','Back at the harbor')),2000);
      const returnDay = this.showing.shown.day;
      this.returnFrom = null; history.replaceState(null, '', location.pathname);
      this.applyShowing(returnDay);
    } else if(this.save.data.life.sailing?.run){this.oceanAdventure.restoreVoyage();}
    if (this.save.recoveredFromBackup) {
      setTimeout(() => this.ui.toast('⚠️ 检测到主存档曾异常中断，已自动从上次备份恢复进度', 5200,true), 900);
    }
    const city=new URLSearchParams(location.search).get('city');
    const classic=new URLSearchParams(location.search).get('classic');
    this.journey.intro.ready();
    this.save.startWelcome((amount,steps)=>{
      if(this.save.data.journey?.choices['learn/quiet']?.value)return;
      const notice=journeyText(L('迎新礼','Welcome gift'))+' +'+amount+
        journeyText(L(' 贝壳 · 手账 → 我的旅程 → 迎新信',' shells · Journal → My journey → Welcome'));
      // Let the normal ready message finish. No modal or forced route.
      setTimeout(()=>{if(this.state==='play'||this.state==='build')this.ui.gain(notice,true)},steps.includes('arrival')?2300:300);
    });
    const scenic=new URLSearchParams(location.search).get('scenic');
    if(scenic && this.atlas.visitCourse(scenic))return;
    if(classic && this.atlas.visitClassic(classic))return;
    if(city && this.atlas.visitCity(city))return;
    const preview=new URLSearchParams(location.search).get('meadow');
    if(preview&&['island','sun','gallery'].includes(preview)){void import('../meadow/sample').then(m=>m.sample(this,preview));return}
  }
  private updatePets(now:number){
    this.builder.ranch.viewYaw=this.slime.yaw;
    if(now-this.lastCareSave<2000)return;
    this.lastCareSave=now;
    if(settleRest(this.save.data.life,now))this.save.write();
    this.builder.ranch.sync();
  }
  private resume(lockPointer = true) { if (this.state === 'door') this.stepOutOfDoor(); if (this.state === 'shop') this.buildUI.closeSeedShop(); if (this.state === 'title' || this.state === 'loading') { this.ui.panel(null); this.state = 'title'; return; } this.ui.panel(null); this.slime.play(lockPointer); this.state = 'play'; this.ui.showHud(true); this.refreshHud(); }
  private pauseGame() { if (this.state !== 'play') return; this.closeDex(false); this.state = 'pause'; this.slime.pause(); this.ui.pause(this.save.data.quality, PRESET_NAMES[this.graphics.preset]); }
  private openBook() {
    if (this.state === 'book') { this.closePanel(true); return; }
    this.closeDex(false);
    this.ui.setQuickMenu(false, false);
    if (this.state === 'door') this.stepOutOfDoor();
    if (this.state === 'build') { this.builder.exit(); this.buildUI.show(false); }
    this.panelFrom = this.state === 'title' || this.state === 'loading' ? 'title' : this.state === 'pause' ? 'pause' : 'play';
    this.state = 'book'; if (this.slime.mode === 'play') this.slime.pause();
    this.ui.book({todayId: this.showing.today, shownId: this.showing.shown.day, souvenirs: this.save.data.souvenirs, visited: this.save.data.visited, completed: this.save.data.completed, imprintOrder: this.save.data.life.records['0101-trial-daily-imprint']});
  }
  private openGuide(section?: string) {
    if(this.wild?.busy||this.wild?.canAct){this.wild.help();return}
    if(this.atlas?.active && !this.forms.busy){this.atlas.book.open(true);return;}
    if(this.forms?.busy||this.slime.humanoid&&this.state==='play'&&this.canToggleWorldOverlay()){this.forms.controls.openHelp();return;}
    if(this.duel?.active){this.duel.toggleHelp();return;}
    if(this.nocturne?.open){this.nocturne.toggleHelp();return;}
    if(this.people?.panel.open){this.people.panel.toggleHelp();return;}
    if(this.app.ctx.companionSwing?.rider){this.people.toggleSwingHelp();return;}
    if(this.sports?.active){this.sports.toggleHelp();return;}
    this.ui.setQuickMenu(false, false);
    if (this.state === 'guide') { this.closePanel(true); return; }
    if (this.state === 'door') this.stepOutOfDoor();
    if (this.state === 'build') { this.builder.suspendInput(true); this.buildUI.root.hidden = true; }
    this.closeDex(false);
    this.ui.dismissKeysHint();
    this.panelFrom = this.state === 'title' || this.state === 'loading' ? 'title' : this.state === 'pause' ? 'pause' : this.state === 'shop' ? 'shop' : this.state === 'build' ? 'build' : 'play';
    if (this.panelFrom === 'shop') this.buildUI.setShopHelpOpen(true);
    this.state = 'guide';
    if (this.slime.mode === 'play') this.slime.pause();
    this.journey?.journal.contextHelp();
    this.ui.guide(section ?? (this.cottage.inside?'companions':undefined) ?? (this.journey?.intro.guiding?'journey':undefined) ?? (this.orchard?.state.mode !== 'idle' || this.panelFrom === 'shop' ? 'orchard' : undefined));
  }
  private saveSummary(): SaveManagerSummary {
    const st = this.save.stats();
    const life = this.save.data.life;
    const home = ensureHome(life);
    const ov = codexOverview(this.save.data);
    const assets = buildAssetSummary(life);
    return {
      ...st,
      coins: life.coins,
      earnedShells: initializeWallet(life),
      homeLevel: home.level,
      completedCount: this.save.data.completed.length,
      codexFound: ov.totalFound,
      codexTotal: ov.totalItems,
      placedCount: assets.placedCount,
      voxelCount: assets.voxelCount,
      expansionCount: assets.expansionCount,
      checkInDays: ensureCheckIn(life).totalDays,
    };
  }
  private openSaveManager() {
    this.ui.setQuickMenu(false, false);
    if (this.state === 'save') { this.closePanel(true); return; }
    if (!['title', 'play', 'pause'].includes(this.state)) return;
    if (this.state === 'play' && !this.canToggleWorldOverlay()) return;
    this.closeDex(false);
    this.panelFrom = this.state === 'title' ? 'title' : this.state === 'pause' ? 'pause' : 'play';
    this.state = 'save';
    if (this.slime.mode === 'play') this.slime.pause();
    this.ui.savePanel(this.saveSummary());
  }
  private async exportSaveFile() {
    let env;
    try{env=await portable(this.save)}catch(e){this.ui.toast(atlasText('地图存档导出失败 ','Atlas export failed ')+String(e),4200);return}
    const blob = new Blob([JSON.stringify(env, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `slimefable-${island}-${gameDay()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.ui.toast('已导出存档备份文件 (.json)', 2600);
  }
  private async importSaveFile(jsonText: string) {
    let res;
    try{res=await importPortable(this.save,jsonText)}catch(e){return {ok:false,error:String(e)}}
    if (!res.ok) return res;
    this.ui.toast('存档导入成功，正在重新载入家园…', 2000);
    setTimeout(() => location.reload(), 450);
    return res;
  }
  private restoreSaveBackup() {
    const res = this.save.restoreBackup();
    if (!res.ok) return res;
    this.ui.toast('已回滚至上次自动备份，正在重新载入…', 2000);
    setTimeout(() => location.reload(), 450);
    return res;
  }
  private resetAllSave() {
    if(!this.save.reset().ok)return;
    this.ui.toast('已清空当前存档（旧档已留在自动备份），正在重新载入…', 2000);
    setTimeout(() => location.reload(), 450);
  }
  /** byGesture: clicks or non-Esc keys may re-acquire pointer lock; Escape leaves cursor unlocked until next canvas click. */
  private closePanel(byGesture: boolean) {
    if (this.state === 'pause' || this.state === 'sky' || this.state === 'shop') {
      this.resume(byGesture);
      return;
    }
    if (this.state !== 'book' && this.state !== 'guide' && this.state !== 'door' && this.state !== 'save') return;
    if (this.state === 'door') this.stepOutOfDoor();
    if (this.panelFrom === 'title' && (this.state === 'book' || this.state === 'guide' || this.state === 'save')) { this.state = 'title'; this.ui.panel(null); this.titleScreen(); return; }
    if (this.state === 'guide') {
      if (this.panelFrom === 'build') {
        this.state = 'build'; this.ui.panel(null); this.buildUI.root.hidden = false;
        this.builder.suspendInput(false); return;
      }
      if(this.guideFromCompanions){this.guideFromCompanions=false;this.companions.resumeHelp();this.resume(false);return;}
      if (this.panelFrom === 'shop') {
        this.state = 'shop'; this.ui.panel(null); this.buildUI.setShopHelpOpen(false); return;
      }
      if (this.panelFrom === 'pause') { this.state = 'pause'; this.ui.pause(this.save.data.quality, PRESET_NAMES[this.graphics.preset]); return; }
      this.resume(byGesture);
      return;
    }
    if (this.panelFrom === 'pause') { this.state = 'pause'; this.ui.pause(this.save.data.quality, PRESET_NAMES[this.graphics.preset]); return; }
    this.resume(byGesture);
  }
  private respawn() { this.slime.reset(); this.slime.yaw = spawnYaw; this.resume(true); }
  private toTitle() { if(this.atlas?.active)this.atlas.home(); this.oceanAdventure?.flight.stop(); this.slime.magic?.endExploration(); this.slime.magic?.resetDistricts(); this.orchard.cancel(); this.closeDex(false); if (this.state === 'build') { this.builder.exit(); this.buildUI.show(false); } this.ui.setQuickMenu(false, false); this.ui.setImmersive(false, false); this.ui.dismissKeysHint(); this.state = 'title'; this.ui.panel(null); this.ui.showHud(false); this.life.show(false); this.slime.observe(); this.app.ctx.camera.position.fromArray(TITLE_CAM.pos); this.app.ctx.controls.target.fromArray(TITLE_CAM.target); this.app.ctx.controls.update(); this.titleScreen(); }
  private showDay(id: DayId | null) {
    const today = realToday().id;
    this.save.data.selectedDay = id && id !== today && days[id] ? id : null; this.save.write(); this.applyShowing();
    this.ui.toast(this.showing.isToday ? '港口回到了今天' : `港口正在展出 ${dayLabel(this.showing.shown.day)}`);
    if (this.state === 'book') this.ui.book({todayId: this.showing.today, shownId: this.showing.shown.day, souvenirs: this.save.data.souvenirs, visited: this.save.data.visited, completed: this.save.data.completed, imprintOrder: this.save.data.life.records['0101-trial-daily-imprint']});
  }
  private openDoor(portal: TimePortal) {
    const gate = portal.gate; if (!gate) return;
    // Single-destination playable portals launch straight into the level without an extra confirmation modal
    const directId =
      gate.type === 'story' && gate.stories.length === 1 && !gate.archive.length && gate.stories[0].status === 'web'
        ? gate.stories[0].id
        : gate.type === 'story' && !gate.stories.length && gate.archive.length === 1
          ? gate.archive[0].id
          : gate.type === 'mode' && gate.challenge && !gate.additional?.length
            ? gate.challenge.id
            : null;
    playCue('portal');
    if (directId) {
      this.ui.prompt(null);
      this.go(directId);
      return;
    }
    this.state = 'door'; this.panelFrom = 'play'; this.slime.pause(); this.focusPortal = portal;
    const id = defaultEntry(gate);
    if (id) this.save.add('visited', progressId(id));
    this.ui.prompt(null); this.ui.gate(gate, portal.slot.slot, this.save.data.completed);
  }
  private focusPortal: TimePortal | null = null;
  private departing = false;
  private go(id: string) {
    const target = journeyFor(id);
    if (!target || this.departing) return;
    this.departing = true;
    this.save.add('visited', progressId(id));
    this.save.data.selectedDay = target.day === realToday().id ? null : target.day;
    this.save.write();
    this.ui.toast('穿过时光门…'); setTimeout(() => location.assign(target.path), 250);
  }
  /** Coming back from a level: stand in front of the door it was entered from. */
  private returnFrom = new URLSearchParams(location.search).get('from');
  private stepOutOfDoor() {
    const p = this.focusPortal; if (!p) return; this.focusPortal = null;
    const fx = Math.sin(p.slot.yaw), fz = Math.cos(p.slot.yaw), at = p.local(this.slime.position);
    if (Math.abs(at[0]) < 1.2 && at[2] < 1.6) { this.slime.teleport([p.slot.position[0] + fx * 2.3, 0, p.slot.position[2] + fz * 2.3]); this.slime.yaw = Math.atan2(-fx, -fz); }
    this.doorLatch.add(p.slot.slot);
  }
  private key(e: KeyboardEvent) {
    if(this.builder?.living?.open)return;
    if(e.target instanceof HTMLElement && e.target.closest('.audio-settings') && e.code!=='Escape')return;
    if(this.nocturne?.open||this.duel?.active||this.historyMap?.open)return;
    if(this.people?.panel.open){
      if(e.code==='F1'){e.preventDefault();if(!e.repeat)this.people.panel.toggleHelp();}
      if(e.code==='KeyB'&&!(e.target instanceof HTMLElement && e.target.closest('input,textarea,select')))this.people.panel.close();
      return;
    }
    if(this.app.ctx.companionSwing?.rider){
      if(!e.repeat && e.code==='KeyF')this.people.push();
      if(e.code==='Escape')this.people.stopSwing();
      return;
    }
    if(this.companions.visible){if(e.code==='F1'&&!e.repeat){e.preventDefault();this.companions.showHelp();}return;}
    if (e.code === 'F1' || e.key === 'F1') {
      e.preventDefault();
      if (!e.repeat && ['play', 'pause', 'title', 'guide', 'shop', 'build'].includes(this.state)) this.openGuide(this.state === 'build' ? 'building' : undefined);
      return;
    }
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]')) {
      if (e.code === 'Escape' && !e.repeat) {
        if (this.life.dexOpen) { e.preventDefault(); this.closeDex(false); }
        else if (this.state === 'sky' || this.state === 'shop' || this.state === 'pause') { e.preventDefault(); this.resume(false); }
        else if (this.state === 'build') { e.preventDefault(); this.toggleBuildMode(false); }
        else if (this.state === 'save') { e.preventDefault(); this.closePanel(false); }
      }
      return;
    }
    if (e.code === 'Escape' && !e.repeat) {
      if (this.ui.quickMenuOpen) { e.preventDefault(); this.ui.setQuickMenu(false, false); return; }
      if (this.life.dexOpen) { e.preventDefault(); this.closeDex(false); return; }
      if (this.state === 'pause' || this.state === 'sky' || this.state === 'shop') { e.preventDefault(); this.resume(false); return; }
      if (this.state === 'build') { e.preventDefault(); this.toggleBuildMode(false); return; }
      if (this.state === 'book' || this.state === 'guide' || this.state === 'door' || this.state === 'save') { e.preventDefault(); this.closePanel(false); return; }
    }
    if (e.code === 'F2' || e.key === 'F2') {
      e.preventDefault();
      if (!e.repeat && this.state === 'play' && this.canToggleWorldOverlay()) {
        this.closeDex(false);
        this.ui.toggleQuickMenu();
      }
      return;
    }
    if (e.code === 'F3' || e.key === 'F3') {
      e.preventDefault();
      if (!e.repeat && this.state === 'play' && this.canToggleWorldOverlay()) {
        this.closeDex(false);
        this.ui.toggleImmersive();
      }
      return;
    }
    const orchardBusy = this.orchard?.state.mode === 'choose' || this.orchard?.state.mode === 'preview';
    if (e.code === 'KeyV' && !e.repeat && (this.state === 'build' || ((this.state === 'play' || this.state === 'pause') && this.canToggleWorldOverlay() && this.oceanAdventure?.mode === 'idle' && !this.oceanAdventure?.companionDeck && this.orchard?.state.mode === 'idle'))) {
      e.preventDefault();
      this.ui.setQuickMenu(false, false);
      this.toggleBuildMode();
      return;
    }
    if((e.code==='Digit8'||e.code==='Numpad8')&&!e.repeat){
      if((this.state==='play'&&this.canToggleWorldOverlay()&&!orchardBusy)||this.state==='sky'){e.preventDefault();this.openSky();return;}
    }
    if (e.code === 'KeyB' && !e.repeat && this.state === 'play' && (this.life.dexOpen || (this.canToggleWorldOverlay() && !orchardBusy))) {
      e.preventDefault();
      this.toggleDex(true);
      return;
    }
    if (e.code === 'Enter' && this.state === 'title') { this.start(); return; }
    if (e.code === 'KeyJ' && !e.repeat && ['play', 'book', 'title', 'pause'].includes(this.state) && (this.state !== 'play' || (this.canToggleWorldOverlay() && !orchardBusy))) {
      e.preventDefault();
      this.openBook();
      return;
    }
    if (this.state === 'door' && (e.code === 'Enter' || e.code === 'KeyF') && !e.repeat) {
      // A focused secondary action or one row in a choice list keeps native Enter activation.
      if (e.code === 'Enter' && (e.target as HTMLElement | null)?.closest?.('button, summary, a')) return;
      const destination = this.ui.singleDeparture();
      if (destination) { e.preventDefault(); destination.click(); }
      return;
    }
    if (e.code === 'KeyF' && !e.repeat) {

      this.useFocusedSpot();
      return;
    }
  }
  private updateSound(dt:number){
    const s=this.slime,[x,y,z]=s.position,deck=this.oceanAdventure.companionDeck;
    const exploring=this.state==='play'&&s.mode==='play'&&!s.inputLock&&!this.sports.active&&!this.duel.active
      &&!deck&&!this.oceanAdventure.flight?.motion&&!this.oceanAdventure.angling.active;
    const wet=s.swimming||s.submerged;
    if(exploring&&wet&&!this.soundWet)playCue('splash');
    this.soundWet=wet;
    const speed=Math.hypot(s.velocity[0],s.submerged?s.velocity[1]:0,s.velocity[2]);
    const moving=exploring&&speed>.55&&(wet||s.grounded);
    if(exploring){
      if(s.umbrellaOpen!==this.heardUmbrella)fairy(s.umbrellaOpen?'open':'close',.71);
      if(s.cling?.ladder){
        this.climbDistance+=Math.abs(s.velocity[1])*dt;
        if(this.climbDistance>.76){this.climbDistance=0;fairy('ladder',.47);}
      }else if(s.cling&&!this.heardCling)fairy('cling',.64);
      if(moving&&s.submerged&&performance.now()>this.bubbleAt){fairy('bubble',.36);this.bubbleAt=performance.now()+1450;}
    }
    this.heardUmbrella=s.umbrellaOpen;this.heardCling=!!s.cling;
    this.sound.motion(moving?(wet?'swim':s.humanoid?null:'crawl'):null,speed);
    this.soundElapsed+=dt;
    if(this.soundElapsed<.16)return;
    this.soundElapsed=0;
    const mainland=territoryBoxSDF(x,z,this.soundRects),extension=coastExtensionAt(x,z),home=mainland-extension;
    let margin=home,nearest:Island|'palace'|'cliff'='home';
    const north=islandMargin(x,z);
    if(north<margin){margin=north;nearest='cangque';}
    for(const map of voyageMaps){
      const d=coastMargin(map,x,z);
      if(d<margin){margin=d;nearest=map.id==='crystal-palace'?'palace':map.id==='cliff-house'?'cliff':map.id==='atlantis'?'atlantis':'four-harbors';}
    }
    // A hysteresis band keeps a turning boat from restarting songs at the harbour mouth.
    const plane=this.oceanAdventure.flight?.motion,boatSpeed=deck?this.oceanAdventure.sailingSpeed:0;
    const passing=!!plane&&plane.phase!=='moored'||boatSpeed>2;
    this.audioIsland=plane?.phase==='cruise'?null:margin<(nearest===this.audioIsland?46:passing?-1:24)?nearest:null;
    const camera=this.app.ctx.camera.position,fluid=s.world.fluid(camera.x,camera.z);
    const weather=this.app.director.weather;
    const sheltered=this.cottage.inside||((s.world.support(x,z,Infinity,true)??y)>y+1.3);
    const shore=Math.max(margin>0?.24:0,1-Math.abs(margin)/34);
    const river=nearest==='home'&&z>=-33?Math.max(0,1-riverDistance(x,z)/11):0;
    const sandy=nearest==='home'&&mainland>extension*.4&&home<0&&coastBeachWeight(x,z)>.32
      &&!wet&&weather.wet<.27&&weather.cover<.24&&Math.abs(y-(s.world.terrain(x,z)??-Infinity))<.22;
    this.sound.encounter(this.wild?.phase==='boss'||this.forms.combat.active?'boss':
      this.wild?.fighting||this.duel.fighting?'fight':null);
    const area=this.audioIsland,outer=area==='palace'||area==='cliff';
    const woods=this.app.ctx.magicPreserveRects?.some(r=>x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ);
    const habitat=!area||deck||plane||wet||margin>0?undefined:this.app.ctx.U.uDaylight.value<.24?'night':
      woods?'woods':area==='palace'?'garden':'field';
    this.sound.update({island:outer?null:area,habitat,boatSpeed,planeSpeed:plane?.speed,
      special:plane?.phase==='cruise'?'flight':outer?area:undefined,shore,river,sandy,snow:weather.snow,
      rain:weather.rain,wind:weather.wind,submerged:camera.y<(fluid??(margin>0?SEA_LEVEL:-Infinity)),
      sheltered,reading:this.state!=='play'||this.nocturne.open||this.people.panel.open||this.life.dexOpen||this.sports.active});
    if(deck&&this.state==='play')playCue('hull',.65);
  }
  private update(t: number, dt: number) {
    const climate=this.app.director;
    if (climate.sky.date !== this.showingDate) {
      this.applyShowing();
      if (this.state === 'title') this.titleScreen();
    }
    this.ui.setSkyStatus(climate.sky.date,seasonNames[climate.sky.season],weatherNames[climate.target as keyof typeof weatherNames]);
    this.builder?.living?.checkScene();
    this.updateSnow(dt);
    this.stars.pad.flag.rotation.y=.18*Math.sin(t*2.4);
    if(this.stars.active&&this.stars.phase!=='walk'||this.state==='title'||this.duel.active||this.sports.active||this.oceanAdventure?.flight?.motion){if(this.wild?.arena)this.wild.reset()}
    if(this.stars.active||this.duel.active||this.sports.active||this.oceanAdventure?.flight?.motion){
      this.duckHop?.hide();this.animalPlay?.hide();
    }
    if(this.stars.active){this.holiday?.hide();this.whale?.hide();return;}
    if(this.duel.active||this.sports.active||this.oceanAdventure?.flight?.motion||this.state!=='play'){this.whale?.hide();this.holiday?.hide();this.neighbors?.hide();}
    this.anchors?.update(t,dt);
    this.updateSound(dt);
    const s = this.slime;
    const playerDt=this.forms.prepare(this.wild.dialog.open?0:dt);
    const flight=this.oceanAdventure?.flight;
    if(flight?.motion && this.state==='play'){
      this.forms.update(0);
      this.focus=null;this.ui.prompt(null);this.historyMap.update(dt);
      this.orchard.update(dt,false);
      this.oceanAdventure.prepareFlight(t,dt);s.update(t,dt);flight.camera(dt);
      this.oceanAdventure.islands.update(t,this.app.ctx.U?.uGrassDensity?.value??1);
      this.followSun();return;
    }
    if(this.duel.active){this.forms.update(0);this.historyMap.update(dt);this.people.update(t,dt,false);this.duel.update(dt);this.ui.prompt(null);return;}
    if(this.sports.active && this.state==='play'){
      this.forms.update(0);
      this.historyMap.update(dt);this.people.update(t,dt,false);
      s.update(t,dt);this.sports.update(dt);this.followSun();this.fx.update(dt,s);
      this.ui.prompt(null);this.ui.setCrosshair(false,true,false);return;
    }
    this.oceanAdventure?.prepareHull(t, dt);
    this.orchard.update(dt, this.orchardPlaying());
    if(playerDt>0)s.update(t, playerDt);
    this.forms.update(playerDt);
    this.wild.frame(playerDt,this.wild.archipelago(this.slime.position),this.forms);
    if(this.waterImpact){
      const wSample=this.sampleOceanWave(s.position[0],s.position[2],t);
      const splashY=wSample?wSample.seaLevel+wSample.height:(s.world.fluid(s.position[0],s.position[2])??undefined);
      this.fx.splash(s.position,this.waterImpact,splashY);
      this.waterImpact=0;
    }
    this.fish.update(t,this.state==='play'?s.position:null);
    this.pondLife.update(dt, this.state==='play'?s.position:null, this.state==='play'?s.velocity:null, s.spread);
    if (this.state === 'play' && !this.atlas?.active) {
      const obs = this.pondLife.tryObserve(s.position, Math.hypot(s.velocity[0], s.velocity[2]), s.spread, dt, this.save.data.life, localDayKey());
      if (obs) {
        this.save.write();
        this.life.refresh(this.save.data.life);
        this.slime.setMood('Happy', 1.3, 60);
        this.ui.toast(obs.message, 3200);
      }
      this.secrets.update(t, this.player);
    }
    this.oceanAdventure?.update(t, dt);
    this.syncStreamedBoxes();
    this.cottage.update(s.position);
    this.visits.update(dt);
    this.terraceMill?.update(t,dt,s.position,s.element,this.app.director.weather.rain,this.app.ctx.U.uDaylight.value);
    this.builder.ranch.deck=this.oceanAdventure.companionDeck;
    this.builder.ranch.interior=this.cottage.inside?this.cottage.interior:null;
    this.preserves.update(s.position,dt);this.updatePets(Date.now());
    this.fx.update(dt, s); this.lectern.update(t);
    this.builder.update(t, dt);
    if (this.state === 'play') this.builder.stepPlayer(this.player, t, dt);
    if(this.builder.active)this.buildUI.setStatus(this.builder.currentGhostStatus.reason);
    for (const p of this.portals) { p.hover += ((this.focus?.kind === 'portal' && this.focus.portal === p ? 1 : 0) - p.hover) * (1 - Math.exp(-dt * 8)); p.update(t, dt); }
    this.portalParticles.sync(t, this.portals);
    if (this.state === 'play' && s.mode !== 'play') { this.closeDex(false); this.state = 'pause'; this.ui.pause(this.save.data.quality, PRESET_NAMES[this.graphics.preset]); }
    if(this.shardLayoutDirty || rewardDay()!==this.save.data.homeDaily?.date)this.refreshShards();
    this.shards.update(t, dt, this.state === 'play' ? s.position : [0, -99, 0], s.humanoid ? 0.85 : s.soft.sweepRadius);
    for (const u of this.zones.updates) u(t, dt, this.player);
    this.people.update(t,dt,this.state==='play');
    const freePlay=!this.atlas?.active&&!this.oceanAdventure.showingVoyageHelp&&this.orchardPlaying()&&!s.inputLock&&!this.builder.active&&
      !this.companions.visible&&!this.wild.fighting&&!this.forms.combat.active&&this.orchard.state.mode==='idle';
    this.duckHop.update(dt,freePlay);
    this.animalPlay.update(dt,freePlay,!!this.atlas?.active||this.oceanAdventure.mode!=='idle'||this.state==='title');
    this.neighbors.update(dt,this.state==='play'&&!this.stars?.active&&!this.atlas?.active,
      this.orchardPlaying()&&!s.inputLock&&!this.builder.active&&!this.companions.visible&&!this.wild.fighting&&!this.forms.combat.active);
    this.nocturne.update(dt);
    this.holiday.update(dt,this.canViewMap()&&!this.historyMap.open&&!s.inputLock&&this.oceanAdventure.mode==='idle'&&!this.oceanAdventure.companionDeck,this.app.director.sky);
    this.whale.update(dt,this.canViewMap()&&!this.historyMap.open&&!s.inputLock&&this.oceanAdventure.mode==='idle'&&!this.oceanAdventure.companionDeck,this.app.director.sky);
    this.historyMap.update(dt);
    this.farmRegistry.update(dt, this.player);
    this.graphics.update(dt, this.state === 'play');
    this.followSun();
    if (this.state !== 'play') {
      this.oceanAdventure?.angling.stop();
      this.ui.setCrosshair(false, true, false);
      return;
    }
    // Zero-latency per-frame crosshair & ARPG combat HUD sync (1s switch CD + E/R/Q CD + Q energy ring)
    this.ui.setCrosshair(s.aiming, s.aimReady, s.aimRecoil > 0.25);
    this.ui.updateCharacterHud();
    if (s.swimming && this.save.add('seenHints', 'swim')) this.ui.toast('漂起来了！水属性游得最快 · 沿浅滩或廊桥旁的石岸可以上岸', 4200);
    if(this.oceanAdventure?.angling.active){this.ui.prompt(null);this.oceanAdventure.angling.update(t,dt);return;}
    if(this.terraceMill?.open||this.visits.open||this.forms.busy||this.companions.visible||this.nocturne.open||this.people.panel.open||this.historyMap.open||this.app.ctx.companionSwing?.rider){this.focus=null;this.ui.prompt(null);return;}
    if (this.orchard.state.mode === 'idle') this.interact();
    else { this.focus = null; this.ui.prompt(null); }
    this.hudTimer -= dt; if (this.hudTimer <= 0) { this.hudTimer = .2; this.refreshHud(); }
  }
  private interact() {
    const p = this.slime.position; let best: typeof this.focus = null, score = Infinity;
    for (const portal of this.portals) {
      if (!portal.gate) continue;
      const l = portal.local(p);
      if (Math.abs(l[0]) < .8 && l[2] > -.5 && l[2] < .3 && p[1] < 1.6) { if (!this.doorLatch.has(portal.slot.slot)) { this.openDoor(portal); return; } }
      else if (Math.abs(l[0]) > 1.4 || l[2] > 1.2 || l[2] < -1.2) this.doorLatch.delete(portal.slot.slot);
      if (Math.abs(l[0]) < 1.6 && l[2] > -.6 && l[2] < 3 && l[2] < score) { score = l[2]; best = {kind: 'portal', portal}; }
    }
    const dl = Math.hypot(p[0] - plazaCenter[0], p[2] - plazaCenter[2]);
    if (dl < 2 && dl < score) best = {kind: 'lectern'};
    let spotPrompt: {title: string; sub: string} | null = null;
    if (!best) {
      const allSpots = [
        ...this.visits.spots(),
        ...this.journey.spots(),
        ...this.forms.spots(),
        this.stars.spot,...this.oceanAdventure.gates.spots,
        ...this.oceanAdventure.dockSpots,
        ...this.oceanAdventure.flight.spots,
        ...this.people.spots(),...this.nocturne.spots,...this.holiday.spots,...this.whale.spots,
        ...this.sportsPark.spots,
        ...this.preserves.spots(),
        ...this.preserves.plots().map((p,i):Interactable=>({id:'natural-plot-'+i,position:[p.x,this.slime.world.terrain(p.x,p.z)??0,p.z],radius:3.4,
          prompt:()=>({title:p.name,sub:'按 F 选择植物与种植位置'}),act:()=>this.companions.openPlot(i)})),
        ...([[HOUSE.x,HOUSE.z+7.15,'凝露小院','pets'],[HOUSE.x+5.75,HOUSE.z+3.05,'布置房间','room'],[HOUSE.x-5.65,HOUSE.z+3.0,'宠物食槽','pets']] as const)
          .map(([x,z,title,page]):Interactable=>({id:title,position:[x,HOUSE.y,z],radius:1.95,prompt:()=>({title,sub:'按 F 打开 · 直接走过门槛可进屋'}),act:()=>this.companions.open(page)})),
        ...this.cottage.interactables(
          () => { this.save.write(); this.life.refresh(this.save.data.life); },
          (msg, ms) => this.ui.toast(msg, ms ?? 3200),
          () => {
            const slots: [number, string][] = [[7 * 60, '清晨 07:00'], [13 * 60, '午后 13:00'], [17 * 60 + 30, '黄昏 17:30'], [21 * 60, '星空 21:00']];
            const cur = this.app.director.minute ?? clockMinute();
            const next = slots.find(([m]) => m > cur + 60) ?? slots[0];
            this.app.director.setTime(next[0]);
            return next[1];
          },
        ),
        ...this.zones.interactables,
        ...this.secrets.getInteractables(),
        ...this.farmRegistry.getInteractables(),
        ...this.builder.getInteractables(this.player),
      ];
      for (const spot of allSpots) {
        const d = Math.hypot(p[0] - spot.position[0], p[2] - spot.position[2]);
        if (d < spot.radius && Math.abs(p[1] - spot.position[1]) < 2.2 && d < score) {
          const pr = spot.prompt();
          if (pr) { score = d; best = {kind: 'spot', spot}; spotPrompt = pr; }
        }
      }
    }
    if(!best){
      const spot=this.neighbors.closest();
      if(spot){best={kind:'spot',spot};spotPrompt=spot.prompt();}
    }
    this.focus = best;
    if (!best) { this.ui.prompt(null); return; }
    const overhead = best.kind === 'spot' ? best.spot.promptAnchor?.() : undefined;
    const anchor = best.kind === 'lectern'
      ? new this.T.Vector3(plazaCenter[0], 1.45, plazaCenter[2])
      : best.kind === 'spot'
        ? new this.T.Vector3(...(overhead ?? best.spot.position))
        : new this.T.Vector3(best.portal.slot.position[0], 1.25, best.portal.slot.position[2]);
    if (best.kind === 'spot' && !overhead) anchor.y += .95;
    const v = anchor.project(this.app.ctx.camera);
    if (v.z > 1) { this.ui.prompt(null); return; }
    const x = (v.x * .5 + .5) * innerWidth, y = (-v.y * .5 + .5) * innerHeight;
    if (best.kind === 'lectern') this.ui.prompt({x, y, title: '翻开史书', sub: `今天是 ${dayLabel(this.showing.today)}`});
    else if (best.kind === 'spot') {
      let promptY=y;
      // The first-visit coach and reward notices occupy the upper centre.
      // Keep nearby harvest actions reachable below them, clear of the player.
      if(/^lake-center-lotus$|^forest-f-|^secret-/.test(best.spot.id)){
        const coach=document.querySelector<HTMLElement>('.ad-coach:not([hidden])')?.getBoundingClientRect();
        if(coach?.height && x>coach.left-165 && x<coach.right+165 && y<coach.bottom+155)
          promptY=Math.min(innerHeight-12,Math.max(innerHeight*.71,coach.bottom+160));
      }
      if(best.spot.id.startsWith('neighbor-')){
        const coach=document.querySelector<HTMLElement>('.ad-coach:not([hidden])')?.getBoundingClientRect();
        if(coach?.height && x>coach.left-154 && x<coach.right+154 && y<coach.bottom+100)
          promptY=Math.min(innerHeight-10,coach.bottom+104);
      }
      this.ui.prompt({x,y:promptY,overhead:!!overhead,below:promptY>y&&!best.spot.id.startsWith('neighbor-'),...spotPrompt!});
    }
    else { const gate = best.portal.gate!; this.ui.prompt({x, y, title: gateTitle(gate), sub: gateSummary(gate)}); }
  }
  /** The shadow camera covers 92 m; keep it centred on the slime (snapped to whole texels so shadows don't swim). */
  private followSun() {
    const sun = this.app.ctx.sun; if (!sun || sun.userData.managedByPipeline) return; const p = this.slime.position, step = 92 / 4096 * 8;
    const x = Math.round(p[0] / step) * step, z = Math.round(p[2] / step) * step;
    if (sun.userData.offset === undefined) { sun.userData.offset = sun.position.clone().sub(sun.target.position); }
    sun.target.position.set(x, Math.round(p[1] / step) * step, z); sun.position.copy(sun.target.position).add(sun.userData.offset); sun.target.updateMatrixWorld();
  }
  private player!: PlayerHandle;
  private canViewMap(){
    if(this.atlas?.active)return false;
    if(this.historyMap?.open)return true;
    if(this.state!=='play'||this.forms?.busy||this.sports.active||this.duel.active||this.nocturne.open||this.people.panel.open||this.life.dexOpen||
      this.ui.immersive||this.ui.quickMenuOpen||this.companions.visible||this.oceanAdventure.angling.active||
      this.app.ctx.companionSwing.rider||this.orchard.state.mode!=='idle')return false;
    return !this.slime.inputLock||!!this.oceanAdventure.companionDeck;
  }
  private mapMarkers():MapMarker[]{
    const activity=(s:Interactable,kind:MapMarker['kind'],label?:string):MapMarker=>({id:s.id,kind,label:label??s.prompt()?.title??s.id,position:s.position,island:'home',radius:s.radius});
    const boatPos=this.oceanAdventure?.activeRunPosition;
    const boatMarker:MapMarker[]=boatPos?[{id:'active-slime-boat',label:'史莱姆号（停泊点）',position:boatPos,kind:'travel',detail:'你的海舟停泊在此处水面，靠近舷侧绳梯即可登船。'}]:[];
    return [...(this.journey?.markers()??[]),...(this.journey?.farmSites(this.farmRegistry.getInteractables(),this.zones.interactables)??[]).map(s=>activity(s,'activity')),activity(this.stars.spot,'travel','摘星发射台'),...boatMarker,...(this.anchors?.markers()??[]),...this.forms.markers(),...(this.wild?.markers()??[]),...this.people.markers(),...this.nocturne.markers(),...this.holiday.markers(),...this.whale.markers(),...this.sportsPark.spots.map(s=>activity(s,'activity',s.prompt()?.title.split(' · ')[0])),
      ...this.zones.interactables.filter(s=>/fish|angl|cook-stove|request-board|forest-treehouse/i.test(s.id)).map(s=>{
        const marker=activity(s,'activity');
        if(s.id==='forest-treehouse'){
          marker.position=[-70,this.slime.world.support(-70,91,3,true)??0,91];
          marker.detail='到达树屋梯脚后攀上木梯，夜里可以在平台上看萤火虫。';
        }
        return marker;
      }),
      ...this.builder.ranch.getInteractables(this.player).map(s=>activity(s,'animal')),
      ...this.preserves.spots().map(s=>activity(s,'animal'))];
  }
  private makePlayer(): PlayerHandle {
    const s = this.slime, ui = this.ui;
    return {
      snow: this.snow,
      terrain: (x,z) => s.world.terrain(x,z),
      get paused() { return s.mode === 'paused'; },
      get position() { return s.position; }, get velocity() { return s.velocity; }, get grounded() { return s.grounded; }, get swimming() { return s.swimming; },
      get clinging() { return !!s.cling; }, get element() { return s.element; }, get spread() { return s.spread; },
      get hasMoveInput() { return s.keys.has('KeyW') || s.keys.has('KeyA') || s.keys.has('KeyS') || s.keys.has('KeyD'); },
      get isDashing() { return s.isDashing; },
      launch: v => { s.cling = null; s.ridePlane = null; s.umbrella.cancel(); s.velocity = [...v]; s.grounded = false; s.jumps = 1; },
      carry: (delta, surfaceY) => {
        s.position[0] += delta[0];
        s.position[2] += delta[2];
        if (surfaceY !== undefined) {
          s.position[1] = surfaceY;
          if (s.velocity[1] < 0) s.velocity[1] = 0;
          s.grounded = true;
          s.jumps = 0;
        } else {
          s.position[1] += delta[1];
        }
      },
      seatAt: (pos, plane) => {
        s.cling = null;
        s.umbrella.cancel();
        s.position[0] = pos[0];
        s.position[1] = pos[1];
        s.position[2] = pos[2];
        s.velocity[0] = 0;
        s.velocity[1] = 0;
        s.velocity[2] = 0;
        s.grounded = true;
        s.jumps = 0;
        s.ridePlane = {point: [...plane.point], normal: [...plane.normal]};
        s.renderer.setOffset(s.surfaceOffset());
      },
      clearRide: () => { s.ridePlane = null; },
      refreshBoxes: () => { s.world.refreshBoxes(); },
      toast: (text, ms) => ui.toast(text, ms), mood: (m, sec = .8) => s.setMood(m as any, sec, 70), lock: on => { s.inputLock = on; },
    };
  }
  private refreshHud() {
    this.life.refresh(this.save.data.life);
    const home = ensureHome(this.save.data.life);
    const today = realToday(), sh = this.showing, n = this.shards.count, total = SHARD_COUNT;
    const visitedToday = sh.shown.chapters.some(c => this.save.data.visited.includes(c.id));
    const objective = home.placed.length === 0
      ? `每门每日首胜 +${GATE_SHELLS} 贝壳 · 每枚时光碎片 +${SHARD_SHELLS} 贝壳`
      : !visitedToday
        ? '左侧历史故事，右侧固定玩法 · 按 B 查看今日家园手账与来客'
        : n < total
          ? `家园 Lv.${home.level} · 在港口找时光碎片或种田吸引小动物`
          : `家园 Lv.${home.level} · 碎片已集齐，继续扩建你的凝露家园`;
    this.ui.hud({
      day: `${dayLabel(today.id)} · ${today.weekday}`,
      sub: `展出 ${dayLabel(sh.shown.day)} · 家园 Lv.${home.level} · 今日首胜 ${this.save.data.homeDaily?.gates.length??0}/6`,
      objective, shards: n, total, element: this.slime.element,
      aiming: this.slime.aiming, aimReady: this.slime.aimReady, aimRecoil: this.slime.aimRecoil > 0.25,
      umbrella: this.slime.umbrellaOpen,
    });
  }
}
