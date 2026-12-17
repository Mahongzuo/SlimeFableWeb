import {fairy} from '../audio/fairy';
import {playCue} from '../audio/effects';
import {trainingFactors,type Athlete,type Sport} from '../life/sports';

type Team=0|1;
type Point={x:number;z:number};
export type ShotKind='serve'|'clear'|'drive'|'drop'|'smash'|'dive'|'lob';
export interface SportInput {dx:number;dz:number;held:boolean}
export interface Competitor extends Point {
  athlete:Athlete;team:Team;slot:number;energy:number;boost:number;cool:number;lift:number;liftPeak:number;dive:number;
  distance:number;split:number;finish:number;wet:boolean;moving:boolean;blocking:number;
}
export interface Flight {
  from:Point;to:Point;height:number;endY:number;startY:number;duration:number;age:number;
  kind:'pass'|'shot'|'rally'|'bounce'|'netDrop'|'rebound';hitter:number;serve:boolean;
  points?:number;drag?:number;shotKind?:ShotKind;perfect?:boolean;
}
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const opp=(t:Team):Team=>t===0?1:0;
const side=(t:Team)=>t===0?1:-1;
export function flightPosition(f:Flight,age:number){
  const u=clamp(age/f.duration,0,1),d=f.drag??0,uh=d?u+d*u*(1-u):u;
  return {x:f.from.x+(f.to.x-f.from.x)*uh,z:f.from.z+(f.to.z-f.from.z)*uh,
    y:f.startY*(1-u)+f.endY*u+4*f.height*u*(1-u)};
}
function netClearanceHeight(fromX:number,toX:number,startY:number,endY:number,netHeight:number,margin:number,drag:number){
  const total=Math.abs(fromX)+Math.abs(toX);
  if(total<.05||fromX*toX>=0)return 0;
  const target=Math.abs(fromX)/total;
  const uNet=drag>0?((1+drag)-Math.sqrt(Math.max(0,(1+drag)**2-4*drag*target)))/(2*drag):target;
  const yBase=startY*(1-uNet)+endY*uNet;
  return Math.max(.06,(netHeight+margin-yBase)/Math.max(.08,4*uNet*(1-uNet)));
}
const hoop={x:12.425,z:0};
// The 5 cm stripe belongs to the two-point area. Near the baseline it runs straight.
const basketValue=(p:Point)=>Math.hypot(Math.max(0,hoop.x-p.x),p.z)>6.775||Math.abs(p.z)>6.625?3:2;

