import * as T from 'three';
import {LAKE,inland} from '../../world/map';
import {Guest,Glints} from './art';
import {clamp,smooth,arc} from '../duck-hop/stage';
import type {Vec} from '../../slime/types';
import {meadowPhoto} from './notebook';

function bead(parent:T.Object3D,r:number,color:number,x=0,y=0,z=0){
  const m=new T.Mesh(new T.SphereGeometry(r,20,12),new T.MeshStandardMaterial({color,roughness:.3}));
  m.position.set(x,y,z);parent.add(m);return m;
}

// A print clipped to the existing post beside the path. The inset paper, image
// and enamel lightning pin sit on separate surfaces with distinct thickness.
export function parkPrint(root:T.Group){
  const group=new T.Group();root.add(group);
  group.position.set(-1,inland(-1,56)+1.26,56);
  group.rotation.set(0,1.32,-.065,'YXZ');
  group.scale.setScalar(1.18);
  const board=new T.Mesh(new T.BoxGeometry(.96,.66,.048),new T.MeshStandardMaterial({color:0xffefd2}));
  board.position.set(0,0,.158);group.add(board);
  const map=new T.TextureLoader().load(meadowPhoto);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const pic=new T.Mesh(new T.PlaneGeometry(.876,.5256),new T.MeshBasicMaterial({map,toneMapped:false}));
  pic.position.set(0,.022,.186);group.add(pic);
  const pin=bead(group,.102,0x6337bb,.37,.254,.205);pin.scale.z=.42;
  const bolt=new T.Shape();
  bolt.moveTo(.02,.077);bolt.lineTo(-.045,-.009);bolt.lineTo(-.005,-.009);
  bolt.lineTo(-.021,-.074);bolt.lineTo(.048,.014);bolt.lineTo(.003,.014);bolt.closePath();
  const enamel=new T.Mesh(new T.ShapeGeometry(bolt),new T.MeshBasicMaterial({color:0xffea75}));
  enamel.position.set(.37,.254,.251);group.add(enamel);
  return group;
}

class KittenPlay{
  private slime:T.Mesh;
  private ball:T.Mesh;
  constructor(parent:T.Group){
    this.slime=bead(parent,.264,0x5acfd6);
    this.ball=bead(parent,.154,0x7fe3e7);
    for(const x of [-.081,.081]){
      const eye=bead(this.slime,.031,0x23303f,x,.016,.246);eye.scale.y=1.38;
      bead(this.slime,.011,0xffffff,x+.006,.03,.274);
    }
    bead(this.slime,.035,0xdffffa,-.075,.17,.187);
  }
  play(near:Vec,t:number){
    const [x,y,z]=near;
    const extend=smooth(clamp((t-.28)/.76))*(1-smooth(clamp((t-1.85)/.49)));
    const start:Vec=[x+1.52,y+.22,z+.46],end:Vec=[x+.54,y+.18,z+.47];
    const look=arc(start,end,extend,.27);
    const squash=.08*Math.sin(t*9)+.11*extend;
    this.slime.position.fromArray(start);
    this.slime.position.y+=.15*Math.sin(Math.PI*clamp((t-2.27)/.55))-.22*squash;
    this.slime.rotation.y=-1;
    const grow=smooth(clamp(t*4))*smooth(clamp((2.98-t)*2.5));
    this.slime.scale.set(1+squash,.82-squash,1+squash).multiplyScalar(grow);
    this.ball.position.fromArray(look);this.ball.scale.setScalar(smooth(clamp(extend*4)));
    return look;
  }
}

class Slip{
  readonly visitor:Guest;
  private sheet:T.Mesh;
  constructor(parent:T.Group){
    this.visitor=new Guest(parent,'otter',1.05);
    this.sheet=new T.Mesh(new T.CylinderGeometry(.73,.68,.13,9),new T.MeshStandardMaterial({
      color:0xb6f6ff,roughness:.18,emissive:0x174154,flatShading:true}));
    parent.add(this.sheet);
  }
  play(origin:Vec,p:Vec,t:number,dt:number,flock:Glints){
    const [x,y,z]=origin;
    const u=smooth(clamp((t-.35)/1.21)),fall=clamp((t-1.37)/.53);
    this.sheet.position.set(x-.52,y+.007,z);
    this.sheet.scale.set(1.22,1,.76).multiplyScalar(smooth(clamp(t*4))*smooth(clamp((3.7-t)*2)));
    const splash=Math.sin(fall*Math.PI);
    const at:Vec=[x-1.02+u*1.8,y+.08-fall*.21+.17*splash+.012*Math.sin(t*6),z];
    this.visitor.show(at,t>1.75?p:[x+2,y,z],t>1.72?'swim':'float',dt,.13*splash,.4*splash);
    if(t>2.95)this.visitor.body.position.y-=smooth(clamp((t-2.95)/.75))*.72;
    for(let i=0;i<18;i++){
      const h=clamp((t-1.74-.055*(i%4))/.69);
      if(h>0&&h<1)flock.dot(x+.77+.55*h*Math.sin(i*7),LAKE.level+.05+1.57*h*(1-h),z+.53*h*Math.cos(i*7),.14*(1-h),0x90e9ff);
    }
  }
}

export class Demonstrations{
  readonly root=new T.Group();
  private cats=new T.Group();
  private ice=new T.Group();
  private pair?:KittenPlay;
  private slip?:Slip;
  private points:Glints;
  constructor(parent:T.Group){
    this.root.name='island-demonstrations';
    this.root.add(this.cats,this.ice);parent.add(this.root);
    this.points=new Glints(this.root,80);this.clear();
  }
  clear(){
    this.cats.visible=this.ice.visible=this.root.visible=false;
    this.points.flush();
  }
  prepareOtter(){
    this.slip??=new Slip(this.ice);
    return this.slip.visitor.body.children.length>0;
  }
  cat(near:Vec,t:number){
    this.root.visible=this.cats.visible=true;
    this.pair??=new KittenPlay(this.cats);
    return this.pair.play(near,t);
  }
  otter(origin:Vec,p:Vec,t:number,dt:number){
    this.root.visible=this.ice.visible=true;
    this.slip!.play(origin,p,t,dt,this.points);this.points.flush();
  }
  circle(p:Vec,time:number,kind:'light'|'lift'|'loop'|'spark'){
    this.root.visible=true;
    const [x,y,z]=p,raised=kind==='lift',loop=kind==='loop',spark=kind==='spark';
    const fade=clamp(time*4)*clamp(((raised||loop?1.3:3.1)-time)*3);
    for(let i=0;i<25;i++){
      const a=i*2.4+time*1.55;
      const drop=smooth(clamp((time-.35)/1.12));
      const r=loop?.27+time*.48:raised?.17:spark?.28+.17*Math.sin(i):.32+.58*drop;
      const h=loop?.068:raised?.27+.78*Math.sin(Math.PI*clamp((time-i*.014)/.94)):
        spark?.77+.25*Math.sin(a*2):.46+(1-drop)*(.76+.29*Math.sin(a*2))+.05*Math.sin(a);
      this.points.dot(x+r*Math.cos(a),y+h,z+r*Math.sin(a),fade*(.15+.07*Math.cos(i+time*4)),
        loop?0x80efff:spark?0xbd8dff:i%3?0xffe566:0xdbffa4);
    }
    this.points.flush();
  }
}
