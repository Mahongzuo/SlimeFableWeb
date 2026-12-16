import test from 'node:test';
import assert from 'node:assert/strict';
import {bosses,broods,species} from '../src/invasion/book';
import {technique,repertoire,moveName} from '../src/invasion/techniques';
import {footprint,approachAllowed} from '../src/invasion/footprint';
import {Warning} from '../src/invasion/warning';
import {Unit} from '../src/invasion/battle';
import {Group,Vector3} from 'three';

test('all wild formations have usable multi-move rotations, timings and clearance',()=>{
  assert.equal(bosses.length,95);
  assert.equal(species.length,119);
  for(const boss of bosses){
    for(const id of [boss,...broods[boss]]){
      assert.ok(footprint(id,id===boss)>.3,id);
      const moves=new Set(['normal','chain','rage'].flatMap(phase=>repertoire(boss,id,phase as 'normal'|'chain'|'rage')));
      assert.ok(moves.size>=(id===boss?10:4),id);
      for(const k of moves){
        const t=technique(boss,id,k);
        assert.ok(t.motion&&t.style&&moveName(boss,id,k),id);
        assert.ok(t.beats.every((b,i)=>b>0&&b<1&&(!i||b>t.beats[i-1])));
        assert.ok(k===11?t.power===0:t.power>0);
        if(id!==boss)assert.ok(['E','Slash','Jump'].includes(t.motion));
      }
    }
  }
});
test('a hollow ring and rotated lane respect the actual preview footprint',()=>{
  const ring=new Warning([0,0,0],5,1.5,0,0,0xffaa00,0);
  const lane=new Warning([3,0,4],.5,0,3,Math.PI/2,0xffaa00,0);
  assert.ok(!ring.contains([0,0,0])&&ring.contains([2,0,0])&&!ring.contains([5.1,0,0]));
  assert.ok(lane.contains([5,0,4])&&!lane.contains([3,0,5]));
  ring.dispose();lane.dispose();
});
test('mantis and moth have clearance in pursuit, overlap permits only escape',()=>{
  const radius=footprint('mantis',true)+footprint('moth',false);
  assert.ok(radius>3);
  assert.equal(approachAllowed(3,0,4,0,0,0,radius),false);
  assert.equal(approachAllowed(2.2,0,2,0,0,0,radius),true);
  assert.equal(approachAllowed(1.8,0,2,0,0,0,radius),false);
});
test('glancing contacts cannot rapidly alternate locomotion or snap turns',()=>{
  const actor={root:new Group(),name:'Alert',play(n:string){this.name=n},tick(){}};
  const u=Object.assign(Object.create(Unit.prototype),{actor,id:'mantis',a:{slime:{position:[0,0,0]},boss:'mantis'},
    t:{position:[1,0,1]},balance:{exposed:0},running:false,gaitTime:0,yaw:0,lean:0});
  for(let i=0;i<180;i++){
    const before=u.yaw;
    u.face=i%2?Math.PI:-Math.PI;
    u.render(1/60,u.animation(1/60,!!(i%2)));
    assert.ok(Math.abs(before-u.yaw)<.12);
    assert.equal(actor.name,'Alert');
  }
});

test('field clearance includes the mantis heavy strike, spread moth and staggered long tail',()=>{
  assert.ok(footprint('mantis',true)>4*.92);
  assert.ok(footprint('moth',false)>1.99*.76);
  assert.ok(footprint('jinan',true)>4.95*.92);
});

test('a blocked rush slides around a larger body without reversing between adjacent frames',()=>{
  const distance=footprint('mantis',true)+footprint('hopper',false);
  const a={boss:'mantis',slime:{world:{support:()=>0,fluid:()=>null,cast:()=>false}}};
  const obstacle={p:[0,0,0],downTime:0,radius:footprint('mantis',true)};
  for(const fps of [24,30,60,120]){
    const u=Object.assign(Object.create(Unit.prototype),{a,id:'hopper',neighbours:[obstacle],
      t:{position:[0,0,distance+.01]},age:0,lastStep:-Infinity});
    let last:number|undefined,steps=0;
    for(let i=0;i<fps*3;i++){
      u.age+=1/fps;
      const [x,,z]=u.p;
      if(u.move([0,0,-1],2.35/fps)){
        const heading=Math.atan2(u.p[0]-x,u.p[2]-z);
        if(last!==undefined)assert.ok(Math.cos(heading-last)>0);
        last=heading;steps++;
      }else last=undefined;
      assert.ok(Math.hypot(u.p[0],u.p[2])>=distance-1e-6);
    }
    assert.ok(steps>fps);
  }
});

