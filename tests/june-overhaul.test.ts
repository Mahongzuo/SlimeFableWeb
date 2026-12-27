import test from 'node:test';
import assert from 'node:assert/strict';
import {juneModels,juneRoute} from '../content/june-book';
import {juneGuide} from '../content/june-help';
import {JuneField} from '../src/templates/june-field';
import {JanuaryDefense} from '../src/templates/january-defense';
import {beginEncore,createBoard,hint,HOLE,swap} from '../src/templates/mode-match';
import {atlasLevels} from '../content/atlas';
import {abilityLevels} from '../content/ability';

for(let n=1;n<=30;n++){
 const day='06'+String(n).padStart(2,'0');
 test(day+' · ranked and practice boards, including encore',()=>{
   for(let k=0;k<40;k++){
     const seed=k?'practice-'+k:day+'-match-v1';
     const board=createBoard(day,seed);
     assert.deepEqual(board,createBoard(day,seed));
     while(board.moves&&board.stage<3){
       for(const target of board.targets)assert.notEqual(board.cells[target],HOLE,seed);
       const pair=hint(board);assert.ok(pair,seed);assert.ok(swap(board,...pair),seed);
     }
     assert.equal(board.stage,3,seed);
     const moves=board.moves;
     beginEncore(board,'replay');assert.equal(board.moves,moves+3);
     const pair=hint(board);assert.ok(pair,seed);assert.ok(swap(board,...pair),seed);
   }
 });
 test(day+' · six journal entries, 40 seeds and recovery',()=>{
   const ids=[atlasLevels,abilityLevels].map(list=>list.find(l=>l.id.startsWith(day))!.id);
   ids.push(day+'-defense',day+'-match',day+'-skirmish',day+'-rpg');
   ids.forEach((id,i)=>{
     const help=juneGuide(id)!;assert.ok(help.steps.length>=3&&help.repair&&help.optional,id);
     if(i===2||i===3)return;
     assert.equal(juneRoute(id)!.model,juneModels[n-1][i]);
     for(let k=0;k<40;k++){
       const g=new JuneField(id,day+'-'+k);
       if(k%2&&i>=4)assert.ok(g.tryKey('Q',[0,0]));
       for(let j=0;j<g.route.actions.length;j++){
         const p=g.point();
         assert.equal(g.index,j);assert.equal(g.end,-1);
         assert.ok(Math.abs(p[0])<4.1&&Math.abs(p[1])<4.1);
         assert.equal(g.tryKey(g.key,[5,5]),false);assert.ok(g.tryKey(g.key,p));
         assert.equal(g.tryKey(g.key,p),false);
         for(let tick=0;tick<130&&g.busy&&g.end<0;tick++)g.update(1/60);
       }
       assert.equal(g.end,0);if(i===4)assert.equal(g.hits,4);if(i===5)assert.equal(g.combo,2);
     }
   });
   for(let k=0;k<40;k++){
     const seed=day+'-'+k;
     const game=new JanuaryDefense(day,seed);
     for(let w=0;w<6;w++){
       if(w===2&&k===0){
         for(let i=0;i<6;i++)game.deploy(i,'remove');
         game.start();
         for(let j=0;j<1500&&game.phase==='wave';j++)game.tick(1/30);
         assert.ok(game.retryCorner());assert.equal(game.plates.length,2);
       }
       assert.ok(game.arrange());assert.ok(game.start());
       for(let j=0;j<1500&&game.phase==='wave';j++)game.tick(1/30);
       assert.equal(game.phase,w===5?'finale':'interval',seed+' wave '+w);
     }
     assert.equal(game.served,57,seed);assert.ok(game.plates.every(Boolean),seed);
     assert.ok(game.finish());
     const board=createBoard(day,seed);
     while(board.moves&&board.stage<3){
       const pair=hint(board);assert.ok(pair);assert.ok(swap(board,...pair));
     }
     assert.equal(board.stage,3,seed);
   }
 });
}
