import * as T from 'three';
import type {SlimeCharacter} from '../slime/character';
import {floorKey,pitOffset,type MagicFloor} from '../slime/world';
import {fieldIndex,fieldOrigin,fieldSize,islandMagicUniforms,magicTexture} from './environment-surfaces';
import type {IslandMagicSite} from './contracts';
import {createAir} from './small-magic/air.js';
import {createStrokes} from './small-magic/stroke.js';
import {IceSheet} from './ice-sheet';
import {LAKE,lakeEdge,pathDistance} from '../world/map';
import {approachWear,pathEdge} from '../home/preserve-trails';
import {gardenRoads} from '../home/garden-regions';
import {createFlames} from './small-magic/flames.js';

type Cell={x:number;z:number;y:number;fire:number;frost:number;ash:number;depth:number;ice:number;waterY:number;steam:number;reach:number};
export type DistrictMagic = {
  cells:Cell[];
  plants:{x:number;y:number;z:number;id:string;heat:number;burn:number;frost:number}[];
};
type Part={mesh:T.InstancedMesh;i:number;matrix:T.Matrix4;color:T.Color;leaf:boolean};
type Target={kind:'tree'|'rock'|'wood';point:T.Vector3;parts:Part[];crown?:{base:number;top:number;radius:number};radius:number;burn:number;frost:number;heat:number;broken:boolean;contacts:{index:number;lo:number;hi:number}[];islandId?:string;preserve?:{burn:number;frost:number;broken:boolean;height:number}};
type Shard={id:number;mesh:T.Mesh;velocity:T.Vector3;held:boolean;flying:boolean;radius:number};
type Snapshot={cells:Cell[];objects:[number,number,number,number,boolean][];debris:{id:number;p:number[];v:number[];q:number[];held:boolean;flying:boolean}[]};
const limit=(n:number)=>Math.max(0,Math.min(1,n));
const white=new T.Color(0xb8e9ff),char=new T.Color(0x201a18),hidden=new T.Matrix4().makeScale(0,0,0);

