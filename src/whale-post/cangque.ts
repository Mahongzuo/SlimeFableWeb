import {activeAnimal} from '../home/ecology/seasons';
import type { Vec } from '../slime/types';
import { l, world, read, seed, dist } from './book';
import { Field, zero } from './field';
import {
  Kit,
  oak,
  bronze,
  linen,
  foliage,
  aqua,
  blue,
  canopy,
  cos,
  cream,
  gold,
  ink,
  jade,
  lantern,
  pink,
  red,
  roof,
  shades,
  sin,
  stone,
  swarm,
  tau,
  tree,
  villager,
  wood,
} from './kit';

function mill(f: Field, x: number, z: number, h: number, spins: () => boolean) {
  f.draw('cap', wood, x, h * 0.5 - 0.2, z, 0.86, h + 0.5, 0.86);
  f.pipe(stone, x, 0.27, z, 1.15, 0.81);
  for (const d of [-1, 1]) {
    f.beam(oak, [x + d * 0.92, 0, z], [x, h * 0.49, z], 0.13);
    f.pipe(wood, x + d * 0.92, 0.13, z, 0.32, 0.46);
  }
  for (const y of [0.69, h * 0.5, h - 0.32]) f.pipe(bronze, x, y, z, 0.91 - (0.39 * y) / h, 0.096);
  const wheel = f.part(x, h, z + 0.5);
  wheel.draw('band', oak, 0, 0, 0, h * 0.63);
  for (let i = 0; i < 6; i++) {
    const b = wheel.part();
    b.root.rotation.z = (i * tau) / 6;
    b.box(cream, 0, h * 0.28, 0, 0.085, h * 0.59, 0.09);
    b.draw(
      'gem',
      [red, linen, roof][i % 3],
      h * 0.051,
      h * 0.404,
      0.04,
      h * 0.168,
      h * 0.425,
      0.091,
      -0.16,
      0,
      0,
      31,
    );
    b.beam(wood, [-0.035, h * 0.22, 0.097], [h * 0.089, h * 0.602, 0.097], 0.038);
    b.beam(bronze, [0, h * 0.35, 0.104], [h * 0.106, h * 0.435, 0.104], 0.031);
  }
  wheel.orb(gold, 0, 0, 0, 0.7);
  f.tick((dt) => {
    if (spins()) wheel.root.rotation.z -= dt * 1.62;
  });
}
function kite(f: Field) {
  const pads: Vec[] = [
      [-5, 0, -4],
      [5, 0, -4],
    ],
    launch: Vec = [0, 3, -6],
    rope: Vec = [0, 0, -22];
  let step = read(f.life, 'kiteStage'),
    gates = 0,
    rot = 0;
  f.start(
    () => {
      step = f.clear ? 0 : Math.min(3, read(f.life, 'kiteStage'));
      rot = 0;
      gates = 0;
    },
    [
      '老伴儿说，邮局有翅膀。让我用最后一根竹篾，替它接上风。',
      'They say the post has wings. Let’s give it the wind again.',
    ],
    ['老制鸢师', 'Kite maker'],
  );
  for (let i = 0; i < 2; i++) {
    const p = pads[i];
    f.pad(p);
    mill(f, p[0], p[2] - 2, 5.2, () => step > i || !!f.clear);
    const aim: Vec = [i ? 3 : -3, 0, -1.6];
    f.hoop(aqua, aim[0], 0.19, aim[2], 1.5, true);
    f.spot(
      aim,
      () => l('瞄准风闸 · 发射分身', 'Aim at brake · Cast clone'),
      () => f.actor.launch(world(f.s, p[0], 0.05, p[2])),
      () => f.active && step === i && !f.clone(p),
    );
    f.spot(
      [p[0] + (i ? 2 : -2), 0, -5.4],
      () => l('转动风轮', 'Turn the mill'),
      () => {
        if (!f.clone(p, 2.1)) {
          f.actor.launch(world(f.s, p[0], 0.04, p[2]));
          f.clue(l('已发射分身，金盘点亮后再转风轮。', 'Clone cast. Turn again when the plate lights.'));
          return;
        }
        step++;
        f.keep('kiteStage', step);
        f.host.sound(i);
      },
      () => f.active && step === i,
      2.65,
    );
    for (let j = 0; j < 3; j++)
      mill(f, (i ? 1 : -1) * (12 + j * 3), -15 + j * 10, 5 + j * 1.65, () => step > i || f.clear);
  }
  for (let j = 0; j < 10; j++) {
    const h = (j + 1) * 0.3;
    f.slab(j % 2 ? wood : '#af7142', 0, h * 0.5, -2.8 - 0.32 * j, 3, h, 0.32);
  }
  f.slab(wood, 0, 2.78, -6.59, 4, 0.44, 1.5);
  for (const x of [-1.72, 1.72]) {
    f.pipe(wood, x, 1.27, -6.9, 0.24, 2.6);
    lantern(f, x, 3.6, -6.55);
  }
  const rings: Vec[] = [
    [0, 4.35, -9],
    [0, 5.45, -13],
    [0, 6.55, -17],
  ];
  for (const p of rings) f.ring(...p, 4.9);
  f.pipe(wood, 0, 1.5, -23, 0.38, 3.25);
  f.hoop(gold, 0, 2, -22.75, 0.85);
  f.spot(
    rope,
    () => l('松开龙绳', 'Release the bridle'),
    () => {
      f.win();
      step = 4;
    },
    () => f.active && step === 3,
    3.2,
  );
  const heads: Kit[] = [];
  for (let i = 0; i < 26; i++) {
    const a = f.part();
    heads.push(a);
    a.draw('pipe', i % 3 ? red : gold, 0, 0, 0, 2.15 - i * 0.038, 0.38, 2.15 - i * 0.038, 0, 0, Math.PI / 2);
    a.hoop(gold, 0, 0, 0.206, 1.84 - i * 0.036, false, 0);
    for (const j of [-1, 1]) a.draw('gem', jade, j * 1.23, 0, 0, 1.25, 0.55, 0.28, j * 0.39);
    if (i === 0) {
      a.orb(red, 0, 0, 0.5, 2.86, 2.5, 2.4);
      a.orb(gold, 0, -0.5, 1.55, 2.7, 1.1, 1.6);
      for (const j of [-1, 1]) {
        a.orb(cream, j * 0.85, 0.35, 1.32, 0.91);
        a.orb(ink, j * 0.85, 0.35, 1.68, 0.44);
        a.draw('cone', gold, j * 1.13, 1.45, 0.12, 0.57, 2, 0.57, -j * 0.4);
        a.beam(gold, [j * 0.7, -0.35, 2], [j * 2.9, -1.1, 2.7], 0.082);
      }
    }
  }
  canopy(f, -13, 3, 6, 4);
  canopy(f, 14, 3.6, 3, 5);
  for (let j = 0; j < 12; j++)
    f.draw('gem', shades[j % 6], -16 + j * 0.54, 2 + 0.26 * sin(j), 8, 0.61, 1.13, 0.13);
  const petals = swarm(f, 240, 'gem', shades),
    blossoms = swarm(f, 1300, 'leaf', [gold, '#fff0a5', '#ffac38', '#ffe85c']);
  // Shallow beds on the paved quay, clear of the launch, wind plates and stalls.
  const beds: [number, number, number, number][] = [];
  for (const d of [-1, 1]) {
    for (const [offset, z, w, depth] of [
      [9.8, -16, 12.3, 5.48],
      [12.52, -8.98, 7.14, 5.6],
      [8.06, 5.78, 2.76, 9.2],
      [13.5, 10.95, 7.33, 2.06],
    ]) {
      const x = d * offset;
      beds.push([x, z, w, depth]);
      f.box('#62432b', x, 0.025, z, w, 0.16, depth);
      for (const s of [-1, 1]) {
        f.box(oak, x + (s * (w + 0.11)) / 2, 0.07, z, 0.11, 0.22, depth + 0.22);
        f.box(wood, x, 0.07, z + (s * (depth + 0.11)) / 2, w, 0.22, 0.11);
      }
    }
  }
  const leaves: Parameters<typeof foliage>[1] = [];
  const flowers = Array.from({ length: 1300 }, (_, i) => {
    const a = sin(i * 234.91) * 321.77,
      b = cos(i * 72.14) * 137.83;
    const [u, v, w, d] = beds[(i % 10 < 4 ? 0 : i % 10 < 7 ? 1 : i % 10 < 9 ? 2 : 3) + (i % 20 >= 10 ? 4 : 0)];
    const x = u + (a % 1) * w * 0.49,
      z = v + (b % 1) * d * 0.49;
    if (i % 3 === 0) leaves.push([x, 0.34, z, 1.08, i % 2 ? '#779142' : '#879133']);
    return [x, z, 0.62 + 0.19 * (sin(i) + 1)];
  });
  foliage(f, leaves);
  for (let i = 0; i < flowers.length; i++) {
    const [x, z, h] = flowers[i];
    f.draw('box', '#6e7c30', x, h * 0.48, z, 0.036, h + 0.12, 0.036);
    f.draw('leaf', '#838b36', x + 0.12 * sin(i), h * 0.61, z + 0.12 * cos(i), 0.39, 0.082, 0.149, 0.42, i);
  }
  f.tick((dt, t) => {
    const flying = f.clear,
      age = Math.min(1, (t - f.finishAt) / 6);
    rot += dt * (step >= 2 || flying ? 1 : 0.15);
    blossoms((i, o) => {
      const [x, z, h] = flowers[i];
      o.position.set(x, h + 0.07 * sin(i + rot * 2), z);
      o.scale.set(0.42, 0.25, 0.39);
      o.rotation.z = 0.55 * sin(rot * 2 + i * 0.07);
    });
    petals((i, o) => {
      o.position.set(
        sin(13 * i + rot * 0.23) * (7 + (i % 33)),
        (4 + (i % 26) + sin(i + t)) * age,
        -18 + cos(i * 6.17 + rot * 0.23) * (8 + (i % 27)),
      );
      o.scale.setScalar(flying ? 0.6 + (i % 4) * 0.22 : 0);
      o.scale.y *= 1.55;
      o.scale.z *= 0.1;
      o.rotation.z = 0.4 * sin(i + rot);
    });
    heads.forEach((a, i) => {
      const u = rot - i * 0.42;
      a.root.position.set(
        4 * sin(u),
        10 + i * 0.21 + 1.2 * cos(u * 0.53) + (flying ? age * 12 : 0),
        -22 - i * 0.96,
      );
      a.root.rotation.y = Math.atan(1.4 * cos(u));
      a.root.rotation.z = 0.45 * sin(u);
    });
    if (step >= 2 || flying) {
      if (f.actor.umbrellaOpen && Math.abs(f.p[0]) < 2.8 && f.p[2] < -6 && f.p[2] > -17.8 && f.p[1] > 1.2)
        f.actor.velocity[1] = Math.max(
          f.actor.velocity[1],
          Math.min(4, (4.35 + (-f.p[2] - 9) * 0.275 - f.p[1]) * 3 + 0.9),
        );
    }
    if (!f.active) return;
    if (step < 2)
      f.goal(
        f.clone(pads[step], 2.1) ? [step ? 7 : -7, 0, -5.4] : [step ? 3 : -3, 0, -1.6],
        l(
          '分身压金盘，再到风轮旁转动。青圈内可辅助发射。',
          'Pin the plate with a clone, then turn the mill. Cast from the blue ring.',
        ),
      );
    else if (step === 2) {
      if (f.actor.grounded && f.p[1] < 1) gates = 0;
      if (f.actor.umbrellaOpen && f.near(rings[gates], 2.2, 2.45)) f.host.sound(++gates);
      if (gates === 3) {
        step = 3;
        f.keep('kiteStage', 3);
      } else
        f.goal(
          f.p[1] < 1 ? launch : rings[gates],
          l('登台，空格连按三次开伞，沿风滑翔 ', 'Climb up. Triple jump to glide through the rings ') +
            gates +
            '/3',
        );
    } else f.goal(rope, l('降落后亲手松绳', 'Land and release the tether'));
  });
}
function grove(f: Field) {
  const lamps: Vec[] = [
    [-6, 0, -4],
    [0, 0, -11],
    [7, 0, -5],
    [7, 0, 5],
  ];
  let lit = 0,
    glow = 0;
  f.start(
    () => {
      lit = 0;
      glow = 0;
    },
    [
      '放轻脚步，把光点带到石灯边。夏夜还会有萤火虫。',
      'Walk softly to guide the lights to each lantern. Fireflies join on summer nights.',
    ],
    ['追萤', 'Firefly trail'],
    jade,
  );
  const sprays: Parameters<typeof foliage>[1] = [];
  for (let i = 0; i < 120; i++) {
    const a = i * 2.4,
      r = 14 + (i % 12),
      x = r * sin(a),
      z = r * cos(a),
      h = 6 + (i % 7);
    if (x > 8.6 || (z < 0.25 && z > -11.7) || x < -18.4) continue;
    f.pipe(i % 2 ? '#728b47' : '#527246', x, h * 0.5 - 0.3, z, 0.19, h + 0.8);
    for (let j = 0; j < 4; j++) {
      f.pipe('#bfd77a', x, h * (0.3 + j * 0.19), z, 0.22, 0.084);
      const b = a + j * 2.4,
        y = h * (0.55 + j * 0.135);
      f.beam('#6b804c', [x, y - 0.4, z], [x + sin(b), y, z + cos(b)], 0.064);
      sprays.push([x + sin(b), y, z + cos(b), 1.81, j % 2 ? '#587745' : '#78964e']);
      for (let l = -1; l <= 1; l++)
        f.draw(
          'leaf',
          jade,
          x + sin(b + l * 0.64),
          y,
          z + cos(b + l * 0.64),
          0.32,
          0.13,
          1.55,
          0.23,
          b + l * 0.64,
          -0.29,
        );
    }
  }
  foliage(f, sprays);
  canopy(f, -12, 3, -4, 4);
  tree(f, 0, 11, 13);
  f.slab(wood, 0, 4.2, 11, 7, 0.38, 6);
  canopy(f, 0, 7.2, 11, 4);
  for (const i of [-1, 1]) f.slab(wood, i * 1.2, 1.5, 9, 1, 3.3, 2.4);
  f.slab(wood, 0, 1.83, 9, 1.4, 2.65, 2.4);
  for (let i = 0; i < 14; i++) {
    const y = 4.28 - i * 0.29;
    f.slab(wood, 4 + i * 0.48, y, 11, 0.47, 0.19, 2);
    if (i)
      for (const sign of [-1, 1])
        f.beam(wood, [3.52 + i * 0.48, y + 1.22, 11 + sign], [4 + i * 0.48, y + 0.93, 11 + sign], 0.09);
  }
  f.spot(
    [0, 0, 9],
    () => l('树洞里的信纸', 'Letter in the hollow'),
    () => {
      if (f.actor.spread > 0.4) {
        f.keep('hollow');
        f.clue(l('纸上的墨点连起来，是一头鲸。', 'The ink drops trace a whale.'));
      } else f.clue(l('按住摊开，钻进树洞。', 'Flatten to enter the hollow.'));
    },
    () => true,
    1.2,
  );
  lamps.forEach(([x, , z], i) => {
    f.pipe(stone, x, 0.6, z, 0.56, 1.4);
    f.draw('cone', roof, x, 2, z, 1.5, 0.9, 1.5);
    const lamp = f.part(x, 1.44, z);
    lamp.orb(gold, 0, 0, 0, 0.72, 0.76, 0.72, 1);
    f.tick(() => (lamp.root.visible = i < lit));
  });
  const scraps = [
    [-5, 2],
    [3, -6],
    [5, 8],
  ];
  scraps.forEach(([x, z], i) => {
    const paper = f.part(x, 0.55, z),
      key = 'scrap/' + i;
    paper.box(cream, 0, 0, 0, 0.71, 0.046, 0.47);
    paper.box(red, 0.16, 0.036, 0, 0.13, 0.04, 0.18);
    f.spot(
      [x, 0, z],
      () => l('捡起半张信纸', 'Pick up a scrap'),
      () => {
        f.keep(key);
        f.clue(
          [
            l('……它向来不在同一片海域停两次……', '…it never docks in the same waters twice…'),
            l('……涨潮时，请替我把灯挂到树旁……', '…at high tide, hang my lamp by the tree…'),
            l('……收信人的名字，等你第一次出海才会浮现。', '…the name appears on your very first crossing.'),
          ][i],
        );
      },
      () => !read(f.life, key) && f.night < 0.6,
    );
    f.tick((dt, t) => {
      paper.root.visible = !read(f.life, key) && f.night < 0.6;
      paper.root.rotation.set(0.34 * sin(t + i), t * 0.57, 0.3 * cos(t * 2));
    });
  });
  const flies = swarm(f, 96, 'gem', [gold, aqua, cream], true);
  f.tick((dt, t) => {
    glow = Math.max(0, glow - dt);
    if (f.speed > 4.3) glow = 1.6;
    flies((i, o) => {
      if(!activeAnimal('firefly')){
        // A ring of lamplight remains available for the same puzzle.
        const angle=i*Math.PI/8;
        o.position.set(f.p[0]+(1.7+glow)*cos(angle),.55+.08*sin(2*t+angle),f.p[2]+(1.7+glow)*sin(angle));
        o.scale.setScalar(i<16&&(f.active||f.night>.56)?.13:0);return;
      }
      const r = (glow * 3 + 1) * (1 + (i % 5) * 0.43);
      const guide =
        !f.active && f.night > 0.56 && !read(f.life, 'hollow') ? Math.min(1, (i / 96 + t * 0.17) % 1) : 0;
      o.position.set(
        f.p[0] * (1 - guide) + r * cos(i * 2 + t),
        1 + sin(i + t) * 0.7 + glow,
        f.p[2] * (1 - guide) + guide * 9 + r * sin(i * 2 + t),
      );
      o.scale.setScalar(0.085 + f.night * 0.094);
    });
    if (!f.active) return;
    f.goal(
      lamps[lit],
      (glow > 0 ? l('停步，等光点聚拢', 'Pause to regroup') : l('缓步点灯', 'Walk to light the lanterns')) +
        ' · ' +
        lit +
        '/4 · ' +
        Math.ceil(60 - f.elapsed) +
        's',
    );
    if (f.elapsed > 60) f.fail(l('光点散去了', 'The lights scattered'));
    else if (!glow && f.near(lamps[lit])) {
      f.host.sound(lit++);
      if (lit === 4) f.win(115 - f.elapsed);
    }
  });
}
export function timing(f: Field, tea: boolean) {
  const stations: Vec[] = [
    [-6, 0, -4],
    [-5, 0, -11],
    [5, 0, -11],
    [6, 0, -4],
  ];
  const colors = tea ? [jade, roof, wood, jade] : [pink, gold, red, blue];
  const tasks = tea ? ['采茶', '控火', '揉捻', '冲泡'] : ['挑食材', '切配', '翻锅', '装盘'];
  const english = tea ? ['Pick leaves', 'Heat the wok', 'Roll', 'Brew'] : ['Shop', 'Chop', 'Toss', 'Serve'];
  let stage = 0,
    points = 0,
    chain = 0,
    beat = 0;
  const guest = f.part(7.65, 0, -3.34);
  villager(guest, ink, false);
  guest.draw('cone', ink, 0, 2.4, 0, 1.5, 1.53, 1.5);
  guest.hoop(gold, 0, 1.94, 0, 1.11, true);
  let special = false;
  guest.root.visible = false;
  f.start(
    () => {
      stage = points = chain = 0;
      guest.root.visible = special = !tea && (seed() + read(f.life, 'meals')) % 3 === 0;
    },
    tea
      ? ['一芽两叶，趁着露水还没干。', 'Two leaves, one bud. Before the dew dries.']
      : ['连着三道好菜，今晚的集市就归你了！', 'Three fine dishes in a row and the market is yours!'],
    tea ? ['一盏好茶', 'Tea master'] : ['史莱姆大厨', 'Slime chef'],
    tea ? jade : gold,
  );
  const cup = f.part(6, 1.26, -4);
  stations.forEach(([x, , z], i) => {
    const c = colors[i];
    canopy(f, x, 3.18, z - 1.5, 3.2, c);
    f.slab(wood, x, 0.54, z - 0.8, 3.2, 1.1, 1.3);
    for (let j = 0; j < 5; j++) {
      if (i === 1) f.draw('cone', red, x - 1 + j * 0.49, 1.28, z - 0.8, 0.35, 0.5, 0.35);
      else f.orb(tea ? jade : shades[(j + i) % 6], x - 1 + j * 0.47, 1.26, z - 0.86, 0.38);
    }
    if (i === 1) f.draw('cap', ink, x, 1.6, z - 0.8, 1.82, 0.32, 1.43, Math.PI);
    if (i === 3) cup.draw('cap', cream, 0, 0.21, 0, 0.75, 0.46, 0.75, Math.PI);
    f.spot(
      [x, 0, z + 0.35],
      () => l(tasks[i], english[i]),
      () => {
        const hit = Math.abs(beat) < 0.38;
        if (stage === 3 && !tea) {
          const meals = read(f.life, 'meals') + 1;
          const streak = hit && chain >= 2 ? read(f.life, 'streak') + 1 : 0;
          f.life.records['whale/streak'] = streak;
          f.keep('meals', meals);
          f.keep('combo', streak);
          points += Math.min(3, streak) * 4;
        }
        chain = hit ? chain + 1 : 0;
        points += hit ? 25 : Math.round(18 - 8 * Math.abs(beat));
        stage++;
        f.host.sound(i);
        if (stage === 4) {
          f.win(points);
          cup.root.scale.setScalar(0.84 + points * 0.006);
          if (tea) f.host.boost();
        } else
          f.clue(
            hit ? l('恰到好处 · 连击 ', 'Perfect · Combo ') + chain : l('再稳一点', 'A little steadier'),
            1100,
          );
      },
      () => f.active && stage === i,
      2.7,
    );
  });
  const brews = [wood, gold, jade].map((c) => {
    const b = cup.part();
    b.pipe(c, 0, 0.45, 0, 0.62, 0.03);
    return b;
  });
  f.tick((dt, t) => {
    brews.forEach(
      (b, i) => (b.root.visible = !f.active && points > 0 && i === (points > 85 ? 2 : points > 60 ? 1 : 0)),
    );
    if (!f.active) return;
    beat = sin(f.elapsed * (tea ? 2 : special ? 3.26 : 2.7) + stage);
    const meter = '····┃····'.split('');
    meter[Math.round(beat * 4) + 4] = '◆';
    f.goal(
      stations[stage],
      (special ? l('神秘客的云朵炒饭 · ', 'Cloud rice · ') : '') +
        l(tasks[stage], english[stage]) +
        '  ' +
        meter.join(' ') +
        l('  居中时互动', '  Tap at centre') +
        (tea ? '  ' + Math.round(80 + beat * 20) + '°C' : ' ×' + chain),
    );
  });
  for (let i = 0; i < 5; i++) {
    const a = f.part();
    villager(a, shades[i]);
    if (i % 2 === 0) a.box(wood, 0, 0.85, 0.51, 0.95, 0.46, 0.65);
    f.tick((dt, t) => {
      const phase = t * 0.36 + i,
        duty = f.night < 0.62 || i === 0;
      const path = tea && f.sun > 0 ? 6 : 3;
      a.root.visible = duty;
      a.root.position.set(-8 + i * 4, 0.045 * sin(t * 7 + i), 4 + sin(phase) * path);
      a.root.rotation.y = Math.abs(cos(phase)) < 0.28 ? (i % 2 ? -1 : 1) * 1.5 : cos(phase) > 0 ? 0 : Math.PI;
    });
  }
  if (tea) {
    const shrubs: Parameters<typeof foliage>[1] = [];
    for (let i = 0; i < 6; i++) {
      const z = 8 + i * 2.2,
        h = 0.24 * (i + 1);
      f.slab(stone, 0, h * 0.5, z, 30, h, 2.2);
      for (const side of [-1, 1]) f.box('#65482c', 8.2 * side, h + 0.038, z, 12.7, 0.076, 1.61);
      for (let j = -12; j <= 12; j++) {
        if (Math.abs(j) <= 1) continue;
        const t = j * 3.61 + i * 5.22,
          x = j * 1.13,
          y = h + 0.38 + 0.09 * sin(t),
          zz = z + 0.14 * cos(t);
        f.draw('leaf', '#425626', x, y - 0.08, zz, 1.43, 0.78, 1.4);
        shrubs.push([x, y, zz, 1.51 + 0.13 * cos(t), i % 2 ? '#879f42' : '#79933c']);
      }
    }
    foliage(f, shrubs);
    f.box(blue, -12, 0.12, -4, 2, 0.15, 21);
    for (const i of [-1, 1]) f.box(stone, -12 + i * 1.12, 0.2, -4, 0.24, 0.44, 21);
    const w = f.part(-12, 3, -5);
    w.root.rotation.y = Math.PI / 2;
    w.hoop(wood, 0, 0, 0, 6, false, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      w.box(wood, 1.5 * cos(a), 1.5 * sin(a), 0, 3, 0.13, 0.2, a);
      w.box(wood, 3 * cos(a), 3 * sin(a), 0, 0.52, 0.12, 1.3, a);
    }
    f.tick((dt) => (w.root.rotation.x -= dt * 0.56));
  }
}
function ball(f: Field) {
  let x = 0,
    z = -2,
    y = 0.8,
    vx = 0,
    vy = 0,
    vz = 0,
    gate = 0;
  const orb = f.part();
  orb.orb(red, 0, 0, 0, 1.42);
  for (let i = 0; i < 4; i++) orb.draw('ring', gold, 0, 0, 0, 1.4, 1.4, 1.4, 0, i * 0.78);
  const route: Vec[] = [
    [0, 0.8, -6],
    [seed() % 2 ? 3 : -3, 1, -12],
    [0, 1.2, -19],
  ];
  for (const [u, h, v] of route) {
    for (const d of [-1, 1]) {
      f.pipe(red, u + d * 3, 2, v, 0.33, 4);
      f.pipe(stone, u + d * 3, 0.31, v, 0.65, 0.83);
      f.pipe(bronze, u + d * 3, 0.77, v, 0.49, 0.14);
      f.beam(red, [u + d * 3, h + 1.85, v], [u + d * 2, h + 2.95, v], 0.18);
      for (const b of [-1, 1])
        f.beam(roof, [u + d * 3.2, h + 3.24, v + b * 0.53], [u + d * 4.27, h + 3.66, v + b * 0.53], 0.16);
      lantern(f, u + d * 2.54, h + 2.33, v + 0.26, red, 0.62);
    }
    f.box(red, u, h + 3, v, 7.5, 0.32, 0.46);
    f.box(oak, u, h + 3.17, v, 7.84, 0.14, 0.86);
    f.box(roof, u, h + 3.56, v, 8, 0.18, 0.24);
    for (const b of [-1, 1]) {
      f.box(roof, u, h + 3.37, v + b * 0.33, 7.77, 0.19, 0.73, 0, 0, b * 0.411, 23);
      f.box(bronze, u, h + 3.24, v + b * 0.696, 7.81, 0.081, 0.066);
      f.box(ink, u, h + 2.82, v + b * 0.26, 1.56, 0.62, 0.135);
      for (const j of [-1, 0, 1]) f.draw('gem', gold, u + j * 0.42, h + 2.82, v + b * 0.348, 0.27, 0.39, 0.084);
    }
    f.hoop(gold, u, 0.22, v, 1, true);
  }
  for (let i = 0; i < 6; i++) {
    const u = i % 2 ? 11 : -11,
      v = 5 - Math.floor(i / 2) * 9;
    canopy(f, u, 3, v, 4, shades[i]);
    f.slab(wood, u, 0.7, v, 5, 1.4, 3);
    for (const d of [-1, 1]) {
      f.box(red, u, 1.24, v + d * 1.53, 5, 0.27, 0.12);
      for (let j = -2; j <= 2; j++) f.box(oak, u + j, 0.68, v + d * 1.557, 0.078, 1.19, 0.119);
    }
    for (let j = -2; j <= 2; j++) {
      f.pipe(oak, u + j, 2.68, v, 0.03, 0.71);
      lantern(f, u + j, 2.16, v, j % 2 ? red : linen, 0.61);
    }
  }
  const lion = f.part();
  lion.orb(red, 0, 1.5, 0, 2.2, 1.75, 1.95);
  lion.orb(gold, 0, 1.22, 0.95, 1.9, 0.6, 0.6);
  for (const a of [-1, 1]) {
    lion.orb(cream, a * 0.57, 1.85, 0.8, 0.72);
    lion.orb(ink, a * 0.57, 1.85, 1.11, 0.34);
  }
  for (let i = 0; i < 5; i++) lion.orb(i % 2 ? red : gold, 0, 1, -1 - i * 0.62, 1.52, 1.34, 1);
  f.start(
    () => {
      x = vx = vz = vy = gate = 0;
      z = -2;
      y = 0.8;
    },
    ['从球后往拱门推，腾空撞球能挑高。', 'Push from behind. Jump into the ball to chip it.'],
    ['滚绣球', 'Silk ball'],
  );
  f.tick((dt, t) => {
    lion.root.position.set(8 * sin(t * 0.47), 0.25 + 0.24 * sin(t * 5), 9 + 3 * cos(t * 0.47));
    lion.root.rotation.y = t * 0.47 + Math.PI / 2;
    orb.root.position.set(x, y, z);
    if (!f.active) return;
    const dx = x - f.p[0],
      dz = z - f.p[2],
      r = Math.hypot(dx, dz) || 0.01;
    if (r < 1.27 && Math.abs(f.p[1] + 0.4 - y) < 1.2) {
      const v = 2.4 + f.speed * 0.95;
      vx = (dx / r) * v;
      vz = (dz / r) * v;
      if (!f.actor.grounded) vy = 4;
    }
    x += vx * dt;
    z += vz * dt;
    vy -= 13 * dt;
    y += vy * dt;
    if (y < 0.71) {
      y = 0.71;
      vy = Math.abs(vy) * 0.35;
    }
    vx *= Math.exp(-dt * 1.06);
    vz *= Math.exp(-dt * 1.06);
    orb.root.rotation.x += vz * dt;
    orb.root.rotation.z -= vx * dt;
    const p = route[gate];
    f.goal(p, l('从后方撞球过门 ', 'Bump the ball through ') + (gate + 1) + '/3');
    if (Math.abs(x - p[0]) < 2.85 && Math.abs(z - p[2]) < 1.2 && y < p[1] + 3) {
      f.host.sound(gate++);
      if (gate === 3) f.win(Math.max(35, 118 - f.elapsed));
    } else if (Math.abs(x) > 8 || z < p[2] - 2 || z > 5) {
      x = gate ? route[gate - 1][0] : 0;
      z = gate ? route[gate - 1][2] : -2;
      vx = vz = 0;
    }
  });
}
export function cangque(f: Field) {
  if (f.id === 'kite') kite(f);
  else if (f.id === 'firefly') grove(f);
  else if (f.id === 'tea') timing(f, true);
  else ball(f);
}
