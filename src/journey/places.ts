import type {Vec} from '../slime/types';
import type {Project} from './state';
import {inland} from '../world/map';
const site=(x:number,z:number):Vec=>[x,inland(x,z),z];
// Public pavilion, kitchen, swing meadow, willow bank, launch pad and festival lawn.
export const pads:Record<Project,Vec>={porch:site(3,26.95),market:site(.4,36.6),park:site(-6.8,66),music:site(-2,9.6),sky:[18.95,.21,-19.7],fair:site(8.5,60.5)};
const defaults={...pads};
export function clearSites(occupied:(x:number,z:number)=>boolean){
  for(const id of ['market','park','fair'] as const){
    pads[id]=defaults[id];
    const [x,,z]=defaults[id];
    if(!occupied(x,z))continue;
    for(let i=0;i<80;i++){
      const a=i*2.4,r=1.6+.07*i,u=x+r*Math.cos(a),v=z+r*Math.sin(a);
      if(v>=33&&!occupied(u,v)){pads[id]=site(u,v);break}
    }
  }
}
export const path:Vec[]=[pads.porch,[5.6,0,21.1],[4.6,0,16.8],[6.9,0,15.4],pads.porch];
// Walk past the east end of the raised flower bed before turning to the pavilion.
export const bend:Vec=[5.1,0,24.3];
export function windTarget(step:number,[x,,z]:Vec):Vec{
  if((step===0||step===4)&&z<24.5&&x<4.6&&Math.hypot(x-bend[0],z-bend[2])>1.24)return bend;
  return path[step];
}
export const caches:Vec[]=[[8.1,0,19],[6.5,0,13.2],[12.5,0,17.6]];
export const reach=(p:Project)=>p==='fair'||p==='sky'?1.55:1.85;
