import { envelope, tower, rooftop } from './skyline.js';
import { zoning } from './zoning.js';
import { reserve, streetAt } from './plan.js';
import { complex } from './vegas.js';
import { crown, porch } from './silhouettes.js';
import { extras } from './quarters.js';
import { frontage, furniture } from './street.js';
import * as K from './kit.js';
import { shops } from './lettering.js';
import {
  canyonDistance,
  approachDistance,
  node,
  sites,
  shore,
  grade,
  nearest,
  inside,
  entrances,
  clamp,
} from './plan.js';
import { rng } from '../../lib/math.js';
import { rock } from '../../world/countries/common.js';
const {
  box,
  cyl,
  rod,
  ball,
  paint,
  ivory,
  white,
  iron,
  steel,
  wood,
  cement,
  brick,
  amber,
  glass,
  slate,
  gold,
  red,
  sign,
  rail,
  neon,
  green,
} = K;
// Regional building programs combine massing, frontage, roof, use and setbacks.
export const types = [
  'brownstone loft tenement castiron deco setback curtain pencil warehouse diner',
  'greystone courtyard warehouse loft cross tower setback twins parking diner',
  'decohotel ribbon villa hacienda resort curtain condo motel gallery bungalow',
  'gallery shotgun creole mansion courtyard cottage warehouse jazz hotel porch',
  'motel casino hotel curtain parking ranch diner gas warehouse condo',
  'bungalow ranch villa courtyard studio motel curtain office gas hacienda',
  'painted bay turret cottage garage loft pagoda curtain warehouse gable',
  'craftsman gable lodge warehouse loft curtain twins office cabin bay',
].map((s) => s.split(' '));
const colors = [
  '914a35 b27c54 c2ac88 673d35 9d8673',
  'aa835d b25f3c 907664 d9cbb5 735449',
  'f9b9bc b3e1d4 ffd390 f7eee2 8fcbd5',
  'e2c16b b6cda3 d57c67 f4d8ac 9bb4c1',
  'cfaa81 e2c693 b67149 d7b7a1 f4d3ae',
  'ebd5ad f1e2c8 b58d6c b6c4bc d99a76',
  'b6c6ca e3b285 cba6b9 a3bda7 e3d3a2',
  '825849 858f8b 977e62 b6a895 566972',
].map((s) => s.split(' '));
const high = 'tower pencil curtain setback twins cross resort condo office casino'.split(' '),
  homes =
    'painted bay turret cottage garage gable craftsman lodge cabin bungalow ranch hacienda villa shotgun mansion porch brownstone greystone'.split(
      ' ',
    );
