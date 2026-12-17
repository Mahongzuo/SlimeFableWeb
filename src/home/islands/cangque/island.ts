import {snowFinish} from '../../../world/snow/finish';
import * as T from 'three';
import {IslandHorizon} from '../horizon';

import {SEA_LEVEL} from '../../layout';
import {inSurfaceFootprint,type GroundSurface,type FluidVolume} from '../../../slime/world';
import type {Box} from '../../../slime/types';
import type {HomeMeadows} from '../../foliage/grass-ism';
import type {IslandMagicPlant,IslandMagicSite} from '../../../magic/contracts';
import {bytes,data,RegionStore,groundGeometry,modelGeometry} from './graphics';
import placement from './placement.json';
import {islandSurfaces} from './surfaces';
import {IslandShadows} from './shadows';
import {IslandForest} from './forest';
import {valleyWater} from '../../../zones/lake-water';

const size=128, offset=placement.z, key=(x:number,z:number)=>x+'_'+z;
type Row=[number,number,number,number?];
type Manifest={farRanges:[number,number,number,number][];lowRanges:[number,number,number,number][];landTiles:Row[];details:Row[];models:({kind:number;r:number;crown?:boolean}|null)[];urban:{x:number;z:number;land:number;bed:number;water:number;bands:[number,number,number,number,number,number][]}};
type Ground={surface:GroundSurface; heights:Float32Array;cover:Uint8Array;water:Int16Array;mesh:T.Mesh;fluids:FluidVolume[];n:number};
type PlantBinding=IslandMagicPlant & {mesh:T.InstancedMesh;index:number;tint:T.Color};
type CrownLevel=0|1|2;
type District={group:T.Group;boxes:Box[];far:boolean;crown:CrownLevel;plants:Map<string,PlantBinding>};
export function islandMargin(x:number,z:number){
  const dz=z-offset, t=(Math.atan2(dz,x)/(2*Math.PI)+1)%1*placement.shore.length;
  const i=Math.floor(t),r=T.MathUtils.lerp(placement.shore[i],placement.shore[(i+1)%placement.shore.length],t-i);
  return Math.hypot(x,dz)-r;
}
export function reservedWater(x:number,z:number){
  return islandMargin(x,z)<180 || Math.abs(x)<135&&z<-100&&z>offset+390;
}

