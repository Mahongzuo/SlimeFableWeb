import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {HomeRoads} from '../src/home/people/map-home-route';
import {homeRoute} from '../src/home/people/map-routing';
import {createWorld} from '../src/slime/world';
import type {Vec} from '../src/slime/types';

const dir='src/home/people/';
const blob=gunzipSync(readFileSync(dir+'map-home.bin.gz')),roads=new HomeRoads(new Int32Array(blob.buffer,blob.byteOffset,blob.length/4));
const {world:def,markers}=JSON.parse(gunzipSync(readFileSync(join(tmpdir(),'slime-history-home-physics.json.gz'))).toString());
def.indexBoxes=true;for(const h of def.heights)h.data=new Float32Array(h.data);
const world=createWorld(def),failed=[];
for(const m of markers){
  const start:Vec=[1.5,.01,17],job=homeRoute(start,m.position,m.radius??2,world,roads);let step=job.next();
  while(!step.done)step=job.next();
  const path=step.value;let p:Vec=start,stuck=false;
  for(const q of path.slice(1)){
    for(let i=0;i<200;i++){
      const d=Math.hypot(q[0]-p[0],q[2]-p[2]);if(d<.008)break;
      const t=Math.min(.14/d,1),pos=world.moveCapsule(p,[(q[0]-p[0])*t,0,(q[2]-p[2])*t]).position;
      const floor=world.support(pos[0],pos[2],p[1]+.325,pos[2]<=218);
      if(floor===null||Math.hypot(pos[0]-p[0],pos[2]-p[2])<.001||i===199){stuck=true;break;}
      p=[pos[0],floor,pos[2]];
    }
    if(stuck)break;
  }
  const remaining=Math.hypot(p[0]-m.position[0],p[2]-m.position[2]);
  const pass=path.length>0&&!stuck&&remaining<=m.radius;
  console.log(pass,m.id,path.length,remaining.toFixed(2),stuck);
  if(!pass)failed.push(m.id);
}
if(failed.length){console.log('failed',failed);process.exitCode=1;}
