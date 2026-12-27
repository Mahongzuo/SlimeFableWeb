import * as T from 'three';
import type {FormPose} from './combat';

export interface MotionBody {
  grounded:boolean;
  verticalVelocity:number;
  jumps:number;
  morphing:boolean;
  lowObstacleAhead?:boolean;
}
const atRest:MotionBody={grounded:true,verticalVelocity:0,jumps:0,morphing:false};
type PoseInput=Pick<FormPose,'name'|'phase'|'stun'|'broken'|'windup'> & Partial<Pick<FormPose,'t'|'duration'|'dodgeAngle'>>;
type Motion='idle'|'walk'|'run'|'takeoff'|'rise'|'apex'|'fall'|'land'|'morph'|'hurt'|'dodge'|'action'|'guard';
type Clip='MixamoIdle'|'MixamoWalk'|'MixamoRun'|'MixamoJump'|'MixamoForward'|'MixamoVault'|'MixamoDodge';
export interface MotionSample {state:Motion;key:string;clip?:Clip;time:number;}
const clamp=(v:number)=>Math.max(0,Math.min(1,v));

/** Jump samples follow the physics trajectory, so a ledge, low ceiling or early landing cannot desynchronise the feet. */
export class FormMotionState {
  private grounded=true;
  private jumps=0;
  private airTime=0;
  private landing=1;
  private launch=0;
  private airClip:Clip='MixamoJump';
  private groundTime=0;
  contact?:'jump'|'land'|1|-1;
  private foot?:number;
  private gait:'idle'|'walk'|'run'='idle';
  state:Motion='idle';
  update(dt:number,speed:number,p?:PoseInput,body:MotionBody=atRest):MotionSample{
    this.contact=undefined;
    if(body.grounded){
      if(!this.grounded&&this.airTime>.11)this.contact='land';
      this.landing=this.grounded?this.landing+dt:0;
    }else{
      const launch=body.verticalVelocity>1&&(this.grounded||body.jumps>this.jumps);
      if(launch)this.contact='jump';
      this.airTime=launch||this.grounded?0:this.airTime+dt;
      if(launch||this.grounded){
        this.launch=launch?body.verticalVelocity:0;
        this.airClip=launch&&body.lowObstacleAhead?'MixamoVault':speed>1?'MixamoForward':'MixamoJump';
      }
    }
    this.grounded=body.grounded;
    this.jumps=body.jumps;
    let gait=this.gait;
    if(speed<(gait==='idle'?.18:.10))gait='idle';
    else if(speed>(gait==='run'?4.25:4.8))gait='run';
    else gait='walk';
    // Preserve the supporting foot when moving between the two differently timed loops.
    if(gait!==this.gait){
      if(gait==='idle'||this.gait==='idle')this.groundTime=0;
      else {
        const walkCycle=29/30, sprintCycle=.5;
        const from=this.gait==='walk'?walkCycle:sprintCycle;
        const to=gait==='walk'?walkCycle:sprintCycle;
        this.groundTime=(this.groundTime%from)/from*to;
      }
    }
    this.gait=gait;
    this.groundTime+=dt*(gait==='run'?Math.max(.63,speed/6.14):gait==='walk'?Math.max(.45,speed/3.3):1);
    let state:Motion=gait;
    let clip:Clip|undefined=gait==='idle'?'MixamoIdle':gait==='walk'?'MixamoWalk':'MixamoRun';
    let time=this.groundTime;
    let key:string=gait;
    if(!body.grounded){
      clip=this.airClip;key='air-'+clip;
      if(this.launch>0&&this.airTime<.075&&body.verticalVelocity>1){
        state='takeoff';time=.43+.17*clamp(this.airTime/.075);
      }else if(body.verticalVelocity>1){
        state='rise';time=.60+.22*clamp(1-body.verticalVelocity/Math.max(this.launch,1));
      }else if(Math.abs(body.verticalVelocity)<=1){
        state='apex';time=.82+.08*clamp((1-body.verticalVelocity)/2);
      }else{
        state='fall';time=.90+.23*clamp((-body.verticalVelocity-1)/5.5);
      }
    }else if(this.landing<.24){
      state='land';key='land';clip=this.airClip;time=1.14+.36*clamp(this.landing/.24);
    }
    if(body.morphing){state='morph';key=state;clip='MixamoIdle';time=0;}
    else if(p&&(p.stun>0||p.broken>0)){state='hurt';key=p.broken?'broken':'hurt';clip=undefined;}
    else if(p?.name==='dodge'){
      state='dodge';key=state;clip='MixamoDodge';
      const progress=clamp((p.t??0)/(p.duration||1));
      const backwards=Math.cos(p.dodgeAngle??0)<0;
      time=backwards?.88-.75*progress:.16+.78*progress;
    }
    else if(p&&['windup','playing','recovery'].includes(p.phase)){state='action';key=p.name;clip=undefined;}
    else if(p&&(p.windup>0||p.phase==='格挡')){state='guard';key=state;clip=undefined;}
    // The same gait clock drives the baked animation and both sole contacts.
    if(state==='walk'||state==='run'){
      const foot=Math.floor(2*time/(state==='walk'?29/30:.5));
      if(this.foot!==foot&&speed>.3)this.contact=foot%2?1:-1;
      this.foot=foot;
    }else this.foot=undefined;
    if(body.morphing)this.contact=undefined;
    this.state=state;
    return {state,key,clip,time};
  }
}

