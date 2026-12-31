import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SlimeSolver} from '../src/slime/solver';
import {FaceDirector} from '../src/slime/face';
import {extractContacts} from '../src/slime/contact';
import {flatWorld} from '../src/slime/world';
import {SurfaceBuilder} from '../src/slime/surface';
import {idlePose,type FrameInput} from '../src/slime/types';
import {ELEMENT_ORDER} from '../src/slime/elements';
import {palmIndex,selectSkin,skinStatus,getSkin,readSkin,skinCopy} from '../src/slime/skin-pref';

test('skin maps the six shortcuts to the source tiles and recovers from missing images',async()=>{
 assert.equal(skinCopy.palm['zh-CN'],'Q版');
 assert.equal(skinCopy.palm.en,'Chibi');
 assert.deepEqual(ELEMENT_ORDER.map(id=>palmIndex[id]),[0,1,2,3,4,5]);
 assert.equal(readSkin(),'dew');
 await selectSkin('classic');
 for(const copy of Object.values(skinCopy))assert.match(copy.en,/[A-Za-z]/);
 await selectSkin('palm');
 assert.equal(getSkin(),'classic');
 assert.ok(skinStatus().failed);
 await selectSkin('classic');
 assert.equal(skinStatus().failed,false);
 // Cancelling while the images fail must leave the next selection free to fetch again.
 const cancelled=selectSkin('palm');
 await selectSkin('classic');
 await cancelled;
 assert.equal(skinStatus().failed,false);
 try{
  Object.defineProperty(globalThis,'document',{configurable:true,value:{baseURI:'https://example.test/'}});
  Object.defineProperty(globalThis,'Image',{configurable:true,value:class {async decode(){}}});
  await selectSkin('palm');
  assert.equal(getSkin(),'palm');
 }finally{
  Reflect.deleteProperty(globalThis,'Image');
  Reflect.deleteProperty(globalThis,'document');
  await selectSkin('classic');
 }
});

test('chibi swings blend across four hits without replacing the classic pose or hiding hurt',()=>{
 const q=new FaceDirector(),classic=new FaceDirector();
 const step=(n:number)=>{for(let i=0;i<n;i++)for(const f of [q,classic])f.update(1/60,[0,0,0],true,false,false)};
 for(let i=0;i<4;i++){
  q.strike(i,.2);step(9);
  assert.ok(q.action[i]>.95);
  assert.deepEqual(q.pose,classic.pose);
  step(8);assert.ok(q.action[i]>.95);
 }
 step(60);assert.ok(Math.max(...q.action)<.001);
 for(const [index,slot] of (['E','R','Q'] as const).entries()){
  q.skill(slot);step(10);assert.ok(q.action[[0,1,3][index]]>.95);
 }
 q.pulse('Hurt',.6,80);step(21);
 assert.ok(Math.max(...q.action)<.01&&q.pose.tear>.99);
 for(const [i,mood] of (['Focus','Spit','Surprised','Sleep'] as const).entries()){
  q.pulse(mood,.5,90);step(16);assert.ok(q.reaction[i]>.95);
 }
 q.reset();assert.equal(Math.max(...q.action,...q.reaction),0);
});

test('grounded C has one closed surface, smooth normals and a continuous upper sheet',()=>{
 const s=new SlimeSolver(),builder=new SurfaceBuilder();
 const input:FrameInput={anchor:[0,0,0],velocity:[0,0,0],forward:[0,0,-1],spread:1,grounded:true,recalling:false,
  impact:0,pose:idlePose(),dt:1/60,quality:'high',commands:[],generation:0};
 for(let i=0;i<90;i++)s.step(1/60,input);
 for(const quality of ['high','balanced'] as const){
  const m=builder.build(s,quality);
  let samples=0;
  const wet=extractContacts(m,1,true,{...flatWorld,support:()=>{samples++;return 0}});
  assert.ok(samples<m.count*.35);
  assert.equal(wet.length,1);
  assert.ok(wet[0].contour.every(r=>Number.isFinite(r)&&r>0));
  assert.deepEqual(extractContacts(m,1,true,{...flatWorld,support:()=>-.2}),[]);
  assert.ok(!m.overflow&&m.count<=9000);
  const edges=new Map<string,number>();
  const p=m.positions,n=m.normals;
  const point=(i:number)=>p.subarray(i,i+3).join(',');
  let top=0;
  for(let i=0;i<3*m.count;i+=9){
   for(let j=0;j<3;j++){
    const a=i+j*3,b=i+(j+1)%3*3;
    const key=[point(a),point(b)].sort().join('/');
    edges.set(key,(edges.get(key)??0)+1);
    if(Math.hypot(p[a],p[a+2])<.82&&p[a+1]>.005){
     top++;
     assert.ok(n[a+1]>.95&&Math.hypot(n[a],n[a+2])<.06);
    }
   }
   const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2];
   const bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2];
   assert.ok((ay*bz-az*by)*n[i]+(az*bx-ax*bz)*n[i+1]+(ax*by-ay*bx)*n[i+2]>0);
  }
  assert.ok(top>200);
  assert.ok([...edges.values()].every(count=>count===2));
 }
 for(let i=0;i<5;i++)s.launch([i-2,0,-3],[0,0,-1]);
 for(let i=0;i<90;i++)s.step(1/60,input);
 const group=builder.build(s,'high');
 assert.ok(!group.overflow&&group.count<=9000);
 assert.equal(group.clusterIds.length,6);
 input.recalling=true;
 let joined=false;
 for(let i=0;i<240;i++){
  s.step(1/60,input);
  if(i%8===0&&s.shots.some(shot=>shot.phase==='merging')){
   const frame=builder.build(s,'high');
   assert.ok(!frame.overflow&&frame.count<=9000);
   assert.ok(frame.normals.subarray(0,frame.count*3).every(Number.isFinite));
   joined=true;
  }
 }
 assert.ok(joined);
 assert.equal(s.shots.length,0);
});

