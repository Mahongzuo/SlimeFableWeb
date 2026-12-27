import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Press,Track,bathParty,moonlit,catHabitat} from '../src/home/animal-play/rules';
import {MobileBody} from '../src/slime/mobile-body';
import {idlePose,type FrameInput} from '../src/slime/types';

test('holding Spread, including through a menu, does not restart a light print',()=>{
  const press=new Press();
  assert.equal(press.read(true),true);
  for(let i=0;i<1200;i++)assert.equal(press.read(true,i%2===0),false);
  press.read(false);assert.equal(press.read(true,false),false);
  assert.equal(press.read(true),false);
  press.read(false);assert.equal(press.read(true),true);
  assert.deepEqual([18,19,0,5,6].map(moonlit),[false,true,true,true,false]);
});

test('otter tracks reject short cuts and out-and-backs, accept a completed circuit',()=>{
  const trail=new Track(.25,64);
  for(let n=0;n<24;n++)trail.add([n*.31,0,1]);
  for(let n=23;n>=0;n--)trail.add([n*.31,0,1]);
  assert.equal(trail.closeLoop(),false);
  trail.reset();
  for(let n=0;n<=36;n++)trail.add([3*Math.cos(n*Math.PI/18),0,3*Math.sin(n*Math.PI/18)]);
  assert.ok(trail.closeLoop());
  for(let i=0;i<1000;i++)trail.add([i,0,i]);
  assert.equal(trail.points.length,64);
});

test('a garden arrangement changes the roster only at a nearby bath',()=>{
  const spring={id:'spring',itemId:'poi-hotspring',x:0,y:0,z:0,yaw:0,scale:1};
  const objects=['facility-flowerbed','poi-beehive','nature-bamboo','waterside-lily'].map((itemId,i)=>({...spring,itemId,id:itemId,x:i+2}));
  assert.deepEqual(bathParty(0,spring,[]),{duck:true,rabbit:false,cat:false,bird:false});
  assert.deepEqual(bathParty(2,spring,objects),{duck:true,rabbit:true,cat:true,bird:true});
  assert.deepEqual(bathParty(2,{...spring,x:40},objects),{duck:false,rabbit:false,cat:true,bird:false});
});

test('only the caught split outlives its ordinary timer and recall always wins',()=>{
  const body=new MobileBody();
  const input:FrameInput={anchor:[0,0,0],forward:[0,0,-1],velocity:[0,0,0],spread:0,grounded:true,
    recalling:false,impact:0,pose:idlePose(),dt:1/30,quality:'balanced',commands:[],generation:1};
  body.frame(input);
  body.launch([0,0,-3],input.forward);body.launch([1,0,-3],input.forward);
  input.paw={id:1,center:[.2,.12,-3]};
  for(let i=0;i<1800;i++)body.frame(input);
  assert.equal(body.shots.length,1);
  assert.equal(body.shots[0].id,1);
  assert.deepEqual(body.shots[0].center,input.paw.center);
  input.recalling=true;
  for(let i=0;i<180;i++)body.frame(input);
  assert.equal(body.shots.length,0);
});

test('a tabby delivery returns only the carried split before its ordinary timeout',()=>{
  assert.equal(catHabitat(-87,92),true);
  assert.equal(catHabitat(6,44),true);
  assert.equal(catHabitat(-6,105),false);
  const body=new MobileBody();
  const input:FrameInput={anchor:[0,0,0],forward:[0,0,-1],velocity:[0,0,0],spread:0,grounded:true,
    recalling:false,impact:0,pose:idlePose(),dt:1/30,quality:'balanced',commands:[],generation:1};
  body.frame(input);
  body.launch([0,0,-3],input.forward);body.launch([1,0,-3],input.forward);
  for(let i=0;i<60;i++)body.frame(input);
  input.paw={id:1,center:[0,.28,-.66],deliver:true};
  for(let i=0;i<30;i++)body.frame(input);
  assert.equal(body.shots[0].phase,'merging');
  for(let i=0;i<48;i++)body.frame(input);
  assert.deepEqual(body.shots.map(s=>s.id),[2]);
});
