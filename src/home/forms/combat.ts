import {playAccent,playCue} from '../../audio/effects';
import {aim as chooseTarget,bearing,retreat,type Strike} from '../../slime/resonance';
import {arts,nativeCommand,type Art} from './loadout';
import {duelDamage,maxLives} from './element-profiles';
import {combos,DEFAULT_ELEMENT,ELEMENT_ORDER,elements} from '../../slime/elements';
import {Repertoire,tiers,type Tier} from './repertoire';
import type {SlimeCharacter} from '../../slime/character';
import type {CombatTarget,HitVerdict} from '../../slime/combat';
import type {Vec} from '../../slime/types';
import {VisitorRoute} from './visitor-route';
import type {SurfaceHit} from '../../slime/scenery-contact';
import {spells} from './vendor/guardian-combat.js';
import {stagedPath} from './vendor/shot-path.js';
import {angleGap,face,flatGap,moveFor,offset,playerUltimateDurations,shotCues,shotTime,swordMarks,type FormChoice,type FormCommand,type FormId,type Move,type MoveName} from './moves';

export type {FormChoice,FormCommand,FormId};
type Side='player'|'foe';
export interface FormEvent {type:string;name?:string;x:number;y:number;z:number;yaw:number;[key:string]:any}
interface CastStage {originX:number;originZ:number;entryRadius:number;cos:number;sin:number}
interface Action {
  surface?:SurfaceHit;follow?:CombatTarget;
  form:FormId;name:MoveName;move:Move;time:number;beat:number;origin:Vec;aim:Vec;yaw:number;
  distance:number;traveled:number;perfect:boolean;path?:Vec[];cast?:CastStage;
}
interface Hazard {
  kind:'seal'|'pulse'|'bolt';name:MoveName;t:number;x:number;y:number;z:number;yaw:number;
  delay:number;spec:{speed?:number;radius?:number;damage:number}; spent:boolean;
}
interface Resource {notes:number;guard:number;broken:number;windup:number;pressure:number;sinceHit:number;cd:Record<FormCommand,number>}
interface Fighter {
  side:Side;form:FormChoice;position:Vec;yaw:number;hp:number;maxHp:number;
  action:Action|null;queued?:{name:FormCommand;left:number};stun:number;chain:number;combo:number;
  hazards:Hazard[];step:number;speed:number;strafe:number;forward:number;think:number;pattern:number;
  resources:Record<FormChoice,Resource>;
}
export interface FormPose {
  strike?:Strike;landing?:number;launch?:number;
  name:string;t:number;duration:number;stun:number;guard:number;notes:number;phase:string;speed:number;strafe:number;forward:number;step:number;
  dodgeAngle?:number;target?:Vec;shotTime?:number;cutCast?:CastStage;hazards:Hazard[];broken:number;windup:number;recovery:number;
  repertoire?:Repertoire;
  recoil?:{direction:Vec;amount:number};
}
interface Host{
  bonus?:(form:FormId)=>number;
  event:(side:Side,form:FormChoice,event:FormEvent)=>void;
  finish:(won:boolean,seconds:number)=>void;
}
const resource=():Resource=>({notes:0,guard:100,broken:0,windup:0,pressure:0,sinceHit:Infinity,
  cd:{light:0,heavy:0,skill:0,technique:0,ultimate:0,dodge:0}});
const fighter=(side:Side,form:FormChoice,pos:Vec):Fighter=>({
  side,form,position:[...pos],yaw:0,hp:1000,maxHp:1000,action:null,stun:0,chain:0,combo:0,
  hazards:[],step:0,speed:0,strafe:0,forward:1,think:1.15,pattern:0,
  resources:{slime:resource(),phoebe:resource(),guardian:resource(),florolo:resource()},
});
const ultimateNames=new Set(arts.filter(a=>a.ultimate).map(a=>a.name));
const names={phoebe:'湫比',guardian:'妮儿',florolo:'糯糯'};
export const DUEL_RADIUS=11;
const inside=(p:Vec,aim:Vec,r:number)=>flatGap(p,aim)<=r&&Math.abs(p[1]-aim[1])<2;
const crossing=(p:Vec,a:Vec,b:Vec,r:number)=>{
  const dx=b[0]-a[0],dz=b[2]-a[2];
  const u=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz||1)));
  return inside(p,[a[0]+dx*u,a[1]+(b[1]-a[1])*u,a[2]+dz*u],r);
};
const bound=(n:number)=>Math.max(0,Math.min(1,n));
const ready=(a:Action)=>a.time>=a.move.cancel;
function pose(actor:Fighter):FormPose{
  const a=actor.action,r=actor.resources[actor.form];
  const phase=r.broken?'broken':r.windup?'counter':actor.stun?'hurt':actor.form==='guardian'&&!a&&r.sinceHit<.13?'格挡':
    !a?(actor.speed>.12?'move':'idle'):a.name==='dodge'?'dodge':
    a.time<a.move.impact?'windup':a.time<(a.move.beats?.at(-1)??a.move.impact)+.12?'playing':'recovery';
  return {name:a?.name??phase,t:a?.time??0,duration:a?.move.duration??1,stun:actor.stun,guard:r.guard,notes:r.notes,phase,
    speed:actor.speed,strafe:actor.strafe,forward:actor.forward,step:actor.step,target:a?.aim,dodgeAngle:a?.name==='dodge'?a.yaw-actor.yaw:undefined,
    shotTime:a?.cast?shotTime(a.time):undefined,cutCast:a?.cast,hazards:actor.hazards,broken:r.broken,windup:r.windup,
    recovery:a&&a.time>=a.move.impact?Math.max(0,a.move.duration-a.time):0};
}
type Target=Fighter|CombatTarget;
const isActor=(t:Target):t is Fighter=>'side' in t;

