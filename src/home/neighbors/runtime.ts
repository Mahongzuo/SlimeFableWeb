import {activeAnimal} from '../ecology/seasons';
import * as T from 'three';
import {L,tx} from '../../i18n/locale';
import {playCue} from '../../audio/effects';
import {fairy} from '../../audio/fairy';
import type {SlimeCharacter} from '../../slime/character';
import type {Vec} from '../../slime/types';
import {noteActivity} from '../../harvest/calendar';
import {gatheringLine} from '../../harvest/memories';
import {tasteMemory} from '../../harvest/market';
import type {LifeData} from '../../life/state';
import type {Interactable,PlayerHandle} from '../../zones/types';
import type {HomeClimate} from '../climate';
import {StreetWalk} from './navigation';
import {roster,allowedStreet,visiting,type Neighbor,type Point} from './roster';
import {actorModel,type ActorModel,type Pose} from './motion';
import {fruitTray,tool} from './props';

interface Host{
  scene:T.Scene;slime:SlimeCharacter;player:PlayerHandle;life:LifeData;
  save():void;low():boolean;hour():number;climate:HomeClimate;
}
interface Local{
  p:Neighbor;at:Vec;model?:ActorModel;index:number;angle:number;pace:number;nav:StreetWalk;
  next:number;floorY:number;stride:number;dist:number;
  moment?:{pose:Pose;start:number;end:number};
}
type Event='fly'|'ring'|'near'|'reel'|'sweet'|'wheel'|'oil'|'meal';
const {sin,cos,atan2,hypot,PI}=Math;
const seasonLines=[
  L('春风刚把花吹开。','The spring breeze opened the buds.'),
  L('树荫下凉快些。','It’s cooler under the trees.'),
  L('今天的风里有桂花香。','Smell the autumn osmanthus.'),
  L('天冷，过来暖暖手。','Come warm your hands.')
];
const wrap=(a:number)=>atan2(sin(a),cos(a));
const mix=(s:number)=>{s=Math.max(0,Math.min(1,s));return s*s*(3-2*s)};
const distance=(a:Vec,b:Readonly<Vec>)=>hypot(a[0]-b[0],a[2]-b[2]);
const v1=new T.Vector3(),v2=new T.Vector3();
const key=(id:string)=>'neighbor-'+id;
// A monotonic revision keeps the last experience compatible with the existing max-merge records.
export function remember(records:Record<string,number>,id:string,value:number){
  const k=key(id);records[k]=(Math.floor((records[k]||0)/100)+1)*100+value;
}
export function recall(records:Record<string,number>,id:string){return (records[key(id)]||0)%100}

