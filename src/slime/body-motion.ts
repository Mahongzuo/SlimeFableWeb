import {CannonImpact,CannonLaunchSpec,firstBattleContact,FrameInput,ShotView,Vec,cannonPositionAt,clamp,distance,mix,smooth} from './types';
import {advanceGlideForm,UMBRELLA} from './umbrella';
import {CollisionWorld,flatWorld} from './world';
import {GroundWobble} from './ground-wobble';

export interface Shot {
  id:number;phase:ShotView['phase'];center:Vec;v:Vec;start:Vec;target:Vec;
  age:number;phaseAge:number;radius:number;grounded:boolean;umbrella:boolean;glideAmount:number;
  cannon?:CannonLaunchSpec;
  landedAtAge?:number;
  supportY?:number;
}
export const DOME = {widthScale: 1.14, heightScale: 0.86, upwardRestore: 0.72, anchorHeightScale: 0.84};


/** Shared kinematics. The mobile body never creates particles or a simulation worker. */
export class BodyMotion {
 readonly wobble = new GroundWobble();
 shots:Shot[]=[];center:Vec=[0,.2,0];centerVelocity:Vec=[0,0,0];nextId=1;time=0;spread=0;grounded=true;foot:Vec=[3,0,19];
 shapeBlend=1;
 dewFrame?:FrameInput;
 ridePlane:{point:Vec;normal:Vec}|null=null;
 private impacts:CannonImpact[]=[];
 takeImpacts(){return this.impacts.splice(0)}

 protected restCenterY=.20;
 constructor(public readonly world:CollisionWorld=flatWorld){}
 protected attachShot(id:number,sepStart:Vec){}
 protected dropShots(gone:Set<number>){}
 reset(foot:Vec){
  this.wobble.reset();
  this.shots=[];this.impacts.length=0;this.foot=[...foot];this.spread=0;this.shapeBlend=1;this.dewFrame=undefined;this.ridePlane=null;this.restCenterY=.20;const startY=this.restCenterY*DOME.anchorHeightScale;this.center=[foot[0],foot[1]+startY,foot[2]];this.centerVelocity=[0,0,0];this.nextId=1;this.time=0;
 }
 launch(target:Vec,forward:Vec,cannon?:CannonLaunchSpec):boolean {
  if(this.shots.length>=5)return false;
  const id=this.nextId++,radius=.27*Math.cbrt(.3);
  const out:Vec=cannon?[...cannon.muzzle]:[this.center[0]+forward[0]*.58,this.center[1]+.08,this.center[2]+forward[2]*.58];
  const sepStart:Vec=cannon?[...cannon.start]:[...this.center];
  const s:Shot={id,phase:'separating',center:[...sepStart],v:[0,0,0],start:out,target:[...target],age:0,phaseAge:0,radius,grounded:false,umbrella:false,glideAmount:0,cannon};
  this.attachShot(id,sepStart);
  this.shots.push(s);return true;
 }

