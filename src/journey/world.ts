import {seasonColors} from '../harvest/calendar';
import {createPersonModel,type PersonModel} from '../home/people/model';
import {baseLook} from '../../content/people/types';
import {specialtyById} from '../../content/atlas-goods';
import {makeSpecialty,disposeSpecialty} from '../world-atlas/goods/model';
import {animals} from '../star/species';
import {resident} from '../art/living/constellations';
import * as T from 'three';
import type {Vec} from '../slime/types';
import {projects,type JourneyState,type Project} from './state';
import {programme} from './recommend';
import {selected,type Portfolio} from './projects';
import {chime} from '../whale-post/runtime';
import {cityKeys} from '../world-atlas/china/progress';
import {keys} from '../world-atlas/ninth/progress';
import {melody} from '../home/islands/glass/score';

import {inland} from '../world/map';
import {pads,windTarget} from './places';
import {HuntFlight} from './gull';
import {CreatureActor} from '../invasion/actor';

const gold=0xf8b543,teal=0x217c80,cream=0xffefc5,red=0xda5941,blue=0x344974;
const colors=[teal,red,0x72963a,0x8b648e,blue,0xbd4e43];
function hash(id:string){let h=7;for(const ch of id)h=(31*h+ch.charCodeAt(0))>>>0;return h;}
const forms={
  ball:new T.SphereGeometry(1,12,8),box:new T.BoxGeometry(),ring:new T.TorusGeometry(1,.05,7,32),
  cone:new T.ConeGeometry(1,1,10),tube:new T.CylinderGeometry(1,1,1,12),gem:new T.OctahedronGeometry(1),
};
function group(root:any,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);root.add(g);return g;
}
function kite(g:any,style:number){
  const k=group(g),wide=style&1?1.32:1;
  for(const d of [-1,1]){
    const wing=part(k,'gem',style&2?0x279ea6:red,d*.32,.06,0,.39*wide,.24,.065);
    wing.rotation.z=d*.47;
    part(k,'gem',cream,d*.35,.13,.043,.16,.058,.034).rotation.z=d*.47;
    for(let i=0;i<(style&4?6:3);i++)
      part(k,'gem',i%2?red:gold,d*(.06+.04*i),-.29-i*.13,0,.044,.088,.035).rotation.z=d*.28;
  }
  part(k,'gem',gold,0,0,0,.125,.43,.096);
  return k;
}
const mats=new Map<number,T.MeshStandardMaterial>();
function part(g:any,s:keyof typeof forms,c:number,x:number,y:number,z:number,w:number,h:number,d:number){
  if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.71,emissive:c===gold?0xee8520:0x000000,emissiveIntensity:.48}));
  const v=new T.Mesh(forms[s],mats.get(c)!);v.position.set(x,y,z);v.scale.set(w,h,d);g.add(v);return v;
}
function guest(parent:any,i:number){
  const actor=createPersonModel({id:'journey-guest-'+i,look:{...baseLook,cloth:colors[(i+1)%6],
    trim:i%2?cream:gold,accessory:i%2?'scarf':'brooch',hair:i%2?'bun':'parted',
    presentation:i%2?'feminine':'masculine',height:1.53+i*.052,dress:i%2?'work-coat':'jacket'}});
  parent.add(actor.group);actor.group.visible=false;
  return actor;
}
export class WorldReactions{
  root:T.Group;
  stands=new Map<Project,T.Group>();
  private sky:T.Group;
  private flying:T.Group;
  private guide:T.Group;
  private ring:T.Group;
  private bird?:CreatureActor;
  private flight=new HuntFlight();
  private visitors:PersonModel[]=[];
  private samples:T.Group[]=[];
  private wares:T.Group[]=[];
  private glow:T.Group;
  private festival:T.Group;
  private signature='';
  private show?:Project;
  private tasting?:T.Group;
  private relay?:{site:Project;round:number;count:number};
  get performing(){return this.show}
  private schedule:string[]=[];
  private exhibit?:string;
  get liveDisplay(){
    if(this.show==='fair'&&!this.relay&&this.schedule.length)
      return this.schedule[Math.min(this.schedule.length-1,Math.floor((13-this.left)/13*this.schedule.length))];
    return this.exhibit;
  }
  private left=0;
  private beat=0;
  private timer=0;
  private phrase:number[]=[];
  private active?:Vec;
  private aisle=0;

