import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from 'three';
// GLTF rigid sub-mesh animations target named nodes. Keep the original hierarchy
// for the mixer, bake its bind pose in local space, and attach one joint per
// moving part. Texture sets and translucent layers stay in separate batches.
export function batchAnimal(root: T.Group, moving: boolean) {
  const skinParts: T.SkinnedMesh[] = [];
  const groups = new Map<string, T.Mesh[]>();
  let count = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || !o.visible) return;
    count++;
    const m = o.material;
    if (o instanceof T.SkinnedMesh) {
      if (
        m.isMeshStandardMaterial &&
        !m.map &&
        !m.normalMap &&
        !m.transparent &&
        !m.emissiveMap &&
        !o.morphTargetInfluences
      )
        skinParts.push(o);
      return;
    }
    if (
      o instanceof T.InstancedMesh ||
      !m.isMeshStandardMaterial ||
      o.morphTargetInfluences ||
      m.alphaTest > 0 ||
      !o.geometry.attributes.normal
    )
      return;
    const key = [
      m.map?.uuid,
      m.normalMap?.uuid,
      m.roughnessMap?.uuid,
      m.metalnessMap?.uuid,
      m.emissiveMap?.uuid,
      m.emissive.getHex(),
      m.transparent,
      m.opacity,
      m.side,
      m.depthWrite,
      m.blending,
      m.alphaMap?.uuid,
    ].join('/');
    const group = groups.get(key) ?? [];
    group.push(o);
    groups.set(key, group);
  });
  if (count <= 8) return;
  if (skinParts.length > 1) joinSkin(skinParts);
  const inverse = root.matrixWorld.clone().invert();
  for (const items of groups.values()) {
    if (items.length < 2) continue;
    const pos: number[] = [],
      norm: number[] = [],
      uv: number[] = [],
      color: number[] = [],
      tri: number[] = [],
      joints: number[] = [],
      weights: number[] = [];
    const bones: T.Bone[] = [],
      v = new T.Vector3();
    for (const [index, m] of items.entries()) {
      const geo = m.geometry,
        attr = geo.attributes,
        base = pos.length / 3;
      const bind = inverse.clone().multiply(m.matrixWorld),
        normal = new T.Matrix3().getNormalMatrix(bind);
      const mat = m.material as T.MeshStandardMaterial;
      for (let i = 0; i < attr.position.count; i++) {
        v.fromBufferAttribute(attr.position, i).applyMatrix4(bind);
        pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(attr.normal, i).applyNormalMatrix(normal);
        norm.push(v.x, v.y, v.z);
        uv.push(attr.uv?.getX(i) ?? 0, attr.uv?.getY(i) ?? 0);
        const c = mat.vertexColors ? attr.color : null;
        color.push(
          mat.color.r * (c?.getX(i) ?? 1),
          mat.color.g * (c?.getY(i) ?? 1),
          mat.color.b * (c?.getZ(i) ?? 1),
        );
        if (moving) {
          joints.push(index, 0, 0, 0);
          weights.push(1, 0, 0, 0);
        }
      }
      const flipped = bind.determinant() < 0;
      for (let i = 0; i < (geo.index?.count ?? attr.position.count); i += 3) {
        for (const j of flipped ? [0, 2, 1] : [0, 1, 2]) tri.push(base + (geo.index?.getX(i + j) ?? i + j));
      }
      if (moving) {
        const bone = new T.Bone();
        m.add(bone);
        bone.updateWorldMatrix(true, false);
        bones.push(bone);
      }
      m.visible = false;
    }
    const g = new T.BufferGeometry();
    for (const [name, a, n] of [
      ['position', pos, 3],
      ['normal', norm, 3],
      ['color', color, 3],
      ['uv', uv, 2],
    ] as const)
      g.setAttribute(name, new T.Float32BufferAttribute(a, n));
    g.setIndex(tri);
    const material = items[0].material.clone() as T.MeshStandardMaterial;
    material.color.set(0xffffff);
    material.vertexColors = true;
    let mesh: T.Mesh;
    if (moving) {
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
      g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
      const puppet = new T.SkinnedMesh(g, material);
      puppet.bind(new T.Skeleton(bones), root.matrixWorld);
      puppet.frustumCulled = false;
      mesh = puppet;
    } else mesh = new T.Mesh(g, material);
    mesh.name = 'living-batch';
    mesh.castShadow = items[0].castShadow;
    mesh.receiveShadow = items[0].receiveShadow;
    root.add(mesh);
  }
}
// Multi-primitive skinned animals may have a different pigment per beak,
// claw or eye. Only combine siblings in the exact same bind frame.
function joinSkin(parts: T.SkinnedMesh[]) {
  const first = parts[0];
  if (
    !parts.every(
      (m) =>
        m.parent === first.parent &&
        m.bindMatrix.equals(first.bindMatrix) &&
        m.matrix.equals(first.matrix) &&
        m.skeleton === first.skeleton,
    )
  )
    return;
  const surfaces = parts.map((m) => {
    const g = m.geometry.clone();
    const old = g.attributes.color,
      n = g.attributes.position.count,
      out = new Float32Array(n * 3);
    const tint = (m.material as T.MeshStandardMaterial).color;
    for (let i = 0; i < n; i++) {
      out[i * 3] = tint.r * (old?.getX(i) ?? 1);
      out[i * 3 + 1] = tint.g * (old?.getY(i) ?? 1);
      out[i * 3 + 2] = tint.b * (old?.getZ(i) ?? 1);
    }
    g.setAttribute('color', new T.BufferAttribute(out, 3));
    return g;
  });
  const geo = mergeGeometries(surfaces);
  surfaces.forEach((g) => g.dispose());
  if (!geo) return;
  const m = first.clone(false);
  m.geometry = geo;
  const mat = (first.material as T.MeshStandardMaterial).clone();
  mat.color.set(0xffffff);
  mat.vertexColors = true;
  m.material = mat;
  m.name = 'living-skin';
  first.parent!.add(m);
  for (const part of parts) part.visible = false;
}
