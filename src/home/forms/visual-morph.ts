import * as T from 'three';
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js';
import type {FormChoice} from './moves';
import type {Vec} from '../../slime/types';

// Dynamic island characters use the main camera's detail layer. Attach each new
// effect when it enters the scene, including pooled groups populated later.
const layered=new WeakSet<T.Object3D>();
export function detailLayer(object:T.Object3D){
  if(layered.has(object))return;
  layered.add(object);
  object.layers.set(3);
  object.addEventListener('childadded',e=>detailLayer(e.child));
  for(const child of object.children)detailLayer(child);
}

const colors={slime:0x8ceadf,phoebe:0xafeaff,guardian:0xffc565,florolo:0xff8fba};
const tau=2*Math.PI;

export class MorphEffect {
  private root=new T.Group();
  private droplets:T.InstancedMesh;
  private symbols:T.Mesh[]=[];
  private light:T.MeshBasicMaterial;
  private dew:T.MeshBasicMaterial;
  private matrix=new T.Object3D();
  private originalScale?:T.Vector3;
  private previous?:T.Object3D;
  private age=0;
  constructor(scene:T.Scene,position:Vec,private id:FormChoice,private actor?:T.Group,from?:T.Object3D){
    this.root.position.fromArray(position);
    this.light=new T.MeshBasicMaterial({color:colors[id],side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});
    this.dew=new T.MeshBasicMaterial({color:0xb4fff2,transparent:true,depthWrite:false});
    this.droplets=new T.InstancedMesh(new T.SphereGeometry(.052,8,7),this.dew,30);
    this.droplets.frustumCulled=false;this.root.add(this.droplets);
    const geometry=id==='guardian'
      ?new T.LatheGeometry([[.97,0],[1.04,.11],[.86,.29],[.78,.97],[.54,1.41],[.24,1.61],[.09,1.78]].map(([r,y])=>new T.Vector2(r,y)),36,0,Math.PI*.98)
      :id==='florolo'?new T.SphereGeometry(.12,7,6)
      :new T.TorusGeometry(1,.025,6,70,id==='phoebe'?Math.PI*1.54:tau);
    const count=id==='guardian'?2:id==='florolo'?18:id==='phoebe'?3:2;
    for(let i=0;i<count;i++){
      const mesh=new T.Mesh(geometry,this.light);
      this.symbols.push(mesh);this.root.add(mesh);
    }
    this.originalScale=actor?.scale.clone();
    // Snapshot the outgoing pose before the original instance returns to its pool.
    if(from){
      this.previous=cloneRig(from);
      this.previous.visible=true;
      this.previous.position.set(0,0,0);
      this.root.add(this.previous);
    }
    this.root.name='凝露幻形 · '+id;detailLayer(this.root);
    scene.add(this.root);this.step(0);
  }
  step(dt:number){
    this.age+=dt;
    const u=Math.min(1,this.age/.6), arc=Math.sin(Math.PI*u);
    const rise=this.id==='slime'?1-u:u;
    if(this.previous){
      const drain=1-T.MathUtils.smoothstep(u,0,.58);
      this.previous.visible=drain>.015;
      this.previous.scale.set(.35+drain*.65,drain,.35+drain*.65);
    }
    if(this.actor&&this.originalScale&&this.id!=='slime'){
      const scale=T.MathUtils.smoothstep(u,.12,.9);
      this.actor.scale.copy(this.originalScale).multiply(new T.Vector3(.68+.32*scale,.10+.90*scale,.68+.32*scale));
    }
    this.light.opacity=arc*(this.id==='guardian'?.64:.95);
    this.dew.opacity=arc;
    for(let i=0;i<this.droplets.count;i++){
      const a=i*2.39996+u*3.3, fraction=(i+.5)/this.droplets.count;
      const height=(.28+fraction*1.66)*rise;
      const r=(.31+fraction*.48)*(.45+.68*arc);
      this.matrix.position.set(Math.sin(a)*r,height,Math.cos(a)*r);
      this.matrix.scale.set(.57+arc,.35+arc*1.35,.57+arc);
      this.matrix.updateMatrix();this.droplets.setMatrixAt(i,this.matrix.matrix);
    }
    this.droplets.instanceMatrix.needsUpdate=true;
    this.symbols.forEach((mesh,i)=>{
      if(this.id==='guardian'){
        const s=i?-1:1;
        mesh.position.set(s*(1-arc)*.7,u*.19,0);mesh.rotation.y=i*Math.PI+u*.51;
      }else if(this.id==='florolo'){
        const a=i*2.4+u*3.7;
        mesh.position.set(Math.cos(a)*(.35+arc*.58),.14+rise*(.4+1.58*i/18),Math.sin(a)*(.35+arc*.58));
        mesh.rotation.set(.9,a+1,u*2.5);mesh.scale.set(.74,.21,1.55);
      }else{
        mesh.position.y=.1+rise*(.55+i*.19);mesh.scale.setScalar(.51+arc*.76);
        mesh.rotation.set(this.id==='phoebe'?1.0+i*.45:Math.PI/2,i*.72,u*3.3+i);
      }
    });
    return u>=1;
  }
  dispose(){
    if(this.actor&&this.originalScale)this.actor.scale.copy(this.originalScale);
    this.root.removeFromParent();
    if(this.previous){
      const rigs=new Set<T.Skeleton>();
      this.previous.traverse(o=>{if((o as T.SkinnedMesh).isSkinnedMesh)rigs.add((o as T.SkinnedMesh).skeleton);});
      for(const skel of rigs)skel.dispose();
    }
    this.droplets.geometry.dispose();this.droplets.dispose();
    this.symbols[0].geometry.dispose();this.light.dispose();this.dew.dispose();
  }
}
