import * as K from './kit.js';
import * as T from 'three';
const { box, ball, cyl, iron, steel, glass, white, amber, paint } = K;
export const models = [
  '轿车',
  '肌肉车',
  '敞篷车',
  'SUV',
  '皮卡',
  '经典车',
  '出租车',
  '厢式货车',
  '公交车',
  '校车',
  '房车',
  '货运卡车',
];
const colors = [
  '#789da8',
  '#a13d31',
  '#f2e3b3',
  '#293d52',
  '#6a7e72',
  '#6bcdc4',
  '#ffc022',
  '#e6dfd2',
  '#428d9d',
  '#f8b12f',
  '#fff5ce',
  '#a34236',
];
const tire = paint('#181a21', K.M.RUBBER),
  tail = paint('#ff1605', 55),
  head = paint('#fff5c9', 55);
export function car(k, rolling = false) {
  let g = new K.Geo(),
    s = paint(colors[k], K.M.METAL),
    L = [4.5, 4.8, 4.4, 4.8, 5.3, 5.2, 4.8, 5.6, 10, 8.3, 6.5, 9][k],
    W = k >= 8 ? 2.42 : 1.91,
    H = [1.48, 1.39, 1.28, 1.84, 1.8, 1.49, 1.52, 2.3, 3, 2.9, 3, 3.5][k],
    f = L / 2,
    r = k >= 8 ? 0.47 : 0.33;
  g.style(s);
  g.rbox(0, 0.32, 0, W, 0.63, L, 0.14);
  let d = k >= 7 ? L - 0.48 : k === 4 ? 1.95 : L * 0.52,
    z = k === 4 ? 0.66 : k >= 7 ? -0.11 : -0.19;
  if (k === 2) {
    K.frustum(g, glass, 0, 0.94, z + d * 0.43, W - 0.1, 0.16, W - 0.32, 0.11, H - 0.97);
    box(g, iron, 0, 0.956, z, W - 0.24, 0.06, d * 0.71);
    for (let side of [-1, 1]) {
      box(g, iron, side * 0.43, 1, z - 0.24, 0.57, 0.43, 0.18);
      box(g, s, side * 0.43, 1.4, z - 0.24, 0.36, 0.15, 0.17);
    }
    box(g, iron, 0, 1.06, z + 0.78, 1.58, 0.17, 0.26);
  } else K.frustum(g, glass, 0, 0.94, z, W - 0.1, d, W - 0.32, d - (k >= 7 ? 0.12 : 0.76), H - 0.97);
  if (k !== 2) box(g, s, 0, H - 0.04, z, W - 0.25, 0.095, d - (k >= 7 ? 0.08 : 0.7));
  for (let u of [-1, 1]) {
    box(g, steel, 0, 0.37, u * f, W * 0.94, 0.1, 0.06);
    box(g, head, u * W * 0.33, 0.7, f, 0.39, 0.15, 0.06);
    box(g, tail, u * W * 0.33, 0.67, -f, 0.38, 0.14, 0.06);
    box(g, s, u * (W / 2 + 0.055), 1.06, z + d * 0.32, 0.21, 0.12, 0.18);
    box(g, iron, u * 0.44, 0.74, 0.04, 0.51, 0.46, 0.4);
    for (let j = 0; j < (k >= 8 ? 8 : 2); j++)
      box(g, s, u * (W / 2 - 0.09), 0.95, z + d * (j / (k >= 8 ? 8 : 2) - 0.39), 0.071, H - 0.95, 0.075);
  }
  box(g, iron, 0, 0.54, f + 0.01, 0.68, 0.22, 0.055);
  box(g, white, 0, 0.55, -f - 0.02, 0.39, 0.13, 0.03);
  if (k === 6) box(g, amber, 0, H + 0.05, 0, 0.49, 0.19, 0.25);
  if (k === 4) box(g, iron, 0, 0.951, -1.55, 1.65, 0.035, 1.79);
  if (k === 1 || k === 5) for (let u of [-1, 1]) box(g, white, u * 0.22, 0.957, f - 0.47, 0.17, 0.012, 0.7);
  if (k === 7 || k === 10 || k === 11) box(g, k === 11 ? steel : s, 0, 0.9, -L * 0.17, W, H - 0.77, L * 0.65);
  if (k === 8 || k === 9) box(g, s, 0, 0.92, 0, W, 0.54, L - 0.06);
  let wheels = [];
  for (let u of [-1, 1])
    for (let v of [-1, 1]) {
      let q = rolling ? new K.Geo() : g,
        x = u * W * 0.47,
        z = v * L * 0.328;
      q.at(
        rolling ? 0 : x,
        rolling ? 0 : r,
        rolling ? 0 : z,
        0,
        () => {
          cyl(q, tire, 0, -0.135, 0, r, 0.27, 14);
          cyl(q, steel, 0, -0.15, 0, r * 0.63, 0.3, 12);
          box(q, iron, 0, -0.154, 0, r * 0.95, 0.308, 0.05);
        },
        1,
        0,
        Math.PI / 2,
      );
      if (rolling) wheels.push({ q, x, z, r });
    }
  return { g, wheels };
}
export function playerCar(c, k) {
  let root = new T.Group();
  c.world.scene.add(root);
  let { g, wheels } = car(k, true);
  c.mesh(g, { parent: root });
  for (let w of wheels) {
    w.m = c.mesh(w.q, { parent: root });
    w.m.position.set(w.x, w.r, w.z);
    w.m.rotation.order = 'YXZ';
  }
  root.visible = false;
  return { root, wheels, k };
}
export function person(c) {
  let root = new T.Group();
  c.world.scene.add(root);
  root.visible = false;
  let jacket = paint('#207f89'),
    jeans = paint('#293447'),
    skin = paint('#ae7653'),
    g = new K.Geo();
  g.style(jacket);
  g.rbox(0, 0.83, 0, 0.46, 0.62, 0.29, 0.095);
  ball(g, skin, 0, 1.6, 0, 0.15, 0.19, 0.145);
  ball(g, iron, 0, 1.72, -0.025, 0.16, 0.12, 0.16);
  box(g, iron, 0, 1.745, 0.135, 0.3, 0.03, 0.19);
  box(g, jeans, 0, 1, -0.18, 0.31, 0.39, 0.17);
  box(g, amber, 0, 1.23, -0.272, 0.17, 0.012, 0.01);
  c.mesh(g, { parent: root });
  let limbs = [];
  for (let u of [-1, 1])
    for (let arm of [false, true]) {
      let q = new K.Geo();
      box(q, arm ? jacket : jeans, 0, arm ? -0.53 : -0.75, 0, arm ? 0.12 : 0.17, arm ? 0.55 : 0.78, 0.16);
      box(q, arm ? skin : iron, 0, arm ? -0.62 : -0.84, 0.04, 0.15, 0.12, arm ? 0.16 : 0.26);
      let m = c.mesh(q, { parent: root });
      m.position.set(u * (arm ? 0.275 : 0.12), arm ? 1.39 : 0.86, 0);
      limbs.push({ m, u: arm ? -u : u });
    }
  return {
    root,
    animate: (t, v, seconds = 0) => {
      root.position.y += 0.009 * (1 - v) * Math.sin(seconds * 2.1) + v * 0.035 * Math.abs(Math.sin(t));
      for (let l of limbs) l.m.rotation.x = l.u * Math.sin(t) * v * 0.68;
    },
  };
}
