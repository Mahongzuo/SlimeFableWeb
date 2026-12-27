import {guestModel} from './guest-model';
import {batchAnimal} from '../../art/living/batch';
import {PortraitPool,hasPortrait} from '../../art/living/catalog';
import {dressAsset,surface,seatPheasantCrest} from '../../art/living/finish';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import type {EcologyMotion, EcologySpecies} from './catalog';
import {makeFossilAnimal} from './fossils';
import {makeRanchAnimator,travelPose,waterBirdDraft} from '../ranch-models';
import {AnimalNavigation} from '../animal-navigation';
import type {FourBehavior} from './four-behavior';

interface RenderAsset {
  root:T.Group;
  clips:T.AnimationClip[];
  center:T.Vector3;
  size:T.Vector3;
  yaw:number;
  measures:number;
}
export type EcologyModel = {
  root:T.Group; height:number; radius:number; detailed:boolean;
  navigation:AnimalNavigation; recoverIn:number; substitute?:boolean;
  update:(elapsed:number,time:number,moving:boolean,motion?:FourBehavior)=>void; dispose:()=>void;
};
type Entry={promise:Promise<RenderAsset>; asset?:RenderAsset; leases:number; idle:number};
const swimmer=['swim','school','whale','flipper','jelly','hover'];
const useful:Record<EcologyMotion,string[]>={
  land:['walk','trot','run','idle'],hop:['hop','jump','walk','idle'],fly:['fly','flap','flight','glide'],
  float:['swim','float','paddle','idle'],bottom:['scuttle','crawl','walk','idle'],
  swim:['swim','swimslow','idle'],school:['swim','swimslow','idle'],whale:['swim','swimslow','idle'],
  flipper:['swim','swimslow'],jelly:['pulse','swim'],hover:['swim','hover','idle'],snake:['slither','swim'],
};

function releaseTree(root:T.Object3D) {
  const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
  root.traverse(obj=>{
    const mesh=obj as T.Mesh;
    if(!mesh.isMesh)return;
    if(mesh instanceof T.SkinnedMesh)mesh.skeleton.dispose();
    geometries.add(mesh.geometry);
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      materials.add(material);
      for(const value of Object.values(material))if((value as T.Texture|null)?.isTexture)textures.add(value as T.Texture);
    }
  });
  for(const item of textures)item.dispose();
  for(const item of materials)item.dispose();
  for(const item of geometries)item.dispose();
}
function readAsset(root:T.Group, clips:T.AnimationClip[], species:EcologySpecies):RenderAsset {
  // Size local rigs in the same folded, standing pose as the ranch. The bind pose
  // can have fully extended wings and an unrelated footprint.
  const idle=clips.find(c=>/^(idle|survey)$/i.test(c.name));
  const sample=idle&&species.axis==='+z'&&species.motion!=='fly'?new T.AnimationMixer(root):undefined;
  if(sample&&idle){sample.clipAction(idle).play();sample.update(0);}
  root.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(root,!!sample), size=bounds.getSize(new T.Vector3());
  sample?.stopAllAction();sample?.uncacheRoot(root);
  if(!Number.isFinite(size.length())||size.length()<=1e-6)throw new Error('Empty ecology model '+species.id);
  const yaw=species.axis==='auto'&&size.x>size.z*1.22&&species.motion!=='fly' ? -Math.PI/2:0;
  const turn=new T.Matrix4().makeRotationY(yaw);
  bounds.applyMatrix4(turn);
  bounds.getSize(size);
  const center=bounds.getCenter(new T.Vector3());
  if(!swimmer.includes(species.motion))center.y=bounds.min.y;
  return {root,clips,center,yaw,size,measures:Math.max(size.x,size.y,size.z)};
}
const deformation:Record<EcologyMotion,string>={
  swim:'p.x+=sin(c-p.z*12.)*.105*pow(smoothstep(.02,.48,-p.z),1.4);',
  school:'p.x+=sin(c-p.z*12.)*.105*pow(smoothstep(.02,.48,-p.z),1.4);',
  whale:'p.y+=sin(c-p.z*9.)*.112*pow(smoothstep(.03,.5,-p.z),1.5);',
  flipper:'p.y+=sin(c-p.z*8.)*.30*abs(p.x);p.x+=sin(c-p.z*9.)*.051*smoothstep(.1,.48,-p.z);',
  fly:'p.y+=sin(c+p.z*3.)*.72*abs(p.x)*smoothstep(.04,.25,abs(p.x));',
  jelly:'p.xz*=1.+.17*sin(c-p.y*9.);p.y+=.033*sin(c-p.y*6.)*step(p.y,0.);',
  hover:'p.x+=sin(c-p.z*9.)*.06*smoothstep(.01,.45,-p.z);',
  snake:'p.x+=sin(c-p.z*13.)*.12;',
  land:'float stepArc=sin(c+3.14*step(0.,p.x)+3.14*step(0.,p.z));float toe=1.-smoothstep(.0,.36,p.y);p.z+=stepArc*.10*toe;p.y+=max(0.,stepArc)*.061*toe;',
  bottom:'float stepArc=sin(c-p.z*14.+3.14*step(0.,p.x));float toe=1.-smoothstep(.0,.20,p.y);p.z+=stepArc*.066*toe;p.y+=max(0.,stepArc)*.041*toe;',
  hop:'p.y+=sin(c+p.z*8.)*.044*(1.-smoothstep(.0,.30,p.y));',
  float:'p.x+=sin(c-p.z*7.)*.045*smoothstep(.03,.43,-p.z);',
};

