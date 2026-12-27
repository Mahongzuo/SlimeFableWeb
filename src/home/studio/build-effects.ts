import * as T from 'three';
import { fairy, type FairyCue } from '../../audio/fairy';
const pitch = [1, 1.06, 1.12, 1.25, 1.33];
export class BuildEffects {
  private nodes = new Map<T.Object3D, { age: number; scale: T.Vector3 }>();
  private bits = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), 48);
  private anchor = new T.Vector3();
  private age = 1;
  private last = -Infinity;
  private streak = 0;
  private pose = new T.Object3D();
  enabled = true;
  constructor(root: T.Object3D) {
    this.bits.visible = false;
    this.bits.frustumCulled = false;
    root.add(this.bits);
  }
  pop(node: T.Object3D) {
    if (this.enabled && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      this.nodes.set(node, { age: 0, scale: node.scale.clone() });
  }
  play(cue: FairyCue, point: number[]) {
    const now = performance.now();
    this.streak = now - this.last < 1350 ? (this.streak + 1) % 5 : 0;
    if (now - this.last > 65) fairy(cue, 0.8, pitch[this.streak]);
    this.last = now;
    if (!this.enabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.anchor.fromArray(point);
    this.age = 0;
    this.bits.count = innerWidth < 650 ? 9 : 18;
    const c = new T.Color(
      cue === 'wood'
        ? 0xd89254
        : cue === 'brick'
        ? 0xb89d87
        : cue === 'plant'
        ? 0x91ce68
        : cue === 'water'
        ? 0x9deaf0
        : 0xffdc93
    );
    for (let i = 0; i < this.bits.count; i++) this.bits.setColorAt(i, c);
    this.bits.instanceColor!.needsUpdate = true;
  }
  update(dt: number) {
    for (const [g, a] of this.nodes) {
      const t = Math.min(1, (a.age += dt) / 0.26);
      const f = 0.87 * Math.pow(1 - t, 2) * Math.cos(t * 5.4);
      g.scale.copy(a.scale);
      g.scale.y *= 1 - f;
      if (t === 1 || !g.parent) {
        g.scale.copy(a.scale);
        this.nodes.delete(g);
      }
    }
    if (this.age >= 0.44) return;
    const t = Math.min(1, (this.age += dt) / 0.44);
    this.bits.visible = t < 1;
    for (let i = 0; i < this.bits.count; i++) {
      const r = (0.5 + (i % 5) * 0.2) * t;
      this.pose.position
        .set(Math.cos(i * 2.4) * r, 0.06 + t * (1 - t) * (1.1 + (i % 6) * 0.35), Math.sin(i * 2.4) * r)
        .add(this.anchor);
      this.pose.scale.setScalar(0.055 * (1 - t));
      this.pose.rotation.set(i, t * 6, i + t * 7);
      this.pose.updateMatrix();
      this.bits.setMatrixAt(i, this.pose.matrix);
    }
    this.bits.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.bits.removeFromParent();
    this.bits.geometry.dispose();
    this.bits.material.dispose();
    this.bits.dispose();
    this.nodes.clear();
  }
}
