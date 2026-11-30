import * as THREE from 'three';
import {groundFields, type GroundFields} from './ground-fields';

/**
 * Ground cover map for the main island, sampled by the terrain material:
 *   R  sky visibility (1 open … 0 under trees, eaves and bridges)
 *   G  run-off (damp ground)
 *   B  convexity (0 hollow, 0.5 level, 1 hump)
 * G and B come from the height grid on the CPU. R is baked on the GPU: the scene is drawn once from above into a
 * depth target and everything standing more than a metre above the ground shades the ground around it.
 * It changes colour and roughness only; heights and collision are untouched.
 */
const MARGIN = 6, PX_PER_M = 3.4;

const openSky = () => { const t = new THREE.DataTexture(new Uint8Array([255, 0, 128, 255]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; };

class GroundCover {
  /** Shared by every material that samples the map; `value` is swapped when a bake finishes. */
  readonly uniform: {value: THREE.Texture} = {value: openSky()};
  /** (min x, min z, 1 / width, 1 / depth) of the mapped rectangle in world metres. */
  readonly rect = new THREE.Vector4(0, 0, 1, 1);
  fields: GroundFields | null = null;
  bakes = 0;

  private min: [number, number] = [0, 0];
  private max: [number, number] = [1, 1];
  private fieldTex: THREE.DataTexture | null = null;
  private depthRT: THREE.WebGLRenderTarget | null = null;
  /** The baked map, for QA read-back. */
  coverRT: THREE.WebGLRenderTarget | null = null;
  private depthMat: THREE.MeshDepthMaterial | null = null;
  private quad: THREE.Mesh | null = null;
  private quadScene: THREE.Scene | null = null;
  private quadCam: THREE.OrthographicCamera | null = null;
  private topCam: THREE.OrthographicCamera | null = null;
  private schedule = [2, 6, 14];
  private clearColor = new THREE.Color();

  /** Build the CPU fields for a rectangle of ground. Until the first bake the map reads “open sky”. */
  init(heightAt: (x: number, z: number) => number, min: [number, number], max: [number, number]) {
    if (this.fields) return;
    this.min = [min[0] - MARGIN, min[1] - MARGIN]; this.max = [max[0] + MARGIN, max[1] + MARGIN];
    const clampX = (x: number) => Math.min(max[0], Math.max(min[0], x)), clampZ = (z: number) => Math.min(max[1], Math.max(min[1], z));
    const f = this.fields = groundFields((x, z) => heightAt(clampX(x), clampZ(z)), this.min, this.max, 1);
    // Texel centres sit on the grid points, so stretch the rectangle by half a cell on each side.
    this.rect.set(this.min[0] - 0.5, this.min[1] - 0.5, 1 / f.width, 1 / f.height);
    const n = f.width * f.height, bytes = new Uint8Array(n * 4), half = new Uint16Array(n * 4);
    for (let i = 0; i < n; i++) {
      bytes[i * 4] = 255; bytes[i * 4 + 1] = Math.round(f.flow[i] * 255); bytes[i * 4 + 2] = Math.round(f.convexity[i] * 255); bytes[i * 4 + 3] = 255;
      half[i * 4] = THREE.DataUtils.toHalfFloat(f.elevation[i]); half[i * 4 + 1] = THREE.DataUtils.toHalfFloat(f.flow[i]);
      half[i * 4 + 2] = THREE.DataUtils.toHalfFloat(f.convexity[i]); half[i * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
    }
    const open = new THREE.DataTexture(bytes, f.width, f.height, THREE.RGBAFormat);
    open.magFilter = open.minFilter = THREE.LinearFilter; open.needsUpdate = true;
    this.uniform.value = open;
    this.fieldTex = new THREE.DataTexture(half, f.width, f.height, THREE.RGBAFormat, THREE.HalfFloatType);
    this.fieldTex.magFilter = this.fieldTex.minFilter = THREE.LinearFilter; this.fieldTex.needsUpdate = true;
  }

  /** Ask for a fresh bake on the next frame (for example after buildings change). */
  invalidate() { this.schedule.push(0); }

  /** Call once per frame before the main render. Bakes a few times while the island finishes loading. */
  update(time: number, renderer: THREE.WebGLRenderer, scene: THREE.Scene, hide: THREE.Object3D[] = []) {
    if (!this.fields || !this.schedule.length || time < this.schedule[0]) return;
    this.schedule.shift();
    this.bake(renderer, scene, hide);
  }

  private bake(renderer: THREE.WebGLRenderer, scene: THREE.Scene, hide: THREE.Object3D[]) {
    const w = this.max[0] - this.min[0] + 1, d = this.max[1] - this.min[1] + 1, top = 34, near = 0.5, far = 46;
    const pw = Math.round(w * PX_PER_M), ph = Math.round(d * PX_PER_M);
    if (!this.depthRT) {
      this.depthRT = new THREE.WebGLRenderTarget(pw, ph, {depthBuffer: true, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter});
      this.coverRT = new THREE.WebGLRenderTarget(pw, ph, {depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter});
      this.depthMat = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide});
      const cam = this.topCam = new THREE.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, near, far);
      cam.position.set(this.min[0] - 0.5 + w / 2, top, this.min[1] - 0.5 + d / 2);
      cam.up.set(0, 0, -1); cam.lookAt(cam.position.x, 0, cam.position.z); cam.updateMatrixWorld();
      this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.quadScene = new THREE.Scene();
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false,
        uniforms: {
          uDepth: {value: this.depthRT.texture}, uFields: {value: this.fieldTex},
          uRange: {value: new THREE.Vector3(top, near, far)}, uTexel: {value: new THREE.Vector2(1 / w, 1 / d)},
        },
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `
          #include <packing>
          uniform sampler2D uDepth, uFields; uniform vec3 uRange; uniform vec2 uTexel; varying vec2 vUv;
          // Height of whatever stands at this spot above the ground there (metres). The top view is flipped in z.
          float above(vec2 uv){
            float sceneY = uRange.x - (uRange.y + unpackRGBAToDepth(texture2D(uDepth, vec2(uv.x, 1. - uv.y))) * (uRange.z - uRange.y));
            return sceneY - texture2D(uFields, uv).r;
          }
          void main(){
            float shade = smoothstep(1., 2.4, above(vUv)) * 1.6, total = 1.6;
            // Golden-angle spiral out to 3.4 m: a soft pool of shade round trunks and along walls.
            for(int i = 1; i <= 20; i++){
              float fi = float(i), r = 3.4 * sqrt(fi / 20.), a = fi * 2.39996;
              float wgt = 1. - .6 * fi / 20.;
              shade += smoothstep(1., 2.4, above(vUv + vec2(cos(a), sin(a)) * r * uTexel)) * wgt; total += wgt;
            }
            vec4 f = texture2D(uFields, vUv);
            gl_FragColor = vec4(1. - clamp(shade / total * 1.25, 0., 1.), f.g, f.b, 1.);
          }`,
      }));
      this.quad.frustumCulled = false;
      this.quadScene.add(this.quad);
    }
    const target = renderer.getRenderTarget(), override = scene.overrideMaterial, background = scene.background, autoClear = renderer.autoClear;
    const shadowAuto = renderer.shadowMap.autoUpdate, shadowNeeds = renderer.shadowMap.needsUpdate, alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clearColor);
    const hidden = hide.filter(o => o.visible);
    for (const o of hidden) o.visible = false;
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    scene.overrideMaterial = this.depthMat; scene.background = null; renderer.autoClear = true;
    renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(this.depthRT);
    renderer.render(scene, this.topCam!);
    scene.overrideMaterial = override; scene.background = background;
    for (const o of hidden) o.visible = true;
    renderer.setRenderTarget(this.coverRT);
    renderer.render(this.quadScene!, this.quadCam!);
    renderer.setRenderTarget(target);
    renderer.setClearColor(this.clearColor, alpha); renderer.autoClear = autoClear;
    renderer.shadowMap.autoUpdate = shadowAuto; renderer.shadowMap.needsUpdate = shadowNeeds;
    this.uniform.value = this.coverRT!.texture;
    this.bakes++;
  }
}

export const groundCover = new GroundCover();

/** GLSL: `groundCoverAt(worldXZ)` returns (sky visibility, run-off, convexity); open, dry and level outside the map. */
export const groundCoverShader = `
uniform sampler2D uGroundCover; uniform vec4 uGroundCoverRect;
vec3 groundCoverAt(vec2 xz){
  vec2 uv = (xz - uGroundCoverRect.xy) * uGroundCoverRect.zw;
  if(uv.x <= 0. || uv.y <= 0. || uv.x >= 1. || uv.y >= 1.) return vec3(1., 0., .5);
  return texture2D(uGroundCover, uv).rgb;
}`;
