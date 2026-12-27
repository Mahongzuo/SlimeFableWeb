import { Rig, sin, cos, sides, PI, sat, ivory } from './guest-rig';
import type { Vec } from '../../slime/types';
import type { FourBehavior } from './four-behavior';

export function fixedHabitat(id: string) {
  return [
    'striped-mouse',
    'eurasian-jay',
    'land-snail',
    'fiddler-crab',
    'long-tailed-tit',
    'barn-swallow',
    'citrus-swallowtail',
    'hawk-moth',
    'stick-insect',
    'katydid',
  ].includes(id);
}
export function perchHeight(id: string) {
  return id === 'long-tailed-tit'
    ? 1.42
    : id === 'barn-swallow'
      ? 1.76
      : id === 'stick-insect'
        ? 0.43
        : id === 'katydid'
          ? 0.51
          : 0.61;
}
export function habitat(id: string, phase: number) {
  const r = new Rig(true),
    p = r.root,
    y = perchHeight(id);
  const stem = 0x567039,
    wood = 0x794a30;
  if (id === 'striped-mouse') {
    // Low raised field ridge with a gap in last season's cut stalks.
    r.link(p, 0x855535, [0, -0.38, 0], [0, 0.395, 0], 0.83, 0.49);
    for (let j = 0; j < 26; j++) {
      const a = j * 2.4,
        b = 0.43 + 0.028 * cos(3 * a);
      const x = b * sin(a),
        z = b * cos(a);
      r.oval(p, j % 2 ? 0xd1aa54 : 0xa47841, x, 0.39, z, 0.024, 0.015, 0.12, 0.13, a + 1.37);
      if (z < -0.06 || x > 0.29) {
        r.link(
          p,
          j % 3 ? 0x928132 : 0xcd9233,
          [x, 0.33, z],
          [x + 0.08 * sin(a), 0.53 + 0.076 * cos(a * 4), z - 0.04],
          0.014,
          0.003,
        );
      }
    }
    r.oval(p, 0x473523, 0.27, 0.39, -0.16, 0.103, 0.019, 0.079);
  } else if (id === 'eurasian-jay') {
    // A weathered stump with a pocket of leaf litter above the ground cover.
    r.link(p, wood, [0, -0.39, 0], [0, 0.44, 0], 0.68, 0.52);
    r.link(p, 0xc08c58, [0, 0.432, 0], [0, 0.46, 0], 0.51, 0.49);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      r.link(
        p,
        i % 2 ? 0x6e4836 : 0x91664b,
        [0.64 * sin(a), -0.27, 0.64 * cos(a)],
        [0.51 * sin(a), 0.405, 0.51 * cos(a)],
        0.085,
        0.043,
      );
      if (i < 9)
        r.oval(
          p,
          i % 2 ? 0xd19b42 : 0x9a4c2c,
          0.386 * sin(a),
          0.47,
          0.38 * cos(a),
          0.048,
          0.014,
          0.108,
          0.09,
          a + 0.85,
        );
    }
  } else if (id === 'land-snail') {
    r.link(p, 0x747969, [0, -0.48, 0], [0, 0.34, 0], 0.82, 0.45);
    for (let i = 0; i < 8; i++) r.oval(p, 0x778b47, 0.397 * cos(i), 0.334, 0.382 * sin(i), 0.082, 0.026, 0.061);
  } else if (id === 'fiddler-crab') {
    // A raised tidal shelf at the base of the steep east shore. The flat top
    // and the burrow rim share one frame with the crab's lateral steps.
    r.link(p, 0x987357, [0, -1.8, 0], [0, 0, 0], 1.39, 0.78);
    r.oval(p, 0x412e2a, 0.42, 0.008, 0, 0.154, 0.015, 0.115);
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      r.oval(p, i % 2 ? 0xb49170 : 0x84604b, 0.42 + 0.147 * sin(a), 0.024, 0.104 * cos(a), 0.037, 0.027, 0.034);
    }
    for (let i = 0; i < 12; i++)
      r.oval(p, i % 2 ? 0xdfc097 : 0xac896e, 0.56 * cos(i), 0.017, 0.53 * sin(i), 0.041, 0.025, 0.029);
  } else if (id === 'long-tailed-tit' || id === 'stick-insect' || id === 'katydid') {
    const tree = id === 'long-tailed-tit',
      size = tree ? 0.056 : 0.028;
    const mat = tree ? wood : stem;
    r.arc(
      p,
      mat,
      size * 1.26,
      [-0.43, -0.24, 0],
      [-0.4, y * 0.53, 0.05],
      [-0.34, y - size * 1.65, 0],
      [-0.23, y - size, 0],
    );
    r.link(p, mat, [-0.269, y - size, 0], [0.82, y - size, 0], size, size * 0.76);
    for (let j = 0; j < 4; j++) {
      const x = -0.26 + j * 0.33,
        z = tree ? (j % 2 ? -0.2 : 0.213) : -0.19 - 0.04 * sin(j);
      r.link(p, mat, [x, y - size, 0], [x + 0.14, y + 0.15, z], size * 0.48, 0.006);
      for (const d of sides)
        r.oval(p, j % 2 ? 0xa0a242 : stem, x + 0.14 + d * 0.047, y + 0.15, z, 0.046, 0.014, 0.093, -0.49, d * 0.76);
    }
  } else if (id === 'barn-swallow') {
    for (const d of sides) r.link(p, wood, [d * 0.84, -0.38, 0], [d * 0.84, y, 0], 0.053, 0.042);
    r.link(p, wood, [-0.98, y - 0.036, 0], [0.98, y - 0.036, 0], 0.036);
    for (const d of sides)
      for (let j = 0; j < 4; j++) r.oval(p, 0xdaaf73, d * 0.84, y - 0.012 * j, 0, 0.05, 0.008, 0.05);
  } else {
    for (const x of [-0.59, 0, 0.59]) {
      const z = 0;
      r.arc(p, stem, 0.013, [x - 0.1, -0.24, z], [x + 0.05, 0.32, z - 0.024], [x, y - 0.042, z]);
      for (const d of sides) r.oval(p, 0x749e43, x + 0.09 * d, 0.26 + d * 0.11, z, 0.12, 0.019, 0.047, 0, 0, d * 0.52);
      for (let j = 0; j < 8; j++) {
        const a = (j * PI) / 4;
        r.oval(
          p,
          id === 'hawk-moth' ? ivory : 0xff9890,
          x + 0.073 * sin(a),
          y - 0.024,
          z + 0.073 * cos(a),
          0.036,
          0.016,
          0.065,
          -0.17,
          a,
        );
      }
      r.oval(p, 0xffbc3d, x, y - 0.017, z, 0.047, 0.02, 0.047);
    }
  }
  return r.finish('perch-' + id, 1, phase);
}

