import * as THREE from 'three';
import type {SlimeCharacter} from '../slime/character';
import type {SkillDef, SkillSlot} from '../slime/skills';
import type {Vec} from '../slime/types';
import {MagicEnvironment, type DistrictMagic} from './environment';
import {OriginalEffects} from './original-effects.js';
import {MagicScreen} from './screen';
import {drawSpellResources, waitForSpellDraws} from './prepare';

type TimeMode = 'idle' | 'frozen' | 'rewind';
type ChannelPhase = 'start' | 'hold' | 'release' | 'cancel';
const ray = new THREE.Raycaster();
const asVec = (p: THREE.Vector3) => p.toArray() as Vec;

export class MagicRuntime {
  private fx?: OriginalEffects;
  private environment?: MagicEnvironment;
  private district?:{home?:MagicEnvironment; id:string; ctx:any; onImpact?:(center:Vec, def:SkillDef, radius:number)=>void};
  private states=new Map<string,DistrictMagic>();
  enterDistrict(id:string,ctx:any,onImpact?:(center:Vec,def:SkillDef,radius:number)=>void){
    this.cancel();
    const home=this.environment;
    if(home)home.group.visible=false;
    this.district={home,id,ctx,onImpact};
    this.environment=new MagicEnvironment(this.actor,ctx,this.states.get(id));
    this.started=this.states.has(id);
    if(this.fx)this.fx.env=this.environment;
  }
  leaveDistrict(){
    const district=this.district;
    if(!district)return;
    this.cancel();
    const state=this.environment?.districtState();
    if(state&&(state.cells.length||state.plants.length))this.states.set(district.id,state);
    else this.states.delete(district.id);
    this.environment?.dispose();
    this.environment=district.home;
    if(this.environment)this.environment.group.visible=true;
    if(this.fx)this.fx.env=this.environment;
    this.started=!!this.environment;
    this.district=undefined;
  }
  get districtEffects(){return this.fx?.root}
  resetDistricts(){this.states.clear()}
  private readonly screen: MagicScreen;
  private readonly light = new THREE.PointLight(0xffffff, 0, 0, 2);
  private prepared?: Promise<void>;
  private started = false;
  private readonly tip = new THREE.Vector3();
  private readonly point = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly center = new THREE.Vector3();
  private readonly breathSample = new THREE.Vector3();
  private readonly cutStart = new THREE.Vector2();
  private cutDragging = false;
  private ult?: SkillDef;
  private age = 0;
  private pulse = 0;
  private pulseCount = 0;
  private collapseDamage = 0;
  private held = false;
  private released = false;
  private channelTime = 0;
  get channelDuration() { return this.channelTime; }
  private channelPulse = 0;
  private timeMode: TimeMode = 'idle';
  private timePress = -1;
  private skipTimeUp = false;
  cutting = false;

