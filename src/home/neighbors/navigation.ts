import type {CollisionWorld} from '../../slime/world';
import type {Vec} from '../../slime/types';
import {allowedStreet,type Point} from './roster';

type World=Pick<CollisionWorld,'support'|'fluid'|'moveCapsule'>;
type Occupied=(x:number,z:number,from:Vec)=>boolean;
const {hypot,abs,atan2,sin,cos,min,max}=Math;
const gap=(a:Vec,b:Point)=>hypot(a[0]-b[0],a[2]-b[1]);
const wrap=(d:number)=>atan2(sin(d),cos(d));

// A probe is also the movement primitive. Never accept the collision solver's
// sideways projection as a destination: it can change sides at a corner.
export function streetSegment(w:World,from:Vec,to:Point,occupied:Occupied){
  // Clip the segment analytically at both edges of the forbidden quadrant.
  // Two valid endpoints can still cut a tiny corner between samples.
  if(!allowedStreet(from[0],from[2])||!allowedStreet(...to))return;
  if((from[0]<-31&&to[0]>-31)||(from[0]>-31&&to[0]<-31)){
    const t=(-31-from[0])/(to[0]-from[0]);
    if(from[2]+(to[1]-from[2])*t<34-1e-8)return;
  }
  const steps=max(1,Math.ceil(gap(from,to)/.16));
  let at=from;
  for(let i=1;i<=steps;i++){
    const x=from[0]+(to[0]-from[0])*i/steps,z=from[2]+(to[1]-from[2])*i/steps;
    if(!allowedStreet(x,z)||occupied(x,z,at))return;
    const y=w.support(x,z,at[1],true);
    if(y==null||abs(y-at[1])>.30||(w.fluid(x,z)??-Infinity)>y+.12)return;
    const hit=w.moveCapsule(at,[x-at[0],0,z-at[2]],.27,1.62);
    if(hit.squeezed||hypot(hit.position[0]-x,hit.position[2]-z)>.003)return;
    at=[x,y,z];
  }
  return at;
}

type Node={i:number;j:number;at:Vec;cost:number;score:number;parent?:Node};
const directions=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
// Metered local A*. Yield between expansions so an unreachable porch can't
// consume the rendering frame. Only keep the nearest accessible end of a busy stop.
export function* streetPath(w:World,from:Vec,goal:Point,occupied:Occupied):Generator<void,Point[]>{
  if(streetSegment(w,from,goal,occupied))return [goal];
  const open:Node[]=[{i:0,j:0,at:from,cost:0,score:gap(from,goal)}];
  const best=new Map<number,number>([[0,0]]);
  let end=open[0],exact=false;
  for(let iteration=0;iteration<100&&open.length;iteration++){
    yield;
    let k=0;
    for(let t=1;t<open.length;t++)if(open[t].score<open[k].score)k=t;
    const cur=open.splice(k,1)[0];
    if(cur.cost>best.get(cur.i*1024+cur.j)!)continue;
    const left=gap(cur.at,goal);
    if(left<gap(end.at,goal))end=cur;
    if(left<2.5&&streetSegment(w,cur.at,goal,occupied)){end=cur;exact=true;break}
    if(iteration>22&&gap(end.at,goal)<.86)break;
    for(const [di,dj] of directions){
      const i=cur.i+di,j=cur.j+dj,key=i*1024+j;
      const cost=cur.cost+.44*hypot(di,dj);
      if((best.get(key)??Infinity)<=cost+1e-6)continue;
      const at=streetSegment(w,cur.at,[from[0]+i*.44,from[2]+j*.44],occupied);
      if(!at)continue;
      best.set(key,cost);
      open.push({i,j,at,cost,score:cost+gap(at,goal),parent:cur});
    }
  }
  if(!exact&&gap(end.at,goal)>.98)return [];
  const points:Point[]=exact?[goal]:[];
  for(let n:Node|undefined=end;n?.parent;n=n.parent)points.unshift([n.at[0],n.at[2]]);
  // Remove grid zigzags only where the entire chord is walkable.
  const path:Point[]=[];
  let at=from;
  for(let i=0;i<points.length;){
    yield;
    let j=min(i+5,points.length-1),next:Vec|undefined;
    while(j>=i&&!(next=streetSegment(w,at,points[j],occupied)))j--;
    if(!next)return [];
    at=next;path.push(points[j]);i=j+1;
  }
  return path;
}

export class StreetWalk{
  private goal?:Point;
  private path:Point[]=[];
  private search?:ReturnType<typeof streetPath>;
  private retry=0;
  private speed=0;
  private yawRate=0;
  private yielding?:Point;
  private turning=0;
  reset(){
    this.goal=this.search=this.yielding=undefined;
    this.path=[];this.speed=this.yawRate=this.retry=this.turning=0;
  }
  // Separate release radius keeps a stationary player from alternately
  // repelling the resident and attracting them back to their work spot.
  avoidPlayer(at:Vec,player:Readonly<Vec>,goal:Point,dist:number){
    if(dist>1.26)this.yielding=undefined;
    if(dist<.71&&!this.yielding){
      const dx=at[0]-player[0],dz=at[2]-player[2],d=hypot(dx,dz);
      this.yielding=d>.01?[player[0]+dx/d,player[2]+dz/d]:[at[0],at[2]+1];
    }
    return this.yielding??goal;
  }
  turn(angle:number,target:number,dt:number){
    const diff=wrap(target-angle);
    const desired=max(-3.35,min(3.35,5*diff));
    this.yawRate+=max(-14*dt,min(14*dt,desired-this.yawRate));
    return angle+this.yawRate*dt;
  }
  advance(w:World,from:Vec,goal:Point,dt:number,pace:number,angle:number,still:boolean,
          occupied:Occupied,budget:{left:number}){
    this.retry-=dt;this.turning-=dt;
    if(!this.goal||hypot(goal[0]-this.goal[0],goal[1]-this.goal[1])>.18){
      this.goal=goal;this.path=[];this.search=undefined;this.retry=0;
    }
    const idle={at:from,heading:this.turning>0?angle:undefined};
    if(still||gap(from,goal)<.025){
      this.speed=0;this.turning=0;
      return {at:from,heading:undefined};
    }
    if(!this.path.length){
      this.speed=0;
      if(this.retry>0||budget.left<=0)return idle;
      this.search??=streetPath(w,from,goal,occupied);
      for(let i=0;i<3&&budget.left>0;i++){
        budget.left--;
        const step=this.search.next();
        if(step.done){
          this.search=undefined;this.path=step.value;
          if(!this.path.length)this.retry=2.4;
          break;
        }
      }
    }
    if(!this.path.length)return idle;
    const to=this.path[0],d=gap(from,to);
    const heading=atan2(to[0]-from[0],to[1]-from[2]);
    this.turning=.55;
    const align=max(0,min(1,(cos(heading-angle)-.55)*2.5));
    this.speed=min(this.speed+dt*2.5,pace*align,Math.sqrt(3.6*d));
    if(d<.001){
      this.path.shift();
      return idle;
    }
    const step=min(d,this.speed*dt);
    if(step<.00001)return {at:from,heading};
    const at=streetSegment(w,from,[from[0]+sin(heading)*step,from[2]+cos(heading)*step],occupied);
    if(!at){
      this.speed=0;this.path=[];this.retry=.32;
      return {at:from,heading:angle};
    }
    if(d-step<.001){
      this.path.shift();
      if(!this.path.length)this.retry=1.8;
    }
    return {at,heading};
  }
}