export class SportsMatch {
  players:Competitor[];score:[number,number]=[0,0];ball={x:0,y:.35,z:0};owner=0;
  time=0;message='准备开球';rank=0;passes=0;winners=0;touches=0;rallyHits=0;longestRally=0;
  flight:Flight|null=null;waiting=.65;server:Team=0;fault=false;cleared=true;
  swimStarted=false;stroke=0;splash:number[]=[];lastAim={x:1,z:0};lastHit=0;hitSeq=0;
  attempts:[number,number]=[0,0];made:[number,number]=[0,0];
  private possessionTime=0;
  private prepared:{alt:boolean;aimX:number;aimZ:number;charge:number;time:number;jumped:boolean}|null=null;
  private missedSwing=new Set<number>();
  private decision=0;private passed=-1;private serveFlight=false;private aiReact=0;
  readonly net:boolean;readonly length:number;readonly width:number;
  constructor(readonly sport:Sport,team:Athlete[],others:Athlete[],private random= Math.random){
    this.players=[...team,...others].map((athlete,i)=>({athlete,team:i<team.length?0:1,slot:i<team.length?i:i-team.length,x:0,z:0,energy:1,boost:0,cool:0,lift:0,liftPeak:.85,dive:0,distance:0,split:0,finish:0,wet:false,moving:false,blocking:0}));
    this.net=sport==='tennis'||sport==='badminton';
    this.length=sport==='tennis'?11.885:sport==='badminton'?6.7:sport==='football'?52.5:14;
    this.width=sport==='tennis'?4.115:sport==='badminton'?(team.length>1?3.05:2.59):sport==='football'?34:7.5;
    this.players.forEach((p,i)=>{
      if(sport==='swim'){p.x=-13.05;p.z=[-1.25,1.25,-3.75,3.75,-6.25,6.25][i];}
      else if(this.net){p.x=-side(p.team)*this.length*.77;p.z=team.length===1?0:(p.slot===0?-1:1)*this.width*.57;}
      else if(sport==='football'){p.x=-side(p.team)*[10,15,13,8,49][p.slot];p.z=[0,-13,14,7,0][p.slot];}
      else {p.x=[3,8,7][p.slot]+p.team*2;p.z=[0,-4,4][p.slot]+p.team*.8;}
    });
    if(this.net)this.prepareServe();
    if(sport==='football')this.kickoff(0);
    if(sport==='basketball')this.take(0);
    if(sport==='swim'){this.owner=-1;this.message='发令后按空格跃入，F 划水';}
    this.trackOwner();
  }
  private trackOwner(){if(this.owner>=0){const p=this.players[this.owner];this.ball={x:p.x,y:this.net?.92:this.sport==='basketball'?.48+.32*Math.abs(Math.sin(this.time*9)):.17,z:p.z};}}
  private kickoff(team:Team){
    this.players.forEach(p=>{p.x=-side(p.team)*[10,15,13,8,49][p.slot];p.z=[0,-13,14,7,0][p.slot];});
    const i=this.players.findIndex(p=>p.team===team&&p.slot===0);this.players[i].x=0;this.take(i);
  }
  private move(p:Competitor,target:Point,speed:number,dt:number){
    const dx=target.x-p.x,dz=target.z-p.z,len=Math.hypot(dx,dz);
    if(!len)return;
    const f=trainingFactors(p.athlete.rating),step=Math.min(len,speed*f.speed*(.76+.24*p.energy)*(1+.035*(p.athlete.traits[0]-3))*dt);
    p.x+=dx/len*step;p.z+=dz/len*step;
    p.moving=step>dt*.65;
    if(this.net)p.x=p.team===0?Math.min(-.28,p.x):Math.max(.28,p.x);
    p.x=clamp(p.x,this.sport==='basketball'?-.6:-this.length-1,this.length+1);
    p.z=clamp(p.z,-this.width-.8,this.width+.8);
  }
  private launch(i:number,to:Point,kind:Flight['kind'],duration:number,height:number,endY=0,serve=false,drag=0,shotKind?:ShotKind,perfect=false){
    const p=this.players[i];
    if(this.sport!=='swim')playCue(this.sport);
    this.owner=-1;this.lastHit=i;this.passed=kind==='pass'?i:-1;this.hitSeq++;
    this.flight={from:{x:p.x,z:p.z},to:{...to},kind,duration,height,startY:this.net?1.05:kind==='shot'&&this.sport==='basketball'?1.55:.31,endY,age:0,hitter:i,serve,drag,shotKind,perfect};
    this.ball={x:p.x,y:this.flight.startY,z:p.z};p.cool=shotKind==='dive'?.52:.26;this.touches++;
    if(kind==='rally'){
      this.missedSwing.clear();this.longestRally=Math.max(this.longestRally,++this.rallyHits);
      if(p.team===0){
        const oppAi=this.players.find(q=>q.team===1);
        const traitReact=oppAi?oppAi.athlete.traits[3]:3,rating=oppAi?oppAi.athlete.rating:60;
        const base=clamp(.30-.032*traitReact-(rating-50)*.002,.09,.28);
        this.aiReact=base+(shotKind==='smash'?.065:shotKind==='drop'?.055:shotKind==='drive'?.03:0);
      }
    }
  }
  private take(i:number){
    const was=this.players[this.lastHit].team,p=this.players[i];
    if(this.sport==='basketball'&&was!==p.team)this.cleared=false;
    if(this.passed>=0&&i!==this.passed&&this.players[this.passed].team===p.team&&p.team===0)this.passes++;
    this.passed=-1;this.owner=i;this.flight=null;this.lastHit=i;this.decision=1.65;this.possessionTime=0;
    p.cool=.65;this.trackOwner();
    this.message=(i===0?'你':p.athlete.name)+'持球';
  }
  private prepareServe(){
    this.rallyHits=0;this.prepared=null;this.aiReact=0;
    const doubles=this.sport==='badminton'&&this.players.length===4;
    const turn=this.sport==='tennis'?this.score[0]+this.score[1]:this.score[this.server];
    const sign=side(this.server),zsign=turn%2?-sign:sign;
    const serving=this.players.filter(p=>p.team===this.server);
    const p=serving[doubles?Math.floor(this.score[this.server]/2)%2:0];
    p.x=-sign*(this.sport==='tennis'?this.length+.18:3.2);p.z=zsign*this.width*.52;
    this.players.filter(q=>q!==p).forEach(q=>{
      q.x=-side(q.team)*this.length*.73;
      q.z=q.team===this.server?p.z*-1:q.slot===0?-p.z:p.z;
    });
    this.owner=this.players.indexOf(p);this.lastHit=this.owner;this.flight=null;this.serveFlight=true;
    this.message=(this.server===0?'我方':'对方')+'发球 · 对角发入发球区';this.decision=1.55;this.trackOwner();
  }
  private point(team:Team,value=1){
    this.score[team]+=value;fairy('point',.7);this.flight=null;this.passed=-1;this.prepared=null;
    const [a,b]=this.score,hi=Math.max(a,b);
    const won=this.sport==='football'?this.time>=180&&a!==b:this.sport==='basketball'?hi>=11:
      this.sport==='tennis'?hi>=7&&Math.abs(a-b)>=2:hi===15||hi>=11&&Math.abs(a-b)>=2;
    this.message=(team===0?'我方':'对方')+'得分';if(won){this.rank=a>b?1:2;return;}
    this.waiting=1.25;
    if(this.net){
      this.server=this.sport==='tennis'?(Math.floor((a+b+1)/2)%2 as Team):team;
      this.fault=false;this.prepareServe();
    }else if(this.sport==='football')this.kickoff(opp(team));
    else{
      const t=opp(team),i=this.players.findIndex(p=>p.team===t&&p.slot===0);
      this.players[i].x=3;this.players[i].z=0;this.take(i);this.cleared=true;
    }
  }
  private failedRally(f:Flight){
    if(f.serve&&this.sport==='tennis'&&!this.fault){
      this.fault=true;this.prepareServe();this.message='一发失误 · 再发一次';this.waiting=.5;
    }else this.point(opp(this.players[f.hitter].team));
  }
  private racket(i:number,alt:boolean,aimZ:number,charge=.38,aimX=0,timingHit=false,jumped=false,diveHit=false){
    const p=this.players[i],f=this.flight,serving=this.serveFlight&&this.owner===i;
    if(!serving&&f?.serve&&this.sport==='tennis')return;
    const acf=trainingFactors(p.athlete.rating);
    const reachLimit=(i===0?(p.lift>0?2.30:2.10):(p.lift>0?1.56:1.44))*acf.window;
    const maxY=p.lift>0?3.55:3.15;
    if(!serving&&!diveHit&&(!f||p.team===this.players[f.hitter].team||dist(p,this.ball)>reachLimit||this.ball.y>maxY))return;
    if(!serving&&(this.missedSwing.has(i)||p.cool>0||this.ball.x*side(p.team)>0.42))return;
    const contact={...this.ball};
    const reach=serving?0:dist(p,this.ball);
    // One swing commits the racket. A stretched or tired animal may swing late.
    if(i&&!serving&&this.random()<.015+(1-p.energy)*.10+reach*.045+(90-p.athlete.rating)*.001){
      this.missedSwing.add(i);p.cool=.85;p.lift=.18;p.liftPeak=.32;return;
    }
    const sign=side(p.team),bad=this.sport==='badminton',netH=bad?1.53:.92;
    const perfect=timingHit&&!serving&&!diveHit;
    const missScale=diveHit?1.3:(i===0?(perfect?.16:.34):1.15)*(1.22-p.athlete.traits[4]*.10)/acf.window;
    const miss=(this.random()-.5)*missScale;
    const airborne=p.lift>.05||jumped;
    let shotKind:ShotKind='clear',targetX=this.length*.72,height=bad?3.1:1.65,duration=1.4,drag=bad?.38:0;
    const speedMod=(1+.18*clamp(charge,0,1)+(perfect?.10:0))*(acf.power**.3);
    if(serving){
      shotKind='serve';
      if(bad){
        targetX=alt?5.5:4.4;height=alt?3.25:2.55;drag=.35;
      }else{
        targetX=alt?5.4:4.5;height=alt?.95:1.45;
      }
    }else if(diveHit){
      shotKind='dive';
      targetX=bad?4.2:8.2;height=bad?2.85:2.65;drag=bad?.40:0;
    }else if(bad){
      const atNet=Math.abs(p.x)<2.45;
      if(alt){
        if((atNet&&!airborne)||(contact.y<1.22&&!airborne)){
          shotKind='drop';
          targetX=clamp(1.38+aimX*.55,1.05,2.25);drag=.48;
          height=netClearanceHeight(contact.x,sign*targetX,contact.y,0,netH,.09,drag);
        }else{
          shotKind='smash';
          contact.y=Math.max(contact.y,p.lift>.05?2.05+.35*Math.sin(Math.PI*clamp(p.lift/.52,0,1)):1.76);
          targetX=clamp(4.25+aimX*1.15,2.8,this.length*.88);drag=.30;
          height=Math.max(.08,netClearanceHeight(contact.x,sign*targetX,contact.y,0,netH,.10,drag));
        }
      }else if(charge>=.22||(Math.abs(p.x)<3.4&&aimX>.25)){
        shotKind='drive';
        targetX=clamp(4.7+aimX*1.35,3.1,this.length*.90);drag=.28;
        height=Math.max(.42,netClearanceHeight(contact.x,sign*targetX,contact.y,0,netH,.18,drag));
      }else{
        shotKind='clear';
        targetX=clamp(5.45-aimX*.85,4.3,this.length*.93);drag=.42;
        height=3.15+.45*clamp(charge,0,1);
      }
    }else{
      if(alt){
        if(Math.abs(p.x)<4.8&&!airborne&&contact.y<1.35){
          shotKind='drop';
          targetX=clamp(3.3+aimX*1.0,2.4,4.8);
          height=Math.max(.45,netClearanceHeight(contact.x,sign*targetX,contact.y,0,netH,.12,0));
        }else{
          shotKind='lob';
          targetX=clamp(9.6-aimX*1.2,7.6,this.length*.92);
          height=3.45;
        }
      }else if(airborne&&contact.y>1.45){
        shotKind='smash';
        contact.y=Math.max(contact.y,2.15);
        targetX=clamp(8.5+aimX*1.8,6.0,this.length*.90);
        height=Math.max(.12,netClearanceHeight(contact.x,sign*targetX,contact.y,0,netH,.14,0));
      }else{
        shotKind='drive';
        targetX=clamp(8.8+aimX*2.1,6.2,this.length*.93);
        height=Math.max(.68-.22*clamp(charge,0,1),netClearanceHeight(contact.x,sign*targetX,contact.y,0,netH,.18,0));
      }
    }
    let targetZ=serving?-Math.sign(p.z)*this.width*.50+aimZ*this.width*.30:aimZ*this.width*.94+miss;
    if(i===0&&!serving&&!diveHit)targetZ=clamp(targetZ,-this.width*.96,this.width*.96);
    const to={x:sign*clamp(targetX+(i===0?miss*.25:miss),1.0,this.length*(i===0?.96:1.02)),z:targetZ};
    const d=dist(contact,to);
    if(serving)duration=Math.max(1.62,d/(bad?5.3:7.2));
    else if(bad){
      if(shotKind==='smash')duration=clamp(d/(p.lift>.05?15.8:12.6),.38,.58)/speedMod;
      else if(shotKind==='drop')duration=clamp(d/6.8,.62,.88)/speedMod;
      else if(shotKind==='drive')duration=clamp(d/10.2,.62,.94)/speedMod;
      else if(shotKind==='dive')duration=clamp(d/5.4,1.24,1.48);
      else duration=clamp(d/6.2,1.18,1.54)/speedMod;
    }else{
      if(shotKind==='smash')duration=clamp(d/16.5,.50,.72)/speedMod;
      else if(shotKind==='drop')duration=clamp(d/9.2,.72,.94)/speedMod;
      else if(shotKind==='lob')duration=clamp(d/7.8,1.28,1.55)/speedMod;
      else duration=clamp(d/12.2,.76,1.12)/speedMod;
    }
    if(i===0&&perfect)fairy('perfect',.62);
    this.launch(i,to,'rally',duration,height,0,serving,drag,shotKind,perfect);
    if(!serving){
      this.flight!.from={x:contact.x,z:contact.z};this.flight!.startY=contact.y;
      this.ball={...this.flight!.from,y:this.flight!.startY};
    }
    this.serveFlight=false;this.prepared=null;
    const cues:Record<ShotKind,string>={
      serve:'发球过网',clear:perfect?'精准高远球！':'高远球压底线',drive:perfect?'快速平抽！':'平抽球过网',
      drop:perfect?'贴网轻吊！':'轻吊网前',smash:p.lift>.05?'跳起扣杀！！':'重杀过网！',dive:'鱼跃救球！高挑过渡',lob:'挑高球！'
    };
    this.message=p.team===1?(shotKind==='smash'?'注意！对手扣杀 · 移到红圈可按空格救球':'看落点圆环移动 · F 平抽高远 / 空格轻吊扣杀'):cues[shotKind];
  }
  private restart(i:number,x:number,z:number,label:string){
    this.players[i].x=x;this.players[i].z=z;this.take(i);this.waiting=1.1;this.message=label;
  }
  private boundary(){
    const {x,z,y}=this.ball,last=this.players[this.lastHit],goal=this.sport==='football';
    if(Math.abs(x)<=this.length+.11&&Math.abs(z)<=this.width+.11&&(goal||x>=0))return false;
    let team=opp(last.team),label='边线球';
    let nx=clamp(x,goal?-this.length:0,this.length),nz=clamp(z,-this.width,this.width);
    if(goal&&Math.abs(x)>this.length){
      if(Math.abs(z)<3.55&&y<2.37){this.point(x>0?0:1);return true;}
      const defending=x>0?1:0;
      if(team===defending){label='球门球';nx=Math.sign(x)*(this.length-5);nz=0;}
      else{label='角球';nz=Math.sign(z||1)*this.width;}
    }
    const i=this.players.findIndex(p=>p.team===team&&p.slot===(label==='球门球'?4:0));
    this.restart(i,nx*.997,nz*.997,label+' · '+(team===0?'我方':'对方')+'开球');return true;
  }
  private ballAction(i:number,charge:number,aimZ:number,aimX:number){
    const p=this.players[i],goal=this.sport==='football',sign=goal?side(p.team):1;
    if(charge<.18){
      const peers=this.players.map((q,j)=>({q,j})).filter(({q,j})=>q.team===p.team&&j!==i);
      const score=(q:Competitor)=>((q.x-p.x)*aimX+(q.z-p.z)*aimZ)/Math.max(.1,dist(p,q))-.007*dist(p,q);
      peers.sort((a,b)=>score(b.q)-score(a.q));
      if(peers[0]){const q=peers[0].q;this.launch(i,q,'pass',Math.max(.55,dist(p,q)/(goal?15:8)),goal?.15:1.05);}
      return;
    }
    if(!goal&&!this.cleared){this.message='先将球带出弧线';return;}
    if(!goal){this.shootBasket(i,charge);return;}
    const factor=trainingFactors(p.athlete.rating);
    const power=factor.power*(1+.045*(p.athlete.traits[2]-3)),range=9+39*Math.min(1,charge)*power;
    const target={x:sign*(this.length+1),z:aimZ*4};
    const distance=dist(p,target),ratio=Math.min(1,range/Math.max(.01,distance));
    const off=(.9-Math.min(.9,charge))*3;
    const error=(this.random()-.5)*1.6/(factor.window*(.75+.085*p.athlete.traits[4]));
    const to={x:p.x+(target.x-p.x)*ratio,z:p.z+(target.z-p.z)*ratio+error+off};
    const driven=charge>=.72;
    this.launch(i,to,'shot',Math.max(driven?.58:.75,dist(p,to)/(driven?23:18)),driven?.55:.9,.22);
    if(i===0&&driven)this.message='大力低平重炮！';
  }
  private defenderDistance(p:Competitor){
    let gap=Infinity;
    for(const q of this.players)if(q.team!==p.team)gap=Math.min(gap,dist(p,q));
    return gap;
  }
  get playerCue(){
    if(this.sport!=='basketball'||this.owner!==0||this.waiting>0)return this.message;
    if(!this.cleared)return '换手 · 先带球或传球到三分线外';
    const p=this.players[0];
    return (basketValue(p)===3?'三分线外':'两分区')+' · '+(this.defenderDistance(p)<2?'有人防守，可传球找空位':'空位')+' · 长按 F 松开投篮';
  }
  private shootBasket(i:number,charge:number){
    const p=this.players[i],distance=dist(p,hoop);
    const pressure=clamp(1-this.defenderDistance(p)/2.8,0,1);
    const chance=clamp(.81-.057*distance+.004*(p.athlete.rating-50)+.032*(p.athlete.traits[4]-3)
      -.24*pressure-.13*(1-p.energy)-.14*clamp((.5-charge)/.32,0,1),.08,.86);
    const good=this.random()<chance;
    const angle=this.random()*Math.PI*2,offset=good?.035:.23;
    const to={x:hoop.x+Math.cos(angle)*offset,z:hoop.z+Math.sin(angle)*offset};
    this.launch(i,to,'shot',1.25+Math.min(distance,12)*.065,1.25+Math.min(distance,12)*.19,3.05);
    p.lift=.55;p.liftPeak=.85;this.attempts[p.team]++;
    this.message=(p.team?'对方':'我方')+(basketValue(p)===3?'三分出手':'两分出手');
  }
  action(charge:number,alt:boolean,input:SportInput){
    if(this.rank||this.waiting>0)return;
    const p=this.players[0];
    if(this.sport==='swim'){
      if(alt&&(!this.swimStarted||p.distance>=25&&!p.split)){
        playCue(this.swimStarted?'wall':'splash');
        this.swimStarted=true;p.boost=.95;p.wet=true;this.message='沿本泳道划水 · 到对岸触壁';
        if(p.distance>=25){p.split=this.time;this.splash.push(0);this.message='已蹬壁 · 游回出发端触壁';}
      }else if(!alt&&this.swimStarted){this.stroke=Math.min(1,this.stroke+.38);p.energy=Math.max(.18,p.energy-.025*trainingFactors(p.athlete.rating).fatigue);}
    }else if(this.net){
      if(this.owner===0)this.racket(0,alt,input.dz,charge,input.dx,false,false,false);
      else if(this.flight&&this.players[this.flight.hitter].team===1){
        const f=this.flight,reach=2.10*trainingFactors(p.athlete.rating).window,dBall=dist(p,this.ball);
        const diveRange=this.sport==='tennis'?4.2:3.45,lateBall=f.age/f.duration>.54||this.ball.y<1.15;
        if(alt&&p.cool<=0&&p.dive<=0&&dBall>reach&&dBall<=diveRange&&lateBall&&this.ball.x<.4){
          const step=Math.min(dBall*.72,1.65),dx=this.ball.x-p.x,dz=this.ball.z-p.z,len=Math.max(.01,Math.hypot(dx,dz));
          p.x=clamp(p.x+dx/len*step,-this.length-1,-.28);p.z=clamp(p.z+dz/len*step,-this.width-.8,this.width+.8);
          p.dive=.52;p.lift=0;p.energy=Math.max(.15,p.energy-.09);
          this.racket(0,false,input.dz,0,input.dx,false,false,true);
          if(this.flight?.hitter===0)return;
        }
        const wantJump=alt&&p.lift<=0&&p.dive<=0&&p.cool<=0&&
          (Math.abs(p.x)>=(this.sport==='tennis'?4.2:2.15)||this.ball.y>1.35);
        if(wantJump){p.lift=.52;p.liftPeak=this.sport==='tennis'?.95:1.08;p.energy=Math.max(.15,p.energy-.04);}
        const jumped=wantJump||p.lift>.06;
        this.prepared={alt,aimX:input.dx,aimZ:input.dz,charge,time:this.time,jumped};
        this.racket(0,alt,input.dz,charge,input.dx,true,jumped,false);
        if(this.prepared)this.message=wantJump?'起跳蓄势扣杀！':alt?'已备拍 · 网前轻吊 / 后场扣杀':'已备拍 · 移到落点附近就会回击';
      }
    }
    else if(alt&&p.cool<=0){
      const jump=this.sport==='basketball'&&this.owner!==0;
      p.boost=jump?.45:.7;p.cool=jump?1.05:1.25;p.lift=jump?.55:0;p.liftPeak=.85;p.blocking=p.lift;
    }else if(!alt&&this.owner===0)this.ballAction(0,charge,input.dz||this.lastAim.z,input.dx||this.lastAim.x);
    else if(!alt&&this.owner!==0&&p.cool<=0){
      const aimX=input.dx||this.lastAim.x,aimZ=input.dz||this.lastAim.z,len=Math.max(.01,Math.hypot(aimX,aimZ));
      const lunge=this.sport==='football'?1.2:.75;
      p.x=clamp(p.x+aimX/len*lunge,this.sport==='basketball'?-.6:-this.length-1,this.length+1);
      p.z=clamp(p.z+aimZ/len*lunge,-this.width-.8,this.width+.8);
      p.boost=.28;p.cool=this.sport==='football'?.78:.92;
      const holder=this.owner>=0?this.players[this.owner]:null,reach=this.sport==='football'?1.35:1.22;
      if(holder&&holder.team!==0&&dist(p,holder)<=reach){
        this.take(0);this.message=this.sport==='football'?'抢断成功！':'抄截成功！';
      }else this.message=this.sport==='football'?'上抢未果':'伸手掏球未中';
    }
  }
  private swim(dt:number,input:SportInput){
    const p0=this.players[0];
    for(const [i,p] of this.players.entries()){
      if(p.finish||(!i&&!this.swimStarted))continue;
      if(!p.wet){p.wet=true;p.boost=.65;}
      if(p.distance===25&&!p.split){
        if(!i){this.message='已触壁 · 按空格蹬壁折返';continue;}
        p.cool+=dt;if(p.cool<.45-.035*p.athlete.traits[3])continue;
        p.split=this.time;p.boost=.65;this.splash.push(i);
      }
      const f=trainingFactors(p.athlete.rating);
      const pace=i?(.9+.035*p.athlete.traits[5]):input.held?.99+this.stroke*.20:.35+this.stroke*.93;
      const speed=2.5*f.speed*pace*(.78+.22*p.energy)+p.boost*f.power;
      p.energy=clamp(p.energy-dt*.018*f.fatigue*(1-.07*(p.athlete.traits[1]-3))+(i===0&&!input.held?dt*.015:0),.18,1);
      const next=Math.min(p.split?50:25,p.distance+dt*speed);
      if(p.distance<1.1&&next>=1.1)this.splash.push(i);
      if(!i && ((next===25 && p.distance<25)||next===50))fairy('turn');
      if(next===50)p.finish=this.time-dt+(50-p.distance)/speed;
      p.x=-12.5+(next<=25?next:50-next);p.distance=next;
    }
    this.stroke=Math.max(0,this.stroke-dt*.70);
    if(p0.finish){this.rank=1+this.players.slice(1).filter(q=>q.finish>0&&q.finish<p0.finish).length;}
  }
  private advanceFlight(dt:number){
    const f=this.flight;if(!f)return;
    f.age+=dt;const u=Math.min(1,f.age/f.duration),lastX=this.ball.x;
    this.ball=flightPosition(f,f.age);
    if(this.net){
      if(lastX*this.ball.x<=0&&lastX!==this.ball.x&&this.ball.y<(this.sport==='tennis'?.92:1.53)){this.failedRally(f);return;}
      if(u<1)return;
      const p=this.players[f.hitter],outside=Math.abs(this.ball.x)>this.length||Math.abs(this.ball.z)>this.width;
      const wrongServe=f.serve&&(this.ball.z*f.from.z>=0 || (this.sport==='tennis'?Math.abs(this.ball.x)>6.4:
        Math.abs(this.ball.x)<1.98||this.players.length===4&&Math.abs(this.ball.x)>5.94));
      if(f.kind!=='bounce'&&(outside||wrongServe)){this.failedRally(f);return;}
      if(this.sport==='tennis'&&f.kind!=='bounce'){
        const sk=f.shotKind;
        const bDur=sk==='smash'?.70:sk==='drop'?.62:sk==='lob'?1.35:sk==='drive'?.92:1.22;
        const bHt=sk==='smash'?.82:sk==='drop'?.52:sk==='lob'?1.42:sk==='drive'?.88:1.12;
        const bLen=sk==='drop'?.95:sk==='lob'?1.45:2.25;
        this.flight={...f,kind:'bounce',serve:false,age:0,startY:0,endY:0,duration:bDur,height:bHt,drag:0,from:{...this.ball},to:{x:clamp(this.ball.x+side(p.team)*bLen,-this.length-.8,this.length+.8),z:this.ball.z}};
      }else{
        if(p.team===0)this.winners++;
        this.point(p.team);
      }
      return;
    }
    if(this.sport==='basketball'){
      if(f.kind==='netDrop'){
        if(u===1){
          const team=this.players[f.hitter].team,value=f.points!;
          this.made[team]++;this.point(team,value);
          this.message=(team?'对方':'我方')+'投中'+value+'分';
        }
        return;
      }
      if(f.kind==='shot'&&u===1){
        const good=dist(this.ball,hoop)<.10;
        if(good){
          playCue('net');
          // Carry the shot value from release through the net animation.
          this.flight={...f,from:{...this.ball},to:{...this.ball},age:0,duration:.34,startY:3.05,endY:2.1,height:0,kind:'netDrop',points:basketValue(f.from)};
        }else{
          playCue('rim');
          const dx=(this.ball.x-hoop.x)/.23,dz=(this.ball.z-hoop.z)/.23;
          this.flight={...f,kind:'rebound',from:{...this.ball},to:{x:hoop.x-Math.abs(dx)*2.1-.45,z:dz*2.25},age:0,duration:1.15,startY:3.05,endY:.2,height:.85};
          this.message='弹筐而出 · 靠近落点抢篮板';
        }
        return;
      }
    }
    if(this.boundary())return;
    const p=this.players[f.hitter],goal=this.sport==='football';
    if((goal||f.kind!=='shot'||this.ball.y<1.65)&&u>.14){
      const catcher=this.players.findIndex((q,i)=>(i!==f.hitter||f.kind==='rebound')&&dist(q,this.ball)<(goal&&q.slot===4?1.55:1.0)&&this.ball.y<(q.lift>0?2.8:goal&&q.slot===4?2.2:1.28));
      if(catcher>=0){this.take(catcher);return;}
    }else if(!goal&&this.ball.y<2.7&&u<.45){
      const block=this.players.findIndex(q=>q.team!==p.team&&q.blocking>0&&dist(q,this.ball)<1.3);
      if(block>=0){this.take(block);return;}
    }
    if(u<1)return;
    this.flight=null;this.ball.y=goal?.12:.2;
  }
  update(dt:number,input:SportInput){
    if(this.rank)return;
    if(this.waiting>0){this.waiting-=dt;return;}
    this.time+=dt;
    this.players.forEach(p=>{p.moving=false;p.cool=Math.max(0,p.cool-(this.sport==='swim'?0:dt));p.boost=Math.max(0,p.boost-dt);p.lift=Math.max(0,p.lift-dt);p.dive=Math.max(0,p.dive-dt);p.blocking=Math.max(0,p.blocking-dt);});
    if(this.sport==='swim'){this.swim(dt,input);return;}
    const me=this.players[0],goal=this.sport==='football';
    if(this.net&&this.owner===0){this.trackOwner();return;}
    if((input.dx||input.dz)&&me.dive<=0){
      this.lastAim={x:input.dx,z:input.dz};
      const baseSpeed=goal?8.6:this.net?5.45:5.1;
      this.move(me,{x:me.x+input.dx,z:me.z+input.dz},baseSpeed*(me.boost>0?1.75:1),dt);
    }
    if(this.aiReact>0)this.aiReact=Math.max(0,this.aiReact-dt);
    const holder=this.players[this.owner],target=this.flight?.to??this.ball;
    this.decision-=dt;this.possessionTime+=dt;
    const nearest=[0,1].map(t=>this.players.reduce((best,p,i)=>p.team!==t||goal&&p.slot===4?best:best<0||dist(p,target)<dist(this.players[best],target)?i:best,-1));
    for(let i=1;i<this.players.length;i++){
      const p=this.players[i],sign=side(p.team);
      if(this.net){
        if(this.owner===i){if(this.decision<=0)this.racket(i,this.random()<.2,(this.random()-.5)*1.35);continue;}
        if(this.owner>=0)continue;
        let dest:Point={x:-sign*this.length*.67,z:p.slot===0?-.4*this.width:.4*this.width};
        const receiving=this.flight&&this.players[this.flight.hitter].team!==p.team;
        if(receiving&&nearest[p.team]===i&&(p.team===0||this.aiReact<=0))dest=target;
        const netSpeed=this.sport==='tennis'?4.35:3.20;
        this.move(p,dest,netSpeed+.19*p.athlete.traits[3],dt);
        if(receiving&&this.ball.x*sign<0&&this.ball.y<2.65&&dist(p,this.ball)<1.48*trainingFactors(p.athlete.rating).window&&(!this.flight!.serve||this.sport!=='tennis')){
          const reach=dist(p,this.ball);
          const stretched=reach>1.05||p.energy<.42;
          const aiAlt=!stretched&&(Math.abs(p.x)<2.5?this.random()<.34:(this.ball.y>1.72&&p.energy>.55&&this.random()<.26+.003*(p.athlete.rating-50)));
          if(aiAlt&&Math.abs(p.x)>=2.5){p.lift=.46;p.liftPeak=.92;}
          const aimZ=stretched?(this.random()-.5)*1.1:(this.random()-.5)*1.9;
          this.racket(i,aiAlt,aimZ,stretched?.1:.45,stretched?-.5:(this.random()-.5)*1.2);
        }
        continue;
      }

      let dest:Point={x:p.x,z:p.z};
      if(this.owner===i){
        dest=goal?{x:sign*this.length,z:0}:!this.cleared?{x:2,z:p.z}:{x:10.3,z:0};
        if(this.decision<=0){
          const shoot=goal?dist(p,dest)<24:this.cleared&&dist(p,hoop)<(p.athlete.traits[4]>=4?8.4:7.1);
          if(shoot||this.random()<.30){
            this.ballAction(i,shoot?.65+this.random()*.3:0,(this.random()-.5)*1.6,goal?sign:1);
            this.decision=1.45;
          }else this.decision=1.1;
        }
      }else if(goal&&p.slot===4)dest={x:-sign*(this.length-1.2),z:clamp(this.ball.z,-3,3)};
      else if(nearest[p.team]===i&&(!holder||holder.team!==p.team))dest=this.ball;
      else if(holder?.team===p.team)dest={x:clamp(holder.x+sign*(goal?12:2.6),goal?-48:1,goal?48:12),z:clamp((p.slot%2?1:-1)*(goal?9:3.4)+holder.z*.4,-this.width,this.width)};
      else {const mark=this.players.filter(q=>q.team!==p.team)[p.slot];dest={x:mark.x-sign*(goal?2:1),z:mark.z};}
      this.move(p,dest,goal?6.1:this.owner===i?2.7:3.3,dt);
      if(!goal&&p.cool===0&&p.team!==this.players[this.lastHit].team&&this.flight?.kind==='shot'&&this.flight.age>.055&&dist(p,this.ball)<1.45){
        p.cool=1.4;
        if(this.random()<.16+.055*p.athlete.traits[3]){p.blocking=p.lift=.35;p.liftPeak=.85;}
      }
    }
    for(const p of this.players){
      const cost=p.boost>0?.24:p.moving?(this.net&&p.team===1?.042:.016):0;
      p.energy=clamp(p.energy+dt*(cost?-cost*trainingFactors(p.athlete.rating).fatigue*(1.3-.1*p.athlete.traits[1]):.085),.15,1);
    }
    if(this.net){
      if(this.prepared)this.racket(0,this.prepared.alt,this.prepared.aimZ,this.prepared.charge,this.prepared.aimX,this.time-this.prepared.time<.24,this.prepared.jumped&&me.lift>.05,false);
      this.advanceFlight(dt);return;
    }
    if(this.owner>=0){
      const q=this.players[this.owner];this.trackOwner();
      if(!goal&&!this.cleared&&basketValue(q)===3)this.cleared=true;
      if(!this.boundary()&&q.cool<=0&&this.possessionTime>=(this.owner===0?3.6:1.7)){
        const thief=this.players.findIndex(p=>p.team!==q.team&&dist(p,q)<.92&&(p.boost>0||this.random()<dt*(.32+.08*p.athlete.traits[3])));
        if(thief>=0)this.take(thief);
      }
    }else if(this.flight)this.advanceFlight(dt);
    else {const i=this.players.findIndex(p=>dist(p,this.ball)<1.12);if(i>=0)this.take(i);}
    if(goal&&this.time>=180&&this.score[0]!==this.score[1])this.rank=this.score[0]>this.score[1]?1:2;
  }
}
