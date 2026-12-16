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
  1:{gather:[-.14,-.28,.21],release:[.58,.32,-.16],lean:.28,lift:.15,flatten:.33},
  3:{gather:[-.22,-.25,-.15],release:[.21,.62,.14],lean:.13,lift:.22,flatten:.25},
  5:{gather:[.27,-.36,.30],release:[.57,.16,.26],lean:.29,lift:.14,flatten:.39},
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

export function startCastMotion(element:number,slot:SkillSlot,forward:Vec,resonant=false):CastMotion|undefined {
  if(!resonant&&element%2)return;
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
  const beatCount=element===3&&slot==='Q'?5:slot==='R'?2:1;
  const wave=Math.sin(Math.PI*beatCount*age/(burstAt+beat.settle));
  const expand=(slot==='Q'?.22:slot==='R'?.1:0)*release;
  return {active:true,forward,light:gather*.63+release*(.78+.22*Math.abs(wave)),
    twist:wave*(gather+release)*(element===1?.92:slot==='R'?.56:.18),stretch:[
    1+expand+profile.gather[0]*gather+profile.release[0]*release,
    1+profile.gather[1]*gather+(profile.release[1]+lift)*release,
    1+expand+profile.gather[2]*gather+profile.release[2]*release,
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
    light:.54*breathe,twist:Math.sin(age*9)*.29*held,flatten:profile.flatten*breathe*.35,pulse:.22*breathe,
    lean:profile.lean*breathe*(element===4?-.45:.72),lift:profile.lift*breathe*(element===4?-.30:.36)};
}
