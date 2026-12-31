import {levelMotion} from '../audio/journal';
import type {Plane,Vector3} from 'three';
import {mobile} from '../game/mobile';
import {L,tx} from '../i18n/locale';
import {CursorGesture,RESET_HOLD_MS} from '../input/keys';
import {MobileBody} from './mobile-body';
import {getSkin} from './skin-pref';
import {SoftMechanics} from './soft-mechanics';
import {desktopGame, desktopLookActive, desktopMouseDelta, setDesktopLook} from '../ui/desktop-window';
import type {MagicRuntime} from '../magic/runtime';
import {SpellPress} from '../magic/spell-controls';
import {transientElement} from './contact-fx';
import {GroundCameraHeight} from './camera-follow';
import {SlimeRenderer} from './render';
import {TrailDecals} from './wet-film';
import {FaceDirector,Mood} from './face';
import {Combat,isSelfSkill,skillAimStatus,stopAtMeleeTarget,type CombatTarget,type ResolvedContact,type SwingAreaEvent} from './combat';
import {CombatImpact,impactWeight,type CombatCue} from './combat-impact';
import {Tide,TIDE} from './tide';
import {TideVfx} from './tide-vfx';
import {SceneryContact} from './scenery-contact';
import {channelCastPose,skillCastPose,startCastMotion,type CastMotion} from './cast-pose';
import {attackPoint,ElementBolts,primaryPlacement,rangedReach,selectAttackTarget,sweptTarget,targetCenter,type AttackSource} from './element-combat';
import {combos,DEFAULT_ELEMENT,ELEMENT_ORDER,elementForKey,elements} from './elements';
import {aim as combatTarget,Resonance,attackStep,specialDamage,retreat,type Strike} from './resonance';
import {bodyMotion} from './action-pose';
import {meleeReach,pursuitStep,safeAttackTravel,startPursuit,type Pursuit} from './pursuit';
import {CLING,stepCling,tryAttach,tryLadder,type ClingState} from './cling';
import {createWorld,CollisionWorld,FluidVolume,GroundSurface,WorldDefinition} from './world';
import {jumpState} from '../ui/ink-feedback';
import {UMBRELLA,UmbrellaLogic} from './umbrella';
import {UpdraftVfx} from './updraft-vfx';
import {SlashVfxSystem} from './slash-vfx';
import {aimedSkillKit,LEGACY_SKILL_KITS,SkillRuntime,type CombatHudSnapshot,type ReactionResult,type SkillDef,type SkillSlot} from './skills';
import {SkillVfxSystem} from './skill-vfx';
import {BattleCollider,Box,CannonImpact,CannonLaunchSpec,firstBattleContact,FrameInput,MeshFrame,Vec,Quality,Command,cannonPositionAt,clamp,distance,idlePose,mix,smooth,solveCannonLaunch} from './types';

export interface SlimeRenderPass {color:any;depth:any;time:number;target?:any}
/** Supply the same Three.js namespace used by your scene; no second renderer is created. */
export interface SlimeContext {
 THREE:any; renderer:any; scene:any; camera:any; sun:any; controls:{enabled:boolean;target:any;update:()=>void};
 pressDashGrass?:(from:Vec,to:Vec)=>void;
 magicTargetSize?:()=>{width:number;height:number};
 prepareMagicWorld?:()=>void;
 finishMagicLoading?:()=>Promise<void>;
}
export interface SlimeOptions {
  gravityScale?:number;world:WorldDefinition;spawn:Vec;mount?:HTMLElement;ui?:boolean;input?:boolean;title?:string;trainingTargets?:Vec[];showCollisionBoxes?:boolean;sceneStats?:()=>unknown;
  /** Game-layer hooks. The legacy HUD stays hidden when ui is false; toasts and landings are forwarded here. */
  onToast?:(text:string)=>void;onLand?:(speed:number,swimming:boolean)=>void;onReady?:()=>void;onCling?:(on:boolean)=>void;
  onPracticeHit?:(basic:boolean,element:number,id:number,air:boolean,step:number)=>void;
  onNativeCast?:()=>void;
  onSwitch?:(id:number)=>void;
  onRecall?:()=>void;onFire?:()=>void;onAction?:(action:'jump'|'dodge')=>void;onUpdraft?:()=>void;
  /** Encounter targets supply foot positions. The level draws their models and HUD. */
  battleTargets?:Vec[]; burstOnEnemy?:boolean; defaultAim?:boolean; onDodgePress?:()=>void;
  /** Enables crisp short forward dash on right-click in Home exploration (with wall & ground safety checks). */
  homeDash?:boolean;
  /** Ground or basin elevation for a local fall limit, including streamed terrain. */
  rescueGroundAt?:(x:number,z:number)=>number|undefined;
  createMagic?:(actor:SlimeCharacter)=>MagicRuntime;
  elementCombat?:boolean;
  onCombatCue?:(cue:CombatCue)=>void;
  primarySceneryContact?:(from:Vec,to:Vec,radius:number,limit:number)=>{point:Vec;t:number}|undefined;
  onBattleCloneBurst?:(point:Vec,element:number)=>void;
  onBattleSceneryHit?:(point:Vec,element:number)=>void;
  onBattleHit?:(target:CombatTarget,damage:number,element:number,reaction:ReactionResult|null,point:Vec,source?:AttackSource,result?:ResolvedContact)=>void;
  /** Fired during active hit window of every combo attack so farm plots & interactive world objects can react. */
  onElementAttack?:(ev:SwingAreaEvent)=>void;
  /** Optional cozy lifestyle buff multipliers (move_speed, glide_lift, combat_boost). */
  buffBonus?:()=>{moveSpeed:number;glideLift:number;combatBoost:number};
}

const CANNON = {speed: 28, maxSpeed: 36, gravity: 9.8, aimDistance: 40, fireInterval: 0.35, clearance: 0.03};
const LAUNCH_CAM = {height: 0.60, shoulder: 0.45, blendSeconds: 0.18};
const HOME_DASH = {duration: 0.18, speed: 17.5, cooldown: 0.50};
export const CAMERA_ARM_MIN = 1.2;
export const CAMERA_ARM_MAX = 26.0;
export type MenuPointerId =
  | 'star' | 'alt' | 'voyage' | 'quickMenu' | 'angling' | 'orchard' | 'help'
  | 'dex' | 'companions' | 'people' | 'map' | 'sports' | 'duel' | 'flight' | 'gate' | 'forms';

function createUI(mount?:HTMLElement){
 const ui=document.createElement('div');ui.id='slime-ui';ui.innerHTML=`
 <div class="brand"><div class="brand-mark">◡</div><div><strong>凝露港 · 史莱姆漫游</strong><small>NINGLU HARBOR / SLIMEFABLE</small></div></div>
 <div class="top-actions"><label class="small-button quality-label"><select id="quality" aria-label="画质"><option value="high">高画质</option><option value="balanced">平衡画质</option></select></label><button class="small-button hidden" id="observe">返回观景</button><button class="small-button" id="reset">重置角色</button></div>
 <div class="metrics"><div class="status" id="status">正在唤醒果冻…</div><div id="metrics"></div></div>
 <section class="intro glass"><div class="eyebrow">A LITTLE JELLY, A QUIET HARBOR</div><h1>在晴雨之间<br>软软地出发。</h1><p>让身体随脚步轻轻晃动，留下一路元素印记。<br>分出一小团自己，再把它们慢慢收回来。</p><button id="play" class="primary"><span>开始游玩</span><span>↗</span></button><small class="note">桌面键鼠体验 · 原生软体模拟 · 六属性切换</small></section>
 <section class="element-panel glass"><div class="element-title"><span>身体里的六种天气</span><span>ELEMENT / 01—06</span></div><div class="elements">${ELEMENT_ORDER.map((id,i)=>{
   const e=elements[id],active=id===DEFAULT_ELEMENT;
   return `<button class="element ${active?'active':''}" data-element="${id}" style="--element:${e.color}" aria-label="切换${e.name}属性" aria-pressed="${active}"><b>${e.icon}</b><span>${e.name}</span><kbd>${i+1}</kbd></button>`;
 }).join('')}</div><div class="element-description"><b id="element-tag">${elements[DEFAULT_ELEMENT].tag} / ${elements[DEFAULT_ELEMENT].name}</b><span id="element-trail">${elements[DEFAULT_ELEMENT].trail}</span></div></section>
 <div class="hint"><div><kbd>W A S D</kbd> 移动 <kbd>Shift</kbd> 冲刺 <kbd>空格</kbd> 两段跳 / 风属性长按气流化伞飞起 <kbd>C</kbd> 摊开</div><div><kbd>G</kbd>/<kbd>右键</kbd> 瞄准 · 左键发射 <kbd>X</kbd> 回收 <kbd>左键</kbd> 连击 <kbd>滚轮</kbd> 视距 <kbd>Esc</kbd> 暂停</div></div><div class="crosshair ue-crosshair"><i></i><i></i><i></i><i></i></div>
 <div class="combo hidden"><span id="shot-count">分身 0 / 5</span><strong id="combo-name">自由漫游</strong><small id="combat-hint">沿码头前行，可在木靶旁试试四段连击</small></div><div class="toast" role="status"></div>`;
 (mount??document.body).appendChild(ui);ui.classList.add('viewing');
 const $=(s:string)=>ui.querySelector(s) as HTMLElement;
 return {ui,$};
}

export class SlimeCharacter {
 position:Vec=[0,0,0];velocity:Vec=[0,0,0];forward:Vec=[0,0,-1];grounded=true;jumps=0;spread=0;element=DEFAULT_ELEMENT;quality:Quality=mobile?'balanced':'high';mode:'observe'|'play'|'paused'='observe';yaw=0;pitch=.23;arm=2.6;currentArm=2.6;keys=new Set<string>();generation=0;swimming=false;submerged=false;
 /** Optional CPU ocean wave sampler injected by Home scene for wave-synced buoyancy & rocking. */
 oceanWaveSampler:((x:number,z:number,time:number)=>{height:number;normal:Vec;velocityY:number;seaLevel:number}|null)|null=null;
 private surfaceJumpLock=0;private waterNormal:Vec|null=null;private smoothedWaterNormal:Vec=[0,1,0];private waterWaveVelY=0;
 /** Active moving/tilted ride surface plane (e.g. park swing plank) locked while riding. */
 ridePlane:{point:Vec;normal:Vec}|null=null;
 onDashStart?:()=>void;
 get isDashing(){return this.homeDashTimer>0}
 readonly bodyShape='dome';readonly shapeBlend=1;
 private dewTouch?:{at:number;speed:number;generation:number};
 private landedOnSolid(speed:number){
   this.soft.onLand(speed);
   this.dewTouch={at:this.elapsed,speed,generation:this.generation};
 }
 humanoid=false;
 setHumanoid(active:boolean){
  if(this.humanoid===active)return;
  this.humanoid=active;this.renderer.setBodyVisible(!active);
  this.cancelSwing();this.attackAfterDodge=false;
  this.keys.clear();this.cancelMagicInput();this.umbrella.cancel(true);this.updraftVfx.reset();this.umbrellaCloseOnTap=false;this.wasUpdraft=false;this.wasLifting=false;this.cling=null;
 }
 readonly umbrella=new UmbrellaLogic();
 readonly soft=new SoftMechanics();
 readonly updraftVfx:UpdraftVfx;
 readonly slashVfx:SlashVfxSystem;
 readonly skills:SkillRuntime;
 readonly magic:MagicRuntime|null;
 paw?:FrameInput['paw'];
 skateTrail?:ReadonlySet<number>;
 private readonly press = new SpellPress((element,phase,dt)=>{
  if(phase==='start')this.face.pulse(element===1?'Happy':'Attack',.35,52);
  if(element===5){
   if(phase==='hold')this.impact=Math.max(this.impact,.5);
   if(phase==='release'){this.jumpStretch=.42;this.shake=Math.max(this.shake,.033);}
  }
  this.magic?.channel(element,phase,dt);
 },()=>this.attack());
 private cutPointer:number|null=null;
 private restoreLookAfterCut=false;
 private previousTouchAction?:string;
 private lookTouch:{id:number;x:number;y:number;travel:number;tapAttack:boolean}|null=null;
 private cutX=0;
 private cutY=0;
 private qDown=false;
 private magicInputLocked=false;
 readonly tide:Tide;
 get tideCombat(){return !!this.options.battleTargets||this.tide.hasEnemies;}
 readonly skillVfx:SkillVfxSystem;
 private sentAnchor:Vec=[0,0,0];private frameAnchor:Vec|null=null;
 face=new FaceDirector();private lastShotCount=0;private lastSafe:Vec=[0,0,0];
 private lastWalkable?:Vec;
 renderer:SlimeRenderer;decals:TrailDecals;combat:Combat;readonly mobileBody?:MobileBody;worker=mobile?undefined:new Worker(new URL('./sim.worker.ts',import.meta.url),{type:'module'});busy=false;elapsed=0;simDt=0;lastRequest=0;commands:Command[]=[];recycle:Pick<MeshFrame,'positions'|'normals'|'slots'>|undefined;latest:MeshFrame|null=null;ready=false;running=true;debugFreeze=false;
 aiming=false;aimReady=false;aimRecoil=0;launchCooldown=0;
 frameTimes:number[]=[];workerTimes:number[]=[];meshTimes:number[]=[];resets=0;workerErrors:string[]=[];dropped=0;received=0;
 private pendingImpacts:CannonImpact[]=[];
 private sentLaunches=0;
 private get occupiedShots(){
  const live=this.latest?.generation===this.generation?this.latest.shots.length:0;
  return live+this.sentLaunches+this.commands.filter(c=>c.type==='launch').length;
 }
 private jumpRequest=false;private jumpBuffer=0;private coyoteTimer=0;private jumpHeld=false;private umbrellaCloseOnTap=false;private wasUpdraft=false;private wasLifting=false;private jumpStretch=0;private airBounce=0;
 private homeDashTimer=0;private homeDashCooldown=0;private homeDashBuffer=0;private homeDashDir:[number,number]=[0,-1];private homeDashTrailTimer=0;
 private floatingLabels:{el:HTMLElement;pos:Vec;height:number;offsetX:number;age:number;ttl:number}[]=[];
 /** Level-authored dodges feed displacement through the usual capsule, floor and camera. */
 dodgeMotion:Vec|null=null;
 /** Only the RPG supplies a target; other scenes keep their existing camera and casting controls. */
 battleAim?:{target:CombatTarget|null;hard:boolean;duel?:boolean;denied:(text:string)=>void};
 inputLock=false;cling:ClingState|null=null;private clingCooldown=0;private clingPush=0;private detachRequest=false;
 private launchTarget:Vec=[3,0,13];private pendingCannon:CannonLaunchSpec|null=null;private rightAimHeld=false;
 private impact=0;private dragging=false;private toastTimer=0;private camPos:any;private target:any;private saved:any;private lastUi=0;private lastPerf=performance.now();
 private targetMeshes:any[]=[];private targetLabels:HTMLElement[]=[];private lightning:any;private lightningPositions=new Float32Array(6*32*2*3);
 private cameraHeight=new GroundCameraHeight();
 private shake=0;private aimBlend=0;private launchBlocked=false;private listeners:{target:EventTarget;type:string;fn:EventListener}[]=[];
 readonly combatImpact?:CombatImpact;
 readonly scenery?:SceneryContact;
 private elementBolts?:ElementBolts;
 private attackBatch=0;
 private swingSource?:AttackSource;
 private swingDuration=.25;
 private waterSweepFromLeft=false;
 private swingPlacement?:{point:Vec;radius:number;forward:Vec};
 private swingTarget?:CombatTarget;
 private swingAim?:Vec;
 private pursuit?:Pursuit;
 private attackAfterDodge=false;
 private manualLookUntil=0;
 readonly resonance?:Resonance;
 private castMotion?:CastMotion;
 private castAccent=0;
 private accentSide=1;
 private castSource?:AttackSource;
 private baseBoxCount=0;private pendingDynamicBoxes:Box[]|null=null;
 private baseSurfaceCount=0;private pendingDynamicSurfaces:{surfaces:GroundSurface[];fluids?:FluidVolume[];bounds?:{min:Vec;max:Vec}}|null=null;
 readonly T:any;readonly world:CollisionWorld;readonly ui:HTMLElement;private $:(s:string)=>HTMLElement;private spawn:Vec;private worldPending=true;

