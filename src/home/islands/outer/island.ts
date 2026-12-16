import * as T from 'three';
import {IslandHorizon,type HorizonId} from '../horizon';
import type {Box} from '../../../slime/types';
import type {GroundSurface,FluidVolume} from '../../../slime/world';
import type {HomeMeadows} from '../../foliage/grass-ism';
import type {IslandMagicPlant} from '../../../magic/contracts';
import {SEA_LEVEL} from '../../layout';
import {valleyWater} from '../../../zones/lake-water';
import {IslandShadows} from '../cangque/shadows';
import {islandMaterials} from './materials';
import {IslandAssets} from './assets';
import {coastMargin,toWorld,type SiteMap} from './maps';
import {inLotusPool,lotusVolumes,lotusLevel} from './lotus-pool';
import {plantLevel,type PlantLevel} from './plant-detail';
import {splitIslandCanal} from './island-water';
import {eastMarket,trimEntry} from '../four-harbors/market';

type Manifest={models:({kind:number;far:boolean;r:number;terrain:boolean}|null)[];districts:number[][];terrains:number[][]};
type Ground={releaseMask?:()=>void;surface:GroundSurface;n:number;h:Float32Array;w:Int16Array;cover:Uint8Array;fluids:FluidVolume[]};
type Target=IslandMagicPlant&{mesh:T.InstancedMesh;i:number;matrix:T.Matrix4;color:T.Color;kind:'tree'|'rock'|'wood';box?:Box;visualLevel?:PlantLevel;solidGeometry?:T.BufferGeometry};
type Far={mesh:T.InstancedMesh;i:number;matrix:T.Matrix4;id?:string;color:T.Color};
type PlantBatch={type:number;radius:number;plants:Target[];meshes:Map<PlantLevel,T.InstancedMesh>;pending:Set<PlantLevel>;failed?:Set<PlantLevel>};
type Tile={group:T.Group;plants:Target[];foliage?:PlantBatch[]};
const matrix=new T.Object3D(),zero=new T.Matrix4().makeScale(0,0,0);
function rowMatrix(row:number[],i:number){
 matrix.position.fromArray(row,i);matrix.quaternion.fromArray(row,i+4).normalize();
 matrix.scale.set(row[i+3],row[i+3]*row[i+8],row[i+3]);matrix.updateMatrix();return matrix.matrix;
}
function colorOf(p:number){return new T.Color().setRGB((p>>>24&7)+Math.min(.999,(p%256/255)**2),Math.min(.999,((p>>>8&255)/255)**2),Math.min(.999,((p>>>16&255)/255)**2));}
function tint(c:T.Color,b:number,f:number){
 const v=c.clone();v.r%=1;v.lerp(new T.Color(.055,.032,.018),b*.96).lerp(new T.Color(.63,.83,.93),f*.88);v.r+=Math.floor(c.r);return v;
}

