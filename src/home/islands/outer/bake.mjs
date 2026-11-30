// Run with node --import tsx src/home/islands/outer/bake.mjs atlantis|four-harbors.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {bakeCourtOcclusion} from './court-occlusion.mjs';
import {collectTerritoryRects,combinedHeightWithRects} from '../../../world/island-coast.ts';
import {SEA_LEVEL} from '../../layout.ts';

const id=process.argv[2];
if(!['atlantis','four-harbors'].includes(id))throw Error('Choose atlantis or four-harbors');
const at=id==='atlantis', folder=fileURLToPath(new URL('../'+id+'/',import.meta.url));
const out=path.resolve(folder,'../../../../public/ocean',id);
const maskOnly=process.argv.includes('--ground-mask-only');
const foliageOnly=process.argv.includes('--foliage-only');
if(!maskOnly&&!foliageOnly){fs.mkdirSync(out,{recursive:true});fs.copyFileSync(path.join(folder,'LICENSE'),path.join(out,'LICENSE'));}
const files=['math','materials','layout','meshes','plants',...(at?[]:'clearance masonry sanctuaries watchtower basilica temple-wings carving housing quays'.split(' ')),'city',...(at?[]:['walker','ferry']),'world','collide'];
let code=files.map(f=>fs.readFileSync(path.join(folder,'source',f+'.js'),'utf8')).join('\n');
if(at)code=code.replace('w = 2.6, n = 21','w = 2.6, n = 23').replace('const tLanding = type(', 'const tLanding = landingType = type(').replace('return { L, ux, uz, vx, vz, top };','bridgeProfiles.push({x0,z0,ux,uz,L,hw,low,top});return { L, ux, uz, vx, vz, top };');
const setup=at?`setHard(world.hard);return {world,POSES,SUN,landingType,bridgeProfiles,SPOKES,stairY,quayY,banks:RB,riverMouth:RIV_MOUTH,water(x,z){
 const zone=zoneOf(x,z),r=hypot(x,z);
 if(r<POOL[1]&&r>POOL[0])return [39.95,39.2];
 if(zone===1||zone===3||zone===5||zone===7)return [WATER,[0,FLOOR_Y.moat,0,FLOOR_Y.mid,0,FLOOR_Y.ch,0,FLOOR_Y.out][zone]];
 if(riverDist(x,z)<RIV_SHELF-2 && z<RIV_Z0 && world.ground(x,z)<riverLevel(z))return [riverLevel(z),world.ground(x,z)];
 },support(x,z){surfaceAt(x,z,1000);return COL[0]-(COL[2]&&COL[0]===CLEAR_W?CLEAR_W:CLEAR);},
 arch(x,z){surfaceAt(x,z,-30);return COL[1]<90000?COL[1]+1.2:null;},solidCells:new Map()};`:
 `return {world,POSES,SUN,court:COURT,solidCells,water(x,z){let r=hypot(x,z);if(r<COURT.shore&&r>=COURT.radius)return [COURT.water,1];},ports:PORTS,stairs:STAIR};`;
const {world,water,support,arch,court,solidCells,POSES,SUN,ports,stairs,landingType,bridgeProfiles,SPOKES,stairY,quayY,banks,riverMouth}=new Function('let landingType=-1;const bridgeProfiles=[];const LV=1,QL=(h,m,l)=>m,AUTO=false,LEAFK=1,SEAK=1;\n'+code+'\nconst world=buildWorld();landY=world.ground;'+setup)();

function groundMask(){
 const atlas=Buffer.alloc(1024*1024*4);
 for(let j=0;j<1024;j++)for(let i=0;i<1024;i++){
  const p=(j*2*2048+i*2)*4,k=(j*1024+i)*4;
  const x=i*2+.5-1024,z=j*2+.5-1024;
  // The city uses alpha for planting beds. Outside the city it stores crop tone.
  const city=at&&x*x+z*z<420*420;
  atlas[k]=world.MAP[p];atlas[k+1]=world.MAP[p+2];atlas[k+2]=world.MAP[p+3];
  atlas[k+3]=city?world.MAP[p+1]:world.LANDMAP[p+1];
 }
 return atlas;
}
if(maskOnly){
 fs.writeFileSync(path.join(out,'ground-mask.gz'),gzipSync(groundMask(),{level:6}));
 process.exit(0);
}