export class Neighborhood{
  readonly root=new T.Group();
  readonly residents:Local[]=roster.map((p,index)=>({p,index,at:[p.home[0],0,p.home[1]],angle:index<4?-PI/2:PI,pace:.83+index%6*.059,
    nav:new StreetWalk(),next:0,floorY:0,stride:0,dist:Infinity}));
  private awayAtTea?:Local;
  borrowTeaGuest(turn:number){
    if(this.awayAtTea)return;
    // Only an off-screen, unoccupied resident may join. Keep their street slot
    // reserved until the indoor visit (including its walk back) has ended.
    const idle=this.residents.filter(a=>a.p.group<0&&!a.model&&!a.moment&&a!==this.current?.a&&!this.inPair(a)&&a.index!==this.attention);
    if(!idle.length)return;
    const a=idle[turn%idle.length];this.awayAtTea=a;
    const model=actorModel(a.p,true,this.host.climate.sky.season),group=new T.Group();
    group.add(model.mesh);
    let stride=0,clock=0;
    return {name:tx(a.p.name),index:a.index,group,advance:(dt:number,walk:boolean,sit:boolean,chair=false)=>{
      clock+=dt;if(walk)stride+=dt*8;
      model.pose(dt,clock,stride,walk,sit?(chair?'teaChair':'tea'):'watch',0,clock,false,true);
    },dispose:()=>{group.removeFromParent();model.dispose();if(this.awayAtTea===a)this.awayAtTea=undefined}};
  }
  private time=0;
  private wet=false;
  private night=false;
  private enabled=false;
  private current?:{a:Local;start:number;duration:number;value:number;beat:number};
  private flight=0;
  private tray=fruitTray();
  private apple=tool(roster[17],true,28);
  private keepsakes=[29,30,31].map(k=>tool(roster[6],true,k));
  private polishedUntil=0;
  private handoffs=new Map<string,{from:Local;to:Local;start:number;prop:ReturnType<typeof tool>;kind:number}>();
  private shadows:T.InstancedMesh;
  private stamp=new T.Object3D();
  private lastBeat=-1;
  private attention=-1;
  private pooled=new Map<string,ActorModel>();
  private readonly spool=new T.Vector3();
  readonly kiteHold=()=>this.residents[6].model?.off.getWorldPosition(this.spool);
  private release(a:Local){
    const m=a.model;if(!m)return;
    m.mesh.removeFromParent();a.model=undefined;
    const k=a.p.id+'-'+m.fine;
    this.pooled.set(k,m);
    if(this.pooled.size>14){
      const oldest=this.pooled.keys().next().value!;
      this.pooled.get(oldest)?.dispose();this.pooled.delete(oldest);
    }
  }
  private take(a:Local,fine:boolean,season:number){
    const k=a.p.id+'-'+fine,m=this.pooled.get(k);
    if(m){this.pooled.delete(k);if(m.season===season)return m;m.dispose()}
    return actorModel(a.p,fine,season);
  }
  private nextExchange=2;
  private circuit=0;
  private glow=new T.Group();
  private lamp=new T.PointLight(0xffbd63,1.1,2.4);
  private products:ReturnType<typeof tool>[];
  private produceUntil=0;
  private wetUntil=0;
  constructor(private host:Host){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=48;
    const c=canvas.getContext('2d')!,fade=c.createRadialGradient(24,24,0,24,24,24);
    fade.addColorStop(0,'#321d1390');fade.addColorStop(.55,'#28151246');fade.addColorStop(1,'#28151200');
    c.fillStyle=fade;c.fillRect(0,0,48,48);
    this.shadows=new T.InstancedMesh(new T.PlaneGeometry(.94,.64).rotateX(-PI/2),
      new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),roster.length);
    this.shadows.count=0;this.shadows.frustumCulled=false;this.shadows.layers.set(3);
    this.root.name='ninglu-neighbors';this.root.add(this.shadows,this.glow,this.lamp);host.scene.add(this.root);
    this.lamp.visible=this.glow.visible=false;
    const firefly=new T.Mesh(new T.SphereGeometry(.018,6,5),new T.MeshBasicMaterial({color:0xfdff70}));
    for(let i=0;i<10;i++)this.glow.add(firefly.clone());
    for(const o of [this.tray,this.apple,...this.keepsakes]){this.root.add(o);o.visible=false}
    this.products=[24,27].map(i=>tool(roster[20],true,i));
    this.products.forEach(m=>{m.visible=false;this.root.add(m)});
  }
  hide(){this.root.visible=false;this.enabled=false}
  private show(a:Local,pose:Pose,seconds:number,delay=0){
    a.moment={pose,start:this.time+delay,end:this.time+delay+seconds};
  }
  private memory(a:Local){return recall(this.host.life.records,a.p.id)}
  private record(a:Local,n:number){
    if(a.p.group>=0)return;
    remember(this.host.life.records,a.p.id,n);
    if(a.p.id==='drum'||a.p.id==='kite')noteActivity(this.host.life,a.p.id);
    this.host.save();
  }
  private line(a:Local){
    if(a.p.id==='glow'&&!activeAnimal('firefly'))return tx(L('等到夏夜再来看萤火吧。今天陪我赏灯。','Come back on a summer night for fireflies. Let’s enjoy the lanterns.'));
    const n=this.memory(a);
    if(a.index===6&&n>=10){
      if(n>=30)return tx(L('那次穿环的蝴蝶我收好了，瞧，就在这儿。','I kept the butterfly that cleared the ring. Here it is.'));
      if(n>=20)return tx(L('上回只差一点。这回先沿着风走。','Almost! Follow the breeze this time.'));
      return tx(L('上回收线很稳，再试一次吧。','A steady landing last time. Try again.'));
    }
    const life=this.host.life;
    const taste=tasteMemory(life,a.p.id);
    if(taste) return (life.records['harvest/attended/'+a.p.id+'/fair']?
      tx(L('庆典那晚真热闹。','What a festival! ')):'')+taste;
    return gatheringLine(life,a.p.id)||tx(n?a.p.again:a.p.line);
  }
  readonly event=(event:Event,kite=0)=>{
    const r=this.residents;
    if(event==='fly'||event==='near'||event==='ring'||event==='reel'){
      if(event==='fly'){this.flight=10+kite}
      if(event==='near'&&this.flight<20)this.flight=20+kite;
      if(event==='ring'){this.flight=30+kite;this.record(r[6],this.flight)}
      if(event==='reel'){
        if(this.flight&&this.flight<30)this.record(r[6],this.flight);
        this.flight=0;
      }
      this.show(r[6],event==='reel'?'return':event==='fly'?'join':event==='near'?'guide':'watch',2.8);
      for(const a of r)if((a.index===11||a.p.group>=0)&&distance(a.at,r[6].at)<13){
        this.show(a,event==='ring'?'clap':event==='reel'?'talk':'watch',3.6,.12+.1*(a.index%3));
      }
    }else if(event==='sweet'){
      this.show(r[7],'taste',2.8);this.record(r[7],1);
      for(const a of r)if(a.p.group>=0&&distance(a.at,r[7].at)<11)this.show(a,'greet',2,.45);
    }else{
      this.record(r[20],event==='oil'?2:event==='meal'?3:1);
      this.show(r[20],event==='wheel'?'listen':'offer',3.4);this.show(r[21],'listen',3.8,.18);
      if(event!=='wheel'){this.produceUntil=this.time+3.2;this.products.forEach((m,i)=>m.visible=i===(event==='oil'?0:1))}
    }
  };
  closest():Interactable|undefined{
    if(!this.enabled||this.current)return;
    const {slime:s}=this.host;
    let best:Local|undefined,score=2.21;
    const camera=s.ctx.camera;camera.getWorldDirection(v1);
    for(const a of this.residents){
      if(!a.model||a.dist>2.18||Math.abs(a.at[1]-s.position[1])>1.6)continue;
      const dx=a.at[0]-s.position[0],dz=a.at[2]-s.position[2];
      const dot=(dx*v1.x+dz*v1.z)/Math.max(.1,a.dist);
      if(dot<-.33&&a.dist>.83)continue;
      const rank=a.dist-.34*dot+(a.p.group>=0?.34:0);
      if(rank<score){best=a;score=rank}
    }
    if(!best)return;
    const a=best;
    return {id:'neighbor-'+a.p.id,position:a.at,radius:2.2,
      promptAnchor:()=>[a.at[0],a.at[1]+a.p.height+.15,a.at[2]],
      prompt:()=>({title:tx(a.p.name)+' · '+(a.p.id==='glow'&&!activeAnimal('firefly')?tx(L('赏灯','Watch lanterns')):tx(a.p.action)),sub:this.line(a)}),
      act:()=>this.start(a)};
  }
  private start(a:Local){
    if(!this.enabled||this.current||a.dist>2.3)return;
    const {player}=this.host;
    let pose:Pose='join',duration=3.25;
    const old=this.memory(a);
    const pair=this.inPair(a);
    if(pair&&pair.kind!==16){
      // Let the recipient keep the item, then turn to the visitor.
      pair.start=Math.min(pair.start,this.time-3.48);
    }
    let value=old||1;
    if(a.index===2)pose='guide';
    if(a.index===8)duration=12;
    if(a.index===13){duration=5;value=old||1+player.element+(player.spread>.25?10:0)}
    if(a.index===20||a.index===21||a.index===14)pose='listen';
    if(a.index===14)fairy('bird',.64);
    if(a.index===16){
      if(pair?.kind===16)pair.start=this.time;
      duration=4.8;pose='offer';this.exchange(a,this.residents[17],16);
    }
    if(a.index===9)value=1+old%4;
    if(a.p.group>=0)pose=(['greet','offer','greet','offer','offer','clap'] as Pose[])[a.p.group];
    this.show(a,pose,duration);
    this.current={a,start:this.time,duration,value,beat:-1};
    player.toast(tx(a.p.name)+' · '+this.line(a)+' '+tx(seasonLines[this.host.climate.sky.season]),3300);
    player.mood('Happy',1.1);
    if(a.index!==8&&a.index!==14)playCue('friend',.4);
  }
  private activity(){
    const act=this.current;
    if(!act)return;
    const {a,start,duration,value}=act,t=this.time-start;
    if(!this.enabled||a.dist>4.2){
      this.current=undefined;
      if(a.moment?.start===start)a.moment=undefined;
      return;
    }
    if(a.index===8){
      const beat=Math.floor(t*2);
      if(beat!==act.beat&&beat<24){
        act.beat=beat;playCue(beat%4===0?'football':'basketball',.55);
        if(beat>=2){
          const p=this.host.player;
          if(p.grounded&&!p.swimming&&!p.hasMoveInput&&!p.clinging&&beat%2===0)p.launch([0,1.55,0]);
          p.mood('Happy',.46);
          for(const b of this.residents)if(b!==a&&distance(a.at,b.at)<6&&beat%4===2)this.show(b,'clap',1.5,.08*(b.index%4));
        }
      }
    }
    if(t>=duration){this.record(a,value);this.current=undefined}
  }
  private exchange(from:Local,to:Local,kind:number){
    if(!from.model||!to.model||distance(from.at,to.at)>(kind===16?3.4:1.9)||Math.abs(from.at[1]-to.at[1])>.75)return;
    if(this.inPair(from)||this.inPair(to))return;
    if(kind===16)this.polishedUntil=this.time+5.6;
    const prop=tool(from.p,true,kind);this.root.add(prop);
    this.handoffs.set(from.p.id,{from,to,start:this.time,prop,kind});
    this.show(from,'offer',3.1);this.show(to,'offer',3.8,.17);
  }
  private inPair(a:Local){
    for(const e of this.handoffs.values())if(e.from===a||e.to===a)return e;
  }
  private deliveries(){
    const basket=this.residents[16],seller=this.residents[17],sketch=this.residents[6];
    const gap=distance(basket.at,seller.at);
    this.tray.visible=!!basket.model&&!!seller.model&&gap<2.42&&Math.abs(basket.at[1]-seller.at[1])<.4;
    if(this.tray.visible){
      this.tray.position.fromArray(basket.at).lerp(v1.fromArray(seller.at),.5);this.tray.position.y+=.837;
      this.tray.scale.x=Math.max(.22,gap-.62);
      this.tray.rotation.y=-atan2(seller.at[2]-basket.at[2],seller.at[0]-basket.at[0]);
    }
    const remaining=this.polishedUntil-this.time;
    this.apple.visible=!!seller.model&&remaining>0&&remaining<1.78;
    if(this.apple.visible)seller.model!.grip.getWorldPosition(this.apple.position);
    const keepsake=this.memory(sketch)-30;
    this.keepsakes.forEach((o,j)=>{
      o.visible=!!sketch.model&&j===keepsake&&!this.flight&&sketch.dist<3.1&&!this.inPair(sketch);
      if(o.visible){sketch.model!.off.getWorldPosition(o.position);o.rotation.y=sketch.angle}
    });
    for(const [id,h] of this.handoffs){
      const age=this.time-h.start,from=h.from.model,to=h.to.model;
      if(age>3.85||!from||!to){
        h.prop.removeFromParent();h.prop.geometry.dispose();if(h.kind===9)h.prop.material.dispose();this.handoffs.delete(id);
        if(to&&h.kind===16)this.show(h.to,'taste',1.8);
        continue;
      }
      from.grip.getWorldPosition(v1);to.grip.getWorldPosition(v2);
      const u=mix((age-1.05)/1.44);
      h.prop.position.lerpVectors(v1,v2,u);if(h.kind===16&&this.tray.visible){
        const glide=mix((age-.56)/.48)*mix((3.1-age)/.62);
        h.prop.position.y+=(this.tray.position.y+.061-h.prop.position.y)*glide;
      }else h.prop.position.y+=.043*sin(u*PI);
      h.prop.scale.setScalar(mix(age/.32)*mix((3.85-age)/.39));
      h.prop.rotation.y=h.from.angle+u*wrap(h.to.angle-h.from.angle);
    }
  }
  private gatherings(hour:number){
    const r=this.residents;
    if(this.time>=this.nextExchange){
      this.nextExchange=this.time+8;
      const k=this.circuit++;
      const pairs=k%2?[[2,3,2],[6,11,11],[12,13,15],[20,21,21],[18,19,18]]:
        [[0,1,0],[4,5,5],[8,9,9],[16,17,16],[22,23,23]];
      for(const [i,j,item] of pairs){
        if(this.current?.a===r[i]||this.current?.a===r[j]||this.flight&&i===6||i===20&&this.produceUntil>this.time)continue;
        if(this.wet&&i===2)this.exchange(r[3],r[2],3);
        else this.exchange(r[i],r[j],item);
      }
      if(distance(r[16].at,r[7].at)<3.2&&!this.current)this.exchange(r[7],r[16],7);
      if(!this.flight&&!this.current&&distance(r[23].at,r[6].at)<3.2)this.exchange(r[23],r[6],23);
      const host=hour<11?6:hour<17?7:8;
      const group=r.filter(a=>a.model&&a.p.group>=0&&distance(a.at,r[host].at)<3.5).sort((a,b)=>distance(a.at,r[host].at)-distance(b.at,r[host].at));
      if(group.length&&!this.current&&!this.flight&&!this.wet&&host===7)this.exchange(r[7],group[0],7);
      if(host===6&&!this.flight&&!this.current&&!this.inPair(r[6])&&!this.wet)this.show(r[6],'join',2.6);
      for(const a of r){
        if(a.p.group<0||a.dist>20||a===this.current?.a||this.flight||this.inPair(a))continue;
        if(distance(a.at,r[host].at)<10)this.show(a,host===6?'watch':host===7?'taste':'clap',3,a.index%2*.42);
      }
    }
    if(hour>=17&&hour<22&&this.current?.a!==r[8]&&r[8].dist<9&&this.enabled){
      const beat=Math.floor(this.time*2);
      if(beat!==this.lastBeat&&beat%32<6)playCue('basketball',.36*(1-r[8].dist/9));
      this.lastBeat=beat;
    }
  }
  private ground(x:number,z:number):Vec|undefined{
    if(!allowedStreet(x,z))return;
    const w=this.host.slime.world,g=w.terrain(x,z);
    if(g==null)return;
    const y=w.support(x,z,g+.16,true);
    if(y===null||(w.fluid(x,z)??-Infinity)>y+.12)return;
    const hit=w.moveCapsule([x,y,z],[.01,0,0],.27,1.62);
    if(hit.squeezed||hypot(hit.position[0]-x,hit.position[2]-z)>.09)return;
    return [x,y,z];
  }
  private place(a:Local,point:Point){
    for(let i=0;i<41;i++){
      const r=i===0?0:.51*Math.ceil(i/8),u=i*2.4;
      const at=this.ground(point[0]+cos(u)*r,point[1]+sin(u)*r);
      if(!at||this.residents.some(o=>o!==a&&o.model&&distance(o.at,at)<.69))continue;
      a.nav.reset();a.at=at;a.floorY=at[1];a.next=0;return true;
    }
    return false;
  }
  private route(a:Local,hour:number):Point{
    const {index:i,p}=a;
    if(p.group>=0&&!this.wet&&(p.group===0||p.group===2||p.group===5)){
      const x=i%2*1.31;
      if(hour<11)return [-1+x,44.3-p.group*.34];
      if(hour<17)return [7.38+x,38.8+p.group*.21];
      return [1+x,54.8-p.group*.36];
    }
    if(this.wet){
      if(i===2)return [14.82,35.48];
      if(i===3)return [15.73,35.51];
      if(i===6)return [-2.8,48.01];
      if(i===7)return [10.49,40.43];
      if(i===11)return [-3.71,48.11];
      if(i===13)return [-.21,93.72];
      return p.away;
    }
    // The visiting craftspeople change place on the walk between stops, outside the player's view.
    if(i===23&&hour>=14&&hour<17)return [-3.84,48.5];
    if(i===16&&hour>=16&&hour<18)return [8.88,39.41];
    if(i===21&&this.night)return [-69,91];
    if(i===17&&hour>=16&&hour<18)return [8.43,40.74];
    if(this.night&&(i===6||i===7||i===20))return p.away;
    if(i===6||i===7||i===20||i===16||i===17)return p.home;
    if(this.night||hour<8)return p.away;
    const patrol=(this.time+i*1.7+hour*3)%(20+i%5);
    return patrol>13?p.away:p.home;
  }
  private planning={left:0};
  private walk(a:Local,goal:Point,dt:number,still:boolean){
    const player=this.host.player.position;
    if(!this.inPair(a)&&a!==this.current?.a&&!a.moment){
      const target=a.nav.avoidPlayer(a.at,player,goal,a.dist);
      if(target!==goal){goal=target;still=false}
    }
    const move=a.nav.advance(this.host.slime.world,a.at,goal,dt,a.pace,a.angle,still,(x,z,from)=>{
      const closer=(point:Readonly<Vec>,r:number)=>{
        const d=hypot(x-point[0],z-point[2]);
        return d<r&&d<distance(from,point)-1e-6;
      };
      return closer(this.host.player.position,.75)||this.residents.some(o=>o!==a&&o.model&&closer(o.at,.69));
    },this.planning);
    const step=distance(move.at,a.at);
    a.at=move.at;a.stride+=step*6.08*1.78/a.p.height;
    return {moving:step>.00001,heading:move.heading};
  }
  private animate(a:Local,goal:Point,dt:number,season:number){
    const model=a.model!,p=this.host.player.position,{index:i,at}=a;
    const h=this.inPair(a),partner=h&&(h.from===a?h.to:h.from);
    if(a.moment&&a.moment.end<=this.time)a.moment=undefined;
    const m=a.moment&&a.moment.start<=this.time?a.moment:undefined;
    const age=m?this.time-m.start:this.time+i*.46;
    let mode:Pose=m?.pose??(this.wet&&i===6?'repair':'work');
    const talking=i===this.attention&&!this.current&&!h&&!m&&this.enabled;
    if(talking)mode='talk';
    if(!m&&!h&&!talking&&(this.time+3.71*i)%29<1.34&&a.dist<6)mode='greet';
    if(this.flight&&i===6&&!m)mode='watch';
    if(i===20&&!m&&!h&&a.dist>2.4)mode='work';
    if(this.host.climate.target==='snow'&&!m&&!h&&(this.time+i)%12<2.1)mode='brush';
    if(this.wetUntil>this.time&&i===2&&!m)mode='return';
    if(this.wetUntil>this.time&&i===13&&!m)mode='offer';
    if(this.night&&!m&&!h&&!this.flight&&(i===6||i===7))mode='repair';
    if(i===17&&this.polishedUntil-this.time>0&&this.polishedUntil-this.time<1.78)mode='taste';
    const {moving,heading}=this.walk(a,goal,dt,!!h||!!m||talking||this.flight>0&&i===6);
    let target=partner?.at??p;
    if(!partner&&a.p.group>=0&&m&&this.current?.a!==a)target=this.residents[mode==='watch'?6:mode==='taste'?7:8].at;
    let angle=atan2(target[0]-at[0],target[2]-at[2]);
    if(mode==='guide'&&i===2)angle=atan2(12-at[0],40-at[2]);
    else if(!m&&!partner&&a.dist>4&&!talking)angle=i<4?-PI/2:i===20?1.45:PI-.34*sin(i);
    if((this.flight&&i===6||mode==='watch'&&i===11)&&this.flight)angle=atan2(p[0]-at[0],p[2]-at[2]);
    if(!partner&&a.dist<.14)angle=a.angle;
    a.angle=a.nav.turn(a.angle,heading??angle,dt);
    const {mesh,paper}=model;
    a.floorY+=Math.max(-2.2*dt,Math.min(2.2*dt,a.at[1]-a.floorY));
    mesh.position.set(a.at[0],a.floorY,a.at[2]);mesh.rotation.y=a.angle;
    const active=this.current?.a===a;
    if(paper){
      const val=active?this.current!.value:this.memory(a);
      paper.mesh.visible=active||!!val&&a.dist<4;
      if(paper.mesh.visible)paper.draw(active&&!this.memory(a)?mix(age/3.7):1,(val-1)%10,season,active&&!!this.memory(a)&&age>1.5,val>10);
    }
    if(i===9)model.item.material.color.setHex([0xffffff,0xffc0bb,0xbddeff,0xffe385][(this.current?.a===a?this.current.value:this.memory(a))%4]);
    model.pose(dt,this.time,a.stride,moving,mode,heading===undefined?wrap(angle-a.angle):wrap(heading-a.angle)*.35,age,this.wet,!!h||i===20&&this.produceUntil>this.time||i===17&&this.polishedUntil>this.time);
    if(i===20&&this.produceUntil>this.time)for(const obj of this.products)if(obj.visible)model.grip.getWorldPosition(obj.position);
    if(i===1&&(this.night||active)){this.lamp.visible=true;model.grip.getWorldPosition(this.lamp.position);this.lamp.position.y-=.18}
    if(i===22&&activeAnimal('firefly')&&(active||this.night)){
      this.glow.visible=true;this.glow.position.fromArray(a.at);
      this.glow.children.forEach((o,j)=>o.position.set(.82*cos(this.time+j*7),1.24+.46*sin(this.time*1.6+j*6.9),.8*sin(j*10+this.time*.63)));
    }
  }
  update(delta:number,playing:boolean,enabled:boolean){
    if(!playing){this.hide();return}
    const {player,climate,low}=this.host,pos=player.position,hour=this.host.hour();
    const dt=Math.min(delta,.125);
    this.enabled=enabled;this.root.visible=true;
    this.time+=dt;this.planning.left=9;
    const wet=climate.target==='rain'||climate.target==='snow';
    if(!wet&&this.wet){this.wetUntil=this.time+3;this.exchange(this.residents[2],this.residents[3],3)}
    this.wet=wet;this.night=hour>=19||hour<5;
    const groups=visiting(climate.sky.date,hour),small=low(),season=climate.sky.season;
    const visible:{a:Local;goal:Point}[]=[];
    for(const a of this.residents){
      if(a===this.awayAtTea)continue;
      let goal=this.route(a,hour);
      const attends=a.p.group<0||groups.includes(a.p.group);
      if(a.model&&(this.inPair(a)||a===this.current?.a))goal=[a.at[0],a.at[2]];
      const travel=hypot(a.at[0]-goal[0],a.at[2]-goal[1]);
      if(a.model&&travel>14){
        // Stay at work until an off-screen transfer is possible.
        if(distance(a.at,pos)<24)goal=[a.at[0],a.at[2]];
        else{this.release(a);a.next=0}
      }
      const range=hypot(goal[0]-pos[0],goal[1]-pos[2]);
      if(a.model&&(!attends&&distance(a.at,pos)>14||distance(a.at,pos)>(small?20:27)||range>36)){
        this.release(a);a.next=0;
      }
      a.dist=a.model?distance(a.at,pos):range;
      if(!a.model&&(!attends||range>(small?16:22)||a.next>this.time))continue;
      visible.push({a,goal});
    }
    visible.sort((x,y)=>(x.a.dist-(x.a.model?.fine?.8:0))-(y.a.dist-(y.a.model?.fine?.8:0)));
    const previous=visible.find(({a})=>a.index===this.attention)?.a;
    const candidate=visible.find(({a})=>a.dist<2.4)?.a;
    this.attention=previous&&previous.dist<2.67&&(!candidate||previous.dist<candidate.dist+.36)
      ?previous.index:candidate?.index??-1;
    let budget=1,near=0,shadow=0;
    this.lamp.visible=!!this.residents[1].model&&(this.night||this.current?.a.index===1);
    this.glow.visible=activeAnimal('firefly')&&!!this.residents[22].model&&(this.night||this.current?.a.index===22);
    if(this.produceUntil<=this.time)for(const item of this.products)item.visible=false;
    this.activity();
    for(const {a,goal} of visible){
      const fine=a.dist<(a.model?.fine?10:8.5)&&near++<(small?2:4);
      if(budget>0&&(!a.model||a.model.fine!==fine||a.model.season!==season)){
        if(!a.model&&!this.place(a,goal)){a.next=this.time+2;continue}
        const model=this.take(a,fine,season);
        if(a.model)model.copyPose(a.model.state);
        this.release(a);a.model=model;this.root.add(model.mesh);budget--;
      }
      if(!a.model)continue;
      if(a.next<=this.time&&a.dist<15){
        a.next=this.time+1.4;
        const floor=this.ground(a.at[0],a.at[2]);
        if(floor)a.at[1]=floor[1];
        else if(!this.inPair(a)&&this.current?.a!==a){
          // A newly built obstacle can occupy the entire footprint. Only
          // relocate outside the camera, never snap to a distant work spot.
          v1.set(a.at[0],a.at[1]+.9,a.at[2]).project(this.host.slime.ctx.camera);
          if(a.dist>5&&(v1.z>1||Math.abs(v1.x)>1.55||Math.abs(v1.y)>1.8))
            this.place(a,[a.at[0],a.at[2]]);
        }
      }
      this.animate(a,goal,dt,season);
      if(a.dist<17){
        this.stamp.position.set(a.at[0],a.floorY+.019,a.at[2]);
        this.stamp.rotation.y=a.angle;this.stamp.updateMatrix();
        this.shadows.setMatrixAt(shadow++,this.stamp.matrix);
      }
    }
    this.shadows.count=shadow;this.shadows.instanceMatrix.needsUpdate=true;
    this.gatherings(hour);this.deliveries();
  }
}
