import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createWorld,type GroundSurface} from '../src/slime/world';
import type {Vec,Box} from '../src/slime/types';
import {centres,islandSlots,galleryRoute,type OuterId} from '../src/home/people/locations';
import {BakedGround,horizontal,length3,routeLength,walkRoute,collisionRoute} from '../src/home/people/map-routing';
import {maps,toWorld} from '../src/home/islands/outer/maps';
import {SEA_LEVEL} from '../src/home/layout';

function loadWorld(region:OuterId){
  const [cx,cz]=centres[region],folder='public/ocean/'+region+'/';
  const manifest=JSON.parse(gunzipSync(readFileSync(folder+'manifest.gz')).toString());
  const boxes:Box[]=[],surfaces:GroundSurface[]=[];
  for(const name of readdirSync(folder).filter(n=>/^r-?\d+_-?\d+\.pack$/.test(n))){
    const bytes=readFileSync(folder+name),length=bytes.readUInt32LE(),base=4+length,dir=JSON.parse(bytes.toString('utf8',4,base));
    for(const [key,range] of Object.entries(dir) as [string,[number,number]][]){
      const cells=/^([bgd])(-?\d+)_(-?\d+)$/.exec(key);if(!cells)continue;
      const [,type,ax,az]=cells,ix=+ax,iz=+az;
      if(Math.max(Math.abs(ix),Math.abs(iz))>5||type!=='g'&&type!==(region==='cangque'?'d':'b'))continue;
      const raw=gunzipSync(bytes.subarray(base+range[0],base+range[0]+range[1]));
      if(type==='g'){
        const n=Math.round(Math.sqrt(raw.byteLength/(region==='cangque'?10:7)));
        const values=Array.from({length:n*n},(_,i)=>raw.readFloatLE(i*4)+SEA_LEVEL);
        surfaces.push({min:[cx+ix*128,cz+iz*128],max:[cx+(ix+1)*128,cz+(iz+1)*128],height:0,grid:{width:n,height:n,values}});
      }else{
        const data=JSON.parse(raw.toString());
        for(const [x,z,hx,hz,lo,hi,yaw] of (type==='b'?data:data.boxes))boxes.push({name:key,min:[cx+x-hx,lo+SEA_LEVEL,cz+z-hz],max:[cx+x+hx,hi+SEA_LEVEL,cz+z+hz],yaw});
      }
    }
  }
  if(region==='cangque'){
    const {x,z,land,bed,bands}=manifest.urban;surfaces.push({min:[-x,cz-z],max:[x,cz+z],height:land+SEA_LEVEL});
    for(const [a,b,l0,l1,r0,r1]of bands)surfaces.push({min:[Math.min(l0,l1),cz+a],max:[Math.max(r0,r1),cz+b],edges:[l0,l1,r0,r1],height:bed+SEA_LEVEL});
  }
  return createWorld({boxes,surfaces,indexBoxes:true});
}
const results=[];
for(const region of Object.keys(islandSlots) as OuterId[]){
  const world=loadWorld(region),raw=gunzipSync(readFileSync('src/home/people/map-'+region+'.bin.gz')),grid=new BakedGround(region,new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2));
  const m=maps.find(m=>m.id===region),origin:Vec=m?toWorld(m,m.arrival[0],m.arrival[1],m.arrival[2]):[-1,9.74,centres.cangque[1]+476];
  if(region==='atlantis'&&process.argv.includes('--bake-quay')){
    const pts:Vec[]=[];
    let here=origin;
    for(const [x,z,h] of [[22,451,10],[8,450,10],[0,445,10],[0,432,10],[0,424,10]]){
      const dest=toWorld(m!,x,h,z);
      const count=Math.ceil(horizontal(here,dest)/.125),direct=[here];let prior=here,valid=true;
      for(let i=1;i<=count;i++){
        const u=here[0]+(dest[0]-here[0])*i/count,v=here[2]+(dest[2]-here[2])*i/count;
        const actual=world.moveCapsule(prior,[u-prior[0],0,v-prior[2]]).position;
        const floor=world.support(u,v,prior[1]+.325,true);
        if(floor===null||Math.hypot(actual[0]-u,actual[2]-v)>.014||Math.abs(floor-prior[1])>.35){valid=false;break;}
        prior=[u,floor,v];if(i%10===0||i===count)direct.push(prior);
      }
      if(valid){pts.push(...direct.slice(pts.length?1:0));here=prior;continue;}
      const job=collisionRoute(here,dest,world);let res;
      do{res=job.next();}while(!res.done);
      if(!res.value.length)throw Error('No physical route to '+[x,z]+' from '+here);
      pts.push(...res.value.slice(pts.length?1:0));here=res.value.at(-1)!;
    }
    const local=pts.map(([x,y,z])=>{const dx=x-m!.center[0],dz=z-m!.center[1],c=Math.cos(m!.yaw),s=Math.sin(m!.yaw);
      return [Number((dx*c-dz*s).toFixed(4)),Number((dx*s+dz*c).toFixed(4))];});
    writeFileSync('src/home/people/map-quay.json',JSON.stringify(local)+'\n');
    console.log('Baked quay trail',pts.length);
  }
  const targets=[...islandSlots[region]];if(region==='four-harbors')targets.push(galleryRoute.at(-1)!);
  for(const [slot,spot] of targets.entries())for(const direction of ['out','back']){
    const start=direction==='out'?origin:spot,target=direction==='out'?spot:origin;
    const job=walkRoute(start,target,1.75,world,grid);let result;
    do{result=job.next();}while(!result.done);
    const path=result.value;
    let cause='',position=start.slice() as Vec,blocked=false,last=null as Vec|null,index=0,maxGap=0;
    const floor=world.support(target[0],target[2],target[1]+.3,true);
    for(const waypoint of path.slice(1)){
      index++;last=waypoint;
      for(let i=0;i<2000;i++){
        const d=horizontal(position,waypoint);if(d<.06)break;
        const a=.125/Math.max(.125,d),prior=position;
        position=world.moveCapsule(position,[(waypoint[0]-position[0])*a,0,(waypoint[2]-position[2])*a]).position;
        const h=world.support(position[0],position[2],prior[1]+.325,true);
        if(h===null||h<prior[1]-.85||horizontal(prior,position)<.002||i===1999){cause=JSON.stringify({h,prior,moved:horizontal(prior,position),i});blocked=true;break;}
        position[1]=h;
      }
      if(blocked)break;
      maxGap=Math.max(maxGap,Math.abs(waypoint[1]-position[1]));
    }
    const row={region,slot,direction,path:path.length,metres:Math.round(routeLength(path)),floor,target,position,blocked:blocked||!path.length||length3(position,target)>2.4,index,last,maxGap,cause};
    results.push(row);console.log(region,slot,direction,row.blocked?'BLOCKED':'walked',row.blocked?JSON.stringify([position,last,cause]):row.metres);
  }
}
writeFileSync('qa/evidence/history-map-walks.json',JSON.stringify(results,null,2)+'\n');
if(results.some(r=>r.blocked))process.exitCode=1;

