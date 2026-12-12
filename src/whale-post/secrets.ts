import {
  Kit,
  whale,
  tree,
  blue,
  jade,
  aqua,
  canopy,
  lantern,
  ink,
  cream,
  gold,
  red,
  pink,
  stone,
  shades,
  wood,
  tau,
  cos,
  sin,
  swarm,
  villager,
} from './kit';
import { Field } from './field';
import { type Vec } from '../slime/types';
import {
  type Pair,
  area,
  l,
  mark,
  read,
  decorations,
  collection,
  notes,
  seed,
  post,
  dist,
  world,
} from './book';

const sights: Pair[] = [
  ['山神庙 · 轻敲檐铃', 'Shrine · chime'],
  ['瀑布亭 · 引水', 'Cascade · open sluice'],
  ['荷塘 · 惊鱼', 'Lotus · stir the fish'],
  ['林间棋局 · 落子', 'Chess · play'],
  ['秋千 · 荡起', 'Swing · push'],
  ['货车 · 修轮', 'Cart · fix wheel'],
  ['半沉石像 · 擦拭', 'Bust · clean'],
  ['贝壳滩 · 听海', 'Shells · listen'],
  ['水晶矿洞 · 引光', 'Crystal cave · light'],
  ['古代日晷 · 校时', 'Sundial · align'],
  ['珊瑚迷径 · 许愿', 'Coral · wish'],
  ['星象台 · 观星', 'Orrery · gaze'],
  ['漂流木营地 · 添柴', 'Camp · stoke fire'],
  ['藏宝坑 · 挖掘', 'Cache · dig'],
  ['音乐台 · 演奏', 'Bandstand · play'],
  ['投喂海鸥', 'Feed gulls'],
  ['蹦床 · 弹跳', 'Trampoline · bounce'],
  ['野餐 · 休息', 'Picnic · rest'],
];
const encounters: Pair[] = [
  ['抓住滚走的货车', 'Catch the loose cart'],
  ['拾起迷路的纸鸢', 'Rescue a stray kite'],
  ['帮茶农收起竹篓', 'Rescue the tea basket'],
  ['把小鳐送回水里', 'Free a stranded ray'],
  ['追逐漂浮的水晶', 'Catch a drifting prism'],
  ['捡回逃脱的珍珠', 'Save a runaway pearl'],
  ['解救被羊围住的牧人', 'Free a surrounded shepherd'],
  ['拦下飞走的乐谱', 'Catch the sheet music'],
  ['找回小丑的气球', 'Catch the clown’s balloon'],
];
export function stop(f: Field, parent: Field['s'], j: number) {
  const island = area(parent),
    v = parent.stops[j].type,
    a = island * 6 + v,
    b = f.part(),
    variant = ['kite', 'ray', 'bell'].includes(parent.id)
      ? 0
      : parent.id === 'firefly' || parent.id === 'chess' || parent.id === 'dock'
        ? 1
        : parent.id === 'tea' || parent.id === 'bloom' || parent.id === 'cook'
          ? 2
          : 3;
  b.root.rotation.y = (variant - 1.5) * 0.54;
  const object = b.part(0, 1, -1),
    moving = object.root;
  let pulse = 0;
  if (a === 0 || a === 1 || a === 14) {
    canopy(b, 0, 3.45, -1, 3.4, a === 14 ? red : jade);
    if (a === 1)
      for (let i = 0; i < 6; i++) {
        b.draw('leaf', stone, i - 2, 1, -4, 2.4, 4, 2);
        b.draw('box', aqua, i - 2, 1.34, -2.92, 0.84, 3.4, 0.13, 0, 0, 0, 2);
      }
    else for (let i = -2; i <= 2; i++) b.pipe(a === 14 ? gold : stone, i, 1, -2, 0.72, 2 + 0.43 * i);
    lantern(object, 0, 1, 0);
  } else if (a === 2 || a === 7 || a === 10) {
    b.pipe(blue, 0, 0.107, -1, 7, 0.18, 5);
    for (let i = 0; i < 14; i++) {
      const x = sin(i * 7) * 2.6,
        z = -1 + cos(i * 7) * 1.72;
      if (a === 2) {
        b.pipe(jade, x, 0.23 + i * 0.008, z, 0.86, 0.04);
        b.draw('gem', pink, x, 0.51, z, 0.67, 0.64, 0.67);
      }
      if (a === 7) b.draw('cap', cream, x, 0.48, z, 0.82, 0.85, 0.73, 1.17, i);
      if (a === 10)
        for (let m = -1; m < 2; m++)
          b.draw('cap', i % 2 ? pink : red, x + 0.25 * m, 1, z, 0.34, 1.5 + i * 0.075, 0.32, m * 0.6);
      object.draw('gem', gold, x, -0.58, z, 0.52, 0.21, 0.18, 0, i);
    }
  } else if (a === 3 || a === 9 || a === 11) {
    b.pipe(stone, 0, 0.44, -1, 3, 1);
    if (a === 3)
      for (let i = -2; i <= 2; i++)
        for (let n = -2; n <= 2; n++)
          object.pipe((n + i) % 2 ? cream : ink, i * 0.35, 0.08, n * 0.35, 0.26, 0.14);
    if (a === 9) object.draw('cone', gold, 0, 0.75, 0, 0.32, 2, 0.32, 0.54);
    if (a === 11) {
      object.orb(gold, 0, 1.1, 0, 0.78);
      for (let i = 0; i < 4; i++)
        object.draw('ring', aqua, 0, 1.1, 0, 2 + i * 0.52, 2 + i * 0.52, 2 + i * 0.52, 0.36 * i, 0.58 * i);
    }
  } else if (a === 4 || a === 8) {
    for (const d of [-1, 1]) b.box(a === 4 ? wood : stone, d * 1.91, 1.9, -1, 0.48, 4.4, 0.61);
    b.box(wood, 0, 4, -1, 4.5, 0.42, 0.61);
    if (a === 4) {
      object.box(wood, 0, 0, 0, 2, 0.2, 0.84);
      for (const d of [-1, 1]) object.pipe(gold, d * 0.91, 1.5, 0, 0.068, 3);
    } else
      for (let i = 0; i < 7; i++)
        object.draw('gem', i % 2 ? blue : aqua, sin(i) * 1.4, 0.66, cos(i), 0.62, 3, 0.65, sin(i) * 0.4);
  } else if (a === 5 || a === 13) {
    object.box(wood, 0, 0, 0, 2.3, 1.14, 1.33);
    object.box(gold, 0, 0.3, 0, 2.34, 0.17, 1.38);
    if (a === 5)
      for (const d of [-1, 1]) object.draw('pipe', ink, d * 1.19, -0.25, 0, 1.25, 0.2, 1.25, Math.PI / 2);
    else for (let i = 0; i < 8; i++) object.orb(gold, sin(i), 0.66, cos(i) * 0.5, 0.31);
  } else if (a === 6) {
    b.draw('cap', stone, 0, 1, -1, 4, 2.6, 2.15);
    object.orb(cream, 0, 2, 0, 2.35, 2.82, 2);
    for (const d of [-1, 1]) object.orb(blue, d * 0.45, 2, 0.92, 0.34, 0.16, 0.15);
    object.draw('cone', gold, 0, 3.55, 0, 3, 1.34, 3);
  } else if (a === 16) {
    b.pipe(blue, 0, 0.17, -1, 4.25, 0.38);
    b.hoop(red, 0, 0.39, -1, 4.23, true, 0);
    f.collider(0, 0.16, -1, 3, 0.37, 3);
  } else {
    b.box(a === 12 ? wood : red, 0, 0.16, -1, 4, 0.16, 3);
    for (let i = 0; i < 8; i++) {
      const x = sin(i) * 1.45,
        z = cos(i) * 1.1;
      if (a === 15) {
        object.draw('gem', cream, x, 1 + sin(i), z, 1, 0.12, 0.33, 0.4, i);
        object.orb(cream, x, 1.05 + sin(i), z, 0.22);
      } else if (a === 12)
        object.draw('cone', i % 2 ? gold : red, x * 0.45, 0.12, z * 0.45, 0.6, 2, 0.6, x * 0.17, i);
      else object.orb(shades[i % 6], x, -0.5, z, 0.47);
    }
  }
  for (let i = 0; i < 3 + variant; i++) {
    const u = 2.32 * i + variant * 1.17,
      x = 4.38 * cos(u),
      z = 4.32 * sin(u);
    if (i % 3 === 0) tree(b, x, z, 3.4 + 0.62 * variant, island === 0 ? jade : island === 1 ? blue : '#87b644');
    else b.draw('leaf', stone, x, 0.34, z, 1.4, 1.54, 0.87, u);
  }
  const key = parent.id + '/' + j;
  f.spot(
    [0, 0, 0],
    () => l(...sights[a]),
    () => {
      pulse = 3;
      f.host.sound(v % 4);
      if (a === 16) f.lift(13);
      if (j === 1 && f.actor.grounded) {
        f.clue(l('邮票在半空中。跳起来再伸手！', 'Jump, then reach for the stamp!'));
        return;
      }
      if (j === 2 && !read(f.life, 'paid/' + parent.id)) {
        f.clue(
          l('印章睡着了。完成附近的主题活动再来。', 'The seal sleeps. Finish this district’s activity first.'),
        );
        return;
      }
      const obtain = j < 3 && mark(f.life, 'find/' + key);
      mark(f.life, 'stop/' + key);
      if (obtain) {
        decorations(f.life);
        f.clue(l('发现邮票 · ', 'Stamp found · ') + collection(f.life, island) + '/12');
      } else f.clue(l(...notes[(v + variant) % 3]));
      f.host.save();
    },
    () => true,
    3.2,
  );
  const motes = swarm(f, 16, 'gem', [aqua, gold, cream], true);
  f.tick((dt, t) => {
    pulse = Math.max(0, pulse - dt);
    moving.rotation.y = (a === 11 ? t * 0.5 : 0) + pulse * 2;
    moving.position.y = 1 + sin(t * 2) * 0.05 + pulse * 0.45;
    if (a === 4) {
      moving.position.z = -1 + sin(t * 3) * pulse * 0.49;
      moving.rotation.x = -sin(t * 3) * pulse * 0.16;
    }
    motes((i, o) => {
      o.position.set(2 * cos(i + t), 1 + ((i * 0.25 + t) % 3), 2 * sin(i + t));
      o.scale.setScalar(pulse ? 0.18 : j < 3 && !read(f.life, 'find/' + key) ? 0.074 : 0.025);
    });
  });
  const event = island * 3 + ((seed() + variant + j) % 3);
  if (j !== (seed() + variant) % 6) return;
  const movingEvent = f.part(),
    k = event % 3;
  if (event === 6) {
    villager(movingEvent, red);
    for (let i = 0; i < 6; i++) movingEvent.orb(cream, 1.3 * sin(i), 0.48, 1.3 * cos(i), 1, 0.88, 1);
  } else if (event === 0 || event === 2) {
    movingEvent.box(wood, 0, 0.6, 0, 1.68, 0.91, 1);
    for (const d of [-1, 1]) movingEvent.orb(ink, d * 0.68, 0.34, 0.42, 0.61);
  } else
    movingEvent.draw(
      event === 8 ? 'orb' : 'gem',
      shades[event % 6],
      0,
      1,
      0,
      1.8,
      event === 3 ? 0.26 : 1.67,
      0.85,
    );
  const done = 'event/' + seed() + '/' + parent.id;
  const action = f.spot(
    [0, 0, 0],
    () => l(...encounters[event]),
    () => {
      f.keep(done);
      f.host.sound(3);
      f.clue(l('纸鸟记下了今天的善意。', 'The courier remembers your kindness.'));
    },
    () => !read(f.life, done),
  );
  f.tick((dt, t) => {
    movingEvent.root.visible = !read(f.life, done);
    const x = 4 * cos(t * 0.58),
      z = 4.3 * sin(t * 0.58);
    movingEvent.root.position.set(x, k === 1 ? 0.55 + 0.44 * sin(t) : 0, z);
    action.position = world(f.s, x, 0, z);
  });
}
export function office(f: Field) {
  f.slab(wood, 0, -0.22, 0, 9, 0.44, 8);
  f.pipe(wood, 0, -1.8, 0, 2, 3.25);
  for (const x of [-3.4, -0.94]) f.pipe(wood, x, 1.72, -1, 0.21, 3.55);
  f.box(red, -2.17, 3.48, -1, 3.42, 0.32, 0.46);
  f.pipe(wood, -2.17, 3.03, -1, 0.16, 0.7);
  f.draw('cap', gold, -2.17, 2, -1, 1.54, 1.54, 1.54);
  f.hoop(gold, -2.17, 1.29, -1, 1.58, true);
  f.orb(ink, -2.17, 1.22, -1, 0.41);
  let age = read(f.life, 'rise') ? 8 : -1,
    choice = 0;
  const body = f.part(0, -22, -32);
  whale(body, 48);
  const spray = swarm(body, 120, 'leaf', [aqua, cream, blue], true);
  const town = f.part();
  town.slab(wood, 0, 6.25, -32, 17, 0.68, 26);
  canopy(town, 0, 11.5, -36, 5, red);
  town.box(cream, 0, 8.65, -38, 6.15, 4.1, 0.33);
  for (let i = 0; i < 21; i++) {
    const x = (i % 7) * 0.8 - 2.4,
      y = 7.4 + Math.floor(i / 7) * 1.06;
    town.box(wood, x, y, -37.65, 0.77, 0.95, 0.38);
    town.box(cream, x, y, -37.43, 0.61, 0.39, 0.08);
    town.orb(red, x, y, -37.36, 0.09);
  }
  for (const d of [-1, 1]) {
    const grove = town.part(d * 5.85, 6.59, -27.65);
    tree(grove, 0, 0, d < 0 ? 7.9 : 6.5, d < 0 ? jade : '#78b852');
    town.collider(d * 5.85, 8.45, -27.65, 0.63, 3.6, 0.63);
    for (let j = 0; j < 4; j++) {
      const z = -22.1 - j * 1.65;
      town.box(wood, d * 6, 0.65 + 6.28, z, 1.94, 0.72, 1.5);
      town.draw('leaf', jade, d * 6, 7.34, z, 2.18, 0.83, 1.66);
      for (let i = 0; i < 7; i++)
        town.orb(shades[(i + j) % 6], d * 6 + 0.76 * cos(i), 7.72 + 0.11 * sin(j + i), z + 0.51 * sin(i), 0.33);
    }
    canopy(town, d * 6, 9.4, -41, 2.75, blue);
    town.box(cream, d * 6, 7.98, -41, 3.5, 2.8, 3.3);
    for (let i = 0; i < 9; i++) lantern(town, d * 8, 7.8, -21 - i * 2.6, i % 2 ? gold : jade, 0.65);
  }
  const incoming: Pair[] = [
    [
      '我出发那天，娘把门开了一整夜。你出发时，害怕吗？',
      'Mother left the door open all night when I left. Were you afraid, too?',
    ],
    [
      '头一回离岸，我迷了路。要是雾一直不散呢？',
      'I got lost on my first crossing. What if the fog never lifts?',
    ],
    ['我在海那头安了家。故乡还认得我吗？', 'I made a home across the sea. Will my old town remember me?'],
  ];
  for (const d of [-1, 1]) {
    town.box(wood, d * 6, 7.78, -39.27, 1, 2.35, 0.18);
    town.orb(gold, d * 6 + 0.28, 7.83, -39.15, 0.13);
    for (const u of [-1, 1]) {
      town.box(wood, d * 6 + u * 1.14, 8.38, -39.27, 0.74, 0.89, 0.15);
      town.box(gold, d * 6 + u * 1.14, 8.38, -39.16, 0.59, 0.73, 0.09, 0, 0, 0, 1);
    }
    town.collider(d * 6, 7.98, -41, 3.5, 2.8, 3.3);
  }
  town.collider(5, 11.86, -34, 2.8, 10.5, 2.8);
  town.collider(0, 8.65, -38, 6.15, 4.1, 0.33);
  town.draw('cap', cream, 5, 12, -34, 3.8, 11, 3.8);
  town.pipe(red, 5, 17.6, -34, 3.1, 0.53);
  town.orb(gold, 5, 18.6, -34, 1.8, 2.3, 1.8, 1);
  for (const d of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const z = -20.8 - i * 2.3;
      town.pipe(wood, d * 8.08, 5.95, z, 0.22, 4.22);
      if (i < 10) town.beam(gold, [d * 8.08, 7.33, z], [d * 8.08, 7.33, z - 2.3], 0.094);
    }
    for (let i = 0; i < 12; i++) {
      const z = -4.54 - i * 1.25,
        y = 0.96 + i * 0.549;
      town.pipe(wood, d * 1.64, y - 0.31, z, 0.116, 1.53);
      if (i < 11) town.beam(gold, [d * 1.64, y + 0.36, z], [d * 1.64, y + 0.909, z - 1.25], 0.078);
    }
  }
  const mail = town.part(-3, 7.88, -29);
  lantern(mail, 0, 0, 0, gold, 1.22);
  for (let i = 0; i < 24; i++) {
    const y = 0.2745 * (i + 1);
    town.slab(i % 2 ? wood : stone, 0, y - 0.15, -4.3125 - i * 0.625, 3.6, 0.3, 0.625);
  }
  let mounted = false;
  const mount = () => {
    if (mounted) return;
    mounted = true;
    f.boxes.push(...town.boxes);
    f.host.sync();
  };
  f.spot(
    [0, 0, -1],
    () => l('敲响归航钟', 'Ring the Homecoming Bell'),
    () => {
      age = 0;
      f.keep('rise');
      f.host.sound(4);
      f.clue(
        l(
          '海面在呼吸。是它，背着整座邮局来了！',
          'The sea is breathing. Here it comes, carrying the entire post office!',
        ),
      );
    },
    () => age < 0,
    3.2,
  );
  f.spot(
    [0, 0, 3],
    () => l('返回凝露港', 'Return to the harbor'),
    () => f.host.home(),
    () => true,
    1.55,
  );
  f.spot(
    [0, 6.6, -36],
    () => l('读信 · 选一句回信', 'Read letters · choose a reply'),
    () => {
      choice = (choice % 3) + 1;
      f.clue(l(...incoming[choice - 1]) + '　↪ ' + l(...notes[choice - 1]), 8000);
    },
    () => mounted,
    3.3,
  );
  f.spot(
    [-3, 6.6, -29],
    () => l('挂上我的灯', 'Hang my lantern'),
    () => {
      if (!f.clear) {
        f.keep('reply', choice);
        f.elapsed = age;
        f.active = true;
        f.win();
      } else f.clue(l(...notes[choice - 1]));
    },
    () => mounted && choice > 0,
  );
  f.spot(
    [0, -2.1, 4],
    () => l('登上浮台', 'Climb aboard'),
    () => f.actor.atlasMove([post.at[0], 2, post.at[2]]),
    () => f.actor.swimming,
    12,
  );
  f.tick((dt, t) => {
    if (age < 0) {
      body.root.visible = town.root.visible = false;
      f.goal([0, 0, -1], l('给第一次离开家的人 · 敲响归航钟', 'For the first-time traveller · Ring the bell'));
      return;
    }
    age += dt;
    body.root.visible = town.root.visible = true;
    const offset = -31 * Math.pow(Math.max(0, 1 - age / 6), 2);
    body.root.position.y = -4.08 + offset + sin(t * 0.58) * 0.15;
    town.root.position.y = offset;
    spray((i, o) => {
      const a = i * 2.4,
        r = (i * 0.107 + t * 0.52) % 1,
        h = Math.min(1, age / 6);
      o.position.set(
        14.6 * cos(a) + cos(a) * r * 4,
        2.1 + 4 * r * (1 - r) * (age < 8 ? 7 : 2),
        24.6 * sin(a) + sin(a) * r * 4,
      );
      o.scale.setScalar(0.28 * (1 - r) * h);
    });
    mail.root.visible = f.clear;
    if (age >= 6) mount();
    if (mounted && !f.clear)
      f.goal(
        choice ? [-3, 6.6, -29] : [0, 6.6, -36],
        choice
          ? l('再次读信可换一句，选好后去树旁挂灯', 'Read again to change your reply, or hang it by the tree')
          : l('沿木桥登鲸，去红屋顶下选回信。', 'Cross the bridge and choose a reply under the red roof.'),
      );
  });
}
export function decor(n: number) {
  const k = new Kit(post);
  if (n === 0) {
    k.pipe(wood, 0, 0.85, 0, 0.077, 1.7);
    k.draw('gem', red, 0, 1.65, 0, 1.52, 1.84, 0.22);
    k.hoop(gold, 0, 1.65, 0.12, 0.53);
  }
  if (n === 1)
    for (let i = 0; i < 7; i++)
      k.draw('gem', i % 2 ? blue : aqua, sin(i) * 0.46, 0.78, cos(i) * 0.46, 0.51, 1.56, 0.47, 0.42, i);
  if (n === 2) {
    k.pipe(wood, 0, 0.8, 0, 0.15, 1.6);
    k.draw('cap', gold, 0, 1.5, 0, 1, 1, 1);
    k.orb(ink, 0, 1, 0, 0.38);
  }
  if (n === 3) {
    k.pipe(blue, 0, 0.25, 0, 0.75, 0.55);
    whale(k.part(0, 0.88, 0), 2.2);
  }
  if (n === 4) {
    k.pipe(blue, 0, 0.81, 0, 0.24, 1.6);
    lantern(k, 0, 1.62, 0, aqua, 1);
  }
  const group = k.finish();
  group.traverse((o) => o.layers.set(0));
  return { group, dispose: () => k.dispose() };
}
