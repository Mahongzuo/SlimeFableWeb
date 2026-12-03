import assert from 'node:assert/strict';
import test from 'node:test';
import {Combat} from '../src/slime/combat';
import {attackPoint,selectAttackTarget} from '../src/slime/element-combat';
import {combos} from '../src/slime/elements';
import {pursuitStep,safeAttackTravel,startPursuit} from '../src/slime/pursuit';
import type {Vec} from '../src/slime/types';
import {createWorld,type GroundSurface} from '../src/slime/world';

const ground:GroundSurface={min:[-20,-20],max:[20,20],height:0};
const world=createWorld({surfaces:[ground],boxes:[]});
const origin:Vec=[0,0,0],forward:Vec=[0,0,-1];

test('普通索敌优先前方；硬锁与邀战优先，连击优先保持同一对手',()=>{
  const combat=new Combat([[0,0,-4],[0,0,2],[.4,0,-2]]);
  const [front,behind,near]=combat.targets;
  const pick=(preferred?:typeof front,hard=false,previous?:typeof front)=>
    selectAttackTarget(world,origin,forward,10,combat.targets,preferred,hard,previous);
  assert.equal(pick(),near);
  assert.equal(pick(undefined,false,front),front);
  assert.equal(pick(behind,false),near);
  assert.equal(pick(behind,true,front),behind);
  front.health=near.health=0;
  assert.equal(pick(undefined,false,front),undefined);
  assert.deepEqual(attackPoint(world,origin,forward,undefined,false,10),[0,.52,-10]);
});

test('出手时的瞄准点保留原位置，下一段跳过离场、超距和受遮挡的旧目标',()=>{
  const covered=createWorld({surfaces:[ground],boxes:[{min:[-.3,0,-3],max:[.3,3,-2.8]}]});
  const {targets}=new Combat([[0,0,-4],[3,0,-2]]);
  const [blocked,clear]=targets;
  const chosen=selectAttackTarget(covered,origin,forward,6,targets,blocked,true);
  assert.equal(chosen,clear);
  const groundAim=attackPoint(covered,origin,forward,chosen,true,6);
  const bulletAim=attackPoint(covered,origin,forward,chosen,false,6);
  clear.position=[9,0,-8];
  assert.deepEqual(bulletAim,[3,.52,-2]);assert.deepEqual(groundAim,[3,.05,-2]);
  assert.equal(selectAttackTarget(covered,origin,forward,6,targets,undefined,false,clear),undefined);
  assert.equal(selectAttackTarget(world,origin,forward,6,[blocked],undefined,false,clear),blocked);
});

test('风雷物从三米处弹入移动目标的接触圈，各帧率下在命中帧扣血',()=>{
  for(const element of [1,3,5])for(const fps of [24,30,60,120]){
    const combat=new Combat([[0,0,-3]]);
    const target=combat.targets[0],motion=startPursuit(origin,forward,3,element,0);
    let position:Vec=[...origin],hits=0,time=0;
    combat.attack(element,forward);
    while(time<combos[element][0].hitStart){
      time+=1/fps;
      target.position=[time,0,-3-time*.6];
      position=pursuitStep(world,motion,position,target.position,time/combos[element][0].hitStart);
      combat.update(1/fps,position,time,()=>hits++);
    }
    assert.equal(hits,1);
    assert.ok(Math.abs(Math.hypot(position[0]-target.position[0],position[2]-target.position[2])-.82)<.001);
    assert.ok(position[2]>target.position[2]);
  }
});

test('风步中段有侧移，雷步抢先，物理蓄力后贴敌，贴身出手不推人',()=>{
  const target:Vec=[0,0,-3];
  const sample=(el:number)=>pursuitStep(world,startPursuit(origin,forward,3,el,0),origin,target,.4);
  assert.ok(Math.abs(sample(1)[0])>.3);
  assert.equal(sample(3)[0],0);assert.equal(sample(5)[0],0);
  assert.ok(sample(3)[2]<sample(5)[2]-.8);
  assert.deepEqual(pursuitStep(world,startPursuit(origin,forward,.7,1,3),origin,[0,0,-.7],1),origin);
});

test('追击与疾风步均逐步检查胶囊、深水和断崖，无法跳到缺口对岸',()=>{
  const edge:GroundSurface={min:[-5,-1],max:[5,5],height:0};
  const bank:GroundSurface={min:[-5,-6],max:[5,-1.55],height:0};
  const cliff=createWorld({surfaces:[edge,bank],boxes:[]});
  const water=createWorld({surfaces:[ground],fluids:[{min:[-5,-1.55],max:[5,-1],level:.8}],boxes:[]});
  const wall=createWorld({surfaces:[ground],boxes:[{min:[-5,0,-1.1],max:[5,1,-1]}]});
  for(const obstacle of [cliff,water,wall]){
    assert.ok(safeAttackTravel(obstacle,origin,0,-4.5,true)[2]>=-1.001);
    const motion=startPursuit(origin,forward,3,1,0);
    assert.ok(pursuitStep(obstacle,motion,origin,[0,0,-3],1)[2]>=-1.001);
  }
});
