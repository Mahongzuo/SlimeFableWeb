import {lilyGeometry} from '../lotus-art';
import {riverStone,Palette} from '../island-art';
import {fenceType,fenceSections,gates,platformCells,yardItem} from './courtyard';
import {populateFurniture} from '../homestead';
import {furnishings} from '../houses/furniture';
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
  const posts:any[]=[],rails:any[]=[],panels:any[]=[],caps:any[]=[],planks:any[]=[],helper=new T.Object3D();
  const owns=(x:number,z:number)=>x>=slot.min[0]&&x<slot.max[0]&&z>=slot.min[1]&&z<slot.max[1];
  const cells=platformCells(studio.strokes);
  const tileAt=(x:number,z:number)=>cells.get(Math.floor(x)+','+Math.floor(z));
  function block(list:any[],x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
    helper.position.set(x,y,z);helper.rotation.set(0,angle,0);helper.scale.set(w,h,d);helper.updateMatrix();list.push(helper.matrix.clone());
  }
  for(const {x,z,level:y,id} of cells.values()){
    if(!owns(x,z))continue;
    for(let j=0;j<5;j++)block(planks,x,y-.06,z-.4+j*.2,.997,.12,.194);
    boxes.push({name:'yard-platform-'+id,min:[x-.5,y-.12,z-.5],max:[x+.5,y,z+.5]});
    for(const [i,j] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const a=x+.45*i,b=z+.45*j,edge=studio.sample(x+i*.58,z+j*.58);
      if(tileAt(x+i,z+j)||edge.water===null||Math.abs(edge.road)>.2)continue;
      const w=i?.085:.9,d=j?.085:.9;
      block(posts,a,y+.42,b,.075,.84,.075);block(rails,a,y+.88,b,w,.08,d);
      boxes.push({name:'yard-rail',min:[a-w/2,y,b-d/2],max:[a+w/2,y+.92,b+d/2]});
    }
  }
  for(const s of studio.strokes){
    const kind=yardItem(s.type);if(!kind)continue;
    const [x,z]=s.p[0];if(!owns(x,z))continue;
    const y=tileAt(x,z)?.level??studio.sample(x,z).height,def=furnishings[kind];
    const g=new T.Group();g.position.set(x,y+.008,z);group.add(g);
    populateFurniture(g,kind);
    const owned=new Set<any>();
    g.traverse((o:any)=>{if(o.isMesh){owned.add(o.geometry);if(o.material.isMeshBasicMaterial&&o.material.transparent)owned.add(o.material)}});
    g.userData.releaseFence=()=>{for(const resource of owned)resource.dispose()};
    boxes.push({name:'yard-item-'+s.id,min:[x-def.width/2,y,z-def.depth/2],max:[x+def.width/2,y+(kind==='table'?.75:.22),z+def.depth/2]});
  }
  function part(dest:any[],a:number[],b:number[],thickness:number){
    const from=new T.Vector3(...a),to=new T.Vector3(...b),d=to.clone().sub(from);
    helper.position.copy(from).lerp(to,.5);helper.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());
    helper.scale.set(thickness,d.length(),thickness);helper.updateMatrix();dest.push(helper.matrix.clone());
  }
  for(const s of studio.strokes){
    if(!fenceType(s.type))continue;
    const full=s.type==='courtyard-wall',height=full?2.25:.84,thickness=.14;
    const sections=fenceSections(s,gates(s,studio.strokes,(x,z)=>Math.abs(studio.sample(x,z).road)>.25));
    for(const {x,z,width,angle} of sections.portals){
      if(!owns(x,z))continue;
      const base=studio.sample(x,z).height;
      if(full){
        const r=width/2+.035;
        const arch=new T.Mesh(new T.TorusGeometry(r,.105,8,42,Math.PI*1.49),homeSurfaceMaterial('stone',0x566967));
        arch.position.set(x,base+r*.707,z);arch.rotation.order='YXZ';arch.rotation.y=angle;arch.rotation.z=-Math.PI*.245;
        arch.userData.releaseFence=()=>arch.geometry.dispose();group.add(arch);
      }else for(const dir of [-1,1]){
        const u=x+Math.cos(angle)*dir*width/2,v=z-Math.sin(angle)*dir*width/2;
        block(caps,u,base+1,v,.25,.13,.25,angle);
      }
    }
    for(let i=0;i<sections.lines.length;i++){
      const [a,b]=sections.lines[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const spans=Math.max(1,Math.ceil(length/1.95));
      const point=(n:number):BrushPoint=>[a[0]+(b[0]-a[0])*n/spans,a[1]+(b[1]-a[1])*n/spans];
      for(let j=0;j<=spans;j++){
        const p=point(j),[x,z]=p;
        const prev=sections.lines[i-1]?.[1];
        if(!full&&(j>0||!prev||Math.hypot(x-prev[0],z-prev[1])>.01)&&owns(x,z)){
          const y=studio.sample(x,z).height;
          part(posts,[x,y-.04,z],[x,y+height+.08,z],thickness);
        }
        if(!j)continue;
        const clipped=clipSegment(point(j-1),p,slot);if(!clipped)continue;
        const [[ax,az],[bx,bz]]=clipped,ay=studio.sample(ax,az).height,by=studio.sample(bx,bz).height;
        if(full){
          const mx=(ax+bx)/2,mz=(az+bz)/2,Y=Math.min(ay,by),H=height+Math.abs(ay-by);
          const len=Math.hypot(bx-ax,bz-az),angle=-Math.atan2(bz-az,bx-ax);
          block(panels,mx,Y+H/2-.04,mz,len,H+.08,.18,angle);
          block(caps,mx,Y+H+.065,mz,len,.13,.31,angle);
        }
        else for(const h of [.27,.69])part(rails,[ax,ay+h,az],[bx,by+h,bz],.09);
        const dx=bx-ax,dz=bz-az,cx=(ax+bx)/2,cz=(az+bz)/2,r=Math.hypot(dx,dz)/2;
        boxes.push({name:'drawn-fence-'+s.id,min:[cx-r,Math.min(ay,by)-.04,cz-.07],max:[cx+r,Math.max(ay,by)+height,cz+.07],yaw:-Math.atan2(dz,dx),camera:true,climbable:false});
      }
    }
  }
  const deckVertices:number[]=[];
  const parcel=deckRect(cx,cz,1,0,(slot.max[0]-slot.min[0])/2,(slot.max[1]-slot.min[1])/2);
  const occupied:{x:number;z:number;radius:number;level:number;cut:BrushPoint[]}[]=
    [...cells.values()].map(t=>({...t,radius:.71,level:t.level,cut:deckRect(t.x,t.z,1,0,.5,.5)}));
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
        if(surface.roadId!==s.id||Math.abs(surface.road)<.4)continue;
        // Water collision uses rasterised rectangles. A board can meet a wet cell
        // at either end even when its centre is on the analytic dry bank.
        let water=surface.water;
        if(water===null)for(const side of [-1,0,1]){
          const q=(len*.5+.04)*side/span,ax=x+dx*q,az=z+dz*q;
          const wet=fluids.find(t=>ax>=t.min[0]&&ax<=t.max[0]&&az>=t.min[1]&&az<=t.max[1]);
          if(wet){water=wet.level;break}
        }
        if(water===null)continue;
        const level=water+.14,halfLen=Math.max(.008,(len-.018)/2);
        const board=deckRect(x,z,dx/span,dz/span,halfLen,s.w/2);
        const previous=occupied.filter(p=>(('id' in p)||Math.abs(level-p.level)<.12)&&Math.hypot(x-p.x,z-p.z)<r+p.radius+.03);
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
  for(const [parts,color] of [[posts,0x93704f],[rails,0xb59368],[panels,0xfff2cf],[caps,0x43565a],[planks,0xb48053]] as [any[],number][]){
    if(!parts.length)continue;
    const geo=new T.BoxGeometry(1,1,1),mesh=new T.InstancedMesh(geo,homeSurfaceMaterial(parts===panels?'plaster':parts===caps?'stone':'timber',color,{mapping:'box'}),parts.length);
    parts.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=mesh.receiveShadow=true;
    mesh.name='studio-fences';mesh.userData.releaseFence=()=>{mesh.dispose();geo.dispose();};group.add(mesh);
  }
  addPaintedPlants(ctx,slot,studio,group);
}

