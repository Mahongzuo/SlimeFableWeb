import test from 'node:test';
import assert from 'node:assert/strict';
import {days} from '../content/registry';
import {modeById} from '../content/daily-modes';
import {novemberPage} from '../content/november-book';
import {NovemberField} from '../src/templates/november-field';
import {JanuaryDefense} from '../src/templates/january-defense';
import {createBoard,hint,swap} from '../src/templates/mode-match';

const dates=Array.from({length:30},(_,i)=>String(1101+i));
test('November follows the actual gate order and leaves extra entries intact',()=>{
 for(const day of dates){
   const chapters=days[day].chapters.filter(c=>c.status==='web');
   chapters.forEach((c,i)=>assert.equal(novemberPage(c.id)?.gate,i<2?i+1:undefined));
   ['defense','match','skirmish','rpg'].forEach((kind,i)=>{
     const id=day+'-'+kind;
     assert.ok(modeById(id));assert.equal(novemberPage(id)?.gate,i+3);
   });
 }
 for(const kind of ['shot','trial'])assert.equal(novemberPage('1123-'+kind),undefined);
});
test('November 120 field routes, either side, 40 seeds, recovery and manual finish',()=>{
 for(const day of dates)for(let n=0;n<40;n++){
   const ids=days[day].chapters.filter(c=>c.status==='web').slice(0,2).map(c=>c.id);
   for(const id of [...ids,day+'-skirmish',day+'-rpg']){
     const run=new NovemberField(id,String(n));
     if(run.page.gate>=5&&n%2)assert.ok(run.press('KeyQ',[0,3]));
     assert.equal(run.page.actions.at(-1),'F');
     assert.ok(new Set(run.page.actions).size>=3);
     for(let i=0;i<run.page.actions.length;i++){
       const p=run.point();
       assert.ok(Math.abs(p[0])<3.6&&Math.abs(p[1])<3.9,id);
       assert.equal(run.press(run.key,[4,4]),false);
       run.tick(12,p);
       assert.equal(run.index,i);assert.equal(run.end,-1);
       assert.ok(run.press(run.key,p),id);
       assert.equal(run.press(run.key,p),false);
       for(let j=0;j<36;j++)run.tick(1/30,p);
     }
     assert.ok(run.end>=0,id);
   }
 }
});
test('November suggested setup protects every turn without extra support, 40 seeds',()=>{
 const failures:string[]=[];
 for(const day of dates)for(let n=0;n<40;n++){
   const game=new JanuaryDefense(day,String(n));
   for(let i=0;i<6;i++){
     assert.ok(game.arrange());assert.ok(game.start());
     for(let k=0;k<1800&&game.phase==='wave';k++)game.tick(1/30);
     if(game.phase==='lost'){failures.push(day+'/'+n+'/'+i);break;}
   }
   if(game.phase==='finale')assert.ok(game.finish());
   else assert.equal(game.phase,'lost');
 }
 assert.equal(failures.length,0,failures.slice(0,14).join(','));
});
test('November hint pairs are legal and all 30 daily boards can be completed',()=>{
 for(const day of dates){
   const board=createBoard(day,day);
   for(let n=0;n<40&&board.stage<3;n++){
     const pair=hint(board);assert.ok(pair,day+' '+board.stage);
     assert.ok(swap(board,pair[0],pair[1]),day);
   }
   assert.equal(board.stage,3,day);
 }
});

test('November exhibition meshes stay bounded at rest, midway and during the finale',async()=>{
 const T=await import('three');
 const {exhibit}=await import('../src/themes/november-exhibit');
 const stage={scene:new T.Scene(),toon:(color:string)=>new T.MeshToonMaterial({color}),glow:()=>new T.Sprite()};
 const models=new Set<string>();
 for(const day of dates){
   const ids=days[day].chapters.filter(c=>c.status==='web').slice(0,2).map(c=>c.id);
   for(const id of [...ids,...['defense','match','skirmish','rpg'].map(k=>day+'-'+k)]){
     const page=novemberPage(id)!;
     models.add(page.model);
     const art=exhibit(stage as unknown as Parameters<typeof exhibit>[0],page);
     const meshes:TMesh[]=[];
     type TMesh=import('three').Mesh;
     art.root.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m);});
     assert.ok(meshes.length>=2&&meshes.length<20,id);
     for(const [t,progress,end] of [[0,0,-1],[3,.5,-1],[9,1,.5],[10,1,1]]){
       art.update(t,progress,end);
       art.root.updateMatrixWorld(true);
       const bounds=new T.Box3();
       for(const mesh of meshes)bounds.expandByObject(mesh);
       const size=bounds.getSize(new T.Vector3());
       assert.ok(size.x>1&&size.y>1&&size.z>.5&&size.length()<14,id);
     }
     stage.scene.clear();
   }
 }
 assert.equal(models.size,29);
});
