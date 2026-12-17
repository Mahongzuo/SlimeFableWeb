import type {Box,Vec} from '../slime/types';
import {EcologyObstacles,type AnimalEnvelope} from './ecology/obstacles';

type PositionAt = (x:number,z:number)=>Vec|undefined;
type Goal = readonly [number,number];
type StepOnto = (box:Box)=>boolean;
const detourAngles=[.72,1.23,1.72];

export function animalYaw(current:number,target:number,dt:number) {
  const delta=target-current;
  const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
  const limit=4.2*Math.min(dt,.055);
  return current+Math.max(-limit,Math.min(limit,turn));
}

// Turn on the spot before committing a probed step, especially on reversals.
export function facingStep(from:Vec,to:Vec,yaw:number,dt:number) {
  const heading=Math.atan2(to[0]-from[0],to[2]-from[2]);
  const next=animalYaw(yaw,heading,dt);
  return {yaw:next,aligned:Math.cos(heading-next)>.97};
}

/** Holds a short detour until reached, keeping the same side around a corner. */
export class AnimalNavigation {
  private waypoint:Goal|undefined;
  private side=1;
  private detours=0;
  private retry=0;
  private failedGoal:Goal|undefined;

  reset() {
    this.waypoint=undefined;
    this.detours=0;
    this.retry=0;
    this.failedGoal=undefined;
  }

  advance(from:Vec,goal:Goal,speed:number,dt:number,arrival:number,probe:PositionAt):Vec|undefined {
    const [x,,z]=from;
    const dx=goal[0]-x,dz=goal[1]-z,gap=Math.hypot(dx,dz);
    if(gap<=arrival+.001){this.reset();return;}
    if(this.retry>0){
      this.retry-=dt;
      if(this.retry>0&&this.failedGoal&&Math.hypot(goal[0]-this.failedGoal[0],goal[1]-this.failedGoal[1])<.85)return;
      this.reset();
    }
    const stride=speed*Math.min(dt,.055);
    if(stride<=0)return;
    const lookAhead=Math.max(.6,Math.min(2.5,speed*.72));
    const walk=(heading:number,distance:number)=>probe(x+Math.sin(heading)*distance,z+Math.cos(heading)*distance);
    if(this.waypoint){
      const wx=this.waypoint[0]-x,wz=this.waypoint[1]-z,remaining=Math.hypot(wx,wz);
      if(remaining>.08){
        const next=walk(Math.atan2(wx,wz),Math.min(stride,remaining));
        if(next)return next;
      }
      this.waypoint=undefined;
    }
    const yaw=Math.atan2(dx,dz),remaining=gap-arrival;
    if(walk(yaw,Math.min(lookAhead,remaining))){
      const next=walk(yaw,Math.min(stride,remaining));
      if(next){this.detours=0;return next;}
    }
    if(this.detours<5){
      const reach=Math.max(.75,lookAhead);
      for(const side of this.detours?[this.side]:[this.side,-this.side])for(const turn of detourAngles){
        const heading=yaw+side*turn;
        const waypoint=walk(heading,reach);
        if(!waypoint)continue;
        const next=walk(heading,Math.min(stride,reach));
        if(!next)continue;
        this.side=side;
        this.waypoint=[waypoint[0],waypoint[2]];
        this.detours++;
        return next;
      }
    }
    this.side=-this.side;
    this.retry=this.detours?1.1:.65;
    this.failedGoal=[...goal];
    return;
  }
}

/** One nearby collision index shared by ground animals in the harbor. */
export class GroundAnimalSpace {
  private obstacles=new EcologyObstacles();
  private sampledAt=-Infinity;
  private center:Vec=[Infinity,0,Infinity];
  constructor(private boxes:(x:number,z:number)=>Iterable<Box>) {}

  refresh(time:number,pos:Readonly<Vec>) {
    if(time>=this.sampledAt&&time-this.sampledAt<.25&&Math.hypot(pos[0]-this.center[0],pos[2]-this.center[2])<8)return;
    this.sampledAt=time;
    this.center=[...pos];
    this.obstacles.reset(this.boxes(pos[0],pos[2]),pos[0],pos[2],85);
  }

  blocked(from:Vec,to:Vec,body:AnimalEnvelope,stepOnto?:StepOnto) {
    const foot=Math.min(from[1],to[1]);
    return this.obstacles.blocked(from,to,body,box=>box.max[1]<=foot+.075||!!stepOnto?.(box));
  }

  probe(from:Vec,x:number,z:number,body:AnimalEnvelope,height:(x:number,z:number)=>number|null,stepOnto?:StepOnto) {
    const gap=Math.hypot(x-from[0],z-from[2]);
    const samples=Math.max(1,Math.ceil(gap/.4));
    const rise=Math.max(.24,Math.min(.48,body.top*.55));
    let prev=from;
    for(let i=1;i<=samples;i++){
      const px=from[0]+(x-from[0])*i/samples,pz=from[2]+(z-from[2])*i/samples;
      const y=height(px,pz);
      if(y===null||Math.abs(y-prev[1])>rise||this.blocked(prev,[px,y,pz],body,stepOnto))return;
      prev=[px,y,pz];
    }
    return prev;
  }

  placement(x:number,z:number,body:AnimalEnvelope,height:(x:number,z:number)=>number|null,preferY?:number,stepOnto?:StepOnto) {
    for(const r of [0,Math.max(.32,body.radius*1.4),.85,1.55,2.7])for(let i=0;i<(r===0?1:8);i++){
      const px=x+r*Math.cos(i*Math.PI/4),pz=z+r*Math.sin(i*Math.PI/4),y=height(px,pz);
      if(y===null||(preferY!==undefined&&Math.abs(y-preferY)>.75))continue;
      const spot:Vec=[px,y,pz];
      if(!this.blocked(spot,spot,body,stepOnto))return spot;
    }
    return;
  }
}

export function groundAnimalBody(size:number):AnimalEnvelope {
  return {radius:Math.max(.15,size*.43)+.055,bottom:.035,top:Math.max(.13,size*.8)};
}
