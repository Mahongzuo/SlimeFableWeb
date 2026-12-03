import { FLOROLO_MOVES } from "./florolo-combat.js";

const sin = Math.sin,
  pi = Math.PI;
const hump = (t) => sin(pi * Math.max(0, Math.min(1, t)));

// Angles are local additive XYZ radians on the shared Mixamo body skeleton.
export function conductorPose(a, clock, stunned) {
  const idle = sin(clock * 2.1);
  const pose = {
    Head: [0.02 * idle, 0.055 * idle, -0.045],
    Spine2: [0.015, 0, 0],
    RightArm: [0, 0.08, 0.64],
    LeftArm: [0, -0.08, -0.61],
    RightForeArm: [0, 0.27, 0.1],
    LeftForeArm: [0, -0.25, -0.08],
    RightHand: [0, 0, 0.06],
    LeftHand: [0, 0, -0.06],
  };
  if (stunned) {
    pose.Spine2 = [-0.21, 0, 0.13];
    pose.Head = [-0.12, 0, 0.09];
    return pose;
  }
  if (!a) return pose;
  const u = Math.min(1, a.t / a.duration);
  if (a.name === "dodge") {
    const v = hump(u);
    pose.Spine2 = [0.28 * v, -0.28 * v, 0];
    pose.LeftArm[2] += 0.61 * v;
    pose.RightArm[2] -= 0.72 * v;
    return pose;
  }
  const m = FLOROLO_MOVES[a.name];
  const wind = hump(a.t / m.impact),
    release = hump((a.t - m.impact) / (a.duration - m.impact));
  if (a.name.startsWith("slash")) {
    const side = a.name === "slash2" ? "Left" : "Right",
      sign = side === "Left" ? 1 : -1;
    pose[side + "Arm"] = [
      -0.12 * wind,
      -sign * (0.74 * wind + 1.07 * release),
      sign * (-0.36 + wind * 0.86 + 0.55 * release),
    ];
    pose[side + "ForeArm"] = [
      0.13 * wind,
      -sign * (0.2 + wind * 0.86),
      sign * 0.45 * release,
    ];
    pose.Spine2 = [
      0.08 * wind,
      sign * (0.27 * wind - 0.24 * release),
      sign * 0.1 * wind,
    ];
    pose.Head[1] = -pose.Spine2[1] * 0.5;
  } else {
    const total = a.name === "ultimate",
      heavy = a.name === "heavy";
    const lift = heavy
      ? wind + 0.58 * release
      : Math.min(1, a.t / (total ? 0.55 : 0.24)) *
        Math.min(1, (a.duration - a.t) / 0.32);
    const pulse = total
      ? sin(((a.t - 0.67) * pi) / 0.44)
      : sin(((a.t - 0.32) * pi) / 0.33);
    for (const [side, sign] of [
      ["Left", 1],
      ["Right", -1],
    ]) {
      pose[side + "Arm"] = [
        0.12 * wind,
        -sign * (0.22 + 0.46 * lift),
        sign *
          (-0.48 + (heavy ? 1.43 : 1.62) * lift + 0.17 * lift * pulse * sign),
      ];
      pose[side + "ForeArm"] = [
        0.17 * lift,
        -sign * (0.22 + 0.55 * lift),
        sign * (0.15 + 0.37 * lift),
      ];
      pose[side + "Hand"] = [0.18 * pulse * lift, 0, sign * 0.25 * lift];
    }
    pose.Head = [-0.14 * lift, 0.09 * pulse * lift, -0.07 * lift];
    pose.Spine2 = [-0.1 * lift, 0.16 * pulse * lift, 0];
  }
  return pose;
}