// Deterministic sparse instances distinguish wetland and ground-cover brushes at walking height.
function addPaintedPlants(ctx:any,slot:ExpansionSlot,studio:StudioTile,group:any) {
  const T=ctx.THREE;
  const species:Record<string,[number,number,number]>={
    gravel:[0xb1a18a,.125,.076],rush:[0x86a45a,.068,.32],
    flowers:[0xf6e5a2,.12,.12],heather:[0xb49ac8,.13,.22],meadowhill:[0xf9c7c5,.13,.15],
    moss:[0x657d46,.18,.055],lotus:[0x74a36c,.25,.036],marsh:[0x799252,.065,.54],
  };
  if(!studio.strokes.length)return;
  const helper=new T.Object3D(),transforms=new Map<string,any[]>();
  for(let u=Math.floor(slot.min[0]);u<slot.max[0];u++)for(let v=Math.floor(slot.min[1]);v<slot.max[1];v++){
    const seed=(Math.imul(u+73,73856093)^Math.imul(v+51,19349663))>>>0;
    const x=u+.16+.68*(seed%157)/157,z=v+.15+.7*(seed%233)/233;
    if(x<slot.min[0]||z<slot.min[1]||x>=slot.max[0]||z>=slot.max[1])continue;
    const surface=studio.sample(x,z);
    let id=surface.plant;
    if(!id&&surface.water===null&&seed%3===0){
      const near=studio.sample(x+.55*Math.cos(seed),z+.55*Math.sin(seed));
      if(near.water!==null)id=seed%2?'rush':'gravel';
      else if(near.road>.42&&surface.road<.14)id='gravel';
    }
    if(!id||!species[id]||Math.abs(surface.road)>.25)continue;
    const [,size,h]=species[id],isPad=id==='lotus';
    if(isPad?surface.water===null:surface.water!==null)continue;
    const y=(isPad?surface.water!:surface.height)+(isPad?.045:h*.65);
    helper.position.set(x,y,z);helper.rotation.set(.10*(seed%5)/5,seed%43*.2,0);
    helper.scale.set(size,h,size*.84);helper.updateMatrix();
    const list=transforms.get(id)??[];list.push(helper.matrix.clone());transforms.set(id,list);
  }
  for(const [id,list] of transforms){
    const b=new Palette(),rush=id==='rush'||id==='marsh';
    if(rush||id==='moss'){
      for(let k=0;k<6;k++)b.leaf([0,-.71,0],k*2.4,.9+.35*Math.sin(k),1.16+.41*Math.cos(k),rush?.23:.48,.45,species[id][0]);
    }else if(id!=='lotus'&&id!=='gravel'){
      b.rod(0x42844f,[0,-.72,0],[0,.62,0],.07);
      for(let k=0;k<6;k++)b.leaf([0,.57,0],k*Math.PI/3,.96,.29,.426,-.13,species[id][0],true);
      b.ball(0xfac648,0,.72,0,.27,.26,.27,0,8);
    }
    const geo=id==='lotus'?lilyGeometry().scale(1,6,1):id==='gravel'?riverStone(1):b.geometry();
    const mesh=new T.InstancedMesh(geo,ctx.mats.toon(id==='gravel'?species[id][0]:0xffffff,{vertexColors:true,side:T.DoubleSide}),list.length);
    list.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.receiveShadow=true;mesh.name='studio-brush-'+id;
    mesh.userData.releaseFence=()=>{mesh.dispose();geo.dispose();};group.add(mesh);
  }
}
