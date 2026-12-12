import * as T from 'three';
import type {SlimeCharacter} from '../../slime/character';
import type {Vec} from '../../slime/types';
import {elements} from '../../slime/elements';

export interface EchoFrame {surface:T.BufferGeometry;offset:T.Vector3;rotation?:T.Quaternion}
interface Snapshot {
 positions:Float32Array;normals:Float32Array;offset:T.Vector3;rotation?:T.Quaternion;element:number;
}
export class FluidEchoes {
 readonly root=new T.Group();
 private pending?:Snapshot;
 private elapsed=0;
 private ghosts:{mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;age:number;duration:number}[]=[];
 readonly reduced=matchMedia('(prefers-reduced-motion: reduce)');
 constructor(scene:T.Scene,private actor:SlimeCharacter,private layer=1,private frame?:()=>EchoFrame|undefined){
  this.root.name='dodge-echoes';scene.add(this.root);
 }
 // Only the main fluid cluster, before the dash stretches it. No GPU allocation on an empty dodge.
 private snapshot():Snapshot|undefined{
  const frame=this.frame?this.frame():{surface:this.actor.renderer.geometry,offset:new T.Vector3(...this.actor.surfaceOffset())};
  if(!frame)return;
  const {surface,offset,rotation}=frame;
  const {position,normal,cluster}=surface.attributes;
  const count=Math.min(position.count,surface.drawRange.count);
  if(!count)return;
  const positions=new Float32Array(count*3),normals=new Float32Array(count*3);
  let n=0;
  for(let i=0;i<count;i++){
   if(cluster.array[i]!==0)continue;
   for(let j=i*3;j<i*3+3;j++){positions[n]=position.array[j];normals[n++]=normal.array[j]}
  }
  if(n)return {positions:positions.subarray(0,n),normals:normals.subarray(0,n),offset,rotation,element:this.actor.element};
 }
 remember(){this.pending=this.snapshot();this.elapsed=0}
 reveal(){
  if(this.pending)this.show(this.pending,this.reduced.matches,true);
  this.pending=undefined;
 }
 capture(outline=false){
  if(this.reduced.matches&&!outline)return;
  const pose=this.snapshot();
  if(pose)this.show(pose,outline,false);
 }
 private show(pose:Snapshot,outline:boolean,perfect:boolean){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(pose.positions,3));
  geometry.setAttribute('normal',new T.BufferAttribute(pose.normals,3));
  const element=elements[pose.element];
  const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{tint:{value:new T.Color(element.color)},rim:{value:new T.Color(element.rim)},alpha:{value:1},outline:{value:outline?1:0},perfect:{value:perfect?1:0}},
   vertexShader:'varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
   fragmentShader:`varying vec3 n;varying vec3 v;uniform vec3 tint,rim;uniform float alpha,outline,perfect;
    void main(){
     float f=pow(clamp(1.-abs(dot(normalize(n),normalize(v))),0.,1.),1.2);
     vec3 color=mix(tint,rim,f);
     vec3 core=mix(vec3(.10,.17,.69),color,.38);
     vec3 glow=mix(core,vec3(1.05,1.48,1.82),smoothstep(.08,.53,f));
     color=mix(color,glow,perfect);
     gl_FragColor=vec4(color,alpha*mix(mix(.21+.77*f,.65+.35*f,perfect),smoothstep(.38,.83,f),outline));
    }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name=outline?'dodge-outline-fx':perfect?'perfect-dodge-echo':'fluid-afterimage-fx';
  mesh.position.copy(pose.offset);
  if(pose.rotation)mesh.quaternion.copy(pose.rotation);
  if(perfect){
   mesh.renderOrder=5;
   geometry.computeBoundingSphere();
   const center=geometry.boundingSphere!.center.clone().applyQuaternion(mesh.quaternion);
   if(!outline){
    mesh.scale.setScalar(1.08);mesh.position.addScaledVector(center,-.08);
   }
   // Keep the low silhouette readable through meadow grass, but not through
   // walls or hills. Planet chambers have their own local depth coordinates.
   if(this.layer===3&&!pose.rotation){
    const target=center.add(pose.offset).toArray() as Vec;
    mesh.onBeforeRender=(_renderer,_scene,camera)=>{
     material.depthTest=!!this.actor.world.cast(camera.position.toArray() as Vec,target,.01,true);
    };
   }
  }
  mesh.layers.set(this.layer);
  if(outline&&!perfect){geometry.computeBoundingSphere();mesh.scale.setScalar(1.12);mesh.position.addScaledVector(geometry.boundingSphere!.center,-.12)}
  this.root.add(mesh);this.ghosts.push({mesh,age:0,duration:perfect?(outline?.48:.92):outline?.22:.54});
 }
 step(dt:number){
  if(this.pending&&(this.elapsed+=dt)>.32)this.pending=undefined;
  for(let i=this.ghosts.length-1;i>=0;i--){
   const g=this.ghosts[i];g.age+=dt;
   if(g.age>=g.duration){g.mesh.removeFromParent();g.mesh.material.dispose();g.mesh.geometry.dispose();this.ghosts.splice(i,1)}
   else g.mesh.material.uniforms.alpha.value=1-T.MathUtils.smoothstep(g.age,0,g.duration);
  }
 }
 clear(){this.step(Infinity)}
 dispose(){this.clear();this.root.removeFromParent()}
}
