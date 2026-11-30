import * as T from 'three';
import type {Box,Vec} from '../../slime/types';
import type {LifeData} from '../../life/state';
import type {IslandMagicPlant} from '../../magic/contracts';
import {BUILD_ITEMS} from '../build-catalog';
import {getNativeTreeSpots} from '../garden-regions';
import {propDimensions} from '../studio/model-catalog';

export interface AnimalEnvelope {radius:number;bottom:number;top:number}
type Block = {box:Box; cx:number; cz:number; cos:number; sin:number; extentX:number; extentZ:number};
const cell=8;
const cellKey=(x:number,z:number)=>`${x},${z}`;

/** Sweeps the animal's padded envelope through the existing oriented world boxes. */
export class EcologyObstacles {
  private cells=new Map<string,Block[]>();

  reset(boxes:Iterable<Box>,x:number,z:number,reach:number) {
    this.cells.clear();
    for(const box of boxes){
      const cx=(box.min[0]+box.max[0])*.5,cz=(box.min[2]+box.max[2])*.5;
      const cos=Math.cos(box.yaw??0),sin=Math.sin(box.yaw??0);
      const hx=(box.max[0]-box.min[0])*.5,hz=(box.max[2]-box.min[2])*.5;
      const extentX=hx*Math.abs(cos)+hz*Math.abs(sin),extentZ=hx*Math.abs(sin)+hz*Math.abs(cos);
      if(Math.abs(cx-x)>reach+extentX||Math.abs(cz-z)>reach+extentZ)continue;
      const block={box,cx,cz,cos,sin,extentX,extentZ};
      for(let i=Math.floor((cx-extentX)/cell);i<=Math.floor((cx+extentX)/cell);i++){
        for(let j=Math.floor((cz-extentZ)/cell);j<=Math.floor((cz+extentZ)/cell);j++){
          const key=cellKey(i,j),list=this.cells.get(key);
          if(list)list.push(block);
          else this.cells.set(key,[block]);
        }
      }
    }
  }

  blocked(from:Vec,to:Vec,body:AnimalEnvelope,stepOnto?:(box:Box)=>boolean) {
    const r=body.radius;
    const x0=Math.floor((Math.min(from[0],to[0])-r)/cell),x1=Math.floor((Math.max(from[0],to[0])+r)/cell);
    const z0=Math.floor((Math.min(from[2],to[2])-r)/cell),z1=Math.floor((Math.max(from[2],to[2])+r)/cell);
    const visited=new Set<Block>();
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      for(const block of this.cells.get(cellKey(x,z))??[]){
        if(visited.has(block))continue;
        visited.add(block);
        if(sweptBlock(from,to,body,block)&&!stepOnto?.(block.box))return true;
      }
    }
    return false;
  }
}

function sweptBlock(from:Vec,to:Vec,body:AnimalEnvelope,b:Block) {
  const {box,cx,cz,cos,sin}=b;
  if(Math.max(from[0],to[0])+body.radius<cx-b.extentX||Math.min(from[0],to[0])-body.radius>cx+b.extentX||
    Math.max(from[2],to[2])+body.radius<cz-b.extentZ||Math.min(from[2],to[2])-body.radius>cz+b.extentZ||
    Math.max(from[1],to[1])+body.top<=box.min[1]||Math.min(from[1],to[1])+body.bottom>=box.max[1])return false;
  const x=from[0]-cx,z=from[2]-cz,dx=to[0]-from[0],dz=to[2]-from[2];
  const origins=[cx+x*cos-z*sin,from[1],cz+x*sin+z*cos];
  const delta=[dx*cos-dz*sin,to[1]-from[1],dx*sin+dz*cos];
  let lo=0,hi=1;
  for(let axis=0;axis<3;axis++){
    const bottom=box.min[axis]-(axis===1?body.top:body.radius);
    const top=box.max[axis]-(axis===1?body.bottom:-body.radius);
    if(Math.abs(delta[axis])<1e-8){
      if(origins[axis]<=bottom||origins[axis]>=top)return false;
      continue;
    }
    const a=(bottom-origins[axis])/delta[axis],c=(top-origins[axis])/delta[axis];
    lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
    if(hi<lo)return false;
  }
  return true;
}

