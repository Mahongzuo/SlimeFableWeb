import {isSelfSkill} from '../../slime/combat';
import {SkillRuntime,type SkillSlot} from '../../slime/skills';
import type {Vec} from '../../slime/types';

export const duelHealth=160;
const order:SkillSlot[]=['E','R','Q'];

/** Cycle when an action is available. A missing sight line never consumes energy. */
export function nextDuelSkill(runtime:SkillRuntime,element:number,distance:number,visible:boolean,turn:number){
  if(!visible)return null;
  for(let i=0;i<order.length;i++){
    const slot=order[(turn+i)%order.length],check=runtime.canCast(element,slot);
    if(check.ok&&distance<=(isSelfSkill(check.def)?check.def.radius:check.def.range))return slot;
  }
  return null;
}

/** Physical Q traces one committed ground segment; both ends can be dodged. */
export function cutConnects(a:Vec,b:Vec,point:Vec){
  const dx=b[0]-a[0],dz=b[2]-a[2];
  const t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[2]-a[2])*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(point[0]-a[0]-dx*t,point[2]-a[2]-dz*t)<.86&&point[1]<2;
}
