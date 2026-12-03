import * as T from 'three';

// Directions in the facing frame (+Z forward, -X on the character's right).
// Each key specifies elbow, forearm and the long axis of the held prop.
type V=[number,number,number];
type Key=[V,V,V];
type Stroke=[Key,Key,Key]; // anticipation, contact, follow-through
const low:Key=[[-.5,-1,-.2],[-.3,-1,.25],[-.5,-.15,1]];
const wide:Key=[[-1,-.55,.12],[-.6,-.7,.5],[-1,.13,.38]];
const across:Key=[[-.12,-.55,1],[.56,-.55,1],[1,.12,.52]];
const high:Key=[[-.9,.24,.68],[-.35,.48,1],[-.33,1,.38]];
const thrust:Key=[[-.25,-.28,1],[0,-.16,1],[.08,.02,1]];
const down:Key=[[-.26,-.7,1],[.15,-.8,1],[.22,-.38,1]];
const lift:Key=[[-.48,-.16,1],[.22,.38,1],[.38,1,.75]];
const sword:Record<string,Stroke>={
  slash1:[wide,thrust,across],                  // waist-high sweep
  slash2:[down,[[-.45,-.45,1],[-.42,.08,1],[-.4,.63,1]],high],
  slash3:[low,thrust,[[-.2,-.35,1],[.12,-.35,1],[.12,-.12,1]]],
  slash4:[high,down,across],
};
const staff:Record<string,Stroke>={
  slash1:[low,thrust,down],
  slash2:[across,wide,low],
  slash3:[low,lift,high],
  slash4:[high,down,low],
  light:[low,thrust,down],heavy:[wide,lift,down],
  skill:[wide,lift,low],technique:[low,wide,across],ultimate:[wide,high,lift],
};
const vec=(a:V)=>new T.Vector3(...a).normalize();
function frame(distal:T.Vector3,forward:T.Vector3){
  // The bind arm points along -X. Keep the prop's +Z axis exact.
  const x=distal.clone().negate(),z=forward.clone().normalize();
  const y=new T.Vector3().crossVectors(z,x).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x.crossVectors(y,z),y,z));
}
function key([upper,lower,axis]:Key){
  const elbow=vec(upper),forearm=vec(lower),front=new T.Vector3(0,0,1);
  const arm=frame(elbow,front.clone().addScaledVector(elbow,-front.dot(elbow)));
  const fore=frame(forearm,front.clone().addScaledVector(forearm,-front.dot(forearm)));
  // Bias the knuckles down so a straight extension never flips the wrist.
  const hand=frame(forearm.clone().add(new T.Vector3(0,-1.45,0)),vec(axis));
  return [arm,fore,hand];
}
const bake=(strokes:Record<string,Stroke>)=>new Map(Object.entries(strokes).map(([name,keys])=>[name,keys.map(key)]));
const tracks={phoebe:bake(sword),guardian:bake(staff)};
const rest=key(low),open=key(wide);
export function comboMotion(model:T.Object3D,id:keyof typeof tracks){
  const bones=['RightArm','RightForeArm','RightHand'].map(n=>model.getObjectByName('mixamorig'+n)!);
  const parent=new T.Quaternion(),base=new T.Quaternion(),target=new T.Quaternion(),local=new T.Quaternion();
  return (name:string,t:number,impact:number,duration:number)=>{
    const keys=tracks[id].get(name);
    if(!keys)return;
    const wind=t/impact,after=(t-impact)/(duration-impact);
    const start=wind<1?0:1;
    const u=start===0?T.MathUtils.smootherstep(wind,.32,1):T.MathUtils.smoothstep(after,0,.52);
    // Recover outside the hip. Blending back into the old cinematic wrist
    // track here swings the blade through the torso before locomotion resumes.
    const recover=T.MathUtils.smoothstep(after,.52,1);
    // The second cut ends with the torso turned. Open the elbow before the
    // locomotion blend lowers the hand past the sleeve and hair.
    const end=id==='phoebe'&&name==='slash2'?open:rest;
    model.getWorldQuaternion(base);
    bones[0].parent!.getWorldQuaternion(parent);
    for(let i=0;i<3;i++){
      target.slerpQuaternions(keys[start][i],keys[start+1][i],u).slerp(end[i],recover).premultiply(base);
      local.copy(parent).invert().multiply(target);
      bones[i].quaternion.copy(local);
      parent.multiply(bones[i].quaternion);
    }
  };
}