 constructor(readonly ctx:SlimeContext,readonly options:SlimeOptions){
  this.T=ctx.THREE;this.world=createWorld(options.world);if(mobile)this.mobileBody=new MobileBody(this.world);this.baseBoxCount=this.world.boxes.length;this.baseSurfaceCount=this.world.definition.surfaces.length;
  this.spawn=[...options.spawn];this.position=[...this.spawn];this.lastSafe=[...this.spawn];
  const view=createUI(options.mount);this.ui=view.ui;this.$=view.$;this.ui.id='slime-ui';if(options.ui===false)this.ui.style.display='none';
  this.$('.brand strong').textContent=options.title??'史莱姆 · 可复用角色';
  this.renderer=new SlimeRenderer(ctx,this.world);this.decals=new TrailDecals(this.T,this.world,ctx);this.combat=new Combat(options.battleTargets??options.trainingTargets??[],!options.battleTargets);
  if(options.elementCombat)this.combat.nextSwingDirection=()=>this.forward;
  else if(options.battleTargets)this.combat.nextSwingDirection=()=>this.meleeAim();
  this.combat.attackOrigin=()=>this.position;
  const balanced=()=>this.quality==='balanced';
  this.slashVfx=new SlashVfxSystem(ctx,balanced);
  this.skillVfx=new SkillVfxSystem(ctx,balanced);
  this.tide=new Tide(this.combat,new TideVfx(this.skillVfx.root),stage=>options.onCombatCue?.({
   element:0,weight:stage==='burst'?'heavy':'contact',tide:stage,
  }),options.battleTargets?[]:this.combat.targets);
  this.updraftVfx=new UpdraftVfx(this.T,ctx.scene);
  this.skills=new SkillRuntime(options.elementCombat?aimedSkillKit(!!options.homeDash):options.createMagic?undefined:LEGACY_SKILL_KITS);
  if(options.elementCombat){
   const r=this.resonance=new Resonance();
   r.onPress=heavy=>this.attack(heavy);
   r.onBeat=a=>a.body==='slime'?this.specialBeat(a):r.onFormBeat?.(a);
   r.onStart=a=>{
    this.castMotion=undefined;this.cancelSwing();
    if(a.body==='slime'){
     this.face.strike(attackStep(a.kind),a.duration);
     this.forward=a.forward;
     const source:AttackSource={kind:'basic',step:attackStep(a.kind),batch:++this.attackBatch,technique:a.kind};
     this.swingSource=source;this.combatImpact?.cast(a.el,source);
     if(a.kind!=='plunge'&&!rangedReach[a.el])this.slashVfx.playSwing(a.el,source.step,a.origin,a.forward,a.duration,a.forward);
    }
   };
   this.combatImpact=new CombatImpact(ctx.scene,options.onCombatCue);
   this.scenery=new SceneryContact(this.world,(point,element,strong,direction)=>{
    if(this.combatImpact!.scenery(point,element,strong,direction))
     this.slashVfx.spawnBurst(point,element,strong?22:12,strong?2.2:1.55);
   });
   this.elementBolts=new ElementBolts(options.primarySceneryContact);
   this.combat.isRangedPrimary=element=>!!rangedReach[element];
  }
  this.magic=options.createMagic?.(this)??null;
  if(this.magic){
   this.previousTouchAction=ctx.renderer.domElement.style.touchAction;
   ctx.renderer.domElement.style.touchAction='none';
  }
  this.combat.onSwingStart=ev=>{
   this.face.strike(ev.comboIndex,ev.duration);
   const origin:Vec=[this.position[0],this.position[1],this.position[2]];
   this.swingPlacement=undefined;
   this.swingAim=undefined;
   this.pursuit=undefined;
   const reach=this.elementBolts&&rangedReach[ev.element];
   const placement=reach?primaryPlacement(ev.element,ev.comboIndex):undefined;
   const range=placement?.reach??reach??meleeReach(ev.element);
   if(this.elementBolts){
    this.swingTarget=combatTarget(this,range,ev.comboIndex?this.swingTarget:undefined,ev.forward);
    this.resonance?.mark(this.swingTarget);
    this.swingAim=attackPoint(this.world,origin,ev.forward,this.swingTarget,!!placement,placement?.distance??range,this.placementHeight(this.swingTarget));
    const dx=this.swingAim[0]-origin[0],dz=this.swingAim[2]-origin[2],d=Math.hypot(dx,dz);
    if(d>.01)this.forward=this.combat.direction=[dx/d,0,dz/d];
    if(!reach&&this.swingTarget&&Math.abs(this.swingTarget.position[1]-origin[1])<1)
     this.pursuit=startPursuit(origin,this.combat.direction,d,ev.element,ev.comboIndex);
   }
   if(reach){
    if(placement){
     const point=this.swingAim!,forward=this.combat.direction;
     this.swingPlacement={point,radius:placement.radius,forward};
     const waterSweep=ev.element===0&&ev.comboIndex===1;
     this.slashVfx.playPlaced(ev.element,ev.comboIndex,point,forward,ev.duration,waterSweep&&this.waterSweepFromLeft);
     if(waterSweep)this.waterSweepFromLeft=!this.waterSweepFromLeft;
    }
   }else this.slashVfx.playSwing(ev.element,ev.comboIndex,origin,this.combat.direction,ev.duration,this.pursuit?.forward);
   if(this.combatImpact){
    this.swingSource={kind:'basic',batch:++this.attackBatch,step:ev.comboIndex};
    this.swingDuration=ev.duration;
    this.combatImpact.cast(ev.element,this.swingSource);
   }else this.shake=Math.max(this.shake,ev.isFinisher?.022:.009);
  };
  this.combat.onSwingArea=(ev,damage)=>{
   this.skills.addEnergy(ev.isFinisher?12:7);
   if(this.elementBolts&&rangedReach[ev.element]){
    if(primaryPlacement(ev.element,ev.comboIndex)){
     const placement=this.swingPlacement;
     if(placement){
      const {point,radius,forward}=placement;
      this.scenery?.area(point,radius,ev.element,ev.isFinisher);
      this.combat.hitTargetsInRadius(point,radius,ev.element,damage,this.elapsed,
       (target,amount,element,reaction,result)=>this.hit(target,amount,element,reaction,target.position,this.swingSource,result),true);
      this.options.onElementAttack?.({...ev,origin:point,forward,range:0,radius,shape:'Sphere',exec:'AoE',contact:true});
     }
     return;
    }
    const flight=this.elementBolts.launch(ev,this.swingSource!,damage,this.swingAim!);
    if(flight)this.slashVfx.playFlight(ev.element,ev.comboIndex,flight,this.swingDuration);
    return;
   }
   const yaw=Math.atan2(ev.forward[0],ev.forward[2]);
   if(ev.shape==='Cone')this.scenery?.fan(ev.origin,yaw,ev.range,.91,ev.element,ev.isFinisher,.5);
   else if(ev.exec==='AoE')this.scenery?.area(ev.origin,ev.radius,ev.element,ev.isFinisher);
   else this.scenery?.lane(ev.origin,yaw,ev.range,ev.radius*2,ev.element,ev.isFinisher,.5);
   this.options.onElementAttack?.(ev);
  };
  this.camPos=new this.T.Vector3();this.target=new this.T.Vector3();this.saved={position:ctx.camera.position.clone(),target:ctx.controls.target.clone(),fov:ctx.camera.fov,near:ctx.camera.near};
  if(!options.battleTargets)this.createTraining();
  this.createLightning();this.combat.blocked=(a,b)=>!!this.world.cast([a[0],a[1]+.35,a[2]],[b[0],b[1]+.35,b[2]],.01);
  if(this.worker){this.worker.onmessage=e=>{if(this.running)this.receive(e.data)};this.worker.onerror=e=>this.fail(e.message);}if(options.input!==false)this.bind();this.toast('场景已就绪，正在生成史莱姆');
 }

 get umbrellaOpen(){return this.umbrella.open}

 private onDeck=false;
 get ridingDeck(){return this.onDeck;}
 attachDeck(point:Vec,normal:Vec){
  if(!this.onDeck){
   this.cancelMagicInput();
   this.magic?.endExploration();
  }
  this.onDeck=true;
  this.homeDashTimer=0;
  this.position=point;
  this.ridePlane={point,normal};
 }
 releaseDeck(){
  if(this.onDeck){this.ridePlane=null;this.magic?.prepare();}
  this.onDeck=false;
 }
 surfaceOffset():Vec{
  const fa=this.frameAnchor;let o:Vec=[0,0,0];
  if(fa){o=[this.position[0]-fa[0],this.position[1]-fa[1],this.position[2]-fa[2]];const l=Math.hypot(...o);if(!this.onDeck&&l>.6)o=o.map(v=>v*.6/l) as Vec;}
  return o;
 }
 fishingCastPose(seconds:number){
  if(seconds<0||seconds>=.50)return;
  if(seconds<.18)this.impact=Math.max(this.impact,.44*Math.sin(seconds/.18*Math.PI*.5));
  else this.jumpStretch=Math.max(this.jumpStretch,.62*Math.sin((seconds-.18)/.32*Math.PI));
 }
 private gardenWalk:[number,number]|null=null;
 setGardenWalk(direction:[number,number]|null){this.gardenWalk=direction;}
 plantingPose(phase:number){
  this.impact=Math.max(this.impact,.68*Math.sin(Math.PI*clamp(phase,0,1)));
 }
 dodgePose(phase:number){
  if(phase<.14||phase>.82)this.impact=Math.max(this.impact,.35);
  else this.jumpStretch=Math.max(this.jumpStretch,.19*Math.sin(phase*Math.PI));
 }
 render(pass:SlimeRenderPass){
  if(!this.running||this.humanoid)return;
  this.renderer.setOffset(this.surfaceOffset());
  if(this.running)this.renderer.render(pass,this.forward,this.element,this.quality,actor=>this.decals.render(pass,actor,this.quality));
 }

