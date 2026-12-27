import * as T from 'three';
import type {SlimeCharacter} from '../../slime/character';
import type {LifeData,PlacedProp} from '../../life/state';
import type {HomeBuilder} from '../builder';
import {lakeEdge} from '../../world/map';
import {Tabby} from './cat';
import {Fireflies} from './lights';
import {Otters} from './ice';
import {Bath,bathKey} from './bath';
import {Press,catHabitat} from './rules';
import {Discovery} from './discovery';

export class AnimalPlay{
  private root=new T.Group();
  private cat?:Tabby;
  private lights?:Fireflies;
  private ice?:Otters;
  private bath?:Bath;
  private spread=new Press();
  private generation=-1;
  private active=false;
  private lastSite?:PlacedProp;
  private scan=0;
  private discovery:Discovery;
  constructor(scene:T.Scene,private s:SlimeCharacter,private life:LifeData,private builder:HomeBuilder,
    camera:T.Camera,save:()=>boolean,quiet:()=>boolean){
    this.root.name='island-animal-play';scene.add(this.root);
    this.discovery=new Discovery(this.root,s,life,camera,save,quiet);
    builder.bathVisit=(site,element)=>{
      const key=bathKey(site.id);
      const setting=element===0?1:element===2?2:this.life.records[key]||2;
      const changed=this.life.records[key]!==setting||builder.quietSpring!==site.id;
      this.life.records[key]=setting;
      this.lastSite=site;this.scan=0;
      builder.quietSpring=site.id;
      return changed;
    };
  }
  get boost(){return this.active?this.ice?.boost??1:1;}
  private reset(){
    this.discovery.hide();
    this.cat?.reset();this.lights?.reset();this.ice?.reset();this.bath?.reset();
    this.lastSite=undefined;this.scan=0;
  }
  hide(){
    this.root.visible=false;this.active=false;this.reset();this.builder.quietSpring='';
    this.spread.read(this.s.keys.has('KeyC'),false);
  }
  update(dt:number,playing:boolean,away:boolean){
    const s=this.s,[x,y,z]=s.position;
    if(away||s.humanoid){if(this.root.visible)this.hide();return;}
    this.root.visible=true;
    if(this.generation!==s.generation){this.generation=s.generation;this.reset();}
    this.active=playing;
    const start=this.spread.read(s.keys.has('KeyC'),this.active);
    // Photo mode, help and menus leave the last composition intact.
    if(!this.active){this.discovery.hide();return;}
    const habitat=catHabitat(x,z);
    if(habitat||this.cat?.group.visible)
      (this.cat??=new Tabby(this.root,s)).update(dt);
    if(habitat||this.lights?.group.visible)
      (this.lights??=new Fireflies(this.root,s)).update(dt,start);
    if(lakeEdge(x,z)<1.17&&s.world.definition.magicFloor)
      (this.ice??=new Otters(this.root,s)).update(dt);
    else if(this.ice?.group.visible)this.ice.reset();
    this.updateBath(dt,x,y,z);
    this.discovery.update(dt,this.cat,this.lights,this.ice,this.bath,this.lastSite);
  }
  private updateBath(dt:number,x:number,y:number,z:number){
    const home=this.life.home;
    if(!home||!home.hotSpringUntil||home.hotSpringUntil<=Date.now()){
      if(this.bath?.group.visible)this.bath.reset();
      this.builder.quietSpring='';this.lastSite=undefined;return;
    }
    this.scan-=dt;
    if(this.scan<=0){
      this.scan=.25;
      let nearest:PlacedProp|undefined,range=9;
      for(const p of home.placed){
        if(p.itemId!=='poi-hotspring'||!this.life.records[bathKey(p.id)])continue;
        const r=Math.hypot(p.x-x,p.z-z,p.y-y);
        if(r<range){nearest=p;range=r;}
      }
      this.lastSite=nearest;
      if(!nearest||range>Math.max(3.6,nearest.scale*2.1))this.builder.quietSpring='';
      else if(range<1.75*nearest.scale)this.builder.quietSpring=nearest.id;
    }
    if(this.lastSite)(this.bath??=new Bath(this.root,this.s,this.life,this.builder.ranch)).update(dt,this.lastSite);
    else if(this.bath?.group.visible)this.bath.reset();
  }
}