/** Shared simulation for island visitors, the controllable forms and the live slime combat target. */
export class FormCombat {
  private readonly route=new VisitorRoute();
  private player:Fighter;
  private readonly lives=[...maxLives];
  private previousRule?:SlimeCharacter['allowElement'];
  private grace=0;
  tier:Tier='normal';
  repertoire?:Repertoire;
  get element(){return this.slime.element??DEFAULT_ELEMENT;}
  // Store base HP per element. A form changes the displayed pool and the
  // cost of incoming hits proportionally, without healing on repeated swaps.
  private multiplier(form:FormChoice){return form==='slime'?1:1+(this.host.bonus?.(form)??0)/100;}
  get healthByElement():readonly number[]{return this.lives;}
  private opponent:Fighter|null=null;
  private proxy:CombatTarget|null=null;
  private performance:{form:FormId;elapsed:number;duration:number}|null=null;
  private heldPose:FormPose|null=null;
  private heldProxy:CombatTarget|null=null;
  private heldAt=0;
  private easingOverlap=false;
  private oldAim:SlimeCharacter['battleAim'];
  private oldMultiplier:SlimeCharacter['combat']['nextHitMultiplier'];
  private contactBatch=-1;
  private oldDefense:SlimeCharacter['combat']['resolveDefense'];
  private targetId=0;
  private center:Vec=[0,0,0];
  private outside=0;
  private previous:Vec;
  private readonly holdFeet:Vec=[0,0,0];
  elapsed=0;
  constructor(private slime:SlimeCharacter,private host:Host){
    const game=this;
    const r=slime.resonance;
    if(r){
      r.onFormBeat=a=>this.formBeat(a);
      r.onFormFollow=()=>this.command('light');
      r.onJump=()=>this.player.combo===3&&this.player.chain>0&&this.form!=='slime';
    }
    this.player={...fighter('player','slime',slime.position),
      get maxHp(){return Math.round(maxLives[game.element]*game.multiplier(this.form));},
      get hp(){return game.lives[game.element]*this.maxHp/maxLives[game.element];},
      set hp(value:number){game.lives[game.element]=value*maxLives[game.element]/this.maxHp;},
    };
    this.previous=[...slime.position];
  }
  get active(){return !!this.opponent;}
  get form(){return this.player.form;}
  get playerYaw(){return this.player.yaw;}
  private learnedCd=new Map<string,number>();
  private personal=new Map<FormId,Repertoire>();
  spellsFor(id:FormId){return this.personal.get(id);}
  private get own(){return this.form==='slime'?undefined:this.personal.get(this.form);}
  private assistants=new Map<FormId,{actor:Fighter;spells?:Repertoire;tail:number}>();
  get playerPose(){
    const frame=this.spellPose(this.player,this.own),r=this.slime.resonance,a=r?.action;
    if(a&&a.body===this.form&&this.form!=='slime'){
      const name=a.kind==='air1'?'slash1':a.kind==='air2'?'slash2':a.kind==='plunge'?(this.form==='florolo'?'heavy':'slash4'):'slash3';
      const m=moveFor(this.form,name);
      const progress=a.kind==='plunge'?(a.released?.5+.5*a.t/a.duration:Math.min(.48,a.t/.31)):a.t/a.duration;
      Object.assign(frame,{strike:a,name,phase:'playing',t:Math.min(1,progress)*m.duration,duration:m.duration});
    }
    frame.landing=r?.landing;frame.launch=r?.launch;
    return frame;
  }
  private formBeat(a:Strike){
    const form=a.body,p=this.player;
    if(form==='slime'||form!==this.form||this.frozen||p.stun>0)return;
    p.position=[...this.slime.position];p.yaw=Math.atan2(a.forward[0],a.forward[2]);
    const moves=(['slash1','slash2','slash3',form==='florolo'?'heavy':'slash4'] as const).map(n=>moveFor(form,n));
    const dive=a.kind==='plunge',counter=a.kind==='counter';
    const power=counter?moves[0].damage*1.35:moves.reduce((sum,m)=>sum+m.damage,0)*(dive?.46:a.kind==='air2'?.28:.24);
    const pressure=dive?moves[3].pressure*1.6:moves[counter?2:a.kind==='air1'?0:1].pressure;
    this.emit(p,'resonant',{name:a.kind,target:[...a.target.position]});
    for(const enemy of this.slime.combat.targets){
      if(!dive&&enemy!==a.target||enemy.health<=0||this.opponent&&enemy!==this.proxy)continue;
      const target=enemy===this.proxy?this.opponent:enemy;
      if(!target||flatGap(p.position,target.position)>(dive?2.85:form==='phoebe'?2.55:form==='florolo'?12:18))continue;
      if(dive&&Math.abs(target.position[1]-p.position[1])>1.15)continue;
      const verdict=this.strike(p,target,power,pressure,a.kind,form);
      if(!verdict)continue;
      if(counter){p.combo=1;p.chain=.62;}
      if(form==='florolo'&&!dive&&!counter)p.resources.florolo.notes=Math.min(3,p.resources.florolo.notes+1);
    }
  }
  private spellPose(actor:Fighter,r?:Repertoire){
    const frame=pose(actor);
    if(r){
      frame.repertoire=r;
      if(r.cast)Object.assign(frame,{name:'elemental',phase:r.cast.t<r.cast.beats[0]?'windup':'playing',t:r.cast.t,duration:r.cast.duration});
    }
    return frame;
  }
  assistant(id:FormId){
    const a=this.assistants.get(id);
    return a&&{position:a.actor.position,yaw:a.actor.yaw,pose:this.spellPose(a.actor,a.spells),
      visible:!!(a.actor.action||a.spells?.cast),tail:a.tail};
  }
  get frozen(){return !!this.performance||!!this.own?.cast&&this.learnedUltimate;}
  private learnedUltimate=false;
  remaining(a:Art){
    return a.native?this.player.resources[a.owner].cd[nativeCommand[a.native]]:this.learnedCd.get(a.id)??0;
  }
  castArt(a:Art){
    const p=this.player,borrow=a.owner!==p.form;
    if(!borrow&&a.native)return this.command(nativeCommand[a.native]);
    if(this.frozen||this.remaining(a)>0||!this.canSwitch||a.ultimate&&borrow)return false;
    p.position=[...this.slime.position];
    let actor=p;
    if(borrow){
      const last=this.assistants.get(a.owner);
      if(last?.actor.action||last?.spells?.cast)return false;
      actor=last?.actor??fighter('player',a.owner,p.position);
      const target=this.target(p),yaw=target?face(p.position,target.position):p.yaw;
      actor.position=[...p.position];actor.yaw=yaw;
      this.move(actor,.86*Math.cos(yaw),-.86*Math.sin(yaw));
      this.assistants.set(a.owner,{actor,spells:last?.spells,tail:0});
    }
    if(a.native){
      const cmd=nativeCommand[a.native];
      if(!this.begin(actor,cmd))return false;
      p.resources[a.owner].cd[cmd]=actor.resources[a.owner].cd[cmd];
      return true;
    }
    const move=a.move!;
    const old=borrow?this.assistants.get(a.owner)?.spells:this.own;
    const r=old?.key===a.owner?old:new Repertoire(a.owner,'medium',actor.position[1],this.slime.world.terrain);
    const target=this.target(actor);
    const aim=target?.position??offset(actor.position,actor.yaw,Math.min(move.range,5));
    if(!target)this.clipPracticeAim(actor.position,aim,actor.yaw);
    actor.yaw=r.begin(move,actor.position,aim);
    if(borrow)this.assistants.get(a.owner)!.spells=r;
    else{
      this.slime.resonance?.interrupt();p.action=null;p.queued=undefined;this.personal.set(a.owner,r);this.learnedUltimate=a.ultimate;
      this.syncFootwork();
    }
    this.learnedCd.set(a.id,a.cd);
    this.emit(actor,'enemyCharge',{move,element:a.owner});
    return true;
  }
  private clipPracticeAim(p:Vec,aim:Vec,yaw:number){
    const surface=this.slime.scenery?.trace([p[0],p[1]+.85,p[2]],[aim[0],aim[1]+.85,aim[2]])
      ??this.slime.scenery?.trace([p[0],p[1]+.28,p[2]],[aim[0],aim[1]+.28,aim[2]]);
    if(surface){
      const edge=offset(p,yaw,Math.max(.01,surface.distance-.18));
      aim[0]=edge[0];aim[2]=edge[2];
    }
    return surface;
  }
  private advanceSpell(actor:Fighter,r:Repertoire,dt:number){
    const target=this.target(actor);
    r.update(dt,target?.position??[0,1e6,0],(x,z)=>this.move(actor,x-actor.position[0],z-actor.position[2]),
      (move,index)=>this.emit(actor,'enemyRelease',{move,index,element:r.key},r.key),
      (power,name)=>{
        const damage=Math.round(power*(ultimateNames.has(name)?1.65:1.18));
        const landed=this.strike(actor,target,damage,Math.max(16,damage*.23),name,r.key);
        if(landed&&this.form==='slime')this.slime.skills?.addEnergy(7);
        if(landed&&actor===this.player&&r.key==='florolo'){
          const res=actor.resources.florolo;res.notes=Math.min(3,res.notes+1);
        }
        return !!landed;
      },this.slime.scenery);
    return !!(r.cast||r.clips.length||r.hazards.length);
  }
  private advanceArts(dt:number){
    for(const [id,cd] of this.learnedCd)if(cd<=dt)this.learnedCd.delete(id);else this.learnedCd.set(id,cd-dt);
    for(const [id,r] of this.personal)if(!this.advanceSpell(this.player,r,dt))this.personal.delete(id);
    for(const [id,a] of this.assistants){
      this.advanceActor(a.actor,dt);
      if(a.spells&&!this.advanceSpell(a.actor,a.spells,dt))a.spells=undefined;
      if(a.actor.action||a.spells?.cast)a.tail=0;else a.tail+=dt;
      if(!a.spells&&!a.actor.action&&!a.actor.hazards.length&&a.tail>1.3)this.assistants.delete(id);
    }
  }
  get playerUltimate():Readonly<{form:FormId;elapsed:number;duration:number}>|null{return this.performance;}
  get foe(){
    const a=this.opponent;
    if(!a)return null;
    const frame=this.heldPose??pose(a),proxy=this.proxy;
    if(!this.heldPose&&proxy?.recoil&&proxy.hitFlash>0){
      frame.recoil={direction:proxy.recoil.direction,amount:proxy.hitFlash*proxy.recoil.strength};
    }
    if(this.repertoire){
      frame.repertoire=this.repertoire;
      const cast=this.repertoire.cast;
      if(cast)Object.assign(frame,{name:'elemental',phase:cast.t<cast.beats[0]?'windup':'playing',t:cast.t,duration:cast.duration});
    }
    return {form:a.form as FormId,position:a.position,yaw:a.yaw,pose:frame};
  }
  get hp(){return this.player.hp;}
  get maxHp(){return this.player.maxHp;}
  get foeHp(){return this.opponent?.hp??0;}
  get foeStopped(){return !!this.proxy&&this.slime.magicFrozen(this.proxy);}
  get foeMaxHp(){return this.opponent?.maxHp??0;}
  get cooldowns(){return this.player.resources[this.form].cd;}
  get notes(){return this.player.resources[this.form].notes;}
  get guard(){return this.player.resources[this.form].guard;}
  get foeGuard(){return this.opponent?.resources.guardian.guard??0;}
  hazardsFor(form:FormId,side:Side='player'):FormPose['hazards']{
    if(form!=='guardian')return [];
    return (side==='player'?this.player:this.opponent)?.hazards??[];
  }
  get canSwitch(){
    const p=this.player,a=p.action,r=p.resources[p.form];
    return !this.performance&&!this.own?.cast&&!p.stun&&!r.broken&&!r.windup&&(!a||ready(a));
  }
  setForm(form:FormChoice,force=false){
    if(form===this.form)return true;
    if(this.performance||!force&&!this.canSwitch)return false;
    if(!force)playAccent('shift');
    this.slime.resonance?.interrupt();this.slimeDodge=undefined;this.player.form=form;this.player.action=null;this.player.queued=undefined;this.player.chain=0;
    this.syncFootwork();
    return true;
  }
  start(form:FormId,position:Vec,arenaCenter:Vec=position,tier:Tier='normal'){
    this.stop();
    this.center=[...arenaCenter];this.elapsed=0;this.outside=0;this.previous=[...this.slime.position];
    this.player.position=[...this.slime.position];this.player.hp=this.maxHp;
    const a=this.opponent=fighter('foe',form,position);
    this.tier=tier;a.hp=a.maxHp=tiers[tier].hp;
    this.repertoire=tier==='normal'?undefined:new Repertoire(form,tier,arenaCenter[1],this.slime.world.terrain);
    this.previousRule=this.slime.allowElement;
    this.slime.allowElement=id=>{
      if(!this.lives[id]){this.slime.toast(elements[id].name+'系已倒下，下场挑战恢复');return false;}
      return this.previousRule?.(id)??true;
    };
    a.yaw=face(position,this.player.position);
    this.targetId=Math.max(this.targetId,...this.slime.combat.targets.map(t=>t.id))+1;
    this.proxy={damageByElement:duelDamage,id:this.targetId,name:names[form],position:[...a.position],
      health:a.hp,maxHealth:a.maxHp,hitFlash:0,hits:0,respawnAt:Infinity,lastElement:0,aura:null,auraUntil:0};
    this.slime.combat.targets.push(this.proxy);
    this.oldAim=this.slime.battleAim;
    this.slime.battleAim={hard:false,duel:true,target:this.proxy,denied:text=>this.slime.toast(text)};
    this.oldMultiplier=this.slime.combat.nextHitMultiplier;
    // Normalize the much smaller native combo hits while leaving room to read an opponent's first cast.
    this.slime.combat.nextHitMultiplier=t=>this.frozen&&t===this.proxy?0:(this.oldMultiplier?.(t)??1)*(t===this.proxy?3:1);
    this.oldDefense=this.slime.combat.resolveDefense;
    this.slime.combat.resolveDefense=(target,damage,unreacted,direction,pressure=1)=>{
      if(target!==this.proxy)return this.oldDefense?.(target,damage,unreacted,direction,pressure);
      if(this.frozen||!this.opponent)return false;
      this.player.position=[...this.slime.position];
      this.player.yaw=face(this.player.position,a.position);
      const moves=combos[this.slime.element];
      const finalRatio=moves[3].damage/(.46*moves.reduce((sum,m)=>sum+m.damage,0));
      const base=pressure===1?unreacted:unreacted*finalRatio;
      return this.strike(this.player,a,damage,Math.max(7,base*.33)*pressure,'element','slime',{unreacted,direction});
    };
  }
  stop(){
    this.route.reset();
    if(this.proxy||this.wildAttacker)this.slime.tide?.reset();
    this.slime.resonance?.reset();
    this.perfectFeedback=0;
    this.slimeDodge=undefined;
    if(this.wildAttacker){
      this.slime.allowElement=this.previousRule;
      this.slime.combat.nextHitMultiplier=this.oldWildMultiplier;
      this.oldWildMultiplier=undefined;
      this.wildAttacker=undefined;
      this.petBarrier=false;
    }
    this.performance=null;this.heldPose=null;this.heldProxy=null;this.easingOverlap=false;
    this.personal.clear();this.assistants.clear();this.learnedUltimate=false;
    this.repertoire=undefined;this.grace=0;for(const id of ELEMENT_ORDER)this.lives[id]=maxLives[id];
    if(this.proxy){
      this.slime.allowElement=this.previousRule;
      const i=this.slime.combat.targets.indexOf(this.proxy);
      if(i>=0)this.slime.combat.targets.splice(i,1);
      this.slime.battleAim=this.oldAim;this.slime.combat.nextHitMultiplier=this.oldMultiplier;
      this.slime.combat.resolveDefense=this.oldDefense;
    }
    this.opponent=null;this.proxy=null;this.player.hazards.length=0;this.player.action=null;
    this.player.queued=undefined;this.player.stun=this.player.chain=0;this.player.hp=this.maxHp;
    const guard=this.player.resources.guardian;
    guard.broken=guard.windup=guard.pressure=0;guard.guard=100;guard.sinceHit=Infinity;
    this.syncFootwork();
  }
  private wildAttacker?:Fighter;
  private oldWildMultiplier?:(target:CombatTarget)=>number;
  petBarrier=false;
  get wildActive(){return !!this.wildAttacker}
  startWild(){
    this.stop();
    this.wildAttacker=fighter('foe','slime',this.slime.position);
    this.previousRule=this.slime.allowElement;
    this.slime.allowElement=id=>!!this.lives[id]&&(this.previousRule?.(id)??true);
    this.oldWildMultiplier=this.slime.combat.nextHitMultiplier;
    // Align Slime native damage with humanoid forms (~3.4x), apply World Bento boost, and reward stagger windows (1.5x).
    this.slime.combat.nextHitMultiplier=t=>{
      const base=this.oldWildMultiplier?.(t)??1;
      const food=this.slime.options?.buffBonus?.().combatBoost??1;
      const stagger=(t as CombatTarget&{exposed?:boolean}).exposed?1.5:1;
      return base*3.4*food*stagger;
    };
  }
  healPlayer(amount:number){
    if(amount<=0||this.player.hp<=0)return;
    this.player.hp=Math.min(this.maxHp,this.player.hp+amount);
    if(this.form==='slime'&&this.element>=0)this.lives[this.element]=Math.min(maxLives[this.element],this.lives[this.element]+amount);
  }
  wildHit(origin:Vec,power:number,hit?:(p:Vec)=>boolean){
    const a=this.wildAttacker;
    if(!a||this.frozen||this.grace>0)return false;
    if(hit&&!hit(this.slime.position)){
      // A vacated point can confirm an evade, never apply damage.
      const d=this.dodgeOf(this.player);
      if(d&&!d.perfect&&hit(d.origin)&&Math.abs(origin[1]-d.origin[1])<=3&&
        !this.slime.combat.blocked(origin,d.origin))this.perfect(this.player,d);
      return false;
    }
    if(this.petBarrier){
      this.petBarrier=false;
      this.slime.spawnFloatingText?.(this.player.position,'🛡 战宠护盾抵挡','#ffe28a',1.48,'break');
      return false;
    }
    a.position=[...origin];
    const cushion=this.form==='slime'?(this.slime.soft?.damageReduction?.()??0):0;
    const effectivePower=cushion>0?power*(1-cushion):power;
    const result=this.strike(a,this.player,effectivePower,18,'wild','slime');
    if(cushion>0&&result){
      this.slime.soft?.absorbOrb?.(this.slime.element,1.2);
      this.slime.spawnFloatingText?.(this.player.position,'🫧 软体缓冲','#7cf6ff',1.48,'reaction');
    }
    if(result&&result.damage>0)this.slime.spawnFloatingText?.(this.player.position,'−'+Math.ceil(result.damage),'#ff896e',1.18);
    return !!result;
  }
  private relay(){
    const index=ELEMENT_ORDER.findIndex(id=>id===this.element);
    const next=[...ELEMENT_ORDER.slice(index+1),...ELEMENT_ORDER.slice(0,index)].find(id=>this.lives[id]>0);
    if(next===undefined)return;
    this.personal.clear();this.assistants.clear();
    const fallen=elements[this.element].name;
    this.player.action=null;this.player.queued=undefined;this.player.chain=this.player.stun=0;
    this.slime.setElement(next,true);
    this.grace=1.2;
    this.slime.toast(fallen+'系倒下 · '+elements[next].name+'系接力，短暂无敌');
  }
  private syncFootwork(){
    const p=this.player,r=p.resources[p.form];
    const planted=!!this.own?.cast||!!this.performance||!!p.action||p.stun>0||r.broken>0||r.windup>0;
    if(planted&&p.form!=='slime'&&!this.slime.dodgeMotion)this.slime.dodgeMotion=this.holdFeet;
    else if((!planted||p.form==='slime')&&this.slime.dodgeMotion===this.holdFeet)this.slime.dodgeMotion=null;
  }
  command(name:FormCommand){
    if(this.frozen)return false;
    if(this.own?.cast){
      if(name!=='dodge'||this.cooldowns.dodge>0||this.player.stun)return false;
      this.own.interrupt(Infinity);
    }
    this.player.position=[...this.slime.position];
    const r=this.slime.resonance,p=this.player,resource=p.resources[p.form];
    if(r&&p.form!=='slime'&&(name==='light'||name==='heavy')&&!p.stun&&!resource.windup&&!resource.broken&&
        (!p.action||ready(p.action)||p.action.name.startsWith('slash')||p.action.name==='dodge'&&p.action.perfect)&&
        r.start(this.slime,p.form,name==='heavy')){
      p.action=null;p.queued=undefined;this.syncFootwork();return true;
    }
    const ok=this.begin(p,name,true);
    if(ok)r?.interrupt();
    return ok;
  }
  private target(actor:Fighter):Target|undefined {
    if(actor.side==='foe')return this.player;
    if(this.opponent)return this.opponent;
    const r=this.slime.resonance;
    if(actor===this.player&&r){
      const focus=chooseTarget(this.slime,actor.form==='guardian'?18:15,r.marked);
      if(focus)return focus;
    }
    let closest:CombatTarget|undefined,nearest=15;
    for(const t of this.slime.combat.targets){
      const d=flatGap(actor.position,t.position);
      if(t.health>0&&d<nearest&&Math.abs(t.position[1]-actor.position[1])<3&&!this.slime.combat.blocked(actor.position,t.position)){
        closest=t;nearest=d;
      }
    }
    return closest;
  }
  private emit(a:Fighter,type:string,extra:Partial<FormEvent>={},form=a.form){
    const [x,y,z]=a.position;
    this.host.event(a.side,form,{type,x,y,z,yaw:a.yaw,assist:a.side==='player'&&a!==this.player,...extra});
  }
  private begin(actor:Fighter,cmd:FormCommand,queue=false){
    if(actor.form==='slime'||this.performance)return false;
    const r=actor.resources[actor.form],old=actor.action;
    if(r.cd[cmd]>0||r.broken||r.windup)return false;
    if(actor===this.player&&cmd==='ultimate'&&this.wildActive){
      if(this.slime.skills.energy<50){
        this.slime.toast('需要 50 点元素能量施放终式');
        return false;
      }
      this.slime.skills.addEnergy(-50);
    }
    if(actor.stun||old&&!ready(old)&&!(cmd==='dodge'&&actor.form!=='guardian'&&old.time>=.045&&old.name!=='ultimate')){
      if(queue){
        // Keep one early tap through the current stroke, including the longer
        // fourth beat. Holding the button still invokes the independent heavy.
        const chaining=cmd==='light'&&old&&(old.name.startsWith('slash')||
          actor.form==='florolo'&&old.name==='heavy'&&actor.combo===4);
        actor.queued={name:cmd,left:chaining?Math.max(.19,old.move.cancel-old.time+.04):.19};
      }
      return false;
    }
    let name:MoveName=cmd;
    if(cmd==='light'&&(actor.side==='player'||actor.form!=='guardian')){
      // Visitors keep their original cadence. The fourth conductor beat is the
      // actual chord, so its note cost, impact and recovery match a held attack.
      const count=actor.side==='player'?4:3;
      actor.combo=actor.chain>0?actor.combo%count+1:1;
      name=actor.form==='florolo'&&actor.combo===4?'heavy':('slash'+actor.combo) as MoveName;
    } else if(cmd!=='dodge')actor.combo=0;
    const m=moveFor(actor.form,name),p=actor.position,target=this.target(actor);
    let yaw=actor.yaw;
    if(cmd==='dodge'){
      const velocity=actor.side==='player'?this.slime.velocity:null;
      yaw=velocity&&Math.hypot(velocity[0],velocity[2])>.25?Math.atan2(velocity[0],velocity[2]):yaw+Math.PI;
    } else if(target)yaw=face(p,target.position);
    const range=target?flatGap(p,target.position):4;
    const aim=offset(p,yaw,Math.min(m.reach,range));aim[1]=target?.position[1]??p[1];
    const a:Action={form:actor.form,name,move:m,time:0,beat:0,origin:[...p],aim,yaw,
      distance:cmd==='dodge'||!target?m.slide:Math.min(m.slide,Math.max(0,range-1.22)),traveled:0,perfect:false};
    if(actor===this.player&&this.slime.resonance&&(cmd==='light'||cmd==='heavy')){
      const r=this.slime.resonance;
      const t=chooseTarget(this.slime,actor.form==='phoebe'?5.25:m.reach,r.marked);
      if(t){
        r.mark(t);a.yaw=yaw=face(p,t.position);a.aim=[...t.position];
        if(actor.form==='phoebe'){a.follow=t;a.distance=Math.max(0,flatGap(p,t.position)-1.22);}
      }
    }
    // An untargeted phrase or falling seal should land at the obstruction,
    // even when the default practice point lies several metres behind it.
    if(actor.side==='player'&&!target&&(actor.form==='florolo'&&cmd!=='dodge'||
        cmd==='ultimate'||actor.form==='guardian'&&cmd==='skill')){
      a.surface=this.clipPracticeAim(p,aim,yaw);
    }
    if(cmd!=='dodge')actor.yaw=yaw;
    if(actor.form==='phoebe'&&name==='skill'&&range<=6.65){
      a.path=[[...p],...swordMarks.map(([,side,back]):Vec=>[
        aim[0]+Math.cos(yaw)*side-Math.sin(yaw)*back,aim[1],aim[2]-Math.sin(yaw)*side-Math.cos(yaw)*back])];
    }
    if(actor.form==='phoebe'&&name==='technique')a.aim=offset(p,yaw,Math.min(m.reach,range+1.25));
    if(actor.form==='phoebe'&&name==='ultimate'){
      const rad=face(aim,p)-Math.atan2(5,2.75);
      a.cast={originX:aim[0],originZ:aim[2],cos:Math.cos(rad),sin:Math.sin(rad),entryRadius:flatGap(aim,p)/Math.hypot(5,2.75)};
    }
    actor.action=a;actor.queued=undefined;r.cd[cmd]=m.cd??0;
    if(actor===this.player&&cmd==='dodge')playCue('dodge');
    if(actor===this.player&&cmd==='ultimate'){
      const dur=this.wildActive?Math.min(playerUltimateDurations[actor.form],2.2):playerUltimateDurations[actor.form];
      this.performance={form:actor.form,elapsed:0,duration:dur};
      if(this.opponent)this.heldPose=pose(this.opponent);
      if(this.proxy){this.heldProxy={...this.proxy,position:[...this.proxy.position]};this.heldAt=this.slime.elapsed;}
    }
    if(actor===this.player)this.syncFootwork();
    this.emit(actor,actor.form==='guardian'?(cmd==='dodge'?'bellDash':'bellCharge'):'move',
      {name,target:[...a.aim],notes:r.notes,cutCast:a.cast,toX:a.aim[0],toZ:a.aim[2]});
    return true;
  }
  private move(actor:Fighter,dx:number,dz:number){
    const p=actor.position,d=Math.hypot(dx,dz);
    if(d<.0001)return;
    const steps=Math.ceil(d/.28);
    for(let i=0;i<steps;i++){
      const at=actor.position,next=this.slime.world.moveCapsule(at,[dx/steps,0,dz/steps],.27,1.55).position;
      const floor=this.slime.world.support(next[0],next[2],at[1]+.24,true);
      const fluid=this.slime.world.fluid(next[0],next[2]);
      if(floor===null||floor-at[1]>.50||at[1]-floor>1.1&&(actor.side==='foe'||this.slime.grounded)||fluid!==null&&fluid-floor>.38)break;
      next[1]=actor.side==='player'&&!this.slime.grounded?Math.max(at[1],floor):floor;
      if(actor.side==='foe'&&flatGap(next,this.center)>DUEL_RADIUS-.35)break;
      actor.position=next;
    }
    if(actor===this.player)this.slime.position=[...actor.position];
  }
  perfectFeedback=0;
  private slimeDodge?:{origin:Vec;perfect:boolean;time:number};
  startSlimeDodge(){
    if(this.form!=='slime'||this.frozen||(!this.active&&!this.wildAttacker))return false;
    this.slimeDodge={origin:[...this.slime.position],perfect:false,time:0};
    return true;
  }
  private dodgeOf(a:Fighter){
    if(this.frozen&&a===this.opponent)return;
    if(a.form==='slime')return a===this.player?this.slimeDodge:undefined;
    const d=a.action;
    if(d?.name==='dodge'&&(a===this.player||(d.time>=.018&&d.time<=.245)))return d;
  }
  private perfect(a:Fighter,d:{origin:Vec;perfect:boolean}){
    if(d.perfect)return;
    d.perfect=true;
    if(a===this.player){this.perfectFeedback=.92;this.slime.resonance?.ready();}
    const r=a.resources[a.form];r.cd.skill=Math.max(0,r.cd.skill-.65);
    if(a.form==='florolo')r.notes=Math.min(3,r.notes+1);
    const [x,y,z]=d.origin;
    this.emit(a,'perfect',{x,y,z,guardian:a.form==='guardian'});
  }
  private touches(target:Target|undefined,test:(p:Vec)=>boolean){
    if(!target)return false;
    if(test(target.position))return true;
    const d=isActor(target)&&this.dodgeOf(target);
    return !!d&&test(d.origin);
  }
  private breakGuard(target:Fighter){
    const r=target.resources.guardian;
    if(target===this.opponent)this.repertoire?.interrupt(Infinity);
    else if(target===this.player&&!this.frozen)this.own?.interrupt(Infinity);
    r.guard=0;r.broken=2.45;r.windup=0;r.pressure=0;
    // The renderer holds a separate pose during a player Q. Cancel the live
    // action now so a frozen dodge cannot spend its remaining travel on thaw.
    target.action=null;target.queued=undefined;target.speed=0;target.chain=0;
  }
  private strike(actor:Fighter,target:Target|undefined,damage:number,pressure:number,name:string,form=actor.form,native?:{unreacted:number;direction:Vec}):HitVerdict|false{
    if(target===this.player&&this.grace>0)return false;
    if(actor.hp<=0||!target||(isActor(target)?target.hp:target.health)<=0||Math.abs(target.position[1]-actor.position[1])>3||
       !native&&this.slime.combat.blocked(actor.position,target.position))return false;
    if(actor.side==='player'&&form!=='slime')damage=Math.round(damage*this.multiplier(form));
    let kind:HitVerdict['kind']='hit';
    const direction=native?.direction;
    const incoming=direction&&(direction[0]||direction[2])?Math.atan2(-direction[0],-direction[2]):face(target.position,actor.position);
    if(isActor(target)){
      const dodge=this.dodgeOf(target);
      if(dodge){this.perfect(target,dodge);return false}
      if(target===this.player&&target.form==='slime'&&this.slime.isDashing)return false;
      const r=target.resources[target.form],a=target.action;
      const held=this.frozen&&target===this.opponent;
      const guarding=target.form==='guardian'&&!r.broken&&!(a&&a.time>=a.move.impact)&&Math.abs(angleGap(target.yaw,incoming))<1.62;
      if(guarding){
        r.guard=Math.max(0,r.guard-pressure);r.sinceHit=0;
        if(r.guard===0){
          kind='break';this.breakGuard(target);
        } else {
          kind='block';damage=Math.round((native?.unreacted??damage)*.15);
          if(++r.pressure>=3&&!r.windup){r.pressure=0;r.windup=.74;this.emit(target,'warning');}
        }
      }
      const armored=a?.name==='ultimate'&&(a.form==='phoebe'||a.form==='florolo'&&a.time>=.22&&a.time<3.12);
      const casting=target===this.opponent&&this.repertoire?.cast;
      const interrupted=casting&&!guarding&&this.repertoire!.interrupt(pressure);
      if(!held&&!guarding&&!armored&&(!casting||interrupted)){
        if(target===this.player&&!this.frozen)this.own?.interrupt(pressure);
        target.stun=Math.max(target.stun,.15);target.action=null;target.queued=undefined;target.chain=0;
      }
      damage=Math.min(target.hp,damage);
      target.hp-=damage;
      if(target===this.player){
        playAccent(kind==='block'?'guard':kind==='break'?'shatter':'hurt');
        if(!guarding)this.slime.resonance?.hurtFrom(bearing(actor.position,target.position));
        this.slime.setMood('Surprised',.26,78);
        if(!target.hp)this.relay();
      }
    }else{
      const heavy=name==='slash4'||name==='heavy'||name==='ultimate';
      target.onPressure?.(name==='plunge'?40:name==='counter'?30:heavy?25:0,bearing(actor.position,target.position),name==='plunge'||name==='slash3');
      target.health=Math.max(0,target.health-damage);target.hits++;target.hitFlash=1;target.respawnAt=this.slime.elapsed+3;
    }
    const [x,y,z]=target.position;
    const feedback={name,damage,x,y,z,yaw:incoming+Math.PI,native:!!native};
    if(actor===this.player&&form!=='slime'&&this.slime.combatImpact){
      const special=this.slime.resonance?.action;
      const heavy=name==='heavy'||name==='slash4'||name==='ultimate'||name==='plunge'||name==='counter';
      const id=isActor(target)?this.proxy?.id:target.id;
      const step=heavy?3:name==='slash3'?2:name==='slash2'?1:0;
      // Negative batches are reserved for the human rig, separate from delayed slime projectiles.
      const source={kind:'basic' as const,step,batch:this.contactBatch--,technique:special?.kind===name?special.kind:undefined};
      this.slime.combatImpact.hit(kind==='hit'?(heavy?'heavy':'contact'):kind,this.element,[x,y+.85,z],source,id,undefined,bearing(actor.position,target.position));
    }
    if(form==='slime'&&isActor(target))this.emit(target,kind,feedback);
    else this.emit(actor,kind,feedback,form);
    if(form!=='slime'){
      const tint=kind==='block'?'#eac679':actor.side==='foe'?'#ff997e':'#b4f6ff';
      this.slime.spawnFloatingText(target.position,String(Math.ceil(damage)),tint,1.65);
    }
    return {kind,damage};
  }
  private guardianRelease(actor:Fighter,a:Action){
    const spec=spells[a.name],origin=actor.position;
    const make=(kind:Hazard['kind'],pos:Vec,yaw:number,t:number,delay=0)=>{
      actor.hazards.push({kind,name:a.name,t,x:pos[0],y:pos[1],z:pos[2],yaw,delay,spec,spent:false});
    };
    if(a.name==='technique'){
      for(const delay of [0,.44])make('pulse',origin,a.yaw,-delay);
    }else if(spec.speed){
      for(const angle of a.name==='heavy'?[-.29,0,.29]:[0]){
        const yaw=a.yaw+angle,start=offset(origin,yaw,.43);
        const wall=this.slime.world.cast([origin[0],origin[1]+.9,origin[2]],[start[0],start[1]+.9,start[2]],.055);
        if(wall){
          if(actor.side==='player')this.slime.scenery?.contact(wall.point,[Math.sin(yaw),0,Math.cos(yaw)],0,true);
        }else make('bolt',start,yaw,0);
      }
    }else{
      const marks=a.name==='ultimate'?[[-1.7,.64],[1.7,.96],[0,1.36]]:[[0,.74]];
      for(const [side,delay] of marks){
        const point=offset(a.aim,a.yaw+Math.PI*.5,side);
        point[1]=this.slime.world.support(point[0],point[2],a.aim[1]+1,true)??a.aim[1];
        make('seal',point,a.yaw,0,delay);
      }
    }
    this.emit(actor,'bellRelease',{name:a.name});
  }
  private advanceHazards(actor:Fighter,dt:number){
    for(let i=actor.hazards.length-1;i>=0;i--){
      const h=actor.hazards[i],at:Vec=[h.x,h.y,h.z],target=this.target(actor);
      const candidates:Vec[]=target?[target.position]:[];
      const dodge=target&&isActor(target)&&this.dodgeOf(target);
      if(dodge)candidates.push(dodge.origin);
      h.t+=dt;
      let expired=false,hit=false;
      if(h.kind==='bolt'){
        const next=offset(at,h.yaw,h.spec.speed!*dt);
        const wall=this.slime.world.cast([at[0],at[1]+.9,at[2]],[next[0],next[1]+.9,next[2]],.055);
        expired=!!wall;
        if(wall&&actor.side==='player')this.slime.scenery?.contact(wall.point,[Math.sin(h.yaw),0,Math.cos(h.yaw)],0,h.name==='heavy'||h.name==='slash4');
        hit=!expired&&candidates.some(p=>crossing(p,at,next,.55));
        h.x=next[0];h.z=next[2];expired=expired||hit||h.t>2.65;
      }else if(h.kind==='pulse'){
        const radius=h.t*h.spec.speed!;
        if(h.t>=0&&actor.side==='player')this.slime.scenery?.wave(h,at,6.8,radius,false,0);
        hit=h.t>=0&&!h.spent&&candidates.some(p=>Math.abs(flatGap(p,at)-radius)<.43&&Math.abs(p[1]-at[1])<1.4);
        if(hit)h.spent=true;
        expired=radius>=6.8;
      }else if(h.t>=h.delay){
        if(actor.side==='player')this.slime.scenery?.area(at,h.spec.radius!,0,true);
        this.emit(actor,'bellLand',{name:h.name,x:h.x,y:h.y,z:h.z,radius:h.spec.radius},'guardian');
        hit=candidates.some(p=>inside(p,at,h.spec.radius!));expired=true;
      }
      if(hit){
        const landed=this.strike(actor,target,h.spec.damage,h.spec.damage*.22,h.name,'guardian');
        if(landed&&target)this.emit(actor,'bellHit',{x:target.position[0],y:target.position[1],z:target.position[2],name:h.name,damage:h.spec.damage},'guardian');
      }
      if(expired)actor.hazards.splice(i,1);
    }
  }
  private swordAction(actor:Fighter,a:Action,target:Target|undefined){
    const m=a.move;
    const scenery=actor.side==='player'?this.slime.scenery:undefined;
    if(a.cast){
      const t=shotTime(a.time),c=a.cast,local=stagedPath(t,c);
      this.move(actor,c.originX+local.x*c.cos+local.z*c.sin-actor.position[0],c.originZ+local.z*c.cos-local.x*c.sin-actor.position[2]);
      while(a.beat<shotCues.length&&shotCues[a.beat][0]<=t){
        const sound=shotCues[a.beat++][1],vulnerable=target&&inside(target.position,a.aim,3.8);
        if(sound==='cut'||sound==='break')scenery?.area(a.aim,3.8,5,true);
        if(vulnerable&&(sound==='cut'||sound==='break')){
          if(sound==='break'&&isActor(target)&&target.form==='guardian'){
            this.breakGuard(target);
            this.emit(actor,'break',{name:a.name,x:target.position[0],z:target.position[2]});
          }
          this.strike(actor,target,sound==='cut'?45:140,sound==='cut'?10:100,a.name);
        }
        this.emit(actor,'ultimateCue',{name:a.name,sound,index:Math.max(0,Math.min(4,a.beat-3))});
      }
      return;
    }
    if(a.path){
      const times=[0,...swordMarks.map(mark=>mark[0])];
      const step=a.beat+1;if(step>=times.length)return;
      const prev=a.path[a.beat],next=a.path[step],u=bound((a.time-times[step-1])/(times[step]-times[step-1])),smooth=u*u*(3-2*u);
      this.move(actor,prev[0]+(next[0]-prev[0])*smooth-actor.position[0],prev[2]+(next[2]-prev[2])*smooth-actor.position[2]);
      if(target)actor.yaw=face(actor.position,target.position);
      if(a.time>=times[step]){
        a.beat++;
        this.emit(actor,'cut',{name:a.name,fromX:prev[0],fromZ:prev[2],index:step});
        scenery?.area(actor.position,m.reach,5,true);
        const fraction=[.19,.21,.23,.37][step-1];
        if(this.touches(target,p=>inside(actor.position,p,m.reach)))this.strike(actor,target,Math.round(m.damage*fraction),m.pressure*fraction,a.name);
      }
      return;
    }
    if(a.name==='technique'){
      const u=bound((a.time-.13)/.22);
      this.move(actor,a.origin[0]+(a.aim[0]-a.origin[0])*u-actor.position[0],a.origin[2]+(a.aim[2]-a.origin[2])*u-actor.position[2]);
      while(a.beat<2&&a.time>=m.beats![a.beat]){
        const returning=!!a.beat++,from=returning?a.aim:a.origin,to=returning?a.origin:a.aim;
        this.emit(actor,'returnCut',{name:a.name,fromX:from[0],fromZ:from[2],x:to[0],z:to[2],returning});
        scenery?.lane(a.origin,a.yaw,flatGap(a.origin,a.aim),2.04,5,true,.92);
        if(this.touches(target,p=>crossing(p,a.origin,a.aim,1.02)))this.strike(actor,target,m.damage,m.pressure,a.name);
      }
      return;
    }
    if(!a.beat&&a.time>=m.impact){
      a.beat++;
      scenery?.fan(actor.position,a.yaw,m.reach,1.05,5,a.name==='heavy'||a.name==='slash4'||a.name==='skill',.93);
      if(this.touches(target,p=>inside(actor.position,p,m.reach)&&Math.abs(angleGap(a.yaw,face(actor.position,p)))<=1.05))
        this.strike(actor,target,m.damage,m.pressure,a.name);
    }
  }
  private flowers(actor:Fighter,a:Action,target:Target|undefined){
    const r=actor.resources.florolo,m=a.move,beats=m.beats??[m.impact];
    while(a.beat<beats.length&&a.time>=beats[a.beat]){
      const index=a.beat++,finale=a.name==='ultimate'&&index===beats.length-1,voices=a.name==='heavy'?r.notes:0;
      this.emit(actor,'scoreBeat',{name:a.name,index,finale,voices,x:a.aim[0],y:a.aim[1],z:a.aim[2]});
      const radius=a.name==='heavy'?1.05+.29*voices:m.radius??.77;
      if(actor.side==='player'){
        const strong=a.name==='heavy'||finale||!!m.beats;
        if(a.surface)this.slime.scenery?.contact(a.surface.point,a.surface.direction,2,strong);
        else this.slime.scenery?.area(a.aim,radius,2,strong);
      }
      if(!this.touches(target,p=>inside(p,a.aim,radius)))continue;
      if(!this.strike(actor,target,m.damage+33*voices+(finale?154:0),m.pressure+10*voices+(finale?48:0),a.name))continue;
      if(a.name==='heavy')r.notes=0;
      else if(a.name==='skill'||a.name.startsWith('slash'))r.notes=Math.min(3,r.notes+1);
      else if(a.name==='technique'&&index===1){
        const recipient=actor.side==='player'?this.player:actor;
        const healed=Math.min(72,recipient.maxHp-recipient.hp);recipient.hp+=healed;
        this.emit(actor,'flowerReturn',{healed,x:a.aim[0],y:a.aim[1],z:a.aim[2],toX:actor.position[0],toZ:actor.position[2]});
      }
    }
  }
  private advanceActor(actor:Fighter,dt:number){
    actor.stun=Math.max(0,actor.stun-dt);actor.chain=Math.max(0,actor.chain-dt);
    for(const r of Object.values(actor.resources)){
      for(const cmd of Object.keys(r.cd) as FormCommand[])r.cd[cmd]=Math.max(0,r.cd[cmd]-dt);
    }
    const r=actor.resources.guardian;r.sinceHit+=dt;
    if(r.broken>0){r.broken=Math.max(0,r.broken-dt);if(!r.broken)r.guard=100;}
    else if(r.windup>0){
      r.windup=Math.max(0,r.windup-dt);
      if(!r.windup&&actor.form==='guardian'){
        this.emit(actor,'wave');const target=this.target(actor);
        if(target&&inside(target.position,actor.position,3.35))this.strike(actor,target,165,28,'counter');
      }
    }else if(r.sinceHit>2.2){r.pressure=0;r.guard=Math.min(100,r.guard+dt*11);}
    this.advanceHazards(actor,dt);
    const a=actor.action;
    if(a){
      a.time=Math.min(a.move.duration,a.time+dt);
      if(a.name.startsWith('slash'))actor.chain=.52;
      if(a.distance&&!a.path&&!a.cast&&a.name!=='technique'){
        if(a.follow&&a.time<=a.move.impact){
          const dir=bearing(actor.position,a.follow.position);
          if(!a.follow.health||retreat(this.slime.resonance?.input,dir)||this.slime.combat.blocked(actor.position,a.follow.position)){
            a.follow=undefined;a.distance=a.traveled;
          }else{
            actor.yaw=a.yaw=face(actor.position,a.follow.position);
            a.distance=Math.min(4.1,a.traveled+Math.max(0,flatGap(actor.position,a.follow.position)-1.22));
          }
        }
        const u=bound(a.time/(a.name==='dodge'?a.move.duration:a.move.impact+.025));
        const travel=a.distance*(1-(1-u)**2),step=travel-a.traveled;a.traveled=travel;
        this.move(actor,Math.sin(a.yaw)*step,Math.cos(a.yaw)*step);
      }
      if(a.name!=='dodge'){
        const target=this.target(actor);
        if(a.form==='guardian'){
          if(!a.beat&&a.time>=a.move.impact){a.beat++;this.guardianRelease(actor,a);}
        }else if(a.form==='florolo')this.flowers(actor,a,target);
        else this.swordAction(actor,a,target);
      }
      if(a.time+1e-9>=a.move.duration){
        if(a.cast)actor.resources.phoebe.cd.ultimate=10;
        actor.action=null;
      }
    }
    if(actor.queued){
      actor.queued.left-=dt;
      if(actor.queued.left<0)actor.queued=undefined;
      else this.begin(actor,actor.queued.name);
    }
  }
  private advancedAI(actor:Fighter,r:Repertoire,dt:number){
    const p=this.player.position,at=actor.position;
    r.update(dt,p,(x,z)=>this.move(actor,x-actor.position[0],z-actor.position[2]),
      (move,index)=>this.emit(actor,'enemyRelease',{move,index,element:actor.form}),
      (damage,name)=>!!this.strike(actor,this.player,damage,22,name));
    const guard=actor.resources.guardian;
    if(r.cast||actor.action||actor.stun||guard.broken||guard.windup)return;
    const yaw=face(at,p),d=flatGap(at,p);
    actor.yaw+=angleGap(actor.yaw,yaw)*(1-Math.exp(-12*dt));
    const next=r.next(d);
    if(!r.wait&&r.weave){
      // Alternate a quick approach with the slower, telegraphed elemental attacks.
      const cmd=actor.form==='phoebe'?(actor.resources.phoebe.cd.technique?(d<2.4?'heavy':'skill'):'technique'):actor.form==='guardian'?'skill':'technique';
      if(d<(actor.form==='phoebe'?5.5:7)&&this.begin(actor,cmd)){
        r.weave=false;r.wait=actor.action!.move.duration+r.tuning.wait*.48;return;
      }
    }
    if(!r.wait&&next){
      actor.yaw=r.begin(next,at,p);
      this.emit(actor,'enemyCharge',{move:next,element:actor.form});return;
    }
    const preferred=!next?1.6:actor.form==='phoebe'?2.4:4.3;
    const radial=Math.max(-.85,Math.min(1,(d-preferred)*.95)),side=r.side*(d>preferred+1?.25:.76);
    const speed=r.tuning.speed*dt,edge=flatGap(at,this.center)>9?.15:0;
    this.steer(actor,(Math.sin(yaw)*radial+Math.cos(yaw)*side-(at[0]-this.center[0])*edge)*speed,
      (Math.cos(yaw)*radial-Math.sin(yaw)*side-(at[2]-this.center[2])*edge)*speed,dt);
  }
  private steer(actor:Fighter,dx:number,dz:number,dt:number){
    actor.position=this.route.steer(this.slime.world,actor.position,this.player.position,dx,dz,dt,
      {center:this.center,radius:DUEL_RADIUS-.35});
  }
  private ai(actor:Fighter,dt:number){
    if(this.foeStopped)return;
    if(this.proxy&&this.slime.combatImpact?.holding(this.proxy.id)){
      this.advanceHazards(actor,dt);
      return;
    }
    const p=this.player.position,yaw=face(actor.position,p),d=flatGap(actor.position,p);
    const old:Vec=[...actor.position];
    if(actor.action||actor.stun||this.repertoire?.cast)this.route.reset();
    this.advanceActor(actor,dt);
    actor.think-=dt;
    if(this.repertoire)this.advancedAI(actor,this.repertoire,dt);
    else if(!actor.action&&!actor.stun&&!actor.resources.guardian.broken&&!actor.resources.guardian.windup){
      actor.yaw+=angleGap(actor.yaw,yaw)*(1-Math.exp(-8*dt));
      const r=actor.resources[actor.form];
      if(actor.think<=0){
        const dir=actor.pattern++,danger=this.player.hazards.some(h=>flatGap(actor.position,[h.x,h.y,h.z])<(h.spec.radius??1.5)&&
          (h.kind==='bolt'||h.kind==='pulse'||h.delay-h.t<.28));
        if(danger&&!r.cd.dodge)this.begin(actor,'dodge');
        else if(actor.form==='guardian'&&d<13){
          const seq:FormCommand[]=['light','skill','heavy','technique','ultimate','heavy'];
          if(d<2.5&&!r.cd.dodge)this.begin(actor,'dodge');
          else if(!this.begin(actor,seq[dir%seq.length]))this.begin(actor,'light');
        }else if(actor.form==='florolo'&&d<7.4){
          const choice:FormCommand=actor.hp<760&&!r.cd.technique?'technique':r.notes===3?'heavy':
            dir%6===4&&!r.cd.ultimate?'ultimate':!r.cd.skill?'skill':'light';
          this.begin(actor,choice);
        }else if(actor.form==='phoebe'){
          if(this.elapsed>8&&dir%9===6&&d<5&&!r.cd.ultimate)this.begin(actor,'ultimate');
          else if(d>2.8&&d<6.4&&!r.cd.skill)this.begin(actor,'skill');
          else if(d<4.6&&d>1.5&&!r.cd.technique)this.begin(actor,'technique');
          else if(d<2.5)this.begin(actor,dir%3===0?'heavy':'light');
        }
        actor.think=actor.form==='guardian'?.8:actor.form==='florolo'?.40:.36;
      }
      if(!actor.action){
        const radial=actor.form==='phoebe'?Math.min(4.9,Math.max(0,(d-1.15)*2.6)):
          d<(actor.form==='guardian'?4.4:3.2)?-2.65:d>6.3?2.7:0;
        const side=actor.form==='phoebe'?0:(Math.floor(actor.pattern/2)%2?1:-1)*1.25;
        this.steer(actor,(Math.sin(yaw)*radial+Math.cos(yaw)*side)*dt,(Math.cos(yaw)*radial-Math.sin(yaw)*side)*dt,dt);
      }
    }
    const gap=flatGap(actor.position,p);
    if(gap<.76&&!actor.action?.cast){
      const away=gap>.001?face(p,actor.position):yaw+Math.PI;
      const separation=this.easingOverlap?Math.min(.76-gap,3.6*dt):.76-gap;
      const dx=Math.sin(away)*separation,dz=Math.cos(away)*separation;
      if(actor.resources.guardian.broken){
        // When the defender is planted, the approaching body yields against the terrain.
        if(Math.abs(actor.position[1]-p[1])<1.55)this.move(this.player,-dx,-dz);
      }else this.move(actor,dx,dz);
    }else this.easingOverlap=false;
    this.gait(actor,old,dt);
  }
  private gait(a:Fighter,old:Vec,dt:number){
    const dx=a.position[0]-old[0],dz=a.position[2]-old[2],d=Math.hypot(dx,dz);
    a.speed=Math.min(10,d/Math.max(.001,dt));a.step+=d/1.2;
    if(d>.0001){
      a.forward=(dx*Math.sin(a.yaw)+dz*Math.cos(a.yaw))/d;
      a.strafe=(dx*Math.cos(a.yaw)-dz*Math.sin(a.yaw))/d;
    }
  }
  update(dt:number){
    if(dt<=0||!Number.isFinite(dt))return;
    // The host supplies simulation time, including radial-wheel and help pauses.
    dt=Math.min(dt,.2);
    this.perfectFeedback=Math.max(0,this.perfectFeedback-dt);
    const player=this.player,foe=this.opponent,proxy=this.proxy;
    if(this.frozen)this.slime.position=[...player.position];
    else player.position=[...this.slime.position];
    if(!this.performance&&!this.own?.cast&&!player.action){
      const moving=Math.hypot(this.slime.velocity[0],this.slime.velocity[2])>.16;
      const stroke=this.slime.resonance?.action;
      if(stroke)player.yaw=Math.atan2(stroke.forward[0],stroke.forward[2]);
      else if(foe)player.yaw=face(player.position,foe.position);
      else if(moving||player.form==='slime')player.yaw=Math.atan2(this.slime.forward[0],this.slime.forward[2]);
    }
    if(foe&&proxy){
      this.elapsed+=dt;
      if(this.heldProxy){
        const held=this.heldProxy;
        Object.assign(proxy,held,{position:[...foe.position],health:foe.hp});
        // Native aura expiry is an absolute slime-clock timestamp. Preserve its remaining life.
        if(held.aura!==null&&held.auraUntil>this.heldAt)proxy.auraUntil+=this.slime.elapsed-this.heldAt;
      }
      else{
        foe.position=[...proxy.position];
      }
    }
    const slices=Math.ceil(dt/(1/60)),step=dt/slices;
    let outsideStep=0,finishedUltimate=false;
    for(let i=0;i<slices;i++){
      const frozen=this.frozen;
      this.advanceArts(step);
      const performance=this.performance;
      if(performance){
        const castStep=Math.min(step,performance.duration-performance.elapsed);
        this.advanceActor(player,castStep);
        performance.elapsed+=castStep;
        if(performance.elapsed+1e-9>=performance.duration){
          this.performance=null;this.heldPose=null;this.heldProxy=null;finishedUltimate=true;
          this.easingOverlap=!!foe&&flatGap(foe.position,player.position)<.76;
          // The host also holds the opponent's render pose for this entire frame.
          break;
        }
        continue;
      }
      if(this.slimeDodge&&(this.slimeDodge.time+=step)>.26+1e-8)this.slimeDodge=undefined;
      if(player.hp>0)this.advanceActor(player,step);
      if(frozen||this.performance)continue; // A buffered Q can start inside this substep.
      this.grace=Math.max(0,this.grace-step);
      outsideStep+=step;
      if(foe?.action?.cast&&(foe.hp<=0||player.hp<=0))this.advanceActor(foe,step);
      else if(foe&&foe.hp>0&&player.hp>0)this.ai(foe,step);
    }
    this.gait(player,this.previous,dt);this.previous=[...player.position];
    this.syncFootwork();
    if(!foe||!proxy)return;
    proxy.position=[...foe.position];proxy.health=foe.hp;
    if(outsideStep)this.outside=flatGap(this.center,player.position)>DUEL_RADIUS?this.outside+outsideStep:0;
    const finishing=this.frozen||(!finishedUltimate&&foe.action?.cast);
    if((!finishing&&(!foe.hp||!player.hp))||(!this.performance&&this.outside>=2.5)){
      const won=foe.hp===0&&player.hp>0;const seconds=this.elapsed;this.stop();this.host.finish(won,seconds);
    }
  }
}
