import {MathUtils} from 'three';
import {palace,type GlassId} from './sites';

type Activity='flowers'|'view'|'chat'|'sea'|'listen';
export type Lane=[x:number,y:number,z:number,endX:number,endZ:number,facing:number,activity:Activity];
const pi=Math.PI;

// Short, disjoint promenades on a single continuous tread. Neighbours at
// conversation stops face each other. Angles are measured from local +Z.
export function promenades(id:GlassId){
  const lanes:Lane[]=[];
  if(id===palace){
    for(const s of [1,-1]){
      for(const x of [11,32,53]){
        lanes.push([s*x,2.4,46.3,s*(x+15),46.3,pi,'flowers'],
          [s*(x+16),2.4,48.6,s*(x+2),48.6,0,'flowers']);
      }
      lanes.push([s*10,2.4,55,s*21,55,pi,'flowers'],[s*29,2.4,54.9,s*41,54.9,pi,'flowers'],
        [s*19,2.4,63.6,s*34,63.6,0,'sea'],
        [s*13,4.8,22.9,s*20,22.9,s*pi/2,'view'],[s*20,4.8,29,s*14,29,s*pi/2,'view'],
        [s*42,4.8,23,s*54,23,-s*pi/2,'view'],[s*54,4.8,29,s*43,29,s*pi/2,'view'],
        [s*3,7.4,-3,s*3,-16,pi,'listen'],[s*9,7.4,-18,s*9,-6,pi,'listen'],
        [s*21,7.4,-19,s*34,-19,s*pi/2,'view'],[s*34,7.4,-21.8,s*21,-21.8,s*pi/2,'view'],
        [s*55,7.4,-19,s*67,-19,-s*pi/2,'view'],
        [s*11,4.8,25.5,s*11,25.5,s*pi/2,'chat'],[s*12.8,4.8,25.5,s*12.8,25.5,-s*pi/2,'chat'],
        [s*3.9,2.57,57.3,s*3.9,65,-s*pi/2,'flowers'],
        [s*3.4,1.1,s>0?94.2:92,s*3.4,102,s*pi/2,'sea']);
    }
    lanes.push([-3.1,7.4,-20,-3.1,-24,pi,'listen'],[3.3,7.4,-19,3.3,-19,pi,'listen'],
      [3.2,7.4,2,3.2,5.6,0,'view']);
  }else{
    for(const x of [-53,-33,-12]){
      lanes.push([x,3.9,18.7,x+13,18.7,pi,'view'],[x===-53?-46.5:x+12,3.9,-.8,x,-.8,0,'view']);
    }
    lanes.push([-56,3.9,25.1,-36,25.1,0,'sea'],[-31,3.9,25.1,-9,25.1,0,'sea'],
      [14.6,3.9,-18,14.6,15,-pi/2,'view'],[-38,3.9,-24,-17,-24,0,'view'],
      [9,2.58,44,27,44,pi,'view'],[31,2.58,44,52,44,pi,'view'],
      [50,2.58,46.4,34,46.4,0,'sea'],[27,2.58,46.4,12,46.4,0,'sea'],
      [3.2,2.57,44,3.2,61,pi/2,'sea'],[-3.6,1.1,93.8,-3.6,102,-pi/2,'sea'],
      [3.3,1.1,101,3.3,89,pi/2,'sea'],
      [49,10.4,6,58,6,0,'sea'],[75,10.4,6,66,6,0,'sea'],
      [59.5,10.4,-1,59.5,-10,pi,'view'],[65,10.4,-9,65,-2,0,'view'],
      [55,10.4,-6,55,-6,pi/2,'chat'],[56.7,10.4,-6,56.7,-6,-pi/2,'chat'],
      [45,2.4,37,54,37,pi,'flowers'],[71,2.4,34,82,34,pi,'flowers']);
  }
  return lanes;
}

export function turn(yaw:number,target:number,dt:number){
  const delta=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));
  return yaw+MathUtils.clamp(delta*(1-Math.exp(-6*dt)),-3.5*dt,3.5*dt);
}

export class Stroll{
  readonly length:number;
  readonly pace:number;
  readonly heading:number;
  x:number;z:number;yaw:number;
  private distance:number;
  private sign=1;
  private pause=0;
  private near=false;
  private hello=0;
  private cooldown=0;
  speed=0;
  stride=0;
  wave=0;
  state:Activity|'walk'|'greet'|'watch'='walk';
  constructor(readonly lane:Lane,index:number){
    const [x,,z,u,v,facing,activity]=lane;
    this.length=Math.hypot(u-x,v-z);
    this.heading=Math.atan2(u-x,v-z);
    const start=.12+.76*((.38+index*.618034)%1);
    this.distance=this.length*start;
    this.pace=.86+.32*((index*.437)%1);
    this.x=x+(u-x)*start;this.z=z+(v-z)*start;
    this.sign=index%3===1?-1:1;
    this.yaw=this.length?this.heading+(this.sign<0?pi:0):facing;
    if(!this.length)this.state=activity;
  }
  advance(dt:number,px:number,py:number,pz:number,concert:boolean){
    const [x,y,z,u,v,facing,activity]=this.lane;
    const dx=px-this.x,dz=pz-this.z,d=Math.hypot(dx,dz);
    const close=Math.abs(py-y)<1.65&&d<(this.near?4.6:3.15);
    this.cooldown=Math.max(0,this.cooldown-dt);
    if(close&&!this.near&&!this.cooldown){this.hello=1.85;this.cooldown=7;}
    this.near=close;
    this.hello=close?Math.max(0,this.hello-dt):0;
    const music=concert&&activity==='listen';
    if(!close&&!music)this.pause=Math.max(0,this.pause-dt);
    this.state=music?'listen':close?this.hello?'greet':'watch':!this.length||this.pause?activity:'walk';
    let target=facing;
    if(this.state==='walk')target=this.heading+(this.sign<0?pi:0);
    else if(music)target=Math.atan2(-this.x,-31-this.z);
    else if(close)target=d>.18?Math.atan2(dx,dz):this.yaw;
    this.yaw=turn(this.yaw,target,dt);
    const remaining=this.sign>0?this.length-this.distance:this.distance;
    const moving=this.state==='walk'&&Math.cos(this.yaw-target)>.92;
    const desired=moving?Math.min(this.pace,Math.sqrt(5*remaining)):0;
    this.speed+=MathUtils.clamp(desired-this.speed,-dt*3.6,dt*2.4);
    const travel=Math.min(remaining,this.speed*dt);
    if(this.length&&travel>0){
      this.distance+=travel*this.sign;
      this.stride+=travel*pi/.57;
      this.x=x+(u-x)*this.distance/this.length;
      this.z=z+(v-z)*this.distance/this.length;
      if(remaining-travel<.001){this.pause=2.3+2*this.pace;this.sign*=-1;this.speed=0;}
    }
    const wave=this.state==='greet'&&Math.cos(this.yaw-target)>.65?MathUtils.smoothstep(this.hello,0,.4):0;
    this.wave+=(wave-this.wave)*(1-Math.exp(-8*dt));
  }
}
