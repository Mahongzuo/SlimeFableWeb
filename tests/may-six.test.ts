import test from 'node:test';
import assert from 'node:assert/strict';
import {days} from '../content/registry';
import {modesFor} from '../content/daily-modes';
import {mayGates,mayVerb} from '../content/may-six';
import {mayGuide as guideFor} from '../content/may-help';
import {JanuaryDefense} from '../src/templates/january-defense';
import {beginEncore,createBoard,hint,swap} from '../src/templates/mode-match';
import {MayRun} from '../src/templates/may-field';

const dates=Array.from({length:31},(_,i)=>String(501+i).padStart(4,'0'));
test('May • 186 entrances have guidance and match the registered dates',()=>{
 assert.equal(Object.keys(mayGates).length,186);
 for(const date of dates){
   const entries=[...days[date].chapters,...modesFor(date)];
   assert.equal(entries.length,6);
   entries.forEach(({id},i)=>{
     const spec=mayGates[id]!,guide=guideFor(id)!;
     assert.equal(spec.gate,i+1,id);
     assert.ok(guide.steps.length>=3&&guide.repair&&guide.optional,id);
     if(i<2)assert.deepEqual(days[date].chapters[i].steps,spec.actions.map(a=>mayVerb(spec,a)[0]));
   });
 }
});
test('May • both routes, contact gates, mistakes and manual finales across 40 seeds',()=>{
 for(const s of Object.values(mayGates))if(s?.actions.length)for(let i=0;i<40;i++){
   const run=new MayRun(s,String(i));
   for(const a of s.actions){
     assert.equal(run.begin(a,[9,9]),false);
     assert.equal(run.begin(a==='choose'?i%2?'jump':'press':a,run.point),true);
     assert.equal(run.begin(a,run.point),false);
     if(['cast','press','jump'].includes(a)){
       run.tick(.05,false);assert.equal(run.busy,a);
     }
     if(a==='cast'){
       const [x,z]=run.beacon;
       assert.ok(Math.abs(x)<5&&z>-5);
     }
     for(let k=0;k<50&&run.busy;k++)run.tick(.05,true);
     if(a!=='finish')assert.ok(run.end<0);
   }
   assert.equal(run.end,0);
   if(s.gate===6)assert.equal(run.lane,i%2?-1:1);
 }
});
test('May • missed bridge shot keeps the retry prompt and resumes at the same lamp',()=>{
 const r=new MayRun(mayGates['0501-2008']!,'bridge');
 assert.ok(r.begin('jump',r.point));r.tick(.1,true);
 assert.ok(r.begin('cast',r.point));r.tick(2.3,false);assert.equal(r.busy,'cast');
 r.tick(1.3,false,true);assert.equal(r.busy,'cast');
 r.tick(.1,false);r.tick(8,false);
 assert.ok(r.retry);assert.equal(r.action,'cast');assert.equal(r.index,1);
 assert.ok(r.begin('cast',r.point));r.tick(.5,true);
 assert.equal(r.retry,false);assert.equal(r.index,2);
});
test('May • all recommended placements work without support and retry retains completed waves',()=>{
 const lost:string[]=[];
 for(const day of dates)for(let i=0;i<40;i++){
   const g=new JanuaryDefense(day,i?String(i):day+'-defense-v1');
   for(let w=0;w<6;w++){
     assert.ok(g.arrange(),day);assert.ok(g.start());
     for(let frame=0;frame<1500&&g.phase==='wave';frame++)g.tick(1/30);
     if(g.phase==='lost'){lost.push(day+'-'+i+'-'+w);break;}
   }
   if(g.phase!=='lost'){assert.equal(g.phase,'finale');assert.ok(g.finish());}
 }
 assert.equal(lost.length,0,lost.slice(0,12).join(','));
 const g=new JanuaryDefense('0501','test');
 g.arrange();g.start();while(g.phase==='wave')g.tick(1/30);
 g.towers.forEach((_,i)=>g.deploy(i,'remove'));g.start();while(g.phase==='wave')g.tick(1/30);
 assert.ok(g.retryCorner());assert.equal(g.steps,1);
});
test('May • numbered suggestions solve daily, practice and encore boards',()=>{
 const seeds=Array.from({length:39},(_,i)=>String(i+1));
 for(const day of dates)for(const seed of [day+'-match-v1',...seeds,...seeds.map(s=>'practice-'+s)]){
   const b=createBoard(day,seed);
   while(b.stage<3&&b.moves>0){
     const pair=hint(b);assert.ok(pair,day);assert.ok(swap(b,...pair));
   }
   assert.equal(b.stage,3,day+' '+seed);
   const left=b.moves;beginEncore(b,'replay');assert.equal(b.moves,left+3);
   const extra=hint(b);assert.ok(extra,day+' '+seed);assert.ok(swap(b,...extra));
 }
});
