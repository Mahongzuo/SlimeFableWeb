import { perform,scores } from "./enemy-choreography.js";

import { createFootwork } from "./character-footwork.js";

const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>{t=clamp(t); return t*t*(3-2*t);};
// Right arm, left arm, spine twist and pitch at the held pose and at contact.
const poses={
  crown:   [[-.36,.42,-1.03,-.36,-.42,1.03,0,-.18],[.26,-.36,-.47,.26,.36,.47,.12,.19]],
  thrust:  [[.12,-.62,.97,-.17,-.66,.24,-.47,-.11],[-.26,1.23,-.24,.21,.28,-.68,.34,.32]],
};

export function enemyAnimator(actor, scene) {
  const feet=createFootwork(actor.model);
  function animate(s,dt){
    feet.restore();
    const {cast}=s.challenge;
    let pitch=0, roll=0, twist=0, height=0;
    let sample;
    let gesture={RightArm:[0,.08,.51],LeftArm:[0,-.08,-.51]};
    let step=0;
    if(cast && scores[cast.move.motif]){
      ({pitch,roll,twist,height,sample,gesture,step}=perform(cast));
    }else if(cast){
      const {t,beats,move,duration}=cast;
      let index=beats.findIndex(v=>v>=t);
      if(index<0)index=beats.length-1;
      if(index>0 && t-beats[index-1]<.19)index--;
      const at=beats[index], prev=index?beats[index-1]:0;
      const wind=smooth((t-prev)/Math.max(.1,at-prev-.10));
      const snap=smooth((t-at+.115)/.14);
      const tail=1-smooth((t-beats.at(-1)-.13)/(duration-beats.at(-1)-.13));
      const [start,end]=poses[move.gesture];
      const value=i=>(start[i]*wind*(1-snap)+end[i]*snap)*tail;
      const off=(index%2?-.16:.16)*wind;
      gesture={
        RightArm:[value(0),value(1)+off,value(2)],LeftArm:[value(3),value(4),value(5)-off],
        RightForeArm:[-.15*wind,.58*wind*(1-snap)+.18*tail,.21*value(2)],
        LeftForeArm:[-.08*wind,-.48*wind*(1-snap),.23*value(5)],
        Spine2:[value(7)*.6,value(6)*.72,off*.3],
        Head:[-.32*value(7),-.28*value(6),off*.2],
        RightHand:[.23*wind,-.14*snap,.19*value(2)],
        LeftHand:[-.16*wind,.11*snap,-.19*value(5)],
      };
      pitch=value(7)*.6;twist=value(6)*.28;roll=off*.13;
      if(s.challenge.key==="phoebe"){
        const base=move.gesture==="thrust"?7.58:5.02+(index%3)*.68;
        sample=base+.13*wind+.48*snap;
      }else sample=.18+.38*wind+.75*snap;
    }
    actor.pose(sample,dt,0,0,gesture);
    actor.root.position.set(0,height,0);actor.root.rotation.set(pitch,twist,roll,"YXZ");
    for(const [i,leg] of feet.legs.entries()){
      leg.offsetX=i?Math.min(0,step):Math.max(0,step);
      leg.offsetZ=leg.lift=0;
    }
    feet.plant(scene,0,0,0);
  }
  return {animate,restore:feet.restore};
}
