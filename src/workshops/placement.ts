import {findStand} from '../world-atlas/goods/stand';
import {workRoutes,islandWorksites} from '../../content/workshops/routes';
import {BUILD_ITEMS} from '../home/build-catalog';
import {propDimensions} from '../home/studio/model-catalog';
import type {DistrictHome} from '../world-atlas/gameplay/home';
import type {OuterId} from '../home/people/locations';
import type {PlacedProp} from '../life/state';
import type {Vec} from '../slime/types';
import type {CollisionWorld} from '../slime/world';
import type {Ground} from './field';
const offsets=[[0,-1.05],[0,0],[3.4,1.1],[-3.4,1.1]];
function buildingFootprints(placed:readonly PlacedProp[]){
  const footprints=placed.map(p=>{const model=propDimensions(BUILD_ITEMS[p.itemId]??{width:2,depth:2},p);
    return {x:p.x,z:p.z,yaw:p.yaw,halfX:model.width/2,halfZ:model.depth/2};});
  return (x:number,z:number)=>footprints.some(p=>{const dx=x-p.x,dz=z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    return Math.abs(c*dx-s*dz)<p.halfX+4.5&&Math.abs(s*dx+c*dz)<p.halfZ+4.5;});
}
export function atlasGround(d:DistrictHome):Ground{
  const {t}=d,sites=t.sites.filter(s=>s.valid),main=sites.find(s=>s.p.kind==='main')??sites[0];
  const occupied=[...d.goods.entries,...d.residents.entries,...(d.plot?[d.plot]:[])].map(p=>({x:p.x,z:p.z}));
  const built=buildingFootprints(d.data.home.placed);
  const distance=(x:{x:number;z:number},y:{x:number;z:number})=>Math.hypot(x.x-y.x,x.z-y.z);
  const sights=sites.filter(s=>s.p.kind==='poi');
  // Favour an underserved landmark within one continuous walking outing.
  const gap=(s:typeof main)=>Math.min(...occupied.map(o=>distance(s,o)),240)-Math.max(0,distance(main,s)-330)*1.7;
  const goal=sights.sort((a,b)=>gap(b)-gap(a))[0]??sites.at(-1)!;
  const length=Math.max(distance(main,goal),1),centres:(Vec|undefined)[]=[];
  const routeLength=Math.min(length,318),walked=workRoutes[t.r.id.split('/').pop()!]?.stations??[];
  for(const [i,along] of [16,routeLength*.37,routeLength*.72,routeLength].entries()){
    const x=main.x+(goal.x-main.x)*along/length,z=main.z+(goal.z-main.z)*along/length;
    const allowed=(u:number,y:number,v:number)=>{
      if(centres.some(p=>p&&Math.hypot(p[0]-u,p[2]-v)<12)||walked.some((p,j)=>p&&j!==i&&Math.hypot(p[0]-u,p[2]-v)<12))return false;
      if(built(u,v)||d.plot&&Math.hypot(u-d.plot.x,v-d.plot.z)<14)return false;
      return ![...t.r.boxes,...t.orchard].some(b=>b.min[1]<y+2&&b.max[1]>y+.36&&u>b.min[0]-4.5&&u<b.max[0]+4.5&&v>b.min[2]-4.5&&v<b.max[2]+4.5);
    };
    const fixed=walked[i];
    // Authored points passed the real walker, water, old exhibits and footprint probes.
    // A player's saved house, planting bed or selected clearing can still displace them.
    const available=fixed&&!built(fixed[0],fixed[2])&&
      !(d.plot&&Math.hypot(d.plot.x-fixed[0],d.plot.z-fixed[2])<8)&&!d.patches.some(p=>Math.hypot(p.position[0]-fixed[0],p.position[2]-fixed[2])<p.radius+3);
    const result=available?fixed:findStand(d,fixed?.[0]??x,fixed?.[2]??z,51+i,occupied,allowed,7)??findStand(d,main.x,main.z,113+i,occupied,allowed,7);
    if(!result){centres.push(undefined);continue;}
    const center:Vec=[result[0],result[1],result[2]];centres.push(center);occupied.push({x:center[0],z:center[2]});
  }
  const taken:Vec[][]=centres.map(()=>[]);
  return (i,slot)=>{
    const centre=centres[i];if(!centre)return;
    const [cx,cy,cz]=centre,[dx,dz]=offsets[slot+1];
    for(let a=0;a<24;a++){
      const r=a*Math.PI/12,x=cx+dx*Math.cos(r)-dz*Math.sin(r),z=cz+dx*Math.sin(r)+dz*Math.cos(r),y=t.top(x,z,t.height(x,z),850);
      if(Math.abs(y-cy)>.6||(t.water(x,z)??-Infinity)>y-.12||t.trees(x,z,.85).length||taken[i].some(v=>Math.hypot(v[0]-x,v[2]-z)<.9))continue;
      const p:Vec=[x,y,z];taken[i].push(p);return p;
    }
    return [cx+dx,t.height(cx+dx,cz+dz),cz+dz];
  };
}
export function outerGround(area:OuterId,world:CollisionWorld,visitors:Vec[],placed:readonly PlacedProp[]=[]):Ground{
  const plan=islandWorksites[area],built=buildingFootprints(placed);
  const fixed=Object.values(plan).flatMap(site=>Object.values(site)),moved:Vec[]=[];
  const free=([x,y,z]:Vec)=>!built(x,z)&&!visitors.some(q=>Math.abs(q[1]-y)<2.4&&Math.hypot(q[0]-x,q[2]-z)<1.7);
  return (site,slot)=>{
    const point=plan[site][slot];
    if(free(point))return point;
    for(let n=0;n<180;n++){
      const a=n*2.39996,r=4+Math.sqrt(n)*1.4,x=point[0]+r*Math.cos(a),z=point[2]+r*Math.sin(a);
      const y=world.support(x,z,point[1]+1.2,true);
      if(y===null||Math.abs(y-point[1])>.9||(world.fluid(x,z)??-Infinity)>y-.12)continue;
      const candidate:Vec=[x,y,z];
      if(!free(candidate)||[...fixed,...moved].some(q=>Math.hypot(q[0]-x,q[2]-z)<2.5))continue;
      moved.push(candidate);return candidate;
    }
  };
}
