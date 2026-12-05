import * as T from 'three';
import type { Entry } from './species';
const shapes = {
  orb: new T.SphereGeometry(1, 14, 10),
  gem: new T.OctahedronGeometry(1),
  cone: new T.ConeGeometry(1, 2, 7),
  box: new T.BoxGeometry(2, 2, 2),
  ring: new T.TorusGeometry(1, 0.095, 6, 26),
  rod: new T.CylinderGeometry(1, 1, 2, 9),
};
export function part(
  parent: any,
  shape: keyof typeof shapes,
  color: any,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
  glow = 0,
) {
  const mesh = new T.Mesh(
    shapes[shape],
    new T.MeshStandardMaterial({ color, roughness: 0.49, emissive: color, emissiveIntensity: glow }),
  );
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}
export function disposePieces(root: any) {
  root.traverse((o) => {
    if (o.isMesh) {
      o.material?.map?.dispose();
      if (!Object.values(shapes).includes(o.geometry)) o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    }
  });
  root.removeFromParent();
}
export function specimen(e: Entry) {
  const root = new T.Group(),
    b = new T.Group();
  root.add(b);
  const i = e.index,
    f = e.family,
    u = (i * 0.381966 + f * 0.07) % 1,
    c = new T.Color().setHSL(u, 0.65, 0.52),
    a = new T.Color().setHSL((u + 0.14) % 1, 0.82, 0.72),
    gold = 0xffdb88,
    ivory = 0xfff4cf,
    dark = 0x202236;
  const eyes: any[] = [],
    feet: any[] = [],
    wings: any[] = [];
  function radial(n: number, fn: (arm: any, j: number) => void) {
    for (let j = 0; j < n; j++) {
      const arm = new T.Group();
      arm.rotation.y = (j * 6.283) / n;
      b.add(arm);
      fn(arm, j);
    }
  }
  const count = 3 + (i % 6);
  if (f < 10) {
    const ring = (r: number, y: number) => {
      const m = part(b, 'ring', gold, 0, y, 0, r, r, r, 0.27);
      m.rotation.x = 1.15;
      m.rotation.y = u;
      return m;
    };
    switch (f) {
      case 0:
      case 7:
      case 1:
        part(b, f === 1 ? 'gem' : 'rod', f === 1 ? 0x685569 : c, 0, 0.12, 0, 0.34, 0.18, 0.34);
        radial(count, (p, j) => {
          const s = part(
            p,
            f === 7 ? 'cone' : 'gem',
            j % 2 ? a : c,
            0.19,
            0.32,
            0,
            0.12,
            0.22 + 0.22 * Math.sin(j + u) ** 2,
            0.12,
            0.26,
          );
          s.rotation.z = -0.43;
        });
        part(b, 'gem', a, 0, 0.49, 0, 0.19, 0.49, 0.18, 0.38);
        if (f === 1) ring(0.4, 0.28);
        break;
      case 2:
      case 3:
      case 4:
      case 6:
        part(b, 'rod', 0x59927c, 0, 0.28, 0, 0.056, 0.32, 0.056);
        radial(count, (p, j) => {
          const m = part(
            p,
            f === 6 ? 'rod' : 'orb',
            j % 2 ? a : c,
            0.18,
            f === 2 ? 0.46 : 0.22,
            0,
            0.21,
            0.065,
            0.09,
            0.16,
          );
          m.rotation.z = 0.56 + u * 0.52;
          if (f === 6) part(p, 'orb', a, 0.31, 0.44, 0, 0.08);
        });
        part(
          b,
          'orb',
          f === 2 ? gold : c,
          0,
          0.58,
          0,
          f === 3 ? 0.42 : 0.21,
          f === 4 ? 0.31 : 0.17,
          f === 3 ? 0.42 : 0.21,
          0.26,
        );
        if (f === 3 || f === 4) radial(count, (p) => part(p, 'orb', ivory, 0.19, 0.729, 0, 0.034, 0.025, 0.034, 0.52));
        break;
      default:
        part(b, f === 8 ? 'box' : 'orb', c, 0, 0.51, 0, 0.19, 0.25, 0.19, 0.44);
        ring(0.38, 0.51);
        if (f === 9) ring(0.51, 0.55).rotation.x = -0.55;
        radial(count, (p) => part(p, f === 8 ? 'box' : 'gem', a, 0.38, 0.53, 0, 0.046, 0.105, 0.046, 0.55));
        break;
    }
    b.scale.set(1 + u * 0.28, 0.93 + (i % 5) * 0.06, 1);
  } else {
    const flying = f === 11,
      person = f === 12,
      wide = 0.28 + (i % 5) * 0.025;
    const shell = /甲|虫|蟹|蜗|螺|犰狳/.test(e.name),
      ray = /鳐|鲸|鱼|游兽|鲲/.test(e.name),
      jelly = /水母|伞灵|泡灵|浮灵|幽灵/.test(e.name),
      bird = /鸟|雀|蝶|蜂|飞狐|羽灵/.test(e.name);
    const snow = /霜|冰|雪/.test(e.name),
      hot = /熔|火|太阳|金|麦/.test(e.name);
    c.setHSL(
      snow ? 0.56 : hot ? 0.09 : ray ? 0.52 : shell ? 0.41 + u * 0.15 : (i * 0.61803 + 0.13) % 1,
      0.62,
      0.47 + u * 0.18,
    );
    a.setHSL((c.getHSL({}).h + 0.09) % 1, 0.8, 0.76);
    if (shell || ray || jelly || bird) {
      const body = part(b, 'orb', c, 0, 0.49, 0, ray ? 0.56 : 0.41, jelly ? 0.38 : 0.27, 0.42);
      if (jelly) {
        body.material.transparent = true;
        body.material.opacity = 0.84;
        part(b, 'orb', a, 0, 0.49, 0, 0.23, 0.24, 0.23, 0.6);
        radial(8, (p, j) => {
          const limb = part(
            p,
            'orb',
            j % 2 ? ivory : a,
            0.23,
            0.13,
            0,
            0.036,
            0.21 + 0.11 * Math.sin(j * 3),
            0.036,
            0.24,
          );
          wings.push(limb);
        });
        part(b, 'ring', gold, 0, 0.45, 0, 0.44, 0.44, 0.44, 0.2).rotation.x = Math.PI / 2;
      }
      if (shell) {
        part(b, 'orb', a, 0, 0.56, -0.19, 0.43, 0.35, 0.39);
        for (let j = 0; j < 3; j++) {
          const ring = part(b, 'ring', c, 0, 0.6, -0.18, 0.34 - j * 0.08, 0.34 - j * 0.08, 0.34 - j * 0.08);
          ring.rotation.y = Math.PI / 2;
          ring.position.x = 0.26 + j * 0.068;
        }
        for (let j = 0; j < 6; j++) {
          const side = j % 2 ? 1 : -1;
          feet.push(part(b, 'orb', c, side * 0.33, 0.24, 0, 0.09, 0.16, 0.09));
          feet.at(-1).userData.z = (Math.floor(j / 2) - 1) * 0.24;
        }
        for (const side of [-1, 1])
          part(b, 'rod', a, side * 0.19, 0.78, 0.23, 0.026, 0.16, 0.026).rotation.z = -side * 0.28;
      }
      if (ray || bird) {
        for (const side of [-1, 1]) {
          const wing = part(b, 'orb', a, side * 0.49, 0.5, 0, 0.43, bird ? 0.105 : 0.045, bird ? 0.25 : 0.31);
          wings.push(wing);
          if (bird) part(b, 'orb', c, side * 0.45, 0.57, -0.17, 0.31, 0.08, 0.18);
          else part(b, 'orb', a, side * 0.17, 0.57, -0.57, 0.25, 0.06, 0.14).rotation.y = side * 0.52;
        }
        if (bird) part(b, 'cone', gold, 0, 0.46, 0.42, 0.088, 0.115, 0.089).rotation.x = Math.PI / 2;
        else part(b, 'orb', ivory, 0, 0.38, 0.1, 0.46, 0.14, 0.32);
      }
      for (const side of [-1, 1]) {
        const eye = new T.Group();
        eye.position.set(side * 0.15, shell ? 0.94 : 0.54, shell ? 0.25 : 0.392);
        b.add(eye);
        eyes.push(eye);
        part(eye, 'orb', dark, 0, 0, 0, 0.056, 0.075, 0.042);
        part(eye, 'orb', ivory, 0.015, 0.027, 0.038, 0.016);
      }
      for (let j = 0; j < 4 + (i % 5); j++)
        part(b, 'orb', gold, 0.26 * Math.sin(j * 2), shell ? 0.84 : 0.744, 0.15 * Math.cos(j * 2), 0.034);
    } else {
      part(b, 'orb', c, 0, 0.46, 0, wide, person ? 0.37 : 0.27, 0.29);
      part(b, 'orb', a, 0, 0.42, 0.183, 0.21, 0.2, 0.13);
      part(b, 'orb', person ? a : c, 0, 0.74, 0, wide + 0.035, 0.31, 0.32);
      for (const side of [-1, 1]) {
        const x = side * 0.143;
        const eye = new T.Group();
        eye.position.set(x, 0.75, 0.296);
        b.add(eye);
        eyes.push(eye);
        part(eye, 'orb', dark, 0, 0, 0, 0.048, 0.064, 0.03);
        part(eye, 'orb', 0xffffff, 0.012, 0.021, 0.023, 0.014);
        part(b, 'orb', 0xff968f, side * 0.219, 0.672, 0.244, 0.054, 0.022, 0.022);
        const ear = part(b, i % 2 ? 'cone' : 'orb', a, side * 0.226, 1, 0, 0.09, 0.12 + u * 0.22, 0.085);
        ear.rotation.z = -side * 0.34;
        feet.push(part(b, 'orb', person ? dark : a, side * 0.144, 0.159, 0.035, 0.112, 0.118, 0.15));
        const wing = part(
          b,
          'orb',
          c,
          side * (wide + 0.064),
          0.51,
          0,
          flying ? 0.35 : 0.092,
          flying ? 0.045 : 0.18,
          flying ? 0.17 : 0.091,
        );
        wings.push(wing);
      }
      part(b, 'orb', dark, 0, 0.65, 0.317, 0.039, 0.017, 0.01);
      if (person || /帽|伞|荷叶/.test(e.name)) {
        part(b, 'orb', c, 0, 1, 0, 0.45, 0.085, 0.42);
        part(b, 'cone', c, 0, 1.13, 0, 0.29, 0.19, 0.29);
        part(b, 'orb', gold, 0, 1.34, 0, 0.062);
      }
      if (/角|晶|冠|甲|刺/.test(e.name)) radial(count, (p) => part(p, 'gem', a, 0.29, 0.9, 0, 0.073, 0.21, 0.075, 0.2));
      if (/环|太阳|磁/.test(e.name)) part(b, 'ring', gold, 0, 0.82, -0.18, 0.63, 0.63, 0.63, 0.3);
      if (/蜗|螺|甲/.test(e.name)) part(b, 'orb', a, 0, 0.49, -0.25, 0.36);
      if (/花|蒲|菊|樱|莲/.test(e.name)) radial(9, (p) => part(p, 'orb', ivory, 0.27, 1.04, 0, 0.22, 0.08, 0.105));
      if (/鲸|鳐|鱼|游/.test(e.name)) {
        for (const sign of [-1, 1])
          part(b, 'orb', a, 0.14 * sign, 0.53, -0.49, 0.2, 0.056, 0.16).rotation.y = sign * 0.6;
      }
      for (let j = 0; j < (i % 5) + 1; j++) part(b, 'orb', gold, (j - (i % 5) / 2) * 0.062, 0.9, 0.267, 0.019);
      if (person) {
        part(b, 'cone', c, 0, 0.34, 0, 0.36, 0.25, 0.36);
        part(b, 'ring', gold, 0, 0.53, 0, 0.285, 0.285, 0.285).rotation.x = Math.PI / 2;
        part(b, 'rod', 0x795841, 0.52, 0.41, 0, 0.023, 0.4, 0.023);
        part(b, 'gem', a, 0.52, 0.9, 0, 0.08, 0.13, 0.08, 0.44);
      }
      if (/鹿|麒麟|长足/.test(e.name))
        for (const side of [-1, 1]) {
          part(b, 'rod', gold, side * 0.22, 1.11, 0, 0.033, 0.24, 0.033).rotation.z = -side * 0.46;
          part(b, 'rod', gold, side * 0.36, 1.19, 0, 0.022, 0.11, 0.022);
          part(b, 'orb', c, side * 0.14, 0.12, -0.19, 0.08, 0.18, 0.08);
        }
      if (/狐|狸|兔|鼠/.test(e.name)) part(b, 'orb', a, 0, 0.5, -0.36, 0.18, 0.22, 0.29);
    }
  }
  root.userData.animate = (t: number, moving = true, greet = false) => {
    const beat = t * (moving ? 7 : 2) + i;
    if (f < 10) {
      b.position.y = 0.04 + 0.04 * Math.sin(t * 2 + i);
      b.rotation.y = t * 0.32 + i;
      return;
    }
    b.position.y =
      (f === 11 ? 0.46 + 0.14 * Math.sin(t * 2 + i) : moving ? 0.09 * Math.abs(Math.sin(beat)) : 0) +
      (greet ? 0.26 * Math.abs(Math.sin(beat)) : 0);
    b.rotation.z = (greet ? 0.24 : 0.035) * Math.sin(beat);
    b.rotation.x = moving ? 0 : 0.11 * Math.sin(t * 1.4 + i);
    b.scale.y = 1 + 0.027 * Math.sin(t * 3 + i);
    eyes.forEach((o) => (o.scale.y = (t + i) % 3.7 < 0.14 ? 0.08 : 1));
    feet.forEach(
      (o, j) => (o.position.z = (o.userData.z ?? 0.04) + (moving ? 0.105 : 0) * Math.sin(beat + j * Math.PI)),
    );
    wings.forEach(
      (o, j) =>
        (o.rotation.z = (j ? 1 : -1) * (greet ? 1.8 + 0.5 * Math.sin(beat) : f === 11 ? 0.48 * Math.sin(beat) : 0.28)),
    );
  };
  return root;
}
