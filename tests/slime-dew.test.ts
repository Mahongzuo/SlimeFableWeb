import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {DewOptics,dewPalette,dewStops} from '../src/slime/dew';
import {dewCap} from '../src/slime/dew-body';
import {dewMainCount,sampleDewBubble} from '../src/slime/dew-bubbles';
import {ELEMENT_ORDER} from '../src/slime/elements';
import {flatWorld} from '../src/slime/world';
import {idlePose,type FrameInput,type MeshFrame} from '../src/slime/types';
import {getSkin,parseSkin,readSkin,selectSkin,skinCopy,skinKey,skinStatus} from '../src/slime/skin-pref';

test('Dewdrop is the default and a failed Chibi load preserves the current selection',async()=>{
 const saved=new Map<string,string>();
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
   getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>saved.set(k,v)
 }});
 try{
  assert.deepEqual([null,'classic','palm','dew','unknown'].map(parseSkin),['dew','classic','palm','dew','dew']);
  assert.equal(skinCopy.dew['zh-CN'],'水滴版');
  assert.equal(skinCopy.dew.en,'Dewdrop');
  assert.equal(readSkin(),'dew');
  assert.equal(getSkin(),'dew');
  assert.deepEqual(skinStatus(),{wanted:'dew',failed:false,loading:false});
  assert.equal(saved.size,0);
  const loading=selectSkin('palm');
  await selectSkin('dew');
  await loading;
  assert.deepEqual(skinStatus(),{wanted:'dew',failed:false,loading:false});
  await selectSkin('palm');
  assert.deepEqual(skinStatus(),{wanted:'dew',failed:true,loading:false});
  assert.equal(getSkin(),'dew');
  assert.equal(saved.get(skinKey),'dew');
  assert.equal(readSkin(),'dew');
  await selectSkin('classic');
  assert.equal(readSkin(),'classic');
  assert.equal(skinStatus().failed,false);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('blocked')}});
  assert.equal(readSkin(),'dew');
  await selectSkin('dew');
  assert.equal(getSkin(),'dew');
 }finally{
  if(original)Object.defineProperty(globalThis,'localStorage',original);
  else Reflect.deleteProperty(globalThis,'localStorage');
 }
});

test('six shortcut palettes use separate volume, foot and rim stops',()=>{
 const palettes=ELEMENT_ORDER.map(id=>dewStops(id));
 assert.deepEqual(palettes,[dewPalette.WIND,dewPalette.FIRE,dewPalette.WATER,dewPalette.VOLT,dewPalette.STONE,dewPalette.DARK]);
 for(let i=0;i<3;i++)assert.equal(new Set(palettes.map(p=>p[i])).size,6);
});

test('air pockets rise, break, fade and refill at different times without a visible reset',()=>{
 const pos=new T.Vector4(),life=new T.Vector2(),starts=new Set<number>();
 for(let i=0;i<dewMainCount;i++){
  let breaks=0,refills=0,prevY=-1,lastPop=0,lastAlpha=0;
  for(let frame=0;frame<=12*60;frame++){
   sampleDewBubble(i,4+frame/60,pos,life);
   assert.ok(pos.w>0&&Math.hypot(pos.x,pos.z)+pos.w<1);
   assert.ok(life.x>=0&&life.x<=1&&life.y>=0&&life.y<=1);
   if(life.y>0&&!lastPop){
    if(!breaks)starts.add(frame);
    breaks++;
    assert.ok(pos.y>.39);
   }
   if(pos.y<prevY){
    assert.equal(lastAlpha,0);
    assert.ok(life.x<.02&&pos.y<-.65);
    refills++;
   }else if(frame&&life.y===0)assert.ok(pos.y>prevY);
   prevY=pos.y;lastPop=life.y;lastAlpha=life.x;
  }
  assert.ok(breaks>=2&&refills>=2);
 }
 assert.ok(starts.size>=9);
});

test('optics follows the painted bounds and actual contacts without modifying gameplay',()=>{
 const frame={generation:1,centers:[[0,.15,0],[2,.08,0]],radii:[[.22,.15,.22],[.1,.1,.1]],
  clusterIds:[0,19],dewBounds:[[-.27,0,-.27,.27,.4,.27],[1.9,0,-.1,2.1,.15,.1]],dewFloor:[0,null]} as MeshFrame;
 const before=structuredClone(frame),sun=new T.DirectionalLight();
 const vec=()=>({value:[new T.Vector3(),new T.Vector3()]});
 const u:any={uCenters:vec(),uRadii:vec(),uOffset:{value:new T.Vector3(.03,.07,0)}};
 const d=new DewOptics(T,u,{...flatWorld,support:x=>x*.3},sun);
 d.update(frame,[.03,.07,0],0,1);
 assert.deepEqual(frame,before);
 assert.deepEqual(u.uCenters.value[0].toArray(),[.03,.27,0]);
 assert.deepEqual(u.uCenters.value[1].toArray(),[2,.075,0]);
 assert.deepEqual(u.uRadii.value[0].toArray(),[.27,.2,.27]);
 assert.ok(u.uDewFloor.value[0].x<0&&u.uDewFloor.value[0].w>0);
 assert.deepEqual(u.uDewSupport.value.toArray(),[1,1,1,1]);
 assert.equal(u.uDewFloor.value[1].w,-1);
 assert.equal(u.uDewSun.value,sun.color);
 assert.equal(u.uDewCore.value.clone().multiplyScalar(255).round().x,0x42);
 const resting=u.uDewBubbles.value[0].y;
 d.update(frame,[.03,.07,0],0,1.01);
 assert.ok(u.uDewBubbles.value[0].y>resting);
 const mini=u.uDewBubbles.value[dewMainCount].clone();
 d.update({...frame,clusterIds:[0,5]},[.03,.07,0],0,1.01);
 assert.ok(!u.uDewBubbles.value[dewMainCount].equals(mini));
 const next={...frame,centers:[[.04,.15,0],frame.centers[1]],dewFloor:[null,0]} as MeshFrame;
 d.update(next,[.03,.07,0],2,1.02);
 assert.equal(u.uDewFloor.value[0].w,-1);
 assert.ok(u.uDewFloor.value[1].w>0);
 const lag=u.uDewDrift.value.x;
 assert.ok(lag<0);
 d.update(next,[.03,.07,0],2,1.02);
 assert.equal(u.uDewDrift.value.x,lag);
 d.update({...frame,generation:2},[.03,.07,0],1,1.06);
 assert.equal(u.uDewDrift.value.length(),0);
 const ledge=new DewOptics(T,u,{...flatWorld,support:x=>x>.06?null:0},sun);
 ledge.update(frame,[.03,.07,0],0,1.07);
 assert.deepEqual(u.uDewSupport.value.toArray(),[1,0,1,0]);
});

test('planet chamber uses its own landing speed and leaves floating bodies alone',()=>{
 const f:FrameInput={dew:true,dewLanding:{age:7/60,speed:5.2},anchor:[0,0,0],velocity:[0,0,0],forward:[0,0,-1],
  spread:0,grounded:true,recalling:false,impact:1,pose:idlePose(),dt:1/60,quality:'balanced',commands:[],generation:1,
  supportPatch:{side:3,step:.1,heights:new Float32Array(9)}};
 const sample=()=>dewCap(f,[0,.15,0],[.224,.153,.224],0);
 assert.ok(Math.abs(sample()!.height/.4-.65)<.001);
 f.dewWater=true;
 assert.equal(sample(),undefined);
});
