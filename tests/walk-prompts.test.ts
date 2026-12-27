import test from 'node:test';
import assert from 'node:assert/strict';
import { promptPlacement } from '../src/ui/prompt-placement';
import { visitorStep } from '../src/home/people/walk';
import { createWorld } from '../src/slime/world';
import type { Vec } from '../src/slime/types';

test('F card tracks its projected anchor and keeps the tip on target at either edge',()=>{
  for(const [width,height] of [[1200,760],[390,844],[844,390]]){
    for(const x of [34,width/2,width-34]){
      const {left,top,tip,cropped}=promptPlacement(x,186,224,64,width,height);
      assert.equal(cropped,false);
      assert.ok(left>=120 && left<=width-120);
      assert.equal(left-112+tip,x);
      assert.equal(top+14,186);
    }
    for(const [x,y] of [[width/2,5],[-16,80],[width+90,height+200]]){
      const r=promptPlacement(x,y,208,80,width,height);
      assert.ok(r.cropped && r.top>=88 && r.top<height);
    }
  }
});

test('island visitor checks each riser, rejects deep water and keeps the chosen bypass side',()=>{
  const world=createWorld({surfaces:[{min:[-5,-5],max:[5,5],height:0}],
    boxes:Array.from({length:4},(_,k)=>({min:[k*.46,0,-2] as Vec,max:[(k+1)*.46,(k+1)*.18,2] as Vec})),
    fluids:[{min:[-5,-5],max:[-2,5],level:1}]});
  let pos:Vec=[-.4,0,0];
  for(let i=0;i<6;i++){
    const r=visitorStep(world,pos,.34,0);
    assert.ok(r);
    pos=r.at;
  }
  assert.ok(pos[0]>1.5 && pos[1]>.7);
  assert.equal(visitorStep(world,[-1.99,0,0],-.12,0),undefined);
  const wall=createWorld({surfaces:[{min:[-5,-5],max:[5,5],height:0}],
    boxes:[{min:[0,0,-1],max:[.4,3,1],walkable:false}]});
  const around=visitorStep(wall,[-.21,0,0],.09,0,-1);
  assert.ok(around && around.at[2]<0 && around.at[0]<=-.21 && around.side===-1);
});