 resonateBorrow(slot:SkillSlot){
  this.face.skill(slot);
  this.resonance?.interrupt();this.castMotion=startCastMotion(this.element,slot,this.forward,!!this.resonance);
 }
 jump(){
  if(this.grounded&&this.resonance?.onJump?.())this.resonance.launch=.29;
  this.jumpRequest=true;this.jumpBuffer=.12;
  if(this.resonance&&this.grounded&&this.combat.active&&this.combat.index===2&&this.swingTarget?.health){
    this.resonance.launch=.29;this.pursuit=undefined;
  }
 }
 /** Shared press/release entry for keyboard Space and touch jump button (enables hold-Space updraft umbrella flight). */
 setJumpHeld(held:boolean){
  if(held){
   if(this.jumpHeld)return;
   this.jumpHeld=true;
   if(this.element===1&&!this.humanoid&&this.umbrella.open&&!this.grounded&&!this.cling&&!this.swimming&&!this.submerged){
    this.umbrellaCloseOnTap=true;
   }else{
    this.umbrellaCloseOnTap=false;
    this.jump();
   }
  }else{
   this.jumpHeld=false;
   if(this.umbrellaCloseOnTap&&!this.umbrella.holdTriggered&&this.umbrella.open){
    this.umbrella.cancel();
   }
   this.umbrellaCloseOnTap=false;
  }
 }
 setSurfaceJumpLock(seconds:number){this.surfaceJumpLock=Math.max(this.surfaceJumpLock,seconds);}
 launch(target:Vec){this.commands.push({type:'launch',target:[...target]});}
 setMood(mood:Mood,duration=.8,priority=60){this.face.pulse(mood,duration,priority);}
 private meleeAim():Vec|undefined{
  const t=this.battleAim?.target;
  if(t&&t.health>0&&!this.combat.blocked(this.position,t.position)){
   const dx=t.position[0]-this.position[0],dz=t.position[2]-this.position[2],d=Math.hypot(dx,dz);
   if(d>.01)return [dx/d,0,dz/d];
  }
 }
 private specialBeat(a:Strike){
  const {target,el,kind,forward}=a,step=attackStep(kind);
  const source=this.swingSource;
  if(!source)return;
  const amount=specialDamage(el,kind),landing=kind==='plunge',point:Vec=[...this.position];
  if(landing){
    this.slashVfx.playSwing(el,3,point,forward,.34);
    this.slashVfx.spawnBurst(point,el,22,3.2);
  }
  const ranged=!landing&&!!rangedReach[el];
  if(ranged){
    if(!this.combat.targets.includes(target)||target.health<=0||this.combat.blocked(point,target.position))return;
    const end=attackPoint(this.world,point,forward,target,el===4,rangedReach[el]!,this.airborneCast?target.position[1]:undefined);
    if(el!==4){
      const ev:SwingAreaEvent={element:el,comboIndex:0,origin:point,forward,range:rangedReach[el]!,radius:.2,shape:'Sphere',exec:'Projectile',isFinisher:kind==='counter'};
      const flight=this.elementBolts!.launch(ev,source,amount,end);
      if(flight)this.slashVfx.playFlight(el,0,flight,.35);
      this.skills.addEnergy(7);return;
    }
    this.slashVfx.playPlaced(el,step,end,forward,.38);
  }
  this.skills.addEnergy(landing?12:7);
  for(const t of this.combat.targets){
    if(!t.health||this.combat.blocked(point,t.position))continue;
    const d=Math.hypot(t.position[0]-point[0],t.position[2]-point[2]);
    if(landing?(d>2.55||Math.abs(point[1]-t.position[1])>1.15):
      t!==target||d>(ranged?rangedReach[el]!:2.35)||Math.abs(point[1]-t.position[1])>3.6)continue;
    this.combat.applyHitToTarget(t,amount,el,this.elapsed,(enemy,damage,id,reaction,result)=>
      this.hit(enemy,damage,id,reaction,enemy.position,source,result),point,'primary',kind);
  }
 }
 attack(heavy=false){
  if(this.elementBolts&&(!this.primaryReach||this.resonance?.counter)&&(this.isDashing||this.dodgeMotion)){
   this.attackAfterDodge=true;
   return;
  }
  if(this.resonance&&!this.humanoid&&!this.swimming&&!this.cling&&!this.onDeck&&!this.umbrella.open&&
     this.resonance.start(this,'slime',heavy))return;
  if(!this.elementBolts)this.forward=this.meleeAim()??this.forward;
  this.combat.attack(this.element,this.forward);
 }
 private cancelSwing(){
  this.combat.active=false;this.combat.index=-1;this.combat.clearQueuedAttack();
  this.swingTarget=undefined;this.swingAim=undefined;this.swingPlacement=undefined;this.pursuit=undefined;
 }
 get primaryReach(){return this.elementBolts?rangedReach[this.element]:undefined;}
 get airborneCast(){return !this.grounded&&!this.swimming&&!this.submerged&&!this.cling&&!this.onDeck;}
 private placementHeight(target?:CombatTarget|null){
  if(!this.airborneCast)return undefined;
  // A deliberate lock can aim down. Passive aim assistance only adjusts the bearing.
  const lock=this.battleAim;
  return target&&lock?.target===target&&(lock.hard||lock.duel)?target.position[1]:this.position[1];
 }
 private skillSource(def:SkillDef):AttackSource|undefined {
  return def.feedbackBatch===undefined?undefined:{kind:'skill',batch:def.feedbackBatch,slot:def.slot,beat:def.feedbackBeat};
 }
 renderCombat(draw:()=>void){
  if(!this.combatImpact){draw();return;}
  this.combatImpact.render(this.ctx.camera,this.world,draw,!this.magicInputAvailable||!!this.magic?.cutting);
 }
 get dashFeedback(){return {active:this.isDashing,cooldown:this.homeDashCooldown,duration:HOME_DASH.cooldown};}
 get jumpFeedback(){return jumpState(this.umbrella,this.jumpHeld);}
 get primaryCharge(){return this.press.progress(performance.now());}
 get aimedSplit(){return this.aiming&&this.aimReady?this.launchTarget:undefined;}
 private recallGeneration=-1;
 recallSplits(){this.recallGeneration=this.generation;}
 get holdingUltimate(){return this.qDown;}
 get canChannel(){return !!this.magic&&!!this.options.homeDash;}
 get magicInputAvailable(){
  return this.mode==='play'&&!this.inputLock&&!this.onDeck&&
    [...this.pointerMenus].every(menu=>menu==='alt');
 }
 /** Returns true only during active hostile encounters (Invasion / Duel / RPG), never near passive training dummies. */
 hasCombatFocus():boolean{
  return !!(this.battleAim?.target&&this.battleAim.target.health>0);
 }
 beginPrimary(pointer:number){
  if(this.humanoid||!this.magicInputAvailable||this.magic?.cutting)return;
  if(this.aiming||this.keys.has('KeyG')){this.fire();return;}
  if(this.resonance?.counter){this.attack();return;}
  if(!this.umbrella.open&&!this.onDeck&&!this.swimming&&!this.cling&&this.resonance?.canAir(this)){
   this.resonance.press(pointer);return;
  }
  // In active hostile combat, fire immediately at 0ms on press (no 280ms on-release delay or accidental 0-dmg channel).
  if(this.hasCombatFocus()){this.attack();return;}
  if(this.canChannel){
   // Clear any stale pointer left behind by a missed pointerup (e.g. tab switch / window blur).
   this.press.cancel();
   this.press.begin(pointer,this.element,performance.now());
  }
  else this.attack();
 }
 endPrimary(pointer:number){if(this.resonance?.release(pointer))return;this.press.end(pointer,performance.now());}
 cancelPrimary(pointer:number){this.resonance?.cancelPress();this.press.cancel(pointer);}
 pressUltimate(){
  if(this.humanoid||this.qDown||!this.magicInputAvailable)return;
  this.qDown=true;
  if(this.magic?.cutting){this.magic.cut('cancel',0,0);this.cutPointer=null;this.finishCutLook();return;}
  if(this.magic?.resumeTimeInput('down'))return;
  if(this.castSkill('Q'))this.magic?.qHold(true);
 }
 releaseUltimate(){
  if(!this.qDown)return;
  this.qDown=false;
  this.magic?.resumeTimeInput('up');
  this.magic?.qHold(false);
 }
 cancelMagicInput(){
  this.attackAfterDodge=false;this.castAccent=0;
  this.castMotion=undefined;
  this.press.cancel();this.qDown=false;this.cutPointer=null;this.lookTouch=null;this.restoreLookAfterCut=false;
  this.magic?.cancel();
 }
 magicFrozen(target:CombatTarget){return this.tide.frozen(target);}
 magicHit(center:Vec,def:SkillDef){
  if(def.archetype==='time_stop'&&def.range>0){
   const feedback=(beat:'pulse'|'finish')=>{
    const source=this.skillSource({...def,feedbackBeat:beat});
    return (t:CombatTarget,d:number,e:number,r:ReactionResult|null,res:ResolvedContact)=>this.hit(t,d,e,r,t.position,source,res);
   };
   this.tide.open(center,def,this.elapsed,feedback('pulse'),feedback('finish'));
   return;
  }
  this.scenery?.area(center,def.radius,def.element,true);
  this.combat.hitTargetsInRadius(center,def.radius,def.element,def.damage,this.elapsed,(t,dmg,el,reaction,result)=>{
   if(result.kind!=='block'&&!this.magicFrozen(t)&&this.options.battleTargets&&(def.archetype==='twister'||def.archetype==='singularity')){
    const dx=center[0]-t.position[0],dz=center[2]-t.position[2];
    const distance=Math.hypot(dx,dz);
    if(distance>.12){
     const fraction=Math.min(.85,distance-.12)/distance;
     const pos=this.world.moveCapsule(t.position,[dx*fraction,0,dz*fraction],.27,.75).position;
     const floor=this.world.support(pos[0],pos[2],pos[1]+.45);
     if(floor!==null&&Math.abs(floor-t.position[1])<=.55)t.position=[pos[0],floor,pos[2]];
    }
   }
   this.hit(t,dmg,el,reaction,t.position,this.skillSource(def),result);
  },!!(this.options.battleTargets||this.elementBolts),def.slot,undefined,def.knockback??0);
 }
 magicCutHit(plane:Plane,def:SkillDef,origin:Vec,range:number,withinStroke?:(point:Vector3,radius:number)=>boolean){
  const camera=this.ctx.camera;
  for(const target of this.combat.targets){
   if(target.health<=0||distance(origin,target.position)>range||this.combat.blocked(origin,target.position))continue;
   const p=new this.T.Vector3(...target.position);p.y+=.55;
   if(withinStroke&&!withinStroke(p,.65))continue;
   if(Math.abs(plane.distanceToPoint(p))>.65)continue;
   p.project(camera);
   if(p.z < -1||p.z > 1||Math.abs(p.x)>1.05||Math.abs(p.y)>1.05)continue;
   this.combat.applyHitToTarget(target,def.damage,def.element,this.elapsed,(t,dmg,el,r,result)=>this.hit(t,dmg,el,r,t.position,this.skillSource(def),result),undefined,def.slot);
  }
 }
 /** Casts the active element's E (Tactical), R (Follow-up/Control), or Q (Elemental Burst) ARPG skill. */
 islandSkills?:{cast:(slot:SkillSlot)=>boolean;hud:(state:CombatHudSnapshot)=>void};
 castSkill(slot:SkillSlot):SkillDef|null{
  if(this.humanoid||this.inputLock||this.options.battleTargets&&this.mode!=='play'||this.magic&&!this.magicInputAvailable)return null;
  if(this.magic?.cutting)return null;
  if(this.islandSkills?.cast(slot))return null;
  if(slot==='Q'&&this.element===0&&this.tide.remaining>0){this.tide.burst(this.elapsed);this.face.strike(3,.6);return null;}
  const check=this.skills.canCast(this.element,slot);
  if(!check.ok){
   if(check.reason==='energy')this.toast(`${check.def.name} 能量不足（${Math.floor(this.skills.energy)}/${check.def.energyCost}）`);
   return null;
  }
  const battleTide=check.def.archetype==='time_stop'&&this.tideCombat;
  if(battleTide)check.def={...check.def,range:TIDE.range,damage:TIDE.opening};
  let aimPoint:Vec|undefined;
  const ranged=this.primaryReach&&check.def.range>0;
  const lock=this.battleAim;
  let target=this.elementBolts?combatTarget(this,check.def.range,this.resonance?.marked):lock?.target;
  if(battleTide&&target&&!this.tide.hostile(target)){
   target=selectAttackTarget(this.world,this.position,this.forward,TIDE.range,
    this.combat.targets.filter(this.tide.hostile),lock?.target??undefined,true);
  }
  if(!ranged&&lock?.hard&&lock.target&&lock.target.health>0&&!isSelfSkill(check.def)){
   const status=skillAimStatus(this.position,lock.target.position,check.def,this.combat.blocked);
   if(status!=='ready'){lock.denied(status==='far'?'超出'+check.def.shortName+'射程':'目标受遮挡');return null;}
  }
  if(!ranged&&target&&target.health>0&&!isSelfSkill(check.def)){
   const status=skillAimStatus(this.position,target.position,check.def,this.combat.blocked);
   if(status==='ready')aimPoint=[...target.position];
  }
  const skill=this.skills.cast(this.element,slot);
  if(!skill)return null;
  this.options.onNativeCast?.();
  const castDef=battleTide?check.def:skill;
  const def=this.combatImpact?{...castDef,feedbackBatch:++this.attackBatch}:castDef;
  const origin:Vec=[...this.position];
  const fwd:Vec=[...this.forward];
  const projectile=def.archetype==='projectile';
  const airY=this.placementHeight(target);
  if(ranged)aimPoint=attackPoint(this.world,origin,fwd,target??undefined,!projectile,def.range,airY);
  else if(this.elementBolts&&!aimPoint&&def.range>0&&!isSelfSkill(def)&&def.archetype!=='cleave'){
   const distance=def.archetype==='bolt'||def.archetype==='fist'?def.range*.65:def.range;
   aimPoint=attackPoint(this.world,origin,fwd,undefined,true,distance,airY);
  }
  if(airY!==undefined&&aimPoint&&!ranged&&target&&!projectile&&def.archetype!=='chain')aimPoint[1]=airY;
  if(aimPoint){
   const dx=aimPoint[0]-origin[0],dz=aimPoint[2]-origin[2],d=Math.hypot(dx,dz);
   if(d>.01){fwd[0]=dx/d;fwd[2]=dz/d;this.forward=[...fwd];}
  }
  this.resonance?.interrupt();this.resonance?.mark(target??undefined);
  this.castMotion=startCastMotion(def.element,slot,fwd,!!this.resonance);
  this.castSource=this.skillSource(def);
  this.face.pulse(slot==='Q'?'Happy':'Attack',slot==='Q'?.65:.42,65);
  this.face.skill(slot);
  if(this.combatImpact)this.combatImpact.cast(def.element,this.skillSource(def)!);
  else this.shake=Math.max(this.shake,slot==='Q'?.045:.022);
  if(def.archetype==='dash'&&def.dashDist){
   const dx=fwd[0]*def.dashDist,dz=fwd[2]*def.dashDist;
   if(this.elementBolts){
    if(this.combat.active&&this.pursuit)this.cancelSwing();
    this.position=safeAttackTravel(this.world,this.position,dx,dz,this.grounded);
    this.velocity[0]=this.velocity[2]=0;
   }else{
    const moved=this.world.moveCapsule(this.position,[dx,0,dz],.22,.5);
    const ty=this.world.support(moved.position[0],moved.position[2],this.position[1]+.6);
    if(ty!==null)moved.position[1]=Math.max(moved.position[1],ty);
    this.position=moved.position;
    this.velocity[0]=fwd[0]*6;this.velocity[2]=fwd[2]*6;
   }
  }else if(def.archetype==='leap_slam'){
   this.velocity[1]=5.2;this.grounded=false;this.impact=.42;
  }else if(def.archetype==='slam'||def.archetype==='sweep'){
   this.slashVfx.playSwing(def.element,3,origin,fwd,.36);
   this.impact=.32;
  }else if(!this.castMotion){
   this.jumpStretch=.26;
  }
  const dashEnd=(this.options.battleTargets||this.elementBolts)&&def.archetype==='dash'?this.position:undefined;
  if(!this.magic?.cast(slot,def,origin,fwd,aimPoint)){
   // Delayed waves and returning blades retain the cast plane even after landing.
   const plane=airY!==undefined&&!projectile ? aimPoint?.[1]??origin[1] : undefined;
   this.skillVfx.triggerSkill(def,origin,fwd,this.skillCallbacks(origin,plane),aimPoint,dashEnd);
  }
  if(this.magic?.cutting){
   this.cutX=0;this.cutY=0;this.press.cancel();
   this.restoreLookAfterCut=document.pointerLockElement===this.ctx.renderer.domElement;
   this.releaseForControls();
  }
  this.spawnFloatingText(origin,`${def.icon} ${def.name}`,elements[def.element].rim,1.25);
  return def;
 }
 getCombatHudState():CombatHudSnapshot{
  const state=this.skills.snapshot(this.element);
  state.tideLeft=this.tide.remaining;
  this.islandSkills?.hud(state);
  return state;
 }
 private skillCallbacks(castOrigin?:Vec,plane?:number){
  let refunded=false;
  return {
   getTargetPositions:()=>this.combat.targets.filter(t=>t.health>0).map(t=>t.position),
   castWall:this.options.battleTargets||this.elementBolts?(a:Vec,b:Vec)=>this.world.cast(a,b,.055)?.point:undefined,
   sweepProjectile:this.elementBolts?(a:Vec,b:Vec)=>{
    const wall=this.world.cast(a,b,.13);
    const contact=sweptTarget(a,b,.13,this.combat.targets,wall?.t);
    return contact?{point:contact.center,wall:false}:wall?{point:wall.point,wall:true}:undefined;
   }:undefined,
   blocked:this.options.battleTargets||this.elementBolts?this.combat.blocked:undefined,
   sampleTerrain:(x:number,z:number)=>plane??this.world.terrain(x,z),
   onWall:(point:Vec,dir:Vec,def:SkillDef)=>this.scenery?.contact(point,dir,def.element,true),
   onBreath:(origin:Vec,dir:Vec,length:number,radius:number,element:number)=>
    this.scenery?.fan(origin,Math.atan2(dir[0],dir[2]),length,Math.atan2(radius+.55,length),element,true,.55),
   onSpawnBurst:(pos:Vec,el:number,count?:number,spread?:number)=>this.slashVfx.spawnBurst(pos,el,count,spread),
   onSkillHitArea:(center:Vec,def:SkillDef,isBurst?:boolean)=>{
    if(def.archetype!=='breath')this.scenery?.area(center,def.radius,def.element,def.slot!=='E'||!!isBurst);
    if(castOrigin&&this.options.battleTargets&&def.archetype!=='chain'&&this.combat.blocked(castOrigin,center))return;
    this.magic?.skillImpact(center,def);
    // Pulse on actual eruption, returning blade and storm callbacks, including a clean miss.
    if(this.resonance&&def.element===this.element&&def.slot!=='E'&&def.archetype!=='breath'&&this.castAccent<.06){
     this.castAccent=.135;this.accentSide*=-1;
    }
    const hits=this.combat.hitTargetsInRadius(center,def.radius,def.element,def.damage,this.elapsed,(t,dmg,el,reaction,result)=>this.hit(t,dmg,el,reaction,t.position,this.skillSource(def),result),!!(this.options.battleTargets||this.elementBolts),def.slot);
    // The former bursts have multiple impact callbacks. Moving them to R gives
    // one hit refund per cast, even when all returning blades hit the same target.
    if(hits>0&&def.energyGain>0){
     const reslotted=this.magic&&def.slot==='R'&&['boomerang','eruption','rend'].includes(def.archetype);
     if(!reslotted||!refunded)this.skills.addEnergy(def.energyGain*.5);
     if(reslotted)refunded=true;
    }
    this.decals.stamp(center,def.element,this.elapsed,isBurst?1.15:.8);
    // Forward skill impacts to Home FarmRegistry & interactive world objects too!
    this.options.onElementAttack?.({
     element:def.element,
     comboIndex:def.slot==='Q'?3:1,
     origin:center,
     forward:[...this.forward],
     range:def.radius,
     radius:def.radius,
     shape:'Sphere',
     exec:'AoE',
     contact:plane!==undefined,
     isFinisher:def.slot==='Q'||def.slot==='R',
    });
   },
  };
 }


 // Keep the collision facade shared by camera, combat, renderer and solver.
 private inAtlas=false;
 atlasSnapshot(){
  this.inAtlas=true;
  const wave=this.oceanWaveSampler,rescue=this.options.rescueGroundAt;this.oceanWaveSampler=null;this.options.rescueGroundAt=undefined;
  const state={world:{...this.world},definition:this.options.world,spawn:this.spawn,safe:this.lastSafe,boxes:this.baseBoxCount,surfaces:this.baseSurfaceCount,pos:[...this.position] as Vec,yaw:this.yaw,pitch:this.pitch,arm:this.arm};
  return ()=>{this.inAtlas=false;this.oceanWaveSampler=wave;this.options.rescueGroundAt=rescue;this.releaseDeck();Object.assign(this.world,state.world);this.options.world=state.definition;this.spawn=state.spawn;this.lastSafe=state.safe;this.baseBoxCount=state.boxes;this.baseSurfaceCount=state.surfaces;
   this.worldPending=true;this.pendingDynamicBoxes=this.world.boxes.slice(state.boxes);this.pendingDynamicSurfaces={surfaces:this.world.definition.surfaces.slice(state.surfaces),fluids:this.world.definition.fluids,bounds:this.world.definition.bounds};
   this.yaw=state.yaw;this.pitch=state.pitch;this.arm=state.arm;this.atlasMove(state.pos);};
 }
 syncSnow(snowDelta:import('../world/snow/field').SnowDelta){
  if(!this.worldPending)this.worker?.postMessage({snowDelta});
 }
 atlasWorld(def:WorldDefinition,spawn:Vec){
  Object.assign(this.world,createWorld(def));this.options.world=def;this.spawn=spawn;this.lastSafe=spawn;
  this.baseBoxCount=def.boxes.length;this.baseSurfaceCount=def.surfaces.length;this.pendingDynamicBoxes=null;this.pendingDynamicSurfaces=null;this.worldPending=false;
  this.worker?.postMessage({terrainWindow:def});
 }
 atlasMove(p:Vec){this.teleport(p);this.submerged=this.swimming=false;this.jumpRequest=false;this.jumpBuffer=0;this.lastRequest=-Infinity;if(this.inAtlas){this.camera(0);return}this.camPos.set(p[0]+Math.sin(this.yaw)*this.arm,p[1]+2,p[2]+Math.cos(this.yaw)*this.arm)}
 teleport(p:Vec){this.tide.reset();this.resonance?.reset();this.decals.snowContacts=[];this.decals.snowEpoch++;this.castMotion=undefined;this.cancelSwing();this.attackAfterDodge=false;this.elementBolts?.clear();this.combatImpact?.clear();this.cameraHeight.reset();this.currentArm=this.arm;this.frameAnchor=null;this.pendingImpacts.length=0;this.sentLaunches=0;this.commands=[];this.cling=null;this.umbrella.cancel(true);this.updraftVfx.reset();this.umbrellaCloseOnTap=false;this.wasUpdraft=false;this.wasLifting=false;this.position=[...p];this.velocity=[0,0,0];this.generation++;this.decals.reset();}

 /** Move an existing platform in the worker without regenerating the body or its clones. */
 syncBox(index:number){this.world.refreshBoxes();const box=this.world.boxes[index];if(box&&!this.worldPending)this.worker?.postMessage({boxUpdate:{index,min:box.min,max:box.max}});}

 /** Replace dynamically built home-prop collision boxes in both main world & simulation worker. */
 setDynamicBoxes(boxes:Box[]){
  this.world.boxes.length=this.baseBoxCount;
  for(const b of boxes)this.world.boxes.push(b);
  this.world.refreshBoxes();
  if(this.worldPending){this.pendingDynamicBoxes=boxes.map(b=>({...b,min:[...b.min] as Vec,max:[...b.max] as Vec}));}
  else this.worker?.postMessage({dynamicBoxes:boxes});
 }

 /** Append dynamically expanded territory terrain surfaces & updated world bounds into main thread & worker. */
 setDynamicSurfaces(surfaces:GroundSurface[],bounds?:{min:Vec;max:Vec},fluids?:FluidVolume[]){
  if(fluids)this.world.definition.fluids=fluids;
  this.world.definition.surfaces.length=this.baseSurfaceCount;
  for(const s of surfaces)this.world.definition.surfaces.push(s);
  if(bounds){
   this.world.definition.bounds=bounds;
   this.options.world.bounds=bounds;
  }
  if(this.worldPending){this.pendingDynamicSurfaces={surfaces,bounds,fluids};}
  else this.worker?.postMessage({dynamicSurfaces:{surfaces,bounds,fluids}});
 }

