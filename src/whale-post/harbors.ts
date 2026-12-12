import {meadow} from '../art/living/meadow';
import { lanternGlass } from './surfaces';
import type { Vec } from '../slime/types';
import { dist, read, sites, seed, l, local, mark } from './book';
import { Field } from './field';
import {
  Kit,
  oak,
  linen,
  bronze,
  clay,
  roof,
  wood,
  gold,
  cream,
  red,
  blue,
  jade,
  stone,
  ink,
  pink,
  aqua,
  cos,
  sin,
  canopy,
  lantern,
  shades,
  swarm,
  tau,
  tree,
} from './kit';
import { timing } from './cangque';

export function harborNotes(f: Field) {
  const n = sites.indexOf(f.s) - 8;
  if (n < 0 || n > 3) return;
  const p: Vec = [-5, 0, 4],
    note = f.part(...p);
  note.pipe(wood, 0, 0.86, 0, 0.24, 2.2);
  note.draw('cap', gold, 0, 2.22, 0, 1.65, 1.7, 1.65);
  note.orb(ink, 0, 1.44, 0, 0.48);
  note.hoop(gold, 0, 1.43, 0, 1.65, true);
  const lines = [
    l('东钟港 · 风掠过黄铜', 'East · Wind over brass'),
    l('北林湾 · 木槌敲响船骨', 'North · A mallet taps a keel'),
    l('南拱院 · 瓷碟轻碰', 'South · Chiming plates'),
    l('西石阶 · 羊铃滚过低坡', 'West · Bells across the pasture'),
  ];
  f.spot(
    p,
    () => lines[n],
    () => {
      f.host.sound(n);
      f.keep('note/' + n);
      f.clue(lines[n] + ' · ' + count(f) + '/4');
    },
  );
  f.tick((dt, t) => {
    note.root.rotation.z = 0.17 * sin(3 * t);
    if (!f.active && read(f.life, 'bellStart') && !read(f.life, 'note/' + n))
      f.goal(p, l('找到失落的旋律', 'Play the missing phrase'));
  });
}
const count = (f: Field) => [0, 1, 2, 3].filter((i) => read(f.life, 'note/' + i)).length;
function carnival(f: Field) {
  // Riveted double truss. The cabins hang between the rims. Their pivot is
  // independent of the axle so the floor and the passenger stay level.
  const wheel = f.part(0, 12, -13),
    enamel = '#28494e';
  const paint = [enamel, clay, blue, red, roof, '#85543d'];
  for (const d of [-1, 1]) {
    const edge = d * 1.45;
    for (const side of [-1, 1]) {
      const foot: Vec = [side * 5.9, 0.59, -13 + d * 3.56],
        top: Vec = [0, 12, -13 + d * 1.96];
      f.box(stone, foot[0], 0.36, foot[2], 1.97, 0.97, 1.9);
      f.box(oak, foot[0], 0.89, foot[2], 1.64, 0.18, 1.61);
      f.beam(enamel, foot, top, 0.48);
      f.beam(wood, [foot[0] - side * 0.94, 0.92, foot[2]], top, 0.24);
      for (let i = 1; i <= 7; i++) {
        const u = i / 9,
          x = foot[0] * (1 - u),
          y = 0.59 + 11.41 * u,
          z = foot[2] - d * 1.6 * u;
        f.beam(bronze, [x, y, z], [x - side * 0.94 * (1 - u), y + 0.12, z], 0.109);
      }
    }
    f.beam(oak, [-4.3, 3.8, -13 + d * 3.12], [4.3, 3.8, -13 + d * 3.12], 0.24);
    wheel.draw('band', enamel, 0, 0, edge, 20);
    wheel.draw('band', bronze, 0, 0, edge, 18.36);
    wheel.draw('band', gold, 0, 0, edge, 6.5);
    for (let i = 0; i < 48; i++) {
      const a = (i * tau) / 48,
        next = a + tau / 48,
        r = i % 2 ? 9.18 : 10,
        t = i % 2 ? 10 : 9.18;
      const joint: Vec = [r * sin(a), -r * cos(a), edge];
      wheel.beam(i % 2 ? oak : wood, joint, [t * sin(next), -t * cos(next), edge], 0.097);
      if (i % 2 === 0) wheel.orb(gold, joint[0], joint[1], edge + d * 0.105, 0.24, 0.24, 0.21, lanternGlass);
      if (i % 4 === 0) {
        for (const offset of [-1, 1])
          wheel.beam(enamel, [1.2 * sin(a + offset * 0.29), -1.2 * cos(a + offset * 0.29), edge], joint, 0.11);
        wheel.beam(bronze, [0, 0, edge], [9.18 * sin(a + tau / 24), -9.18 * cos(a + tau / 24), edge], 0.055);
      }
    }
    wheel.draw('pipe', enamel, 0, 0, d * 1.82, 3.42, 0.62, 3.42, 0, 0, Math.PI / 2);
    wheel.hoop(bronze, 0, 0, d * 2.16, 3.14, false, 0);
    for (let j = 0; j < 8; j++)
      wheel.draw(
        'gem',
        gold,
        0.83 * cos((j * tau) / 8),
        0.83 * sin((j * tau) / 8),
        d * 2.22,
        j % 2 ? 0.79 : 1.32,
        0.49,
        0.22,
        (j * tau) / 8,
      );
    wheel.orb(gold, 0, 0, d * 2.34, 0.91, 0.91, 0.49, lanternGlass);
  }
  wheel.draw('pipe', oak, 0, 0, 0, 1.43, 3.18, 1.43, 0, 0, Math.PI / 2);
  const cabins: Kit[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      x = 10 * sin(a),
      y = -10 * cos(a);
    wheel.beam(bronze, [x, y, -1.52], [x, y, 1.52], 0.145);
    const p = wheel.part(x, y, 0),
      colour = paint[i % 6];
    cabins.push(p);
    p.draw('cap', colour, 0, -0.934, 0, 2.12, 0.764, 2.08, Math.PI);
    p.pipe(oak, 0, -0.565, 0, 2.25, 0.142);
    p.draw('band', gold, 0, -0.455, 0, 2.21, 2.21, 2.21, 0, 0, Math.PI / 2);
    p.draw('cone', colour, 0, 1.04, 0, 2.82, 0.86, 2.82);
    p.pipe(linen, 0, 0.573, 0, 2.69, 0.14);
    p.orb(bronze, 0, 1.53, 0, 0.25);
    for (let j = 0; j < 8; j++) {
      const angle = ((j + 0.5) * tau) / 8,
        u = sin(angle),
        v = cos(angle);
      p.pipe(j % 2 ? bronze : wood, u, 0.024, v, 0.079, 1.12);
      p.beam(gold, [0, 1.53, 0], [1.36 * u, 0.65, 1.36 * v], 0.04);
      p.orb(gold, 0.917 * u, -0.78, 0.917 * v, 0.126, 0.126, 0.126, lanternGlass);
    }
  }
  const ride = f.transport(
    ['乘坐摩天轮', 'Ride the Ferris wheel'],
    [0, 0, -9.3],
    () => true,
    (u) => [10 * sin(u * tau), 11.46 - 10 * cos(u * tau), -13],
    32,
  );
  const merry = f.part(13, 0, 3);
  merry.pipe(oak, 0, 0.225, 0, 9, 0.49);
  merry.pipe(wood, 0, 0.486, 0, 8.76, 0.097);
  merry.pipe(roof, 0, 2.78, 0, 1.26, 4.65);
  for (const y of [0.68, 1.09, 4.15, 4.62]) merry.pipe(bronze, 0, y, 0, 1.48, 0.13);
  merry.pipe(enamel, 0, 4.94, 0, 9.81, 0.58);
  for (const y of [4.63, 5.24]) merry.pipe(bronze, 0, y, 0, 10, 0.117);
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      u = sin(a),
      v = cos(a),
      b = a + tau / 24;
    merry.draw('gore', i % 2 ? linen : red, 0, 6.39, 0, 10.46, 2.26, 10.46, 0, a, 0, 31);
    merry.beam(bronze, [0.19 * sin(b), 7.52, 0.19 * cos(b)], [5.24 * sin(b), 5.26, 5.24 * cos(b)], 0.085);
    merry.draw('orb', i % 2 ? red : blue, u * 4.85, 4.9, v * 4.85, 1.97, 0.71, 0.29, 0, a);
    merry.draw('gem', gold, u * 5, 4.94, v * 5, 0.83, 0.47, 0.16, 0, a);
    merry.orb(linen, 4.81 * sin(b), 4.56, 4.81 * cos(b), 0.24, 0.32, 0.24, lanternGlass);
  }
  merry.pipe(bronze, 0, 7.64, 0, 0.2, 0.76);
  merry.orb(gold, 0, 8, 0, 0.47);
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10,
      x = 3.4 * sin(a),
      z = 3.4 * cos(a),
      h = merry.part(x, 2, z);
    merry.pipe(gold, x, 2.7, z, 0.095, 4.64);
    h.root.rotation.y = a;
    h.orb(cream, 0, 0, 0, 1.64, 0.85, 0.56);
    h.orb(cream, 0.56, 0.53, 0, 0.6, 0.89, 0.5);
    h.orb(cream, 0.87, 0.8, 0, 0.73, 0.38, 0.41);
    h.box(paint[i % 6], 0, 0.4, 0, 0.54, 0.14, 0.59);
    h.draw('orb', oak, -0.83, -0.24, 0, 0.24, 0.96, 0.24, -0.45);
    h.draw('orb', oak, 0.33, 0.47, 0, 0.38, 0.81, 0.45, -0.5);
    for (const side of [-1, 1]) {
      h.orb(ink, 0.72, 0.58, side * 0.237, 0.09);
      h.draw('cone', cream, 0.52, 0.91, side * 0.15, 0.19, 0.36, 0.17, 0.25);
      h.box(paint[i % 6], 0, 0.14, side * 0.277, 0.55, 0.51, 0.1);
      h.orb(gold, 0, 0.12, side * 0.344, 0.153);
    }
    for (const d of [-1, 1]) h.box(wood, d * 0.53, -0.53, 0, 0.19, 0.65, 0.27, d * 0.29);
    f.tick((dt, t) => (h.root.position.y = 1.86 + sin(t * 3 + i) * 0.4));
  }
  f.collider(13, 0.25, 3, 7, 0.51, 7);
  for (let j = 0; j < 6; j++) {
    const x = -15 + j * 5.5,
      z = 12 + sin(j) * 2;
    canopy(f, x, 3.4, z, 2.7, paint[j]);
    f.slab(wood, x, 0.58, z, 3.7, 1.18, 2);
    f.box(oak, x, 1.21, z, 3.86, 0.13, 2.14);
    for (const d of [-1, 1]) {
      f.box(paint[j], x, 0.68, z + d * 1.05, 3.25, 0.72, 0.15);
      for (let i = -2; i <= 2; i++) {
        f.draw('gem', bronze, x + i * 0.62, 0.68, z + d * 1.144, 0.38, 0.54, 0.093);
        const u = x + i * 0.59,
          v = z + d * 0.51,
          tint = paint[(i + j + 6) % 6];
        if (j % 3 === 0) {
          // Small painted boats on wooden stands.
          f.draw('cap', tint, u, 1.39, v, 0.32, 0.23, 0.57, Math.PI);
          f.pipe(oak, u, 1.78, v, 0.035, 0.62);
          f.draw('gem', linen, u + 0.095, 1.76, v, 0.27, 0.49, 0.075, -0.23);
          f.draw('gem', red, u - 0.066, 1.69, v, 0.17, 0.34, 0.071, 0.25);
        } else if (j % 3 === 1) {
          f.draw('cap', i % 2 ? clay : linen, u, 1.49, v, 0.41, 0.43, 0.42, Math.PI);
          f.orb(shades[(i + j + 6) % 6], u, 1.72, v, 0.35, 0.19, 0.34);
          f.orb(red, u + 0.06, 1.83, v, 0.115);
        } else {
          // Coloured bottles with wax seals and gilt necks.
          const h = 0.36 + 0.11 * sin(j + i * 3);
          f.orb(tint, u, 1.275 + h * 0.5, v, 0.38, h, 0.38);
          f.pipe(tint, u, 1.32 + h, v, 0.145, 0.26);
          f.pipe(bronze, u, 1.434 + h, v, 0.19, 0.065);
          f.pipe(oak, u, 1.49 + h, v, 0.13, 0.067);
        }
      }
    }
    for (let i = 0; i < 5; i++) {
      const p: Vec = [x + 0.53 * (i - 2), 5.69 + 0.58 * sin(i * 3 + j), z + 0.5 * cos(i + j)];
      f.beam(linen, [x, 4.56, z], p, 0.021);
      f.orb([red, linen, blue, clay, jade, gold][(i + j) % 6], ...p, 0.68, 0.88, 0.68, 31);
    }
  }
  let beat = 0,
    combo = 0,
    last = -1;
  const podium: Vec = [0, 0.32, -4.5];
  f.slab(red, 0, 0.11, -4.5, 6, 0.36, 3.2);
  f.start(
    () => {
      f.keep('bellStart');
      beat = combo = 0;
      last = -1;
    },
    [
      '四个港口，各有半句歌。听一听游乐场、船坞、香料市和牧场的小铜钟。',
      'Find the brass bells at the carnival, shipyard, market and ranch.',
    ],
    ['小钟匠', 'Bell keeper'],
    gold,
  );
  const wave = f.part(...podium);
  wave.hoop(aqua, 0, 0.1, 0, 1, true);
  f.spot(
    podium,
    () => l('指挥合奏 · 波纹相合时按', 'Conduct · tap as rings meet'),
    () => {
      if (beat < 0 || last === Math.floor(beat)) return;
      if (Math.abs((beat % 1) - 0.5) < 0.25) {
        last = Math.floor(beat);
        f.host.sound(combo++);
        if (combo === 4) f.win();
      } else f.clue(l('等内圈贴合金环再按', 'Wait until the inner ripple meets the gold ring'), 1050);
    },
    () => f.active && count(f) === 4,
    2.38,
  );
  f.hoop(gold, 0, 0.43, -4.5, 2.5, true);
  const strings = f.part();
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4,
      arch = f.part(19 * cos(a), 0, 19 * sin(a));
    arch.root.rotation.y = -a;
    for (const d of [-1, 1]) {
      arch.box(stone, d * 2, 0.26, 0, 0.86, 0.72, 0.86);
      arch.pipe(oak, d * 2, 2.5, 0, 0.36, 4.37);
      for (const y of [0.65, 0.92, 3.45, 4.29, 4.93]) arch.pipe(bronze, d * 2, y, 0, 0.49, 0.13);
      arch.beam(wood, [d * 2, 3.3, 0], [d * 0.85, 4.48, 0], 0.2);
      arch.orb(gold, d * 2, 5.16, 0, 0.43, 0.43, 0.43, lanternGlass);
      for (const side of [-1, 1]) arch.draw('gem', gold, d * 1.61, 4.56, side * 0.306, 0.4, 0.23, 0.11);
    }
    arch.box(roof, 0, 4.57, 0, 4.8, 0.39, 0.59);
    arch.box(wood, 0, 4.84, 0, 5.1, 0.15, 0.76);
    arch.orb(bronze, 0, 4.61, 0, 0.99, 0.99, 0.73);
    for (const side of [-1, 1]) arch.draw('gem', gold, 0, 4.61, side * 0.39, 0.58, 0.77, 0.14);
    for (let j = 0; j < 24; j++) {
      const u = a + (j * tau) / 96;
      strings.orb(
        shades[j % 6],
        19 * cos(u),
        5.2 - 1.5 * sin((j * Math.PI) / 24),
        19 * sin(u),
        0.29,
        0.4,
        0.29,
        1,
      );
    }
  }
  const sparks = swarm(f, 420, 'gem', shades, true);
  f.tick((dt, t) => {
    merry.root.rotation.y = t * 0.42;
    wheel.root.rotation.z = f.ride ? ride() * tau : t * 0.17;
    for (const c of cabins) c.root.rotation.z = -wheel.root.rotation.z;
    const age = t - f.finishAt;
    strings.root.visible = f.night > 0.21 || age < 16 || f.clear;
    sparks((i, o) => {
      const j = i % 6,
        a = i * 2.4,
        v = (age + j * 0.41) % 2.55,
        r = v * (2 + (i % 9)) * 0.72;
      o.position.set(20 * cos(j), 24 + j * 1.9 + sin(a) * r - 2 * v * v, -20 + 13 * sin(j) + cos(a) * r);
      o.scale.setScalar(age < 16 ? 0.26 * (1 - v / 2.55) : 0);
    });
    wave.root.visible = f.active && count(f) === 4;
    if (!f.active) return;
    if (count(f) < 4) {
      const missing = [0, 1, 2, 3].find((i) => !read(f.life, 'note/' + i))!;
      f.goal(
        missing === 0 ? [-5, 0, 4] : local(f.s, sites[8 + missing].at),
        l('收集铜钟旋律，按 M 追踪下一站 ', 'Find the bells. Track on M ') + count(f) + '/4',
      );
    } else {
      const old = beat;
      beat += dt * 0.64;
      if (((old + 0.5) | 0) !== ((beat + 0.5) | 0)) f.host.sound(combo);
      wave.root.scale.setScalar(4.8 - 4.6 * (beat % 1));
      f.goal(
        podium,
        (Math.abs((beat % 1) - 0.5) < 0.25
          ? l('现在敲响！', 'Ring now!')
          : l('等波纹相合', 'Wait for the pulse')) +
          ' ' +
          combo +
          '/4',
      );
    }
  });
}
function dock(f: Field) {
  for (const d of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const x = d * (7 - ((i - 4.5) * 0.33) ** 2),
        z = -6 - i * 2.4;
      f.beam(wood, [d * 4, -7, z], [x, 2, z], 0.48);
      f.box(bronze, x, 2, z, 0.59, 0.25, 0.59);
      if (i < 9) {
        const next = d * (7 - ((i - 3.5) * 0.33) ** 2);
        f.beam(oak, [x, 1.87, z], [next, 1.87, z - 2.4], 0.24);
        for (let j = 0; j < 3; j++) {
          const t = 0.68 + 0.066 * j,
            y = -7 + 9 * t;
          if (i > 4 && j === 2) continue;
          f.beam(wood, [4 * d + (x - 4 * d) * t, y, z], [4 * d + (next - 4 * d) * t, y, z - 2.4], 0.46);
        }
      }
    }
    f.box(wood, d * 5.2, -4, -17, 0.38, 1.24, 23);
  }
  f.pipe(wood, 4.8, 2, -16, 0.38, 20);
  f.box(wood, 0, 10, -16, 12, 0.44, 0.45);
  // Reefed canvas bows out between the yards. Stay clear of the race lane.
  f.box(oak, 2.68, 5.29, -16, 4.7, 0.18, 0.22);
  for (let j = 0; j < 9; j++) {
    const point = (n: number): Vec => [2.68, 9.8 - n * 0.49, -16 + 0.61 * sin((n * Math.PI) / 9)];
    const a = point(j),
      b = point(j + 1),
      h = Math.hypot(b[2] - a[2], 0.49);
    f.box(
      j === 1 || j === 7 ? blue : linen,
      a[0],
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      3.84,
      h,
      0.043,
      0,
      0,
      Math.atan2(a[2] - b[2], 0.49),
      31,
    );
    for (const d of [-1, 1]) f.beam(oak, [2.68 + d * 1.94, a[1], a[2]], [2.68 + d * 1.94, b[1], b[2]], 0.075);
  }
  for (const d of [-1, 1]) {
    f.beam(oak, [4.8, 11.7, -16], [d * 5.3, 2, -6], 0.077);
    f.beam(oak, [4.8, 11.7, -16], [d * 5.3, 2, -27.6], 0.077);
  }
  f.draw('cap', bronze, 4.8, 10.44, -16, 1.56, 0.53, 1.56, Math.PI);
  f.pipe(oak, 4.8, 10.76, -16, 1.74, 0.16);
  for (let i = 0; i < 4; i++) {
    const z = -7 - i * 3.8;
    for (const d of [-1, 1]) f.beam(ink, [d * 1.1, 1 + i, z], [d * 1.1, 10, -16], 0.05);
    f.slab(i === 2 ? cream : wood, 0, 0.61 + i * 0.85, z, 2.7, 0.62, 2.7);
    const y = 0.61 + i * 0.85;
    for (const d of [-1, 1]) {
      f.box(i === 2 ? red : bronze, d * 0.93, y, z, 0.124, 0.686, 2.75);
      f.box(oak, 0, y, z + d * 1.38, 2.74, 0.46, 0.1);
      f.box(wood, 0, y, z + d * 1.454, 2.63, 0.109, 0.081, d * 0.126);
    }
    f.slab(blue, 3, 0.8 + i * 1.14, z, 1.6, 0.51, 1.64);
  }
  for (let i = 0; i < 14; i++) {
    f.box(blue, 0, 3.42 - i * 0.73, -21 - i * 0.89, 3.4, 0.29, 1.15, 0, 0, -0.687);
    f.collider(0, 3.45 - i * 0.73, -21 - i * 0.89, 3.4, 0.32, 0.89);
  }
  const finish: Vec = [0, -10.1, -36],
    barrel = f.part();
  barrel.draw('pipe', wood, 0, 0, 0, 1.42, 1.96, 1.42, Math.PI / 2);
  for (const i of [-1, 1]) barrel.draw('pipe', ink, i * 0.66, 0, 0, 1.47, 0.12, 1.47, Math.PI / 2);
  let n = 0,
    hard = false;
  // Visible rope lift from the water, independent of the timed finish.
  for (const d of [-1, 1]) f.beam(wood, [d * 2, -10.4, -33], [d * 2, 4, -30], 0.13);
  f.box(wood, 0, -10.55, -33, 4.2, 0.34, 3.5);
  f.hoop(gold, 0, -9.86, -33, 3.6, true);
  f.start(
    () => {
      n = 0;
      hard = false;
    },
    [
      '向前跳上木箱，蓝色侧线更险。白帆能把你弹起来。',
      'Jump the crates, or take the narrow blue line. Canvas bounces you up.',
    ],
    ['船坞大逃跑', 'Shipyard escape'],
    blue,
  );
  f.spot(
    [3, 0, -3],
    () => l('高手航线', 'Expert route'),
    () => {
      hard = true;
    },
    () => f.active && n === 0,
  );
  f.spot(
    [0, -10.1, -33],
    () => l('乘吊篮回到船坞', 'Return to the shipyard'),
    () => f.actor.atlasMove([f.s.at[0], f.s.at[1] + 0.2, f.s.at[2]]),
    () => true,
    9,
  );
  f.tick((dt, t) => {
    barrel.root.position.set(3 * sin(t), 0.86, -4);
    barrel.root.rotation.x = t * 3;
    if (!f.active) return;
    const target: Vec = n < 4 ? [hard ? 3 : 0, hard ? 1 + n * 1.14 : 0.92 + n * 0.85, -7 - 3.8 * n] : finish;
    f.goal(
      target,
      (hard ? l('高手', 'Expert') : l('普通', 'Normal')) +
        ' · ' +
        (n < 4 ? l('踩上货箱 ', 'Land on crates ') + n + '/4' : l('沿滑道冲入水中', 'Slide into the bay')),
    );
    if (n < 4 && f.near(target, hard ? 1.15 : 1.66, 0.59) && f.actor.grounded) {
      if (n === 2) f.lift(10);
      f.host.sound(n++);
    }
    if (n === 4) {
      if (f.p[2] < -20 && f.p[2] > -33 && Math.abs(f.p[0]) < 2 && f.p[1] > -7) f.actor.velocity[0] = 8;
      if (f.near(finish, 7, 1.9)) {
        if (hard) f.keep('expert');
        f.win((hard ? 125 : 105) - f.elapsed);
      }
    } else if (f.p[1] < -8) {
      f.fail(l('落水了', 'Overboard'));
      f.actor.atlasMove([f.s.at[0], f.s.at[1] + 0.3, f.s.at[2]]);
    }
  });
}
function market(f: Field) {
  timing(f, false);
  for (let j = 0; j < 10; j++) {
    const x = j % 2 ? 15 : -15,
      z = 11 - Math.floor(j / 2) * 6;
    canopy(f, x, 3, z, 3.3, shades[j % 6]);
    for (let a = 0; a < 6; a++) {
      const u = x + a * 0.75 - 2;
      const v = z + 0.36 * sin(a * 3.64),
        spice = ['#9f4927', '#b1833a', '#9f3427', '#6a7b37', '#784038', '#d29952'][(a + j) % 6];
      f.draw('cap', a % 2 ? clay : linen, u, 0.53, v, 0.83, 1.23, 0.84, 0, 0, 0, 31);
      f.pipe(bronze, u, 1.095, v, 0.54, 0.08);
      f.draw('cone', spice, u, 1.27, v, 0.5, 0.42, 0.5);
      for (let p = 0; p < 5; p++)
        f.orb(spice, u + 0.17 * sin(p * 2.4), 1.177 + 0.033 * cos(p), v + 0.17 * cos(p * 2.4), 0.14);
    }
  }
  f.pipe(stone, 0, 0.28, 10, 7, 0.61);
  f.pipe('#4c8484', 0, 0.61, 10, 6.55, 0.09);
  f.hoop(stone, 0, 0.68, 10, 6.87, true, 0);
  f.draw('band', bronze, 0, 0.45, 10, 7, 7, 7, 0, 0, Math.PI / 2);
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14;
    f.draw('gem', gold, 3.48 * sin(a), 0.25, 10 + 3.48 * cos(a), 0.45, 0.33, 0.19, 0, a);
  }
  f.pipe(cream, 0, 1.1, 10, 0.64, 2.33);
  f.draw('cap', stone, 0, 2.1, 10, 3, 0.65, 3, Math.PI);
  const drops = swarm(f, 84, 'leaf', [aqua, cream], true);
  f.tick((dt, t) =>
    drops((i, o) => {
      const a = (t + i * 0.13) % 1;
      o.position.set(cos(i) * a * 3, 2.2 + 4 * a - 5.4 * a * a, 10 + sin(i) * a * 3);
      o.scale.set(0.09, 0.18, 0.09);
    }),
  );
}
function pasture(f: Field) {
  const balloon = f.part(12, 0, 5);
  balloon.orb(red, 0, 9, 0, 8.5, 10, 8.5);
  balloon.hoop(gold, 0, 9, 0, 8.5, true);
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    balloon.draw('orb', i % 2 ? cream : gold, 1.7 * sin(a), 9, 1.7 * cos(a), 3.5, 9.3, 5.6, 0, a);
    balloon.beam(wood, [sin(a), 1, cos(a)], [3 * sin(a), 7, 3 * cos(a)], 0.068);
  }
  balloon.box(wood, 0, 0.26, 0, 2.65, 0.53, 2.65);
  for (const a of [-1, 1]) {
    balloon.box(wood, a * 1.25, 0.76, 0, 0.15, 0.5, 2.6);
    balloon.box(wood, 0, 0.76, a * 1.25, 2.33, 0.5, 0.16);
  }
  const path = (u: number): Vec => {
    // Lift straight out of the clearing before drifting over the outer trees.
    const v = Math.max(0, Math.min(1, (u - 0.21) / 0.58));
    const a = tau * v * v * (3 - 2 * v);
    return [12 + sin(a) * 18, 0.55 + sin(Math.PI * u) * 34, 5 + 12 * (cos(a) - 1)];
  };
  const ride = f.transport(['乘热气球', 'Ride the balloon'], [12, 0, 5], () => f.clear, path, 28);
  for (let i = -8; i <= 8; i++) {
    for (const s of [-1, 1]) f.box(wood, s * 16, 0.74, i * 2, 0.19, 1.75, 0.19);
    if (Math.abs(i) > 2) f.box(wood, i * 2, 0.72, -10, 0.18, 1.65, 0.18);
  }
  for (const d of [-1, 1])
    for (const y of [0.42, 1.11]) {
      f.box(wood, d * 16, y, 0, 0.13, 0.18, 32);
      f.box(wood, d * 10, y, -10, 12, 0.18, 0.18);
    }
  f.slab(red, -11, 2, 10, 6, 4.3, 6);
  canopy(f, -11, 4.5, 10, 4.3, roofColor);
  for (const side of [-1, 1]) {
    const z = 10 + side * 3.07;
    f.box(oak, -11, 1.53, z, 3.4, 3.22, 0.18);
    for (const d of [-1, 1]) {
      f.box(linen, -11 + d * 1.72, 1.71, z, 0.17, 3.58, 0.29);
      f.box(wood, -11 + d * 0.81, 1.61, z + side * 0.11, 0.094, 3.2, 0.1);
      f.box(linen, -11, 1.65, z + side * (0.211 + d * 0.039), 4.42, 0.13, 0.114, d * 0.73);
      f.box(linen, -11 + d * 2.86, 2, z, 0.17, 4.17, 0.22);
      f.box(blue, -11 + side * 3.04, 2.21, 10 + d * 1.51, 0.15, 1.29, 1.19);
      for (const b of [-1, 1]) {
        f.box(linen, -11 + side * 3.13, 2.21 + 0.69 * b, 10 + d * 1.51, 0.16, 0.12, 1.38);
        f.box(linen, -11 + side * 3.13, 2.21, 10 + d * 1.51 + 0.62 * b, 0.16, 1.32, 0.093);
      }
    }
    f.box(linen, -11, 3.32, z, 3.81, 0.22, 0.32);
  }
  for (let i = 0; i < 5; i++) {
    const x = -7 + i * 2;
    f.pipe('#c69c4d', x, 1, 13, 1.82, 2.1);
    for (const y of [0.48, 1.42]) f.pipe(wood, x, y, 13, 1.863, 0.09);
    f.draw('cone', '#b68336', x, 2.33, 13, 1.91, 0.61, 1.91);
  }
  const flock = Array.from({ length: 6 }, (_, i) => {
    const k = f.part(),
      c = i === 5 && seed() % 3 === 1 ? ink : cream;
    const pose=meadow(k.root,c===ink?'black-sheep':'sheep')
    k.root.scale.setScalar(1.46)
    let moving=false
    k.motion=t=>pose(t+i*.79,moving)
    return { k, stride:(value:boolean)=>moving=value, x: 0, z: 0, inside: false, black: c === ink };
  });
  const vane = f.part(10, 6, -9);
  f.pipe(wood, 10, 3, -9, 0.51, 6);
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4;
    vane.box(cream, 2 * cos(a), 2 * sin(a), 0, 4, 0.53, 0.16, a);
    vane.box(red, 3.6 * cos(a), 3.6 * sin(a), 0, 0.57, 0.58, 0.2, a);
  }
  f.tick((dt) => (vane.root.rotation.z += dt * 0.9));
  const reset = () =>
    flock.forEach((q, i) => {
      q.x = ((i % 3) - 1) * 4;
      q.z = -3 + Math.floor(i / 3) * 6;
      q.inside = false;
    });
  reset();
  f.start(
    reset,
    [
      '从羊身后逼近，分身能帮你封住两翼。黑羊喜欢绕路。',
      'Approach from behind. Clones can block the flanks. Watch the black sheep!',
    ],
    ['赶羊回家', 'Round up the flock'],
    jade,
  );
  f.tick((dt, t) => {
    const u = path(ride());
    balloon.root.position.set(u[0], u[1] - 0.55, u[2]);
    const a = f.actor,
      drivers = [f.p];
    if (a.latest?.generation === a.generation)
      for (const v of a.latest.shots) if (v.phase === 'active') drivers.push(local(f.s, v.center));
    let total = 0;
    flock.forEach((q, i) => {
      let vx = 0,
        vz = 0;
      if (f.active && !q.inside) {
        for (const [x, , z] of drivers) {
          const r = Math.hypot(q.x - x, q.z - z) || 0.01;
          if (r > 5.5) continue;
          const approach = x === f.p[0] && z === f.p[2] ? Math.min(0.55, f.speed * 0.09) : 0.24;
          const speed = (Math.min(4, 5.5 - r) * (1 + approach)) / r;
          vx += speed * (q.x - x) + (q.black ? 0.85 * sin(3 * t) : 0);
          vz += speed * (q.z - z);
        }
        if (q.z < -6) {
          vx -= q.x * 0.45;
          if (Math.abs(q.x) < 4.7) vz -= 1.3;
        }
        q.x = Math.max(-14, Math.min(14, q.x + vx * dt));
        q.z = Math.min(9, q.z + vz * dt);
        if (q.z < -9.6 && Math.abs(q.x) > 4.6) q.z = -9.6;
        if (q.z < -10) {
          q.inside = true;
          q.z = -12 - (i % 2) * 2;
          q.x = ((i % 3) - 1) * 2;
          f.host.sound(i % 4);
        }
      }
      if (q.inside) total++;
      q.stride(Math.hypot(vx,vz)>.1)
      q.k.root.position.set(q.x, 0.047 + 0.055 * sin(i + t * 5), q.z);
      q.k.root.rotation.y = vx || vz ? Math.atan2(vx, vz) : sin(t + i) * 0.44;
    });
    if (f.active) {
      f.goal([0, 0, -10], l('把羊赶进围栏缺口 ', 'Herd through the opening ') + total + '/6');
      if (total === 6) f.win(Math.max(35, 130 - f.elapsed));
    }
  });
}
const roofColor = '#334764';
export function harbors(f: Field) {
  if (f.id === 'bell') carnival(f);
  else if (f.id === 'dock') dock(f);
  else if (f.id === 'cook') market(f);
  else pasture(f);
  harborNotes(f);
}
