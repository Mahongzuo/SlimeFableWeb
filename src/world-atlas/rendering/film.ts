import { TrailDecals } from '../../slime/wet-film';
import type { SlimeCharacter } from '../../slime/character';

// The two WebGL contexts cannot share render targets. Route the same solver
// contacts through an independent island film simulation for this volume.
export function installFilm(stage: any, s: SlimeCharacter, camera: any) {
  const { T, renderer, pipeline, G } = stage,
    original = s.decals;
  const sunLocal = new T.Vector3(0.4, 0.85, 0.3).normalize();
  const film = new TrailDecals(T, s.world, { renderer, camera, sun: { position: sunLocal } });
  film.material.uniforms.uWaterCount.value = 0;
  const layer = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false });
  const scene = new T.Scene(),
    quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { image: { value: layer.texture } },
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:
          'varying vec2 vUv;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,vUv);}',
      }),
    );
  quad.frustumCulled = false;
  scene.add(quad);
  s.decals = film;
  const invSector = new T.Quaternion();
  return {
    draw(actorTarget?: { color: any; depth: any }) {
      const main = pipeline.main,
        source = { color: main.texture, depth: main.depthTexture },
        actor = actorTarget ?? source;
      if (stage.sector) {
        invSector.copy(stage.sector.quaternion).invert();
        sunLocal.copy(G.uSunDir.value).applyQuaternion(invSector);
        if (sunLocal.y < 0.16) sunLocal.y = 0.16;
        sunLocal.normalize();
      }
      const night = G.uNight?.value ?? 0;
      const u = film.material.uniforms;
      u.uDaylight.value = 1 - 0.82 * night;
      // Calibrated to the disc's linear HDR + ACES (exposure 0.78) sky palette so wet films reflect clearly.
      u.uSkyHorizon.value.setRGB(
        0.72 + (0.09 - 0.72) * night,
        0.78 + (0.13 - 0.78) * night,
        0.88 + (0.24 - 0.88) * night,
      );
      u.uSkyZenith.value.setRGB(
        0.34 + (0.03 - 0.34) * night,
        0.58 + (0.07 - 0.58) * night,
        0.96 + (0.16 - 0.96) * night,
      );
      u.uSunColor.value.setRGB(
        2.15 + (0.28 - 2.15) * night,
        1.68 + (0.34 - 1.68) * night,
        1.18 + (0.50 - 1.18) * night,
      );
      layer.setSize(main.width, main.height);
      const clear = renderer.getClearColor(new T.Color()),
        alpha = renderer.getClearAlpha();
      renderer.setRenderTarget(layer);
      renderer.setClearColor(0, 0);
      renderer.clear(true, false, false);
      renderer.setClearColor(clear, alpha);
      // Sample real scene depth while the detached layer is bound, and pass the
      // offscreen slime color + depth so SSR reflects both surroundings and the slime.
      film.render({ ...source, target: layer }, actor, s.quality);
      renderer.setRenderTarget(main);
      renderer.render(scene, camera);
    },
    dispose() {
      s.decals = original;
      original.reset();
      film.dispose();
      layer.dispose();
      quad.geometry.dispose();
      quad.material.dispose();
    },
  };
}