function finishFor(s:EcologySpecies){
  if(s.motion==='fly')return 'plume'
  if(s.motion==='school'||s.motion==='swim'||s.motion==='snake')return 'scales'
  if(s.motion==='bottom')return 'chitin'
  return s.kind==='sea'||s.motion==='float'?'wet':'pelt'
}
function animatedMaterials(root:T.Group,body:T.Group,species:EcologySpecies,clock:{value:number},motionWeight:{value:number}) {
  const owned:T.Material[]=[];
  root.updateMatrixWorld(true);
  const inverse=body.matrixWorld.clone().invert();
  body.traverse(obj=>{
    const mesh=obj as T.Mesh;
    if(!mesh.isMesh||!mesh.visible)return;
    const toBody=inverse.clone().multiply(mesh.matrixWorld);
    const toLocal=toBody.clone().invert();
    const bind=(original:T.Material)=>{
      const material=original.clone();
      material.onBeforeCompile=shader=>{
        shader.uniforms.ecologyTime=clock;
        shader.uniforms.ecologyMotion=motionWeight;
        shader.uniforms.ecologyToBody={value:toBody};
        shader.uniforms.ecologyToLocal={value:toLocal};
        shader.vertexShader='uniform float ecologyTime;\nuniform float ecologyMotion;\nuniform mat4 ecologyToBody;\nuniform mat4 ecologyToLocal;\n'+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace('#include <skinning_vertex>',`#include <skinning_vertex>
          vec3 p=(ecologyToBody*vec4(transformed,1.)).xyz;
          vec3 rest=p;
          float c=ecologyTime*${species.motion==='whale'?'2.1':species.motion==='jelly'?'3.2':'5.9'};
          ${deformation[species.motion]}
          transformed=(ecologyToLocal*vec4(mix(rest,p,ecologyMotion),1.)).xyz;`);
      };
      material.customProgramCacheKey=()=>`ecology-deformation-${species.motion}`;
      surface(material,finishFor(species),1)
      owned.push(material);
      return material;
    };
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(bind):bind(mesh.material);
  });
  return owned;
}

export class EcologyModels {
  private portraits=new PortraitPool();
  private loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private entries=new Map<string,Entry>();
  private disposed=false;
  private schoolBody=new T.SphereGeometry(1,8,6);
  private schoolTail=new T.ConeGeometry(1,1,3);

