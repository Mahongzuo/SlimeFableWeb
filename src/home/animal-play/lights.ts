import * as T from 'three';
import type {Vec} from '../../slime/types';
import type {SlimeCharacter} from '../../slime/character';
import {lakeEdge,LAKE} from '../../world/map';
import {activeAnimal,field} from '../ecology/seasons';
import {clamp,smooth} from '../duck-hop/stage';
import {playCue} from '../../audio/effects';
import {dist,moonlit,Track} from './rules';
import {Glints} from './art';

const colors=[0x46dfff,0x72ff89,0xff8539,0xe676ff,0x897aff,0xffdf53];
const meadow:Vec=[0,0,55],pine:Vec=[-48,0,73];
export const nearestGlimmer=(p:Vec)=>dist(p,pine)<dist(p,meadow)?pine:meadow;
export class Fireflies{
  readonly group=new T.Group();
  private lights=new Glints(this.group,720);
  private trail=new Track(.16,256);
  private phase:'wild'|'draw'|'print'='wild';
  private started=0;
  private clock=0;
  private mark:Vec=[0,0,0];
  private prevYaw=0;
  private spin=0;
  private jumping=false;
  private count=0;
  private firstColor=0;
  private varied=false;
  get action(){return this.phase;}
  get changedColor(){return this.varied;}
  get lineLength(){return this.trail.points.length;}
  constructor(root:T.Group,private s:SlimeCharacter){root.add(this.group);}
  reset(){
    this.trail.reset();this.phase='wild';this.count=0;this.group.visible=false;
    this.jumping=false;this.spin=0;
  }
  update(dt:number,press:boolean){
    const s=this.s,p=s.position;
    const night=moonlit(field.hour);
    const here=nearestGlimmer(p);
    const within=dist(p,here)<7;
    const wild=activeAnimal('firefly');
    const invite=night&&within&&(wild||s.element===3);
    if(this.phase==='print'&&dist(this.mark,p)>14)this.reset();
    if(this.phase==='wild'&&!invite){this.group.visible=false;return;}
    this.group.visible=true;
    const t=this.clock+=dt;
    const turn=s.yaw-this.prevYaw;
    this.prevYaw=s.yaw;
    this.spin=clamp(this.spin*Math.exp(-dt*1.9)+Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))*.45);
    if(press&&(this.phase==='print'||this.phase==='wild'&&invite)){
      this.phase='draw';this.started=t;this.count=12;this.trail.reset();
      this.firstColor=s.element;this.varied=false;
      this.spin=0;playCue('friend',.31);
    }
    if(this.phase==='draw'&&this.firstColor!==s.element)this.varied=true;
    const jump=!s.grounded&&s.jumps===1&&s.velocity[1]>1;
    if(this.phase==='draw'&&jump&&!this.jumping){
      this.phase='print';this.started=t;this.mark=[...p];playCue('friend',.35);
    }
    this.jumping=jump;
    const c=colors[s.element]??0xffec66,age=t-this.started;
    const [x,y,z]=p;
    if(this.phase==='wild'){
      const floor=s.world.support(here[0],here[2],y+.8)??y;
      for(let i=0;i<34;i++){
        const a=t*.28+i*2.4,r=.6+(i%7)*.58;
        this.lights.dot(here[0]+r*Math.cos(a),floor+.8+.52*Math.cos(i*13+t),here[2]+r*Math.sin(a),
          .19+.09*Math.sin(i+t*3),wild?0xf0ff45:0xc288ff);
      }
    }else if(this.phase==='draw'){
      const moving=Math.hypot(s.velocity[0],s.velocity[2]);
      const f=clamp(moving/5);
      this.count=Math.min(64,this.count+dt*(6+moving));
      this.trail.add([x,y+.105,z]);
      const n=this.trail.points.length;
      for(let i=0;i<this.count;i++){
        const a=i*2.4+t*(1.5+this.spin*5);
        const q=this.trail.points[Math.max(0,n-1-Math.floor(f*i*.65))]??p;
        const flat=s.spread;
        const r=(.06+.23*(i%9)/9+flat*1.08+this.spin*.89+(1-smooth(clamp(age/1.4)))*1.9);
        const h=.13+(.22+Math.sin(i+t*1.7)*.16)*(1-flat)+this.spin*(i%5)*.14;
        this.lights.dot(q[0]+r*Math.cos(a),q[1]+h,q[2]+r*Math.sin(a),.12+.095*Math.sin(i+t*2)**2,i%4?c:0xffee65);
      }
      if(f>.08)for(let i=1;i<Math.min(n,35);i++){
        const q=this.trail.points[n-1-i];
        this.lights.dot(q[0],q[1]+.16,q[2],.23*f*(1-i/36),c);
      }
    }else{
      const pts=this.trail.points;
      const n=pts.length;
      const bloom=smooth(clamp(age/1.15));
      for(let i=0;i<Math.max(48,n);i++){
        const k=Math.floor(i*n/Math.max(n,48));
        if(k>=Math.ceil(n*clamp(age/1.15)))break;
        const q=pts[k]??this.mark;
        const a=i*2.4+t*.11;
        const r=n<9?.9+.23*Math.cos(i*7):.05;
        const px=q[0]+r*Math.cos(a),pz=q[2]+r*Math.sin(a);
        const py=q[1]+.22+bloom*(.65+.15*Math.sin(i*.19+t*1.8));
        const d=.18+.09*Math.sin(2*t+i*.3)**2;
        this.lights.dot(px,py,pz,d,i%4?c:0xffea76);
        if(lakeEdge(px,pz)<.98){
          // A second, low string of light skims the surface under the high one.
          this.lights.dot(px,LAKE.level+.07+.025*Math.cos(t*3+i),pz,d*.74,0x86dcff);
        }
      }
    }
    this.lights.flush();
  }
}
