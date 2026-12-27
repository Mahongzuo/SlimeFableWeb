import test from 'node:test';
import assert from 'node:assert/strict';
import {atlasLevels} from '../content/atlas';
import {abilityLevels} from '../content/ability';
import {septemberModels,septemberRoute,keys} from '../content/september-book';
import {SeptemberRun} from '../src/templates/september-field';
import {guideFor} from '../content/gate-help';
import {JanuaryDefense} from '../src/templates/january-defense';
import {createBoard,swap,hint} from '../src/templates/mode-match';

const days=Array.from({length:30},(_,i)=>String(901+i).padStart(4,'0'));
const ids=[...atlasLevels,...abilityLevels].filter(l=>l.id.startsWith('09')).map(l=>l.id)
  .concat(days.flatMap(day=>['skirmish','rpg'].map(type=>day+'-'+type)));
test('September calendar has 180 models and F1 routes',()=>{
 const all=[...ids,...days.flatMap(day=>[day+'-defense',day+'-match'])];
 assert.equal(new Set(all).size,180);
 assert.equal(septemberModels.flat().length,180);
 for(const id of all){
   const h=guideFor(id);assert.ok(h&&h.steps.length>=3&&h.optional&&h.repair,id);
 }
});
test('September field routes, timing recovery and manual ending for 40 seeds',()=>{
 for(const id of ids)for(let seed=0;seed<40;seed++){
   const route=septemberRoute(id)!;
   const s=new SeptemberRun(route,String(seed));
   assert.equal(s.points.length,s.route.steps.length);
   for(const a of route.steps){
     const [x,z]=s.goal;
     assert.ok(Math.abs(x)<3&&Math.abs(z)<4);
     assert.equal(s.press(keys[a],5,6),false);
     assert.equal(s.end,-1);
     if(!s.ready){assert.ok(!s.press(keys[a],x,z));assert.ok(s.retry);}
     assert.equal(s.action,a);assert.ok(s.press(keys[a],x,z),id);
     assert.ok(!s.press(keys[a],x,z));
     s.tick(1);
   }
   assert.equal(s.end,0);
   if(route.gate===6)assert.equal(s.seals,2);
 }
});
test('September suggested setup for 40 seeds and guided opening pairs',()=>{
 const fails:string[]=[];
 for(const day of days)for(let i=0;i<40;i++){
   const seed=String(i);
   const g=new JanuaryDefense(day,seed);
   for(let wave=0;wave<6;wave++){
     assert.ok(g.arrange());assert.ok(g.start());
     for(let t=0;t<1800&&g.phase==='wave';t++)g.tick(1/30);
     if(g.phase==='lost')break;
   }
   if(g.phase!=='finale')fails.push(day+'-defense:'+seed);
   // january-match.test.ts already exercises the full 40-seed set for every date.
   // Run the additional numeric practice seeds only during the monthly review.
   if(i && !process.env.SEPTEMBER_FULL)continue;
   const b=createBoard(day,seed);
   for(let turn=0;turn<32&&b.moves>0&&b.stage<3;turn++){
     const pair=hint(b);assert.ok(pair);assert.ok(swap(b,pair[0],pair[1]));
   }
   if(b.stage!==3)fails.push(day+'-match:'+seed);
 }
 assert.equal(fails.length,0,fails.slice(0,20).join(', '));
});
