import * as THREE from 'three';

/** Draw the real spell buffers, including pools with a zero draw range, on a private target.
 * Borrow the scene lights for this synchronous draw so the program keys match gameplay. */
export function drawSpellResources(renderer: any, world: THREE.Scene, camera: THREE.Camera, roots: THREE.Object3D[]) {
  const stage = new THREE.Scene();
  stage.fog = world.fog;
  stage.environment = world.environment;
  stage.matrixWorldAutoUpdate = false;
  // Borrow references without reparenting anything in the live scene.
  world.traverseVisible((node: any) => { if (node.isLight) stage.children.push(node); });
  const saved: {node: THREE.Object3D; visible: boolean; culled: boolean}[] = [];
  for (const root of roots) {
    stage.children.push(root);
    root.updateWorldMatrix(true, true);
    root.traverse(node => {
      saved.push({node, visible: node.visible, culled: node.frustumCulled});
      node.visible = true;
      node.frustumCulled = false;
    });
  }
  const shadows = renderer.shadowMap;
  const auto = shadows.autoUpdate, dirty = shadows.needsUpdate;
  try {
    shadows.autoUpdate = shadows.needsUpdate = false;
    renderer.compile(stage, camera);
    renderer.render(stage, camera);
  } finally {
    shadows.autoUpdate = auto;
    shadows.needsUpdate = dirty;
    for (const {node, visible, culled} of saved) {
      node.visible = visible;
      node.frustumCulled = culled;
    }
    stage.children.length = 0;
  }
}

/** Poll just the submitted loading work. Later frames can continue painting the loading UI. */
export function waitForSpellDraws(gl: WebGL2RenderingContext): Promise<void> {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return Promise.resolve();
  gl.flush();
  return new Promise(resolve => {
    const poll = () => {
      if (!gl.isContextLost() && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
        setTimeout(poll, 12);
      } else {
        gl.deleteSync(fence);
        resolve();
      }
    };
    poll();
  });
}
