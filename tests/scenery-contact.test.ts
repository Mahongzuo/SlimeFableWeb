import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createWorld} from '../src/slime/world';
import {SceneryContact} from '../src/slime/scenery-contact';
import {CombatImpact} from '../src/slime/combat-impact';
import type {Vec} from '../src/slime/types';

function setup(){
  const world=createWorld({boxes:[],surfaces:[{min:[-30,-30],max:[30,30],height:0}]});
  const points:Vec[]=[];
  const contact=new SceneryContact(world,p=>points.push(p));
  function add(z:number,height=2){
    world.boxes.push({name:'post',min:[-.18,0,z],max:[.18,height,z+.2]});world.refreshBoxes();
  }
  return {contact,points,add,world};
}
const origin:Vec=[0,0,0];
test('常规采样之间的细柱仍会被扇形和范围攻击命中，移走后不再反馈',()=>{
  const {contact,points,world}=setup();
  world.boxes.push({name:'thin',min:[.77,0,3.94],max:[.83,2,4.06],yaw:.4});
  world.refreshBoxes();contact.fan(origin,0,5,1,0);contact.area(origin,5,0);
  assert.equal(points.length,2);
  world.boxes.pop();world.refreshBoxes();contact.area(origin,5,0);assert.equal(points.length,2);
});
test('空挥、背后和够不到的碰撞体无反馈，低矮物件在迎击面闪光',()=>{
  const {contact,points,add}=setup();
  contact.area(origin,5,0);add(-1);add(4);contact.fan(origin,0,2,1,0);
  assert.equal(points.length,0);
  add(1,.37);contact.fan(origin,0,2,1,0);
  assert.equal(points.length,1);assert.ok(points[0][2]>.8&&points[0][2]<1&&points[0][1]<.37);
  add(1.5);contact.line(origin,[0,0,5],0);
  assert.ok(points[1][2]>1.3&&points[1][2]<1.5);
});
test('波面到达才触发，同一波不重复，借招飞行物跨帧扫过首个障碍',()=>{
  const {contact,points,add}=setup();add(2);add(4);
  const key={};
  for(const r of [.1,1])contact.wave(key,origin,6,r,false,0);
  assert.equal(points.length,0);
  for(const r of [2,3,6])contact.wave(key,origin,6,r,false,0);
  assert.equal(points.length,1);
  const shot={shape:'shot',x:0,z:0,yaw:0,age:.3,speed:10,radius:.1};
  contact.learned(shot,-.1,0,1);shot.age=.5;contact.learned(shot,.3,0,1);
  assert.equal(points.length,2);assert.ok(points.every(p=>p[2]<2));
});
test('场景反馈合并相邻接触、播放轻碰音、无停帧，复用普通命中时清掉光圈',()=>{
  const {world}=setup(),scene=new T.Scene(),sounds:string[]=[];
  const fx=new CombatImpact(scene,c=>sounds.push(c.weight));
  assert.ok(fx.scenery(origin,0,true,[0,0,1]));
  assert.equal(fx.scenery([.1,0,0],0,true,[0,0,1]),false);
  const ring=scene.getObjectByName('scenery-contact')!;
  assert.ok(ring.visible&&ring.parent!.visible);assert.equal(fx.attackHoldRemaining(),0);
  fx.render(new T.PerspectiveCamera(),world,()=>{},true);assert.deepEqual(sounds,['contact']);
  fx.step(.25);assert.equal(ring.parent!.visible,false);
  fx.hit('contact',0,origin);assert.equal(ring.visible,false);
  fx.dispose();assert.equal(scene.children.length,0);
});
