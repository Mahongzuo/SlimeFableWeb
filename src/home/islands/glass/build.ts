import {snowFinish} from '../../../world/snow/finish';
import {waterfront} from './headland';
import {valleyWater} from '../../../zones/lake-water';
import * as T from 'three';
import type {Box,Vec} from '../../../slime/types';
import type {FluidVolume,GroundSurface} from '../../../slime/world';
import {SEA_LEVEL} from '../../layout';
import {siteInfo,type GlassId} from './sites';

import {ivory, bronze, green, iron} from './palette';
export {ivory, bronze, green, iron};
const up=new T.Vector3(0,1,0);
type Part='block'|'deck'|'ball'|'stem'|'spire'|'glass'|'globe'|'stone'|'roof';
export class Build {
  readonly finishSurface?:ReturnType<typeof waterfront>;
  readonly root=new T.Group();
  readonly viewer:Vec=[Infinity,0,Infinity];
  readonly boxes:Box[]=[];
  readonly ground:GroundSurface[]=[];
  readonly fluids:FluidVolume[]=[];
  readonly cleanup:(()=>void)[]=[];
  readonly animate:((time:number)=>void)[]=[];
  private batches=new Map<Part,{matrix:T.Matrix4,color:T.Color}[]>();
  private dummy=new T.Object3D();
  private cx:number;
  private cz:number;
  get daylight():{value:number}{return this.ctx?.U?.uDaylight??{value:1};}
  constructor(readonly id:GlassId,readonly ctx?:any){
    [this.cx,this.cz]=siteInfo[id].center;
    this.root.position.set(this.cx,SEA_LEVEL,this.cz);
    this.root.name=id;
    if(ctx)this.finishSurface=waterfront(this);
  }
  part(type:Part,c:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0){
    const a=this.dummy;
    a.position.set(x,y,z);a.scale.set(w,h,d);a.rotation.set(rx,ry,rz);a.updateMatrix();
    if(!this.batches.has(type))this.batches.set(type,[]);
    this.batches.get(type)!.push({matrix:a.matrix.clone(),color:new T.Color(c)});
  }
  box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,solid=false){
    this.part('block',c,x,y,z,w,h,d);
    if(solid)this.hit(x,y,z,w,h,d);
  }
  hit(x:number,y:number,z:number,w:number,h:number,d:number){
    x+=this.cx;y+=SEA_LEVEL;z+=this.cz;
    this.boxes.push({min:[x-w/2,y-h/2,z-d/2],max:[x+w/2,y+h/2,z+d/2],name:this.id});
  }
  floor(x:number,y:number,z:number,w:number,d:number,slope=0){
    x+=this.cx;z+=this.cz;
    this.ground.push({min:[x-w/2,z-d/2],max:[x+w/2,z+d/2],height:y+SEA_LEVEL,slope:[0,slope]});
  }
  pool(x:number,y:number,z:number,w:number,d:number){
    if(this.ctx){
      const surface=valleyWater(this.ctx,new T.PlaneGeometry(w,d),this.cx+x,SEA_LEVEL+y,this.cz+z,.18,.04,{
        calm:.72,minReflect:.12,absorb:[.57,.2,.14],shoreFoam:.045,
        band:{colors:[0x98d6bc,0x408f8b,0x206872,0x103855],stops:[.35,1.2,3]},
      });
      const water=surface.material;
      water.uniforms.poolSize={value:new T.Vector4(this.cx+x,this.cz+z,w/2,d/2)};
      water.fragmentShader='uniform vec4 poolSize;\n'+water.fragmentShader.replace('vec3 col = mix(refr, refl, F);',`
        vec2 localPool=vWorld.xz-poolSize.xy;
        vec2 edgeDist=poolSize.zw-abs(localPool);
        float distanceToTile=min(edgeDist.x,edgeDist.y);
        float rip=texture2D(tFoam,localPool*.13+t*.014).g;
        float caustic=pow(.5+.5*cos(localPool.x*4.+sin(localPool.y*3.+t)+rip*8.),6.);
        vec3 col=mix(refr,refl,F);
        col+=vec3(.071,.32,.39)*(.17+.2*caustic)*uDaylight;
        col+=vec3(.074,.26,.31)*(.59+.41*rip)*exp(-max(0.,distanceToTile)*3.);
        col+=vec3(.031,.104,.14)*(1.-uDaylight)*(.57+.79*rip);
      `);
      surface.position.set(x,y,z);surface.userData.mirrorCadence=2;
      this.root.add(surface);
    }
    x+=this.cx;z+=this.cz;
    this.fluids.push({min:[x-w/2,z-d/2],max:[x+w/2,z+d/2],level:SEA_LEVEL+y,sink:.14});
  }
  beam(c:number,a:Vec,b:Vec,r:number){
    const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=dir.length();
    const q=new T.Quaternion().setFromUnitVectors(up,dir.normalize());
    const e=new T.Euler().setFromQuaternion(q);
    this.part('stem',c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,e.x,e.y,e.z);
  }
  ramp(x:number,z:number,end:number,high:number,low:number,width:number,c:number,rails=true){
    const depth=end-z,angle=Math.atan2(high-low,depth);
    this.part('deck',c,x,(high+low)/2-.12/Math.cos(angle),(z+end)/2,width,.24,Math.hypot(depth,high-low),angle);
    this.floor(x,high,(z+end)/2,width,depth,(low-high)/depth);
    if(rails)for(const s of [-1,1]){
      const xx=x+s*(width/2-.11);
      this.beam(bronze,[xx,high+.9,z],[xx,low+.9,end],.065);
      const count=Math.ceil(depth/1.8);
      for(let i=0;i<=count;i++){
        const y=high+(low-high)*i/count;
        this.part('stem',green,xx,y+.44,z+depth*i/count,.05,.89,.05);
      }
    }
  }
  finish(){
    for(const [key,parts] of this.batches){
      const glass=key==='glass',glow=key==='globe';
      const geo=key==='stem'?new T.CylinderGeometry(1,1,1,8):key==='spire'?new T.ConeGeometry(1,1,10):
        key==='roof'?new T.CylinderGeometry(.32,1,1,4,1,false,Math.PI/4):
        key==='stone'?new T.DodecahedronGeometry(1,0):
        key==='ball'||glow?new T.SphereGeometry(1,10,7):new T.BoxGeometry();
      const mat=glow?new T.MeshBasicMaterial():new T.MeshStandardMaterial({
        transparent:glass,opacity:glass?.28:1,depthWrite:!glass,
        roughness:glass?.16:.78,metalness:glass?.18:.03,
      });
      if(mat instanceof T.MeshStandardMaterial)this.finishSurface?.(mat,key==='deck'?'block':key);
      if(key==='deck')snowFinish(mat,false,'true','true');
      if(key==='roof'||glass||key==='spire')snowFinish(mat,glass);
      const mesh=new T.InstancedMesh(geo,mat,parts.length);
      parts.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
      mesh.receiveShadow=true;mesh.castShadow=!glass&&!glow;
      mesh.renderOrder=glass?3:0;mesh.name=key;this.root.add(mesh);
    }
    this.batches.clear();
  }
  dispose(){
    this.root.removeFromParent();
    for(const fn of this.cleanup.splice(0))fn();
    const resources=new Set<T.BufferGeometry|T.Material>();
    this.root.traverse(o=>{
      if(o.userData.releaseWater){o.userData.releaseWater();resources.add((o as T.Mesh).geometry);return;}
      if(o instanceof T.InstancedMesh)o.dispose();
      if(o instanceof T.Mesh||o instanceof T.Points){
        resources.add(o.geometry);resources.add(o.material);
      }
    });
    resources.forEach(r=>r.dispose());this.animate.length=0;this.root.clear();
  }
}
