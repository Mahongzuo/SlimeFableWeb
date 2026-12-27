import {mobile,mobileBudget} from '../../game/mobile';
import { installFilm } from './film';
import { installShadows, type SlimeTransform } from './shadow';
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
  return Promise.race([mod.mount(frame, balanced||mobile, mobile?()=>mobileBudget.auto?mobileBudget.scale:balanced?.85:1.1:null), cancelled]);
}
export function releaseStage(stage: any) {
  if (!stage) return;
  stage.climate?.release();
  stage.pipeline.actor = stage.pipeline.local = stage.pipeline.beforeWater = undefined;
  stage.beforeShadow = undefined;
  releaseBorrowed(stage);
  stage.disposeActor?.();
  stage.world?.models?.dispose();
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
  const { T, pipeline, renderer, scene, G } = stage,
    cam = new T.PerspectiveCamera(),
    actor = new T.Scene(),
    mirrorScene = new T.Scene();
  const light = new T.DirectionalLight(0xffe5bd, 2.1);
  light.position.set(7, 12, 4);
  scene.add(stage.keyLight=light, stage.fill=new T.HemisphereLight(0xfff5df, 0x827579, 1.7));
  const mesh = s.renderer.mesh,
    src = mesh.material;

  const bodyVertex = src.vertexShader.replace(
    'viewMatrix*vec4(vWorld,1.)',
    'viewMatrix*(cluster<.5?modelMatrix*vec4(vWorld,1.):vec4(vWorld,1.))',
  );
  const bodyFragment =
    'uniform float atlasDive,atlasOcclude,atlasNight;\nuniform sampler2D atlasSceneDepth;\n' +
    src.fragmentShader
      .replace(
        'void main(){',
        'void main(){if(atlasOcclude>.5&&gl_FragCoord.z>texture2D(atlasSceneDepth,gl_FragCoord.xy/uResolution).r+.00001)discard;',
      )
      .replace(
        'max(body,vec3(0.))',
        'max(body*(1.35-.68*atlasNight)+vec3(.045,.17,.19)*(.45+pow(1.-ndv,2.))+atlasDive*vec3(.16,.72,.86)*pow(1.-ndv,2.5),vec3(0.))',
      )
      .replace(/(texture2D\(uDepth,\s*\w+\))\.[rx]/g, '$1.a');

  const mat = new T.ShaderMaterial({
    vertexShader: bodyVertex,
    fragmentShader: bodyFragment,
    uniforms: {
      ...src.uniforms,
      atlasNight: G.uNight,
      atlasDive: { value: 0 },
      atlasOcclude: { value: 0 },
      atlasSceneDepth: { value: null },
    },
  });

  // Planar mirror variant: reflects vertices across y = uReflPlaneY in local sector space
  // and evaluates Fresnel/shading from the mirrored eye so undersides reflect accurately.
  const mirrorVertex =
    'uniform float uReflPlaneY;\nvarying float vOrigY;\n' +
    src.vertexShader.replace(
      'gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);',
      `vec3 wp=cluster<.5?(modelMatrix*vec4(vWorld,1.)).xyz:vWorld;
       vWorld=wp;vOrigY=wp.y;
       vec3 mp=vec3(wp.x,2.*uReflPlaneY-wp.y,wp.z);
       gl_Position=projectionMatrix*viewMatrix*vec4(mp,1.);`,
    );
  const mirrorFragment =
    'uniform float atlasNight,uReflPlaneY;\nvarying float vOrigY;\n' +
    src.fragmentShader
      .replace('void main(){', 'void main(){if(vOrigY<uReflPlaneY-.04)discard;')
      .replace(/cameraPosition/g, 'vec3(cameraPosition.x,2.*uReflPlaneY-cameraPosition.y,cameraPosition.z)')
      .replace(
        'max(body,vec3(0.))',
        'max(body*(1.35-.68*atlasNight)+vec3(.045,.17,.19)*(.45+pow(1.-ndv,2.)),vec3(0.))',
      )
      .replace(/(texture2D\(uDepth,\s*\w+\))\.[rx]/g, '$1.a');

  const mirrorMat = new T.ShaderMaterial({
    vertexShader: mirrorVertex,
    fragmentShader: mirrorFragment,
    side: T.DoubleSide,
    uniforms: {
      ...src.uniforms,
      uResolution: { value: new T.Vector2() },
      uNear: { value: 0.25 },
      uFar: { value: 60000 },
      uSun: { value: new T.Vector3(0.4, 0.85, 0.3).normalize() },
      atlasNight: G.uNight,
      uReflectionPass: { value: 1 },
      uReflPlaneY: { value: 0 },
    },
  });

  const geo = new T.BufferGeometry(),
    body = new T.Mesh(geo, mat),
    mirrorBody = new T.Mesh(geo, mirrorMat);
  body.frustumCulled = false;
  mirrorBody.frustumCulled = false;
  actor.add(body);
  mirrorScene.add(mirrorBody);
  const crowns=s.renderer.palm.layer(mat.uniforms);
  const mirrorCrowns=s.renderer.palm.layer(mirrorMat.uniforms,true);
  body.add(crowns);
  mirrorBody.add(mirrorCrowns);
  for (const [k, a] of Object.entries(mesh.geometry.attributes) as any[])
    geo.setAttribute(k, new T.BufferAttribute(a.array, a.itemSize));

  // Offscreen slime target (transparent background + depth) feeds wet-film SSR so trails reflect the slime.
  const actorTarget = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: true,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  });
  actorTarget.depthTexture = new T.DepthTexture(1, 1, T.FloatType);
  actorTarget.depthTexture.minFilter = actorTarget.depthTexture.magFilter = T.NearestFilter;

  const shadows = installShadows(stage, s, geo);
  const invSector = new T.Quaternion();
  const localSun = new T.Vector3(0.4, 0.85, 0.3).normalize();

  function syncCamera() {
    cam.position.copy(ctx.camera.position);
    cam.quaternion.copy(ctx.camera.quaternion);
    cam.near = stage.camera.near;
    cam.far = stage.camera.far;
    cam.projectionMatrix.copy(stage.camera.projectionMatrix);
    cam.projectionMatrixInverse.copy(stage.camera.projectionMatrixInverse);
    cam.updateMatrixWorld();
  }

  function syncGeometryAndTransform(): SlimeTransform {
    for (const [k, a] of Object.entries(geo.attributes) as any[]) {
      a.array = mesh.geometry.attributes[k].array;
      if(mobile){a.clearUpdateRanges();a.addUpdateRange(0,mesh.geometry.drawRange.count*a.itemSize)}
      a.needsUpdate = true;
    }
    // Scale around the feet, leaving the live fluid solver untouched.
    const t = Math.min(1, (performance.now() - (stage.arrival ?? -1000)) / 540),
      d = stage.departure ?? 0;
    const bounce = Math.sin(t * Math.PI * 3) * (1 - t) * 0.24;
    const squeeze = stage.boardSquash ?? 0;
    const scale = stage.boardScale ?? 1;
    const width = scale * (1 - 0.85 * d) * (1 + bounce) / Math.sqrt(1 - squeeze),
      height = scale * (1 - 0.48 * d) * (1 - bounce) * (1 - squeeze);
    const shiftX = s.position[0] * (1 - width);
    const shiftY = s.position[1] * (1 - height) + d * 0.6;
    const shiftZ = s.position[2] * (1 - width);
    body.scale.set(width, height, width);
    body.position.set(shiftX, shiftY, shiftZ);
    mirrorBody.scale.set(width, height, width);
    mirrorBody.position.set(shiftX, shiftY, shiftZ);
    geo.setDrawRange(0, mesh.geometry.drawRange.count);
    const off = src.uniforms.uOffset?.value;
    return {
      offset: off ? [off.x, off.y, off.z] : [0, 0, 0],
      scale: [width, height, width],
      shift: [shiftX, shiftY, shiftZ],
    };
  }

  function syncLocalSun() {
    if (stage.sector) {
      invSector.copy(stage.sector.quaternion).invert();
      localSun.copy(G.uSunDir.value).applyQuaternion(invSector);
      if (localSun.y < 0.16) localSun.y = 0.16;
      localSun.normalize();
    }
    mat.uniforms.uSun.value.copy(localSun);
    mirrorMat.uniforms.uSun.value.copy(localSun);
  }

  stage.beforeShadow = () => {
    // The disc normally pushes the near plane up to 12 m high above the
    // ground. Keep the tail, rotor and passenger inside the same frustum.
    if(stage.boardScale && stage.camera.near>.45){
      stage.camera.near=.45;
      stage.camera.updateProjectionMatrix();
    }
    const transform = syncGeometryAndTransform();
    shadows.syncCaster(transform);
  };

  function renderMirror(target: any, planeY: number) {
    if (!s.renderer.frame || mesh.geometry.drawRange.count <= 0) return false;
    syncCamera();
    syncGeometryAndTransform();
    syncLocalSun();
    let drawn = false;
    s.render({
      atlas: true,
      width: target.width,
      height: target.height,
      camera: cam,
      color: pipeline.sceneCopy.texture,
      depth: pipeline.sceneCopy.texture,
      time: stage.clock,
      draw: () => {
        mirrorMat.uniforms.uReflPlaneY.value = planeY;
        mirrorMat.uniforms.uResolution.value.set(target.width, target.height);
        mirrorMat.uniforms.uNear.value = cam.near;
        mirrorMat.uniforms.uFar.value = cam.far;
        const prevTarget = renderer.getRenderTarget();
        const prevAuto = renderer.autoClear;
        const clear = renderer.getClearColor(new T.Color());
        const alpha = renderer.getClearAlpha();
        renderer.autoClear = true;
        renderer.setRenderTarget(target);
        renderer.setClearColor(0, 0);
        renderer.clear(true, true, false);
        renderer.render(mirrorScene, cam);
        renderer.setClearColor(clear, alpha);
        renderer.autoClear = prevAuto;
        renderer.setRenderTarget(prevTarget);
        drawn = true;
      },
    } as any);
    return drawn;
  }

  const water = waterEffects(stage, s, ctx, cam, mobile?undefined:renderMirror),
    film = installFilm(stage, s, cam);
  stage.resetContact = water.reset;
  stage.disposeActor = () => {
    stage.beforeShadow = undefined;
    shadows.dispose();
    film.dispose();
    water.dispose();
    actorTarget.depthTexture?.dispose();
    actorTarget.dispose();
    stage.resetContact = undefined;
    for (const key of ['uBackground', 'uDepth']) {
      if (src.uniforms[key]?.value === pipeline.sceneCopy.texture) src.uniforms[key].value = null;
    }
    geo.dispose();
    mat.dispose();
    mirrorMat.dispose();
    crowns.material.dispose();
    mirrorCrowns.material.dispose();
    actor.clear();
    mirrorScene.clear();
  };
  pipeline.actor = () => {
    if (stage.spectate) {
      water.hide();
      return;
    }
    syncCamera();
    syncLocalSun();
    const transform = syncGeometryAndTransform();
    const hasBody = !s.humanoid && !!s.renderer.frame && mesh.geometry.drawRange.count > 0;
    const rw = pipeline.main.width,
      rh = pipeline.main.height;
    if (!mobile && (actorTarget.width !== rw || actorTarget.height !== rh)) actorTarget.setSize(rw, rh);

    s.render({
      atlas: true,
      width: rw,
      height: rh,
      camera: cam,
      color: pipeline.sceneCopy.texture,
      depth: pipeline.sceneCopy.texture,
      time: stage.clock,
      draw: () => {
        mat.uniforms.atlasDive.value = s.submerged ? 1 : 0;
        mat.uniforms.uSun.value.copy(localSun);
        if(mobile){
          // No SSR in the phone film. It only samples the resolved scene.
          film.draw();
        }else{
          // Step 1: Render visible slime pixels into offscreen transparent actorTarget for wet-film SSR.
          const clear = renderer.getClearColor(new T.Color()),
            alpha = renderer.getClearAlpha(),
            prevAuto = renderer.autoClear;
          renderer.autoClear = true;
          renderer.setRenderTarget(actorTarget);
          renderer.setClearColor(0, 0);
          renderer.clear(true, true, false);
          if (hasBody) {
            mat.uniforms.atlasOcclude.value = 1;
            mat.uniforms.atlasSceneDepth.value = pipeline.main.depthTexture;
            renderer.render(actor, cam);
            mat.uniforms.atlasOcclude.value = 0;
            // The next draw writes to main. A bound sampler of its depth attachment
            // causes a WebGL feedback loop even when the shader skips that branch.
            mat.uniforms.atlasSceneDepth.value = null;
          }
          renderer.setClearColor(clear, alpha);
          renderer.autoClear = prevAuto;

          // Step 2: Render wet-film trails with real scene + live slime SSR reflections onto main.
          film.draw({ color: actorTarget.texture, depth: actorTarget.depthTexture });

        }
        // Step 3: Draw contact soft shadow + element caustic discs onto ground before the slime body.
        renderer.setRenderTarget(pipeline.main);
        shadows.drawContact(cam, transform);

        // Step 4: Draw splash/bubbles and finally composite the slime body into main with hardware depth.
        water.draw();
        if (hasBody) {
          renderer.setRenderTarget(pipeline.main);
          renderer.render(actor, cam);
        }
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
