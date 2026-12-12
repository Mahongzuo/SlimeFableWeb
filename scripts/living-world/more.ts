import * as T from 'three';
import { human } from '../../src/world-atlas/models/person';
import { dress, templates } from '../../src/world-atlas/models/wardrobe';
import { Geo } from '../../src/world-atlas/series/world-slices/upstream/src/world/geo.js';
import { Stamps, interference } from '../../qa/evidence/living-world/stamps';
export function extra(rows: any[]) {
  for (const [i, kind] of ['noise', 'echo', 'shield', 'detune', 'boss'].entries()) {
    rows.push({
      id: 'tower-' + kind,
      name: ['杂讯', '回声', '护盾', '失谐', '首领'][i],
      area: '每日挑战',
      family: '塔防',
      src: 'themes/defense',
      load() {
        const root = new T.Group(),
          b = new Stamps({ scene: root, toon: () => new T.MeshStandardMaterial() });
        return {
          root,
          step: (d, t) => {
            b.reset();
            interference(b, { kind, x: 4, lane: 2, id: 1, hp: 1, maxHp: 1, shield: 0 }, t, t);
            b.finish();
            root.children.forEach((m) => {
              m.computeBoundingBox();
              m.computeBoundingSphere();
            });
          },
          release: () =>
            root.traverse((m) => {
              if (m.isMesh) {
                m.dispose();
                m.geometry.dispose();
                m.material.dispose();
              }
            }),
        };
      },
    });
  }
  for (let i = 0; i < templates.length; i++) {
    const volume = (i % 5) + 1;
    rows.push({
      id: 'street-' + i,
      name: '街头服饰 ' + (i + 1),
      area: '地图册 · 卷' + volume,
      family: '城市人物',
      src: 'world-atlas/models/person',
      load() {
        const g = human(new Geo(), dress(i * 17 + 1, i % 2 ? 'woman' : 'man', volume, i % 8, 0, i), 0);
        const a = g.attributes.aColor,
          color = new Float32Array(a.count * 3);
        for (let j = 0; j < a.count; j++)
          for (let k = 0; k < 3; k++) color[j * 3 + k] = (a.array[j * 4 + k] / 255) ** 2;
        g.setAttribute('color', new T.BufferAttribute(color, 3));
        const root = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }));
        root.rotation.y = -Math.PI / 2;
        return {
          root,
          step: (d, t) => {
            root.rotation.y = -Math.PI / 2 + (t > 1 ? -0.98 : 0);
          },
          release: () => {
            g.dispose();
            root.material.dispose();
          },
        };
      },
    });
  }
}
