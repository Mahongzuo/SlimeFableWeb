import * as T from 'three';
import type { PersonLook } from '../../../../../content/people/types';
import type { Vec } from '../../../../slime/types';
import { Build } from '../build';
import { palace, pools } from '../sites';
import { Stroll, turn, type Lane } from '../stroll';
import { Craft, blue, cream, red, rose, hat, wood, pi, tau, cos, sin } from './craft';
import { crew } from '../score';
import { stations } from './diary';
export const staff: Partial<PersonLook>[] = [
  { dress: 'dress', hair: 'waves', cap: 'flowers', cloth: rose, presentation: 'feminine' },
  { dress: 'work-coat', cap: 'straw', cloth: 0x476747, beard: 'short' },
  { dress: 'shawl', cloth: blue, tool: 'palette', hair: 'bun', presentation: 'feminine' },
  { dress: 'suit', cloth: 0x635244, age: 'elder', beard: 'moustache', accessory: 'scarf' },
  { dress: 'field-shell', cloth: blue, tool: 'slate', hair: 'braids', presentation: 'feminine' },
  { dress: 'jacket', cloth: 0x2a4356, age: 'elder', beard: 'long', tool: 'telescope' },
  { dress: 'sports-kit', cloth: red, hair: 'twin-bun', presentation: 'feminine' },
  { dress: 'work-coat', cloth: 0x927441, cap: 'straw' },
  { dress: 'chef-coat', cloth: cream, tool: 'spoon', presentation: 'feminine' },
];
export const supplement: Partial<PersonLook>[] = [
  { tool: 'camera' },
  { tool: 'book' },
  { tool: 'guitar' },
  { tool: 'woodwind' },
  { tool: 'brush' },
  { tool: 'trumpet' },
];
export function roster(g: boolean, all: Lane[]): Lane[] {
  if (g)
    return [
      [-3, 1.1, 89, -3, 96, 0, 'flowers'],
      [-44, 2.4, 46.3, -51, 46.3, 0, 'flowers'],
      [46, 2.4, 48.6, 54, 48.6, pi, 'view'],
      ...[
        0, 1, 2, 4, 6, 9, 10, 13, 14, 15, 18, 19, 20, 21, 22, 23, 25, 27, 28, 31, 32, 33, 35, 36, 37, 40, 41,
        42, 44, 45,
      ].map((i) => all[i]),
    ];
  const first: Lane[] = [
    [2.7, 1.1, 90, 2.7, 99, 0, 'sea'],
    [-66, 2.4, 18, -71, 18, pi, 'sea'],
    all[17],
    all[0],
    all[6],
    all[10],
  ];
  return [
    ...first,
    ...[1, 2, 3, 4, 5, 7, 8, 9, 11, 12, 13, 14, 15, 18, 19, 20, 23].map((i) => all[i]),
    ...pools.map(([x, z, w], j): Lane => [x - w * 0.32, 3.64, z, x + w * 0.32, z, j % 2 ? 0 : pi, 'view']),
    ...Array.from({ length: 2 }, (): Lane => [-57, 3.9, 12, -57, -14, pi, 'view']),
  ];
}
export type Town = {
  residents: Vec[];
  crowd: Vec[];
  fest: number;
  hat: boolean;
  night: boolean;
  concert: boolean;
  shift: number;
  volley: boolean;
  event: number;
  flash: number;
};
const towns = new WeakMap<Build, Town>();
export function town(b: Build) {
  let v = towns.get(b);
  if (!v) {
    const residents: Vec[] =
      b.id === palace
        ? [...stations.slice(0, 3), ...crew.map((p) => [...p] as Vec)]
        : [...stations.slice(3, 6), [-54, 3.9, 19], [-51, 3.9, 25], [12, 2.58, 44]];
    v = {
      residents: residents.map((p) => p.slice() as Vec),
      crowd: [],
      fest: 0,
      hat: false,
      night: false,
      concert: false,
      shift: 1,
      volley: false,
      event: -1,
      flash: 0,
    };
    towns.set(b, v);
  }
  return v;
}
const slide: Vec[] = [
  [-57, 3.9, 12],
  [-57, 11.5, -14],
  [-57, 11.5, -16],
  [-44, 11.5, -16],
  [-44, 11.5, -14],
  [-44, 3.46, 7],
  [-44, 3.64, 11],
  [-51.5, 3.64, 11],
  [-53, 3.9, 11],
  [-55.96, 3.9, 12],
  [-57, 3.9, 12],
];
export function slidePosition(t: number, out: Vec) {
  let u = ((t % 56) + 56) % 56;
  const times = [18, 1, 8, 3, 3, 3, 7, 2, 4, 7];
  for (let j = 0; j < times.length; j++) {
    if (u < times[j]) {
      const a = slide[j],
        b = slide[j + 1],
        p = j === 4 ? (u / 3) ** 1.55 : j === 9 ? Math.min(1, u / 2) : u / times[j];
      for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * p;
      return j;
    }
    u -= times[j];
  }
  return 0;
}
type Actor = { person: { group: T.Group }; motion: Stroll; bones: T.Bone[] };
// Both directions use the same gallery paths, stairs, bridge and tower ramp.
export function outing(garden: boolean, i: number, lane: Lane): Vec[] {
  const [x, y, z] = lane;
  if (garden) {
    const track = [-2.6, -1.7, -0.8][i];
    const approach: Vec[] =
      i === 0
        ? [
            [track, 1.1, 89],
            [track, 1.1, 84],
            [track, 2.57, 67],
          ]
        : [
            [Math.sign(x) * 7.55, 2.4, z],
            [Math.sign(x) * 7.55, 2.4, 56],
            [Math.sign(x) * 5, 2.57, 56],
          ];
    return [
      [x, y, z],
      ...approach,
      [track, 2.57, 55],
      [track, 4.8, 37],
      [track, 4.8, 20],
      [track, 7.4, 8],
      [track, 7.4, [-9, -14, -18][i]],
    ];
  }
  const t = 59.7 + (i - 14) * 1.17;
  return [
    [x, y, z],
    [t, 2.58, z],
    [t, 2.58, 42.1],
    [t, 10.4, 13],
    [t, 10.4, 10.2],
  ];
}
export class Crowd {
  readonly state: Town;
  readonly g: boolean;
  private readonly returned;
  private readonly wheel;
  private readonly splash;
  private readonly pool;
  private readonly rank: number[];
  private readonly detailed = new Set<number>();
  private readonly next: Vec = [0, 0, 0];
  private readonly timers = [0, 28];
  private readonly sidesteps: Float32Array;