const trees = [
  'broad maple broad2',
  'broad2 maple broad',
  'coconut datepalm jungle',
  'broad mango cypress',
  'datepalm juniper acacia',
  'datepalm eucalypt coconut',
  'cypress broad2 eucalypt',
  'cedar cedar2 broad',
].map((s) => s.split(' '));
function tree(c, x, z, s = 1, street = false) {
  let r = c.rng,
    i = c.i,
    k = trees[i][street && [2, 4, 5].includes(i) ? 0 : Math.floor(r() * 3)],
    y = c.h(x, z);
  if (y < 0.6 || (!street && nearest(i, x, z).d < 14)) return;
  c.add(k, x, y - 0.24, z, r() * 6, (0.76 + r() * 0.49) * s);
  if (street) c.cyl(x, z, 0.24, y + 4);
}
function mass(c, g, b) {
  let { w, d, h, t, s, v, home, highrise } = b,
    i = c.i,
    f = d / 2;
  if (highrise && i !== 4) {
    box(g, cement, 0, -8, 0, w - 0.08, 8, d - 0.08);
    tower(g, i, w, d, h, v);
    return;
  }
  crown(g, b, i);
  const cap = home ? ivory : steel;
  box(g, cement, 0, -7, 0, w - 0.1, 7.06, d - 0.1);
  if (highrise) {
    let H = Math.min(13, h * 0.24),
      a = t === 'pencil' ? 0.48 : 0.82;
    box(g, s, 0, 0, 0, w, H, d);
    box(g, cap, 0, H, 0, w + 0.3, 0.48, d + 0.3);
    if (t === 'twins') {
      for (let u of [-1, 1]) box(g, s, u * w * 0.248, H + 0.48, 0, w * 0.4, h * (u < 0 ? 0.78 : 1) - H, d * 0.8);
    } else if (t === 'setback' || t === 'casino') {
      for (let j = 0; j < 4; j++)
        box(g, s, 0, H + 0.48 + (j * (h - H)) / 4, 0, w * (0.91 - 0.14 * j), (h - H) / 4, d * (0.95 - 0.14 * j));
    } else {
      box(g, s, 0, H + 0.48, 0, w * a, h - H, d * 0.81);
      if (t === 'cross')
        for (let z of [-1, 1])
          for (let j = 0; j < 4; j++)
            for (let u of [-1, 1])
              rod(
                g,
                iron,
                [(u * w * a) / 2, H + (j * (h - H)) / 4, z * d * 0.41],
                [(-u * w * a) / 2, H + ((j + 1) * (h - H)) / 4, z * d * 0.41],
                0.38,
              );
      if (['condo', 'resort'].includes(t))
        for (let y = H + 3; y < h; y += 3.8) box(g, white, 0, y, 0, w * a + 2, 0.3, d * 0.85);
      if (t === 'office' || t === 'tower') box(g, neon[i], 0, h + 0.49, 0, w * a + 0.12, 0.5, d * 0.81 + 0.1);
    }
    box(g, slate, t === 'twins' ? w * 0.248 : 0, h + 0.42, 0, w * 0.21, 2.5, d * 0.22);
  } else {
    box(g, s, 0, 0, 0, w, h, d);
    if (home && !['villa', 'brownstone', 'greystone', 'garage'].includes(t)) {
      if (['mansion', 'ranch', 'hacienda', 'porch'].includes(t))
        K.hipRoof(g, w, d, h, 2 + (v % 3), 0.46, i === 5 || i === 2 || i === 4 ? red : slate, { seg: 1, steps: 1 });
      else K.gableRoof(g, w, d, h, 2 + (v % 4), 0.35, slate, { gable: ivory });
      box(g, brick, w * 0.29, h - 1, -d * 0.21, 0.94, 4.2, 0.96);
    } else {
      box(g, cap, 0, h, 0, w + 0.42, 0.33, d + 0.42);
      box(g, slate, 0, h + 0.33, 0, w - 0.5, 0.12, d - 0.5);
      if (i === 0 || (i === 1 && h > 12)) rooftop(g, w - 0.7, d - 0.7, h + 0.46, v, i === 0 && v % 3 === 0);
      else box(g, steel, w * 0.19, h + 0.45, 0, 2 + (v % 3), 1.27, 2);
    }
    if (['painted', 'bay', 'turret', 'greystone'].includes(t)) {
      let x = -w * 0.22;
      box(g, s, x, 0.2, f, w * 0.36, h - 0.21, 2.9);
      for (let y = 3.2; y < h; y += 3.34) box(g, ivory, x, y, f + 1.02, w * 0.37, 0.23, 1.1);
      cyl(g, slate, x, h, f, w * 0.25, 3.3, 6, 0.07);
      if (t === 'turret') K.mast(g, x, h + 3, f, 2);
    }
    if (['gallery', 'creole', 'jazz', 'motel', 'porch', 'mansion', 'decohotel', 'ribbon', 'hotel'].includes(t)) {
      for (let y = 3.33; y <= h + 0.1; y += 3.34) {
        box(g, cap, 0, y, f + 1, w, 0.19, 2.2);
        for (let x = -w / 2 + 0.25; x < w / 2; x += 4)
          box(g, i === 3 ? iron : ivory, x, y - 3.34, f + 1.94, 0.15, 3.34, 0.15);
        if (i === 2 || i === 4) box(g, neon[i], 0, y + 0.09, f + 2.12, w, 0.09, 0.07);
      }
    }
    if (t === 'villa' || t === 'hacienda') {
      box(g, s, -w * 0.28, h, 0, w * 0.44, 3.5, d * 0.88);
      box(g, white, -w * 0.28, h + 3.5, 0, w * 0.49, 0.28, d * 0.94);
      K.poolDeck(g, 0, 0.15, -f - 5, w * 0.63, 5);
    }
    if (t === 'courtyard' || t === 'studio')
      for (let u of [-1, 1]) box(g, s, u * w * 0.4, 0, -f - 3, w * 0.19, h * 0.65, 6);
    if (t === 'warehouse' || t === 'loft')
      for (let u of [-1, 1]) box(g, brick, u * w * 0.46, 0, f, 0.45, h + 0.16, 0.48);
    if (t === 'pagoda') for (let y = 4; y < h; y += 4) box(g, green, 0, y, f + 0.7, w + 1, 0.32, 1.8);
    if (t === 'gas') {
      box(g, white, 0, 4, f + 3, w, 0.4, 5);
      for (let u of [-1, 1]) box(g, red, u * w * 0.36, 0, f + 3, 0.36, 4, 0.36);
    }
    if (t === 'parking') for (let y = 3; y < h; y += 3) box(g, cement, 0, y, 0, w + 0.7, 0.38, d + 0.7);
    if (['tenement', 'castiron', 'brownstone', 'deco'].includes(t) && v % 2) {
      cyl(g, iron, 0, h + 0.4, 0, 1.55, 2, 8);
      cyl(g, wood, 0, h + 2.4, 0, 2.1, 4);
      cyl(g, slate, 0, h + 6.4, 0, 2.26, 1.4, 12, 0.05);
    }
  }
}
function detail(c, g, b) {
  frontage(c, g, b);
  porch(g, b, c.i);
  const { w, d, h, t, v, home, highrise } = b,
    i = c.i,
    f = d / 2,
    trim = i === 3 ? iron : ivory;
  let door = home ? w * 0.19 : 0;
  box(g, home ? wood : glass, door, 0.02, f + 0.065, 1.55, 2.62, 0.16);
  for (let u of [-1, 1]) box(g, trim, door + u * 0.85, 0, f + 0.08, 0.13, 2.76, 0.21);
  box(g, trim, door, 2.7, f + 0.18, 2.12, 0.17, 0.58);
  ball(g, gold, door + 0.56, 1, f + 0.17, 0.06);
  if (home) {
    K.steps(g, door, -0.68, f + 0.2, 2, 0.72, 1.6);
    for (let u of [-1, 1]) K.bloom(g, door + u * 1.46, 0.03, f + 0.52, v % 3);
    if (['garage', 'ranch', 'villa', 'bungalow'].includes(t)) {
      box(g, ivory, -w * 0.26, 0.05, f + 0.06, 4.6, 2.62, 0.14);
      for (let y = 0.3; y < 2.6; y += 0.42) box(g, steel, -w * 0.26, y, f + 0.14, 4.6, 0.036, 0.04);
    }
  } else {
    const name = shops[i][v % 6];
    for (let u of [-1, 1]) {
      let x = u * w * 0.26;
      box(g, glass, x, 0.18, f + 0.06, w * 0.39, 2.38, 0.14);
      for (let j = -2; j <= 2; j++) box(g, trim, x + j * w * 0.092, 0.16, f + 0.17, 0.07, 2.43, 0.08);
      for (let j = -2; j < 3; j++)
        box(
          g,
          [wood, amber, K.ruby, green][(j + v + 2) % 4],
          x + j * 0.51,
          0.32,
          f + 0.15,
          0.28,
          0.3 + ((j + 3) % 3) * 0.14,
          0.12,
        );
    }
    sign(c, g, name, 0, 3.04, f + 0.26, Math.min(w * 0.83, 10), 0.83, 0.18);
    for (let j = 0; j < 10; j++)
      box(
        g,
        j % 2 ? ivory : [K.ruby, green, K.blue][v % 3],
        (j - 4.5) * w * 0.086,
        2.56,
        f + 0.86,
        w * 0.086,
        0.16,
        1.59,
      );
    if (v % 3 === 0) K.cafe(g, -w * 0.26, 0.02, f + 2.95, v % 3);
    if (v % 4 === 0) g.at(w * 0.38, 0, f + 2, 0, () => K.bench(g));
  }
  if (!highrise) {
    for (let y = 3.34; y < h - 0.4; y += 3.34) {
      if (['gallery', 'creole', 'jazz', 'motel', 'hotel', 'decohotel', 'ribbon'].includes(t)) {
        rail(g, 0, y + 0.19, f + 2.03, w, 1, trim);
        if (i === 3) for (let x = -w * 0.4; x < w * 0.45; x += 4.4) K.bloom(g, x, y + 0.22, f + 1.7, v % 3);
      } else if (i === 0 || i === 1) {
        box(g, iron, -w * 0.21, y, f + 0.76, 3.5, 0.12, 1.5);
        rail(g, -w * 0.21, y + 0.12, f + 1.46, 3.45);
        for (let u of [-1, 1])
          rod(g, iron, [-w * 0.21 + u * 0.39, y, f + 1.25], [-w * 0.21 + u * 0.39, y + 3.34, f + 1.25], 0.034);
        for (let k = 0; k < 10; k++) box(g, iron, -w * 0.21, y + 0.33 * k, f + 1.25, 0.83, 0.034, 0.04);
      } else box(g, trim, 0, y, f + 0.085, w, 0.12, 0.22);
    }
  }
  if (v % 4 === 1) {
    cyl(g, iron, w * 0.38, -0.18, f + 2, 0.23, 0.81, 9);
    cyl(g, K.ruby, w * 0.38, 0.62, f + 2, 0.26, 0.15, 9);
  }
}
export const lots = Array.from({ length: 8 }, () => []);
export function city(c) {
  furniture(c);
  let i = c.i,
    r = rng(5241 + i),
    tiles = new Map(),
    ordinal = Array(10).fill(0);
  for (let j = 0; j < 11; j++)
    for (let k = 0; k < 8; k++) {
      if (sites[i].some((p) => p.j === j && p.k === k) || reserve(i, j, k)) continue;
      if (i === 4 && complex(c, j, k)) continue;
      const corners = [
        [j, k],
        [j + 1, k],
        [j + 1, k + 1],
        [j, k + 1],
      ].map((p) => node(i, ...p));
      const [palette, peak] = zoning(i, j, k);
      for (let side = 0; side < 4; side++) {
        if (!streetAt(i, j + Number(side === 1), k + Number(side === 2), side % 2 === 0)) continue;
        let [x, z] = corners[side],
          [X, Z] = corners[(side + 1) % 4],
          a = Math.atan2(Z - z, X - x),
          yaw = Math.PI - a,
          L = Math.hypot(X - x, Z - z),
          u = (X - x) / L,
          v = (Z - z) / L;
        let lo = side % 2 ? 42 : 15,
          hi = L - lo,
          n = Math.max(
            1,
            Math.round((hi - lo) / (envelope(i, j, k) > 75 ? 31 : i === 0 || i === 3 || i === 6 ? 19 : 27)),
          ),
          last = -1;
        for (let l = 0; l < n; l++) {
          let tIndex = Number(palette[Math.floor(r() * palette.length)]),
            central = peak > 0.32;
          if (tIndex === last && i !== 4) tIndex = Number(palette[(l + j + k + side) % palette.length]);
          if (tIndex === last && i === 4) tIndex = (tIndex + 1) % 10;
          last = tIndex;
          let t = types[i][tIndex],
            home = homes.includes(t),
            highrise = high.includes(t),
            V = Math.floor(r() * 120),
            w = (hi - lo) / n - (home ? 2.3 : 0.65) - r() * 1.3,
            d = 14 + r() * 5 + (i !== 4 && envelope(i, j, k) > 60 ? 5 : 0),
            along = lo + ((l + 0.5) * (hi - lo)) / n,
            back = 15.5 + d / 2 + (home ? 2 : 0) + r() * 1.1;
          let A = x + u * along - v * back,
            D = z + v * along + u * back;
          if (
            nearest(i, A, D).d < Math.min(23, 11 + w * 0.42) ||
            nearest(i, A + v * back, D - u * back).d > 4 ||
            !inside(A, D, 25) ||
            shore(i, A, D) < 28 ||
            Math.hypot(A - 2696, D + 40) < 25 ||
            Math.hypot(A - 2647, D + 48) < 28
          )
            continue;
          let y = grade(i, A + (v * d) / 2, D - (u * d) / 2),
            h =
              3.34 *
              (highrise ? (central ? 12 + Math.floor(r() * 27) : 6 + (V % 10)) : home ? 1 + (V % 3) : 2 + (V % 4));
          if (i !== 4) {
            if (highrise) h = 3.34 * Math.round(5 + peak * (14 + 31 * r()));
            else if (i === 0) h = 3.34 * (k >= 5 ? 2 + (V % 3) : 4 + (V % 6));
            else if (i === 3) h = 3.34 * (home ? 1 + (V % 2) : 2 + (V % 2));
            else if (i === 5 && k < 6) h = 3.34 * (1 + (V % (home ? 2 : 3)));
            else if (i === 6 && home) h = 3.34 * (2 + (V % 2));
            else if (i === 7 && j > 6) h = 3.34 * (1 + (V % 2));
            if (Math.abs(c.h(A, D) - y) > 5.7) continue;
          }
          const limit = envelope(i, j, k);
          if (i !== 4 && limit > 63 && V % 5 !== 0 && (i !== 3 || j >= 7)) {
            home = false;
            highrise = true;
          }
          if (i !== 4 && limit > 34) {
            const f = V / 120;
            if (!home && (highrise || i === 0 || (limit > 80 && V % 5 < 3))) {
              highrise = highrise || V % 4 !== 0;
              h = highrise ? Math.round((22 + limit * (0.22 + 0.76 * f * f)) / 3.65) * 3.65 : 22 + 3.34 * (V % 12);
            }
          }
          if (i === 4 && highrise) h = 3.34 * (3 + (V % 6));
          let s = paint(
            highrise ? ['#56839c', '#40607d', '#7899a7', '#876c58'][V % 4] : '#' + colors[i][V % 5],
            highrise ? 51 : home ? 52 : i === 2 ? 53 : 50,
          );
          s.p = (V % 6) / 5;
          let b = { form: (ordinal[tIndex]++ * 7) % 20, x: A, z: D, y, w, d, yaw, h, t, s, v: V, home, highrise };
          lots[i].push(b);
          let g = c.geo(A, D);
          g.at(A, y, D, yaw, () => mass(c, g, b));
          c.block(A, D, w / 2, d / 2, yaw, y + h + (highrise ? 7 : 2));
          let key = Math.floor(A / 128) + ',' + Math.floor(D / 128);
          if (!tiles.has(key)) tiles.set(key, { x: A, z: D, list: [] });
          tiles.get(key).list.push(b);
          if (l % 2 === 0) tree(c, x + u * along - v * 10.3, z + v * along + u * 10.3, 0.83, true);
        }
      }
      let x = (corners[0][0] + corners[2][0]) / 2,
        z = (corners[0][1] + corners[2][1]) / 2;
      if (shore(i, x, z) < 25 || nearest(i, x, z).d < 29) continue;
      // Keep service courts free for the inner wings built by regions().
      for (let l = 0; l < (i === 3 ? 31 : i === 7 ? 24 : 10); l++) {
        const X = x + r() * 36 - 18,
          Z = z + r() * 31 - 15,
          s = 0.78 + r() * 0.52;
        if (
          envelope(i, j, k) < 35 &&
          !(
            (i === 0 && k < 5) ||
            (i === 1 && j >= 3 && j < 7 && k < 5) ||
            (i === 5 && k === 7 && j > 3 && j < 9) ||
            (i === 7 && j < 6 && k >= 2 && k < 5)
          )
        )
          tree(c, X, Z, s);
      }
    }
  // Keep the permanent skyline lightweight. Only nearby blocks own full storefront meshes.
  c.on((t, cam, off) => {
    let x = cam.position.x * c.c - c.s * cam.position.z - off,
      z = cam.position.x * c.s + cam.position.z * c.c;
    const ahead = c.world.prefetch;
    const dx = ahead ? ahead.x * c.c - c.s * ahead.z : 0,
      dz = ahead ? ahead.x * c.s + c.c * ahead.z : 0;
    let prepared = false;
    for (let q of tiles.values()) {
      let d = Math.hypot(q.x - x, q.z - z, cam.position.y * 0.6);
      const soon = ahead && !prepared && Math.hypot(q.x - x - dx, q.z - z - dz, cam.position.y * 0.6) < 255;
      if ((d < 255 || soon) && !q.mesh) {
        if (d >= 255) prepared = true;
        let g = new K.Geo();
        for (let b of q.list) g.at(b.x, b.y, b.z, b.yaw, () => detail(c, g, b));
        q.mesh = c.mesh(g, { shadow: 3, name: 'frontage' });
      }
      if (d > 405 && q.mesh) {
        let m = q.mesh;
        m.removeFromParent();
        m.geometry.dispose();
        let a = c.world.shadows.casters,
          j = a.indexOf(m);
        if (j >= 0) a.splice(j, 1);
        q.mesh = null;
      }
      if (q.mesh) q.mesh.visible = d < 255;
    }
  });
}
export function wild(c) {
  let i = c.i,
    r = c.rng;
  for (let j = 0; j < 30000; j++) {
    let x = 100 + r() * 3390,
      z = (r() - 0.5) * 2880;
    if (i === 4 && x > 2860 && Math.abs(z + 774) < 110) continue;
    if (i === 5 && canyonDistance(x, z) < 16) continue;
    if (
      !inside(x, z, 8) ||
      (x > 1360 && x < 3195 && Math.abs(z) < 605 && nearest(i, x, z).d < 97) ||
      approachDistance(i, x, z) < 23
    )
      continue;
    let y = c.h(x, z);
    if (
      y < 1 ||
      y > 350 ||
      extras[i].some((p) => Math.abs(x - p.x) < 19 && Math.abs(z - p.z) < 19) ||
      sites[i].some((p) => Math.hypot(p.x - x, p.z - z) < 69)
    )
      continue;
    if (nearest(i, x, z).d < 17 || lots[i].some((p) => Math.abs(x - p.x) < 23 && Math.abs(z - p.z) < 23)) continue;
    if (i === 4 || y > 160 || r() < 0.18) {
      rock(c, x, z, 1 + r() ** 3 * 9, i === 4 ? [0.36, 0.12, 0.052] : [0.17, 0.16, 0.14]);
      if (i === 4 && r() < 0.86) continue;
    }
    if (i === 5 && r() < 0.64) continue;
    tree(c, x, z, 0.54 + r() * (i === 7 ? 2.28 : i === 3 ? 1.54 : 1.02));
  }
}
