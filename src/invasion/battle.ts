import * as T from 'three';
import type {Vec} from '../slime/types';
import type {CombatTarget} from '../slime/combat';
import {duelDamage} from '../home/forms/element-profiles';
import {phaseOf,tuning} from './difficulty';
import {WildFx} from './effects';
import {CreatureActor} from './actor';
import type {Boss,Species} from './book';
import {broods} from './book';
import {name} from './species';
import {approachAllowed,footprint} from './footprint';
import {Warning} from './warning';
import {aid,moveName,ranged,repertoire,specialty,technique} from './techniques';
export const gap=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export interface Arena{
 slime:any;forms:any;root:T.Group;center:Vec;boss:Boss;up?:(v:T.Vector3)=>T.Vector3;
}
let next=500000;
export function ground(s:any,x:number,z:number,y:number){
 const h=s.world.support(x,z,y+1.2,true);
 return h!=null&&Number.isFinite(h)&&Math.abs(h-y)<1.3&&(s.world.fluid(x,z)??-Infinity)<h+.035?h:null;
}
export class Balance {
 value=0;
 exposed=0;
 protectedFor=0;
 constructor(public exposedDuration=1.2,public protectedDuration=8){}
 add(amount:number){
   if(!this.exposed&&!this.protectedFor)this.value=Math.min(100,this.value+amount);
 }
 advance(dt:number,protectedCast:boolean){
   if(this.exposed>0){
     this.exposed=Math.max(0,this.exposed-dt);
     if(!this.exposed)this.protectedFor=this.protectedDuration;
   }else if(this.protectedFor>0)this.protectedFor=Math.max(0,this.protectedFor-dt);
   else if(!protectedCast&&this.value>=100){this.value=0;this.exposed=this.exposedDuration;}
   return this.exposed>0;
 }
}
export class Unit{
 balance=new Balance(2.5,5);
 private lift=0;
 private lean=0;
 actor:CreatureActor;
 t:CombatTarget&{exposed?:boolean};
 age=0;
 cd=1.4;
 step=0;
 private lastMove=-1;
 lastHits=0;
 recoil=0;
 shield=0;
 shieldHp=0;
 maxShieldHp=0;
 private veilBlinked=false;
 private lastHp=0;
 death=false;
 lod='';
 private request=0;
 private active=false;
 constructor(readonly a:Arena,public id:Species,public home:Vec,hp:number,public pet=false){
   const distance=gap(home,a.slime.position);
   this.lod=pet?'':distance>31?'-far':this.major&&distance>16?'-mid':'';
   this.actor=new CreatureActor(id+this.lod,undefined,true);
   a.root.add(this.actor.root);
   this.actor.root.visible=false;
   this.actor.ready.then(()=>{this.actor.root.visible=true}).catch(()=>{this.actor.root.visible=false});
   this.t={id:next++,position:[...home],name:name(id),health:hp,maxHealth:hp,hitFlash:0,hits:0,respawnAt:Infinity,lastElement:0,aura:null,auraUntil:0,damageByElement:duelDamage};
 }
 get p(){return this.t.position}
 get major(){return this.pet||this.id===this.a.boss}
 join(){
   this.t.visualRadius=this.radius;
   this.balance=new Balance(2.5,5);this.lean=this.lift=0;this.shieldHp=0;this.maxShieldHp=0;this.veilBlinked=false;this.t.exposed=false;
   this.t.onPressure=(amount,dir,launch)=>{
     this.lean=amount?.2:.08;
     if(this.major)this.balance.add(amount);
     else if(launch&&!this.lift&&!this.a.slime.magicFrozen?.(this.t)){
       const facing=this.face;
       this.lift=.36;this.move([this.p[0]+dir[0],this.p[1],this.p[2]+dir[2]],.38);
       this.face=facing;
     }
   };
   this.t.onImpulse=(dir,strength)=>{
     if(this.a.slime.magicFrozen?.(this.t)||this.death)return;
     const dist=this.major?Math.min(.9,strength*.12):Math.min(2.4,strength*.34);
     if(dist<=.05)return;
     const facing=this.face;
     this.lean=.24;
     this.move([this.p[0]+dir[0]*dist,this.p[1],this.p[2]+dir[2]*dist],dist);
     this.face=facing;
   };
   this.active=true;this.lastHits=this.t.hits;this.step=0;this.lastMove=-1;this.lastPhase='normal';this.shield=0;this.lastHp=this.t.health=this.t.maxHealth;this.death=false;this.t.respawnAt=Infinity;
   this.a.slime.combat.targets.push(this.t);
 }
 leave(){
   const targets=this.a.slime.combat.targets,i=targets.indexOf(this.t);
   if(i>=0)targets.splice(i,1);
   this.active=false;this.clearSpell();
 }
 dispose(){this.request++;this.leave();this.actor.dispose()}
 neighbours:Unit[]=[];
 get radius(){return footprint(this.id,this.major)}
 translate(delta:T.Vector3){
   if(delta.lengthSq()<1e-12)return;
   // An orbit rebase changes the tangent plane. Each offset has its own
   // altitude relative to the new frame, not the centre's altitude delta.
   const rebase=(p:Vec):Vec=>{
     const x=p[0]+delta.x,z=p[2]+delta.z;
     const h=this.a.slime.world.support(x,z,p[1]+delta.y+1.2,true);
     return [x,Number.isFinite(h)?h:p[1]+delta.y,z];
   };
   this.home=rebase(this.home);
   this.t.position=rebase(this.p);
   this.floorY=this.p[1];
 }
 face=0;
 private yaw=0;
 private floorY?:number;
 private running=false;
 private gaitTime=0;
 private flinchReady=0;
 private stride?:number;
 private lastStep=-Infinity;
 private animation(dt:number,moving:boolean){
   // Require persistent motion before changing gait when contact probes alternate.
   this.gaitTime=moving===this.running?0:this.gaitTime+dt;
   if(this.gaitTime>=.13){this.running=moving;this.gaitTime=0}
   return this.running?'Run':'Alert';
 }
 move(dest:Vec,amount:number){
   const p=this.p,s=this.a.slime;
   amount=Math.min(amount,gap(p,dest));
   if(amount<.0001)return false;
   this.face=Math.atan2(dest[0]-p[0],dest[2]-p[2]);
   const side=this.id===broods[this.a.boss][0]?-1:1;
   // Keep the last successful travel direction separate from the facing
   // direction. A circling attacker looks inward even as it slides sideways.
   const elapsed=this.age-this.lastStep;
   const previous=elapsed<.2?this.stride:undefined;
   const change=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
   const candidates=[this.face];
   for(const other of this.neighbours){
     if(other===this||other.downTime>=1.8)continue;
     const dx=other.p[0]-p[0],dz=other.p[2]-p[2];
     if(Math.hypot(dx,dz)>this.radius+other.radius+amount+.06)continue;
     const normal=Math.atan2(dx,dz);
     // The two tangents let an attacker keep sliding without alternating
     // between left/right fallback probes at a grazing contact.
     candidates.push(normal+side*1.59,normal-side*1.59);
   }
   for(const a of [.65,1.16,1.59,1.87])candidates.push(this.face+a*side,this.face-a*side);
   let cost=Infinity,best:number|undefined,point:Vec|undefined;
   for(const heading of candidates){
     const turn=previous===undefined?0:change(heading,previous);
     const error=change(heading,this.face);
     if(error>1.9||turn>Math.min(Math.PI,.23+elapsed*16))continue;
     const score=error+.55*turn;
     if(score>=cost)continue;
     const x=p[0]+Math.sin(heading)*amount,z=p[2]+Math.cos(heading)*amount;
     if(this.neighbours.some(other=>other!==this&&other.downTime<1.8&&
        !approachAllowed(x,z,p[0],p[2],other.p[0],other.p[2],this.radius+other.radius)))continue;
     // A support ray can pick a ledge or roof instead of the current path.
     // Limit climb by actual stride so short steps cannot pop between layers.
     const h=ground(s,x,z,p[1]);
     // Orbit uses a single curved floor and cannot switch support layers.
     if(h===null||(!this.a.up&&Math.abs(h-p[1])>.18+amount*.75))continue;
     if(s.world.cast([p[0],p[1]+.5,p[2]],[x,h+.5,z],.19))continue;
     cost=score;best=heading;point=[x,h,z];
     if(error===0)break;
   }
   if(!point)return false;
   this.stride=best;this.lastStep=this.age;
   p[0]=point[0];p[1]=point[1];p[2]=point[2];return true;
 }
 render(dt:number,motion:string,scale=1){
   const d=gap(this.p,this.a.slime.position),root=this.actor.root;
   const delta=this.face-this.yaw;
   const turn=dt*(this.spell?11:6.7);
   this.yaw+=T.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-turn,turn);
   root.position.fromArray(this.p);
   const floor=this.floorY??this.p[1],dy=this.p[1]-floor;
   this.floorY=floor+T.MathUtils.clamp(dy*(1-Math.exp(-dt*21)),-dt*4.8,dt*4.8);
   root.position.y=this.floorY;
   root.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),this.yaw);
   if(this.a.up)root.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),this.a.up(root.position)));
   if(['jelly','fish','spark','moth'].includes(this.id))root.position.y+=.54+.075*Math.sin(this.age*3);
   root.position.y+=root.userData.height??0;
   if(this.lift)root.position.y+=.54*Math.sin(this.lift/.36*Math.PI);
   root.rotateX(this.balance.exposed?.25:this.lean);
   root.scale.setScalar(scale*(this.major?.92:.76));
   if(this.actor.name!==motion)this.actor.play(motion,!['Down','Hit','Recall','Call'].includes(motion));
   this.actor.tick(dt,d);
   if(!this.pet&&d<15&&!this.lift)this.actor.steps?.update(root,motion,dt);
   else this.actor.steps?.reset();
   if(this.actor.model&&!this.pet&&!this.death){
     const suffix=this.active?'':d>31?'-far':this.major&&d>16?'-mid':'';
     if(this.lod!==suffix&&(this.active||Math.min(Math.abs(d-31),Math.abs(d-16))>1)){
       this.lod=suffix;
       const v=++this.request,model=new CreatureActor(this.id+suffix,undefined,true);
       model.ready.then(()=>{
         if(v!==this.request){model.dispose();return}
         model.root.position.copy(this.actor.root.position);model.root.scale.copy(this.actor.root.scale);
         model.root.quaternion.copy(this.actor.root.quaternion);
         const old=this.actor;
         model.play(old.name,old.action?.loop!==T.LoopOnce,0);
         if(model.action&&old.action)model.action.time=old.action.time;
         model.tick(.001);old.dispose();this.actor=model;this.a.root.add(model.root);
       }).catch(()=>{model.dispose();if(v===this.request)this.lod=this.actor.id.slice(this.id.length)});
     }
   }
 }
 roam(dt:number){
   this.age+=dt;
   const t=this.age*.4+this.t.id,p=this.home,goal:Vec=[p[0]+Math.sin(t)*1.13,p[1],p[2]+Math.cos(t)*.88];
   const walk=Math.sin(t*1.7)>.06&&gap(this.p,goal)>(this.running?.12:.28)&&this.move(goal,dt*.68);
   this.animation(dt,walk);
   this.render(dt,this.running?'Walk':Math.cos(t)>.36&&this.major?'Feed':'Patrol');
 }
 fx?:WildFx;
 burst(id:Boss,k:number,r:number,point:Vec){
   this.fx?.dispose();this.fx=new WildFx(id,point,k,r);this.a.root.add(this.fx.group);
 }
 spell?:ReturnType<typeof technique>&{k:number;time:number;length:number;aim:Vec;marks:Warning[];next:number};
 clearSpell(){
   for(const m of this.spell?.marks??[])m.dispose();
   this.actor.root.userData.height=0;
   this.fx?.dispose();this.fx=undefined;this.spell=undefined;
 }
 get phase(){return this.major?phaseOf(this.a.boss,this.t.health/this.t.maxHealth):'normal'}
 get rage(){return this.phase==='rage'}
 private lastPhase:ReturnType<typeof phaseOf>='normal';
 cast(k:number,aim:Vec){
   const boss=this.a.boss,info=technique(boss,this.id,k),{style,beats,motion,duration}=info;
   const center:Vec=[...(style==='strike'||style==='ring'||style==='aid'||style==='shield'?this.p:aim)];
   const marks:Warning[]=[];
   const add=(at:Vec,r:number,inner=0,lane=0,angle=0)=>{
     const m=new Warning(at,r,inner,lane,angle,style==='aid'?0x64ffcc:this.major?0xff6046:0xffaf49,marks.length);
     this.a.root.add(m.mesh);marks.push(m);
   };
   this.face=Math.atan2(aim[0]-this.p[0],aim[2]-this.p[2]);
   this.veilBlinked=false;
   if(style==='shield'){
     this.shield=6.0;
     this.maxShieldHp=Math.round(this.t.maxHealth*(this.major?.14:.22));
     this.shieldHp=this.maxShieldHp;
   }
   const size=this.major?1:.76;
   if(['dash','fan','spin','cross'].includes(style)){
     const angles=style==='fan'?[0,-.69,.69]:style==='spin'?[0,Math.PI/2]:style==='cross'?[-.8,.8]:[0];
     for(const angle of angles)add(center,.66*size,0,3.55*size,this.face+angle);
   }else if(style==='mine'||style==='echo'){
     for(const j of [0,-1,1]){
       const x=center[0]+Math.cos(this.face)*j*2.6*size,z=center[2]-Math.sin(this.face)*j*2.6*size;
       add([x,ground(this.a.slime,x,z,center[1])??center[1],z],size*(style==='mine'?1.48:1.85));
     }
   }else if(style==='ring')add(center,4.9*size,1.45*size);
   else add(center,size*(style==='wave'?3.95:k===6?3.7:k===5?3.1:k<3?2.65:2.25));
   this.burst(boss,k,marks[0].lane||marks[0].radius,center);
   this.spell={...info,k,time:0,length:duration,aim:center,marks,next:0,beats};
   this.actor.play(motion,false,.06);
   const clip=this.actor.action;
   if(clip)clip.setEffectiveTimeScale(clip.getClip().duration/duration);
 }
 reset(){
   this.leave();this.death=false;this.downTime=0;this.actor.fade.value=0;
   this.t.health=this.t.maxHealth;this.t.position=[...this.home];this.t.aura=null;this.t.hitFlash=0;
   this.running=false;this.floorY=undefined;this.stride=undefined;this.lastStep=-Infinity;this.gaitTime=this.flinchReady=0;
   this.lift=this.lean=this.recoil=0;this.lastHits=this.t.hits;
   this.actor.root.visible=!!this.actor.model;
   this.actor.play('Idle',true,0);this.render(0,'Idle');
 }
 downTime=0;
 fall(dt:number){
   if(this.downTime>=1.8)return;
   if(!this.death){
     this.leave();this.death=true;this.lean=this.lift=0;
     this.actor.play('Down',false,.07);
   }
   this.downTime+=dt;
   const t=Math.min(1,this.downTime/1.8);
   this.actor.fade.value=T.MathUtils.smoothstep(t,.62,1);
   this.render(dt,'Down',1-.16*this.actor.fade.value);
   const root=this.actor.root;
   // Drop hovering scouts to ground level before the silhouette dissipates.
   if(!this.major){
     if(['jelly','fish','spark','moth'].includes(this.id))root.position.y-=.54*T.MathUtils.smoothstep(t,0,.47);
     root.rotateZ(.84*T.MathUtils.smoothstep(t,.08,.53));
   }
   root.visible=t<1;
 }
 advance(dt:number,units:Unit[],pet?:Unit){
   const s=this.a.slime,c=this.a.forms.combat,p=s.position as Vec;
   // Bidirectional hitstop: enemies freeze/slow alongside player impact frames.
   if(s.combatImpact?.holding?.())dt*=.08;
   this.age+=dt;this.cd-=dt;
   if(this.shield>0){
     this.shield=Math.max(0,this.shield-dt);
     if(this.shield<=0){this.shieldHp=0;this.maxShieldHp=0;}
   }
   if(this.t.health<this.lastHp){
     const damage=this.lastHp-this.t.health;
     if(this.shieldHp>0&&this.t.health>0){
       // Real breakable shield: absorbs 65% HP damage; Physical or elemental hits shred it 2.2x faster!
       const shredMul=this.t.lastElement===5||this.t.aura!==null?2.2:1.1;
       this.shieldHp=Math.max(0,this.shieldHp-Math.round(damage*shredMul));
       this.t.health=Math.min(this.lastHp,this.t.health+Math.round(damage*.65));
       if(this.shieldHp<=0){
         this.shield=0;this.maxShieldHp=0;
         const breakDmg=Math.round(this.t.maxHealth*.08);
         this.t.health=Math.max(0,this.t.health-breakDmg);
         if(this.major)this.balance.add(55);
         if(this.spell)this.clearSpell();
         s.spawnFloatingText?.(this.p,'🛡 破盾 -'+breakDmg,'#ffe28a',1.7,'break');
       }
     }
     if(this.spell?.style==='veil'&&this.veilBlinked&&(this.spell.time/this.spell.length)>.55){
       // Catching a veil boss right after materialization deals heavy stagger bonus!
       this.veilBlinked=false;
       if(this.major)this.balance.add(45);
       s.spawnFloatingText?.(this.p,'✦ 看破潜行!','#9ff5ff',1.65,'reaction');
     }
     if(this.id==='mantis'&&this.rage)this.t.health=Math.max(0,this.t.health-Math.ceil(damage*.18));
   }
   this.lastHp=this.t.health;
   if(this.t.health<=0){this.t.exposed=false;this.fall(dt);return}
   this.lift=Math.max(0,this.lift-dt);this.lean=Math.max(0,this.lean-dt);
   const isStaggered=this.major&&this.balance.advance(dt,(this.spell?.k??0)>=3);
   this.t.exposed=isStaggered;
   if(isStaggered){
     if(this.spell)this.clearSpell();
     this.cd=.18;this.render(dt,'Stagger');return;
   }
   if(this.lastHits!==this.t.hits){
     this.lastHits=this.t.hits;
     if(!this.spell&&this.cd>.25&&this.age>=this.flinchReady){
       this.recoil=.21;this.flinchReady=this.age+(this.major?1.35:.86);
     }
   }
   this.recoil-=dt;
   const d=gap(p,this.p),sp=this.spell;
   if(sp){
     sp.time+=dt;const f=sp.time/sp.length;
     const {style,marks,beats,aim}=sp;
     this.fx?.update(f);
     for(const [i,m] of marks.entries()){
       const beat=style==='echo'?i:sp.next;
       const start=beats[beat-1]??0,end=beats[beat]??1;
       m.mesh.visible=style==='echo'?i===sp.next:sp.next<beats.length;
       m.mesh.material.uniforms.progress.value=T.MathUtils.clamp((f-start)/(end-start),0,1);
       if(style==='spin')m.mesh.rotation.y=this.face+i*Math.PI/2+Math.min(f,beats[sp.next]??1)*Math.PI;
     }
     if(['dash','leap','dive','veil','tempest'].includes(style)&&f>.14&&f<.57){
       const d=gap(this.p,aim);
       const stop=this.major?1.3:.74;
       if(d>stop){
         const facing=this.face;
         this.move(aim,Math.min(dt*13,d-stop));this.face=facing;
       }
     }
     if(style==='leap'||style==='dive'||this.a.boss==='io'&&style==='tempest'){
       this.actor.root.userData.height=Math.sin(Math.min(1,f/.57)*Math.PI)*(sp.motion==='Jump'?.38:this.major?.9:.62);
     }
     while(sp.next<beats.length&&f>=beats[sp.next]){
       const index=sp.next++;
       if(style==='aid'){
         const ally=units.filter(u=>u!==this&&u.t.health>0).sort((a,b)=>a.t.health/a.t.maxHealth-b.t.health/b.t.maxHealth)[0]??this;
         if(aid(this.id)==='heal'){
           const healAmt=Math.max(45,Math.round(ally.t.maxHealth*.055));
           ally.t.health=Math.min(ally.t.maxHealth,ally.t.health+healAmt);
           s.spawnFloatingText?.(ally.p,'+'+healAmt,'#7bffb0',1.45,'reaction');
         }else{
           ally.shield=5.0;
           ally.maxShieldHp=Math.round(ally.t.maxHealth*.12);
           ally.shieldHp=ally.maxShieldHp;
         }
         continue;
       }
       const hit=(v:Vec)=>style==='echo'?marks[index].contains(v):marks.some(m=>m.contains(v));
       const jumpable=style==='wave'||style==='ring';
       if(!jumpable||s.grounded)c.wildHit(this.p,sp.power,hit);
       if(pet&&hit(pet.p))pet.t.health=Math.max(0,pet.t.health-sp.power*.7);
     }
     if(style==='veil'&&f>=.22&&f<=.50&&!this.veilBlinked){
       this.veilBlinked=true;
       const sideAngle=this.face+Math.PI/2;
       const flank:Vec=[p[0]+Math.sin(sideAngle)*2.4,p[1],p[2]+Math.cos(sideAngle)*2.4];
       this.move(flank,3.2);
       this.face=Math.atan2(p[0]-this.p[0],p[2]-this.p[2]);
     }
     this.actor.fade.value=style==='veil'&&f>.12&&f<.54?.68:0;
     this.render(dt,sp.motion,1);
     if(f>=1){
       this.actor.fade.value=0;
       this.clearSpell();
       // Shorten the gap between casts, keeping every impact aligned with its warning.
       const pause=this.rage?.54:this.phase==='chain'?(this.step%2?.32:1.18):this.major?1.07:1.78;
       this.cd=pause*tuning(this.a.boss).recovery;
     }
     return;
   }
   if(this.recoil>0){this.render(dt,'Hit');return}
   if(this.cd<=0&&!s.combat.blocked(this.p,p)){
     if(this.phase!==this.lastPhase){this.lastPhase=this.phase;this.step=0}
     const seq=repertoire(this.a.boss,this.id,this.phase);
     let k=seq[this.step%seq.length];
     // Reserve a short interval around other enemies' hits. A dodge should
     // be able to clear a whole beat, even when all three are attacking.
     if(k<3&&d>2.37||k===7&&(d<1.45||d>4.8))k=this.step%2?9:3;
     if(k===11&&!units.some(u=>u!==this&&u.t.health>0))k=4;
     if(k===this.lastMove&&k!==6)k=k===9?8:9;
     const candidate=technique(this.a.boss,this.id,k);
     const clash=units.some(u=>u.spell&&u.spell.style!=='aid'&&u.spell.beats.some(b=>{
       const left=b*u.spell!.length-u.spell!.time;
       return left>0&&candidate.beats.some(t=>Math.abs(t*candidate.duration-left)<.34);
     }));
     if(!clash||k===11){
       this.step++;this.lastMove=k;this.cast(k,p);return;
     }
     this.cd=.14;
   }
   const side=this.major?(this.step%2?1:-1):this.id===broods[this.a.boss][0]?-1:1;
   const reach=this.major?1.85:ranged(this.id)?4:1.58;
   const flank=!this.major||this.id==='mantis'||specialty(this.id)==='veil';
   let moving=false;
   if(flank&&d<reach+2.4&&this.cd>.16){
     const angle=Math.atan2(p[0]-this.p[0],p[2]-this.p[2])+side*(d<reach-.42?2.32:d>reach+.45?.92:1.55);
     moving=this.move([this.p[0]+Math.sin(angle),this.p[1],this.p[2]+Math.cos(angle)],dt*2.35);
   }else if(d>reach)moving=this.move(p,dt*(this.rage?4.5:this.major?3:2.22));
   if(d>.12)this.face=Math.atan2(p[0]-this.p[0],p[2]-this.p[2]);
   this.render(dt,this.animation(dt,moving));
 }
}
export class Pack{
 units:Unit[];
 constructor(public a:Arena){
   const [x,y,z]=a.center,stats=tuning(a.boss);
   this.units=[new Unit(a,a.boss,[x,y,z],stats.hp)];
   for(const [i,id] of broods[a.boss].entries()){
     const radius=footprint(id,false),reach=this.units[0].radius+radius+.4;
     let best:Vec|undefined,clearance=-Infinity;
     // Rotate the flank around the anchor when the preferred point is on
     // a bank, behind a wall or too close to another creature.
     for(const scale of [1,1.18,.92,1.4,1.65,.78,.62,.45]){
       for(let j=0;j<24;j++){
         const angle=(i?1:-1)*(1.16+(j%2?1:-1)*Math.ceil(j/2)*Math.PI/12);
         const xx=x+Math.sin(angle)*reach*scale,zz=z+Math.cos(angle)*reach*scale;
         const h=ground(a.slime,xx,zz,y);
         if(h==null||a.slime.world.cast([x,y+.5,z],[xx,h+.5,zz],.2))continue;
         const point:Vec=[xx,h,zz];
         const space=Math.min(...this.units.map(u=>gap(point,u.p)-radius-u.radius));
         if(space>clearance){best=point;clearance=space}
         if(clearance>=0)break;
       }
       if(clearance>=0)break;
     }
     this.units.push(new Unit(a,id,best??[x,y,z],stats.scout));
   }
   for(const u of this.units)u.neighbours=this.units;
 }
 dispose(){for(const u of this.units)u.dispose()}
 get cue(){const u=this.units.find(u=>u.spell);return u?.spell?(moveName(this.a.boss,u.id,u.spell.k)):''}
}
