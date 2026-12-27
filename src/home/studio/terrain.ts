import {fenceType,pathType,yardItem,yardKinds,type Gate} from './courtyard';
import {furnishings} from '../houses/furniture';
import type {ExpandedTile} from '../../life/state';
import {expansionGroundAt, expansionHeight, slotForTile, type ExpansionSlot} from '../../world/expansion';
import {items} from '../../world/linqi/studio/catalog.js';
import type {FluidVolume} from '../../slime/world';

export type BrushPoint = [number, number];
export interface StudioStroke {
  id:string; type:string; p:BrushPoint[]; w:number;
  gates?:Gate[]; linked?:boolean; paid?:number; paidCells?:string[];
  strength?:number; target?:number; level?:number; bed?:number; knots?:number[];
}
export interface BrushSettings {width?:number; strength?:number; level?:number; bed?:number}
interface Brush {id:string; name:string; category:'grass'|'terrain'|'water'|'decor'; width:number; color:string; depth?:number; form:string; brush:boolean}
export const STUDIO_BRUSHES = (Object.values(items) as Brush[]).filter(b=>b.brush);
export const ALL_BRUSHES:Brush[]=[...STUDIO_BRUSHES,
 {id:'courtyard-wall',name:'月洞院墙',width:1.1,color:'#ba9455',category:'decor',form:'line',brush:true},
 {id:'yard-platform',name:'临水栈台',width:1,color:'#976544',category:'decor',form:'line',brush:true},
 ...yardKinds.map(k=>({id:'yard-'+k,name:furnishings[k].name,width:Math.max(furnishings[k].width,furnishings[k].depth),color:'#397666',category:'decor' as const,form:'point',brush:true}))
];
const brushes = new Map(ALL_BRUSHES.map(b=>[b.id,b]));
export const isStudioArea = (type:string)=>type==='lake-area'||type==='sea-area';
const clamp=(v:number|undefined,lo:number,hi:number,fallback:number)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v!)):fallback;
const smooth=(t:number)=>t*t*(3-2*t);
function bounds(s:Pick<StudioStroke,'p'|'w'>) {
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(const [x,z] of s.p){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
  return {x0:x0-s.w/2,z0:z0-s.w/2,x1:x1+s.w/2,z1:z1+s.w/2};
}
function segmentDistance(x:number,z:number,a:BrushPoint,b:BrushPoint) {
  const dx=b[0]-a[0],dz=b[1]-a[1],len=dx*dx+dz*dz;
  const t=len?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/len)):0;
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
}
function contains(points:BrushPoint[],x:number,z:number) {
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [ax,az]=points[i],[bx,bz]=points[j];
    if((az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))inside=!inside;
  }
  return inside;
}
function distance(s:StudioStroke,x:number,z:number) {
  const area=isStudioArea(s.type), p=s.p;
  if(s.type==='yard-platform')return Math.hypot(Math.max(Math.floor(Math.min(p[0][0],p.at(-1)![0]))-x,0,x-1-Math.floor(Math.max(p[0][0],p.at(-1)![0]))),Math.max(Math.floor(Math.min(p[0][1],p.at(-1)![1]))-z,0,z-1-Math.floor(Math.max(p[0][1],p.at(-1)![1]))));
  if(area&&contains(p,x,z))return 0;
  let d=area?segmentDistance(x,z,p[0],p[p.length-1]):Infinity;
  if(p.length===1)return Math.hypot(x-p[0][0],z-p[0][1]);
  for(let i=1;i<p.length;i++)d=Math.min(d,segmentDistance(x,z,p[i-1],p[i]));
  return d;
}
export function studioStrokeAt(strokes:StudioStroke[],x:number,z:number) {
  for(let i=strokes.length-1;i>=0;i--){const s=strokes[i];if(distance(s,x,z)<=Math.max(.32,s.w/2))return s;}
}
function pathInside(s:StudioStroke,tiles:ExpandedTile[]) {
  const region=bounds(s);
  const slots=tiles.map(t=>slotForTile(t)).filter((v):v is ExpansionSlot=>
    !!v && v.max[0]>=region.x0 && v.min[0]<=region.x1 && v.max[1]>=region.z0 && v.min[1]<=region.z1);
  if(!slots.length)return false;
  const span=(axis:0|1,lo:number,hi:number)=>[...new Set([lo,hi,...slots.flatMap(t=>[t.min[axis],t.max[axis]]).filter(n=>n>lo&&n<hi)])].sort((a,b)=>a-b);
  const xs=span(0,region.x0,region.x1),zs=span(1,region.z0,region.z1);
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
    const x0=xs[i-1],x1=xs[i],z0=zs[j-1],z1=zs[j],x=(x0+x1)/2,z=(z0+z1)/2;
    if(slots.some(t=>x>=t.min[0]&&x<=t.max[0]&&z>=t.min[1]&&z<=t.max[1]))continue;
    const corners:BrushPoint[]=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
    if(isStudioArea(s.type)&&contains(s.p,x,z))return false;
    if(corners.some(([px,pz])=>distance(s,px,pz)<s.w/2-1e-6))return false;
    for(const [px,pz] of s.p)if(Math.hypot(Math.max(x0-px,0,px-x1),Math.max(z0-pz,0,pz-z1))<s.w/2-1e-6)return false;
    const segments=isStudioArea(s.type)?[...s.p,s.p[0]]:s.p;
    for(let k=1;k<segments.length;k++){
      const [px,pz]=segments[k-1],dx=segments[k][0]-px,dz=segments[k][1]-pz;
      const t=dx?(x-px)/dx:-1,u=dz?(z-pz)/dz:-1;
      if(t>=0&&t<=1&&pz+t*dz>=z0&&pz+t*dz<=z1 || u>=0&&u<=1&&px+u*dx>=x0&&px+u*dx<=x1)return false;
    }
  }
  return true;
}
// Sparse handles follow the drawn polyline, retaining each corner and furnishing a middle grip on long spans.
function prepareFence(p:BrushPoint[]) {
  const keep=new Set([0,p.length-1]);
  const split=(a:number,b:number)=>{
    let at=-1,limit=.18;
    for(let i=a+1;i<b;i++){const d=segmentDistance(...p[i],p[a],p[b]);if(d>limit){at=i;limit=d;}}
    if(at>=0){keep.add(at);split(a,at);split(at,b);}
  };
  split(0,p.length-1);
  const corners=[...keep].sort((a,b)=>a-b),out:BrushPoint[]=[p[0]];
  for(let i=1;i<corners.length;i++){
    const a=p[corners[i-1]],b=p[corners[i]],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3.5));
    for(let j=1;j<=n;j++)out.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
  }
  return out;
}
export function makeStroke(type:string,p:BrushPoint[],settings:BrushSettings,tiles:ExpandedTile[],ground:(x:number,z:number)=>number|null):StudioStroke|null {
  const b=brushes.get(type);
  if(!b||!p.length||p.length>4096||p.some(a=>!Array.isArray(a)||!Number.isFinite(a[0])||!Number.isFinite(a[1])))return null;
  let points=p.filter((a,i)=>!i||Math.hypot(a[0]-p[i-1][0],a[1]-p[i-1][1])>.015).map(a=>[...a] as BrushPoint);
  if(fenceType(type)&&points.length<2)return null;
  if(isStudioArea(type)){
    const area=points.reduce((v,a,i)=>{const b=points[(i+1)%points.length];return v+a[0]*b[1]-a[1]*b[0];},0);
    if(points.length<3||Math.abs(area)<.4)return null;
  }
  const stroke:StudioStroke={id:crypto.randomUUID(),type,p:points,w:clamp(settings.width,.55,7,b.width)};
  if(fenceType(type)||pathType(type))stroke.linked=true;
  if(yardItem(type)){stroke.p=points=[points.at(-1)!];stroke.w=b.width}
  if(type==='yard-platform'){
    stroke.p=points=[points[0],points.at(-1)!].map(([x,z])=>[Math.floor(x)+.5,Math.floor(z)+.5] as BrushPoint);
    stroke.w=1;if(Math.max(...points[0].map((v,i)=>Math.abs(v-points[1][i])))>20)return null;
    stroke.level=(ground(...points[0])??0)+.14;
  }
  if(!pathInside(stroke,tiles))return null;
  if(fenceType(type)){points=prepareFence(points);stroke.p=points;stroke.knots=points.map((_,i)=>i);}
  const y=ground(...points[0])??.65;
  if(b.category==='water'){
    const slots=tiles.map(tile=>slotForTile(tile)).filter((slot):slot is ExpansionSlot=>!!slot);
    let receivingLevel:number|null=null;
    // A new reach meeting an existing pond uses that waterline, even when the pointer hits its submerged bed.
    const contact=(x:number,z:number)=>{
      const owner=slots.find(t=>x>=t.min[0]&&x<=t.max[0]&&z>=t.min[1]&&z<=t.max[1]);
      return owner?.studio?.sample(x,z).water??null;
    };
    const wetSlot=slots.some(slot=>slot.studio?.fluids.length);
    if(wetSlot){
      const path=isStudioArea(type)?[...points,points[0]]:points;
      receivingLevel=contact(...points.at(-1)!);
      for(let i=1;i<path.length&&receivingLevel===null;i++){
        const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1],count=Math.ceil(Math.hypot(dx,dz)/.35);
        for(let j=0;j<=count&&receivingLevel===null;j++)receivingLevel=contact(a[0]+dx*j/count,a[1]+dz*j/count);
      }
      if(isStudioArea(type)&&receivingLevel===null){
        for(const slot of slots){
          for(const fluid of slot.studio?.fluids??[]){
            if(contains(points,(fluid.min[0]+fluid.max[0])/2,(fluid.min[1]+fluid.max[1])/2)){receivingLevel=fluid.level;break;}
          }
          if(receivingLevel!==null)break;
        }
      }
    }
    stroke.level=(receivingLevel??(y-.12))+clamp(settings.level,-3,3,0);
    stroke.bed=clamp(settings.bed,.2,4,.85);
  }
  if(['raise-land','lower-land','level-land'].includes(type))stroke.strength=clamp(settings.strength,.1,1.5,.6);
  if(type==='level-land')stroke.target=y;
  return stroke;
}
export function moveFencePoint(s:StudioStroke,index:number,x:number,z:number,tiles:ExpandedTile[]) {
  if(!fenceType(s.type)||!s.p[index]||!Number.isFinite(x)||!Number.isFinite(z))return null;
  const p=s.p.slice();p[index]=[x,z];
  const last=p.length-1;
  if((index===0||index===last)&&s.p[0][0]===s.p[last][0]&&s.p[0][1]===s.p[last][1])p[index===0?last:0]=[x,z];
  const next={...s,p};return pathInside(next,tiles)?next:null;
}

