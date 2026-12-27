import * as T from 'three';
import type {Vec} from '../../slime/types';
import type {SlimeCharacter} from '../../slime/character';
import {floorKey} from '../../slime/world';
import {lakeEdge,LAKE} from '../../world/map';
import {arc,clamp} from '../duck-hop/stage';
import {Guest,Glints} from './art';
import {dist,Track} from './rules';
import {playCue} from '../../audio/effects';

const key=(x:number,z:number)=>floorKey(Math.round(x),Math.round(z));
const height=LAKE.level+.05;
export class Otters{
  readonly group=new T.Group();
  private pack=[.89,.76,.65].map((size,i)=>new Guest(this.group,'otter',size,i*.27));
  private spray=new Glints(this.group,44);
  private route=new Track(.28,180);
  private held=new Set<number>();
  private lap=false;
  private travel=0;
  private wet=0;
  private clock=0;
  private idle=0;
  private previous?:Vec;
  boost=1;
  get length(){return this.route.points.length;}
  get skating(){return this.lap;}
  join?:Vec;
  constructor(root:T.Group,private s:SlimeCharacter){root.add(this.group);}
  reset(){
    this.s.skateTrail=undefined;this.group.visible=false;this.join=undefined;
    this.held.clear();this.route.reset();this.lap=false;
    this.travel=this.wet=this.idle=0;this.boost=1;this.previous=undefined;
    for(const guest of this.pack)guest.body.visible=false;
  }
  update(dt:number){
    const s=this.s,p=s.position,[x,y,z]=p;
    const ice=s.world.definition.magicFloor?.ice;
    const solid=(k:number)=>ice?.[k]===height;
    const onIce=solid(key(x,z))&&s.grounded&&!s.swimming&&Math.abs(y-height)<.17;
    const pts=this.route.points;
    this.boost=1;
    if(!onIce&&!pts.length)return;
    if(lakeEdge(x,z)>1.17||(this.previous&&dist(this.previous,p)>3)){this.reset();return;}
    if(!this.group.visible){
      this.group.visible=true;
      playCue('friend',.29);
    }
    const clock=this.clock+=dt;
    const moving=this.previous&&dist(this.previous,p)>.002;
    this.idle=moving?0:this.idle+dt;
    this.previous=[...p];
    if(onIce&&!this.lap){
      this.wet=0;
      if(this.route.add([x,height,z])){
        if(this.route.closeLoop()){this.lap=true;playCue('friend',.4);}
        this.join=this.lap?undefined:pts[this.route.joinIndex(2.6)];
        // Keep the actual traced strip, not every frozen patch on the lake.
        this.held.clear();
        for(const [a,,b] of pts)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
          const k=key(a+i,b+j);
          if(solid(k))this.held.add(k);
        }
        s.skateTrail=this.held;
      }
      if(pts.length>2&&moving)this.boost=1.32;
    }
    if(this.lap){
      // A cut in the circuit ends the lap; the melt is never undone.
      if(pts.some(q=>!solid(key(q[0],q[2])))){this.reset();return;}
      this.travel=(this.travel+dt*10)%pts.length;
    }else if(!onIce){
      if(!this.wet&&s.swimming)playCue('splash',.3);
      this.wet+=dt;
      if(this.wet>1.7){this.reset();return;}
    }
    const n=pts.length;
    if(!n)return;
    const count=this.lap?3:Math.min(3,1+Math.floor(n/10));
    for(let i=0;i<this.pack.length;i++){
      const g=this.pack[i];
      if(i>=count){g.body.visible=false;continue;}
      const k=this.lap?(this.travel+i*n/3)%n:Math.max(0,n-1-3-i*4);
      const j=Math.floor(k),next=pts[(j+1)%n];
      const pos=arc(pts[j],next,k-j,0);
      if(n<4){pos[0]+=s.forward[2]*.68;pos[2]-=s.forward[0]*.68;}
      const wet=!solid(key(pos[0],pos[2]))||this.wet>.35;
      const stop=!this.lap&&this.idle>.42;
      const at:Vec=[pos[0],wet?LAKE.level-.14+.025*Math.sin(clock*5+i):height+.018,pos[2]];
      if(g.body.visible){
        const ease=clamp(dt*14);
        at[0]=g.body.position.x+(at[0]-g.body.position.x)*ease;
        at[2]=g.body.position.z+(at[2]-g.body.position.z)*ease;
      }
      const look=stop||n<4?p:next;
      g.show(at,look,wet?'swim':stop?'notice':'float',dt,stop?0:.09*Math.sin(clock*4+i),stop?0:.055);
      if(!stop&&!wet)for(let a=0;a<10;a++){
        const u=(clock*1.8+a*.1)%1,side=a%2?1:-1;
        const ang=g.body.rotation.y;
        this.spray.dot(at[0]-.4*u*Math.sin(ang)+.22*side*Math.cos(ang),
          height+.035+.55*u*(1-u),at[2]-.4*u*Math.cos(ang)-.22*side*Math.sin(ang),.15*(1-u),0x8be4ff);
      }
    }
    this.spray.flush();
  }
}
