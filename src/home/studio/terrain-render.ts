import {deckPieces,deckRect,emitDeckPolygons} from './terrain-deck';
import type {Box} from '../../slime/types';
import type {ExpansionSlot} from '../../world/expansion';
import {valleyWater} from '../../zones/lake-water';
import type {BrushPoint, StudioTile} from './terrain';
import {homeSurfaceMaterial} from '../architecture-surfaces';

function clipSegment(a:BrushPoint,b:BrushPoint,slot:ExpansionSlot):[BrushPoint,BrushPoint]|null {
  let lo=0,hi=1;
  for(const k of [0,1] as const){
    const d=b[k]-a[k];
    if(!d){if(a[k]<slot.min[k]||a[k]>=slot.max[k])return null;continue;}
    const p=(slot.min[k]-a[k])/d,q=(slot.max[k]-a[k])/d;
    lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));
    if(hi-lo<1e-6)return null;
  }
  const at=(t:number):BrushPoint=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  return [at(lo),at(hi)];
}
export function renderStudioDetails(ctx:any,slot:ExpansionSlot,studio:StudioTile,group:any,boxes:Box[]) {
  const T=ctx.THREE, {fluids}=studio;
  // Reuse the harbour's horizontal-water shader. Each distinct saved waterline has one mesh and reflection plane.
  const levels=new Map<number,typeof fluids>();
  for(const fluid of fluids){
    let spans=levels.get(fluid.level);
    if(!spans){spans=[];levels.set(fluid.level,spans);}
    spans.push(fluid);
  }
  const cx=(slot.min[0]+slot.max[0])/2,cz=(slot.min[1]+slot.max[1])/2;
  for(const [level,spans] of levels){
    const vertices:number[]=[],indices:number[]=[];
    for(const {min:[x0,z0],max:[x1,z1]} of spans){
      const i=vertices.length/3;
      vertices.push(x0-cx,cz-z0,0,x0-cx,cz-z1,0,x1-cx,cz-z1,0,x1-cx,cz-z0,0);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
    const water=valleyWater(ctx,geo,cx,level,cz,.35,.12);
    water.userData.containsWater=(x:number,z:number)=>spans.some(f=>x>=f.min[0]&&x<=f.max[0]&&z>=f.min[1]&&z<=f.max[1]);
    water.name='studio-water-'+slot.id;group.add(water);
  }
  const posts:any[]=[],rails:any[]=[],helper=new T.Object3D();
  function part(dest:any[],a:number[],b:number[],thickness:number){
    const from=new T.Vector3(...a),to=new T.Vector3(...b),d=to.clone().sub(from);
    helper.position.copy(from).lerp(to,.5);helper.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());
    helper.scale.set(thickness,d.length(),thickness);helper.updateMatrix();dest.push(helper.matrix.clone());
  }
  for(const s of studio.strokes){
    if(s.type!=='fence')continue;
    const height=.84,thickness=.14;
    for(let i=1;i<s.p.length;i++){
      const a=s.p[i-1],b=s.p[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const spans=Math.max(1,Math.ceil(length/1.95));
      const point=(n:number):BrushPoint=>[a[0]+(b[0]-a[0])*n/spans,a[1]+(b[1]-a[1])*n/spans];
      for(let j=0;j<=spans;j++){
        const p=point(j),[x,z]=p;
        if((j>0||i===1)&&x>=slot.min[0]&&x<slot.max[0]&&z>=slot.min[1]&&z<slot.max[1]){
          const y=studio.sample(x,z).height;
          part(posts,[x,y-.04,z],[x,y+height+.08,z],thickness);
        }
        if(!j)continue;
        const clipped=clipSegment(point(j-1),p,slot);if(!clipped)continue;
        const [[ax,az],[bx,bz]]=clipped,ay=studio.sample(ax,az).height,by=studio.sample(bx,bz).height;
        for(const h of [.27,.69])part(rails,[ax,ay+h,az],[bx,by+h,bz],.09);
        const dx=bx-ax,dz=bz-az,cx=(ax+bx)/2,cz=(az+bz)/2,r=Math.hypot(dx,dz)/2;
        boxes.push({name:'drawn-fence-'+s.id,min:[cx-r,Math.min(ay,by)-.04,cz-.07],max:[cx+r,Math.max(ay,by)+height,cz+.07],yaw:-Math.atan2(dz,dx),camera:true,climbable:false});
      }
    }
  }
  const deckVertices:number[]=[];
  const parcel=deckRect(cx,cz,1,0,(slot.max[0]-slot.min[0])/2,(slot.max[1]-slot.min[1])/2);
  const occupied:{x:number;z:number;radius:number;level:number;cut:BrushPoint[]}[]=[];
  for(const s of studio.strokes){
    if(!['stonepath','dirtpath'].includes(s.type))continue;
    for(let i=1;i<s.p.length;i++){
      const a=s.p[i-1],b=s.p[i],dx=b[0]-a[0],dz=b[1]-a[1],span=Math.hypot(dx,dz);
      if(span<.015)continue;
      const count=Math.ceil(span/.4),len=span/count,yaw=-Math.atan2(dz,dx),r=Math.hypot(len,s.w)/2;
      for(let n=0;n<count;n++){
        const f=(n+.5)/count,x=a[0]+dx*f,z=a[1]+dz*f;
        if(x+r<slot.min[0]||x-r>slot.max[0]||z+r<slot.min[1]||z-r>slot.max[1])continue;
        const surface=studio.sample(x,z);
        if(surface.water===null||surface.roadId!==s.id||Math.abs(surface.road)<.4)continue;
        const level=surface.water+.14,halfLen=Math.max(.008,(len-.018)/2);
        const board=deckRect(x,z,dx/span,dz/span,halfLen,s.w/2);
        const previous=occupied.filter(p=>Math.abs(level-p.level)<.12&&Math.hypot(x-p.x,z-p.z)<r+p.radius+.03);
        const pieces=deckPieces(board,parcel,previous.map(p=>p.cut));
        if(!pieces.length)continue;
        emitDeckPolygons(deckVertices,pieces,level,parcel);
        occupied.push({x,z,radius:r,level,cut:deckRect(x,z,dx/span,dz/span,halfLen+.006,s.w/2+.006)});
        boxes.push({name:'drawn-footbridge-'+s.id,min:[x-len/2,level-.11,z-s.w/2],max:[x+len/2,level,z+s.w/2],yaw,camera:true,climbable:false});
      }
    }
  }
  if(deckVertices.length){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(deckVertices,3));geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,homeSurfaceMaterial('timber',0xab875e,{mapping:'face'}));
    mesh.name='studio-road-bridge';mesh.castShadow=mesh.receiveShadow=true;
    mesh.userData.releaseFence=()=>geo.dispose();group.add(mesh);
  }
  for(const [parts,color] of [[posts,0x93704f],[rails,0xb59368]] as [any[],number][]){
    if(!parts.length)continue;
    const geo=new T.BoxGeometry(1,1,1),mesh=new T.InstancedMesh(geo,homeSurfaceMaterial('timber',color,{mapping:'box'}),parts.length);
    parts.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=mesh.receiveShadow=true;
    mesh.name='studio-fences';mesh.userData.releaseFence=()=>{mesh.dispose();geo.dispose();};group.add(mesh);
  }
  addPaintedPlants(ctx,slot,studio,group);
}

