import * as T from 'three';
import type {CombatTarget} from './combat';
import {TIDE,type TideView} from './tide';
import type {Vec} from './types';

const tau=2*Math.PI;
const unit=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>1-(1-unit(x))**3;
const vertexShader=`
varying vec3 n,v;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  n=normalMatrix*normal; v=-p.xyz;
  gl_Position=projectionMatrix*p;
}`;
const fragmentShader=`
varying vec3 n,v;
uniform float opacity,crystal;
void main(){
  vec3 N=normalize(n),V=normalize(v);
  float rim=pow(1.-abs(dot(N,V)),2.8);
  vec3 R=reflect(-V,N);
  float light=pow(max(0.,dot(R,normalize(vec3(-.45,.65,.55)))),16.);
  float caustic=pow(1.-abs(sin(3.*R.y+1.6*R.x)),5.);
  vec3 blue=mix(vec3(.045,.28,.56),vec3(.56,.94,1.),.5+.5*R.y);
  vec3 color=blue+vec3(.68,.95,1.)*(rim+light*1.8+caustic*.35);
  float alpha=mix(.055+.82*rim+.08*light,.7+.25*rim+.15*light,crystal);
  gl_FragColor=vec4(color,alpha*opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** World-space glass and suspended rain. Only the distant wall of the field tints the backdrop. */
export class TideVfx implements TideView {
  private root?:T.Group;
  private elapsed=0;
  private burst=-1;
  private actors=new Map<CombatTarget,{group:T.Group;drops:{mesh:T.Mesh;born:number;start:T.Vector3}[];ring:T.Mesh}>();
  private animate:((age:number,collapse:number,burst:number)=>void)[]=[];
  constructor(private parent:T.Object3D){}

  open(center:Vec,radius:number,targets:CombatTarget[]){
    this.reset();
    const root=this.root=new T.Group();
    root.name='still-tide';root.position.fromArray(center);this.parent.add(root);
    const glass=(crystal=0)=>new T.ShaderMaterial({vertexShader,fragmentShader,
      uniforms:{opacity:{value:1},crystal:{value:crystal}},side:crystal?T.FrontSide:T.BackSide,
      transparent:true,depthWrite:false});
    const pearl=(color:number)=>new T.MeshBasicMaterial({color,transparent:true,depthWrite:false});
    const shell=new T.Mesh(new T.SphereGeometry(1,48,28),glass());
    shell.position.y=.64;root.add(shell);
    const rim=new T.Mesh(new T.TorusGeometry(1,.003,6,96),pearl(0xaff8ff));
    rim.rotation.x=Math.PI/2;rim.position.y=.15;root.add(rim);
    const rain=new T.InstancedMesh(new T.SphereGeometry(1,7,5),pearl(0xc5f8ff),88);
    const pose=new T.Object3D();
    for(let i=0;i<rain.count;i++){
      const a=i*2.4,d=radius*Math.sqrt((i*.618)%1)*.85,r=.008+.014*((i*1.37)%1);
      pose.position.set(Math.cos(a)*d,.18+((i*.283)%1)*2.35,Math.sin(a)*d);
      pose.scale.set(r,2.1*r,r);pose.updateMatrix();rain.setMatrixAt(i,pose.matrix);
    }
    root.add(rain);
    // Short branching seams suspended just inside the shell.
    const points:T.Vector3[]=[];
    for(let i=0;i<17;i++){
      const a=i*tau/17,y=.1+.85*(i*.483%1);
      const at=(u:number,h:number)=>new T.Vector3(Math.cos(u),h,Math.sin(u)).normalize().multiplyScalar(radius*.985);
      let p=at(a,y);
      for(let j=1;j<=5;j++){
        const q=at(a+.017*j+.023*Math.sin(j*9+i),y-.065*j);
        points.push(p,q);if(j===3)points.push(q,at(a+.115,y-.2));
        p=q;
      }
    }
    const seams=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({color:0xd7fbff,transparent:true,depthWrite:false}));
    seams.position.y=.64;root.add(seams);
    this.animate.push((age,c,b)=>{
      const grow=ease(age/.28),fade=1-unit(b/.38);
      shell.scale.setScalar(radius*grow*(1+.1*ease(b/.42)));
      shell.material.uniforms.opacity.value=(.56+.44*(1-grow)+c*.32)*fade;
      rim.scale.setScalar(radius*grow*(1+.18*ease(b/.44)));
      rim.material.opacity=(.28+.48*(1-grow)+.28*c)*fade;
      rain.material.opacity=grow*fade*.82;
      seams.material.opacity=c*fade*.76;
    });
    for(const t of targets)this.addTarget(t,root,glass,pearl);
    root.traverse(o=>{o.layers.enable(1);o.renderOrder=42;});
    this.update(0,TIDE.duration,new Map(targets.map(t=>[t,true])));
  }
  private addTarget(t:CombatTarget,root:T.Group,glass:(v?:number)=>T.ShaderMaterial,pearl:(color:number)=>T.MeshBasicMaterial){
    const group=new T.Group();root.add(group);
    // Creature footprints include wings and fully extended attacks. Frame the resting body.
    const radius=Math.max(.74,Math.min(2.15,(t.visualRadius??0)*.68));
    const height=Math.max(1.05,radius*.91);
    group.position.fromArray(t.position).sub(root.position);group.position.y+=height*.84;
    const halo=new T.Mesh(new T.SphereGeometry(1,28,18),glass());
    halo.scale.set(radius,height,radius);group.add(halo);
    const ring=new T.Mesh(new T.TorusGeometry(radius+.12,.011,6,64),pearl(0xbef5ff));
    ring.rotation.x=Math.PI*.44;ring.visible=false;group.add(ring);
    const dropGeo=new T.LatheGeometry([[0,-.11],[.062,-.09],[.09,-.05],[.091,0],[.065,.06],[.027,.122],[0,.183]]
      .map(([x,y])=>new T.Vector2(x,y)),16);
    dropGeo.computeVertexNormals();
    const mat=glass(1);
    const drops=Array.from({length:4},()=>{
      const mesh=new T.Mesh(dropGeo,mat);mesh.visible=false;group.add(mesh);
      return {mesh,born:Infinity,start:new T.Vector3()};
    });
    this.actors.set(t,{group,drops,ring});
    const wave=new T.Mesh(new T.TorusGeometry(1,.018,6,72),pearl(0xadf9ff));
    wave.rotation.x=Math.PI/2;wave.position.y=-.45;group.add(wave);
    const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),pearl(0x91eaff),32);
    shards.frustumCulled=false;group.add(shards);
    const pose=new T.Object3D(),dest=new T.Vector3();
    this.animate.push((age,c,b)=>{
      const gather=1-.76*c,explode=b>=0,fade=1-unit(b/.38);
      halo.material.uniforms.opacity.value=ease(age/.2)*(.68+c*.3)*fade;
      ring.material.opacity=fade*.88;ring.scale.setScalar(gather);
      mat.uniforms.opacity.value=1-unit(b/.12);
      for(const [i,d] of drops.entries()){
        if(!d.mesh.visible)continue;
        const f=ease((age-d.born)/.29),a=i*Math.PI/2+age*.98;
        dest.set((radius+.11)*Math.cos(a),.3+.24*Math.sin(2*a+.45),(radius+.11)*Math.sin(a)).multiplyScalar(gather);
        d.mesh.position.lerpVectors(d.start,dest,f);d.mesh.position.y+=Math.sin(f*Math.PI)*.32;
        d.mesh.scale.setScalar(Math.sqrt(radius/.74)*(.4+.85*f)*(1+.08*Math.sin(age*6+i)));
      }
      wave.visible=shards.visible=explode;
      if(!explode)return;
      wave.material.opacity=.92*(1-unit(b/.55));wave.scale.setScalar(.12+ease(b/.55)*2.05);
      shards.material.opacity=1-unit(b/.58);
      for(let i=0;i<shards.count;i++){
        const a=i*2.4,d=(1.25+i%7*.16)*ease(b/.72);
        pose.position.set(Math.cos(a)*d,(i%9-3)*b*.85-b*b*4,Math.sin(a)*d);
        pose.rotation.set(a+b*7,a*3,b*5);pose.scale.set(.024,.04+.013*(i%6),.026);
        pose.updateMatrix();shards.setMatrixAt(i,pose.matrix);
      }
      shards.instanceMatrix.needsUpdate=true;
    });
  }
  drop(t:CombatTarget,point:Vec,count:number){
    const actor=this.actors.get(t);
    if(!actor||!this.root)return;
    const d=actor.drops[count-1];d.born=this.elapsed;d.mesh.visible=true;
    d.start.fromArray(point).sub(this.root.position).sub(actor.group.position);
    actor.ring.visible=count===4;
  }
  release(){this.burst=0;}
  update(dt:number,left:number,marks:ReadonlyMap<CombatTarget,unknown>){
    if(!this.root)return;
    this.elapsed+=dt;
    if(this.burst>=0){
      this.burst+=dt;
      if(this.burst>.62){this.reset();return;}
    }else for(const [t,a] of this.actors)a.group.visible=marks.has(t);
    const collapse=this.burst>=0?1:unit(1-left/.4)**2;
    for(const step of this.animate)step(this.elapsed,collapse,this.burst);
  }
  reset(){
    if(!this.root)return;
    const assets=new Set<{dispose():void}>();
    this.root.traverse(o=>{
      if(o instanceof T.Mesh||o instanceof T.Line){assets.add(o.geometry);assets.add(o.material);}
      if(o instanceof T.InstancedMesh)assets.add(o);
    });
    for(const a of assets)a.dispose();
    this.root.removeFromParent();this.root=undefined;this.elapsed=0;this.burst=-1;
    this.actors.clear();this.animate=[];
  }
}
