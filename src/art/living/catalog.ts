import * as T from 'three';
import { fourIds, fourPortrait, type FourPose } from './four';
import type { FourBehavior } from '../../home/ecology/four-behavior';
import { Atelier, portrait } from '../../home/islands/glass/holiday/fauna';
import type { EcologySpecies } from '../../home/ecology/catalog';
import { saurian, saurianIds } from './saurian';
import { abyss, abyssIds } from './abyss';
import { terrarium, terrariumIds } from './terrarium';
import { insect, insectIds } from './orchard';
import { meadow, meadowIds } from './meadow';
import { glide, marineIds } from './shoal';
import { carve, cos, sin, milk, pi, ink, tau } from './studio';
const island: Record<string, number> = {
  squirrel: 0,
  'honey-bee': 5,
  dragonfly: 6,
  'harbour-seal': 8,
  'grey-seal': 8,
  'california-sea-lion': 9,
  'sea-otter': 10,
  'shore-crab': 11,
  'green-sea-turtle': 12,
  'five-arm-starfish': 14,
};
const floor = new Set(['land', 'hop', 'bottom', 'float', 'snake', 'fly']);
const reef = new Set(['brittle-star', 'nudibranch']);
export const hasPortrait = (id: string) =>
  fourIds.has(id) ||
  Object.hasOwn(island, id) ||
  insectIds.has(id) ||
  terrariumIds.has(id) ||
  abyssIds.has(id) ||
  saurianIds.has(id) ||
  meadowIds.has(id) ||
  marineIds.has(id) ||
  reef.has(id);
