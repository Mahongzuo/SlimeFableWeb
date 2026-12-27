import * as T from 'three';
import {spawnPackModel} from '../model-pack';
import type {SlimeCharacter} from '../../slime/character';
import type {Vec} from '../../slime/types';
import {bank} from './story';
import './style.css';

export const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export const smooth=(n:number)=>n*n*(3-2*n);
export function arc(a:Vec,b:Vec,u:number,h:number):Vec{
  return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u+4*h*u*(1-u),a[2]+(b[2]-a[2])*u];
}
export function pointAt(group:T.Group,p:Vec,dt:number){
  const dx=p[0]-group.position.x,dz=p[2]-group.position.z;
  if(Math.hypot(dx,dz)<.02)return;
  const diff=Math.atan2(dx,dz)-group.rotation.y;
  group.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*13);
}

// Read only the main fluid cluster. The simulation runs behind the display
// pose, so use the same translation the slime renderer applies.
export function crown(s:SlimeCharacter):Vec{
  const [x,y,z]=s.position,mesh=s.latest;
  let h=.43-.24*s.spread;
  if(mesh?.count){
    const [ox,oy,oz]=s.surfaceOffset();
    const main=mesh.clusterIds.indexOf(0);
    let top=0;
    if(main>=0&&s.mobileBody)top=mesh.centers[main][1]+mesh.radii[main][1]+oy-y;
    else for(let i=0;i<mesh.count;i+=3){
      if(mesh.slots[i]!==main)continue;
      const j=i*3;
      if(Math.abs(mesh.positions[j]+ox-x)<.18&&Math.abs(mesh.positions[j+2]+oz-z)<.18)
        top=Math.max(top,mesh.positions[j+1]+oy-y);
    }
    if(top>.012&&top<1.2)h=top;
  }
  return [x,y+h-.012,z];
}

export class PierStage{
  readonly root=new T.Group();
  readonly ducks=Array.from({length:4},(_,i)=>{
    const duck=spawnPackModel(T,'ranch-duckling',.56-.025*i,{
      companion:true,castShadow:true,manual:true,placeholder:false,phaseOffset:i*.24
    });
    duck.group.name='willow-duck-'+i;
    this.root.add(duck.group);
    return duck;
  });
  readonly hint=document.createElement('aside');
  private readonly dots=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:0xffe181}),16);
  private readonly drops=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffdb70}),14);
  private readonly temp=new T.Object3D();
  private burstAt:Vec=[0,0,0];
  private age=1;
  constructor(scene:T.Scene){
    this.root.name='willow-duck-hop';
    this.dots.frustumCulled=this.drops.frustumCulled=false;
    this.root.add(this.dots,this.drops);
    scene.add(this.root);
    this.hint.className='pier-caption';this.hint.hidden=true;
    document.body.append(this.hint);
  }
  caption(title:string,sub:string){
    const h=this.hint;
    h.hidden=!title;
    if(title&&h.textContent!==title+sub){
      const line=document.createElement('strong'),tip=document.createElement('span');
      line.textContent=title;tip.textContent=sub;h.replaceChildren(line,tip);
    }
  }
  burst(v:Vec,water=false){
    this.burstAt=[...v];this.age=0;
    this.drops.material.color.setHex(water?0x9efffa:0xffda65);
  }
  paint(t:number,dt:number,guide:boolean,from:Vec,to?:Vec){
    const o=this.temp;
    this.dots.visible=guide;
    if(guide){
      this.dots.count=to?9:16;
      for(let i=0;i<this.dots.count;i++){
        const a=i*Math.PI/8;
        if(to)o.position.fromArray(arc(from,to,(i+.5+t*1.8)%9/9,.56));
        else o.position.set(bank.x+.83*Math.cos(a),.11+.022*Math.sin(2*t+a),bank.z+.56*Math.sin(a));
        o.rotation.set(0,0,0);o.scale.setScalar(.023+.009*Math.cos(a*2-4*t));
        o.updateMatrix();this.dots.setMatrixAt(i,o.matrix);
      }
      this.dots.instanceMatrix.needsUpdate=true;
    }
    this.age+=dt;
    this.drops.visible=this.age<.72;
    if(!this.drops.visible)return;
    const u=this.age/.72;
    for(let i=0;i<14;i++){
      const a=i*2.4,d=(.18+.56*u)*(1+.13*(i%3));
      o.position.fromArray(this.burstAt);
      o.position.x+=d*Math.sin(a);o.position.z+=d*Math.cos(a);
      o.position.y+=.08+u*(1.6+i%4*.56)-1.85*u*u;
      o.scale.set(.045*(1-u),.13*(1-u),.045*(1-u));o.rotation.set(.5*Math.cos(a),a,-.6+u*2);
      o.updateMatrix();this.drops.setMatrixAt(i,o.matrix);
    }
    this.drops.instanceMatrix.needsUpdate=true;
  }
}