 attach(){return this}
 private on(target:EventTarget,type:string,fn:(e:any)=>void){target.addEventListener(type,fn as EventListener);this.listeners.push({target,type,fn:fn as EventListener})}

 private bind(){
  this.on(window,'keydown',e=>{
   if((e.code==='AltLeft'||e.code==='AltRight')&&this.mode==='play'&&!e.getModifierState('AltGraph')){
    e.preventDefault();
    if(!this.altKeys.size)this.cursorGesture.down(performance.now());
    this.altKeys.add(e.code);
    this.restoreMouseLook=true;
    this.setMenuPointer('alt',true);
    return;
   }
   if(this.altKeys.size)this.cursorGesture.use();
   if(e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]'))return;
   if(e.repeat&&['Space','KeyT'].includes(e.code))return;
   if(e.code==='Escape'&&this.cursorGesture.latched&&this.pointerMenus.size===1&&this.pointerMenus.has('alt')){
    this.clearCursor();this.setMenuPointer('alt',false);return;
   }
   const element=elementForKey(e.code);
   if(element!==undefined){this.setElement(element);return}
   if(e.code==='KeyT'){
    if(this.options.battleTargets)return;
    if(this.cling)this.detachRequest=true;
    else if(!this.harborControls)this.reset();
    else if(this.magicInputAvailable&&!this.pointerMenus.size&&!this.resetTimer){
      this.toast(tx(L('按住 T 1.2 秒回到码头，松开取消','Hold T for 1.2 s to return to the pier. Release to cancel.')));
      this.resetTimer=window.setTimeout(()=>{
        this.resetTimer=0;
        if(this.magicInputAvailable&&!this.pointerMenus.size&&!this.cling&&!document.hidden)this.reset();
      },RESET_HOLD_MS);
    }
    return;
   }
   if(this.mode!=='play')return;
   if(this.magic?.cutting&&e.code==='Escape'){e.preventDefault();this.magic.cut('cancel',0,0);this.cutPointer=null;this.finishCutLook();return;}
   if(e.code==='KeyG')this.press.cancel();
   if(!e.repeat){
    if(e.code==='KeyE'){this.castSkill('E');return}
    if(e.code==='KeyR'){this.castSkill('R');return}
    if(e.code==='KeyQ'){this.pressUltimate();return}
   }
   if(['Space','KeyC','KeyG','KeyX','Tab'].includes(e.code))e.preventDefault();
   this.keys.add(e.code);
   if(e.code==='Space'&&!e.repeat)this.setJumpHeld(true);
   if(e.code==='Escape'&&!this.pointerMenus.size&&!this.inputLock)this.pause();
  });
  this.on(window,'keyup',e=>{
   if(e.code==='KeyT')this.cancelReturn();
   if(this.altKeys.delete(e.code)){
    e.preventDefault();
    if(!this.altKeys.size){
     const toggle=this.harborControls&&this.cursorGesture.release(performance.now());
     if(this.harborControls)document.body.toggleAttribute('data-island-cursor',toggle);
     this.setMenuPointer('alt',toggle);
    }
    return;
   }
   this.keys.delete(e.code);
   if(e.code==='Space')this.setJumpHeld(false);
   if(e.code==='KeyQ')this.releaseUltimate();
  });
  this.on(document,'pointerdown',()=>{if(this.altKeys.size)this.cursorGesture.use();});
  this.on(window,'blur',()=>{this.press.cancel();this.resonance?.cancelPress();if(this.mode==='play')this.pause()});
  this.on(document,'visibilitychange',()=>{if(document.hidden){this.press.cancel();this.resonance?.cancelPress();if(this.mode==='play')this.pause()}});
  this.on(document,'pointerlockchange',()=>{
   const locked=document.pointerLockElement===this.ctx.renderer.domElement;
   const lost=this.hadPointerLock&&!locked;
   this.hadPointerLock=locked;
   if(locked){
    if(this.pointerMenus.size || this.mode!=='play')this.releaseForControls();
    return;
   }
   const intentional=this.unlockPending || this.pointerMenus.size>0;
   this.unlockPending=false;
   this.restoreAfterMenus();
   if(lost&&!intentional&&this.mode==='play')this.pause();
  });
  // Cancelling middle-button autoscroll suppresses compatibility mousemove.
  // Use pointer events for dragging and keep mousemove for browser pointer lock.
  const canLook=()=>this.mode==='play'&&!this.magic?.cutting&&!this.pointerMenus.size&&!this.inputLock;
  const turn=(dx:number,dy:number)=>{
   this.manualLookUntil=this.elapsed+.42;this.yaw-=dx*.0024;
   this.pitch=clamp(this.pitch+dy*.0022,-.32,1.18);
  };
  this.on(document,'pointermove',(e:PointerEvent)=>{
   if(e.pointerType!=='mouse'||!canLook())return;
   if(desktopGame){
    if(desktopLookActive())turn(...desktopMouseDelta(e));
   }else if(this.dragging&&!document.pointerLockElement)turn(e.movementX,e.movementY);
  });
  if(!desktopGame)this.on(document,'mousemove',e=>{
   if(document.pointerLockElement===this.ctx.renderer.domElement&&canLook())turn(e.movementX,e.movementY);
  });
  // Mouse events also report a second button pressed while the first is held.
  if(this.options.onDodgePress){
   this.on(this.ctx.renderer.domElement,'mousedown',e=>{
    if(this.mode!=='play'||this.magic?.cutting||this.pointerMenus.size||this.inputLock)return;
    if(e.button===2){e.preventDefault();this.options.onDodgePress?.();}
    if(e.button===1&&!document.pointerLockElement){e.preventDefault();this.dragging=true;}
   });
   this.on(window,'mouseup',e=>{if(e.button===1)this.dragging=false;});
  }
  this.on(this.ctx.renderer.domElement,'pointerdown',e=>{
   if(this.mode!=='play'||this.pointerMenus.size||this.inputLock)return;
   if(this.magic?.cutting){
    if(e.button===2){e.preventDefault();this.magic.cut('cancel',0,0);this.cutPointer=null;this.finishCutLook();}
    if(e.button===0&&this.cutPointer===null){
     this.cutPointer=e.pointerId;
     this.stroke('start',e);e.preventDefault();
     this.ctx.renderer.domElement.setPointerCapture?.(e.pointerId);
    }
    return;
   }
   if(e.button===0){
    if(e.pointerType==='touch'&&this.magic){
     if(!this.lookTouch)this.lookTouch={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0,tapAttack:!this.canChannel&&!this.qDown};
     return;
    }
    if(!this.dragging&&e.pointerType!=='touch')this.requestMouseLook();
    if(this.canChannel||this.resonance)this.beginPrimary(e.pointerId);
    else if(this.aiming)this.fire();
    else this.attack();
   }
   if(e.button===1&&!document.pointerLockElement){
    e.preventDefault();this.dragging=true;
    if(desktopGame)this.ctx.renderer.domElement.setPointerCapture?.(e.pointerId);
   }
   if(e.button===2&&!this.options.onDodgePress){
    e.preventDefault();
    if(this.options.homeDash){this.startHomeDash();}
    else if(document.pointerLockElement||desktopLookActive())this.rightAimHeld=true;
    else this.dragging=true;
   }
  });
  this.on(window,'pointermove',e=>{
   if(this.magic?.cutting&&e.pointerId===this.cutPointer){this.stroke('move',e);return;}
   const look=this.lookTouch;
   if(look&&look.id===e.pointerId){
    const dx=e.clientX-look.x,dy=e.clientY-look.y;
    look.travel+=Math.hypot(dx,dy);
    this.manualLookUntil=this.elapsed+.42;this.yaw-=dx*.004;
    this.pitch=clamp(this.pitch+dy*.003,-.32,1.18);
    look.x=e.clientX;look.y=e.clientY;
   }
  });
  this.on(window,'pointercancel',e=>{
   if(e.pointerType==='mouse')this.dragging=false;
   this.press.cancel(e.pointerId);
   if(e.pointerId===this.cutPointer){this.magic?.cut('cancel',0,0);this.cutPointer=null;}
   if(e.pointerId===this.lookTouch?.id)this.lookTouch=null;
  });
  this.on(window,'pointerup',e=>{
   if(this.magic?.cutting&&e.pointerId===this.cutPointer){this.stroke('end',e);this.cutPointer=null;this.finishCutLook();return;}
   const look=this.lookTouch;
   if(look&&e.pointerId===look.id){
    if(look.tapAttack&&look.travel<8&&this.magicInputAvailable)this.attack();
    this.lookTouch=null;
   }
   if(e.button===0)this.endPrimary(e.pointerId);
   if(e.button===1)this.dragging=false;
   if(e.button===2&&!this.options.onDodgePress&&!this.options.homeDash){this.dragging=false;this.rightAimHeld=false;}
  });
  this.on(window,'contextmenu',e=>{
   const t=e.target as HTMLElement|null;
   if(t&&t.closest('input, textarea, select, [contenteditable="true"]'))return;
   e.preventDefault();
  });
  this.on(this.ctx.renderer.domElement,'wheel',e=>{if(this.mode==='play'&&!this.pointerMenus.size&&!this.inputLock){e.preventDefault();const step=Math.max(.4,this.arm*.14);this.arm=clamp(this.arm+Math.sign(e.deltaY)*step,CAMERA_ARM_MIN,CAMERA_ARM_MAX)}});
  this.$('#play').onclick=()=>this.play();this.$('#observe').onclick=()=>this.observe();this.$('#reset').onclick=()=>this.reset();
  this.$('#quality').onchange=e=>{this.quality=mobile?'balanced':(e.target as HTMLSelectElement).value as Quality;this.toast(mobile?tx(L('移动端 · 轻量模型','Mobile · Lightweight model')):this.quality==='high'?'高画质 · 60 Hz 模拟 / 精细表面':'平衡画质 · 保留完整玩法 / 降低表面刷新')};
  this.ui.querySelectorAll<HTMLElement>('[data-element]').forEach(b=>b.onclick=()=>this.setElement(Number(b.dataset.element)));
 }

 private finishCutLook(){
  if(!this.restoreLookAfterCut)return;
  this.restoreLookAfterCut=false;
  this.requestMouseLook();
 }
 private stroke(phase:'start'|'move'|'end',event:PointerEvent){
  const canvas=this.ctx.renderer.domElement,rect=canvas.getBoundingClientRect();
  if(document.pointerLockElement===canvas){
   this.cutX=clamp(this.cutX+2*event.movementX/Math.max(1,rect.width),-1,1);
   this.cutY=clamp(this.cutY-2*event.movementY/Math.max(1,rect.height),-1,1);
  }else{
   this.cutX=clamp(2*(event.clientX-rect.left)/Math.max(1,rect.width)-1,-1,1);
   this.cutY=clamp(1-2*(event.clientY-rect.top)/Math.max(1,rect.height),-1,1);
  }
  this.magic?.cut(phase,this.cutX,this.cutY);
 }

 startHomeDash():boolean{
  if(!this.options.homeDash||this.mode!=='play'||this.inputLock)return false;
  if(this.homeDashCooldown>0||this.homeDashTimer>0){
   // 140ms dash input buffer so pressing dodge slightly early still executes cleanly.
   if(this.homeDashCooldown<=.14||this.homeDashTimer<=.08)this.homeDashBuffer=.14;
   return false;
  }
  this.homeDashBuffer=0;
  let ix=(this.keys.has('KeyD')?1:0)-(this.keys.has('KeyA')?1:0);
  let iz=(this.keys.has('KeyW')?1:0)-(this.keys.has('KeyS')?1:0);
  const fx=-Math.sin(this.yaw),fz=-Math.cos(this.yaw),rx=Math.cos(this.yaw),rz=-Math.sin(this.yaw);
  let dx=fx,dz=fz;
  if(ix||iz){
   const l=Math.hypot(ix,iz)||1;ix/=l;iz/=l;
   dx=rx*ix+fx*iz;dz=rz*ix+fz*iz;
   const dl=Math.hypot(dx,dz)||1;dx/=dl;dz/=dl;
  }
  if(this.cling){
   const n=this.cling.normal;
   this.position=[this.position[0]+n[0]*.08,this.position[1],this.position[2]+n[2]*.08];
   this.cling=null;this.clingCooldown=CLING.cooldown;this.options.onCling?.(false);
   if(dx*n[0]+dz*n[2]<0){dx=n[0];dz=n[2];}
  }
  this.umbrella.cancel();
  if(this.combat.active)this.cancelSwing();
  this.spread=Math.min(this.spread,.12);
  this.homeDashDir=[dx,dz];
  this.resonance?.interrupt();this.homeDashTimer=HOME_DASH.duration;this.onDashStart?.();(this.options.onAction??levelMotion)('dodge');
  this.homeDashCooldown=HOME_DASH.cooldown;
  this.homeDashTrailTimer=0;
  this.forward=[dx,0,dz];
  this.jumpStretch=.28;this.impact=.14;
  this.face.pulse('Attack',.30,55);
  this.shake=Math.max(this.shake,.012);
  this.skillVfx.spawnHomeDashFx([...this.position],[dx,0,dz],this.element);
  this.slashVfx.spawnBurst([this.position[0],this.position[1]+.24,this.position[2]],this.element,16,2.4);
  return true;
 }

