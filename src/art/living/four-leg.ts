import * as T from 'three';
import { blend, carve, ink, milk, pi, sin } from './studio';

// Relative targets leave the ankle parallel to the ground. The bind box stays
// independent of stride length, including when fitting a second level of detail.
export function flex(mesh:T.Mesh, offsets:((x:number,y:number,z:number,i:number)=>number[])[]){
  const g=mesh.geometry,p=g.attributes.position;
  g.computeBoundingBox();
  g.morphTargetsRelative=true;
  g.morphAttributes.position=offsets.map(fn=>{
    const a=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++)a.set(fn(p.getX(i),p.getY(i),p.getZ(i),i),3*i);
    return new T.BufferAttribute(a,3);
  });
  g.boundingSphere!.radius+=.18;
  mesh.updateMorphTargets();
}

export function leg(parent:T.Group,fine:boolean,side:number,front:boolean,h:number,w:number,x:number,z:number,
  coat:number,foot:number,kind:'paw'|'hoof'|'pad'|'claw'|'bird',stripe=false){
  const heavy=kind==='pad',bird=kind==='bird',paw=kind==='paw';
  const knee=heavy?.009:bird?.034:front?-.009:.033;
  const limb=carve(parent,bird||heavy?'leather':'pelt',f=>{
    f.stem((x,y,z)=>stripe&&y>-.76*h&&sin(y*83+z*19)>.13?ink:blend(coat,foot,-y/h*.42),
      [[0,.088,0,.01],[0,.021,0,w*(heavy?1.34:2.02)],[0,-h*.26,knee*.51,w*(heavy?1.14:1.63)],
       [0,-h*.46,knee,w*1.07],[0,-h*.66,-knee*.87,w*.87],[0,-h+.069,0,w*.9],[0,-h+.023,0,w*.39]],
       heavy?1.04:1.23,14);
    if(bird){
      for(const d of [-1,1])f.stem(foot,[[0,-h+.034,0,.018],[.016*d,-h+.014,.049,.014],[.029*d,-h+.009,.105,.002]]);
    }else{
      const r=w*(paw?1.46:heavy?1.09:1.19),a=Math.min(r*.7,.053);
      f.bulb(heavy?blend(coat,foot,.37):foot,0,-h+a,.013,r,a,r*1.29,0,0,0,16);
      if(paw||heavy||kind==='claw'){
        for(let j=-1;j<=1;j++){
          const toe=heavy?blend(coat,milk,.48):blend(foot,milk,.2);
          f.bulb(toe,j*r*.52,-h+a*.68,.013+r*(1.07-.19*j*j),r*.33,a*(heavy?.46:.6),r*(heavy?.31:.43),0,j*.21,0,9);
          if(kind==='claw')f.stem(milk,[[j*r*.5,-h+.023,.069,.014],[j*r*.62,-h+.021,.106,.009],[j*r*.7,-h+.006,.127,.001]]);
        }
      }else if(fine)f.stem(ink,[[0,-h+a*1.49,.013+r*1.07,.002],[0,-h+a,.013+r*1.31,.003],[0,-h+.005,.013+r*.81,.001]]);
    }
  },fine);
  limb.position.set(side*x,h,z);
  limb.name='four-foot';
  flex(limb,[
    (_,y)=>[0,0,T.MathUtils.smoothstep(-y/h,.02,.81)*.2],
    (_,y)=>[0,T.MathUtils.smoothstep(-y/h,.12,.81)*.12,Math.max(0,1-Math.abs(y/h+.46)*3)*knee*.86],
    (_,y)=>[0,T.MathUtils.smoothstep(-y/h,.04,.78)*.12,0],
    (_,y)=>[T.MathUtils.smoothstep(-y/h,.04,.78)*.2,0,0],
  ]);
  const offset=(side>0?.5:0)+(front?.23:0);
  return (phase:number,walk:number,stride:number,ground:number,pivot:number)=>{
    const cycle=(phase+offset)%1, up=Math.max(0,(cycle-.61)/.39);
    const lift=sin(pi*up)**2;
    const sweep=up>0?.61*(up*up*(3-2*up)-.5):.305-cycle;
    const weights=limb.morphTargetInfluences!;
    // Tangential movement at each hip is (z, -x) times signed yaw.
    const sweepWeight=walk*stride*sweep/.2;
    weights[0]=sweepWeight*(1-Math.abs(pivot)-side*x*pivot/.245);
    weights[3]=sweepWeight*z*pivot/.245;
    weights[1]=walk*lift*(heavy?.36:bird?.82:.55);
    weights[2]=ground/.12;
  };
}
