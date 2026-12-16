import {combos} from './elements';
import type {CombatTarget,Combat} from './combat';
import {rangedReach,selectAttackTarget} from './element-combat';
import {meleeReach,safeAttackTravel} from './pursuit';
import type {Vec} from './types';
import type {CollisionWorld} from './world';

export type BodyKey='slime'|'phoebe'|'guardian'|'florolo';
export type Technique='air1'|'air2'|'plunge'|'counter';
export interface Strike {
  kind:Technique;body:BodyKey;el:number;t:number;duration:number;beat:number;
  origin:Vec;forward:Vec;target:CombatTarget;released:boolean;side:number;cancelled:boolean;
}
export interface Pilot {
  position:Vec;forward:Vec;grounded:boolean;world:CollisionWorld;combat:Combat;element:number;
  battleAim?:{target?:CombatTarget|null;hard:boolean;duel?:boolean};
}
export const counterNames=[
 ['水镜反流','Mirror current'],['瞬风回切','Gale return'],['逆焰重炮','Backblast'],
 ['霹雳瞬袭','Flash strike'],['虚空回噬','Void bite'],['震岳反拳','Quake fist'],
 ['折光返斩','Prism riposte'],['花音回奏','Blossom reprise'],['钟盾震荡','Bell rebound']
];
export const identity=(body:BodyKey,el:number)=>body==='slime'?el:body==='phoebe'?6:body==='florolo'?7:8;
export const attackStep=(k:Technique)=>k==='counter'?0:k==='air1'?1:k==='air2'?2:3;
export const isRanged=(body:BodyKey,el:number)=>body==='slime'?!!rangedReach[el]:body!=='phoebe';
export function specialDamage(el:number,kind:Technique){
 const steps=combos[el];
 return kind==='counter'?steps[0].damage:steps.reduce((v,s)=>v+s.damage,0)*({air1:.24,air2:.28,plunge:.46}[kind]);
}
export const retreat=(v:Vec|undefined,dir:Vec)=>!!v&&Math.hypot(v[0],v[2])>.12&&v[0]*dir[0]+v[2]*dir[2]<-.5*Math.hypot(v[0],v[2]);
export function aim(p:Pilot,range:number,last?:CombatTarget,dir=p.forward){
 const lock=p.battleAim;
 const selected=selectAttackTarget(p.world,p.position,dir,range,p.combat.targets,lock?.target??undefined,!!(lock?.hard||lock?.duel),last);
 // Battle arenas can provide the nearest opponent even after evading past it.
 return selected??(lock?.target?selectAttackTarget(p.world,p.position,dir,range,[lock.target],lock.target,true):undefined);
}
export function bearing(from:Vec,to:Vec):Vec{
 const x=to[0]-from[0],z=to[2]-from[2],l=Math.hypot(x,z);
 return l>.001?[x/l,0,z/l]:[0,0,-1];
}
// All windows advance in unpaused simulation time. Changing element never resets the airtime budget.
export class Resonance {
 action?:Strike;
 counter=0;
 count=0;
 hang=0;
 launch=0;
 landing=0;
 hurt=0;
 hurtDir:Vec=[0,0,1];
 marked?:CombatTarget;
 focus=0;
 private queued?:'light'|'heavy';
 private airborne=false;
 private spent=false;
 private held=0;
 private pointer?:number;
 input?:Vec;
 onJump?:()=>boolean;
 onFormFollow?:()=>void;
 onFormBeat?:(a:Strike)=>void;
 onBeat?:(a:Strike)=>void;
 onStart?:(a:Strike)=>void;
 onPress?:(hard:boolean)=>void;
 get busy(){return !!this.action}
 get falling(){return this.action?.kind==='plunge'&&!this.action.released}
 mark(t?:CombatTarget){this.marked=t;this.focus=t?.72:0}
 ready(){this.counter=.8}
 clearQueue(){this.queued=undefined;this.pointer=undefined}
 interrupt(){this.action=undefined;this.clearQueue()}
 hurtFrom(direction:Vec){this.interrupt();this.hurtDir=[...direction];this.hurt=.27;this.counter=0}
 reset(){
   this.interrupt();this.mark();this.spent=this.airborne=false;
   this.counter=this.count=this.hang=this.launch=this.landing=this.hurt=0;
 }
 cancelPress(){this.pointer=undefined}
 press(pointer:number){this.pointer=pointer;this.held=0}
 release(pointer:number){if(this.pointer!==pointer)return false;this.pointer=undefined;this.onPress?.(false);return true}
 canAir(p:Pilot){
   return !p.grounded&&!this.spent&&!!aim(p,Math.hypot(rangedReach[p.element]??meleeReach(p.element),2.5),this.marked);
 }
 start(p:Pilot,body:BodyKey,heavy=false){
   if(this.action){
     if(this.action.kind==='counter'||!this.spent&&!p.grounded)this.queued=heavy?'heavy':'light';
     return true;
   }
   const counter=!heavy&&this.counter>0;
   if(!counter&&(p.grounded||this.spent))return this.spent&&!p.grounded;
   const el=p.element,kind=counter?'counter':heavy||this.count===2?'plunge':this.count?'air2':'air1';
   const reach=body==='guardian'?18:body==='florolo'?12:body==='phoebe'?5.25:rangedReach[el]??meleeReach(el);
   const target=aim(p,Math.hypot(reach,2.5),this.marked);
   if(!target||Math.hypot(target.position[0]-p.position[0],target.position[2]-p.position[2])>reach){
     return !p.grounded&&this.count>0;
   }
   const index=identity(body,el);
   const speed=[1,.82,1.02,.78,1.14,1.19,.93,1.03,1.07][index];
   const duration=(counter?.32:kind==='plunge'?.24:.21)*speed;
   const forward=bearing(p.position,target.position);
   this.mark(target);
   if(counter)this.counter=0;
   else if(kind==='plunge')this.spent=true;
   else this.count++;
   if(!p.grounded)this.airborne=true;
   const action:Strike={kind,body,el,t:0,beat:duration*.47,duration,origin:[...p.position],target,forward,released:false,side:kind==='air2'?-1:1,cancelled:false};
   this.action=action;this.onStart?.(action);
   return true;
 }
 // Called before physics. Horizontal assist uses the same support checks as a grounded strike.
 tick(p:Pilot,dt:number,input?:Vec){
   this.input=input;
   this.counter=Math.max(0,this.counter-dt);this.landing=Math.max(0,this.landing-dt);
   this.launch=Math.max(0,this.launch-dt);this.hurt=Math.max(0,this.hurt-dt);
   if(this.focus>0&&(this.focus-=dt)<=0)this.mark();
   if(this.pointer!==undefined&&(this.held+=dt)>=.19){this.pointer=undefined;this.onPress?.(true)}
   if(!p.grounded)this.airborne=true;
   const a=this.action;
   if(!a)return 0;
   a.t+=dt;
   const {kind,target,body,el}=a;
   if(retreat(input,a.forward))a.cancelled=true;
   if(!target.health||!p.combat.targets.includes(target)||p.combat.blocked(p.position,target.position))a.cancelled=true;
   if(!a.released&&!a.cancelled){
     const d=bearing(p.position,target.position);
     a.forward=d;
     const gap=Math.hypot(target.position[0]-p.position[0],target.position[2]-p.position[2]);
     const i=identity(body,el),u=Math.min(1,a.t/a.beat);
     const closing=isRanged(body,el)?(kind==='counter'&&i===2?-6:0):Math.min(Math.max(0,gap-.86)/Math.max(dt,a.beat-a.t+dt),i===3?58:40);
     const lateral=kind==='plunge'?0:a.side*([0,5,0,7,0,0,4,2,1.4][i])*(i===3?(u<.5?1:-1):Math.cos(u*Math.PI));
     if(closing||lateral){
       const end=safeAttackTravel(p.world,p.position,(d[0]*closing+d[2]*lateral)*dt,(d[2]*closing-d[0]*lateral)*dt,p.grounded);
       p.position[0]=end[0];p.position[2]=end[2];if(p.grounded)p.position[1]=end[1];
     }
   }
   if(kind!=='plunge'&&!a.released&&a.t>=a.beat){a.released=true;this.onBeat?.(a)}
   if(a.released&&a.t>=a.duration){
     this.action=undefined;
     const q=this.queued;this.queued=undefined;
     if(q&&p.grounded&&kind==='counter'){if(body==='slime')this.onPress?.(false);else this.onFormFollow?.()}
     else if(q&&!p.grounded)this.start(p,body,q==='heavy');
   }
   if(!p.grounded&&kind.startsWith('air')){
     const duration=Math.min(dt,Math.max(0,.36-this.hang),Math.max(0,.18-a.t+dt));
     this.hang+=duration;return duration;
   }
   return 0;
 }
 land(p:Pilot){
   if(!p.grounded||!this.airborne)return;
   this.airborne=false;
   if(this.falling){
     const a=this.action!;a.released=true;a.t=0;
     this.onBeat?.(a);this.landing=.32;
   }else if(this.action?.kind.startsWith('air'))this.interrupt();
   this.queued=undefined;this.pointer=undefined;this.count=0;this.hang=0;this.spent=false;
 }
}
