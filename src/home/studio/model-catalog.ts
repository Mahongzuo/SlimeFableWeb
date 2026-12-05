import type {BuildItemDef} from '../build-catalog';
import type {PlacedProp} from '../../life/state';
import {items, isTree, isSolid, waterAnimal, flyingAnimal} from '../../world/linqi/studio/catalog.js';
import {assetPaths} from '../../world/linqi/studio/asset-paths.js';
import {modelAsset, modelDefinitions} from '../../world/linqi/studio/asset-registry.js';
import {isTraversable} from '../../world/linqi/studio/traversal-shapes.js';

export interface StudioObjectDef {
  id:string; name:string; category:'house'|'plant'|'animal'|'decor'; brush:boolean;
  width:number; depth?:number; form:string; family:string; detail:string; fact?:string;
}
export interface ModelParameters {
  width?:number; depth?:number; ridgeRise?:number; wood?:'cedar'|'dark'|'pale'; deck?:boolean; chimney?:boolean;
}
export type ModelProp = PlacedProp & ModelParameters;
export const studioObjects:StudioObjectDef[] = (Object.values(items) as StudioObjectDef[]).filter(o=>!o.brush);
const legacyAlias:Record<string,string> = {
  'water-stilt':'waterside-stilt-house','shore-stones':'waterside-shore-stones',
  reeds:'waterside-reeds','water-lily':'waterside-lily',
};
export function studioItemId(sourceId:string){ return legacyAlias[sourceId] ?? sourceId; }
const byHomeId=new Map(studioObjects.map(o=>[studioItemId(o.id),o]));
export const studioSource = (id:string) => byHomeId.get(id);
export function studioCapabilities(itemId:string) {
  const o=studioSource(itemId);
  if (!o) return undefined;
  return {dimensions:o.category==='house'||isTraversable(o.id),
    cabin:['cedar','alpine','shed'].includes(o.id),ridge:o.id==='cedar',animal:o.category==='animal'};
}

/** Apply the shared inspector's metre, rotation and cabin controls in either world. */
export function editModel(def:BuildItemDef, current:PlacedProp, value:Record<string,unknown>):PlacedProp {
  const p={...current},cap=studioCapabilities(p.itemId),limits=studioDimensionLimits(def,p);
  for(const key of ['width','depth','ridgeRise','yaw','scale'] as const){
    const n=value[key];
    if(typeof n!=='number'||!Number.isFinite(n))continue;
    if((key==='width'||key==='depth')&&!cap?.dimensions || key==='ridgeRise'&&!cap?.ridge)continue;
    if(key==='yaw')p.yaw=n;
    else if(key==='width')p.width=Math.max(limits.minWidth,Math.min(limits.maxWidth,n));
    else if(key==='depth')p.depth=Math.max(limits.minDepth,Math.min(limits.maxDepth,n));
    else p[key]=Math.max(key==='scale'?.2:.35,Math.min(4,n));
  }
  if(cap?.cabin){
    if(value.wood==='cedar'||value.wood==='dark'||value.wood==='pale')p.wood=value.wood;
    if(typeof value.deck==='boolean')p.deck=value.deck;
    if(typeof value.chimney==='boolean')p.chimney=value.chimney;
  }
  return p;
}

export function studioDimensionLimits(def:BuildItemDef, prop?:Partial<ModelProp>){
  const dims=propDimensions(def,prop);
  // Legacy gates and existing customised buildings keep their actual metres in the inspector.
  if(def.category==='house'){
    const original=!!def.sourceId;
    return {minWidth:Math.min(2.4,def.width,dims.width),maxWidth:Math.max(original?8:18,dims.width,def.width),
      minDepth:Math.min(2.2,def.depth,dims.depth),maxDepth:Math.max(original?7:18,dims.depth,def.depth)};
  }
  return {minWidth:Math.min(.6,dims.width,def.width),maxWidth:Math.max(3,dims.width,def.width),
    minDepth:Math.min(.35,dims.depth,def.depth),maxDepth:Math.max(3,dims.depth,def.depth)};
}
export function propDimensions(def:Pick<BuildItemDef,'width'|'depth'>, prop?:Partial<ModelProp>) {
  const scale=prop?.scale ?? 1;
  return {width:prop?.width ?? def.width*scale,depth:prop?.depth ?? def.depth*scale};
}

export function addStudioItems(existing:BuildItemDef[]) {
  const known=new Set(existing.map(d=>d.id));
  for(const o of studioObjects){
    const id=studioItemId(o.id);
    if(known.has(id))continue;
    const {width:w,category}=o,d=o.depth??w;
    const meta=modelDefinitions[o.id],tree=isTree(o.id),obj={type:o.id};
    const animal=category==='animal', house=category==='house';
    const water=waterAnimal(obj), flying=flyingAnimal(obj);
    const tags=[category,o.family,o.form];
    if(tree)tags.push('tree');
    if(water || o.form==='bridge' || o.form==='lily')tags.push('water');
    const price=house?Math.round(6+w*d*.75):animal?12:tree?8:5;
    const thumb=meta?assetPaths[modelAsset(o.id)+'.png']:'/previews/home-studio/'+o.id+'.webp';
    existing.push({id,name:o.name,category,sourceId:o.id,asset:'linqi-'+o.id,thumb,
      icon:house?'🏡':animal?'🐾':category==='plant'?'🌱':'🪨',
      width:w,depth:d,height:meta?.maxHeight??(house?3+w*.31:tree?w*2.3:w),
      price,unlockLevel:house&&price>=35?2:1,
      solid:isSolid(obj)||tree,waterAllowed:water||flying||tags.includes('water')||o.form==='stilt',
      tags,desc:o.fact??o.detail});
  }
}
