import * as T from "three";
import {applyCharacterNPR} from "./character-npr.js";
const V = (x,y,z) => new T.Vector3(x,y,z);
export function makeActor(asset, scene, isHero, daylight) {
  const root = new T.Group(),
    model = asset.scene;
  scene.add(root);
  root.add(model);
  applyCharacterNPR(model, isHero, daylight);
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !o.name.endsWith("_ink");
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
  const mixer = new T.AnimationMixer(model),
    anim = mixer.clipAction(asset.animations[0]);
  anim.play();
  const bones = [];
  model.traverse((o) => {
    if (o.isBone)
      bones.push({ o, prev: o.quaternion.clone(), clip: o.quaternion.clone() });
  });
  const xAxis = V(1, 0, 0),
    q = new T.Quaternion();
  const euler = new T.Euler();
  function pose(time, dt, stride = 0, phase = 0, gesture) {
    for (const b of bones) {
      b.prev.copy(b.o.quaternion);
      b.o.quaternion.copy(b.clip);
    }
    mixer.setTime(time);
    for (const { o, prev, clip } of bones) {
      clip.copy(o.quaternion);
      const side = o.name.includes("Left") ? 1 : -1;
      let rad = 0;
      if (stride && o.name.endsWith("UpLeg"))
        rad = side * Math.sin(phase) * stride * 0.69;
      else if (stride && o.name.endsWith("Leg"))
        rad = Math.max(0, -side * Math.sin(phase)) * stride * 0.84;
      else if (stride && o.name.endsWith("Arm"))
        rad = -side * Math.sin(phase) * stride * 0.22;
      const offset = gesture?.[o.name.replace("mixamorig", "")];
      if (offset) o.quaternion.premultiply(q.setFromEuler(euler.set(...offset)));
      if (rad) o.quaternion.premultiply(q.setFromAxisAngle(xAxis, rad));
      o.quaternion.slerp(prev, Math.exp(-32 * dt));
    }
  }
  pose(0.1, 1);
  return { root, model, pose, mixer };
}
