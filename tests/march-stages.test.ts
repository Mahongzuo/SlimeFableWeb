import test from 'node:test';
import assert from 'node:assert/strict';
import {exhibits,marchModels} from '../content/march-stages';
import {MarchRun} from '../src/templates/march-stage';
import {guideFor} from '../content/gate-help';
import {days} from '../content/registry';
import {modesFor} from '../content/daily-modes';
import {JanuaryDefense} from '../src/templates/january-defense';
import {createBoard,hint,swap} from '../src/templates/mode-match';

const dates=Array.from({length:31},(_,i)=>'03'+String(i+1).padStart(2,'0'));
test('March has 186 main entrances and the extra March 28 chapter',()=>{
 const ids=dates.flatMap(day=>[...days[day].chapters,...modesFor(day)].map(s=>s.id)).sort();
 assert.equal(ids.length,187);assert.deepEqual(Object.keys(marchModels).sort(),ids);
 for(const id of ids){
  const help=guideFor(id);
  assert.ok(help&&help.steps.length>=3&&help.repair&&help.optional,id);
  if(!exhibits[id])continue;
  for(let seed=0;seed<40;seed++){
   const r=new MarchRun(id,seed);
   assert.equal(r.steps.length,r.points.length,id);
   for(const [move,zh,en] of r.steps){
    assert.ok(zh&&en&&r.key,id);
    assert.ok(r.target.every(n=>Math.abs(n)<4.5),id);
    assert.equal(r.move,move);
    if(r.timed){r.tick(1.4);assert.ok(r.ready);}
    assert.equal(r.end,-1);r.advance();
   }
   assert.equal(r.move,'finish');assert.equal(r.end,0);
  }
 }
});
test('March defense offers six winnable waves with the suggested towers alone',()=>{
 for(const day of dates)for(let n=0;n<40;n++){
  const g=new JanuaryDefense(day,'spring'+n);
  for(let i=0;i<6;i++){
   assert.ok(g.arrange(),day);assert.ok(g.start());
   for(let tick=0;tick<1300&&g.phase==='wave';tick++)g.tick(1/30);
   assert.equal(g.phase,i===5?'finale':'interval',day+' '+n+' '+i);
  }
  assert.ok(g.finish());
 }
});
test('March puzzle hints solve each of 40 seeds per day',()=>{
 for(const day of dates)for(let i=0;i<40;i++){
  const b=createBoard(day,'spring'+i);
  while(b.moves&&b.stage<3){
   const pair=hint(b);assert.ok(pair,day);assert.ok(swap(b,...pair));
  }
  assert.equal(b.stage,3,day+' '+i);
 }
});
