import * as T from 'three';
import { abyss } from '../art/living/abyss';
import { glide } from '../art/living/shoal';
import { greenTurtle, medusa, reefFish, ribbonFish, type Clock } from './pelagic-forms';
import type { MarineSpeciesId } from './ocean-life';

export function createSwimmer(id: MarineSpeciesId, clock: Clock) {
  const group = new T.Group();
  group.name = id;
  let pose: ((time: number) => void) | undefined;
  if (id === 'sea-turtle') pose = greenTurtle(group);
  else if (id === 'moon-jelly' || id === 'abyss-jelly') group.add(...medusa(clock, id === 'abyss-jelly'));
  else if (id === 'clownfish' || id === 'blue-tang') group.add(reefFish(clock, id === 'clownfish' ? 0 : 1));
  else if (id === 'oarfish') group.add(ribbonFish(clock));
  else {
    const model = new T.Group();
    group.add(model);
    const ray = id === 'manta-ray',
      squid = id === 'reef-squid';
    model.scale.setScalar(ray ? 1.84 : squid ? 0.84 : 0.72);
    const animate = ray
      ? glide(model, 'manta-ray', true)
      : abyss(model, squid ? 'giant-squid' : 'anglerfish', true);
    pose = (t) => animate(t * (ray ? 0.56 : 1), true);
  }
  group.traverse((o) => {
    o.layers.set(1);
    o.castShadow = false;
  });
  return { group, pose };
}

function parts(group: T.Group) {
  const list: T.Object3D[] = [];
  group.traverse((o) => {
    if (o !== group) list.push(o);
  });
  return list;
}

// Geometry and shaders belong to the dive, transforms belong to individual
// swimmers. Streamed actors can leave without disposing another actor's mesh.
export class PelagicPool {
  readonly clock = { value: 0 };
  private readonly templates = new Map<MarineSpeciesId, ReturnType<typeof createSwimmer>>();
  acquire(id: MarineSpeciesId) {
    let template = this.templates.get(id);
    if (!template) {
      template = createSwimmer(id, this.clock);
      this.templates.set(id, template);
    }
    const group = template.group.clone(true),
      animate = template.pose;
    if (!animate) return { group };
    const from = parts(template.group),
      to = parts(group);
    return {
      group,
      pose: (time: number) => {
        animate(time);
        for (let i = 0; i < from.length; i++) {
          const a = from[i],
            b = to[i];
          b.position.copy(a.position);
          b.quaternion.copy(a.quaternion);
          b.scale.copy(a.scale);
        }
      },
    };
  }
  dispose() {
    const geo = new Set<T.BufferGeometry>(),
      mat = new Set<T.Material>();
    for (const { group } of this.templates.values())
      group.traverse((o) => {
        if (o instanceof T.Mesh) {
          geo.add(o.geometry);
          mat.add(o.material);
        }
      });
    geo.forEach((g) => g.dispose());
    mat.forEach((m) => m.dispose());
    this.templates.clear();
  }
}
