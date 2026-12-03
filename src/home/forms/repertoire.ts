import {enemies} from './vendor/enemy-skills.js';
import {beginEnemySkill,contains} from './vendor/enemy-combat.js';
import type {FormId} from './moves';
import type {Vec} from '../../slime/types';
import type {SceneryArea,SceneryContact} from '../../slime/scenery-contact';

export const tiers={
  normal:{label:'普通',hp:1000,speed:0,wait:0,damage:1},
  medium:{label:'中等',hp:1800,speed:5.4,wait:.72,damage:1},
  hard:{label:'困难',hp:2600,speed:6.1,wait:.42,damage:1.22},
  nightmare:{label:'噩梦',hp:3600,speed:6.8,wait:.27,damage:1.48},
};
export type Tier=keyof typeof tiers;
interface Skill {
  name:string;motif:string;range:number;power:number;
  dash?:{at:number;end:number;back?:number};
}
interface Cast {
  move:Skill;t:number;duration:number;beats:number[];x:number;z:number;yaw:number;dist:number;
}
interface Area extends SceneryArea {
  index:number;move:Skill;group:{spent:boolean;sounded:boolean};
}
interface Clip {cast:Cast;start:number;areas:Area[];released:Set<number>;interrupted:boolean;stop?:number}
const smooth=(n:number)=>{const u=Math.min(1,Math.max(0,n));return u*u*(3-2*u);};
export function deckFor(id:FormId,tier:Tier):Skill[]{
  return tier==='normal'?[]:enemies[id][tier==='nightmare'?'hard':'medium'];
}

// One simulation clock drives the warning, collision, rig and lingering particles.
// Keep recent cues so a late model load can join the current beat without replaying it.
export class Repertoire {
  time=0;
  cast:Cast|null=null;
  hazards:Area[]=[];
  clips:Clip[]=[];
  private source=new WeakMap<Area,Clip>();
  hits:{x:number;z:number;yaw:number;time:number}[]=[];
  wait=.65;
  side=1;
  count=0;
  weave=false;
  private pending:Skill[]=[];
  private poise=100;
  // Sample the island once per metre. Particles, footprints and hit height share
  // the same interpolated surface, including on the sloped forest clearings.
  private heights=new Map<number,number>();
  constructor(readonly key:FormId,readonly tier:Tier,readonly ground:number,
    private terrain:(x:number,z:number)=>number|null){}
  private sample(x:number,z:number){
    const key=x*65536+z;
    let h=this.heights.get(key);
    if(h===undefined){h=(this.terrain(x,z)??this.ground)-this.ground;this.heights.set(key,h);}
    return h;
  }
  readonly elevation=(x:number,z:number)=>{
    const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
    return (1-v)*((1-u)*this.sample(i,j)+u*this.sample(i+1,j))+
      v*((1-u)*this.sample(i,j+1)+u*this.sample(i+1,j+1));
  };
  get tuning(){return tiers[this.tier];}
  next(distance:number){
    if(!this.pending.length)this.pending=[...deckFor(this.key,this.tier)];
    return this.pending.find(m=>distance<=m.range);
  }
  begin(move:Skill,from:Vec,to:Vec){
    const foe={x:from[0],z:from[2]},player={x:to[0],z:to[2]};
    beginEnemySkill({challenge:this,foe,player},move);
    const cast=this.cast!;
    this.pending=this.pending.filter(m=>m!==move);
    const clip:Clip={cast,start:this.time,areas:this.hazards.filter(h=>!this.source.has(h)),released:new Set(),interrupted:false};
    for(const area of clip.areas)this.source.set(area,clip);
    this.clips.push(clip);
    this.count++;this.poise=100;
    return cast.yaw;
  }
  interrupt(pressure:number){
    if(!this.cast)return false;
    this.poise-=pressure;
    if(this.poise>0)return false;
    const clip=this.clips.at(-1)!;
    clip.interrupted=true;clip.stop=this.cast.t;
    this.hazards=this.hazards.filter(h=>h.age>=0);
    this.cast=null;this.wait=.65;return true;
  }
  update(dt:number,player:Vec,moveTo:(x:number,z:number)=>void,
    release:(move:Skill,index:number)=>void,hit:(damage:number,name:string)=>boolean,scenery?:SceneryContact){
    this.time+=dt;this.wait=Math.max(0,this.wait-dt);
    const cast=this.cast;
    if(cast){
      cast.t+=dt;
      const dash=cast.move.dash;
      if(dash){
        const span=dash.end-dash.at;
        const u=smooth((cast.t-dash.at)/span)*(dash.back?1-smooth((cast.t-dash.back)/span):1);
        const dist=(cast.dist+.7)*u;
        moveTo(cast.x+Math.sin(cast.yaw)*dist,cast.z+Math.cos(cast.yaw)*dist);
      }
      if(cast.t>=cast.duration){
        this.cast=null;this.wait=this.tuning.wait;this.side*=-1;
        this.weave=this.tier==='hard'||this.count%2===0;
      }
    }
    for(const h of this.hazards){
      const old=h.age;h.age+=dt;
      if(h.age<0)continue;
      if(!h.group.sounded){
        h.group.sounded=true;this.source.get(h)!.released.add(h.index);release(h.move,h.index);
      }
      if(scenery&&(old<0||h.life&&old<h.life))
        scenery.learned(h,old,this.ground+this.elevation(h.x,h.z),this.key==='guardian'?0:this.key==='florolo'?2:5);
      if(h.group.spent||!(h.life?h.age<=h.life:old<0)||Math.abs(player[1]-this.ground-this.elevation(player[0],player[2]))>2)continue;
      if(!contains(h,{x:player[0],z:player[2]}))continue;
      h.group.spent=true;
      if(hit(Math.round(h.move.power*this.tuning.damage),h.move.name))
        this.hits.push({x:player[0],z:player[2],yaw:this.source.get(h)!.cast.yaw,time:this.time});
    }
    this.hazards=this.hazards.filter(h=>h.age<=(h.life??0)+.46);
    this.clips=this.clips.filter(c=>this.time-c.start<c.cast.beats.at(-1)!+2.6);
    this.hits=this.hits.filter(h=>this.time-h.time<1.32);
  }
}
