import * as T from 'three';
import type {SlimeCharacter} from '../../slime/character';
import type {ShotView,Vec} from '../../slime/types';
import {petSound} from '../../audio/fairy';
import {arc,clamp,smooth} from '../duck-hop/stage';
import {Guest} from './art';
import {dist,catHabitat} from './rules';

type State='watch'|'stalk'|'pat'|'nap'|'bring'|'tumble'|'sit';
export class Tabby{
  readonly group=new T.Group();
  private cat=new Guest(this.group,'orange-tabby',.86);
  private rival?:Guest;
  private arrival=0;
  private tether=new T.Mesh(new T.SphereGeometry(1,16,10),new T.MeshStandardMaterial({
    color:0x8dfde1,emissive:0x2c9787,emissiveIntensity:.55,roughness:.16,transparent:true,opacity:.78}));
  private axis=new T.Vector3(0,1,0);
  private from=new T.Vector3();
  private delta=new T.Vector3();
  private id=-1;
  private clock=0;
  private phase:State='watch';
  private place:Vec=[6,0,44];
  private ball:Vec=[0,0,0];
  private start:Vec=[0,0,0];
  private side=1;
  private home:Vec=[6,0,44];
  private paw:Vec=[0,0,0];
  get action(){return this.phase;}
  get two(){return !!this.rival?.body.visible;}
  get observing(){return this.group.visible&&this.phase==='watch'&&this.cat.body.children.length>0;}
  get spot(){return this.place;}
  invite(look:Vec,crouch:number,dt:number){
    if(!this.observing)return;
    this.cat.show(this.place,look,crouch>.12?'stretch':'notice',dt,0,.12*crouch);
    this.cat.body.rotation.y+=.09*crouch*Math.sin(this.clock*17);
  }
  constructor(root:T.Group,private s:SlimeCharacter){
    this.tether.visible=false;this.group.add(this.tether);root.add(this.group);
    this.place=this.floor(6,44);
  }
  private floor(x:number,z:number):Vec{
    return [x,this.s.world.support(x,z,this.s.position[1]+.65)??this.s.position[1],z];
  }
  private change(next:State){
    this.clock=0;this.phase=next;this.start=[...this.place];
    if(next!=='pat'&&next!=='nap'){
      this.arrival=0;
      if(this.rival)this.rival.body.visible=false;
    }
  }
  private walk(goal:Vec,step:number){
    const f=Math.min(1,step/Math.max(.001,dist(this.place,goal)));
    const p=arc(this.place,goal,f,0);
    this.place=this.floor(p[0],p[2]);
  }
  reset(){
    this.s.paw=undefined;this.group.visible=false;this.id=-1;
    this.tether.visible=false;this.change('watch');
  }
  update(dt:number){
    const s=this.s,p=s.position;
    const shots=s.latest?.generation===s.generation?s.latest.shots:[];
    const suitable=(q:ShotView)=>q.phase==='active'&&dist(q.center,p)<10&&
      catHabitat(q.center[0],q.center[2])&&
      (s.world.fluid(q.center[0],q.center[2])??-Infinity)<q.center[1]-.1&&
      Math.abs(q.center[1]-p[1])<1.9&&Math.abs(this.floor(q.center[0],q.center[2])[1]-q.center[1])<.48;
    let shot=shots.find(q=>q.id===this.id);
    this.clock+=dt;
    s.paw=undefined;
    this.tether.visible=false;
    if(this.phase==='watch'||this.phase==='sit'){
      const next=shots.find(q=>q.id>this.id&&suitable(q));
      if(next){
        this.id=next.id;shot=next;
        this.ball=[...shot.center];
        this.side=p[0]>this.ball[0]?-1:1;
        if(!this.group.visible||dist(this.place,this.ball)>5)
          this.place=this.floor(this.ball[0]+this.side*2.3,this.ball[2]-.7);
        this.home=[...this.place];
        this.change('stalk');
        petSound('orange-tabby','notice',.55);
      }else{
        if(this.phase==='watch'){
          this.home=this.floor(6,44);
          this.place=this.home;
        }
        this.group.visible=dist(this.place,p)<11;
        if(this.group.visible){
          const aim=s.aimedSplit;
          if(aim&&this.observing&&dist(this.place,aim)<8)this.invite(aim,1,dt);
          else this.cat.show(this.place,p,'sit',dt);
        }
        return;
      }
    }
    this.group.visible=true;
    if(dist(this.place,p)>16){this.reset();return;}
    if(this.phase==='bring'&&shot?.phase!=='active'&&!s.keys.has('KeyX')){
      this.change('sit');this.cat.show(this.place,p,'sit',dt);return;
    }
    if(this.phase!=='tumble'&&(!shot||shot.phase!=='active'||s.keys.has('KeyX'))){
      this.change('tumble');
      petSound('orange-tabby','happy',.5);
    }
    const t=this.clock,b=this.ball;
    const goal=this.floor(b[0]+this.side*.42,b[2]-.14);
    if(this.phase==='tumble'){
      const u=clamp(t/.8);
      const end=this.floor(this.start[0]+this.side*.52,this.start[2]-.12);
      this.place=arc(this.start,end,smooth(u),.55);
      this.cat.show(this.place,p,'stretch',dt,this.side*Math.PI*2*smooth(u));
      if(shot&&this.paw[1]!==0&&u<.62){
        this.from.fromArray(this.paw);
        const v=this.delta.fromArray(shot.center).sub(this.from);
        const len=v.length();
        if(len>.09&&len<6){
          this.tether.visible=true;
          this.tether.position.copy(this.from).addScaledVector(v,.5);
          this.tether.scale.set(.065*(1-u),len*.54,.065*(1-u));
          this.tether.quaternion.setFromUnitVectors(this.axis,v.normalize());
        }
      }
      if(u===1)this.change('sit');
      return;
    }
    if(this.phase==='stalk'){
      if(t<.32){this.cat.show(this.place,b,'stretch',dt);return;}
      const u=clamp((t-.32)/Math.max(.38,dist(this.start,goal)/4.6));
      this.place=arc(this.start,goal,smooth(u),.35);
      this.cat.show(this.place,b,'run',dt,0,-.23*Math.cos(u*Math.PI));
      if(u===1)this.change('pat');
      return;
    }
    if(dist(p,this.place)>4.7&&this.phase!=='bring')this.change('bring');
    if(this.phase==='bring'){
      this.walk(p,dt*4.2);
      const d=Math.max(.01,dist(this.place,p));
      const at:Vec=[this.place[0]+.32*(p[0]-this.place[0])/d,this.place[1]+.31,this.place[2]+.32*(p[2]-this.place[2])/d];
      this.cat.show(this.place,p,'run',dt);
      if(d<.75){s.paw={id:this.id,center:at,deliver:true};return;}
      this.paw=at;
    }else{
      const tap=this.phase==='pat'?Math.sin(4*Math.PI*clamp(t/2))*(1-clamp(t/2)):0;
      this.paw=[b[0]+this.side*.23*tap,goal[1]+.12+.04*Math.abs(tap),b[2]+.11*tap];
      this.cat.show(this.place,b,this.phase==='nap'?'sleep':'sniff',dt,0,.09*tap);
      if(this.phase==='pat'&&t>2)this.change('nap');
      // The second split may time out normally. Its visitor stays for the photo.
      if(this.arrival>0||shots.some(q=>q.id!==this.id&&suitable(q))){
        this.rival??=new Guest(this.group,'orange-tabby',.67,.5);
        const u=clamp((this.arrival+=dt)/.72);
        const near=this.floor(b[0]-this.side*.48,b[2]-.16);
        const origin=this.floor(b[0]-this.side*2.2,b[2]-.88);
        const pose=u<1?'run':this.arrival<2?'notice':'sleep';
        this.rival.show(arc(origin,near,smooth(u),.34),b,pose,dt);
      }
    }
    s.paw={id:this.id,center:this.paw};
  }
}
