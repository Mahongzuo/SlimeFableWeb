import {glide} from '../art/living/shoal';
import { seaGlass } from './surfaces';
import type { Vec } from '../slime/types';
import { dist, l, puzzle, read, tile, world } from './book';
import { Field } from './field';
import {
  Kit,
  foliage,
  aqua,
  blue,
  cos,
  cream,
  gold,
  ink,
  jade,
  pink,
  red,
  shades,
  sin,
  stone,
  swarm,
  tau,
  whale,
} from './kit';

// The lagoon uses an inland fluid volume. Share the character's swimming solver,
// retaining the sea voyage's separate dive state outside these two coves.
function cove(f: Field) {
  let latched = false;
  const dive = f.spot(
    [0, -3.6, -14],
    () => (f.actor.submerged ? l('上浮', 'Surface') : l('下潜', 'Dive')),
    () => {
      latched = !latched;
    },
    () => f.actor.swimming || f.diving,
    1,
  );
  for (let i = 0; i < 14; i++) f.slab(cream, 4, -0.21 - i * 0.253, -8.5 - i * 0.53, 2.3, 0.34, 0.53);
  for (let i = 0; i < 3; i++) f.hoop(gold, 4, -3.26, -16 - i * 0.5, 1.4 - i * 0.33, true);
  f.tick(() => {
    const a = f.actor,
      [x, y, z] = a.position,
      water = a.world.fluid(x, z);
    dive.position = a.position;
    if (!a.swimming && !f.diving) latched = false;
    const wet = water != null && water > 3 && y < water + 0.25 && a.swimming;
    if (!wet || a.keys.has('Space')) latched = false;
    if (wet && (latched || a.keys.has('KeyC'))) {
      a.submerged = f.diving = true;
      a.velocity[1] = y > water - 2.35 ? -2.8 : 0;
    } else if (f.diving) {
      if (!wet || y > water! - 0.26) {
        a.submerged = f.diving = false;
        a.velocity[1] = 0;
      } else a.velocity[1] = 3.2;
    }
  });
}
function flower(k: Kit, x: number, y: number, z: number, r: number, color: string) {
  const p = k.part(x, y, z);
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16;
    p.draw(
      'gem',
      i % 2 ? color : cream,
      cos(a) * r * 0.4,
      r * 0.29,
      -sin(a) * r * 0.4,
      r * 1.24,
      r * 0.28,
      r * 0.39,
      i % 2 ? 0.36 : 0.88,
      a,
    );
  }
  p.orb(gold, 0, r * 0.34, 0, r * 0.62, r * 0.65, r * 0.62, 1);
  return p;
}
function ray(f: Field) {
  cove(f);
  const arches: Vec[] = [
      [0, -5.4, -14],
      [-1, -5.4, -20],
      [1, -5.4, -26],
    ],
    lenses: Vec[] = [
      [-4, 0, -4],
      [0, 0, -6],
      [4, 0, -3],
    ];
  const pad: Vec = [-2, 0, -2.7];
  let step = read(f.life, 'rayStage'),
    turn = 0,
    shy = 0;
  f.start(
    () => {
      step = f.clear ? 0 : read(f.life, 'rayStage');
      turn = 0;
    },
    [
      '听，那座邮局还在海底唱歌。小鳐知道路，别游得太急。',
      'The post is singing underwater. Let the little ray show you the way.',
    ],
    ['守园人', 'Reef keeper'],
    blue,
  );
  f.pad(pad, 2);
  const manta = f.part(0, -4.6, -13);
  const swim=glide(manta.root,'star-ray')
  manta.root.scale.setScalar(2.6)
  manta.motion=t=>swim(t,true)
  const star = flower(f, 0, -4.4, -31, 6.3, aqua),
    ghost = f.part();
  whale(ghost, 9);
  // Two intertwined streams rise through the old dome when the bloom opens.
  const river = swarm(f, 440, 'gem', [cream, aqua, '#95cdff', gold], true);
  const constellation = swarm(ghost, 172, 'leaf', [aqua, cream, '#9bbcfc'], true);
  constellation((i, o) => {
    const a = i * 2.39996,
      b = Math.acos(1 - (2 * (i + 0.5)) / 172);
    o.position.set(2.72 * sin(b) * cos(a), 1.96 * sin(b) * sin(a), 4.59 * cos(b));
    o.scale.setScalar(0.067 + 0.022 * (i % 3));
  });
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14,
      x = 9 * cos(a),
      z = -28 + 9 * sin(a),
      h = 3 + 2 * cos(a * 5);
    f.pipe(cream, x, -7 + h / 2, z, 0.74, h);
    f.pipe(gold, x, -7 + h, z, 1.08, 0.26);
    if (i % 3 === 0 || z > -21) continue;
    let start: Vec = [x, -7 + h, z];
    for (let j = 1; j <= 6; j++) {
      const r = 9 * cos(j * 0.214);
      const end: Vec = [r * cos(a), h - 7 + (8 - h) * sin(j * 0.214), -28 + r * sin(a)];
      f.beam(j % 2 ? cream : gold, start, end, 0.26);
      start = end;
    }
  }
  const school = swarm(f, 96, 'gem', [gold, aqua, cream, blue], true);
  for (const [x, y, z] of arches) {
    f.ring(x, y, z, 3.5);
    for (const a of [-1, 1]) {
      shaft(f, x + a * 2.35, z, -7.22, 4.63, 0.69);
      f.pipe(gold, x + a * 2.35, -2.8, z, 0.94, 0.26);
    }
    for (let j = 0; j < 11; j++) {
      const a = (j * Math.PI) / 10;
      f.box(j === 5 ? gold : cream, x + cos(a) * 2.35, -2.58 + sin(a) * 2.35, z, 0.78, 0.68, 0.74, a);
    }
  }
  for (let j = 0; j < 105; j++) {
    const x = (j % 2 ? 1 : -1) * (3 + (j % 5)),
      z = -12 - ((j * 1.83) % 22);
    f.draw('leaf', j % 4 ? blue : pink, x, -6.7, z, 0.96, 0.78, 0.82);
    for (let i = 0; i < 3; i++)
      f.draw(
        'gem',
        j % 2 ? jade : aqua,
        x + i * 0.21,
        -6.12,
        z,
        0.24,
        1 + sin(j) * 0.58,
        0.31,
        i * 0.56 - 0.41,
      );
  }
  const rays = lenses.map(([x, y, z], i) => {
    shaft(f, x, z, -0.09, 1.81, 0.55);
    f.pipe(stone, x, 0.135, z, 1.63, 0.3);
    f.pipe(gold, x, 0.34, z, 1.42, 0.12);
    const r = f.part(x, 2, z);
    r.hoop(gold, 0, 0, 0, 2.45, false, 0);
    r.draw('orb', aqua, 0, 0, 0, 2.27, 2.27, 0.22, 0, 0, 0, 2);
    const b = f.part();
    b.beam(aqua, [x, 2, z], [0, -3.8, -31], 0.105);
    f.spot(
      [x, 0, z],
      () => l('旋转透镜', 'Rotate lens') + ' ' + (i + 1),
      () => {
        if (i === 2 && !f.clone(pad, 1.7)) {
          f.actor.launch(world(f.s, -2, 0.4, -2.7));
          f.clue(l('已向金盘放出分身，留在镜旁再转。', 'Sent a clone toward the plate. Stay and turn again.'));
          return;
        }
        if (++turn >= i + 1) {
          turn = 0;
          step++;
          f.keep('rayStage', step);
          f.host.sound(i);
        }
      },
      () => f.active && step === 3 + i,
      2.35,
    );
    return { r, b };
  });
  f.spot(
    [0, 0, -8],
    () => l('唤醒星河', 'Wake the stars'),
    () => f.win(),
    () => f.active && step === 6,
  );
  f.tick((dt, t) => {
    const age = t - f.finishAt,
      w = f.clear;
    river((i, o) => {
      const a = i * 0.02856 + t * 0.29,
        r = 2 + (i % 17) * 0.42;
      const rise = (i * 0.628 + t * 0.43) % 8;
      o.position.set(cos(a) * r, -6.6 + rise + sin(i) * 0.37, -25 + sin(a) * r);
      o.scale.setScalar(
        (0.055 + 0.06 * (1 + sin(a * 2 + i + t * 2))) * Math.min(1, age * 0.44) * (w ? 1 + f.night : 0.08),
      );
    });
    star.root.scale.setScalar(w ? 0.7 + Math.min(0.55, age * 0.2) : 0.28);
    star.root.rotation.y = t * 0.13;
    ghost.root.visible = w;
    ghost.root.position.set(sin(t * 0.22) * 6, w ? -4.6 + 0.43 * cos(t) : 0, -21 + 7 * cos(t * 0.22));
    ghost.root.rotation.y = t * 0.22 + Math.PI * 0.5;
    rays.forEach(({ r, b }, i) => {
      b.root.visible = step > 3 + i || (!f.active && w);
      r.root.rotation.y = b.root.visible ? 0 : 1.2 - (step === i + 3 ? turn * 0.4 : 0);
    });
    if (f.speed > 4.15) shy = 1.7;
    else shy = Math.max(0, shy - dt);
    const [px, py, pz] = f.p,
      a = manta.root.position;
    const follow = py < -3 && pz < -10 && pz > -35 && Math.abs(px) < 8 && !shy;
    a.x += ((follow ? px : 2 * cos(t)) - a.x) * dt * 2;
    a.z += ((follow ? pz + 1 : step < 3 ? arches[step][2] : -18) - a.z) * dt * 1.8;
    a.y = -5 + 0.34 * sin(t) - shy * 0.63;

    school((i, o) => {
      const u = t * 1.7 + i * 0.31,
        r = w ? 2 + i * 0.055 : 0.6 + (i % 7) * 0.21;
      o.position.set(
        (w ? 0 : a.x) + r * cos(u),
        w ? -6 + ((i * 0.16 + t * 0.76) % 5) : a.y + 0.47 * sin(u * 2),
        (w ? -24 : a.z) + r * sin(u),
      );
      o.scale.set(0.32, 0.13, 0.105);
      o.rotation.y = -u - Math.PI * 0.5;
    });
    if (!f.active) return;
    if (step < 3) {
      f.goal(
        arches[step],
        l('跟小鳐潜过金环 · 按住 C 或点下潜 ', 'Dive with the ray · Hold C or tap Dive ') + (step + 1) + '/3',
      );
      if (
        f.actor.submerged &&
        !shy &&
        f.near(arches[step], 1.9, 1.15) &&
        Math.hypot(a.x - px, a.z - pz) < 3.3
      ) {
        f.keep('rayStage', ++step);
        f.host.sound(step);
      }
    } else if (py < -1)
      f.goal([4, -3.4, -16], l('上浮，沿金环石阶上岸', 'Surface and climb the gold-ringed stairs'));
    else if (step < 6)
      f.goal(
        lenses[step - 3],
        l('转动透镜，直至射出光束 ', 'Turn until the beam appears ') + (step - 2) + '/3',
      );
    else f.goal([0, 0, -8], l('到岸边唤醒星河', 'Wake the stars at the rim'));
  });
}
function chess(f: Field) {
  let n = 0,
    index = 0,
    was = -1,
    rot = 0;
  const pad: Vec = [-6, 0, -4],
    bridge = f.part(0, 0.62, -11.95),
    piece = f.part();
  const deck = f.part();
  deck.collider(0, 0.49, -12, 2.5, 0.32, 3);
  const deckBox = deck.boxes[0];
  bridge.root.position.set(0, 0.49, -12);
  f.pad(pad);
  bridge.box(gold, 0, 0, 0, 2.5, 0.32, 3);
  piece.draw('cap', blue, 0, 1, 0, 1.48, 2, 0.97);
  piece.orb(gold, 0, 2, 0, 0.86);
  const tiles = Array.from({ length: 9 }, (_, i) => {
    const [x, , z] = tile(i);
    f.slab(i % 2 ? ink : cream, x, 0.07, z, 3, 0.42, 3);
    const light = f.part(x, 0.34, z);
    light.hoop(aqua, 0, 0, 0, 2.1, true);
    return light;
  });
  const ivy: Parameters<typeof foliage>[1] = [];
  for (let j = 0; j < 10; j++) {
    const x = (j % 2 ? 1 : -1) * 10,
      z = -13 + Math.floor(j / 2) * 5;
    const marble = j % 2 ? cream : ink,
      rank = Math.floor(j / 2);
    f.pipe(stone, x, 0.15, z, 3.81, 0.62);
    f.pipe(marble, x, 0.62, z, 3.39, 0.34);
    f.draw('cap', marble, x, 2.21, z, 2.85, 2.86, 2.85);
    for (const [y, d] of [
      [0.84, 3.27],
      [1.05, 2.91],
      [3.46, 1.72],
      [3.8, 2.24],
    ]) {
      f.pipe(gold, x, y, z, d, 0.12);
    }
    f.pipe(marble, x, 3.64, z, 2.03, 0.22);
    if (rank === 0 || rank === 4) {
      f.pipe(marble, x, 4.4, z, 2.56, 1.1);
      f.pipe(gold, x, 4.96, z, 2.79, 0.15);
      for (let i = 0; i < 8; i++) {
        const b = (i * tau) / 8;
        f.box(marble, x + sin(b) * 1.07, 5.34, z + cos(b) * 1.07, 0.56, 0.64, 0.55, 0, b);
      }
    } else if (rank === 2) {
      f.draw('cap', marble, x, 4.42, z, 3.04, 1.31, 3.04, Math.PI);
      f.pipe(gold, x, 5.1, z, 3.12, 0.16);
      for (let i = 0; i < 9; i++) {
        const b = (i * tau) / 9;
        f.draw('gem', gold, x + sin(b) * 1.3, 5.57, z + cos(b) * 1.3, 0.87, 1.51, 0.61, 0, b);
      }
      f.orb(aqua, x, 5.51, z, 1.59);
    } else {
      f.draw('orb', marble, x, 4.85, z, 2.46, 2.79, 2.46, 0, 0, 0, 5);
      f.orb(gold, x, 6.29, z, 0.41);
    }
    f.collider(x, 2, z, 2.4, 4, 2.4);
    for (let a = 0; a < 9; a++) {
      const t = a * 0.49 + j * 3.53,
        r = 1.59 - a * 0.108;
      ivy.push([x + sin(t) * r, 0.55 + a * 0.33, z + cos(t) * r, 0.94, j % 3 ? jade : '#728044']);
    }
  }
  foliage(f, ivy);
  f.slab(stone, 0, 0.4, -15, 6, 1.2, 3);
  f.start(
    () => {
      index = 0;
      n = Math.min(6, read(f.life, 'board'));
      was = -1;
    },
    [
      '按光环走完棋局，再让分身守住左边的金盘。',
      'Walk each glowing square. Leave a clone on the left gold plate.',
    ],
    ['遗迹推演', 'The giant’s gambit'],
    blue,
  );
  f.spot(
    [0, 0.28, -9],
    () => l('投向左盘', 'Cast to left plate'),
    () => f.actor.launch(world(f.s, -6, 0.05, -4)),
    () => f.active && index === puzzle(n).length && !f.clone(pad),
  );
  f.spot(
    [0, 1, -15],
    () => l('落子', 'Place the piece'),
    () => {
      if (!f.clone(pad, 1.9)) {
        f.clue(l('金盘需有分身。', 'Keep a clone on the plate.'));
        return;
      }
      f.keep('board', n + 1);
      f.win(110 - f.elapsed * 0.75);
    },
    () => f.active && index === puzzle(n).length,
  );
  f.tick((dt, t) => {
    const order = puzzle(n),
      ready = index >= order.length;
    rot += (Number(ready && f.clone(pad, 1.9)) - rot) * dt * 5;
    bridge.root.rotation.y = ((1 - rot) * Math.PI) / 2;
    const added = f.boxes.indexOf(deckBox);
    if (rot > 0.94 && added < 0) {
      f.boxes.push(deckBox);
      f.host.sync();
    }
    if (rot < 0.9 && added >= 0) {
      f.boxes.splice(added, 1);
      f.host.sync();
    }
    piece.root.position.set(5.7 - rot * 4, 0.48 + 0.28 * sin(t * 2), -11 - rot * 4);
    tiles.forEach((m, i) => (m.root.visible = order.slice(0, index).includes(i)));
    if (!f.active) return;
    if (!ready) {
      const standing = tiles.findIndex((_, i) => f.actor.grounded && f.near(tile(i), 1.28, 0.55));
      f.goal(
        tile(order[index]),
        l('踩亮棋格 ', 'Step on the glowing tile ') +
          (index + 1) +
          '/' +
          order.length +
          ' · ' +
          (n < 6 ? n + 1 + '/6' : l('每日', 'Daily')),
      );
      if (standing !== was && standing === order[index]) f.host.sound(index++ % 4);
      was = standing;
    } else
      f.goal(
        rot > 0.75 ? [0, 1, -15] : [0, 0.28, -9],
        l(
          '后排发射分身压住左盘，跃过石桥落子',
          'From the back row cast to the plate, leap across and place the piece',
        ),
      );
  });
}
function shaft(k: Kit, x: number, z: number, foot: number, h: number, d: number) {
  k.pipe(cream, x, foot + h / 2, z, d, h);
  for (const top of [0, 1]) {
    const y = foot + top * h,
      s = 1 - 2 * top;
    k.pipe(stone, x, y + 0.13 * s, z, d * 1.82, 0.34);
    k.draw('cap', cream, x, y + 0.44 * s, z, d * 1.62, 0.33, d * 1.62, top * Math.PI);
    k.pipe(gold, x, y + 0.6 * s, z, d * 1.16, 0.079);
  }
  for (let i = 0; i < 8; i++)
    k.pipe(
      '#bfb499',
      x + d * 0.47 * sin((i * tau) / 8),
      foot + h / 2,
      z + d * 0.47 * cos((i * tau) / 8),
      d * 0.14,
      h - 1.26,
    );
}

