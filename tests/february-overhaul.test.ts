import * as T from 'three';
import type {Stage} from '../src/level/stage';
import {workbench} from '../src/themes/jan01-chapter';
import {februaryModel} from '../src/themes/february-models';
import test from 'node:test';
import assert from 'node:assert/strict';
import {februaryFields,exhibits} from '../content/february-field';
import {guideFor} from '../content/gate-help';
import {days} from '../content/registry';
import {modesFor} from '../content/daily-modes';
import {FieldRun} from '../src/templates/january-field';
import {JanuaryDefense} from '../src/templates/january-defense';
import {beginEncore,hint,createBoard,swap} from '../src/templates/mode-match';
import {februarySetting} from '../src/themes/february-landscape';
const month=exhibits.map((_,i)=>'02'+String(i+1).padStart(2,'0'));

test('February includes both extra stories, bilingual steps and a help route on all 176 entries',()=>{
 assert.equal(month.length,29);
 const ids=new Set<string>();
 for(const day of month){
  assert.equal(exhibits[+day-201].length,4);
  for(let i=1;i<=6;i++)assert.ok(februarySetting(day,i));
  for(const {id} of [...days[day].chapters,...modesFor(day)]){
    ids.add(id);
    const g=guideFor(id);assert.ok(g&&g.steps.length>=3&&g.repair,id);
    if(id.endsWith('defense')||id.endsWith('match'))continue;
    const spec=februaryFields[id];assert.ok(spec,id);
    for(const [action,zh,en] of spec.steps)assert.ok(action&&zh&&en,id);
    assert.equal(spec.steps.at(-1)![0],'finish');
  }
 }
 assert.equal(ids.size,176);
 assert.equal(Object.keys(februaryFields).length,118);
});

test('February 40 seeds, missed actions retain the stage, clone contact and manual finale required',()=>{
 for(const id of Object.keys(februaryFields))for(let seed=0;seed<40;seed++){
  const s=new FieldRun(id,seed);
  for(const [i,[a]] of s.spec.steps.entries()){
    assert.equal(s.index,i,id);
    const p=s.goal;
    assert.ok(Math.abs(p[0])<5&&Math.abs(p[1])<4);
    assert.equal(s.act('KeyF',[10,10],0,false,false,false),false);
    if(s.timed)for(let tick=0;!s.open&&tick<130;tick++)s.update(.025,p,false);
    if(a==='flat'||a==='surf'||a==='shield'){
      for(let k=0;k<180&&s.index===i;k++)s.update(.025,p,true);
    }else if(a==='pin'||a==='cast'){
      assert.ok(s.act('KeyG',[0,p[1]],0,false,false,false),id);
      assert.ok(!s.contact([5,6]));assert.ok(s.contact(p));
    }else if(a==='dash'){assert.ok(s.act('ShiftLeft',p,0,false,false,false));s.advance();}
    else {
      if(a==='finish')assert.equal(s.end,-1);
      assert.ok(s.act(a==='bounce'?'Space':a==='shot'||a==='beat'?'KeyJ':a==='recall'?'KeyX':'KeyF',p,.55,true,false,true),id);
    }
  }
  assert.equal(s.end,0,id);
 }
});

test('February 40 seeds, recommended setups complete all waves unaided',()=>{
 const failures=new Set<string>();
 for(const day of month)for(let i=0;i<40;i++){
  const s=new JanuaryDefense(day,String(i));
  for(let wave=0;wave<6;wave++){
   if(!s.arrange())break;
   s.start();
   for(let t=0;t<1200&&s.phase==='wave';t++)s.tick(.04);
  }
  if(!s.finish()||s.served!==57||s.errors)failures.add(day);
 }
 assert.deepEqual([...failures],[]);
});

test('February 40 boards per date, official and practice hint routes reach the encore',()=>{
 const failures=new Set<string>();
 for(const day of month)for(let i=0;i<40;i++){
  const seed=i?'practice-'+i:day+'-match-v1';
  const b=createBoard(day,seed);
  assert.deepEqual(b,createBoard(day,seed));
  for(let n=0;n<32&&b.moves&&b.stage<3;n++){
    const pair=hint(b);assert.ok(pair,day);
    assert.ok(swap(b,...pair),day);
  }
  if(b.stage!==3){failures.add(day);continue;}
  const remaining=b.moves;
  beginEncore(b,'replay');
  assert.equal(b.moves,remaining+3,day);
  const extra=hint(b);assert.ok(extra,day);assert.ok(swap(b,...extra),day);
 }
 assert.deepEqual([...failures],[]);
});

test('February exhibits keep all parts on the moving stand, including the mountain and the stele',()=>{
 let peak=0,peakLabel='';
 for(const day of month){
  const models=[...days[day].chapters.map(c=>februaryFields[c.id].model),...exhibits[+day-201]];
  for(const model of models){
   const b=workbench({scene:new T.Scene(),toon:(color:string)=>new T.MeshToonMaterial({color})} as unknown as Stage);
   const art=februaryModel(b,model,day);
   const label=day+' '+model;
   assert.equal(b.fixed.children.length,0,label);
   assert.equal(b.root.children.length,2,label);
   let draws=0;
   art.stand.traverse(child=>{
    if(child instanceof T.Mesh)draws+=Array.isArray(child.material)?child.geometry.groups.length:1;
   });
   if(draws>peak){peak=draws;peakLabel=label;}
   assert.ok(draws>0&&draws<=150,label+' '+draws);
   for(const t of [0,.5,1]){
    art.motion(4*t,t,t);
    const bounds=new T.Box3().setFromObject(art.stand);
    assert.ok(!bounds.isEmpty()&&Number.isFinite(bounds.getSize(new T.Vector3()).length()),label);
   }
  }
 }
 console.log('Largest February exhibit',peakLabel,peak,'mesh draws');
});
