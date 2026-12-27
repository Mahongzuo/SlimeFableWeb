import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {days} from '../content/registry';
import {gatesFor,defaultEntry} from '../src/game/mode-gates';
import {octoberGuide} from '../content/october-guide';
import {RITE_HINT,RITE_ELEMENT} from '../src/templates/folio';
import {elementShortcut} from '../src/slime/elements';
import {autumn,octoberModels} from '../src/themes/october';
import {JanuaryDefense} from '../src/templates/january-defense';
import {createBoard,swap,hint} from '../src/templates/mode-match';
import {ArenaEncounter,rpgConfigFor} from '../src/templates/january-rpg';
import {buildCourse,openTarget,laneAt} from '../src/templates/january-skirmish';
const dates=Array.from({length:31},(_,i)=>String(1001+i));
test('October • every door has a live guide and a finite, instanced miniature',()=>{
 const mat=new T.MeshBasicMaterial();
 assert.equal(new Set(octoberModels).size,31);
 for(const day of dates){
   const gates=gatesFor(days[day]);assert.equal(gates.length,6);
   for(const [i,g] of gates.entries()){
     const id=defaultEntry(g)!;
     assert.ok(octoberGuide(id)?.steps.length!>=3,id);
     const scene=new T.Scene();
     const tick=autumn({scene,toon:()=>mat} as any,day,i+1,0,0,0,1,6,178);
     for(const time of [0,1,3]){tick(time,time*2);scene.updateMatrixWorld();}
     let draws=0;scene.traverse(o=>{
       if(!(o instanceof T.InstancedMesh))return;
       draws++;assert.ok(o.instanceMatrix.array.every(Number.isFinite),id);
       assert.ok(o.matrixWorld.elements.every(Number.isFinite),id);
     });
     assert.ok(draws>8&&draws<46,id+' '+draws);
   }
 }
 for(const k of Object.keys(RITE_ELEMENT) as Array<keyof typeof RITE_ELEMENT>)assert.match(RITE_HINT[k],new RegExp('按 '+elementShortcut(RITE_ELEMENT[k])));
});
test('October • follow the suggested pads through all waves with no support',()=>{
 for(const day of dates)for(const seed of [day+'-defense-v1','practice']){
   const g=new JanuaryDefense(day,seed);
   for(let i=0;i<6;i++){
     assert.ok(g.arrange());assert.ok(g.start());
     for(let t=0;t<1800&&g.phase==='wave';t++)g.tick(1/30);
     assert.equal(g.phase,i===5?'finale':'interval',day+' '+i+' errors '+g.errors);
   }
   assert.ok(g.finish());
 }
});
test('October • daily boards finish with the displayed moves',()=>{
 const lost:string[]=[];
 for(const day of dates){
   const b=createBoard(day,day+'-match-v1');
   while(b.stage<3&&b.moves>0){
     const m=hint(b);assert.ok(m,day);assert.ok(swap(b,...m));
   }
   if(b.stage!==3)lost.push(day);
 }
 assert.deepEqual(lost,[]);
});
test('October • either fork unlocks both targets and either arena route can close',()=>{
 for(const day of dates)for(const side of [-1,1] as const){
   if(day!=='1021'){
     const course=buildCourse(day,day);
     const lane=laneAt(course,[side*course.tiles[0].width,0,course.tiles[0].depth*.85]);
     assert.equal(lane,side,day);
     const done=new Set<number>();
     for(const target of [0,1,2,3]){assert.ok(openTarget(target,done,new Set([side])));done.add(target);}
   }
   const config=rpgConfigFor(day),b=new ArenaEncounter(config.arena,day,config);
   assert.ok(b.interact(b.layout.warm));assert.ok(b.interact(b.layout.branches[side<0?0:1]));
   while(b.phase==='duel'){
     b.advance(b.duration*.8,b.safeSpot,false,false);
     assert.ok(b.strike(b.safeSpot,{guard:side<0,airborne:side>0,dashing:side<0}));
   }
   assert.ok(b.interact(b.finaleSpot));assert.equal(b.phase,'curtain');
 }
});