// Deterministic sparse instances distinguish wetland and ground-cover brushes at walking height.
function addPaintedPlants(ctx:any,slot:ExpansionSlot,studio:StudioTile,group:any) {
  const T=ctx.THREE;
  const species:Record<string,[number,number,number]>={
    flowers:[0xf6e5a2,.12,.12],heather:[0xb49ac8,.13,.22],meadowhill:[0xf9c7c5,.13,.15],
    moss:[0x657d46,.18,.055],lotus:[0x74a36c,.25,.036],marsh:[0x799252,.065,.54],
  };
  if(!studio.strokes.some(s=>species[s.type]))return;
  const helper=new T.Object3D(),transforms=new Map<string,any[]>();
  for(let u=Math.floor(slot.min[0]);u<slot.max[0];u++)for(let v=Math.floor(slot.min[1]);v<slot.max[1];v++){
    const seed=(Math.imul(u+73,73856093)^Math.imul(v+51,19349663))>>>0;
    const x=u+.16+.68*(seed%157)/157,z=v+.15+.7*(seed%233)/233;
    if(x<slot.min[0]||z<slot.min[1]||x>=slot.max[0]||z>=slot.max[1])continue;
    const surface=studio.sample(x,z),id=surface.plant;
    if(!id||!species[id]||Math.abs(surface.road)>.25)continue;
    const [,size,h]=species[id],isPad=id==='lotus';
    if(isPad?surface.water===null:surface.water!==null)continue;
    const y=(isPad?surface.water!:surface.height)+(isPad?.045:h*.65);
    helper.position.set(x,y,z);helper.rotation.set(.10*(seed%5)/5,seed%43*.2,0);
    helper.scale.set(size,h,size*.84);helper.updateMatrix();
    const list=transforms.get(id)??[];list.push(helper.matrix.clone());transforms.set(id,list);
  }
  for(const [id,list] of transforms){
    const geo=new T.IcosahedronGeometry(1,0),mesh=new T.InstancedMesh(geo,ctx.mats.toon(species[id][0]),list.length);
    list.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.receiveShadow=true;mesh.name='studio-brush-'+id;
    mesh.userData.releaseFence=()=>{mesh.dispose();geo.dispose();};group.add(mesh);
  }
}
