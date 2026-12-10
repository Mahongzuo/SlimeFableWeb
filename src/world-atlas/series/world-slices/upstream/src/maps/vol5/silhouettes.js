import * as K from './kit.js';
const { box, cyl, rod, ball, ivory, iron, wood, steel, brick, glass, slate, red, white, green, gold } = K;
// Four different roof compositions and five frontage rhythms per local building programme.
// The ordinal cycles per type, independently of paint, so sparse districts also get all combinations.
export function crown(g, b, i) {
  const { w, d, h, t, home, highrise, form, s } = b,
    f = d / 2,
    k = form % 4,
    n = 2 + Math.floor(form / 4);
  if (i === 4 && highrise) {
    for (let a = 0; a < k + 1; a++) box(g, steel, (a - k / 2) * 1.8, h + 0.49, 2, 1.35, 1 + n * 0.2, 1.4);
    return;
  }
  if (highrise) {
    let twin = t === 'twins',
      W = w * (t === 'pencil' || t === 'setback' || t === 'casino' || twin ? 0.31 : 0.61),
      z = twin ? 0 : -1,
      X = twin ? w * 0.248 : 0;
    if (k === 0) K.frustum(g, steel, X, h + 0.49, z, W, d * 0.53, W * 0.46, d * 0.33, 4 + n);
    if (k === 1) {
      for (let u of [-1, 1]) box(g, s, X + u * W * 0.35, h + 0.46, z, W * 0.21, n + 3, d * 0.45);
      box(g, steel, X, h + n + 3, z, W, 0.53, d * 0.45);
    }
    if (k === 2) {
      cyl(g, glass, X, h + 0.47, z, W * 0.4, 3 + n, 12);
      cyl(g, steel, X, h + n + 3.48, z, W * 0.41, 0.24, 12);
    }
    if (k === 3) {
      for (let j = 0; j < n; j++)
        box(g, steel, X + W * ((j + 0.5) / n - 0.5), h + 0.46, z, W / n - 0.09, 3 + j * 1.65, d * 0.52);
    }
    for (let j = 0; j <= n; j++)
      box(g, i === 4 ? gold : steel, w * (j / n - 0.5) * 0.96, 0.16, f + 0.13, 0.22, Math.min(13, h * 0.24), 0.35);
    return;
  }
  const pitched = home && !['villa', 'brownstone', 'greystone', 'garage'].includes(t);
  if (pitched) {
    if (k === 0 || k === 2)
      for (let u of k === 0 ? [0] : [-1, 1]) {
        let x = u * w * 0.24;
        box(g, ivory, x, h - 0.15, f - 1.5, 2.62, 2, 3);
        box(g, glass, x, h + 0.26, f + 0.04, 1.69, 1.19, 0.11);
        box(g, ivory, x, h + 0.26, f + 0.12, 0.09, 1.2, 0.07);
        g.at(x, 0, f - 1.5, 0, () => K.gableRoof(g, 2.69, 3, h + 1.85, 1, 0.16, slate, { gable: ivory }));
      }
    if (k === 1) {
      box(g, brick, -w * 0.32, h - 1, 0, 1.5, 6, 1.2);
      box(g, ivory, -w * 0.32, h + 5, 0, 1.72, 0.21, 1.39);
    }
    if (k === 3) {
      cyl(g, s, -w * 0.27, h - 1, 0, 2.08, 4.7, 8);
      cyl(g, slate, -w * 0.27, h + 3.7, 0, 2.41, 3, 8, 0.04);
    }
  } else {
    if (k === 0) box(g, s, 0, h + 0.44, f - 0.61, w * 0.52, 1.14, 1.24);
    if (k === 1)
      for (let j = 0; j < 3; j++) box(g, ivory, 0, h + 0.43 + j * 0.52, f - 0.47, w * (0.81 - j * 0.19), 0.53, 0.86);
    if (k === 2) K.frustum(g, slate, 0, h + 0.46, 0, w * 0.8, d * 0.72, w * 0.59, d * 0.48, 2.4);
    if (k === 3) for (let u of [-1, 1]) box(g, s, u * w * 0.38, h + 0.44, f - 0.8, w * 0.21, 2, 1.53);
  }
  if (t === 'warehouse' || t === 'studio') {
    for (let j = 0; j < n; j++)
      K.frustum(g, steel, 0, h + 0.45, d * ((j + 0.5) / n - 0.5) * 0.77, w * 0.69, (d * 0.6) / n, w * 0.69, 0.18, 1.24);
  } else if (t === 'diner' || t === 'decohotel' || t === 'ribbon') {
    for (let j = 0; j < 3; j++) box(g, K.neon[i], 0, h - 0.5 + j * 0.18, f + 0.16, w + 0.21, 0.084, 0.44);
  } else if (t === 'shotgun' || t === 'craftsman' || t === 'cottage' || t === 'bungalow') {
    box(g, wood, 0, -0.19, f + 1.46, w * 0.96, 0.21, 2.81);
    box(g, ivory, 0, 3, f + 1.46, w * 0.97, 0.23, 2.87);
    for (let j = 0; j <= n; j++) {
      let x = w * 0.91 * (j / n - 0.5);
      if (Math.abs(x - w * 0.19) < 1) continue;
      box(g, ivory, x, 0, f + 2.68, 0.16, 3, 0.16);
      box(g, brick, x, 0, f + 2.68, 0.39, 0.84, 0.39);
    }
  } else {
    let style = i === 3 ? iron : i === 4 ? gold : ivory;
    for (let j = 0; j <= n; j++) box(g, style, w * 0.97 * (j / n - 0.5), h - 0.86, f + 0.14, 0.24, 0.79, 0.39);
    box(g, style, 0, h - 0.17, f + 0.19, w + 0.1, 0.16, 0.46);
  }
}
export function porch(g, b, i) {
  let { w, d, h, form, home, t } = b,
    f = d / 2,
    n = 2 + Math.floor(form / 4);
  if (home) {
    if (form % 2 === 0) {
      for (let u of [-1, 1]) {
        let x = w * 0.19 + u * 1.21;
        box(g, ivory, x, 0, f + 1.61, 0.13, 2.92, 0.13);
      }
      box(g, slate, w * 0.19, 2.89, f + 0.93, 3.12, 0.2, 1.81);
    }
    for (let j = 0; j < n; j++) {
      let x = -w * 0.43 + (j * w * 0.55) / n;
      box(g, brick, x, 0, f + 3.38, (w * 0.42) / n, 0.43, 0.58);
      ball(g, green, x, 0.49, f + 3.38, (w * 0.21) / n, 0.33, 0.32, 7);
    }
  } else if (t === 'gas') {
    for (let u of [-1, 1]) {
      box(g, red, u * 3.1, 0, f + 4, 1, 1.9, 0.52);
      box(g, ivory, u * 3.1, 1.17, f + 4.27, 0.75, 0.49, 0.1);
    }
  } else if (t === 'warehouse' || t === 'parking') {
    box(g, steel, 0, 0.04, f + 0.39, 4.77, 2.66, 0.12);
    for (let k = 0; k < 12; k++) box(g, iron, 0, 0.18 + k * 0.21, f + 0.47, 4.65, 0.027, 0.02);
  } else if (form % 4 === 3) {
    for (let u of [-1, 1]) {
      box(g, iron, u * 1.9, 0, f + 2.9, 0.07, 2.9, 0.07);
      rod(g, iron, [u * 1.9, 2.82, f + 2.9], [u * 1.9, 3.4, f + 0.4], 0.049);
    }
    box(g, K.neon[i], 0, 2.76, f + 1.95, 4.12, 0.16, 2.2);
  }
}
