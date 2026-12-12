import * as T from 'three';
import { Atelier, type Design, type Pose } from './studio';
import { pinniped, squirrel, otter } from './mammals';
import { insect, gull } from './wings';
import { crab, turtle, star } from './reef';

const designs: Partial<Record<number, Design>> = {
  0: squirrel,
  4: insect,
  5: insect,
  6: insect,
  8: pinniped,
  9: pinniped,
  10: otter,
  11: crab,
  12: turtle,
  13: gull,
  14: star,
};
export { Atelier };
export function portrait(studio: Atelier, root: T.Group, n: number) {
  const design = designs[n];
  if (!design) return;
  // The island owns both levels and releases each shared geometry and material once.
  const variants = new Map<boolean, { group: T.Group; pose: Pose }>();
  let current: { group: T.Group; pose: Pose } | undefined;
  let detailed = false;
  return (
    distance: number,
    budget: boolean,
    time: number,
    rare: boolean,
    moving: boolean,
    scared: boolean,
    special: boolean,
  ) => {
    const fine = budget && distance < (detailed ? 16 : 12);
    if (!current || fine !== detailed) {
      if (current) current.group.visible = false;
      let next = variants.get(fine);
      if (!next) {
        const group = new T.Group();
        const pose = design(studio, group, n, fine);
        root.add(group);
        next = { pose, group };
        variants.set(fine, next);
      }
      current = next;
      current.group.visible = true;
      detailed = fine;
    }
    current.pose(time, rare, moving, scared, special);
  };
}