  private prevNear=false;
  constructor(scene:any){
    const root=this.root=group(scene);root.name='fx-journey-quay';root.userData.walkThrough=true;
    root.visible=false;
    for(const p of projects)this.stands.set(p,group(root,...pads[p]));
    this.sky=group(root,...pads.sky);
    this.flying=group(root);this.guide=kite(root,6);
    this.ring=group(root);
    for(const a of [1,.86])part(this.ring,'ring',a===1?gold:cream,0,0,0,a,a,a);
    this.glow=group(root);part(this.glow,'gem',gold,0,0,0,.13,.255,.13);
    for(let i=0;i<5;i++)part(this.glow,'ball',cream,.25*Math.cos(i*1.257),.08*Math.sin(i*4),.25*Math.sin(i*1.257),.039,.039,.039);
    this.festival=group(root);
  }
  refresh(j:JourneyState,out:Portfolio,kiteStyle:number){
    if(this.relay){
      const {site,round}=this.relay,options=out[site];
      if(options.length){
        const start=options.findIndex(a=>a.id===selected(j,out,site)?.id);
        const id=options[(start+round)%options.length].id;
        // A show borrows the display without changing the player's saved choice.
        j={...j,choices:{...j.choices,['show/'+site]:{value:id,at:0}}};
      }
    }
    this.exhibit=this.relay?selected(j,out,this.relay.site)?.name:undefined;
    const key=projects.map(p=>[pads[p],j.levels[p],out[p].length,selected(j,out,p)?.id,j.marks.includes('order/'+p)]).join('|')+kiteStyle+['theme','program','decoration','show/harbor-palette','show/sponsor/trim','show/sponsor/fair'].map(k=>j.choices[k]?.value).join('/');
    if(key===this.signature)return;
    this.signature=key;
    if(this.tasting){disposeSpecialty(this.tasting);this.tasting=undefined}
    for(const v of this.samples)v.userData.releaseResident();
    for(const v of this.wares)disposeSpecialty(v);
    this.samples=[];this.wares=[];
    this.flying.clear();this.sky.clear();this.festival.clear();
    if(j.levels.porch&&out.porch.some(v=>v.id===cityKeys[0]))kite(this.flying,kiteStyle);
    projects.forEach((p,i)=>{
      const g=this.stands.get(p)!,level=j.levels[p]??0,choice=selected(j,out,p)?.id??'';
      const palette=j.choices['show/harbor-palette']?.value??'base';
      const tint=palette==='jade'?0x148571:palette==='dusk'?0xc7465a:
        /^season[0-3]$/.test(palette)?seasonColors[Number(palette.slice(6))]:undefined;
      const seed=hash(choice),c=tint??colors[i],accent=colors[seed%6];
      g.clear();g.position.set(...pads[p]);g.rotation.y=Math.atan2(9-g.position.x,17-g.position.z);
      g.visible=level>0;
      if(!level)return;
      // Each display belongs to its existing surroundings.
      const base=group(g,0,p==='park'?.18:p==='fair'?.23:.66);
      if(p==='porch'){g.rotation.y=0;base.position.z=.24;}
      if(p==='market'){
        for(const x of [-.37,.37])for(const z of [-.24,.24])
          part(base,'box',0x7a432d,x,-.346,z,.086,.57,.086);
        part(base,'box',0x915532,0,-.21,0,.97,.27,.61);
      }else if(p==='park'||p==='fair'){
        part(base,'tube',0x925638,0,-.113,0,.41,p==='park'?.096:.174,.41);
      }else{
      part(base,'tube',0x814835,0,-.345,0,.146,.52,.146);
      part(base,'tube',0x633425,0,-.582,0,.36,.12,.36);
      part(base,'tube',gold,0,-.483,0,.206,.054,.206);
      part(base,'tube',0x854f32,0,-.26,0,.215,.06,.215);
      }
      if(level>1)for(const d of [-1,1]){
        part(base,'tube',0x764431,d*.5,.34,-.32,.025,.65,.025);
        part(base,'ball',gold,d*.5,.68,-.32,.102,.142,.102);
      }
      if(level===3)part(base,'ring',gold,0,.85,-.36,.64,.64,.64);
      const item=specialtyById.get(choice);
      if(item){
        const obj=makeSpecialty(item);
        if(p==='market'){
          this.tasting=makeSpecialty(item);this.tasting.scale.setScalar(.17);
          this.tasting.position.set(0,.024,.025);
        }
        obj.scale.setScalar(.94);obj.position.y=.107;base.add(obj);this.wares.push(obj);
      }
      part(base,'tube',c,0,0,0,.47,.132,.47);
      part(base,'tube',gold,0,.083,0,.494,.04,.494);
      for(let q=1;q<level;q++)part(base,'tube',q===1?cream:c,0,-q*.085-.034,0,.47-q*.055,.052,.47-q*.055);
      if(p==='porch'){
        // Ring the chime hanging under the pavilion roof.
        const hanger=group(base,0,0,.21);
        for(const d of [-1,1])part(hanger,'tube',0x764431,d*.375,.81,0,.033,1.42,.033);
        part(hanger,'box',0x964b35,0,1.55,0,1.04,.082,.145);
        for(let n=-1;n<2;n++){
          part(hanger,'tube',gold,n*.18,1.11,0,.012,.75,.012);
          part(hanger,'cone',n?accent:gold,n*.18,.72-.07*n,0,.103,.24,.103);
          part(hanger,'box',cream,n*.18,.43-.07*n,0,.07,.29,.016);
        }
        if(!item){
          part(base,'ball',accent,0,.333,.154,.146,.207,.146);
          for(const y of [.153,.508])part(base,'tube',gold,0,y,.154,.111,.039,.111);
          for(let i=0;i<4;i++)part(base,'gem',gold,.151*Math.sin(i*1.57),.33,.154+.151*Math.cos(i*1.57),.028,.063,.028);
        }
      }else if(p==='market'){
        for(const d of [-1,1])part(base,'tube',0x8d512e,d*.45,.61,-.17,.036,1.16,.036);
        const stripe=j.choices['show/sponsor/trim']?.value==='on'?0xee8922:red;
        for(let k=-2;k<=2;k++)part(base,'box',k%2?stripe:cream,k*.23,1.24,0,.225,.085,.89).rotation.x=.16;
        if(!item)for(let k=-1;k<=1;k++)part(base,'ball',k?accent:gold,k*.216,.225,0,.107,.115,.11);
      }else if(p==='music'){
        for(let n=0;n<7;n++)part(base,'tube',n%2?gold:cream,(n-3)*.113,.29+n*.044,0,.05,.35+n*.088,.05);
        part(base,'ball',accent,0,1,0,.099,.074,.062);
        part(base,'box',accent,.08,1.147,0,.036,.315,.04);
      }else if(p==='sky'){
        part(base,'ball',accent,0,.49,0,.304,.31,.309);
        part(base,'ring',gold,0,.49,0,.49,.49,.49).rotation.x=1.14;
        for(let k=0;k<12;k++){
          const a=seed+k*2.4;
          part(this.sky,'ball',k%3?cream:gold,Math.cos(a)*(1+k*.055),2+Math.sin(k*1.75)*.6,Math.sin(a)*1.36,.035,.035,.035);
        }
        for(const e of animals.filter(v=>v.home===choice&&out.park.some(a=>a.id===v.id))){
          const k=this.samples.length,a=k*2.094;
          const v=resident(e);this.samples.push(v);
          v.scale.setScalar(.42);v.position.set(Math.cos(a)*.99,1.54,Math.sin(a)*.99);
          v.rotation.y=1.57-a;this.sky.add(v);
        }
      }else if(p==='park'){
        part(base,'ball',accent,0,.395,0,.24,.247,.23);
        for(const d of [-1,1]){
          part(base,'ball',cream,d*.136,.64,0,.069,.168,.083);
          part(base,'ball',blue,d*.086,.408,.212,.029,.036,.022);
        }
      }else{
        part(base,'tube',red,0,.32,0,.365,.41,.365);
        part(base,'tube',cream,0,.556,0,.37,.05,.37);
        for(let k=0;k<16;k++){
          const a=k*Math.PI/8;
          part(this.festival,j.choices.decoration?.value==='stars'?'gem':'ball',k%2?(j.choices['show/sponsor/fair']?.value==='on'?0xaa73cd:gold):j.choices.theme?.value==='sea'?teal:red,Math.cos(a)*4,3.14+.23*Math.sin(a*3),Math.sin(a)*3.52,.13,.202,.13);
        }
        this.festival.position.set(...pads.fair);
      }
    });
  }
  private collection?:{j:JourneyState;out:Portfolio;style:number};
  tour(p:Project,j:JourneyState,out:Portfolio,style:number){
    this.perform(p,j,out);
    this.collection={j,out,style};
    this.relay={site:p,round:0,count:j.levels[p]===3?6:3};
    this.left=this.relay.count*4;
  }
  private resetTour(){
    if(!this.collection)return;
    const {j,out,style}=this.collection;
    this.collection=this.relay=undefined;
    this.refresh(j,out,style);
  }
  perform(p:Project,j:JourneyState,out:Portfolio){
    this.resetTour();
    this.show=p;this.active=undefined;this.left=13;this.timer=0;this.beat=0;
    this.schedule=p==='fair'?programme(j,out):[];
    const pick=selected(j,out,'music')?.id??'';
    this.score(p,pick,j,out);
  }
  private score(p:Project,pick:string,j:JourneyState,out:Portfolio){
    const track=keys.indexOf(pick);
    const riff=Array.from({length:8},(_,i)=>(i*i+Math.max(0,track)+Math.floor(i/3))%5);
    this.phrase=p==='music'||p==='fair'&&j.choices.program?.value!=='dance'
      ?(track>=0?[...riff,...(out.music.some(m=>m.id==='nocturne')?melody:[])]:[...melody,...(out.music.length>1?riff:[])])
      :p==='fair'?[0,2,0,3,4,3]:[2,4,1,3];
  }