export class OuterIsland{
 private controller?:AbortController;
 private assets?:IslandAssets;
 private mats?:Awaited<ReturnType<typeof islandMaterials>>;
 private shadows?:IslandShadows;
 private manifest?:Manifest;
 private root=new T.Group();
 readonly skyline:IslandHorizon;
 private horizonReady=false;
 private far=new Map<string,Far[]>();
 private tiles=new Map<string,Tile>();
 private solids=new Map<string,Box[]>();
 private grounds=new Map<string,Ground>();
 private grass=new Map<string,()=>void>();
 private emptyGrass=new Set<string>();
 private plants=new Map<string,Target>();
 private states=new Map<string,[number,number,boolean]>();
 private desired=new Set<string>();
 private pending=new Set<string>();
 private queue:{id:string;dist:number;load:()=>Promise<void>}[]=[];
 private retries=new Map<string,number>();
 private lastX=Infinity;private lastZ=Infinity;private lastQuality=-1;
 private plantX=Infinity;private plantZ=Infinity;private plantQuality=-1;
 private plantRefresh=new Set<string>();
 private dirty=false;private refreshAt=0;private startAfter=0;
 private props?:Tile;
 private market?:ReturnType<typeof eastMarket>;
 private owned:(T.BufferGeometry|T.Material)[]=[];
 boxes:Box[]=[];
 private lotus:FluidVolume[];
 constructor(readonly map:SiteMap,private scene:T.Scene,private service:()=>HomeMeadows|undefined,private ctx:any){
  this.skyline=new IslandHorizon(scene,map.id as HorizonId,map.center[0],map.center[1],map.yaw);
  this.lotus=map.id==='atlantis'?lotusVolumes(map.center[0],map.center[1]):[];
  this.root.name=map.name;this.root.rotation.y=map.yaw;this.root.position.set(map.center[0],SEA_LEVEL,map.center[1]);
 }
 get hasTerrain(){return this.grounds.size>0;}
 private async start(signal:AbortSignal){
  const assets=this.assets=new IslandAssets(this.map.id,signal),shadows=this.shadows=new IslandShadows();
  const manifest=await assets.json<Manifest>('manifest');signal.throwIfAborted();
  const mats=await islandMaterials(this.map,assets,this.ctx,signal,shadows);if(signal.aborted){mats.dispose();return;}
  for(const m of [...mats.main,mats.plant,mats.crystal,mats.glass,mats.petal,mats.cascade])this.skyline.bind(m);
  mats.setQuality(this.ctx.U.uGrassDensity?.value??1);
  shadows.setQuality(this.ctx.U.uGrassDensity?.value??1);
  this.mats=mats;this.manifest=manifest;this.scene.add(this.root);this.root.updateMatrixWorld(true);
  const horizon=await assets.json<Record<string,Record<string,number[]>>>('horizon');signal.throwIfAborted();
  const entries=Object.entries(horizon).sort(([a],[b])=>Number(manifest.models[+b]!.kind===4)-Number(manifest.models[+a]!.kind===4));
  for(let h=0;h<entries.length;h+=6)await Promise.all(entries.slice(h,h+6).map(async([t,groups])=>{
   const m=manifest.models[+t]!,geo=await assets.geometry(+t,m.kind,m.far);signal.throwIfAborted();
   // Water has an independent pass and membership. Only the detailed site owns its surface.
   if(m.kind===4){
    const atlantis=this.map.id==='atlantis',localLevel=atlantis?6.5:6.8,level=SEA_LEVEL+localLevel;
    const {flat,other}=splitIslandCanal(geo,localLevel,atlantis);
    if(flat&&flat!==geo)this.owned.push(flat);
    if(other)this.owned.push(other);
    for(const rows of Object.values(groups))for(let i=0;i<rows.length;i+=10){
      for(const [part,canal] of [[flat,true],[flat?other:geo,false]] as const){
       if(!part)continue;
       const water=valleyWater(this.ctx,part,0,level,0,.35,.18,{
         calm:canal?.39:.61,absorb:atlantis?(canal?[.26,.065,.062]:[.52,.15,.17]):[.32,.12,.27],minReflect:canal?.027:.055,
         band:{colors:atlantis?[0x91c8ab,0x58b89a,0x348f7e,0x246865]:[0x9ba98a,0x718e6b,0x548466,0x38674e],stops:[.4,2,6]},
         ...(canal?{canalWaves:mats.canalWaves,shoreFoam:.018}:{levelAt:(x:number,z:number)=>this.inlandLevel(x,z)}),
       });
       if(canal){
        water.name=this.map.id+'-canal';
        water.userData.containsWater=(x:number,z:number)=>Math.abs((this.inlandLevel(x,z)??Infinity)-level)<.002;
        water.userData.mirrorEnabled=()=>this.lastQuality>=.45&&this.ctx.pipeline.water.uDaylight.value>.18;
        water.userData.mirrorCadence=2;
        mats.finishCanal(water.material);
       }else if(atlantis)mats.tintRingWater(water.material);
       this.skyline.bind(water.material);rowMatrix(rows,i).decompose(water.position,water.quaternion,water.scale);this.root.add(water);
      }
    }return;
   }
   const mesh=this.mesh(geo,m.kind,m.r,Object.values(groups).reduce((n,r)=>n+r.length/10,0),m.terrain);
   let n=0,visible=0;
   for(const [key,rows] of Object.entries(groups)){
    const list=this.far.get(key)??[];this.far.set(key,list);
    for(let i=0;i<rows.length;i+=10){
     const original=rowMatrix(rows,i).clone(),color=colorOf(rows[i+9]),id=this.plantId(+t,rows,i);
     const state=this.states.get(id);mesh.setMatrixAt(n,this.tiles.has(key)||state?.[2]?zero:original);
     if(!this.tiles.has(key)&&!state?.[2])visible++;
     if(m.kind<=1)mesh.setColorAt(n,m.kind===1&&state?tint(color,state[0],state[1]):color);
     list.push({mesh,i:n++,matrix:original,color,id:m.kind===1?id:undefined});
    }
   }
   // Geometry can initially be hidden under an already loaded district.
   mesh.userData.visibleCount=visible;mesh.visible=visible>0;mesh.frustumCulled=false;this.root.add(mesh);
  }));
  this.horizonReady=true;
  await shadows.load(null,mats.depth,signal,{yaw:this.map.yaw,batches:()=>assets.json('shadow-casters'),geometry:t=>{
    const m=manifest.models[t]!;return assets.geometry(t,m.kind,m.far);
  }});
  if(!signal.aborted)(this.scene.userData.outerShadows??=new Set()).add(shadows);
 }
 private mesh(geo:T.BufferGeometry,kind:number,r:number,n:number,terrain:boolean){
  const m=this.mats!,material=kind===2?(r<1.5?m.petal:r>6?m.crystal:m.glass):kind===3?m.glass:kind===5?m.cascade:kind===1?m.plant:terrain?m.land:m.main;
  const mesh=new T.InstancedMesh(geo,material,n);mesh.layers.set(1);mesh.receiveShadow=true;mesh.castShadow=kind<=1;
  if(material===m.petal)mesh.renderOrder=2;
  if(kind===1){
   mesh.customDepthMaterial=m.depth;
   mesh.userData.omitSmallFoliageInMirror=r<2.85;
  }
  return mesh;
 }
 private plantId(t:number,r:number[],i:number){return [this.map.id,t,r[i],r[i+1],r[i+2]].join(':');}
 private farVisible(key:string,visible:boolean){
  for(const p of this.far.get(key)??[]){
   const state=p.id?this.states.get(p.id):undefined;
   if(!state?.[2])p.mesh.userData.visibleCount+=visible?1:-1;
   p.mesh.visible=p.mesh.userData.visibleCount>0;p.mesh.setMatrixAt(p.i,visible&&!state?.[2]?p.matrix:zero);
   p.mesh.instanceMatrix.needsUpdate=true;
   if(p.id){p.mesh.setColorAt(p.i,state?tint(p.color,state[0],state[1]):p.color);p.mesh.instanceColor!.needsUpdate=true;}
  }
 }
 private async loadTile(key:string,signal:AbortSignal){
  const assets=this.assets!,manifest=this.manifest!,rows=await assets.json<Record<string,number[]>>('d'+key);
  const entries=Object.entries(rows).filter(([t])=>manifest.models[+t]!.kind!==4);
  const geos=await Promise.all(entries.map(async([t,r])=>{
    const m=manifest.models[+t]!,p=toWorld(this.map,r[0],0,r[2]);
    const distant=Math.hypot(p[0]-this.lastX,p[2]-this.lastZ)>135+Math.min(m.r,60);
    const base=await assets.geometry(+t,m.kind,m.far&&distant&&m.terrain);
    return {base,far:m.kind===1&&m.far?await assets.geometry(+t,m.kind,true):base};
  }));
  if(signal.aborted||!this.desired.has('d'+key))return;
  const tile:Tile={group:new T.Group(),plants:[],foliage:[]};
  entries.forEach(([t,r],j)=>{
   const m=manifest.models[+t]!,{base:geo,far}=geos[j],n=r.length/10;
   const mesh=this.mesh(m.kind===1?far:geo,m.kind,m.r,n,m.terrain);tile.group.add(mesh);
   const batch:PlantBatch|undefined=m.kind===1?{type:+t,radius:m.r,plants:[],meshes:new Map([[3,mesh]]),pending:new Set()}:undefined;
   if(batch)tile.foliage!.push(batch);
   if(m.kind===1&&!geo.boundingBox)geo.computeBoundingBox();
   for(let k=0;k<n;k++){
    const i=k*10,mat=rowMatrix(r,i);mesh.setMatrixAt(k,mat);
    if(m.kind===0)mesh.setColorAt(k,colorOf(r[i+9]));
    if(m.kind===1){
     const [x,y,z]=toWorld(this.map,r[i],r[i+1],r[i+2]),id=this.plantId(+t,r,i);
     const bounds=geo.boundingBox!,height=Math.max(.25,(bounds.max.y-bounds.min.y)*r[i+3]*r[i+8]),radius=Math.min(6,Math.max(.35,m.r*r[i+3]*.48));
     const p:Target={id,x,y,z,height,radius,kind:'tree',mesh,i:k,matrix:mat.clone(),color:colorOf(r[i+9]),solidGeometry:geo};
     if(height>3.6&&bounds.min.y<1&&radius>1)p.box={name:'岛上树干',min:[x-.19,y,z-.19],max:[x+.19,y+height*.62,z+.19]};
     this.plants.set(id,p);tile.plants.push(p);batch!.plants.push(p);this.apply(p);
    }
   }
   mesh.computeBoundingSphere();
  });
  this.farVisible(key,false);this.tiles.set(key,tile);this.root.add(tile.group);this.dirty=true;
  this.updateFoliageTile(key,tile,this.plantX,this.plantZ,this.plantQuality);
 }
 private updateFoliageTile(key:string,tile:Tile,x:number,z:number,quality:number){
  const assets=this.assets;if(!assets)return;
  for(const batch of tile.foliage??[]){
   const needed=new Set<PlantLevel>();
   // In deep shade, keep one batch per plant type and district. The nearest shrubs still keep their silhouette.
   let nightLevel:PlantLevel|undefined;
   if(quality===.35)nightLevel=batch.plants.some(p=>(p.x-x)**2+(p.z-z)**2<54**2)?1:3;
   const levels=batch.plants.map(p=>{
    const level=nightLevel??plantLevel(Math.hypot(p.x-x,p.z-z),quality,p.visualLevel);
    p.visualLevel=level;
    if(level<3&&!batch.meshes.has(level))needed.add(level);
    return level;
   });
   for(const level of needed){
    if(batch.pending.has(level)||batch.failed?.has(level))continue;
    batch.pending.add(level);
    const detail=level===0?'high':level===2?'middle':undefined;
    assets.geometry(batch.type,1,false,detail).then(geo=>{
     batch.pending.delete(level);
     if(this.tiles.get(key)!==tile)return;
     const mesh=this.mesh(geo,1,batch.radius,batch.plants.length,false);
     mesh.count=0;mesh.visible=false;mesh.name='island-foliage-lod-'+level;
     batch.meshes.set(level,mesh);tile.group.add(mesh);
     this.plantRefresh.add(key);
    }).catch(e=>{
     batch.pending.delete(level);
     (batch.failed??=new Set()).add(level);
     if(this.tiles.get(key)===tile)console.warn(this.map.name,'植被精度分包',e);
    });
   }
   const selected=levels.map(level=>{
    while(!batch.meshes.has(level))level=(level+1) as PlantLevel;
    return batch.meshes.get(level)!;
   });
   if(batch.plants.every((p,i)=>p.mesh===selected[i]))continue;
   for(const mesh of batch.meshes.values())mesh.count=0;
   batch.plants.forEach((p,i)=>{
    const mesh=selected[i];p.mesh=mesh;p.i=mesh.count++;this.apply(p,false);
   });
   for(const mesh of batch.meshes.values()){
    mesh.visible=mesh.count>0;
    if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true;mesh.computeBoundingSphere();}
   }
  }
 }
 private async loadGround(key:string,n:number,signal:AbortSignal){
  const raw=await this.assets!.read('g'+key);
  if(signal.aborted||!this.desired.has('g'+key))return;
  const count=n*n,h=new Float32Array(raw,0,count),w=new Int16Array(raw,count*4,count),cover=new Uint8Array(raw,count*6);
  const [ix,iz]=key.split('_').map(Number),x=this.map.center[0]+128*ix,z=this.map.center[1]+128*iz,step=128/(n-1);
  const fluids:FluidVolume[]=[];let last=new Map<string,FluidVolume>();
  for(let j=0;j<n-1;j++){
   const next=new Map<string,FluidVolume>();
   for(let i=0;i<n-1;){
    const a=i,level=w[j*n+i++];while(i<n-1&&w[j*n+i]===level)i++;if(!level||this.lotus.length&&level===3995)continue;
    const id=[a,i,level].join(','),south=z+(j+1)*step;let v=last.get(id);
    if(v)v.max[1]=south;else{v={min:[x+a*step,z+j*step],max:[x+i*step,south],level:SEA_LEVEL+level/100};fluids.push(v);}next.set(id,v);
   }last=next;
  }
  if(this.map.id==='four-harbors'&&iz===0&&(ix===2||ix===3))trimEntry(cover,n,128*ix,128*iz);
  const releaseMask=this.service()?.groundMask.tile(x,z,n,cover);
  this.grounds.set(key,{n,h,w,cover,fluids,releaseMask,surface:{min:[x,z],max:[x+128,z+128],height:0,grid:{width:n,height:n,values:Array.from(h,v=>v+SEA_LEVEL)}}});
  this.dirty=true;this.emptyGrass.clear();
 }
 private async loadBoxes(key:string,signal:AbortSignal){
  const rows=await this.assets!.json<number[][]>('b'+key);if(signal.aborted||!this.desired.has('b'+key))return;
  const [cx,cz]=this.map.center;
  this.solids.set(key,rows.map(([x,z,hx,hz,lo,hi,yaw])=>({name:this.map.name+'建筑',min:[cx+x-hx,SEA_LEVEL+lo,cz+z-hz],max:[cx+x+hx,SEA_LEVEL+hi,cz+z+hz],yaw})));
  this.dirty=true;
 }
 private sample(x:number,z:number,kind:'h'|'w'|'cover'){
  const tx=(x-this.map.center[0])/128,tz=(z-this.map.center[1])/128,ix=Math.floor(tx),iz=Math.floor(tz);
  const g=this.grounds.get(ix+'_'+iz);if(!g)return;
  const u=(tx-ix)*(g.n-1),v=(tz-iz)*(g.n-1),i=Math.floor(u),j=Math.floor(v),k=j*g.n+i;
  if(kind==='w')return g.w[k]?SEA_LEVEL+g.w[k]/100:undefined;
  const a=u-i,b=v-j,arr=g[kind],val=a+b<=1?arr[k]*(1-a-b)+arr[k+1]*a+arr[k+g.n]*b:arr[k+g.n+1]*(a+b-1)+arr[k+1]*(1-b)+arr[k+g.n]*(1-a);
  return kind==='h'?SEA_LEVEL+val:val/255;
 }
 bed(x:number,z:number){return this.sample(x,z,'h');}
 inlandLevel(x:number,z:number){
  if(this.lotus.length&&Math.hypot(x-this.map.center[0],z-this.map.center[1])<47)
   return this.hasTerrain&&inLotusPool(x-this.map.center[0],z-this.map.center[1])?lotusLevel:undefined;
  return this.sample(x,z,'w');
 }
 cover(x:number,z:number){return this.sample(x,z,'cover')??0;}
 cityFloor(x:number,z:number){return this.bed(x,z);}
 readyAt(x:number,z:number){
   if(this.bed(x,z)===undefined)return false;
   const key=Math.floor((x-this.map.center[0])/128)+'_'+Math.floor((z-this.map.center[1])/128);
   return this.tiles.has(key)&&[...this.desired].filter(k=>k.startsWith('b')).every(k=>this.solids.has(k.slice(1)));
 }
 flushImmediate(x:number,z:number,q:number){
   this.refreshAt=0;
   for(let k=0;k<12;k++){
     const before=this.grass.size+this.emptyGrass.size;
     this.meadow(x,z,q);
     if(this.grass.size+this.emptyGrass.size===before)break;
   }
 }
 sceneReady(x:number,z:number){
   if(!this.manifest||!this.horizonReady||!this.readyAt(x,z)||this.desired.size===0)return false;
   if(this.queue.length>0||this.pending.size>0||this.dirty||this.plantRefresh.size>0)return false;
   for(const tile of this.tiles.values()){
     for(const batch of tile.foliage??[]){
       if(batch.pending.size>0)return false;
     }
   }
   return true;
 }
 loadingProgress(){
   if(!this.manifest)return 0.12;
   if(!this.horizonReady)return 0.28;
   const total=Math.max(1,this.desired.size);
   const remaining=this.queue.length+this.pending.size;
   return Math.min(1,0.3+0.7*Math.max(0,(total-remaining)/total));
 }
 restorePoint(x:number,z:number){
  if(this.bed(x,z)===undefined)return undefined;
  if(this.bed(x,z)!<SEA_LEVEL-.88&&!this.hullObstacle(x,z))return null;
  const [a,,b]=toWorld(this.map,this.map.berth[0],0,this.map.berth[1]);return {x:a,z:b};
 }
 hullObstacle(x:number,z:number){
  return this.boxes.some(b=>{
   if(b.min[1]>SEA_LEVEL+2.2||b.max[1]<SEA_LEVEL-.88)return false;
   const dx=x-(b.min[0]+b.max[0])/2,dz=z-(b.min[2]+b.max[2])/2,c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);
   return Math.abs(c*dx-s*dz)<(b.max[0]-b.min[0])/2+.65&&Math.abs(s*dx+c*dz)<(b.max[2]-b.min[2])/2+.65;
  });
 }
 plantsNear(x:number,z:number,r:number){return [...this.plants.values()].filter(p=>Math.hypot(p.x-x,p.z-z)<r+p.radius*.6);}
 private apply(p:Target,upload=true){
  const [burn,frost,broken]=this.states.get(p.id)??[0,0,false];
  p.mesh.setColorAt(p.i,tint(p.color,burn,frost));
  p.mesh.setMatrixAt(p.i,broken?zero:p.matrix);
  if(upload){p.mesh.instanceColor!.needsUpdate=true;p.mesh.instanceMatrix.needsUpdate=true;}
 }
 paintPlant(id:string,b:number,f:number,broken=false){
   if(!id.startsWith(this.map.id+':'))return;
   const prev=this.states.get(id);if((prev?.[0]??0)===b&&(prev?.[1]??0)===f&&(prev?.[2]??false)===broken)return;
   if(b||f||broken)this.states.set(id,[b,f,broken]);else this.states.delete(id);
   const p=this.plants.get(id);if(p)this.apply(p);if(!!prev?.[2]!==broken)this.dirty=true;
 }
 solid(id:string){
  const p=this.plants.get(id);if(!p)return;
  this.root.updateMatrixWorld(true);
  return {geom:p.solidGeometry??p.mesh.geometry,m:p.matrix.clone().premultiply(p.mesh.matrixWorld)};
 }
 private garden(){
  if(this.props)return;
  const [gx,,gz]=this.map.garden,[x,,z]=toWorld(this.map,gx,0,gz);
  if(this.bed(x,z)===undefined)return;
  const group=new T.Group(),plants:Target[]=[];group.layers.set(1);
  for(const [kind,dx,dz] of [['wood',0,0],['rock',2,1]] as const){
    const wx=x+dx,wz=z+dz,y=this.bed(wx,wz);if(y===undefined)continue;
    const geo=kind==='wood'?new T.CylinderGeometry(.27,.39,2.1,11).rotateZ(1.29).translate(0,.58,0):new T.IcosahedronGeometry(.72,1).scale(1,.77,.80).translate(0,.48,0);
    const material=new T.MeshStandardMaterial({color:kind==='wood'?0x886044:0x8d9186,roughness:.88});this.owned.push(geo,material);
    const mesh=new T.InstancedMesh(geo,material,1);mesh.layers.set(1);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    const p:Target={id:this.map.id+':garden:'+kind,kind,x:wx,y,z:wz,height:1.12,radius:1,mesh,i:0,matrix:new T.Matrix4().makeTranslation(wx,y,wz),color:new T.Color(.999,.999,.999),
     box:{name:'港边'+(kind==='wood'?'断木':'松石'),min:[wx-(kind==='wood'?1:.57),y,wz-.37],max:[wx+(kind==='wood'?1:.57),y+.79,wz+.37]}};
    plants.push(p);this.plants.set(p.id,p);this.apply(p);
  }
  this.props={group,plants};this.scene.add(group);this.dirty=true;
 }
 private meadow(x:number,z:number,q:number){
  const service=this.service();if(!service)return;
  const keep=new Set<string>();let added=false;
  for(let r=0;r<=(q<.6?1:2);r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
   if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
   const a=Math.floor(x/32)+i,b=Math.floor(z/32)+j,key=a+'_'+b;keep.add(key);
   if(added||this.grass.has(key)||this.emptyGrass.has(key))continue;
   const px=a*32,pz=b*32;if(this.bed(px+16,pz+16)===undefined)continue;
   if(![3,12,21,29].some(u=>[3,12,21,29].some(v=>this.cover(px+u,pz+v)>.3))){this.emptyGrass.add(key);continue;}
   this.grass.set(key,service.addIslandMeadow(this.scene,{min:[px,pz],max:[px+32,pz+32]},(u,v)=>this.bed(u,v)??SEA_LEVEL,(u,v)=>this.cover(u,v),this.map.id==='atlantis'?4:3));added=true;
  }
  for(const [id,drop] of this.grass)if(!keep.has(id)){drop();this.grass.delete(id);}
  for(const id of this.emptyGrass)if(!keep.has(id))this.emptyGrass.delete(id);
 }
 update(x:number,z:number,q:number){
  const inset=900-coastMargin(this.map,x,z);
  this.skyline.update(inset,this.horizonReady,performance.now());
  if(inset<0){if(this.controller){this.clear();return true;}return false;}
  const now=performance.now();
  if(!this.controller){
   if(now<this.startAfter)return false;
   this.controller=new AbortController();const signal=this.controller.signal;
   this.start(signal).catch(e=>{if(!signal.aborted){console.error(this.map.name,e);this.clear();this.startAfter=performance.now()+2500;}});
  }
  if(!this.manifest)return false;
  const camera=this.ctx.camera?.position,px=camera?.x??x,pz=camera?.z??z;
  const daylight=this.ctx.pipeline.water.uDaylight.value;
  if(this.map.id==='four-harbors'){
    const u=x-this.map.center[0],v=z-this.map.center[1];
    if(!this.market&&Math.hypot(u-407,v)<260){
      this.market=eastMarket(this.map.center[0],this.map.center[1],this.mats?.quayShade);
      this.root.add(this.market.root);this.dirty=true;
    }
    this.market?.update(u,v,this.ctx.U.uTime.value,daylight,q);
  }
  // At low light the leaf texture supplies the silhouette; reserve dense crowns for visible daylight.
  const lowLightThreshold=this.plantQuality===.35 ? .22 : .16;
  const twilightThreshold=this.plantQuality===.6 ? .55 : .48;
  let plantQuality=q;
  if(q>=.65){
   if(daylight<lowLightThreshold)plantQuality=.35;
   else if(daylight<twilightThreshold)plantQuality=.6;
  }
  if(q!==this.lastQuality){this.mats?.setQuality(q);this.shadows?.setQuality(q);}
  if(Math.hypot(px-this.plantX,pz-this.plantZ)>5||plantQuality!==this.plantQuality){
   this.plantX=px;this.plantZ=pz;this.plantQuality=plantQuality;
   for(const [key,tile] of this.tiles)this.updateFoliageTile(key,tile,px,pz,plantQuality);
  }else{
   for(const key of this.plantRefresh){
    const tile=this.tiles.get(key);if(tile)this.updateFoliageTile(key,tile,px,pz,plantQuality);
   }
  }
  this.plantRefresh.clear();
  const signal=this.controller.signal;
  if(Math.hypot(x-this.lastX,z-this.lastZ)>12||q!==this.lastQuality||[...this.retries.values()].some(t=>t<=now)){
   this.lastX=x;this.lastZ=z;this.lastQuality=q;this.desired.clear();this.queue=[];this.dirty=true;
   const dx=x-this.map.center[0],dz=z-this.map.center[1];
   const want=(id:string,present:boolean,dist:number,load:()=>Promise<void>)=>{
    this.desired.add(id);if(!present&&!this.pending.has(id)&&(this.retries.get(id)??0)<=now)this.queue.push({id,dist,load});
   };
   for(const [a,b,n] of this.manifest.terrains){
    const d=Math.hypot(a*128+64-dx,b*128+64-dz),key=a+'_'+b;
    if(d<228)want('g'+key,this.grounds.has(key),d-165,()=>this.loadGround(key,n,signal));
   }
   for(const [a,b,r,,br,items] of this.manifest.districts){
    const d=Math.hypot(a*128+64-dx,b*128+64-dz),key=a+'_'+b;
    if(br&&d<br+110)want('b'+key,this.solids.has(key),d-Math.min(br,165)-70,()=>this.loadBoxes(key,signal));
    if(items&&d<r+(q<.6?95:170))want('d'+key,this.tiles.has(key),d-Math.min(r,250),()=>this.loadTile(key,signal));
   }
   this.queue.sort((a,b)=>a.dist-b.dist);
   for(const [key,tile] of this.tiles)if(!this.desired.has('d'+key)){this.remove(tile);this.tiles.delete(key);this.farVisible(key,true);}
   for(const key of this.solids.keys())if(!this.desired.has('b'+key))this.solids.delete(key);
   for(const key of this.grounds.keys())if(!this.desired.has('g'+key)){this.grounds.get(key)?.releaseMask?.();this.grounds.delete(key);}
   for(const k of this.retries.keys())if(!this.desired.has(k))this.retries.delete(k);
  }
  while(this.pending.size<5&&this.queue.length){
   const job=this.queue.shift()!;this.pending.add(job.id);this.retries.delete(job.id);
   job.load().catch(e=>{if(!signal.aborted){console.warn(this.map.name,job.id,e);this.retries.set(job.id,performance.now()+2500);}}).finally(()=>{if(!signal.aborted)this.pending.delete(job.id);});
  }
  this.meadow(x,z,q);this.garden();
  if(!this.dirty||now<this.refreshAt)return false;
  this.refreshAt=now+135;this.dirty=false;
  const near=(b:Box)=>{const hx=(b.max[0]-b.min[0])/2,hz=(b.max[2]-b.min[2])/2,r=Math.hypot(hx,hz)+42;return Math.abs(x-b.min[0]-hx)<r&&Math.abs(z-b.min[2]-hz)<r;};
  this.boxes=[];for(const boxes of this.solids.values())for(const b of boxes)if(near(b))this.boxes.push(b);
  if(this.market)for(const b of this.market.boxes)if(near(b))this.boxes.push(b);
  for(const p of this.plants.values())if(p.box&&!this.states.get(p.id)?.[2]&&near(p.box))this.boxes.push(p.box);
  return true;
 }
 extend(surfaces:GroundSurface[],fluids:FluidVolume[]){
  const near=(s:GroundSurface|FluidVolume)=>s.min[0]<this.lastX+110&&s.max[0]>this.lastX-110&&s.min[1]<this.lastZ+110&&s.max[1]>this.lastZ-110;
  for(const g of this.grounds.values())if(near(g.surface)){surfaces.push(g.surface);fluids.unshift(...g.fluids.filter(near));}
  if(this.hasTerrain)fluids.unshift(...this.lotus.filter(near));
 }
 private remove(tile:Tile){
  tile.group.removeFromParent();for(const p of tile.plants)this.plants.delete(p.id);
  for(const child of tile.group.children)if(child.userData.releaseWater)child.userData.releaseWater();else (child as T.InstancedMesh).dispose();
 }
 clear(){
  this.market?.dispose();this.market=undefined;
  this.horizonReady=false;this.skyline.reset();
  this.controller?.abort();this.controller=undefined;this.assets?.clear();this.manifest=undefined;this.assets=undefined;
  for(const tile of this.tiles.values())this.remove(tile);this.tiles.clear();if(this.props)this.remove(this.props);this.props=undefined;
  for(const m of this.owned)m.dispose();this.owned=[];
  this.root.removeFromParent();for(const child of this.root.children)if(child.userData.releaseWater)child.userData.releaseWater();else (child as T.InstancedMesh).dispose();this.root.clear();
  for(const drop of this.grass.values())drop();this.grass.clear();this.emptyGrass.clear();
  this.scene.userData.outerShadows?.delete(this.shadows);this.shadows?.dispose();this.shadows=undefined;
  this.mats?.dispose();this.mats=undefined;this.far.clear();this.solids.clear();for(const g of this.grounds.values())g.releaseMask?.();this.grounds.clear();this.plants.clear();
  this.lastX=Infinity;this.plantX=Infinity;this.plantQuality=-1;this.plantRefresh.clear();this.boxes=[];this.desired.clear();this.pending.clear();this.queue=[];this.retries.clear();this.dirty=false;
 }
}
