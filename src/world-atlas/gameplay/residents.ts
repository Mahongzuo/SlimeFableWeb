import {atlasActor,atlasProfiles,type AtlasProfile} from '../../../content/people/atlas';
import {personById} from '../../../content/people';
import {createPersonModel,type PersonModel} from '../../home/people/model';
import {journal,meetAtlasPerson} from '../../life/people';
import {beijingDay} from '../../life/clock';
import {findStand} from '../goods/stand';
import {tr as l,type Point} from '../core/catalog';
import type {DistrictHome} from './home';

type Resident={profile:AtlasProfile;x:number;y:number;z:number;p:Point;anchor:Point;model?:PersonModel;near:boolean};
export class Residents {
  readonly entries:Resident[]=[];
  constructor(private district:DistrictHome){
    const {t}=district;
    const group=atlasProfiles.filter(p=>t.r.id.endsWith('/'+p.region));
    const origin=t.sites.filter(s=>s.valid);
    if(!origin.length)return;
    const main=origin.find(s=>s.p.kind==='main')??origin[0];
    const stops=[main,...origin.filter(s=>s.p.kind==='beacon'),...origin.filter(s=>s.p.kind==='poi')];
    for(const [index,profile] of group.entries()){
      const anchor=stops[index%stops.length];
      const pos=findStand(district,anchor.x,anchor.z,index,this.entries);
      if(!pos)continue;
      const [x,y,z]=pos;
      const p:Point={key:'guest-'+profile.id,zh:profile.zh,en:profile.en,x,z,kind:'poi'};
      this.entries.push({profile,x,y,z,p,anchor:anchor.p,near:false});
    }
  }
  label(e:Resident){return journal(this.district.life).known[e.profile.id]?l(e.profile.zh,e.profile.en):l('未知访客','Unknown visitor');}
  markers(){return this.entries.map(e=>({key:e.p.key,x:e.x,z:e.z,label:this.label(e)+' · '+l(e.anchor.zh,e.anchor.en),known:!!journal(this.district.life).known[e.profile.id]}));}
  update(){
    const {a,scene}=this.district,[x,y,z]=a.s.position;
    let closest:Resident|undefined,best=3.4;
    for(const [i,e] of this.entries.entries()){
      const d=Math.hypot(e.x-x,e.z-z);
      if(d>170){e.model?.dispose();e.model=undefined;continue;}
      const near=d<(e.near?40:32);
      if(!e.model||e.near!==near){
        e.model?.dispose();e.near=near;
        e.model=createPersonModel(atlasActor(e.profile,personById.get(e.profile.id)),near?'near':'far');
        e.model.group.position.set(e.x,e.y,e.z);e.model.group.rotation.y=i*1.7;scene.add(e.model.group);
      }
      const talking=a.game.people.panel.talking===e.profile.id;
      if(d<7)e.model.group.rotation.y=Math.atan2(x-e.x,z-e.z);
      e.model.pose(talking?'talk':'ambient',a.time+i*2.7);
      if(d<best&&Math.abs(y-e.y)<2.5){closest=e;best=d;}
    }
    if(!closest)return;
    const e=closest,p=e.profile;
    return {id:e.p.key,position:[e.x,e.y,e.z],radius:3.4,
      promptAnchor:()=>[e.x,e.y+(e.model?.height??1.77)+.09,e.z],
      prompt:()=>({title:this.label(e),sub:l('按 F 或点按交谈','Press F or tap to talk')}),act:()=>{
      const first=meetAtlasPerson(this.district.life,p.id,beijingDay());
      if(first){
        a.game.life.refresh(a.save.data.life);
        a.game.ui.toast(l('初识 '+p.zh+' · 贝壳 +3','Met '+p.en+' · shells +3'));
      }
      a.save.write();a.game.people.panel.atlasDetail(p);
    }};
  }
  dispose(){for(const e of this.entries)e.model?.dispose();}
}
