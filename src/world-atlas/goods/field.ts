import * as T from 'three';
import {specialties,type Specialty} from '../../../content/atlas-goods';
import type {DistrictHome} from '../gameplay/home';
import {tr as l,type Point} from '../core/catalog';
import {available,gather,harvestDay} from './collect';
import {makeSpecialty,disposeSpecialty} from './model';
import {findStand} from './stand';

type Stand={item:Specialty;p:Point;x:number;y:number;z:number;model?:T.Group;display?:T.Group;top?:number};
export class SpecialtyStands{
  readonly entries:Stand[]=[];
  constructor(private district:DistrictHome){
    const {t,residents}=district,anchors=t.sites.filter(s=>s.valid);
    const route=[...anchors.filter(v=>v.p.kind==='main'),...anchors.filter(v=>v.p.kind==='beacon'),...anchors.filter(v=>v.p.kind==='poi')];
    if(!route.length)return;
    const goods=specialties.filter(item=>t.r.id.endsWith('/'+item.region));
    for(const [i,item] of goods.entries()){
      const anchor=route[i%route.length];
      const pos=findStand(district,anchor.x,anchor.z,34+i,[...residents.entries,...this.entries]);
      if(!pos)continue;
      const [x,y,z]=pos;
      const p:Point={key:item.id,zh:item.zh,en:item.en,kind:'poi',x,z};
      this.entries.push({item,p,x,y,z});
    }
  }
  markers(){return this.entries.map(e=>{
    const ready=available(this.district.life,e.item.id);
    const label=l(e.item.zh,e.item.en)+(ready?'':l(' · 明日补货',' · Restocks tomorrow'));
    return {key:e.p.key,x:e.x,z:e.z,label,known:!!this.district.life.dex[e.item.id],goods:true,ready};
  });}
  private mount(e:Stand){
    const group=e.display=new T.Group();group.position.set(e.x,e.y,e.z);
    const base=new T.Mesh(new T.CylinderGeometry(.54,.60,.52,8),new T.MeshStandardMaterial({color:0xb78a60,roughness:.86}));
    base.position.y=.25;group.add(base);
    const board=new T.Mesh(new T.CylinderGeometry(.92,.85,.095,12),new T.MeshStandardMaterial({color:0xcba879,roughness:.75}));
    board.position.y=.553;group.add(board);
    this.district.scene.add(group);
  }
  update(){
    const {a,life}=this.district,[x,y,z]=a.s.position,day=harvestDay();
    let nearest:Stand|undefined,best=3.7;
    for(const e of this.entries){
      const distance=Math.hypot(e.x-x,e.z-z);
      if(distance>155){if(e.display)this.unmount(e);continue;}
      if(!e.display)this.mount(e);
      const ready=available(life,e.item.id,day);
      if(ready&&!e.model){e.model=makeSpecialty(e.item);e.model.position.y=.603;e.model.scale.setScalar(1.08);e.display!.add(e.model);}
      if(!ready&&e.model){disposeSpecialty(e.model);e.model=undefined;}
      if(ready&&distance<best&&Math.abs(y-e.y)<2.6){best=distance;nearest=e;}
    }
    if(!nearest)return;
    const e=nearest,it=e.item;
    e.top??=new T.Box3().setFromObject(e.display!).max.y;
    return {id:it.id,position:[e.x,e.y,e.z],radius:3.7,
      promptAnchor:()=>[e.x,e.top!+.11,e.z],
      prompt:()=>({title:l(it.zh,it.en),sub:l('按 F 或点按收进背包','Press F or tap to collect')}),act:()=>{
      const reward=gather(life,it.id);if(!reward)return;
      if(e.model){disposeSpecialty(e.model);e.model=undefined;}
      a.game.life.refresh(a.save.data.life);a.save.write();
      a.game.ui.toast(l(it.zh+' ×1 已入背包 · 贝壳 +'+reward,it.en+' ×1 collected · +'+reward+' shells'));
    }};
  }
  private unmount(e:Stand){
    if(e.model)disposeSpecialty(e.model);
    if(e.display)disposeSpecialty(e.display);
    e.model=e.display=undefined;
  }
  dispose(){this.entries.forEach(e=>this.unmount(e));}
}
