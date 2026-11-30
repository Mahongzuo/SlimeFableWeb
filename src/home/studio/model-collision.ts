import type {BuildItemDef} from '../build-catalog';
import type {Box} from '../../slime/types';
import {propDimensions, studioSource, type ModelProp} from './model-catalog';
import {resolveCabinLayout, CABIN_FLOOR} from '../../world/linqi/studio/cabin-layout.js';
import {structuralParts} from '../../world/linqi/studio/structural-parts.js';
import {traversalBoxes,isTraversable} from '../../world/linqi/studio/traversal-shapes.js';
import {modelDefinitions} from '../../world/linqi/studio/asset-registry.js';
import {bridgeFit} from '../../world/linqi/studio/bridge-fit.js';

export type SurfaceQuery=(x:number,z:number)=>number|null;
export function fieldAt(ground?:SurfaceQuery,fluid?:SurfaceQuery,base=0){
  const height=(x:number,z:number)=>ground?.(x,z)??base;
  return {height,waterAt:fluid,level:base,depth:(x:number,z:number)=>Math.max(0,(fluid?.(x,z)??-Infinity)-height(x,z))};
}
export function sourceObject(def:BuildItemDef,prop?:Partial<ModelProp>){
  const {width:w,depth:d}=propDimensions(def,prop);
  const tag=prop?.id ?? def.id;
  let seed=2166136261;
  for(const ch of tag)seed=Math.imul(seed^ch.charCodeAt(0),16777619);
  return {type:def.sourceId!,id:seed>>>0,x:prop?.x??0,z:prop?.z??0,a:prop?.yaw??0,w,d,
    ridgeRise:prop?.ridgeRise,wood:prop?.wood,deck:prop?.deck,chimney:prop?.chimney};
}

export function studioCollisionParts(def:BuildItemDef,prop:ModelProp,ground?:SurfaceQuery,fluid?:SurfaceQuery):Box[] {
  if(!def.solid)return [];
  const o=sourceObject(def,prop), spec=studioSource(def.id)!;
  const c=Math.cos(o.a),s=Math.sin(o.a),boxes:Box[]=[];
  const field=fieldAt(ground,fluid,prop.y);
  function oriented(x:number,z:number,w:number,d:number,lo:number,hi:number,yaw:number,kind:string){
    boxes.push({name:'home-'+prop.id+'-'+kind+'-'+boxes.length,yaw:yaw||undefined,
      camera:!['floor','deck','step'].includes(kind),climbable:kind==='trunk'?false:undefined,
      min:[x-w/2,lo,z-d/2],max:[x+w/2,hi,z+d/2]});
  }
  function local(x:number,z:number,w:number,d:number,lo:number,hi:number,kind:string,a=0,base=prop.y){
    oriented(o.x+c*x+s*z,o.z-s*x+c*z,w,d,base+lo,base+hi,o.a+a,kind);
  }
  if(o.type==='cedar'){
    const layout=resolveCabinLayout(o,{strokes:[]},field);
    for(const p of [...layout.walkable,...layout.rails])local(p.x,p.z,p.w,p.d,p.bottom,p.top,p.kind,p.a);
    local(0,0,o.w+.2,o.d+.16,CABIN_FLOOR-.18,CABIN_FLOOR+.045,'floor');
    for(const x of [-o.w/2,o.w/2])local(x,0,.16,o.d,CABIN_FLOOR,layout.eaves,'wall');
    local(0,-o.d/2,o.w,.16,CABIN_FLOOR,layout.eaves,'wall');
    const entry=layout.entry.u,doorHalf=.51;
    const side=(start:number,end:number)=>{if(end>start)local((end+start)/2,o.d/2,end-start,.16,CABIN_FLOOR,layout.eaves,'wall');};
    side(-o.w/2,entry-doorHalf);side(entry+doorHalf,o.w/2);
    local(entry,o.d/2,doorHalf*2,.16,CABIN_FLOOR+1.99,layout.eaves,'lintel');
    for(let i=0;i<12;i++){
      const w=o.w/12,x=(i+.5)*w-o.w/2,y=layout.eaves+layout.ridgeRise*(1-2*Math.abs(x)/o.w);
      local(x,0,w,o.d+.60,y-.12,y+.10,'roof');
    }
  }else if(spec.form==='bridge'){
    const fit=bridgeFit(field,o),n=Math.ceil(o.w/.31);
    for(let i=0;i<n;i++){
      const x=(i+.5)*o.w/n-o.w/2;
      const y=.17+.47*Math.max(0,1-(2*x/o.w)**2)+fit.slope*x;
      local(x,0,o.w/n,o.d,y-.21,y+.01,'deck',0,fit.base);
      for(const z of [-o.d*.46,o.d*.46])local(x,z,o.w/n,.12,y+.20,y+.31,'rail',0,fit.base);
    }
  }else if(isTraversable(o.type)){
    for(const p of traversalBoxes(o))local(p.x,p.z,p.w,p.d,p.bottom,p.top,'step');
  }else if(def.tags.includes('tree')){
    const meta=modelDefinitions[o.type],r=meta?.treeRadius?meta.treeRadius*o.w/meta.width:o.w*.10;
    local(0,0,r*2,r*2,0,def.height*(o.w/def.width)*.65,'trunk');
  }else{
    for(const p of structuralParts(o)){
      const b=p.object;
      oriented(b.x,b.z,b.w,b.d,prop.y+p.bottom,prop.y+p.top,b.a,p.surface?'floor':'wall');
    }
  }
  return boxes;
}
