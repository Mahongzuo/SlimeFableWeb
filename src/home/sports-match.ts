import {fairy} from '../audio/fairy';
import {playCue} from '../audio/effects';
import {SWIM_STYLES,type SwimDistance,type SwimStyle,trainingFactors,type Athlete,type Sport} from '../life/sports';

export type SwimPhase='ready'|'set'|'go'|'underwater'|'surface'|'turnWindow'|'finalSprint'|'finished';
const breakout={from:3.2,to:4.7,end:4.8};
const flipTurn={start:22.8,from:23.4,to:24.95,end:25};
type Tone='gold'|'green'|'fire'|'aqua'|'warn';
type Team=0|1;
type Point={x:number;z:number};
export type ShotKind='serve'|'clear'|'drive'|'drop'|'smash'|'dive'|'lob';
export interface SportInput {dx:number;dz:number;held:boolean}
export interface Competitor extends Point {
  athlete:Athlete;team:Team;slot:number;energy:number;boost:number;cool:number;lift:number;liftPeak:number;dive:number;
  distance:number;turns:number;split:number;finish:number;underwater:boolean;runX:number;runZ:number;stumble:number;wet:boolean;moving:boolean;blocking:number;
}
export interface Flight {
  from:Point;to:Point;height:number;endY:number;startY:number;duration:number;age:number;
  kind:'pass'|'shot'|'rally'|'bounce'|'netDrop'|'rebound';hitter:number;serve:boolean;
  curveZ?:number;spin?:'topspin'|'slice'|'curve'|'power';chance?:boolean;dunk?:boolean;keeperTried?:boolean;receiver?:number;giveAndGo?:boolean;called?:boolean;
  points?:number;drag?:number;quickRelease?:boolean;powerServe?:boolean;good?:boolean;shotKind?:ShotKind;perfect?:boolean;
}
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const opp=(t:Team):Team=>t===0?1:0;
const side=(t:Team)=>t===0?1:-1;
export function flightPosition(f:Flight,age:number){
  const u=clamp(age/f.duration,0,1),d=f.drag??0,uh=d?u+d*u*(1-u):u;
  return {x:f.from.x+(f.to.x-f.from.x)*uh,z:f.from.z+(f.to.z-f.from.z)*uh+4*(f.curveZ??0)*u*(1-u),
    y:f.startY*(1-u)+f.endY*u+4*f.height*u*(1-u)};
}
// Magnitude of the initial 3D velocity, using the same drag and curve as flightPosition.
export function launchKmh(f:Flight){
  const k=1+(f.drag??0);
  return Math.round(3.6*Math.hypot((f.to.x-f.from.x)*k,(f.to.z-f.from.z)*k+4*(f.curveZ??0),
    f.endY-f.startY+4*f.height)/f.duration);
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
  focus=0;hotStreak=0;hitstop=0;slowmo=0;slowScale=1;
  perfectHits=0;greenMakes=0;dunks=0;blocks=0;steals=0;curvedGoals=0;
  reactionMs=-1;perfectTurns=0;maxStrokeCombo=0;strokeCombo=0;
  swimPhase:SwimPhase='ready';swimStyle:SwimStyle;pbMs:number;goClock=0;
  falseStartPenalty=0;falseStart=false;rhythmPos=-1;breath=0;
  banner:{text:string;tone:Tone;seq:number;ttl:number}|null=null;
  private bannerSeq=0;private beat=0;private beatTaken=false;private shield=0;private lastPass=-10;
  private kickoffTeam:Team|null=null;
  private lastSteal=-10;private outletUsed=false;
  private opening=true;private passChain=0;
  private announce(text:string,tone:Tone='gold'){
    this.banner={text,tone,seq:++this.bannerSeq,ttl:.95};
  }
  private slow(seconds:number,scale=.32){this.slowmo=seconds;this.slowScale=scale;}
  // Presentation timers run on real time. Only the returned portion advances play.
  simulationDelta(dt:number){
    if(this.banner&&(this.banner.ttl-=dt)<=0)this.banner=null;
    const frozen=Math.min(this.hitstop,dt);this.hitstop-=frozen;dt-=frozen;
    const slow=Math.min(this.slowmo,dt),scale=this.slowScale;
    this.slowmo-=slow;if(!this.slowmo)this.slowScale=1;
    return dt-slow+slow*scale;
  }
  shotKmh=0;catchShoot=0;aces=0;goodHits=0;
  readonly swimDistance:SwimDistance;
  readonly quickFootball:boolean;
  readonly splits:number[]=[];
  flipTime=0;
  private blockRun=0;
  windup:{shooter:number;left:number;charge:number;fake?:boolean;stepZ?:number}|null=null;
  get faking(){return !!this.windup&&(!!this.windup.fake||this.windup.left>.35);}
  get shotLift(){return this.windup?.fake ? .78*Math.sin(Math.PI*this.shotWarning) : this.shotWarning;}
  get decidingPoint(){return this.sport==='tennis'&&this.score[0]===9&&this.score[1]===9;}
  get lowDribble(){
    return this.sport==='basketball'&&!this.windup&&this.owner>=0&&this.players[this.owner].team===1&&
      this.ball.y<.64;
  }
  private get rallyPressure(){
    if(this.sport==='badminton')return clamp((this.rallyHits-8)/12,0,1);
    return this.sport==='tennis'?clamp((this.rallyHits-6)/14,0,1):0;
  }
  get shotWarning(){return this.windup?Math.max(0,1-this.windup.left/.35):0;}
  get lastLength(){return this.players[0].turns*25+25===this.swimDistance;}
  get swimDirection(){return this.players[0].turns%2?-1:1;}
  get atWall(){const p=this.players[0];return !this.lastLength&&p.distance===(p.turns+1)*25;}
  get sprintStart(){return this.swimDistance-10;}
  poolX(d:number){return 12.5-Math.abs(25-d%50);}
  get serveZone(){return {min:.62,max:.80};}
  strongServe(charge:number){return charge>=this.serveZone.min&&charge<=this.serveZone.max;}
  private lastFeed:{receiver:number;at:number}|null=null;
  private possessionTime=0;
  get canCall(){return (this.sport==='football'||this.sport==='basketball')&&this.owner>0&&this.players[this.owner].team===0&&!this.waiting&&!this.rank;}
  get breakInPlay(){
    return this.sport!=='swim'&&(this.waiting>0||!!this.rank||this.flight?.kind==='netDrop'||this.flight?.kind==='shot'&&this.ownFlight&&!!this.flight.dunk||this.slowmo>0&&!this.net);
  }
  get ownFlight(){
    return !this.net&&!!this.flight&&this.flight.kind!=='rebound'&&this.players[this.flight.hitter].team===0;
  }
  private callForPass(input:SportInput){
    const i=this.owner,p=this.players[0],q=this.players[i],goal=this.sport==='football';
    const combo=this.lastFeed?.receiver===i&&this.time-this.lastFeed.at<3;
    const speed=(goal?20:10)*(combo?1.25:1);
    // Refine the intercept against the receiver's current run, including a sprint ending in flight.
    const pace=(goal?8.6:5.1)*this.stride(p),to={x:p.x,z:p.z};
    const duration=()=>Math.max(.18,dist(q,to)/speed);
    for(let j=0;j<6;j++){
      const seconds=duration(),lead=pace*(seconds+.75*Math.min(p.boost,seconds));
      to.x=clamp(p.x+input.dx*lead,goal?-51.9:.2,this.length-.25);
      to.z=clamp(p.z+input.dz*lead,-this.width+.25,this.width-.25);
    }
    this.launch(i,to,'pass',duration(),goal?.16:.84);
    Object.assign(this.flight!,{receiver:0,called:true,giveAndGo:combo});
    this.announce(combo?'⚡ 二过一配合！':'呼叫要球！',combo?'gold':'aqua');
  }
  private prepared:{nearGold:boolean;alt:boolean;aimX:number;aimZ:number;charge:number;time:number;jumped:boolean}|null=null;
  private missedSwing=new Set<number>();
  private decision=0;private passed=-1;private serveFlight=false;private aiReact=0;
  readonly net:boolean;readonly length:number;readonly width:number;
  constructor(readonly sport:Sport,team:Athlete[],others:Athlete[],private random=Math.random,opts:{swimStyle?:SwimStyle;swimDistance?:SwimDistance;quickFootball?:boolean;pbMs?:number}={}){
    this.swimDistance=opts.swimDistance??50;
    this.quickFootball=sport==='football'&&!!opts.quickFootball;
    this.swimStyle=opts.swimStyle??'freestyle';
    this.pbMs=opts.pbMs&&opts.pbMs>0?opts.pbMs:this.swimDistance===100?38500:18500;
    this.players=[...team,...others].map((athlete,i)=>({athlete,team:i<team.length?0:1,slot:i<team.length?i:i-team.length,x:0,z:0,energy:1,boost:0,cool:0,lift:0,liftPeak:.85,dive:0,distance:0,turns:0,split:0,finish:0,underwater:false,runX:0,runZ:0,stumble:0,wet:false,moving:false,blocking:0}));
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
    if(sport==='swim'){this.waiting=this.startDelay=1.35+this.random()*.75;this.owner=-1;this.message='发令后按空格跃入，F 划水';}
    this.trackOwner();
  }
  get displayBall(){
    if(this.sport!=='football'||this.owner<0)return this.ball;
    // Keep possession on the player's logical center, display the ball at the leading foot.
    const p=this.players[this.owner],step=p.moving?.76+.10*Math.sin(this.time*11):.72;
    return {x:p.x+(p.runX||p.runZ?p.runX:side(p.team))*step,y:.22,z:p.z+p.runZ*step};
  }
  private trackOwner(){if(this.owner>=0){const p=this.players[this.owner];this.ball={x:p.x,y:this.net?.92:this.sport==='basketball'?(this.windup?.shooter===this.owner?.8+.75*this.shotLift:.48+.32*Math.abs(Math.sin(this.time*9))):.17,z:p.z};}}
  private kickoff(team:Team){
    this.players.forEach(p=>{p.x=-side(p.team)*[10,15,13,8,49][p.slot];p.z=[0,-13,14,7,0][p.slot];});
    // Start on our own half with two short passing lanes. Runners break forward on the whistle.
    for(const p of this.players)if(p.team===team){
      if(p.slot===3){p.x=-side(team)*.45;p.z=-3.4;}
      if(p.slot===2){p.x=-side(team)*1.6;p.z=6.2;}
    }
    const i=this.players.findIndex(p=>p.team===team&&p.slot===0);
    this.players[i].x=0;this.lastAim={x:1,z:0};this.take(i);
  }
  private stride(p:Competitor){
    return trainingFactors(p.athlete.rating).speed*(.76+.24*p.energy)*(1+.035*(p.athlete.traits[0]-3));
  }
  private move(p:Competitor,target:Point,speed:number,dt:number){
    const dx=target.x-p.x,dz=target.z-p.z,len=Math.hypot(dx,dz);
    if(!len)return;
    const step=Math.min(len,speed*this.stride(p)*dt);
    p.runX=dx/len;p.runZ=dz/len;
    p.x+=dx/len*step;p.z+=dz/len*step;
    p.moving=step>dt*.65;
    if(this.net)p.x=p.team===0?Math.min(-.28,p.x):Math.max(.28,p.x);
    p.x=clamp(p.x,this.sport==='basketball'?-.6:-this.length-1,this.length+1);
    p.z=clamp(p.z,-this.width-.8,this.width+.8);
  }
  private launch(i:number,to:Point,kind:Flight['kind'],duration:number,height:number,endY=0,serve=false,drag=0,shotKind?:ShotKind,perfect=false){
    const p=this.players[i];
    if(this.sport!=='swim')playCue(this.sport);
    this.lastFeed=null;this.catchShoot=0;this.windup=null;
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
    this.windup=null;
    const was=this.players[this.lastHit].team,p=this.players[i];
    if(this.flight?.kind==='shot'&&this.sport==='basketball'&&this.flight.hitter===0)this.hotStreak=0;
    if(this.sport==='basketball'&&was!==p.team){this.cleared=false;this.outletUsed=false;}
    if(this.passed>=0&&i!==this.passed&&this.players[this.passed].team===p.team&&p.team===0){
      this.passes++;this.passChain=this.time-this.lastPass<4?this.passChain+1:1;this.lastPass=this.time;
      if(this.passChain>=2)p.boost=1.5;
    }else this.passChain=0;
    if(i===0&&this.flight?.giveAndGo){
      p.boost=.9;
      if(this.sport==='basketball')this.catchShoot=.9;
    }
    if(i!==this.lastFeed?.receiver||this.passed!==0)this.lastFeed=null;
    this.opening=this.touches===0&&this.time===0;
    const catchAndShoot=this.flight?.receiver===i&&this.flight.quickRelease;
    this.passed=-1;this.owner=i;this.flight=null;this.lastHit=i;this.decision=1.65;this.possessionTime=0;
    if(this.sport==='basketball'&&p.team===1)this.decision=catchAndShoot ? .10 : this.outletUsed ? .72 : 1.18;
    p.cool=.65;this.trackOwner();
    this.message=(i===0?'你':p.athlete.name)+'持球';
  }
  private prepareServe(){
    if(this.rallyHits&&(this.sport==='tennis'||this.rallyHits>8))for(const p of this.players)p.energy=Math.min(1,p.energy+.48);
    this.rallyHits=0;this.prepared=null;this.aiReact=0;
    this.players[0].dive=0;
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
  private streak=0;
  private point(team:Team,value=1){
    this.streak=team===0?Math.min(3,this.streak+1):0;
    this.score[team]+=value;
    fairy('point',team===0?.7:.5,team===0?1+.075*(this.streak-1):.91);
    this.flight=null;this.passed=-1;this.prepared=null;
    const [a,b]=this.score,hi=Math.max(a,b);
    const won=this.sport==='football'?(this.quickFootball?hi>=3:this.time>=180&&a!==b):this.sport==='basketball'?hi>=11:
      this.sport==='tennis'?(hi>=10||hi>=7&&Math.abs(a-b)>=2):hi===15||hi>=11&&Math.abs(a-b)>=2;
    this.message=(team===0?'我方':'对方')+'得分';if(won){this.rank=a>b?1:2;return;}
    this.waiting=1.25;
    if(this.net){
      this.server=this.sport==='tennis'?(Math.floor((a+b+1)/2)%2 as Team):team;
      this.fault=false;this.prepareServe();
      if(this.decidingPoint)this.announce('决胜分！','fire');
    }else if(this.sport==='football')this.kickoffTeam=opp(team);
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
  get canDive(){
    const f=this.flight,p=this.players[0];
    if(!this.net||!f||this.players[f.hitter].team!==1||f.serve&&this.sport==='tennis'||
       p.cool>0||p.dive>0||this.ball.x>=.4||f.age/f.duration<=.54&&this.ball.y>=1.15)return false;
    const gap=dist(p,f.to),limit=(this.sport==='tennis'?4.2:3.45)+(this.focus>=.35?1.55:0);
    return gap>2.10*trainingFactors(p.athlete.rating).window&&gap<=limit;
  }
  netTimingState(){
    const f=this.flight,p=this.players[0];
    const active=!!(this.net&&f&&this.players[f.hitter].team===1);
    const ringProgress=active?clamp(f!.age/f!.duration,0,1):0;
    const inSweetSpot=active&&ringProgress>=.76&&ringProgress<=.94&&!(f!.serve&&this.sport==='tennis')&&
      p.cool<=0&&this.ball.x<=.42&&this.ball.y<=(p.lift?3.55:3.15)&&dist(p,this.ball)<=(p.lift?2.30:2.1)*trainingFactors(p.athlete.rating).window;
    // Grade the release in seconds, so a fast drive and a lob offer the same grace.
    const nearGold=active&&!(f!.serve&&this.sport==='tennis')&&
      f!.age>=.76*f!.duration-.09&&f!.age<=.94*f!.duration+.11;
    return {active,ringProgress,inSweetSpot,nearGold,isChanceBall:active&&!!f?.chance,target:f?.to??{x:0,z:0}};
  }
  serveHeight(toX:number,drag:number){
    return netClearanceHeight(this.players[0].x,toX,1.05,0,this.sport==='tennis'?.92:1.53,.18,drag);
  }
  netAimPreview(input:SportInput,charge:number,alt=false){
    const p=this.players[0],bad=this.sport==='badminton',{dx,dz}=input;
    if(this.owner===0&&!alt&&this.strongServe(charge)){
      // The diagonal target moves toward the T when steered back toward the server.
      const diagonal=-Math.sign(p.z),outward=clamp(dz*diagonal,-1,1);
      const offset=.90+outward*(outward<0?.68:.02);
      return {x:bad?(this.players.length===4?5.62:6.12):6.08,z:diagonal*this.width*offset};
    }
    if(this.owner===0)return {x:bad?(alt?5.5:4.4)+.38*dx:(alt?5.4:4.5)+.65*dx,z:(-Math.sign(p.z)*.5+dz*.30)*this.width};
    const smash=alt&&(this.flight?.chance||bad&&(Math.abs(p.x)>=2.15||this.ball.y>1.35));
    if(this.focus>=1&&(smash||charge>=.75)){
      const opponent=this.players.find(q=>q.team===1)!;
      return {x:this.length*.92,z:Math.sign(dz||-opponent.z||1)*this.width*.93};
    }
    const x=bad?(alt?(smash?4.25+dx*1.15:1.38+dx*.55):
      charge>=.22||Math.abs(p.x)<3.4&&dx>.25?4.7+dx*1.35:5.45-dx*.85-1.2*this.rallyPressure):
      alt?(smash?8.5+dx*1.8:Math.abs(p.x)<5.5&&(dx<0||this.ball.y<1.35)?3.3+dx:9.6-dx*1.2):8.8+dx*2.1;
    return {x:clamp(x,1,this.length*.96),z:dz*this.width*.94};
  }
  private racket(i:number,alt:boolean,aimZ:number,charge=.38,aimX=0,timingHit=false,jumped=false,diveHit=false){
    const p=this.players[i],f=this.flight,serving=this.serveFlight&&this.owner===i;
    if(!serving&&f?.serve&&this.sport==='tennis')return;
    const acf=trainingFactors(p.athlete.rating);
    const reachLimit=(i===0?(p.lift>0?2.30:2.10):(p.lift>0?1.56:1.44))*acf.window;
    const maxY=p.lift>0?3.55:3.15;
    if(!serving&&(!f||p.team===this.players[f.hitter].team||dist(p,this.ball)>(diveHit?2.35:reachLimit)||this.ball.y>maxY))return;
    if(!serving&&(this.missedSwing.has(i)||p.cool>0||this.ball.x*side(p.team)>0.42))return;
    const contact={...this.ball};
    const reach=serving?0:dist(p,this.ball);
    // One swing commits the racket. A stretched or tired animal may swing late.
    const servePressure=f?.powerServe?clamp(.23-.004*(p.athlete.rating-55)-.018*(p.athlete.traits[3]-3),.05,.26):0;
    // A long exchange makes a stretched return harder. A well-placed attack adds pressure.
    const fatigue=this.rallyPressure;
    const attack=f?.perfect||f?.spin==='power'||f?.shotKind==='smash';
    const basePressure=this.sport==='badminton' ? .13 : .09;
    const pressure=fatigue*(basePressure+.11*Math.min(1,reach/1.4)+(attack?.15:0));
    if(i&&!serving&&this.random()<pressure+servePressure+.015+(1-p.energy)*.10+reach*.045+(90-p.athlete.rating)*.001){
      this.missedSwing.add(i);p.cool=.85;p.lift=.18;p.liftPeak=.32;return;
    }
    if(fatigue)p.energy=Math.max(.15,p.energy-fatigue*(.09+.025*reach));
    const sign=side(p.team),bad=this.sport==='badminton',netH=bad?1.53:.92;
    const timing=i===0&&!serving&&!diveHit?this.netTimingState():null;
    const perfect=!!(timingHit&&timing?.inSweetSpot);
    const good=!!(!perfect&&timing&&(timingHit?timing.nearGold:
      this.prepared?.nearGold&&this.time-this.prepared.time<=.12));
    const strong=serving&&i===0&&!alt&&this.strongServe(charge);
    const attackingClear=bad&&alt&&p.lift>0&&fatigue>0&&f?.shotKind==='clear';
    const chance=p.team===1&&!serving&&!attackingClear&&(p.energy<.45||reach>1.16||p.dive>0);
    const finishChance=i===0&&alt&&f?.chance;
    const missScale=diveHit?1.3:(i===0?(perfect?.16:.34):1.15)*(1.22-p.athlete.traits[4]*.10)/acf.window;
    const miss=(this.random()-.5)*missScale;
    const airborne=p.lift>.05||jumped;
    let shotKind:ShotKind='clear',targetX=this.length*.72,height=bad?3.1:1.65,duration=1.4,drag=bad?.38:0;
    const speedMod=(1+.18*clamp(charge,0,1)+(perfect?.10:good?.05:0)+fatigue*((perfect||alt)?.14:.06))*(acf.power**.3);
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
    }else if(finishChance){
      shotKind='smash';contact.y=Math.max(contact.y,2.18);height=.16;drag=bad?.28:0;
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
        targetX=clamp(5.45-aimX*.85-1.2*fatigue,3.4,this.length*.93);drag=.42;
        height=3.15+.45*clamp(charge,0,1);
      }
    }else{
      if(alt){
        if(Math.abs(p.x)<5.5&&(aimX<0||!airborne&&contact.y<1.35)){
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
    const power=i===0&&!serving&&!diveHit&&this.focus>=1&&(shotKind==='smash'||charge>=.75);
    if(!i&&!diveHit){
      const aim=this.netAimPreview({dx:aimX,dz:aimZ,held:false},charge,alt);
      // Aim is the nominal target. Clean contact removes the control-dependent error.
      const spread=perfect||strong?0:good?miss*.42:miss;
      to.x=clamp(aim.x+spread*.65,1,this.length*.98);
      to.z=clamp(aim.z+spread,-this.width*.99,this.width*.99);
      if(power){contact.y=Math.max(2.3,contact.y);height=.12;drag=bad?.24:0;}
    }
    if(chance){
      shotKind='clear';to.x=sign*this.length*.49;to.z*=.42;height=bad?3.35:2.6;
    }
    if(!serving)height=Math.max(height,netClearanceHeight(contact.x,to.x,contact.y,0,netH,.10,drag));
    const d=dist(contact,to);
    if(strong){
      drag=bad?.17:0;
      height=this.serveHeight(to.x,drag);
      duration=bad?.69:.78;
      this.hitstop=.055;fairy('perfect',.62,1.15);this.announce('强力发球！','fire');
    }else if(serving)duration=Math.max(1.62,d/(bad?5.3:7.2));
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
    if(chance)duration=bad?1.72-.32*fatigue:1.72;
    if(power)duration=bad?.32:.44;
    if(!i&&!serving&&!diveHit){
      if(perfect){this.perfectHits++;fairy('perfect',.62);this.announce('PERFECT!');this.hitstop=.045;}
      if(good){this.goodHits++;this.announce('GOOD!','aqua');fairy('perfect',.38,.95);}
      this.focus=power?0:Math.min(1,this.focus+(perfect?.28:good?.18:.10));
      if(shotKind==='smash'&&bad){this.hitstop=.06;duration*=.89;}
      if(power){this.announce(bad?'烈风重杀！':'星辉绝杀！','fire');this.hitstop=.065;}
    }
    this.launch(i,to,'rally',duration,height,0,serving,drag,shotKind,perfect);
    this.flight!.chance=chance;this.flight!.good=good;this.flight!.powerServe=strong;
    if(power)this.flight!.spin='power';
    else if(!bad&&shotKind==='drive'&&charge>=.22)this.flight!.spin='topspin';
    else if(!bad&&shotKind==='drop'){this.flight!.spin='slice';this.flight!.curveZ=-Math.sign(aimZ||1)*.66;}
    if(!serving){
      this.flight!.from={x:contact.x,z:contact.z};this.flight!.startY=contact.y;
      this.ball={...this.flight!.from,y:this.flight!.startY};
    }
    this.shotKmh=launchKmh(this.flight!);
    if(!i&&!serving&&!diveHit&&!power&&!perfect&&(shotKind==='smash'||shotKind==='drive'&&charge>=.22)){
      this.announce(shotKind==='smash'?'跳起扣杀！':bad?'快速平抽！':'上旋抽球！','aqua');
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
      if(Math.abs(z)<3.55&&y<2.37){
        const curved=this.flight?.spin==='curve';
        if(x>0&&curved)this.curvedGoals++;
        this.slow(.50,.30);this.announce(curved?'🔥 香蕉重炮 GOAL!':'⚽ GOAL!',x>0?'fire':'warn');
        this.point(x>0?0:1);return true;
      }
      const defending=x>0?1:0;
      if(team===defending){label='球门球';nx=Math.sign(x)*(this.length-5);nz=0;}
      else{label='角球';nz=Math.sign(z||1)*this.width;}
    }
    const i=this.players.findIndex(p=>p.team===team&&p.slot===(label==='球门球'?4:0));
    this.restart(i,nx*.997,nz*.997,label+' · '+(team===0?'我方':'对方')+'开球');return true;
  }
  passTargetIndex(i=this.owner,aim=this.lastAim){
    const p=this.players[i];if(!p||this.net||this.sport==='swim')return -1;
    let best=-1,score=-Infinity;
    this.players.forEach((q,j)=>{
      if(q.team!==p.team||j===i)return;
      const d=Math.max(.1,dist(p,q));
      const keeper=this.sport==='football'&&q.slot===4;
      const rating=((q.x-p.x)*aim.x+(q.z-p.z)*aim.z)/d-.007*d-(keeper?1.05:0);
      if(rating>score){best=j;score=rating;}
    });
    return best;
  }
  footballSweetZone(){return {min:.64,max:.86};}
  basketPressure(i=0){return clamp(1-this.defenderDistance(this.players[i])/2.8,0,1);}
  basketSweetZone(i=0){
    const half=.12-.045*this.basketPressure(i)+(i===0&&this.hotStreak>=2?.03:0)+(i===0&&this.catchShoot>0?.025:0)+.004*(this.players[i].athlete.traits[4]-3);
    return {min:.70-half,max:.70+half};
  }
  get canDunk(){return this.sport==='basketball'&&this.owner===0&&this.cleared&&this.players[0].boost>0&&dist(this.players[0],hoop)<=3.6;}
  get reboundTarget(){
    const f=this.flight;
    return f?.kind==='rebound'?{...f.to,remaining:f.duration-f.age,progress:f.age/f.duration}:null;
  }
  // Pass out of pressure once per possession, only through a clear lane.
  private basketOutlet(p:Competitor){
    if(this.outletUsed||this.possessionTime<.32||this.defenderDistance(p)>1.95)return -1;
    let best=-1,score=0;
    for(const [j,q] of this.players.entries()){
      if(q.team!==p.team||q===p||q.stumble||dist(q,p)<2||!this.cleared&&basketValue(q)!==3)continue;
      const dx=q.x-p.x,dz=q.z-p.z,space=this.defenderDistance(q);
      if(space<1.65||this.players.some(d=>{
        if(d.team===p.team)return false;
        const u=clamp(((d.x-p.x)*dx+(d.z-p.z)*dz)/(dx*dx+dz*dz),.18,1);
        return Math.hypot(d.x-p.x-u*dx,d.z-p.z-u*dz)<1;
      }))continue;
      const value=Math.min(space,4)-.12*dist(q,hoop);
      if(value>score){best=j;score=value;}
    }
    return best;
  }
  private outletPass(i:number,receiver:number,quickRelease=false){
    const q=this.players[receiver];
    this.outletUsed=true;
    this.launch(i,{x:q.x,z:q.z},'pass',Math.max(.39,dist(this.players[i],q)/(quickRelease?16:11)),1.05);
    this.flight!.receiver=receiver;this.flight!.quickRelease=quickRelease;
  }
  private ballAction(i:number,charge:number,aimZ:number,aimX:number){
    const p=this.players[i],goal=this.sport==='football',sign=goal?side(p.team):1;
    if(i===0&&this.canDunk){this.shootBasket(i,charge,true);return;}
    if(charge<(!goal&&i===0&&this.catchShoot>0?.10:.18)){
      const receiver=this.passTargetIndex(i,{x:aimX,z:aimZ}),q=this.players[receiver];
      if(!q)return;
      const lead=goal&&q.moving?1.4:0;
      const to={x:clamp(q.x+lead*q.runX,goal?-51:0,this.length-.25),z:clamp(q.z+lead*q.runZ,-this.width+.25,this.width-.25)};
      this.launch(i,to,'pass',Math.max(.39,dist(p,to)/(goal?20:10)),goal?.15:1.05);
      this.flight!.receiver=receiver;
      if(!i)this.lastFeed={receiver,at:this.time};
      return;
    }
    if(!goal&&!this.cleared){this.message='先将球带出弧线';return;}
    if(!goal){this.shootBasket(i,charge);return;}
    const factor=trainingFactors(p.athlete.rating);
    const power=factor.power*(1+.045*(p.athlete.traits[2]-3)),range=9+39*Math.min(1,charge)*power;
    const zone=this.footballSweetZone(),sweet=i===0&&charge>=zone.min&&charge<=zone.max;
    const target={x:sign*(this.length+1),z:aimZ*(sweet?3.12:4)};
    const distance=dist(p,target),ratio=Math.min(1,range/Math.max(.01,distance));
    const off=(.9-Math.min(.9,charge))*3;
    const error=(this.random()-.5)*1.6/(factor.window*(.75+.085*p.athlete.traits[4]));
    const to={x:p.x+(target.x-p.x)*ratio,z:p.z+(target.z-p.z)*ratio+(sweet?error*.25:error+off)};
    const driven=sweet||charge>=.72;
    this.launch(i,to,'shot',Math.max(driven?.58:.75,dist(p,to)/(sweet?28:driven?23:18)),driven?.55:.9,.22);
    if(sweet){
      this.flight!.curveZ=-Math.sign(aimZ||(p.z>=0?1:-1))*2.6;
      this.flight!.spin='curve';this.announce('🔥 香蕉重炮！','fire');this.hitstop=.05;
    }else if(i===0&&driven)this.message='大力低平重炮！';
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
    return (basketValue(p)===3?'三分线外':'两分区')+' · '+(this.defenderDistance(p)<2?'有人防守，可传球找空位':'空位')+' · 绿区松手投篮';
  }
  private shootBasket(i:number,charge:number,dunk=false){
    const p=this.players[i],distance=dist(p,hoop);
    const pressure=this.basketPressure(i),zone=this.basketSweetZone(i);
    const sweetSpot=!dunk&&i===0&&charge>=zone.min&&charge<=zone.max;
    const chance=clamp(.81-.057*distance+.004*(p.athlete.rating-50)+.032*(p.athlete.traits[4]-3)
      -.24*pressure-.13*(1-p.energy)-.14*clamp((.5-charge)/.32,0,1)+(sweetSpot ? .14 : 0),.08, sweetSpot ? .96 : .86);
    const good=this.random()<(dunk?.94:chance);
    const angle=this.random()*Math.PI*2,offset=good?.035:.23;
    const to={x:hoop.x+Math.cos(angle)*offset,z:hoop.z+Math.sin(angle)*offset};
    this.launch(i,to,'shot',dunk?.52:1.25+Math.min(distance,12)*.065,dunk?.48:1.25+Math.min(distance,12)*.19,3.05);
    this.flight!.perfect=sweetSpot;this.flight!.dunk=dunk;
    if(dunk)this.announce("弹性暴扣！","fire");else if(sweetSpot)this.announce("GREEN!","green");
    p.lift=dunk?.65:.55;p.liftPeak=dunk?1.45:.85;this.attempts[p.team]++;
    this.message=(sweetSpot?'✨ 绿区精准':'')+(p.team?'对方':'我方')+(basketValue(p)===3?'三分出手':'两分出手');
  }
  private startDelay=0;
  private lastStroke=-1;
  dolphinKicks=0;kickPulse=0;
  get draftLeader(){
    const p=this.players[0];
    if(!this.swimStarted||p.underwater||p.finish||this.atWall)return -1;
    return this.players.findIndex(q=>!q.finish&&q.turns===p.turns&&Math.abs(q.z-p.z)===2.5&&
      q.distance-p.distance>=.6&&q.distance-p.distance<=2.4);
  }
  swimStandings(){
    return this.players.map((_,i)=>i).sort((a,b)=>{
      const p=this.players[a],q=this.players[b];
      return q.distance-p.distance||p.finish-q.finish||a-b;
    });
  }
  get swimSpec(){return SWIM_STYLES[this.swimStyle];}
  get pbGhostDistance(){return clamp((this.time-this.goClock)*this.swimDistance*1000/this.pbMs,0,this.swimDistance);}
  get canBreathe(){
    const p=this.players[0],d=this.lengthMeters;
    return !p.underwater&&p.energy<.55&&!this.breath&&d>6&&d<(this.lastLength?21:22);
  }
  get lengthMeters(){const p=this.players[0];return p.distance-25*p.turns;}
  private get beatRate(){return 1+this.strokeCombo*.018;}
  // Keep the time spent crossing green constant as the combo speeds up.
  get beatHalf(){return this.swimSpec.sweetHalf*this.beatRate;}
  get canBreakout(){
    return this.players[0].underwater&&this.lengthMeters>=breakout.from&&this.lengthMeters<=breakout.to;
  }
  get canFlip(){
    return !this.lastLength&&this.lengthMeters>=flipTurn.from&&this.lengthMeters<=flipTurn.to;
  }
  get swimMeter(){
    const d=this.lengthMeters;
    if(this.players[0].underwater)return {value:d/breakout.end,min:breakout.from/breakout.end,max:breakout.to/breakout.end};
    if(this.swimPhase==='turnWindow'){
      const {start,from,to,end}=flipTurn,span=end-start;
      return {value:(d-start)/span,min:(from-start)/span,max:(to-start)/span};
    }
    return {value:(this.rhythmPos+1)/2,min:(1-this.beatHalf)/2,max:(1+this.beatHalf)/2};
  }
  private turn(p:Competitor,boost:number){
    p.turns++;p.distance=p.turns*25;p.x=this.poolX(p.distance);
    p.split=this.time;p.boost=boost;p.cool=0;
  }
  private diveIn(){
    const p=this.players[0];
    this.swimStarted=true;p.wet=p.underwater=true;this.swimPhase='underwater';
    this.reactionMs=this.falseStart?-1:Math.round((this.time-this.goClock)*1000);
    const perfect=this.reactionMs>=0&&this.reactionMs<=240;
    p.boost=perfect?1.25:.95;
    if(perfect)this.announce('⚡ 完美起跳 '+(this.reactionMs/1000).toFixed(2)+' s');
    playCue('splash');
  }
  private swimAction(alt:boolean){
    const p=this.players[0],spec=this.swimSpec;
    if(this.waiting>0){
      if(alt&&!this.falseStart){
        this.falseStart=true;this.falseStartPenalty=.28;this.announce('抢跳失衡！','warn');
      }
      return;
    }
    if(!this.swimStarted){if(alt&&!this.falseStart)this.diveIn();return;}
    if(alt){
      if(this.canBreakout){
        p.underwater=false;p.boost=.90;this.stroke=.85;this.swimPhase='surface';
        this.splash.push(0);this.announce('破水冲刺！','aqua');playCue('splash');
      }else if(this.canFlip||this.atWall){
        const flip=this.canFlip;
        if(flip){this.flipTime=.52;this.perfectTurns++;this.announce('完美滚翻转身！');}
        this.dolphinKicks=this.kickPulse=0;
        this.beat=0;this.rhythmPos=-1;this.beatTaken=false;
        this.turn(p,flip?1.25:.95);this.splits.push(p.split);
        p.underwater=true;this.swimPhase='underwater';this.splash.push(0);playCue('wall');
      }else if(this.canBreathe){
        this.breath=.25;p.energy+=.26;this.announce('深呼吸换气','aqua');
      }
      return;
    }
    if(this.atWall)return;
    if(p.underwater){
      if(this.dolphinKicks<2){
        this.dolphinKicks++;this.kickPulse=.24;p.boost+=.28;
        this.announce('海豚腿 '+this.dolphinKicks+'/2','aqua');fairy('perfect',.32,.85+this.dolphinKicks*.07);
      }
      return;
    }
    const perfect=Math.abs(this.rhythmPos)<=this.beatHalf;
    if(this.beatTaken&&perfect)return;
    this.beatTaken=perfect;
    // Tapping repeatedly during recovery adds little glide. Always reward a timed stroke.
    const rushed=this.time-this.lastStroke<spec.cycleSec*.64;
    this.lastStroke=this.time;
    this.stroke=Math.min(1,this.stroke+(perfect?.75:rushed?.05:.48));
    p.energy=Math.max(p.distance>=this.sprintStart?.35:.18,p.energy-(perfect?.014:.028)*(this.draftLeader>=0?.78:1)*spec.fatigueScale*trainingFactors(p.athlete.rating).fatigue);
    if(perfect){
      this.perfectHits++;this.strokeCombo=Math.min(8,this.strokeCombo+1);
      this.maxStrokeCombo=Math.max(this.strokeCombo,this.maxStrokeCombo);
      p.boost=Math.max(p.boost,spec.perfectBoost);
      this.announce('节拍 ×'+this.strokeCombo+'!','green');fairy('perfect',.48,.94+this.strokeCombo*.055);
    }else this.strokeCombo=0;
  }
  action(charge:number,alt:boolean,input:SportInput){
    if(this.rank)return;
    if(this.sport==='swim'){this.swimAction(alt);return;}
    if(this.breakInPlay)return;
    const p=this.players[0];
    if(!alt&&this.canCall){this.callForPass(input);return;}
    if(!alt&&this.ownFlight)return;
    if(this.net){
      if(p.dive>0)return;
      if(this.owner===0)this.racket(0,alt,input.dz,charge,input.dx,false,false,false);
      else if(this.flight&&this.players[this.flight.hitter].team===1){
        const f=this.flight;
        if(alt&&this.canDive){
          const enhanced=this.focus>=.35;
          if(enhanced){this.focus-=.35;this.slow(.35);this.announce('极限救球！','aqua');}
          const dx=f.to.x-p.x,dz=f.to.z-p.z,len=Math.hypot(dx,dz);
          const step=Math.min(len*.72,enhanced?3.55:2.65);
          p.x=clamp(p.x+dx/len*step,-this.length-1,-.28);p.z=clamp(p.z+dz/len*step,-this.width-.8,this.width+.8);
          p.dive=.52;p.lift=0;p.energy=Math.max(.15,p.energy-.09);
          // Committing to a landing doesn't let the racket hit a ball still metres away.
          this.prepared=null;
          this.racket(0,false,input.dz,0,input.dx,false,false,true);
          return;
        }
        const wantJump=alt&&(this.sport==='badminton'||!!f.chance)&&p.lift<=0&&p.dive<=0&&p.cool<=0&&
          (f.chance||Math.abs(p.x)>=2.15||this.ball.y>1.35);
        if(wantJump){p.lift=.52;p.liftPeak=this.sport==='tennis'?.95:1.08;p.energy=Math.max(.15,p.energy-.04);}
        const jumped=wantJump||p.lift>.06;
        this.prepared={nearGold:this.netTimingState().nearGold,alt,aimX:input.dx,aimZ:input.dz,charge,time:this.time,jumped};
        this.racket(0,alt,input.dz,charge,input.dx,true,jumped,false);
        if(this.prepared)this.message=wantJump?'起跳蓄势扣杀！':alt?'已备拍 · 网前轻吊 / 后场扣杀':'已备拍 · 移到落点附近就会回击';
      }
    }
    else if(alt&&p.cool<=0){
      const jump=this.sport==='basketball'&&this.owner!==0&&!this.canCall&&!this.ownFlight;
      p.boost=jump?.45:.75;p.cool=jump?1.05:1.25;p.lift=jump?.55:0;p.liftPeak=.85;p.blocking=p.lift;
      if(this.owner===0){
        this.shield=.65;
        const dir=Math.sign(input.dz||-p.z||1);
        if(this.sport==='basketball'){
          const q=this.players.find(q=>q.team===1&&q.x>=p.x&&dist(p,q)<=1.9);
          if(q&&this.random()<.68+.08*(p.athlete.traits[4]-q.athlete.traits[3])){
            q.stumble=q.cool=.75;q.dive=.35;this.announce('晃开防守！','aqua');
          }
        }
        p.z=clamp(p.z+dir*.82,-this.width+.25,this.width-.25);
      }
    }else if(!alt&&this.owner===0){
      const aim=input.dx||input.dz?{x:input.dx,z:input.dz}:this.lastAim;
      this.ballAction(0,charge,aim.z,aim.x);
    }
    else if(!alt&&this.owner!==0&&p.cool<=0){
      const aimX=input.dx||this.lastAim.x,aimZ=input.dz||this.lastAim.z,len=Math.max(.01,Math.hypot(aimX,aimZ));
      const lunge=this.sport==='football'?1.2:.75;
      p.x=clamp(p.x+aimX/len*lunge,this.sport==='basketball'?-.6:-this.length-1,this.length+1);
      p.z=clamp(p.z+aimZ/len*lunge,-this.width-.8,this.width+.8);
      p.boost=.28;p.cool=this.sport==='football'?.78:.92;
      if(this.sport==='football')p.dive=.32;
      const holder=this.owner>=0?this.players[this.owner]:null,reach=this.sport==='football'?1.45:1.22;
      const near=holder&&holder.team!==0&&dist(p,holder)<=reach;
      if(this.sport==='basketball'&&(!this.windup||this.faking)){
        // Missing the low bounce leaves time for a cut or an outlet. No automatic steal on the lunge.
        p.boost=0;
        const repeat=this.time-this.lastSteal<5;
        const chance=(this.lowDribble?.66:.16)*(repeat?.45:1);
        if(!near||this.random()>=chance){
          p.cool=1.25;
          if(near){
            holder.boost=.6;this.decision=Math.min(this.decision,.38);
            this.announce('对手护球！','warn');
          }
          return;
        }
      }
      if(near){
        this.take(0);this.steals++;this.lastSteal=this.time;this.message=this.sport==='football'?'抢断成功！':'抄截成功！';this.announce(this.message,'green');
      }else this.message=this.sport==='football'?'上抢未果':'伸手掏球未中';
    }
  }
  private swim(dt:number,input:SportInput){
    const p0=this.players[0],spec=this.swimSpec;
    if(this.falseStartPenalty>0){
      this.falseStartPenalty=Math.max(0,this.falseStartPenalty-dt);
      if(!this.falseStartPenalty)this.diveIn();
    }
    this.flipTime=Math.max(0,this.flipTime-dt);
    this.kickPulse=Math.max(0,this.kickPulse-dt);
    this.breath=Math.max(0,this.breath-dt);
    const drafting=this.draftLeader>=0;
    if(this.swimStarted&&!p0.underwater&&!this.atWall){
      const inBeat=Math.abs(this.rhythmPos)<=this.beatHalf;
      this.beat=(this.beat+dt*this.beatRate/spec.cycleSec)%2;
      this.rhythmPos=1-2*Math.abs(1-this.beat);
      if(Math.abs(this.rhythmPos)>this.beatHalf){
        if(inBeat&&!this.beatTaken&&this.swimPhase!=='turnWindow')this.strokeCombo=0;
        this.beatTaken=false;
      }
    }
    for(const [i,p] of this.players.entries()){
      if(p.finish||(!i&&!this.swimStarted))continue;
      if(!p.wet){p.wet=true;p.boost=.65;}
      if(p.distance===(p.turns+1)*25){
        if(!i){this.message='已触壁 · 按空格蹬壁折返';continue;}
        // Experienced distance swimmers take a breath and push off sooner at each wall.
        const trained=this.swimDistance===100&&p.athlete.traits[5]>=5;
        p.cool+=dt;if(p.cool<.45-.035*p.athlete.traits[3]-(trained?.15:0))continue;
        if(trained)p.energy=Math.min(1,p.energy+.13);
        this.turn(p,trained?.95:.65);this.splash.push(i);
      }
      const f=trainingFactors(p.athlete.rating);
      // A held stroke cruises. Rhythm raises pace only while a stroke is still gliding.
      const cruise=input.held?1.118:.38+.85*this.stroke;
      const combo=1+.013*this.strokeCombo*this.stroke*(p.distance>=this.sprintStart?1.35:1);
      const pace=i?.89+.035*p.athlete.traits[5]:p.underwater?1.18:
        spec.baseSpeed*Math.max(this.breath?1.15:0,cruise)*combo;
      const speed=2.5*f.speed*pace*(.78+.22*p.energy)+p.boost*f.power*(i||p.underwater?1:.60);
      const cost=(i?.023:.032*spec.fatigueScale)*f.fatigue*(1-.07*(p.athlete.traits[1]-3));
      const drain=Math.max(0,cost-(!i&&!input.held?.015:0))*(!i&&drafting?.78:1);
      p.energy=clamp(p.energy-dt*drain,!i&&p.distance>=this.sprintStart?.35:.18,1);
      const wall=(p.turns+1)*25,next=Math.min(wall,p.distance+dt*speed);
      if(p.distance<1.1&&next>=1.1)this.splash.push(i);
      if(!i&&next===wall)fairy('turn');
      if(next===this.swimDistance)p.finish=this.time-dt+(this.swimDistance-p.distance)/speed;
      p.x=this.poolX(next);p.distance=next;
    }
    this.stroke=Math.max(0,this.stroke-dt*spec.glideDrag);
    if(this.swimStarted){
      const d=p0.distance;
      if(p0.underwater&&this.lengthMeters>=breakout.end){p0.underwater=false;this.splash.push(0);}
      if(d>=this.sprintStart)p0.energy=Math.max(.35,p0.energy);
      if(d>=this.sprintStart&&this.swimPhase!=='finalSprint')this.announce('最后 10 米！','fire');
      this.swimPhase=p0.finish?'finished':p0.underwater?'underwater':d>=this.sprintStart?'finalSprint':
        !this.lastLength&&this.lengthMeters>=flipTurn.start?'turnWindow':'surface';
    }
    if(p0.finish){this.rank=1+this.players.slice(1).filter(q=>q.finish>0&&q.finish<p0.finish).length;}
  }
  private advanceFlight(dt:number,held=false){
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
      // Reserve a final input frame on a reachable landing, without reversing a scored point.
      if(held&&p.team===1&&(this.sport==='badminton'||f.kind==='bounce')&&
         f.age-f.duration<.04&&dist(this.players[0],f.to)<=2.1*trainingFactors(this.players[0].athlete.rating).window)return;
      if(this.sport==='tennis'&&f.kind!=='bounce'){
        const sk=f.shotKind;
        const bDur=sk==='smash'?.70:sk==='drop'?.62:sk==='lob'?1.35:sk==='drive'?.92:1.22;
        const bHt=f.spin==='topspin'?1.26:f.spin==='slice'?.34:sk==='smash'?.82:sk==='drop'?.52:sk==='lob'?1.42:sk==='drive'?.88:1.12;
        const bLen=f.spin==='topspin'?3.25:f.spin==='slice'?.68:sk==='drop'?.95:sk==='lob'?1.45:2.25;
        this.flight={...f,kind:'bounce',serve:false,age:0,startY:0,endY:0,duration:bDur,height:bHt,drag:0,from:{...this.ball},to:{x:clamp(this.ball.x+side(p.team)*bLen,-this.length-.8,this.length+.8),z:this.ball.z}};
      }else{
        if(p.team===0)this.winners++;
        if(f.shotKind==='serve'&&f.hitter===0){this.aces++;this.announce('ACE!','gold');fairy('perfect',.7,1.28);}
        this.point(p.team);
      }
      return;
    }
    if(this.sport==='basketball'){
      if(f.kind==='shot'&&f.dunk){
        const q=this.players[f.hitter];q.x=f.from.x+(hoop.x-.3-f.from.x)*u;q.z=f.from.z*(1-u);
      }
      if(f.kind==='rebound'&&this.players[0].blocking>0&&this.ball.y<2.85&&dist(this.players[0],this.ball)<1.65){
        this.take(0);this.announce('摘下篮板！','aqua');return;
      }
      if(f.kind==='netDrop'){
        if(u===1){
          const team=this.players[f.hitter].team,value=f.points!;
          if(f.hitter===0){
            this.hotStreak++;
            if(f.perfect){this.greenMakes++;this.announce('GREEN! 空心 +'+value,'green');}
            if(f.dunk){this.dunks++;this.announce('暴扣 +2！','fire');}
          }
          this.made[team]++;this.point(team,value);
          this.message=(team?'对方':'我方')+'投中'+value+'分';
        }
        return;
      }
      if(f.kind==='shot'&&u===1){
        if(this.players[f.hitter].team===1)this.blockRun=0;
        const good=dist(this.ball,hoop)<.10;
        if(good){
          playCue('net');
          if(f.dunk){this.hitstop=.06;this.slow(.35);}
          // Carry the shot value from release through the net animation.
          this.flight={...f,from:{...this.ball},to:{...this.ball},age:0,duration:.34,startY:3.05,endY:2.1,height:0,kind:'netDrop',points:basketValue(f.from)};
        }else{
          playCue('rim');if(f.hitter===0)this.hotStreak=0;
          const dx=(this.ball.x-hoop.x)/.23,dz=(this.ball.z-hoop.z)/.23;
          this.flight={...f,kind:'rebound',from:{...this.ball},to:{x:hoop.x-Math.abs(dx)*2.1-.45,z:dz*2.25},age:0,duration:1.15,startY:3.05,endY:.2,height:.85};
          this.message='弹筐而出 · 靠近落点抢篮板';
        }
        return;
      }
    }
    if(this.boundary())return;
    const p=this.players[f.hitter],goal=this.sport==='football';
    if(goal&&f.kind==='shot'&&u>.72){
      const keeper=this.players.find(q=>q.slot===4&&q.team!==p.team);
      if(keeper&&dist(keeper,this.ball)<2.8&&this.ball.y<2.28){
        if(!f.keeperTried){
          f.keeperTried=true;keeper.dive=.48;
          keeper.z+=clamp(this.ball.z-keeper.z,-1.25,1.25);
        }
        if(dist(keeper,this.ball)<1.65){
          if(f.spin==='curve'&&this.random()<.45){
            this.flight={from:{x:this.ball.x,z:this.ball.z},to:{x:this.ball.x-side(p.team)*4.2,z:this.ball.z+(this.ball.z>=0?2:-2)},
              kind:'rebound',height:.61,startY:this.ball.y,endY:.12,age:0,duration:.78,hitter:this.players.indexOf(keeper),serve:false};
            this.lastHit=this.flight.hitter;this.announce('扑救脱手！','warn');
          }else this.take(this.players.indexOf(keeper));
          return;
        }
      }
    }
    if((goal||f.kind!=='shot'||this.ball.y<1.65)&&u>.14){
      if(f.called&&u>=.65&&dist(this.players[0],this.ball)<1.42&&this.ball.y<1.35){
        this.take(0);return;
      }
      const catcher=this.players.findIndex((q,i)=>(!f.called||i===0||q.team===1)&&(i!==f.hitter||f.kind==='rebound'&&!goal)&&!(goal&&q.slot===4&&f.kind==='shot')&&dist(q,this.ball)<(goal&&q.slot===4?1.55:1.0)&&this.ball.y<(q.lift>0?2.8:goal&&q.slot===4?2.2:1.28));
      if(catcher>=0){this.take(catcher);return;}
    }else if(!goal&&this.ball.y<2.7&&u<.45){
      const block=this.players.findIndex(q=>q.team!==p.team&&q.blocking>0&&dist(q,this.ball)<1.3);
      if(block>=0){
        if(f.hitter===0)this.hotStreak=0;
        this.take(block);if(block===0){this.blocks++;this.blockRun++;this.announce('大帽扇飞！','fire');this.hitstop=.055;this.slow(.45);}
        return;
      }
    }
    if(u<1)return;
    this.flight=null;this.ball.y=goal?.12:.2;
  }
  update(dt:number,input:SportInput){
    if(this.rank)return;
    if(this.waiting>0){
      this.waiting=Math.max(0,this.waiting-dt);
      if(this.kickoffTeam!==null){
        if(this.waiting>1.07)this.ball.x+=Math.sign(this.ball.x)*dt*3;
        else{this.kickoff(this.kickoffTeam);this.kickoffTeam=null;}
      }
      if(this.sport==='swim'){
        this.swimPhase=this.startDelay-this.waiting<.65?'ready':this.waiting>0?'set':'go';
        if(!this.waiting){this.goClock=this.time;fairy('whistle',.75);this.announce(this.falseStart?'抢跳失衡！':'滴！起跳！',this.falseStart?'warn':'green');}
      }
      return;
    }
    this.time+=dt;this.catchShoot=Math.max(0,this.catchShoot-dt);this.shield=Math.max(0,this.shield-dt);
    this.players.forEach(p=>{p.moving=false;p.stumble=Math.max(0,p.stumble-dt);p.cool=Math.max(0,p.cool-(this.sport==='swim'?0:dt));p.boost=Math.max(0,p.boost-dt);p.lift=Math.max(0,p.lift-dt);p.dive=Math.max(0,p.dive-dt);p.blocking=Math.max(0,p.blocking-dt);});
    if(this.sport==='swim'){this.swim(dt,input);return;}
    const me=this.players[0],goal=this.sport==='football';
    if(this.net&&this.owner===0){this.trackOwner();return;}
    if((input.dx||input.dz)&&me.dive<=0&&!this.flight?.dunk){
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
          // A tiring high clear falls short. Step into it and attack the open side.
          const counter=this.sport==='badminton'&&this.rallyPressure>0&&this.flight!.shotKind==='clear'&&
            this.ball.y>1.65&&reach<1.46&&this.random()<.65*this.rallyPressure;
          const aiAlt=counter||!stretched&&(Math.abs(p.x)<2.5?this.random()<.34:(this.ball.y>1.72&&p.energy>.55&&this.random()<.26+.003*(p.athlete.rating-50)));
          if(aiAlt&&Math.abs(p.x)>=2.5){p.lift=.46;p.liftPeak=.92;}
          const aimZ=counter?(this.players[this.flight!.hitter].z>=0?-.85:.85):stretched?(this.random()-.5)*1.1:(this.random()-.5)*1.9;
          this.racket(i,aiAlt,aimZ,counter?.72:stretched?.1:.45,stretched?-.5:(this.random()-.5)*1.2);
        }
        continue;
      }

      if(p.stumble>0||goal&&p.slot===4&&p.dive>0&&this.owner!==i)continue;
      let dest:Point={x:p.x,z:p.z};
      if(this.owner===i){
        if(this.windup?.shooter===i){
          const w=this.windup;
          // A pump fake draws an early jump. The real shot still gives the full warning.
          if(w.left>.35&&w.stepZ!==undefined)this.move(p,{x:p.x,z:w.stepZ},5.4,dt);
          w.left=Math.max(0,w.left-dt);
          if(!w.left&&w.fake){
            const away=p.z>=me.z?1:-1;
            const dir=Math.abs(p.z+away*1.2)<this.width-.25?away:-away;
            this.windup={shooter:i,charge:w.charge,left:.55,stepZ:p.z+dir*1.2};
          }else if(!w.left)this.shootBasket(i,w.charge);
          continue;
        }
        if(!goal&&p.team===1&&this.decision>0){
          const outlet=this.basketOutlet(p);
          if(outlet>=0){this.outletPass(i,outlet,this.blockRun>=2);continue;}
        }
        dest=goal?{x:sign*this.length,z:0}:!this.cleared?{x:2,z:p.z}:{x:10.3,z:0};
        if(this.decision<=0){
          const shoot=goal?dist(p,dest)<24:this.cleared&&dist(p,hoop)<(p.athlete.traits[4]>=4?8.4:7.1);
          if(shoot||this.random()<.30){
            const charge=shoot?.65+this.random()*.3:0;
            if(shoot&&!goal&&p.team===1){
              const fake=this.blockRun>0&&dist(me,p)<2.6;
              this.windup={shooter:i,left:.35,charge,fake};
              this.decision=1.45;fairy('perfect',.29,.8);continue;
            }
            this.ballAction(i,charge,(this.random()-.5)*1.6,goal?sign:1);
            this.decision=1.45;
          }else this.decision=1.1;
        }
      }else if(goal&&p.slot===4)dest={x:-sign*(this.length-1.2),z:clamp(this.ball.z*.68,-3,3)};
      else if(this.flight?.receiver===i&&this.flight.kind==='pass')dest=target;
      else if(nearest[p.team]===i&&(!holder||holder.team!==p.team))dest=this.flight?.kind==='rebound'?target:this.ball;
      else if(holder?.team===p.team){
        const weak=holder.z>=0?-1:1;
        if(goal){
          const lane=(p.slot+1)%3;
          dest={x:clamp(holder.x+sign*(lane===1?18:11),-47,47),z:weak*(lane===0?-8:lane===1?6:18)+Math.sin(this.time*.9+p.slot)*2};
        }else{
          const corner=p.slot===(holder.slot+1)%3;
          dest=corner?{x:11.9,z:weak*6.95}:{x:10.2,z:-weak*1.55};
        }
      }
      else {const mark=this.players.filter(q=>q.team!==p.team)[p.slot];dest={x:mark.x-sign*(goal?2:1),z:mark.z};}
      this.move(p,dest,(goal?6.1:this.owner===i?2.7:3.3)*(p.boost>0?1.32:1),dt);
      if(!goal&&p.cool===0&&p.team!==this.players[this.lastHit].team&&this.flight?.kind==='shot'&&this.flight.age>.055&&dist(p,this.ball)<1.45){
        p.cool=1.4;
        if(this.random()<.16+.055*p.athlete.traits[3]){p.blocking=p.lift=.35;p.liftPeak=.85;}
      }
    }
    for(const p of this.players){
      const cost=p.boost>0?.24:p.moving?(this.net&&p.team===1?.042:.016)+this.rallyPressure*.085:0;
      p.energy=clamp(p.energy+dt*(cost?-cost*trainingFactors(p.athlete.rating).fatigue*(1.3-.1*p.athlete.traits[1]):.085),.15,1);
    }
    if(this.net){
      // A new hold supersedes a buffered tap. The real release samples timing in action().
      if(me.dive>0&&this.flight&&this.players[this.flight.hitter].team===1)
        this.racket(0,false,input.dz,0,input.dx,false,false,true);
      if(input.held)this.prepared=null;
      if(this.prepared)this.racket(0,this.prepared.alt,this.prepared.aimZ,this.prepared.charge,this.prepared.aimX,false,this.prepared.jumped&&me.lift>.05,false);
      this.advanceFlight(dt,input.held);return;
    }
    if(this.owner>=0){
      const q=this.players[this.owner];this.trackOwner();
      if(!goal&&!this.cleared&&basketValue(q)===3)this.cleared=true;
      if(!this.boundary()&&!this.windup&&q.cool<=0&&!(this.owner===0&&this.shield>0)&&this.possessionTime>=(this.opening?3.5:1.3)){
        const thief=this.players.findIndex((p,i)=>(goal||i!==0)&&p.team!==q.team&&!p.stumble&&dist(p,q)<.92&&(p.boost>0||this.random()<dt*(.32+.08*p.athlete.traits[3])));
        if(thief>=0)this.take(thief);
      }
    }else if(this.flight)this.advanceFlight(dt);
    else {const i=this.players.findIndex(p=>dist(p,this.ball)<1.12);if(i>=0)this.take(i);}
    if(goal&&!this.quickFootball&&this.time>=180&&this.score[0]!==this.score[1])this.rank=this.score[0]>this.score[1]?1:2;
  }
}
