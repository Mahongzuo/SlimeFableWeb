import * as T from 'three';
import assert from 'node:assert/strict';
import type {Stage} from '../src/level/stage';
import {workbench} from '../src/themes/jan01-chapter';
import {theatre} from '../src/themes/september-theatre';
import {septemberModels} from '../content/september-book';

// Inspect the same object hierarchies and transforms as the level renderer.
// No GL context needed. Mesh counts describe the theatre only, not post-processing.
let count=0,maxMeshes=0,maxHeight=0;
for(const [i,row] of septemberModels.entries())for(const [j,model] of row.entries()){
 const stage={scene:new T.Scene(),toon:(color:string)=>new T.MeshToonMaterial({color})} as unknown as Stage;
 const b=workbench(stage),show=theatre(b,String(901+i).padStart(4,'0'),j+1);
 const subject=show.frame.children[0];
 assert.equal(show.frame.name,'september-'+model);
 for(const progress of [0,1/3,2/3,1]){
   show.update(progress*3.4,progress,progress===1?1:0);
   show.frame.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(subject,true);
   const size=box.getSize(new T.Vector3());
   assert.ok(!box.isEmpty()&&size.toArray().every(n=>Number.isFinite(n)&&n>.01),model);
   if(!progress){
     assert.ok(box.max.y<3.73,model+' clipped at spawn');
     maxHeight=Math.max(maxHeight,box.max.y);
   }
   let meshes=0;
   show.frame.traverseVisible(obj=>{if(obj instanceof T.Mesh)meshes++;});
   assert.ok(meshes<150,model);
   maxMeshes=Math.max(meshes,maxMeshes);
 }
 count++;
}
assert.equal(count,180);
console.log({count,models:new Set(septemberModels.flat()).size,maxMeshes,maxHeight});
