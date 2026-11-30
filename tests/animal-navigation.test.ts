import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AnimalNavigation,GroundAnimalSpace,animalYaw,groundAnimalBody} from '../src/home/animal-navigation';
import type {Box,Vec} from '../src/slime/types';

const floor=()=>0;
const body=groundAnimalBody(.48);
const box=(name:string,min:Vec,max:Vec,yaw=0):Box=>({name,min,max,yaw});

test('ground animal routes around a rotated stall, without a collision or abrupt facing reversal',()=>{
  const space=new GroundAnimalSpace(()=>[box('stall',[-.78,0,-.46],[.78,1,.46],.52)]);
  const nav=new AnimalNavigation(),dt=.025;
  let from:Vec=[-2.8,0,0],yaw=Math.PI/2,routeDeviation=0,rotated=0;
  const target=[2.9,0] as const;
  space.refresh(0,from);
  for(let i=0;i<320;i++){
    const start=from;
    const to=nav.advance(start,target,2.4,dt,1,(x,z)=>space.probe(start,x,z,body,floor));
    if(!to)continue;
    assert.equal(space.blocked(start,to,body),false);
    const heading=animalYaw(yaw,Math.atan2(to[0]-start[0],to[2]-start[2]),dt);
    assert.ok(Math.abs(heading-yaw)<=4.2*dt+1e-6);
    rotated+=Math.abs(heading-yaw);
    yaw=heading;
    from=to;
    routeDeviation=Math.max(routeDeviation,Math.abs(to[2]));
  }
  assert.ok(routeDeviation>.64);
  assert.ok(rotated>.4);
  assert.ok(Math.hypot(target[0]-from[0],target[1]-from[2])<=1.002,JSON.stringify(from));
});

test('a trapped animal rests for multiple frames and resumes when the obstacle is removed',()=>{
  let walls=[box('front',[-.8,0,.4],[.8,1,.9]),box('back',[-.8,0,-.9],[.8,1,-.4]),
    box('left',[-.9,0,-.9],[-.4,1,.9]),box('right',[.4,0,-.9],[.9,1,.9])];
  const space=new GroundAnimalSpace(()=>walls),nav=new AnimalNavigation(),from:Vec=[0,0,0],goal=[0,3] as const;
  let probes=0;
  const probe=(x:number,z:number)=>{probes++;return space.probe(from,x,z,body,floor);};
  space.refresh(0,from);
  for(let i=0;i<90;i++)assert.equal(nav.advance(from,goal,2.4,.025,.18,probe),undefined);
  assert.ok(probes<35,`${probes} probes`);
  walls=[];space.refresh(3,from);
  let next:Vec|undefined;
  for(let i=0;i<45&&!next;i++)next=nav.advance(from,goal,2.4,.025,.18,probe);
  assert.ok(next&&next[2]>0);
});

test('arrival dead zone keeps the model still and probing rejects a ledge or thin obstacle',()=>{
  const space=new GroundAnimalSpace(()=>[box('thin',[-1,0,.31],[1,1,.37])]);
  const from:Vec=[0,0,0],nav=new AnimalNavigation();
  space.refresh(0,from);
  assert.equal(nav.advance(from,[.18,.02],2.4,.025,.25,()=>{assert.fail('already within arrival range');}),undefined);
  assert.equal(space.probe(from,0,1,body,floor),undefined);
  assert.equal(space.probe(from,1.5,0,body,x=>x>.45?-.9:0),undefined);
  assert.equal(space.probe(from,1.5,0,body,x=>x>.45?1.3:0),undefined);
  const clear=space.placement(0,.34,body,floor);
  assert.ok(clear&&!space.blocked(clear,clear,body));
});
