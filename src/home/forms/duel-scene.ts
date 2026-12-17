import * as T from 'three';
import type {Body,Fighter} from './journal';
import type {Vec} from '../../slime/types';

const smooth=T.MathUtils.smoothstep;
const palettes={
  florolo:[0xff627d,0xffb1c5,0xffe7aa],
  guardian:[0x60c9ff,0xbbfaff,0xf7fcff],
  phoebe:[0xffbf49,0xffed94,0xfffae1],
};

/** Presentation time is independent of the challenge clock, including a short skip dissolve. */
export class DuelScene {
  readonly focus=new T.Vector3();
  readonly duration:number;
  readonly direction:number;
  readonly sparks:T.InstancedMesh;
  private readonly dummy=new T.Object3D();
  private age=0;
  private skipping=false;
  private fade=1;
  get fadeWeight(){return this.fade;}
  get progress(){return Math.min(1,this.age/this.duration);}
  get done(){return this.progress>=1||this.fade<=0;}
  get weight(){return smooth(this.fade,0,1)*smooth(this.progress,0,this.result?.41:.32)*(1-smooth(this.progress,this.result?.57:.61,1));}
  get gesture(){return this.fade*smooth(this.progress,.1,.42)*(1-smooth(this.progress,.53,.84));}
  constructor(readonly id:Fighter,readonly result:string|undefined,readonly body:Body,
    readonly feet:Vec,player:Vec,readonly reduced:boolean){
    this.duration=reduced?.62:result?2.65:2.4;
    this.focus.fromArray(result?player:feet);
    this.focus.y+=result&&body==='slime'?.28:1.12;
    this.direction=Math.atan2(player[0]-feet[0],player[2]-feet[2]);
    const mesh=this.sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({transparent:true,depthWrite:false}),id==='phoebe'?40:24);
    mesh.layers.set(3);mesh.frustumCulled=false;mesh.visible=false;
    const color=new T.Color();
    for(let i=0;i<mesh.count;i++)mesh.setColorAt(i,color.setHex(palettes[id][i%3]));
  }
  skip(){this.skipping=true;}
  advance(dt:number){
    if(this.skipping)this.fade=Math.max(0,this.fade-dt/.28);
    else this.age+=dt;
    const mesh=this.sparks,t=this.progress,w=this.weight;
    mesh.visible=!this.reduced&&w>0;
    if(!mesh.visible)return;
    const flower=this.id==='florolo',gold=this.id==='phoebe',d=this.dummy;
    const scale=this.result&&this.body==='slime'?.66:1;
    for(let i=0;i<mesh.count;i++){
      const k=gold?i>>1:i,seed=k*.618034%1,u=(seed+.7*t)%1;
      const a=k*2.4+t*(flower?3.8:gold?-1.5:.86);
      const radius=scale*(.64+.37*Math.sin(k*39)**2+.21*t);
      const y=flower?u*2.2-1.1:gold?u*2.6-1.3:1.22-u*2.3;
      d.position.copy(this.focus);
      d.position.x+=Math.sin(a)*radius;d.position.z+=Math.cos(a)*radius;d.position.y+=y*scale;
      const size=Math.sin(u*Math.PI)*w*scale*(.6+.4*Math.sin(22*t+i)**2);
      if(flower){
        d.rotation.set(a,7*t+i,4*t-i);d.scale.set(.041,.074,.012);
      }else if(gold){
        d.rotation.set(0,a,(i%2?Math.PI/2:0)+.24);d.scale.set(.012,.092,.012);
      }else{
        d.rotation.set(.21,5*t+i,.22*Math.sin(a));d.scale.set(.032,.095,.032);
      }
      d.scale.multiplyScalar(size);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  dispose(){
    this.sparks.removeFromParent();this.sparks.dispose();this.sparks.geometry.dispose();
    (this.sparks.material as T.Material).dispose();
  }
}
