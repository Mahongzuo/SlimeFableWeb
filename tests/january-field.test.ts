import test from 'node:test';
import assert from 'node:assert/strict';
import {fields} from '../content/january-field';
import {FieldRun,range,type Point} from '../src/templates/january-field';
import {JanuaryDefense} from '../src/templates/january-defense';
import {days} from '../content/registry';
import {gatesFor} from '../src/game/mode-gates';
import {guideFor} from '../content/gate-help';
import {januarySetting} from '../src/themes/january-landscape';

test('全月 190 个入口可查阅分步攻略，43 章与 51 个动作场均有场景',()=>{
 const ids=new Set<string>();
 for(let day=101;day<=131;day++){
   const key='0'+day;
   for(let i=1;i<=6;i++)assert.ok(januarySetting(key,i));
   for(const g of gatesFor(days[key])){
     assert.ok(g);
     for(const e of g.type==='story'?[...g.stories,...g.archive]:[g.challenge,...g.additional??[]]){
       assert.ok(e);ids.add(e.id);const help=guideFor(e.id);
       assert.ok(help&&help.steps.length>=3&&help.repair,e.id);
     }
   }
 }
 assert.equal(ids.size,190);
 assert.equal(Object.keys(fields).length,94);
 for(const id of Object.keys(fields))assert.ok(ids.has(id)&&fields[id].model,id);
});
test('一月自由移动场四十种子依次操作，两轮换侧，错误操作不推进，必须亲手收尾',()=>{
 for(const id of Object.keys(fields))for(let seed=0;seed<40;seed++){
   const r=new FieldRun(id,seed);
   for(const [index,[a]] of r.spec.steps.entries()){
     assert.equal(r.index,index,id);
     const p=r.goal;
     assert.ok(Math.abs(p[0])<5&&Math.abs(p[1])<4);
     r.act('KeyF',[8,8],0,false,false,false);assert.equal(r.index,index);
     if(r.timed)for(let n=0;!r.open&&n<135;n++)r.update(.025,p,false);
     switch(a){
       case 'pin':case 'cast':{
         const from:Point=a==='pin'?[0,p[1]]:p;
         assert.ok(range(from,r.point())<4.1);
         assert.ok(r.act('KeyG',from,0,false,false,false));
         assert.ok(!r.contact([9,9]));assert.ok(r.contact(r.point()));break;
       }
       case 'flat':case 'shield':case 'slide':
         for(let i=0;i<200&&r.index===index;i++)r.update(.025,r.goal,true);break;
       case 'dash':assert.ok(r.act('ShiftLeft',p,0,false,false,false));r.advance();break;
       case 'glide':assert.ok(r.act('KeyJ',p,.9,true,false,false));r.advance();break;
       case 'recall':assert.ok(r.act('KeyX',p,0,false,false,false));break;
       case 'jump':case 'beat':case 'shot':assert.ok(r.act('KeyJ',p,.9,true,false,false));break;
       case 'finish':assert.equal(r.end,-1);
       default:assert.ok(r.act('KeyF',p,.65,false,false,true));
     }
   }
   assert.equal(r.end,0,id);
 }
});
test('水风增幅冷却和四种支援必须命中实际对象',()=>{
 for(const day of ['0111','0112','0116','0118']){
   const g=new JanuaryDefense(day,'test');
   g.deploy(0,'water');g.start();assert.ok(g.amplify(0));assert.ok(!g.amplify(0));g.deploy(0,'remove');
   for(let i=0;i<180&&!g.previewHits();i++)g.tick(.025);
   assert.ok(g.previewHits(),day);assert.ok(g.assist());assert.equal(g.previewHits(),0);
   assert.equal(g.assist(),false);
 }
});
