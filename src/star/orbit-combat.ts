import * as T from 'three';
import { IslandForms } from '../home/forms/island';
import type { Fighter } from '../home/forms/journal';
import {jumpState} from '../ui/ink-feedback';
import {setAction} from '../ui/action-art';
import { SkillVfxSystem, type SkillEffectCallbacks } from '../slime/skill-vfx';
import { SlashVfxSystem } from '../slime/slash-vfx';
import { applyElementAttackToPlot } from '../life/cultivation';
import {playCombatCue,playCue} from '../audio/effects';
import { Combat } from '../slime/combat';
import {Tide,TIDE} from '../slime/tide';
import {TideVfx} from '../slime/tide-vfx';
import {aim,Resonance,attackStep,bearing,retreat,specialDamage,type Technique} from '../slime/resonance';
import {bodyMotion} from '../slime/action-pose';
import {startCastMotion,skillCastPose,type CastMotion} from '../slime/cast-pose';
import {meleeReach,startPursuit,pursuitStep,type Pursuit} from '../slime/pursuit';
import {attackPoint,ElementBolts,primaryPlacement,rangedReach} from '../slime/element-combat';
import type {CombatTarget,SwingAreaEvent} from '../slime/combat';
import type {Vec} from '../slime/types';
import { combos,elements } from '../slime/elements';
import type { SkillSlot } from '../slime/skills';
import { V, Y, align } from './world';
import { part, disposePieces } from './specimen';
import type { Field } from './field';

