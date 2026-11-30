import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {HorizonBuilder} from './horizon.mjs';
import {collectTerritoryRects,combinedHeightWithRects} from '../../../world/island-coast.ts';
import {SEA_LEVEL} from '../../layout.ts';

const dir=fileURLToPath(new URL('.',import.meta.url));
const out=path.join(dir,'../../../../public/ocean/cangque');
const crownsOnly=process.argv.includes('--crown-high-only');
if(!crownsOnly){mkdirSync(out,{recursive:true});writeFileSync(path.join(out,'LICENSE'),readFileSync(path.join(dir,'LICENSE')));}
const files='math materials layout court-map meshes plants clearance architecture housing tide-terrace south-harbor palace city walker ferry world'.split(' ');
const code=files.map(n=>readFileSync(path.join(dir,'source',n+'.js'),'utf8')).join('\n');
const signs=JSON.parse(readFileSync(path.join(dir,'source/signs.json'),'utf8'));
const signPixels=text=>{const alpha=Buffer.from(signs[text],'base64'),rgba=new Uint8Array(alpha.length*4);alpha.forEach((a,i)=>rgba[i*4+3]=a);return rgba;};
const build=new Function('signPixels','const LV=1,QL=(h,m,l)=>m,AUTO=false,LEAFK=1,SEAK=2;\n'+code+
 '\nreturn {MB,M,world:buildWorld(),solidCells,cityWet,coastT,riverDist,riverLevel,waterfallType,mountainFalls,urban:{x:CITY_X,z:CITY_Z,land:LAND,bed:CITY_BED,water:WATER,bands:urbanWaterBands}};');
