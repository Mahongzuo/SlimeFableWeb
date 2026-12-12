import * as T from 'three';
import { IslandForms } from '../home/forms/island';
import type { Fighter } from '../home/forms/journal';
import { SkillVfxSystem, type SkillEffectCallbacks } from '../slime/skill-vfx';
import { SlashVfxSystem } from '../slime/slash-vfx';
import { applyElementAttackToPlot } from '../life/cultivation';
import { Combat } from '../slime/combat';
import { elements } from '../slime/elements';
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
  freezeUntil = 0;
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
          (_, n) => f.say('命中 · ' + n),
          true,
          d.slot,
        );
      if (hits) a.skills.addEnergy(d.energyGain * 0.5);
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
        if (blocked(v.x, v.z)) return { point: v.toArray(), distance: v.distanceTo(new V(...a)), normal: [0, 1, 0] };
      }
      return null;
    };
    const noop = () => {},
      combat = new Combat([], false);
    combat.blocked = (a, b) => !!cast(a, b);
    combat.onSwingStart = (ev) => {
      this.slashes ??= new SlashVfxSystem({ THREE: T, scene: this.scene });
      this.slashes.playSwing(ev.element, ev.comboIndex, this.actor.position, ev.forward, ev.duration);
    };
    combat.onSwingArea = (ev) => {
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
      combat,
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
        if (force || !this.actor.allowElement || this.actor.allowElement(id)) t.slime.setElement(id, force);
      },
      setMood: noop,
      plantingPose: noop,
      setHumanoid: noop,
      magicFrozen: () => t.time < this.freezeUntil,
      cancelMagicInput: noop,
      requestMouseLook: () => t.resumePlanetLook(),
      setMenuPointer: (_: string, on: boolean) => (on ? t.releasePlanetLook(true) : t.resumePlanetLook()),
      setGardenWalk: noop,
      jump: () => (t.jumpQueued = true),
      startHomeDash: () => w.dash(),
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
    w.onDashStart = () => this.actor.onDashStart?.();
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
      button.textContent = '普攻';
      row.prepend(button);
      this.abort.signal.addEventListener('abort', () => button.remove(), { once: true });
    }
    this.oldSkills = t.slime.islandSkills;
    t.slime.islandSkills = this.actor.islandSkills;
    t.native.host.controls().hideForTrip(true);
    this.forms.controls.travel({
      walk: (x, z) => (t.native.stick = [x, -z]),
      element: (id) => this.actor.setElement(id),
    });
    for (const type of ['pointerdown', 'click'])
      window.addEventListener(
        type,
        (e) => {
          const b = (e.target as Element)?.closest?.<HTMLElement>('.slime-hud button');
          if (!b) return;
          e.stopImmediatePropagation();
          if (type === 'pointerdown') {
            if (b.dataset.el) this.actor.setElement(+b.dataset.el);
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
  attack(slot?: SkillSlot) {
    const a = this.actor,
      t = this.f.t;
    if (t.native.paused || this.forms.controls.modalOpen) return;
    if (this.human) {
      if (!slot) this.forms.combat.command('light');
      return;
    }
    if (slot && a.islandSkills.cast(slot)) return;
    if (!slot) {
      a.combat.attack(a.element, a.forward);
      return;
    }
    const def = slot ? a.skills.cast(a.element, slot) : null;
    if (slot && !def) return;
    const reach = def ? Math.max(def.range, def.radius, 2) : 2.7,
      p = new V(...a.position),
      dir = new V(...a.forward);
    const target = a.combat.targets.find(
      (o) => new V(...o.position).distanceTo(p) < reach + 1 && !a.combat.blocked(a.position, o.position),
    );
    const end = target ? new V(...target.position) : p.clone().addScaledVector(dir, Math.min(reach, 4));
    const hit = a.world.cast(a.position, end.toArray());
    this.flash(hit?.point ?? end.toArray(), def ? Math.min(4, def.radius || 2) : 0.9);
    this.skills ??= new SkillVfxSystem({ THREE: T, scene: this.scene });
    const fallback: Record<string, string> = {
      time_stop: 'dome',
      twister: 'vortex',
      black_hole: 'field',
      fortress: 'slam',
      supernova: 'eruption',
      thunder_domain: 'storm',
    };
    if (def.archetype === 'time_stop') this.freezeUntil = t.time + 2.5;
    const visual = { ...def, archetype: fallback[def.archetype] ?? def.archetype };
    this.skills.triggerSkill(
      visual,
      a.position,
      target ? end.clone().sub(p).normalize().toArray() : a.forward,
      this.callbacks,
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
    a.position = p.toArray();
    a.forward = dir.toArray();
    a.velocity = [dir.x * w.speed, w.vy, dir.z * w.speed];
    a.grounded = w.grounded;
    a.jumps = w.jumps;
    a.isDashing = w.dashTime > 0;
    a.elapsed = t.time;
    a.skills.step(dt);
    this.skills?.update(dt, this.callbacks);
    this.slashes?.update(dt, t.time, a.position);
    const swing = a.combat.update(dt, a.position, t.time, (_target, damage) => {
      a.skills.addEnergy(6);
      f.say('命中 · ' + damage);
    });
    if (t.body) {
      t.body.pose = swing.pose;
      t.body.pose.forward = [Math.sin(w.heading), 0, Math.cos(w.heading)];
    }
    if (swing.lunge) w.advance(Math.sin(w.heading) * swing.lunge, Math.cos(w.heading) * swing.lunge);
    this.forms.prepare(dt);
    this.forms.update(dt);
    wild.frame(dt,f.g.p.id,this.forms,this);
    if (c.active) this.forms.controls.positionOpponent(50, 18);
    const end = new V(...a.position);
    if (end.distanceTo(p) > 0.001) {
      const next = this.normal(end.x, end.z);
      if (!f.g.blocked(next)) {
        w.q.premultiply(new T.Quaternion().setFromUnitVectors(w.n, next));
        w.n.copy(next);
        w.alt = f.g.floor(next);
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
    this.skills?.dispose();
    this.slashes?.dispose();
    this.abort.abort();
    this.f.t.slime.islandSkills = this.oldSkills;
    (window as any).__game.wild?.reset();
    this.f.w.onDashStart = undefined;
    this.forms.dispose();
    this.scene.removeFromParent();
    this.effects.forEach((e) => disposePieces(e.node));
    this.f.t.native.host.controls().hideForTrip(false);
  }
}
