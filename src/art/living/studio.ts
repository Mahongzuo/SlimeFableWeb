import * as T from 'three';
import { Form } from '../../home/islands/glass/holiday/fauna/studio';
import { surface, type Surface } from './finish';
export {
  Form,
  blend,
  ink,
  pi,
  tau,
  milk,
  sides,
  sin,
  cos,
  Atelier,
} from '../../home/islands/glass/holiday/fauna/studio';
export function carve(root: T.Object3D, kind: Surface, make: (f: Form) => void, fine = true, glow = 0) {
  const f = new Form(fine);
  make(f);
  const g = f.finish();
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: kind === 'wet' ? 0.32 : kind === 'mineral' ? 0.28 : kind === 'scales' ? 0.4 : 0.77,
    emissive: glow,
    emissiveIntensity: 0.21,
  });
  surface(mat, kind, g.boundingSphere!.radius * 2);
  const mesh = new T.Mesh(g, mat);
  mesh.castShadow = fine;
  mesh.receiveShadow = true;
  mesh.userData.living = true;
  root.add(mesh);
  return mesh;
}
