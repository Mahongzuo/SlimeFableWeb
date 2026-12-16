import {MathUtils, Object3D, Quaternion, Vector3} from 'three';

const up = new Vector3(0, 1, 0);
const wrap = (a:number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (t:number) => MathUtils.smoothstep(t, 0, 1);

// The three visitors have different leg lengths. Solve the knee from the
// sampled idle pose, keeping the supporting ankle in place through each step.
class StepLeg {
  private thigh:Object3D;
  private shin:Object3D;
  private foot:Object3D;
  private start = new Vector3();
  private goal = new Vector3();
  private hip = new Vector3();
  private knee = new Vector3();
  private ankle = new Vector3();
  private axis = new Vector3();
  private bend = new Vector3();
  private from = new Vector3();
  private to = new Vector3();
  private parent = new Quaternion();
  private delta = new Quaternion();
  private facing = new Quaternion();
  private rest = new Quaternion();

  constructor(model:Object3D, side:'Left'|'Right') {
    const name = 'mixamorig'+side;
    this.thigh = model.getObjectByName(name+'UpLeg')!;
    this.shin = model.getObjectByName(name+'Leg')!;
    this.foot = model.getObjectByName(name+'Foot')!;
  }

  plant(origin:Vector3) {
    this.foot.getWorldPosition(this.start).sub(origin);
    this.foot.getWorldQuaternion(this.rest);
  }

  private aim(bone:Object3D, pivot:Vector3, from:Vector3, to:Vector3) {
    bone.parent!.getWorldQuaternion(this.parent).invert();
    this.from.subVectors(from,pivot).normalize().applyQuaternion(this.parent);
    this.to.subVectors(to,pivot).normalize().applyQuaternion(this.parent);
    bone.quaternion.premultiply(this.delta.setFromUnitVectors(this.from,this.to));
  }

  step(root:Object3D, turn:number, phase:number, release:number, height:number) {
    const angle = turn*smooth(phase);
    this.goal.copy(this.start).applyAxisAngle(up,angle).add(root.position);
    const lift = Math.sin(Math.PI*phase);
    this.goal.y += lift*lift*height;
    this.facing.setFromAxisAngle(up,angle).multiply(this.rest);
    this.thigh.getWorldPosition(this.hip);
    this.shin.getWorldPosition(this.knee);
    this.foot.getWorldPosition(this.ankle);
    // Blend back to the breathing loop as the trailing foot settles.
    this.goal.lerp(this.ankle,release);
    this.facing.slerp(this.foot.getWorldQuaternion(this.parent),release);
    const a = this.hip.distanceTo(this.knee), b = this.knee.distanceTo(this.ankle);
    this.axis.subVectors(this.goal,this.hip);
    const d = MathUtils.clamp(this.axis.length(), Math.abs(a-b)+1e-5, a+b);
    this.axis.normalize();
    const along = (a*a - b*b + d*d)/(2*d);
    this.bend.set(0,0,1).applyQuaternion(root.quaternion).projectOnPlane(this.axis).normalize();
    this.bend.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(this.axis,along).add(this.hip);
    this.aim(this.thigh,this.hip,this.knee,this.bend);
    this.shin.getWorldPosition(this.knee);
    this.foot.getWorldPosition(this.ankle);
    this.aim(this.shin,this.knee,this.ankle,this.goal);
    this.foot.quaternion.copy(this.shin.getWorldQuaternion(this.parent).invert()).multiply(this.facing);
  }
}

/** Applied after MixamoIdle only. One committed pair of steps at a time,
 * so crossing behind a visitor never reverses a foot in mid-air. */
export class StandingTurn {
  private left:StepLeg;
  private right:StepLeg;
  private chest:Object3D;
  private head:Object3D;
  private elapsed = 0;
  private start = 0;
  private angle = 0;
  private gaze = 0;

  constructor(model:Object3D) {
    this.left = new StepLeg(model,'Left');
    this.right = new StepLeg(model,'Right');
    this.chest = model.getObjectByName('mixamorigSpine2')!;
    this.head = model.getObjectByName('mixamorigHead')!;
  }

  update(root:Object3D, body:Object3D, dt:number, target:number|null) {
    if (dt<=0) return;
    const error = target===null ? 0 : wrap(target-root.rotation.y);
    if (!this.angle && Math.abs(error)>.32) {
      this.start = root.rotation.y;
      this.angle = Math.sign(error)*Math.min(Math.abs(error),Math.PI/3);
      this.elapsed = 0;
      this.left.plant(root.position);
      this.right.plant(root.position);
    }
    const look = this.angle && Math.abs(error)>Math.PI-.2 ? this.angle : error;
    this.gaze += (MathUtils.clamp(look,-.36,.36)-this.gaze)*(1-Math.exp(-dt*12));
    this.chest.rotateY(this.gaze*.32);
    this.head.rotateY(this.gaze*.68);
    if (!this.angle) return;

    this.elapsed += Math.min(dt,.06);
    const t = Math.min(1,this.elapsed/(.32+.14*Math.abs(this.angle)));
    const turn = this.angle;
    root.rotation.y = this.start + turn*smooth((t-.08)/.86);
    if (t===1) { this.angle = 0; return; }

    const first = Math.min(1,t*2), second = Math.max(0,t*2-1);
    const shift = Math.sin(2*Math.PI*t);
    body.position.x -= Math.sign(turn)*.026*shift;
    body.position.y -= .032*Math.sin(Math.PI*t);
    const release = smooth((t-.82)/.18);
    const height = .065+.045*Math.abs(turn);
    this.left.step(root,turn,turn>0 ? first : second,release,height);
    this.right.step(root,turn,turn>0 ? second : first,release,height);
  }
}