function bloom(f: Field) {
  let order: number[] = [],
    grown = read(f.life, 'garden');
  const names = [l('引水', 'Channel'), l('采光', 'Light'), l('浇灌', 'Water')];
  const pots: Vec[] = [
    [-6, 0, -5],
    [0, 0, -10],
    [6, 0, -5],
  ];
  const plant = flower(f, 0, 0.48, -5, 3.7, pink),
    stem = f.part(0, 0, -5);
  stem.pipe(jade, 0, 0.5, 0, 0.49, 1);
  const seeds = swarm(f, 42, 'gem', [cream, aqua, gold], true);
  // Missing bays leave the front open. Glass and brass share the same
  // ellipsoid. The open oculus lets the star crown grow above the ribs.
  const ribPoint = (a: number, j: number): Vec => {
    const b = Math.PI / 2 - (j * Math.PI) / 24;
    return [sin(a) * 14 * sin(b), 8 + 8 * cos(b), cos(a) * 14 * sin(b)];
  };
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16,
      x = sin(a) * 14,
      z = cos(a) * 14;
    if (i > 0) {
      shaft(f, x, z, 0, 8, 0.65);
      if (i !== 4 && i !== 12 && i !== 15) f.draw('pane', '#78bdc7', 0, 8, 0, 28, 16, 28, 0, a, 0, 2);
      for (let j = 0; j < 8; j++)
        f.beam(j % 3 === 0 ? gold : '#516354', ribPoint(a, j), ribPoint(a, j + 1), 0.155);
      if (i < 15) {
        const middle = a + tau / 32;
        for (const j of [0, 3, 6, 8]) {
          for (let l = 0; l < 4; l++)
            f.beam(
              j === 0 ? cream : gold,
              ribPoint(a + (l * tau) / 64, j),
              ribPoint(a + ((l + 1) * tau) / 64, j),
              j === 0 ? 0.29 : 0.105,
            );
        }
        for (let l = 0; l < 8; l++) {
          const point = (n: number): Vec => [
            14 * sin(a + (n * tau) / 128),
            6.26 + 1.71 * sin((n * Math.PI) / 8),
            14 * cos(a + (n * tau) / 128),
          ];
          f.beam(cream, point(l), point(l + 1), 0.22);
        }
        f.draw('gem', gold, sin(middle) * 14, 7.74, cos(middle) * 14, 0.6, 1, 0.61, 0, 0, 0, seaGlass);
      }
    }
    if (i === 0 || i === 8) continue;
    const h = 1.12 + (i % 4) * 0.88,
      px = x * 0.82,
      pz = z * 0.82;
    f.pipe(stone, px, 0.12, pz, 2.6, 0.54);
    f.pipe(cream, px, 0.41, pz, 2.77, 0.17);
    f.pipe('#496863', px, 0.51, pz, 2.27, 0.085);
    f.draw('cap', cream, px, h * 0.5 + 0.19, pz, 0.394, h - 0.27, 0.41);
    f.orb(i % 2 ? '#546f93' : '#ac7286', px, h, pz, 2.37, 1.16, 2.37);
    f.draw('band', aqua, px, h - 0.16, pz, 2.28, 2.28, 2.28, 0, 0, Math.PI / 2, 1);
    for (let j = 0; j < 10; j++) {
      const b = (j * tau) / 10;
      f.draw(
        'leaf',
        j % 2 ? jade : '#648846',
        px + sin(b) * 0.77,
        0.92,
        pz + cos(b) * 0.77,
        0.41,
        1.2,
        0.31,
        0.19,
        b,
        0.62,
      );
      f.orb(j % 2 ? cream : pink, px + 0.92 * sin(b), 1.28 + 0.16 * cos(i + j), pz + 0.92 * cos(b), 0.21);
      f.orb(cream, px + 0.74 * sin(b), h + 0.433, pz + 0.74 * cos(b), 0.16, 0.074, 0.16);
    }
  }
  f.start(
    () => {
      order = [];
      grown = 0;
    },
    [
      '每种顺序开不同的花。星冠喜欢先见光，再引水。',
      'Order changes the flower. The star crown seeks light before the channel.',
    ],
    ['唤醒花园', 'Wake the garden'],
    jade,
  );
  pots.forEach(([x, y, z], i) => {
    f.pipe(cream, x, 0.5, z, 2, 1.2);
    f.pipe([blue, gold, jade][i], x, 1.12, z, 1.85, 0.08);
    const gem = f.part(x, 2, z);
    gem.draw('gem', shades[i + 1], 0, 0, 0, 1, 1.5, 1);
    f.tick((dt, t) => {
      gem.root.rotation.y = t;
      gem.root.position.y = order.includes(i) ? 1.32 : 2.25;
    });
    f.spot(
      [x, y, z],
      () => names[i],
      () => {
        order.push(i);
        f.host.sound(i);
        if (order.length === 3) {
          grown = order.join('') === '102' ? 3 : order[0] === 2 ? 2 : 1;
          f.keep('garden', grown);
          f.win(grown === 3 ? 100 : 72);
        }
      },
      () => f.active && !order.includes(i),
    );
  });
  f.tick((dt, t) => {
    const h = grown === 3 ? 18 : grown === 2 ? 4 : 0.6;
    stem.root.scale.y += (h - stem.root.scale.y) * dt * 2;
    plant.root.position.y = stem.root.scale.y;
    plant.root.scale.setScalar(!grown ? 0.14 : grown === 3 ? 2.2 : 1);
    seeds((i, o) => {
      o.position.set(5 * cos(i + t), (t + i * 0.32) % 11, -5 + 5 * sin(i + t));
      o.scale.setScalar(grown > 1 ? 0.19 : 0);
    });
    if (grown === 1 && f.near([0, 0, -5], 2, 0.75) && f.actor.grounded) f.lift(14);
    if (f.active)
      f.goal(
        pots.find((p, i) => !order.includes(i))!,
        l('任选未启动的花台 · ', 'Choose any unused basin · ') + order.map((i) => names[i]).join(' → '),
      );
  });
}
function tide(f: Field) {
  cove(f);
  const gates: Vec[] = [
    [0, 0.8, -5],
    [0, 0.7, -10],
    [0, -5.4, -17],
    [-2, -3.65, -24],
    [3, -5.6, -30],
    [4, -3.6, -19],
    [4, 0, -7],
  ];
  let n = 0,
    path: Vec[] = [],
    penalty = 0;
  const ghost = f.part();
  ghost.draw('orb', aqua, 0, 0.36, 0, 1, 0.82, 1, 0, 0, 0, 2);
  f.start(
    () => {
      path = [];
      n = penalty = 0;
    },
    [
      '跳入第一道水门，潜过蓝环。喷泉升起时从水下抄近路。',
      'Leap through the first gate. Dive under the fountain for a shortcut.',
    ],
    ['逐浪赛', 'Tidal sprint'],
    blue,
  );
  for (const [x, y, z] of gates) f.ring(x, y, z, 3.15);
  for (const d of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = d * (9.5 + Math.sin(i * 0.79) * 2.06),
        z = -6 - i * 5.71;
      const high = 4.22 + 1.45 * cos(i * Math.PI);
      shaft(f, x, z, i ? -7.5 : -0.25, high + (i ? 7.5 : 0.25), 0.87);
      f.draw('gem', blue, x, high + 0.91, z, 1.27, 1.92, 1.27);
      f.draw('band', gold, x, high + 0.94, z, 1.86, 1.86, 1.86, 0, 0, Math.PI / 2);
      if (i) {
        const prev = d * (9.5 + Math.sin((i - 1) * 0.79) * 2.06);
        const rim = (j: number): Vec => [
          x + ((prev - x) * j) / 8,
          1.1 + 1.54 * sin((j * Math.PI) / 8),
          z + (5.71 * j) / 8,
        ];
        for (let j = 0; j < 8; j++) f.beam(cream, rim(j), rim(j + 1), 0.32);
      }
    }
  }
  f.slab(stone, 0, 0.18, -10, 2.8, 0.45, 2.8);
  for (let j = 0; j < 9; j++) {
    const x = (j % 2 ? 1 : -1) * 7,
      z = -11 - j * 2.6;
    f.pipe(cream, x, -4.75, z, 1.68, 5.1);
    const p = f.part(x, -2.17, z);
    p.box(gold, 0, 0, 0, 2.42, 0.22, 2.42);
    p.hoop(blue, 0, 0.14, 0, 2.22, true);
    f.collider(x, -2.17, z, 2.24, 0.22, 2.24);
    f.tick((dt, t) => (p.root.rotation.y = t));
  }
  const foam = swarm(f, 96, 'leaf', [aqua, cream], true);
  f.tick((dt, t) => {
    const high = sin(t * 2) > 0.1;
    foam((i, o) => {
      const a = (i * 0.23 + t * 1.8) % 1;
      o.position.set((i % 2 ? 1 : -1) * (1 - a) * 3, -3.5 + 4 * a * (1 - a) * (high ? 4 : 0.56), -24 + sin(i));
      o.scale.set(0.13, 0.36, 0.13);
    });
    const best = f.life.whaleRace;
    ghost.root.visible = !!best && f.active;
    if (!f.active) return;
    const k = Math.floor(f.elapsed * 8);
    if (best?.path[k]) ghost.root.position.fromArray(best.path[k]);
    if (path.length <= k && k < 1200) path.push([...f.p]);
    f.goal(
      gates[n],
      l('逐浪 · 蓝环下潜，金阶上岸 ', 'Dive through the blue rings, return via gold stairs ') +
        (n + 1) +
        '/7 · ' +
        (f.elapsed + penalty).toFixed(1) +
        's',
    );
    if (f.elapsed > 145) {
      f.fail(l('本轮结束', 'Time up'));
      return;
    }
    if (f.near(gates[n], 2, 1.72) && (![2, 4].includes(n) || f.actor.submerged)) {
      if (n === 3 && high && !f.actor.submerged) penalty += 3;
      f.host.sound(n++ % 4);
      if (n === gates.length) {
        f.elapsed += penalty;
        if (!best || best.time > f.elapsed) f.life.whaleRace = { time: f.elapsed, path };
        f.win(Math.max(38, 118 - f.elapsed));
      }
    }
  });
}
export function atlantis(f: Field) {
  if (f.id === 'ray') ray(f);
  else if (f.id === 'chess') chess(f);
  else if (f.id === 'bloom') bloom(f);
  else tide(f);
}
