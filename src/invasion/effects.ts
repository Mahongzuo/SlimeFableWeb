import * as T from 'three';
import type {Boss} from './book';
import type {Vec} from '../slime/types';
import {hue,affinity} from './species';

/** Silhouettes stay readable without bloom, including in the atlas depth pass. */
export class WildFx{
 group=new T.Group();
 shards:T.InstancedMesh;
 glow:T.MeshBasicMaterial;
 bands:T.Mesh[]=[];
 helper=new T.Object3D();
 constructor(public id:Boss,at:Vec,public k:number,public radius:number){
   this.group.position.fromArray(at);
   const crystal=[2,5].includes(affinity(id)),leaf=[1,4].includes(affinity(id));
   const shape=crystal?new T.OctahedronGeometry(1):leaf?new T.SphereGeometry(1,6,4):new T.SphereGeometry(1,8,5);
   this.glow=new T.MeshBasicMaterial({color:hue[id],transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide});
   this.shards=new T.InstancedMesh(shape,this.glow,k===6?32:14);
   this.shards.frustumCulled=false;this.group.add(this.shards);
   const n=leaf?2:crystal?1:3;
   for(let j=0;j<n;j++){
     const band=new T.Mesh(new T.TorusGeometry(1,.016,4,48,leaf?Math.PI*1.21:Math.PI*2),this.glow);
     this.bands.push(band);this.group.add(band);
   }
 }
 update(f:number){
   const e=Math.min(1,Math.max(0,(f-.24)/.58)),r=this.radius;
   const spin=[1,4].includes(affinity(this.id)),rock=[2,5].includes(affinity(this.id));
   this.glow.opacity=f<.26?.3:Math.min(.92,(1-f)*4);
   for(let j=0;j<this.bands.length;j++){
     const node=this.bands[j],t=(e+j*.22)%1;
     node.position.y=.14+(spin?(j+.25)*.62:rock?.16:Math.sin(t*Math.PI)*.49);
     node.rotation.set(Math.PI/2+(spin?.41*(1-j*2):0),0,5*e+j*Math.PI);
     node.scale.setScalar(r*(spin?.34+.66*Math.sin(e*Math.PI):.06+t*.92));
   }
   const node=this.helper;
   for(let i=0;i<this.shards.count;i++){
     const a=i*2.4+(spin?e*5:0),t=(e+i*.047)%1;
     const d=rock?r*(.22+.74*(i%8)/8):r*(.31+t*.69);
     node.position.set(Math.sin(a)*d,.16+(rock?1.2*Math.sin(e*Math.PI):spin?t*2.3:2.14*Math.sin(t*Math.PI)),Math.cos(a)*d);
     node.rotation.set(rock?.32*Math.sin(a):t*4,a,rock?.23*Math.cos(a):t*3);
     const s=(this.k===6?1.25:.78)*(.12+.88*Math.sin(e*Math.PI));
     if(rock)node.scale.set(.16*s,(.52+.18*(i%5))*s,.18*s);
     else node.scale.set(.064*s,.215*s,.036*s);
     node.updateMatrix();this.shards.setMatrixAt(i,node.matrix);
   }
   this.shards.instanceMatrix.needsUpdate=true;
 }
 dispose(){
   this.group.removeFromParent();this.glow.dispose();this.shards.dispose();this.shards.geometry.dispose();
   for(const b of this.bands)b.geometry.dispose();
 }
}