  constructor(private actor: SlimeCharacter, private createEnvironment?: (actor: SlimeCharacter) => MagicEnvironment) {
    this.screen = new MagicScreen(actor.ctx.renderer, () => this.fx?.screenState);
    // A fixed light count keeps lit world materials on the same program when a Q lights up.
    this.light.name = 'small-magic-spell-light';
    if (actor.ctx.magicTargetSize) this.light.layers.enable(1);
    actor.ctx.scene.add(this.light);
  }
  private resources() {
    this.environment ??= this.createEnvironment?.(this.actor);
    this.fx ??= new OriginalEffects(this.actor, this.environment, this.light);
    this.fx.env = this.environment;
    return this.fx;
  }
  prepare(): Promise<void> {
    const fx = this.resources();
    if (this.prepared) return this.prepared;
    const {renderer, scene, camera, magicTargetSize} = this.actor.ctx;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const {width, height} = magicTargetSize?.() ?? {width: size.x, height: size.y};
    const scratch = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType});
    scratch.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(scratch);
      this.actor.ctx.prepareMagicWorld?.();
      const roots = [fx.root, this.actor.slashVfx.root, this.actor.skillVfx.root, this.actor.skillVfx.thunderWarmupMeshes()];
      if (this.environment) roots.push(this.environment.group);
      drawSpellResources(renderer, scene, camera, roots);
      this.screen.prepare(width, height, scratch, !magicTargetSize, target => {
        this.actor.render({color: scratch.texture, depth: scratch.depthTexture, time: this.actor.elapsed, target});
      });
      const loading = this.actor.ctx.finishMagicLoading?.() ?? Promise.resolve();
      this.prepared = loading.then(() => waitForSpellDraws(renderer.getContext()));
    } catch (error) {
      // Resource preloading is optional on a driver that rejects the offscreen draw.
      // Keep the normal first-use path available and let the player enter the scene.
      console.warn('Spell preloading could not finish', error);
      this.prepared = Promise.resolve();
    } finally {
      renderer.setRenderTarget(previous);
      scratch.dispose();
    }
    return this.prepared;
  }
  private get effects() {
    this.started = true;
    return this.resources();
  }
  private aim(reach: number, ground: boolean, locked?: Vec, airborne = false) {
    const {ctx, world, position} = this.actor;
    const camera = ctx.camera;
    camera.updateMatrixWorld();
    this.tip.fromArray(position);
    this.tip.y += .42;
    camera.getWorldDirection(this.direction);
    if (locked) this.point.fromArray(locked);
    else if (airborne) {
      // Steer by camera bearing without projecting the camera pitch down to the island.
      this.direction.y = 0;
      this.point.copy(this.tip).addScaledVector(this.direction.normalize(), reach);
      this.point.y = position[1] + .05;
    }
    else {
      // Aim from the actual camera, then limit spell reach from the caster. A horizontal
      // third-person camera still paints the ground at the end of the visible range.
      const eye = camera.position;
      this.point.copy(eye).addScaledVector(this.direction, eye.distanceTo(this.tip) + reach);
      const viewHit = world.cast(asVec(eye), asVec(this.point), .015);
      if (viewHit) this.point.fromArray(viewHit.point);
    }
    this.direction.copy(this.point).sub(this.tip);
    if (this.direction.length() > reach) this.point.copy(this.tip).addScaledVector(this.direction.normalize(), reach);
    if (ground && !airborne) {
      const {x,z} = this.point;
      this.point.y = Math.max(world.terrain(x,z) ?? position[1], world.fluid(x,z) ?? -Infinity) + .045;
    }
    const cover = world.cast(asVec(this.tip), asVec(this.point), .015);
    if (cover) this.point.fromArray(cover.point);
    this.direction.copy(this.point).sub(this.tip).normalize();
    return this.point;
  }

  cast(slot: SkillSlot, def: SkillDef, origin: Vec, _forward: Vec, aimPoint?: Vec) {
    // The battle field outlives element switches and never consumes the environment clock.
    if (def.archetype === 'time_stop' && def.range > 0 && aimPoint) {
      if (this.timeMode !== 'idle') this.cancel();
      this.actor.magicHit(aimPoint,def);
      return true;
    }
    const fx = this.effects;
    const airborne = this.actor.airborneCast;
    this.aim(Math.max(2, def.range || 5), true, aimPoint, airborne);
    if (def.feedbackBatch!==undefined && aimPoint && (def.element===0||def.element===2||def.element===4)) this.point.fromArray(aimPoint);
    if (slot !== 'Q') {
      if ((def.element === 2 && slot === 'E' && def.feedbackBatch===undefined) || (def.element === 5 && slot === 'R') || def.element === 3)
        fx.minor(def, this.tip, this.point, airborne);
      if (def.element === 1 && slot === 'E') this.actor.ctx.pressDashGrass?.(origin,this.actor.position);
      return false;
    }
    this.cancel();
    this.ult = def;
    this.age = this.pulseCount = this.collapseDamage = 0;
    this.center.copy(this.point);
    if (def.element === 0 && !def.range) this.center.fromArray(this.actor.position);
    this.released = false;
    this.held = false;
    this.pulse = 0;
    this.cutting = def.element === 5;
    fx.start(def.element, this.center, airborne);
    if (def.element === 0) {
      this.skipTimeUp = true;
      this.setTime('frozen');
      this.pulseHit( {...def, feedbackBeat:'pulse'});
    }
    return def.element !== 3;
  }
  private pulseHit(def:SkillDef) {
    const center=asVec(this.center);
    this.actor.magicHit(center,def);
    this.district?.onImpact?.(center,def,def.radius);
  }
  skillImpact(position: Vec, def: SkillDef) {
    if (!this.environment || this.timeMode !== 'idle') return;
    const point = new THREE.Vector3(...position);
    if (def.element === 2) this.environment.apply('fire',point,Math.min(2.5,def.radius),.9);
    else if (def.element === 3) this.environment.apply('volt',point,Math.min(1.5,def.radius),.75);
  }
  private setTime(mode: TimeMode) {
    this.timeMode = mode;
    this.fx?.time(mode);
  }
  resumeTimeInput(phase: 'down'|'up') {
    if (this.timeMode === 'idle') return false;
    if (this.actor.tideCombat) { this.cancel(); return false; }
    if (phase === 'down') {
      this.skipTimeUp = false;
      if (this.timePress < 0) this.timePress = 0;
    } else if (this.skipTimeUp) {
      this.skipTimeUp = false;
    } else if (this.timePress >= 0) {
      if (this.timeMode === 'rewind') this.setTime('frozen');
      else { this.setTime('idle'); this.ult = undefined; }
      this.timePress = -1;
    }
    return true;
  }
  qHold(held: boolean) { this.held = held; }
  cut(phase: 'start'|'move'|'end'|'cancel', x: number, y: number) {
    if (!this.cutting || !this.ult) return;
    if (phase === 'cancel') { this.cancel(); return; }
    if (phase === 'start') { this.cutStart.set(x,y); this.cutDragging = true; }
    if (!this.cutDragging) return;
    this.fx?.cut(phase,x,y);
    if (phase !== 'end') return;
    const end = new THREE.Vector2(x,y);
    if (end.distanceTo(this.cutStart) < .045) { this.cancel(); return; }
    const camera = this.actor.ctx.camera;
    ray.setFromCamera(this.cutStart,camera);
    const a = ray.ray.at(4,new THREE.Vector3());
    ray.setFromCamera(end,camera);
    const b = ray.ray.at(4,new THREE.Vector3());
    const plane = new THREE.Plane().setFromCoplanarPoints(camera.position,a,b);
    const reach = this.ult.range || 10;
    const axis = end.clone().sub(this.cutStart);
    // Express both axes in units of viewport height, so a metre has the same
    // tolerance in landscape and portrait.
    axis.x *= camera.aspect;
    const length = axis.length(); axis.normalize();
    const withinStroke = (worldPoint: THREE.Vector3, radius: number) => {
      const screen = worldPoint.clone().project(camera);
      if (screen.z < -1 || screen.z > 1) return false;
      const depth = -worldPoint.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const margin = radius / (Math.max(depth,.1) * Math.tan(camera.fov*Math.PI/360));
      const along = (screen.x-this.cutStart.x)*camera.aspect*axis.x + (screen.y-this.cutStart.y)*axis.y;
      return along >= -margin && along <= length+margin;
    };
    // Follow the visible stroke. Ignore bare ground and anything beyond the spell.
    if(this.actor.scenery){
      const sample=new THREE.Vector2(),far=new THREE.Vector3(),point=new THREE.Vector3();
      const eye=asVec(camera.position),limit=camera.position.distanceTo(this.tip)+reach;
      let previous:THREE.Vector3|undefined;
      for(let i=0;i<=16;i++){
        ray.setFromCamera(sample.lerpVectors(this.cutStart,end,i/16),camera);
        const hit=this.actor.scenery.trace(eye,asVec(ray.ray.at(limit,far)),.01);
        if(!hit||point.fromArray(hit.point).distanceTo(this.tip)>reach)continue;
        if(point.y<=(this.actor.world.terrain(point.x,point.z)??-Infinity)+.1||previous&&previous.distanceTo(point)<.85)continue;
        this.actor.scenery.contact(hit.point,hit.direction,this.ult.element,true);
        if(previous)break;
        previous=point.clone();
      }
    }
    const impact=this.district?.onImpact;
    if(impact){
      // Only sample the visible stroke. A solid surface stops the ray before the far pavement.
      const sample=new THREE.Vector2(),far=new THREE.Vector3(),eye=asVec(camera.position);
      const limit=camera.position.distanceTo(this.tip)+reach;
      let previous:Vec|undefined;
      for(let i=0;i<=16;i++){
        ray.setFromCamera(sample.lerpVectors(this.cutStart,end,i/16),camera);
        const point=this.actor.world.cast(eye,asVec(ray.ray.at(limit,far)),.01)?.point;
        if(!point||far.fromArray(point).distanceTo(this.tip)>reach)continue;
        if(previous&&far.distanceTo(new THREE.Vector3(...previous))<.85)continue;
        impact(point,this.ult,.18);
        previous=point;
      }
    }
    this.actor.options.onCombatCue?.({element:5,weight:'cast',magic:'release'});
    this.environment?.cut(plane,this.tip,reach,withinStroke);
    this.actor.magicCutHit(plane,this.ult,asVec(this.tip),reach,withinStroke);
    this.cutDragging = this.cutting = false;
    this.ult = undefined;
  }

  channel(element: number, phase: ChannelPhase, dt: number) {
    if (phase === 'cancel' || !this.actor.options.homeDash || this.timeMode !== 'idle' || this.cutting) {
      this.environment?.dropHeld();
      this.channelTime = this.channelPulse = 0;
      return;
    }
    const fx = this.effects;
    this.aim(element === 5 ? 2.8 : element === 2 ? 4.5 : 7, true);
    if (phase === 'start') {
      this.channelTime = this.channelPulse = 0;
      this.actor.options.onCombatCue?.({element,weight:'cast',magic:'channel'});
      return;
    }
    if (phase === 'release') {
      if(element===4||element===5)
        this.actor.options.onCombatCue?.({element,weight:'cast',magic:element===4?'throw':'smash'});
      if (element === 5) {
        const power = Math.min(1,this.channelTime / 1.15);
        this.actor.scenery?.area(asVec(this.point),1.15+power,element,true);
        this.environment?.apply('smash',this.point,1.15+power, .35+.65*power,this.direction);
        this.actor.slashVfx.spawnBurst(asVec(this.point),5,22,2.2);
      }
      if (element === 4) this.environment?.apply('throw',this.point,3,1,this.direction);
      this.channelTime = this.channelPulse = 0;
      return;
    }
    // Match lightning pulses. Other breaths overlap briefly to avoid gaps while held.
    const interval=element===3?.38:.41;
    if(Math.floor((this.channelTime+dt)/interval)>Math.floor(this.channelTime/interval))
      this.actor.options.onCombatCue?.({element,weight:'cast',magic:'channel'});
    this.channelTime += dt;
    this.channelPulse -= dt;
    const width = 1 + Math.min(.6,this.channelTime * .32);
    if (element !== 3 || this.channelPulse <= 0) fx.channel(element,this.tip,this.point,dt);
    if(element<4&&this.channelPulse<=0&&this.actor.scenery){
      const end=this.point.clone().addScaledVector(this.direction,.14);
      const hit=this.actor.scenery.trace(asVec(this.tip),asVec(end),.025);
      if(hit&&hit.point[1]>(this.actor.world.terrain(hit.point[0],hit.point[2])??-Infinity)+.09)
        this.actor.scenery.contact(hit.point,hit.direction,element);
      if(element!==3)this.channelPulse=.28;
    }
    if (element === 3 && this.channelPulse <= 0) {
      this.environment?.apply('volt',this.point,1.6,1,this.direction);
      this.channelPulse = .38;
    } else if (element === 4) {
      // Collect loose material at the aim point and bring it to a point in front of the caster.
      this.environment?.apply('pull',this.tip.clone().addScaledVector(this.direction,1.5),5,dt,this.direction);
    } else if (element < 3) {
      const kind = (['frost','growth','fire'] as const)[element];
      this.environment?.apply(kind,this.point,width,dt,this.direction);
      if (element === 0) this.environment?.freezeLakePath(this.tip,this.point,dt);
      if (element === 2 && this.environment) {
        const steps = Math.ceil(this.tip.distanceTo(this.point) / .95);
        for (let i = 0; i < steps; i++) {
          this.breathSample.lerpVectors(this.tip,this.point,i / steps);
          this.environment.apply('fire',this.breathSample,.72,dt,this.direction);
        }
      }
    }
  }
  update(dt: number) {
    if (!this.started || !this.fx || dt <= 0) return;
    if (this.timeMode !== 'idle' && this.actor.tideCombat) this.cancel();
    if (this.timePress >= 0) {
      this.timePress += dt;
      if (this.timePress >= .28 && this.timeMode !== 'rewind') this.setTime('rewind');
    }
    if (this.timeMode === 'idle') this.environment?.update(dt);
    else if (this.timeMode === 'rewind') this.environment?.rewind(dt);
    const def = this.ult;
    if (def?.element === 1 && this.held && !this.released) {
      const airborne = this.actor.airborneCast;
      this.aim(def.range || 7, true, undefined, airborne);
      this.center.lerp(this.point, 1 - Math.exp(-4 * dt));
      // Height must reach the renderer before this frame's vortex and damage are evaluated.
      if (airborne) this.center.y = this.point.y;
      this.fx.steer(this.center, dt, airborne);
    }
    this.fx.update(dt);
    if (!def) return;
    const previousAge=this.age;
    this.age += dt;
    if (def.element === 0) {
      if (!this.actor.options.homeDash && this.age > 2.5) { this.setTime('idle'); this.ult = undefined; }
      return;
    }
    if (def.element === 5) return;
    if (def.element === 2) {
      const fallCue=this.fx.blast.windup-1.5;
      if(previousAge<fallCue&&this.age>=fallCue)
        this.actor.options.onCombatCue?.({element:2,weight:'cast',magic:'fall'});
      if (this.fx.blast.phase === 'boom' && !this.pulseCount) {
        this.actor.options.onCombatCue?.({element:2,weight:'cast',magic:'release'});
        this.pulseCount++;
        this.environment?.apply('smash',this.center,def.radius,.85);
        this.environment?.apply('fire',this.center,def.radius,1.4);
        this.pulseHit(def);
        this.ult = undefined;
      }
      return;
    }
    if (def.element === 3) { if (this.age > 2) this.ult = undefined; return; }
    const wind = def.element === 1;
    if (this.released) {
      if (wind ? this.age >= this.pulse : this.fx.hole.phase==='burst') {
        if (!wind) {
          this.actor.options.onCombatCue?.({element:4,weight:'cast',magic:'release'});
          this.environment?.apply('burst',this.center,4,1);
          if (this.collapseDamage>0)
            this.pulseHit({...def, damage:this.collapseDamage, feedbackBeat:'finish'});
        }
        this.ult = undefined;
      }
      return;
    }
    if (this.age > (wind ? 1.45 : .25)) {
      const p = wind ? this.center : this.center.clone().addScaledVector(THREE.Object3D.DEFAULT_UP,2.4);
      this.environment?.apply(wind?'twister':'orbit',p,wind?2.5:4,dt,this.direction);
      this.pulse -= dt;
      if (this.pulse <= 0 && this.pulseCount < (def.multiHits ?? 3)) {
        const hits = def.multiHits ?? 3;
        const damage = Math.round(def.damage * (this.pulseCount+1) / hits) - Math.round(def.damage * this.pulseCount / hits);
        // Set aside part of each earned black-hole tick for the visible collapse, including early releases.
        const reserve=wind?0:Math.floor(damage*.35);
        this.collapseDamage+=reserve;
        this.pulseHit({...def, damage:damage-reserve,
          feedbackBeat:wind&&this.pulseCount+1===hits?'finish':'pulse'});
        this.pulseCount++; this.pulse = .5;
      }
    }
    if ((!this.held && this.age >= (wind ? 2.65 : 1.6)) || this.age >= 7) {
      this.released = true;
      this.pulse = this.age + (wind ? 1.5 : .55);
      this.fx.release();
    }
  }
  cancel() {
    this.environment?.dropHeld();
    this.setTime('idle');
    this.ult = undefined;
    this.cutting = this.cutDragging = this.held = this.released = this.skipTimeUp = false;
    this.channelTime = this.channelPulse = 0;
    this.timePress = -1;
    this.fx?.cancel();
  }
  endExploration() {
    this.actor.tide?.reset();
    this.cancel();
    if(this.district)return; // Boarding suspends casting without ending the atlas visit.
    this.environment?.dispose();
    this.environment = undefined;
    if (this.fx) this.fx.env = undefined;
    this.started = false;
  }
  dispose() {
    this.endExploration();
    this.fx?.dispose();
    this.fx = undefined;
    this.light.removeFromParent();
    this.light.dispose();
    this.screen.dispose();
  }
}