const trunk=(name:string,x:number,y:number,z:number,radius:number,height:number):Box=>
  ({name,min:[x-radius,y,z-radius],max:[x+radius,y+height,z+radius]});

/** Collision-only additions for outdoor wildlife. The player's collision world stays read-only. */
export class EcologyObstacleSources {
  private native:Box[]|undefined;
  constructor(private scene:T.Scene,private life:LifeData,private terrain:(x:number,z:number)=>number|null) {}

  private collectNative() {
    const native:Box[]=[];
    const local=new T.Matrix4(),matrix=new T.Matrix4(),bounds=new T.Box3();
    this.scene.updateMatrixWorld(true);
    this.scene.traverse(node=>{
      const instance=node as T.InstancedMesh;
      if(instance.isInstancedMesh&&(instance.name==='tree-trunks'||instance.name==='tree-foliage')){
        instance.geometry.computeBoundingBox();
        for(let i=0;i<instance.count;i++){
          instance.getMatrixAt(i,local);matrix.multiplyMatrices(instance.matrixWorld,local);
          bounds.copy(instance.geometry.boundingBox!).applyMatrix4(matrix);
          native.push({name:instance.name==='tree-trunks'?'林地树干':'树冠',min:bounds.min.toArray(),max:bounds.max.toArray()});
        }
      }
      const def=node.name.startsWith('garden-')?BUILD_ITEMS[node.name.slice(7)]:undefined;
      if(def?.category==='house'&&def.solid){
        bounds.setFromObject(node);
        if(!bounds.isEmpty())native.push({name:def.name,min:bounds.min.toArray(),max:bounds.max.toArray()});
      }
    });
    for(const zone of ['harbor','park','lake','farm','forest'])for(const [x,z,r] of getNativeTreeSpots(zone)){
      const y=this.terrain(x,z);
      if(y!==null)native.push(trunk('景观树干',x,y,z,r,4));
    }
    return native;
  }

  *boxes(world:readonly Box[],plants:readonly IslandMagicPlant[],x:number,z:number) {
    yield* world;
    if(Math.abs(x)<260&&Math.abs(z)<290)yield* (this.native??=this.collectNative());
    for(const prop of this.life.home?.placed??[]){
      const def=BUILD_ITEMS[prop.itemId];
      if(!def)continue;
      const size=propDimensions(def,prop);
      if(def.category==='house'&&def.solid){
        const h=Math.max(.75,def.height*prop.scale+(prop.ridgeRise??0));
        yield {name:def.name,yaw:prop.yaw,min:[prop.x-size.width*.5,prop.y-.03,prop.z-size.depth*.5],
          max:[prop.x+size.width*.5,prop.y+h,prop.z+size.depth*.5]} as Box;
      }else if(def.tags?.includes('tree')||/willow|ginkgo|bamboo|wisteria|palm/.test(def.id)){
        const radius=Math.max(.23,Math.min(1.3,Math.min(size.width,size.depth)*.29));
        yield trunk(def.name,prop.x,prop.y,prop.z,radius,Math.max(1.2,def.height*prop.scale*.85));
      }
    }
    for(const plant of plants){
      if(plant.height<1.45||plant.kind==='rock'||plant.kind==='wood')continue;
      const radius=Math.max(.25,Math.min(1.7,plant.radius*.30));
      yield trunk('岛屿树干',plant.x,plant.y,plant.z,radius,plant.height*.76);
      if(plant.height>2.6&&plant.radius>radius*1.6)
        yield trunk('岛屿树冠',plant.x,plant.y+plant.height*.45,plant.z,plant.radius*.78,plant.height*.57);
    }
  }
}
