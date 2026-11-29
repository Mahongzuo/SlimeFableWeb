import {gunzipSync,gzipSync} from 'node:zlib';
import {readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createWorld} from '../src/slime/world';
import {homeEdge} from '../src/home/people/map-home-route';
import type {Vec} from '../src/slime/types';

const snapshot=JSON.parse(gunzipSync(readFileSync(join(tmpdir(),'slime-history-home-physics.json.gz'))).toString());
const def=snapshot.world;
def.indexBoxes=true;
for(const h of def.heights)h.data=new Float32Array(h.data);
const world=createWorld(def);
const step=2,dirs=[[1,0],[0,1],[-1,0],[0,-1]];
const seen=new Map<string,number>(),nodes:Vec[]=[],edges:number[][]=[];
const key=(x:number,y:number,z:number)=>x+','+Math.round(y*4)+','+z;
function add(p:Vec){const k=key(...p),old=seen.get(k);if(old!==undefined)return old;
  const index=nodes.length;nodes.push(p);edges.push([-1,-1,-1,-1]);seen.set(k,index);return index;}
add([2,world.support(2,18,.3,true)!,18]);
const started=Date.now();
for(let i=0;i<nodes.length;i++){
  const p=nodes[i];
  for(let j=0;j<4;j++){
    const x=p[0]+dirs[j][0]*step,z=p[2]+dirs[j][1]*step;
    if(x< -135||x>190||z< -47||z>325)continue;
    let q=homeEdge(world,p,x,z);
    if(!q&&z>=219&&(world.fluid(x,z)??-1)>0)q=homeEdge(world,p,x,z,true);
    if(!q)continue;
    edges[i][j]=add(q);
  }
  if(i%10000===0)console.log(i,nodes.length,(Date.now()-started)/1000);
}
const out=new Int32Array(nodes.length*7);
nodes.forEach((p,i)=>out.set([p[0],Math.round(p[1]*10000),p[2],...edges[i]],i*7));
writeFileSync('src/home/people/map-home.bin.gz',gzipSync(Buffer.from(out.buffer),{level:9}));
for(const m of snapshot.markers){let gap=Infinity,best:Vec|undefined;for(const p of nodes){const d=Math.hypot(...p.map((v,k)=>(v-m.position[k])*(k===1?2:1)));if(d<gap){gap=d;best=p;}}console.log(m.id,gap.toFixed(2),best);}
console.log('DONE',nodes.length,(Date.now()-started)/1000);