export interface StudioSample {height:number; water:number|null; roadId:string|null; tint:string|null; weight:number; road:number; bare:number; plant:string|null}
export interface StudioTile {
  key:string; strokes:StudioStroke[]; sample:(x:number,z:number)=>StudioSample;
  nx:number; nz:number; grid:number[]; vertexPaint:(StudioSample|undefined)[]; fluids:FluidVolume[];
}
const cache=new WeakMap<ExpandedTile,StudioTile>();
export function studioTile(tile:ExpandedTile){return cache.get(tile);}
const extentTouch=(e:ReturnType<typeof bounds>,slot:ExpansionSlot)=>e.x1>=slot.min[0]&&e.x0<=slot.max[0]&&e.z1>=slot.min[1]&&e.z0<=slot.max[1];
function compile(tile:ExpandedTile,slot:ExpansionSlot,strokes:StudioStroke[],key:string):StudioTile {
  // Use the underlying parcel, not this compiled field, when reconstructing the original bed.
  const original:ExpansionSlot={...slot,studio:undefined};
  const profile=strokes.map(s=>({s,e:bounds(s),b:brushes.get(s.type)!}));
  const cx=(slot.min[0]+slot.max[0])/2,cz=(slot.min[1]+slot.max[1])/2;
  const oldPond=tile.theme==='jiangnan'&&!tile.blank;
  const radius=.20*Math.min(slot.max[0]-slot.min[0],slot.max[1]-slot.min[1]);
  const pondLevel=expansionHeight(cx,cz,original,tile.theme)+.18;
  function sample(x:number,z:number):StudioSample {
    const edge=Math.min(x-slot.min[0],slot.max[0]-x,z-slot.min[1],slot.max[1]-z);
    const base=edge<2?expansionGroundAt(x,z,original,tile.theme):expansionHeight(x,z,original,tile.theme);
    let height=base,tint:string|null=null,weight=0,bare=0,road=0,plant:string|null=null;
    let water=oldPond&&Math.hypot(x-cx,z-cz)<radius?pondLevel:null;
    let waterBed=height,carved=false,roadId:string|null=null;
    for(const {s,e,b} of profile){
      if(x<e.x0||x>e.x1||z<e.z0||z>e.z1||fenceType(s.type)||s.type.startsWith('yard-'))continue;
      const d=distance(s,x,z), t=smooth(Math.max(0,1-d/(s.w*.5)));
      if(!t)continue;
      if(b.category==='water'){
        const level=s.level??base-.12,depth=s.bed??.85;
        const raised=level>height,bank=Math.max(height,level+.08);
        // A raised waterline needs a containing rim. An ordinary cut should run gently back into its original bank.
        const shore=height+(bank-height)*smooth(Math.min(1,t/.26));
        const wet=raised?smooth(Math.max(0,Math.min(1,(t-.26)/.54))):smooth(Math.min(1,t*2));
        const bed=shore+(level-depth-shore)*wet;
        // The soft outer bank of a new lake must not dam the middle of an existing river.
        waterBed=water!==null&&Math.abs(level-water)<.01?Math.min(waterBed,bed):bed;
        carved=true;
        if(wet>0&&waterBed<level-.012){water=level;tint=b.color;weight=.42*wet;plant=b.id;}
        else if(water===null)waterBed=Math.max(waterBed,level>height?shore:waterBed);
        continue;
      }
      if(s.type==='raise-land'||s.type==='lower-land'||s.type==='level-land'){
        const delta=s.type==='level-land'?((s.target??base)-height)*Math.min(1,s.strength??.6):(s.type==='raise-land'?1:-1)*(s.strength??.6);
        height+=delta*t;waterBed+=delta*t;
        if(water!==null&&waterBed>=water)water=null;
        continue;
      }
      if(s.type==='road-erase'){road*=1-Math.min(1,t*4);if(Math.abs(road)<.4)roadId=null;continue;}
      if(s.type==='stonepath'||s.type==='dirtpath'){road=Math.min(1,t*4)*(s.type==='stonepath'?1:-1);roadId=s.id;continue;}
      if(s.type==='shore-fill'){
        const dry=Math.max(base,water===null?base:water+.1);
        height=water===null?height:waterBed+(dry-waterBed)*Math.min(1,t*3);
        waterBed=height;if(water!==null&&height>=water)water=null;
      } else if(b.category==='terrain'){
        const relief=b.form==='plateau'?Math.min(1,t*2.8):b.form==='rock'?t**1.6:b.form==='valley'?Math.sqrt(t):t;
        const delta=(b.depth??0)*relief*(b.form==='dune'?1+.16*Math.sin(x*2.1+z*.43):1);
        waterBed+=base+delta-height;height=base+delta;
        if(water!==null&&waterBed>=water)water=null;
      }
      weight=Math.min(1,t*3);tint=b.color;
      plant=b.category==='grass'||['flower','hill','marsh'].includes(b.form)?b.id:null;
      bare=plant?0:weight;
    }
    return {height:carved||water!==null?waterBed:height,water,roadId,tint,weight,road,bare,plant};
  }
  const w=slot.max[0]-slot.min[0],h=slot.max[1]-slot.min[1];
  const nx=Math.ceil(w/.4),nz=Math.ceil(h/.4),dx=w/nx,dz=h/nz;
  const grid:number[]=[],vertexPaint:(StudioSample|undefined)[]=new Array((nx+1)*(nz+1));
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const p=sample(slot.min[0]+i*dx,slot.min[1]+j*dz);
    if(p.tint||p.road||p.water!==null)vertexPaint[grid.length]=p;
    grid.push(p.height);
  }
  const fluids:FluidVolume[]=[];
  const wetAreas=profile.filter(e=>e.b.category==='water').map(entry=>entry.e);
  if(oldPond)wetAreas.push({x0:cx-radius,x1:cx+radius,z0:cz-radius,z1:cz+radius});
  const firstX=Math.max(0,Math.floor((Math.min(...wetAreas.map(e=>e.x0))-slot.min[0])/dx));
  const lastX=Math.min(nx,Math.ceil((Math.max(...wetAreas.map(e=>e.x1))-slot.min[0])/dx));
  const firstZ=Math.max(0,Math.floor((Math.min(...wetAreas.map(e=>e.z0))-slot.min[1])/dz));
  const lastZ=Math.min(nz,Math.ceil((Math.max(...wetAreas.map(e=>e.z1))-slot.min[1])/dz));
  // Horizontal water spans are merged vertically when possible. The same rectangles form the visible surface.
  let above=new Map<string,FluidVolume>();
  for(let j=firstZ;j<lastZ;j++){
    const row=new Map<string,FluidVolume>();let start=0,previous:number|null=null;
    for(let i=firstX;i<=lastX;i++){
      const cell=i+j*(nx+1);
      const level=i===lastX?null:sample(slot.min[0]+(i+.5)*dx,slot.min[1]+(j+.5)*dz).water;
      const bed=i===lastX?0:(grid[cell]+grid[cell+1]+grid[cell+nx+1]+grid[cell+nx+2])*.25;
      const current=level!==null && bed<level?level:null;
      if(current===previous)continue;
      if(previous!==null){
        const key=start+'/'+i+'/'+previous,old=above.get(key),z1=slot.min[1]+(j+1)*dz;
        if(old){old.max[1]=z1;row.set(key,old);}
        else {
          const fluid:FluidVolume={min:[slot.min[0]+start*dx,slot.min[1]+j*dz],max:[slot.min[0]+i*dx,z1],level:previous,sink:.12};
          fluids.push(fluid);row.set(key,fluid);
        }
      }
      previous=current;start=i;
    }
    above=row;
  }
  return {key,strokes,sample,nx,nz,grid,vertexPaint,fluids};
}
export function bindStudioTerrain(tiles:ExpandedTile[],strokes:StudioStroke[]) {
  const valid=strokes.filter(s=>s && brushes.has(s.type)&&Array.isArray(s.p)&&s.p.length&&Number.isFinite(s.w)&&s.w>0 && s.p.every(p=>Array.isArray(p)&&p.every(Number.isFinite)));
  const extents=valid.map(s=>({s,e:bounds(s)}));
  for(const tile of tiles){
    const slot=slotForTile(tile);if(!slot)continue;
    const local=extents.filter(({e,s})=>extentTouch(e,slot)||s.type==='yard-platform'&&extentTouch({x0:e.x0-1,x1:e.x1+1,z0:e.z0-1,z1:e.z1+1},slot)).map(a=>a.s);
    if(!local.length){cache.delete(tile);continue;}
    const key=JSON.stringify([tile.blank,tile.theme,local]),prev=cache.get(tile);
    if(prev?.key!==key)cache.set(tile,compile(tile,slot,local,key));
  }
}
