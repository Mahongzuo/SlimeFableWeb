import type {Scene} from 'three';
import type {SlimeCharacter} from '../../slime/character';
import type {Vec} from '../../slime/types';
import type {LifeData} from '../../life/state';
import type {RanchRuntime} from '../ranch-runtime';
import {petSound} from '../../audio/fairy';
import {playCue} from '../../audio/effects';
import {L,tx} from '../../i18n/locale';
import {aim,bank,inReach,memory,remember,type Memory} from './story';
import {arc,clamp,crown,PierStage,pointAt,smooth} from './stage';

type Phase='waiting'|'hop'|'hold'|'flight'|'land'|'back';
const words=(zh:string,en:string)=>tx(L(zh,en));
const dist=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const at=(x:number,z:number,y:number):Vec=>[x,y,z];
const pool:Vec=[-9.02,-.48,7.48];
const roost:Vec=[-9.78,.083,6.38];
const duration=1.06;

export class DuckHop{
  private stage?:PierStage;
  private clock=0;
  private time=0;
  private phase:Phase='waiting';
  private start:Vec=[0,0,0];
  private spot:Vec=[0,0,0];
  private result?:Memory;
  private previous?:Memory;
  private saved=true;
  private assisted=false;
  private queued=false;
  private completed=0;
  private spreadUsed=false;
  private lastAim?:Memory['landing'];
  private aimUntil=0;
  private visitor?:string;
  private present=false;
  private lastDistance=Infinity;
  private reunion=0;
  private young=false;
  private firstQueue=false;
  private joined=false;
  private adultTime=0;
  private adultFrom:Vec=[0,0,0];
  constructor(private scene:Scene,private s:SlimeCharacter,private ranch:RanchRuntime,
    private life:LifeData,private save:()=>boolean){}
  private phaseTo(phase:Phase){
    this.phase=phase;this.time=0;this.start=[...this.spot];
    if(phase==='hop'){
      this.spreadUsed=true;
      this.lastAim=undefined;
      this.reunion=0;
    }
  }
  hide(){
    this.s.renderer.palm.occupied=false;
    this.ranch.pierTarget=undefined;
    if(this.stage){this.stage.root.visible=false;this.stage.hint.hidden=true;this.stage.hint.removeAttribute('data-near');}
  }
  private ground(x:number,z:number):Vec{
    return at(x,z,this.s.world.support(x,z,.3)??0);
  }
  private reset(){
    this.phase='waiting';this.time=0;this.result=undefined;
    this.joined=false;this.assisted=false;this.adultTime=0;this.completed=0;
    this.spot=this.ground(-10.18,7.56);
  }
  update(dt:number,playing:boolean){
    const s=this.s,ranch=this.ranch,[x,y,z]=s.position;
    const distance=Math.hypot(x-bank.x,z-bank.z);
    ranch.pierTarget=undefined;
    if(distance>8.8){this.present=false;this.lastDistance=Infinity;this.hide();return;}
    const stage=this.stage??=new PierStage(this.scene);
    stage.root.visible=true;
    stage.hint.toggleAttribute('data-near',playing&&distance<4.6);
    if(!playing){stage.hint.hidden=true;return;}
    const follower=this.life.home?.ranch?.animals.find(a=>a.following);
    const pet=follower&&ranch.pierFriend(follower.id);
    const pp=pet?.model.group.position;
    const close=pp&&Math.hypot(pp.x-bank.x,pp.z-bank.z)<5;
    const nearby=distance<4.6&&Math.abs(y)<3;
    const id=follower?.id;
    if(!this.present||this.visitor!==id||nearby&&this.lastDistance>=4.6){
      this.reset();
      this.visitor=id;
      this.previous=id?memory(this.life,id):undefined;
      this.queued=!!this.previous||!!this.life.records['duck-hop/queue'];
      this.reunion=this.previous?4:0;
      this.present=true;
    }
    if(!nearby&&this.lastDistance<4.6)this.reset();
    if(this.lastDistance>=4.6&&nearby)petSound('duckling','notice',.68);
    this.lastDistance=distance;
    this.clock+=dt;this.time+=dt;
    const t=this.clock;
    const reach=inReach(x,z)&&!s.swimming&&!s.humanoid;
    // Touch Spread and keyboard C share KeyC. The body also flattens on
    // impact, so a pose alone must never count as another invitation.
    const pressed=s.keys.has('KeyC');
    if(!pressed)this.spreadUsed=false;
    const ready=pressed&&!this.spreadUsed&&reach&&s.grounded&&s.spread>.38;
    const pos=crownIfNeeded(s,this.phase);
    const m=this.previous;
    const adult=!!m&&pet?.asset==='ranch-pekin-duck';
    if(nearby&&this.reunion>0)this.reunion=Math.max(0,this.reunion-dt);
    if(nearby&&pet&&close){
      const left=m?.side==='left';
      const tx=m?(left?-10.95:-9.58):-10.95;
      const tz=m?(left?7.67:7.81):7.67;
      if(!this.young||this.phase==='waiting')ranch.pierTarget={id:pet.animal.id,x:tx,z:tz};
      if(adult){
        // Pause on the remembered side, then wade out beside the pier.
        if(!this.adultTime)this.adultFrom=pp.toArray();
        this.adultTime+=dt;
        const side=this.ground(tx,tz);
        const u=clamp((this.adultTime-1.65)/1.5);
        const v=u>0?arc(side,pool,smooth(u),.18):
          arc(this.adultFrom,side,smooth(clamp(this.adultTime/1.35)),0);
        pointAt(pet.model.group,u===1?s.position:v,dt);
        pp.fromArray(v);pet.pos=[v[0],v[2]];pet.yaw=pet.model.group.rotation.y;
        pet.model.setPose?.(u===1?'float':u>.6?'swim':this.adultTime<1.35||u>0?'walk':'notice');
      }
    }
    if(this.phase==='waiting'){
      this.young=!!close&&pet?.asset==='ranch-duckling'&&this.completed===0;
      this.joined=!!close;
      const beat=clamp(((t%3.6)-.45)/.54);
      this.spot=this.young?pp.toArray():this.ground(-10.18,7.56);
      if(!this.young&&this.completed>0&&this.time<.48)
        this.spot=arc(this.start,this.spot,smooth(this.time/.48),.19);
      if(!this.young)this.spot[1]+=.21*4*beat*(1-beat);
      if(ready&&this.time>.16){
        this.phaseTo('hop');
      }
    }
    if(this.phase==='hop'||this.phase==='hold'){
      const jumping=!s.grounded&&s.velocity[1]>1&&s.jumps===1;
      if(!reach||(!s.grounded&&!jumping)||dist(this.start,s.position)>5){
        this.phaseTo('back');
      }else if(jumping){
        this.result=aim(x);
        this.assisted=!!adult&&!!close&&this.result.landing==='pool';
        this.phaseTo('flight');
        s.setMood('Jump',.7,76);petSound('duckling','happy',.65);
        stage.burst(this.start);
      }else if(this.phase==='hop'){
        const u=clamp(this.time/.42);
        this.spot=arc(this.start,pos,u,.46);
        if(u===1){
          this.phaseTo('hold');s.setMood('Surprised',.55,72);
          playCue('land',.32);
        }
      }else{
        this.spot=pos;
        if(this.time<.22)s.plantingPose(this.time/.22);
      }
    }
    const outcome=this.result?.landing;
    const end:Vec=outcome==='crown'?[pos[0],pos[1]-.026,pos[2]]:outcome==='pool'?
      (this.assisted&&adult&&close?[pp.x+.075,pp.y+.46,pp.z] as Vec:pool):
      at(this.result?.side==='left'?-9.85:-8.7,6.2,.083);
    if(this.phase==='flight'){
      const u=clamp(this.time/duration);
      this.spot=arc(this.start,end,u,2.35);
      if(u===1){
        this.phaseTo('land');this.firstQueue=!this.queued;this.queued=true;this.completed++;
        const wet=outcome==='pool';
        stage.burst(this.spot,wet);
        s.setMood(outcome==='crown'?'Surprised':'Happy',1.5,81);
        playCue(wet?'splash':'friend',.52);
        this.saved=true;
        if(this.joined&&pet&&close&&this.result){
          this.saved=remember(this.life,pet.animal.id,this.result,this.save);
          pet.reaction=2;
        }else if(!this.life.records['duck-hop/queue']){
          this.life.records['duck-hop/queue']=1;
          this.saved=this.save();
          if(!this.saved)delete this.life.records['duck-hop/queue'];
        }
      }
    }else if(this.phase==='land'){
      this.spot=[...end];
      if(outcome==='pool')this.spot[1]+=.026*Math.sin(t*6);
      // A duck hat stays for a photo. Moving away, jumping or spreading
      // again dismisses it. Keeping C down through landing is still one turn.
      const leave=outcome==='crown'?!reach||(!s.grounded&&s.velocity[1]>1):this.time>5||distance>2.6;
      if(leave||ready)this.phaseTo('back');
    }else if(this.phase==='back'){
      const u=clamp(this.time/.8);
      const rotate=!!this.result&&!this.young;
      const goal=rotate?this.queueSpot(3):this.young?this.ground(-10.95,7.67):this.ground(-10.18,7.56);
      if(outcome==='pool'&&!this.assisted){
        const edge:Vec=[-9.5,-.37,7.88];
        this.spot=u<.4?arc(this.start,edge,u/.4,.02):arc(edge,goal,(u-.4)/.6,.51);
      }else this.spot=arc(this.start,goal,u,.54);
      if(u===1){
        if(rotate){
          const last=stage.ducks.shift()!;
          last.group.position.fromArray(goal);last.group.rotation.x=0;
          stage.ducks.push(last);
          this.spot=stage.ducks[0].group.position.toArray();
        }else if(this.young&&this.result)this.spot=this.ground(-10.18,7.56);
        this.phaseTo('waiting');this.young=false;this.result=undefined;
      }
    }
    s.renderer.palm.occupied=this.phase==='hold'||(this.phase==='land'&&outcome==='crown');
    const lead=stage.ducks[0];
    const usePet=this.young&&pet&&close&&this.phase!=='waiting';
    lead.group.visible=!this.young;
    const g=usePet?pet.model.group:lead.group;
    if(usePet||lead.group.visible){
      pointAt(g,this.phase==='flight'?end:this.phase==='back'?this.spot:
        this.phase==='hold'||(this.phase==='land'&&outcome==='crown')?[x,y,z+1]:
        this.phase==='waiting'&&t%3.6<1.25?roost:s.position,dt);
      g.position.fromArray(this.spot);
      const fly=this.phase==='flight'||this.phase==='hop'||this.phase==='back';
      const pose=this.phase==='back'&&outcome==='pool'&&!this.assisted&&this.time<.32?'swim':
        fly?'fly':this.phase==='land'&&outcome==='pool'&&!this.assisted?'float':
        this.phase==='land'&&outcome!=='crown'?'happy':
        this.phase==='hold'||this.phase==='land'?'sit':'notice';
      (usePet?pet.model:lead).setPose?.(pose);
      if(usePet){
        pet.pos=[g.position.x,g.position.z];pet.yaw=g.rotation.y;
        pet.navigation.reset();
      }else{
        g.rotation.x=fly?-.26*Math.cos(Math.PI*clamp(this.time/(this.phase==='flight'?duration:.6))):0;
        lead.advance?.(dt);
      }
    }
    this.lineUp(dt,nearby,!!adult);
    const onTop=this.phase==='hold';
    const aimNow=aim(x);
    if(onTop&&this.lastAim!==aimNow.landing){
      this.lastAim=aimNow.landing;
      this.aimUntil=t+2;
    }
    const target=aimNow.landing==='pool'?pool:aimNow.landing==='crown'?undefined:
      at(aimNow.side==='left'?-9.85:-8.7,6.2,.28);
    const aiming=onTop&&t<this.aimUntil;
    const waiting=this.phase==='waiting'&&!this.completed;
    const inviting=waiting&&!this.queued;
    const greeting=waiting&&!!close&&this.reunion>0;
    stage.paint(t,dt,nearby&&(inviting||aiming&&!!target),pos,aiming?target:undefined);
    const landing=this.phase==='land'&&this.time<(this.saved?1.6:3);
    if(nearby&&(landing||aiming||greeting||inviting&&this.time<4))this.caption(reach,aimNow,!!adult);
    else stage.hint.hidden=true;
  }
  private queueSpot(i:number){
    // The narrow camera crops the pavement. Curl the line behind the slime.
    if(innerWidth<innerHeight)return this.ground(-11.22+.46*i,i===2?9.24:8.97);
    return this.ground(-10.56-.53*i,8.69+.30*i);
  }
  private lineUp(dt:number,near:boolean,adult:boolean){
    const {ducks}=this.stage!;
    for(let i=1;i<ducks.length;i++){
      const bird=ducks[i],g=bird.group;
      if(!this.queued){g.visible=false;continue;}
      const [x,,z]=this.queueSpot(i);
      if(!g.visible||!g.position.z)g.position.fromArray(this.ground(x,z+1.6+.16*i));
      g.visible=true;
      const dx=x-g.position.x,dz=z-g.position.z,len=Math.hypot(dx,dz);
      const moving=len>.01,step=clamp(dt*(1.85-i*.13)/Math.max(.001,len));
      const p=this.ground(g.position.x+dx*step,g.position.z+dz*step);
      const hop=clamp(((this.clock+1-i*.16)%3.7)/.48);
      if(near&&!moving&&this.phase==='land'&&this.time<2)p[1]+=.74*hop*(1-hop);
      g.position.fromArray(p);
      pointAt(g,moving?[x,0,z]:adult?pool:this.spot,dt);
      bird.setPose?.(moving?'walk':this.phase==='land'?'happy':'idle');
      bird.advance?.(dt);
    }
  }
  private caption(reach:boolean,choice:Memory,adult:boolean){
    const stage=this.stage!,m=this.previous;
    const title=words('借你跳一下','A little lift');
    if(this.phase==='land'){
      const what=this.result!.landing==='crown'?words('一顶会叫的帽子！','A hat that quacks!'):
        this.result!.landing==='planks'?words('上岸啦！','Up on the pier!'):
        this.assisted?words('长大了，换它来接！','All grown up. Now it catches the little ones!'):words('扑通！','Splish, splash!');
      return stage.caption(what,!this.saved?words('未能保存回忆，请再试一次','Could not save. Please try again.'):
        this.assisted?words('那年你托起的小鸭，今天接住了下一只。','Once you gave it a lift. Now it helps the next one.'):
        this.firstQueue?words('回头看看，后面排起队了。','Look behind you. A queue!'):'');
    }
    if(this.phase==='hold'){
      const dest=choice.landing==='crown'?words('头顶','Head'):choice.landing==='planks'?words('木台','Pier'):words('浅水','Shallows');
      return stage.caption(dest+' · '+words('左右挪动选落点','Move sideways to aim'),words('空格 / 跳跃 · 送它一程','Space / Jump to launch'));
    }
    if(m&&this.reunion>0){
      return stage.caption(m.side==='left'?words('还记得，左边！','I remember the left!'):words('还记得，右边！','I remember the right!'),
        adult?words('往浅水跳，它会接住小鸭','Aim for the shallows. Your duck will catch it.'):words('伙伴回到了上次那一侧','Your friend remembers your first jump.'));
    }
    stage.caption(title,this.s.humanoid?words('切回史莱姆来托小鸭','Switch back to slime form'):
      reach?words('按住 C / 摊开，让小鸭踩上来','Hold C / Spread for the duckling'):
      words('到木台旁的金圈里','Step inside the gold circle beside the pier'));
  }
}
function crownIfNeeded(s:SlimeCharacter,phase:Phase):Vec{
  return phase==='waiting'||phase==='back'?s.position:crown(s);
}
