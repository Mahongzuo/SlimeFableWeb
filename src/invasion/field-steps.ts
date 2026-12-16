import {Object3D,Quaternion,Vector3,MathUtils} from 'three';

const v=()=>new Vector3();
const delta=new Quaternion(),inverse=new Quaternion(),from=v(),to=v(),axis=v(),bend=v(),hip=v(),knee=v(),end=v();
function aim(bone:Object3D,pivot:Vector3,old:Vector3,goal:Vector3){
  bone.parent!.getWorldQuaternion(inverse).invert();
  from.subVectors(old,pivot).normalize().applyQuaternion(inverse);
  to.subVectors(goal,pivot).normalize().applyQuaternion(inverse);
  bone.quaternion.premultiply(delta.setFromUnitVectors(from,to));
}

class Foot {
  readonly rest=v();
  readonly pole=v();
  readonly source=v();
  readonly goal=v();
  readonly previous=v();
  readonly neutral=v();
  readonly rotation=new Quaternion();
  readonly planted=new Quaternion();
  readonly upper:Object3D;
  readonly lower:Object3D;
  readonly length:number;
  readonly reach:number;
  readonly group:number;
  constructor(readonly foot:Object3D){
    // Hocks and mantis tarsi have an extra link. Keep that link's
    // authored rotation and solve around the actual weight-bearing joint.
    const parent=foot.parent!,grand=parent.parent!;
    this.upper=grand.parent!.name==='B'?grand:grand.parent!;
    this.lower=foot.name.startsWith('paw')?grand:parent;
    this.upper.getWorldPosition(hip);
    this.lower.getWorldPosition(knee);
    foot.getWorldPosition(this.rest);
    foot.getWorldQuaternion(this.rotation);
    this.length=hip.distanceTo(knee)+knee.distanceTo(this.rest);
    this.reach=Math.hypot(this.rest.x,this.rest.z);
    this.pole.subVectors(knee,hip).projectOnPlane(axis.subVectors(this.rest,hip).normalize()).normalize();
    this.group=(Number(foot.name.includes('-'))+Number(foot.name.match(/_(\d+)/)?.[1]??0))%2;
  }
  readonly startRotation=new Quaternion();
  private upperClip=new Quaternion();
  private lowerClip=new Quaternion();
  private footClip=new Quaternion();
  restore(){
    this.upper.quaternion.copy(this.upperClip);
    this.lower.quaternion.copy(this.lowerClip);
    this.foot.quaternion.copy(this.footClip);
  }
  solve(root:Object3D,swing:number){
    this.upperClip.copy(this.upper.quaternion);
    this.lowerClip.copy(this.lower.quaternion);
    this.footClip.copy(this.foot.quaternion);
    this.upper.getWorldPosition(hip);
    this.lower.getWorldPosition(knee);
    this.foot.getWorldPosition(end);
    const a=knee.distanceTo(hip),b=knee.distanceTo(end);
    axis.subVectors(this.goal,hip);
    const d=MathUtils.clamp(axis.length(),Math.abs(a-b)+.0001,a+b);
    axis.normalize();
    const along=(a*a-b*b+d*d)/(2*d);
    bend.copy(this.pole).transformDirection(root.matrixWorld).projectOnPlane(axis).normalize()
      .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along).add(hip);
    aim(this.upper,hip,knee,bend);
    this.lower.getWorldPosition(knee);
    this.foot.getWorldPosition(end);
    aim(this.lower,knee,end,this.goal);
    if(swing>0)this.planted.slerpQuaternions(this.startRotation,root.getWorldQuaternion(delta).multiply(this.rotation),swing);
    this.foot.parent!.getWorldQuaternion(inverse).invert();
    this.foot.quaternion.copy(inverse).multiply(this.planted);
  }
}

/** Plant alternating pairs in scene space. The moving rest pose includes
 * actual lateral travel and rotation about the body, even during Alert. */
