import assert from 'node:assert/strict';
import test from 'node:test';
import {registerInstructions} from '../src/level/december-instructions';
import {hasPhrase} from '../src/i18n/locale';
import {JanuaryDefense} from '../src/templates/january-defense';
import {MonthendRun,monthendChapters} from '../src/templates/monthend-chapters';
import {YearendRun,yearendChapters} from '../src/templates/yearend-chapters';
import {chapterCue} from '../src/level/december-guide';
import {decemberDay} from '../src/themes/december-landscape';

test('Only the last thirteen December dates opt in',()=>{
 assert.deepEqual(['1218','1219','1225','1231','1232','0101','1120'].filter(decemberDay),['1219','1225','1231']);
});
test('Relocation preserves charges, cooldown and the occupied destination',()=>{
 const g=new JanuaryDefense('1229','a');
 g.deploy(0,'wind');g.deploy(1,'water');g.deploy(2,'water');
 assert.equal(g.relocate(0,1),false);assert.equal(g.relocate(0,-1),false);
 g.towers[0]!.cooldown=.63;
 assert.ok(g.relocate(0,3));assert.equal(g.charges,0);
 assert.equal(g.towers[0],null);assert.equal(g.towers[3]?.kind,'wind');assert.equal(g.towers[3]?.cooldown,.63);
 assert.equal(g.control?.focus,3);
});
test('Control previews match execution without consuming packets or switching sides',()=>{
 for(let d=1219;d<=1231;d++){
   const g=new JanuaryDefense(String(d),'control');
   g.start();
   for(let n=0;n<150;n++)g.tick(.04);
   const before=JSON.stringify(g),hits=g.previewHits(),prior=g.control!.hits;
   assert.equal(JSON.stringify(g),before);
   assert.ok(g.operate());assert.equal(g.control!.hits-prior,hits);assert.equal(g.previewHits(),0);
 }
});
test('26 chapter starts and manual finishes point at the actual interactions',()=>{
 const runs=[...Object.keys(monthendChapters).map(id=>new MonthendRun(id,23,8)),...Object.keys(yearendChapters).filter(id=>decemberDay(id.slice(0,4))).map(id=>new YearendRun(id,23,8))];
 assert.equal(runs.length,26);
 for(const s of runs){
   registerInstructions(s);
   for(const text of [...s.spec.tasks.flat(),s.spec.last,s.spec.finishHelp])assert.ok(hasPhrase(text),s.id+' '+text);
   const [x,z]=s.goal,cue=chapterCue(s,[x,0,z],false);
   assert.deepEqual(cue.point,s.goal,s.id);
   if(s.spec.pin)assert.equal(cue.key,'G');
   if(s.alternative){const [a,b]=s.alternative;assert.deepEqual(chapterCue(s,[a,0,b],false).point,s.alternative);}
   s.step=s.spec.tasks.length;
   assert.deepEqual(chapterCue(s,[0,0,0],false),{point:s.spec.finish,key:'F'});
 }
});
test('All three countdown bands follow the mechanism and braking prompt',()=>{
 const s=new MonthendRun('1231-1907',6,8);s.act(...s.goal,false);
 for(let i=0;i<3;i++){
   s.meter=s.targetMark;
   const cue=chapterCue(s,[0,0,0],false);
   assert.equal(cue.ready,true);assert.equal(cue.key,i===2?'C':'F');
   s.flat=true;s.act(...s.goal,false);s.flat=false;
 }
 assert.ok(s.ready);
});