test('a narrow ledge cannot bounce the ground anchor between floors',()=>{
  const world={support:(_x:number,z:number)=>z>.01?1.18:0,fluid:()=>null,cast:()=>false};
  const u=Object.assign(Object.create(Unit.prototype),{a:{boss:'italy',slime:{world}},id:'finch',neighbours:[],
    t:{position:[0,0,0]},age:0,lastStep:-Infinity});
  for(let i=0;i<120;i++){
    u.age+=1/30;u.move([0,1.18,2],2.35/30);
    assert.equal(u.p[1],0);
  }
  world.support=()=>.12;
  u.age+=.5;
  assert.ok(u.move([0,.12,2],2.35/30));
  assert.equal(u.p[1],.12);
});

test('orbit rebase samples each offset on the new tangent plane',()=>{
  const support=(x:number,z:number)=>-(x*x+z*z)/50;
  const u=Object.assign(Object.create(Unit.prototype),{a:{slime:{world:{support}}},
    home:[1,0,0],t:{position:[-1,0,2]},floorY:0});
  u.translate(new Vector3(5,1,3));
  assert.deepEqual(u.home,[6,support(6,3),3]);
  assert.deepEqual(u.p,[4,support(4,5),5]);
  assert.equal(u.floorY,u.p[1]);
});

import {FieldSteps} from '../src/invasion/field-steps';

test('wild grounded legs hold alternate supports while strafing and turning, then release for attacks',()=>{
  const root=new Group(),model=new Group(),body=new Group();
  root.add(model);model.add(body);body.name='B';body.position.y=.8;
  function leg(side:number){
    const upper=new Group(),shin=new Group(),foot=new Group();
    upper.name='leg'+side+'_0';shin.name=upper.name+'k';foot.name=upper.name+'f';
    upper.position.x=.22*side;shin.position.set(0,-.32,.18);foot.position.set(0,-.38,-.18);
    body.add(upper);upper.add(shin);shin.add(foot);
    return foot;
  }
  const left=leg(1),right=leg(-1),steps=new FieldSteps(model);
  const at=(bone:Group)=>bone.getWorldPosition(new Vector3());
  const start=at(right);
  steps.update(root,'Alert',.02);
  for(let i=1;i<=5;i++){
    steps.restore();
    root.position.x=i*.033;root.rotation.y=i*.018;
    steps.update(root,'Run',.02);
    assert.ok(at(right).distanceTo(start)<.002);
  }
  assert.ok(at(left).y>start.y+.09);
  // A shift of the planetary origin must not interrupt the current swing.
  const frame=new Group();
  frame.position.set(-4,.1,7);
  frame.rotation.z=.23;
  const lifted=at(left);
  steps.restore();
  frame.attach(root);
  steps.update(root,'Run',.01);
  assert.ok(at(right).distanceTo(start)<.002);
  assert.ok(at(left).distanceTo(lifted)<.01);
  for(let i=0;i<10;i++){
    steps.restore();
    steps.update(root,'Alert',.01);
    assert.ok(at(right).distanceTo(start)<.002);
  }
  for(let i=0;i<20;i++){
    steps.restore();
    steps.update(root,'Alert',.01);
  }
  assert.ok(at(left).distanceTo(root.localToWorld(new Vector3(.22,.1,0)))<.002);
  steps.restore();
  const before=left.quaternion.clone();
  steps.update(root,'Slash',.02);
  assert.ok(before.angleTo(left.quaternion)<1e-6);
});
