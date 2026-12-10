import { TrailDecals } from '../../slime/wet-film';
import type { SlimeCharacter } from '../../slime/character';

// The two WebGL contexts cannot share render targets. Route the same solver
// contacts through an independent island film simulation for this volume.
export function installFilm(stage: any, s: SlimeCharacter, camera: any) {
  const { T, renderer, pipeline } = stage,
    original = s.decals;
  const film = new TrailDecals(T, s.world, { renderer, camera, sun: { position: stage.G.uSunDir.value } });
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
  return {
    draw() {
      const main = pipeline.main,
        source = { color: main.texture, depth: main.depthTexture };
      layer.setSize(main.width, main.height);
      const clear = renderer.getClearColor(new T.Color()),
        alpha = renderer.getClearAlpha();
      renderer.setRenderTarget(layer);
      renderer.setClearColor(0, 0);
      renderer.clear(true, false, false);
      renderer.setClearColor(clear, alpha);
      // Sample real scene depth while the detached layer is bound. This keeps
      // trails on steps and slopes without reading the active depth attachment.
      film.render({ ...source, target: layer }, source, s.quality);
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
