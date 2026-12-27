import {waterBirdDraft} from '../ranch-models';
import type { Vec } from '../../slime/types';
import type { EcologySpecies } from './catalog';

type Spot = { x:number; y:number; z:number };
type Activity = 'rest' | 'forage' | 'travel' | 'watch' | 'retreat' | 'glide' | 'drift';
const { sin, cos, atan2, hypot, min, max } = Math;
export const wrapAngle = (a:number) => atan2(sin(a),cos(a));
const damp = (a:number,b:number,k:number,dt:number) => a+(b-a)*(1-Math.exp(-k*dt));

// Per encounter, never kept on a shared render template. Distances are world metres.
export class FourBehavior {
  state:Activity='rest';
  speed=0;
  walk=0;
  travel=0;
  crawl=0;
  turning=0;
  pivot=0;
  look=0;
  alert=0;
  feed=0;
  bank=0;
  beat=0;
  airborne=0;
  glide=0;
  readonly feet=[0,0,0,0];
  private strideScale?:number;
  // Keep one world stride across near/far fits, even after a long walk.
  stridePhase(scale:number,stride:number){
    this.strideScale??=scale;
    return (this.travel/this.strideScale+.245*this.turning)/stride;
  }
  private time=0;
  private cooldown=0;
  private stuck=0;
  private serial=0;
  private heading:number;
  private goal:Vec;
  private readonly air:boolean;
  private readonly drifting:boolean;
  private readonly fixed:boolean;
  private readonly heavy:boolean;
  private readonly range:number;

