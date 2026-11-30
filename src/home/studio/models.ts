import * as T from 'three';
import {distantAnimal} from './far-animals';
import type {BuildItemDef} from '../build-catalog';
import type {SpawnedPackModel} from '../model-pack';
import {flyingAnimal,waterAnimal} from '../../world/linqi/studio/catalog.js';
import {bridgeFit} from '../../world/linqi/studio/bridge-fit.js';
import {modelAsset,modelDefinitions} from '../../world/linqi/studio/asset-registry.js';
import {finishLandscapeMaterial,finishPaletteBuilding,homeSurfaceMaterial} from '../architecture-surfaces';
import type {HomeSurface} from '../home-surface-maps';
import {createWindowGlass} from '../window-glass';
import {fieldAt,sourceObject,type SurfaceQuery} from './model-collision';
import {studioSource,type ModelProp} from './model-catalog';
export {studioCapabilities, studioDimensionLimits, studioItemId, studioObjects, propDimensions} from './model-catalog';

async function meshes(){
  const [{buildObject},{createKit,disposeGroup},pack]=await Promise.all([
    import('../../world/linqi/studio/objects.js'),import('../../world/linqi/studio/model.js'),
    import('../../world/linqi/studio/model-pack.js'),
  ]);
  return {buildObject,createKit,disposeGroup,...pack};
}
let library:ReturnType<typeof meshes>|undefined;
let kit:ReturnType<Awaited<ReturnType<typeof meshes>>['createKit']>|undefined;
const finishedScenes=new WeakSet<T.Object3D>();
function studioMaterial(surface:HomeSurface,shape:string,vertexColors=false){
  return homeSurfaceMaterial(surface,0xffffff,{
    mapping:shape==='box'?'box':shape==='roof'?'face':'uv',
    vertexColors,side:shape==='roof'?T.DoubleSide:T.FrontSide,
  });
}
type Animation = (time:number,dt:number,near:boolean,speed:number,distance:number)=>void;
interface Live {
  phase:number; accumulated:number; distance:number; animation?:Animation; far?:ReturnType<typeof distantAnimal>;
}
const instances = new WeakMap<object,Live>();

/** Creates a mesh at local origin in final metres. The caller owns its placement transform. */
export function createStudioVisual(def:BuildItemDef,prop?:Partial<ModelProp>,ground?:SurfaceQuery,fluid?:SurfaceQuery):SpawnedPackModel|null {
  if(!def.sourceId)return null;
  const o=sourceObject(def,prop), group=new T.Group(), field=fieldAt(ground,fluid,prop?.y);
  group.name='linqi-'+def.sourceId;
  const life:Live={phase:(o.id%4096)*2.39996,accumulated:0,distance:0};
  instances.set(group,life);
  let disposed=false,cleanup:(()=>void)|undefined;
  const model:SpawnedPackModel={group,dispose:()=>{
    disposed=true;instances.delete(group);life.far?.dispose();cleanup?.();group.removeFromParent();
  }};
  const ready=(library??=meshes()).then(async lib=>{
    if(disposed)return;
    let visual:any;
    if(modelDefinitions[o.type]){
      const gltf=await lib.loadPackedModel(o.type);
      if(disposed)return;
      if(gltf&&!modelDefinitions[o.type].animal&&!finishedScenes.has(gltf.scene)){
        const asset=modelAsset(o.type);
        gltf.scene.traverse((node:T.Object3D)=>{
          if(!(node instanceof T.Mesh))return;
          finishPaletteBuilding(asset,node);
          for(const material of Array.isArray(node.material)?node.material:[node.material]){
            if(material instanceof T.MeshStandardMaterial){
              finishLandscapeMaterial(asset,material,gltf.parser.associations.get(material)?.materials);
            }
          }
        });
        finishedScenes.add(gltf.scene);
      }
      visual=lib.createPackModel(studioSource(def.id),o);
    }
    if(!visual){
      kit??=lib.createKit(studioMaterial,createWindowGlass(0xb8d0d2,.53,true));
      visual=lib.buildObject(kit,o,{seed:'HOME',season:'summer',strokes:[]},field);
    }
    visual.name=o.type;
    group.add(visual);
    const spinners:any[]=[];
    visual.traverse((node:any)=>{
      if(node.isMesh)node.layers.set(1);
      if(node.userData.spin)spinners.push(node);
    });
    if(studioSource(def.id)?.form==='bridge'){
      const fit=bridgeFit(field,o);
      visual.matrixAutoUpdate=false;
      visual.matrix.elements[1]=fit.slope;
      visual.matrix.elements[13]=fit.base-(prop?.y??0);
      visual.matrixWorldNeedsUpdate=true;
    }
    cleanup=()=>lib.disposeGroup(visual);
    if(studioSource(def.id)?.category==='animal')life.far=distantAnimal(group,visual,o.type,o.w);
    const {creaturePose,deerPose,windPose,packAnimation,packLOD}=visual.userData;
    if(creaturePose||deerPose||windPose||packAnimation||spinners.length){
      life.animation=(time,dt,near,speed,travel)=>{
        if(packLOD)lib.setModelDetail(visual,near);
        if(packAnimation){
          const flying=flyingAnimal(o);
          const motion=flying && packAnimation.actions.Fly ? 'Fly' : speed>.055 && packAnimation.actions.Scuttle ? 'Scuttle' : undefined;
          lib.animatePackModel(visual,{delta:dt,speed,travel,motion});
        }
        creaturePose?.(time,speed,travel);deerPose?.({speed,gait:speed,travel});
        windPose?.(time);
        for(const spinner of spinners)spinner.rotation.z-=dt*spinner.userData.spin;
      };
    }
  });
  group.userData.ready=ready;
  return model;
}

export function updateStudioVisual(model:SpawnedPackModel,prop:ModelProp,time:number,dt:number,
  cameraPosition:{x:number;z:number},ground:SurfaceQuery,fluid:SurfaceQuery){
  const live=instances.get(model.group);
  if(!live)return;
  const spec=studioSource(prop.itemId)!;
  const animal=spec.category==='animal';
  if(!animal&&!live.animation)return;
  live.accumulated+=dt;
  const near=Math.hypot(cameraPosition.x-prop.x,cameraPosition.z-prop.z)<42;
  if(!near&&live.accumulated<.24)return;
  const elapsed=live.accumulated;live.accumulated=0;
  let speed=0;
  if(animal){
    const o={type:spec.id},flying=flyingAnimal(o),swimming=waterAnimal(o);
    const a=time*(flying?.4:.29)+live.phase;
    const radius=flying?1.65:swimming?1.15:.85;
    const x=prop.x+Math.sin(a)*radius,z=prop.z+Math.sin(a*2)*radius*.48;
    const land=ground(x,z),water=fluid(x,z);
    const wet=land!==null&&water!==null&&water>land+.08;
    // Stop at the edge of a pool, cliff or path instead of crossing unsuitable ground.
    if(land!==null&&(flying||(swimming?wet:!wet))&&(flying||swimming||Math.abs(land-prop.y)<.65)){
      const y=flying?Math.max(land,water??land)+1.2+.24*Math.sin(2*a)
        :swimming?water!+(spec.form==='fish'?-.18:.04):land;
      const distance=Math.hypot(x-model.group.position.x,z-model.group.position.z);
      live.distance+=distance;speed=Math.min(1.3,distance/Math.max(.01,elapsed));
      model.group.position.set(x,y,z);
      model.group.rotation.y=Math.atan2(Math.cos(a),.96*Math.cos(2*a));
    }
  }
  if(!live.far?.set(!near))live.animation?.(time,elapsed,near,speed,live.distance);
}
