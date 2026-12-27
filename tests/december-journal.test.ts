import assert from 'node:assert/strict';
import test from 'node:test';
import {decemberSettings,decemberDay,decemberPages,decemberPage} from '../src/templates/december-journal';
import {earlyCue,iceRoute} from '../src/level/december-cues';
import {chapterCue} from '../src/level/december-guide';
import {DecemberRun,isDecemberChapter} from '../src/templates/december-chapters';
import {WinterRun,isWinterChapter} from '../src/templates/winter-chapters';
import {MidwinterRun,isMidwinterChapter} from '../src/templates/midwinter-chapters';
import {YearendRun,isYearendChapter} from '../src/templates/yearend-chapters';
import {MonthendRun} from '../src/templates/monthend-chapters';
import {createBoard,hint,swap} from '../src/templates/mode-match';
import {JanuaryDefense} from '../src/templates/january-defense';
import {readFileSync} from 'node:fs';
import type {Vec} from '../src/slime/types';

const days=JSON.parse(readFileSync('docs/level-catalog.json','utf8')).days;
test('December pages have six live slots, themed props and no spill into other months',()=>{
 assert.equal(decemberPages.length,31);
 for(const id of ['1200','1232','0101','1129','123'])assert.equal(decemberDay(id),false);
 for(const day of Object.keys(days).filter(decemberDay)){
   const rows=[...days[day].chapters,...days[day].dailyModes];
   assert.equal(rows.length,6);
   rows.forEach(({playPath},i)=>{assert.ok(playPath);assert.ok(decemberSettings[decemberPage(day,i+1)]);});
 }
});
test('Quick setup pairs the current lane without spending extra charges, 40 seeds',()=>{
 for(let d=1201;d<=1231;d++)for(let seed=0;seed<40;seed++){
   const g=new JanuaryDefense(String(d),String(seed));
   for(let wave=0;wave<6;wave++){
     if(wave){g.phase='interval';g.wave=wave-1;}
     const i=2*Math.floor(wave/2);
     assert.equal(g.arrangeJanuary(),i+1);assert.equal(g.towers[i]?.kind,'water');assert.equal(g.towers[i+1]?.kind,'wind');
     assert.equal(g.charges+g.towers.filter(Boolean).length,3);
   }
 }
});
test('Dec 1 approaches both readings over the narrow ice bridge',()=>{
 const p:Vec=[-2.1,0,1.44];
 for(const goal of [[1.96,1.2],[-1.94,-1.52]] as [number,number][]){
   for(let i=0;i<80;i++){
     const [x,z]=iceRoute(p,goal)?.point??goal;
     for(const k of [0,2] as const){
       const d=(k===0?x:z)-p[k];
       if(Math.abs(d)>.12)p[k]+=.12*Math.sign(d);
     }
     assert.ok(Math.abs(p[0])>.63||Math.abs(p[2])<.57);
   }
   assert.ok(Math.hypot(p[0]-goal[0],p[2]-goal[1])<.2);
 }
});
function run(id:string,seed:number){
 const s=isDecemberChapter(id)?new DecemberRun(id,seed,8,'藏签'):isWinterChapter(id)?new WinterRun(id,seed,8):
   isMidwinterChapter(id)?new MidwinterRun(id,seed,8):isYearendChapter(id)?new YearendRun(id,seed,8):new MonthendRun(id,seed,8);
 const p:Vec=[-.65,.18,1.64];let flat=false,pin=false,air=0,cool=0;
 let key='';
 for(let tick=0;tick<3500&&s.end<0;tick++){
   const cue='shake' in s||'focusDepth' in s?chapterCue(s,p,air>0):earlyCue(s,p,air>0);
   assert.ok(cue);
   const [x,z]=cue.point,dx=x-p[0],dz=z-p[2],dist=Math.hypot(dx,dz);
   key=cue.key;
   if(dist>.18){p[0]+=dx/dist*.125;p[2]+=dz/dist*.125;}
   else if(cool<=0&&(cue.ready!==false||key==='C')){
     if(key==='C')flat=!flat;
     if(key==='G')pin=true;
     if(key.startsWith('↑'))air=9;
     if(key==='F'||key==='↑ F'){
       if('action' in s)s.action(p[0],p[2],air>0);else s.act(p[0],p[2],air>0);
     }
     cool=5;
   }
   s.tick(.04,p[0],p[2],Number(flat),air>0,pin);air--;cool--;
 }
 assert.ok(s.end>=0,id+' '+[s.step,key,s.story,p[0],p[2],s.flat,s.mask].join('/'));
}
for(let n=1202;n<=1231;n++)for(const {id} of days[n].chapters){
 test('Follow the paper tags through the manual ending of '+id,()=>{
   for(let seed=0;seed<40;seed++)run(id,seed);
 });
}
test('Recommended towers and manual support can reach the final action on every date',()=>{
 for(let d=1201;d<=1231;d++)for(let seed=0;seed<40;seed++){
   const g=new JanuaryDefense(String(d),'december-'+seed);
   for(let wave=0;wave<6;wave++){
     assert.ok(g.arrangeJanuary()>=0);
     if(wave===2&&g.control&&!g.control.count)g.operate();
     assert.ok(g.start());
     for(let frame=0;frame<1800&&g.phase==='wave';frame++){
       g.tick(.04);
       if(frame%111===0&&g.control)g.operate();
     }
     assert.ok(g.phase==='interval'||g.phase==='finale',[d,seed,wave,g.phase].join('/'));
   }
   assert.ok(g.finish(),String(d));
 }
});

test('December match hints guide every daily board through all three stages',()=>{
 for(let d=1201;d<=1231;d++){
   const board=createBoard(String(d),'december-'+d);
   while(board.stage<3&&board.moves){
     const pair=hint(board);assert.ok(pair);
     assert.ok(swap(board,...pair));
   }
   assert.equal(board.stage,3,String(d));
 }
});
