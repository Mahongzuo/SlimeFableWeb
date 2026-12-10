import { imperial } from './palace.js';
import {
  lanternPaper,
  Geo,
  M,
  S,
  pi,
  T,
  range,
  stone,
  ivory,
  wall,
  brick,
  red,
  wood,
  tile,
  gold,
  jade,
  glass,
  steel,
  lit,
  dark,
  box,
  pole,
  orb,
  beam,
  path,
  plaque,
  tree,
  walk,
  fleet,
  promenade,
  roof,
  rail,
  hall,
  shop,
  ACT,
  Path,
} from './kit.js';
import { qin, canal, shore } from './terrain.js';
import { stall } from '../../world/countries/common.js';
export function bridge(c, x, z, len, yaw = pi / 2, rise = 4, width = 6) {
  const g = c.geo(x, z),
    n = Math.ceil(len / 0.68),
    s = len / n;
  g.at(x, 3, z, yaw, () => {
    for (let j = 0; j < n; j++) {
      let u = (j + 0.5) * s - len / 2,
        v = 1 - ((2 * u) / len) ** 2,
        h = rise * v,
        b = -6 + (rise + 4) * Math.sqrt(Math.max(0, 1 - ((2.65 * u) / len) ** 2));
      box(g, stone, u, Math.min(b, h - 0.65), 0, s + 0.01, h - Math.min(b, h - 0.65), width);
      for (let a of [-1, 1]) {
        let q = a * (width / 2 - 0.12);
        if (j % 3 === 0) pole(g, ivory, u, h, q, 0.12, 1.21);
        box(g, ivory, u, h + 0.78, q, s + 0.04, 0.15, 0.19);
      }
    } // continuous arched coping
    for (let a of [-1, 1])
      path(
        g,
        ivory,
        range(41).map((j) => [(j / 40 - 0.5) * len, 1 + rise * (1 - (j / 20 - 1) ** 2), a * (width / 2 - 0.12)]),
        0.09,
      );
  });
}
export function beijing(c) {
  let g = c.geo(1390, 0);
  for (let a of [-1, 1]) {
    box(g, red, 1390, 3, a * 326, 912, 10, 8);
    box(g, gold, 1390, 13, a * 326, 912, 0.8, 9);
    for (let u of [934, 1846]) {
      box(g, red, u, 3, a * 183, 9, 10, 288);
      box(g, gold, u, 13, a * 183, 10, 0.8, 289);
      hall(c, u, a * 326, 20, 17, 6, { double: true, base: 10 });
    }
    for (let u of [910, 1870]) {
      box(g, stone, u, 1, a * 12, 91, 2, 7);
      box(g, ivory, u, 3, a * 15.4, 91, 0.9, 0.28);
    }
    walk(
      c,
      [
        [1111, a * 51],
        [1157, a * 51],
      ],
      19,
    );
    walk(
      c,
      [
        [1205, a * 59],
        [1440, a * 59],
      ],
      48,
    );
    walk(
      c,
      [
        [1530, a * 24],
        [1580, a * 24],
      ],
      16,
    );
    for (let z of [20, 40]) {
      let X = 1012 + 14 * (1 - Math.cos(z / 32));
      walk(
        c,
        range(41).map((j) => [X - 13.5 + j * 0.675, 3.07 + 1.52 * (1 - (j / 20 - 1) ** 2), a * z]),
        12,
      );
    }
    for (let u = 1140; u < 1790; u += 8) tree(c, u, a * 305, 'cypress', 1.1);
  }
  imperial(c, bridge);
  for (let z of [-39, 39])
    walk(
      c,
      [
        [883, z],
        [924, z],
      ],
      26,
    );
  for (let z of [-19, 0, 19])
    walk(
      c,
      [
        [884, z],
        [979, z],
      ],
      26,
    );
  box(g, stone, 893, 0.4, 0, 76, 2.62, 18);
  box(g, stone, 1887, 0.4, 0, 80, 2.62, 18);
  for (let [x, w, d, h, label, base] of [
    [1095, 57, 22, 9, '太和门', 3],
    [1250, 64, 37, 11, '太和殿', 8],
    [1342, 24, 24, 7, '中和殿', 7],
    [1420, 52, 26, 10, '保和殿', 7],
    [1560, 44, 22, 9, '乾清宫', 3],
    [1665, 37, 21, 8, '坤宁宫', 3],
    [1808, 32, 15, 6, null, 4],
  ])
    hall(c, x, 0, w, d, h, { label, base, double: x !== 1342 });
  for (let j = 0; j < 3; j++) {
    for (let a of [-1, 1])
      for (let k = -23 + j; k <= 23 - j; k++) {
        let z = k * 2;
        if (Math.abs(z) < 9 || Math.abs(Math.abs(z) - 25) < 6) continue;
        c.add('baluster', 1330 + a * (135 - j * 3), 4.8 + j * 1.8, z, pi / 2);
      }
    box(g, ivory, 1330, 3 + j * 1.8, 0, 271 - j * 6, 1.8, 100 - j * 5);
    for (let a of [-1, 1])
      for (let k = -64; k <= 64; k++) c.add('baluster', 1330 + k * 2, 4.8 + j * 1.8, a * (49 - j * 2.5));
  }
  hall(c, 2020, 0, 18, 16, 7, { double: true, label: '万春亭', open: true });
  for (let a of [-1, 1]) hall(c, 2010, a * 95, 11, 11, 5, { open: true });
  for (let j = -9; j <= 9; j++) shop(c, 1570 + j * 14, 428, pi, ['同春茶馆', '书局', '药堂'][Math.abs(j) % 3], 13);
  promenade(c, 1570, 415, 0, 263, 3, 'broad2');
  for (let j = 0; j < 120; j++)
    c.world.life.person(c, j % 2 ? 'photog' : 'woman', c.rng.range(1125, 1187), 3, c.rng.range(-39, 39), pi / 2, {
      act: j % 3 ? ACT.idle : ACT.photo,
    });
}
function gate(c, x, z, w, h, d) {
  let g = c.geo(x, z);
  g.at(x, 3, z, 0, () => {
    for (let a of [-1, 1]) {
      box(g, brick, a * (w / 4 + 2.5), 0, 0, w / 2 - 5, h, d);
      for (let j = 0; j < 4; j++) {
        let u = a * (10 + j * 8);
        for (let b of [-1, 1]) {
          box(g, dark, u, 0, (b * d) / 2, 3.4, 3, 0.14);
          orb(g, dark, u, 3, (b * d) / 2, 1.7, 1.7, 0.09);
        }
      }
    }
    for (let j = 0; j < 50; j++) {
      let u = (j - 24.5) * 0.2,
        b = 5 + Math.sqrt(25 - u * u);
      box(g, brick, u, b, 0, 0.202, h - b, d);
    }
    for (let j = -w / 2; j < w / 2; j += 2.3) box(g, brick, j, h, d / 2 - 0.4, 1.2, 1.25, 0.8);
    for (let a of [-1, 1])
      path(
        g,
        stone,
        range(33).map((j) => [5 * Math.cos((j * pi) / 32), 5 + 5 * Math.sin((j * pi) / 32), (a * d) / 2]),
        0.4,
      );
  });
  for (let a of [-1, 1]) c.block(x + a * (w / 4 + 2.5), z, w / 4 - 2.5, d / 2, 0, h + 3);
}
export function nanjing(c) {
  for (let j = 0; j < 4; j++) gate(c, 1570, 133 + j * 38, 92, 15, 13);
  let g = c.geo(1570, 140);
  box(g, stone, 1570, 2.94, 188, 94, 0.12, 127);
  for (let a of [-1, 1]) {
    for (let j = 0; j < 63; j++) box(g, brick, 1570 + a * 46, 18, 127 + 2 * j, 0.91, 1.38, 1.18);
    for (let j = 0; j < 82; j++) box(g, brick, 1570 + a * 51, 3, 138 + j * 0.81, 8, ((j + 1) * 15) / 82, 0.84);
    for (let j = 0; j < 8; j++) {
      let x = 1570 + a * 31,
        z = 84 + j * 5;
      pole(g, stone, x, 3, z, 0.47, 0.65);
      pole(g, wood, x, 3.65, z, 0.095, 6.7);
      box(g, red, x, 7.1, z + 0.7, 0.08, 2.98, 1.36);
      box(g, gold, x, 7.24, z + 0.7, 0.1, 0.11, 1.36);
    }
    for (let j = 0; j < 8; j++) tree(c, 1570 + a * 45, 78 + j * 6, 'broad', 1.32);
    for (let z of [152, 190, 228])
      for (let j = 0; j < 4; j++) {
        let x = 1570 + a * (15 + j * 6);
        pole(g, wood, x, 3, z, 0.12, 3.6);
        lanternPaper(g, x, 6.3, z + 0.38);
      }
  }
  hall(c, 1570, 247, 37, 13, 6, { s: tile, base: 15, yaw: pi, onWall: true, double: true });
  for (let x of [1528, 1612]) hall(c, x, 133, 11, 10, 4, { s: tile, base: 15, yaw: pi, onWall: true, open: true });
  for (let j = 0; j < 4; j++)
    for (let a of [-1, 1]) {
      let z = 133 + 38 * j + a * 6.58;
      for (let b of [-1, 1])
        for (let k = 0; k < 4; k++) {
          let x = 1570 + b * (10 + 8 * k);
          path(
            g,
            stone,
            range(17).map((t) => [x + 1.86 * Math.cos((t * pi) / 16), 6 + 1.86 * Math.sin((t * pi) / 16), z]),
            0.19,
          );
          for (let v of [-1, 1]) box(g, stone, x + v * 1.86, 3, z, 0.38, 3, 0.32);
        }
      box(g, stone, 1570, 16.9, z, 92, 0.34, 0.37);
    }
  for (let a of [-1, 1]) {
    box(g, brick, 1570 + a * 42, 3, 190, 9, 15, 126);
    for (let j = 0; j < 23; j++) {
      let x = 1570 + a * (55 + 18 * j),
        z = 245 + 30 * Math.sin(j / 6),
        y = c.h(x, z);
      box(g, brick, x, y - 3, z, 18.2, 18, 17);
      for (let k = -8; k <= 8; k += 2) box(g, brick, x + k, y + 15, z - 8, 1.15, 1.26, 1);
      if (j % 6 === 0) hall(c, x, z, 14, 10, 4, { base: 15, s: tile, yaw: pi, onWall: true });
    }
  }
  hall(c, 1570, 133, 26, 10, 5, { s: tile, label: '中华门', base: 15, yaw: pi, onWall: true });
  for (let x = 1030, j = 0; x < 1870; x += 16, j++)
    for (let a of [-1, 1]) {
      if ((a > 0 && Math.abs(x - 1570) < 70) || [1230, 1700].some((u) => Math.abs(x - u) < 15)) continue;
      let z = qin(x) + a * 49;
      shop(c, x, z, a > 0 ? pi : 0, ['秦淮人家', '金陵灯彩', '茶社', '绸缎庄'][j % 4], 14);
      if (j % 2 === 0) tree(c, x, qn(x, a, 36), 'willow', 0.76);
    }
  for (let x of [1230, 1700]) bridge(c, x, qin(x), 83, pi / 2, 6, 8);
  for (let j = 0; j < 21; j++) {
    let x = 1190 + j * 15;
    shop(c, x, -127, 0, j % 2 ? '金陵灯彩' : '小笼馆', 14);
    if (j % 3 === 0) stall(c, x, -117, 0, { goods: 'fruit' });
  }
  promenade(c, 1340, -110, 0, 312);
  walk(
    c,
    range(30).map((j) => [1100 + 23 * j, qn(1100 + 23 * j, -1, 40)]),
    100,
  );
  fleet(
    c,
    range(24).map((j) => [1020 + j * 36, qin(1020 + j * 36)]),
    'rowboat',
    12,
    2,
    8,
  );
  for (let j = 0; j < 4; j++) barge(c, 1070 + j * 221);
}
const qn = (x, a, v) => qin(x) + a * v;
function barge(c, start) {
  const g = new Geo();
  g.style(wood);
  g.loft([
    [
      [-7, -0.6, 1],
      [7, -0.6, 1],
      [7, -0.6, -1],
      [-7, -0.6, -1],
    ],
    [
      [-8, 0.72, 2],
      [8, 0.72, 2],
      [8, 0.72, -2],
      [-8, 0.72, -2],
    ],
  ]);
  box(g, red, 0, 0.72, 0, 10, 0.55, 3);
  for (let a of [-1, 1])
    for (let u = -5; u <= 5; u += 2) {
      pole(g, red, u, 1, a * 1.5, 0.1, 2.25);
      orb(g, lit, u, 2.8, a * 1.76, 0.16, 0.24, 0.16);
    }
  roof(g, 10, 3, 3.2, 1, tile, 0.48, 0.35);
  let m = c.mesh(g);
  c.on((t) => {
    let x = 1420 + 380 * Math.sin((start - 1420) / 380 + t * 0.006);
    m.position.set(x, 0, qin(x) + 15);
    m.rotation.y = -Math.atan(0.27 * Math.cos((x - 1400) / 133));
  });
}
function pagoda(c, x, z, n, r, oct, label) {
  const g = c.geo(x, z),
    y = c.h(x, z),
    s = oct ? wood : red;
  c.cyl(x, z, r, y + n * 8 + 13);
  for (let j = 0; j < 3; j++) {
    let R = r + 9 - j * 2.5;
    pole(g, stone, x, y - 15, z, R, 16.6 + j * 1.68, R, oct ? 8 : 4);
    pole(g, ivory, x, y + 1.6 + j * 1.68, z, R + 0.32, 0.23, R + 0.32, oct ? 8 : 4);
  }
  for (let j = 0; j < 30; j++) box(g, ivory, x - r - 17 + j * 0.5, y - 9, z, 0.54, 9 + (j + 1) * 0.17, 10);
  for (let j = 0; j < n; j++) {
    let R = r * (1 - (0.47 * j) / n),
      v = y + 5 + 8 * j,
      N = oct ? 8 : 4;
    pole(g, s, x, v, z, R * 0.78, 8, R * 0.78, N);
    pole(g, ivory, x, v, z, R + 1, 0.42, R + 1, N);
    for (let k = 0; k < N; k++) {
      let a = (k * T) / N,
        b = ((k + 1) * T) / N,
        pt = (t, r, h) => [x + r * Math.cos(t), v + h, z + r * Math.sin(t)];
      pole(g, red, x + R * 0.94 * Math.cos(a), v, z + R * 0.94 * Math.sin(a), 0.28, 6);
      beam(g, wood, pt(a, R + 1, 1.4), pt(b, R + 1, 1.4), 0.13);
      for (let l = 0; l < 9; l++) {
        let p = pt(a, R, 0),
          q = pt(b, R, 0);
        pole(g, wood, p[0] + ((q[0] - p[0]) * l) / 9, v, p[2] + ((q[2] - p[2]) * l) / 9, 0.065, 1.4);
      }
      for (let l = 0; l < 12; l++) {
        let u = l / 12,
          A = pt(a, R * (1.22 - u * 0.69), 6 + 3 * u * u + 1.6 * (1 - u) ** 3),
          B = pt(b, R * (1.22 - u * 0.69), 6 + 3 * u * u + 1.6 * (1 - u) ** 3);
        let mid = [(A[0] + B[0]) / 2, A[1] - 1.6 * (1 - u) ** 3, (A[2] + B[2]) / 2];
        for (let p of [A, B]) beam(g, tile, p, mid, R * 0.033, 5);
      }
    }
    pole(g, tile, x, v + 6, z, R * 1.17, 3, R * 0.52, N);
    if (!oct) g.at(x, v, z, 0, () => roof(g, R * 1.44, R * 1.44, 6, 3, tile, 2, 1.3));
  }
  pole(g, tile, x, y + 5 + n * 8, z, r * 0.46, 5, 0.25, oct ? 8 : 4);
  pole(g, gold, x, y + 9 + n * 8, z, 0.55, 9, 0.07);
  for (let j = 0; j < 6; j++) pole(g, gold, x, y + 10 + n * 8 + j * 0.83, z, 1.3 - j * 0.16, 0.32);
  if (label) g.at(x, y + 8, z, -pi / 2, () => plaque(c, g, label, 0, 0, r * 0.8, 5, 1.6));
}
function lotus(c, x, z, r) {
  let g = c.detail(x, z);
  for (let j = 0; j < 105; j++) {
    let u = x + c.rng.range(-r, r),
      v = z + c.rng.range(-r, r);
    if (c.h(u, v) > -0.2) continue;
    pole(g, S([0.063, 0.22, 0.055]), u, 0.07, v, 0.23, 0.016, 0.24, 9);
    if (j % 6 === 0) {
      pole(g, jade, u, 0, v, 0.015, 0.36);
      for (let k = 0; k < 7; k++)
        orb(
          g,
          S([0.94, 0.37 + 0.05 * k, 0.55]),
          u + 0.065 * Math.cos(k),
          0.4,
          v + 0.065 * Math.sin(k),
          0.055,
          0.086,
          0.04,
          6,
        );
    }
  }
}
export function fish(c, x, y, z, r, n = 15) {
  for (let j = 0; j < n; j++)
    c.world.life.custom(
      c,
      'f',
      'koi',
      (t, o) => {
        let a = j + t * (0.16 + j * 0.006),
          b = r * (0.35 + (0.6 * (j % 7)) / 7);
        o.x = x + b * Math.cos(a);
        o.z = z + b * Math.sin(a);
        o.y = y + 0.12 * Math.sin(2 * a);
        o.yaw = -a - pi / 2;
      },
      { tint: [1, 0.32, 0.04], scale: 0.82 },
    );
}
function springs(c) {
  const pool = c.world.water.area(4, 'clear', {
    x0: 1140,
    x1: 1220,
    z0: -40,
    z1: 40,
    step: 0.2,
    level: 0,
    inside: (x, z) => c.h(x, z) < 1.8,
    section: false,
    foam: (x, z) =>
      Math.max(...[-1, 0, 1].map((j) => 0.9 * Math.exp(-((x - 1180) ** 2 + (z - j * 4.1) ** 2) * 0.69))),
  });
  // A thin aerated plume catches light below each crest, including in courtyard shadow.
  pool.material.fragmentShader = pool.material.fragmentShader.replace(
    'foam = clamp(foam, 0.0, 1.0);',
    `
 if(vWat.w>0.001){
   float air=nz(p*1.72+vec2(uTime*.21,-uTime*.17));
   float bubbles=smoothstep(.54,.72,air);
   col=mix(col,vec3(.11,.57,.48),vWat.w*(.4+.31*air));
   foam+=vWat.w*(.13+.83*bubbles);
 }
 foam=clamp(foam,0.,1.);`,
  );
  pool.material.needsUpdate = true;
  pool.material.vertexShader = pool.material.vertexShader.replace(
    'vec4 w = modelMatrix',
    `
 if(abs(p.x-1180.)<14. && abs(p.z)<18.){
 vec2 slope=vec2(0.);
 for(int j=-1;j<=1;j++){
 vec2 d=p.xz-vec2(1180.,float(j)*4.1);
 float t=uTime+float(j)*1.7,r=length(d)+.001;
 float dome=(.39+.058*sin(t*5.)+.035*sin(t*8.+d.x*6.))*exp(-r*r*.89);
 float wave=5.8*r-t*7.,fade=.049*exp(-r*.37);
 p.y+=dome+fade*sin(wave);
 slope+=d/r*(-1.78*r*dome+fade*(5.8*cos(wave)-.37*sin(wave)));
 }
 vSwellG+=vec2(-slope.y,slope.x);
 }
 vec4 w = modelMatrix`,
  );
  for (let j = -1; j <= 1; j++) {
    let x = 1180,
      z = j * 4.1;
    c.world.fx.add(c.i, 'spray', x, 0.09, z, { radius: 0.53, scale: 0.23, count: 90 });
  }
}
export function jinan(c) {
  springs(c);
  fish(c, 1171, -0.36, 0, 6);
  lotus(c, 1192, 12, 7);
  hall(c, 1180, -37, 26, 12, 5, { yaw: 0, s: tile, label: '趵突泉', double: true });
  for (let a of [-1, 1]) {
    for (let j = 0; j < 17; j++) {
      let x = 1224 + 15 * j,
        z = canal(x) + a * 23;
      if (shore(4, x, z) < 9) continue;
      shop(c, x, z, a === 1 ? pi : 0, ['曲水亭街', '泉水人家', '茶社'][j % 3], 13);
      if (j % 2 === 0) tree(c, x, canal(x) + a * 12, 'willow', 0.69);
    }
    for (let j = 0; j < 19; j++) {
      let u = 1148 + j * 3.4,
        v = a * 26;
      if (a < 0 && Math.abs(u - 1180) < 15) continue;
      if (j % 2 === 0) tree(c, u, v, 'willow', 0.73);
    }
  }
  for (let x of [1260, 1322]) bridge(c, x, canal(x), 26, pi / 2, 1.3, 3.8);
  walk(
    c,
    range(14).map((j) => [1220 + j * 12, canal(1220 + j * 12) + 14]),
    45,
  );
  hall(c, 1750, 0, 19, 14, 5, { s: tile, open: true, double: true });
  for (let [x, z] of [
    [1600, -244],
    [1910, -138],
  ])
    hall(c, x, z, 14, 12, 4.6, { s: tile, open: true });
  pagoda(c, 1980, 383, 7, 21, false, '超然楼');
  fleet(
    c,
    [
      [1500, 113],
      [1660, 230],
      [1870, 162],
    ],
    'rowboat',
    8,
    1.8,
    12,
  );
  for (let j = 0; j < 12; j++) lotus(c, 1510 + j * 32, 135 + Math.sin(j * 0.24) * 235, 17);
}
export function hangzhou(c) {
  for (let [x, z] of [
    [1190, -116],
    [1675, 320],
  ])
    hall(c, x, z, 14, 11, 4.3, { s: tile, open: true });
  pagoda(c, 1790, -313, 5, 24, true);
  hall(c, 1550, 156, 18, 14, 5, { open: true, s: tile, double: true });
  for (let j = -24; j <= 24; j++) {
    let z = j * 18,
      x = 1330 + 0.13 * z;
    for (let a of [-1, 1])
      if (Math.abs(z - 92) > 17 && Math.abs(z + 204) > 17) tree(c, x + a * 9, z, 'willow', 0.9);
  }
  for (let z of [92, -204]) bridge(c, 1330 + 0.13 * z, z, 40, pi / 2, 2.5, 10);
  walk(
    c,
    range(105).map((j) => {
      let z = -416 + 8 * j;
      return [1330 + 0.13 * z, 3 + 2.5 * Math.max(0, 1 - ((z - 92) / 20) ** 2, 1 - ((z + 204) / 20) ** 2), z];
    }),
    115,
  );
  for (let j = 0; j < 20; j++) if (Math.abs(1590 + j * 18 - 1780) > 20) tree(c, 1590 + j * 18, -141, 'willow');
  bridge(c, 1780, -135, 72, 0, 4, 9);
  for (let j = 0; j < 3; j++) {
    let x = 1510 + 31 * Math.cos((j * T) / 3),
      z = 30 + 31 * Math.sin((j * T) / 3),
      g = c.geo(x, z);
    pole(g, stone, x, -3, z, 0.62, 4, 0.62, 18);
    orb(g, ivory, x, 1, z, 0.79, 0.82, 0.79);
    for (let k = 0; k < 5; k++)
      orb(g, lit, x + 0.76 * Math.cos((k * T) / 5), 1, z + 0.76 * Math.sin((k * T) / 5), 0.13);
    pole(g, stone, x, 1.68, z, 0.83, 0.44, 0.18);
    orb(g, stone, x, 2.31, z, 0.22, 0.42, 0.22);
  }
  fleet(
    c,
    [
      [1450, -255],
      [1540, -46],
      [1660, 48],
      [1810, 92],
    ],
    'rowboat',
    9,
    1.4,
    10,
  );
  fleet(
    c,
    [
      [1060, 32],
      [1120, 145],
      [1210, 239],
    ],
    'rowboat',
    6,
    1.6,
    8,
  );
  for (let j = 0; j < 12; j++) lotus(c, 1490 + j * 10, 198, 11);
  for (let j = 0; j < 46; j++)
    for (let k = 0; k < 92; k++) {
      let x = 682 + j * 4.9 + 9 * Math.sin(k * 0.046),
        z = -140 + k * 3;
      tree(c, x, z, 'bush', [1.15, 0.74, 1.44]);
      if (k === 40 && j % 5 === 0) c.world.life.person(c, 'farmer', x + 2, null, z, 0, { act: ACT.work });
    }
  for (let j = 0; j < 10; j++) shop(c, 915, 157 + j * 12, pi / 2, '龙井茶舍', 10);
}