  private cache(url:string,species:EcologySpecies) {
    let entry=this.entries.get(url);
    if(!entry){
      const created:Entry={leases:0,idle:performance.now(),promise:this.loader.loadAsync(url).then(gltf=>{
        if(this.disposed){releaseTree(gltf.scene);throw new Error('Ecology models disposed');}
        try {
          if(!url.includes('-far')){
            if(species.id==='golden-pheasant')seatPheasantCrest(gltf.scene)
            batchAnimal(gltf.scene,gltf.animations.length>0)
            dressAsset(gltf.scene,finishFor(species))
          }
          return created.asset=readAsset(gltf.scene,gltf.animations,species);
        } catch(error){releaseTree(gltf.scene);throw error;}
      }).catch(error=>{this.entries.delete(url);throw error;})};
      entry=created;this.entries.set(url,entry);
    }
    entry.leases++;
    return entry;
  }
  private proxy(s:EcologySpecies):EcologyModel {
    const root=new T.Group();
    const hue=([...s.id].reduce((sum,c)=>sum+c.charCodeAt(0)*7,0)%100)/100;
    const mat=new T.MeshStandardMaterial({color:new T.Color().setHSL(.11+hue*.58,.52,.47),roughness:.54});
    const body=new T.Mesh(this.schoolBody,mat),tail=new T.Mesh(this.schoolTail,mat);
    body.scale.set(.125,.21,.42);
    tail.rotation.x=-Math.PI/2;tail.scale.set(.045,.2,.19);tail.position.z=-.45;
    root.add(body,tail);root.scale.setScalar(s.length);root.traverse(obj=>obj.layers.set(1));
    return {root,height:s.length*.42,radius:s.length*.62,detailed:false,navigation:new AnimalNavigation(),recoverIn:0,update:(_dt,t)=>{tail.rotation.y=.47*Math.sin(t*6.2);},
      dispose:()=>mat.dispose()};
  }
  async create(species:EcologySpecies,far:boolean,phase:number):Promise<EcologyModel> {
    if(this.disposed)throw new Error('Ecology models disposed')
    if(species.kind==='guest')return guestModel(species,far,phase);
    if(hasPortrait(species.id))return {...this.portraits.acquire(species,far,phase),navigation:new AnimalNavigation(),recoverIn:0}
    if(far&&species.motion==='school')return this.proxy(species);
    if(!species.model){
      const original=makeFossilAnimal(species.id);
      batchAnimal(original.root,true)
      dressAsset(original.root,'chitin')
      const data=readAsset(original.root,[],species);
      const root=new T.Group();root.add(original.root);
      root.scale.setScalar(species.length/data.measures);
      original.root.position.sub(data.center);
      root.traverse(obj=>obj.layers.set(1));
      let clock=phase;
      return {root,height:species.length*data.size.y/data.measures,radius:species.length*Math.hypot(data.size.x,data.size.z)*.58/data.measures,detailed:true,
        navigation:new AnimalNavigation(),recoverIn:0,update:(elapsed,_time,moving)=>{
          if(moving||species.motion!=='bottom')clock+=elapsed;
          original.update(clock);
        },dispose:()=>{
          original.root.traverse(o=>{if(o instanceof T.SkinnedMesh&&o.name==='living-batch'){o.skeleton.dispose();o.geometry.dispose();o.material.dispose()}})
          original.dispose()
        }};
    }
    const url=far&&species.far?species.far:species.model;
    const entry=this.cache(url,species);
    try{
      const data=await entry.promise, source=clone(data.root) as T.Group;
      const root=new T.Group(), body=new T.Group(), orient=new T.Group();
      root.add(body);body.add(orient);orient.add(source);
      orient.rotation.y=data.yaw;
      orient.position.copy(data.center).multiplyScalar(-1/data.measures);
      orient.scale.setScalar(1/data.measures);
      const native=!!waterBirdDraft[species.id]||
        ((species.motion==='land'||species.motion==='hop')&&data.clips.some(c=>/^walk$/i.test(c.name)));
      const names=useful[species.motion];
      const find=(name:string)=>data.clips.find(c=>c.name.toLowerCase().replace(/[\s_-]+/g,'')===name);
      const chosen=names.map(find).find(Boolean);
      const isNativeMotion=chosen&&chosen.name.toLowerCase()!=='idle';
      const clock={value:phase};
      const rests=['land','hop','bottom'].includes(species.motion);
      const weight={value:rests?0:1};
      const owned=native||isNativeMotion?[]:animatedMaterials(root,body,species,clock,weight);
      root.scale.setScalar(species.length);
      root.traverse(obj=>{
        obj.layers.set(1);
        if((obj as T.SkinnedMesh).isSkinnedMesh)obj.frustumCulled=false;
      });
      const mixer=new T.AnimationMixer(source);
      const gait=native?makeRanchAnimator(source,data.clips,mixer,phase):undefined;
      const length=species.length*data.size.z/data.measures;
      let lastTravel=0,lastTurn=0,started=false;
      const base=!native&&chosen&&isNativeMotion?mixer.clipAction(chosen):null;
      if(base){base.time=phase%1*base.getClip().duration;base.play();}
      const idleClip=rests?(find('idle')??find('survey')):undefined;
      const idle=!native&&idleClip&&(!base||idleClip!==chosen)?mixer.clipAction(idleClip).setEffectiveWeight(1).play():null;
      let movingWeight=rests?0:1;
      const event=species.zone==='lane'?(find('blow')??find('leap')):undefined;
      const special=event?mixer.clipAction(event).setLoop(T.LoopOnce,1):null;
      let nextEvent=7+phase,eventTime=0;
      if(special)special.clampWhenFinished=true;
      return {root,height:data.size.y*species.length/data.measures,radius:species.length*Math.hypot(data.size.x,data.size.z)*.58/data.measures,detailed:true,
        navigation:new AnimalNavigation(),recoverIn:0,update:(elapsed,time,moving,motion)=>{
        if(gait){
          // Behaviour accumulates distance across skipped LOD frames, excluding respawns.
          const travel=motion?.travel??0,turn=motion?.turning??0;
          const pace=started&&elapsed>0&&motion?
            ((travel-lastTravel)/length+.16*(turn-lastTurn))/elapsed:moving?.7:0;
          lastTravel=travel;lastTurn=turn;started=true;
          const walking=travelPose(pace,!!waterBirdDraft[species.id]);
          const pose=walking!=='idle'?walking:motion?.state==='watch'?'notice':motion?.state==='forage'?'eat':'idle';
          gait.setPose(pose,pace);
          gait.update(elapsed);
          return;
        }
        clock.value=time+phase;
        if(rests){
          movingWeight+=((moving?1:0)-movingWeight)*(1-Math.exp(-8*elapsed));
          weight.value=movingWeight;
          if(chosen!==idleClip)base?.setEffectiveWeight(movingWeight);
          idle?.setEffectiveWeight(base?1-movingWeight:1);
        }
        if(special&&base&&time>nextEvent){
          eventTime=time+special.getClip().duration-.25;nextEvent=time+16+phase;
          special.reset().play();base.crossFadeTo(special,.28,false);
        }
        if(special&&base&&eventTime&&time>=eventTime){eventTime=0;base.reset().play();special.crossFadeTo(base,.26,false);}
        if(base||idle)mixer.update(elapsed);
      },dispose:()=>{
        mixer.stopAllAction();mixer.uncacheRoot(source);
        for(const material of owned)material.dispose();
        source.traverse(obj=>{const m=obj as T.SkinnedMesh;if(m.isSkinnedMesh)m.skeleton.dispose();});
        this.release(entry);
      }};
    }catch(error){
      this.release(entry)
      if(this.disposed||entry.asset)throw error
      return {...this.portraits.acquire(species,true,phase,true),substitute:true,navigation:new AnimalNavigation(),recoverIn:0}
    }
  }
  private release(entry:Entry){entry.leases--;entry.idle=performance.now();}
  trim() {
    const inactive=[...this.entries.entries()].filter(([,e])=>!e.leases&&e.asset).sort(([,a],[,b])=>a.idle-b.idle);
    const excess=Math.max(0,inactive.length-12);
    inactive.forEach(([key,entry],i)=>{
      if(i<excess||performance.now()-entry.idle>45_000){releaseTree(entry.asset!.root);this.entries.delete(key);}
    });
  }
  dispose() {
    this.disposed=true;
    for(const e of this.entries.values())if(e.asset)releaseTree(e.asset.root);
    this.entries.clear();this.schoolBody.dispose();this.schoolTail.dispose();
  }
}
