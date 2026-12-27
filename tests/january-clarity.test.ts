import test from 'node:test';
import assert from 'node:assert/strict';
import {JanuaryDefense} from '../src/templates/january-defense';
import {approach,markerText} from '../src/level/january-cue';
import {InstrumentPlay,instruments} from '../src/templates/season-instruments';
import {setLocale} from '../src/i18n/locale';
import {FieldRun} from '../src/templates/january-field';
import {fields} from '../content/january-field';
import {ThrowClock} from '../src/templates/january-flight-clock';
import {COIN,HOLE,RAINBOW,colour,createBoard,legalMoves} from '../src/templates/mode-match';

test('一月三消示范与整行整列扫描一致，棋盘边缘不能隔行相连',()=>{
 for(let day=101;day<=131;day++){
   const b=createBoard('0'+day,'edges'),cells=b.cells;
   const line=(i:number)=>{
     const tone=colour(cells[i]);
     if(tone<0)return false;
     for(const stride of [1,8]){
       let count=1;
       for(const step of [-stride,stride]){
         for(let j=i+step;j>=0&&j<64&&(stride===8||j>>3===i>>3)&&colour(cells[j])===tone;j+=step)count++;
       }
       if(count>=3)return true;
     }
     return false;
   };
   const expected:number[][]=[];
   for(let a=0;a<64;a++)for(const c of [a+1,a+8]){
     if(c>=64||c===a+1&&c%8===0)continue;
     const x=cells[a],y=cells[c];
     if(x===HOLE||y===HOLE)continue;
     cells[a]=y;cells[c]=x;
     const valid=x===COIN||y===COIN?c===a+1:x===RAINBOW||y===RAINBOW||x>=6&&y>=6
       ||colour(x)!==colour(y)&&(line(a)||line(c));
     cells[a]=x;cells[c]=y;
     if(valid)expected.push([a,c]);
   }
   assert.deepEqual(legalMoves(b),expected,b.day);
 }
});

test('等待新分身实际飞行，旧分身、丢失指令和命中后都不会锁住下一投',()=>{
 const clock=new ThrowClock();
 assert.equal(clock.pending(0),false);
 clock.launch(1,[{id:1}]);
 clock.observe([{id:1,age:6},{id:2,age:.35}]);
 assert.equal(clock.pending(6),true);
 clock.observe([{id:2,age:1.6}]);
 assert.equal(clock.pending(7),false);
 clock.launch(8,[]);
 assert.equal(clock.pending(20),false);
 clock.launch(21,[]);clock.finish();
 assert.equal(clock.pending(21),false);
});

test('一月提示分开走近、远投、滑步、等待和执行，站姿与双语一致',()=>{
 const point:[number,number]=[1,1];
 const cast={point,key:'G'},timed={...cast,meter:[.41,.48,.84],ready:false};
 assert.equal(approach(cast,3.9),false);
 assert.equal(approach(timed,3.9),true);
 assert.equal(approach(timed,.7),false);
 assert.equal(approach({point,key:'Shift'},3.09),false);
 assert.equal(approach({point,key:'F'},.4),true);
 for(const locale of ['zh-CN','en'] as const){
   setLocale(locale);
   const label=(key:string,flat=false)=>markerText({point,key},.1,flat,false);
   assert.notEqual(label('C'),label('C',true));
   assert.notEqual(markerText(timed,.1,false,false),markerText({...timed,ready:true},.1,false,false));
   for(const key of ['↑','↑ F','↑ J','C','1','4','G','F','X','Shift','J','…','➜']){
     assert.equal(/[一-龥]/.test(label(key)),locale==='zh-CN',key);
   }
 }
 setLocale('zh-CN');
});
test('一月每个固定场地的投射和跳跃提示与实际触发距离一致',()=>{
 for(const id of Object.keys(fields))for(const seed of [5,6]){
   const s=new FieldRun(id,seed);
   for(let i=0;i<s.spec.steps.length;i++){
     s.index=i;
     if(s.action==='cast'||s.action==='pin'){
       while(!s.open)s.update(.03,[0,0],false);
       const p=s.goal,delta=s.action==='cast'?.75:3;
       assert.equal(approach({point:p,key:'G',meter:s.timed?[s.pulse,...s.window]:undefined},delta),false);
       assert.ok(s.act('KeyG',[p[0]+delta,p[1]],0,false,false,false),id);
     }
     if(s.action==='jump'||s.action==='glide'){
       assert.equal(s.act('KeyJ',s.goal,.16,false,false,false),false);
       assert.ok(s.act('KeyJ',s.goal,.6,true,false,false),id);
     }
   }
 }
});
test('一月推荐布阵兼容已有塔和三次换防，必须手动开始和收尾',()=>{
 for(let d=101;d<=131;d++)for(let seed=0;seed<5;seed++){
   const day='0'+d,g=new JanuaryDefense(day,day+'-'+seed);
   g.deploy(5,'wind');g.deploy(3,'water');g.deploy(1,'water');
   for(let w=0;w<6;w++){
     const a=w-w%2;
     assert.equal(g.arrangeJanuary(),a+1);
     assert.equal(g.towers[a]?.kind,'water');
     assert.equal(g.towers[a+1]?.kind,'wind');
     assert.ok(g.charges>=0);
     if(g.parade&&a)assert.equal(g.towers[a-1]?.kind,'water');
     if(g.control&&w===2&&!g.control.count)g.operate();
     assert.ok(g.start());
     assert.equal(g.arrangeJanuary(),-1);
     for(let i=0;i<1200&&g.phase==='wave';i++){
       g.tick(1/30);
       if(i%5===0&&g.previewHits())g.operate();
     }
     assert.equal(g.phase,w===5?'finale':'interval',day+' '+w+' '+seed);
   }
   assert.equal(g.arrangeJanuary(),-1);
 }
});
test('一月收尾装置按提示完成，失败保留当前目标',()=>{
 for(const [id,spec] of Object.entries(instruments)){
   if(!id.startsWith('01'))continue;
   const p=new InstrumentPlay(spec);
   for(let i=0;i<1200&&!p.done;i++){
     if(spec.type==='register'){
       if(p.dx)p.nudge(-Math.sign(p.dx),0);
       else if(p.dy)p.nudge(0,-Math.sign(p.dy));
       else p.act();
     }else if(spec.type==='catch'){
       p.tick(.05);if(Math.abs(p.cursor-spec.points[p.index][0])<27)p.act();
     }else{
       const at=p.index;p.act(-50,-50);assert.equal(p.index,at);
       p.act(...spec.points[at]);
     }
   }
   assert.ok(p.done,id);
 }
});
