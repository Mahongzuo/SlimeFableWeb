import {mobile} from '../game/mobile';
import {MobileBody} from '../slime/mobile-body';
import {getSkin} from '../slime/skin-pref';
import * as T from 'three';
import { SlimeRenderer } from '../slime/render';
import { UpdraftVfx } from '../slime/updraft-vfx';
import { FaceDirector } from '../slime/face';
import { idlePose, type FrameInput, type MeshFrame, type Quality, type Vec } from '../slime/types';
import { BodySurface, WaterContact, samplePatch } from './contact';
import { Walker } from './world';
import { PlanetOptics, type PlanetOpticsState } from './optics';

// The PBF chamber moves with the foot. Transport its entire basis, including all
// particle positions and velocities, by applying the inverse frame to the camera and sun.
export class PlanetBody {
  readonly mobileBody = mobile ? new MobileBody() : undefined;
  worker = mobile ? undefined : new Worker(new URL('../slime/sim.worker.ts', import.meta.url), { type: 'module' });
  camera = new T.PerspectiveCamera();
  actor: SlimeRenderer;
  private readonly updraftScene = new T.Scene();
  private readonly updraft: UpdraftVfx;
  private lastDrawTime = 0;
  private previousVy = 0;
  private dewLanding?: FrameInput['dewLanding'];
  face = new FaceDirector();
  private readonly chamberU = {
    uSunDir: { value: new T.Vector3(0.5, 0.75, -0.25).normalize() },
    uSunColor: { value: new T.Color(0xffefd0) },
    uSkyHorizon: { value: new T.Color(0x9ad3e6) },
    uSkyZenith: { value: new T.Color(0x317cc4) },
    uDaylight: { value: 1 },
  };
  readonly contact = new WaterContact();
  private surface = new BodySurface();
  busy = false;
  elapsed = 0;
  first = true;
  frame?: MeshFrame;
  error = '';
  forward: Vec = [0, 0, 1];
  private readonly invQ = new T.Quaternion();

  constructor(
    readonly renderer: T.WebGLRenderer,
    readonly optics: PlanetOptics,
  ) {
    this.actor = new SlimeRenderer({
      THREE: T,
      renderer,
      sun: new T.DirectionalLight(),
      camera: this.camera,
      scene: new T.Scene(),
      U: this.chamberU,
    });
    this.updraft = new UpdraftVfx(T, this.updraftScene, 0);

    if(!this.worker)return;
    this.worker.onerror = (e) => (this.error = e.message);
    this.worker.onmessage = (e) => {
      this.busy = false;
      if (e.data.error) {
        this.error = e.data.error;
        return;
      }
      this.frame = e.data;
      this.surface.capture(e.data.positions, e.data.normals, e.data.count);
      this.actor.receive(e.data);
    };
  }

  warm() {
    const r = this.renderer,
      target = r.getRenderTarget();
    try {
      r.setRenderTarget(this.optics.target);
      r.compile(this.actor.scene, this.camera);
    } finally {
      r.setRenderTarget(target);
    }
  }

  get primaryRadii(): readonly [number, number, number] | undefined {
    return this.frame?.radii[0];
  }

  get primaryCenterY(): number {
    return this.frame?.centers[0]?.[1] ?? 0.24;
  }

