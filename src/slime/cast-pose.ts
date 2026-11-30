import type {SkillSlot} from './skills';
import {smooth, type Pose, type Vec} from './types';

interface CastProfile {
  gather: Vec;
  release: Vec;
  lean: number;
  lift: number;
  flatten: number;
}

const profiles:Partial<Record<number,CastProfile>>={
  // Water swells and rolls forward, fire coils and springs, dark draws in then rises.
  0:{gather:[.16,.08,.24],release:[.48,.24,.12],lean:.23,lift:.17,flatten:.13},
  2:{gather:[.25,-.23,.18],release:[.62,.34,-.08],lean:.30,lift:.23,flatten:.28},
  4:{gather:[-.17,-.24,-.13],release:[.25,.58,.21],lean:.19,lift:.25,flatten:.21},
};

const timing:Record<SkillSlot,{gather:number;release:number;settle:number;force:number}>={
  E:{gather:.085,release:.075,settle:.21,force:1},
  R:{gather:.12,release:.09,settle:.26,force:1.05},
  Q:{gather:.17,release:.11,settle:.34,force:1.17},
};

export interface CastMotion {element:number;slot:SkillSlot;forward:Vec;age:number}

export function startCastMotion(element:number,slot:SkillSlot,forward:Vec):CastMotion|undefined {
  if(profiles[element])return {element,slot,forward:[...forward],age:0};
}

export function skillCastPose({element,slot,forward,age}:CastMotion):Pose|undefined {
  const profile=profiles[element],beat=timing[slot];
  const burstAt=beat.gather+beat.release;
  if(!profile||age>=burstAt+beat.settle)return;
  const burst=smooth((age-beat.gather)/beat.release);
  const gather=smooth(age/beat.gather)*(1-burst);
  const release=burst*(1-smooth((age-burstAt)/beat.settle))*beat.force;
  const lift=slot==='Q'?.12:0;
  return {active:true,forward,stretch:[
    1+profile.gather[0]*gather+profile.release[0]*release,
    1+profile.gather[1]*gather+(profile.release[1]+lift)*release,
    1+profile.gather[2]*gather+profile.release[2]*release,
  ],flatten:profile.flatten*gather,pulse:.55*release,
    lean:profile.lean*(release-.40*gather),lift:profile.lift*(release-.55*gather)};
}

export function channelCastPose(element:number,age:number,forward:Vec):Pose|undefined {
  const profile=profiles[element];
  if(!profile)return;
  const held=smooth(age/.18);
  const breathe=(.8+.2*Math.sin(age*12))*held;
  const [x,y,z]=element===4?profile.gather:profile.release;
  return {active:true,forward,stretch:[1+x*breathe*.65,1+y*breathe*.65,1+z*breathe*.65],
    flatten:profile.flatten*breathe*.35,pulse:.22*breathe,
    lean:profile.lean*breathe*(element===4?-.45:.72),lift:profile.lift*breathe*(element===4?-.30:.36)};
}
