import * as T from 'three';
import {spawnPackModel} from '../model-pack';
import type {RanchPose} from '../ranch-models';
import type {Vec} from '../../slime/types';
import {pointAt} from '../duck-hop/stage';

export class Guest{
  readonly model;
  readonly body:T.Group;
  constructor(root:T.Group,asset:string,size:number,phase=0){
    this.model=spawnPackModel(T,'ranch-'+asset,size,{companion:true,manual:true,castShadow:true,placeholder:false,phaseOffset:phase});
    this.body=this.model.group;
    this.body.name='play-'+asset;
    this.body.visible=false;
    root.add(this.body);
  }
  show(at:Vec,look:Vec,pose:RanchPose,dt:number,roll=0,pitch=0){
    const b=this.body;
    const fresh=!b.visible;
    b.visible=true;
    b.position.fromArray(at);
    pointAt(b,look,fresh?1:dt);
    b.rotation.order='YXZ';b.rotation.x=pitch;b.rotation.z=roll;
    this.model.setPose?.(pose);
    this.model.advance?.(dt);
  }
}

// One draw call per flock. Sizes are in world units, with a soft halo
// around a much smaller, warm white core.
export class Glints{
  private readonly geo=new T.BufferGeometry();
  private readonly pos:T.BufferAttribute;
  private readonly tint:T.BufferAttribute;
  private readonly size:T.BufferAttribute;
  readonly mesh:T.Points;
  private used=0;
  constructor(group:T.Group,n:number){
    this.pos=new T.BufferAttribute(new Float32Array(n*3),3);
    this.tint=new T.BufferAttribute(new Float32Array(n*3),3);
    this.size=new T.BufferAttribute(new Float32Array(n),1);
    this.geo.setAttribute('position',this.pos);
    this.geo.setAttribute('tint',this.tint);
    this.geo.setAttribute('diameter',this.size);
    const mat=new T.ShaderMaterial({depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      uniforms:{height:{value:720}},
      vertexShader:`attribute vec3 tint; attribute float diameter; uniform float height;
      varying vec3 glow;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(diameter*height*projectionMatrix[1][1]/max(.1,-2.*view.z),2.,150.);
        glow=tint;
      }`,
      fragmentShader:`varying vec3 glow;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float core=1.-smoothstep(.06,.21,r);
        float halo=pow(max(0.,1.-r),2.8);
        gl_FragColor=vec4(glow*(halo*.86+core)+vec3(core*.56),1.);
      }`});
    this.mesh=new T.Points(this.geo,mat);
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=8;
    this.mesh.name='willow-night-lights';
    group.add(this.mesh);
  }
  dot(x:number,y:number,z:number,size:number,color:number){
    if(this.used>=this.size.count)return;
    const i=this.used++;
    this.pos.setXYZ(i,x,y,z);
    this.size.setX(i,size);
    this.tint.setXYZ(i,((color>>16)&255)/255,((color>>8)&255)/255,(color&255)/255);
  }
  flush(){
    this.geo.setDrawRange(0,this.used);
    this.mesh.visible=this.used>0;
    if(this.used){
      (this.mesh.material as T.ShaderMaterial).uniforms.height.value=innerHeight;
      this.pos.needsUpdate=this.tint.needsUpdate=this.size.needsUpdate=true;
    }
    this.used=0;
  }
}
