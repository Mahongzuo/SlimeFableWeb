import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {GlassIsland} from '../src/home/islands/glass/island';
import {palace,cliff,glassMaps,localPoint} from '../src/home/islands/glass/sites';
import {lawnCover} from '../src/home/islands/glass/lawns';
import {Stroll,promenades} from '../src/home/islands/glass/stroll';
import {bindPromenade} from '../src/home/islands/glass/guests';
import {createWorld} from '../src/slime/world';

test('grass at cypress feet and sea pines, empty paths, bath floor and bridge',()=>{
  for(const [x,z] of [[26,55],[28,58],[17,50],[36,44],[12,63]])assert.ok(lawnCover(palace,x,z)>.42);
  for(const [x,z] of [[0,61],[12,47],[26,53],[40,26],[41,-5]])assert.equal(lawnCover(palace,x,z),0);
  for(const [x,z] of [[47,37],[76,33],[25,24]])assert.ok(lawnCover(cliff,x,z)>.55);
  for(const [x,z] of [[-47,9],[0,40],[62,30],[62,-8],[33,45]])assert.equal(lawnCover(cliff,x,z),0);
});

for(const m of glassMaps)test(m.id+' guest lanes avoid solids, deep water and ledges',()=>{
  const isle=new GlassIsland(m,new T.Scene(),undefined);
  isle.update(...m.center as [number,number]);
  const surfaces:Parameters<GlassIsland['extend']>[0]=[],fluids:Parameters<GlassIsland['extend']>[1]=[];
  isle.extend(surfaces,fluids);
  const world=createWorld({boxes:isle.boxes,surfaces,fluids});
  const failures=[];
  for(const lane of promenades(m.id)){
    const [x,y,z,u,v]=lane;
    for(let i=0;i<=100;i++){
      const [a,h,c]=localPoint(m.id,x+(u-x)*i/100,y,z+(v-z)*i/100);
      const top=world.support(a,c);
      const wall=isle.boxes.find(q=>q.max[1]>h+.09&&q.min[1]<h+1.95&&a>q.min[0]-.37&&a<q.max[0]+.37&&c>q.min[2]-.37&&c<q.max[2]+.37);
      if(wall||Math.abs(top-h)>.045){failures.push({lane,i,top,h,wall});break;}
    }
  }
  isle.clear();assert.deepEqual(failures,[]);
});

test('walk, stop, greet once, track with hysteresis, resume, turn and pause',()=>{
  const m=new Stroll([0,2.4,4,9,4,0,'flowers'],0);
  const step=(seconds:number,r=20,h=2.4)=>{
    for(let i=0;i<seconds*60;i++)m.advance(1/60,m.x,h,4+r,false);
  };
  step(1,1,6);assert.equal(m.state,'walk');
  step(1,2);assert.equal(m.state,'greet');assert.ok(m.wave>.85);
  const x=m.x;step(2,4);assert.equal(m.state,'watch');assert.equal(m.x,x);
  step(1);assert.equal(m.state,'walk');assert.ok(m.x>x);
  step(5);assert.equal(m.state,'flowers');
  step(5);assert.ok(m.x<9);
  const concert=new Stroll([2,7.4,-3,2,-16,Math.PI,'listen'],1);
  concert.advance(.02,1,7.4,-4,true);assert.equal(concert.state,'listen');
});

test('CP03 wardrobe matches the joint binding including parasols',()=>{
  const data=gunzipSync(readFileSync('public/ocean/glass/palace.bin.gz'));
  let offset=8,total=0;
  const sizes=[];
  for(let k=0;k<data.readUInt32LE(4);k++){
    const [nv,ni,count,pane,detail]=new Uint32Array(data.buffer,data.byteOffset+offset,5);
    if(detail===1&&!pane){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(new Float32Array(data.buffer,data.byteOffset+offset+20,nv*3),3));
      if(bindPromenade(g)){
        sizes.push(nv);total+=count;
        for(let j=0;j<nv;j++)assert.equal(g.getAttribute('skinWeight').getX(j),1);
        if(nv===1220)assert.equal(g.getAttribute('skinIndex').getX(1219),4);
      }
    }
    offset+=20+nv*16+ni*4+count*20;
  }
  assert.deepEqual(sizes,[900,1180,900,1220,900,1180,900,1220]);
  assert.equal(total,promenades(palace).length);
});
