import { MeadowMotion } from '../../home/foliage/meadow-motion';
import type { SwingAreaEvent } from '../../slime/combat';
import type { AtlasPlants } from './plants';

type Actor = NonNullable<Parameters<MeadowMotion['updateContact']>[1]> & {element:number};
type Pulse = {x:number; z:number; radius:number; element:number; age:number; force:number};
const size=256, scale=5; // 20 cm texels, district-local metres
const life=2;
const kinds: Record<string,number> = {
  frost:0, growth:1, twister:1, fire:2, volt:3, pull:4, orbit:4, throw:4, burst:4, smash:5
};

// Repaint a short, bounded history in a snapped moving window. Never feed cosmetic
// contact back into MagicEnvironment's combustible cells or time snapshots.
export class VegetationMotion {
  readonly motion=new MeadowMotion();
  readonly pixels=new Uint8Array(size*size*4);
  private texture;
  private x0=0;
  private z0=0;
  private time=0;
  private fall=0;
  private last?:{x:number;z:number};
  private trail:{x:number;z:number;r:number;at:number;element:number}[]=[];
  private pulses:Pulse[]=[];
  private dirty=false;
  constructor(private plants:AtlasPlants) {
    const {T,G}=plants.t.stage;
    this.texture=new T.DataTexture(this.pixels,size,size,T.RGBAFormat);
    this.texture.needsUpdate=true;
    G.uTouchMap.value=this.texture;
    G.uTouchWindow.value.set(0,0,scale/size,0);
  }
  dispose(){
    const {G}=this.plants.t.stage;
    if(G.uTouchMap.value===this.texture){
      G.uTouchMap.value=null;
      G.uTouchWindow.value.w=0;
    }
    this.texture.dispose();
  }
  spell(kind:string,x:number,y:number,z:number,r:number) {
    if(Object.hasOwn(kinds,kind))this.hit(x,y,z,r,kinds[kind]);
  }
  strike(ev:SwingAreaEvent,reach:(from:[number,number,number],to:[number,number,number])=>number){
    const [x,y,z]=ev.origin;
    if(ev.shape==='Sphere'||ev.exec==='AoE'||ev.contact){
      this.hit(x,y,z,ev.radius,ev.element);
      return;
    }
    const [dx,,dz]=ev.forward;
    const length=ev.range*reach([x,y+.36,z],[x+dx*ev.range,y+.36,z+dz*ev.range]);
    const n=Math.max(1,Math.ceil(length/.6));
    for(let i=1;i<=n;i++){
      const d=length*i/n;
      this.hit(x+dx*d,y,z+dz*d,ev.shape==='Cone'?Math.max(.42,d*.65):ev.radius,ev.element);
    }
  }
  private hit(x:number,y:number,z:number,radius:number,element:number,force=1){
    const floor=this.plants.bed(x,z);
    if(floor===undefined||!Number.isFinite(radius)||Math.abs(y-floor)>Math.max(1,radius)+.65)return;
    radius=Math.max(.48,Math.min(12,radius));
    const prior=this.pulses.find(p=>p.element===element&&p.age<.09&&Math.hypot(x-p.x,z-p.z)<.38);
    if(prior){prior.radius=Math.max(prior.radius,radius);return}
    if(this.pulses.length>=32)this.pulses.shift();
    this.pulses.push({x,z,radius,element,force,age:0});
  }
  private stamp(x:number,z:number,r:number,weight:number,element:number,active:boolean){
    const u=(x-this.x0)*scale-.5,v=(z-this.z0)*scale-.5,span=r*scale;
    const x1=Math.min(size-1,Math.floor(u+span)),z1=Math.min(size-1,Math.floor(v+span));
    const data=this.pixels;
    for(let j=Math.max(0,Math.ceil(v-span));j<=z1;j++)
    for(let i=Math.max(0,Math.ceil(u-span));i<=x1;i++){
      const dx=i-u,dz=j-v,d2=dx*dx+dz*dz;
      if(d2>=span*span)continue;
      const d=Math.sqrt(d2),a=1-d/span;
      const pressure=Math.round(255*weight*a*a*(3-2*a)),k=4*(i+j*size);
      if(!pressure||pressure<data[k+3]&&(!active||data[k+2]>=8))continue;
      const dir=(element===4?-126:126)/Math.max(.35,d);
      data[k]=128+dx*dir; data[k+1]=128+dz*dir;
      data[k+2]=element+(active?8:0); data[k+3]=pressure;
    }
  }
  update(dt:number,actor?:Actor){
    this.time+=dt;
    const bed=actor?this.plants.bed(actor.position[0],actor.position[2]):undefined;
    this.motion.updateContact(dt,actor,bed??null);
    const {x,y,z,w}=this.motion.foot;
    if(!actor){this.fall=0;this.last=undefined}
    else if(!w){
      this.last=undefined;
      this.fall=actor.grounded||actor.swimming||actor.cling?0:Math.max(this.fall,-actor.velocity[1]);
    }else{
      if(this.fall>2)this.hit(x,y,z,Math.min(2.8,w+.35+.13*this.fall),5,Math.min(1,this.fall*.14));
      this.fall=0;
      const prior=this.last,dist=prior?Math.hypot(x-prior.x,z-prior.z):0;
      if(prior&&dist>Math.max(2,dt*28)){this.trail.length=0;this.pulses.length=0}
      else if(prior&&dist>.095){
        const n=Math.ceil(dist/.16);
        for(let i=0;i<n;i++){
          const px=prior.x+(x-prior.x)*i/n,pz=prior.z+(z-prior.z)*i/n;
          if(Math.abs((this.plants.bed(px,pz)??Infinity)-y)<.36)
            this.trail.push({x:px,z:pz,r:w+.18,element:actor.element,at:this.time});
        }
      }
      if(!prior||dist>.095)this.last={x,z};
    }
    while(this.trail.length&&(this.time-this.trail[0].at>=life||this.trail.length>320))this.trail.shift();
    const window=this.plants.t.stage.G.uTouchWindow.value;
    if(!w&&!this.pulses.length&&!this.trail.length&&!this.dirty)return;
    if(actor){
      this.x0=Math.floor(actor.position[0]/4)*4-24;
      this.z0=Math.floor(actor.position[2]/4)*4-24;
    }
    this.pixels.fill(0);
    for(const p of this.trail){
      const t=(this.time-p.at)/life;
      this.stamp(p.x,p.z,p.r,(1-t*t*(3-2*t))*.87,p.element,false);
    }
    if(w&&actor)this.stamp(x,z,w+.19,1,actor.element,false);
    for(const p of this.pulses){
      const wave=p.element===1||p.element===5;
      const t=p.age/(p.element===3?.42:wave?.84:.65);
      if(t<1)this.stamp(p.x,p.z,p.radius*(wave?Math.min(1,.36+2*t):1),p.force*(1-t*t),p.element,true);
      p.age+=dt;
    }
    this.pulses=this.pulses.filter(p=>p.age<.85);
    this.dirty=!!(w||this.trail.length||this.pulses.length);
    window.set(this.x0,this.z0,scale/size,this.dirty?1:0);
    this.texture.needsUpdate=true;
  }
}