const {MB,M,world,solidCells,cityWet,coastT,riverDist,riverLevel,waterfallType,mountainFalls,urban}=build(signPixels);
const regions=new Map();
const save=(name,bytes)=>{
  const gz=gzipSync(bytes,{level:8}),cell=/^[gdl](-?\d+)_(-?\d+)$/.exec(name);
  if(!cell){writeFileSync(path.join(out,name+'.gz'),gz);return;}
  const region=Math.floor(Number(cell[1])/5)+'_'+Math.floor(Number(cell[2])/5);
  if(!regions.has(region))regions.set(region,[]);
  regions.get(region).push([name,gz]);
};
const json=(name,data)=>save(name,Buffer.from(JSON.stringify(data)));
const packed=(view)=>Buffer.from(view.buffer,view.byteOffset,view.byteLength);
const crowns=new Set();
const instanceTypes=new Uint32Array(world.inst);
for(let i=0;i<world.avatarStart;i++){
  const t=instanceTypes[i*12+9],type=world.types[t];
  if(type.kind!==1||type.lods.length<=2||crowns.has(t))continue;
  const crown=world.meshes[type.lods[0]];
  if(!crown.ib.length)continue;
  save('crown-high'+t,Buffer.concat([packed(new Uint32Array([crown.nv,crown.ib.length])),Buffer.from(crown.vb),packed(Uint32Array.from(crown.ib))]));
  crowns.add(t);
}
if(crownsOnly)process.exit(0);
// Project the authored waterfall paths into the same map as the mountain colour and normals.
// The far and near terrain then shade their own visible surface without a separate ribbon.
const fallsSize=2048,falls=Buffer.alloc(fallsSize**2),metres=6144/fallsSize;
for(const path of mountainFalls)for(const [x,z,width] of path){
  const u=(x+3072)/metres-.5,v=(z+4224)/metres-.5,r=width/metres;
  for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(fallsSize-1,Math.ceil(v+r));j++)
    for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(fallsSize-1,Math.ceil(u+r));i++){
      const strength=Math.max(0,1-Math.hypot(i-u,j-v)/r),k=j*fallsSize+i;
      falls[k]=Math.max(falls[k],Math.round(255*Math.sqrt(strength)));
    }
}
save('mountain-falls',falls);
const f=new Float32Array(world.inst),u=new Uint32Array(world.inst);
const tiles=new Map(), models=[];
const tile=(x,z)=>{
  const key=Math.floor(x/128)+','+Math.floor(z/128);
  if(!tiles.has(key))tiles.set(key,{batches:{},boxes:[]});
  return tiles.get(key);
};
for(let i=0;i<world.avatarStart;i++){
  const off=i*12,t=u[off+9],type=world.types[t],mesh=world.meshes[type.lods[type.kind===1?Math.min(2,type.lods.length-1):0]];
  const [x,y,z,scale,qx,qy,qz,qw]=f.subarray(off,off+8);
  if(t===waterfallType || type.flags&32 && t!==0 || type.kind===4 && mesh.rad>3000)continue;
  if(!mesh.ib.length)continue;
  if(!models[t]){
    const header=new Uint32Array([mesh.nv,mesh.ib.length]);
    save('m'+t,Buffer.concat([packed(header),Buffer.from(mesh.vb),packed(Uint32Array.from(mesh.ib))]));
    models[t]={r:mesh.rad,kind:type.kind};
    if(type.kind===1 && type.lods.length>2){
      const crown=world.meshes[type.lods[1]];
      models[t].crown=true;
      save('crown'+t,Buffer.concat([packed(new Uint32Array([crown.nv,crown.ib.length])),Buffer.from(crown.vb),packed(Uint32Array.from(crown.ib))]));
    }
    if(type.kind===1){
      const silhouette=world.meshes[type.lods[Math.min(3,type.lods.length-1)]];
      save('lod'+t,Buffer.concat([packed(new Uint32Array([silhouette.nv,silhouette.ib.length])),
        Buffer.from(silhouette.vb),packed(Uint32Array.from(silhouette.ib))]));
    }
    if(type.kind===0 && type.lods.length===2 && mesh.rad>9){
      const lod=world.meshes[type.lods[1]];
      models[t].far=true;
      save('lod'+t,Buffer.concat([packed(new Uint32Array([lod.nv,lod.ib.length])),Buffer.from(lod.vb),packed(Uint32Array.from(lod.ib))]));
    }
  }
  const group=tile(x,z);
  (group.batches[t]??=[]).push(x,y,z,scale,qx,qy,qz,qw,f[off+11],u[off+8]);
}
// Preserve architectural clearances, including the stepped cap and the void beneath arches.
const rounded=n=>Math.round(n*1000)/1000;
for(const obj of new Set([...solidCells.values()].flat())){
  const {x,y,z,c,s,scale}=obj;
  for(const shape of obj.shapes){
    const {hx,hz}=shape;
    const varyingU=shape.cap && shape.cap(-hx,0)!==shape.cap(hx,0);
    const nu=shape.stepsU??(shape.section?Math.ceil(2*hx/0.65):varyingU?Math.ceil(2*hx/.30):shape.roof?4:1);
    const nv=shape.stepsV??(shape.cap && !varyingU?Math.ceil(2*hz/.30):shape.roof||shape.disc||shape.hex?8:1);
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      const a=hx*((i+.5)*2/nu-1),b=hz*((j+.5)*2/nv-1), along=a+hx;
      let half=hx/nu;
      if(shape.disc)half=Math.sqrt(Math.max(0,shape.disc**2-b*b));
      if(shape.hex)half=Math.min(half,shape.hex-Math.abs(b)/Math.sqrt(3));
      if(shape.halfWidthAt)half=Math.min(half,shape.halfWidthAt(b));
      let lo=shape.bottom,hi=shape.top;
      if(shape.section){lo=shape.section(along);hi=shape.deck(along);}
      if(shape.roof){hi=shape.roof(a,b);lo=hi-shape.lip;}
      if(shape.cap)hi=shape.cap(a,b);
      if(!(hi>lo&&half>0))continue;
      const lx=(a+shape.x)*scale,lz=(b+shape.z)*scale;
      const cx=x+lx*c+lz*s,cz=z-lx*s+lz*c;
      tile(cx,cz).boxes.push([cx,cz,half*scale,hz/nv*scale,y+lo*scale,y+hi*scale,Math.atan2(s,c)].map(rounded));
    }
  }
}
const horizon=new HorizonBuilder(),lowHorizon=new HorizonBuilder(false), coast=[],landTiles=[],citySize=768,cityMask=Buffer.alloc(citySize**2);
function cover(x,z,h){
  if(h<.8)return 0;
  const urban=Math.abs(x)<=374&&Math.abs(z)<=370;
  const ix=Math.floor(x+1024),iz=Math.floor(z+1024),o=(iz*2048+ix)*4;
  const mapped=ix>=0&&iz>=0&&ix<2048&&iz<2048;
  if(urban && cityWet(x,z) || mapped && (world.MAP[o]>90 || world.MAP[o+2]>130 || !urban &&world.MAP[o+3]>80))return 0;
  if(!urban&&riverDist(x,z)<8)return 0;
  const nearby=solidCells.get(Math.floor(x/24)*8192+Math.floor(z/24));
  if(nearby?.some(obj=>{
    const dx=x-obj.x,dz=z-obj.z,u=(dx*obj.c-dz*obj.s)/obj.scale,v=(dx*obj.s+dz*obj.c)/obj.scale;
    return obj.shapes.some(b=>b.grass!==false && obj.y+(b.bottom??1000)*obj.scale<h+.8 && Math.abs(u-b.x)<b.hx+.5 && Math.abs(v-b.z)<b.hz+.5);
  }))return 0;
  const slope=Math.hypot(world.ground(x+1,z)-h,world.ground(x,z+1)-h);
  return Math.max(0,Math.min(1,(.9-slope)*2,(h-.8)/1.6));
}
for(let j=0;j<citySize;j++)for(let i=0;i<citySize;i++){
 const x=i-384+.5,z=j-384+.5;
 cityMask[j*citySize+i]=255*cover(x,z,world.ground(x,z));
}
save('court-mask',cityMask);
for(let iz=-35;iz<=14;iz++)for(let ix=-15;ix<=15;ix++){
 const x=ix*128,z=iz*128,cx=x+64,cz=z+64;
 const r=Math.hypot(cx,cz),ang=Math.atan2(cz,cx);
 if(r>Math.max(...[-.18,-.09,0,.09,.18].map(d=>coastT(ang+d)))+220)continue;
 const gridStep=(a,b)=>Math.abs(a*128+64)<600&&Math.abs(b*128+64)<700?2:8;
 const step=gridStep(ix,iz),n=128/step+1;
 const h=new Float32Array(n*n),mask=Buffer.alloc(n*n),water=new Int16Array(n*n),soil=Buffer.alloc(n*n*3);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const px=x+i*step,pz=z+j*step,k=j*n+i;
   const urban=Math.abs(px)<374&&Math.abs(pz)<370;
   h[k]=urban&&cityWet(px,pz)?3:world.ground(px,pz);
   // Along a fine/coarse edge use the coarse segment for both the rendered ground and support.
   if(step===2 && (i===0&&gridStep(ix-1,iz)===8 || i===n-1&&gridStep(ix+1,iz)===8)){
     const q=pz-Math.floor(pz/8)*8;h[k]=(world.ground(px,pz-q)*(8-q)+world.ground(px,pz-q+8)*q)/8;
   }
   if(step===2 && (j===0&&gridStep(ix,iz-1)===8 || j===n-1&&gridStep(ix,iz+1)===8)){
     const q=px-Math.floor(px/8)*8;h[k]=(world.ground(px-q,pz)*(8-q)+world.ground(px-q+8,pz)*q)/8;
   }
   mask[k]=255*cover(px,pz,h[k]);
   const stream=!urban && pz< -370 && riverDist(px,pz)<6 ? riverLevel(pz):0;
   water[k]=stream>h[k]?Math.round(stream*10):0;
   const mx=Math.floor(px+1024),mz=Math.floor(pz+1024),mo=(mx+mz*2048)*4;
   const farm=!urban && mx>=0&&mz>=0&&mx<2048&&mz<2048 && world.MAP[mo+3]>80;
   const tint=farm?world.LANDMAP.subarray(mo,mo+3):h[k]<1?[163,155,128]:[142,145,117];
   soil.set(tint,3*k);
   if(pz>0&&h[k]>=0){
     if(i&&h[k-1]<0)coast.push([px-step*h[k]/(h[k]-h[k-1]),pz]);
     if(j&&h[k-n]<0)coast.push([px,pz-step*h[k]/(h[k]-h[k-n])]);
   }else if(pz>0&&h[k]<0){
     if(i&&h[k-1]>=0)coast.push([px-step*h[k]/(h[k]-h[k-1]),pz]);
     if(j&&h[k-n]>=0)coast.push([px,pz-step*h[k]/(h[k]-h[k-n])]);
   }
 }
 const name='g'+ix+'_'+iz;
 save(name,Buffer.concat([packed(h),packed(water),mask,soil]));
 landTiles.push([ix,iz,n]);
 horizon.add(ix,iz,n,h);lowHorizon.add(ix,iz,n,h);
}
const details=[],forestBatches={};
for(const [id,group] of tiles){
 const [ix,iz]=id.split(',').map(Number);
 // Large architectural assemblies and the original urban ground use a local origin at the palace.
 const radius=Math.max(91,...Object.entries(group.batches).map(([t,rows])=>{
   let reach=0;for(let k=0;k<rows.length;k+=10)reach=Math.max(reach,Math.hypot(rows[k]-ix*128-64,rows[k+2]-iz*128-64)+models[t].r*rows[k+3]);
   return reach;
 }));
 const distant=Object.fromEntries(Object.entries(group.batches).filter(([t])=>models[t].far));
 // Preserve source species, transforms and clustered leaf silhouettes, including mountain woods.
 for(const [t,rows] of Object.entries(group.batches)){
   if(models[t].kind!==1 || world.types[t].lods.length!==4)continue;
   const forest=[];
   for(let k=0;k<rows.length;k+=10)if(rows[k+1]>29&&Math.hypot(rows[k],rows[k+2])>700)
     forest.push(...rows.slice(k,k+10),k/10);
   if(forest.length)(forestBatches[t]??=[]).push(...forest);
 }
 if(Object.keys(distant).length)json('l'+ix+'_'+iz,{batches:distant,boxes:[]});
 json('d'+ix+'_'+iz,group);details.push([ix,iz,Math.ceil(radius),Object.keys(distant).length]);
}
json('forest',forestBatches);
// Full static shadow casters stay resident independently of streamed visual LODs.
const shadowCasters={};
for(const [id,group] of tiles){
 const [ix,iz]=id.split(',').map(Number),cell=Math.floor(ix/4)+','+Math.floor(iz/4);
 for(const [t,rows] of Object.entries(group.batches)){
   const kind=models[t].kind;
   if(kind!==0&&kind!==1)continue;
   const entry=shadowCasters[t]??={kind,groups:{}};
   const list=entry.groups[cell]??=[];
   for(let k=0;k<rows.length;k+=10)list.push(...rows.slice(k,k+9));
 }
}
json('shadow-casters',Object.fromEntries(Object.entries(shadowCasters).map(([t,{kind,groups}])=>[t,{kind,cells:Object.values(groups)}])));
// Solve the closest-point constraint against the south-facing coast of the unexpanded home.
const rects=collectTerritoryRects([]), home=[];
for(let x=-300;x<=350;x+=1){
 let z=-200;
 for(;z<200&&combinedHeightWithRects(x,z,rects)<SEA_LEVEL;z+=2){}
 if(z>=200)continue;
 let lo=z-2,hi=z;for(let i=0;i<14;i++){const mid=(lo+hi)/2;if(combinedHeightWithRects(x,mid,rects)<SEA_LEVEL)lo=mid;else hi=mid;}
 home.push([x,hi]);
}
let offset=0,nearest;
for(const [hx,hz] of home)for(const [x,z] of coast){
 const dx=x-hx;if(Math.abs(dx)>1000)continue;
 const candidate=hz-z-Math.sqrt(1e6-dx*dx);
 if(candidate<offset){offset=candidate;nearest={home:[hx,hz],island:[x,z+candidate]};}
}
for(const [region,entries] of regions){
  let cursor=0;const index={};
  for(const [name,gz] of entries){index[name]=[cursor,gz.length];cursor+=gz.length;}
  const header=Buffer.from(JSON.stringify(index)),length=Buffer.alloc(4);length.writeUInt32LE(header.length);
  writeFileSync(path.join(out,'r'+region+'.pack'),Buffer.concat([length,header,...entries.map(e=>e[1])]));
}
const manifest={models,landTiles,details,urban,doors:world.district.doors,farRanges:horizon.ranges,lowRanges:lowHorizon.ranges};
json('manifest',manifest);save('horizon',horizon.binary());save('horizon-low',lowHorizon.binary());
writeFileSync(path.join(dir,'placement.json'),JSON.stringify({z:rounded(offset),nearest,shore:Array.from({length:256},(_,i)=>Math.ceil(coastT(i/256*2*Math.PI)))},null,0)+'\n');
console.log({instances:world.avatarStart,models:models.filter(Boolean).length,terrain:landTiles.length,details:details.length,offset,nearest});