export class CangqueIsland implements IslandMagicSite{
  private regions=new RegionStore();
  private controller?:AbortController;
  private manifest?:Manifest;
  private material?:T.Material;
  private surfaces?:Awaited<ReturnType<typeof islandSurfaces>>;
  private mask?:T.DataTexture;
  private horizon?:T.Mesh;
  private shadows?:IslandShadows;
  private forest?:IslandForest;
  private horizonDirty=false;
  private emptyGrass=new Set<string>();
  private farIndices=new Map<string,Uint32Array>();
  private models=new Map<number,Promise<T.BufferGeometry>>();
  private retryAfter=new Map<string,number>();
  private ground=new Map<string,Ground>();
  private cityLand?:GroundSurface;
  private cityBed:GroundSurface[]=[];
  private cityWater:FluidVolume[]=[];
  private districts=new Map<string,District>();
  private plantStates=new Map<string,[number,number]>();
  private meadows=new Map<string,()=>void>();
  private pending=new Set<string>();
  private demand=new Set<string>();
  private queue:{id:string;load:()=>Promise<void>}[]=[];
  private lastX=Infinity;private lastZ=Infinity;private quality=-1;
  private dirty=false;private failedUntil=0;private flushAt=0;
  private boxesNear:Box[]=[];
  readonly skyline:IslandHorizon;
  constructor(private scene:T.Scene,private meadow:()=>HomeMeadows|undefined,private ctx:any){
    this.skyline=new IslandHorizon(scene,'cangque',0,offset);
  }
  restorePoint(x:number,z:number){
    if(!this.manifest||this.bed(x,z)===undefined)return undefined;
    const id=key(Math.floor(x/size),Math.floor((z-offset)/size));
    if((this.demand.has('d'+id)||this.demand.has('n'+id)||this.demand.has('h'+id))&&this.districts.get(id)?.far!==false)return undefined;
    if((this.bed(x,z)??-100)<SEA_LEVEL-.88&&!this.hullObstacle(x,z))return null;
    return {x:60,z:offset+474};
  }
  get hasTerrain(){return this.ground.size>0;}
  get boxes(){return this.boxesNear;}
  flushImmediate(x:number,z:number,q:number){
    this.flushAt=0;
    if(this.ground.size||this.meadows.size){
      for(let k=0;k<12;k++){
        const before=this.meadows.size+this.emptyGrass.size;
        this.grass(x,z,q);
        if(this.meadows.size+this.emptyGrass.size===before)break;
      }
    }
  }
  sceneReady(x:number,z:number){
    if(!this.manifest||this.bed(x,z)===undefined)return false;
    if(this.queue.length>0||this.pending.size>0||this.dirty||this.horizonDirty)return false;
    if(this.demand.size===0)return false;
    return true;
  }
  loadingProgress(){
    if(!this.manifest)return 0.15;
    const total=Math.max(1,this.demand.size);
    const remaining=this.queue.length+this.pending.size;
    return Math.min(1,0.22+0.78*Math.max(0,(total-remaining)/total));
  }
  private async start(signal:AbortSignal,low:boolean){
    const [manifest,mask,far]=await Promise.all([data<Manifest>('manifest',signal),bytes('court-mask',signal),bytes(low?'horizon-low':'horizon',signal)]);
    if(signal.aborted)return;
    this.mask=new T.DataTexture(new Uint8Array(mask),768,768,T.RedFormat);
    this.mask.magFilter=T.LinearFilter;this.mask.needsUpdate=true;
    const shadows=new IslandShadows();
    this.shadows=shadows;
    const surfaces=await islandSurfaces(this.mask,signal,this.ctx.U.uDaylight,this.ctx,shadows);
    if(signal.aborted){surfaces.dispose();return;}
    // The south quay is part of the masonry batch, 10.12 m above sea level.
    snowFinish(surfaces.main,false,'id<32.&&id!=7.',
      'id==10.||id==13.||abs(frostPoint.y-9.74)<.06');
    snowFinish(surfaces.mountain,false,'true','true');
    this.skyline.bind(surfaces.main);this.skyline.bind(surfaces.mountain);
    this.surfaces=surfaces;this.material=surfaces.main;
    const [count,numIndices]=new Uint32Array(far,0,2);
    const positions=new Float32Array(far,8,count*3);
    const indices=new Uint32Array(far,8+count*12,numIndices);
    for(const [ix,iz,start,n] of (low?manifest.lowRanges:manifest.farRanges))this.farIndices.set(key(ix,iz),indices.subarray(start,start+n));
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    geo.setIndex(new T.BufferAttribute(indices.slice(),1));geo.computeVertexNormals();
    this.horizon=new T.Mesh(geo,surfaces.mountain);
    this.horizon.position.set(0,SEA_LEVEL,offset);
    this.horizon.receiveShadow=true;
    this.scene.userData.cangqueShadows=shadows;
    shadows.load(geo,surfaces.crownDepth,signal).catch(e=>{if(!signal.aborted)console.error('沧阙岛阴影载入失败',e);});
    this.horizon.name='沧阙岛·远山';this.horizon.layers.set(1);this.scene.add(this.horizon);
    const {x,z,land,bed,water,bands}=manifest.urban;
    this.cityLand={min:[-x,offset-z],max:[x,offset+z],height:SEA_LEVEL+land};
    this.cityBed=bands.map(([a,b,l0,l1,r0,r1])=>({
      min:[Math.min(l0,l1),offset+a],max:[Math.max(r0,r1),offset+b],
      edges:[l0,l1,r0,r1],height:SEA_LEVEL+bed,
    }));
    this.cityWater=this.cityBed.map(({min,max,edges})=>({min,max,edges,level:SEA_LEVEL+water}));
    const forest=this.forest=new IslandForest();
    await forest.load(surfaces.main,signal);
    if(signal.aborted)return;
    for(const [id,[burn,frost]] of this.plantStates)forest.paintPlant(id,burn,frost);
    this.scene.add(forest.group);
    this.manifest=manifest;this.lastX=Infinity;
  }
  private async loadGround(ix:number,iz:number,n:number,id:string,signal:AbortSignal){
    const buf=await this.regions.cell('g',id,signal);
    if(signal.aborted||!this.demand.has('g'+id))return;
    const count=n*n,h=new Float32Array(buf,0,count),cover=new Uint8Array(buf,6*count,count),soil=new Uint8Array(buf,7*count,3*count),water=new Int16Array(buf,4*count,count);
    const x=ix*size,z=iz*size,mesh=new T.Mesh(groundGeometry(x,z,n,h,cover,soil),this.material);
    mesh.name='沧阙岛·地形';mesh.layers.set(1);mesh.receiveShadow=true;this.scene.add(mesh);
    mesh.visible=false;this.horizonDirty=true;this.emptyGrass.clear();
    const fluids:FluidVolume[]=[],step=size/(n-1);
    let previous=new Map<string,FluidVolume>();
    for(let j=0;j<n-1;j++){
      const current=new Map<string,FluidVolume>();
      for(let i=0;i<n-1;){
        const level=water[j*n+i],start=i++;
        while(i<n-1&&water[j*n+i]===level)i++;
        if(!level)continue;
        const strip=start+','+i+','+level, south=z+offset+(j+1)*step;
        let volume=previous.get(strip);
        if(volume)volume.max[1]=south;
        else{volume={min:[x+start*step,z+offset+j*step],max:[x+i*step,south],level:SEA_LEVEL+level/10};fluids.push(volume);}
        current.set(strip,volume);
      }
      previous=current;
    }
    this.ground.set(id,{mesh,heights:h,cover,water,n,fluids,
      surface:{min:[x,z+offset],max:[x+size,z+offset+size],height:0,grid:{width:n,height:n,values:Array.from(h,y=>y+SEA_LEVEL)}}});
    this.dirty=true;
  }
  private geometry(t:number,signal:AbortSignal,far:boolean,crown:CrownLevel){
    const tier=this.manifest!.models[t]?.crown?crown:0;
    const cacheKey=far?~t:t+tier*65536;
    let job=this.models.get(cacheKey);
    if(!job){
      const kind=this.manifest!.models[t]!.kind;
      const name=far?'lod':tier===2?'crown-high':tier===1?'crown':'m';
      job=bytes(name+t,signal).then(buf=>modelGeometry(buf,kind));
      if(tier===2)job=job.catch(error=>{if(signal.aborted)throw error;return this.geometry(t,signal,false,1);});
      this.models.set(cacheKey,job);
      job.catch(()=>{if(this.models.get(cacheKey)===job)this.models.delete(cacheKey);});
    }
    return job;
  }
  private async loadDistrict(id:string,signal:AbortSignal,far:boolean,crown:CrownLevel){
    const prefix=far?'l':crown===2?'h':crown===1?'n':'d',raw=await this.regions.cell(far?'l':'d',id,signal);
    if(signal.aborted||!this.demand.has(prefix+id))return;
    const d:{batches:Record<string,number[]>;boxes:number[][]}=JSON.parse(new TextDecoder().decode(raw));
    // The original far district omits the broad city platform cut out of the mountain mesh.
    if(far&&id==='0_0'){
      const core=JSON.parse(new TextDecoder().decode(await this.regions.cell('d',id,signal)));
      if(signal.aborted||!this.demand.has(prefix+id))return;
      d.batches[0]=core.batches[0];
    }
    const entries=Object.entries(d.batches);
    const geos=await Promise.all(entries.map(([t])=>this.geometry(+t,signal,far&&t!=='0',crown)));
    if(signal.aborted||!this.demand.has(prefix+id))return;
    const group=new T.Group(),dummy=new T.Object3D(),plants=new Map<string,PlantBinding>();
    group.position.set(0,SEA_LEVEL,offset);group.name='沧阙岛·街区';
    entries.forEach(([t,rows],j)=>{
      const geo=geos[j],n=rows.length/10,kind=this.manifest!.models[+t]!.kind;
      if(kind===4){
        const pos=geo.attributes.position,level=pos.getY(0),flat=level===6.5;
        const water=valleyWater(this.ctx,geo,0,SEA_LEVEL+level,offset,.37,.20,{
          calm:.48,minReflect:.025,shoreFoam:.016,absorb:[.25,.132,.19],canalWaves:flat?this.surfaces!.waves:undefined,
          band:{colors:[0xabaf8c,0x768e70,0x527361,0x344f47],stops:[.4,1.5,4.5]},levelAt:flat?undefined:(x,z)=>this.inlandLevel(x,z)});
        water.rotation.set(0,0,0);water.position.set(0,0,0);
        if(flat)water.userData.containsWater=(x:number,z:number)=>this.inlandLevel(x,z)===SEA_LEVEL+level;
        this.skyline.bind(water.material);group.add(water);return;
      }
      const mesh=new T.InstancedMesh(geo,this.material,n);
      if(kind===1&&!geo.boundingBox)geo.computeBoundingBox();
      for(let k=0;k<n;k++){
        const i=k*10,s=rows[i+3];
        dummy.position.fromArray(rows,i);dummy.quaternion.fromArray(rows,i+4);dummy.scale.set(s,s*rows[i+8],s);dummy.updateMatrix();
        if(kind===1){
          const packed=rows[i+9],tint=new T.Color().setRGB((packed>>>24&7)+Math.min(.9999,((packed&255)/255)**2),
            Math.min(.9999,((packed>>>8&255)/255)**2),Math.min(.9999,((packed>>>16&255)/255)**2));
          const bounds=geo.boundingBox!;
          const plant:PlantBinding={id:id+':'+t+':'+k,mesh,index:k,tint,
            x:rows[i],y:rows[i+1]+SEA_LEVEL,z:rows[i+2]+offset,height:bounds.max.y*dummy.scale.y,
            radius:Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x),Math.abs(bounds.min.z),Math.abs(bounds.max.z))*s};
          plants.set(plant.id,plant);
          this.applyPlantTint(plant,...(this.plantStates.get(plant.id)??[0,0]));
        }
        mesh.setMatrixAt(k,dummy.matrix);
      }
      if(kind===1)mesh.customDepthMaterial=this.surfaces!.crownDepth;
      mesh.layers.set(1);mesh.castShadow=kind===0 || kind===1;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
    });
    const boxes=d.boxes.map(([x,z,hx,hz,lo,hi,yaw]):Box=>({min:[x-hx,lo+SEA_LEVEL,z+offset-hz],max:[x+hx,hi+SEA_LEVEL,z+offset+hz],yaw,name:'沧阙岛建筑'}));
    this.scene.add(group);const previous=this.districts.get(id);if(previous)this.removeDistrict(previous);
    this.districts.set(id,{group,boxes,far,crown,plants});
    this.syncForest();if(!far||previous?.boxes.length)this.dirty=true;
  }
  private syncForest(){this.forest?.sync(new Set([...this.districts].filter(([,d])=>!d.far).map(([id])=>id)));}
  plantsNear(x:number,z:number,radius:number):IslandMagicPlant[]{
    if(!this.hasTerrain)return [];
    const plants:IslandMagicPlant[]=[],reach=radius+32;
    for(let iz=Math.floor((z-offset-reach)/size);iz<=Math.floor((z-offset+reach)/size);iz++)
      for(let ix=Math.floor((x-reach)/size);ix<=Math.floor((x+reach)/size);ix++){
        const district=this.districts.get(key(ix,iz));if(!district)continue;
        for(const plant of district.plants.values())
          if(Math.hypot(plant.x-x,plant.z-z)<=radius+plant.radius*.6)plants.push(plant);
      }
    return plants;
  }
  paintPlant(id:string,burn:number,frost:number){
    const previous=this.plantStates.get(id),b=Math.round(burn*255),f=Math.round(frost*255);
    if((previous?.[0]??0)===b&&(previous?.[1]??0)===f)return;
    if(b||f)this.plantStates.set(id,[b,f]);else this.plantStates.delete(id);
    const plant=this.districts.get(id.split(':',1)[0])?.plants.get(id);
    if(plant)this.applyPlantTint(plant,b,f);
    this.forest?.paintPlant(id,b,f);
  }
  private applyPlantTint({mesh,index,tint}:PlantBinding,burn:number,frost:number){
    // The integer components carry palette and magic state without altering the original tint.
    mesh.setColorAt(index,new T.Color().setRGB(tint.r,tint.g+burn,tint.b+frost));
    mesh.instanceColor!.needsUpdate=true;
  }
  inlandLevel(x:number,z:number){
    const tx=x/size,tz=(z-offset)/size,ix=Math.floor(tx),iz=Math.floor(tz);
    const g=this.ground.get(key(ix,iz));if(!g)return undefined;
    if(this.cityLand&&inSurfaceFootprint(this.cityLand,x,z))return this.cityWater.find(s=>inSurfaceFootprint(s,x,z))?.level;
    const level=g.water[Math.floor((tz-iz)*(g.n-1))*g.n+Math.floor((tx-ix)*(g.n-1))];
    return level?SEA_LEVEL+level/10:undefined;
  }
  private sample(x:number,z:number,cover:boolean){
    const ix=Math.floor(x/size),iz=Math.floor((z-offset)/size),g=this.ground.get(key(ix,iz));
    if(!g)return undefined;
    const u=(x/size-ix)*(g.n-1),v=((z-offset)/size-iz)*(g.n-1),i=Math.floor(u),j=Math.floor(v);
    const k=j*g.n+i,a=u-i,b=v-j,arr=cover?g.cover:g.heights;
    const val=a+b<=1?arr[k]*(1-a-b)+arr[k+1]*a+arr[k+g.n]*b:arr[k+1+g.n]*(a+b-1)+arr[k+1]*(1-b)+arr[k+g.n]*(1-a);
    return cover?val/255:val+SEA_LEVEL;
  }
  hullObstacle(x:number,z:number){
    for(const b of this.boxesNear){
      if(b.min[1]>SEA_LEVEL+2.2 || b.max[1]<SEA_LEVEL-.88)continue;
      const hx=(b.max[0]-b.min[0])/2,hz=(b.max[2]-b.min[2])/2;
      const dx=x-b.min[0]-hx,dz=z-b.min[2]-hz;
      if(Math.abs(dx)>hx+hz+1||Math.abs(dz)>hx+hz+1)continue;
      const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);
      if(Math.abs(dx*c-dz*s)<hx+.7 && Math.abs(dx*s+dz*c)<hz+.7)return true;
    }
    return false;
  }
  cityFloor(x:number,z:number){
    if(!this.cityLand||!inSurfaceFootprint(this.cityLand,x,z))return undefined;
    if(!this.ground.has(key(Math.floor(x/size),Math.floor((z-offset)/size))))return undefined;
    return this.cityBed.find(s=>inSurfaceFootprint(s,x,z))?.height??this.cityLand.height;
  }
  bed(x:number,z:number){return this.cityFloor(x,z)??this.sample(x,z,false);}
  private grass(x:number,z:number,q:number){
    const service=this.meadow();if(!service)return;
    const sx=Math.floor(x/32),sz=Math.floor(z/32),range=q<.65?1:2;
    const keep=new Set<string>();
    let created=false;
    for(let r=0;r<=range;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
      const id=key(sx+i,sz+j);keep.add(id);
      if(created||this.meadows.has(id)||this.emptyGrass.has(id))continue;
      const px=(sx+i)*32,pz=(sz+j)*32;
      if(this.bed(px+16,pz+16)===undefined)continue;
      if(![2,10,18,26].some(a=>[2,10,18,26].some(b=>(this.sample(px+a,pz+b,true)??0)>.1))){this.emptyGrass.add(id);continue;}
      const drop=service.addIslandMeadow(this.scene,{min:[px,pz],max:[px+32,pz+32]},
        (a,b)=>this.bed(a,b)??SEA_LEVEL,(a,b)=>this.sample(a,b,true)??0);
      this.meadows.set(id,drop);created=true;
    }
    for(const id of this.emptyGrass)if(!keep.has(id))this.emptyGrass.delete(id);
    for(const [id,drop] of this.meadows)if(!keep.has(id)){drop();this.meadows.delete(id);}
  }
  private removeDistrict(d:District){
    d.group.removeFromParent();d.group.children.forEach(c=>{if(c.userData.releaseWater)c.userData.releaseWater();else (c as T.InstancedMesh).dispose();});
  }
  update(x:number,z:number,q:number){
    const inset=Math.min(1450-islandMargin(x,z),-180-z);
    this.skyline.update(inset,!!this.manifest&&this.districts.has('0_0'),performance.now());
    if(inset<0){if(this.controller){this.clear();return true;}return false;}
    const now=performance.now();
    if(!this.controller){
      if(now<this.failedUntil)return false;
      this.controller=new AbortController();const signal=this.controller.signal;
      this.start(signal,q<.65).catch(e=>{if(!signal.aborted){console.warn(e);this.clear();this.failedUntil=performance.now()+3000;}});
    }
    if(!this.manifest)return false;
    const signal=this.controller.signal;
    if(Math.hypot(x-this.lastX,z-this.lastZ)>16 || this.quality!==q){
      if(this.quality!==q){this.shadows?.setQuality(q);this.surfaces?.setQuality(q);}
      this.lastX=x;this.lastZ=z;this.quality=q;
      this.demand.clear();this.queue=[];
      const localZ=z-offset,candidates:{id:string;dist:number;load:()=>Promise<void>}[]=[];
      for(const [prefix,rows] of [['g',this.manifest.landTiles],['d',this.manifest.details]] as const){
        for(const [ix,iz,param,landmarks] of rows){
          const id=key(ix,iz),dist=Math.hypot(ix*size+64-x,iz*size+64-localZ);
          const far=prefix==='d'&&dist>(q<.4?125:q<.65?185:275)+param;
          if(prefix==='g'?dist>(q<.4?235:320):far&&id!=='0_0'&&(!landmarks||dist>(q<.4?2200:3200)))continue;
          const previous=this.districts.get(id)?.crown??0;
          const crown:CrownLevel=prefix==='d'&&!far&&q>=.65&&dist<(previous?150:115)
            ?dist<(previous===2?84:64)?2:1:0;
          const full=(far?'l':crown===2?'h':crown===1?'n':prefix)+id;this.demand.add(full);
          if(prefix==='g'?!this.ground.has(id):this.districts.get(id)?.far!==far || this.districts.get(id)?.crown!==crown)
            candidates.push({id:full,dist:dist-(prefix==='d'?Math.min(param,200):0),load:()=>prefix==='g'?this.loadGround(ix,iz,param,id,signal):this.loadDistrict(id,signal,far,crown)});
        }
      }
      for(const id of this.retryAfter.keys())if(!this.demand.has(id))this.retryAfter.delete(id);
      this.queue=candidates.sort((a,b)=>a.dist-b.dist);
      for(const [id,g] of this.ground)if(!this.demand.has('g'+id)){g.mesh.removeFromParent();g.mesh.geometry.dispose();this.ground.delete(id);this.horizonDirty=true;}
      for(const [id,d] of this.districts)if(!this.demand.has('d'+id)&&!this.demand.has('n'+id)&&!this.demand.has('h'+id)&&!this.demand.has('l'+id)){this.removeDistrict(d);this.districts.delete(id);}
      this.syncForest();
      this.dirty=true;
    }
    if(this.retryAfter.size && [...this.retryAfter.values()].some(t=>t<=now))this.lastX=Infinity;
    while(this.pending.size<4&&this.queue.length){
      const job=this.queue.shift()!;if(this.pending.has(job.id)||(this.retryAfter.get(job.id)??0)>now)continue;
      this.retryAfter.delete(job.id);
      this.pending.add(job.id);
      job.load().catch(e=>{if(!signal.aborted){console.warn(e);this.retryAfter.set(job.id,performance.now()+3000);}}).finally(()=>{if(!signal.aborted)this.pending.delete(job.id);});
    }
    if(this.ground.size||this.meadows.size)this.grass(x,z,q);
    if(!this.dirty||now<this.flushAt)return false;
    this.flushAt=now+240;this.dirty=false;
    if(this.horizonDirty){
      const geo=this.horizon!.geometry,index=geo.index!,array=index.array;
      let cursor=0;
      for(const [id,triangles] of this.farIndices){
        const g=this.ground.get(id);
        if(g){g.mesh.visible=true;continue;}
        array.set(triangles,cursor);cursor+=triangles.length;
      }
      index.needsUpdate=true;geo.setDrawRange(0,cursor);this.horizonDirty=false;
    }
    this.boxesNear=[];
    for(const d of this.districts.values())for(const box of d.boxes){
      const cx=(box.min[0]+box.max[0])*.5,cz=(box.min[2]+box.max[2])*.5;
      const reach=110+(box.max[0]-box.min[0]+box.max[2]-box.min[2])*.5;
      if(Math.abs(cx-x)<reach&&Math.abs(cz-z)<reach)this.boxesNear.push(box);
    }
    return true;
  }
  extend(surfaces:GroundSurface[],fluids:FluidVolume[]){
    const near=({min,max}:GroundSurface|FluidVolume)=>max[0]>=this.lastX-110&&min[0]<=this.lastX+110&&max[1]>=this.lastZ-110&&min[1]<=this.lastZ+110;
    let hasGround=false;
    for(const g of this.ground.values()){
      if(!near(g.surface))continue;
      hasGround=true;
      surfaces.push(g.surface);
      fluids.unshift(...g.fluids);
    }
    if(hasGround&&this.cityLand&&near(this.cityLand)){
      surfaces.push(this.cityLand,...this.cityBed.filter(near));
      fluids.unshift(...this.cityWater.filter(near));
    }
  }
  clear(){
    this.skyline.reset();
    if(this.scene.userData.cangqueShadows===this.shadows)delete this.scene.userData.cangqueShadows;
    this.shadows?.dispose();this.shadows=undefined;
    this.forest?.dispose();this.forest=undefined;
    this.regions.clear();this.controller?.abort();this.controller=undefined;this.manifest=undefined;
    for(const g of this.ground.values()){g.mesh.removeFromParent();g.mesh.geometry.dispose();}
    for(const d of this.districts.values())this.removeDistrict(d);
    for(const m of this.models.values())m.then(g=>g.dispose(),()=>{});
    for(const drop of this.meadows.values())drop();
    this.horizon?.removeFromParent();this.horizon?.geometry.dispose();this.surfaces?.dispose();this.surfaces=undefined;
    this.horizon=undefined;this.mask?.dispose();this.material=undefined;
    this.ground.clear();this.districts.clear();this.models.clear();this.meadows.clear();this.emptyGrass.clear();this.farIndices.clear();
    this.cityLand=undefined;this.cityBed=[];this.cityWater=[];
    this.boxesNear=[];this.pending.clear();this.demand.clear();this.retryAfter.clear();this.queue=[];this.lastX=Infinity;this.dirty=false;
  }
}

