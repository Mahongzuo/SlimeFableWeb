import * as T from 'three';
import {elements} from './elements';
import type {AttackSource} from './element-combat';
import type {ReactionKind} from './skills';
import type {Vec} from './types';
import type {CollisionWorld} from './world';

export type ImpactWeight = 'cast'|'contact'|'block'|'heavy'|'reaction'|'break'|'execute';
export type CombatCue = {
  weight:ImpactWeight; element:number; source?:AttackSource; reaction?:ReactionKind;
  tide?:import('./tide').TideSound;
  magic?:'channel'|'throw'|'smash'|'fall'|'release';
};
const weights:Record<ImpactWeight,{priority:number;kick:number;hold:number;radius:number}> = {
  cast:{priority:0,kick:.023,hold:0,radius:0},
  contact:{priority:1,kick:.063,hold:0,radius:.28},
  block:{priority:1,kick:.078,hold:0,radius:.38},
  heavy:{priority:2,kick:.155,hold:.045,radius:.58},
  reaction:{priority:3,kick:.155,hold:.035,radius:.57},
  break:{priority:4,kick:.215,hold:.065,radius:.82},
  execute:{priority:5,kick:.235,hold:.065,radius:.92},
};

export const impactWeight = (source?:AttackSource):ImpactWeight =>
  source?.kind==='basic'&&(source.step===3||source.technique==='counter')||source?.kind==='skill'&&source.slot!=='E'&&source.beat!=='pulse'?'heavy':'contact';

type WindContact = 'slice'|'thrust'|'sweep'|'return'|'pulse';
interface Burst {water?:'jet'|'spray'|'crash'; wind?:WindContact; object:T.Group; rays:T.Mesh[]; material:T.MeshBasicMaterial; age:number; hold:number; radius:number; priority:number; target?:number; batch?:number; surface?:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>}

export class CombatImpact {
  private readonly reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  private readonly touch=typeof matchMedia==='function'?matchMedia('(any-pointer: coarse)'):{matches:false};
  private readonly geometry=new T.OctahedronGeometry(1,0);
  private readonly ring=new T.RingGeometry(.80,1,32);
  private readonly glint=new T.ShapeGeometry(new T.Shape([
    new T.Vector2(0,.78),new T.Vector2(.14,.15),new T.Vector2(.64,0),new T.Vector2(.14,-.15),
    new T.Vector2(0,-.78),new T.Vector2(-.14,-.15),new T.Vector2(-.64,0),new T.Vector2(-.14,.15),
  ]));
  private readonly bursts:Burst[]=[];
  private readonly beats=new Map<number,{time:number;priority:number}>();
  private readonly position=new T.Vector3();
  private readonly orientation=new T.Quaternion();
  private readonly offset=new T.Vector3();
  private readonly side=new T.Vector3();
  private time=0;
  private kick=0;
  private kickTime=-10;
  private kickPoint?:Vec;
  private kickDirection?:Vec;
  private sign=1;
  private lastSound=-10;
  private pending?:CombatCue;
  private pendingCast?:CombatCue;
  constructor(private scene:T.Scene, private sound?:(cue:CombatCue)=>void) {}

  cast(element:number, source:AttackSource) {
    this.pendingCast={weight:'cast',element,source};
    this.accent(this.pendingCast);
  }

  scenery(point:Vec,element:number,strong:boolean,direction:Vec){
    // A cluster of probes or overlapping pulses should read as one tap.
    if(this.bursts.some(b=>b.surface?.visible&&b.age<.12&&
      Math.hypot(b.object.position.x-point[0],b.object.position.y-point[1],b.object.position.z-point[2])<.68))return false;
    this.emit('contact',element,point,{direction,surface:strong?'large':'small'});
    return true;
  }

  hit(weight:ImpactWeight, element:number, point:Vec, source?:AttackSource, target?:number, reaction?:ReactionKind, direction?:Vec) {
    // Interactive props can confirm the very same projectile contact after the sweep.
    if(!source&&target===undefined&&(weight==='contact'||weight==='heavy')&&this.bursts.some(b=>
      b.age===0&&b.surface?.visible&&Math.hypot(b.object.position.x-point[0],b.object.position.y-point[1],b.object.position.z-point[2])<.12))return weight;
    return this.emit(weight,element,point,{source,target,reaction,direction});
  }

