import * as T from 'three';
import { SlimeRenderer } from '../slime/render';
import { FaceDirector } from '../slime/face';
import { idlePose, type FrameInput, type MeshFrame, type Quality, type Vec } from '../slime/types';
import { Walker } from './world';
import { PlanetOptics, type PlanetOpticsState } from './optics';

// The PBF chamber moves with the foot. Transport its entire basis, including all
// particle positions and velocities, by applying the inverse frame to the camera and sun.
export class PlanetBody {
  worker = new Worker(new URL('../slime/sim.worker.ts', import.meta.url), { type: 'module' });
  camera = new T.PerspectiveCamera();
  actor: SlimeRenderer;
  face = new FaceDirector();
  private readonly chamberU = {
    uSunDir: { value: new T.Vector3(0.5, 0.75, -0.25).normalize() },
    uSunColor: { value: new T.Color(0xffefd0) },
    uSkyHorizon: { value: new T.Color(0x9ad3e6) },
    uSkyZenith: { value: new T.Color(0x317cc4) },
    uDaylight: { value: 1 },
  };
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

    this.worker.onerror = (e) => (this.error = e.message);
    this.worker.onmessage = (e) => {
      this.busy = false;
      if (e.data.error) {
        this.error = e.data.error;
        return;
      }
      this.frame = e.data;
      this.actor.receive(e.data);
    };
  }

  warm() {
    const r = this.renderer, target = r.getRenderTarget();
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
    if (this.busy || this.error) return;
    const { heading, speed, vy, grounded, spread, impact } = w;
    this.forward = [Math.sin(heading), 0, Math.cos(heading)];
    const velocity: Vec = [speed * this.forward[0], vy, speed * this.forward[2]];
    const d = Math.min(0.067, this.elapsed);
    this.elapsed = 0;
    this.face.update(d, velocity, grounded, false, false);
    this.actor.setFace(this.face);

    // Sample the support in chamber coordinates so the original soft surface conforms to hills.
    const support = (x: number, z: number) => {
      const ray = new T.Vector3(x, w.ground.r + w.alt, z).normalize().applyQuaternion(w.q);
      return w.ground.floor(ray);
    };
    const normal: Vec = grounded
      ? (new T.Vector3(support(-0.28, 0) - support(0.28, 0), 0.56, support(0, -0.28) - support(0, 0.28))
          .normalize()
          .toArray() as Vec)
      : [0, 1, 0];

    // Only engage tilted ridePlane on steeper hills; on gentle ground let the flat chamber floor box drive the exact Dew-Island spring & UE Dome bell-flare silhouette.
    const useTiltPlane = grounded && normal[1] < 0.992;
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
      glideAmount: w.umbrella.openAmount,
      submerged: w.wet,
      jumpStretch: Math.max(0, vy / 6),
      ridePlane: useTiltPlane ? { point: [0, 0, 0], normal } : null,
    };
    // Provide a chamber floor at y = 0 so surface.ts's onPlane() triggers the exact same UE Dome bell-flare skirt as Dew Island!
    const world = this.first
      ? {
          boxes: [{ min: [-8, -1, -8] as Vec, max: [8, 0, 8] as Vec, name: 'planet-chamber-floor' }],
          surfaces: [],
          bounds: { min: [-10, -10, -10] as Vec, max: [10, 10, 10] as Vec },
        }
      : undefined;
    const old = this.frame;
    const recycle = old ? { positions: old.positions, normals: old.normals, slots: old.slots } : undefined;
    this.worker.postMessage(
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
  }

  dispose() {
    this.worker.terminate();
    this.actor.dispose();
  }
}
