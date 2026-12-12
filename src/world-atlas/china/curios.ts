import type { ShadowCity } from './city';
import type { Vec } from '../../slime/types';
import { workRoutes } from '../../../content/workshops/routes';
import { slugs } from './progress';
import { distance } from './layout';

// Silhouettes, materials and gestures for the four playthings on each street.
const shapes = [
  ['frame', 'paper', 'tails', 'wings'],
  ['bell', 'flag', 'disc', 'photo'],
  ['blossom', 'drum', 'fan', 'tea'],
  ['paper', 'lotus', 'parasol', 'moon'],
  ['bell', 'fish', 'wheel', 'lotus'],
  ['drop', 'tea', 'parasol', 'lotus'],
  ['pot', 'bell', 'wheel', 'lamp'],
  ['city', 'fan', 'wings', 'flag'],
];
export function toy(c: ShadowCity, n: number, p: Vec) {
  const shape = shapes[c.i][n],
    gold = '#f4b547',
    ivory = '#ffeece',
    red = '#d54c32',
    jade = '#359b8a',
    ink = '#294654';
  return c.art.model(p, (q) => {
    const b = q.part.bind(q, 'box'),
      pot = q.part.bind(q, 'pot'),
      orb = q.part.bind(q, 'round');
    switch (shape) {
      case 'frame':
        for (let u of [-1, 1]) {
          b(0, 0, 0, 0.04, 0.86, 0.049, gold, 0, 0, u * 0.78);
          b(u * 0.3, 0, 0, 0.04, 0.62, 0.04, ink);
        }
        break;
      case 'paper':
      case 'photo':
        b(0, 0, 0, 0.67, 0.6, 0.06, ivory, 0, 0, shape === 'paper' ? 0.78 : 0);
        orb(0, 0.04, 0.052, 0.38, 0.39, 0.04, red);
        break;
      case 'flag':
        b(-0.26, 0, 0, 0.04, 0.94, 0.04, ink);
        b(0.08, 0.24, 0, 0.68, 0.38, 0.04, red);
        break;
      case 'tails':
        for (let k = -1; k <= 1; k++) b(k * 0.16, 0, 0, 0.078, 0.9, 0.04, [gold, jade, red][k + 1], 0, 0, k * 0.19);
        break;
      case 'wings':
      case 'fish':
        for (let k of [-1, 1]) orb(k * 0.32, 0.1, 0, 0.62, 0.14, 0.37, ivory, 0, 0, k * 0.44);
        orb(0, 0, 0, 0.24, 0.29, 0.77, shape === 'fish' ? red : ink);
        break;
      case 'bell':
        pot(0, 0, 0, 0.63, 0.53, 0.63, gold);
        orb(0, -0.29, 0, 0.18, 0.21, 0.18, ink);
        q.part('wheel', 0, 0.37, 0, 0.26, 0.26, 0.26, gold);
        break;
      case 'disc':
      case 'drum':
      case 'tea':
      case 'pot':
        pot(
          0,
          0,
          0,
          0.77,
          shape === 'disc' ? 0.06 : 0.36,
          0.77,
          shape === 'tea' ? ivory : shape === 'drum' ? red : ink,
        );
        pot(
          0,
          shape === 'disc' ? 0.047 : 0.193,
          0,
          shape === 'disc' ? 0.19 : 0.66,
          0.02,
          shape === 'disc' ? 0.19 : 0.66,
          shape === 'drum' ? ivory : gold,
        );
        if (shape === 'tea') q.part('wheel', 0.39, 0, 0, 0.35, 0.35, 0.35, ivory);
        break;
      case 'parasol':
        q.part('cone', 0, 0.28, 0, 1.25, 0.37, 1.25, red);
        pot(0, -0.19, 0, 0.05, 0.78, 0.05, gold);
        break;
      case 'lamp':
        orb(0, 0, 0, 0.52, 0.67, 0.52, red, 0, 0, 0, q.lamps);
        b(0, -0.41, 0, 0.055, 0.37, 0.05, gold);
        break;
      case 'moon':
        q.part('wheel', 0, 0, 0, 0.87, 0.87, 0.87, gold, 0, 0, 0, q.lamps);
        break;
      case 'drop':
        orb(0, 0, 0, 0.47, 0.65, 0.47, jade);
        q.part('cone', 0, 0.3, 0, 0.42, 0.47, 0.42, jade);
        break;
      case 'city':
        for (let k = 0; k < 6; k++) {
          const t = (k * Math.PI) / 3;
          b(0.31 * Math.cos(t), 0.047 * k, 0.31 * Math.sin(t), 0.18, 0.29 + k * 0.14, 0.18, k % 2 ? jade : ivory);
        }
        break;
      default:
        for (let k = 0; k < 6; k++) {
          const t = (k * Math.PI) / 3;
          orb(
            0.27 * Math.cos(t),
            0.27 * Math.sin(t),
            0,
            0.17,
            0.43,
            0.1,
            shape === 'wheel' ? gold : shape === 'lotus' ? '#ef7097' : k % 2 ? jade : ivory,
            0,
            0,
            t - Math.PI / 2,
          );
        }
        pot(0, 0, 0, 0.14, 0.17, 0.13, gold, Math.PI / 2);
        if (shape === 'wheel') q.part('wheel', 0, 0, 0, 1.02, 1.02, 1.02, ink);
    }
  });
}
export function playToy(c: ShadowCity, n: number, o: any, time: number, beat: number) {
  const shape = shapes[c.i][n],
    q = c.events[n],
    swing = Math.sin(time * 7);
  o.position.y = q[1] + 0.86 + Math.sin(time * 2 + n) * 0.11;
  o.scale.setScalar(0.83 + beat * 0.07);
  o.rotation.set(0, Math.sin(time * 0.6) * 0.36, 0);
  switch (shape) {
    case 'fan':
    case 'wheel':
    case 'blossom':
    case 'moon':
      o.rotation.z = time * 0.23 + beat * 4;
      break;
    case 'bell':
    case 'tails':
    case 'flag':
      o.rotation.z = swing * beat * 0.13;
      break;
    case 'wings':
    case 'fish':
    case 'drop':
      o.position.y += Math.sin((beat * Math.PI) / 6) * 2.6;
      o.position.x = q[0] + Math.sin(beat * 2) * beat * 0.5;
      break;
    case 'tea':
    case 'pot':
      o.rotation.z = Math.sin((beat * Math.PI) / 6) * 1.1;
      break;
    case 'drum':
      o.scale.y *= 1 + beat * 0.034 * Math.cos(time * 22);
      break;
    default:
      o.rotation.y += beat * 1.8;
  }
}
// Follow the existing surveyed street outside the three interior sites. Paper swallows
// lead to the workshop and scatter as the player goes past, never blocking the path.
export class Parade {
  flock: any[] = [];
  points: Vec[] = [];
  constructor(public c: ShadowCity) {
    const path = workRoutes[slugs[c.i]]?.path ?? [],
      t = c.h.t;
    let d = 0;
    for (let j = 1; j < path.length; j++) {
      const [x, z] = path[j];
      d += Math.hypot(x - path[j - 1][0], z - path[j - 1][1]);
      if (d < 28) continue;
      d = 0;
      const y = t.height(x, z),
        p: Vec = [x, t.top(x, z, y, 3) + 0.1, z];
      if (c.rooms.some((v) => distance(v, p) < 10)) continue;
      this.points.push(p);
      this.flock.push(
        c.art.model(p, (q) => {
          for (let n = 0; n < 3; n++)
            for (let f of [-1, 1]) {
              q.part(
                'box',
                Math.sin(7 * n) + f * 0.21,
                0.75 + n * 0.24,
                Math.sin(19 * n),
                0.45,
                0.052,
                0.31,
                n === 1 ? '#fbcc6a' : '#f4e7c4',
                0,
                f * 0.35,
                0.38 * f,
              );
            }
        }),
      );
    }
  }
  tick() {
    const { s, time } = this.c.h.a;
    this.flock.forEach((o, j) => {
      const p = this.points[j],
        d = distance(s.position, p);
      o.visible = d < 53;
      if (o.visible) {
        const a = Math.max(0, 1 - d / 6);
        o.position.y = p[1] + a * 3 + 0.16 * Math.sin(time * 4 + j);
        o.position.x = p[0] + Math.sin(j + time * 0.54) * (1 + 2 * a);
        o.rotation.y = time * 0.54 + j;
        o.rotation.z = 0.25 * Math.sin(time * 7);
      }
    });
  }
}
