import type {Vec} from './types';
import type {CollisionWorld} from './world';

export const pursuitReach=3.6;
export const meleeReach=(el:number)=>el===1?5.2:el===3?5.8:el===5?4.2:pursuitReach;
const contactGap=.82;

/** Sample support along the whole assisted step so a far bank cannot conceal a narrow gap. */
export function safeAttackTravel(world:CollisionWorld,start:Vec,dx:number,dz:number,grounded:boolean):Vec {
  const steps=Math.ceil(Math.hypot(dx,dz)/.15);
  let foot=start;
  let support=world.support(start[0],start[2],start[1]+.15,true);
  for(let i=0;i<steps;i++){
    const moved=world.moveCapsule(foot,[dx/steps,0,dz/steps],.22,.52);
    const next=moved.position;
    const floor=world.support(next[0],next[2],foot[1],true);
    const water=world.fluid(next[0],next[2]);
    if(floor===null||water!==null&&water-floor>.34||grounded&&(foot[1]-floor>.34||floor-foot[1]>.34))break;
    if(!grounded&&support!==null&&Math.abs(support-floor)>.52)break;
    support=floor;
    if(grounded)next[1]=floor;
    foot=next;
    if(moved.squeezed)break;
  }
  return foot;
}

export interface Pursuit {
  origin:Vec; forward:Vec; side:number; element:number; reach:number;
}

export function startPursuit(origin:Vec,forward:Vec,distance:number,element:number,step:number):Pursuit {
  return {origin:[...origin],forward:[...forward],element,side:element===3?(step===0?Math.max(0,Math.min(1,(distance-pursuitReach)/1.2)):step%2?-1:1):element===1?(step%2?-1:1)*Math.min(.46,Math.max(0,distance-contactGap)*.2):0,reach:meleeReach(element)};
}

/** Author the approach in attack time, reaching the contact ring on the first damaging frame. */
export function pursuitStep(world:CollisionWorld,motion:Pursuit,position:Vec,target:Vec,progress:number):Vec {
  const dx=target[0]-motion.origin[0],dz=target[2]-motion.origin[2],gap=Math.hypot(dx,dz);
  if(gap>motion.reach+.5||Math.abs(target[1]-position[1])>=1||gap<.001)return position;
  const u=Math.min(1,Math.max(0,progress));
  const travel=motion.element===5?Math.max(0,(u-.26)/.74)**1.35:motion.element===3?1-(1-u)**2:u*u*(3-2*u);
  const closing=Math.min(motion.reach-contactGap,Math.max(0,gap-contactGap))*travel;
  const side=motion.element===3?motion.side*.27*Math.min(1,Math.max(0,gap-contactGap)/1.2)*(1-Math.abs(2*u-1)):motion.side*Math.sin(Math.PI*u);
  const x=motion.origin[0]+(dx*closing+dz*side)/gap;
  const z=motion.origin[2]+(dz*closing-dx*side)/gap;
  return safeAttackTravel(world,position,x-position[0],z-position[2],true);
}
