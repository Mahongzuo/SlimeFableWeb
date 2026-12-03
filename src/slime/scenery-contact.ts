import type {CollisionWorld} from './world';
import type {Vec} from './types';

export interface SurfaceHit {point:Vec;direction:Vec;distance:number}
export type SceneryArea={shape:string;x:number;z:number;yaw:number;age:number;life?:number;
  radius?:number;inner?:number;span?:number;width?:number;length?:number;speed?:number};

const raised=(p:Vec,h:number):Vec=>[p[0],p[1]+h,p[2]];
const ahead=(p:Vec,yaw:number,d:number):Vec=>[p[0]+Math.sin(yaw)*d,p[1],p[2]+Math.cos(yaw)*d];
const tau=2*Math.PI;

/** Cosmetic contacts only. Use the same boxes, triangle mesh and height atlas as movement.
 * Sample at damage beats, never on windup or by traversing the rendered scene. */
export class SceneryContact {
  private waves=new WeakMap<object,SurfaceHit[]>();
  private stopped=new WeakSet<object>();
  constructor(private world:CollisionWorld,private show:(point:Vec,element:number,strong:boolean,dir:Vec)=>void){}

  // Keep sparks just outside the solid, including the height atlas's discrete samples.
  contact(point:Vec,dir:Vec,element:number,strong=false){
    const len=Math.hypot(...dir)||1;
    const n:Vec=[dir[0]/len,dir[1]/len,dir[2]/len];
    this.show([point[0]-.075*n[0],point[1]-.075*n[1],point[2]-.075*n[2]],element,strong,n);
  }

  trace(from:Vec,to:Vec,radius=.045):SurfaceHit|undefined{
    const h=this.world.cast(from,to,radius);
    if(!h)return;
    const direction:Vec=[to[0]-from[0],to[1]-from[1],to[2]-from[2]];
    return {point:h.point,direction,distance:Math.hypot(...direction)*h.t};
  }

  private report(hit:SurfaceHit|undefined,el:number,strong:boolean){
    if(hit)this.contact(hit.point,hit.direction,el,strong);
  }

  // Thin posts can fit between regular samples. Aim extra rays at nearby
  // colliders, still testing the first obstruction with the world's actual cast.
  private narrowAngles(p:Vec,reach:number){
    const nearby:{yaw:number;d:number}[]=[];
    for(const b of this.world.boxes){
      if(b.max[1]<p[1]+.17||b.min[1]>p[1]+1)continue;
      const x=(b.min[0]+b.max[0])/2-p[0],z=(b.min[2]+b.max[2])/2-p[2],d=x*x+z*z;
      if(d>.001&&d<=reach*reach)nearby.push({yaw:Math.atan2(x,z),d});
    }
    return nearby.sort((a,b)=>a.d-b.d).slice(0,8).map(b=>b.yaw);
  }

  line(from:Vec,to:Vec,el:number,strong=false,height=.75){
    const hit=this.trace(raised(from,height),raised(to,height))??this.trace(raised(from,.28),raised(to,.28));
    this.report(hit,el,strong);
    return !!hit;
  }

  // Prefer the centre of a swing. The lower pass catches benches, fences and stones.
  fan(origin:Vec,yaw:number,reach:number,halfAngle:number,el:number,strong=false,height=.78){
    for(const h of [height,.28]){
      const start=raised(origin,h);
      for(const fraction of [0,-.33,.33,-.67,.67,-1,1]){
        const hit=this.trace(start,ahead(start,yaw+fraction*halfAngle,reach),.075);
        if(hit){this.report(hit,el,strong);return;}
      }
    }
    for(const angle of this.narrowAngles(origin,reach)){
      if(Math.cos(angle-yaw)<Math.cos(halfAngle))continue;
      if(this.line(origin,ahead(origin,angle,reach),el,strong,height))return;
    }
  }

  lane(origin:Vec,yaw:number,length:number,width:number,el:number,strong=false,height=.66){
    for(const side of [0,-.45,.45]){
      const start=ahead(origin,yaw+Math.PI/2,width*side);
      if(this.line(start,ahead(start,yaw,length),el,strong,height))return;
    }
  }

  private spokes(center:Vec,radius:number,inner=0){
    const hits:SurfaceHit[]=[];
    if(!(radius>0))return hits;
    const angles=Array.from({length:12},(_,i)=>tau*i/12);
    for(const yaw of angles.concat(this.narrowAngles(center,radius))){
      for(const height of [.58,.24]){
        const start=raised(center,height);
        const hit=this.trace(start,ahead(start,yaw,radius),.065);
        if(!hit)continue;
        if(hit.distance>=inner&&!hits.some(other=>Math.hypot(other.point[0]-hit.point[0],other.point[2]-hit.point[2])<.9))
          hits.push(hit);
        break;
      }
    }
    return hits.sort((a,b)=>a.distance-b.distance);
  }

  area(center:Vec,radius:number,el:number,strong=false,inner=0){
    for(const hit of this.spokes(center,radius,inner).slice(0,strong?4:2))this.report(hit,el,strong);
  }

  // The ring can persist for many frames. Query once and consume each crossing once.
  wave(key:object,center:Vec,radius:number,front:number,inward:boolean,el:number){
    let hits=this.waves.get(key);
    if(!hits){hits=this.spokes(center,radius);this.waves.set(key,hits);}
    for(let i=hits.length-1;i>=0;i--){
      if(inward?front>hits[i].distance:front<hits[i].distance)continue;
      this.report(hits[i],el,true);hits.splice(i,1);
    }
  }

  // Learned and borrowed skills share the actual warning shape and simulation clock.
  learned(h:SceneryArea,old:number,ground:number,el:number){
    if(h.age<0||this.stopped.has(h))return;
    const p:Vec=[h.x,ground,h.z],r=h.radius??0;
    if(h.shape==='shot'){
      const start=raised(p,.85),speed=h.speed??0;
      const hit=this.trace(ahead(start,h.yaw,Math.max(0,old)*speed),ahead(start,h.yaw,h.age*speed),Math.min(.18,r));
      if(hit){this.report(hit,el,true);this.stopped.add(h);}
    }else if(h.shape==='wave'){
      const speed=h.speed??0;
      this.wave(h,p,r,(speed<0?r:0)+speed*h.age,speed<0,el);
    }else if(old<0){
      if(h.shape==='lane')this.lane(p,h.yaw,h.length??0,h.width??0,el,true);
      else if(h.shape==='sector')this.fan(p,h.yaw,r,(h.span??0)/2,el,true);
      else this.area(p,r,el,true,h.inner);
    }
  }
}