 private shotStep(dt:number,input:FrameInput){
  const gone=new Set<number>();
  for(const s of this.shots){
   s.age+=dt;s.phaseAge+=dt;const prev:Vec=[...s.center];
   if(input.recalling&&s.phase!=='returning'&&s.phase!=='merging'){s.phase='returning';s.phaseAge=0;s.start=[...s.center]}
   if(s.phase==='separating'){
    s.umbrella=false;
    const t=smooth(s.phaseAge/.22);
    const origin=s.cannon?s.cannon.start:this.center;
    s.center=[mix(origin[0],s.start[0],t),mix(origin[1],s.start[1],t),mix(origin[2],s.start[2],t)];
    if(s.phaseAge>=.22){
     s.phase='flying';s.phaseAge=0;
     if(s.cannon){
      s.start=[...s.center];
      s.v=[...s.cannon.velocity];
     }else{
      const d=distance(s.center,s.target),flight=clamp(d/12,.28,1.2);
      s.v=[(s.target[0]-s.center[0])/flight,(s.target[1]-s.center[1])/flight+4.9*flight,(s.target[2]-s.center[2])/flight];
     }
    }
   }else if(s.phase==='flying'){
    s.umbrella=false;
    let next:Vec;
    if(s.cannon){
     next=cannonPositionAt(s.start,s.cannon.velocity,s.cannon.gravity,s.phaseAge);
     s.v=[s.cannon.velocity[0],s.cannon.velocity[1]-s.cannon.gravity*s.phaseAge,s.cannon.velocity[2]];
    }else{
     s.v[1]-=9.8*dt;
     next=s.center.map((v,k)=>v+s.v[k]*dt) as Vec;
    }
    const hit=this.world.cast(s.center,next,s.radius*.45);
    const contact=input.battleTargets?.length&&s.cannon?firstBattleContact(s.center,next,s.radius,input.battleTargets,hit?.t??Infinity):null;
    if(contact){
     s.center=contact.center;s.phase='active';s.phaseAge=0;s.v=[0,0,0];
     this.impacts.push({shotId:s.id,targetId:contact.id,point:contact.point,element:s.cannon!.element??0});
     if(s.cannon!.burstOnEnemy){gone.add(s.id);continue;}
    }else if(hit){
     if(input.battleTargets&&s.cannon)this.impacts.push({shotId:s.id,targetId:null,point:[...hit.point],element:s.cannon.element??0});
     s.center=hit.point;
     const floor=this.world.support(s.center[0],s.center[2],s.center[1]+.4);
     // The gameplay "grounded" flag also covers walls with a floor far below.
     // A shot's own clock starts its blink only at a descending floor impact.
     if(floor!==null&&s.v[1]<0&&s.center[1]>=floor-.04&&s.center[1]<=floor+s.radius*.45+.005&&
        this.world.support(s.center[0],s.center[2],s.center[1],true)===floor){
       s.landedAtAge=s.age;s.supportY=floor;
     }
     if(floor!==null)s.center[1]=Math.max(s.center[1],floor+s.radius*.65);
     s.v=[0,0,0];s.grounded=floor!==null;s.phase='active';s.phaseAge=0;
    }else s.center=next;
    if(s.center[1]<-8||s.age>7){s.phase='returning';s.phaseAge=0}
   }else if(s.phase==='active'){
    s.umbrella=false;
    // Recall above has priority. Never take a flying or combat projectile.
    if(input.paw?.id===s.id&&!s.cannon?.burstOnEnemy&&!input.battleTargets){
     s.center=[...input.paw.center];
     if(input.paw.deliver){s.phase='returning';s.phaseAge=0;s.start=[...s.center]}
     s.supportY=undefined;
    }else if(distance(s.center,this.center)<.45&&s.age>.6){s.phase='merging';s.phaseAge=0;s.start=[...s.center]}
    else if(s.age>7&&!s.cannon?.burstOnEnemy){s.phase='returning';s.phaseAge=0}
   }else if(s.phase==='returning'){
    const target:Vec=[...this.center];
    const floor=this.world.support(s.center[0],s.center[2],s.center[1]+.3);
    const heightAbove=floor===null?99:s.center[1]-floor;
    // UE shot umbrella: high airborne returning mini-slime opens its own canopy unless actively force-recalled.
    const useUmbrella=!input.recalling&&heightAbove>UMBRELLA.shotOpenHeight&&s.center[1]>this.center[1]+.35;
    s.umbrella=useUmbrella;
    if(useUmbrella){
     const dx=target[0]-s.center[0],dz=target[2]-s.center[2],hd=Math.hypot(dx,dz);
     if(hd>.001){
      const stepH=Math.min(hd,UMBRELLA.shotFollowSpeed*dt);
      s.center[0]+=(dx/hd)*stepH;s.center[2]+=(dz/hd)*stepH;
     }
     const dy=Math.max(0,s.center[1]-target[1]);
     const fall=clamp(UMBRELLA.shotFallSpeed+dy*.35,UMBRELLA.shotFallSpeed,UMBRELLA.shotMaxFallSpeed);
     s.center[1]-=fall*dt;
    }else{
     const d=distance(s.center,target),step=Math.min(d,clamp(d*2.8,.45,8.0)*dt);
     if(d>.001)for(let k=0;k<3;k++)s.center[k]+=(target[k]-s.center[k])*step/d;
    }
    const dNow=distance(s.center,target);
    // Align with UE AbsorbMergeRadius (~0.45m): merge only once close to the body surface
    if(dNow<.46||s.phaseAge>7){s.phase='merging';s.phaseAge=0;s.start=[...s.center];s.umbrella=false}
   }else if(s.phase==='merging'){
    s.umbrella=false;
    const t=smooth(s.phaseAge/1.8);
    s.center=s.start.map((v,k)=>mix(v,this.center[k],t)) as Vec;
    if(s.phaseAge>1.8)gone.add(s.id);
   }
   if(s.phase!=='active')s.supportY=undefined;
   if(s.supportY!==undefined&&s.age!==s.landedAtAge){
    const ground=this.world.support(s.center[0],s.center[2],s.center[1],true);
    s.supportY=ground!==null&&Math.abs(ground-s.supportY)<.025?ground:undefined;
   }
   s.v=s.phase==='flying'?s.v:s.center.map((v,k)=>(v-prev[k])/dt) as Vec;
  }
  if(gone.size){this.shots=this.shots.filter(s=>!gone.has(s.id));this.dropShots(gone)}
 }

