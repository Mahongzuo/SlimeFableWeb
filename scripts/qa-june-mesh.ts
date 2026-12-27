// CPU mesh audit only. Canvas paint and GPU draw calls are checked separately in Chrome.
import * as T from 'three';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {juneStage,juneDisplay} from '../src/themes/june-field';
import {JuneField} from '../src/templates/june-field';
import {juneModel} from '../content/june-book';
import {juneGuide} from '../content/june-help';
import type {Stage} from '../src/level/stage';
const days=JSON.parse(readFileSync('docs/level-catalog.json','utf8')).days;
const noop=()=>{};
const context=new Proxy({}, {get:()=>noop});
Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>context})}});
let total=0,floors=0,maxMeshes=0;
const models=new Set<string>();
for(let i=1;i<=30;i++){
 const day='06'+String(i).padStart(2,'0'),entry=days[day];
 const chapters=[...entry.chapters,...entry.dailyModes].filter(e=>e.playPath);
 assert.equal(chapters.length,6);
 for(const [index,{id}] of chapters.entries()){
   const gate=index+1,model=juneModel(day,gate);
   const scene=new T.Scene();
   const stage={scene,THREE:T,toon:(color:string,o={})=>new T.MeshToonMaterial({color,...o})} as unknown as Stage;
   if(gate===3||gate===4){
     const display=juneDisplay(stage,day,gate);
     for(let j=0;j<=20;j++)display.animate(j/10,j/20);
   }else{
     const run=new JuneField(id,id),art=juneStage(stage,run);
     assert.ok(art.world.height,id);
     assert.equal(run.route.gate,gate,id);
     for(const side of [-1,1]){
       run.side=side;
       for(let j=0;j<run.route.actions.length;j++){
         const [x,z]=run.point(j);
         const ray=new T.Raycaster(new T.Vector3(x,.03,z),new T.Vector3(0,-1,0),0,.08);
         art.root.updateMatrixWorld(true);
         const top=ray.intersectObject(art.root,true).filter(hit=>Math.abs(hit.point.y)<1e-5);
         assert.ok(top.length,id+' '+x+' '+z);
       }
     }
     art.update(.05,[0,3.35]);floors++;
   }
   assert.ok(scene.getObjectByName('june-exhibit-'+model),id);
   scene.updateMatrixWorld(true);
   let meshes=0;
   scene.traverse(obj=>{
     if(obj instanceof T.Mesh){
       meshes++;
       assert.ok(obj.matrixWorld.elements.every(Number.isFinite),id);
       assert.ok(obj.geometry.attributes.position.count>0,id);
     }
   });
   assert.ok(meshes>0&&meshes<=150,id+' '+meshes);
   maxMeshes=Math.max(maxMeshes,meshes);
   assert.ok(juneGuide(id)?.repair,id);
   models.add(model);total++;
 }
}
assert.equal(total,180);assert.equal(floors,120);
console.log({total,floors,maxMeshes,models:models.size});
