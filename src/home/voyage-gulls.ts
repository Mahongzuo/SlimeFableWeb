import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';

interface Bird {
  root: T.Group;
  mixer: T.AnimationMixer;
  flap: T.AnimationAction;
  glide: T.AnimationAction;
}

/** The four birds share one mesh and texture, but each has independently posed bones. */
export class VoyageGulls {
  readonly root = new T.Group();
  private birds: Bird[] = [];
  private loading = false;
  private retryAt = 0;
  private disposed = false;
  private asset?: T.Group;
  private skeletons = new Set<T.Skeleton>();

  private async load() {
    this.loading = true;
    try {
      const gltf = await new GLTFLoader().loadAsync('/models/voyage/seagull.glb');
      this.asset = gltf.scene;
      if (this.disposed) { this.releaseAsset(); return; }
      for (let i = 0; i < 4; i++) {
        const root = clone(gltf.scene) as T.Group;
        root.visible = false;
        root.name = '随船海鸥 ' + (i + 1);
        root.scale.setScalar(.54 + .023 * i);
        root.traverse(o => {
          o.layers.set(1);
          if (o instanceof T.SkinnedMesh) {
            this.skeletons.add(o.skeleton);
            o.frustumCulled = false;
          }
        });
        const mixer = new T.AnimationMixer(root);
        const start = (name: string) => {
          const clip = T.AnimationClip.findByName(gltf.animations, name);
          const action = mixer.clipAction(clip).play();
          action.time = i * .23 * clip.duration;
          return action;
        };
        this.birds.push({root, mixer, flap: start('Flap'), glide: start('Glide')});
        this.root.add(root);
      }
    } catch (error) {
      console.warn('海鸥模型载入失败', error);
      this.retryAt = performance.now() + 30000;
    } finally { this.loading = false; }
  }

  update(t: number, dt: number, x: number, z: number) {
    if (!this.loading && !this.asset && !this.disposed && performance.now() >= this.retryAt) void this.load();
    this.birds.forEach(({root, mixer, flap, glide}, i) => {
      root.visible = true;
      const a = t * (.23 + i * .016) + i * 1.9, radius = 9 + 2.5 * i;
      const px = x + radius * Math.cos(a), pz = z + .75 * radius * Math.sin(a);
      const dx = px - root.position.x, dz = pz - root.position.z;
      const heading = Math.hypot(dx,dz) < 4 && dt > 0 ? Math.atan2(dx,dz) : Math.atan2(-Math.sin(a),.75*Math.cos(a));
      root.position.set(px, 4.4 + i * .75 + Math.sin(a * 1.6) * 1.1, pz);
      const turn = Math.atan2(Math.sin(heading-root.rotation.y), Math.cos(heading-root.rotation.y));
      root.rotation.set(.045*Math.cos(a*1.6),root.rotation.y + turn * (1-Math.exp(-7*dt)), -.16 + .08*Math.cos(a), 'YXZ');
      const beat = T.MathUtils.smoothstep(Math.sin(t * .9 + i * 2), -.35, .3);
      flap.setEffectiveWeight(beat);
      glide.setEffectiveWeight(1 - beat);
      mixer.update(dt * (.9 + i * .045));
    });
  }

  private releaseAsset() {
    this.asset?.traverse(o => {
      if (o instanceof T.SkinnedMesh) {
        o.skeleton.dispose();
        o.geometry.dispose();
        const material = o.material as T.MeshStandardMaterial;
        material.map?.dispose();
        material.dispose();
      }
    });
    this.asset = undefined;
  }

  dispose() {
    this.disposed = true;
    for (const {mixer, root} of this.birds) { mixer.stopAllAction(); mixer.uncacheRoot(root); }
    this.skeletons.forEach(s => s.dispose());
    this.root.clear();
    this.birds = [];
    this.releaseAsset();
  }
}