 protected advance(dt:number,input:FrameInput){
  dt=Math.min(dt,1/60);
  this.wobble.step(dt,input);
  this.dewFrame=input.dew?input:undefined;
  const cl=input.cling??null;
  const rp=input.ridePlane??null;
  this.ridePlane=rp?{point:[...rp.point],normal:[...rp.normal]}:null;
  this.time+=dt;this.spread=input.spread;this.grounded=input.grounded;this.foot=[...input.anchor];
  const rawShape=input.shapeBlend??1;
  this.shapeBlend=clamp(rawShape,0,1);
  // Dome relaxes gently toward ball in mid-air / while clinging so jumps read springy and elastic.
  const effectiveDome=smooth(this.shapeBlend)*(1-this.spread)*(cl?0:input.grounded?1:.18);
  const jumpStretch=clamp(input.jumpStretch??0,0,1);
  const airBounce=clamp(input.airBounce??0,0,1);
  this.shotStep(dt,input);
  const bodyGlide=smooth(input.glideAmount??0);
  for(const shot of this.shots)shot.glideAmount=advanceGlideForm(shot.glideAmount,shot.umbrella,dt);

  const domeAnchorY=this.restCenterY*mix(1,DOME.anchorHeightScale,effectiveDome);
  const rideOff=mix(domeAnchorY,.035,input.spread);
  const desired:Vec=rp
   ?[input.anchor[0]+rp.normal[0]*rideOff,input.anchor[1]+rp.normal[1]*rideOff,input.anchor[2]+rp.normal[2]*rideOff]
   :[input.anchor[0],input.anchor[1]+rideOff,input.anchor[2]];
  if(rp){
   // Unconditionally stable exponential follow while riding a moving seat (zero Euler Nyquist jitter!)
   const follow=1-Math.exp(-dt*24);
   for(let k=0;k<3;k++){
    const prev=this.center[k];
    this.center[k]=mix(prev,desired[k],follow);
    this.centerVelocity[k]=clamp((this.center[k]-prev)/Math.max(dt,1/240),-6,6);
   }
  }else{
   // Snappier spring eliminates perceived lag while preserving jelly follow-through.
   const freq=input.grounded?5.4:6.8;
   const w=2*Math.PI*freq;
   for(let k=0;k<3;k++){
    const damp=k===1&&!input.grounded?1.05:.92;
    this.centerVelocity[k]+=(w*w*(desired[k]-this.center[k])-2*damp*w*this.centerVelocity[k])*dt;
    this.center[k]+=this.centerVelocity[k]*dt;
   }
   const maxLag=.18;
   for(let k=0;k<3;k++)this.center[k]=clamp(this.center[k],desired[k]-maxLag,desired[k]+maxLag);
  }

  return {cl,rp,effectiveDome,jumpStretch,airBounce,bodyGlide};
 }
 views():ShotView[]{return this.shots.map(s=>({id:s.id,phase:s.phase,center:[...s.center],radius:s.radius,age:s.age,mergeProgress:s.phase==='merging'?smooth(s.phaseAge/1.8):0,umbrella:s.umbrella,
   supported:s.supportY!==undefined,landedAtAge:s.landedAtAge}))}
}
