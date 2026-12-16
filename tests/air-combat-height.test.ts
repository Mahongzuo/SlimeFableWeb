import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MagicEnvironment} from '../src/magic/environment';
import {MagicRuntime} from '../src/magic/runtime';
import type {SlimeCharacter} from '../src/slime/character';
import {Combat} from '../src/slime/combat';
import {attackPoint,primaryPlacement} from '../src/slime/element-combat';
import {aimedSkillKit} from '../src/slime/skills';
import type {Vec} from '../src/slime/types';
import {createWorld} from '../src/slime/world';

const surfaces=[{min:[-30,-30] as [number,number],max:[30,30] as [number,number],height:0}];
const world=createWorld({boxes:[],surfaces});
const origin:Vec=[0,12,0], forward:Vec=[0,0,-1];

test('placed fire finishers and other fixed combos hit at cast height without hitting enemies below',()=>{
  assert.equal(primaryPlacement(2,0),undefined);
  assert.equal(primaryPlacement(2,1),undefined);
  for(const element of [2,0,4])for(let i=0;i<4;i++){
    const placement=primaryPlacement(element,i);
    if(!placement)continue;
    const {distance,radius}=placement;
    const point=attackPoint(world,origin,forward,undefined,true,distance,origin[1]);
    assert.deepEqual(point,[0,12.05,-distance]);
    const combat=new Combat([[0,0,-distance],[0,12,-distance]]);
    combat.hitTargetsInRadius(point,radius,element,15,0,()=>{},true);
    assert.deepEqual(combat.targets.map(t=>t.hits),[0,1]);
  }
});

test('placed attacks keep cover, explicit elevation, ground and water while projectiles retain their original target',()=>{
  const walls=createWorld({surfaces,boxes:[{name:'wall',min:[-.6,10,-3],max:[.6,14,-2.8]}],
    fluids:[{min:[-1,-10],max:[1,-4],level:1.5}]});
  const victim=new Combat([[0,9,-4]]).targets[0];
  const blocked=attackPoint(walls,origin,forward,undefined,true,5,12);
  assert.ok(blocked[2]>-2.8 && blocked[2]<-2 && blocked[1]===12.05);
  assert.deepEqual(attackPoint(world,origin,forward,victim,true,5,9),[0,9.05,-4]);
  assert.deepEqual(attackPoint(world,origin,forward,victim,false,5,12),[0,9.52,-4]);
  assert.deepEqual(attackPoint(world,[0,0,0],forward,undefined,true,5),[0,.05,-5]);
  assert.deepEqual(attackPoint(walls,[0,2,0],forward,undefined,true,5),[0,1.55,-5]);
});

test('held wind Q follows altitude before the visual tick, release retains height and a new ground cast resets it',()=>{
  const camera=new T.PerspectiveCamera();
  camera.rotation.x=-.38;
  const hits:number[]=[],frames:number[]=[];
  const actor={ctx:{renderer:{},scene:new T.Scene(),camera},world,position:[...origin],airborneCast:true,
    options:{},magicHit:(p:Vec)=>hits.push(p[1])};
  const runtime=new MagicRuntime(actor as unknown as SlimeCharacter);
  let y=0;
  const fx={
    start:(_e:number,p:T.Vector3)=>{y=p.y;},
    steer:(p:T.Vector3)=>{y=p.y;},
    update:()=>frames.push(y),release(){},time(){},cancel(){},dispose(){},
  };
  Object.assign(runtime,{fx,started:true});
  const def=aimedSkillKit(true)[1].Q;
  runtime.cast('Q',def,origin,forward,[0,12,-8]);
  runtime.qHold(true);
  for(let i=0;i<100;i++){
    actor.position[1]=12+i*.04;
    runtime.update(1/60);
    assert.ok(Math.abs(frames.at(-1)!-actor.position[1])<.1);
  }
  assert.ok(hits.length && hits[0]>15);
  runtime.qHold(false);
  const last=y;
  actor.position[1]=0;actor.airborneCast=false;
  for(let i=0;i<40;i++)runtime.update(1/60);
  assert.equal(hits.at(-1),last);
  runtime.cast('Q',def,[0,0,0],forward,[0,3,-4]);
  assert.equal(y,.045);
  runtime.dispose();
});

test('airborne blasts do not scorch or excavate the terrain far below the hit',()=>{
  const floor=createWorld({surfaces,boxes:[]});
  const ctx={scene:new T.Scene(),camera:new T.PerspectiveCamera(),grassField:{groundAt:()=>0,magicCover:()=>0}};
  const env=new MagicEnvironment({ctx,world:floor,worker:{postMessage(){}},syncBox(){}} as never);
  for(const kind of ['fire','smash'])env.apply(kind,new T.Vector3(0,15,0),5,1);
  assert.equal(env.inspect(0,0).ash,0);
  assert.equal(floor.terrain(0,0),0);
  env.apply('smash',new T.Vector3(),2,1);
  assert.ok(floor.terrain(0,0)!<0);
  env.dispose();
});
