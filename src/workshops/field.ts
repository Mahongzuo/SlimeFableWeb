import type {Scene} from 'three';
import {activity,actor,areaCast,outerAreas,type Worker} from '../../content/workshops';
import {workRoutes} from '../../content/workshops/routes';
import {createPersonModel,type PersonModel} from '../home/people/model';
import type {PeoplePanel} from '../home/people/panel';
import {tr as l,type Point} from '../world-atlas/core/catalog';
import type {Interactable} from '../zones/types';
import type {Vec} from '../slime/types';
import type {LifeData} from '../life/state';
import {stageOf} from './progress';
import {makeDevice} from './device';

export function pockets(area:string){
  const people=areaCast(area),outer=outerAreas.includes(area);
  return Array.from({length:outer?8:4},(_,i)=>({worker:people[i%people.length],staffed:i<people.length,count:outer?3:2}));
}
type Entry={p:Point;pos:Vec;x:number;y:number;z:number;worker:Worker;slot:number;site:number;model?:PersonModel;device?:ReturnType<typeof makeDevice>;near?:boolean};
export type Ground=(site:number,slot:number)=>Vec|undefined;
export class WorkshopField {
  readonly entries:Entry[]=[];
  get route(){return workRoutes[this.area];}
  private player:Vec=[Infinity,0,0];
  private editing?:Entry;
  constructor(readonly area:string,private scene:Scene,private life:LifeData,private panel:PeoplePanel,locate:Ground,private outer=false,private capture?:(pos:Vec)=>string|undefined){
    for(const [site,{worker,staffed,count}] of pockets(area).entries()){
      const art=activity(worker);
      for(let slot=staffed?-1:0;slot<count;slot++){
        const pos=locate(site,slot);if(!pos)continue;
        const [x,y,z]=pos;
        const label=slot<0?[worker.zh,worker.en]:!staffed&&slot===1?[worker.zh+'的野外手记',worker.en+'’s field notes']:art.steps[!staffed?2:slot];
        const p:Point={key:'local-work-'+area+'-'+site+'-'+(slot+1),kind:'poi',x,z,zh:label[0],en:label[1]};
        this.entries.push({p,pos,x,y,z,worker,slot,site});
      }
    }
  }
  trail(key:string){
    const entry=this.entries.find(e=>e.p.key===key),path=this.route?.path;
    if(!entry||!path?.length)return [];
    const nearest=(x:number,z:number)=>{let best=0;for(let i=1;i<path.length;i++){
      if(Math.hypot(path[i][0]-x,path[i][1]-z)<Math.hypot(path[best][0]-x,path[best][1]-z))best=i;
    }return best;};
    const end=nearest(entry.x,entry.z);
    if(Math.hypot(path[end][0]-entry.x,path[end][1]-entry.z)>18)return [];
    const start=nearest(this.player[0],this.player[2]);
    return start>end?path.slice(end,start+1).reverse():path.slice(start,end+1);
  }
  markers(){
    return this.entries.flatMap(e=>{
      const near=Math.hypot(e.x-this.player[0],e.z-this.player[2])<60;
      if(!near&&e.slot!==0)return [];
      const title=near?[e.p.zh,e.p.en]:activity(e.worker).title;
      const known=e.slot<0?!!this.life.people?.known[e.worker.id]:stageOf(this.life,e.worker)>0;
      return [{key:e.p.key,x:e.x,z:e.z,label:l(title[0],title[1]),known,work:true}];
    });
  }
  update(pos:Vec,t:number):Interactable|undefined{
    this.player=pos;
    let nearest:Entry|undefined,best=3.4;
    for(const e of this.entries){
      const d=Math.hypot(e.x-pos[0],e.z-pos[2]);
      if(d>125){this.unmount(e);continue;}
      if(e.slot<0){
        const near=d<(e.near?33:27);
        if(!e.model||near!==e.near){
          this.unmount(e);e.near=near;e.model=createPersonModel(actor(e.worker),near?'near':'far');
          const g=e.model.group;g.position.fromArray(e.pos);
          const bench=this.entries.find(v=>v.site===e.site&&v.slot===0);
          if(bench)g.rotation.y=Math.atan2(bench.x-e.x,bench.z-e.z);
          if(this.outer)g.traverse(o=>o.layers.set(3));this.scene.add(g);
        }
        e.model.pose(this.panel.talking===e.worker.id?'talk':'studio-'+activity(e.worker).form,t+e.site*.9);
      }else{
        if(!e.device){
          const piece=!this.outer&&e.site===3&&e.slot===1?3:e.slot;
          e.device=makeDevice(e.worker,piece,e.site<(this.outer?4:2)?'street':'field');e.device.root.position.fromArray(e.pos);
          if(e.worker.work==='garden'&&e.slot===2)e.device.root.rotation.y=Math.atan2(100,12);
          if(this.outer)e.device.root.traverse(o=>o.layers.set(3));this.scene.add(e.device.root);
        }
        if(!this.panel.open||this.editing!==e){
          const stage=stageOf(this.life,e.worker),setting=this.life.records['studio-finish/'+e.p.key];
          e.device.set(setting!==undefined?setting/100:stage===3?1:stage/4+.07*(1+Math.sin(t*1.3+e.slot)),stage===3||setting!==undefined);
        }
      }
      if(d<best&&Math.abs(e.y-pos[1])<2.8){best=d;nearest=e;}
    }
    if(!nearest)return;
    const e=nearest;
    return {id:e.p.key,position:e.pos,radius:3.4,
      promptAnchor:()=>[e.x,e.y+(e.model?.height??1.46)+.09,e.z],
      prompt:()=>({title:l(e.p.zh,e.p.en),sub:e.slot<0?l('按 F 或点按交谈','Press F or tap to talk'):l('按 F 或点按操作','Press F or tap to work')}),act:()=>{
      this.editing=e;
      this.panel.workDetail(e.worker,e.site===3&&!this.outer&&e.slot>=0?2:e.slot,(value,done)=>{
        e.device?.set(value,done);
        if(done)this.life.records['studio-finish/'+e.p.key]=Math.round(value*100);
      },this.capture?()=>{
        const instrument=e.device?.root,visible=instrument?.visible;
        if(instrument)instrument.visible=false;
        try{return this.capture!(e.pos);}
        finally{if(instrument)instrument.visible=visible!;}
      }:undefined);
    }};
  }
  private unmount(e:Entry){e.device?.dispose();e.model?.dispose();e.device=undefined;e.model=undefined;}
  dispose(){this.entries.forEach(e=>this.unmount(e));}
}
