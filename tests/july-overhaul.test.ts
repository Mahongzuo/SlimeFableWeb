import test from 'node:test';
import assert from 'node:assert/strict';
import {days} from '../content/registry';
import {julyPage,julyModel,moves} from '../content/july-book';
import {JulyRun} from '../src/templates/july-field';
import {JanuaryDefense} from '../src/templates/january-defense';
import {createBoard,hint,swap} from '../src/templates/mode-match';
import {julyGuide} from '../content/july-help';
import {setLocale} from '../src/i18n/locale';
import {julySculpture} from '../src/themes/july-models';
import {workbench} from '../src/themes/jan01-chapter';
import type {Stage} from '../src/level/stage';
import * as T from 'three';
const month=Array.from({length:31},(_,i)=>String(i+701).padStart(4,'0'));
test('July builds every miniature, exercises its finale and checks both help languages',()=>{
 const colors=new Map<string,T.MeshToonMaterial>();
 const stage={scene:new T.Scene(),toon:(color:string)=>{
   if(!colors.has(color))colors.set(color,new T.MeshToonMaterial({color}));
   return colors.get(color);
 }} as unknown as Stage;
 let total=0;
 for(const day of month){
   const ids=[...days[day].chapters.map(c=>c.id),...['defense','match','skirmish','rpg'].map(k=>day+'-'+k)];
   ids.forEach((id,i)=>{
     for(const locale of ['zh-CN','en'] as const){
       setLocale(locale);
       for(const guard of [false,true]){
         const guide=julyGuide(id,guard)!;
         assert.ok(guide.steps.length>=3&&guide.repair&&guide.optional,id);
         if(locale==='en')assert.doesNotMatch(JSON.stringify(guide),/[一-龥]/,id);
       }
     }
     const b=workbench(stage),art=julySculpture(b,day,i+1);
     let meshes=0;
     art.stand.traverse(o=>{if(o instanceof T.Mesh)meshes++;});
     assert.ok(meshes>0&&meshes<=60,id);
     for(const progress of [0,.5,1]){
       art.motion(2.1,progress,.12);
       const bounds=new T.Box3().setFromObject(art.stand);
       assert.ok(!bounds.isEmpty()&&bounds.getSize(new T.Vector3()).length()<26,id);
     }
     b.root.removeFromParent();total++;
   });
 }
 setLocale('zh-CN');
 assert.equal(total,186);
});
test('July routes have reachable pads, require a real hit, and end only on F',()=>{
 for(const day of month){
  const ids=[...days[day].chapters.map(c=>c.id),day+'-skirmish',day+'-rpg'];
  assert.equal(ids.length,4);
  for(let i=1;i<=6;i++)assert.ok(julyModel(day,i));
  for(const id of ids)for(let seed=0;seed<40;seed++){
    const s=new JulyRun(id,seed);assert.ok(julyPage(id));
    if(seed%3===0)s.press('KeyQ',s.goal);
    for(const a of s.page.actions){
      assert.ok(s.page.steps[s.index]?.[0],id);
      assert.equal(s.action,a);assert.equal(s.end,-1);
      const p=s.goal;
      assert.ok(Math.abs(p[0])<3&&Math.abs(p[1])<4);
      assert.equal(s.press(moves[a][2],[5,4]),false);
      if(s.timed){
        while(s.open)s.tick(.05,false,false,[]);
        assert.equal(s.press(moves[a][2],p),false);
        while(!s.open)s.tick(.05,false,false,[]);
      }
      if(a==='g'){
        assert.ok(Math.hypot(p[0]-s.pad()[0],p[1]-s.pad()[1])<4.1);
        assert.ok(s.press('KeyG',p));assert.equal(s.tick(3,false,false,[p]),false);
      }
      assert.ok(s.press(moves[a][2],p));
      for(let k=0;k<65&&s.busy;k++)s.tick(.05,true,true,[s.pad()]);
    }
    assert.equal(s.end,0);
  }
 }
});
test('July suggested defense serves all six waves without mandatory support',()=>{
 const failed=new Set<string>();
 for(const day of month)for(let i=0;i<40;i++){
  const game=new JanuaryDefense(day,String(i));
  for(let wave=0;wave<6;wave++){
   assert.ok(game.arrange());assert.ok(game.start());
   for(let k=0;k<1400&&game.phase==='wave';k++)game.tick(1/30);
   if(game.phase==='lost'){failed.add(day);break;}
  }
  if(!failed.has(day))assert.ok(game.finish());
 }
 assert.deepEqual([...failed],[]);
});
test('July board demos reach all three displays',()=>{
 // january-match.test.ts already plays all 364 dates with 40 seeds in npm test.
 // JULY_SWEEP=1 also exercises July alone with the independent numeric practice seeds.
 const samples=process.env.JULY_SWEEP==='1'?40:1;
 const failed:Record<string,number>={};
 for(const day of month)for(let i=0;i<samples;i++){
  const b=createBoard(day,i?String(i):day+'-match-v1');
  for(let k=0;k<60&&b.stage<3&&b.moves;k++){
    const pair=hint(b);assert.ok(pair);assert.ok(swap(b,...pair));
  }
  if(b.stage!==3)failed[day]=(failed[day]??0)+1;
 }
 assert.deepEqual(failed,{});
});