  private emit(weight:ImpactWeight,element:number,point:Vec,
    {source,target,reaction,direction,surface}:{source?:AttackSource;target?:number;reaction?:ReactionKind;direction?:Vec;surface?:'small'|'large'}) {
    const spec=weights[weight];
    const finishing=source?.kind==='skill'&&source.beat==='finish';
    let burst=target===undefined?undefined:this.bursts.find(b=>b.age===0&&b.target===target);
    if(burst&&burst.priority>spec.priority)return weight;
    burst??=this.bursts.find(b=>b.age>=.23);
    if (!burst && this.bursts.length<12) burst=this.makeBurst();
    if (burst) {
      burst.age=0;burst.target=target;burst.radius=spec.radius;burst.batch=source?.batch;burst.priority=spec.priority;
      const basic=source?.kind==='basic'?source:undefined;
      const hold=weight==='block'||weight==='break'||!basic?spec.hold:
        basic.technique==='plunge'?.072:basic.technique==='counter'?.052:
        weight==='reaction'?.039:weight==='heavy'?.045:basic.step?.016:.01;
      burst.hold=this.reduced.matches?0:hold;
      burst.object.visible=true;burst.object.position.fromArray(point);
      burst.object.rotation.set(.26,direction?Math.atan2(direction[0],direction[2]):((source?.batch??0)%13)*.47,.21);
      burst.material.color.set(weight==='block'?'#ffd779':weight==='break'||weight==='execute'?'#ffe3a3':element===4?'#d1a3ff':elements[element].rim);
      // Keep guard, break, execution, reactions and scenery legible in their original colours.
      burst.wind=undefined;
      burst.water=undefined;
      if(element===0&&!surface&&(weight==='contact'||weight==='heavy')){
        if(source?.kind==='basic')burst.water=source.step===0?'jet':source.step===3?'crash':'spray';
        if(source?.kind==='skill'&&source.slot!=='Q')burst.water=source.slot==='R'?'crash':'jet';
        if(burst.water)burst.material.color.setRGB(.31,1.03,1.57);
      }
      if(element===1 && !surface && (weight==='contact'||weight==='heavy')){
        if(source?.kind==='basic') burst.wind=source.step===3?'sweep':'slice';
        if(source?.kind==='skill' && source.slot==='E') burst.wind='thrust';
        if(source?.kind==='skill' && source.slot==='R') burst.wind=finishing?'return':'pulse';
        if(burst.wind){
          burst.material.color.setRGB(.39,1.55,1.28);
          burst.object.rotation.z=source?.kind==='basic'?[.31,-.46,1.13,.1][source.step]:-.32;
        }
      }
      if(surface){
        // Use the contact sound and light camera impulse even for a large flash.
        // Scenery has no target, damage, hit stop or energy reward.
        burst.radius=surface==='large'?.62:.44;
        burst.material.color.multiplyScalar(2.6);
        if(!burst.surface){
          const ring=new T.Mesh(this.ring,new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}));
          const glint=new T.Mesh(this.glint,burst.material);
          glint.layers.set(1);glint.rotation.z=.19;ring.add(glint);
          ring.name='scenery-contact';ring.layers.set(1);burst.object.add(ring);burst.surface=ring;
        }
        burst.surface.visible=true;
        burst.surface.material.color.set(elements[element].color).multiplyScalar(.58);
      }else if(burst.surface)burst.surface.visible=false;
      this.pose(burst);
    }
    // Later pulses retain damage and impact cues. A stronger event can still take over this beat.
    if (source && weight!=='break' && weight!=='execute') {
      const previous=this.beats.get(source.batch);
      if (previous && this.time-previous.time<.35 && previous.priority>=spec.priority && !finishing) return weight;
      this.beats.set(source.batch,{time:this.time,priority:spec.priority});
    }
    this.accent({weight,element,source,reaction},point,direction);
    return weight;
  }

  holding(target:number) { return !this.reduced.matches && this.bursts.some(b=>b.target===target&&b.age<b.hold); }
  attackHoldRemaining(source?:AttackSource) {
    if(this.reduced.matches)return 0;
    let remaining=0;
    for(const burst of this.bursts){
      if(!source||burst.batch===source.batch)remaining=Math.max(remaining,burst.hold-burst.age);
    }
    return remaining;
  }

  step(dt:number) {
    this.time+=dt;
    for (const [batch,seen] of this.beats) if (this.time-seen.time>1) this.beats.delete(batch);
    for (const b of this.bursts) {
      if (b.age>=.23) continue;
      b.age+=dt;
      if (this.reduced.matches) b.hold=0;
      if (b.age>=.23) b.object.visible=false;
      else this.pose(b);
    }
  }

  render(camera:T.Camera, world:CollisionWorld, draw:()=>void, steady=false) {
    // Keep the flash legible at grazing angles. The normal scene depth test
    // still occludes it when solid scenery lies between the camera and contact.
    for(const b of this.bursts)if(b.object.visible&&b.surface?.visible)b.object.quaternion.copy(camera.quaternion);
    const cue=this.pending;
    this.pending=undefined;
    const cast=this.pendingCast;
    this.pendingCast=undefined;
    if(cast)this.sound?.(cast);
    if (cue && cue.weight!=='cast' && (this.time-this.lastSound>=.065 || weights[cue.weight].priority>=2)) {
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
      if(this.kickDirection)this.offset.fromArray(this.kickDirection);
      else this.offset.fromArray(this.kickPoint).sub(camera.position);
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
    this.kick=0;this.kickTime=-10;this.pending=undefined;this.pendingCast=undefined;this.lastSound=-10;this.beats.clear();
    for (const b of this.bursts) {b.age=1;b.object.visible=false;}
  }

  dispose() {
    for (const b of this.bursts) {b.object.removeFromParent();b.material.dispose();b.surface?.material.dispose();}
    this.geometry.dispose();this.ring.dispose();this.glint.dispose();
  }

  private accent(cue:CombatCue,point?:Vec,direction?:Vec) {
    const spec=weights[cue.weight];
    if (this.pending && weights[this.pending.weight].priority>spec.priority) return;
    this.pending=cue;
    const kick=cue.weight==='cast'&&cue.source?.kind==='skill'?(cue.source.slot==='Q'?.055:.034):spec.kick;
    if (!this.reduced.matches && (this.time-this.kickTime>.10 || this.kick<kick)) {
      this.kick=kick;this.kickTime=this.time;this.kickPoint=point;this.kickDirection=direction;
      this.sign=(cue.source?.batch??0)%2?1:-1;
    }
  }

  private makeBurst() {
    const object=new T.Group();object.name='confirmed-element-impact-fx';
    const material=new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false});
    const rays=Array.from({length:5},()=>{
      const ray=new T.Mesh(this.geometry,material);ray.layers.set(1);object.add(ray);return ray;
    });
    const burst={object,rays,material,age:1,hold:0,radius:0,priority:0};
    this.scene.add(object);this.bursts.push(burst);return burst;
  }

  private pose(b:Burst) {
    const age=Math.max(0,b.age-b.hold),progress=age/(.23-b.hold);
    b.material.opacity=(this.reduced.matches?.72:.96)*(1-progress);
    if(b.surface?.visible){
      b.surface.scale.setScalar(b.radius*(this.reduced.matches?.47:.29+.66*progress));
      b.surface.material.opacity=1-progress*progress;
    }
    for (const [i,ray] of b.rays.entries()) {
      if(b.water){
        const x=(i-2)*.5, heavy=b.water==='crash', jet=b.water==='jet';
        const size=b.radius*(this.reduced.matches?.55:1)*(heavy?1.24:1);
        const age=progress+.1;
        ray.position.set(size*x*(.24+age),size*age*(2.4-.66*Math.abs(x)-1.98*age),
          size*(jet?-age*1.43:(i%2?-.45:.32)*age));
        ray.rotation.set(jet?-.81:0,0,-x*(.42+age));
        ray.scale.set(size*.095,size*(.37-.23*progress),size*.095);
        continue;
      }
      if(b.wind){
        const heavy=b.wind==='sweep'||b.wind==='return';
        const thrust=b.wind==='thrust';
        const span=b.radius*(this.reduced.matches?.62:1)*(b.wind==='pulse'?.8:1);
        const spread=1-(1-progress)**3;
        // Reuse the five pooled shards. The central cut collapses as the chips separate.
        if(i===0){
          ray.position.set(0,0,0);
          ray.rotation.set(thrust?Math.PI/2:0,0,thrust?0:Math.PI/2);
          ray.scale.set(span*.085,span*(thrust?2.4:1.58)*(1-spread),span*.092);
        }else{
          const sign=i%2?1:-1;
          const distance=span*(.18+spread*(heavy?1.25:.86));
          const slope=i<3?.23:-.46;
          ray.position.set(sign*distance*(thrust?.46:1),slope*distance*sign,thrust?distance*1.27:distance*(i-2)*.17);
          ray.rotation.set(thrust?1.12:0,0,Math.PI/2+slope);
          ray.scale.set(span*.065,span*(.48-.34*progress),span*.062);
        }
        continue;
      }
      ray.rotation.set(0,0,0);
      const angle=i*Math.PI*2/b.rays.length;
      const radius=b.radius*(this.reduced.matches?.42:.34+.9*progress);
      ray.position.set(Math.cos(angle)*radius,Math.sin(angle)*radius,(i%2-.5)*radius*.28);
      ray.rotation.z=angle-Math.PI/2;
      ray.scale.set(b.radius*.12,b.radius*(.29-.13*progress),b.radius*.095);
    }
  }
}
