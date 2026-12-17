import test from 'node:test';
import assert from 'node:assert/strict';
import {VisitorRoute} from '../src/home/forms/visitor-route';
import {flatGap} from '../src/home/forms/moves';
import {createWorld} from '../src/slime/world';
import type {Vec} from '../src/slime/types';

const ground={min:[-20,-20] as [number,number],max:[20,20] as [number,number],height:0};
const block=(x:number,z:number,w:number,d:number)=>({name:'wall',min:[x,0,z] as Vec,max:[x+w,2,z+d] as Vec});
const worldWith=(...boxes:ReturnType<typeof block>[])=>createWorld({boxes,surfaces:[ground]});
const start:Vec=[0,0,0],goal:Vec=[0,0,5];

test('访客从 U 形死角先后退再绕出，暂停不推进，不穿墙或反复掉头',()=>{
  const world=worldWith(block(-1,1,2,.3),block(-1,-1,.3,2),block(.7,-1,.3,2));
  for(const hz of [30,60,120]){
    const route=new VisitorRoute();
    let p=start,minZ=0,dx=0,dz=0;
    for(let i=0;i<hz*9&&flatGap(p,goal)>1e-5;i++){
      assert.deepEqual(route.walk(world,p,goal,1,0),p);
      const q=route.walk(world,p,goal,1.8/hz,1/hz);
      const x=q[0]-p[0],z=q[2]-p[2];
      assert.ok(flatGap(p,q)<=1.80001/hz);
      assert.ok(!world.moveCapsule(p,[x,0,z],.27,1.55).squeezed);
      if(flatGap(p,q)>1e-5){
        assert.ok(dx*x+dz*z>=-.75*Math.hypot(dx,dz)*Math.hypot(x,z));
        dx=x;dz=z;
      }
      p=q;minZ=Math.min(minZ,p[2]);
    }
    assert.ok(minZ< -1.25);
    assert.ok(flatGap(p,goal)<1e-5);
  }
});

test('目的地封闭时停稳，限制单帧查询，障碍移走后重试',()=>{
  const world=worldWith(block(-2,.55,4,.4),block(-2,-.95,4,.4),block(-.95,-1,.4,2),block(.55,-1,.4,2));
  const route=new VisitorRoute();
  let p=start,queries=0;
  const move=world.moveCapsule;
  world.moveCapsule=(...args)=>{queries++;return move(...args);};
  for(let i=0;i<180;i++){
    queries=0;
    p=route.walk(world,p,goal,.03,1/60);
    assert.ok(queries<250);
    if(i>30)assert.ok(flatGap(p,start)<1e-5);
  }
  world.boxes.length=0;world.refreshBoxes();
  for(let i=0;i<240;i++)p=route.walk(world,p,goal,.03,1/60);
  assert.ok(flatGap(p,goal)<1e-5);
});

test('路上新增障碍会重寻，避开深水与断崖',()=>{
  const world=worldWith(),route=new VisitorRoute();
  world.fluid=(x,z)=>x<0&&z>1&&z<2?1:null;
  world.support=(x,z)=>x<1.5&&z>3&&z<4?-2:0;
  let p=start;
  for(let i=0;i<360;i++){
    if(i===15){world.boxes.push(block(-1,1.3,2,.2));world.refreshBoxes();}
    if(i===55){world.boxes.push(block(1,2.6,1,.2));world.refreshBoxes();}
    p=route.walk(world,p,goal,.03,1/60);
    assert.equal(p[1],0);
    assert.equal(world.fluid(p[0],p[2]),null);
  }
  assert.ok(flatGap(p,goal)<1e-5);
});

test('贴着场圈侧移不越界，变向后能立刻离开',()=>{
  const route=new VisitorRoute(),world=worldWith(),arena={center:start,radius:3};
  let p:Vec=[2.9,0,0];
  for(let i=0;i<100;i++){
    p=route.steer(world,p,start,.03,0,1/60,arena);
    assert.ok(flatGap(p,start)<=arena.radius);
  }
  const q=route.steer(world,p,start,-.03,0,1/60,arena);
  assert.ok(q[0]<p[0]);
});

test('后撤被逼到墙角时不在两侧来回踏步，通道开放后恢复',()=>{
  const world=worldWith(block(-1,1,2,.3),block(-1,-1,.3,2),block(.7,-1,.3,2));
  const route=new VisitorRoute(),arena={center:start,radius:10};
  let p=start;
  for(let i=0;i<300;i++){
    const next=route.steer(world,p,[0,0,-3],0,.03,1/60,arena);
    if(i>60)assert.deepEqual(next,p);
    p=next;
  }
  world.boxes.shift();world.refreshBoxes();
  assert.ok(route.steer(world,p,[0,0,-3],0,.03,1/60,arena)[2]>p[2]);
});