// A stable tangent frame keeps both fighters, delayed attacks and camera in the same metre space.
export class OrbitCombat {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera();
  forms: IslandForms;
  actor: any;
  effects: { node: any; age: number; size: number }[] = [];
  abort = new AbortController();
  last = -10;
  oldSkills: any;
  skills?: SkillVfxSystem;
  slashes?: SlashVfxSystem;
  private readonly tide:Tide;
  private castMotion?:CastMotion;
  private chase?:Pursuit;
  private focus?:CombatTarget;
  private bolts=new ElementBolts();
  private batch=0;
  private feedback(target:CombatTarget,damage:number,element:number,step:number,kind?:Technique){
    const a=this.actor;
    a.skills.addEnergy(6);
    playCombatCue({element,weight:step===3||kind==='counter'?'heavy':'contact',source:{kind:'basic',step,batch:this.batch,technique:kind}});
    this.f.say('命中 · '+damage);
    target.onPressure?.(kind==='plunge'?40:kind==='counter'?30:step===3?25:0,bearing(a.position,target.position),step>=2);
    this.flash(target.position,step===3?1.5:.72);
    if(kind==='counter'&&!a.combat.active){a.combat.index=0;a.combat.idle=0;a.combat.element=a.element;}
  }
  private resolve(target:CombatTarget,power:number,el:number,point:Vec,step:number,kind?:Technique){
    const a=this.actor;
    a.combat.applyHitToTarget(target,power,el,a.elapsed,(enemy,damage,_e,_r,res)=>{
      this.tide.strike(enemy,res,enemy.position);
      this.feedback(enemy,damage,el,step,kind);
    },point,'primary',kind);
  }
  private ranged(ev:SwingAreaEvent,damage:number,target?:CombatTarget,kind?:Technique){
    const a=this.actor,el=ev.element,step=kind?attackStep(kind):ev.comboIndex;
    const placed=primaryPlacement(el,ev.comboIndex);
    const airY=!a.grounded&&!this.f.w.wet ? (kind&&target ? target.position[1] : ev.origin[1]) : undefined;
    const end=attackPoint(a.world,ev.origin,ev.forward,target,!!placed,placed?.distance??rangedReach[el]!,airY);
    if(placed){
      this.slashes?.playPlaced(el,step,end,ev.forward,.36);
      for(const t of a.combat.targets){
        if(new V(...t.position).distanceTo(new V(...end))<=placed.radius+.35&&!a.combat.blocked(ev.origin,t.position))
          this.resolve(t,damage,el,ev.origin,step,kind);
      }
    }else{
      const flight=this.bolts.launch(ev,{kind:'basic',batch:++this.batch,step,technique:kind},damage,end);
      if(flight)this.slashes?.playFlight(el,ev.comboIndex,flight,.35);
    }
  }
  callbacks: SkillEffectCallbacks = {
    getTargetPositions: () => this.actor.combat.targets.filter((t) => t.health > 0).map((t) => t.position),
    castWall: (a, b) => this.actor.world.cast(a, b)?.point,
    blocked: (a, b) => this.actor.combat.blocked(a, b),
    sampleTerrain: (x, z) => this.actor.world.terrain(x, z),
    onSpawnBurst: (p) => this.flash(p, 0.48),
    onWall: (p) => this.flash(p, 1),
    onSkillHitArea: (p, d) => {
      const a = this.actor,
        f = this.f,
        hits = a.combat.hitTargetsInRadius(
          p,
          d.radius,
          d.element,
          d.damage,
          f.t.time,
          (t,n,_e,_r,res) => {this.tide.strike(t,res,t.position);f.say('命中 · '+n);},
          true,
          d.slot,
        );
      if (hits) {
        a.skills.addEnergy(d.energyGain * 0.5);
        playCombatCue({weight:d.slot==='E'?'contact':'heavy',element:d.element});
      }
      let changed = false;
      for (const b of f.sites)
        if (
          b.kind === '农田' &&
          this.local(f.g.point(new V(...b.n), f.g.height(new V(...b.n)))).distanceTo(new V(...p)) <= d.radius + 0.6
        ) {
          const outcome = applyElementAttackToPlot(f.l, f.key(b), d.element, Date.now(), d.slot === 'Q');
          if (outcome.changed) {
            changed = true;
            f.say(outcome.label);
          }
        }
      if (changed) {
        f.save();
        f.refresh();
      }
    },
  };
  constructor(readonly f: Field) {
    const t = f.t,
      w = f.w,
      g = f.g;
    this.anchor();
    t.scene!.add(this.scene);
    t.camera.layers.enable(3);
    const floor = (x: number, z: number) => {
      const n = this.normal(x, z);
      return this.local(g.point(n, g.floor(n))).y;
    };
    const blocked = (x: number, z: number) => g.blocked(this.normal(x, z));
    const cast = (a: number[], b: number[]) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.16);
      for (let i = 1; i <= n; i++) {
        const v = new V(...a).lerp(new V(...b), i / n);
        if (blocked(v.x, v.z)) return { t:i/n,point: v.toArray(), distance: v.distanceTo(new V(...a)), normal: [0, 1, 0] };
      }
      return null;
    };
    const noop = () => {},
      combat = new Combat([], false);
    combat.blocked = (a, b) => !!cast(a, b);
    combat.attackOrigin=()=>this.actor.position;
    this.tide=new Tide(combat,new TideVfx(this.scene),tide=>playCombatCue({element:0,weight:'contact',tide}));
    const r=new Resonance();
    combat.isRangedPrimary=el=>!!rangedReach[el];
    combat.onSwingStart = (ev) => {
      playCombatCue({weight:'cast',element:ev.element,source:{kind:'basic',step:ev.comboIndex,batch:++this.batch}});
      const a=this.actor,el=ev.element,reach=rangedReach[el],radius=primaryPlacement(el,ev.comboIndex)?.reach??reach??meleeReach(el);
      this.chase=undefined;
      const target=this.focus=aim(a,radius,ev.comboIndex?r.marked:undefined);
      r.mark(target);
      if(target){
        ev.forward=combat.direction=bearing(a.position,target.position);
        if(!reach&&a.grounded)this.chase=startPursuit(a.position,ev.forward,new V(...target.position).distanceTo(new V(...a.position)),el,ev.comboIndex);
      }
      this.slashes ??= new SlashVfxSystem({ THREE: T, scene: this.scene });
      if(!reach)this.slashes.playSwing(ev.element, ev.comboIndex, this.actor.position, ev.forward, ev.duration);
    };
    combat.onSwingArea = (ev,damage) => {
      if(rangedReach[ev.element])this.ranged(ev,damage,this.focus);
      // Express each swing in that bed's local frame before using the island crop rules.
      const origin = new V(...ev.origin).applyQuaternion(this.scene.quaternion).add(this.scene.position);
      const forward = new V(...ev.forward).applyQuaternion(this.scene.quaternion);
      for (const { site, node } of f.objects) {
        if (site.kind !== '农田' || origin.distanceTo(node.position) > ev.range + ev.radius + (site.r ?? 2) + 2)
          continue;
        const inverse = node.quaternion.clone().invert(),
          scale = node.scale.x;
        const local = origin.clone().sub(node.position).applyQuaternion(inverse).divideScalar(scale);
        f.farms.hitArea(
          {
            ...ev,
            origin: local.toArray(),
            forward: forward.clone().applyQuaternion(inverse).toArray(),
            range: ev.range / scale,
            radius: ev.radius / scale,
          },
          Date.now(),
          (_, outcome) => f.say(outcome.label),
          undefined,
          f.key(site),
        );
      }
      const end = new V(...ev.origin).addScaledVector(new V(...ev.forward), Math.min(2, ev.range));
      this.flash(cast(ev.origin, end.toArray())?.point ?? end.toArray(), ev.isFinisher ? 1.5 : 0.75, false);
    };
    this.actor = {
      position: [0, 0, 0],
      velocity: [0, 0, 0],
      forward: [0, 0, 1],
      keys: new Set(),
      skills: t.slime.skills,
      combat,resonance:r,
      resonateBorrow:(slot:SkillSlot)=>{this.castMotion=startCastMotion(this.actor.element,slot,this.actor.forward,true);},
      arm: 8,
      elapsed: 0,
      grounded: true,
      swimming: false,
      yaw: 0,
      jumps: 0,
      get element() {
        return t.slime.element;
      },
      setElement: (id: number, force = false) => {
        if (force || !this.actor.allowElement || this.actor.allowElement(id)) {if(id!==this.actor.element){combat.clearQueuedAttack();r.clearQueue();}t.slime.setElement(id, force);}
      },
      setMood: noop,
      plantingPose: noop,
      setHumanoid: noop,
      magicFrozen: (target:CombatTarget) => this.tide.frozen(target),
      tide:this.tide,
      cancelMagicInput: noop,
      requestMouseLook: () => t.resumePlanetLook(),
      setMenuPointer: (_: string, on: boolean) => (on ? t.releasePlanetLook(true) : t.resumePlanetLook()),
      setGardenWalk: noop,
      jump: () => (t.jumpQueued = true),
      startHomeDash: () => w.dash(),
      get dashFeedback(){return {active:w.dashTime>0,cooldown:w.cooldown,duration:.5}},
      get jumpFeedback(){return jumpState(w.umbrella,w.umbrella.holdTime>0)},
      toast: (s: string) => f.say(s),
      spawnFloatingText: (p, s) => {
        this.flash(p, 0.55);
        f.say(s);
      },
      teleport: (p: number[]) => w.reset(this.normal(p[0], p[2])),
      world: {
        terrain: floor,
        support: floor,
        fluid: (x, z) => (g.height(this.normal(x, z)) < 0 ? floor(x, z) - g.height(this.normal(x, z)) : null),
        wall: () => null,
        cast,
        moveCapsule: (p, d) => {
          const v = new V(...p).add(new V(...d));
          return { position: blocked(v.x, v.z) ? [...p] : v.toArray() };
        },
      },
      scenery: {
        trace: (a, b) => {
          const hit = cast(a, b);
          return hit ? { ...hit, direction: [0, 0, 1] } : null;
        },
        contact: (p) => this.flash(p, 0.8),
        area: (p, r) => this.flash(p, Math.min(r, 3)),
        wave: noop,
      },
    };
    r.onPress=heavy=>this.attack(undefined,heavy);
    r.onStart=s=>{
      playCombatCue({weight:'cast',element:s.el,source:{kind:'basic',step:attackStep(s.kind),batch:++this.batch,technique:s.kind}});
      combat.active=false;combat.clearQueuedAttack();combat.index=-1;this.chase=undefined;
      this.slashes??=new SlashVfxSystem({THREE:T,scene:this.scene});
      if(s.body==='slime'&&!rangedReach[s.el]&&s.kind!=='plunge')
        this.slashes.playSwing(s.el,attackStep(s.kind),s.origin,s.forward,s.duration);
    };
    r.onBeat=s=>{
      if(s.body!=='slime'){r.onFormBeat?.(s);return}
      const a=this.actor,origin:Vec=[...a.position] as Vec,kind=s.kind,power=specialDamage(s.el,kind);
      const dive=kind==='plunge';
      if(dive)this.slashes?.spawnBurst(origin,s.el,22,3.2);
      else if(rangedReach[s.el]){
        this.ranged({element:s.el,origin,forward:s.forward,comboIndex:0,range:rangedReach[s.el]!,radius:.2,exec:'Projectile',shape:'Sphere',isFinisher:false},power,s.target,kind);return;
      }
      for(const t of combat.targets){
        if(!dive&&s.target!==t||combat.blocked(origin,t.position))continue;
        if(Math.hypot(origin[0]-t.position[0],origin[2]-t.position[2])<(dive?2.55:2.4)&&Math.abs(origin[1]-t.position[1])<(dive?1.2:4.2))
          this.resolve(t,power,s.el,origin,attackStep(kind),kind);
      }
    };
    w.onCombatJump=()=>{if(combat.active&&combat.index===2&&this.focus||r.onJump?.()){r.launch=.29;return true}return false};
    w.onDashStart = () => {playCue('dodge');r.interrupt();this.chase=undefined;this.actor.onDashStart?.()};
    this.forms = new IslandForms({
      spherical: true,
      echoFrame: () => t.body ? {
        surface: t.body.actor.geometry,
        offset: this.local(g.point(w.n,w.alt)),
        rotation: this.scene.quaternion.clone().invert().multiply(w.q),
      } : undefined,
      surfaceUp: (p) => this.normal(p.x, p.z).applyQuaternion(this.scene.quaternion.clone().invert()),
      slime: this.actor,
      scene: this.scene,
      camera: this.camera,
      renderer: t.ctx.renderer,
      life: () => f.l,
      seed: () => g.p.id,
      save: () => f.save(),
      sync: () => t.save.syncFromStorage(),
      toast: (s) => f.say(s),
      available: () =>
        t.phase === 'walk' &&
        !t.atlasUI.dialog.open &&
        !f.ui.d.open &&
        !t.help &&
        !t.native.host.reading() &&
        !t.native.host.ui.quickMenuOpen,
      special: () => false,
      occupied: () => false,
    });
    const row = t.native.host.ui.root.querySelector('.slime-hud .sk-row');
    if (row && !row.querySelector('.channel-btn')) {
      const button = document.createElement('button');
      button.className = 'sk-btn planet-primary';
      setAction(button,'attack','attack','LMB','普攻');
      row.prepend(button);
      this.abort.signal.addEventListener('abort', () => button.remove(), { once: true });
    }
    this.oldSkills = t.slime.islandSkills;
    t.slime.islandSkills = {...this.actor.islandSkills,hud:state=>{
      state.tideLeft=this.tide.remaining;
      this.actor.islandSkills.hud(state);
    }};
    t.native.host.controls().hideForTrip(true);
    this.forms.controls.travel({
      walk: (x, z) => (t.native.stick = [x, -z]),
      element: (id) => this.actor.setElement(id),
    });
    window.addEventListener('pointerup',e=>r.release(e.pointerId),{capture:true,signal:this.abort.signal});
    window.addEventListener('pointercancel',()=>r.cancelPress(),{capture:true,signal:this.abort.signal});
    for (const type of ['pointerdown', 'click'])
      window.addEventListener(
        type,
        (e) => {
          const b = (e.target as Element)?.closest?.<HTMLElement>('.slime-hud button');
          if (!b) return;
          e.stopImmediatePropagation();
          if (type === 'pointerdown') {
            if (b.dataset.el) this.actor.setElement(+b.dataset.el);
            else if(!b.dataset.skill&&'pointerId' in e)this.press(e.pointerId as number);
            else this.attack(b.dataset.skill as SkillSlot);
          }
        },
        { capture: true, signal: this.abort.signal },
      );
  }
  anchor() {
    this.scene.position.copy(this.f.g.point(this.f.w.n, this.f.w.alt));
    this.scene.quaternion.copy(this.f.w.q);
  }
  local(v: any) {
    return v.clone().sub(this.scene.position).applyQuaternion(this.scene.quaternion.clone().invert());
  }
  normal(x: number, z: number) {
    const a = this.scene.position.length();
    return new V(x, Math.sqrt(Math.max(0.01, a * a - x * x - z * z)), z)
      .normalize()
      .applyQuaternion(this.scene.quaternion);
  }
  invite(id: Fighter) {
    const p = this.actor.position,
      x = p[0] + 2,
      z = p[2];
    void this.forms.planetInvite(id, [x, this.actor.world.terrain(x, z), z]);
  }
  get human() {
    return this.forms.combat.form !== 'slime';
  }
  flash(p: number[], size: number, ring = true) {
    const node = new T.Group();
    this.scene.add(node);
    node.position.fromArray(p);
    node.position.y += 0.26;
    const c = elements[this.actor.element].color;
    if (ring) part(node, 'ring', c, 0, 0, 0, 1, 1, 1, 0.55).rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++)
      part(
        node,
        'gem',
        i % 2 ? c : 0xffefb0,
        Math.sin(i * 2.4),
        0.15 + (i % 4) * 0.11,
        Math.cos(i * 2.4),
        0.04,
        0.12,
        0.04,
        0.8,
      );
    this.effects.push({ node, age: 0, size });
  }
  press(pointer:number){
    const a=this.actor;
    if(!this.human&&!this.f.w.wet&&a.resonance.canAir(a))a.resonance.press(pointer);
    else this.attack();
  }
  attack(slot?: SkillSlot,heavy=false) {
    const a = this.actor,
      t = this.f.t;
    if (t.native.paused || this.forms.controls.modalOpen) return;
    if (this.human) {
      if (!slot) this.forms.combat.command('light');
      return;
    }
    if (slot && a.islandSkills.cast(slot)) return;
    if(slot==='Q'&&a.element===0&&this.tide.remaining){this.tide.burst(a.elapsed);return;}
    if (!slot) {
      if(!this.f.w.wet&&!this.f.w.umbrella.open&&a.resonance.start(a,'slime',heavy))return;
      a.combat.attack(a.element, a.forward);
      return;
    }
    const def = a.skills.cast(a.element,slot);
    if (!def) return;
    playCombatCue({weight:'cast',element:a.element,source:{kind:'skill',slot,batch:++this.batch}});
    const water=def.archetype==='time_stop';
    const reach = water?TIDE.range:Math.max(def.range, def.radius, 2),
      p = new V(...a.position),
      dir = new V(...a.forward);
    const target=aim(a,reach,a.resonance.marked);
    a.resonance.interrupt();a.resonance.mark(target);
    this.castMotion=startCastMotion(a.element,slot,a.forward,true);
    if(water){
      const center=attackPoint(a.world,a.position,a.forward,target,true,reach,
        !a.grounded&&!this.f.w.wet?(a.battleAim?.duel&&target?target.position[1]:p.y):undefined);
      const feedback=(_:CombatTarget,n:number)=>this.f.say('命中 · '+n);
      this.tide.open(center,def,a.elapsed,feedback,feedback);
      return;
    }
    const end = target ? new V(...target.position) : p.clone().addScaledVector(dir, Math.min(reach, 4));
    const airborne = !a.grounded && !this.f.w.wet && def.archetype !== 'projectile' && def.archetype !== 'chain';
    if (airborne) end.y = p.y;
    const hit = a.world.cast(a.position, end.toArray());
    this.flash(hit?.point ?? end.toArray(), def ? Math.min(4, def.radius || 2) : 0.9);
    this.skills ??= new SkillVfxSystem({ THREE: T, scene: this.scene });
    const fallback: Record<string, string> = {
      twister: 'vortex',
      black_hole: 'field',
      fortress: 'slam',
      supernova: 'eruption',
      thunder_domain: 'storm',
    };
    const visual = { ...def, archetype: fallback[def.archetype] ?? def.archetype };
    this.skills.triggerSkill(
      visual,
      a.position,
      target ? end.clone().sub(p).normalize().toArray() : a.forward,
      airborne ? {...this.callbacks, sampleTerrain: () => p.y} : this.callbacks,
      end.toArray(),
    );
    if (
      ![
        'projectile',
        'wave',
        'ring',
        'sweep',
        'dome',
        'dash',
        'vortex',
        'boomerang',
        'breath',
        'eruption',
        'bolt',
        'chain',
        'storm',
        'creep',
        'field',
        'rend',
        'meteor',
        'fist',
        'slam',
        'fissure',
        'leap_slam',
      ].includes(visual.archetype)
    )
      this.callbacks.onSkillHitArea(end.toArray(), def);
    if (def?.dashDist)
      this.f.w.advance(Math.sin(this.f.w.heading) * def.dashDist, Math.cos(this.f.w.heading) * def.dashDist);
  }
  update(dt: number) {
    const f = this.f,
      w = f.w,
      t = f.t,
      a = this.actor,
      c = this.forms.combat;
    const wild=(window as any).__game.wild;
    if(wild.dialog.open)return;
    if (!wild.busy&&!this.forms.busy && this.local(f.g.point(w.n, w.alt)).length() > Math.min(9, f.g.r * 0.15)) this.anchor();
    const p = this.local(f.g.point(w.n, w.alt)),
      q = this.scene.quaternion.clone().invert(),
      dir = new V(Math.sin(w.heading), 0, Math.cos(w.heading)).applyQuaternion(w.q).applyQuaternion(q);
    this.camera.position.copy(this.local(t.camera.position));
    this.camera.quaternion.copy(q).multiply(t.camera.quaternion);
    this.camera.aspect=t.camera.aspect;
    if(this.forms.presenting){
      // Render the duel in the island rig's tangent frame, then return to planet coordinates.
      this.forms.prepare(dt);
      this.forms.update(0);
      t.camera.position.copy(this.camera.position).applyQuaternion(this.scene.quaternion).add(this.scene.position);
      t.camera.quaternion.copy(this.scene.quaternion).multiply(this.camera.quaternion);
      t.camera.fov=this.camera.fov;t.camera.updateProjectionMatrix();t.camera.updateMatrixWorld();
      return;
    }
    this.camera.fov=t.camera.fov;
    a.position = p.toArray();
    a.forward = dir.toArray();
    a.velocity = [dir.x * w.speed, w.vy, dir.z * w.speed];
    a.grounded = w.grounded;
    a.jumps = w.jumps;
    a.isDashing = w.dashTime > 0;
    a.elapsed = t.time;
    this.tide.update(dt,t.time);
    a.skills.step(dt);
    this.skills?.update(dt, this.callbacks);
    this.slashes?.update(dt, t.time, a.position);
    const r=a.resonance as Resonance,combat=a.combat;
    if(w.wet||w.umbrella.open)r.reset();
    const input=w.speed>.1?a.forward:undefined;
    w.combatHang=r.tick(a,dt,input);
    r.land(a);w.combatDive=r.falling;
    if(this.chase&&(!combat.active||!w.grounded||!this.focus?.health||retreat(input,this.chase.forward)))this.chase=undefined;
    if(this.chase&&this.focus){
      const hit=combos[combat.element][combat.index].hitStart;
      if(combat.age<=hit)a.position=pursuitStep(a.world,this.chase,a.position,this.focus.position,(combat.age+dt)/hit);
    }
    this.bolts.step(dt,a.world,combat.targets,(ev,source,power,at,tgt)=>{
      if(tgt&&source.kind==='basic')this.resolve(tgt,power,ev.element,ev.origin,source.step,source.technique);
    });
    const swing = combat.update(dt,a.position,t.time,(target,damage,_e,_r,res)=>{
      this.tide.strike(target,res,target.position);
      this.feedback(target,damage,combat.element,combat.index);
    });
    if (t.body) {
      if(this.castMotion&&(this.castMotion.age+=dt)>.72)this.castMotion=undefined;
      t.body.pose = bodyMotion(r,this.castMotion&&skillCastPose(this.castMotion)||swing.pose,a.element,a.forward,combat.active?combat:undefined);
      t.body.actor.material.uniforms.uCombatLight.value=Math.max(t.body.pose.light??0,r.counter?.48:0);
      t.body.pose.forward = [Math.sin(w.heading), 0, Math.cos(w.heading)];
    }
    if (swing.lunge&&!this.chase&&!retreat(input,combat.direction)) w.advance(Math.sin(w.heading) * swing.lunge, Math.cos(w.heading) * swing.lunge);
    this.forms.prepare(dt);
    this.forms.update(dt);
    wild.frame(dt,f.g.p.id,this.forms,this);
    if (c.active) this.forms.controls.positionOpponent(50, 18);
    const end = new V(...a.position);
    if (end.distanceTo(p) > 0.001) {
      const next = this.normal(end.x, end.z);
      if (!f.g.blocked(next)) {
        w.q.premultiply(new T.Quaternion().setFromUnitVectors(w.n, next));
        const altitude=w.grounded?0:Math.max(0,w.alt-f.g.floor(w.n));
        w.n.copy(next);
        w.alt = f.g.floor(next)+altitude;
      }
    }
    for (const fx of [...this.effects]) {
      fx.age += dt;
      fx.node.scale.setScalar(fx.size * (0.22 + fx.age * 1.8));
      fx.node.position.y += dt * 0.6;
      if (fx.age > 0.38) {
        disposePieces(fx.node);
        this.effects.splice(this.effects.indexOf(fx), 1);
      }
    }
    t.native.host.ui.updateCharacterHud();
  }
  dispose() {
    this.tide.reset();
    this.skills?.dispose();
    this.slashes?.dispose();
    this.abort.abort();
    this.f.t.slime.islandSkills = this.oldSkills;
    (window as any).__game.wild?.reset();
    this.f.w.onDashStart = undefined;
    this.f.w.onCombatJump=undefined;this.f.w.combatDive=false;this.bolts.clear();
    this.forms.dispose();
    this.scene.removeFromParent();
    this.effects.forEach((e) => disposePieces(e.node));
    this.f.t.native.host.controls().hideForTrip(false);
  }
}
