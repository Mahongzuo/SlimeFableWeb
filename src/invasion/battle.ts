import * as T from 'three';
import type {Vec} from '../slime/types';
import type {CombatTarget} from '../slime/combat';
import {duelDamage} from '../home/forms/element-profiles';
import {phaseOf,patternOf,tuning} from './difficulty';
import {WildFx} from './effects';
import {CreatureActor} from './actor';
import type {Boss,Species} from './book';
import {broods} from './book';
import {name,hue,attacks,trick,design} from './species';
export const gap=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export interface Arena{
 slime:any;forms:any;root:T.Group;center:Vec;boss:Boss;up?:(v:T.Vector3)=>T.Vector3;
}
let next=500000;
export function ground(s:any,x:number,z:number,y:number){
 const h=s.world.support(x,z,y+1.2,true);
 return h!=null&&Number.isFinite(h)&&Math.abs(h-y)<1.3&&(s.world.fluid(x,z)??-Infinity)<h+.035?h:null;
}
export class Unit{
 actor:CreatureActor;
 t:CombatTarget;
 age=0;
 cd=1.4;
 step=0;
 lastHits=0;
 recoil=0;
 shield=0;
 private lastHp=0;
 death=false;
 lod='';
 private request=0;
 private active=false;
 constructor(readonly a:Arena,public id:Species,public home:Vec,hp:number,public pet=false){
   const distance=gap(home,a.slime.position);
   this.lod=pet?'':distance>31?'-far':this.major&&distance>16?'-mid':'';
   this.actor=new CreatureActor(id+this.lod);
   a.root.add(this.actor.root);
   this.actor.root.visible=false;
   this.actor.ready.then(()=>{this.actor.root.visible=true}).catch(()=>{this.actor.root.visible=false});
   this.t={id:next++,position:[...home],name:name(id),health:hp,maxHealth:hp,hitFlash:0,hits:0,respawnAt:Infinity,lastElement:0,aura:null,auraUntil:0,damageByElement:duelDamage};
 }
 get p(){return this.t.position}
 get major(){return this.pet||this.id===this.a.boss}
 join(){
   this.active=true;this.step=0;this.lastPhase='normal';this.shield=0;this.lastHp=this.t.health=this.t.maxHealth;this.death=false;this.t.respawnAt=Infinity;
   this.a.slime.combat.targets.push(this.t);
 }
 leave(){
   const targets=this.a.slime.combat.targets,i=targets.indexOf(this.t);
   if(i>=0)targets.splice(i,1);
   this.active=false;this.clearSpell();
 }
 dispose(){this.request++;this.leave();this.actor.dispose()}
 face=0;
 move(dest:Vec,amount:number){
   const p=this.p,s=this.a.slime;
   this.face=Math.atan2(dest[0]-p[0],dest[2]-p[2]);
   for(const angle of [0,.79,-.79,1.49,-1.49]){
     const x=p[0]+Math.sin(this.face+angle)*amount,z=p[2]+Math.cos(this.face+angle)*amount;
     const h=ground(s,x,z,p[1]);if(h===null)continue;
     if(s.world.cast([p[0],p[1]+.5,p[2]],[x,h+.5,z],.19))continue;
     p[0]=x;p[1]=h;p[2]=z;return true;
   }
   return false;
 }
 render(dt:number,motion:string,scale=1){
   const d=gap(this.p,this.a.slime.position),root=this.actor.root;
   root.position.fromArray(this.p);root.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),this.face);
   if(this.a.up)root.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),this.a.up(root.position)));
   if(['jelly','fish','spark','moth'].includes(this.id))root.position.y+=.54+.075*Math.sin(this.age*3);
   root.position.y+=root.userData.height??0;
   root.scale.setScalar(scale*(this.major?.92:.76));
   if(this.actor.name!==motion)this.actor.play(motion,!['Down','Hit','Recall','Call'].includes(motion));
   this.actor.tick(dt,d);
   if(this.actor.model&&!this.pet){
     const suffix=this.active?'':d>31?'-far':this.major&&d>16?'-mid':'';
     if(this.lod!==suffix&&(this.active||Math.min(Math.abs(d-31),Math.abs(d-16))>1)){
       this.lod=suffix;
       const v=++this.request,model=new CreatureActor(this.id+suffix);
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
   const walk=Math.sin(t*1.7)>.06&&gap(this.p,goal)>.2;
   if(walk)this.move(goal,dt*.68);
   this.render(dt,walk?'Walk':Math.cos(t)>.36&&this.major?'Feed':'Patrol');
 }
 fx?:WildFx;
 burst(id:Boss,k:number,r:number,point:Vec){
   this.fx?.dispose();this.fx=new WildFx(id,point,k,r);this.a.root.add(this.fx.group);
 }
 spell?:{k:number;time:number;length:number;aim:Vec;marks:T.Mesh[];next:number;beats:number[]};
 clearSpell(){
   for(const m of this.spell?.marks??[]){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
   this.actor.root.userData.height=0;
   this.fx?.dispose();this.fx=undefined;this.spell=undefined;
 }
 get phase(){return this.major?phaseOf(this.a.boss,this.t.health/this.t.maxHealth):'normal'}
 get rage(){return this.phase==='rage'}
 private lastPhase:ReturnType<typeof phaseOf>='normal';
 cast(k:number,aim:Vec){
   const boss=this.a.boss,marks:T.Mesh[]=[];
   const aoe=k>=3,style=design(this.id),move=k>=4||!this.major?style?.move:undefined;
   if(move==='shield')this.shield=1.65;
   const line=move==='fan'||move==='dash'||move==='spin';
   const spread=move==='fan'?[0,-.85,.85]:move==='spin'?[0,Math.PI/2]:move==='mine'?[0,-1,1]:undefined;
   const length=this.major?[1,1.2,1.5,.96,1.6,1.8,2.4][k]:1.6;
   const beats=k===6?[.36,.57,.79]:move==='spin'||k===1?[.45,.67]:[.57];
   const p:Vec=aoe?[...aim]:[...this.p];
   const cross=line||k===4&&boss==='mantis',r=move==='mine'?1.48:move==='wave'?3.95:k===6?3.7:k===5?3.1:aoe?2.25:2.65;
   this.face=Math.atan2(aim[0]-this.p[0],aim[2]-this.p[2]);
   for(const angle of spread??(line?[0]:cross?[-.74,.74]:[0])){
     const mesh=new T.Mesh(cross?new T.PlaneGeometry(.85,6.8):new T.RingGeometry(r-.13,r,56),new T.MeshBasicMaterial({color:hue[boss],side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false}));
     mesh.rotation.order='YXZ';mesh.rotation.x=-Math.PI/2;mesh.rotation.y=this.face+angle;
     mesh.position.fromArray(p);mesh.position.y+=.113+marks.length*.009;
     if(move==='mine'){
       mesh.position.x+=Math.cos(this.face)*angle*2.65;
       mesh.position.z-=Math.sin(this.face)*angle*2.65;
     }
     mesh.userData={r,angle:mesh.rotation.y,cross};
     this.a.root.add(mesh);marks.push(mesh);
   }
   this.burst(boss,k,r,p);
   this.spell={k,time:0,length,aim:p,marks,next:0,beats};
   this.actor.play(this.major?attacks[k]:'E',false,.06);
 }
 advance(dt:number,units:Unit[],pet?:Unit){
   const s=this.a.slime,c=this.a.forms.combat,p=s.position as Vec;
   this.age+=dt;this.cd-=dt;this.shield-=dt;
   if(this.t.health<this.lastHp){
     const damage=this.lastHp-this.t.health;
     if(this.shield>0)this.t.health+=Math.round(damage*.57);
     if(this.id==='mantis'&&this.rage)this.t.health=Math.max(0,this.t.health-Math.ceil(damage*.18));
   }
   this.lastHp=this.t.health;
   if(this.t.health<=0){
     if(!this.death){this.leave();this.death=true;this.actor.play('Down',false)}
     this.render(dt,'Down');return;
   }
   if(this.lastHits!==this.t.hits){this.lastHits=this.t.hits;if(!this.spell)this.recoil=.22}
   this.recoil-=dt;
   const d=gap(p,this.p),sp=this.spell;
   if(sp){
     sp.time+=dt;const f=sp.time/sp.length;
     const {k,marks,beats,aim}=sp;
     const move=k>=4||!this.major?design(this.id)?.move:undefined;
     this.fx?.update(f);
     for(const m of marks){m.material.opacity=.6+.31*Math.sin(f*21);m.position.y=aim[1]+.103+.009*marks.indexOf(m)+Math.max(0,Math.sin((f-.53)*12))*.38}
     if(move==='spin')for(const m of marks)m.rotation.y=m.userData.angle+f*Math.PI;
     if((move?['dash','leap','dive','veil'].includes(move):k===3||k===5||k===6)&&f>.16&&f<.55)this.move(aim,Math.min(dt*11,gap(this.p,aim)));
     if(move==='leap'||move==='dive'||this.a.boss==='io'&&(k===3||k===6)&&this.major){
       this.actor.root.userData.height=Math.sin(Math.min(1,f/.57)*Math.PI)*1.48;
     }
     while(sp.next<beats.length&&f>=beats[sp.next]){
       sp.next++;
       const hit=(v:Vec)=>marks.some(m=>{
         const {r,cross}=m.userData,angle=m.rotation.y;
         if(cross){const x=v[0]-aim[0],z=v[2]-aim[2];return Math.abs(x*Math.cos(angle)-z*Math.sin(angle))<.73&&Math.abs(z*Math.cos(angle)+x*Math.sin(angle))<3.55}
         return Math.hypot(v[0]-m.position.x,v[2]-m.position.z)<r;
       });
       const power=Math.round((this.major?[92,86,172,132,174,151,141][k]:56)*tuning(this.a.boss).damage);
       if(['moth','nectar','cloud','finch','moss'].includes(this.id)){
         const scout=units.find(u=>u!==this&&u.t.health>0);
         if(scout)scout.t.health=Math.min(scout.t.maxHealth,scout.t.health+44);
       }
       if(['spark','rime','windmill','starfish','tern','wasp','cone'].includes(this.id)){
         const ally=units.find(u=>u!==this&&u.t.health>0);
         if(ally)ally.shield=2.6;
       }
       if(!((this.a.boss==='jinan'||move==='wave')&&!s.grounded))c.wildHit(this.p,power,hit);
       if(pet&&hit(pet.p))pet.t.health=Math.max(0,pet.t.health-power*.7);
     }
     this.render(dt,this.major?attacks[k]:'E',(k===5&&this.a.boss==='mantis'||move==='veil')&&f<.5?.57:1);
     if(f>=1){
       this.clearSpell();
       // Shorten the gap between casts, keeping every impact aligned with its warning.
       const pause=this.rage?.54:this.phase==='chain'?(this.step%2?.32:1.18):this.major?1.07:1.78;
       this.cd=pause*tuning(this.a.boss).recovery;
     }
     return;
   }
   if(this.recoil>0){this.render(dt,'Hit');return}
   if(this.cd<=0&&!s.combat.blocked(this.p,p)){
     const pattern=design(this.id);
     if(this.phase!==this.lastPhase){this.lastPhase=this.phase;this.step=0}
     const seq=patternOf(this.a.boss,this.phase,!!pattern&&['mine','fan','wave','shield'].includes(pattern.move));
     let k=this.major?seq[this.step++%seq.length]:3;
     if(k<3&&d>2.37)k=3;
     this.cast(k,p);return;
   }
   if((this.id==='mantis'||design(this.id)?.move==='veil')&&d>1.6&&d<4.8&&this.cd>.28){
     const angle=Math.atan2(p[0]-this.p[0],p[2]-this.p[2])+(this.step%2?1:-1)*1.23;
     this.move([this.p[0]+Math.sin(angle),this.p[1],this.p[2]+Math.cos(angle)],dt*2.4);
   }else if(d>1.85)this.move(p,dt*(this.rage?4.5:this.major?3:2.22));
   else this.face=Math.atan2(p[0]-this.p[0],p[2]-this.p[2]);
   this.render(dt,d>1.85?'Run':'Alert');
 }
}
export class Pack{
 units:Unit[];
 constructor(public a:Arena){
   const [x,y,z]=a.center,stats=tuning(a.boss);
   this.units=[a.boss,...broods[a.boss]].map((id,i)=>{
      const xx=x+[0,-1.92,1.92][i],zz=z+[0,1.57,1.57][i];
      const h=ground(a.slime,xx,zz,y);
      return new Unit(a,id,h==null?[x,y,z]:[xx,h,zz],i?stats.scout:stats.hp);
   });
 }
 dispose(){for(const u of this.units)u.dispose()}
 get cue(){const u=this.units.find(u=>u.spell);return u?.spell?(u.major?trick(this.a.boss,u.spell.k):name(u.id)):''}
}
