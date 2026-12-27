import * as T from 'three';

/** Keep one GPU copy of the island while the pointer resizes a draft.
 * Only the guide meshes are drawn on top. World hooks, input and simulation
 * keep running. Never reuse a frame across a camera change or gesture. */
export class DragFrame {
  private overlay = new T.Scene();
  private view = new T.Matrix4();
  private projection = new T.Matrix4();
  private gesture?: unknown;
  private source?: T.Object3D;
  private copies: [T.Object3D, T.Object3D][] = [];
  private buffer?: T.FramebufferTexture;
  private backing = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { frame: { value: null } },
      depthWrite: false,
      depthTest: false,
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        'uniform sampler2D frame; void main(){gl_FragColor=texelFetch(frame,ivec2(gl_FragCoord.xy),0);}',
    })
  );
  constructor() {
    this.backing.frustumCulled = false;
    this.backing.renderOrder = -1000;
    this.overlay.add(this.backing);
  }
  reset() {
    if (!this.source && !this.buffer) return;
    this.source = undefined;
    this.gesture = undefined;
    for (const [, mesh] of this.copies) mesh.removeFromParent();
    this.copies.length = 0;
    this.buffer?.dispose();
    this.buffer = undefined;
    this.backing.material.uniforms.frame.value = null;
  }
  draw(renderer: T.WebGLRenderer, camera: T.Camera, root: T.Object3D, renderIsland: () => void) {
    const { width, height } = renderer.domElement;
    if (!width || !height || renderer.xr.isPresenting || renderer.getContext().isContextLost()) {
      this.reset();
      renderIsland();
      return;
    }
    if (
      !this.buffer ||
      width !== this.buffer.image.width ||
      height !== this.buffer.image.height ||
      this.source !== root ||
      this.gesture !== root.userData.gesture ||
      !camera.matrixWorld.equals(this.view) ||
      !camera.projectionMatrix.equals(this.projection)
    ) {
      this.reset();
      root.visible = false;
      try {
        renderIsland();
      } finally {
        root.visible = true;
      }
      if (renderer.getRenderTarget()) {
        renderIsland();
        return;
      }
      this.buffer = new T.FramebufferTexture(width, height);
      renderer.copyFramebufferToTexture(this.buffer);
      this.backing.material.uniforms.frame.value = this.buffer;
      this.view.copy(camera.matrixWorld);
      this.projection.copy(camera.projectionMatrix);
      this.source = root;
      this.gesture = root.userData.gesture;
      root.traverseVisible((o) => {
        if (!(o instanceof T.Mesh)) return;
        const copy = new T.Mesh(o.geometry, o.material);
        copy.matrixAutoUpdate = false;
        copy.renderOrder = o.renderOrder;
        copy.layers.mask = o.layers.mask;
        this.copies.push([o, copy]);
        this.overlay.add(copy);
      });
    }
    root.updateWorldMatrix(true, true);
    for (const [o, copy] of this.copies) {
      copy.matrix.copy(o.matrixWorld);
      copy.matrixWorldNeedsUpdate = true;
    }
    renderer.clearDepth();
    renderer.render(this.overlay, camera);
  }
}
