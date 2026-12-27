import test from 'node:test';
import assert from 'node:assert/strict';
import {pages,exhibits} from '../content/august-journal';
import {augustGuide} from '../content/august-help';
import {days} from '../content/registry';
import {gatesFor,defaultEntry,gateContains} from '../src/game/mode-gates';
import {SummerRun,command,timed} from '../src/templates/august-journal';
import {JanuaryDefense} from '../src/templates/january-defense';
import {createBoard,hint,swap} from '../src/templates/mode-match';
import {elementForKey} from '../src/slime/elements';

test('八月六门 · 186 个入口、按步提示及存档兼容',()=>{
 const ids=new Set<string>();
 for(let n=1;n<=31;n++){
   const day=String(800+n).padStart(4,'0');
   const gates=gatesFor(days[day]);
   assert.equal(gates.length,6);
   for(const [g,gate] of gates.entries()){
     const id=g<2?days[day].chapters[g].id:defaultEntry(gate)!;
     assert.ok(gateContains(gate,id),day+' '+id);
     ids.add(id);assert.ok(augustGuide(id)?.steps.length,id);
     if(g===2||g===3||id==='0815-1920')continue;
     assert.equal(pages[id].model,exhibits[n-1][g]);
     assert.equal(pages[id].gate,g+1);
   }
 }
 assert.equal(ids.size,186);
 assert.equal(Object.keys(pages).length,123);
 assert.deepEqual(pages['0815-1985'].steps.map(s=>s.act),['cast','cast','gather','gather','gather','finish']);
 assert.equal(augustGuide('0815-shot'),undefined);
});
test('八月 · 路标、分身射程、属性键、错拍保护和亲手收尾，40 种子',()=>{
 for(const id of Object.keys(pages))for(let seed=0;seed<40;seed++){
   const r=new SummerRun(id,seed);
   if(r.page.alternate&&seed%2)assert.ok(r.switchRoute());
   for(const step of r.steps){
     assert.equal(step,r.step);
     assert.ok(r.goal.every(v=>Math.abs(v)<4),id);
     if(step.act==='cast')assert.ok(Math.abs(r.aim[0])<4.2&&Math.hypot(r.goal[0]-r.aim[0],r.goal[1]-r.aim[1])<3);
     if(step.element!==undefined)assert.equal(elementForKey(command(step)[0]),step.element);
     if(timed(step)){r.tick(4.3);assert.ok(r.ready);}
     assert.equal(r.end,-1);
     r.advance();
   }
   assert.equal(r.end,0);
 }
});
test('八月 · 只用推荐布防也能过六轮，失守可从当前轮继续',()=>{
 for(let d=801;d<=831;d++)for(let seed=0;seed<40;seed++){
   const day='0'+d,game=new JanuaryDefense(day,String(seed));
   for(let w=0;w<6;w++){
     assert.ok(game.arrange());assert.ok(game.start());
     for(let j=0;j<1400&&game.phase==='wave';j++)game.tick(1/30);
     assert.equal(game.phase,w===5?'finale':'interval',day+' seed '+seed+' wave '+w);
   }
   assert.ok(game.finish());
   if(seed===0){
     const failed=new JanuaryDefense(day,String(seed));
     for(let w=0;w<3;w++){
       if(w<2)failed.arrange();else failed.towers.forEach((_,i)=>failed.deploy(i,'remove'));
       failed.start();for(let j=0;j<1400&&failed.phase==='wave';j++)failed.tick(1/30);
     }
     assert.ok(failed.retryCorner());assert.ok(failed.arrange());assert.ok(failed.start());assert.equal(failed.wave,2);
   }
 }
});
test('八月 · 逐关按三消提示完成三幕，包括巴拿马运河，40 种子',()=>{
 for(let d=801;d<=831;d++)for(let seed=0;seed<40;seed++){
   const b=createBoard('0'+d,String(seed));
   while(b.moves>0&&b.stage<3){const pair=hint(b);assert.ok(pair);assert.ok(swap(b,...pair));}
   assert.equal(b.stage,3,d+' seed '+seed);
 }
});
