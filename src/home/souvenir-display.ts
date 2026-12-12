import {shadowLamp} from '../world-atlas/china/theatre';
import * as T from 'three';
import {slotKeys,onDisplay} from '../world-atlas/goods/display';
import {makeSpecialty,disposeSpecialty} from '../world-atlas/goods/model';
import type {LifeData} from '../life/state';
import {HOUSE} from './ninglu-layout';
import {lightSurface} from './lantern-light';
import type {Box} from '../slime/types';

export class SouvenirDisplay {
  readonly group=new T.Group();
  readonly collider:Box;
  private models:(T.Group|undefined)[]=[];
  private stamps=[-1,-1,-1];
  private player=new T.Group();
  constructor(){
    const x=3*HOUSE.scale,z=5*HOUSE.scale,top=.64;
    this.group.name='courtyard-souvenir-display';this.group.position.set(x,0,z);
    const wood=new T.MeshStandardMaterial({color:0xa58158,roughness:.76});
    lightSurface(wood);
    const beam=(xx:number,y:number,zz:number,w:number,h:number,d:number)=>{
      const part=new T.Mesh(new T.BoxGeometry(w,h,d),wood);
      part.position.set(xx,y,zz);part.castShadow=part.receiveShadow=true;this.group.add(part);
    };
    for(const k of [-1,1])for(const j of [-1,1])beam(k*.83,.30,j*.18,.09,.60,.09);
    beam(0,top-.034,0,2.04,.068,.57);
    this.player.position.set(0,.82,-.51);this.group.add(this.player);
    const body=new T.Mesh(new T.BoxGeometry(.62,.4,.19),new T.MeshStandardMaterial({color:0x265657}));
    this.player.add(body);
    for(const side of [-1,1]){
      const reel=new T.Mesh(new T.TorusGeometry(.09,.018,6,24),new T.MeshStandardMaterial({color:0xffca6b}));
      reel.position.set(.135*side,0,.106);this.player.add(reel);
    }
    const stand=new T.Mesh(new T.BoxGeometry(.74,.62,.34),wood);
    stand.position.set(0,-.51,-.06);this.player.add(stand);
    this.player.visible=false;
    this.collider={name:'Courtyard souvenir display',min:[HOUSE.x+x-1.02,HOUSE.y,HOUSE.z+z-.285],max:[HOUSE.x+x+1.02,HOUSE.y+top,HOUSE.z+z+.285],camera:false};
  }
  private theatre?:ReturnType<typeof shadowLamp>;
  sync(life:LifeData){
    this.player.visible=!!life.records.ninthDeck;
    if(life.records['shadow-lamp']){
      if(!this.theatre){
        this.theatre=shadowLamp();
        const lamp=this.theatre.group;lamp.position.set(0,1.83,0);lamp.scale.setScalar(.52);this.group.add(lamp);
      }
      this.theatre.update(performance.now()/1000);
    }
    if(slotKeys.every((key,i)=>(life.records[key]??0)===this.stamps[i]))return;
    this.stamps=slotKeys.map(key=>life.records[key]??0);
    onDisplay(life).forEach((it,i)=>{
      const old=this.models[i];if(it?.id===old?.name)return;
      if(old)disposeSpecialty(old);
      if(!it){this.models[i]=undefined;return;}
      const model=makeSpecialty(it);
      for(const part of model.children)if(part instanceof T.Mesh)lightSurface(part.material);
      model.scale.setScalar(.51);model.position.set((i-1)*.66,.644,0);this.group.add(model);this.models[i]=model;
    });
  }
}
