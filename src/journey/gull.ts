import type {Vec} from '../slime/types';

const radius=.98;
// The player's position is sampled only at takeoff. Fly a tangent into an orbit above the cache.
export class HuntFlight {
  private target?:Vec;
  private entry=0;
  private heading=0;
  private distance=0;
  private clock=0;
  private pitch=0;
  private origin:Vec=[0,0,0];
  private last:Vec=[0,0,0];
  reset(){this.target=undefined}
  step(dt:number,player:Vec,hunt?:Vec,companion=false){
    if(!hunt||companion){this.reset();return}
    if(!this.target||hunt.some((v,i)=>v!==this.target![i])){
      let [x,y,z]=this.target?this.last:player;
      if(!this.target)y+=1.55;
      let d=Math.hypot(hunt[0]-x,hunt[2]-z);
      if(d<radius){x=hunt[0]+radius;z=hunt[2];d=radius}
      this.heading=Math.atan2(hunt[0]-x,hunt[2]-z)+Math.asin(radius/d);
      this.entry=Math.sqrt(Math.max(0,d*d-radius*radius));
      this.target=[...hunt];this.origin=this.last=[x,y,z];
      this.distance=this.clock=this.pitch=0;
    }
    const delta=Math.min(.1,Math.max(0,dt));
    this.clock+=delta;
    const remaining=this.entry-this.distance;
    this.distance+=delta*(1.38+Math.min(1.75,Math.max(0,remaining)));
    const orbit=this.distance>=this.entry;
    const arc=Math.max(0,this.distance-this.entry)/radius;
    const angle=this.heading-arc;
    const [ox,oy,oz]=this.origin;
    const x=orbit?hunt[0]+radius*Math.cos(angle):ox+this.distance*Math.sin(angle);
    const z=orbit?hunt[2]-radius*Math.sin(angle):oz+this.distance*Math.cos(angle);
    const u=Math.min(1,this.distance/Math.max(this.entry,.01));
    const y=oy+(hunt[1]+1.87-oy)*u+.49*Math.sin(u*Math.PI)+.073*Math.sin(this.clock*3);
    const [px,py,pz]=this.last;
    const speed=Math.hypot(x-px,z-pz);
    if(speed>1e-7)this.pitch=-Math.atan2(y-py,speed);
    this.last=[x,y,z];
    return {x,y,z,yaw:speed>1e-7?Math.atan2(x-px,z-pz):angle,pitch:this.pitch,
      bank:-.23*Math.min(1,arc*2),motion:orbit&&this.clock%3.6>1.15?'Glide':'Idle'};
  }
}
