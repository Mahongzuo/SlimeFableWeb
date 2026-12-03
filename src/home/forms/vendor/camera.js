import * as T from "three";
import { smooth, mix } from "./shared.js";

export const closedAt = 2.94;
export const revealAt = 8.267;
export const fractureAt = 8.5;

// Each beat has its own eyeline. Locations are aim point, camera offset and
// minimum horizontal-to-vertical framing ratio for narrower screens.
const summon = [
  [0, 0.18, 0.98, 0.08, 2.85, 1.52, 3.5, 0.93],
  [1.17, 0.02, 0.99, 0, 2.48, 1.38, 3.12, 0.93],
  [2.09, 0, 1.24, 0, 1.2, 3.36, 6.7, 1.55],
  [2.61, 0, 1.21, 0, 0.85, 3.16, 6.42, 1.55],
  [3.13, 0, 1.76, 0, 1.03, 2.84, 5.98, 1.12],
  [4.42, 0, 1.45, 0, 1.44, 2.48, 5.5, 1.12],
];
const drawSword = [
  [4.42, 5, 0.96, 2.75, -3.62, 1.82, 1.85, 0.93],
  [5.12, 5, 0.9, 2.75, -2.93, 1.66, 1.79, 0.93],
  [5.39, 4.92, 0.92, 2.72, -3.22, 1.81, 2.02, 0.96],
];
const duel = [
  [5.39, 2.0, 1.08, 0.82, 0.22, 3.04, 6.24, 1.4],
  [5.87, -0.13, 1.3, 0.11, 0.22, 3.0, 6.18, 1.39],
  [6.82, 0.0, 1.34, 0.12, 0.6, 2.6, 5.76, 1.47],
  [7.23, 0.74, 1.14, 0.53, 1.02, 2.49, 5.77, 1.42],
  [7.66, 2.66, 0.94, 1.18, 0.22, 2.03, 4.56, 1.1],
  [7.91, 2.85, 0.93, 1.18, 0.14, 1.95, 4.45, 1.1],
  [8.18, -0.3, 1.12, 0.06, 0.35, 2.6, 6.32, 1.49],
  [8.8, -0.6, 1.09, 0, 0.74, 2.37, 6.1, 1.48],
  [9.72, -0.6, 1.08, 0.05, 0.89, 2.33, 5.93, 1.46],
  [10.39, -0.62, 1.32, 0.15, 1.62, 3.02, 6.72, 1.48],
  [11.84, -1.12, 0.65, 0.07, 1.64, 3.6, 6.48, 1.46],
  [14.3, -1.26, 0.73, 0.12, 1.75, 3.26, 6.16, 1.43],
];
// Time, strength, decay, direction and frequency. Summoning has a low double
// thump; each sword impact kicks sideways and settles before the next one.
const impulses = [
  [0.6, 0.092, 0.36, 1, 29],
  [1.6, 0.042, 0.34, -1, 25],
  [closedAt, 0.176, 0.5, 1, 31],
  [5.12, 0.101, 0.33, -1, 43],
  [5.49, 0.085, 0.25, 1, 48],
  [5.92, 0.06, 0.19, -1, 52],
  [6.39, 0.064, 0.19, 1, 49],
  [7.17, 0.08, 0.27, -1, 46],
  [8.06, 0.11, 0.28, -1, 42],
  [fractureAt, 0.134, 0.4, 1, 37],
  [9.72, 0.15, 0.43, -1, 34],
];
const aim = new T.Vector3(),
  offset = new T.Vector3();
export function frameCamera(camera, t, aspect, shakeStrength = 1, sampledAim) {
  const keys = t < 4.42 ? summon : t < 5.39 ? drawSword : duel;
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < t) i++;
  const a = keys[i - 1],
    b = keys[i],
    u = smooth(a[0], b[0], t),
    v = (k) => mix(a[k], b[k], u);
  aim.set(v(1), v(2), v(3));
  sampledAim?.copy(aim);
  offset.set(v(4), v(5), v(6));
  camera.position.copy(aim).addScaledVector(offset, Math.max(1, v(7) / aspect));
  camera.lookAt(aim);
  for (const [time, power, life, sign, hz] of impulses) {
    const age = t - time;
    if (age < 0 || age > life) continue;
    const e = shakeStrength * power * (1 - age / life) ** 2,
      phase = age * hz;
    camera.translateX(sign * e * Math.cos(phase));
    camera.translateY(e * 0.59 * Math.sin(phase * 1.24 + 0.52));
    camera.rotateZ(sign * e * 0.075 * Math.cos(phase * 0.77));
    camera.rotateX(e * 0.025 * Math.sin(phase));
  }
  camera.updateMatrixWorld();
}
