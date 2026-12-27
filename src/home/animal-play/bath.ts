import * as T from 'three';
import type {Vec} from '../../slime/types';
import type {SlimeCharacter} from '../../slime/character';
import type {LifeData,PlacedProp} from '../../life/state';
import type {RanchRuntime} from '../ranch-runtime';
import {clamp,smooth} from '../duck-hop/stage';
import {Guest,Glints} from './art';
import {bathParty} from './rules';

export const bathKey=(id:string)=>'animal-play/bath/'+id;
export class Bath{
  readonly group=new T.Group();
  private capy=new Guest(this.group,'capybara',.94);
  private duck=new Guest(this.group,'duckling',.45,.2);
  private cat=new Guest(this.group,'orange-tabby',.68,.7);
  private rabbit=new Guest(this.group,'lop-eared-rabbit',.48,.3);
  private bird=new Guest(this.group,'budgerigar',.32,.8);
  private sparks=new Glints(this.group,32);
  private ring=new T.Mesh(new T.TorusGeometry(.25,.053,9,28),new T.MeshStandardMaterial({color:0xffb543,roughness:.35}));
  private oranges=new T.InstancedMesh(new T.SphereGeometry(1,14,9),new T.MeshStandardMaterial({color:0xff9a1a}),3);
  private leaves=new T.InstancedMesh(new T.SphereGeometry(1,9,7),new T.MeshStandardMaterial({color:0x5caa53}),3);
  private temp=new T.Object3D();
  private site?:PlacedProp;
  private clock=0;
  private resting=false;
  private guests?:ReturnType<typeof bathParty>;
  private partyKey='';
  private inPool=false;
  get inside(){return this.group.visible&&this.inPool;}
  get cozy(){return this.group.visible&&this.resting;}
  get garden(){return this.guests?.rabbit||this.guests?.bird;}
  get ready(){return this.capy.body.visible&&this.capy.body.children.length>0&&this.clock>1.35;}
  invite(phase:number){
    if(!this.ready||this.cozy)return;
    const cap=this.capy.body;
    const dip=Math.sin(Math.PI*phase);
    cap.position.y-=.066*dip;
    cap.rotation.x=.16*dip;
    cap.rotation.z=.12*Math.sin(phase*2*Math.PI);
    this.capy.model.setPose?.(phase<.7?'sleep':'notice');
  }
  constructor(root:T.Group,private s:SlimeCharacter,private life:LifeData,private ranch:RanchRuntime){
    this.group.add(this.ring,this.oranges,this.leaves);
    this.oranges.frustumCulled=this.leaves.frustumCulled=false;
    this.ring.rotation.x=Math.PI/2;
    root.add(this.group);
  }
  reset(){this.group.visible=false;this.site=undefined;this.clock=0;this.resting=this.inPool=false;this.partyKey='';}
  update(dt:number,site:PlacedProp){
    const home=this.life.home!;
    if(site!==this.site){this.reset();this.site=site;}
    this.group.visible=true;
    const t=this.clock+=dt;
    const heat=this.life.records[bathKey(site.id)]===1?0:2;
    const stamp=[site.x,site.z,heat,home.placed.length,Math.floor(t*2)].join('/');
    if(this.partyKey!==stamp||!this.guests){
      this.partyKey=stamp;
      this.guests=bathParty(heat,site,home.placed);
    }
    const {duck,cat,rabbit,bird}=this.guests;
    const [px,py,pz]=this.s.position;
    const c=Math.cos(site.yaw),d=Math.sin(site.yaw),k=site.scale;
    const x=((px-site.x)*c-(pz-site.z)*d)/k,z=((pz-site.z)*c+(px-site.x)*d)/k;
    const inside=Math.abs(x)<1.18&&Math.abs(z)<1&&Math.abs(py-site.y)<1.35;
    this.inPool=inside&&this.s.grounded;
    if(!this.inPool)this.resting=false;
    else if(this.s.spread>.6&&this.s.keys.has('KeyC'))this.resting=true;
    this.group.position.set(site.x,site.y,site.z);
    this.group.rotation.y=site.yaw;
    this.group.scale.setScalar(k);
    const facing:Vec=[0,.5,2.6];
    const bob=.018*Math.sin(t*2);
    const side=x>.18?-1:1;
    const cozy=this.resting;
    const near=this.ranch.availableGuests().find(a=>a.animal.speciesId==='ranch-capybara'&&
      Math.hypot(a.position[0]-site.x,a.position[2]-site.z)<1.15*k);
    const arrive=smooth(clamp(t/1.3));
    const lean=cozy?1:this.inPool?clamp(this.s.spread/.65):0;
    const dest:Vec=[.72+(x+side*.52-.72)*lean,.33+.04*lean+bob,-.49+(z+.41)*lean];
    const cap=this.capy.body;
    const a:Vec=cap.visible?[cap.position.x+(dest[0]-cap.position.x)*clamp(dt*3),dest[1],cap.position.z+(dest[2]-cap.position.z)*clamp(dt*3)]:dest;
    if(near){
      // Do not place a second visitor over a resident who is already bathing.
      cap.visible=false;
      if(cozy){
        near.model.group.position.set(site.x+(a[0]*c+a[2]*d)*k,site.y+a[1]*k,site.z+(a[2]*c-a[0]*d)*k);
        near.model.group.rotation.y=site.yaw-side*Math.PI/2;
        near.model.setPose?.('sleep');
      }
    }else this.capy.show([a[0],a[1]+Math.sin(arrive*Math.PI)*.44,a[2]-1.28*(1-arrive)],
      cozy?[x,.5,z]:facing,cozy?'sleep':'float',dt,0,cozy?.09:0);
    this.duck.body.visible=duck;
    this.ring.visible=duck;
    if(duck){
      const u=-.66+.19*Math.sin(t*.76),v=-.41+.17*Math.cos(t*.76);
      this.ring.position.set(u,.49-bob,v);
      this.duck.show([u,.47-bob,v],facing,'float',dt,0,-.06);
    }
    this.cat.body.visible=cat;
    if(cat)this.cat.show([1.51,.565,.27],[0,.46,.6],Math.sin(t*.87)>.63?'sniff':'sit',dt);
    this.rabbit.body.visible=rabbit;
    if(rabbit)this.rabbit.show([-1.52,.565,.32],[0,.46,.68],cozy?'sleep':'notice',dt);
    this.bird.body.visible=bird;
    if(bird)this.bird.show([-.16,.57+.09*Math.max(0,Math.sin(t*4)),-1.29],facing,'happy',dt);
    const o=this.temp;
    for(let i=0;i<3;i++){
      o.position.set(-.98+i*.81+.1*Math.sin(i+t),.502+.009*Math.cos(i*4+t*3),.76+.12*Math.cos(t+i));
      o.rotation.set(0,i+t*.2,0);o.scale.set(.087,.073,.087);o.updateMatrix();this.oranges.setMatrixAt(i,o.matrix);
      o.position.y+=.077;o.rotation.z=.26;o.scale.set(.055,.013,.024);o.updateMatrix();this.leaves.setMatrixAt(i,o.matrix);
    }
    this.oranges.instanceMatrix.needsUpdate=this.leaves.instanceMatrix.needsUpdate=true;
    for(let i=0;i<(heat===2?24:10);i++){
      const u=(t*.48+i*.618)%1;
      this.sparks.dot(1.03*Math.sin(i*3.61)+.08*Math.cos(t+u),.48+u*.55,.9*Math.cos(i*1.95),
        .09*(1-u),heat===2?0xffde93:0xadefff);
    }
    this.sparks.flush();
  }
}
