import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BufferGeometry,BufferAttribute,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';

function source(island,files,body){
  const dir=new URL('../src/home/islands/'+island+'/source/',import.meta.url);
  const code=files.split(' ').map(f=>fs.readFileSync(new URL(f+'.js',dir),'utf8')).join('\n');
  return new Function('const LV=1, QL=(h,m,l)=>m, AUTO=false, LEAFK=1, SEAK=1;\n'+code+'\n'+body)();
}
const fixtures=source('four-harbors','math materials layout meshes plants clearance masonry sanctuaries watchtower basilica temple-wings carving housing quays city walker ferry world collide',`
 const world=buildWorld(),d=world.district,seen=new Set(),homes=[];
 for(const h of d.homes){
   const key=h.id+'-'+h.index;if(seen.has(key))continue;seen.add(key);
   const spec=HOME_BOOK[h.id][h.index],rooms=homeRooms(spec);
   homes.push({key,roof:spec[5],plan:spec[4],type:h.ty,rooms,x:h.x,z:h.z,c:h.c,s:h.s,k:h.k});
 }
 const inst=new Float32Array(world.inst),tags=new Uint32Array(world.inst);
 const stairTypes=WATER_STAIRS.map(yaw=>{
   const x=COURT.radius*sin(yaw),z=COURT.radius*cos(yaw);
   for(let i=0;i<world.nI*12;i+=12)if(hypot(inst[i]-x,inst[i+2]-z)<.01&&abs(inst[i+1]-COURT.floor)<.001)return tags[i+9];
   throw Error('Missing waterside stair');
 });
 return {homes,stairs:WATER_STAIRS,stairTypes};`);
fixtures.banks=source('atlantis','math materials layout',`
 const angle=1.13;
 return Object.entries(RB).map(([name,f])=>{
   const r=f(angle),s=sin(angle),c=cos(angle),dr=(f(angle+.0001)-f(angle-.0001))/.0002,L=hypot(dr,r);
   return {name,r,dry:['moat','mid','cho','out'].includes(name)?1:-1,angle,normal:[(dr*s+r*c)/L,(r*s-dr*c)/L],south:f(PI/2),radii:SPOKES.map(f)};
 });`);

function bakedModel(type,prefix){
  const pack=fs.readFileSync(new URL('../public/ocean/four-harbors/models'+Math.floor(type/6)+'.pack',import.meta.url));
  const size=pack.readUInt32LE(),index=JSON.parse(pack.toString('utf8',4,4+size));
  const [off,len]=index[prefix+type],data=gunzipSync(pack.subarray(4+size+off,4+size+off+len));
  const n=data.readUInt32LE(),indices=data.readUInt32LE(4),pos=new Float32Array(n*3);
  for(let i=0;i<n;i++)for(let j=0;j<3;j++)pos[3*i+j]=data.readFloatLE(8+20*i+j*4);
  const geometry=new BufferGeometry(),idx=new Uint32Array(indices);
  for(let i=0;i<indices;i++)idx[i]=data.readUInt32LE(8+20*n+4*i);
  geometry.setAttribute('position',new BufferAttribute(pos,3));geometry.setIndex(new BufferAttribute(idx,1));
  return new Mesh(geometry,new MeshBasicMaterial());
}
const failed=[],probes={soffits:0,posts:0,jambs:0,shoreRays:0};
const ground=bakedModel(0,'m');
for(const [i,yaw] of fixtures.stairs.entries()){
  const stair=bakedModel(fixtures.stairTypes[i],'m'),s=Math.sin(yaw),c=Math.cos(yaw);
  stair.position.set(127*s,18,127*c);stair.rotation.y=yaw;stair.updateMatrixWorld();
  for(const u of [-7.9,-4,0,4,7.9])for(let j=0;j<=60;j++){
    const r=149.4+j*.02,x=s*r+c*u,z=c*r-s*u;
    const hits=new Raycaster(new Vector3(x,10.3,z),new Vector3(0,-1,0),0,.32).intersectObjects([ground,stair]);
    probes.shoreRays++;
    if(!hits.length||hits.some(h=>Math.abs(h.point.y-10)>.001))failed.push(['landing',i,u,r]);
  }
}
for(const h of fixtures.homes)for(const level of ['m','f']){
  const mesh=bakedModel(h.type,level);
  for(const [i,r] of h.rooms.entries()){
    for(const sign of [-1,1])for(const y of [.21,1.3]){
      const gap=Math.min(2.14,r.w*.38),x=r.x+sign*(gap/2+.08);
      const origin=new Vector3(x,r.y+y,r.z+r.d/2+.8);
      const hits=new Raycaster(origin,new Vector3(0,0,-1),.49,.54).intersectObject(mesh);
      const depths=[...new Set(hits.map(hit=>Math.round(hit.distance*10000)))];
      probes.jambs++;if(depths.length!==1||Math.abs(depths[0]-5150)>2)failed.push([h.key,level,i,'jamb',sign,y,depths]);
    }
    if(i===0&&['jetty','step'].includes(h.plan))continue;
    const top=r.y+3.5*r.n;
    for(const sign of [-1,1]){
      const origin=new Vector3(r.x+sign*(r.w/2+.39),top-.34,r.z+.15);
      const ray=new Raycaster(origin,new Vector3(0,1,0),0,.36);
      probes.soffits++;if(!ray.intersectObject(mesh).length)failed.push([h.key,level,i,'eave',sign]);
      if(h.key.startsWith('0-')||h.key.startsWith('3-')){
        origin.set(r.x+sign*(r.w/2+.7),r.y+1.3,r.z+r.d/2+.10);
        const hits=new Raycaster(origin,new Vector3(-sign,0,0),0,.81).intersectObject(mesh);
        probes.posts++;
        if(!hits.some(hit=>Math.abs(hit.distance-.63)<.003)||hits.some(hit=>Math.abs(hit.distance-.7)<.002&&Math.abs(hit.distance-hits[0].distance)<.003))failed.push([h.key,level,i,'post',sign]);
      }
    }
  }
  mesh.geometry.dispose();mesh.material.dispose();
}
if(failed.length||fixtures.homes.length!==40)throw Error(JSON.stringify({failed,homes:fixtures.homes.length}));
console.log(JSON.stringify({...fixtures,probes}));