  pose = idlePose();
  recalling = false;
  commands: FrameInput['commands'] = [];
  split(w: Walker, yaw: number) {
    if ((this.frame?.shots.length ?? 0) + this.commands.length >= 5) return;
    this.commands.push({ type: 'launch', target: [-Math.sin(yaw) * 6, 0.18, -Math.cos(yaw) * 6] });
    this.face.pulse('Spit', 0.38, 55);
  }
  step(w: Walker, dt: number, quality: Quality = 'balanced') {
    this.elapsed += dt;
    // Walker clears vertical velocity upon contact. Retain its measured
    // approach speed and the impact clock even while the worker is busy.
    const dew = getSkin() === 'dew';
    if (!dew || !w.grounded || w.wet || w.spread >= .2 || w.umbrella.open) {
      this.dewLanding = undefined;
    } else if (w.impact === 1 && this.previousVy < 0) {
      this.dewLanding = {age: 0, speed: -this.previousVy};
      this.face.pulse('Squash', .20, 40);
    } else if (this.dewLanding && (this.dewLanding.age += dt) > .6) {
      this.dewLanding = undefined;
    }
    this.previousVy = w.vy;
    const patch = samplePatch(w, Math.max(w.spread, this.frame?.spread ?? 0));
    if (this.frame && !this.mobileBody) {
      const { position, normal, cluster } = this.actor.geometry.attributes;
      this.surface.fit(w, patch, position.array, normal.array, cluster.array, this.frame.count, this.frame.spread);
      position.needsUpdate = normal.needsUpdate = true;
      this.contact.measure(w, position.array, cluster.array, this.frame.count, dt);
    }
    if (this.busy || this.error) return;
    const { heading, speed, vy, grounded, spread, impact } = w;
    this.forward = [Math.sin(heading), 0, Math.cos(heading)];
    const velocity: Vec = [speed * this.forward[0], vy, speed * this.forward[2]];
    const d = Math.min(0.067, this.elapsed);
    this.elapsed = 0;
    this.face.update(d, velocity, grounded, false, false);
    this.actor.setFace(this.face);

    const input: FrameInput = {
      anchor: [0, 0, 0],
      velocity,
      forward: this.forward,
      spread,
      grounded,
      recalling: this.recalling,
      impact,
      pose: this.pose,
      dt: d,
      quality,
      commands: this.commands.splice(0),
      generation: 1,
      shapeBlend: 1,
      dew, dewWater: w.wet, dewLanding: this.dewLanding,
      glideAmount: w.umbrella.openAmount,
      submerged: w.wet,
      jumpStretch: Math.max(0, vy / 6),
      supportPatch: patch,
    };
    if(this.mobileBody){
      this.frame=this.mobileBody.frame(input);
      this.actor.receive(this.frame);
      this.surface.capture(this.frame.positions,this.frame.normals,this.frame.count);
      const {position,normal,cluster}=this.actor.geometry.attributes;
      this.surface.fit(w,patch,position.array,normal.array,cluster.array,this.frame.count,this.frame.spread);
      this.contact.measure(w,position.array,cluster.array,this.frame.count,dt);
      return;
    }
    // The chamber stores heights above local support. BodySurface maps them back to the current planet.
    const world = this.first
      ? {
          boxes: [{ min: [-8, -1, -8] as Vec, max: [8, 0, 8] as Vec, name: 'planet-chamber-floor' }],
          surfaces: [],
          bounds: { min: [-10, -10, -10] as Vec, max: [10, 10, 10] as Vec },
        }
      : undefined;
    const old = this.frame;
    const recycle = old ? { positions: old.positions, normals: old.normals, slots: old.slots } : undefined;
    this.worker!.postMessage(
      { input, world, recycle },
      old ? [old.positions.buffer, old.normals.buffer, old.slots.buffer] : [],
    );
    this.first = false;
    this.busy = true;
  }

  draw(
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    w: Walker,
    time: number,
    element: number,
    opticsState: PlanetOpticsState,
    quality: Quality = 'balanced',
  ) {
    this.optics.draw(this.renderer, scene, camera, opticsState);
    this.invQ.copy(w.q).invert();

    // Rotate planet sun direction into local chamber frame & sync live sky reflection colours
    this.chamberU.uSunDir.value.copy(opticsState.sunDir).applyQuaternion(this.invQ).normalize();
    this.chamberU.uSunColor.value.copy(opticsState.sunColor);
    this.chamberU.uSkyHorizon.value.copy(opticsState.skyHorizon);
    this.chamberU.uSkyZenith.value.copy(opticsState.skyZenith);
    this.chamberU.uDaylight.value = opticsState.daylight;

    const uniforms = this.actor.material.uniforms;
    uniforms.uPlanetWater.value.set(w.ground.r, w.alt);
    uniforms.uPlanetTint.value.set(w.ground.p.water.shallow);
    this.camera.copy(camera);
    this.camera.position.sub(w.ground.point(w.n, w.alt)).applyQuaternion(this.invQ);
    this.camera.quaternion.premultiply(this.invQ);
    this.camera.updateMatrixWorld();

    // Pass post-processed display-referred resolvedTarget.texture so glass refraction matches Dew Island clarity
    this.actor.render(
      { color: this.optics.resolvedTarget.texture, depth: this.optics.target.depthTexture, time },
      this.forward,
      element,
      quality,
    );
    const drawDt = this.lastDrawTime > 0 ? Math.min(0.05, Math.max(0, time - this.lastDrawTime)) : 1 / 60;
    this.lastDrawTime = time;
    this.updraft.update(drawDt, [0, 0, 0], w.umbrella.updraftAmount, w.umbrella.openAmount, element, !w.wet);
    if (this.updraft.root.visible) {
      const auto = this.renderer.autoClear;
      this.renderer.autoClear = false;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.updraftScene, this.camera);
      this.renderer.autoClear = auto;
    }
  }

  dispose() {
    this.worker?.terminate();
    this.updraft.dispose();
    this.actor.dispose();
  }
}
