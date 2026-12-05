import * as T from 'three';

// Additive streaks need no depth sorting. Fold opacity into linear intensity
// in the HDR pass so the whole group can share one material and one draw.
export class Streaks {
  readonly mesh: T.InstancedMesh;
  readonly pose = new T.Object3D();
  private tint = new T.Color();
  constructor(geo: T.BufferGeometry, capacity: number) {
    this.mesh = new T.InstancedMesh(
      geo,
      new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
      capacity,
    );
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.tint);
    this.mesh.instanceColor!.setUsage(T.DynamicDrawUsage);
    this.mesh.count = 0;
  }
  put(color: number, intensity: number) {
    this.pose.updateMatrix();
    this.mesh.setMatrixAt(this.mesh.count, this.pose.matrix);
    this.mesh.setColorAt(this.mesh.count++, this.tint.setHex(color).multiplyScalar(intensity));
  }
  upload() {
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

export function warpTrails(scene: T.Scene) {
  const batch = new Streaks(new T.CylinderGeometry(0.007, 0.024, 1, 5), 140);
  const mesh = batch.mesh;
  scene.add(mesh);
  const palette = [0xfff6d2, 0xa8eeff, 0xffd27a, 0xffffff, 0x7ddcff];
  let seed = 42421;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const paths = Array.from({ length: 140 }, (_, i) => {
    const angle = rand() * Math.PI * 2,
      radius = 4.6 + rand() * 14;
    return {
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius - 4,
      phase: rand(),
      speed: 0.8 + rand() * 1.15,
      len: 0.9 + rand() * 2.2,
      color: palette[i % palette.length],
    };
  });
  return (time: number, surge: number, roll: number) => {
    mesh.rotation.z = roll;
    mesh.count = 0;
    const stretch = 0.65 + ((18 + 64 * surge * surge) / 24) * 1.35;
    for (const path of paths) {
      const cycle = (path.phase + time * path.speed * (0.45 + 1.9 * surge)) % 1;
      batch.pose.position.set(path.x, 24 - cycle * 48, path.z);
      batch.pose.scale.set(1, path.len * stretch, 1);
      batch.put(path.color, Math.sin(cycle * Math.PI) * (0.28 + 0.65 * surge));
    }
    batch.upload();
  };
}