// Split a convex debris solid against the player's world-space stroke. Close each half
// with a cap wound around the intersection, so it remains solid from below.
export function splitSolid(source:T.BufferGeometry,matrix:T.Matrix4,plane:T.Plane){
  const pos=source.getAttribute('position'), index=source.index, sides:number[][]=[[],[]], rim:T.Vector3[]=[];
  const append=(dst:number[],a:T.Vector3,b:T.Vector3,c:T.Vector3)=>dst.push(...a.toArray(),...b.toArray(),...c.toArray());
  for(let i=0;i<(index?.count??pos.count);i+=3){
    const face=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pos,index?.getX(i+j)??i+j).applyMatrix4(matrix));
    for(let side=0;side<2;side++){
      const polygon:T.Vector3[]=[];
      for(let j=0;j<3;j++){
        const a=face[j],b=face[(j+1)%3],da=plane.distanceToPoint(a),db=plane.distanceToPoint(b);
        if(side===0?da>=0:da<=0)polygon.push(a);
        if(da*db<0){const q=a.clone().lerp(b,da/(da-db));polygon.push(q);if(!rim.some(v=>v.distanceToSquared(q)<1e-9))rim.push(q);}
      }
      for(let j=1;j<polygon.length-1;j++)append(sides[side],polygon[0],polygon[j],polygon[j+1]);
    }
  }
  if(rim.length<3)return [];
  const mid=rim.reduce((v,p)=>v.add(p),new T.Vector3()).divideScalar(rim.length);
  const axis=rim[0].clone().sub(mid).normalize(),cross=plane.normal.clone().cross(axis);
  const angle=(p:T.Vector3)=>Math.atan2(p.clone().sub(mid).dot(cross),p.clone().sub(mid).dot(axis));
  rim.sort((a,b)=>angle(a)-angle(b));
  rim.forEach((a,i)=>{const b=rim[(i+1)%rim.length];append(sides[0],mid,b,a);append(sides[1],mid,a,b);});
  return sides.map(v=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();g.computeBoundingBox();return g;});
}
export class MagicEnvironment{
  private ctx:any;
  private air=createAir();
  private flames=createFlames(this.air,420);
  private surface:T.DataTexture;
  private cells=new Map<number,Cell>();
  private objects:Target[]=[];
  private islandPlants=new Set<string>();
  private islandField?:ReturnType<typeof islandMagicUniforms>;
  private pieces=new Map<number,Shard>();
  private nextId=0;
  readonly group=new T.Group();
  private ice=new IceSheet();
  private floor:MagicFloor={ice:{},pits:{}};
  private floorDirty=false;
  private rockMat=new T.MeshStandardMaterial({color:0x7e8179,flatShading:true});
  private woodMat=new T.MeshStandardMaterial({color:0x79563a,flatShading:true});
  private history:Snapshot[]=[];
  private accum=0;
  private rewindAccum=0;
  private clock=0;
  private ecoPlans?:any[];
  private ecoStem=new T.CylinderGeometry(.32,.50,1,12).translate(0,.5,0);
  private arcs:ReturnType<typeof createStrokes>;
  dropHeld(){for(const s of this.pieces.values())if(s.held){s.held=false;s.velocity.multiplyScalar(.25);}}
  private get island():IslandMagicSite|undefined{return this.ctx.magicIsland;}
  private protected(x:number,z:number){return !!this.ctx.grassField?.magicProtected?.(x,z);}
  private softSoil(x:number,z:number,ground:number){
    if(this.island?.bed(x,z)!==undefined)return (this.island.soilCover?.(x,z)??0)>.52;
    const meadow=this.ctx.grassField?.groundAt(x,z);
    if(meadow==null||Math.hypot(x-10,z-17)<9.7||Math.abs(meadow-ground+pitOffset(this.floor,x,z))>.4||pathDistance(x,z)<3.4||approachWear(x,z)>.05)return false;
    if(x>=-31&&z<=40&&gardenRoads.typeAt(x,z))return false;
    const rect=this.ctx.magicPreserveRects?.find(r=>x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ);
    if(rect&&pathEdge(rect,x,z)<.6)return false;
    const top=this.actor.world.support(x,z,Infinity,true)??ground;
    return top-ground<.25;
  }
  private fuel(x:number,z:number){return this.ctx.magicCropAt?.(x,z)?1:this.protected(x,z)?0:this.cover(x,z);}
  private registerPreserves(){
    const plans=this.ctx.magicGroves;if(!plans||this.ecoPlans===plans)return;this.ecoPlans=plans;
    for(const p of plans){
      let o=this.objects.find(o=>o.preserve&&o.point.x===p.x&&o.point.z===p.z);
      if(!o){o={kind:'tree',point:new T.Vector3(p.x,p.y,p.z),radius:Math.min(1.4,p.height*.12),parts:[],burn:0,frost:0,heat:0,broken:false,contacts:[]};this.objects.push(o);}
      o.preserve=p.magic;o.crown={base:p.height*.43,top:p.height,radius:p.height*.17};this.paint(o);
    }
  }
  private steam:T.InstancedMesh;
  constructor(private actor:SlimeCharacter, district?:any, saved?:DistrictMagic){
    this.ctx=district??actor.ctx;
    this.arcs=createStrokes(this.group,(x,z)=>this.actor.world.support(x,z)??0);
    this.surface=magicTexture(this.ctx);this.air.uniforms.tState.value=this.surface;
    this.air.uniforms.uMap.value.set(fieldOrigin[0]-.5,fieldOrigin[1]-.5,1/fieldSize,fieldSize);
    this.group.name='wild-magic-fx';
    this.ctx.scene.add(this.group);this.group.add(this.flames.mesh,this.ice.mesh);
    this.steam=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:0xdbeef1,transparent:true,opacity:.23,depthWrite:false}),80);
    this.steam.count=0;this.steam.frustumCulled=false;this.group.add(this.steam);
    if(!district){this.indexObjects();this.registerPreserves();}
    else if(saved){
      for(const c of saved.cells)this.cells.set(floorKey(c.x,c.z),{...c});
      for(const p of saved.plants)this.registerIsland(new T.Vector3(p.x,p.y,p.z),.15);
      const states=new Map(saved.plants.map(p=>[p.id,p]));
      for(const o of this.objects){
        const p=states.get(o.islandId!);
        if(p){o.burn=p.burn;o.frost=p.frost;o.heat=p.heat;this.paint(o)}
      }
    }
    this.history.push(this.snapshot());
  }
  districtState():DistrictMagic{
    return {
      cells:Array.from(this.cells.values()).filter(c=>c.ash||c.frost||c.fire).map(c=>({...c})),
      plants:this.objects.flatMap(o=>o.islandId&&(o.burn||o.heat||o.frost)?[{
        x:o.point.x,y:o.point.y,z:o.point.z,id:o.islandId,heat:o.heat,burn:o.burn,frost:o.frost
      }]:[])
    };
  }
  private indexObjects(){
    this.ctx.scene.updateMatrixWorld(true);
    const lots:T.InstancedMesh[]=[];
    this.ctx.scene.traverse((m:any)=>{if(m.isInstancedMesh)lots.push(m);});
    const table=new Map<T.InstancedMesh,Target[]>();
    const contacts=Array.from(this.actor.world.boxes.entries()).filter(([,b])=>/trunk|fallen-log|^wild-loose-rock-/.test(b.name));
    for(const m of lots){
      if(!/^(tree-trunks|pine-trunks|meadow-(oak|poplar)-bark|fallen-logs|wild-loose-rocks)$/.test(m.name))continue;
      const list:Target[]=[];
      for(let i=0;i<m.count;i++){
        const mat=new T.Matrix4();m.getMatrixAt(i,mat);
        const p=new T.Vector3().setFromMatrixPosition(mat.clone().premultiply(m.matrixWorld)),kind=m.name==='fallen-logs'?'wood':m.name==='wild-loose-rocks'?'rock':'tree';
        const obj:Target={point:p,kind,parts:[],radius:kind==='wood'?2:kind==='rock'?.9:1.05,heat:0,burn:0,frost:0,broken:false,contacts:[]};
        const rock='wild-loose-rock-'+i;
        for(const [index,b] of contacts){
          const matches=kind==='rock'?b.name===rock||b.name===rock+'-crown':
            /trunk|fallen-log/.test(b.name)&&Math.hypot((b.min[0]+b.max[0])*.5-p.x,(b.min[2]+b.max[2])*.5-p.z)<.22;
          if(!matches)continue;
          obj.contacts.push({index,lo:b.min[1],hi:b.max[1]});
          if(kind!=='rock')break;
        }
        this.addPart(obj,m,i,false);list.push(obj);this.objects.push(obj);
      }
      table.set(m,list);
    }
    for(const m of lots){
      let trunk='',div=1;
      if(m.name==='tree-foliage')trunk='tree-trunks';
      if(/^meadow-(oak|poplar)-leaf$/.test(m.name))trunk=m.name.replace('leaf','bark');
      if(/^pine-(branches|foliage-shadow|foliage-tips)$/.test(m.name)){trunk='pine-trunks';div=4;}
      if(m.name==='log-end-grain'){trunk='fallen-logs';div=2;}
      if(m.name==='fallen-log-moss-foliage'){trunk='fallen-logs';div=9;}
      if(!trunk)continue;
      const owner=lots.find(o=>o.name===trunk&&o.parent===m.parent&&o.count*div===m.count&&(trunk.includes('meadow-')?Math.abs(o.instanceMatrix.array[12]-m.instanceMatrix.array[12])<.01:true));
      const list=owner&&table.get(owner);
      if(list)for(let i=0;i<m.count;i++)this.addPart(list[Math.floor(i/div)],m,i,!m.name.includes('branches')&&!m.name.includes('grain'));
    }
  }
  private addPart(o:Target,mesh:T.InstancedMesh,i:number,leaf:boolean){
    const matrix=new T.Matrix4(),color=new T.Color(1,1,1);
    mesh.getMatrixAt(i,matrix);if(mesh.instanceColor)mesh.getColorAt(i,color);
    else {for(let j=0;j<mesh.count;j++)mesh.setColorAt(j,color);mesh.material.needsUpdate=true;}
    o.parts.push({mesh,i,matrix,color,leaf});
    if(leaf&&o.kind==='tree'){
      const geo=mesh.geometry;if(!geo.boundingBox)geo.computeBoundingBox();
      const bounds=geo.boundingBox!.clone().applyMatrix4(matrix.clone().premultiply(mesh.matrixWorld)),p=o.point;
      const radius=Math.max(Math.abs(bounds.max.x-p.x),Math.abs(bounds.min.x-p.x),Math.abs(bounds.max.z-p.z),Math.abs(bounds.min.z-p.z));
      o.crown={base:Math.min(o.crown?.base??Infinity,bounds.min.y-p.y),top:Math.max(o.crown?.top??0,bounds.max.y-p.y),radius:Math.max(o.crown?.radius??0,radius)};
    }
  }
  private paint(o:Target){
    if(o.islandId){this.island?.paintPlant(o.islandId,o.burn,o.frost,o.broken);return;}
    if(o.preserve)Object.assign(o.preserve,{burn:o.burn,frost:o.frost,broken:o.broken});
    for(const p of o.parts){
      const m=p.matrix.clone();
      if(p.leaf&&o.burn>.05){
        const g=p.mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();
        const pivot=g.boundingBox!.getCenter(new T.Vector3()),scale=1-o.burn*.72;
        m.multiply(new T.Matrix4().makeTranslation(pivot.x*(1-scale),pivot.y*(1-scale),pivot.z*(1-scale))).scale(new T.Vector3(scale,scale,scale));
      }
      p.mesh.setMatrixAt(p.i,o.broken?hidden:m);p.mesh.instanceMatrix.needsUpdate=true;
      p.mesh.setColorAt(p.i,p.color.clone().lerp(char,o.burn*.94).lerp(white,o.frost*.85));p.mesh.instanceColor!.needsUpdate=true;
    }
    for(const {index,lo,hi} of o.contacts){
      const b=this.actor.world.boxes[index],offset=o.broken?-999:0;
      if(Math.abs(b.min[1]-lo-offset)>.01){b.min[1]=lo+offset;b.max[1]=hi+offset;this.actor.syncBox(index);}
    }
  }
  targets(){return this.objects.map(o=>({kind:o.kind,x:o.point.x,y:o.point.y,z:o.point.z,burn:o.burn,broken:o.broken}));}
  private cover(x:number,z:number){return this.island?.soilCover?.(x,z)??this.ctx.grassField?.magicCover(x,z)??0;}
  private water(x:number,z:number){
    const inland=this.island?.waterLevel?.(x,z)??this.ctx.pipeline?.inlandWaterLevel(x,z);
    if(inland!==undefined)return inland;
    if(this.ctx.ocean?.isOceanAt?.(x,z))return undefined;
    return this.actor.world.fluid(x,z)??undefined;
  }
  sample(x:number,z:number){const c=this.cells.get(floorKey(Math.round(x),Math.round(z)));return {fire:c?.fire??0,frost:c?.frost??0,water:this.water(x,z)!==undefined};}
  inspect(x:number,z:number){const c=this.cells.get(floorKey(Math.round(x),Math.round(z)));return {...this.sample(x,z),ash:c?.ash??0,pit:c?.depth??0,ice:c?.ice??0,cover:this.cover(x,z),activeTrees:this.objects.filter(o=>o.kind==='tree'&&(o.burn||o.frost||o.heat)).length,shards:[...this.pieces.values()].filter(s=>s.mesh.visible).length};}
  private cell(x:number,z:number){
    const k=floorKey(x,z);let c=this.cells.get(k);
    if(!c){c={x,z,y:this.ctx.grassField?.groundAt(x,z)??this.actor.world.terrain(x,z)??0,fire:0,frost:0,ash:0,depth:0,ice:0,waterY:0,steam:0,reach:0};this.cells.set(k,c);}
    return c;
  }
  private writeCell(texture:T.DataTexture,index:number,c:Cell){
    if(index<0)return;
    const i=index*4,d=texture.image.data as Uint8Array;
    const ash=Math.floor(c.ash*255),frost=Math.floor(c.frost*255),fire=Math.floor(c.fire*255),depth=Math.floor(limit(c.depth/1.5)*255);
    if(d[i]===ash&&d[i+1]===frost&&d[i+2]===fire&&d[i+3]===depth)return;
    d[i]=ash;d[i+1]=frost;d[i+2]=fire;d[i+3]=depth;texture.needsUpdate=true;
  }
  private followIslandField(){
    const island=this.island;
    if(!island)return;
    const [x,,z]=this.actor.position;
    if(island.bed(x,z)===undefined)return;
    const field=this.islandField??=islandMagicUniforms(this.ctx);
    const origin=field.uMagicOrigin.value,texture=field.uWildMagic.value;
    const ox=Math.floor(x/128)*128-192,oz=Math.floor(z/128)*128-192;
    if(origin.x===ox&&origin.y===oz)return;
    origin.set(ox,oz);texture.image.data.fill(0);texture.needsUpdate=true;
    for(const c of this.cells.values())this.writeCell(texture,fieldIndex(c.x,c.z,ox,oz),c);
  }
  private raster(c:Cell){
    this.writeCell(this.surface,fieldIndex(c.x,c.z),c);
    if(this.islandField){
      const {x,y}=this.islandField.uMagicOrigin.value;
      this.writeCell(this.islandField.uWildMagic.value,fieldIndex(c.x,c.z,x,y),c);
    }
    const k=floorKey(c.x,c.z);
    if((this.floor.pits[k]??0)!==-c.depth){if(c.depth)this.floor.pits[k]=-c.depth;else delete this.floor.pits[k];this.floorDirty=true;}
    this.ice.set(k,c);
    if(c.ice>0){
      if(this.floor.ice[k]!==c.waterY+.05){this.floor.ice[k]=c.waterY+.05;this.floorDirty=true;}
    }else if(this.floor.ice[k]!==undefined){delete this.floor.ice[k];this.floorDirty=true;}
  }
  private lakeSurface(x:number,z:number,water:number|undefined){
    return !this.ctx.atlasPlants && water===LAKE.level && lakeEdge(x,z)<=1.08;
  }
  // Frost must reach the water between the caster and reticle, including at
  // diagonal grid crossings. Never propagate a second terrain or crop attack.
  freezeLakePath(from:T.Vector3,to:T.Vector3,dt:number){
    if(this.ctx.atlasPlants||Math.min(from.y,to.y)>LAKE.level+1.6)return;
    const dx=to.x-from.x,dz=to.z-from.z,len2=dx*dx+dz*dz;
    if(lakeEdge(from.x,from.z)>1.7)return;
    const width=1.29;
    for(let x=Math.ceil(Math.min(from.x,to.x)-width);x<=Math.max(from.x,to.x)+width;x++){
      for(let z=Math.ceil(Math.min(from.z,to.z)-width);z<=Math.max(from.z,to.z)+width;z++){
        const t=len2?limit(((x-from.x)*dx+(z-from.z)*dz)/len2):0;
        if(Math.hypot(x-from.x-t*dx,z-from.z-t*dz)>width)continue;
        if(!this.lakeSurface(x,z,this.water(x,z)))continue;
        const bed=this.actor.world.support(x,z,LAKE.level+.01,true);
        if(bed!==null&&bed>LAKE.level+.12)continue;
        const c=this.cell(x,z);
        c.frost=limit(c.frost+dt*2);
        if(c.frost>.15){c.waterY=LAKE.level;c.ice=8;}
        this.raster(c);
      }
    }
    this.syncFloor();
  }
  apply(kind:string,point:T.Vector3,radius:number,strength:number,direction?:T.Vector3){
    if(!this.ctx.atlasPlants)this.ctx.millMagic?.(kind,point,radius);
    if(this.ctx.atlasPlants){
      this.island?.plantImpulse?.(kind,point.x,point.y,point.z,radius);
      if(!['fire','frost','growth'].includes(kind))return;
      if(kind==='growth')this.island?.breeze?.(point.x,point.z);
    }
    if(['pull','orbit','throw','burst','twister'].includes(kind))this.movePieces(kind,point,radius,strength,direction);
    this.registerPreserves();
    // Terrain reactions use an XZ grid. A spell passing high overhead cannot reach that grid.
    const surface=Math.max(this.actor.world.terrain(point.x,point.z)??-Infinity,this.water(point.x,point.z)??-Infinity);
    const touchesSurface=point.y<=surface+radius;
    if(kind==='volt'&&touchesSurface)this.conduct(point,radius);
    if(kind==='twister'){
      if(!touchesSurface)return;
      const s=this.sample(point.x,point.z);
      if(s.fire>.18)this.air.uniforms.uTwist.value.set(point.x,point.z,radius,1);
      else if(s.frost>.2)kind='frost';else return;
      if(kind==='twister')kind='fire';
    }
    if(!['fire','frost','volt','growth','smash'].includes(kind))return;
    this.registerIsland(point,radius);
    for(const o of this.objects){
      const d=Math.hypot(o.point.x-point.x,o.point.z-point.z);
      const outsideHeight=o.islandId?point.y<o.point.y-1.2||point.y>o.point.y+o.crown!.top+1.2:Math.abs(point.y-o.point.y)>5;
      if(this.protected(o.point.x,o.point.z)||o.broken||d>radius+o.radius*.6||outsideHeight)continue;
      if(kind==='fire'||kind==='volt'){o.heat=limit(o.heat+strength*(kind==='volt'?.5:1));o.frost=limit(o.frost-strength);}
      if(kind==='frost'){o.frost=limit(o.frost+strength);o.heat=0;}
      if(kind==='growth'&&o.heat<.1){o.burn=limit(o.burn-strength*.8);o.frost=limit(o.frost-strength);}
      if((kind==='smash'||kind==='volt')&&(o.kind!=='tree'||o.burn>.52))this.fracture(o);
      this.paint(o);
    }
    for(let z=Math.ceil(point.z-radius);z<=point.z+radius;z++)for(let x=Math.ceil(point.x-radius);x<=point.x+radius;x++){
      const w=1-Math.hypot(x-point.x,z-point.z)/(radius+.12);if(w<=0)continue;
      const cover=this.cover(x,z),water=this.water(x,z),ground=this.actor.world.terrain(x,z)??point.y;
      if(point.y>Math.max(ground,water??-Infinity)+radius)continue;
      const bed=water===undefined?ground:Math.max(ground,this.actor.world.support(x,z,water+.01,true)??ground);
      const existing=this.cells.get(floorKey(x,z));
      const crop=!!this.ctx.magicCropAt?.(x,z),fuel=this.fuel(x,z);
      const freezable=water!==undefined&&!this.ctx.atlasPlants&&water-bed>-.12&&
        (water-bed<1.3||this.lakeSurface(x,z,water));
      if(this.protected(x,z)&&!crop&&!(kind==='frost'&&freezable&&this.lakeSurface(x,z,water)))continue;
      const soft=!this.ctx.atlasPlants&&(kind==='smash'||kind==='fire'&&fuel<.34)&&!crop&&water===undefined&&this.softSoil(x,z,ground);
      if(!existing&&fuel<.34&&!soft&&!(kind==='frost'&&freezable))continue;
      const c=this.cell(x,z),q=strength*Math.sqrt(w);
      if(kind==='fire'||kind==='volt'){
        c.frost=limit(c.frost-q*3);if(c.ice>0)c.ice=Math.max(0,c.ice-q*18);
        if(kind==='fire'&&soft&&fuel<.34)c.ash=limit(c.ash+q*.56);
        if(fuel>.34&&(kind!=='volt'||!(this.ctx.U?.uRain?.value>.12))&&water===undefined&&c.frost<.1&&c.ash<.96){c.fire=limit(c.fire+q*3);c.reach=3;}
      }else if(kind==='frost'){
        c.steam=limit(c.steam+Math.min(q*6,c.fire));c.fire=limit(c.fire-q*7);c.frost=limit(c.frost+q*2);
        if(freezable&&c.frost>.15){c.ice=8;c.waterY=water;}
      }else if(kind==='growth'&&c.fire<.08){c.ash=limit(c.ash-q*1.3);c.frost=limit(c.frost-q);}
      else if(kind==='smash'&&soft){
        const solid=this.actor.world.support(x,z,Infinity,true)??ground;
        if(solid-ground<.28)c.depth=Math.min(1.15,c.depth+q*.84*w);
      }
      this.raster(c);
    }
    this.syncFloor();
  }
  private syncFloor(){this.ice.flush();if(this.floorDirty){this.actor.world.definition.magicFloor=this.floor;this.actor.worker?.postMessage({magicFloor:this.floor});this.floorDirty=false;}}
  private conduct(point:T.Vector3,radius:number){
    const wet=(x:number,z:number)=>this.water(x,z)!==undefined||this.fuel(x,z)>.34&&(this.ctx.U?.uRain?.value>.12||(this.cells.get(floorKey(x,z))?.frost??0)>.12);
    const x=Math.round(point.x),z=Math.round(point.z);
    if(!wet(x,z))return;
    const queue=[[x,z]],seen=new Set([floorKey(x,z)]);
    for(let i=0;i<queue.length&&i<18;i++){
      const [ax,az]=queue[i];
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const bx=ax+dx,bz=az+dz,k=floorKey(bx,bz);
        if(seen.has(k)||Math.hypot(bx-x,bz-z)>radius+1.6||this.protected(bx,bz)||!wet(bx,bz))continue;
        seen.add(k);queue.push([bx,bz]);
        const level=(px:number,pz:number)=>(this.water(px,pz)??this.actor.world.support(px,pz)??point.y)+.12;
        this.arcs.bolt(new T.Vector3(ax,level(ax,az),az),new T.Vector3(bx,level(bx,bz),bz),[.61,.76,1.8]);
      }
    }
  }
  private registerIsland(point:T.Vector3,radius:number){
    for(const p of this.island?.plantsNear(point.x,point.z,radius)??[]){
      if(this.islandPlants.has(p.id)||point.y<p.y-1.2||point.y>p.y+p.height+1.2)continue;
      this.islandPlants.add(p.id);
      this.objects.push({kind:p.kind??'tree',islandId:p.id,point:new T.Vector3(p.x,p.y,p.z),parts:[],radius:p.radius,
        crown:{base:p.height*.35,top:p.height,radius:p.radius},burn:0,frost:0,heat:0,broken:false,contacts:[]});
    }
  }
  private solid(o:Target){
    if(o.islandId)return this.island?.solid?.(o.islandId);
    const p=o.parts[0];
    if(p)return {m:p.matrix.clone().premultiply(p.mesh.matrixWorld),geom:p.mesh.geometry};
    const h=o.preserve!.height*.67;
    return {m:new T.Matrix4().makeScale(o.radius*1.55,h,o.radius*1.55).setPosition(o.point),geom:this.ecoStem};
  }
  private fracture(o:Target,chosen?:T.Plane){
    const solid=this.solid(o);if(!solid)return;
    const {m,geom}=solid;
    geom.computeBoundingBox();
    const center=geom.boundingBox!.getCenter(new T.Vector3()).applyMatrix4(m);
    const plane=chosen??new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(.82,.33,.35).normalize(),center);
    const halves=splitSolid(geom,m,plane);
    if(!halves.length)return;
    o.broken=true;this.paint(o);
    halves.forEach((g,i)=>{
      const mid=g.boundingBox!.getCenter(new T.Vector3());
      g.translate(-mid.x,-mid.y,-mid.z);g.computeBoundingSphere();
      const mesh=new T.Mesh(g,o.kind==='rock'?this.rockMat:this.woodMat);
      mesh.position.copy(mid);mesh.castShadow=true;mesh.receiveShadow=true;this.group.add(mesh);
      const velocity=plane.normal.clone().multiplyScalar((i===0?1:-1)*1.7);velocity.y+=2;
      this.pieces.set(++this.nextId,{id:this.nextId,mesh,velocity,radius:Math.min(.62,g.boundingSphere!.radius*.62),held:false,flying:false});
    });
  }
  cut(plane:T.Plane,origin:T.Vector3,range:number,withinStroke?:(p:T.Vector3,radius:number)=>boolean){
    if(this.ctx.atlasPlants)return;
    this.registerIsland(origin,range);
    for(const o of this.objects){
      if(this.protected(o.point.x,o.point.z)||o.broken||o.kind==='tree'&&o.burn<.52)continue;
      const solid=this.solid(o);if(!solid)continue;
      const {geom:g,m}=solid;g.computeBoundingSphere();const ball=g.boundingSphere!.clone().applyMatrix4(m);
      if(ball.center.distanceTo(origin)>range+ball.radius||Math.abs(plane.distanceToPoint(ball.center))>ball.radius||withinStroke&&!withinStroke(ball.center,ball.radius))continue;
      this.fracture(o,plane);
    }
  }
  private movePieces(kind:string,point:T.Vector3,r:number,dt:number,dir?:T.Vector3){
    for(const s of this.pieces.values()){
      if(!s.mesh.visible)continue;
      const p=s.mesh.position,d=p.distanceTo(point);
      if(kind==='throw'&&s.held){
        s.held=false;s.flying=true;s.velocity.copy(dir??new T.Vector3(0,.1,1)).multiplyScalar(11);s.velocity.y+=2;
      }else if(kind==='burst'&&d<r+2){
        s.held=false;s.flying=true;s.velocity.copy(p).sub(point).normalize().multiplyScalar(8);s.velocity.y+=2.2;
      }else if((kind==='pull'||kind==='orbit'||kind==='twister')&&(d<r+s.radius||s.held&&kind==='pull')){
        const a=this.clock*4+s.id,orbit=kind!=='pull';
        const dest=point.clone().add(new T.Vector3(Math.cos(a)*(orbit?1:.32),orbit?1.1:.25,Math.sin(a)*(orbit?1:.32)));
        s.velocity.copy(dest).sub(p).multiplyScalar(8);s.held=kind==='pull';s.flying=false;
      }
    }
  }
  private physics(dt:number){
    for(const s of this.pieces.values()){
      if(!s.mesh.visible)continue;
      const p=s.mesh.position;
      if(!s.held)s.velocity.y-=9.8*dt;
      p.addScaledVector(s.velocity,dt);
      const y=this.actor.world.support(p.x,p.z,p.y+1.2,true)??p.y-1;
      if(p.y<y+s.radius){p.y=y+s.radius;s.velocity.y=Math.max(0,-s.velocity.y*.18);s.velocity.x*=Math.exp(-6*dt);s.velocity.z*=Math.exp(-6*dt);}
      if(s.flying){
        for(const o of this.objects)if(!o.islandId&&!o.broken&&(o.kind!=='tree'||o.burn>.5)&&p.distanceTo(o.point)<s.radius+o.radius&&s.velocity.length()>3){this.fracture(o);s.flying=false;s.velocity.multiplyScalar(.35);break;}
        if(s.velocity.length()<1)s.flying=false;
      }
      s.mesh.rotation.z+=s.velocity.x*.33*dt;s.mesh.rotation.x+=s.velocity.z*.33*dt;
    }
  }
  private renderField(){
    const camera=this.ctx.camera.position;this.flames.begin();let n=0;
    const m=new T.Matrix4();
    for(const c of this.cells.values()){
      if(c.fire>.015)this.flames.add(c.x,c.y-c.depth,c.z,c.fire,.86,1.1,Math.sin(c.x+2*c.z),1);
      if(c.steam>.02&&n<80){
        const t=1-c.steam;
        m.makeScale(.24+t*.42,.28+t*.4,.24+t*.42).setPosition(c.x+Math.sin(this.clock+c.z)*.12,c.y+.25+t*1.25,c.z);
        this.steam.setMatrixAt(n++,m);
      }
    }
    for(const o of this.objects)if(!o.broken&&o.kind==='tree'&&o.heat>.08){
      const p=o.point;
      const crown=o.crown??{base:1.5,top:3.7,radius:1.2};
      const climb=limit(o.burn/.47),height=Math.max(.6,crown.base);
      const trunkTop=.6+climb*height;
      this.flames.add(p.x,p.y,p.z,o.heat,Math.min(.9,.3+height*.07),trunkTop,o.point.x);
      if(o.burn>.12){
        const progress=limit((o.burn-.12)/.54),span=Math.max(.7,crown.top-height),reach=Math.min(crown.radius*.49,2.4);
        for(let k=0;k<5;k++){
          const a=k*2.4+p.z,r=k?reach*.76*climb:0;
          // Stagger the visible tongues along the limbs, anchored first to the rising trunk flame.
          const along=k===0?-.22:.11+.51*(.5+.5*Math.sin(a*1.7));
          const y=p.y+height*climb+span*along*progress;
          this.flames.add(p.x+Math.cos(a)*r,y,p.z+Math.sin(a)*r,o.heat*Math.min(1,progress*3),Math.max(.22,reach*(k===0?.43:.31)),Math.min(5,span*(k===0?.83:.59))*(.4+.6*progress),p.x+k);
        }
      }
    }
    this.flames.end(camera);this.flames.mesh.visible=this.flames.count>0;
    this.steam.count=n;if(n)this.steam.instanceMatrix.needsUpdate=true;
  }
  private step(dt:number){
    const spread:Cell[]=[];
    const raining=(this.ctx.U?.uRain?.value??0)>.15;
    for(const c of this.cells.values()){
      if(!(c.fire||c.steam||c.frost||c.ice))continue;
      if(c.fire>.04){
        if(raining){
          c.fire=limit(c.fire-dt*1.4);c.steam=limit(c.steam+dt*.35);
        }else{
          c.ash=limit(c.ash+dt*c.fire*.41);c.fire=limit(c.fire+(c.ash>.92?-2:.75)*dt);
          const marker=Math.floor((this.clock-dt+.0001)*(1+2*this.air.uniforms.uWind.value.z))!==Math.floor((this.clock+.0001)*(1+2*this.air.uniforms.uWind.value.z));
          if(marker&&c.fire>.58&&c.reach>0){
            const wx=this.air.uniforms.uWind.value.x>=0?1:-1,wz=this.air.uniforms.uWind.value.y>=0?1:-1;
            const phase=Math.floor(this.clock*2)+c.x+c.z;
            const x=c.x+(phase%3?wx:0),z=c.z+(phase%3?0:wz);
            if(this.fuel(x,z)>.42&&this.water(x,z)===undefined){
              const next=this.cell(x,z);
              if(next.frost<.06&&next.ash<.65&&next.fire<.04){next.reach=c.reach-1;spread.push(next);}
            }
          }
        }
      }else c.fire=0;
      // Only pause passive thaw on the current otter track. Fire still melts it.
      if(!this.actor.skateTrail?.has(floorKey(c.x,c.z)))c.ice=Math.max(0,c.ice-dt);
      c.frost=limit(c.frost-dt*.04);c.steam=limit(c.steam-dt*.85);
      this.raster(c);
    }
    for(const c of spread){c.fire=.22;this.raster(c);}
    for(const o of this.objects){
      if(this.protected(o.point.x,o.point.z)||o.broken||o.kind!=='tree')continue;
      const ground=this.cells.get(floorKey(Math.round(o.point.x),Math.round(o.point.z)));
      if(!raining&&ground&&ground.fire>.3)o.heat=limit(o.heat+dt*ground.fire*1.4);
      if(!o.heat&&!o.frost)continue;
      if(!raining&&o.heat>.15&&o.frost<.08){o.burn=limit(o.burn+dt*.21);o.heat=limit(o.heat+(o.burn>.95?-1:.5)*dt);}
      else o.heat=limit(o.heat-dt*(raining?1.3:.55));
      o.frost=limit(o.frost-dt*.04);this.paint(o);
    }
    this.syncFloor();
  }
  update(dt:number){
    if(dt<=0)return;
    this.followIslandField();
    this.rewindAccum=0;this.air.uniforms.uNow.value=this.clock+this.accum+dt;
    this.registerPreserves();this.arcs.update(dt);
    const wind=this.ctx.U?.uMeadowWind?.value??.35;
    // The harbour grass shader leans along (.84,.54); weather supplies its speed.
    this.air.uniforms.uWind.value.set(.84,.54,wind,0);
    this.physics(dt);this.accum+=dt;
    while(this.accum+1e-9>=.1){this.accum=Math.max(0,this.accum-.1);this.clock+=.1;this.step(.1);this.history.push(this.snapshot());if(this.history.length>61)this.history.shift();this.cleanupDebris();}
    this.renderField();
  }
  private snapshot():Snapshot{
    return {cells:Array.from(this.cells.values(),c=>({...c})),objects:this.objects.flatMap((o,i)=>o.burn||o.frost||o.heat||o.broken?[[i,o.burn,o.frost,o.heat,o.broken] as Snapshot['objects'][number]]:[]),
      debris:Array.from(this.pieces.values()).filter(s=>s.mesh.visible).map(s=>({id:s.id,p:s.mesh.position.toArray(),v:s.velocity.toArray(),q:s.mesh.quaternion.toArray(),held:s.held,flying:s.flying}))};
  }
  rewind(seconds:number){
    this.arcs.clear();this.rewindAccum+=seconds;
    while(this.rewindAccum>=.1&&this.history.length>1){
      this.rewindAccum-=.1;this.history.pop();const state=this.history[this.history.length-1];
      for(const c of this.cells.values()){c.fire=c.frost=c.ash=c.depth=c.ice=c.steam=0;this.raster(c);}
      this.cells.clear();for(const saved of state.cells){const c={...saved};this.cells.set(floorKey(c.x,c.z),c);this.raster(c);}
      for(const o of this.objects)if(o.heat||o.burn||o.frost||o.broken){o.burn=o.heat=o.frost=0;o.broken=false;this.paint(o);}
      for(const [i,burn,frost,heat,broken] of state.objects){const o=this.objects[i];Object.assign(o,{burn,frost,heat,broken});this.paint(o);}
      for(const s of this.pieces.values())s.mesh.visible=false;
      for(const d of state.debris){const s=this.pieces.get(d.id);if(s){s.mesh.visible=true;s.mesh.position.fromArray(d.p);s.velocity.fromArray(d.v);s.mesh.quaternion.fromArray(d.q);s.held=d.held;s.flying=d.flying;}}
      this.clock-=.1;this.air.uniforms.uNow.value=this.clock;this.syncFloor();
    }
    this.renderField();
  }
  private cleanupDebris(){
    for(const [id,s] of this.pieces)if(!s.mesh.visible&&!this.history.some(h=>h.debris.some(d=>d.id===id))){s.mesh.geometry.dispose();s.mesh.removeFromParent();this.pieces.delete(id);}
  }
  dispose(){
    for(const o of this.objects)if(o.heat||o.burn||o.frost||o.broken){o.burn=o.heat=o.frost=0;o.broken=false;this.paint(o);}
    this.surface.image.data.fill(0);this.surface.needsUpdate=true;
    if(this.islandField){
      const texture=this.islandField.uWildMagic.value;
      texture.image.data.fill(0);texture.needsUpdate=true;
    }
    this.floor={pits:{},ice:{}};this.floorDirty=!this.ctx.atlasPlants;this.syncFloor();
    this.group.removeFromParent();const resources=new Set<{dispose:()=>void}>();
    this.group.traverse((m:any)=>{if(m.geometry)resources.add(m.geometry);if(m.material)resources.add(m.material);});
    this.ice.dispose();
    [this.ecoStem,this.rockMat,this.woodMat,this.air.parts.tex].forEach(r=>resources.add(r));
    resources.forEach(r=>r.dispose());this.history=[];this.cells.clear();this.pieces.clear();
  }
}
