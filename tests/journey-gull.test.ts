import test from 'node:test';
import assert from 'node:assert/strict';
import {HuntFlight} from '../src/journey/gull';
import {caches} from '../src/journey/places';
import type {Vec} from '../src/slime/types';

test('only an active hunt without a companion creates a flight',()=>{
  const guide=new HuntFlight();
  assert.equal(guide.step(.04,[0,0,0]),undefined);
  assert.equal(guide.step(.04,[0,0,0],caches[0],true),undefined);
  assert.ok(guide.step(.04,[0,0,0],caches[0]));
  assert.equal(guide.step(.04,[0,0,0]),undefined);
});
test('perpendicular movement and backtracking cannot drag the gull, its +Z axis follows its route',()=>{
  const a=new HuntFlight(),b=new HuntFlight(),start:Vec=[3.8,0,18.6];
  for(const target of caches){
    for(let i=0;i<300;i++){
      const before=a.step(0,start,target)!;
      const pos=a.step(1/30,start,target)!;
      if(!i)b.step(0,start,target);
      const other=b.step(1/30,[8*Math.sin(i),0,12*Math.cos(i)],target)!;
      assert.deepEqual(pos,other);
      const dx=pos.x-before.x,dy=pos.y-before.y,dz=pos.z-before.z;
      const dot=(dx*Math.sin(pos.yaw)+dz*Math.cos(pos.yaw))*Math.cos(pos.pitch)-dy*Math.sin(pos.pitch);
      assert.ok(dot/Math.hypot(dx,dy,dz)>.99999);
      if(i>235)assert.ok(Math.abs(Math.hypot(pos.x-target[0],pos.z-target[2])-.98)<.001);
    }
  }
});
