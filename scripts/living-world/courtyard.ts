import * as T from 'three';
import { Workshop } from '../../src/world-atlas/china/street';
import { roofCat, pondCarp } from '../../src/art/living/courtyard';

export function courtyard(rows: any[]) {
  for (const cat of [true, false])
    rows.push({
      id: cat ? 'roof-cat' : 'garden-koi',
      name: cat ? '屋顶上的橘猫' : '庭园锦鲤',
      area: cat ? '地图册 · 中国街区' : '地图册 · 日本',
      family: cat ? '街区动物' : '池鱼',
      src: 'world-atlas/' + (cat ? 'china/life' : 'gameplay/classic-toys'),
      load() {
        const root = new T.Group();
        if ((window as any).baseline) {
          if (cat) {
            const q = new Workshop(
              {
                T,
                root,
                tmp: new T.Object3D(),
                mat: new T.MeshStandardMaterial(),
                geo: {
                  round: new T.SphereGeometry(0.5, 10, 7),
                  box: new T.BoxGeometry(),
                  cone: new T.ConeGeometry(0.5, 1, 8),
                },
              } as any,
              [0, 0, 0],
              0,
            );
            const col = '#de842c';
            q.part('round', 0, 0.34, 0, 0.37, 0.36, 0.65, col);
            q.part('round', 0, 0.54, 0.28, 0.39, 0.35, 0.36, col);
            for (const side of [-1, 1]) {
              q.part('cone', 0.12 * side, 0.74, 0.27, 0.14, 0.19, 0.15, col);
              q.part('round', 0.08 * side, 0.57, 0.45, 0.042, 0.048, 0.04, '#29202a');
              q.part('box', 0.12 * side, 0.14, 0.18, 0.085, 0.28, 0.1, col);
            }
            q.part('round', 0, 0.53, -0.37, 0.12, 0.59, 0.12, col, -0.54);
            q.flush();
          } else {
            const part = (x, y, z, w, h, d, color) => {
              const m = new T.Mesh(new T.SphereGeometry(1, 14, 10), new T.MeshStandardMaterial({ color }));
              m.position.set(x, y, z);
              m.scale.set(w, h, d);
              root.add(m);
              return m;
            };
            part(0, 0, 0, 0.49, 0.16, 0.19, '#f5dfbc');
            part(0.11, 0.103, 0, 0.16, 0.068, 0.12, '#d85c31');
            for (const side of [-1, 1]) {
              part(-0.5, 0.01, side * 0.065, 0.18, 0.058, 0.08, '#dd8c56').rotation.y = -side * 0.56;
              part(0.32, 0.065, side * 0.128, 0.035, 0.041, 0.022, '#49382f');
            }
          }
        } else if (cat) roofCat(root, T, 0xde842c);
        else pondCarp(root, T, 0);
        if (!cat) root.rotation.y = -Math.PI / 2;
        return {
          root,
          step: (_, t) => root.userData.stride?.(t),
          release: () =>
            root.traverse((m: any) => {
              if (m.isMesh) {
                m.geometry.dispose();
                m.material.dispose();
                if (m.isInstancedMesh) m.dispose();
              }
            }),
        };
      },
    });
}
