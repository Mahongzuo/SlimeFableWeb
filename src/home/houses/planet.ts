import * as T from 'three';
import { physical, within, type HouseData } from './design';
/** Altitudes along a radial ray through a building's local tangent frame. */
export function planetRooms(
  data: HouseData,
  axis: T.Vector3,
  orientation: T.Quaternion,
  base: number,
  radius: number
) {
  const inv = orientation.clone().invert(),
    v = new T.Vector3(),
    parts = physical(data),
    r = radius + base;
  const bound = (Math.hypot(data.design.width, data.design.depth) / 2 + 2.2) ** 2;
  // The fluid surface samples support hundreds of times per frame. Skip walls,
  // furniture and blocking tests when only the highest reachable tread matters.
  const decks = parts.filter((p) => ['floor', 'deck', 'step', 'ceiling'].includes(p.kind));
  return (n: T.Vector3, alt: number, supportOnly = false) => {
    let floor = -Infinity,
      ceiling = Infinity,
      blocked = false;
    if (n.distanceToSquared(axis) * radius ** 2 > bound) return { floor, ceiling, blocked };
    v.copy(n).applyQuaternion(inv);
    if (v.y <= 0) return { floor, ceiling, blocked };
    for (const p of supportOnly ? decks : parts) {
      const bottom = (r + p.y) / v.y - radius,
        top = bottom + p.h / v.y;
      const deck = supportOnly || ['floor', 'deck', 'step', 'ceiling'].includes(p.kind);
      if (deck && top <= alt + 0.29 && within(p, v.x * (radius + top), v.z * (radius + top)))
        floor = Math.max(floor, top);
      if (supportOnly) continue;
      if (deck && bottom > alt + 0.55 && within(p, v.x * (radius + bottom), v.z * (radius + bottom)))
        ceiling = Math.min(ceiling, bottom);
      if (
        bottom < alt + 0.61 &&
        top > alt + 0.29 &&
        within(p, v.x * (radius + alt), v.z * (radius + alt), deck ? 0 : -0.17)
      )
        blocked = true;
    }
    return { floor, ceiling, blocked };
  };
}
