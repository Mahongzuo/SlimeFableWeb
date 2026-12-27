import {combos,DEFAULT_ELEMENT} from './elements';
import {resolveElementReaction, type ReactionResult, type SkillDef, type SkillSlot} from './skills';
import {Pose,Vec,clamp,idlePose,smooth} from './types';
type DamageKind='primary'|SkillSlot|'clone';
export interface CombatTarget {
 /** Horizontal size for effects on larger field creatures. Does not change hit tests. */
 visualRadius?:number;
 onPressure?:(amount:number,direction:Vec,launch:boolean)=>void;
 /** Controlled knockback / pull impulse applied by heavy skills & reactions. */
 onImpulse?:(direction:Vec,strength:number)=>void;
 /** Optional encounter tuning. Use the element that launched the hit, even after switching. */
 damageByElement?:readonly Record<Exclude<DamageKind,'clone'>,number>[];
 id:number;name?:string;position:Vec;health:number;maxHealth:number;hitFlash:number;hits:number;respawnAt:number;lastElement:number;aura:number|null;auraUntil:number;recoil?:{direction:Vec;strength:number}}
export interface SwingStartEvent {element:number;comboIndex:number;forward:Vec;duration:number;name:string;isFinisher:boolean}
export interface SwingAreaEvent {element:number;comboIndex:number;origin:Vec;forward:Vec;range:number;radius:number;shape:string;exec:string;isFinisher:boolean;contact?:boolean}
export interface HitVerdict {kind:'hit'|'block'|'break';damage:number}
export interface ResolvedContact extends HitVerdict {direction:Vec}
export type TargetHitCallback=(t:CombatTarget,damage:number,element:number,reaction:ReactionResult|null,result:ResolvedContact)=>void;
export function isSelfSkill(def: SkillDef) {
 return def.range===0||def.archetype==='sweep'||def.archetype==='dome'||def.archetype==='vortex';
}
export function skillAimStatus(origin:Vec, target:Vec, def:SkillDef, blocked:(a:Vec,b:Vec)=>boolean) {
 if(blocked(origin,target))return 'blocked';
 const reach=isSelfSkill(def)?def.radius:def.range;
 return Math.hypot(target[0]-origin[0],target[1]-origin[1],target[2]-origin[2])<=reach?'ready':'far';
}
/** Limit the inward component of a combo step at the contact circle; sideways movement stays free. */
export function stopAtMeleeTarget(move:Vec, origin:Vec, target:Vec) {
 if(Math.abs(target[1]-origin[1])>=1)return;
 const x=target[0]-origin[0],z=target[2]-origin[2],distance=Math.hypot(x,z);
 if(distance<.001)return;
 const nx=x/distance,nz=z/distance;
 const over=move[0]*nx+move[2]*nz-Math.max(0,distance-.72);
 if(over>0){move[0]-=nx*over;move[2]-=nz*over;}
}
export class Combat {
 index=-1;age=0;active=false;private queued?:{element:number;forward:Vec};idle=0;element=DEFAULT_ELEMENT;direction:Vec=[0,0,-1];hitTargets=new Set<number>();areaDispatched=false;totalHits=0;lastName='';
 private dots:{target:CombatTarget;element:number;damage:number;ticksLeft:number;timer:number;interval:number;chainRadius:number;onHit:TargetHitCallback}[]=[];
 targets:CombatTarget[];
 ownsCounter=false;
 nextHitMultiplier?:(target:CombatTarget)=>number;
 attackOrigin?:()=>Vec;
 swingHold=0;
 resolveDefense?:(target:CombatTarget,damage:number,unreacted:number,direction:Vec,pressure?:number)=>HitVerdict|false|undefined;
 nextSwingDirection?:(element:number)=>Vec|undefined;
 onSwingStart?:(ev:SwingStartEvent)=>void;
 onSwingArea?:(ev:SwingAreaEvent,damage:number)=>void;
 isRangedPrimary?:(element:number)=>boolean;
 constructor(positions:Vec[]=[],private respawn=true){this.targets=positions.map((position,id)=>({id,position:[...position],health:120,maxHealth:120,hitFlash:0,hits:0,respawnAt:0,lastElement:0,aura:null,auraUntil:0}));}

