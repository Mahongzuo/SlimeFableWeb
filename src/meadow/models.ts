import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const loads = new Map<string, Promise<any>>();
export function models(name: string) {
  if (typeof window === 'undefined' || !import.meta.env?.BASE_URL) return Promise.resolve(null);
  if (!loads.has(name))
    loads.set(
      name,
      new GLTFLoader()
        .loadAsync(import.meta.env.BASE_URL + 'models/meadow/' + name + '.glb')
        .then((g) => {
          g.scene.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = o.receiveShadow = true;
              o.material.side = T.DoubleSide;
            }
          });
          return g.scene;
        })
        .catch((e) => {
          loads.delete(name);
          console.warn('田园模型加载失败', name, e);
          return null;
        }),
    );
  return loads.get(name)!;
}
export const ball = new T.SphereGeometry(1, 12, 8);
export function orb(parent: any, color: number, x: number, y: number, z: number, r: number, h = r, d = r) {
  const m = new T.Mesh(ball, new T.MeshStandardMaterial({ color }));
  m.scale.set(r, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function puff() {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d')!,
    v = g.createRadialGradient(48, 48, 1, 48, 48, 47);
  v.addColorStop(0, '#fff');
  v.addColorStop(0.46, '#ffffff88');
  v.addColorStop(1, '#ffffff00');
  g.fillStyle = v;
  g.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(c);
}
