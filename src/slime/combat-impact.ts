import * as T from 'three';
import {elements} from './elements';
import type {AttackSource} from './element-combat';
import type {ReactionKind} from './skills';
import type {Vec} from './types';
import type {CollisionWorld} from './world';

export type ImpactWeight = 'cast'|'contact'|'heavy'|'reaction'|'break'|'execute';
export type CombatCue = {weight:ImpactWeight; element:number; source?:AttackSource; reaction?:ReactionKind};
const weights:Record<ImpactWeight,{priority:number;kick:number;hold:number;radius:number}> = {
  cast:{priority:0,kick:.023,hold:0,radius:0},
  contact:{priority:1,kick:.063,hold:0,radius:.28},
  heavy:{priority:2,kick:.126,hold:.035,radius:.47},
  reaction:{priority:3,kick:.155,hold:.035,radius:.57},
  break:{priority:4,kick:.204,hold:.06,radius:.75},
  execute:{priority:5,kick:.235,hold:.06,radius:.92},
};

export const impactWeight = (source?:AttackSource):ImpactWeight =>
  source?.kind==='basic'&&source.step===3||source?.kind==='skill'&&source.slot!=='E'?'heavy':'contact';

interface Burst {object:T.Group; rays:T.Mesh[]; material:T.MeshBasicMaterial; age:number; hold:number; radius:number; target?:number}

export class CombatImpact {
  private readonly reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  private readonly touch=typeof matchMedia==='function'?matchMedia('(any-pointer: coarse)'):{matches:false};
  private readonly geometry=new T.OctahedronGeometry(1,0);
  private readonly bursts:Burst[]=[];
  private readonly beats=new Map<number,{time:number;priority:number}>();
  private readonly firstSkillHit=new Map<number,number>();
  private readonly position=new T.Vector3();
  private readonly orientation=new T.Quaternion();
  private readonly offset=new T.Vector3();
  private readonly side=new T.Vector3();
  private time=0;
  private kick=0;
  private kickTime=-10;
  private kickPoint?:Vec;
  private sign=1;
  private lastSound=-10;
  private pending?:CombatCue;
  private pendingCast?:CombatCue;
  constructor(private scene:T.Scene, private sound?:(cue:CombatCue)=>void) {}

  cast(element:number, source:AttackSource) {
    this.pendingCast={weight:'cast',element,source};
    this.accent(this.pendingCast);
  }

  hit(weight:ImpactWeight, element:number, point:Vec, source?:AttackSource, target?:number, reaction?:ReactionKind) {
    if (source?.kind==='skill' && source.slot!=='E') {
      const first=this.firstSkillHit.get(source.batch);
      if (first===undefined) this.firstSkillHit.set(source.batch,this.time);
      else if (weight==='heavy' && first<this.time) weight='contact';
    }
    const spec=weights[weight];
    let burst=target===undefined?undefined:this.bursts.find(b=>b.age===0&&b.target===target);
    burst??=this.bursts.find(b=>b.age>=.23);
    if (!burst && this.bursts.length<12) burst=this.makeBurst();
    if (burst) {
      burst.age=0;burst.target=target;burst.radius=spec.radius;
      burst.hold=this.reduced.matches?0:spec.hold;
      burst.object.visible=true;burst.object.position.fromArray(point);
      burst.object.rotation.set(.26,((source?.batch??0)%13)*.47,.21);
      burst.material.color.set(weight==='break'||weight==='execute'?'#ffe3a3':element===4?'#d1a3ff':elements[element].rim);
      this.pose(burst);
    }
    // Later pulses retain damage and impact cues. A stronger event can still take over this beat.
    if (source && weight!=='break' && weight!=='execute') {
      const previous=this.beats.get(source.batch);
      if (previous && this.time-previous.time<.35 && previous.priority>=spec.priority) return weight;
      this.beats.set(source.batch,{time:this.time,priority:spec.priority});
    }
    this.accent({weight,element,source,reaction},point);
    return weight;
  }

  holding(target:number) { return !this.reduced.matches && this.bursts.some(b=>b.target===target&&b.age<b.hold); }

