import {resident} from '../art/living/constellations';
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
  if(root.userData.releaseResident){root.userData.releaseResident();root.removeFromParent();return}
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
  if(e.family>=10)return resident(e)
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
  }
  root.userData.animate = (t: number) => {
    b.position.y = 0.04 + 0.04 * Math.sin(t * 2 + i);
    b.rotation.y = t * 0.32 + i;
  };
  return root;
}