function seabed(root: T.Group, id: string, fine: boolean) {
  const star = id === 'brittle-star';
  const body = carve(
    root,
    'wet',
    (f) => {
      if (star) f.bulb(0xb76842, 0, 0.045, 0, 0.089, 0.046, 0.089);
      else {
        f.body(
          (x, y, z) => (y > 0.066 ? 0x783cb4 : 0xf2a43b),
          [
            [-0.46, 0.01, 0.001, 0.001],
            [-0.13, 0.068, 0.134, 0.064],
            [0.148, 0.088, 0.144, 0.087],
            [0.36, 0.062, 0.09, 0.061],
            [0.419, 0.03, 0.004, 0.009],
          ],
        );
        for (const s of [-1, 1])
          f.stem(0xf4b339, [
            [s * 0.056, 0.092, 0.295, 0.022],
            [s * 0.067, 0.171, 0.29, 0.029],
            [s * 0.072, 0.237, 0.27, 0.002],
          ]);
      }
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5,
          x = sin(a),
          z = cos(a);
        if (star)
          f.stem(
            (x, y, z, u, v) => (sin(v * 84) > 0.48 ? milk : 0xa44533),
            [
              [0, 0.032, 0, 0.033],
              [0.218 * x, 0.025, 0.23 * z, 0.021],
              [0.383 * x + 0.078 * z, 0.015, 0.383 * z - 0.078 * x, 0.012],
              [0.54 * x, 0.012, 0.52 * z, 0.002],
            ],
            1,
            8,
          );
        else
          f.stem(0xffd75e, [
            [0, 0.076, -0.195, 0.015],
            [x * 0.065, 0.149, -0.195 + z * 0.035, 0.026],
            [x * 0.109, 0.205, -0.195 + z * 0.071, 0.002],
          ]);
        for (let j = 0; j < 12; j++) {
          const r = 0.071 + j * 0.032;
          if (star) f.bulb(milk, x * r, 0.042, z * r, 0.006);
          else f.bulb(milk, 0.094 * x, 0.099 + 0.018 * sin(j), j * 0.046 - 0.239, 0.012);
        }
      }
    },
    fine,
  );
  return (t: number) => (body.scale.y = 1 + sin(t * 3) * 0.074);
}
function build(s: EcologySpecies, fine: boolean, substitute: boolean) {
  const root = new T.Group(),
    id = s.id;
  let pose: FourPose;
  if (Object.hasOwn(island, id)) {
    const animate = portrait(new Atelier(), root, island[id])!;
    pose = (t, moving, motion) => animate(fine ? 0 : 25, fine, t, !moving, moving, !!motion && motion.alert>.5, id === 'squirrel');
  } else if (fourIds.has(id)) pose = fourPortrait(root,id,fine);
  else if (insectIds.has(id)) pose = insect(root, id, fine);
  else if (terrariumIds.has(id)) pose = terrarium(root, id, fine);
  else if (abyssIds.has(id)) pose = abyss(root, id, fine);
  else if (saurianIds.has(id)) pose = saurian(root, id, fine);
  else if (reef.has(id)) pose = seabed(root, id, fine);
  else if (marineIds.has(id) || (substitute && !floor.has(s.motion))) pose = glide(root, id, fine);
  else pose = meadow(root, substitute ? (s.motion === 'fly' ? 'pigeon' : 'marmot') : id, fine);
  pose(0, false);
  if (id === 'grey-seal') {
    const head = root.getObjectByName('seal/head/' + (fine ? 'near' : 'far'))!;
    head.scale.z = 1.29;
    root.traverse(o=>{ if(o instanceof T.Mesh)o.material.color.setHex(0xb5bdce); });
  }
  const bounds = new T.Box3().setFromObject(root),
    size = bounds.getSize(new T.Vector3()),
    center = bounds.getCenter(new T.Vector3());
  const scale = s.length / Math.max(size.x, size.y, size.z);
  if (floor.has(s.motion)) center.y = bounds.min.y;
  root.scale.setScalar(scale);
  root.position.copy(center).multiplyScalar(-scale);
  const parts: T.Object3D[] = [];
  root.traverse((o) => {
    o.layers.set(1);
    parts.push(o);
  });
  return {
    root,
    parts,
    pose,
    radius: scale * Math.hypot(size.x, size.z) * 0.58,
    height: size.y * scale,
    users: 0,
  };
}
// Only the prototype closure mutates its transforms. Instances have separate clocks,
// matrices and visibility, with immutable surfaces shared for the life of the school.
export class PortraitPool {
  private templates = new Map<string, ReturnType<typeof build>>();
  acquire(s: EcologySpecies, far: boolean, phase: number, substitute = false) {
    const key = s.id + '/' + far + '/' + substitute;
    let proto = this.templates.get(key);
    if (!proto) {
      proto = build(s, !far && !substitute, substitute);
      this.templates.set(key, proto);
    }
    const model = proto;
    model.users++;
    const clone = model.root.clone(),
      root = new T.Group(),
      parts: T.Object3D[] = [];
    root.add(clone);
    root.layers.set(1);
    clone.traverse((o) => parts.push(o));
    let done = false;
    return {
      root,
      radius: model.radius,
      height: model.height,
      detailed: !far && !substitute,
      update: (dt: number, t: number, moving: boolean, motion?: FourBehavior) => {
        model.pose(t + phase, moving, motion);
        const mix = motion && s.zone==='tide' && dt>0 ? 1-Math.exp(-14*dt) : 1;
        for (let j = 1; j < parts.length; j++) {
          const p = model.parts[j],
            q = parts[j];
          if(mix===1){
            q.position.copy(p.position);
            q.quaternion.copy(p.quaternion);
            q.scale.copy(p.scale);
          }else{
            q.position.lerp(p.position,mix);
            q.quaternion.slerp(p.quaternion,mix);
            q.scale.lerp(p.scale,mix);
          }
          q.visible = p.visible;
          if (p instanceof T.Mesh && p.morphTargetInfluences && q instanceof T.Mesh) {
            for(let i=0;i<p.morphTargetInfluences.length;i++)q.morphTargetInfluences![i]=p.morphTargetInfluences[i];
          }
        }
      },
      dispose: () => {
        if (done) return;
        root.removeFromParent();
        done = true;
        if (--model.users === 0) {
          this.templates.delete(key);
          const materials = new Set<T.Material>();
          for (const p of model.parts)
            if (p instanceof T.Mesh) {
              p.geometry.dispose();
              materials.add(p.material);
            }
          materials.forEach((m) => m.dispose());
        }
      },
    };
  }
}
