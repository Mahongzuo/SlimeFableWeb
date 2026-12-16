import * as T from 'three';
import {OriginalEffects} from '../../magic/original-effects.js';
import {Combat,isSelfSkill} from '../../slime/combat';
import type {SlimeCharacter} from '../../slime/character';
import {elements,combos} from '../../slime/elements';
import {SkillRuntime,SKILL_KITS,type SkillDef,type SkillSlot} from '../../slime/skills';
import {SkillVfxSystem,type SkillEffectCallbacks} from '../../slime/skill-vfx';
import {SlashVfxSystem} from '../../slime/slash-vfx';
import {clamp,type Vec} from '../../slime/types';
import {createPersonModel} from './model';
import type {DuelStage} from './duel-stage';
import {cutConnects,duelHealth,nextDuelSkill} from './duel-rules';

type Windup={slot:SkillSlot|'basic';remaining:number;duration:number;aim:Vec;origin:Vec;forward:Vec};
type Burst={def:SkillDef;age:number;hits:number;center:Vec;end:Vec};
export class DuelOpponent {
  readonly skills=new SkillRuntime();
  readonly combat=new Combat([[0,0,0]],false);
  readonly model:ReturnType<typeof createPersonModel>;
  private effects:SkillVfxSystem;
  private slashes:SlashVfxSystem;
  private original?:OriginalEffects;
  private warning:T.Mesh;
  private cutLine:T.Mesh;
  private shadow:T.Mesh;
  private steerCam=new T.PerspectiveCamera(58,1,.04,100);
  private warningMat:T.MeshBasicMaterial;
  private clock=0;
  private turn=0;
  private cooldown=1.65;
  private castUntil=0;
  private dodge=0;
  private seenHits=0;
  private cast?:Windup;
  private burst?:Burst;
  private events:SkillEffectCallbacks;
  action='准备';
  frozenUntil=0;
  constructor(private stage:DuelStage,private actor:SlimeCharacter,person:Parameters<typeof createPersonModel>[0],readonly element:number){
    this.model=createPersonModel(person);
    stage.scene.add(this.model.group);
    this.model.group.position.fromArray(this.target.position);
    const shade=new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p;void main(){float a=1.-smoothstep(.08,1.,dot(p,p));gl_FragColor=vec4(.10,.12,.12,a*.27);}'});
    this.shadow=new T.Mesh(new T.PlaneGeometry(1.04,.62),shade);
    this.shadow.rotation.x=-Math.PI/2;this.shadow.position.set(this.target.position[0],.016,this.target.position[2]);
    stage.scene.add(this.shadow);
    this.combat.targets[0].health=this.combat.targets[0].maxHealth=duelHealth;
    this.effects=new SkillVfxSystem(stage);
    this.slashes=new SlashVfxSystem(stage);
    let evaded=false;
    actor.onDashStart=()=>{evaded=false};
    this.combat.resolveDefense=()=>{
      if(!actor.isDashing)return;
      if(!evaded){evaded=true;actor.resonance?.ready();}
      return false;
    };
    this.combat.blocked=(a,b)=>actor.combat.blocked(a,b);
    this.combat.onSwingStart=ev=>this.slashes.playSwing(element,ev.comboIndex,this.target.position,ev.forward,ev.duration);
    this.warningMat=new T.MeshBasicMaterial({color:elements[element].rim,side:T.DoubleSide,transparent:true,opacity:.82,depthWrite:false});
    this.warning=new T.Mesh(new T.RingGeometry(.94,1,56),this.warningMat);
    this.warning.rotation.x=-Math.PI/2;
    this.cutLine=new T.Mesh(new T.BoxGeometry(1,.035,1),this.warningMat);
    this.warning.visible=this.cutLine.visible=false;stage.scene.add(this.warning,this.cutLine);
    this.events={
      getTargetPositions:()=>[actor.position],
      sampleTerrain:(x,z)=>actor.world.terrain(x,z),
      blocked:(a,b)=>actor.combat.blocked(a,b),
      castWall:(a,b)=>actor.world.cast(a,b,.02)?.point,
      onSkillHitArea:(at,def)=>this.area(at,def),
      onSpawnBurst:(at,el,n,spread)=>this.slashes.spawnBurst(at,el,n,spread),
    };
  }
  get target(){return this.actor.combat.targets[0];}
  get player(){return this.combat.targets[0];}
  private area(at:Vec,def:SkillDef){
    if(this.player.health<=0||this.target.health<=0)return;
    this.player.position=this.actor.position;
    this.combat.hitTargetsInRadius(at,def.radius,this.element,def.damage,this.clock,()=>{
      this.actor.setMood('Surprised',.3,80);
      if(def.archetype==='time_stop')this.frozenUntil=this.clock+(def.duration??2.5);
      if(def.archetype==='twister'||def.archetype==='singularity'){
        const p=this.actor.position;
        const pull:Vec=[(at[0]-p[0])*.17,0,(at[2]-p[2])*.17];
        this.actor.position=this.actor.world.moveCapsule(p,pull,.25,.65).position;
      }
      if(def.knockback){
        const p=this.actor.position,src=this.target.position;
        const dx=p[0]-src[0],dz=p[2]-src[2],dist=Math.hypot(dx,dz)||1;
        const travel=Math.min(1.1,def.knockback*.18);
        this.actor.position=this.actor.world.moveCapsule(p,[dx/dist*travel,0,dz/dist*travel],.25,.65).position;
      }
    },true);
  }
  private moved(dx:number,dz:number){
    const p=this.target.position;
    const next=this.actor.world.moveCapsule(p,[dx,0,dz],.32,1.65).position;
    next[0]=clamp(next[0],-10.8,10.8);next[2]=clamp(next[2],-10.8,10.8);next[1]=0;
    this.target.position=next;
  }
  private windup(slot:Windup['slot'],forward:Vec){
    const origin:Vec=[...this.target.position],aim:Vec=[...this.actor.position];aim[1]=0;
    const def=slot==='basic'?null:SKILL_KITS[this.element][slot];
    if(def&&isSelfSkill(def)){aim[0]=origin[0];aim[2]=origin[2];}
    const duration=slot==='basic'?.38:slot==='Q'?1.2:.64;
    this.cast={slot,duration,remaining:duration,origin,aim,forward};
    this.warning.position.set(aim[0],.035,aim[2]);
    this.warning.scale.setScalar(def?Math.max(.65,def.radius):.7);
    this.action=def?.name??combos[this.element][(this.combat.index+1)%4].name;
    this.warning.visible=true;
    if(def?.archetype==='cleave')this.showCut(origin,forward,def.range);
  }
  private showCut(start:Vec,dir:Vec,range:number){
    this.cutLine.position.set(start[0]+dir[0]*range*.5,.055,start[2]+dir[2]*range*.5);
    this.cutLine.scale.set(.32,1,range);this.cutLine.rotation.y=Math.atan2(dir[0],dir[2]);this.cutLine.visible=true;
  }
  private release(cast:Windup){
    this.cast=undefined;this.warning.visible=false;
    if(cast.slot==='basic'){
      this.combat.attack(this.element,cast.forward);this.skills.addEnergy(4);this.cooldown=.77;return;
    }
    const def=this.skills.cast(this.element,cast.slot);
    if(!def)return;
    this.turn=({E:1,R:2,Q:0})[cast.slot];this.cooldown=1.15;this.castUntil=this.clock+.48;
    if(def.slot==='Q'&&this.element!==3){
      if(!this.original){
        const foe=this;
        this.original=new OriginalEffects({ctx:{scene:this.stage.scene,camera:this.steerCam,renderer:this.stage.renderer},world:this.actor.world,get position(){return foe.target.position;}},undefined,this.stage.opponentSpellLight);
      }
      this.original.start(this.element,new T.Vector3(...cast.aim));
      this.burst={def,age:0,hits:0,center:[...cast.aim],end:cast.origin.map((v,i)=>v+cast.forward[i]*def.range) as Vec};
      if(this.element===0){
        this.area(cast.origin,def);this.burst.hits++;
        // A world-space water shell marks the frozen area even while the player's own screen spell is active.
        this.effects.triggerSkill({...def,archetype:'dome'},cast.origin,cast.forward,{...this.events,onSkillHitArea:()=>{}});
      }
      return;
    }
    if(def.archetype==='dash')this.moved(cast.forward[0]*def.dashDist!,cast.forward[2]*def.dashDist!);
    this.effects.triggerSkill(def,cast.origin,cast.forward,this.events,cast.aim,this.target.position);
  }
  private tickBurst(dt:number){
    if(!this.original)return;
    this.original.update(dt);
    const b=this.burst;if(!b)return;
    b.age+=dt;
    const def=b.def,p=this.actor.position,at=b.center;
    if(this.element===1||this.element===4){
      if(this.element===1&&b.age<1.4){
        const f=1-Math.exp(-1.6*dt);at[0]+=(p[0]-at[0])*f;at[2]+=(p[2]-at[2])*f;
        this.original.steer(new T.Vector3(...at),dt);
      }
      const n=def.multiHits??3,first=this.element===1?1.45:.3;
      if(b.hits<n&&b.age>=first+.48*b.hits){
        const dmg=Math.round(def.damage*(b.hits+1)/n)-Math.round(def.damage*b.hits/n);
        this.area(at,{...def,damage:dmg});b.hits++;
        if(b.hits===n)this.original.release();
      }
    }else if(this.element===2&&!b.hits&&this.original.blast.phase==='boom'){this.area(at,def);b.hits++;}
    else if(this.element===5&&!b.hits&&b.age>=.24){
      if(cutConnects(this.target.position,b.end,p))this.area(p,{...def,radius:.65});
      this.slashes.playSwing(5,3,this.target.position,[Math.sin(this.model.group.rotation.y),0,Math.cos(this.model.group.rotation.y)],.4);
      this.cutLine.visible=false;b.hits++;
    }
    const duration=this.element===2?6:this.element===0?2.5:4.2;
    if(b.age>duration){this.original.cancel();this.burst=undefined;}
  }
  step(dt:number){
    // Hold the rig, ongoing spells, projectiles and the opponent's local clock together.
    if(this.actor.magicFrozen(this.target))return;
    this.clock+=dt;
    const p=this.actor.position,t=this.target;
    this.player.position=p;
    const dx=p[0]-t.position[0],dz=p[2]-t.position[2],dist=Math.hypot(dx,dz)||.001;
    const fwd:Vec=[dx/dist,0,dz/dist];
    this.steerCam.position.set(t.position[0],1.65,t.position[2]);
    this.steerCam.lookAt(p[0],p[1]+.45,p[2]);this.steerCam.updateMatrixWorld();
    this.effects.update(dt,this.events);this.slashes.update(dt,this.clock,t.position);
    this.tickBurst(dt);
    this.skills.step(dt);
    this.actor.inputLock=this.frozenUntil>this.clock;
    let pose='idle';
    const holding=this.actor.combatImpact?.holding(t.id);
    if(holding)pose='hit';
    else if(this.player.health>0&&t.health>0){
      this.combat.update(dt,t.position,this.clock,()=>{this.actor.setMood('Surprised',.2,70);});
      this.cooldown-=dt;
      if(t.hits!==this.seenHits){this.seenHits=t.hits;if(t.hits%3===0&&!this.cast)this.dodge=.32;}
      if(this.cast){
        pose='cast';this.cast.remaining-=dt;
        this.warningMat.opacity=.45+.45*Math.abs(Math.sin(this.clock*13));
        if(this.cast.remaining<=0)this.release(this.cast);
      }else if(this.dodge>0&&!this.burst){
        this.dodge-=dt;this.moved(fwd[2]*dt*4.7,-fwd[0]*dt*4.7);pose='run';
      }else if(this.cooldown<=0&&!this.burst){
        const visible=!this.actor.combat.blocked(t.position,p);
        const slot=nextDuelSkill(this.skills,this.element,dist,visible,this.turn);
        if(slot)this.windup(slot,fwd);
        else if(visible&&dist<1.45)this.windup('basic',fwd);
      }
      if(!this.cast&&!this.burst&&!this.combat.active&&this.dodge<=0&&this.clock>this.castUntil&&dist>1.15){
        const travel=Math.min(dist-1.1,dt*2.3);this.moved(fwd[0]*travel,fwd[2]*travel);pose='walk';
      }
      if(this.burst||this.combat.active||this.clock<this.castUntil)pose='cast';
      if(t.hitFlash>.67)pose='hit';
    }
    this.model.group.position.fromArray(t.position);
    this.shadow.position.set(t.position[0],.016,t.position[2]);
    if(!this.cast&&!this.burst)this.model.group.rotation.y=Math.atan2(fwd[0],fwd[2]);
    this.model.pose(pose,this.clock);
    const recoil=t.recoil,tilt=(recoil?.strength??0)*t.hitFlash*.31;
    const yaw=this.model.group.rotation.y,x=recoil?.direction[0]??0,z=recoil?.direction[2]??0;
    this.model.group.rotation.order='YXZ';
    this.model.group.rotation.x=tilt*(z*Math.cos(yaw)+x*Math.sin(yaw));
    this.model.group.rotation.z=-tilt*(x*Math.cos(yaw)-z*Math.sin(yaw));
  }
  dispose(){
    this.stage.opponentSpellLight.intensity=0;
    this.model.group.removeFromParent();this.model.dispose();
    this.effects.dispose();this.slashes.dispose();this.original?.dispose();
    for(const o of [this.warning,this.cutLine]){o.removeFromParent();o.geometry.dispose();}
    this.shadow.removeFromParent();this.shadow.geometry.dispose();this.shadow.material.dispose();
    this.warningMat.dispose();
  }
}
