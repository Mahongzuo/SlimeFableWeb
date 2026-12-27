import {readHouse,price,ranges,type HouseData} from '../home/houses/design';
import {VOXEL_ITEMS,isVoxelUnlocked,voxelUnitPrice} from '../home/voxel-catalog';
import type {VoxelBlueprint,LifeData} from '../life/state';

export type Design = {kind:'house';house:HouseData}|{kind:'blocks';blocks:VoxelBlueprint['blocks']};
const prefix='SFH1-';
export const MAX_PLAN_SIZE=512*1024;
const shapes=['cube','slab','slope','stairs','pillar','fence','lantern','water'];
const integer=(v:number,lo:number,hi:number)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
const invalid=():never=>{throw Error('Invalid design')};
function sanitize(p:Design):Design {
  if(p.kind==='house'){
    const {design,items}=p.house;
    if(!design||!Array.isArray(items)||items.length>800)return invalid();
    for(const [key,[lo,hi]] of Object.entries(ranges)){
      const v=design[key];
      if(!Number.isFinite(v)||v<lo||v>hi)return invalid();
    }
    const ids=new Set<string>();
    const clean=items.map(({kind,x,z,floor,turn,id,light,support,sill,hanging,stored})=>{
      if(typeof kind!=='string'||!integer(floor,0,4)||!integer(turn,0,3)||
         ![x,z].every(n=>Number.isFinite(n)&&Math.abs(n)<=50)||
         [id,support].some(v=>v!==undefined&&(typeof v!=='string'||v.length>100)))invalid();
      if((light!==undefined&&!Number.isFinite(light))||(hanging!==undefined&&!Number.isFinite(hanging))||
         (sill!==undefined&&typeof sill!=='boolean')||(stored!==undefined&&typeof stored!=='boolean'))invalid();
      if(id){if(ids.has(id))invalid();ids.add(id);}
      return {kind,x,z,floor,turn,id,light,support,sill,hanging,stored:!!stored};
    });
    const house=readHouse({design,items:clean});
    if(!house||house.recovery||house.items.length!==items.length||!Number.isFinite(price(house)))return invalid();
    // Loading a legacy save can send displaced furniture to storage. A shared
    // plan must instead match the layout that the sender actually approved.
    if(house.items.some((item,i)=>!!item.stored!==!!items[i].stored||item.support!==items[i].support))return invalid();
    return {kind:'house',house};
  }
  if(p.kind!=='blocks'||!Array.isArray(p.blocks)||!p.blocks.length||p.blocks.length>4096)return invalid();
  const cells=new Set<string>();
  const blocks=p.blocks.map(({x,y,z,blockId,shape,rot,tint})=>{
    const key=[x,y,z].join('/');
    if(!integer(x,-64,64)||!integer(y,0,64)||!integer(z,-64,64)||cells.has(key)||
       typeof blockId!=='string'||!Object.hasOwn(VOXEL_ITEMS,blockId)||
       (shape!==undefined&&!shapes.includes(shape))||(rot!==undefined&&!integer(rot,0,3))||
       (tint!==undefined&&!integer(tint,0,0xffffff)))invalid();
    cells.add(key);
    return {x,y,z,blockId,shape,rot,tint};
  });
  return {kind:'blocks',blocks};
}
export function encodePlan(data:Design){
  const bytes=new TextEncoder().encode(JSON.stringify(sanitize(data)));
  if(bytes.length*4/3+8>MAX_PLAN_SIZE)invalid();
  let binary='';
  for(let i=0;i<bytes.length;i+=4096)binary+=String.fromCharCode(...bytes.subarray(i,i+4096));
  return prefix+btoa(binary);
}
export function decodePlan(raw:string):Design {
  if(raw.length>MAX_PLAN_SIZE||!raw.startsWith(prefix))return invalid();
  const bytes=Uint8Array.from(atob(raw.slice(prefix.length)),ch=>ch.charCodeAt(0));
  const obj=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes),(key,v)=>{
    if(['__proto__','constructor','prototype'].includes(key)||typeof v==='number'&&!Number.isFinite(v)||
       typeof v==='string'&&(/[<>"'&]/.test(v)||v.length>240))invalid();
    return v;
  });
  return sanitize(obj);
}
export function planQuote(data:Design,life:LifeData,memories:number){
  if(data.kind==='house')return {cost:life.home?.creative?0:price(data.house),locked:0};
  const locked=new Set<string>();
  let cost=0;
  for(const b of data.blocks){
    if(!isVoxelUnlocked(life,b.blockId,memories))locked.add(b.blockId);
    cost+=voxelUnitPrice(life,b.blockId);
  }
  return {cost,locked:locked.size};
}