  constructor(readonly s:EcologySpecies, private home:Spot, phase:number) {
    this.heading=phase*3.71;
    this.goal=[home.x,home.y,home.z];
    this.air=s.motion==='fly';
    this.fixed=['long-spined-urchin','five-arm-starfish','brittle-star'].includes(s.id);
    this.drifting=s.id==='portuguese-man-o-war';
    this.heavy=/rhino|elephant|mammoth|sloth/.test(s.id);
    this.range=this.air?4.6:s.motion==='bottom'?.72:this.drifting?1.1:min(4.3,1.6+s.length*.69);
    if(s.kind==='guest'){
      this.range=({'land-snail':.42,'stick-insect':.32,katydid:.31,'fiddler-crab':.93,
        'long-tailed-tit':1.2,'hawk-moth':.9,'citrus-swallowtail':1.4,'greylag-goose':3.1} as Record<string,number>)[s.id]??this.range;
    }
    this.time=.6+this.random()*2;
    if(this.air||this.drifting||s.motion==='whale'||(!this.fixed&&this.random()>.52))this.roam();
  }
  private random() {
    this.serial++;
    const n=sin(this.heading+this.serial*78.233)*43758.5453;
    return n-Math.floor(n);
  }
  private enter(state:Activity,time:number) {
    this.state=state;
    this.time=time;
    this.stuck=0;
  }
  private roam() {
    this.heading+=1.32+this.random()*1.65;
    const r=this.range*(.64+.36*this.random());
    this.goal=[this.home.x+r*sin(this.heading),this.home.y,this.home.z+r*cos(this.heading)];
    this.enter(this.drifting?'drift':this.air&&this.random()<.5?'glide':'travel',this.air?4:9+this.random()*4);
  }
  private pause() {
    const forage=this.s.motion==='land'&&this.random()>(this.s.kind==='guest'?.18:.36);
    this.enter(forage?'forage':'rest',1.7+3.3*this.random());
  }
  plan(p:Spot,yaw:number,player:Vec,t:number,dt:number) {
    const s=this.s, dx=player[0]-p.x,dz=player[2]-p.z;
    const distance=hypot(dx,dz,player[1]-p.y), near=1.12+.46*s.length;
    const guest=s.kind==='guest', reactive=!this.fixed&&!this.drifting&&(s.length>.4||guest);
    const gap=hypot(this.goal[0]-p.x,this.goal[2]-p.z);
    this.time-=dt;
    this.cooldown-=dt;
    if(reactive&&this.cooldown<=0&&distance<near+1.9&&this.state!=='watch'&&this.state!=='retreat'){
      this.enter('watch',.68+this.random()*.55);
    }else if(this.state==='watch'){
      if(this.time<=0){
        this.cooldown=5.5;
        if(distance<near&&!['land-snail','stick-insect','katydid'].includes(s.id)){
          const a=atan2(-dx,-dz)+.44*(this.random()-.5);
          const x=p.x+sin(a)*this.range-this.home.x,z=p.z+cos(a)*this.range-this.home.z;
          const k=min(1,this.range*1.25/max(.01,hypot(x,z)));
          this.goal=[this.home.x+k*x,this.home.y,this.home.z+k*z];
          this.enter('retreat',2.7);
        }else if(this.air)this.roam();
        else this.pause();
      }
    }else if(this.state==='rest'||this.state==='forage'){
      if(this.time<=0&&!this.fixed)this.roam();
    }else if(this.time<=0||gap<max(.115,min(.46,s.length*.11))||this.stuck>.72){
      if((this.air&&!guest)||this.drifting)this.roam();
      else this.pause();
    }
    const still=this.state==='watch'||this.state==='rest'||this.state==='forage';
    const waterBird=!!waterBirdDraft[s.id];
    const cruise=this.air ? 2.6 : waterBird ? .46 : this.drifting ? .15 : s.motion==='bottom'?
      (/sea-cucumber|nudibranch/.test(s.id)?.048:.21):this.heavy?.74:min(1.12,.45+.31*s.length);
    const slow=guest?guestSpeed[s.id]??cruise:cruise;
    const grounded=still&&(!this.air||guest);
    const desired=grounded?0:slow*(this.state==='retreat'?1.82:this.state==='glide'?.82:1);
    this.speed=damp(this.speed,desired,still?10:4,dt);
    this.alert=damp(this.alert,this.state==='watch'?1:0,6,dt);
    this.feed=damp(this.feed,this.state==='forage'?1:0,3.6,dt);
    this.look=damp(this.look,max(-.78,min(.78,wrapAngle(atan2(dx,dz)-yaw)))*this.alert,7,dt);
    this.glide=damp(this.glide,this.state==='glide'?1:0,5,dt);
    this.beat+=dt*(this.state==='retreat'?31:22);
    if(guest){
      this.airborne=damp(this.airborne,grounded?0:1,5,dt);
      if(this.air){
        const h=s.id==='long-tailed-tit'?1.38:s.id==='barn-swallow'?1.1:.52;
        const bounce=s.id==='hawk-moth'?.13:.5;
        const y=this.home.y+h+this.airborne*(bounce+.12*sin(t*3))+.02*sin(t*2);
        return [grounded?p.x:this.goal[0],y,grounded?p.z:this.goal[2]] as Vec;
      }
    }
    const y=this.home.y+(this.air?1.58+.31*sin(t*1.49)+.51*this.alert:
      s.motion==='whale'?.43*sin(t*.84+this.heading*.01):s.motion==='float'?(waterBird ? .012*s.length : .052)*sin(t*1.85):0);
    const stop=still&&!this.air&&this.speed<.055;
    return [stop?p.x:this.goal[0],y,stop?p.z:this.goal[2]] as Vec;
  }
  moved(distance:number,turn:number,dt:number) {
    this.travel+=distance;
    const pivoting=distance<.00001&&Math.abs(turn)>.001;
    if(pivoting)this.turning+=Math.abs(turn);
    this.pivot=damp(this.pivot,pivoting?Math.sign(turn):0,16,dt);
    const stepping=distance>.00001||Math.abs(turn)>.001;
    this.walk=damp(this.walk,stepping?1:0,stepping?12:9,dt);
    this.bank=damp(this.bank,max(-.49,min(.49,-turn/max(dt,.001)*.21)),5,dt);
    this.stuck=stepping?0:this.stuck+dt;
  }
}

const guestSpeed:Record<string,number>={
  'land-snail':.035,'stick-insect':.078,katydid:.085,'fiddler-crab':.34,
  'citrus-swallowtail':.77,'hawk-moth':.83,'long-tailed-tit':1.68,
  'mountain-hare':1.66,'siberian-weasel':1.23,'greylag-goose':.86,'spot-billed-duck':.39,
};
