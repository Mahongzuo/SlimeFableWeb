import test from 'node:test';
import assert from 'node:assert/strict';
import {atlasRecords} from '../content/atlas-records';
import {abilityRecords} from '../content/ability-records';
import {atlasCourse,freshRun,tick,hop} from '../src/templates/atlas';
import {abilityLayout,initialState,operate,observe,requestRecall,type Signals} from '../src/templates/ability';
import {aprilGallery,aprilModel} from '../src/templates/april-gallery';
import {arrangeApril} from '../src/templates/april-plan';
import {JanuaryDefense} from '../src/templates/january-defense';
import {createBoard,hint,swap} from '../src/templates/mode-match';
import {ArenaEncounter,rpgConfigFor} from '../src/templates/january-rpg';
import {buildCourse,laneAt,openTarget,floorAt,type Lane} from '../src/templates/january-skirmish';

const days=Array.from({length:30},(_,i)=>String(401+i).padStart(4,'0'));
test('April • all 180 entries have a display and each day has distinct silhouettes',()=>{
 assert.equal(aprilGallery.flat().length,180);
 assert.equal(aprilModel('0331',1),undefined);
 for(const day of days){
   const models=Array.from({length:6},(_,i)=>aprilModel(day,i+1));
   assert(!models.includes(undefined));assert(new Set(models).size>=4,day);
 }
});
test('April • obstacle waits even for late input, slow and full speed',()=>{
 const rows=atlasRecords.filter(([day])=>days.includes(day));
 assert.equal(rows.length,30);
 for(const [day,year,kind,title,fact,source] of rows)for(const slow of [false,true]){
   const course=atlasCourse({id:day+'-'+year,kind,title,fact,source,template:'atlas',souvenir:''});
   for(const dt of [.016,.05,.075]){
     const r=freshRun();
     for(const g of course.gates){
       r.lane=g.sign==='fork'?0:g.lane===0?-1:0;
       for(let n=0;n<12/dt;n++)tick(r,course,dt,slow);
       assert(Math.abs(g.distance-r.distance-.91)<.001,day);
       r.lane=g.sign==='fork'?1:g.lane;
       if(g.sign==='leap')hop(r);r.flat=g.sign==='fold';
       for(let n=0;n<3/dt&&course.gates[r.index]===g;n++)tick(r,course,dt,slow);
       assert.equal(r.retries,0,day);
       assert.notEqual(course.gates[r.index],g);
     }
   }
 }
});
test('April • workshop puzzles need the actual actions and a separate final F',()=>{
 const rows=abilityRecords.filter(([day])=>days.includes(day));
 assert.equal(rows.length,30);
 for(const [day,year,kind,title,fact,source,mode,element] of rows){
   const s={id:day+'-'+year,mode,element,kind,title,fact,source,souvenir:'',template:'ability' as const};
   const p=initialState(),l=abilityLayout(s);
   const a:Signals={position:l.spawn,element,spread:0,swimming:false,clinging:false,shots:[],hits:0,hitElement:element,combo:0};
   const act=()=>operate(s,l,p,a),sense=()=>observe(s,l,p,a);
   assert(!act());assert(!p.ready);
   switch(mode){
    case 'combo':a.hits++;sense();assert(!p.ready);a.hits++;sense();break;
    case 'circuit':a.element=(element+1)%6;act();a.position=l.end;a.element=element;act();assert(!p.ready);a.spread=.9;act();break;
    case 'tide':a.element=1;act();a.swimming=true;a.element=0;for(const b of l.buoy){a.position=b;sense();}a.position=l.end;act();break;
    case 'climb':a.position=[0,.7,0];a.clinging=true;sense();a.position=l.end;act();break;
    case 'relay':case 'duet':
     a.shots=l.pads.slice(0,mode==='duet'?2:1).map(center=>({center,phase:'active'})) as Signals['shots'];
     if(mode==='relay'){a.position=l.end;sense();act();requestRecall(p,a);a.shots=[];sense();}
     else for(const mark of l.marks){a.position=mark;sense();}
   }
   assert(p.ready,day);a.position=l.end;assert(act());
 }
});
test('April • suggested towers cover six waves, and retry preserves a finished wave',()=>{
 for(const day of days){
   for(let seed=0;seed<40;seed++){
     const g=new JanuaryDefense(day,'april-'+seed);
     for(let wave=0;wave<6;wave++){
       assert.equal(arrangeApril(g)?.length,3);
       assert(g.start());
       while(g.phase==='wave')g.tick(1/30);
       assert.notEqual(g.phase,'lost',day+' '+seed);
     }
     assert.equal(g.phase,'finale');
   }
   const g=new JanuaryDefense(day,'retry');
   arrangeApril(g);g.start();while(g.phase==='wave')g.tick(1/30);
   const done=g.served;
   g.towers.forEach((_,i)=>g.deploy(i,'remove'));g.start();
   while(g.phase==='wave')g.tick(1/30);
   assert(g.retryCorner());assert.equal(g.served,done);assert.equal(g.plates.length,1);
 }
});
test('April • hinted swaps can complete the three pictures',()=>{
 const seeds=process.env.APRIL_FULL?40:2;
 for(const day of days)for(let seed=0;seed<seeds;seed++){
   const board=createBoard(day,'april-'+seed);
   while(board.moves&&board.stage<3){
     const pair=hint(board);assert(pair);assert(swap(board,...pair));
   }
   assert.equal(board.stage,3,day+' '+seed);
 }
});
test('April • both lanes and both branches lead to a manual finish',()=>{
 for(const day of days)for(let seed=0;seed<40;seed++)for(const side of [-1,1] as const){
   const c=buildCourse(day,String(seed)),w=c.tiles[0].width;
   const lanes=new Set<Lane>(),done=new Set<number>();
   assert(openTarget(0,done,lanes));done.add(0);assert(!openTarget(1,done,lanes));
   assert.equal(laneAt(c,[side*w,floorAt(c,side*w,0)!,0]),side);lanes.add(side);
   for(const i of [1,2,3]){assert(openTarget(i,done,lanes));done.add(i);}
   const config=rpgConfigFor(day),b=new ArenaEncounter(config.arena,String(seed),config);
   assert(b.interact(b.layout.warm));assert(b.interact(b.layout.branches[side===1?1:0]));
   while(b.phase==='duel'){
     b.advance(.84*b.duration,b.safeSpot,false,false);
     assert(b.strike(b.safeSpot,{guard:side<0,airborne:side>0,dashing:side<0}));
   }
   assert.equal(b.phase,'finale');assert(b.interact(b.finaleSpot));
 }
});
