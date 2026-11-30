import * as THREE from 'three';
import {createPage} from './small-magic/page.js';
import {bindMagicScreen} from './contracts';

export class MagicScreen {
  private page?: ReturnType<typeof createPage>;
  private input: any;
  private output: any;
  private copy?: { material:any; quad:any; scene:any; camera:any };
  private readonly unbind: () => void;
  private readonly center = new THREE.Vector3();
  constructor(private renderer: any, private state: () => any) {
    this.unbind = bindMagicScreen(renderer, this);
  }
  get active() { return !!this.state()?.active; }
  prepare(width: number, height: number, scratch: THREE.WebGLRenderTarget, display: boolean,
          compositeActor: (input: THREE.WebGLRenderTarget) => void) {
    const page = this.page ??= createPage(this.renderer);
    const input = this.copyScene(scratch.texture, scratch.depthTexture, width, height);
    compositeActor(input);
    if (display) {
      page.composite(input.texture, input.depthTexture, width, height, scratch, 1);
    } else {
      this.output = this.target(this.output, width, height);
      page.composite(input.texture, input.depthTexture, width, height, this.output, 1);
    }
  }
  private target(old: any, width: number, height: number) {
    if (!old) return new THREE.WebGLRenderTarget(width, height, {type: THREE.HalfFloatType, depthBuffer: false});
    old.setSize(width, height);
    return old;
  }
  stageInput(width: number, height: number) {
    if (!this.input) {
      this.input = new THREE.WebGLRenderTarget(width,height,{type:THREE.HalfFloatType,depthBuffer:true});
      this.input.depthTexture = new THREE.DepthTexture(width,height,THREE.UnsignedIntType);
    }
    this.input.setSize(width,height);
    return this.input;
  }
  copyScene(color: any, depth: any, width: number, height: number) {
    const input = this.stageInput(width,height);
    if (!this.copy) {
      const material = new THREE.ShaderMaterial({
        name: 'SmallMagicDepthCopy',
        uniforms:{ sceneColor:{value:null}, sceneDepth:{value:null} },
        depthTest:true, depthWrite:true, depthFunc:THREE.AlwaysDepth,
        vertexShader:'varying vec2 uvScene; void main(){ uvScene=uv; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader:'uniform sampler2D sceneColor,sceneDepth; varying vec2 uvScene; void main(){ gl_FragColor=texture2D(sceneColor,uvScene); gl_FragDepth=texture2D(sceneDepth,uvScene).r; }'
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
      const scene = new THREE.Scene(); scene.add(quad);
      this.copy = {material,quad,scene,camera:new THREE.Camera()};
    }
    this.copy.material.uniforms.sceneColor.value=color;
    this.copy.material.uniforms.sceneDepth.value=depth;
    this.renderer.setRenderTarget(input);
    this.renderer.render(this.copy.scene,this.copy.camera);
    return input;
  }
  resolve(color: any, depth: any, camera: any, width: number, height: number, screen = false) {
    const state = this.state();
    const page = this.page ??= createPage(this.renderer);
    const center = state.point ?? this.center;
    const distance = center.distanceTo(camera.position);
    const weight = 1 - .85 * THREE.MathUtils.smoothstep(distance, 6, 32);
    page.doom = state.doom ?? 0;
    page.doomWarm = state.doomWarm ?? 0;
    const tint = state.doomTint ?? [.52, .44, .65, .08];
    page.doomTint(tint[0], tint[1], tint[2], tint[3]);
    page.white = state.white ?? 0;
    page.ink = state.ink ?? 0;
    page.blaze = state.blaze ?? 0;
    page.rewind = state.rewind ?? 0;
    page.wave = state.wave ?? 9;
    page.hole(camera, state.holeCenter ?? center, state.holeRadius ?? 0, state.holePower ?? 0, state.holeBlur ?? 0);
    page.shock(camera, center, state.shockRadius ?? 0, state.shockPower ?? 0);
    page.cleave(state.cleave ?? null);
    if (!screen) this.output = this.target(this.output, width, height);
    page.composite(color, depth, width, height, screen ? null : this.output, weight);
    return screen ? null : this.output.texture;
  }
  dispose() {
    this.unbind();
    this.page?.dispose();
    this.copy?.quad.geometry.dispose(); this.copy?.material.dispose();
    this.input?.dispose();
    this.output?.dispose();
  }
}