 private altKeys=new Set<string>();
 private cursorGesture=new CursorGesture();
 private resetTimer=0;
 private get harborControls(){return !!this.options.homeDash&&document.documentElement.dataset.page==='home'}
 private cancelReturn(){clearTimeout(this.resetTimer);this.resetTimer=0;}
 private clearCursor(){
  this.cancelReturn();
  if(this.cursorGesture.latched)document.body.removeAttribute('data-island-cursor');
  this.cursorGesture.reset();
 }
 /** Reuse the mouse look limits and release the camera to automatic follow after input. */
 turnWithStick(x:number,y:number,seconds:number){
  if(this.mode!=='play'||this.magic?.cutting||this.pointerMenus.size||this.inputLock||(!x&&!y))return;
  this.manualLookUntil=this.elapsed+.42;
  this.yaw-=x*seconds*2.7;
  this.pitch=clamp(this.pitch+y*seconds*1.85,-.32,1.18);
 }
 private pointerMenus=new Set<MenuPointerId>();
 private hadPointerLock=false;
 private restoreMouseLook=false;
 private syncDesktopLook(){
  if(desktopGame&&this.options.input!==false)setDesktopLook(this.running&&this.mode==='play'&&!this.pointerMenus.size&&!this.inputLock&&!this.onDeck&&!this.magic?.cutting);
 }
 requestMouseLook(){
  if(desktopGame)return;
  if(this.mode!=='play'||this.pointerMenus.size||this.inputLock)return;
  if(this.unlockPending){this.restoreMouseLook=true;return;}
  if(document.pointerLockElement)return;
  try{this.ctx.renderer.domElement.requestPointerLock?.()?.catch?.(()=>{});}catch{}
 }
 private unlockPending=false;
 private releaseForControls(){
  if(document.pointerLockElement===this.ctx.renderer.domElement&&!this.unlockPending){
   if(this.pointerMenus.size&&this.mode==='play')this.restoreMouseLook=true;
   this.unlockPending=true;
   document.exitPointerLock();
  }
 }
 setMenuPointer(menu:MenuPointerId,open:boolean,restore=true){
  if(open){
   this.cancelReturn();
   if(menu!=='alt'&&this.cursorGesture.latched){this.clearCursor();this.pointerMenus.delete('alt');}
   if(!this.pointerMenus.has(menu))this.cancelMagicInput();
   this.pointerMenus.add(menu);
   this.releaseForControls();
  }else if(this.pointerMenus.delete(menu)){
   if(!restore&&!this.pointerMenus.size)this.restoreMouseLook=false;
   this.restoreAfterMenus();
  }
  this.syncDesktopLook();
 }
 private restoreAfterMenus(){
  if(!this.restoreMouseLook||this.unlockPending||this.pointerMenus.size||this.inputLock)return;
  this.restoreMouseLook=false;
  // A menu action can open a pause panel during the same click.
  queueMicrotask(()=>this.requestMouseLook());
 }
 play(lockPointer=true){
  if(!this.ready){this.toast('身体正在生成，请稍候');return}
  if(!this.onDeck)this.magic?.prepare();
  if(this.mode==='observe'){this.cameraHeight.reset();this.saved={position:this.ctx.camera.position.clone(),target:this.ctx.controls.target.clone(),fov:this.ctx.camera.fov,near:this.ctx.camera.near};this.yaw=0;this.pitch=.23;this.currentArm=this.arm;this.camPos.set(this.position[0],this.position[1]+1.1,this.position[2]+this.arm)}
  this.mode='play';this.ctx.controls.enabled=false;this.ctx.camera.fov=60;this.ctx.camera.near=.04;this.ctx.camera.updateProjectionMatrix();
  this.ui.classList.remove('viewing');this.ui.classList.add('playing');this.$('#observe').classList.remove('hidden');this.$('.combo').classList.remove('hidden');
  if(lockPointer)this.requestMouseLook();
  this.syncDesktopLook();
  this.$('#status').textContent='正在漫游 · 六属性 decal';
 }
 pause(){
  this.clearCursor();
  this.attackAfterDodge=false;
  this.combatImpact?.clear();
  this.cancelMagicInput();
  this.mode='paused';this.altKeys.clear();this.setMenuPointer('alt',false);this.keys.clear();this.jumpRequest=false;this.jumpBuffer=0;this.jumpHeld=false;this.umbrellaCloseOnTap=false;this.aiming=false;this.aimReady=false;this.rightAimHeld=false;this.dragging=false;
  this.ui.classList.remove('playing');this.$('#play span').textContent='继续游玩';this.$('.eyebrow').textContent='TAKE A LITTLE BREATH';this.$('.intro h1').innerHTML='暂停一下，<br>港口一直都在。';this.$('.intro p').innerHTML='点击继续，重新接管这一小团果冻。<br>也可以返回观景，自由欣赏凝露港。';
  this.releaseForControls();this.$('#status').textContent='操控已暂停';
 }
 observe(){
  this.clearCursor();
  this.attackAfterDodge=false;
  this.elementBolts?.clear();this.combatImpact?.clear();
  this.cancelMagicInput();
  this.mode='observe';this.altKeys.clear();this.setMenuPointer('alt',false);this.keys.clear();this.jumpRequest=false;this.jumpBuffer=0;this.jumpHeld=false;this.umbrellaCloseOnTap=false;this.aiming=false;this.aimReady=false;this.rightAimHeld=false;this.dragging=false;
  this.releaseForControls();
  this.ctx.camera.position.copy(this.saved.position);this.ctx.camera.fov=this.saved.fov;this.ctx.camera.near=this.saved.near;this.ctx.camera.updateProjectionMatrix();this.ctx.controls.target.copy(this.saved.target);this.ctx.controls.enabled=true;this.ctx.controls.update();
  this.ui.classList.remove('playing');this.ui.classList.add('viewing');this.$('#observe').classList.add('hidden');this.$('.combo').classList.add('hidden');this.$('#play span').textContent='开始游玩';this.$('.intro h1').innerHTML='在晴雨之间<br>软软地出发。';this.$('.eyebrow').textContent='A LITTLE JELLY, A QUIET HARBOR';this.$('.intro p').innerHTML='让身体随脚步轻轻晃动，留下一路元素印记。<br>分出一小团自己，再把它们慢慢收回来。';this.$('#status').textContent='自由观景 · 点击开始游玩';
 }
 /** Temporary challenge rule, shared by keyboard, touch and HUD selection. */
 allowElement?:(index:number)=>boolean;
 setElement(index:number,force=false):boolean{
  const next=clamp(index,0,5);
  if(this.allowElement&&!this.allowElement(next))return false;
  if(!force){
   const sw=this.skills.trySwitchElement(this.element,next);
   if(!sw.ok)return false;
   if(!sw.changed)return true;
  }
  if(next!==this.element){
   // Preserve queued attacks across fast 0.25s element switches so elemental combos chain effortlessly.
   this.combat.retargetQueuedElement(next);this.resonance?.clearQueue();
   this.cancelMagicInput();
   if(next!==1)this.umbrellaCloseOnTap=false;
  }
  this.element=next;
  this.ui.querySelectorAll<HTMLElement>('[data-element]').forEach(b=>{const active=Number(b.dataset.element)===this.element;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
  const e=elements[this.element];this.$('#element-tag').textContent=e.tag+' / '+e.name;this.$('#element-trail').textContent=e.trail;this.ui.style.setProperty('--accent',e.color);
  if(!force){if(this.options.onSwitch)this.options.onSwitch(next);else levelMotion('shift');}
  if(!force)this.toast(e.name+'属性 · '+e.trail);
  return true;
 }
 reset(){
  this.soft.reset();
  this.resonance?.reset();
  this.waterSweepFromLeft=false;
  this.cancelSwing();this.attackAfterDodge=false;
  this.elementBolts?.clear();this.combatImpact?.clear();
  this.cancelMagicInput();this.tide.reset();
  this.cameraHeight.reset();this.currentArm=this.arm;this.face.reset();this.frameAnchor=null;this.pendingImpacts.length=0;this.sentLaunches=0;this.commands=[];this.cling=null;this.umbrella.cancel(true);this.updraftVfx.reset();this.umbrellaCloseOnTap=false;this.wasUpdraft=false;this.wasLifting=false;this.slashVfx.reset();this.skillVfx.reset();this.skills.reset();this.debugFreeze=false;
  this.homeDashTimer=0;this.homeDashCooldown=0;this.homeDashTrailTimer=0;
  this.position=[...this.spawn];this.velocity=[0,0,0];this.forward=[0,0,-1];this.grounded=true;this.jumps=0;this.spread=0;this.impact=0;this.jumpStretch=0;this.airBounce=0;this.coyoteTimer=0;this.jumpBuffer=0;this.jumpHeld=false;
  this.aiming=false;this.aimReady=false;this.rightAimHeld=false;this.keys.clear();this.combat.reset();this.decals.reset();this.generation++;this.resets++;this.latest=null;this.yaw=0;this.pitch=.23;
  if(this.mode==='play')this.camPos.set(this.position[0],1.1,this.position[2]+this.arm);
  this.toast('已回到码头 · 分身与木靶已重置');
 }

 private fail(error:string){this.workerErrors.push(error);this.$('#status').textContent='模拟异常，请重置角色';console.error('[Slime worker]',error);this.busy=false;this.toast('模拟出现异常：'+error.slice(0,90));}
 private receive(frame:MeshFrame&{error?:string}){
  this.busy=false;this.received++;if(frame.error){this.fail(frame.error);return}
  this.recycle={positions:frame.positions,normals:frame.normals,slots:frame.slots};
  if(frame.generation!==this.generation){this.dropped++;return}
  this.sentLaunches=0;
  if(frame.shots.length<this.lastShotCount&&!frame.impacts?.some(i=>i.targetId!==null))this.face.pulse('Happy',.8,50);
  if(frame.shots.length<this.lastShotCount&&this.keys.has('KeyX')&&!frame.impacts?.length){
    if(this.options.onRecall)this.options.onRecall();else levelMotion('recall');
  }
  this.lastShotCount=frame.shots.length;this.latest=frame;this.frameAnchor=this.sentAnchor;
  this.renderer.receive(frame);
  if(frame.impacts?.length){
   this.pendingImpacts.push(...frame.impacts);
   if(this.mode==='play')this.resolveImpacts();
  }
  this.decals.feed(frame,this.element,this.grounded&&!this.swimming);
  this.workerTimes.push(frame.simMs);this.meshTimes.push(frame.meshMs);if(this.workerTimes.length>600){this.workerTimes.shift();this.meshTimes.shift()}
  if(!this.ready&&!this.preparingMagic){
   if(this.magic){
    this.preparingMagic=true;
    this.magic.prepare().then(()=>{if(this.running)this.markReady();}).catch(error=>this.fail(String(error)));
   }else this.markReady();
  }
 }
 private preparingMagic=false;
 private markReady(){
  this.ready=true;this.options.onReady?.();this.$('#status').textContent='自由观景 · 点击开始游玩';this.toast('史莱姆已就绪 · 可以开始游玩');
 }
 private resolveImpacts(){
  for(const impact of this.pendingImpacts.splice(0)){
    if(impact.targetId===null){
     this.slashVfx.spawnBurst(impact.point,impact.element,10,1.4);
     this.decals.stamp(impact.point,impact.element,this.elapsed,.5);
     this.options.onBattleSceneryHit?.(impact.point,impact.element);continue;
    }
    if(this.options.burstOnEnemy)this.options.onBattleCloneBurst?.(impact.point,impact.element);
    const target=this.combat.targets.find(t=>t.id===impact.targetId&&t.health>0);
    if(target)this.combat.applyHitToTarget(target,24,impact.element,this.elapsed,
      (t,damage,element,reaction,result)=>this.hit(t,damage,element,reaction,impact.point,{kind:'clone',batch:++this.attackBatch},result),impact.point,'clone');
    else this.slashVfx.spawnBurst(impact.point,impact.element,14,2.2);
  }
 }
 private createTraining(){
  const labelHost=this.options.ui===false?document.body:this.ui;
  for(const target of this.combat.targets){const g=new this.T.Group();g.position.fromArray(target.position);g.name='Slime training target '+target.id;const wood=new this.T.MeshStandardMaterial({color:0xb39a76,roughness:.8});const post=new this.T.Mesh(new this.T.CylinderGeometry(.055,.07,.9,10),wood);post.position.y=.45;g.add(post);const board=new this.T.Mesh(new this.T.CylinderGeometry(.37,.37,.10,32),wood.clone());board.rotation.x=Math.PI/2;board.position.y=.9;board.castShadow=true;g.add(board);for(let i=0;i<3;i++){const ring=new this.T.Mesh(new this.T.TorusGeometry(.10+i*.09,.012,6,36),new this.T.MeshBasicMaterial({color:i%2?0xe9eddb:0x608773}));ring.position.set(0,.9,.06);g.add(ring)}this.ctx.scene.add(g);this.targetMeshes.push(g);const label=document.createElement('div');label.className='target-label arpg-target-label';label.innerHTML='<span class="t-head">木靶 <b class="aura"></b></span><div class="bar"><div class="fill"></div></div>';labelHost.appendChild(label);this.targetLabels.push(label)}
  for(const b of (this.options.showCollisionBoxes?this.world.boxes:[]).filter(b=>b.name.startsWith('training'))){const m=new this.T.Mesh(new this.T.BoxGeometry(b.max[0]-b.min[0],b.max[1]-b.min[1],b.max[2]-b.min[2]),new this.T.MeshStandardMaterial({color:0x8da69d,roughness:.8}));m.position.set((b.min[0]+b.max[0])/2,(b.min[1]+b.max[1])/2,(b.min[2]+b.max[2])/2);m.castShadow=true;m.receiveShadow=true;this.ctx.scene.add(m);this.targetMeshes.push(m)}
 }
 private createLightning(){const g=new this.T.BufferGeometry();g.setAttribute('position',new this.T.BufferAttribute(this.lightningPositions,3).setUsage(this.T.DynamicDrawUsage));g.setDrawRange(0,0);this.lightning=new this.T.LineSegments(g,new this.T.LineBasicMaterial({color:0xd6c5ff,transparent:true,opacity:.85,depthWrite:false}));this.lightning.layers.set(1);this.lightning.frustumCulled=false;this.ctx.scene.add(this.lightning)}
 private updateLightning(time:number){if(this.element!==3||!this.latest){this.lightning.visible=false;return}this.lightning.visible=true;let at=0;const center=this.latest.centers[0]??[this.position[0],this.position[1]+.2,this.position[2]];const segments:(Vec[])[]=[];const flicker=Math.floor(time*18);if(flicker%5<2){const pts:Vec[]=[];for(let i=0;i<17;i++){const a=i/16*Math.PI*1.8+time*3;pts.push([center[0]+Math.cos(a)*(.29+Math.sin(i*19+flicker)*.025),center[1]+Math.sin(a*2)*.13,center[2]+Math.sin(a)*.29])}segments.push(pts)}for(const shot of this.latest.shots.slice(0,3)){if(distance(shot.center,center)>4.5||flicker%4===0)continue;segments.push(Array.from({length:13},(_,i)=>{const t=i/12,bow=Math.sin(t*Math.PI)*.10;return center.map((v,k)=>mix(v,shot.center[k],t)+Math.sin(i*43+flicker*9+k*6)*bow) as Vec}))}for(const pts of segments)for(let i=0;i<pts.length-1;i++)for(const p of [pts[i],pts[i+1]]){this.lightningPositions.set(p,at*3);at++}this.lightning.geometry.attributes.position.needsUpdate=true;this.lightning.geometry.setDrawRange(0,at)}

 /** UE USlimeAbilityComponent::UpdateLaunchAim + GetCannonMuzzle port (40 m center-screen ray, 28-36 m/s low-arc cannon). */
 private battleColliders():BattleCollider[]{
  return this.combat.targets.filter(t=>t.health>0).map(t=>({id:t.id,radius:.52,
   center:[t.position[0],t.position[1]+.75,t.position[2]]}));
 }
 private aim(){
  const camera=this.ctx.camera;
  const dir=new this.T.Vector3();
  camera.getWorldDirection(dir);
  const camStart=camera.position.toArray() as Vec;
  const camEnd=camera.position.clone().addScaledVector(dir,CANNON.aimDistance).toArray() as Vec;
  let aimHit=this.world.cast(camStart,camEnd,.02);
  // Ignore accidental hits behind the slime along the camera boom
  const minDist=Math.max(.5,this.currentArm-.35);
  if(this.options.battleTargets&&aimHit&&distance(camStart,aimHit.point)<=minDist){
   // A camera-only obstruction behind the actor must not hide the next mast on the ray.
   const near=camStart.map((v,i)=>v+(camEnd[i]-v)*(minDist+.01)/CANNON.aimDistance) as Vec;
   aimHit=this.world.cast(near,camEnd,.02);
  }
  const worldTarget=aimHit&&distance(camStart,aimHit.point)>minDist?aimHit.point:null;
  this.launchTarget=worldTarget??camEnd;
  if(this.options.battleTargets){
   const target=firstBattleContact(camStart,camEnd,0,this.battleColliders(),worldTarget?distance(camStart,worldTarget)/CANNON.aimDistance:Infinity);
   if(target&&distance(camStart,target.point)>minDist)this.launchTarget=target.point;
  }

  const shotRadius=.27*Math.cbrt(.3);
  const bodyCenter:Vec=[this.position[0],this.position[1]+.20,this.position[2]];
  const bodyRad=this.latest?.radii[0]??[.34,.22,.34];
  const dx=this.launchTarget[0]-bodyCenter[0],dz=this.launchTarget[2]-bodyCenter[2],hd=Math.hypot(dx,dz);
  const aimDirX=hd>.01?dx/hd:this.forward[0],aimDirZ=hd>.01?dz/hd:this.forward[2];
  const reach=Math.abs(aimDirX)*bodyRad[0]+Math.abs(aimDirZ)*bodyRad[2];
  // UE GetCannonMuzzle: upper body elevation prevents floor false-positives
  const muzzleY=Math.max(bodyCenter[1]+.14,this.position[1]+Math.max(.34,bodyRad[1]*1.55));
  const start:Vec=[bodyCenter[0],muzzleY,bodyCenter[2]];
  const muzzle:Vec=[bodyCenter[0]+aimDirX*(reach+shotRadius+CANNON.clearance),muzzleY,bodyCenter[2]+aimDirZ*(reach+shotRadius+CANNON.clearance)];
  const sepBlocked=!!this.world.cast(start,muzzle,shotRadius*.45);

  const solved=solveCannonLaunch(muzzle,this.launchTarget,CANNON.speed,CANNON.maxSpeed,CANNON.gravity);
  let pathBlocked=false;
  if(solved&&!sepBlocked){
   let prev:Vec=muzzle;
   const steps=Math.max(1,Math.min(40,Math.ceil(solved.flightTime/.03)));
   for(let i=1;i<=steps;i++){
    const next=cannonPositionAt(muzzle,solved.velocity,CANNON.gravity,solved.flightTime*i/steps);
    const h=this.world.cast(prev,next,shotRadius*.4);
    if(h){
     pathBlocked=distance(h.point,this.launchTarget)>Math.max(.65,shotRadius*3.2);
     break;
    }
    prev=next;
   }
  }
  const activeShots=this.occupiedShots;
  // Match UE CanFireLaunch: separation block prevents fire; mid-flight obstacle only dims crosshair.
  this.launchBlocked=sepBlocked||!solved;
  this.aimReady=!this.launchBlocked&&!pathBlocked&&this.launchCooldown<=0&&activeShots<5;
  this.pendingCannon=solved?{muzzle,start,target:[...this.launchTarget],velocity:solved.velocity,flightTime:solved.flightTime,gravity:CANNON.gravity}:null;
  this.ui.classList.toggle('aim-blocked',!this.aimReady);
 }

 fire(){
  if(this.launchCooldown>0)return;
  if(this.occupiedShots>=5){this.toast('分身已达 5 团，按住 X 收回来');this.launchCooldown=.35;return}
  this.aim();
  if(!this.pendingCannon||this.launchBlocked)return;
  this.face.pulse('Spit',.38,55);
  this.commands.push({type:'launch',target:[...this.launchTarget],cannon:{...this.pendingCannon,element:this.element,burstOnEnemy:this.options.burstOnEnemy}});
  this.launchCooldown=CANNON.fireInterval;
  this.aimRecoil=1;
  this.shake=Math.max(this.shake,.014);
  if(this.options.onFire)this.options.onFire();else levelMotion('shot');
 }

 private movement(dt:number,time:number){
  this.surfaceJumpLock=Math.max(0,this.surfaceJumpLock-dt);
  this.homeDashCooldown=Math.max(0,this.homeDashCooldown-dt);
  if(!this.humanoid)this.soft.step(dt,this.latest,this.spread,this.grounded,this.impact);
  if(this.homeDashBuffer>0){
   this.homeDashBuffer=Math.max(0,this.homeDashBuffer-dt);
   if(this.homeDashCooldown<=0&&this.homeDashTimer<=0)this.startHomeDash();
  }
  if(this.resonance&&(this.swimming||this.cling||this.inputLock||this.onDeck||this.umbrella.open))this.resonance.reset();
  if(this.dodgeMotion&&!this.humanoid)this.resonance?.interrupt();
  const ix=Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA')),iz=Number(this.keys.has('KeyW'))-Number(this.keys.has('KeyS'));
  const intent:Vec=this.gardenWalk?[this.gardenWalk[0],0,this.gardenWalk[1]]:[Math.cos(this.yaw)*ix-Math.sin(this.yaw)*iz,0,-Math.sin(this.yaw)*ix-Math.cos(this.yaw)*iz];
  const hold=this.resonance?.tick(this,dt,intent)??0;
  if(this.dodgeMotion&&this.pursuit&&this.combat.active)this.cancelSwing();
  if(this.attackAfterDodge&&!this.isDashing&&!this.dodgeMotion){
   this.attackAfterDodge=false;
   if(!this.inputLock&&!this.humanoid)this.attack();
  }
  // Crisp Home exploration right-click forward dash with fine sub-step anti-clipping & floor safety clamping
  if(this.homeDashTimer>0){
   this.homeDashTimer=Math.max(0,this.homeDashTimer-dt);
   const prog=1-this.homeDashTimer/HOME_DASH.duration;
   const speedScale=1-.55*prog;
   const dashSpeed=HOME_DASH.speed*speedScale*(this.submerged?.58:1);
   const [dx,dz]=this.homeDashDir;
   this.forward=[dx,0,dz];
   const totalDist=dashSpeed*dt;
   const subSteps=Math.max(1,Math.ceil(totalDist/.06));
   const stepDist=totalDist/subSteps;
   const cur:Vec=[...this.position];
   const capR=.23,capH=.52;
   let blocked=false;
   for(let s=0;s<subSteps;s++){
    const sx=dx*stepDist,sz=dz*stepDist;
    const probeFrom:Vec=[cur[0],cur[1]+.26,cur[2]];
    const probeTo:Vec=[cur[0]+dx*(stepDist+capR+.04),cur[1]+.26,cur[2]+dz*(stepDist+capR+.04)];
    const wallHit=this.world.cast(probeFrom,probeTo,.16);
    if(wallHit&&wallHit.t<.65){blocked=true;break;}
    const moved=this.world.moveCapsule(cur,[sx,0,sz],capR,capH);
    const nx=moved.position[0],nz=moved.position[2];
    const bounds=this.options.world.bounds;
    if(bounds&&(nx<bounds.min[0]+.4||nx>bounds.max[0]-.4||nz<bounds.min[2]+.4||nz>bounds.max[2]-.4)){blocked=true;break;}
    const actualDist=Math.hypot(nx-cur[0],nz-cur[2]);
    cur[0]=nx;cur[2]=nz;
    const sup=this.world.support(cur[0],cur[2],cur[1]+.36,this.submerged);
    if(sup!==null){
     if(this.submerged){
      if(cur[1]<sup+.04)cur[1]=sup+.04;
     }else if(cur[1]<sup){
      cur[1]=sup;this.grounded=true;this.velocity[1]=0;
     }else if(this.grounded&&!this.swimming&&sup>=cur[1]-.30){
      cur[1]=sup;this.velocity[1]=0;
     }
    }
    if(moved.squeezed&&actualDist<stepDist*.25){blocked=true;break;}
   }
   if(!this.submerged&&!this.grounded){
    this.velocity[1]=Math.max(this.velocity[1]-10*dt,-1.6);
    cur[1]+=this.velocity[1]*dt;
    const sup=this.world.support(cur[0],cur[2],cur[1]+.12,false);
    if(sup!==null&&cur[1]<=sup+.02){cur[1]=sup;this.velocity[1]=0;this.grounded=true;this.jumps=0;}
   }
   this.position=cur;
   if(blocked){
    this.homeDashTimer=0;
    this.velocity[0]=dx*1.4;this.velocity[2]=dz*1.4;
    this.impact=.22;
   }else{
    this.velocity[0]=dx*dashSpeed*.72;this.velocity[2]=dz*dashSpeed*.72;
    this.homeDashTrailTimer-=dt;
    if(this.homeDashTrailTimer<=0){
     this.homeDashTrailTimer=.035;
     this.slashVfx.spawnBurst([cur[0]-dx*.18,cur[1]+.20,cur[2]-dz*.18],this.element,5,1.3);
    }
   }
   if(this.grounded&&cur[1]>-2)this.lastSafe=[...cur];
   return this.combat.update(dt,this.position,time,this.meleeHit).pose;
  }
  this.spread=clamp(this.spread+(this.keys.has('KeyC')&&this.grounded&&!this.swimming&&!this.submerged?dt/.42:-dt/.58),0,1);
  let x=(this.keys.has('KeyD')?1:0)-(this.keys.has('KeyA')?1:0),z=(this.keys.has('KeyW')?1:0)-(this.keys.has('KeyS')?1:0);
  const fx=-Math.sin(this.yaw),fz=-Math.cos(this.yaw),rightX=Math.cos(this.yaw),rightZ=-Math.sin(this.yaw);
  if(this.options.homeDash){
   x ||= Number(this.keys.has('ArrowRight'))-Number(this.keys.has('ArrowLeft'));
   z ||= Number(this.keys.has('ArrowUp'))-Number(this.keys.has('ArrowDown'));
   if(!x&&!z&&this.gardenWalk){
    x=this.gardenWalk[0]*rightX+this.gardenWalk[1]*rightZ;
    z=this.gardenWalk[0]*fx+this.gardenWalk[1]*fz;
   }
  }
  if(this.inputLock){x=0;z=0;this.jumpRequest=false;this.jumpBuffer=0}
  const norm=Math.hypot(x,z);if(norm){x/=norm;z/=norm}
  // While locked onto a moving seat (e.g. park swing), hold position cleanly until jump or park.ts dismounts on WASD!
  if(this.ridePlane){
   if(!(this.inAtlas&&this.onDeck)&&(this.jumpRequest||this.jumpBuffer>0)){
    this.ridePlane=null;
   }else{
    if(!this.onDeck)this.velocity=[0,0,0];
    this.grounded=true;this.jumps=0;this.coyoteTimer=.12;this.umbrella.cancel();
    return this.combat.update(dt,this.position,time,this.meleeHit).pose;
   }
  }
  if(this.submerged){
   this.cling=null;this.umbrella.cancel(true);this.jumpRequest=false;this.jumpBuffer=0;this.jumps=0;
   const swimSpeed=this.element===0?3.9:2.95;
   const targetX=(rightX*x+fx*z)*swimSpeed,targetZ=(rightZ*x+fz*z)*swimSpeed;
   const swimChange=(norm?16:11)*dt;
   this.velocity[0]+=clamp(targetX-this.velocity[0],-swimChange,swimChange);
   this.velocity[2]+=clamp(targetZ-this.velocity[2],-swimChange,swimChange);
   if(norm||this.aiming)this.forward=[fx,0,fz];
   if(norm&&!this.aiming){const d=Math.hypot(targetX,targetZ)||1;this.forward=[targetX/d,0,targetZ/d]}
   const combat=this.combat.update(dt,this.position,time,this.meleeHit);
   const move:Vec=[this.velocity[0]*dt,this.velocity[1]*dt,this.velocity[2]*dt];
   const moved=this.world.moveCapsule(this.position,move,.22,.50);
   const next=moved.position;
   next[1]+=move[1];
   const bed=this.world.support(next[0],next[2],this.position[1],true);
   if(bed!==null&&next[1]<bed+.02){next[1]=bed+.02;if(this.velocity[1]<0)this.velocity[1]=0;}
   this.grounded=false;this.swimming=true;this.waterNormal=null;this.waterWaveVelY=0;
   this.position=next;
   if(this.outOfBounds()){const safe=[...this.lastSafe] as Vec;this.submerged=false;this.reset();this.position=safe;}
   return combat.pose;
  }
  const buffs=this.options.buffBonus?.();
  const speed=(this.keys.has('ShiftLeft')?6.4:3.3)*(buffs?.moveSpeed??1)*mix(1,.45,this.spread)*(this.swimming?(this.element===0?1:.64):1);
  const targetX=(rightX*x+fx*z)*speed,targetZ=(rightZ*x+fz*z)*speed;

  // Crisp ground acceleration/braking + responsive UE air/umbrella control
  const accel=this.grounded
    ?(norm?42:50)
    :(this.umbrella.open?(norm?28:18):(norm?22:10));
  const change=accel*dt;
  this.velocity[0]+=clamp(targetX-this.velocity[0],-change,change);
  this.velocity[2]+=clamp(targetZ-this.velocity[2],-change,change);
  if(norm||this.aiming)this.forward=[fx,0,fz];
  if(norm&&!this.aiming){const d=Math.hypot(targetX,targetZ)||1;this.forward=[targetX/d,0,targetZ/d]}

  const lock=this.battleAim;
  if(lock?.hard&&lock.target&&lock.target.health>0){
   const dx=lock.target.position[0]-this.position[0],dz=lock.target.position[2]-this.position[2],d=Math.hypot(dx,dz);
   if(d>.01)this.forward=[dx/d,0,dz/d];
  }
  const mv:[number,number]=[rightX*x+fx*z,rightZ*x+fz*z];
  this.clingCooldown=Math.max(0,this.clingCooldown-dt);
  if(!this.humanoid&&!this.cling&&norm&&this.clingCooldown<=0&&this.spread<.4&&!this.aiming){
   const s=tryLadder(this.world,this.position,mv)??(this.swimming?null:tryAttach(this.world,this.position,mv));
   if(s&&(s.ladder||!this.grounded||(this.clingPush+=dt)>=.14)){
    this.cling=s;this.clingPush=0;this.velocity=[0,0,0];this.jumps=0;this.impact=.1;
    this.umbrella.cancel();this.face.pulse('Squash',.2,40);this.options.onCling?.(true);
   }else if(!s)this.clingPush=0;
  }else if(!norm)this.clingPush=0;

  if(this.cling){
   this.umbrella.step(dt,time,0,false,true,false);
   const r=stepCling(this.world,this.cling,this.position,{move:mv,jump:this.jumpRequest,detach:this.detachRequest},dt);
   this.jumpRequest=false;this.jumpBuffer=0;this.detachRequest=false;this.position=r.position;this.velocity=r.velocity;this.cling=r.state;this.grounded=r.event==='mantle'||r.event==='floor';this.swimming=false;
   if(this.cling && !this.cling.mantle && !transientElement(this.element)){
    const {point,normal}=this.cling;
    this.decals.wall.touch([point[0],this.position[1]+.16,point[2]],normal,this.element,this.elapsed);
   }
   if(r.state)this.forward=[r.state.normal[0],0,r.state.normal[2]];
   else{
    this.clingCooldown=r.event==='jump'?CLING.cooldown:r.event==='mantle'||r.event==='floor'||r.event==='vault'?.15:CLING.cooldown*1.5;
    this.jumps=this.grounded?0:1;
    if(r.event==='jump'){(this.options.onAction??levelMotion)('jump');this.impact=.12;this.jumpStretch=.26;this.face.pulse('Happy',.2,40)}
    this.options.onCling?.(false);
   }
   if(this.grounded)this.lastSafe=[...this.position];
   return this.combat.update(dt,this.position,time,this.meleeHit).pose;
  }

  // Coyote time & jump buffer for zero-sluggishness platforming
  if(this.grounded)this.coyoteTimer=.12;
  else this.coyoteTimer=Math.max(0,this.coyoteTimer-dt);
  if(this.jumpBuffer>0)this.jumpBuffer=Math.max(0,this.jumpBuffer-dt);

  // Space press while airborne after double-jump (or umbrella open) toggles UE Umbrella
  if(!this.humanoid&&this.jumpRequest&&!this.grounded&&this.coyoteTimer<=0&&(this.umbrella.open||this.jumps>=2)){
   this.umbrella.toggle(this.grounded,false,this.swimming,this.jumps,2);
   this.jumpRequest=false;this.jumpBuffer=0;
  }

  if(this.surfaceJumpLock>0){this.jumpRequest=false;this.jumpBuffer=0;}
  if(this.jumpBuffer>0){
   const canFirstJump=this.grounded||this.coyoteTimer>0;
   if(canFirstJump){
    const elastic=!this.humanoid?this.soft.consumeElasticJump():{multiplier:1,shockwave:false};
    (this.options.onAction??levelMotion)('jump');this.velocity[1]=(this.resonance?.launch?7.35:6.6)*elastic.multiplier;this.grounded=false;this.swimming=false;this.jumps=1;this.coyoteTimer=0;this.jumpBuffer=0;this.jumpRequest=false;
    this.impact=.08;this.jumpStretch=elastic.shockwave?.44:.30;this.umbrella.cancel();
    if(elastic.shockwave){
     this.slashVfx.spawnBurst([this.position[0],this.position[1]+.18,this.position[2]],this.element,18,2.6);
     this.face.pulse('Happy',.30,45);
     for(const t of this.combat.targets){
      if(t.health<=0)continue;
      const dx=t.position[0]-this.position[0],dz=t.position[2]-this.position[2],d=Math.hypot(dx,dz);
      if(d<=2.8&&Math.abs(t.position[1]-this.position[1])<2){
       const dir:Vec=d>.01?[dx/d,0,dz/d]:[0,0,-1];
       t.onPressure?.(22,dir,true);t.onImpulse?.(dir,2.5);
      }
     }
    }
   }else if(!this.humanoid&&this.jumps<2){
    (this.options.onAction??levelMotion)('jump');this.velocity[1]=5.6;this.grounded=false;this.jumps=2;this.jumpBuffer=0;this.jumpRequest=false;
    this.airBounce=1;this.jumpStretch=.22;this.face.pulse('Happy',.2,35);this.umbrella.cancel();
   }
  }
  this.jumpRequest=false;

  // Variable jump height cut when releasing Space early on upward arc
  if(!this.resonance?.launch&&!this.jumpHeld&&this.velocity[1]>2.6&&!this.umbrella.open)this.velocity[1]-=18*dt;

  const canHoldUpdraft=this.element===1&&!this.humanoid&&!this.inputLock&&!this.onDeck&&!this.ridePlane&&!this.submerged&&this.surfaceJumpLock<=0;
  this.umbrella.step(dt,time,this.velocity[1],this.grounded,false,this.swimming,canHoldUpdraft&&this.jumpHeld);
  if(this.umbrella.updraft&&!this.wasUpdraft){
   this.options.onUpdraft?.();
   this.jumpStretch=Math.max(this.jumpStretch,.24);
   this.face.pulse('Happy',.35,45);
  }
  if(this.umbrella.lifting&&!this.wasLifting){
   this.jumpStretch=Math.max(this.jumpStretch,.34);
   this.face.pulse('Glide',.35,45);
  }
  this.wasUpdraft=this.umbrella.updraft;
  this.wasLifting=this.umbrella.lifting;

  // Asymmetric gravity vs hold-Space updraft lift
  const gScale=this.options.gravityScale??1;
  if(this.umbrella.lifting){
   this.velocity[1]=this.umbrella.applyUpdraftVelocity(this.velocity[1],dt,gScale);
   const maxY=this.options.world.bounds?.max[1];
   if(maxY!==undefined){
    const ceiling=maxY-2.0;
    if(this.position[1]>=ceiling)this.velocity[1]=Math.min(this.velocity[1],0);
    else if(this.position[1]>ceiling-2.5){
     const damp=clamp((ceiling-this.position[1])/2.5,0,1);
     this.velocity[1]=Math.min(this.velocity[1],UMBRELLA.updraftSpeed*damp);
    }
   }
  }else{
   const gravity=(this.velocity[1]<0&&!this.umbrella.open?20.5:15.7)*gScale;
   this.velocity[1]-=gravity*(dt-hold);
   if(this.umbrella.updraft)this.velocity[1]=this.umbrella.applyUpdraftVelocity(this.velocity[1],dt,gScale);
   if(this.resonance?.falling)this.velocity[1]=Math.min(this.velocity[1],-12);
   if(!this.grounded&&!this.swimming&&!this.cling&&!this.humanoid&&this.latest?.shots?.length){
    const bounced=this.soft.checkCloneBounce(this.position,this.velocity[1],this.latest.shots);
    if(bounced){
     this.velocity[1]=8.4;this.jumps=1;this.airBounce=1;this.jumpStretch=.38;this.umbrella.cancel();
     this.face.pulse('Happy',.30,50);
     (this.options.onAction??levelMotion)('jump');
     this.slashVfx.spawnBurst([...bounced.center],this.element,16,2.4);
    }
   }
   this.velocity[1]=this.umbrella.limitFallVelocity(this.velocity[1],time);
   if(this.umbrella.open&&!this.umbrella.lifting&&(buffs?.glideLift??1)>1){
    this.velocity[1]=Math.max(this.velocity[1],-1.8/(buffs!.glideLift));
   }
  }

  const chase=this.pursuit,enemy=this.swingTarget;
  if(this.elementBolts&&this.combat.active&&!this.dodgeMotion&&this.combat.age<combos[this.combat.element][this.combat.index].hitEnd){
   this.forward=this.combat.direction;
  }
  if(chase&&enemy&&this.combat.active&&this.combat.age<combos[chase.element][this.combat.index].hitStart){
   if(retreat(intent,chase.forward)||enemy.health<=0||!this.combat.targets.includes(enemy)||this.combat.blocked(this.position,enemy.position)||
      this.dodgeMotion||!this.grounded||this.swimming||this.inputLock||this.humanoid)this.pursuit=undefined;
   else{
    const progress=(this.combat.age+dt)/combos[chase.element][this.combat.index].hitStart;
    this.position=pursuitStep(this.world,chase,this.position,enemy.position,progress);
    const dx=enemy.position[0]-this.position[0],dz=enemy.position[2]-this.position[2],gap=Math.hypot(dx,dz);
    if(gap>.01){chase.forward[0]=dx/gap;chase.forward[2]=dz/gap;}
    this.forward=this.combat.direction=chase.forward;
   }
  }
  const combat=this.combat.update(dt,this.position,time,this.meleeHit);
  const lunge=this.elementBolts?0:combat.lunge;
  // An unassisted swing keeps its authored step, stopping on the last supported footprint.
  if(this.elementBolts&&!chase&&!retreat(intent,this.combat.direction)&&combat.lunge&&this.grounded&&!this.swimming&&!this.dodgeMotion&&!this.inputLock&&!this.humanoid){
   const direction=this.combat.direction;
   this.position=safeAttackTravel(this.world,this.position,direction[0]*combat.lunge,direction[2]*combat.lunge,true);
  }
  if(chase?.element===5&&this.combat.active&&this.combat.age<combos[5][this.combat.index].hitStart){
   const u=this.combat.age/combos[5][this.combat.index].hitStart;
   combat.pose.flatten=Math.max(combat.pose.flatten,.6*Math.sin(Math.PI*u));
  }
  const move:Vec=[this.velocity[0]*dt+this.combat.direction[0]*lunge,this.velocity[1]*(dt-hold),this.velocity[2]*dt+this.combat.direction[2]*lunge];
  const contactTarget=this.elementBolts?enemy:lock?.target;
  if(!this.dodgeMotion&&this.combat.active&&!this.combat.isRangedPrimary?.(this.combat.element)&&contactTarget&&contactTarget.health>0){
   stopAtMeleeTarget(move,this.position,contactTarget.position);
  }
  if(this.dodgeMotion){move[0]=this.dodgeMotion[0];move[2]=this.dodgeMotion[2];this.velocity[0]=move[0]/Math.max(dt,.001);this.velocity[2]=move[2]/Math.max(dt,.001);}
  const bodyHeight=this.humanoid?1.60:mix(.52,.18,this.spread);
  const radius=this.humanoid ? .29 : this.spread>.4 ? .17 : .22;
  const moved=this.world.moveCapsule(this.position,move,radius,bodyHeight);
  const next=moved.position;
  if(moved.maxRise!==undefined){
   move[1]=Math.min(move[1],moved.maxRise);this.velocity[1]=0;
  }
  if((this.options.battleTargets||this.humanoid||this.umbrella.lifting||this.umbrella.open)&&move[1]>0){
   const top=next[1]+bodyHeight;
   const roof=this.world.cast([next[0],top,next[2]],[next[0],top+move[1],next[2]],.015);
   if(roof){move[1]*=Math.max(0,roof.t-.01);this.velocity[1]=0;}
  }
  next[1]+=move[1];
  const fluidAt=this.world.fluid(next[0],next[2]);
  // An uphill sprint or jump can cross more than one step in a single frame.
  // Only the solid terrain is a lower bound. Decks and roofs still use the
  // ordinary step test, and terrain() already accounts for excavated pits.
  let onBed=false;
  if(this.options.homeDash&&!this.inAtlas){
   const bed=this.world.terrain(next[0],next[2]);
   if(bed!==null&&next[1]<bed){
    next[1]=bed;
    onBed=true;
   }
  }
  const wave=fluidAt!==null&&this.oceanWaveSampler?this.oceanWaveSampler(next[0],next[2],time):null;
  if(wave){
   const solidFloor=this.world.support(next[0],next[2],this.position[1],true);
   const waveFloor=wave.seaLevel+wave.height-.065;
   if(solidFloor!==null&&solidFloor>=waveFloor){
    if(this.velocity[1]<=0&&next[1]<=solidFloor+.04&&(onBed||this.position[1]>=solidFloor-.38)){
     if(!this.grounded){const fs=-this.velocity[1];this.face.pulse('Squash',.20,40);this.impact=clamp(fs*.038,0,.50);if(!this.humanoid)this.landedOnSolid(fs);this.options.onLand?.(fs,false);}
     this.umbrella.cancel();next[1]=solidFloor;this.velocity[1]=0;this.grounded=true;this.jumps=0;this.swimming=false;
     this.waterNormal=null;this.waterWaveVelY=0;
    }else{this.grounded=false;this.swimming=false;this.waterNormal=null;this.waterWaveVelY=0;}
   }else{
    const riding=this.swimming||(this.velocity[1]<=.6&&next[1]<=waveFloor+.18&&this.position[1]>=waveFloor-.95);
    if(riding){
     if(!this.grounded){
      this.face.pulse('Happy',.20,40);
      this.impact=clamp(-this.velocity[1]*.032,0,.35);
      this.options.onLand?.(-this.velocity[1],true);
     }
     this.umbrella.cancel();
     // Smooth buoyancy spring tracks rising wave crests & falling troughs without clipping
     const follow=1-Math.exp(-dt*16);
     next[1]=mix(next[1],waveFloor,follow)+wave.velocityY*dt*.18;
     if(next[1]<waveFloor-.06)next[1]=mix(next[1],waveFloor,.65);
     // Subtle lateral surge drift along the passing swell slope
     const surgeX=wave.normal[0]*.52*dt,surgeZ=wave.normal[2]*.52*dt;
     if(Math.abs(surgeX)+Math.abs(surgeZ)>1e-5){
      const drifted=this.world.moveCapsule(next,[surgeX,0,surgeZ],.22,.52);
      next[0]=drifted.position[0];next[2]=drifted.position[2];
     }
     this.velocity[1]=wave.velocityY*.35;this.grounded=true;this.jumps=0;this.swimming=true;
     const na=1-Math.exp(-dt*9);
     this.smoothedWaterNormal=[
      mix(this.smoothedWaterNormal[0],wave.normal[0],na),
      mix(this.smoothedWaterNormal[1],wave.normal[1],na),
      mix(this.smoothedWaterNormal[2],wave.normal[2],na),
     ];
     this.waterNormal=[...this.smoothedWaterNormal];
     this.waterWaveVelY=wave.velocityY;
    }else{
     this.grounded=false;this.swimming=false;this.waterNormal=null;this.waterWaveVelY=0;
    }
   }
  }else{
   this.waterNormal=null;this.waterWaveVelY=0;
   const floor=this.world.support(next[0],next[2],this.position[1]);
   if(floor!==null&&this.velocity[1]<=0&&next[1]<=floor+.04&&(onBed||this.position[1]>=floor-.38)){
    const floating=fluidAt!==null&&floor<=fluidAt-.05;
    if(!this.grounded){
     const fs=-this.velocity[1];
     this.face.pulse(floating?'Happy':'Squash',.20,40);
     this.impact=clamp(fs*.038,0,.50);
     if(!floating&&!this.humanoid)this.landedOnSolid(fs);
     this.options.onLand?.(fs,floating);
    }
    this.umbrella.cancel();
    next[1]=floor;this.velocity[1]=0;this.grounded=true;this.jumps=0;this.swimming=floating;
   }else{this.grounded=false;this.swimming=false}
  }
  this.position=next;
  if(this.swimming)this.resonance?.reset();else this.resonance?.land(this);
  if(this.resonance?.action&&!this.humanoid)this.forward=this.resonance.action.forward;
  if(this.outOfBounds()){
   const safe=[...this.lastSafe] as Vec;
   if(this.options.battleTargets)this.teleport(safe);
   else{this.reset();this.position=safe;}
  }else if(this.grounded&&next[1]>-2)this.lastSafe=[...next];
  return combat.pose;
 }

 private outOfBounds(){const b=this.options.world.bounds;if(!b)return this.position[1]<this.spawn[1]-20;return this.position.some((v,k)=>v<b.min[k]||v>b.max[k]);}

 private walkableAt([x,y,z]:Vec){
  for(const [dx,dz] of [[0,0],[.26,0],[-.26,0],[0,.26],[0,-.26]]){
   const floor=this.world.support(x+dx,z+dz,y,true);
   const water=this.world.fluid(x+dx,z+dz);
   if(floor===null||Math.abs(floor-y)>.32||water!==null&&water>=floor-.02)return false;
  }
  return true;
 }

 private rescueFromLocalFall(){
  const groundAt=this.options.rescueGroundAt;
  if(!groundAt)return;
  const [x,y,z]=this.position,ground=groundAt(x,z);
  if(ground===undefined)return;
  const last=this.lastWalkable;
  if(y>=ground-1.2){
   if(this.grounded&&!this.swimming&&!this.submerged&&!this.ridePlane&&
      (!last||distance(last,this.position)>.10)&&this.walkableAt(this.position))this.lastWalkable=[...this.position];
   return;
  }
  let safe=last&&groundAt(last[0],last[2])!==undefined&&this.walkableAt(last)?last:undefined;
  if(!safe)search:for(const radius of [2,4,8,16,32,64,128,192]){
   for(let i=0;i<8;i++){
    const sx=x+radius*Math.cos(i*Math.PI/4),sz=z+radius*Math.sin(i*Math.PI/4);
    const sy=groundAt(sx,sz);
    if(sy===undefined)continue;
    const candidate:Vec=[sx,sy,sz];
    if(this.walkableAt(candidate)){safe=candidate;break search;}
   }
  }
  this.cancelMagicInput();this.keys.clear();
  this.homeDashTimer=0;this.ridePlane=null;this.swimming=false;this.submerged=false;
  this.grounded=false;this.jumpRequest=false;this.jumpBuffer=0;this.jumps=0;this.coyoteTimer=0;
  this.jumpHeld=false;this.umbrellaCloseOnTap=false;this.detachRequest=false;this.waterNormal=null;this.waterWaveVelY=0;
  const [sx,sy,sz]=safe??this.spawn;
  this.teleport([sx,sy+.04,sz]);this.latest=null;
  this.camPos.set(sx+Math.sin(this.yaw)*this.arm,sy+1.1,sz+Math.cos(this.yaw)*this.arm);
  this.toast('已回到附近可站立的位置');
 }

 /**
  * UE over-the-shoulder aiming camera:
  * Shifts BOTH camera position and look-at pivot by shoulder (+0.45 m right) & height (+0.60 m up)
  * so screen center stays strictly aligned with yaw/pitch ray while the slime clears the bottom-left frame.
  */
 private camera(dt:number){
  const rate=1/Math.max(LAUNCH_CAM.blendSeconds,.01);
  this.aimBlend=this.aiming?Math.min(1,this.aimBlend+rate*dt):Math.max(0,this.aimBlend-rate*dt);
  const eased=smooth(this.aimBlend);
  const right=new this.T.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));
  const baseHeight=mix(.24,.36,clamp((this.arm-1.2)/4,0,1))+mix(0,.22,clamp((this.arm-5.2)/20.8,0,1));
  const [x,foot,z]=this.position;
  // Descending a tread can briefly leave the capsule airborne until it finds the next tread.
  const floor=this.grounded?foot:this.world.support(x,z,foot);
  const stepReach=.34+.08*Math.hypot(this.velocity[0],this.velocity[2]);
  const onSteps=!this.cling&&!this.swimming&&this.jumps===0&&floor!==null
   &&this.velocity[1]<=0&&foot-floor<=stepReach;
  const filteredFoot=this.cameraHeight.update(foot,dt,onSteps);
  const eye=baseHeight+(this.humanoid ? .78 : 0)+LAUNCH_CAM.height*eased;
  const pivot=new this.T.Vector3(x,filteredFoot+eye,z).addScaledVector(right,LAUNCH_CAM.shoulder*eased);
  if(filteredFoot<foot&&onSteps){
   // On a steep staircase the filtered eye can lag into the tread. Keep the
   // boom's starting sphere clear, or a ground sample near t=0 collapses it.
   const tread=this.world.support(pivot.x,pivot.z,foot);
   if(tread!==null)pivot.y=Math.max(pivot.y,Math.min(foot+eye,tread+.19));
  }
  if(Math.abs(pivot.y-foot-eye)>.01){
   const physical:Vec=[pivot.x,foot+eye,pivot.z];
   const obstruction=this.world.cast(physical,pivot.toArray(),.12,true);
   if(obstruction)pivot.y=mix(physical[1],pivot.y,Math.max(0,obstruction.t-.03));
  }
  const offset=new this.T.Vector3(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch)+.05*(1-eased),Math.cos(this.yaw)*Math.cos(this.pitch));
  const desired=pivot.clone().addScaledVector(offset,this.arm);
  const collision=this.world.cast(pivot.toArray(),desired.toArray(),.12,true);
  const wanted=collision?Math.max(.01,this.arm*collision.t-.10):this.arm;
  this.currentArm=wanted<this.currentArm?wanted:mix(this.currentArm,wanted,1-Math.exp(-dt*7.0));
  this.camPos.copy(pivot).addScaledVector(offset,this.currentArm);
  this.ctx.camera.position.copy(this.camPos);
  if(this.shake>0){
   this.ctx.camera.position.x+=Math.sin(this.elapsed*79)*this.shake;
   this.ctx.camera.position.y+=Math.cos(this.elapsed*93)*this.shake;
   this.shake*=Math.exp(-dt*20);
  }
  const locked=this.battleAim?.hard?this.battleAim.target:null;
  if(locked&&locked.health>0){
   this.target.set(locked.position[0],locked.position[1]+.75,locked.position[2]);
   pivot.lerp(this.target,.32);
  }
  if(!locked&&this.resonance?.marked&&this.manualLookUntil<this.elapsed&&!this.aiming){
   const enemy=this.resonance.marked;
   if(enemy.health>0&&this.combat.targets.includes(enemy)){
    this.target.set(enemy.position[0],enemy.position[1]+.75,enemy.position[2]);
    const distance=pivot.distanceTo(this.target);
    pivot.lerp(this.target,Math.min(.12,.44/Math.max(1,distance))*
     Math.sin(Math.PI*Math.min(1,this.resonance.focus/.72)));
   }
  }
  this.ctx.camera.lookAt(pivot);
  this.ctx.camera.updateMatrixWorld();
 }

 private meleeHit=(target:CombatTarget,damage:number,element:number,reaction:ReactionResult|null,result:ResolvedContact)=>this.hit(target,damage,element,reaction,target.position,this.swingSource,result);
 private boltHit=(event:SwingAreaEvent,source:AttackSource,damage:number,point:Vec,target?:CombatTarget)=>{
  if(target)this.combat.applyHitToTarget(target,damage,event.element,this.elapsed,(t,dmg,el,r,result)=>this.hit(t,dmg,el,r,point,source,result),event.origin,'primary',source.kind==='basic'?source.technique:undefined);
  else if(this.scenery)this.scenery.contact(point,event.forward,event.element,event.isFinisher);
  else this.slashVfx.spawnBurst(point,event.element,event.isFinisher?18:8,1.45);
  this.options.onElementAttack?.({...event,origin:point,range:0,radius:event.isFinisher?.76:.42,shape:'Sphere',exec:'AoE',contact:true});
 };
 private hit(target:CombatTarget,damage:number,el:number,reaction:ReactionResult|null,point:Vec,source:AttackSource|undefined,result:ResolvedContact){
  if(this.options.trainingTargets&&target.id<this.options.trainingTargets.length&&damage>0)this.options.onPracticeHit?.(source?.kind==='basic',el,target.id,!this.grounded,source?.kind==='basic'?source.step:0);
  const {kind,direction}=result;
  const guard=kind==='block',broken=kind==='break';
  const anchored=point===target.position||guard||broken;
  let contact=point;
  if(anchored){
   const training=this.options.trainingTargets&&target.id<this.options.trainingTargets.length;
   const radius=guard?.52:.29;
   contact=[target.position[0]-direction[0]*radius,target.position[1]+(training?.89:guard||broken?1.04:.65),target.position[2]-direction[2]*radius];
  }
  const tech=source?.kind==='basic'?source.technique:undefined;
  if(source&&source.kind!=='clone'&&!(el===0&&source.kind==='skill'&&source.slot==='Q'))
   this.tide.strike(target,result,contact);
  if(!guard){
    if(tech==='counter'&&this.element===el&&!this.combat.active){this.combat.index=0;this.combat.element=el;this.combat.idle=0}
    const basePressure=tech==='plunge'?40:tech==='counter'?30:impactWeight(source)==='heavy'?25:source?.kind==='skill'?18:source?.kind==='basic'&&source.step===3?15:0;
    const totalPressure=basePressure+(reaction?16:0);
    target.onPressure?.(totalPressure,direction,!this.magicFrozen(target)&&(tech==='plunge'||source?.kind==='basic'&&source.step===2));
  }
  const strength=impactWeight(source);
  const weight=guard?'block':broken?'break':reaction?'reaction':strength;
  this.combatImpact?.hit(weight,el,contact,source,target.id,reaction?.kind,direction);
  const strong=broken||!!reaction||strength==='heavy';
  target.recoil={direction,strength:guard?.45:strong?1:.56};
  if(this.combatImpact&&strong&&!guard)this.impact=Math.max(this.impact,.35);
  if(!this.combatImpact)this.shake=Math.max(this.shake,reaction?.038:.026);
  this.decals.stamp(point,el,this.elapsed,.65);
  if(!guard)this.slashVfx.spawnBurst(contact,el,strong?22:14,strong?3.0:2.2);
  this.options.onBattleHit?.(target,damage,el,reaction,this.combatImpact?contact:point,source,result);
  const customText=this.combatImpact&&this.options.onBattleHit;
  if(!customText)this.spawnFloatingText(target.position,guard?'格挡 '+damage:broken?'破盾 '+damage:String(damage),guard||broken?'#ffda81':elements[el].rim,1.25,broken?'break':'normal');
  if(!guard&&source?.kind==='basic')this.skills.addEnergy(3);
  if(!guard&&!this.humanoid&&this.soft.hasAbsorbed&&(source?.kind==='basic'||(source?.kind==='skill'&&source.slot==='E'))){
   const spit=this.soft.consumeSpit();
   if(spit&&target.health>0){
    const bonusDmg=Math.max(18,Math.round(damage*.6));
    target.health=Math.max(0,target.health-bonusDmg);
    target.onPressure?.(32,direction,true);
    this.slashVfx.spawnBurst(contact,spit.element,24,3.2);
    this.spawnFloatingText(target.position,'🫧 软体反吐 +'+bonusDmg,'#7cf6ff',1.95,'reaction');
   }
  }
  if(reaction){
   if(!customText)this.spawnFloatingText(target.position,reaction.label,reaction.color,1.72,'reaction');
   this.skills.addEnergy(15);
  }
 }
 /** Spawn a 3D world-anchored floating callout tracked each frame with tier styling & anti-overlap spread. */
 spawnFloatingText(pos:Vec,text:string,color='#ffe066',height=1.15,tier:'normal'|'reaction'|'break'|'pet'='normal'){
  if(typeof document==='undefined')return;
  const host=this.ui.style.display==='none'?document.body:this.ui;
  if(this.floatingLabels.length>=24){
   const old=this.floatingLabels.shift();
   old?.el.remove();
  }
  const label=document.createElement('div');
  label.className='floating-damage world-callout';
  label.style.color=color;
  if(tier==='reaction'){label.style.fontSize='18px';label.style.fontWeight='800';}
  else if(tier==='break'){label.style.fontSize='20px';label.style.fontWeight='900';}
  else if(tier==='pet'){label.style.fontSize='13px';label.style.opacity='0.92';}
  label.textContent=text;
  const offsetX=(Math.random()-.5)*46;
  const entry={el:label,pos:[pos[0],pos[1],pos[2]] as Vec,height,offsetX,age:0,ttl:tier==='normal'?.95:1.2};
  let visible=false;
  this.projectLabel(entry.pos,entry.height,(x,y)=>{
   label.style.left=(x+entry.offsetX)+'px';label.style.top=y+'px';visible=true;
  });
  if(!visible)return;
  host.appendChild(label);
  this.floatingLabels.push(entry);
 }
 private updateFloatingLabels(dt:number){
  for(let i=this.floatingLabels.length-1;i>=0;i--){
   const f=this.floatingLabels[i];
   f.age+=dt;
   if(f.age>=f.ttl){f.el.remove();this.floatingLabels.splice(i,1);continue;}
   const p=f.age/f.ttl;
   let shown=false;
   this.projectLabel(f.pos,f.height+p*.72,(x,y)=>{
    f.el.style.left=(x+f.offsetX)+'px';f.el.style.top=y+'px';
    f.el.style.opacity=String(p>.65?Math.max(0,1-(p-.65)/.35):1);
    shown=true;
   });
   f.el.style.display=shown?'':'none';
  }
 }
 private projectLabel(pos:Vec,height:number,fn:(x:number,y:number)=>void){const p=new this.T.Vector3(pos[0],pos[1]+height,pos[2]).project(this.ctx.camera);if(p.z<1&&p.z>-1&&Math.abs(p.x)<1.2&&Math.abs(p.y)<1.2)fn((p.x*.5+.5)*innerWidth,(-p.y*.5+.5)*innerHeight)}

 update(time:number,rawDt:number){
  if(!this.running)return;
  this.syncDesktopLook();
  const now=performance.now(),actualDt=(now-this.lastPerf)/1000;this.lastPerf=now;
  if(actualDt>0&&actualDt<1){this.frameTimes.push(actualDt*1000);if(this.frameTimes.length>1800)this.frameTimes.shift()}
  const dt=Math.min(rawDt,.05);
  this.combat.swingHold=this.swingSource?(this.combatImpact?.attackHoldRemaining(this.swingSource)??0):0;
  const castHold=this.castSource?(this.combatImpact?.attackHoldRemaining(this.castSource)??0):0;
  this.combatImpact?.step(dt);
  this.updateFloatingLabels(dt);
  this.elapsed=time;
  this.impact*=Math.exp(-dt*12);
  this.jumpStretch*=Math.exp(-dt*13);
  this.airBounce=Math.max(0,this.airBounce-dt*4.5);
  this.aimRecoil=Math.max(0,this.aimRecoil-dt*7);
  this.launchCooldown=Math.max(0,this.launchCooldown-dt);


  this.aiming=this.mode==='play'&&(this.options.defaultAim===true||this.keys.has('KeyG')||this.rightAimHeld);
  this.ui.classList.toggle('aiming',this.aiming);
  let pose=idlePose();
  if(this.mode==='play'){
   this.tide.update(dt,this.elapsed);
   if(this.pendingImpacts.length)this.resolveImpacts();
   if(!this.magic?.cutting){pose=this.movement(dt,time);this.rescueFromLocalFall();this.camera(dt);}
   if(this.magicInputAvailable)this.elementBolts?.step(dt,this.world,this.combat.targets,this.boltHit);
   if(this.magic){
    if(this.inputLock&&!this.magicInputLocked)this.cancelMagicInput();
    this.magicInputLocked=this.inputLock;
    if(this.inputLock||this.aiming||this.onDeck)this.press.cancel();
    else this.press.step(now,dt);
    this.magic.update(dt);
   }
   if(this.resonance&&!this.humanoid)pose=bodyMotion(this.resonance,pose,this.element,this.forward,this.combat.active?this.combat:undefined);
   const cast=this.castMotion;
   if(cast){
    cast.age+=Math.max(0,dt-castHold);
    const casting=skillCastPose(cast)??(cast.element===4&&cast.slot==='Q'&&this.qDown&&this.magic
     ?channelCastPose(cast.element,cast.age,cast.forward):undefined);
    if(casting)pose=casting;
    else this.castMotion=undefined;
   }else if(this.magic?.channelDuration){
    pose=channelCastPose(this.element,this.magic.channelDuration,this.forward)??pose;
   }
   if(this.castAccent>0){
    this.castAccent=Math.max(0,this.castAccent-dt);
    if(!this.humanoid&&!this.resonance?.hurt&&!this.resonance?.action){
      const pulse=Math.sin(Math.PI*this.castAccent/.135);
      pose.active=true;pose.light=Math.max(pose.light??0,pulse*.82);
      pose.twist=(pose.twist??0)+this.accentSide*pulse*(this.element===1?.54:.16);
      pose.pulse+=.28*pulse;
    }
   }
   if(this.aiming){this.aim()}else{this.aimReady=false;this.pendingCannon=null}
  }else{
   this.combat.targets.forEach(t=>t.hitFlash=Math.max(0,t.hitFlash-dt*4));
   this.umbrella.step(dt,time,0,true,false,false,false);
   this.wasUpdraft=false;this.wasLifting=false;
  }
  this.updraftVfx.update(dt,this.position,this.umbrella.updraftAmount,this.umbrella.openAmount,this.element,this.mode==='play'&&!this.humanoid&&!this.submerged);
  this.face.update(dt,this.velocity,this.grounded,this.aiming,this.combat.active,this.umbrella.open,this.primaryCharge>.65);
  this.renderer.material.uniforms.uCombatLight.value=this.mode==='play'?Math.max(pose.light??0,this.resonance?.counter?.48:0):0;
  this.renderer.setFace(this.face);
  this.decals.update(time,this.element,this.grounded&&!this.swimming&&!this.cling);
  this.decals.prune(this.latest?.shots.map(s=>s.id)??[]);
  this.updateLightning(time);
  if(this.humanoid)this.lightning.visible=false;

  this.slashVfx.update(dt,time,[this.position[0],this.position[1],this.position[2]]);
  if(!this.options.battleTargets||this.mode==='play'){
   this.skills.step(dt);this.skillVfx.update(dt,this.skillCallbacks());
  }

  this.simDt=Math.min(this.simDt+dt,4/60);
  const interval=this.quality==='high'?1/60:1/30;
  if(this.dewTouch&&(!this.grounded||this.swimming||this.submerged||this.ridePlane||this.cling||
   this.dewTouch.generation!==this.generation||time-this.dewTouch.at>.6||this.spread>=.2))this.dewTouch=undefined;
  if(!this.busy&&(this.mobileBody||!this.ready||time-this.lastRequest>=interval)){
   const input:FrameInput={
    anchor:[...this.position],velocity:[...this.velocity],forward:[...this.forward],spread:this.spread,
    grounded:this.grounded,recalling:this.keys.has('KeyX')||this.recallGeneration===this.generation,paw:this.paw,impact:this.impact,pose,
    dt:this.debugFreeze||this.options.battleTargets&&this.mode!=='play'?0:this.simDt,quality:this.quality,commands:this.commands.splice(0),
    cling:this.cling&&!this.cling.mantle?{point:[...this.cling.point],normal:[...this.cling.normal]}:null,
    battleTargets:this.options.battleTargets?this.battleColliders():undefined,
    generation:this.generation,shapeBlend:this.shapeBlend,jumpStretch:this.jumpStretch,airBounce:this.airBounce,glideAmount:this.umbrella.openAmount,
    dew:getSkin()==='dew',dewWater:this.swimming,
    dewLanding:this.dewTouch?{age:time-this.dewTouch.at,speed:this.dewTouch.speed}:undefined,
    waterNormal:this.waterNormal?[...this.waterNormal]:null,waterWaveVelY:this.waterWaveVelY,submerged:this.submerged,
    deckAttached:this.onDeck,
    ridePlane:this.ridePlane?{point:[...this.ridePlane.point],normal:[...this.ridePlane.normal]}:null,
   };
   if(input.dt>0)this.recallGeneration=-1;
   this.sentLaunches=input.commands.filter(c=>c.type==='launch').length;
   const recycle=this.recycle;this.recycle=undefined;this.sentAnchor=[...input.anchor];
   if(this.mobileBody){
    this.worldPending=false;this.pendingDynamicBoxes=this.pendingDynamicSurfaces=null;
    this.simDt=0;this.lastRequest=time;
    this.receive(this.mobileBody.frame(input));
   }else{
    // The first worker message may follow restoration of a populated save.
    // Send the immutable prefixes first, then replay pending garden edits once.
    const world=this.worldPending?{...this.options.world,boxes:this.world.boxes.slice(0,this.baseBoxCount),
     surfaces:this.world.definition.surfaces.slice(0,this.baseSurfaceCount)}:undefined;
    this.worker?.postMessage({input,recycle,world},recycle?[recycle.positions.buffer,recycle.normals.buffer,recycle.slots.buffer]:[]);
    if(this.worldPending){
     this.worldPending=false;
     if(this.pendingDynamicBoxes){this.worker?.postMessage({dynamicBoxes:this.pendingDynamicBoxes});this.pendingDynamicBoxes=null;}
     if(this.pendingDynamicSurfaces){this.worker?.postMessage({dynamicSurfaces:this.pendingDynamicSurfaces});this.pendingDynamicSurfaces=null;}
    }
    this.busy=true;this.simDt=0;this.lastRequest=time;
   }
  }

  for(let i=0;i<this.targetLabels.length;i++){
   const target=this.combat.targets[i],mesh=this.targetMeshes[i];mesh.visible=target.health>0;
   const recoil=target.recoil,tilt=recoil?Math.sin(target.hitFlash*Math.PI*.73)*target.hitFlash*recoil.strength*.34:0;
   mesh.rotation.x=(recoil?.direction[2]??0)*tilt;
   mesh.rotation.z=-(recoil?.direction[0]??0)*tilt;mesh.children[1].material.color.set(target.hitFlash>0?elements[target.lastElement].color:0xb39a76);
   const label=this.targetLabels[i];label.style.display='none';
   const distToTarget=distance(this.position,target.position);
   // Keep full-health practice bars out of neighbouring activities.
   const labelRange=this.options.trainingTargets&&target.health===target.maxHealth?7:18;
   if(target.health>0&&distToTarget<labelRange&&this.mode==='play'){
    this.projectLabel(target.position,1.55,(x,y)=>{label.style.display='block';label.style.left=x+'px';label.style.top=y+'px'});
    (label.querySelector('.fill') as HTMLElement).style.width=100*target.health/target.maxHealth+'%';
    const auraEl=label.querySelector('.aura') as HTMLElement|null;
    if(auraEl){
     if(target.aura!==null){auraEl.textContent=elements[target.aura].name;auraEl.style.background=elements[target.aura].color;auraEl.style.display='inline-block';}
     else auraEl.style.display='none';
    }
   }
  }
  if(time-this.lastUi>.35){
   this.lastUi=time;const mean=(a:number[])=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;
   this.$('#metrics').textContent=`${Math.round(1000/(mean(this.frameTimes.slice(-90))||16.7))} FPS · ${mobile?'Mobile':'PBF '+(this.latest?.particleCount??384)+' 粒子'} · ${this.latest?.count??0} 顶点`;
   this.$('#shot-count').textContent=`分身 ${this.latest?.shots.length??0} / 5`;
   this.$('#combo-name').textContent=this.umbrella.lifting?'气流升空':this.umbrella.open?'伞形滑翔':this.combat.active?this.combat.lastName+' / '+(this.combat.index+1):this.keys.has('KeyX')?'正在收回分身':this.aiming?'炮弹瞄准':'自由漫游';
   this.$('#combat-hint').textContent=this.combat.totalHits?`命中 ${this.combat.totalHits} 次 · ${elements[this.element].name}属性`:'沿码头前行，可在木靶旁试试四段连击';
  }
 }

 toast(text:string){if(this.options.onToast){this.options.onToast(text);return}const el=this.$('.toast');el.textContent=text;el.classList.add('show');clearTimeout(this.toastTimer);this.toastTimer=window.setTimeout(()=>el.classList.remove('show'),2400)}

 stats(){
  const stats=(a:number[])=>{const sorted=[...a].sort((a,b)=>a-b);return {mean:a.reduce((s,v)=>s+v,0)/(a.length||1),p95:sorted[Math.floor(sorted.length*.95)]??0,max:sorted.at(-1)??0,samples:a.length}};
  return {ready:this.ready,mode:this.mode,position:this.position,element:this.element,elementName:elements[this.element].name,bodyShape:this.bodyShape,umbrellaOpen:this.umbrella.open,umbrellaUpdraft:this.umbrella.updraft,umbrellaLifting:this.umbrella.lifting,updraftAmount:this.umbrella.updraftAmount,umbrellaOpenAmount:this.umbrella.openAmount,quality:this.quality,viewport:{width:innerWidth,height:innerHeight,pixelRatio:this.ctx.renderer.getPixelRatio()},frame:stats(this.frameTimes),simulationMode:mobile?'mobile':'fluid',simulation:stats(this.workerTimes),surface:stats(this.meshTimes),shots:this.latest?.shots??[],vertices:this.latest?.count,particles:this.latest?.particleCount,overflow:this.latest?.overflow,stamps:this.decals.stamps,stampCapacity:128,hits:this.combat.totalHits,targets:this.combat.targets,received:this.received,resets:this.resets,errors:this.workerErrors,scene:this.options.sceneStats?.()??{},memory:this.ctx.renderer.info.memory,generation:this.generation};
 }

 dispose(){
  this.clearCursor();
  this.tide.reset();
  if(!this.running)return;this.running=false;this.observe();this.magic?.dispose();this.combatImpact?.dispose();this.worker?.terminate();this.renderer.dispose();this.decals.dispose();this.slashVfx.dispose();this.skillVfx.dispose();this.updraftVfx.dispose();
  if(this.previousTouchAction!==undefined)this.ctx.renderer.domElement.style.touchAction=this.previousTouchAction;
  for(const {target,type,fn} of this.listeners)target.removeEventListener(type,fn);
  for(const o of [...this.targetMeshes,this.lightning]){o.removeFromParent();o.traverse?.((m:any)=>{m.geometry?.dispose();if(Array.isArray(m.material))m.material.forEach((a:any)=>a.dispose());else m.material?.dispose()})}
  for(const l of this.targetLabels)l.remove();
  clearTimeout(this.toastTimer);this.ui.remove();
 }
}
