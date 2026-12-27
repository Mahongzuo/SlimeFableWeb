// node --import tsx scripts/qa-april-models.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {aprilDisplay} from '../src/themes/april-gallery.ts';
import {aprilModel} from '../src/templates/april-gallery.ts';

globalThis.document={body:{classList:{add(){}}}};
globalThis.innerWidth=1100;
globalThis.innerHeight=690;
const shapes=new Set(),ray=new T.Raycaster(),matrix=new T.Matrix4();
let checked=0,rays=0,peakMeshes=0;
for(let d=1;d<=30;d++)for(let gate=1;gate<=6;gate++){
 const day='04'+String(d).padStart(2,'0'), scene=new T.Scene();
 const update=aprilDisplay({scene,toon:color=>new T.MeshBasicMaterial({color})},day,gate);
 const name=aprilModel(day,gate),base=scene.getObjectByName('fx-april-'+name);
 assert(base,day+' gate '+gate);
 shapes.add(name);
 for(const [t,progress] of [[0,0],[1,.5],[1.4,.5],[3,1],[5,1]]){
   update(t,progress,progress*46);
   scene.updateMatrixWorld();
   const size=new T.Box3().setFromObject(base).getSize(new T.Vector3());
   assert(size.toArray().every(v=>v>.1&&v<16),day+' '+name+' '+size.toArray());
   assert.equal(base.children.filter(o=>o.isMesh&&!o.isInstancedMesh&&o.visible).length,Math.floor(progress*3));
 }
 let meshes=0;
 scene.traverse(o=>{
   if(o.isMesh)meshes++;
   if(!o.isInstancedMesh)return;
   const used=new Set();
   for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,matrix);
     assert(matrix.elements.every(Number.isFinite)&&Math.abs(matrix.determinant())>1e-8,name);
     const key=matrix.elements.join(',');
     assert(!used.has(key),'Duplicate '+day+' gate '+gate+' '+o.geometry.type+' '+key);
     used.add(key);
   }
 });
 if(gate===1){
   // The longest possible route ends before 63 metres. Check the background
   // across the width of all three curved lanes, including character height.
   const scenery=scene.getObjectByName('fx-april-scenery');
   for(let x=-4;x<=4;x+=.5)for(const y of [.05,.65,1.4]){
     ray.set(new T.Vector3(x,y,0),new T.Vector3(0,0,-1));ray.far=63;
     assert.equal(ray.intersectObject(scenery,true).length,0,day+' lane '+x+' height '+y);
     rays++;
   }
 }
 peakMeshes=Math.max(peakMeshes,meshes);
 assert(meshes<=150);
 checked++;
}
console.log({checked,models:shapes.size,rays,peakMeshes});
if(process.argv.includes('--browser')){
 const {days}=JSON.parse(readFileSync('docs/level-catalog.json','utf8'));
 const guide=readFileSync('docs/days/april-overhaul.md','utf8');
 const ids=new Set(Array.from(guide.matchAll(/level\.html\?id=([\w-]+)/g),v=>v[1]));
 assert.equal(ids.size,180);
 const counts=[];
 for(const [day,data] of Object.entries(days)){
   if(!day.startsWith('04'))continue;
   const entries=[...data.chapters,...data.dailyModes];
   assert.equal(entries.length,6);
   for(const [i,{id}] of entries.entries()){
     assert(ids.delete(id),id);
     const report=JSON.parse(readFileSync('qa/evidence/april-overhaul/'+id+'.json','utf8'));
     assert.equal(report.model,'fx-april-'+aprilModel(day,i+1),id);
     assert.equal(report.lang,'zh-CN',id);
     assert(report.text.includes('F1'),id);
     assert(report.particles>0,id);
     counts.push(report.particles);
   }
 }
 assert.equal(ids.size,0);
 console.log({entries:counts.length,minParticles:Math.min(...counts),maxParticles:Math.max(...counts)});
}
