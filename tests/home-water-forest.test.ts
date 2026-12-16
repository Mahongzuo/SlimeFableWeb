import test from 'node:test';
import assert from 'node:assert/strict';
import {inland,inlandSurfaces} from '../src/world/map';
import {createWorld} from '../src/slime/world';
import {stepCling,tryLadder} from '../src/slime/cling';
import type {Vec,Ladder} from '../src/slime/types';
import {pavilionFooting} from '../src/zones/lake-pavilion';

test('forest to park: sprint steps and triangle contacts agree across the red pavilion slope',()=>{
 const w=createWorld({boxes:[],surfaces:inlandSurfaces()});
 for(let z=55;z<=80;z+=.25)for(let x=-31;x<=-24;x+=.125){
  const y=w.terrain(x,z)!;
  assert.ok(Math.abs(w.terrain(x+.32,z)!-y)<.38,`${x} ${z}`);
  if(Number.isInteger(x)&&Number.isInteger(z)){
   const edge=(inland(x+1,z)+inland(x,z+1))/2;
   assert.ok(Math.abs(edge-w.terrain(x+.5,z+.5)!)<1e-6);
  }
 }
});

test('lake pavilion footing reaches the lower bank and is walkable from the shore',()=>{
 const f=pavilionFooting(inland),w=createWorld({boxes:f.boxes,surfaces:inlandSurfaces()});
 let y=w.terrain(f.x,131)!;
 for(let z=131;z<=136;z+=.04){
   const h=w.support(f.x,z,y,true)!;
   assert.ok(Math.abs(h-y)<.26);
   if(z>=f.steps[0].near)assert.ok(w.terrain(f.x,z)!>f.bottom);
   y=h;
 }
 assert.equal(y,f.top);
});

for(const out of [-1,1] as const)test('continuous ladder: hold, jump away, mantle and descend '+out,()=>{
 const ladder:Ladder={x:0,z:0,out,halfWidth:.48,top:4,bottom:0,landingZ:-out*.8};
 const w=createWorld({boxes:[{name:'deck',min:[-1,3.8,out<0?.4:-2],max:[1,4,out<0?2:-.4],ladder}],surfaces:[{min:[-3,-3],max:[3,3],height:0}]});
 let p:Vec=[.12,0,out*.4],s=tryLadder(w,p,[0,-out]);
 assert.ok(!tryLadder(w,[1,0,p[2]],[0,-out]));
 const step=(dir:number)=>{assert.ok(s);const r=stepCling(w,s,p,{move:[0,dir],jump:false,detach:false},.025);s=r.state;p=r.position;return r.event};
 for(let i=0;i<36;i++)step(-out);
 const at=p[1];assert.ok(at>1&&at<3);
 for(let i=0;i<40;i++)step(0);
 assert.equal(p[1],at);
 assert.ok(stepCling(w,s!,p,{move:[0,0],jump:true,detach:false},.025).velocity[2]*out>0);
 for(let i=0;i<120&&s;i++)step(-out);
 assert.deepEqual(p,[0,4,ladder.landingZ]);assert.equal(s,null);
 s=tryLadder(w,p,[0,out]);assert.ok(s);
 for(let i=0;i<140&&s;i++)step(out);
 assert.equal(p[1],0);assert.equal(s,null);
});