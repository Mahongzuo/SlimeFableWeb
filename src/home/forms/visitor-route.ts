import type {Vec} from '../../slime/types';
import type {CollisionWorld} from '../../slime/world';
import {flatGap} from './moves';

type Ground=Pick<CollisionWorld,'moveCapsule'|'support'|'fluid'>;
type Arena={center:Vec;radius:number};
type Cell={x:number;z:number;p:Vec;cost:number;score:number;parent?:Cell};
const spacing=.4;
const bodyRadius=.27,clearance=.31;
const maxCells=400,perFrame=8;
const directions=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];

// Only deliberate steps count as walking. A slide or a sideways push from
// the capsule solver signals a blocked edge, never a new facing direction.
function trace(world:Ground,from:Vec,to:Vec,arena?:Arena,radius=bodyRadius):Vec|undefined{
  if(arena&&flatGap(to,arena.center)>arena.radius)return;
  const n=Math.max(1,Math.ceil(flatGap(from,to)/.2));
  const dx=(to[0]-from[0])/n,dz=(to[2]-from[2])/n;
  let p=from;
  for(let i=0;i<n;i++){
    const q=world.moveCapsule(p,[dx,0,dz],radius,1.55).position;
    if(Math.abs(q[0]-p[0]-dx)>.00001||Math.abs(q[2]-p[2]-dz)>.00001)return;
    const floor=world.support(q[0],q[2],p[1]+.24,true),water=world.fluid(q[0],q[2]);
    if(floor===null||floor-p[1]>.5||p[1]-floor>(arena?1.1:.5)||water!==null&&water-floor>.38)return;
    q[1]=floor;p=q;
  }
  return p;
}

// Local A* only runs after an obstruction. Yield between expansions to
// bound collision queries per frame even for a sealed destination.
function* detour(world:Ground,start:Vec,goal:Vec,step:number,arena?:Arena):Generator<void,Vec[]|undefined>{
  const open:Cell[]=[{x:0,z:0,p:start,cost:0,score:0}];
  const costs=new Map<number,number>([[0,0]]);
  const key=(x:number,z:number)=>x*(2*maxCells+1)+z;
  for(let count=0;open.length&&count<maxCells;count++){
    let best=0;
    for(let i=1;i<open.length;i++)if(open[i].score<open[best].score)best=i;
    const cell=open.splice(best,1)[0];
    if(cell.cost>costs.get(key(cell.x,cell.z))!)continue;
    if(cell.parent&&flatGap(cell.p,goal)<=1.2&&trace(world,cell.p,goal,arena,clearance)){
      const path=[goal];
      for(let c=cell;c.parent;c=c.parent)path.push(c.p);
      return path;
    }
    for(const [dx,dz] of directions){
      const x=cell.x+dx,z=cell.z+dz,id=key(x,z);
      const cost=cell.cost+spacing*(dx&&dz?Math.SQRT2:1);
      if(cost+1e-6>=(costs.get(id)??Infinity))continue;
      const to:Vec=[start[0]+x*spacing,0,start[2]+z*spacing];
      // Leave a margin around corners, but allow walking out from contact.
      if(!cell.parent&&!trace(world,start,toward(start,to,step),arena))continue;
      const p=trace(world,cell.p,to,arena,cell.parent?clearance:bodyRadius);
      if(!p)continue;
      costs.set(id,cost);
      open.push({x,z,p,cost,score:cost+1.1*flatGap(p,goal),parent:cell});
    }
    yield;
  }
  return undefined;
}

export class VisitorRoute {
  private search?:ReturnType<typeof detour>;
  private path:Vec[]=[];
  private target?:Vec;
  private retry=0;
  private side=1;
  private bypassYaw?:number;
  reset(){
    this.target=undefined;
    this.search=undefined;
    this.path.length=0;
    this.retry=0;
    this.bypassYaw=undefined;
    this.side=1;
  }

  walk(world:Ground,from:Vec,goal:Vec,distance:number,dt:number,arena?:Arena,intent:Vec=goal):Vec{
    if(dt<=0||distance<1e-6)return from;
    if(this.target&&flatGap(this.target,goal)>.85)this.reset();
    if(this.retry>0){this.retry-=dt;return from;}
    if(!this.path.length&&!this.search){
      const gap=flatGap(from,intent);
      if(gap<1e-6)return from;
      const ahead=toward(from,intent,Math.max(distance,arena ? .36 : .9));
      if(trace(world,from,ahead,arena)){
        const next=trace(world,from,toward(from,intent,distance),arena);
        if(next)return next;
      }
      this.target=[...goal];
      this.search=detour(world,from,this.target,distance,arena);
    }
    for(let i=0;this.search&&i<perFrame;i++){
      const result=this.search.next();
      if(result.done){
        this.search=undefined;
        if(!result.value){this.retry=.75;return from;}
        this.path=result.value;
      }
    }
    if(this.search)return from;
    // Remove redundant bends only along a verified line of sight.
    while(this.path.length>1){
      const shortcut=this.path.at(-2)!;
      if(flatGap(from,shortcut)>1.5||!trace(world,from,toward(from,shortcut,distance),arena)||
        !trace(world,from,shortcut,arena,clearance))break;
      this.path.pop();
    }
    const point=this.path.at(-1)!;
    const next=trace(world,from,toward(from,point,distance),arena);
    if(!next){this.reset();return from;}
    if(flatGap(next,point)<1e-5)this.path.pop();
    return next;
  }

  // Keep one passing side while the same strafe or retreat is blocked.
  // A timer alone would make a cornered fighter pace from wall to wall.
  steer(world:Ground,p:Vec,player:Vec,dx:number,dz:number,dt:number,arena:Arena):Vec{
    const step=Math.hypot(dx,dz);
    if(step<1e-6||dt<=0)return p;
    const gap=flatGap(p,player);
    if(gap>2&&(player[0]-p[0])*dx+(player[2]-p[2])*dz>.65*step*gap&&flatGap(player,arena.center)<=arena.radius){
      this.bypassYaw=undefined;
      return this.walk(world,p,player,step,dt,arena,[p[0]+dx/step,0,p[2]+dz/step]);
    }
    if(this.target)this.reset();
    const yaw=Math.atan2(dx,dz);
    if(this.bypassYaw!==undefined&&Math.cos(yaw-this.bypassYaw)<.5)this.bypassYaw=undefined;
    for(const angle of [0,.65,-.65,1.3,-1.3,Math.PI/2,-Math.PI/2]){
      if(this.bypassYaw!==undefined&&angle<0)continue;
      const heading=yaw+angle*this.side;
      const to:Vec=[p[0]+Math.sin(heading),0,p[2]+Math.cos(heading)];
      if(!trace(world,p,toward(p,to,.3),arena))continue;
      const next=trace(world,p,toward(p,to,step),arena);
      if(!next)continue;
      if(angle<0)this.side*=-1;
      if(angle)this.bypassYaw??=yaw;
      else this.bypassYaw=undefined;
      return next;
    }
    return p;
  }
}

function toward(p:Vec,to:Vec,distance:number):Vec{
  const gap=flatGap(p,to);
  if(gap<=distance)return to;
  return [p[0]+(to[0]-p[0])*distance/gap,p[1],p[2]+(to[2]-p[2])*distance/gap];
}
