import {glassMaps,lanes} from '../glass/sites';
import atlantis from '../atlantis/placement.json';
import harbors from '../four-harbors/placement.json';
import cangque from '../cangque/placement.json';
import {SEA_LEVEL} from '../../layout';
import type {Vec} from '../../../slime/types';

export const maps=[{...atlantis,name:'亚特兰蒂斯',port:'南港'},{...harbors,name:'四津岛',port:'东钟港'}];
export const voyageMaps=[...maps,...glassMaps];
export type SiteMap=typeof maps[number];
export type VoyageMap=typeof voyageMaps[number];
export function toWorld(m:VoyageMap,x:number,y:number,z:number):Vec{
  const c=Math.cos(m.yaw),s=Math.sin(m.yaw);
  return [m.center[0]+x*c+z*s,y+SEA_LEVEL,m.center[1]-x*s+z*c];
}
export function toLocal(m:VoyageMap,x:number,z:number){
  const c=Math.cos(m.yaw),s=Math.sin(m.yaw),dx=x-m.center[0],dz=z-m.center[1];
  return [dx*c-dz*s,dx*s+dz*c];
}
export function coastMargin(m:VoyageMap,x:number,z:number){
  const [a,b]=toLocal(m,x,z),t=(Math.atan2(b,a)/(2*Math.PI)+1)%1*m.shore.length,i=Math.floor(t);
  return Math.hypot(a,b)-(m.shore[i]*(1+i-t)+m.shore[(i+1)%m.shore.length]*(t-i));
}
const outboundLanes=[[[0,-165],[335,-210],[397,75],[397,387],[609,609]],[[0,-165],[-370,-190],[-825,-120],[-1134,0]]];
outboundLanes.push(...Object.values(lanes));
export function outerReserve(x:number,z:number){
  for(const lane of outboundLanes)for(let j=1;j<lane.length;j++){
    const [a,b]=lane[j-1],[c,d]=lane[j],dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    if(Math.hypot(x-a-t*dx,z-b-t*dz)<100)return true;
  }
  return voyageMaps.some(m=>{
    if(coastMargin(m,x,z)<200)return true;
    const [a,b]=toLocal(m,x,z);
    if(m.id==='four-harbors'&&((Math.abs(a)<160&&Math.abs(b)<2100)||(Math.abs(b)<160&&Math.abs(a)<2100)))return true;
    const [bx,,bz]=toWorld(m,m.berth[0],0,m.berth[1]),t=Math.min(1,Math.max(0,(x*bx+z*bz)/(bx*bx+bz*bz)));
    return Math.hypot(x-t*bx,z-t*bz)<145;
  });
}
export function islandLookAt(x:number,z:number){
 const north=1-smooth(-1500,-700,z);
 return Math.max(north,...voyageMaps.map(m=>(m.id==='atlantis'?1:.96)*(1-smooth(160,770,coastMargin(m,x,z)))));
}
/** Strength of source-style daylight grading around each imported city. */
export function islandDayGrade(x:number,z:number){
 return Math.max(
  1-smooth(420,800,Math.hypot(x-maps[0].center[0],z-maps[0].center[1])),
  .74*(1-smooth(400,750,Math.hypot(x-maps[1].center[0],z-maps[1].center[1]))),
  .54*(1-smooth(340,690,Math.hypot(x,z-cangque.z))),
 );
}
function smooth(a:number,b:number,x:number){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}