  private readonly routes = new Map<number, { points: Vec[]; at: number; walking: boolean }>();
  constructor(
    private b: Build,
    private actors: Actor[],
  ) {
    this.g = b.id === palace;
    this.state = town(b);
    this.sidesteps = new Float32Array(actors.length);
    this.rank = actors.map((a, i) => {
      if (i === (this.g ? 4 : 10) || (i === 24 && !this.g)) a.person.group.scale.multiplyScalar(0.72);
      if (this.g ? i < 3 : i >= 14 && i <= 16)
        this.routes.set(i, { points: outing(this.g, i, a.motion.lane), at: 0, walking: false });
      this.state.crowd.push([a.motion.x, a.motion.lane[1], a.motion.z]);
      return i;
    });
    if (this.g) {
      const k = new Craft().box(wood, 0, 0.68, 0.72, 0.77, 0.32, 0.86).bouquet(0, 0.83, 0.71);
      for (const s of [-1, 1])
        k.add('ring', 0x3b3631, 0.36 * s, 0.26, 0.69, 0.55, 0.55, 0.87, 0, pi / 2).box(
          wood,
          s * 0.29,
          0.72,
          0.19,
          0.084,
          0.083,
          0.9,
        );
      this.wheel = k.mesh(actors[1].person.group);
    } else this.returned = hat().mesh(actors[0].person.group, [0, 1.74, 0]);
    this.pool = !this.g
      ? Array.from({ length: 9 }, () =>
          new Craft().add('ring', 0x9cd5dc, 0, 0, 0, 1.48, 1.48, 0.26, 0, 0, pi / 2).mesh(b.root),
        )
      : [];
    const k = new Craft();
    for (let j = 0; j < 20; j++)
      k.ball(0xb9edf3, sin(j) * 0.81, 0.12 + (j % 6) * 0.21, cos(j) * 0.81, 0.085, 0.21, 0.09);
    this.splash = k.mesh(b.root, [-44, 3.66, 7]);
    this.splash.visible = false;
  }
  begin(t: number, ex: number, ez: number) {
    const low = this.b.ctx.U.uGrassDensity.value < 0.45,
      n = (low ? 8 : 16) - (this.g ? 3 : 0);
    const priority = (i: number) => {
      const p = this.state.crowd[i];
      return Math.hypot(p[0] - ex, p[2] - ez) - (i < (this.g ? 3 : 6) ? 10 : 0);
    };
    this.rank.sort((a, b) => priority(a) - priority(b));
    this.detailed.clear();
    for (let i = 0; i < n; i++) this.detailed.add(this.rank[i]);
    if (this.returned) this.returned.visible = this.state.hat;
    if (this.wheel) this.wheel.visible = !this.state.fest;
    this.splash.visible = false;
  }
  advance(i: number, dt: number, t: number, px: number, py: number, pz: number, concert: boolean) {
    const { motion: m, person } = this.actors[i],
      s = this.state,
      p = s.crowd[i],
      pool = !this.g && i >= 23;
    let y = m.lane[1],
      pitch = 0,
      stage = -1;
    const social = concert || s.concert || s.fest > 0;
    const shift = s.shift,
      curfew = shift === 3;
    const staff = i < (this.g ? 3 : 6);
    const near = Math.hypot(px - m.x, pz - m.z) < 3.3 && Math.abs(py - p[1]) < 2;
    const lane = m.lane;
    if (pool) {
      if (i >= 30) {
        const j = i - 30;
        const pause =
          px < -41 && px > -47 && pz < 8 && pz > -17 && this.timers[j] % 56 > 27 && this.timers[j] % 56 < 30;
        this.timers[j] += pause ? 0 : dt;
        stage = slidePosition(this.timers[j], this.next);
        const [x, h, z] = this.next;
        m.yaw = turn(m.yaw, Math.atan2(x - m.x, z - m.z), dt);
        m.x = x;
        m.z = z;
        y = h;
        m.speed = stage >= 4 && stage <= 7 ? 0 : 1.22;
        m.stride += dt * m.speed * 5;
        if (stage === 4) pitch = -1.2;
        const age = (this.timers[j] % 56) - 33;
        if (age > 0 && age < 1) {
          this.splash.visible = true;
          this.splash.scale.set(1 + age, sin(age * pi), 1 + age);
        }
      } else {
        const [x, z, w] = pools[i - 23],
          a = t * (curfew ? 0.17 : 0.29) + i * 1.64;
        m.x = x + w * 0.29 * sin(a);
        m.z = z + 1.17 * cos(a);
        if (i === 24 && s.volley) {
          m.x = -23 + 4 * sin(a * 2);
          m.z = 5;
        }
        if (i === 23 && s.volley) {
          m.x = -44;
          m.z = 12;
        }

        m.yaw = turn(m.yaw, Math.atan2(cos(a) * w * 0.29, -1.17 * sin(a)), dt);
      }
      if (i < 30 || stage === 5 || stage === 6) {
        y = 3.55 + 0.036 * sin(4 * t + i);
        pitch = i % 3 === 0 ? -1.46 : i % 3 === 1 ? 1.45 : 1.29;
      }
      const ring = this.pool[i - 23],
        f = (t * 0.87 + i * 0.3) % 1;
      ring.visible = y < 3.88 && stage !== 4;
      ring.position.set(m.x, 3.673, m.z);
      ring.scale.setScalar(0.63 + f * 0.53);
    } else {
      const partner = this.g && [3, 4, 15, 16].includes(i) ? s.crowd[i % 2 ? i + 1 : i - 1] : undefined;
      const wait = partner && Math.abs(partner[0] - m.x) > 7 && (partner[0] - m.x) * sin(m.yaw) < 0;
      const speed = (curfew ? 0.66 : shift === 0 && staff ? 1.16 : 1) * (wait ? 0.28 : 1);
      const fx = sin(m.yaw), fz = cos(m.yaw);
      const rx = -fz, rz = fx;
      const curX = m.x + rx * this.sidesteps[i], curZ = m.z + rz * this.sidesteps[i];
      let steer = 0, yieldMul = 1;
      for (let j = 0; j < s.crowd.length; j++) {
        if (j === i) continue;
        const v = s.crowd[j];
        if (Math.abs(v[1] - p[1]) >= 1) continue;
        const dx = v[0] - curX, dz = v[2] - curZ;
        const dist = Math.hypot(dx, dz);
        if (dist > 1.75) continue;
        const along = dx * fx + dz * fz;
        const across = dx * rx + dz * rz;
        if (along > -0.25 && along < 1.65 && Math.abs(across) < 0.88) {
          const dir = Math.abs(across) < 0.14 ? 1 : across > 0 ? -1 : 1;
          steer += dir * (1.25 - dist * 0.45);
          if (along > 0.05 && along < 0.92 && Math.abs(across) < 0.56) {
            yieldMul = Math.min(yieldMul, dist < 0.72 && j < i ? 0 : 0.22);
          }
        }
      }
      const targetSide = steer === 0 ? 0 : T.MathUtils.clamp(this.sidesteps[i] + steer * 0.42, -0.58, 0.58);
      this.sidesteps[i] += T.MathUtils.clamp(targetSide - this.sidesteps[i], -1.1 * dt, 1.1 * dt);
      // Move staff along the entrance spine when the concert begins, then return the same way.
      const trip = this.routes.get(i);
      if (trip) {
        const going = s.fest > 0 || (this.g && (concert || shift === 2 || (shift === 3 && i === 2)));
        const path = trip.points;
        if (going) trip.walking = true;
        if (!trip.walking) m.advance(dt * speed * yieldMul, px, py, pz, social);
        else if (near) {
          m.speed = 0;
          m.yaw = turn(m.yaw, Math.atan2(px - m.x, pz - m.z), dt);
          y = p[1];
        } else {
          const [x, h, z] = path[trip.at];
          const d = Math.hypot(m.x - x, m.z - z);
          const step = Math.min(1, (dt * 1.84 * (yieldMul === 0 ? 0 : Math.max(0.35, yieldMul))) / Math.max(0.001, d));
          if (d > 0.038) m.yaw = turn(m.yaw, Math.atan2(x - m.x, z - m.z), dt);
          m.x += (x - m.x) * step;
          m.z += (z - m.z) * step;
          y = p[1] + (h - p[1]) * step;
          m.speed = d < 0.04 || yieldMul === 0 ? 0 : 1.84;
          m.stride += dt * 5 * m.speed;
          if (step === 1) {
            if (going) trip.at = Math.min(path.length - 1, trip.at + 1);
            else if (trip.at === 0) {
              Object.assign(m, new Stroll(lane, i), { x: lane[0], z: lane[2], distance: 0, sign: 1 });
              trip.at = 0;
              trip.walking = false;
            } else trip.at--;
          }
        }
      } else m.advance(dt * speed * yieldMul, px, py, pz, social);
    }
    const sideOff = pool ? 0 : this.sidesteps[i];
    let outX = m.x - cos(m.yaw) * sideOff;
    let outZ = m.z + sin(m.yaw) * sideOff;
    if (!pool && Math.abs(y - 1.1) < 0.5) {
      // Keep strolling guests clear of the pier's main teleport crystal plinth & pillars.
      const ax = this.g ? 2.15 : -2.15, az = 89, keepOut = 3.55;
      const adx = outX - ax, adz = outZ - az, ad = Math.hypot(adx, adz);
      if (ad < keepOut) {
        if (ad > 1e-4) {
          outX = ax + (adx / ad) * keepOut;
          outZ = az + (adz / ad) * keepOut;
        } else {
          outX = this.g ? -1.4 : 1.4;
        }
        outX = T.MathUtils.clamp(outX, -5.1, 5.1);
      }
    }
    p[0] = outX;
    p[1] = y;
    p[2] = outZ;
    if (staff) s.residents[i] = p;
    const root = person.group;
    root.position.set(outX, y, outZ);
    root.rotation.set(pitch, m.yaw, 0, 'YXZ');
    if (pitch)
      (root.position.z -= cos(m.yaw) * 0.77 * sin(pitch)), (root.position.x -= sin(m.yaw) * 0.77 * sin(pitch));
    return this.detailed.has(i) || (Math.floor(t * 6) + i) % 4 === 0;
  }
  pose(i: number, t: number) {
    const { motion: m, bones, person } = this.actors[i],
      s = this.state;
    const [hips, chest, head, ls, le, , rs, re, , lt, , , rt] = bones;
    const a = t * 4 + i;
    if (!this.g && i >= 23 && person.group.rotation.x) {
      const sliding = person.group.position.y > 3.65;
      ls.rotation.x = sliding ? -0.93 : -1.48 + 1.51 * sin(a);
      rs.rotation.x = sliding ? -0.93 : -1.48 - 1.51 * sin(a);
      ls.rotation.z = 0.54;
      rs.rotation.z = -0.54;
      lt.rotation.x = sliding ? -1.25 : 0.22 * sin(2 * a);
      rt.rotation.x = sliding ? -1.25 : -lt.rotation.x;
      head.rotation.x = -0.53;
    } else if ((s.fest > 0 || s.concert) && ((this.g && m.z < 6) || (!this.g && m.lane[1] > 10))) {
      const clap = 0.48 + 0.4 * sin(a * 2);
      ls.rotation.x = rs.rotation.x = -1.13;
      ls.rotation.z = -clap;
      rs.rotation.z = clap;
      if (this.g && s.concert && m.lane[6] === 'listen') {
        hips.position.y -= 0.34;
        lt.rotation.x = rt.rotation.x = -1.18;
      }
      if (!this.g) {
        chest.rotation.y = sin(a) * 0.39;
        hips.position.y += 0.09 * Math.abs(sin(a));
      }
    } else if (this.g && i === 1) {
      ls.rotation.x = rs.rotation.x = -0.88;
      chest.rotation.x += 0.17 + 0.15 * sin(a);
    } else if (!m.speed && !m.wave && i % 3 === 0) {
      rs.rotation.x = -1.1;
      re.rotation.x = -0.71 + 0.28 * sin(a);
      le.rotation.x = -0.51;
    }
  }
}