export class FieldSteps {
  readonly feet:Foot[]=[];
  private travel=0;
  private group=0;
  private initialized=false;
  private last=v();
  private heading=new Quaternion();
  private stride=1;
  private radius=0;
  private idle=0;
  private body?:Object3D;
  private restHeight=0;
  constructor(model:Object3D){
    this.body=model.getObjectByName('B');
    this.restHeight=this.body?.position.z??0;
    model.updateMatrixWorld(true);
    model.traverse(o=>{
      if(!/^(leg-?1_\d+f|paw-?1_\d+|foot-?1)$/.test(o.name))return;
      const foot=new Foot(o);
      if(foot.rest.y>.26||foot.rest.y<-.12||foot.length<.15)return;
      this.feet.push(foot);
      this.stride=Math.min(this.stride,foot.length*.89);
      this.radius=Math.max(this.radius,foot.reach);
    });
  }
  private clipHeight=0;
  private applied=false;
  private up=v();
  // The mixer may skip constant tracks. Always give it the original pose.
  restore(){
    if(!this.applied)return;
    for(const foot of this.feet)foot.restore();
    if(this.body)this.body.position.z=this.clipHeight;
    this.applied=false;
  }
  reset(){this.initialized=false}
  update(root:Object3D,motion:string,dt:number){
    if(!this.feet.length)return;
    if(!/^(Walk|Run|Patrol|Feed|Alert)$/.test(motion)||dt<=0){
      this.reset();return;
    }
    // The planet can move and rotate the tangent frame beneath the actor.
    // Measure motion in the same world coordinates as the planted feet.
    root.updateWorldMatrix(true,false);
    root.matrixWorld.decompose(from,delta,to);
    const scale=to.x;
    const moved=from.distanceTo(this.last)/scale+delta.angleTo(this.heading)*this.radius;
    this.last.copy(from);
    this.heading.copy(delta);
    const reset=!this.initialized||moved>Math.max(.6,dt*10);
    this.initialized=true;
    if(reset){this.travel=0;this.idle=0}
    const still=reset||moved<.0005;
    const transition=still!==(this.idle>0);
    this.idle=still?this.idle+dt:0;
    if(this.idle>.3)return;
    if(transition&&!still)this.travel=0;
    this.applied=true;
    this.up.set(0,1,0).transformDirection(root.matrixWorld);
    // Blender local Z is up. Preserve clearance for the load-bearing knee.
    if(this.body){
      this.clipHeight=this.body.position.z;
      const h=this.clipHeight-this.restHeight;
      if(this.restHeight>0)this.body.position.z-=(Math.max(0,h)*.96+this.stride*.075)*(1-this.idle/.3);
    }
    const half=Math.max(.21,this.stride*.5);
    const advance=still?0:Math.min(.8,moved/half);
    this.travel+=advance;
    const switchFeet=this.travel>=1;
    if(switchFeet){this.travel-=1;this.group=1-this.group}
    for(const foot of this.feet){
      foot.neutral.copy(foot.rest).applyMatrix4(root.matrixWorld);
      if(reset){
        foot.goal.copy(foot.neutral);
        foot.previous.copy(foot.neutral);
        foot.planted.copy(root.getWorldQuaternion(delta)).multiply(foot.rotation);
      }
      const active=foot.group===this.group;
      if(reset||transition||(switchFeet&&active)){
        foot.source.copy(foot.goal);
        foot.startRotation.copy(foot.planted);
      }
      const landing=switchFeet&&!active;
      const t=still?MathUtils.clamp(this.idle/.15-(active?0:1),0,1):landing?1:active?this.travel:0;
      const ease=t*t*(3-2*t);
      if(still){
        // Finish the raised foot, then step the supporting foot back to rest.
        foot.goal.lerpVectors(foot.source,foot.neutral,ease);
        const gap=foot.source.distanceTo(foot.neutral);
        foot.goal.addScaledVector(this.up,Math.sin(t*Math.PI)**2*Math.min(.075*scale,gap*.5));
      }else if(t>0){
        // Predict the landing site. Include fractional overshoot into the next
        // step so that constant-speed travel produces a fixed destination.
        const lead=(landing?0:1)+.5-this.travel;
        to.subVectors(foot.neutral,foot.previous).multiplyScalar(lead/advance)
          .clampLength(0,half*scale*1.5).add(foot.neutral);
        // Cushion the last part of the swing before the planted frame.
        foot.goal.lerpVectors(foot.source,to,ease*(1+.6*(1-ease)));
        foot.goal.addScaledVector(this.up,Math.sin(t*Math.PI)**2*Math.min(.19,foot.length*.22)*scale);
      }
      foot.previous.copy(foot.neutral);
      foot.solve(root,ease);
    }
  }
}
