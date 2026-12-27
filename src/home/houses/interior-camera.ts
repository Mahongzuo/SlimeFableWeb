import * as T from 'three';
import { physical, type HouseData, type HouseLayout, type Part } from './design';
import type { AutomaticDoor } from './automatic-doors';

// Work in house space so a rotated plot and a planet's tangent frame use the same sweep.
// Cache structural solids only on first approach, never during workshop drags.
function obstacle(p: Part, door?: AutomaticDoor) {
  const box = new T.Box3()
    .setFromCenterAndSize(new T.Vector3(p.x, p.y + p.h / 2, p.z), new T.Vector3(p.w, p.h, p.d))
    .expandByScalar(0.12);
  const inverse = p.yaw
    ? new T.Matrix4()
        .makeTranslation(p.x, 0, p.z)
        .multiply(new T.Matrix4().makeRotationY(-p.yaw))
        .multiply(new T.Matrix4().makeTranslation(-p.x, 0, -p.z))
    : undefined;
  return { box, inverse, door };
}

export const HOUSE_FOCUS = 0.42;

export function houseCamera(data: HouseData, plan: HouseLayout, doors: AutomaticDoor[]) {
  const { width, depth } = data.design;
  const radius = Math.hypot(width, depth) / 2 + 2;
  const sight = new T.Ray(),
    local = new T.Ray(),
    hit = new T.Vector3();
  let solids: ReturnType<typeof obstacle>[] | undefined;
  let arm = Infinity;
  const leafInverse = new T.Matrix4();
  const leafBox = new T.Box3();
  function clearance(eye: T.Vector3, distance: number) {
    if (!solids) {
      solids = physical(data, plan).map((part) => obstacle(part));
      for (const door of doors) solids.push(obstacle(door.opening, door));
    }
    sight.direction.subVectors(eye, sight.origin).normalize();
    let limit = distance;
    for (const { box, inverse, door } of solids) {
      const ray = inverse ? local.copy(sight).applyMatrix4(inverse) : sight;
      const inside = box.containsPoint(ray.origin);
      if (!inside && !ray.intersectBox(box, hit)) continue;
      const entry = inside ? 0 : ray.origin.distanceTo(hit);
      if (entry >= limit) continue;
      // Follow through a clear doorway. Pull through before the hold timer expires,
      // so neither a closing leaf nor a save loaded beside a door masks the slime.
      const through = door ? door.openness * 2.6 * (1 - T.MathUtils.smoothstep(entry, 0.45, 1.85)) : 0;
      limit = Math.min(limit, Math.max(0.04, entry - 0.05 + through));
    }
    // A swung leaf projects into the room, beyond the plane of the opening.
    // Use the real panel poses, including the shrinking width of a pocket door.
    for (const door of doors) {
      if (!door.openness) continue;
      for (const pose of door.leaves) {
        const e = pose.elements;
        const width = Math.hypot(e[0], e[2]);
        if (width < 0.001) continue;
        // Transform the ray with a rigid frame so hit distances remain in metres.
        leafInverse.extractRotation(pose).copyPosition(pose).invert();
        local.copy(sight).applyMatrix4(leafInverse);
        leafBox.max.set(width / 2 + 0.08, e[5] / 2 + 0.08, 0.16);
        leafBox.min.copy(leafBox.max).negate();
        if (leafBox.containsPoint(local.origin) || !local.intersectBox(leafBox, hit)) continue;
        limit = Math.min(limit, Math.max(0.04, local.origin.distanceTo(hit) - 0.025));
      }
    }
    return limit;
  }
  return (eye: T.Vector3, foot: T.Vector3, dt: number) => {
    const focus = sight.origin.copy(foot);
    focus.y += HOUSE_FOCUS;
    const distance = eye.distanceTo(focus);
    if (distance < 0.05 || Math.hypot(foot.x, foot.z) > radius + distance) {
      arm = Infinity;
      return false;
    }
    const limit = clearance(eye, distance);
    // Contract immediately and ease out, without changing the player's zoom setting.
    arm = limit < arm ? limit : T.MathUtils.lerp(arm, limit, 1 - Math.exp(-dt * 9));
    if (distance - arm < 0.005) {
      arm = Infinity;
      return false;
    }
    sight.at(arm, eye);
    // If backed against a wall, lift the eye above the slime instead of
    // ending up inside its body. Recheck the steeper ray under stairs.
    if (arm < 1.25) {
      eye.y = Math.max(eye.y, focus.y + 1.32 * (1 - T.MathUtils.smoothstep(arm, 0.12, 1.25)));
      const raised = clearance(eye, eye.distanceTo(focus));
      sight.at(raised, eye);
    }
    return true;
  };
}
