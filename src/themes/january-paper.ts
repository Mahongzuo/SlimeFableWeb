// Fictional folded-paper messenger. It carries a completed step back to the exhibit.
import * as T from 'three';
import type {Stage} from '../level/stage';
import type {FieldRun} from '../templates/january-field';

export function paperFlight(stage:Stage,root:T.Group,s:FieldRun){
 const bird=new T.Group();bird.name='fx-paper-swallow';root.add(bird);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const paper=stage.toon('#fff3c7',{side:T.DoubleSide});
 const vermilion=stage.toon('#d24d34',{side:T.DoubleSide});
 const gold=stage.toon('#f8b445',{side:T.DoubleSide});
 function fold(parent:T.Object3D,material:T.Material,points:number[]){
   const geom=new T.BufferGeometry();
   geom.setAttribute('position',new T.Float32BufferAttribute(points,3));geom.computeVertexNormals();
   const mesh=new T.Mesh(geom,material);mesh.layers.set(1);parent.add(mesh);
 }
 const wings=[-1,1].map(k=>{
   const wing=new T.Group();bird.add(wing);
   fold(bird,paper,[0,.09,-.36, k*.08,0,0, 0,.1,.31, 0,.1,.31,k*.08,0,0,k*.145,.16,.46]);
   fold(bird,vermilion,[0,.09,-.36,k*.08,0,0,0,-.1,-.05]);
   fold(wing,paper,[0,.09,-.21,k*.51,.19,.13,0,.09,.18]);
   fold(wing,gold,[k*.51,.19,.13,k*.42,.26,.31,0,.09,.18]);
   return wing;
 });
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.055),new T.MeshBasicMaterial({color:'#ffda73'}),10);
 sparks.layers.set(1);sparks.frustumCulled=false;root.add(sparks);
 const transform=new T.Matrix4(),from=new T.Vector3(),to=new T.Vector3(),dir=new T.Vector3();
 let previous=0,start=-10;
 return (t:number)=>{
   if(s.index!==previous){
     const [x,z]=s.point(previous);previous=s.index;
     start=t;from.set(x,.42,z);to.set(Math.sign(x)*.58,1.35,-5.9);
   }
   const u=(t-start)/1.07;
   bird.visible=sparks.visible=!reduced&&u<1&&s.end<0;
   if(!bird.visible)return;
   const scale=Math.min(1,u*7,(1-u)*6);
   bird.position.lerpVectors(from,to,u);bird.position.y+=Math.sin(u*Math.PI)*1.69;
   dir.subVectors(to,from);dir.y+=Math.cos(u*Math.PI)*5.31;
   bird.rotation.set(Math.atan2(dir.y,Math.hypot(dir.x,dir.z)),Math.atan2(-dir.x,-dir.z),.18*Math.sin(u*6.28),'YXZ');
   bird.scale.setScalar(scale);
   wings[0].rotation.z=.63*Math.cos(27*u);wings[1].rotation.z=-wings[0].rotation.z;
   for(let i=0;i<10;i++){
     const r=.92*u,a=i*2.399,v=scale*(1-u)*(1+i%3*.24);
     transform.makeScale(v,v*1.52,v).setPosition(from.x+r*Math.sin(a),from.y+u*(1.15+i%3*.32)-u*u,from.z+r*Math.cos(a));
     sparks.setMatrixAt(i,transform);
   }
   sparks.instanceMatrix.needsUpdate=true;
 };
}
