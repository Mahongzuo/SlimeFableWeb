export * from '../vol4/kit.js';
import { paint, box, rod, cyl, iron, steel, signBoard, ivory, glass, wood, gold, white, ball, M } from '../vol4/kit.js';
export const asphalt = paint('#45484e', M.ASPHALT),
  cement = paint('#bcb6a8', M.CONCRETE),
  amber = paint('#ffc458', 55),
  pink = paint('#ff397d', 55),
  cyan = paint('#38cfee', 55),
  orange = paint('#b73924', M.METAL),
  green = paint('#347160'),
  blueGlass = paint('#588398', 51),
  bronze = paint('#866546', 51),
  sand = paint('#d3b384', 50),
  copper = paint('#69a798', M.METAL);
export const neon = [amber, cyan, pink, amber, pink, amber, amber, cyan];
export function sign(c, g, s, x, y, z, w, h, e = 0.28) {
  signBoard(g, c.world.atlas[s], x, y, z, w, h, { emissive: e });
}
export function frustum(g, s, x, y, z, w, d, W, D, h) {
  let p = (a, b, Y) =>
      [
        [-a, Y, b],
        [a, Y, b],
        [a, Y, -b],
        [-a, Y, -b],
      ].map(([u, v, t]) => [x + u * 0.5, y + v, z + t * 0.5]),
    a = p(w, d, 0),
    b = p(W, D, h);
  g.style(s);
  for (let j = 0; j < 4; j++) {
    let k = (j + 1) % 4;
    g.quad(a[j], a[k], b[k], b[j]);
  }
  g.quad(...b);
}
export function wheel(c, x, y, z, r) {
  let g = c.geo(x, z);
  for (let s of [-1, 1])
    for (let a of [-1, 1]) rod(g, steel, [x + a * r * 0.45, y, z + s * 6], [x, y + r + 4, z + s * 2], 0.74);
  let root = c.node(x, y + r + 4, z),
    rim = c.node(0, 0, 0, 0, root),
    pods = [];
  let q = new g.constructor();
  for (let j = 0; j < 36; j++) {
    let a = (j * Math.PI) / 18,
      b = a + Math.PI / 18,
      p = (t, d) => [r * Math.cos(t), r * Math.sin(t), d];
    for (let d of [-1, 1]) {
      rod(q, d > 0 ? pink : cyan, p(a, d), p(b, d), 0.29);
      rod(q, steel, [0, 0, 0], p(a, d), 0.08);
    }
    if (j % 2 === 0) {
      let h = new g.constructor();
      box(h, glass, 0, -1, 0, 2.7, 2, 3.2);
      box(h, ivory, 0, 1, 0, 3, 0.26, 3.4);
      let m = c.mesh(h, { parent: rim });
      m.position.set(...p(a, 0));
      pods.push(m);
    }
  }
  c.mesh(q, { parent: rim });
  c.on((t) => {
    rim.rotation.z = t * 0.048;
    for (let m of pods) m.rotation.z = -rim.rotation.z;
  });
}
export function mast(g, x, y, z, h) {
  cyl(g, steel, x, y, z, 1, h, 10, 0.13);
  ball(g, pink, x, y + h, z, 0.44);
}
export function poolDeck(g, x, y, z, w, d) {
  box(g, wood, x, y - 0.32, z, w + 3, 0.32, d + 3);
  box(g, ivory, x, y, z, w + 0.5, 0.23, d + 0.5);
  box(g, paint('#17bad2', M.WATER), x, y + 0.21, z, w, 0.045, d);
  for (let k = -2; k <= 2; k++) {
    box(g, wood, x + k * 2, y, z + d / 2 + 1, 1.53, 0.24, 0.64);
    box(g, white, x + k * 2, y + 0.24, z + d / 2 + 1, 1.5, 0.11, 0.62);
  }
}
export function rail(g, x, y, z, w, h = 1, s = iron) {
  box(g, s, x, y + h, z, w, 0.07, 0.065);
  for (let j = 0, n = Math.ceil(w / 0.32); j <= n; j++) box(g, s, x + w * (j / n - 0.5), y, z, 0.031, h, 0.032);
}
export function steps(g, x, y, z, w, h, run, s = cement) {
  let n = Math.ceil(h / 0.18);
  for (let j = 0; j < n; j++) box(g, s, x, y - 0.07, z + ((j + 0.5) * run) / n, w, 0.07 + h * (1 - j / n), run / n);
}
