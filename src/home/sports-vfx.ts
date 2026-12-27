import * as T from 'three';
import type {SportsMatch,SportInput} from './sports-match';
import type {Court} from './sports-park';

const cyan=0x28fcff,gold=0xffd443,green=0x57ff8c,orange=0xff8428,red=0xff3944;
const fxMaterial=(color:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity:.92,
  depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1,side:T.DoubleSide});
type Point={x:number;z:number};
type View={input:SportInput;charge:number};
const water=-.152+.032;

export class SportsTacticsVfx {
  readonly root=new T.Group();
  private clock=0;private seq=0;private points=0;private myPoints=0;private won=false;
  private burstAge=2;private impactAge=2;
  private matrix=new T.Object3D();
  private mesh(name:string,geo:T.BufferGeometry,color:number){
    const m=new T.Mesh(geo,fxMaterial(color));m.name=name;this.root.add(m);return m;
  }
  private ring(name:string,color:number){
    const m=this.mesh(name,new T.RingGeometry(.86,1,56),color);m.rotation.x=-Math.PI/2;return m;
  }
  private pool(name:string,geo:T.BufferGeometry,count:number,color:number){
    const m=new T.InstancedMesh(geo,fxMaterial(color),count);
    m.name=name;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.root.add(m);return m;
  }
  private playerRing=this.ring('controlRing',0xfff7d1);
  private warning=this.ring('shotWarning',orange);
  private rollSplash=this.pool('turnSpray',new T.IcosahedronGeometry(1,1),32,0xe6ffff);
  private rollRing=this.ring('flipWave',0xadffff);
  private goalWave=this.mesh('goalWave',new T.TorusGeometry(1,.045,8,56),0xffdc77);
  private rimWave=this.mesh('rimWave',new T.TorusGeometry(1,.052,8,44),0x68ffac);
  private scoreAge=2;private greenMakes=0;
  private halo=this.mesh('footballGlow',new T.SphereGeometry(.285,16,12),0xffe49b);
  private passRing=this.ring('passRing',cyan);
  private passBeam=this.pool('passBeam',new T.BoxGeometry(1,.004,.095),24,cyan);
  private pressure=this.ring('pressureRing',green);
  private outer=this.ring('timingOuterRing',cyan);
  private inner=this.ring('timingInnerRing',0xffffff);
  private chance=this.ring('chanceRing',gold);
  private aim=this.ring('aimReticle',0x13eaff);
  private bullseye=this.ring('aimCentre',0xfffcde);
  private arc=this.pool('aimArc',new T.IcosahedronGeometry(.048,1),28,0xdcffff);
  private cross=this.pool('crosshair',new T.BoxGeometry(.32,.006,.095),4,0x13eaff);
  private rebound=this.ring('reboundRing',orange);
  private base=this.mesh('startBase',new T.CylinderGeometry(.29,.34,.14,16),0x4d6967);
  private stand=this.mesh('startStand',new T.CylinderGeometry(.059,.085,1.25,12),0xb99a6c);
  private frame=this.mesh('startBeacon',new T.BoxGeometry(1.46,.60,.24),0x1c4148);
  private lamps=[red,gold,green].map((color,i)=>this.mesh('startLamp'+i,new T.SphereGeometry(.182,20,12),color));
  private rims=this.pool('lampTrim',new T.TorusGeometry(.196,.022,6,28),3,0xffdfa9);
  private startLine=this.mesh('startLine',new T.BoxGeometry(.09,.018,2.2),cyan);
  private buoys=this.pool('turnBuoys',new T.SphereGeometry(.105,10,8),12,0xffcb71);
  private wake=this.pool('draftWake',new T.BoxGeometry(.26,.018,.055),18,0xcfffff);
  private wall=this.ring('turnWallRing',cyan);
  private ghost=this.pool('pbGhostLine',new T.BoxGeometry(.105,.038,.31),30,cyan);
  private leader=this.mesh('paceLight',new T.SphereGeometry(.125,12,8),gold);
  private sprint=this.pool('finishSprintLine',new T.BoxGeometry(.07,.014,2.24),6,red);
  private bubbles=this.pool('bubblePool',new T.IcosahedronGeometry(1,1),28,0xcfffff);
  private impact=this.ring('impactRing',gold);
  private confetti=this.pool('confettiPool',new T.PlaneGeometry(.09,.19),32,0xffffff);
  constructor(){
    this.root.name='sports-tactics';
    // The preview is a projected sight. Keep it legible through the net mesh.
    for(const sight of [this.aim,this.cross,this.bullseye]){
      sight.material.depthTest=false;sight.renderOrder=7;
    }
    for(const wave of [this.rimWave,this.goalWave]){
      wave.material.blending=T.AdditiveBlending;wave.material.toneMapped=false;
    }
    this.rimWave.rotation.x=Math.PI/2;this.goalWave.rotation.y=Math.PI/2;
    this.arc.material.opacity=.68;this.halo.material.opacity=.23;this.halo.material.side=T.BackSide;
    this.wake.material.opacity=.68;
    for(const part of [this.frame,this.stand,this.base,this.rims,...this.lamps]){
      part.material.transparent=false;part.material.depthWrite=true;part.material.polygonOffset=false;
    }
    for(let i=0;i<6;i++)for(let j=0;j<2;j++)this.put(this.buoys,2*i+j,7.5,water-.015,-6.25+2.5*i+(j?1:-1)*.95);
    this.passBeam.material.opacity=.76;this.ghost.material.opacity=.8;this.bubbles.material.opacity=.76;
    for(let i=0;i<32;i++)this.confetti.setColorAt(i,new T.Color([red,green,cyan,gold,orange][i%5]));
    for(let i=0;i<6;i++)this.put(this.sprint,i,-2.5,water,-6.25+2.5*i);
  }
  private put(pool:T.InstancedMesh,i:number,x:number,y:number,z:number,angle=0,scale=1,tilt=0){
    const obj=this.matrix;obj.position.set(x,y,z);obj.rotation.set(tilt,angle,0);
    obj.scale.setScalar(scale);obj.updateMatrix();pool.setMatrixAt(i,obj.matrix);
  }
  private place(m:T.Mesh,p:Point,r:number,y=.068){
    m.visible=true;m.position.set(p.x,y,p.z);m.scale.setScalar(r);
  }
  private field(m:SportsMatch,view:View){
    const p=m.players[0],pulse=Math.sin(this.clock*7);
    if(!m.net){
      const football=m.sport==='football';
      this.place(this.playerRing,p,football?.67:.44,.068);
      this.playerRing.material.color.setHex(p.boost>0?gold:0xfff7d1);
      if(m.windup){
        this.place(this.warning,m.players[m.windup.shooter],1.35-.6*m.shotLift,.078);
        this.warning.material.color.setHex(m.faking?0xffdd39:m.shotWarning>.56?0xff1746:0xff5923);
        this.warning.material.opacity=.92+.08*Math.sin(this.clock*35);
      }
      if(football){const ball=m.displayBall;this.place(this.halo,ball,1+.035*pulse,ball.y);}
    }
    if(!m.net&&m.owner===0&&!m.breakInPlay){
      const q=m.players[m.passTargetIndex()];
      if(q){
        this.place(this.passRing,q,.84+.075*pulse);
        const dx=q.x-p.x,dz=q.z-p.z,length=Math.hypot(dx,dz);
        const beam=this.passBeam;beam.visible=true;beam.count=Math.min(24,Math.max(0,Math.floor((length-1.6)/.86)));
        for(let i=0;i<beam.count;i++){
          const t=(i+.5)/beam.count;
          this.put(beam,i,p.x+t*dx,.063,p.z+t*dz,-Math.atan2(dz,dx),Math.min(1.2,length/beam.count*.56));
        }
        beam.instanceMatrix.needsUpdate=true;
      }
      if(m.sport==='basketball'){
        const pressure=m.basketPressure();
        this.place(this.pressure,p,.65,.074);
        this.pressure.material.color.setHex(pressure>.60?red:pressure>.18?gold:green);
      }
    }
    const board=m.reboundTarget;
    if(board)this.place(this.rebound,board,1.42-.93*board.progress);
    if(!m.net)return;
    const state=m.netTimingState();
    if(state.active){
      const {target,inSweetSpot,ringProgress,isChanceBall}=state;
      const color=inSweetSpot?gold:m.flight?.shotKind==='smash'?red:cyan;
      this.inner.material.color.setHex(inSweetSpot?gold:0xffffff);
      this.outer.material.color.setHex(color);
      this.place(this.inner,target,.45,.063);
      this.place(this.outer,target,.54+Math.max(0,.76-ringProgress)*1.64,.072);
      if(isChanceBall)this.place(this.chance,target,1.14+.09*pulse,.075);
    }
    if(view.input.held&&(state.active||m.owner===0)){
      const a=m.netAimPreview(view.input,view.charge);
      this.place(this.aim,a,m.sport==='tennis'?1.05:.74);
      this.place(this.bullseye,a,this.aim.scale.x*.48,.065);
      this.arc.visible=true;
      const bad=m.sport==='badminton',serve=m.owner===0&&m.strongServe(view.charge);
      const height=serve?m.serveHeight(a.x,bad?.17:0):m.owner===0?(bad?2.55:1.45):
        bad&&view.charge<.22?3.15:bad?1.48:.91;
      const start=state.inSweetSpot?m.ball:{x:p.x,y:1.05,z:p.z};
      for(let i=0;i<this.arc.count;i++){
        const u=(i+1)/(this.arc.count+1);
        const horizontal=u+(m.owner===0&&bad?serve?.17:.35:0)*u*(1-u);
        this.put(this.arc,i,start.x+(a.x-start.x)*horizontal,start.y*(1-u)+4*height*u*(1-u),
          start.z+(a.z-start.z)*horizontal,0,.62+.56*u);
      }
      this.arc.instanceMatrix.needsUpdate=true;
      this.cross.visible=true;
      for(let i=0;i<4;i++){
        const t=i*Math.PI/2;
        this.put(this.cross,i,a.x+Math.cos(t)*this.aim.scale.x,.075,a.z+Math.sin(t)*this.aim.scale.x,t,1.5);
      }
      this.cross.instanceMatrix.needsUpdate=true;
    }
  }
  private poolView(m:SportsMatch){
    const p=m.players[0],d=p.distance,g=m.pbGhostDistance;
    const phase=m.swimPhase==='ready'?0:m.swimPhase==='set'?1:2;
    const signal={x:-13.65,z:p.z-1.28};
    this.place(this.base,signal,1,.07);this.place(this.stand,signal,1,.75);this.place(this.frame,signal,1,1.65);
    this.rims.visible=true;
    for(let i=0;i<3;i++){
      const lamp=this.lamps[i],x=signal.x+(i-1)*.45;
      this.place(lamp,{x,z:signal.z+.13},1,1.65);
      lamp.material.color.setHex([red,gold,green][i]).multiplyScalar(i===phase?1.4:.11);
      this.put(this.rims,i,x,1.65,signal.z+.145);
    }
    this.rims.instanceMatrix.needsUpdate=true;
    if(d<1.5){
      this.place(this.startLine,{x:-12.12,z:p.z},1,water);
      this.startLine.material.opacity=.65+.28*Math.sin(this.clock*8);
      this.startLine.material.color.setHex([red,gold,green][phase]);
    }
    const leader=m.players[m.draftLeader];
    if(leader){
      this.wake.visible=true;
      for(let i=0;i<18;i++){
        const u=(Math.floor(i/2)+this.clock*3%1)/9,sign=i%2?1:-1;
        const dx=p.x-leader.x,dz=p.z-leader.z;
        const z=leader.z+dz*(u*u*(3-2*u))+sign*.10;
        this.put(this.wake,i,leader.x+dx*u,water+.044+.012*Math.sin(this.clock*9+i),z,
          -Math.atan2(6*dz*u*(1-u),dx),.6+.24*Math.sin(u*Math.PI));
      }
      this.wake.instanceMatrix.needsUpdate=true;
    }
    if(m.swimPhase==='turnWindow'){
      this.place(this.wall,{x:m.swimDirection*11.4,z:p.z},.46+.26*((p.turns+1)*25-d),water);
      this.wall.material.color.setHex(m.canFlip?gold:cyan);
      this.wall.material.opacity=m.canFlip?.84+.16*Math.cos(this.clock*20):.86;
    }
    if(m.flipTime>0){
      const u=1-m.flipTime/.52,x=-m.swimDirection*11.96;
      this.place(this.rollRing,{x,z:p.z},.27+.71*u,water+.055);
      this.rollRing.material.opacity=1-u;
      this.rollSplash.visible=true;
      for(let i=0;i<32;i++){
        const a=i*2.4,r=.17+u*(.48+(i%3)*.16);
        const h=u*(2.3+(i%6)*.37)*(1-u);
        this.put(this.rollSplash,i,x+m.swimDirection*(.32*u+Math.cos(a)*r*.73),
          water+h,p.z+Math.sin(a)*r,0,(.038+.012*(i%4))*(1-u*.74));
      }
      this.rollSplash.instanceMatrix.needsUpdate=true;
    }
    this.sprint.visible=m.lastLength;
    this.buoys.visible=!m.lastLength;
    this.buoys.scale.x=m.swimDirection;
    this.ghost.visible=m.swimStarted;
    const x=m.poolX(g);
    for(let i=0;i<30;i++)this.put(this.ghost,i,x,water,-7.05+Math.floor(i/5)*2.5+i%5*.4);
    this.ghost.instanceMatrix.needsUpdate=true;
    if(m.swimStarted)this.place(this.leader,{x,z:p.z},1,water+.13);
    if(p.underwater||m.stroke>.5||p.boost>.32){
      this.bubbles.visible=true;
      for(let i=0;i<28;i++){
        const age=(this.clock*1.6+i*.38196)%1,kick=m.kickPulse/.24;
        this.put(this.bubbles,i,p.x-m.swimDirection*age*(1.7+kick),
          water+(p.underwater?-.33*(1-age):.25*Math.sin(age*Math.PI)),
          p.z+Math.sin(i*18.7)*(.14+.31*age),0,.024+(1-age)*(.048+.065*kick));
      }
      this.bubbles.instanceMatrix.needsUpdate=true;
    }
  }
  update(dt:number,c:Court,m:SportsMatch,view:View){
    this.clock+=dt;this.root.position.set(c.x,c.y,c.z);
    for(const obj of this.root.children)obj.visible=false;
    if(c.sport==='swim')this.poolView(m);else this.field(m,view);
    const b=m.banner,p=m.players[0],total=m.score[0]+m.score[1];
    if(b&&this.seq!==b.seq){
      this.seq=b.seq;this.impactAge=c.sport==='football'||m.flipTime>0?2:0;
      const at=m.flight?.hitter===0?m.ball:p;
      this.impact.position.set(at.x,c.sport==='swim'?water+.11:.37,at.z);
      this.impact.material.color.setHex(m.flight?.spin==='power'?0xc582ff:b.tone==='green'?green:b.tone==='fire'?orange:gold);
    }
    if(this.impactAge<.46){
      this.impact.visible=true;this.impact.scale.setScalar(.22+this.impactAge*4.5);
      this.impact.material.opacity=1-this.impactAge/.46;this.impactAge+=dt;
    }
    if(total!==this.points||m.rank===1&&!this.won){
      const home=m.score[0]>this.myPoints;this.myPoints=m.score[0];
      if(total!==this.points&&c.sport==='football'){
        this.scoreAge=0;this.goalWave.position.set(home?52.8:-52.8,1.14,0);
      }else if(m.greenMakes>this.greenMakes){
        this.greenMakes=m.greenMakes;this.scoreAge=0;
        this.rimWave.position.set(12.425,3.05,0);
      }
      this.points=total;this.won=m.rank===1;this.burstAge=0;
      this.confetti.position.set(c.sport==='football'?(home?52:-52):c.sport==='basketball'?12.425:p.x,
        c.sport==='basketball'?3.1:1.5,c.sport==='football'||c.sport==='basketball'?0:p.z);
    }
    if(this.scoreAge<.68){
      const t=this.scoreAge/.68,r=1-(1-t)**3,goal=c.sport==='football';
      const wave=goal?this.goalWave:this.rimWave;
      wave.visible=true;wave.material.opacity=(1-t)*.94;
      if(goal)wave.scale.set(.23+3.28*r,.18+.94*r,1);
      else{wave.scale.setScalar(.22+.85*r);wave.position.y=3.05-.49*r;}
      this.scoreAge+=dt;
    }
    if(this.burstAge<1.35){
      const t=this.burstAge;this.confetti.visible=true;
      for(let i=0;i<32;i++){
        const a=i*2.4,r=t*(.8+i%7*.36);
        this.put(this.confetti,i,r*Math.cos(a),t*(3+i%5*.55)-4*t*t,r*Math.sin(a),a+t*6,1,t*9+a);
      }
      this.confetti.instanceMatrix.needsUpdate=true;this.burstAge+=dt;
    }
  }
  dispose(){
    this.root.removeFromParent();
    for(const mesh of this.root.children)if(mesh instanceof T.Mesh){
      if(mesh instanceof T.InstancedMesh)mesh.dispose();
      mesh.geometry.dispose();mesh.material.dispose();
    }
    this.root.clear();
  }
}
