import * as T from 'three';
import type {Vec} from '../../slime/types';
import type {CollisionWorld} from '../../slime/world';
import type {FormChoice,FormId} from './moves';
import type {FormEvent,FormPose} from './combat';
import type {DuelScene} from './duel-scene';
import {frameCamera} from './vendor/camera.js';
import {samplePath} from './vendor/shot-path.js';

export interface CameraFighter {form:FormChoice;position:Vec;pose:FormPose}
interface Shot {form:FormId;id:string;caster:CameraFighter;other?:CameraFighter;target:Vec}
const up=new T.Vector3(0,1,0);
const identity=new T.Quaternion();
const clamp=T.MathUtils.clamp;
const smooth=T.MathUtils.smoothstep;
const ease=(rate:number,dt:number)=>1-Math.exp(-rate*dt);
const delta=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const recovery=.38;

/** Applies a final offset to the live island camera. The ordinary locomotion rig continues updating underneath. */
export class FormCamera {
  private owner='';
  private phase='';
  private returnTime=0;
  private handoffAge=.26;
  private returnEye=new T.Vector3();
  private returnRotation=new T.Quaternion();
  private returnFov=60;
  private normalEye=new T.Vector3();
  private normalRotation=new T.Quaternion();
  private normalFov=60;
  private hasFrame=false;
  private shownEye=new T.Vector3();
  private shownAim=new T.Vector3();
  private shownRotation=new T.Quaternion();
  private shownFov=60;
  private eye=new T.Vector3();
  private aim=new T.Vector3();
  private caster=new T.Vector3();
  private mark=new T.Vector3();
  private partner=new T.Vector3();
  private orbit=0;
  private fov=45;
  private roll=0;
  private kick=0;
  private kickAge=0;
  private reference=new T.PerspectiveCamera(39);
  private referenceRoll=new T.Euler(0,0,0,'YXZ');
  private ray=new T.Vector3();
  private scratch=new T.Vector3();
  private right=new T.Vector3();
  private vertical=new T.Vector3();
  private sight=new T.Vector3();
  private candidate=new T.Vector3();
  private desired=new T.Vector3();
  private lastAim=new T.Vector3();
  private points:T.Vector3[]=[];
  private numPoints=0;
  private strength=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion:reduce)').matches?0:1;
  get reducedMotion(){return !this.strength;}
  private startAngle=0;
  private endAngle=0;
  private arc=0;
  private startOffset=new T.Quaternion();
  private endOffset=new T.Quaternion();
  constructor(private camera:T.PerspectiveCamera,private world:Pick<CollisionWorld,'cast'|'support'>){}
  private apply(eye:T.Vector3,rotation:T.Quaternion,fov:number){
    const cam=this.camera;
    cam.position.copy(eye);cam.quaternion.copy(rotation);
    if(Math.abs(cam.fov-fov)>.0001){cam.fov=fov;cam.updateProjectionMatrix();}
    cam.updateMatrixWorld();
  }
  /** Called before SlimeCharacter computes the new exploration eye and projection each frame. */
  beforeFrame(){if(this.hasFrame)this.apply(this.normalEye,this.normalRotation,this.normalFov);}
  hold(){if(this.hasFrame)this.apply(this.shownEye,this.shownRotation,this.shownFov);}
  reset(){
    this.beforeFrame();
    this.owner=this.phase='';this.returnTime=0;this.handoffAge=.26;this.hasFrame=false;this.kick=0;
  }
  beginScene(scene:DuelScene){
    const cam=this.camera;
    // A finishing Q still owns the last displayed frame. Preserve it before releasing its rig.
    this.returnEye.copy(this.hasFrame?this.shownEye:cam.position);
    this.returnRotation.copy(this.hasFrame?this.shownRotation:cam.quaternion);
    this.returnFov=this.hasFrame?this.shownFov:cam.fov;
    this.reset();
    this.normalEye.copy(cam.position);this.normalRotation.copy(cam.quaternion);this.normalFov=cam.fov;
    const p=scene.focus;
    this.startAngle=Math.atan2(this.returnEye.x-p.x,this.returnEye.z-p.z);
    const home=Math.atan2(cam.position.x-p.x,cam.position.z-p.z);
    const side=delta(scene.direction,home)<0?-1:1;
    // Follow one continuous azimuth, including when either end straddles -π.
    const shoulder=scene.body!=='slime'?.85:scene.id==='guardian'?.38:.49;
    const bearing=scene.direction+side*(scene.result?2.47:shoulder);
    this.arc=this.startAngle+delta(this.startAngle,bearing);
    this.endAngle=this.arc+delta(this.arc,home);
    this.reference.position.copy(this.returnEye);this.reference.lookAt(p);
    this.startOffset.copy(this.reference.quaternion).invert().multiply(this.returnRotation);
    this.reference.position.copy(this.normalEye);this.reference.lookAt(p);
    this.endOffset.copy(this.reference.quaternion).invert().multiply(this.normalRotation);
    this.frameScene(scene);
  }
  frameScene(scene:DuelScene){
    if(scene.done){this.reset();return;}
    const t=scene.progress,p=scene.focus,w=scene.reduced?0:scene.weight;
    const settle=scene.result?Math.max(smooth(t,scene.reduced?0:.41,scene.reduced?.86:.57),1-scene.fadeWeight):1;
    const slime=scene.result&&scene.body==='slime';
    const flower=scene.id==='florolo',ice=scene.id==='guardian';
    const sweep=(smooth(t,.12,.88)-.5)*(flower?1.04:ice?.37:-.78)*(!scene.result&&scene.body!=='slime'?.55:1);
    const radius=(slime?1.89:ice?2.86:2.73)*clamp(.69/this.camera.aspect,1,1.45);
    const distance=Math.hypot(this.returnEye.x-p.x,this.returnEye.z-p.z);
    const home=Math.hypot(this.normalEye.x-p.x,this.normalEye.z-p.z);
    const angle=T.MathUtils.lerp(T.MathUtils.lerp(this.startAngle,this.endAngle,settle),this.arc+sweep,w);
    const reach=T.MathUtils.lerp(T.MathUtils.lerp(distance,home,settle),radius*(1.12-.26*t),w);
    const lift=slime?.84:ice?-.53+1.25*t:flower?.58-.66*t:-.24+.42*t;
    this.eye.set(p.x+Math.sin(angle)*reach,T.MathUtils.lerp(
      T.MathUtils.lerp(this.returnEye.y,this.normalEye.y,settle),p.y+lift,w),p.z+Math.cos(angle)*reach);
    this.aim.copy(p);
    this.shownEye.copy(this.eye);
    this.protect(this.aim,this.eye,false);
    // Ease collision correction at the original eye, whose own boom is already protected.
    this.shownEye.lerp(this.eye,Math.min(1,w*3+4*settle*(1-settle)));
    this.reference.position.copy(this.shownEye);this.reference.lookAt(this.aim);
    // Dampen the framing offset, not the orbit rotation. Otherwise the subject drifts
    // outside the phone viewport while the lens catches up around the arc.
    this.shownRotation.slerpQuaternions(this.startOffset,this.endOffset,settle);
    this.shownRotation.slerp(identity,w);
    this.shownRotation.premultiply(this.reference.quaternion);
    const base=T.MathUtils.lerp(this.returnFov,this.normalFov,settle);
    this.shownFov=T.MathUtils.lerp(base,slime?41:40+4*t,w);
    this.apply(this.shownEye,this.shownRotation,this.shownFov);this.hasFrame=true;
  }
  impact(side:string,form:FormChoice,e:FormEvent){
    if(!this.owner||this.owner!==side+':'+form||e.name!=='ultimate')return;
    if(e.type==='bellLand'||e.type==='scoreBeat'){
      this.kick=(e.type==='bellLand'?.095:e.finale?.14:.04)*this.strength;
      this.kickAge=0;
    }
  }
  private shot(caster:CameraFighter,other:CameraFighter|undefined,side:string):Shot|undefined{
    const {pose,form}=caster;
    if(form==='slime')return;
    if(pose.name==='ultimate'&&pose.target)return {form,id:side+':'+form,caster,other,target:pose.target};
    // The guardian regains control before her third seal lands. Stay with the delayed bell.
    const pending=form==='guardian'&&pose.hazards.find(h=>h.name==='ultimate'&&h.kind==='seal'&&!h.spent);
    if(pending&&this.owner===side+':guardian'){
      return {form,id:this.owner,caster,other,target:[this.lastAim.x,this.lastAim.y,this.lastAim.z]};
    }
  }
  private point(p:T.Vector3,height:number,side=0){
    const v=this.points[this.numPoints]??(this.points[this.numPoints]=new T.Vector3());
    v.copy(p);v.y+=height;if(side)v.addScaledVector(this.right,side);this.numPoints++;
  }
  private axes(){
    this.sight.subVectors(this.aim,this.eye).normalize();
    this.right.crossVectors(this.sight,up).normalize();
    this.vertical.crossVectors(this.right,this.sight).normalize();
  }
  /** Extend the boom just enough to keep the authored subjects inside the playable viewport. */
  private fit(){
    this.axes();
    const tv=Math.tan(T.MathUtils.degToRad(this.fov*.5)),th=tv*this.camera.aspect;
    let pull=0;
    for(let i=0;i<this.numPoints;i++){
      const v=this.scratch.subVectors(this.points[i],this.eye),depth=v.dot(this.sight);
      pull=Math.max(pull,Math.abs(v.dot(this.right))/(th*.87)-depth,Math.abs(v.dot(this.vertical))/(tv*.79)-depth);
    }
    this.eye.addScaledVector(this.sight,-Math.max(0,pull));
  }
  private sword(p:FormPose,zoom:number){
    const cast=p.cutCast!,t=p.shotTime??0,rotation=Math.atan2(cast.sin,cast.cos);
    // The original 14.3-second camera keys sample the same compressed 8.1-second shot clock as the actual blade.
    frameCamera(this.reference,t,this.camera.aspect,this.strength,this.aim);
    this.eye.copy(this.reference.position);
    this.roll=this.referenceRoll.setFromQuaternion(this.reference.quaternion,'YXZ').z;
    const blade=t>=4.42&&t<5.39;
    const offset=this.ray.subVectors(this.eye,this.aim).applyAxisAngle(up,rotation).multiplyScalar(zoom);
    this.aim.applyAxisAngle(up,rotation).add(this.mark);
    if(blade){
      // In the arena the casting distance is variable. Translate the blade close-up to the actual right-hand rig.
      this.scratch.copy(samplePath(t)).applyAxisAngle(up,rotation).add(this.mark);
      this.aim.add(this.scratch.subVectors(this.caster,this.scratch));
    }else if(t>=5.39){
      const two=this.scratch.copy(this.mark).lerp(this.caster,.34);two.y+=1.13;
      this.aim.lerp(two,t>9.72?.35:.12);
    }
    this.eye.copy(this.aim).add(offset);this.fov=39;
    this.axes();
    if(blade){this.point(this.caster,.25);this.point(this.caster,1.76);}
    else if(t>=5.39){this.point(this.caster,.15);this.point(this.caster,1.64);this.point(this.mark,1.8);}
    return blade?'draw':t<4.42?'summon':'cuts';
  }
  private ranged(shot:Shot,dt:number,zoom:number,entry:boolean){
    const {pose}=shot.caster,flower=shot.form==='florolo';
    const progress=clamp(pose.t/pose.duration,0,1);
    const aria=flower?Math.sin(Math.PI*progress):0;
    const dx=this.caster.x-this.mark.x,dz=this.caster.z-this.mark.z,span=Math.hypot(dx,dz);
    const back=span>.05?Math.atan2(dx,dz):this.orbit;
    const close=1-smooth(span,1.5,4.8),portrait=this.camera.aspect<.85;
    const turn=back+.32+close*.98+aria*1.41;
    this.orbit=entry?back+.32:this.orbit+delta(this.orbit,turn)*ease(6.5,dt);
    // Same shoulder, reach, orbit and FOV envelope as the playable Bellfall duel.
    const sin=Math.sin(this.orbit),cos=Math.cos(this.orbit),shoulder=(portrait?.32:.71)*(1-close*.6)*(1-aria*.84);
    const distance=((portrait?5.25:4.22)+close*.68)*zoom+aria*(2+.18*span)/Math.min(1,this.camera.aspect);
    const pitch=.18, lead=Math.min(1.75+aria*2.3,span*.5);
    this.eye.set(this.caster.x+sin*distance*Math.cos(pitch)+cos*shoulder,
      this.caster.y+1.48+Math.sin(pitch)*distance+close*.56+aria*.77,
      this.caster.z+cos*distance*Math.cos(pitch)-sin*shoulder);
    this.aim.set(this.caster.x-Math.sin(back)*lead+cos*shoulder,
      T.MathUtils.lerp(this.caster.y,this.mark.y,span>.05?lead/span:0)+1.1,
      this.caster.z-Math.cos(back)*lead-sin*shoulder);
    const released=!flower&&(pose.t>=.96||pose.name!=='ultimate');
    if(released){
      // All three seals are independent world positions. Lead the lens to the next bell to land.
      let next:FormPose['hazards'][number]|undefined;
      for(const h of pose.hazards)if(h.name==='ultimate'&&h.kind==='seal'&&(!next||h.delay-h.t<next.delay-next.t))next=h;
      if(next){this.scratch.set(next.x,next.y+1.8,next.z);this.aim.lerp(this.scratch,.28);}
    }
    this.fov=45+aria*8;
    this.axes();this.point(this.caster,.12);this.point(this.caster,1.68);
    this.point(this.partner,.12);this.point(this.partner,1.60);this.point(this.mark,.10);
    if(flower){this.point(this.mark,1.8+2.7*aria);this.point(this.mark,1,1.8*aria);this.point(this.mark,1,-1.8*aria);}
    if(released){this.point(this.mark,4.65);this.point(this.mark,.3,2.4);this.point(this.mark,.3,-2.4);}
    return flower?'aria':'bells';
  }
  private reach(aim:T.Vector3,eye:T.Vector3){
    return this.world.cast(aim.toArray() as Vec,eye.toArray() as Vec,.14,true)?.t??1;
  }
  private protect(aim:T.Vector3,eye:T.Vector3,alternates:boolean){
    // Sample physical terrain after translating to the actual island clearing, including buildings and trees.
    this.ray.subVectors(eye,aim);
    let clear=this.reach(aim,eye);
    if(alternates&&clear<.84){
      this.desired.copy(eye);
      for(const offset of [.5,-.5,1,-1]){
        this.candidate.copy(this.ray).applyAxisAngle(up,offset).add(aim);
        this.candidate.y+=Math.min(2,this.ray.length()*.18);
        const score=this.reach(aim,this.candidate);
        if(score>clear+.04){clear=score;this.desired.copy(this.candidate);}
        if(clear>=.98)break;
      }
      eye.copy(this.desired);this.ray.subVectors(eye,aim);
    }
    if(clear<1)eye.copy(aim).addScaledVector(this.ray,Math.max(.005,clear-.09/Math.max(.1,this.ray.length())));
    const ground=this.world.support(eye.x,eye.z,eye.y,true);
    if(ground!==null)eye.y=Math.max(eye.y,ground+.16);
  }
  update(dt:number,player:CameraFighter,foe:CameraFighter|undefined,arm:number,
    playerUltimate?:Readonly<{form:FormId;elapsed:number;duration:number}>|null){
    if(dt<=0){this.hold();return;}
    let shot=this.shot(player,foe,'player');
    if(!shot&&playerUltimate){
      // During petal decay and after the third bell, the combat clip has already
      // released. Keep its original ground mark, even if the paused opponent was mid-Q.
      const id='player:'+playerUltimate.form;
      const target=this.owner===id?this.lastAim.toArray() as Vec:foe?.position??player.position;
      const pose={...player.pose,t:playerUltimate.duration,duration:playerUltimate.duration};
      shot={form:playerUltimate.form,id,caster:{...player,pose},other:foe,target};
    }else if(!shot&&foe)shot=this.shot(foe,player,'foe');
    if(!shot&&!this.owner&&this.returnTime<=0)return;
    const cam=this.camera;
    this.normalEye.copy(cam.position);this.normalRotation.copy(cam.quaternion);this.normalFov=cam.fov;
    if(!shot){
      if(this.owner){
        this.owner=this.phase='';this.returnTime=recovery;
        this.returnEye.copy(this.shownEye);this.returnRotation.copy(this.shownRotation);this.returnFov=this.shownFov;
      }
      this.returnTime=Math.max(0,this.returnTime-dt);
      if(!this.returnTime){this.hasFrame=false;return;}
      // The film and orbit cameras can be several metres apart. Start at the last
      // displayed frame with zero velocity and catch the live orbit as the player moves.
      const blend=T.MathUtils.smootherstep(recovery-this.returnTime,0,recovery);
      this.shownEye.lerpVectors(this.returnEye,this.normalEye,blend);
      this.shownRotation.slerpQuaternions(this.returnRotation,this.normalRotation,blend);
      this.shownFov=T.MathUtils.lerp(this.returnFov,this.normalFov,blend);
    }else{
      const entry=shot.id!==this.owner,zoom=clamp(arm/4.8,.65,1.85);
      if(entry&&this.hasFrame)this.handoffAge=0;
      if(entry&&!this.hasFrame){
        this.shownEye.copy(this.normalEye);this.shownRotation.copy(this.normalRotation);this.shownFov=this.normalFov;
        this.shownAim.copy(this.normalEye).addScaledVector(cam.getWorldDirection(this.ray),arm);
      }
      this.owner=shot.id;this.returnTime=0;this.numPoints=0;this.roll=0;
      this.caster.fromArray(shot.caster.position);this.mark.fromArray(shot.target);this.partner.fromArray(shot.other?.position??shot.target);
      this.lastAim.copy(this.mark);
      const phase=shot.form==='phoebe'&&shot.caster.pose.cutCast?this.sword(shot.caster.pose,zoom):this.ranged(shot,dt,zoom,entry);
      const cut=!entry&&shot.form==='phoebe'&&phase!==this.phase;this.phase=phase;
      this.fit();this.protect(this.aim,this.eye,true);
      let blend=cut?1:ease(shot.form==='phoebe'?12:18,dt);
      if(this.handoffAge<.26){
        const from=T.MathUtils.smootherstep(this.handoffAge,0,.26);
        this.handoffAge=Math.min(.26,this.handoffAge+dt);
        const to=T.MathUtils.smootherstep(this.handoffAge,0,.26);
        blend=Math.min(blend,(to-from)/Math.max(1e-8,1-from));
      }
      this.shownEye.lerp(this.eye,blend);
      this.shownAim.lerp(this.aim,blend);
      // A smoothed boom can still cross a corner on its way between two individually clear positions.
      this.protect(this.shownAim,this.shownEye,false);
      cam.position.copy(this.shownEye);cam.lookAt(this.shownAim);cam.rotateZ(this.roll);
      this.shownRotation.copy(cam.quaternion);this.shownFov=T.MathUtils.lerp(this.shownFov,this.fov,cut?1:ease(12,dt));
      if(this.kickAge<.24&&this.kick>0){
        cam.quaternion.copy(this.shownRotation);
        cam.translateX(this.kick*(1-this.kickAge/.24)**2*Math.cos(this.kickAge*85));
        cam.translateY(this.kick*.5*(1-this.kickAge/.24)**2*Math.sin(this.kickAge*74));
        this.kickAge+=dt;
        this.apply(cam.position,this.shownRotation,this.shownFov);this.hasFrame=true;return;
      }
    }
    this.apply(this.shownEye,this.shownRotation,this.shownFov);this.hasFrame=true;
  }
}