function saveFoliage(){
 const instances=new Uint32Array(world.inst),types=new Set();
 for(let i=0;i<(world.avatarStart??world.nI);i++){
  const t=instances[i*12+9],type=world.types[t];
  if(type.kind===1&&world.meshes[type.lods[0]].ib.length)types.add(t);
 }
 for(const [name,lod] of [['high',0],['middle',2]]){
  const entries=[],offsets={};let offset=0;
  for(const t of types){
   const lods=world.types[t].lods,mesh=world.meshes[lods[Math.min(lod,lods.length-1)]];
   const header=Buffer.alloc(8);
   header.writeUInt32LE(mesh.nv,0);header.writeUInt32LE(mesh.ib.length,4);
   const indices=Uint32Array.from(mesh.ib);
   const data=gzipSync(Buffer.concat([header,Buffer.from(mesh.vb),Buffer.from(indices.buffer)]),{level:6});
   offsets[t]=[offset,data.length];entries.push(data);offset+=data.length;
  }
  const index=Buffer.from(JSON.stringify(offsets)),size=Buffer.alloc(4);
  size.writeUInt32LE(index.length);
  fs.writeFileSync(path.join(out,'foliage-'+name+'.pack'),Buffer.concat([size,index,...entries]));
 }
}
saveFoliage();
if(foliageOnly)process.exit(0);
const yaw=at?-3*Math.PI/4:0,c=Math.cos(yaw),s=Math.sin(yaw),target=at?1000:1200;
const axis=at?[Math.SQRT1_2,Math.SQRT1_2]:[-1,0];
const rotate=(x,z)=>[x*c+z*s,-x*s+z*c],local=(x,z)=>[x*c-z*s,x*s+z*c];
const home=[],rects=collectTerritoryRects([]);
function shoreline(fn,limit,step){
 for(let i=0;i<1440;i++){
  const a=i*Math.PI/720,dx=Math.cos(a),dz=Math.sin(a);
  let hi=limit;while(hi>0&&fn(dx*hi,dz*hi)<0)hi-=step;
  if(hi<=0)continue;
  let lo=hi;hi+=step;
  for(let n=0;n<12;n++){const m=(lo+hi)/2;if(fn(m*dx,m*dz)>=0)lo=m;else hi=m;}
  this.push([dx*lo,dz*lo]);
 }
}
shoreline.call(home,(x,z)=>combinedHeightWithRects(x,z,rects)-SEA_LEVEL,480,4);
const coast=[];shoreline.call(coast,world.ground,at?4100:1800,8);
let distance=0,nearest=[];
for(const [lx,lz] of coast){
 const [x,z]=rotate(lx,lz);
 for(const [hx,hz] of home){
   const dx=hx-x,dz=hz-z,across=dx*axis[1]-dz*axis[0];if(Math.abs(across)>target)continue;
   const d=dx*axis[0]+dz*axis[1]+Math.sqrt(target**2-across**2);
   if(d>distance){distance=d;nearest=[[hx,hz],[x+d*axis[0],z+d*axis[1]]];}
 }
}
const center=axis.map(a=>Math.round(a*distance*1000)/1000);
const place={id,center,yaw,nearest,shore:coast.map(([x,z])=>Math.round(Math.hypot(x,z))),arrival:at?[22,1.36,481]:[472,1.75,-4.3],berth:at?[26,501]:[489,-4.3],views:POSES,sun:SUN};
const models=[],cells=new Map(),terrains=[],boxes=[],lookup=(x,z)=>Math.floor(x/128)+'_'+Math.floor(z/128);
function cell(k){if(!cells.has(k))cells.set(k,{models:{},boxes:[]});return cells.get(k);}
const archives=new Map();
function save(n,b){
 const gz=gzipSync(b,{level:6}),cell=/^[bgdl](-?\d+)_(-?\d+)$/.exec(n),model=/^[mf](\d+)$/.exec(n);
 const group=cell?'r'+Math.floor(+cell[1]/4)+'_'+Math.floor(+cell[2]/4):model?'models'+Math.floor(+model[1]/6):null;
 if(!group){fs.writeFileSync(path.join(out,n+'.gz'),gz);return;}
 if(!archives.has(group))archives.set(group,[]);
 archives.get(group).push([n,gz]);
}
const json=(n,v)=>save(n,Buffer.from(JSON.stringify(v)));
if(!at)save('court-occlusion',bakeCourtOcclusion(world));
const pack=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const f=new Float32Array(world.inst),u=new Uint32Array(world.inst);
const rr=n=>Math.round(n*1000)/1000;
for(let i=0;i<(world.avatarStart??world.nI);i++){
 const j=i*12,t=u[j+9],type=world.types[t],terrain=(type.flags&32)!==0&&t!==0;
 const kind=type.kind,lods=type.lods,first=world.meshes[lods[0]];
 if(!first.ib.length||kind===4&&first.rad>4000)continue;
 const x=f[j],y=f[j+1],z=f[j+2];
 const key=lookup(...rotate(x,z));
 if(!models[t]){
  const use=(lod,name)=>{
    const m=world.meshes[lod];let indices=m.ib;
    if(terrain){const v=new Float32Array(m.vb);indices=[];
      for(let k=0;k<m.ib.length;k+=3){const a=m.ib[k],b=m.ib[k+1],c=m.ib[k+2];
        if(Math.max(v[a*5+1],v[b*5+1],v[c*5+1])+y>-35)indices.push(a,b,c);}
    }
    save(name+t,Buffer.concat([pack(new Uint32Array([m.nv,indices.length])),Buffer.from(m.vb),pack(Uint32Array.from(indices))]));
    return indices.length;
  };
  const near=kind===1?Math.min(1,lods.length-1):0;
  const far=kind===1?Math.min(3,lods.length-1):lods.length-1;
  const count=use(lods[near],'m');
  if(!count){models[t]={skip:true};continue;}
  if(near!==far)use(lods[far],'f');
  models[t]={kind,r:rr(first.rad),far:near!==far,terrain};
 }
 if(models[t].skip)continue;
 const group=cell(key),rows=group.models[t]??=[];
 rows.push(...Array.from(f.subarray(j,j+8),rr),rr(f[j+11]),u[j+8]);
}
// Retain independently walkable lower and upper surfaces underneath the original arcades.
function box(x,z,hx,hz,lo,hi,angle=0){
 if(!(hx>0&&hz>0&&hi>lo))return;
 // Adjacent tread boxes share a rendered edge, but their independently rounded
 // centres and angles need a small overlap for point support in world space.
 const [a,b]=rotate(x,z);cell(lookup(a,b)).boxes.push([a,b,hx+.008,hz+.008,lo,hi,angle+yaw].map(rr));
}
for(const obj of new Set([...solidCells.values()].flat())){
 if(obj.present&&!obj.present())continue;
 for(const sh of obj.shapes){
  const {hx,hz}=sh,uCap=sh.cap&&sh.cap(-hx,0)!==sh.cap(hx,0);
  const nu=sh.stepsU??(sh.section?Math.ceil(2*hx/.55):uCap?Math.ceil(2*hx/.3):sh.roof?4:1);
  const nv=sh.stepsV??(sh.cap&&!uCap?Math.ceil(2*hz/.3):sh.disc?Math.max(12,Math.ceil(2*hz/.8)):sh.roof||sh.hex||sh.halfWidthAt?12:1);
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
   const a=hx*((i+.5)*2/nu-1),b=hz*((j+.5)*2/nv-1);let w=hx/nu,lo=sh.bottom,hi=sh.top;
   if(sh.disc)w=Math.min(w,Math.sqrt(Math.max(0,sh.disc**2-b*b)));
   if(sh.hex)w=Math.abs(b)>sh.hex*.8661?0:Math.min(w,sh.hex-Math.abs(b)/Math.sqrt(3));
   if(sh.halfWidthAt)w=Math.min(w,sh.halfWidthAt(b));
   if(sh.section){lo=sh.section(a+hx);hi=sh.deck(a+hx);}
   if(sh.roof){hi=sh.roof(a,b);lo=hi-sh.lip;}if(sh.cap)hi=sh.cap(a,b);
   const lx=(a+sh.x)*obj.scale,lz=(b+sh.z)*obj.scale;
   box(obj.x+lx*obj.c+lz*obj.s,obj.z-lx*obj.s+lz*obj.c,w*obj.scale+(nu>1?.001:0),(hz/nv)*obj.scale+(nv>1?.001:0),obj.y+lo*obj.scale,obj.y+hi*obj.scale,Math.atan2(obj.s,obj.c));
  }
 }
}
const landings=[];
if(at){
 for(const wall of world.hard.fieldWalls)box(...wall);
 // Chords follow the rendered marble. Each box extends inward from its face,
 // keeping the entire height of the wall solid without closing the stair cuts.
 function radialBand(inner,outer,lo,hi,cutWidth=0){
  const cut=Math.asin(cutWidth/outer),n=cutWidth?40:24;
  for(const spoke of SPOKES)for(let i=0;i<n;i++){
   const half=(Math.PI/3-2*cut)/(2*n),a=spoke+cut+(2*i+1)*half;
   const face=outer*Math.cos(half),back=inner*Math.cos(half),mid=(face+back)/2;
   box(mid*Math.cos(a),mid*Math.sin(a),(face-back)/2,outer*Math.sin(half)+.016,lo,hi,-a);
  }
 }
 for(const [radius,bottom,top] of [[85,3.2,20],[70.5,19.55,30],[58,29.55,40]]){
  radialBand(radius-2,radius,bottom,top-.25,6);
  radialBand(radius-2,radius-1,top-.26,top,6);
 }
 radialBand(19.4,21,39.2,42.04);
 radialBand(13.8,15.5,41.7,44.44);
 radialBand(43.5,44.2,39.2,40.36);
 radialBand(44.2,46,39.2,40);
 for(const a of SPOKES)for(let i=0;i<100;i++){
  const r=57+(i+.5)*.35;
  for(const side of [-1,1]){
   const d=side*6.285;
   box(r*Math.cos(a)-d*Math.sin(a),r*Math.sin(a)+d*Math.cos(a),.176,.315,2,stairY(r)+1.01,-a);
  }
 }
 // A height grid interpolates across a vertical drop. Build dry-side masonry
 // directly from each canal outline so swimming presses against its actual face.
 for(const [name,curve] of Object.entries(banks)){
  const dry=['moat','mid','cho','out'].includes(name)?1:-1;
  for(let i=0;i<720;i++){
   const a=i*Math.PI/360,b=(i+1)*Math.PI/360,mid=(a+b)/2;
   if(name==='out'&&Math.abs(Math.atan2(Math.sin(mid-riverMouth.t),Math.cos(mid-riverMouth.t)))*riverMouth.r<8.4)continue;
   const x=curve(a)*Math.cos(a),z=curve(a)*Math.sin(a);
   const dx=curve(b)*Math.cos(b)-x,dz=curve(b)*Math.sin(b)-z,len=Math.hypot(dx,dz);
   const back=(offset,depth,hi)=>box(x+dx/2+dry*dz/len*offset,z+dz/2-dry*dx/len*offset,len/2+.03,depth,2.5,hi,-Math.atan2(dz,dx));
   back(.33,.33,10.30);back(2.3,1.65,10);
  }
 }
 for(const region of cells.values()){
  const rows=region.models[landingType]??[];
  for(let i=0;i<rows.length;i+=10){
   const [x,y,z]=rows.slice(i,i+3),angle=2*Math.atan2(rows[i+5],rows[i+7]),sn=Math.sin(angle),cs=Math.cos(angle);
   landings.push([x,y,z,angle]);
   box(x-.3*sn,z-.3*cs,3,.6,y-.3,y+.04,angle);
   for(let j=0;j<23;j++){const step=.45+j*.3;box(x+sn*step,z+cs*step,2.6,.151,y-7.4,y-j*.18,angle);}
  }
 }
 for(const b of bridgeProfiles){
  const yaw=-Math.atan2(b.uz,b.ux);
  // The heightfield interpolates across the canal edge. Carry the dry approach to the first pier.
  for(const [end,sign] of [[0,-1],[b.L,1]])for(let k=0;k<8;k++){
   const d=(k+.5)*.5,u=end+sign*d,y=b.top(end)-Math.min(.31,.045*d);
   box(b.x0+b.ux*u,b.z0+b.uz*u,.251,b.hw-.3,y-.35,y,yaw);
  }
  for(let j=1;j<b.low.length;j++){
   const [a,h]=b.low[j-1],[e,H]=b.low[j];if(e-a<.001)continue;
   const n=Math.ceil((e-a)/.48);
   for(let k=0;k<n;k++){
    const t=(k+.5)/n,u=a+(e-a)*t,x=b.x0+b.ux*u,z=b.z0+b.uz*u,top=b.top(u);
    box(x,z,(e-a)/n/2,b.hw,h+(H-h)*t,top,yaw);
    for(const side of [-1,1])box(x-side*b.uz*(b.hw-.19),z+side*b.ux*(b.hw-.19),(e-a)/n/2,.13,top,top+1.16,yaw);
   }
  }
 }
 // Low harbour steps form a circular flight. Subdivide the arc in the same radial frame as its mesh.
 for(let r=444;r<487;r+=.3)for(let j=0;j<140;j++){
  const width=86*Math.PI/180/140,a=Math.PI/2+(j-69.5)*width,m=r+.15;
  box(m*Math.cos(a),m*Math.sin(a),.152,m*Math.tan(width/2)+.012,-7,quayY(m),-a);
 }
 // Sample authored solids in local coordinates. Merge adjacent identical profiles into spans.
 for(let z=-920;z<920;z++){
  let from=-920,old=null;
  for(let x=-920;x<=920;x++){
   const px=x+.5,pz=z+.5,r=Math.hypot(px,pz);let profile=null;
   if(x<920&&r<925){
    const wet=water(px,pz),g=wet?.[1]??world.ground(px,pz);
    const hi=support(px,pz),deck=arch(px,pz);
    const inStair=r>57&&r<93&&SPOKES.some(a=>Math.abs(px*Math.sin(a)-pz*Math.cos(a))<6.2&&px*Math.cos(a)+pz*Math.sin(a)>0);
    const inQuay=r>=444&&r<=487&&Math.abs(Math.atan2(px,pz))<43*Math.PI/180;
    const preciseBand=[15.5,21,58,70.5,85].some(R=>r>=R-1.2&&r<R)||r>=43.5&&r<45.1;
    if(!(preciseBand||inStair||inQuay&&hi<=quayY(r)+.35||deck!==null&&r<430)&&hi>g+.12 && !(wet&&Math.abs(hi-(wet[0]-.35))<.02) && !(g<0&&hi<=.01)){
     const lo=deck!==null?deck-1.15:Math.min(hi-.12,g-.2);
     profile=[rr(lo),rr(hi)];
    }
   }
   if(old?.[0]===profile?.[0]&&old?.[1]===profile?.[1])continue;
   if(old)box((from+x)/2,z+.5,(x-from)/2,.5,...old);
   from=x;old=profile;
  }
 }
}
// Render ground and collision use the original site coordinates. Only dry, unpaved terrain is planted.
// Add small groves only on clear ground; keep the historic port approaches and crop parcels open.
const species=world.types.map((v,i)=>v.kind===1&&v.lods.length===4&&models[i]&&!models[i].skip?i:-1).filter(i=>i>=0);
const shrubs=world.types.map((v,i)=>v.kind===1&&v.lods.length===3&&models[i]?.r>1&&models[i].r<3?i:-1).filter(i=>i>=0);
let seed=at?11467:72209;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
function clearSite(x,z){
 const y=world.ground(x,z),r=Math.hypot(x,z);
 if(y<1.8||water(x,z)||r<(at?265:157)||Math.hypot(world.ground(x+1,z)-y,world.ground(x,z+1)-y)>.48)return false;
 if(Math.abs(x)<18&&at||!at&&Math.min(Math.abs(x),Math.abs(z))<15)return false;
 const k=(Math.floor(z+1024)*2048+Math.floor(x+1024))*4;
 if(Math.abs(x)<1024&&Math.abs(z)<1024&&(world.MAP[k]>45||world.MAP[k+2]>70||world.MAP[k+3]>45))return false;
 if(at&&r<930&&support(x,z)>y+.12)return false;
 const nearby=solidCells.get(Math.floor(x/24)*8192+Math.floor(z/24))??[];
 if(nearby.some(o=>{const u=((x-o.x)*o.c-(z-o.z)*o.s)/o.scale,v=((x-o.x)*o.s+(z-o.z)*o.c)/o.scale;
 return o.shapes.some(b=>Math.abs(u-b.x)<b.hx+2&&Math.abs(v-b.z)<b.hz+2);}))return false;
 const key=lookup(...rotate(x,z));for(const [t,rows] of Object.entries(cells.get(key)?.models??{})){
  if(models[t].kind!==1)continue;
  for(let j=0;j<rows.length;j+=10)if(Math.hypot(x-rows[j],z-rows[j+2])<4.5)return false;
 }return true;
}
for(let i=0;i<1600;i++){
 const x=(random()-.5)*1700,z=(random()-.5)*1700;if(!clearSite(x,z))continue;
 const types=i%4&&shrubs.length?shrubs:species;if(!types.length)continue;
 const t=types[Math.floor(random()*types.length)],a=random()*Math.PI,k=.56+random()*.27;
 const g=cell(lookup(...rotate(x,z)));(g.models[t]??=[]).push(rr(x),rr(world.ground(x,z)),rr(z),rr(k),0,rr(Math.sin(a)),0,rr(Math.cos(a)),1,0x03749867);
}
const districts=[],casters={},horizon={};
for(const group of cells.values())for(const [t,rows] of Object.entries(group.models)){
 const m=models[t];if(m.kind>1)continue;
 const list=[];
 for(let i=0;i<rows.length;i+=10)if(m.terrain||m.r*rows[i+3]>4)list.push(...rows.slice(i,i+9));
 if(list.length)(casters[t]??={kind:m.kind,cells:[]}).cells.push(list);
}
for(const c of Object.values(casters))c.cells=[c.cells.flat()];
json('shadow-casters',casters);
for(const [k,group] of cells){
 const [ix,iz]=k.split('_').map(Number);
 const entries=Object.entries(group.models);
 const landmarks={};let radius=91;
 for(const [t,rows] of entries){
   for(let j=0;j<rows.length;j+=10){
    const [x,z]=rotate(rows[j],rows[j+2]);const reach=models[t].r*rows[j+3];
    radius=Math.max(radius,Math.hypot(x-ix*128-64,z-iz*128-64)+reach);
    if(models[t].kind===4||models[t].kind===5||models[t].terrain||reach>7||models[t].kind===1&&reach>3)(landmarks[t]??=[]).push(...rows.slice(j,j+10));
   }
 }
 let boxReach=0;for(const [x,z,hx,hz] of group.boxes)boxReach=Math.max(boxReach,Math.hypot(x-ix*128-64,z-iz*128-64)+Math.hypot(hx,hz));
 if(group.boxes.length)json('b'+k,group.boxes);
 if(entries.length)json('d'+k,group.models);
 for(const [t,rows] of Object.entries(landmarks)){
   const batches=horizon[t]??={};batches[k]=rows;
 }
 districts.push([ix,iz,Math.ceil(radius),Object.keys(landmarks).length,Math.ceil(boxReach),entries.length]);
}
const shore=(x,z)=>{const a=(Math.atan2(z,x)/(2*Math.PI)+1)%1*place.shore.length,i=Math.floor(a);return place.shore[i]*(1-a+i)+place.shore[(i+1)%place.shore.length]*(a-i);};
const bound=at?34:15;
const goal=at?[28,434]:[375,14];let best=Infinity,garden;
for(let iz=-bound;iz<=bound;iz++)for(let ix=-bound;ix<=bound;ix++){
 const [cx,cz]=local(ix*128+64,iz*128+64),r=Math.hypot(cx,cz);
 if(r>Math.max(...[-.2,-.1,0,.1,.2].map(a=>shore(cx*Math.cos(a)-cz*Math.sin(a),cx*Math.sin(a)+cz*Math.cos(a))))+240)continue;
 const n=r<830?65:17,count=n*n,h=new Float32Array(count),w=new Int16Array(count),cover=Buffer.alloc(count);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const [x,z]=local(ix*128+i*128/(n-1),iz*128+j*128/(n-1)),k=j*n+i,wet=water(x,z);
  const g=world.ground(x,z);h[k]=wet?.[1]??g;if(wet)w[k]=Math.round(wet[0]*100);
  // Continue the basin bed underneath the coping. Interpolating towards the
  // island's buried ground outside the pool used to leave a hole at the rim.
  if(at&&Math.hypot(x,z)>17&&Math.hypot(x,z)<47)h[k]=39.2;
  // The court is a solid masonry plinth. A continuous top also spans quantized box seams.
  if(court&&Math.hypot(x,z)<court.radius-3)h[k]=court.floor;
  // The capsule uses continuous support on the podium's steep, solid flights.
  if(at&&Math.hypot(x,z)<99)for(const a of SPOKES){
   const along=x*Math.cos(a)+z*Math.sin(a),across=Math.abs(x*Math.sin(a)-z*Math.cos(a));
   if(along>=54&&along<=96&&across<6.15){h[k]=Math.max(h[k],stairY(along));w[k]=0;break;}
  }
  const mx=Math.floor(x+1024),mz=Math.floor(z+1024),p=(mz*2048+mx)*4,mapped=mx>=0&&mz>=0&&mx<2048&&mz<2048;
  if(wet||g<1||(!at&&Math.hypot(x,z)<154)||at&&(Math.hypot(x,z)<126||Math.hypot(x,z)<460&&[[3,0],[-3,0],[0,3],[0,-3]].some(([a,b])=>water(x+a,z+b)))||mapped&&(world.MAP[p]>70||world.MAP[p+2]>100||world.MAP[p+3]>80))continue;
  if(at&&Math.hypot(x,z)<930&&support(x,z)>g+.18)continue;
  if(!at&&solidCells.get(Math.floor(x/24)*8192+Math.floor(z/24))?.some(o=>{
   const a=((x-o.x)*o.c-(z-o.z)*o.s)/o.scale,b=((x-o.x)*o.s+(z-o.z)*o.c)/o.scale;
   return o.shapes.some(sh=>Math.abs(a-sh.x)<sh.hx+.45&&Math.abs(b-sh.z)<sh.hz+.45&&o.y+sh.bottom*o.scale<g+1);
  }))continue;
  cover[k]=255*Math.min(1,Math.max(0,(.84-Math.hypot(world.ground(x+1,z)-g,world.ground(x,z+1)-g))*2));
  const d=Math.hypot(x-goal[0],z-goal[1]);
  if(cover[k]>235&&d<best){best=d;garden=[x,g,z];}
 }
 save('g'+ix+'_'+iz,Buffer.concat([pack(h),pack(w),cover]));terrains.push([ix,iz,n]);
}
json('horizon',horizon);
place.garden=garden;
fs.writeFileSync(path.join(folder,'placement.json'),JSON.stringify(place)+'\n');
save('ground-mask',groundMask());
for(const [key,entries] of archives){
 let cursor=0;const offsets={};for(const [name,buf] of entries){offsets[name]=[cursor,buf.length];cursor+=buf.length;}
 const header=Buffer.from(JSON.stringify(offsets)),len=Buffer.alloc(4);len.writeUInt32LE(header.length);
 fs.writeFileSync(path.join(out,key+'.pack'),Buffer.concat([len,header,...entries.map(e=>e[1])]));
 // Remove loose cells left by the first exporter only after replacing them in the archive.
 for(const [n] of entries){const loose=path.join(out,n+'.gz');if(fs.existsSync(loose))fs.unlinkSync(loose);}
}
json('manifest',{models,districts,terrains,stairs,ports,landings});
console.log(id,{center,models:models.filter(m=>m&&!m.skip).length,districts:districts.length,ground:terrains.length,nearest});

