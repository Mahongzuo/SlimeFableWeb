import * as T from 'three';
import type {HarborAngling} from '../angling';
import {anglingFish,disposeFish} from '../angling-fish';

/** The tip is attached to the posed hand. The float has its own cast, wait and retrieve cycle. */
export class CompanionRod{
  readonly rod=new T.Group();
  private bamboo=new T.Mesh(new T.CylinderGeometry(.012,.027,1.55,7),new T.MeshStandardMaterial({color:0xb28151}));
  private line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xfcf1cd,transparent:true,opacity:.82}));
  private float=new T.Mesh(new T.SphereGeometry(.06,8,6),new T.MeshStandardMaterial({color:0xf19a47}));
  private tip=new T.Vector3();private end=new T.Vector3();
  private direction=new T.Vector3();private up=new T.Vector3(0,1,0);private rotation=new T.Quaternion();
  private age=0;
  private catchFish=anglingFish('fish-perch',false);
  constructor(scene:T.Scene,hand:T.Object3D){
    this.bamboo.position.y=.775;this.rod.add(this.bamboo);hand.add(this.rod);
    this.line.geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(9),3));
    this.line.frustumCulled=false;scene.add(this.line,this.float);this.float.scale.y=1.8;
    for(const part of [this.bamboo,this.line,this.float])part.layers.set(3);
    this.catchFish.traverse(o=>o.layers.set(3));this.catchFish.scale.setScalar(.31);
    this.catchFish.visible=false;scene.add(this.catchFish);
  }
  update(dt:number,angling:HarborAngling,at:T.Vector3){
    const site=angling.site;if(!site)return;
    this.age+=dt;
    const cycle=this.age%8.6,casting=Math.min(1,cycle/1.15),reel=Math.max(0,(cycle-6.5)/2.1);
    const [dx,dz]=site.direction;
    this.direction.set(dx*(.75+.25*casting),.55+.8*reel+.6*Math.sin(casting*Math.PI),dz*(.75+.25*casting)).normalize();
    this.rod.parent!.getWorldQuaternion(this.rotation).invert();
    this.rod.quaternion.setFromUnitVectors(this.up,this.direction).premultiply(this.rotation);
    this.tip.set(0,1.55,0);this.rod.localToWorld(this.tip);
    const length=1+4.2*casting*(1-reel);
    this.end.set(at.x+dx*length,0,at.z+dz*length);
    this.end.y=site.level(this.end.x,this.end.z)+.055+.025*Math.sin(this.age*5)+.8*Math.sin(Math.PI*casting);
    this.catchFish.visible=reel>.5;
    if(this.catchFish.visible){
      this.end.y=T.MathUtils.lerp(this.end.y,this.tip.y-.34,(reel-.5)*2);
      this.catchFish.position.copy(this.end);this.catchFish.position.y-=.13;
      this.catchFish.rotation.set(.13*Math.sin(this.age*18),Math.atan2(-dz,dx),1.2);
    }
    const pos=this.line.geometry.getAttribute('position');
    pos.setXYZ(0,this.tip.x,this.tip.y,this.tip.z);pos.setXYZ(1,(this.tip.x+this.end.x)/2,(this.tip.y+this.end.y)/2-.10,(this.tip.z+this.end.z)/2);pos.setXYZ(2,this.end.x,this.end.y,this.end.z);pos.needsUpdate=true;
    this.float.position.copy(this.end);
  }
  dispose(){disposeFish(this.catchFish);for(const o of [this.bamboo,this.line,this.float]){o.geometry.dispose();o.material.dispose();o.removeFromParent();}this.rod.removeFromParent();}
}