  step(dt:number) {
    this.time+=dt;
    for (const [batch,seen] of this.beats) if (this.time-seen.time>1) this.beats.delete(batch);
    for (const [batch,first] of this.firstSkillHit) if (this.time-first>10) this.firstSkillHit.delete(batch);
    for (const b of this.bursts) {
      if (b.age>=.23) continue;
      b.age+=dt;
      if (this.reduced.matches) b.hold=0;
      if (b.age>=.23) b.object.visible=false;
      else this.pose(b);
    }
  }

  render(camera:T.Camera, world:CollisionWorld, draw:()=>void, steady=false) {
    const cue=this.pending;
    this.pending=undefined;
    const cast=this.pendingCast;
    this.pendingCast=undefined;
    if(cast)this.sound?.(cast);
    if (cue && cue.weight!=='cast' && (this.time-this.lastSound>=.065 || weights[cue.weight].priority>=4)) {
      this.sound?.(cue);
      this.lastSound=this.time;
    }
    if (this.reduced.matches || steady) {this.kick=0;draw();return;}
    const age=this.time-this.kickTime;
    if (age>=.19 || this.kick<=0) {draw();return;}
    const force=this.kick*(1-age/.19)**2*(this.touch.matches?.65:1);
    this.position.copy(camera.position);this.orientation.copy(camera.quaternion);
    if (this.kickPoint) {
      this.side.set(1,0,0).applyQuaternion(camera.quaternion);
      this.offset.fromArray(this.kickPoint).sub(camera.position);
      const side=this.side.dot(this.offset);
      if (Math.abs(side)>.035) this.sign=side>0?-1:1;
    }
    this.offset.set(this.sign*Math.cos(age*47)*force,Math.sin(age*68)*force*.44,0).applyQuaternion(camera.quaternion);
    this.side.copy(camera.position).add(this.offset);
    const obstruction=world.cast(camera.position.toArray(),this.side.toArray(),.035);
    camera.position.addScaledVector(this.offset,obstruction?Math.max(0,obstruction.t-.08):1);
    camera.rotateZ(this.sign*Math.cos(age*41)*force*.085);
    camera.updateMatrixWorld();
    try {draw();} finally {
      camera.position.copy(this.position);camera.quaternion.copy(this.orientation);camera.updateMatrixWorld();
    }
  }

  clear() {
    this.kick=0;this.pending=undefined;this.pendingCast=undefined;this.lastSound=-10;this.beats.clear();
    for (const b of this.bursts) {b.age=1;b.object.visible=false;}
  }

  dispose() {
    for (const b of this.bursts) {b.object.removeFromParent();b.material.dispose();}
    this.geometry.dispose();
  }

  private accent(cue:CombatCue,point?:Vec) {
    const spec=weights[cue.weight];
    if (this.pending && weights[this.pending.weight].priority>spec.priority) return;
    this.pending=cue;
    const kick=cue.weight==='cast'&&cue.source?.kind==='skill'?(cue.source.slot==='Q'?.055:.034):spec.kick;
    if (!this.reduced.matches && (this.time-this.kickTime>.10 || this.kick<kick)) {
      this.kick=kick;this.kickTime=this.time;this.kickPoint=point;
      this.sign=(cue.source?.batch??0)%2?1:-1;
    }
  }

  private makeBurst() {
    const object=new T.Group();object.name='confirmed-element-impact-fx';
    const material=new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false});
    const rays=Array.from({length:5},()=>{
      const ray=new T.Mesh(this.geometry,material);ray.layers.set(1);object.add(ray);return ray;
    });
    const burst={object,rays,material,age:1,hold:0,radius:0};
    this.scene.add(object);this.bursts.push(burst);return burst;
  }

  private pose(b:Burst) {
    const age=Math.max(0,b.age-b.hold),progress=age/(.23-b.hold);
    b.material.opacity=(this.reduced.matches?.72:.96)*(1-progress);
    for (const [i,ray] of b.rays.entries()) {
      const angle=i*Math.PI*2/b.rays.length;
      const radius=b.radius*(this.reduced.matches?.42:.34+.9*progress);
      ray.position.set(Math.cos(angle)*radius,Math.sin(angle)*radius,(i%2-.5)*radius*.28);
      ray.rotation.z=angle-Math.PI/2;
      ray.scale.set(b.radius*.12,b.radius*(.29-.13*progress),b.radius*.095);
    }
  }
}
