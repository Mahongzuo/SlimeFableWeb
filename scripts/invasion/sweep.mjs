// Derive a conservative sweep of each shipped GLB in isolation. No WebGL or textures required.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {AnimationMixer,Vector3,LoopOnce} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const out='qa/evidence/encounter',table={};
for(const file of readdirSync(out+'/hulls')){
 const id=file.slice(0,-5), hulls=JSON.parse(readFileSync(out+'/hulls/'+file,'utf8'));
 const bytes=readFileSync('public/models/invasion/'+id+'.glb');
 const {scene,animations}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 const mixer=new AnimationMixer(scene),meshes=[],v=new Vector3();
 scene.traverse(m=>{if(m.isSkinnedMesh)meshes.push(m)});
 let current='',widest=0,pose='',rest=0;
 function sample(){
    scene.updateMatrixWorld(true);
    let r=0;
    for(const [j,m] of meshes.entries()){
      if(m.geometry.attributes.position.count!==hulls[j][0])throw Error(id);
      for(const ix of hulls[j][1]){
        m.getVertexPosition(ix,v).applyMatrix4(m.matrixWorld);
        const z=['Stagger','Hit'].includes(current)?Math.max(Math.abs(v.z),Math.abs(.969*v.z-.2474*v.y)):Math.abs(v.z);
        r=Math.max(r,v.x*v.x+z*z);
      }
    }
    return Math.sqrt(r);
 }
 rest=sample();
 for(const clip of animations){
   if(!['Idle','Patrol','Walk','Feed','Alert','Run','Hit','Stagger','Down','Slash','Cross','Heavy','Jump','E','R','Q'].includes(clip.name))continue;
   current=clip.name;
   const action=mixer.clipAction(clip);
   action.setLoop(LoopOnce,1);action.clampWhenFinished=true;action.play();
   for(let i=0;i<=32;i++){
     mixer.setTime(i*clip.duration/32);
     const r=sample();
     if(r>widest){widest=r;pose=clip.name}
   }
   action.stop();
 }
 table[id]={rest,widest,pose};
 console.log(id,rest.toFixed(2),widest.toFixed(2),pose,(widest-rest).toFixed(3));
}
writeFileSync(out+'/sweep.json',JSON.stringify(table,null,2));
if(process.argv.includes('--write')){
 const path='src/invasion/footprint.ts';
 const source=readFileSync(path,'utf8');
 const rows=Object.keys(table).sort().map(id=>{
   const {rest,widest}=table[id];
   return JSON.stringify(id)+':'+Math.ceil(Math.max(rest,widest)*100)/100+',';
 });
 if(rows.length!==119)throw Error('Check roster before updating the sweep table');
 const lines=[];
 for(let i=0;i<rows.length;i+=6)lines.push('  '+rows.slice(i,i+6).join(''));
 writeFileSync(path,source.replace(/(const radii:Record<Species,number>=\{)[^}]+/, '$1\n'+lines.join('\n')+'\n'));
}
