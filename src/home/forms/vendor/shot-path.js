import * as T from "three";
import { smooth, mix } from "./shared.js";
const heroPath = [
  [0, 5, 0, 2.75],
  [5.37, 5, 0, 2.75],
  [5.72, 1.08, 0.35, 0.42],
  [5.96, -1.44, 0.53, -0.48],
  [6.24, -1.72, 0.2, 0.64],
  [6.53, 1.38, 0.43, 1.21],
  [6.89, 0.68, 0.94, -1.11],
  [7.11, -0.44, 0.33, -0.63],
  [7.42, 3.49, 0.01, 1.39],
  [7.91, 3.49, 0, 1.39],
  [8.19, -3.22, 0.04, -0.7],
  [9.75, -3.28, 0.04, -0.73],
  [10.59, -3.58, 0, -0.68],
  [14.3, -3.58, 0, -0.68],
];
export function samplePath(t) {
  let i = 1;
  while (i < heroPath.length - 1 && heroPath[i][0] < t) i++;
  const a = heroPath[i - 1],
    b = heroPath[i],
    v = smooth(a[0], b[0], t);
  return new T.Vector3(mix(a[1], b[1], v), mix(a[2], b[2], v), mix(a[3], b[3], v));
}

// Arena finisher: land on the fourth impact and hold that footprint through
// recovery. The standalone showcase keeps its original baked staging.
export function combatPath(t) {
  const p = samplePath(Math.min(t,8.19));
  if (t >= 7.91) {
    const u = Math.min(1,(t-7.91)/.28);
    p.y = .39 * Math.sin(Math.PI*u);
  } else if (t >= 7.42) p.y = 0;
  return p;
}

// Local position in the rotated finisher stage, scaled to the actual target.
// Used at arbitrary sample times by the simulation, blade trail and echoes.
export function stagedPath(t, cast) {
  const p = combatPath(t), entry=heroPath[0];
  const offset=(cast.entryRadius-1)*(1-smooth(5.37,5.72,t));
  p.x+=entry[1]*offset; p.z+=entry[3]*offset;
  return p;
}
