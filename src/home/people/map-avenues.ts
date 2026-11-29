import quay from './map-quay.json';
import {toWorld,maps} from '../islands/outer/maps';
import {centres,type OuterId} from './locations';
import {type Vec} from '../../slime/types';
type CentreLine=[number,number][];
// Authored axes of the bridges and flights. The landings between these points
// follow the original city's walking route, including its turns at the quay.
const lines:Partial<Record<OuterId,CentreLine>>={
  atlantis:[...(quay as CentreLine),[0,415],[0,130],[0,93],[0,57],[0,52]],
  cangque:[[-1,476],[0,473],[0,451],[0,420],[0,265],[0,231],[0,226],[0,198],[0,189],[0,171],[0,155],[0,120]],
};
export interface Along {distance:number;index:number;point:Vec}
export function nearestOn(p:Vec,path:Vec[]):Along{
  let distance=Infinity,index=0,point=path[0];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[2]-a[2],d=dx*dx+dz*dz;
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(d||1)));
    const here:Vec=[a[0]+dx*t,a[1]+(b[1]-a[1])*t,a[2]+dz*t],gap=Math.hypot(p[0]-here[0],p[2]-here[2]);
    if(gap<distance){distance=gap;index=i-1+t;point=here;}
  }
  return {distance,index,point};
}
export function avenue(region:OuterId,height:(x:number,z:number)=>number|null):Vec[]{
  const source=lines[region];if(!source)return [];
  const line:Vec[]=[],vertices=source.map(([x,z])=>region==='atlantis'?toWorld(maps[0],x,0,z):[x,0,z+centres.cangque[1]] as Vec);
  for(let i=1;i<vertices.length;i++){
    const a=vertices[i-1],b=vertices[i],count=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/2);
    for(let j=i===1?0:1;j<=count;j++){
      const t=j/count,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t;
      line.push([x,height(x,z)??line.at(-1)?.[1]??9.62,z]);
    }
  }
  return line;
}

