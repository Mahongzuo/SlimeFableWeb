import {MathUtils, CubicBezierCurve3, Vector3} from 'three';

export interface AirPort {name:string; x:number; z:number; yaw:number}
export interface FlightInput {turn:number; climb:number; throttle:number}
export type FlightPhase = 'moored'|'takeoff'|'cruise'|'approach';
const {clamp, damp, smoothstep}=MathUtils;
export const angleDelta=(to:number,from:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

export class FlightMotion {
  phase:FlightPhase='moored';
  x:number; y:number; z:number; yaw:number;
  speed=0; throttle=.48; bank=0; pitch=0;
  guided=false;
  private elapsed=0;
  private approach?:CubicBezierCurve3;
  private along=0;
  private distance=1;
  private point=new Vector3();
  private tangent=new Vector3();
  constructor(readonly start:AirPort,water:number){
    this.x=start.x;this.z=start.z;this.y=water+1.04;this.yaw=start.yaw;
  }
  takeoff(){
    if(this.phase!=='moored')return;
    this.phase='takeoff';this.elapsed=0;this.throttle=.48;
  }
  toggleGuide(){
    if(this.phase==='approach'){this.phase='cruise';this.approach=undefined;this.guided=false;return;}
    if(this.phase==='cruise')this.guided=!this.guided;
  }
  private joinApproach(port:AirPort){
    const runIn=clamp(Math.hypot(this.x-port.x,this.z-port.z)*.33,35,85);
    this.approach=new CubicBezierCurve3(new Vector3(this.x,0,this.z),
      new Vector3(this.x+Math.sin(this.yaw)*runIn,0,this.z+Math.cos(this.yaw)*runIn),
      new Vector3(port.x-Math.sin(port.yaw)*runIn,0,port.z-Math.cos(port.yaw)*runIn),
      new Vector3(port.x,0,port.z));
    this.distance=Math.max(1,this.approach.getLength());this.along=0;this.phase='approach';
  }
  step(dt:number,input:FlightInput,port:AirPort,floor:(x:number,z:number)=>number,water:(x:number,z:number)=>number){
    const waterline=water(this.x,this.z)+1.04;
    if(this.phase==='moored'){this.y=waterline;return;}
    if(this.phase==='approach'&&this.approach){
      const before=this.along;
      this.speed=damp(this.speed,8+22*(1-before),2,dt);
      this.along=Math.min(1,before+this.speed*dt/this.distance);
      this.approach.getPointAt(this.along,this.point);this.approach.getTangentAt(this.along,this.tangent);
      const yaw=Math.atan2(this.tangent.x,this.tangent.z), dy=angleDelta(yaw,this.yaw);
      this.bank=damp(this.bank,clamp(dy*2,-.38,.38),3,dt);this.yaw+=dy*(1-Math.exp(-6*dt));
      this.x=this.point.x;this.z=this.point.z;
      const surface=water(this.x,this.z)+1.04, remaining=(1-this.along)*this.distance;
      const clearance=Math.min(12,remaining*.25);
      this.y=Math.max(surface,floor(this.x,this.z)+clearance,
        this.y + (surface-this.y)*(this.along-before)/Math.max(1e-8,1-before));
      this.pitch=damp(this.pitch,remaining>18?-.09:.035,3,dt);
      if(this.along>=1){this.phase='moored';this.guided=false;this.speed=this.bank=this.pitch=0;this.yaw=port.yaw;this.y=surface;}
      return;
    }
    this.elapsed+=dt;
    const liftOff=this.phase==='takeoff';
    if(this.phase==='cruise'&&(input.turn||input.climb))this.guided=false;
    let turn=input.turn, climb=input.climb;
    this.throttle=clamp(this.throttle+input.throttle*dt*.48,0,1);
    let cruiseSpeed=22+61*this.throttle;
    if(this.guided){
      const dx=port.x-this.x,dz=port.z-this.z;
      const range=Math.hypot(dx,dz);
      if(range<190 && this.y<water(port.x,port.z)+55){this.joinApproach(port);return;}
      cruiseSpeed=40+31*smoothstep(range,180,500);
      turn=clamp(angleDelta(Math.atan2(dx,dz),this.yaw)*1.8,-1,1);
      const approachHeight=22+83*smoothstep(range,90,540);
      climb=clamp((approachHeight-this.y)/35,-.95,.6);
    }else if(Math.hypot(this.x,this.z)>6200){
      turn=clamp(angleDelta(Math.atan2(-this.x,-this.z),this.yaw)*2,-1,1);
    }
    this.speed=damp(this.speed,liftOff?36:cruiseSpeed,liftOff?.44:1.25,dt);
    this.bank=damp(this.bank,turn*.77*(liftOff?.25:1),3.5,dt);
    this.yaw+=Math.tan(this.bank)*(30/Math.max(24,this.speed))*dt;
    const lift=smoothstep(this.speed,15,31);
    this.pitch=damp(this.pitch,liftOff?.32*lift:climb*.48,2.6,dt);
    const dx=Math.sin(this.yaw),dz=Math.cos(this.yaw),travel=this.speed*Math.cos(this.pitch)*dt;
    this.x+=dx*travel;this.z+=dz*travel;
    const clearance=liftOff?lift*8:9;
    const ground=floor(this.x,this.z),ahead=floor(this.x+dx*this.speed*.9,this.z+dz*this.speed*.9);
    const safe=Math.max(ground,waterline-1.04)+clearance;
    const climbLimit=Math.max(480,this.y,safe);
    const manualHeight=Math.min(climbLimit,this.y+this.speed*Math.sin(this.pitch)*dt);
    this.y=Math.max(liftOff?waterline:safe,ground+clearance,manualHeight);
    if(!liftOff)this.y=Math.max(this.y,damp(this.y,ahead+clearance,3,dt));
    if(liftOff&&this.elapsed>=4){this.phase='cruise';}
  }
}
