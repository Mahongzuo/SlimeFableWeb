import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { freshLife } from '../src/life/state';
import { ensureDailyRoutine, ROUTINE_TASK_POOL } from '../src/life/daily-routine';
import { CRITTER_KINDS } from '../src/life/critters';
import { ecologyById } from '../src/home/ecology/catalog';
import { gardenSolidProps } from '../src/home/garden-regions';
import { propCollisionParts } from '../src/home/build-catalog';
import { createWorld } from '../src/slime/world';
import { inlandSurfaces } from '../src/world/map';
import { substrate } from '../src/world/snow/ground';
import { grid, detail } from '../src/world/snow/surface';
import { SnowRuntime } from '../src/world/snow/runtime';
import { key } from '../src/world/snow/field';

test('windmill slopes keep their triangles at every detail, but not across deck walls',()=>{
  const w=createWorld({surfaces:inlandSurfaces(),boxes:[]});
  let steep=0;
  for(let i=4;i<=9;i++)for(let j=17;j<=20;j++){
    const tile=substrate(w,{id:'home'},i,j);
    for(const n of [12,...Object.values(detail).map(v=>v[1])]){
      const {index,position}=grid(tile,n);
      assert.equal(index.length,n*n*6);
      for(let k=0;k<position.length;k+=3){
        const x=position[k],z=position[k+2],y=position[k+1];
        assert.ok(Math.abs(w.terrain(x,z)!-y)<.00002);
        if(n===12&&k%39&&Math.abs(position[k-2]-y)>.118)steep++;
      }
    }
  }
  assert.ok(steep>100);
  const south=grid(substrate(w,{id:'home'},7,17),48),north=grid(substrate(w,{id:'home'},7,18),12);
  for(let i=0;i<=12;i++){
    const j=3*(48*49+4*i);
    assert.deepEqual(south.normal!.slice(j,j+3),north.normal!.slice(i*3,i*3+3));
  }
  w.boxes.push({name:'deck',min:[18,2,54],max:[19,4,55]});w.refreshBoxes();
  const {index,position}=grid(substrate(w,{id:'home'},6,18),12);
  for(let k=0;k<index.length;k+=3){
    const heights=index.slice(k,k+3).map(i=>position[3*i+1]);
    assert.ok(Math.max(...heights)-Math.min(...heights)<1);
  }
});

test('the two lake stone groups have low individual supports, no wall at twig height',()=>{
  const props=gardenSolidProps().filter(p=>p.id.startsWith('native-lake-waterside-shore-stones'));
  assert.equal(props.length,2);
  for(const prop of props){
    const boxes=propCollisionParts(prop),w=createWorld({boxes,surfaces:inlandSurfaces()});
    assert.equal(boxes.length,6);
    assert.equal(w.cast([prop.x-1.3,prop.y+.4,prop.z],[prop.x+1.3,prop.y+.4,prop.z],.02),null);
    for(const b of boxes){
      const x=(b.min[0]+b.max[0])/2,z=(b.min[2]+b.max[2])/2;
      assert.ok(b.max[1]-prop.y<=.28&&!b.camera&&!b.climbable);
      assert.ok(w.support(x,z)!>=b.max[1]);
    }
  }
});

test('retired park task never rolls and same-day migration preserves rewards',()=>{
  assert.ok(!ROUTINE_TASK_POOL.some(t=>t.kind==='park_rings'));
  for(const done of [true,false]){
    const life=freshLife(),day='2026-12-15',state=ensureDailyRoutine(life,day);
    const task=state.tasks[0],id=task.id;
    Object.assign(task,{kind:'park_rings',done,progress:+done});
    ensureDailyRoutine(life,day);
    assert.equal(task.kind,'sport_match');
    assert.equal(task.done,done);assert.equal(task.id,id);assert.equal(task.progress,+done);
  }
});

test('both ladybugs walk and real fliers keep their flight behavior',()=>{
  assert.equal(ecologyById.get('ladybug')?.motion,'land');
  assert.equal(CRITTER_KINDS.find(s=>s.id==='critter-ladybug')?.fly,undefined);
  assert.equal(ecologyById.get('wasp')?.motion,'fly');
  assert.ok(CRITTER_KINDS.find(s=>s.id==='critter-dragonfly')?.fly);
});

test('nearby footfalls alternate, join across snow tiles and never connect teleports',()=>{
  const w=createWorld({surfaces:[{min:[-30,-30],max:[30,30],height:2}],boxes:[]});
  const q=new SnowRuntime(),animal={};
  const actor={world:w,position:[0,2,0],grounded:false,velocity:[0,0,0],
    decals:{snowEpoch:0,snowSequence:1,snowContacts:[]},syncSnow:()=>{}} as unknown as Parameters<SnowRuntime['tick']>[0];
  const config={district:{id:'home'},parent:new Scene(),preset:'high' as const,cover:1,flying:false,crunch:()=>{}};
  q.tick(actor,.04,config);
  const step=(x:number)=>q.footstep(animal,x,1,.65);
  step(-.4);step(-.4);step(0);step(.35);step(2.8);
  const left=q.field.tiles.get(key(-1,0))!.pressure!,right=q.field.tiles.get(0)!.pressure!;
  assert.ok(left&&right);
  for(let j=0;j<=60;j++)assert.equal(left[j*61+60],right[j*61]);
  assert.ok(right[22*61]>20&&right[18*61+7]>20);
  assert.ok(right[20*61+30]===0&&right[18*61+56]===0);
  assert.equal(q.depth(0,1,5),0);
  assert.ok(q.depth(0,1,2)>.12);
  q.tick(actor,73,config);
  assert.equal(q.field.tiles.get(0)!.pressure,undefined);
  q.clear(actor);
  assert.equal(q.depth(0,1,2),0);
});
