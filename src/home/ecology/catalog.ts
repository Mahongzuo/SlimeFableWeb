import {guests} from './guests';
import raw from './catalog.generated.json';
import type {LifeData} from '../../life/state';
import {LAKE} from '../../world/map';
import {riverCenter} from '../waterway';
import {maps, toWorld} from '../islands/outer/maps';
import cangque from '../islands/cangque/placement.json';

export const ecologyKinds = {
  guest:'四季新客',land:'现生陆空', fresh:'淡水与湿地', sea:'现生海洋', prehistoric:'史前动物',
} as const;
export type EcologyKind = keyof typeof ecologyKinds;
export type EcologyMotion = 'land'|'hop'|'fly'|'float'|'swim'|'school'|'whale'|'flipper'|'jelly'|'hover'|'bottom'|'snake';
export const ecologyZones = {
  terrace:'梯田农场',grove:'松果林林缘',mudflat:'四津岛东钟港滩地',harbor:'风车公园与松果林', lake:'镜湖及岸边', river:'凝露港南溪浅湾',
  cangque:'沧阙岛南港北侧林缘与山麓', four:'四津岛东钟港外侧草地', atlantis:'亚特兰蒂斯南港沿岸花地',
  tide:'四津岛东钟港南侧潮池', reef:'亚特兰蒂斯南港外礁', lane:'凝露港外海航路', deep:'港外西南深水带',
} as const;
export type EcologyZone = keyof typeof ecologyZones;
export interface EcologySpecies {
  id:string;
  name:string;
  kind:EcologyKind;
  zone:EcologyZone;
  motion:EcologyMotion;
  length:number;
  english?:string; site?:EcologyPoint;
  legacy:string[];
  model:string;
  far?:string;
  axis?:'+z'|'auto';
  source:{creator:string;license:string;page:string;url?:string;credit?:string;generated?:boolean};
  bytes?:number;
  triangles?:number;
  clips?:string[];
  sha256?:string;
}
export type EcologyPoint = {x:number;z:number;depth:number;heading:number;water:'ocean'|'lake'|'river'|null};

export const ecologyCatalog = [...raw as EcologySpecies[],...guests];
export const ecologyById = new Map(ecologyCatalog.map(s=>[s.id,s]));
export const ecologySea = (s:EcologySpecies) => ['tide','reef','lane','deep'].includes(s.zone);
export const ecologyLogKey = (s:EcologySpecies) => 'ecology-'+s.id;
export const ecologySeen = (life:LifeData,s:EcologySpecies) => !!life.dex[ecologyLogKey(s)];
let tracked:string|null=null;
export function trackEcology(id:string|null) {
  tracked=id&&ecologyById.has(id)?id:null;
}
export const trackedEcology = () => tracked;

const grid = (index:number,cols:number,stepX:number,stepZ:number) =>
  [(index%cols-(cols-1)/2)*stepX,Math.floor(index/cols)*stepZ] as const;
const laneSites = [
  [5,-103],[56,-142],[-32,-173],[56,-205],[104,-234],[-80,-215],[146,-275],
  [232,-243],[254,-166],[303,-107],[350,-35],[385,46],[433,121],[480,198],
  [540,230],[597,295],[646,365],[677,442],[715,500],[745,560],[776,615],[808,675],
  [100,-370],[55,-413],[8,-471],[-56,-510],[-123,-570],[-170,-640],
] as const;
const ordinal = new Map<string,number>();
const counter = new Map<string,number>();
for(const s of ecologyCatalog){
  const key=s.zone==='lake'&&['fly','float','hop','land'].includes(s.motion)?'lake-bank':s.zone;
  const i=counter.get(key)??0;
  ordinal.set(s.id,i);
  counter.set(key,i+1);
}

export function ecologyPoint(s:EcologySpecies,seed?:number):EcologyPoint {
  if(s.site)return {...s.site};
  const base=baseEcologyPoint(s);
  if(seed===undefined)return base;
  let hash=seed|0;
  for(const char of s.id)hash=Math.imul(hash^char.charCodeAt(0),16777619);
  hash^=hash>>>16;hash=Math.imul(hash,0x7feb352d);hash^=hash>>>15;
  const radius=s.zone==='river'?.55:s.zone==='tide'?1.4:base.water==='lake'?1.6:
    s.zone==='lane'?9:s.zone==='cangque'?7:4.2;
  const angle=(hash>>>0)/4294967296*Math.PI*2;
  const distance=radius*(.35+((hash>>>8)&255)/392);
  return {...base,x:base.x+Math.cos(angle)*distance,z:base.z+Math.sin(angle)*distance,heading:angle};
}

function baseEcologyPoint(s:EcologySpecies):EcologyPoint {
  const i=ordinal.get(s.id)??0;
  const heading=(i%7)*.83;
  const point=(x:number,z:number,depth=0,water:EcologyPoint['water']=null)=>({x,z,depth,heading,water});
  if(s.zone==='lane'){
    const [x,z]=laneSites[i%laneSites.length];
    return point(x,z,s.motion==='whale'?1.1+s.length*.075:2.5+(i%4)*1.1,'ocean');
  }
  if(s.zone==='deep'){
    const [x,z]=grid(i,4,17,20);
    return point(-38+x,-263-z,9+(i%5)*3.3,'ocean');
  }
  if(s.zone==='reef'){
    const [x,z]=grid(i,6,12,13);
    const [wx,,wz]=toWorld(maps[0],22+x,0,519+z);
    return point(wx,wz,2.4+(i%4)*1.25,'ocean');
  }
  if(s.zone==='tide'){
    if(s.id==='five-arm-starfish'){
      const [wx,,wz]=toWorld(maps[1],429,0,86);
      return point(wx,wz,1.5,'ocean');
    }
    const [x,z]=grid(i,3,3.4,9.5);
    const [wx,,wz]=toWorld(maps[1],430+x,0,34+z);
    return point(wx,wz,1.2+(i%3)*.58,'ocean');
  }
  if(s.zone==='river'){
    const z=i===0?7:-8;
    return point(riverCenter(z),z,.46,'river');
  }
  if(s.zone==='lake'){
    if(s.motion==='swim'){
      const [x,z]=grid(i,4,6,5);
      return point(LAKE.center[0]+x,LAKE.center[1]-5+z,.59+(i%3)*.38,'lake');
    }
    const a=.42+i*.73;
    const bank=s.motion==='float'?.83:1.18;
    return point(LAKE.center[0]+Math.cos(a)*LAKE.rx*bank,LAKE.center[1]+Math.sin(a)*LAKE.rz*bank,0,s.motion==='float'?'lake':null);
  }
  if(s.zone==='harbor'){
    const [x,z]=grid(i,7,7,7);
    return point(-15+x,38+z);
  }
  if(s.zone==='cangque'){
    const [x,z]=grid(i,7,17,19);
    return point(179+x,cangque.z+424-z);
  }
  const [x,z]=grid(i,6,12,13);
  const [wx,,wz]=s.zone==='four'?toWorld(maps[1],368-z,0,33+x):toWorld(maps[0],52+x,0,414-z);
  return point(wx,wz);
}