  private clearGull(){
    this.flight.reset();this.bird?.dispose();this.bird=undefined;
  }
  hide(){this.clearGull();this.resetTour();this.root.visible=false;this.left=0;this.show=undefined;}
  frame(t:number,dt:number,pos:Vec,j:JourneyState,wind:boolean,pet:boolean,hunt?:Vec){
    const [x,,z]=pos;
    this.root.visible=Math.hypot(x-7,z-18)<95;
    if(!this.root.visible){this.clearGull();return}
    const step=j.steps,p=windTarget(step,pos),q=hunt??(wind&&step===3?p:undefined);
    this.guide.visible=wind&&!!p;
    if(p){this.guide.position.set(p[0],2.15+.17*Math.sin(t*2),p[2]);this.guide.rotation.set(.1,Math.atan2(x-p[0],z-p[2]),.18*Math.sin(t*2));}
    this.glow.visible=!!q;
    if(q){this.glow.position.set(q[0],q[1]+1.6+.125*Math.sin(t*3),q[2]);this.glow.rotation.y=t*1.8;}
    this.ring.visible=wind&&(step===1||step===2);
    if(this.ring.visible){this.ring.position.set(p[0],step===1?1.13:1.54,p[2]);this.ring.rotation.y=step===1?-.46:.2;}
    this.flying.position.set(1+Math.sin(t*.4)*3.4,5.45+.62*Math.sin(t),30+Math.cos(t*.4)*2);
    this.flying.rotation.set(.25,-1.47+.55*Math.cos(t*.4),.32*Math.sin(t));
    this.sky.rotation.y=t*.29;
    if(Math.hypot(x-pads.sky[0],z-pads.sky[2])<26)for(const v of this.samples)v.userData.animate(t,true,!!this.show,8);
    const near=!!j.levels.porch&&Math.hypot(x-3,z-27)<3;
    if(near&&!this.prevNear)chime(3);
    this.prevNear=near;
    const flight=this.flight.step(dt,pos,hunt,pet);
    if(flight){
      if(!this.bird){
        const actor=this.bird=new CreatureActor('gull');
        actor.root.name='journey-hunt-gull';
        actor.root.scale.setScalar(.54);
        this.root.add(actor.root);
        actor.ready.then(()=>{if(actor.model)actor.model.position.y=-.63}).catch(()=>{
          // The glow remains usable when the optional guide cannot be loaded.
          actor.dispose();
        });
      }
      const bird=this.bird;
      bird.root.position.set(flight.x,flight.y,flight.z);
      bird.root.rotation.set(flight.pitch,flight.yaw,flight.bank,'YXZ');
      bird.play(flight.motion,true,.23);
      bird.tick(dt);
    }else if(this.bird)this.clearGull();
    this.left=Math.max(0,this.left-dt);
    if(this.relay&&this.collection){
      const {j:state,out,style}=this.collection;
      const {site,count}=this.relay;
      if(!this.left)this.resetTour();
      else if(this.relay.round!==count-Math.ceil(this.left/4)){
        const round=this.relay.round=count-Math.ceil(this.left/4);
        this.refresh(state,out,style);
        if(site==='music')this.score(site,out.music.find(item=>item.name===this.liveDisplay)?.id??'',j,out);
        if(site==='fair')this.festival.rotation.y=round*Math.PI/8;
        this.beat=0;
      }
    }
    this.festival.visible=(this.show==='fair'||this.relay?.count===6)&&this.left>0;
    const previous=this.active;
    if(this.left&&this.show){
      this.timer-=dt;
      if(this.timer<=0){this.timer=.38;chime(this.phrase[this.beat++%this.phrase.length]);}
      this.active=pads[this.show];
    }else{this.show=undefined;this.active=near?pads.porch:undefined;}
    const center=this.active;
    // Keep the player's approach open and the exhibit visible between visitors.
    if(center&&previous!==center)this.aisle=Math.atan2(z-center[2],x-center[0]);
    const wanted=this.show==='fair'||this.relay?.count===6?5:this.show?3:near?1:0;
    if(this.tasting){
      this.tasting.visible=this.show==='market'||this.show==='fair'&&this.left>9;
      if(this.tasting.visible&&this.visitors.length&&this.tasting.parent!==this.visitors[0].hand)this.visitors[0].hand.add(this.tasting);
    }
    if(this.visitors.length<wanted)this.visitors.push(guest(this.root,this.visitors.length));
    this.visitors.forEach((actor,i)=>{
      const v=actor.group;
      v.visible=!!center&&i<wanted;
      if(!v.visible||!center)return;
      const dancing=this.show==='fair'&&j.choices.program?.value==='dance';
      const a=this.aisle+(dancing?t*.64+i*1.257:[1.12,-1.12,2.12,-2.12,Math.PI][i]);
      const arrival=this.left-(this.relay?this.relay.count*4:13)+2;
      const r=1.63+Math.max(0,arrival)*.68;
      const vx=center[0]+Math.cos(a)*r,vz=center[2]+Math.sin(a)*r;
      v.position.set(vx,inland(vx,vz)+.004,vz);
      actor.pose(dancing||arrival>0?'walk':this.show?'talk':'ambient',t+i*1.3,false);
      v.rotation.y=-a-Math.PI/2;v.rotation.z=(dancing?.064:.008)*Math.sin(t*5+i);
    });
  }
}
