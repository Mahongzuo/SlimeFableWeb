import { installFilm } from './film';
import { waterEffects } from './water';
import { releaseBorrowed } from './borrowed';
import type { SlimeCharacter } from '../../slime/character';
// A terminated terrain worker can keep its creation realm alive in Chromium.
// Create workers in the host realm and sever their callbacks on completion.
// The pool deliberately has no back-reference to the frame.
type Pool = { workers: Set<Worker>; urls: Set<string>; cancel: () => void };
const pools = new WeakMap<HTMLIFrameElement, Pool>();
function workerType(workers: Set<Worker>, urls: Set<string>) {
  return class TerrainWorker extends Worker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      workers.add(this);
      if (String(url).startsWith('blob:')) urls.add(String(url));
    }
    override terminate() {
      this.onmessage = this.onerror = this.onmessageerror = null;
      workers.delete(this);
      super.terminate();
    }
  };
}
export function releaseFrame(frame?: HTMLIFrameElement) {
  if (!frame) return;
  const pool = pools.get(frame);
  if (pool) {
    pool.cancel();
    for (const w of pool.workers) w.terminate();
    for (const url of pool.urls) URL.revokeObjectURL(url);
    pools.delete(frame);
  }
  const win = frame.contentWindow as any;
  if (win)
    for (const key of [
      'stage',
      'world',
      'director',
      'debugView',
      'drawWorld',
      'renderAt',
      'stats',
      'setNight',
      'ready',
    ])
      delete win[key];
  frame.onload = null;
  frame.remove();
}
export async function loadStage(frame: HTMLIFrameElement, n: number, balanced: boolean) {
  const url = new URL('atlas/vol' + n + '.js', document.baseURI).href;
  const pool: Pool = { workers: new Set(), urls: new Set(), cancel: () => {} };
  const cancelled = new Promise<never>((_, reject) => {
    pool.cancel = () => reject(new Error('Atlas travel cancelled'));
  });
  pools.set(frame, pool);
  const mod = await Promise.race([import(/* @vite-ignore */ url), cancelled]);
  const WorkerClass = workerType(pool.workers, pool.urls);
  // mount installs a fresh srcdoc document before reading its Worker constructor.
  frame.addEventListener('load', () => {
    if (frame.contentWindow) (frame.contentWindow as any).Worker = WorkerClass;
  });
  return Promise.race([mod.mount(frame, balanced), cancelled]);
}
export function releaseStage(stage: any) {
  if (!stage) return;
  stage.pipeline.actor = stage.pipeline.local = undefined;
  releaseBorrowed(stage);
  stage.disposeActor?.();
  stage.scene.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [].concat(o.material || []) as any[]) m.dispose?.();
  });
  stage.pipeline.dispose();
  stage.renderer.dispose();
  stage.renderer.forceContextLoss();
}
// The original water pass packs resolved scene depth into alpha. Sample that copy,
// never the active framebuffer. The actor camera stays in local sector coordinates.
export function installActor(stage: any, s: SlimeCharacter, ctx: any) {
  const { T, pipeline, renderer, scene } = stage,
    cam = new T.PerspectiveCamera(),
    actor = new T.Scene();
  const light = new T.DirectionalLight(0xffe5bd, 2.1);
  light.position.set(7, 12, 4);
  scene.add(light, new T.HemisphereLight(0xfff5df, 0x827579, 1.7));
  const mesh = s.renderer.mesh,
    src = mesh.material;
  const mat = new T.ShaderMaterial({
    vertexShader: src.vertexShader.replace(
      'viewMatrix*vec4(vWorld,1.)',
      'viewMatrix*(cluster<.5?modelMatrix*vec4(vWorld,1.):vec4(vWorld,1.))',
    ),
    fragmentShader:
      'uniform float atlasDive;\n' +
      src.fragmentShader
        .replace(
          'max(body,vec3(0.))',
          'max(body*1.35+vec3(.045,.17,.19)*(.45+pow(1.-ndv,2.))+atlasDive*vec3(.16,.72,.86)*pow(1.-ndv,2.5),vec3(0.))',
        )
        .replace(/(texture2D\(uDepth,\s*\w+\))\.[rx]/g, '$1.a'),
    uniforms: { ...src.uniforms, atlasDive: { value: 0 } },
  });
  const geo = new T.BufferGeometry(),
    body = new T.Mesh(geo, mat);
  body.frustumCulled = false;
  actor.add(body);
  for (const [k, a] of Object.entries(mesh.geometry.attributes) as any[])
    geo.setAttribute(k, new T.BufferAttribute(a.array, a.itemSize));
  const water = waterEffects(stage, s, ctx, cam),
    film = installFilm(stage, s, cam);
  stage.resetContact = water.reset;
  stage.disposeActor = () => {
    film.dispose();
    water.dispose();
    stage.resetContact = undefined;
    for (const key of ['uBackground', 'uDepth']) {
      if (src.uniforms[key]?.value === pipeline.sceneCopy.texture) src.uniforms[key].value = null;
    }
    geo.dispose();
    mat.dispose();
    actor.clear();
  };
  pipeline.actor = () => {
    if (stage.spectate) {
      water.hide();
      return;
    }
    cam.position.copy(ctx.camera.position);
    cam.quaternion.copy(ctx.camera.quaternion);
    cam.near = stage.camera.near;
    cam.far = stage.camera.far;
    cam.projectionMatrix.copy(stage.camera.projectionMatrix);
    cam.projectionMatrixInverse.copy(stage.camera.projectionMatrixInverse);
    cam.updateMatrixWorld();
    film.draw();
    water.draw();
    s.render({
      atlas: true,
      width: pipeline.w,
      height: pipeline.h,
      camera: cam,
      color: pipeline.sceneCopy.texture,
      depth: pipeline.sceneCopy.texture,
      time: stage.clock,
      draw: () => {
        for (const [k, a] of Object.entries(geo.attributes) as any[]) {
          a.array = mesh.geometry.attributes[k].array;
          a.needsUpdate = true;
        }
        // Scale around the feet, leaving the live fluid solver untouched.
        const t = Math.min(1, (performance.now() - (stage.arrival ?? -1000)) / 540),
          d = stage.departure ?? 0;
        const bounce = Math.sin(t * Math.PI * 3) * (1 - t) * 0.24;
        const width = (1 - 0.85 * d) * (1 + bounce),
          height = (1 - 0.48 * d) * (1 - bounce);
        body.scale.set(width, height, width);
        body.position.set(
          s.position[0] * (1 - width),
          s.position[1] * (1 - height) + d * 0.6,
          s.position[2] * (1 - width),
        );
        geo.setDrawRange(0, mesh.geometry.drawRange.count);
        mat.uniforms.atlasDive.value = s.submerged ? 1 : 0;
        mat.uniforms.uSun.value.set(1, 1, 0.35).normalize();
        renderer.setRenderTarget(pipeline.main);
        renderer.render(actor, cam);
      },
    } as any);
  };
}
export function follow(stage: any, i: number, c: any, t: number) {
  stage.poseWedges(stage.world.wedges, t, false);
  const group = stage.world.wedges[i].group,
    cam = stage.camera;
  stage.sector = group;
  cam.position.copy(c.position).applyQuaternion(group.quaternion).add(group.position);
  cam.quaternion.copy(group.quaternion).multiply(c.quaternion);
  cam.fov = c.fov;
  stage.clock = t;
  stage.drawFrame(t);
}