interface BoneBlend {node:T.Object3D;start:T.Quaternion;bind:T.Quaternion;}
interface BoundTrack {target:T.Quaternion|T.Vector3;interpolant:{evaluate(t:number):ArrayLike<number>}}
/** Only the baked animation tracks are sampled here. The original VFX combat rig keeps its own mixer and gestures. */
export class FormLocomotion {
  readonly motion=new FormMotionState();
  private clips=new Map<string,{duration:number;tracks:BoundTrack[]}>();
  private bones:BoneBlend[]=[];
  private accents=new Map<string,{bone:T.Object3D;rest:T.Quaternion}>();
  // Restore the sampled pose before each mixer update, including during hitstop.
  accent(p:FormPose|undefined,id:string){
    if(!p||p.stun||p.broken)return;
    const slash=p.name.startsWith('slash'),heavy=p.name==='heavy'||p.name==='slash4'||p.strike?.kind==='plunge';
    const casting=p.phase==='windup'||p.phase==='playing'||p.phase==='recovery';
    if(!p.strike&&!slash&&!heavy&&!casting&&!p.launch&&!p.landing)return;
    const u=Math.min(1,p.t/Math.max(.001,p.duration)),wave=Math.sin(u*Math.PI);
    const lunge=p.strike?.kind==='plunge'&&!p.strike.released?1:wave;
    const sign=p.name==='slash2'?-1:1;
    const weight=(heavy?1.45:slash?.9:.66)*(id==='guardian'?.74:id==='florolo'?.84:1);
    const lift=p.launch?Math.sin(p.launch/.29*Math.PI):0;
    const brace=p.landing?Math.sin(p.landing/.32*Math.PI):0;
    const torque=sign*weight*Math.sin(u*2*Math.PI)*wave;
    const apply=(name:string,x:number,y:number,z:number)=>{
      const link=this.accents.get(name);if(!link)return;
      link.rest.copy(link.bone.quaternion);
      link.bone.rotateX(x);link.bone.rotateY(y);link.bone.rotateZ(z);
    };
    apply('Spine',.12*lunge*weight+.22*brace-.16*lift,.26*torque,.07*torque);
    apply('Spine2',-.08*lunge,.21*torque,-.09*torque);
    for(const side of ['Right','Left']){
      const d=side==='Right'?1:-1;
      apply(side+'Shoulder',0,.1*torque,d*.11*lunge);
      apply(side+'Hand',d*.15*torque,.13*wave,d*.1*torque);
      apply(side+'Foot',.19*lift-.12*brace+d*.06*lunge,0,0);
    }
    this.accented=true;
  }
  private accented=false;
  private hips:T.Object3D;
  private restHip:T.Vector3;
  private startHip=new T.Vector3();
  private startOffset=new T.Vector3();
  private startTilt=new T.Quaternion();
  private previous='';
  private blend=1;
  private blendDuration=.12;
  constructor(private root:T.Object3D,model:T.Object3D,source:T.Object3D,animations:T.AnimationClip[]){
    model.traverse(node=>{
      if(!(node as T.Bone).isBone)return;
      const bind=source.getObjectByName(node.name)!.quaternion.clone();
      if(/(Spine2?|Shoulder|Hand|Foot)$/.test(node.name))this.accents.set(node.name.replace(/^mixamorig:?/,''),{bone:node,rest:bind.clone()});
      this.bones.push({node,start:node.quaternion.clone(),bind});
    });
    this.hips=model.getObjectByName('mixamorigHips')!;
    this.restHip=source.getObjectByName(this.hips.name)!.position.clone();
    for(const clip of animations){
      if(!clip.name.startsWith('Mixamo'))continue;
      const tracks:BoundTrack[]=[];
      for(const track of clip.tracks){
        const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(track.name);
        const node=model.getObjectByName(nodeName!);
        if(!node)continue;
        const target=propertyName==='quaternion'?node.quaternion:node.position;
        tracks.push({target,interpolant:track.createInterpolant()});
      }
      this.clips.set(clip.name,{duration:clip.duration,tracks});
    }
  }
  begin(dt:number,speed:number,p?:PoseInput,body?:MotionBody){
    if(this.accented){for(const link of this.accents.values())link.bone.quaternion.copy(link.rest);this.accented=false}
    const s=this.motion.update(dt,speed,p,body);
    if(s.key!==this.previous){
      this.blend=this.previous?0:1;
      this.blendDuration=s.state==='hurt'||s.state==='dodge'?.055:s.state==='takeoff'||s.state==='land'?.07:.12;
      this.previous=s.key;
      for(const b of this.bones)b.start.copy(b.node.quaternion);
      this.startHip.copy(this.hips.position);
      this.startOffset.copy(this.root.position);
      this.startTilt.copy(this.root.quaternion);
    }
    this.blend=Math.min(1,this.blend+dt/this.blendDuration);
    const clip=s.clip&&this.clips.get(s.clip);
    this.hips.position.copy(this.restHip);
    if(!clip)return false;
    this.root.position.set(0,0,0);this.root.quaternion.identity();
    for(const b of this.bones)b.node.quaternion.copy(b.bind);
    if(s.state==='dodge'){
      const angle=p?.dodgeAngle??0;
      this.root.rotation.y=Math.atan2(Math.sin(angle),Math.cos(angle))-(Math.cos(angle)<0?Math.sign(Math.sin(angle)||1)*Math.PI:0);
    }
    const loop=s.state==='idle'||s.state==='walk'||s.state==='run';
    const t=loop?s.time%clip.duration:Math.min(s.time,clip.duration);
    for(const track of clip.tracks)track.target.fromArray(track.interpolant.evaluate(t));
    return true;
  }
  finish(){
    if(this.blend>=1)return;
    const from=1-this.blend*this.blend*(3-2*this.blend);
    for(const b of this.bones)b.node.quaternion.slerp(b.start,from);
    this.hips.position.lerp(this.startHip,from);
    this.root.position.lerp(this.startOffset,from);
    this.root.quaternion.slerp(this.startTilt,from);
  }
}