 reset(){this.active=false;this.clearQueuedAttack();this.dots.length=0;this.index=-1;this.age=0;this.idle=0;this.areaDispatched=false;for(const t of this.targets){t.health=t.maxHealth;t.hitFlash=0;t.respawnAt=0;t.hits=0;t.aura=null;t.auraUntil=0}this.totalHits=0}
 /** Updates element on an already-queued swing so fast mid-combo switching feels seamless. */
 retargetQueuedElement(element:number){if(this.queued)this.queued.element=element;}
 /** Applies damage + elemental aura + 11 UE elemental reactions (with real AOE/Swirl/DoT/BreakPoise/Knockback). */
 applyHitToTarget(t:CombatTarget,baseDamage:number,element:number,time:number,onHit:TargetHitCallback,from?:Vec,kind:DamageKind='primary',technique?:import('./resonance').Technique,isReactionSplash=false){
  if(t.health<=0)return false;
  if(kind!=='clone')baseDamage*=t.damageByElement?.[element]?.[kind]??1;
  const curAura=t.aura!==null&&time<=t.auraUntil?t.aura:null;
  let reaction=isReactionSplash?null:resolveElementReaction(curAura,element);
  const reacted=reaction?baseDamage*reaction.multiplier+reaction.extraDamage:baseDamage;
  const bonus=this.nextHitMultiplier?.(t)??1;
  const multiplier=technique==='counter'&&!this.ownsCounter?1.35*bonus:bonus;
  const totalDmg=Math.round(reacted*multiplier);
  let origin=from;
  if(!origin||Math.hypot(origin[0]-t.position[0],origin[2]-t.position[2])<.02)origin=this.attackOrigin?.();
  const dx=t.position[0]-(origin?.[0]??t.position[0]),dz=t.position[2]-(origin?.[2]??t.position[2]);
  const len=Math.hypot(dx,dz)||1,direction:Vec=[dx/len,0,dz/len];
  const verdict=this.resolveDefense?.(t,totalDmg,Math.round(baseDamage*multiplier),direction,technique==='plunge'?1.6:1);
  if(verdict===false)return false;
  const result:ResolvedContact={kind:'hit',damage:totalDmg,...verdict,direction};
  if(result.kind==='block')reaction=null;
  else if(reaction&&reaction.consumeAura){t.aura=null;t.auraUntil=0;}
  else if(element!==5){t.aura=element;t.auraUntil=time+8;}
  t.health=Math.max(0,t.health-result.damage);
  t.hits++;
  t.lastElement=element;
  t.hitFlash=1;
  if(t.health<=0)t.respawnAt=time+3;
  this.totalHits++;
  onHit(t,result.damage,element,reaction,result);
  if(!isReactionSplash&&reaction&&result.kind!=='block'){
   this.applyReactionEffects(t,curAura,element,reaction,direction,time,onHit);
  }
  return true;
 }
 private applyReactionEffects(t:CombatTarget,prevAura:number|null,triggerEl:number,reaction:ReactionResult,direction:Vec,time:number,onHit:TargetHitCallback){
  if(reaction.kind==='BreakPoise'){
   t.onPressure?.(28,direction,true);
   return;
  }
  if(reaction.kind==='Overload'){
   t.onPressure?.(18,direction,true);
   t.onImpulse?.(direction,3.8);
   if(reaction.aoeRadius>0){
    const splashDmg=Math.max(10,Math.round(reaction.extraDamage*.9));
    for(const other of this.targets){
     if(other===t||other.health<=0)continue;
     const ox=other.position[0]-t.position[0],oz=other.position[2]-t.position[2];
     const dist=Math.hypot(ox,oz);
     if(dist<=reaction.aoeRadius+.45&&Math.abs(other.position[1]-t.position[1])<2.4){
      const nd=dist>.01?[ox/dist,0,oz/dist] as Vec:direction;
      this.applyHitToTarget(other,splashDmg,2,time,onHit,t.position,'primary',undefined,true);
      other.onImpulse?.(nd,3.2);
      other.onPressure?.(14,nd,true);
     }
    }
   }
   return;
  }
  if(reaction.kind==='MistSpread'||reaction.kind==='Combustion'||reaction.kind==='LightningSwirl'||reaction.kind==='DarkSwirl'){
   const spreadEl=prevAura!==null&&prevAura!==1?prevAura:triggerEl;
   const splashDmg=Math.max(8,Math.round(reaction.extraDamage*.85));
   if(reaction.aoeRadius>0){
    for(const other of this.targets){
     if(other===t||other.health<=0)continue;
     const dist=Math.hypot(other.position[0]-t.position[0],other.position[2]-t.position[2]);
     if(dist<=reaction.aoeRadius+.45&&Math.abs(other.position[1]-t.position[1])<2.4){
      other.aura=spreadEl;other.auraUntil=time+8;
      this.applyHitToTarget(other,splashDmg,spreadEl,time,onHit,t.position,'primary',undefined,true);
     }
    }
   }
   return;
  }
  if(reaction.kind==='ElectroCharge'||reaction.kind==='Cinder'||reaction.kind==='MurkTide'){
   const dotEl=reaction.kind==='ElectroCharge'?3:reaction.kind==='Cinder'?2:4;
   const dotDmg=reaction.kind==='Cinder'?9:10;
   const ticks=reaction.kind==='Cinder'?3:2;
   const existing=this.dots.find(d=>d.target===t&&d.element===dotEl);
   if(existing){existing.ticksLeft=ticks;existing.timer=.75;}
   else this.dots.push({target:t,element:dotEl,damage:dotDmg,ticksLeft:ticks,timer:.75,interval:.85,chainRadius:reaction.aoeRadius,onHit});
  }
 }
 /** Hits all living targets within a spherical radius (used by E / R / Q ARPG skills). */
 hitTargetsInRadius(center:Vec,radius:number,element:number,damage:number,time:number,onHit:TargetHitCallback,respectCover=false,kind:DamageKind='primary',accept?:(target:CombatTarget)=>boolean,knockback=0):number{
  let count=0;
  for(const t of this.targets){
   if(t.health<=0)continue;
   const d=Math.hypot(t.position[0]-center[0],t.position[2]-center[2]);
   if(d<=radius+.45&&Math.abs(t.position[1]-center[1])<2.4&&(!respectCover||!this.blocked(center,t.position))&&(!accept||accept(t))){
    let hitResult:ResolvedContact|undefined;
    if(this.applyHitToTarget(t,damage,element,time,(ht,dmg,el,r,res)=>{hitResult=res;onHit(ht,dmg,el,r,res);},center,kind)){
     if(knockback>0&&hitResult&&hitResult.kind!=='block')t.onImpulse?.(hitResult.direction,knockback);
     count++;
    }
   }
  }
  return count;
 }
 clearQueuedAttack(){this.queued=undefined;}
 attack(element:number,forward:Vec){
  if(this.active){
   const c=combos[this.element][this.index];
   if(element!==this.element||this.age>=c.hitStart)this.queued={element,forward:[...forward]};
   return;
  }
  this.index=this.idle>1||element!==this.element?-1:this.index;
  this.index=(this.index+1)%4;
  this.element=element;
  this.direction=[...forward];
  this.age=0;
  this.active=true;
  this.clearQueuedAttack();
  this.areaDispatched=false;
  this.hitTargets.clear();
  const c=combos[element][this.index];
  this.lastName=c.name;
  this.onSwingStart?.({element,comboIndex:this.index,forward:[...forward],duration:Math.max(0.18,c.hitEnd+0.06),name:c.name,isFinisher:this.index===3});
 }
 update(dt:number,position:Vec,time:number,onHit:TargetHitCallback):{pose:Pose;lunge:number}{
  for(const t of this.targets){
   t.hitFlash=Math.max(0,t.hitFlash-dt*4);
   if(t.aura!==null&&time>t.auraUntil)t.aura=null;
   if(this.respawn&&t.health<=0&&time>=t.respawnAt){t.health=t.maxHealth;t.aura=null;t.auraUntil=0;}
  }
  for(let i=this.dots.length-1;i>=0;i--){
   const dot=this.dots[i];
   if(dot.target.health<=0||!this.targets.includes(dot.target)){this.dots.splice(i,1);continue;}
   dot.timer-=dt;
   if(dot.timer<=0){
    dot.timer=dot.interval;dot.ticksLeft--;
    this.applyHitToTarget(dot.target,dot.damage,dot.element,time,dot.onHit,dot.target.position,'primary',undefined,true);
    if(dot.chainRadius>0){
     for(const other of this.targets){
      if(other===dot.target||other.health<=0)continue;
      if(Math.hypot(other.position[0]-dot.target.position[0],other.position[2]-dot.target.position[2])<=dot.chainRadius+.45){
       this.applyHitToTarget(other,Math.max(6,Math.round(dot.damage*.75)),dot.element,time,dot.onHit,dot.target.position,'primary',undefined,true);
      }
     }
    }
    if(dot.ticksLeft<=0)this.dots.splice(i,1);
   }
  }
  if(!this.active){this.idle+=dt;return {pose:idlePose(),lunge:0}}
  dt=Math.max(0,dt-this.swingHold);
  this.age+=dt;
  const c=combos[this.element][this.index];
  const pose=idlePose();pose.active=true;pose.forward=[...this.direction];
  const intensity=this.age<c.hitStart?smooth(this.age/c.hitStart)*.4:Math.sin(clamp((this.age-c.hitStart)/(c.hitEnd-c.hitStart),0,1)*Math.PI)*.9;
  if(c.pose==='SlamFlatten'||c.pose==='Pulse'){pose.flatten=intensity*.8;pose.pulse=intensity*.8;pose.stretch=[1+intensity*.4,1-intensity*.4,1+intensity*.4]}
  else if(c.pose==='UpperStretch')pose.stretch=[1+intensity*.3,1+intensity*.95,1-intensity*.12];
  else pose.stretch=[1+intensity*1.4,1-intensity*.20,1-intensity*.25];
  let lunge=0;
  const ranged=this.isRangedPrimary?.(this.element);
  if(this.age>=c.hitStart&&(this.age<=c.hitEnd||ranged&&!this.areaDispatched)){
   if(!ranged)lunge=(this.index===3?.4:.7)*dt/(c.hitEnd-c.hitStart);
   if(!this.areaDispatched){
    this.areaDispatched=true;
    this.onSwingArea?.({element:this.element,comboIndex:this.index,origin:[...position],forward:[...this.direction],range:c.range,radius:c.radius,shape:c.shape,exec:c.exec,isFinisher:this.index===3},c.damage);
   }
   if(!ranged)for(const t of this.targets){
    if(t.health<=0||this.hitTargets.has(t.id))continue;
    const dx=t.position[0]-position[0],dz=t.position[2]-position[2],dy=t.position[1]-position[1];
    const along=dx*this.direction[0]+dz*this.direction[2],side=Math.abs(dx*this.direction[2]-dz*this.direction[0]);
    const hit=c.shape==='Cone'?along>-.1&&along<c.range+.3&&side<Math.max(.3,along*1.3):c.exec==='AoE'?Math.hypot(dx,dz)<=c.radius+.3:along>-.25&&along<c.range+.3&&side<c.radius+.28;
    if(hit&&Math.abs(dy)<1&&!this.blocked(position,t.position)){
     this.hitTargets.add(t.id);
     this.applyHitToTarget(t,c.damage,this.element,time,onHit,position);
    }
   }
  }
  const cancelAt=c.hitEnd+c.recovery*.35;
  if(this.queued&&this.age>=cancelAt){
   const queued=this.queued;this.active=false;this.idle=0;
   const forward=this.nextSwingDirection?.(queued.element)??(queued.element===this.element?this.direction:queued.forward);
   this.attack(queued.element,forward);
  }else if(this.age>=c.hitEnd+c.recovery){
   const queued=this.queued;this.active=false;this.idle=0;
   if(queued){
    const forward=this.nextSwingDirection?.(queued.element)??(queued.element===this.element?this.direction:queued.forward);
    this.attack(queued.element,forward);
   }
  }
  return {pose,lunge};
 }
 blocked: (a:Vec,b:Vec)=>boolean=()=>false;
}
