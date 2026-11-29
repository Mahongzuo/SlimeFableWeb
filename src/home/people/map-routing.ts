import {HomeRoads,harborSegment} from './map-home-route';
import type {Vec} from '../../slime/types';
import type {CollisionWorld} from '../../slime/world';
import {avenue,nearestOn} from './map-avenues';
import {SEA_LEVEL} from '../layout';
import {centres,galleryRoute,seaLanes,type MapRegion,type OuterId} from './locations';

export const horizontal=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export const length3=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
export const routeLength=(points:Vec[])=>points.reduce((s,p,i)=>s+(i?length3(points[i-1],p):0),0);
export const towards=(a:Vec,b:Vec,t:number):Vec=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
export type RouteJob=Generator<void,Vec[],void>;

export class BakedGround {
  readonly size=641;
  constructor(readonly region:OuterId,readonly heights:Int16Array){}
  surface(x:number,z:number){
    const c=centres[this.region],i=Math.round((x-c[0]+640)/2),j=Math.round((z-c[1]+640)/2);
    if(i<0||i>=this.size||j<0||j>=this.size)return null;
    const h=this.heights[j*this.size+i];
    return h< -3000?null:h/10;
  }
}
class Heap {
  private items:{p:Vec;key:string;f:number;g:number}[]=[];
  get length(){return this.items.length;}
  put(item:typeof this.items[number]){
    const h=this.items;let i=h.length;h.push(item);
    while(i>0){const p=(i-1)>>1;if(h[p].f<=item.f)break;h[i]=h[p];i=p;}
    h[i]=item;
  }
  pop(){
    const h=this.items,first=h[0],last=h.pop()!;
    if(h.length){let i=0;
      while(i*2+1<h.length){let j=i*2+1;if(j+1<h.length&&h[j+1].f<h[j].f)j++;
        if(h[j].f>=last.f)break;h[i]=h[j];i=j;}
      h[i]=last;
    }
    return first;
  }
}
const directions=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,-1],[-1,1]];
interface WalkGrid {
  step:number;ox:number;oz:number;max:number;batch?:number;
  sample:(a:Vec,x:number,z:number)=>Vec|null;
}
function* search(start:Vec,end:Vec,radius:number,grid:WalkGrid):RouteJob {
  const {step,ox,oz,sample}=grid,q=new Heap(),cost=new Map<string,number>(),parent=new Map<string,{key:string;p:Vec}>();
  const id=(x:number,z:number,h:number)=>x+','+z+','+Math.round(h/1.5);
  const sx=Math.round((start[0]-ox)/step),sz=Math.round((start[2]-oz)/step);
  const initial='start';q.put({p:start,key:initial,f:0,g:0});cost.set(initial,0);
  for(let count=0;q.length&&count<grid.max;count++){
    if(count%(grid.batch??8)===0)yield;
    const {key,p,g}=q.pop();if(g!==cost.get(key))continue;
    const distance=horizontal(p,end);
    if(distance<=Math.max(radius,step*1.45)&&Math.abs(p[1]-end[1])<Math.max(1.5,step)){
      const finish=sample(p,end[0],end[2]);
      if(finish||distance<=radius){
        const result:Vec[]=finish?[finish]:[];let at=key,point=p;
        while(at!==initial){result.push(point);const prev=parent.get(at)!;at=prev.key;point=prev.p;}
        result.push(start);result.reverse();return result;
      }
    }
    const cx=key===initial?sx:Math.round((p[0]-ox)/step),cz=key===initial?sz:Math.round((p[2]-oz)/step);
    const direct: (Vec|null)[]=[];
    for(let k=0;k<directions.length;k++){
      const [dx,dz]=directions[k],nx=cx+dx,nz=cz+dz;
      if(k>=4&&(!direct[dx>0?0:2]||!direct[dz>0?1:3]))continue;
      const next=sample(p,ox+nx*step,oz+nz*step);
      if(k<4)direct[k]=next;if(!next)continue;
      const nkey=id(nx,nz,next[1]);
      const ng=g+length3(p,next);if(ng>=(cost.get(nkey)??Infinity)-.0001)continue;
      parent.set(nkey,{key,p});cost.set(nkey,ng);
      q.put({p:next,key:nkey,g:ng,f:ng+horizontal(next,end)*1.13});
    }
  }
  return [];
}
/** Compile short certified detours using the production character collision query. */
export function* collisionRoute(start:Vec,end:Vec,world:CollisionWorld):RouteJob{
  const segment=(p:Vec,x:number,z:number)=>{
    const d=Math.hypot(x-p[0],z-p[2]),n=Math.max(1,Math.ceil(d/.14));let a=p;
    for(let i=1;i<=n;i++){
      const X=p[0]+(x-p[0])*i/n,Z=p[2]+(z-p[2])*i/n;
      const move=world.moveCapsule(a,[X-a[0],0,Z-a[2]]);
      if(Math.hypot(move.position[0]-X,move.position[2]-Z)>.025)return null;
      const h=world.support(X,Z,a[1]+.325,true);
      if(h===null||h<.03||Math.abs(h-a[1])>.36)return null;
      a=[X,h,Z];
    }
    return a;
  };
  return yield* search(start,end,.02,{step:.85,ox:start[0],oz:start[2],sample:segment,max:13000});
}
function galleryIndex(p:Vec){
  if(p[1]<19.1)return -1;
  let best=-1,dist=5;
  for(let i=1;i<galleryRoute.length;i++){
    const a=galleryRoute[i-1],b=galleryRoute[i],delta=b.map((v,k)=>v-a[k]);
    const t=Math.max(0,Math.min(1,delta.reduce((s,v,k)=>s+v*(p[k]-a[k]),0)/delta.reduce((s,v)=>s+v*v,0)));
    const d=length3(towards(a,b,t),p);if(d<dist){dist=d;best=i-1+t;}
  }
  return best;
}
function gallerySegment(p:Vec,q:Vec,start:number,end:number):Vec[]{
  if(start>end)return gallerySegment(q,p,end,start).reverse();
  return [p,...galleryRoute.slice(Math.floor(start)+1,Math.ceil(end)),q];
}
/** Connect arbitrary live positions to the baked network and recheck the selected corridor in the current save. */
export function* homeRoute(start:Vec,end:Vec,radius:number,world:CollisionWorld,roads:HomeRoads):RouteJob{
  const segment=(p:Vec,x:number,z:number)=>harborSegment(world,p,x,z);
  const near=(a:Vec,b:Vec,r:number)=>search(a,b,r,{step:1,ox:a[0],oz:a[2],max:2800,batch:2,sample:segment});
  let first=-1;
  for(const i of roads.nearby(start,6)){
    const p=roads.point(i),hit=segment(start,p[0],p[2]);
    if(hit&&Math.abs(hit[1]-p[1])<.3){first=i;break;}
  }
  const ends=new Map<number,Vec|null>();
  for(const i of roads.nearby(end,Math.max(5,radius+2))){
    const p=roads.point(i);if(Math.abs(p[1]-end[1])>1.4)continue;
    const exact=segment(p,end[0],end[2]);
    if(exact&&Math.abs(exact[1]-end[1])<1.5)ends.set(i,exact);
    else if(horizontal(p,end)<radius-.05)ends.set(i,null);
  }
  const nodes=first>=0&&ends.size?yield* roads.connect(first,new Set(ends.keys())):[];
  if(!nodes.length)return yield* near(start,end,radius);
  const finish=ends.get(nodes.at(-1)!),points=nodes.map(i=>roads.point(i));
  if(finish)points.push(finish);
  const route:Vec[]=[start];
  for(let i=0;i<points.length;){
    yield;
    const last=route.at(-1)!;
    let advanced=false;
    for(let j=Math.min(i+4,points.length-1);j>=i;j--){
      const q=points[j],hit=segment(last,q[0],q[2]);
      if(hit&&Math.abs(hit[1]-q[1])<.28){route.push(hit);i=j+1;advanced=true;break;}
    }
    if(advanced)continue;
    // Moved venues and player-built objects can interrupt the surveyed road. Rejoin beyond the obstruction.
    const join=Math.min(i+8,points.length-1),detour=yield* near(last,points[join],.25);
    if(!detour.length)return yield* near(start,end,radius);
    route.push(...detour.slice(1));i=join+1;
  }
  return route;
}
export function* walkRoute(start:Vec,end:Vec,radius:number,world:CollisionWorld,bake?:BakedGround):RouteJob{
  const a=bake?.region==='four-harbors'?galleryIndex(start):-1,b=bake?.region==='four-harbors'?galleryIndex(end):-1;
  if(a>=0&&b>=0)return gallerySegment(start,end,a,b);
  const from=a<0?start:galleryRoute[0],to=b<0?end:galleryRoute[0];
  let path:Vec[];
  if(bake&&bake.surface(from[0],from[2])!==null&&bake.surface(to[0],to[2])!==null){
    const c=centres[bake.region];
    const grid:WalkGrid={step:2,ox:c[0],oz:c[1],max:80000,sample:(p,x,z)=>{
      const h=bake.surface(x,z);return h!==null&&Math.abs(h-p[1])<=2.05?[x,h,z]:null;
    }};
    const street=avenue(bake.region,(x,z)=>bake.surface(x,z));
    if(street.length){
      const a=nearestOn(from,street),b=nearestOn(to,street);
      if(Math.abs(a.index-b.index)>7&&a.distance<85&&b.distance<85){
        const join=function*(p:Vec,q:Vec):RouteJob{
          if(horizontal(p,q)<.25)return [p,q];
          return yield* search(p,q,1.1,grid);
        };
        const head=yield* join(from,a.point),tail=yield* join(b.point,to);
        if(head.length&&tail.length){
          const middle=a.index<=b.index?street.slice(Math.floor(a.index)+1,Math.ceil(b.index)):street.slice(Math.floor(b.index)+1,Math.ceil(a.index)).reverse();
          return [...head,...middle,...tail];
        }
      }
    }
    path=yield* search(from,to,b<0?radius:1.5,grid);
  }else{
    path=yield* search(from,to,radius,{step:1.5,ox:0,oz:0,max:14000,batch:1,sample:(p,x,z)=>harborSegment(world,p,x,z)});
  }
  if(!path.length)return [];
  return [...(a<0?[]:gallerySegment(start,galleryRoute[0],a,0)),...path,...(b<0?[]:gallerySegment(galleryRoute[0],end,0,b))];
}
export function seaRoute(player:Vec,goal:Exclude<MapRegion,'sea'>,homeBerth?:Vec){
  const lanes=homeBerth?{...seaLanes,home:[seaLanes.home[0],homeBerth]}:seaLanes;
  const closest=(p:Vec,line:Vec[])=>{
    let distance=Infinity,index=1,pos=line[0];
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[2]-a[2],len=dx*dx+dz*dz;
      const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(len||1)));
      const near=towards(a,b,t),d=horizontal(near,p);
      if(d<distance){distance=d;index=i;pos=near;}
    }
    return {distance,index,pos};
  };
  const target=lanes[goal],legs=Object.values(lanes),source=legs.reduce((best,line)=>closest(player,line).distance<closest(player,best).distance?line:best);
  const near=closest(player,source);
  const points=source===target?[player,near.pos,...target.slice(near.index)]:[player,near.pos,...source.slice(0,near.index).reverse(),...target.slice(1)];
  return points.filter((p,i)=>!i||horizontal(p,points[i-1])>1).map(p=>[p[0],SEA_LEVEL,p[2]] as Vec);
}

/** Join a surveyed sea lane even when a cape lies between a roaming ship and the chart. */
export function* sailRoute(player:Vec,goal:Exclude<MapRegion,'sea'>,homeBerth?:Vec,canSail?:(x:number,z:number)=>boolean):RouteJob{
  const route=seaRoute(player,goal,homeBerth);if(!canSail||route.length<2)return route;
  const segment=(p:Vec,x:number,z:number)=>{
    const d=Math.hypot(x-p[0],z-p[2]),n=Math.max(1,Math.ceil(d/5));
    for(let i=1;i<=n;i++)if(!canSail(p[0]+(x-p[0])*i/n,p[2]+(z-p[2])*i/n))return null;
    return [x,SEA_LEVEL,z] as Vec;
  };
  const path=[route[0]];
  for(const end of route.slice(1)){
    yield;
    const from=path.at(-1)!;
    if(segment(from,end[0],end[2])){path.push(end);continue;}
    const local=yield* search(from,end,5,{step:12,ox:from[0],oz:from[2],sample:segment,max:12000});
    if(!local.length)return [];
    path.push(...local.slice(1));
  }
  return path;
}
