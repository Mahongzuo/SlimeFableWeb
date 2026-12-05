import * as T from 'three';
import type { Station } from './stations';
const V = T.Vector3,
  Q = T.Quaternion,
  up = new V(0, 1, 0);
const smooth = (t: number, a: number, b: number) => T.MathUtils.smoothstep(t, a, b);
const windowed = (t: number, a: number, b: number, c: number, d: number) =>
  smooth(t, a, b) * (1 - smooth(t, c, d));
const mix = (a: T.Vector3, b: T.Vector3, k: number) => a.clone().lerp(b, k);
const turn = (obj: any, dir: T.Vector3) => obj.quaternion.setFromUnitVectors(up, dir.clone().normalize());
export function tools(p: any, t: number, fry: boolean) {
  const pour = smooth(t, 2.43, 2.96),
    prep = windowed(t, 0.48, 0.98, 1.84, 2.14),
    lift = smooth(t, 1.92, 2.44),
    serve = smooth(t, 7.05, 7.95),
    display = windowed(t, 8, 8.4, 8.51, 8.98);
  const chop = 0.034 * (1 + Math.sin(t * 18)),
    open = smooth(t, 0.08, 0.65) - smooth(t, 4.08, 4.61) + smooth(t, 6.02, 6.63);
  p.pan.rotation.y = 0.68 - 0.9 * smooth(t, 6.75, 7.17);
  const reach = fry ? 0 : Math.max(1 - smooth(t, 0.55, 0.96), windowed(t, 3.86, 4.45, 6.5, 6.9));
  p.forward = 0.076 * reach;
  p.stock.position.z = p.pot.position.z = -0.107 * reach;
  p.lid.visible = !fry && open < 0.999;
  p.lid.position.set(
    0.56 * open,
    1.422 + 0.095 * Math.sin(Math.PI * open) - 0.12 * open,
    -0.11 * open + p.pot.position.z,
  );
  p.lid.rotation.z = -0.19 * Math.sin(open * Math.PI);
  p.tray.visible = t > 0.45 && t < 3.19;
  p.tray.position.set(-0.14 * (1 - lift), 1.46 + 0.13 * lift, -0.245 + 0.13 * lift);
  p.tray.rotation.set(1.14 * pour, 0, 0);
  p.prep.visible = prep > 0.22;
  p.prep.position.copy(p.tray.position).add(new V(-0.048, 0.064 + chop, 0.038));
  p.prep.rotation.x = 0.16;
  const stir = t * 5.4,
    tip = new V(0.102 * Math.sin(stir), fry ? 1.237 : 1.37, 0.093 * Math.cos(stir));
  tip.lerp(new V(0.408, 1.59, -0.11), serve);
  tip.y += 0.2 * Math.sin(serve * Math.PI);
  const grip = new V(
    -0.21 + 0.048 * Math.sin(stir) + 0.249 * serve,
    1.49 + 0.13 * serve + 0.035 * Math.cos(stir) + 0.075 * Math.sin(serve * Math.PI),
    -0.295,
  );
  // Keep the utensil rigid. Its bowl follows an arc around the grip.
  const dir = grip.clone().sub(tip).normalize();
  p.spoon.position.copy(grip).addScaledVector(dir, -0.45);
  turn(p.spoon, dir);
  p.spoon.visible = t > 3.17 && t < 8.04 && (fry || t < 3.97 || t > 6.71);
  const plate = p[fry ? 'eggs' : 'soup'];
  const carry = windowed(t, 6.84, 7.28, 8.59, 9);
  plate.visible = t >= 6.84;
  plate.scale.setScalar(0.95);
  plate.position.set(
    0.634 - 0.212 * carry - 0.26 * display,
    0.96 + 0.47 * carry + 0.08 * display + 0.095 * Math.sin(Math.PI * carry),
    0.13 - 0.29 * carry - 0.03 * display,
  );
  p.right = new V(-0.29, 1.25, -0.39);
  p.left = new V(0.31, 1.25, -0.39);
  function gripPoint(o: any, x: number, y: number, z: number) {
    return new V(x, y, z).applyQuaternion(o.quaternion).add(o.position);
  }
  const board = windowed(t, 0.39, 0.89, 3.01, 3.28);
  p.right.lerp(gripPoint(p.tray, -0.18, 0, 0).lerp(gripPoint(p.prep, 0, 0.03, -0.18), prep), board);
  p.left.lerp(gripPoint(p.tray, 0.18, 0, 0), board);
  if (!fry) {
    const lid = Math.max(
      windowed(t, 0, 0.13, 0.54, 0.81),
      windowed(t, 3.88, 4.17, 4.57, 4.95),
      windowed(t, 5.76, 6, 6.52, 6.82),
    );
    p.left.lerp(gripPoint(p.lid, 0, 0.173, 0), lid);
  } else p.left.lerp(gripPoint(p.pan, 0.445, 1.31, 0), windowed(t, 3, 3.47, 6.69, 7.03));
  p.right.lerp(
    grip,
    fry
      ? windowed(t, 3, 3.27, 7.99, 8.32)
      : Math.max(windowed(t, 3, 3.26, 3.92, 4.14), windowed(t, 6.5, 6.78, 7.99, 8.32)),
  );
  p.left.lerp(plate.position.clone().add(new V(0.092, -0.012, -0.095)), windowed(t, 6.69, 7.23, 8.61, 9));
  p.right.lerp(plate.position.clone().add(new V(-0.1, -0.012, -0.095)), windowed(t, 8.01, 8.37, 8.53, 8.89));
  p.shift = 0.08 * reach + 0.16 * windowed(t, 6.81, 7.4, 8.6, 9) - 0.056 * prep;
  p.twist = 0.065 * Math.sin(stir) * windowed(t, 3.22, 3.5, fry ? 6.65 : 3.8, fry ? 7 : 4.08) - 0.09 * reach;
  p.lean = 0.065 * board + 0.12 * windowed(t, 3, 3.5, 7.8, 8.8);
}
function rotateWorld(b: any, rot: T.Quaternion) {
  const parent = b.parent.getWorldQuaternion(new Q());
  b.quaternion.premultiply(parent.clone().invert().multiply(rot).multiply(parent));
  b.updateMatrixWorld(true);
}
const pos = (o: any) => o.getWorldPosition(new V());
function aim(b: any, end: any, target: T.Vector3) {
  const p = pos(b);
  rotateWorld(b, new Q().setFromUnitVectors(pos(end).sub(p).normalize(), target.clone().sub(p).normalize()));
}
type Guard = { center: T.Vector3; radius: T.Vector3 };
function outside(p: T.Vector3, guards: Guard[], side: number) {
  for (const g of guards) {
    const d = p.clone().sub(g.center).divide(g.radius);
    if (d.lengthSq() < 1) {
      // Keep the arm on its own side or in front of the torso, never behind it.
      d.z = Math.max(0.16, d.z);
      if (d.z < 0.55) d.x = side * Math.max(0.25, side * d.x);
      p.copy(d.normalize().multiply(g.radius).add(g.center));
    }
  }
  return p;
}
type Snapshot = { q: T.Quaternion; last?: T.Quaternion };
const saved = new WeakMap<object, Map<any, Snapshot>>();
export function releaseChef(root: any) {
  const bones = saved.get(root);
  if (!bones) return;
  for (const [b, v] of bones) if (v.last && b.quaternion.angleTo(v.last) < 1e-5) b.quaternion.copy(v.q);
  saved.delete(root);
  root.updateMatrixWorld(true);
}
export function poseChef(root: any, s: Station, working = true) {
  const g = s.group,
    p = s.parts;
  if (!p.lid || !root?.parent) return;
  const bone = (name: string) => root.getObjectByName('mixamorig' + name);
  const local = (o: any) => g.worldToLocal(pos(o)),
    world = (v: T.Vector3) => g.localToWorld(v.clone());
  const spine = bone('Spine1'),
    chest = bone('Spine2'),
    hips = bone('Hips'),
    head = bone('Head');
  if (!spine || !chest || !hips || !head) return;
  if (!working) {
    releaseChef(root);
    root.position.copy(root.parent.worldToLocal(world(new V(0.025, 0.68, -0.68))));
    root.quaternion.copy(root.parent.getWorldQuaternion(new Q()).invert().multiply(g.getWorldQuaternion(new Q())));
    root.updateMatrixWorld(true);
    return;
  }
  const bones = saved.get(root) ?? new Map<any, Snapshot>();
  saved.set(root, bones);
  const remember = (b: any) => {
    const prev = bones.get(b);
    if (prev?.last && b.quaternion.angleTo(prev.last) < 1e-5) b.quaternion.copy(prev.q);
    bones.set(b, { q: b.quaternion.clone() });
  };
  for (const name of ['Spine1', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'])
    if (bone(name)) remember(bone(name));
  root.position.copy(
    root.parent.worldToLocal(world(new V(0.025 + (p.shift ?? 0), 0.68, -0.68 + (p.forward ?? 0)))),
  );
  root.quaternion.copy(root.parent.getWorldQuaternion(new Q()).invert().multiply(g.getWorldQuaternion(new Q())));
  root.updateMatrixWorld(true);
  const axis = new V(1, 0, 0).applyQuaternion(g.getWorldQuaternion(new Q()));
  rotateWorld(spine, new Q().setFromAxisAngle(axis, p.lean ?? 0));
  rotateWorld(
    spine,
    new Q().setFromAxisAngle(up.clone().applyQuaternion(g.getWorldQuaternion(new Q())), p.twist ?? 0),
  );
  const width = local(bone('RightArm')).distanceTo(local(bone('LeftArm'))) / 2;
  const guards: Guard[] = [
    { center: mix(local(chest), local(spine), 0.42), radius: new V(width * 0.96, 0.19, width * 0.83) },
    { center: mix(local(hips), local(spine), 0.53), radius: new V(width, 0.21, width * 0.86) },
    { center: local(head).add(new V(0, 0.27, 0)), radius: new V(width * 1.56, 0.327, width * 1.43) },
  ];

  for (const side of [-1, 1]) {
    const prefix = side < 0 ? 'Right' : 'Left',
      a = bone(prefix + 'Arm'),
      b = bone(prefix + 'ForeArm'),
      h = bone(prefix + 'Hand');
    if (!a || !b || !h) continue;
    const shoulder = local(a),
      upper = shoulder.distanceTo(local(b)),
      fore = local(b).distanceTo(local(h)),
      palm = 0.045;
    const goal = (side < 0 ? p.right : p.left)?.clone() ?? new V(side * 0.31, 1.26, -0.38);
    outside(goal, guards, side);
    const ray = goal.clone().sub(shoulder).normalize();
    const wrist = outside(goal.clone().addScaledVector(ray, -palm), guards, side);
    const dir = wrist.clone().sub(shoulder),
      dist = T.MathUtils.clamp(dir.length(), Math.abs(upper - fore) + 0.045, upper + fore - 0.006);
    dir.normalize();
    wrist.copy(shoulder).addScaledVector(dir, dist);
    const along = (upper * upper - fore * fore + dist * dist) / (2 * dist),
      height = Math.sqrt(Math.max(0, upper * upper - along * along));
    const pole = new V(side, -0.62, -0.26);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const mid = shoulder.clone().addScaledVector(dir, along);
    let elbow = mid.clone().addScaledVector(pole, height),
      best = Infinity;
    // Test the sleeve centreline, including the forearm midpoint, against the padded torso.
    for (const angle of [0, 0.35, -0.35, 0.7, -0.7, 1, -1, 1.4, -1.4]) {
      const e = mid.clone().addScaledVector(pole.clone().applyAxisAngle(dir, angle), height);
      let cost = Math.abs(angle) * 0.002;
      for (const v of [e, mix(shoulder, e, 0.5), mix(e, wrist, 0.33), mix(e, wrist, 0.67), wrist])
        for (const guard of guards)
          cost += Math.max(0, 1 - v.clone().sub(guard.center).divide(guard.radius).length());
      if (cost < best) {
        best = cost;
        elbow = e;
      }
      if (!cost) break;
    }
    aim(a, b, world(elbow));
    aim(b, h, world(wrist));
    // Aim the palm toward its grip, limiting wrist flexion relative to the forearm.
    const finger = bone(prefix + 'HandIndex1');
    if (finger) {
      const d = wrist.clone().sub(elbow).normalize().lerp(goal.clone().sub(wrist).normalize(), 0.56);
      aim(h, finger, world(wrist.clone().add(d)));
    }
  }
  for (const [b, v] of bones) v.last = b.quaternion.clone();
  p.glow.visible = false;
  for (const m of p.sparks) m.visible = false;
}
