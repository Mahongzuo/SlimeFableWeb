import * as T from 'three';
import {buildGnarledTrunkGeometry,buildBroadleafCanopyGeometry,buildBroadleafBranchGeometry,
  buildPineBoughGeometry,buildTaperedLimbGeometry,createLeafCardMaterial,foliageContext} from '../../foliage/tree-ism';
import {homeSurfaceMaterial} from '../../architecture-surfaces';
import {gardenBush,gardenLeafMaterial} from '../../garden-planting';
import {loadPackAsset} from '../../model-pack';
import type {Build} from './build';
import type {Species,Plant} from './botany';

// Folded leaf blades and cupped petals. Each ring curls in towards the bud;
// row colours darken toward the calyx rather than baking a flat pink disc.
function roseBush(){
  const pos:number[]=[],rgb:number[]=[],faces:number[]=[];
  const point=(x:number,y:number,z:number,c:T.Color,q:number)=>{
    pos.push(x,y,z);rgb.push(c.r*q,c.g*q,c.b*q);
  };
  const green=new T.Color(0x518344),warm=new T.Color(0x87ac52);
  for(let j=0;j<92;j++){
    const a=j*2.4,x=Math.cos(a),z=Math.sin(a),t=j/92;
    const r=.24+.22*(1-t)+.09*Math.sin(4*j),y=.15+.37*t;
    const c=j%4?green:warm,k=pos.length/3;
    point(.05*x,-.04,.05*z,c,.46);
    point(.63*x*r-z*.087,y*.96,.63*z*r+x*.087,c,.83);
    point(.63*x*r,y*1.1,.63*z*r,c,1);
    point(.63*x*r+z*.087,y*.96,.63*z*r-x*.087,c,.88);
    point(x*r,y,z*r,c,1.16);
    faces.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3);
  }
  for(let j=0;j<8;j++){
    const a=j*2.4,r=j?.29+.06*Math.cos(j*5):0,x=r*Math.cos(a),z=r*Math.sin(a);
    const y=j?.39+.067*Math.sin(j*7):.53;
    const c=new T.Color([0xf55e74,0xffad96,0xe13c62,0xffe1b3][j%4]);
    for(let p=0;p<15;p++){
      const theta=p*2.4,dx=Math.cos(theta),dz=Math.sin(theta),k=pos.length/3;
      const radius=.093-.0054*p,w=.053-.0021*p;
      for(let row=0;row<3;row++)for(let col=-1;col<=1;col++){
        const u=row*.5,v=radius*(.17+.91*u)-.014*col*col;
        const across=w*col*(.34+.66*Math.sin(u*2));
        const h=y+(.063+.0037*p)*u-.016*col*col+.016*Math.sin(u*3);
        point(x+dx*v-dz*across,h-.24*(v*Math.cos(theta-a)),z+dz*v+dx*across,c,(.54+.56*u)*(1.1-.025*p));
        if(row&&col>-1){
          const n=k+row*3+col+1;
          faces.push(n-4,n-3,n,n-4,n,n-1);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(faces);g.computeVertexNormals();
  return g;
}

export function nursery(b:Build,batches:Map<Species,Plant[]>,signal:AbortSignal){
  const group=new T.Group();
  group.name='Island nursery';group.userData.walkThrough=true;b.root.add(group);
  const poses=new T.Object3D(),color=new T.Color();
  const bark=()=>homeSurfaceMaterial('bark',0x80634c,{side:T.DoubleSide,mapping:'vertical'});
  function batch(label:string,geo:T.BufferGeometry,mat:T.Material,count:number){
    const mesh=new T.InstancedMesh(geo,mat,count);
    mesh.name=label;mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);return mesh;
  }
  const planes=batches.get('plane');
  if(planes?.length){
    const wood=batch('plane trunks',buildGnarledTrunkGeometry(),bark(),planes.length);
    const branches=batch('plane branches',buildBroadleafBranchGeometry(),bark(),planes.length);
    const crown=batch('plane foliage',buildBroadleafCanopyGeometry(),createLeafCardMaterial(foliageContext()),planes.length);
    planes.forEach(({matrix},i)=>{
      const m=matrix.clone().scale(new T.Vector3(1.62,1.55,1.62));
      for(const mesh of [wood,branches,crown])mesh.setMatrixAt(i,m);
      crown.setColorAt(i,color.setHex([0x97d876,0x73c399,0x9cc570][i%3]));
    });
    crown.onBeforeRender=()=>crown.geometry.setDrawRange(0,b.ctx.U.uGrassDensity.value<.45?crown.geometry.userData.lowDetailIndexCount:Infinity);
    batches.delete('plane');
  }
  // Same tapered wood and paired sunlit / shaded needle sprays as the home forest.
  // More tiers and shorter radii give the formal allée a columnar silhouette.
  for(const kind of ['pine','spire'] as const){
    const plants=batches.get(kind);
    if(!plants?.length)continue;
    const narrow=kind==='spire',tiers=narrow?19:13;
    const wood=batch(kind+' trunks',buildGnarledTrunkGeometry(),bark(),plants.length);
    const limb=batch(kind+' branches',buildTaperedLimbGeometry(),bark(),plants.length*tiers);
    const leaf=createLeafCardMaterial(foliageContext(),.045,true);
    const needles=batch(kind+' foliage',buildPineBoughGeometry(),leaf,plants.length*tiers*2);
    leaf.emissive.setHex(0x244525);
    b.animate.push(()=>{leaf.emissiveIntensity=.05+.38*b.daylight.value;});
    plants.forEach(({matrix},i)=>{
      const height=narrow?8.25:9.1;
      wood.setMatrixAt(i,matrix.clone().scale(new T.Vector3(narrow?.78:1.44,height/3.05,narrow?.78:1.44)));
      for(let j=0;j<tiers;j++){
        const t=j/(tiers-1),a=(i*1.69+j*2.4),k=i*tiers+j;
        const reach=narrow?.53-.44*t*t:(2.36-1.99*t)*(.93+.18*Math.cos(i+3*j));
        const y=height*(narrow?.14+.85*t:.54+.45*t),x=Math.cos(a)*reach,z=-Math.sin(a)*reach;
        poses.position.set(x*.5,y,z*.5);poses.rotation.set(0,a,.19);poses.scale.set(reach,.12,.13);
        poses.updateMatrix();limb.setMatrixAt(k,poses.matrix.premultiply(matrix));
        const w=narrow?.84-.43*t*t:1.73-.89*t;
        for(let h=0;h<2;h++){
          poses.position.set(x,y+reach*.1+.26*h,z);poses.rotation.set(0,a+h*.34,narrow?.82:.09);
          poses.scale.set(w*(1.17-.22*h),narrow?.59:.76-h*.23,w);
          poses.updateMatrix();needles.setMatrixAt(k*2+h,poses.matrix.premultiply(matrix));
          needles.setColorAt(k*2+h,color.setHex(h?(narrow?0xeaffb5:0xe8ffd9):0x99c7b0).multiplyScalar(.89+.42*t));
        }
      }
    });
    batches.delete(kind);
  }

  // Use the builder's cached geometry and finished materials. Remove borrowed
  // meshes before Build disposes its own resources on departure.
  const borrowed:T.InstancedMesh[]=[];
  b.cleanup.push(()=>{for(const mesh of borrowed){mesh.removeFromParent();mesh.dispose();}});
  let revision=0;
  async function pack(kind:Species,id:string,width:number){
    const plants=batches.get(kind);
    if(!plants?.length)return;
    const asset=await loadPackAsset(T,id);
    if(!asset||signal.aborted)return;
    const scale=width/Math.max(asset.size[0],asset.size[2]);
    asset.scene.updateMatrixWorld(true);
    asset.scene.traverse((node:T.Object3D)=>{
      if(!(node instanceof T.Mesh))return;
      const mesh=batch(id+' foliage',node.geometry,node.material,plants.length);
      const local=new T.Matrix4().makeScale(scale,scale,scale);
      if(id==='nature-willow')local.setPosition(.10*scale,0,-.036*scale);
      else local.setPosition(0,-asset.minY*scale,0);
      local.multiply(node.matrixWorld);
      plants.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix.clone().multiply(local)));
      borrowed.push(mesh);
    });
    plants.length=0;revision++;
  }
  const state=b.root.userData;
  state.nurseryReady=false;
  void Promise.all([pack('pink','nature-willow',6.35),pack('fern','nature-fern',1.85),
    pack('palm','nature-palm',5.6)]).then(()=>{if(!signal.aborted)state.nurseryReady=true;});

  const mat=gardenLeafMaterial(b.ctx.U.uSlimePos);
  const flowers=['blue','lilac','ivory','fern','roses'] as const;
  const sprays=flowers.map(kind=>{
    const geo=kind==='roses'?roseBush():gardenBush(kind);
    if(kind==='fern')geo.scale(.8,.61,.8);
    else if(kind!=='roses')geo.scale(.89,.75,.89);
    const mesh=batch('garden foliage '+kind,geo,mat,batches.get(kind==='fern'?'meadow':kind==='roses'?'roses':'lavender')?.length??1);
    mesh.layers.set(3);mesh.castShadow=false;mesh.count=0;return mesh;
  });
  return {
    get revision(){return revision;},
    begin(){for(const mesh of sprays)mesh.count=0;},
    detail(kind:Species,p:Plant,d:number,q:number){
      if(kind!=='lavender'&&kind!=='meadow'&&kind!=='roses'||d>(q<.45?15:29)+Math.sin(p.x)*3)return false;
      const i=kind==='roses'?4:kind==='meadow'?3:Math.abs(Math.floor(p.x*7+p.z*11))%3;
      const mesh=sprays[i];
      mesh.setMatrixAt(mesh.count++,p.matrix);
      return true;
    },
    finish(){
      for(const mesh of sprays){
        mesh.visible=mesh.count>0;
        if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}
      }
    }
  };
}
