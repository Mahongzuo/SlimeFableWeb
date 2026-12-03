import { createFootwork } from "./character-footwork.js";
import { spells } from "./guardian-combat.js";
import { smooth, TAU } from "./shared.js";

// Local arm accents for each release, in the rig's facing convention (+Z).
const releases = {
  light: { RightArm: [-0.37, 0.96, -0.24], LeftForeArm: [0.1, -0.41, 0.32] },
  heavy: { RightArm: [-0.13, 0.65, -0.78], LeftArm: [-0.13, -0.65, 0.78] },
  skill: {
    RightArm: [-0.69, 0.48, -0.26],
    LeftArm: [-0.72, -0.48, 0.26],
    Spine2: [0.16, 0, 0],
  },
  technique: {
    RightArm: [0.16, 0.27, -0.55],
    LeftArm: [0.16, -0.27, 0.55],
    Spine2: [0, 0.31, 0],
  },
  ultimate: {
    RightArm: [-0.36, 0.3, -1.04],
    LeftArm: [-0.36, -0.3, 1.04],
    Head: [-0.16, 0, 0],
  },
};

export function guardianAnimator(actor, scene) {
  const feet = createFootwork(actor.model);
  return function animate(s, dt) {
    const f = s.foe,
      r = s.ranged,
      phase = r.state,
      spell = spells[r.lastSpell];
    const wave = Math.sin(TAU * r.step);
    const gait = Math.min(1, r.speed / 2.6);
    let sample = 4 + 0.25 * Math.sin(s.time * 1.72),
      pitch = 0,
      roll = 0,
      height = 0;
    let gesture = {
      LeftArm: [wave * gait * 0.29, 0, -0.55],
      RightArm: [-wave * gait * 0.29, 0, 0.55],
    };
    let contact = 1;
    if (f.broken || phase === "受击" || phase === "破防") {
      sample = 2.82;
      const flinch = f.broken ? 0.95 : Math.min(1, r.stagger / 0.12);
      pitch = -0.26 * flinch;
      roll = 0.12 * flinch;
      gesture = {
        Spine2: [-0.22 * flinch, 0, 0.11 * flinch],
        Head: [0.15 * flinch, 0.06, 0],
      };
    } else if (phase === "格挡") {
      sample = 0.46;
      pitch = -0.09;
      gesture = {
        LeftForeArm: [-0.23, -0.64, 0.53],
        RightForeArm: [-0.23, 0.64, -0.53],
      };
    } else if (phase === "闪避") {
      const t = 1 - r.dash / 0.27,
        arc = Math.sin(Math.PI * t);
      sample = 4.1;
      contact = 1 - arc;
      height = 0.19 * arc;
      const localX = r.dx * Math.cos(f.yaw) - r.dz * Math.sin(f.yaw);
      roll = -0.3 * arc * localX;
      pitch = 0.23 * arc * (r.dx * Math.sin(f.yaw) + r.dz * Math.cos(f.yaw));
      gesture = {
        LeftUpLeg: [-0.55 * arc, 0, 0.15 * arc],
        RightLeg: [0.91 * arc, 0, 0],
        LeftArm: [0, -0.32, 0.38],
        RightArm: [0, 0.32, -0.38],
      };
    } else if (f.windup) {
      const charge = 1 - f.windup / 0.74;
      sample = 0.25 + 0.53 * charge;
      pitch = -0.1 * charge;
      gesture = {
        LeftForeArm: [0, -0.64 * charge, 0.2],
        RightForeArm: [0, 0.64 * charge, -0.2],
      };
    } else if (r.cast || (f.recover && spell)) {
      const wind = r.cast ? Math.min(1, r.cast.t / spell.wind) : 1;
      const follow = r.cast ? 0 : 1 - Math.min(1, f.recover / spell.recover);
      const strength = r.cast
        ? 0.42 * smooth(0, 1, wind)
        : 1 - smooth(0.23, 1, follow);
      sample = r.cast ? 0.16 + 0.41 * wind : 0.58 + 1.47 * follow;
      pitch = r.cast ? -0.1 * wind : 0.12 * strength;
      gesture = {};
      // The four tap gestures drive the staff arm separately.
      for (const [bone, xyz] of Object.entries(releases[r.lastSpell] ?? releases.light))
        gesture[bone] = xyz.map((angle) => angle * strength);
    } else if (phase === "收招") {
      sample = 2.72 + 0.25 * Math.min(1, r.phaseTime / 0.4);
    } else {
      pitch = gait * r.forward * 0.1;
      roll = -gait * r.strafe * 0.075;
      height = -0.023 * gait * (0.5 + 0.5 * Math.cos(2 * TAU * r.step));
    }
    feet.restore();
    actor.pose(sample, dt, 0, 0, gesture);
    actor.root.position.set(f.x, height, f.z);
    actor.root.rotation.set(pitch, f.yaw, roll, "YXZ");

    for (const [i, leg] of feet.legs.entries()) {
      const u = (r.step + i * 0.5) % 1,
        stance = 0.37;
      const swing = Math.max(0, (u - stance) / (1 - stance));
      const travel =
        u < stance
          ? (0.5 * stance - u) * 1.2
          : (smooth(0, 1, swing) - 0.5) * stance * 1.2;
      const moving = phase !== "闪避" && r.speed > 0.04;
      const blend = moving ? Math.min(1, r.speed / 0.6) : 0;
      leg.offsetX = moving ? (travel * blend * r.vx) / r.speed : 0;
      leg.offsetZ = moving ? (travel * blend * r.vz) / r.speed : 0;
      leg.lift = 0.15 * blend * Math.sin(Math.PI * swing) ** 2;
    }
    feet.plant(scene, f.x, f.z, f.yaw, contact);
  };
}