// Flight endpoints and the support are authored in the same frame. Never fold wings in mid-air.
export function perchPose(
  m: FourBehavior,
  t: number,
  player: Vec,
  i: number,
  dt: number,
  x: number,
  y: number,
  z: number,
) {
  const id = m.s.id,
    tit = id === 'long-tailed-tit',
    sw = id === 'barn-swallow',
    hover = id === 'hawk-moth';
  const crawling = id === 'stick-insect' || id === 'katydid',
    range = sw ? 0.66 : tit ? 0.126 : 0.59;
  const time = t + i * 0.64,
    period = tit ? 3.6 : sw ? 6 : 5.2;
  const phase = (time % period) / period;
  const u = sat((phase - 0.23) / 0.51),
    travel = u * u * (3 - 2 * u),
    arc = sin(travel * PI);
  const sign = Math.floor(time / period) % 2 ? -1 : 1;
  const level =
    y +
    (id === 'striped-mouse'
      ? 0.395
      : id === 'fiddler-crab'
        ? 0
        : id === 'land-snail'
          ? 0.34
          : id === 'eurasian-jay'
            ? 0.46
            : perchHeight(id));
  const proximity = Math.hypot(x - player[0], z - player[2], level - player[1]);
  const target = sat((1.56 - proximity) * 2);
  m.alert += (target - m.alert) * (1 - Math.exp(-dt * 6));
  if (id === 'striped-mouse') {
    const scurry = sat(2.6 * sin(1.2 * t)),
      hide = m.alert * m.alert;
    m.feed = (1 - scurry) * (1 - hide);
    m.look = 0.23 * sin(5 * t);
    return {
      pos: [x + (0.175 - 0.315 * scurry) * (1 - hide) + 0.27 * hide, level - 0.087 * hide, z - 0.16 * hide] as Vec,
      heading: -0.77 + 0.62 * scurry,
    };
  }
  if (id === 'eurasian-jay') {
    const hop = sat(1.7 * sin(1.48 * time));
    m.look = 0.42 * sin(4.3 * t) * (0.48 + m.alert);
    m.feed = sat(3 * sin(time * 1.48 - 2.6)) * (1 - m.alert);
    return { pos: [x + 0.17 - 0.34 * hop, level + 0.084 * sin(PI * hop), z] as Vec, heading: 0.37 - 0.88 * hop };
  }
  if (id === 'land-snail') {
    const angle = t * 0.26;
    return { pos: [x + 0.21 * sin(angle), y + 0.34, z + 0.21 * cos(angle)] as Vec, heading: angle + PI / 2 };
  }
  if (id === 'fiddler-crab') {
    const step = sat(1.66 * sin(time * 1.3)),
      hide = m.alert;
    const xOffset = (step * 0.55 - 0.31) * (1 - hide) + 0.42 * hide;
    return { pos: [x + xOffset, y - 0.12 * hide, z] as Vec, heading: 0 };
  }
  m.beat += dt * (tit ? 26 : 17);
  m.look = 0.36 * sin(t * 2);
  m.airborne = crawling ? 0 : hover ? 1 : Math.max(m.alert, sat(arc * 4));
  if (crawling) m.crawl += dt * (1 - m.alert);
  const pos: Vec = crawling
    ? [x + 0.24 + 0.36 * sin(m.crawl * 0.69), level, z]
    : [
        x + range * sign * (2 * travel - 1) + i * 0.53,
        level + arc * (sw ? 0.6 : tit ? 0.34 : 0.43) + m.alert * 0.53 + (hover ? 0.083 + 0.021 * sin(t * 7) : 0),
        z + arc * sign * (sw ? 2.73 : tit ? 0.49 : 0.64) + (hover ? -0.16 : 0) + 0.34 * m.alert,
      ];
  const heading = crawling
    ? (Math.sign(cos(m.crawl * 0.69)) * PI) / 2
    : Math.atan2(sign * 2 * range, sign * PI * cos(travel * PI) * (sw ? 2.73 : 0.54));
  return { pos, heading: hover ? sin(t * 0.8) * arc : heading };
}
