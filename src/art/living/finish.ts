import * as T from 'three';
export type Surface =
  | 'plume'
  | 'pelt'
  | 'scales'
  | 'wet'
  | 'chitin'
  | 'weave'
  | 'leather'
  | 'paper'
  | 'wood'
  | 'mineral';
// Object-space grain stays pinned to the bind pose. Keep prior skinning, weather
// and swimming extensions and separate their shader programs in the three cache.
export function surface(m: T.Material, kind: Surface, size = 1) {
  const prev = m.onBeforeCompile,
    id = m.customProgramCacheKey();
  const cloth = kind === 'weave' || kind === 'paper',
    hair = kind === 'pelt' || kind === 'plume';
  const scale = cloth
    ? 'vec3(330.,330.,240.)'
    : hair
      ? 'vec3(255.,212.,61.)'
      : kind === 'wood'
        ? 'vec3(212.,29.,212.)'
        : 'vec3(112.)';
  const amount = kind === 'scales' ? 0.22 : kind === 'wet' ? 0.1 : kind === 'leather' ? 0.16 : 0.19;
  m.customProgramCacheKey = () => id + '/living/' + kind;
  m.onBeforeCompile = (shader, renderer) => {
    prev.call(m, shader, renderer);
    shader.uniforms.livingSize = { value: Math.max(0.001, size) };
    shader.vertexShader =
      'varying vec3 livingUV;uniform float livingSize;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nlivingUV=position/livingSize;',
      );
    shader.fragmentShader =
      'varying vec3 livingUV;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec3 grainPos=livingUV*${scale};
  float visibleGrain=1.-smoothstep(.34,1.32,length(fwidth(grainPos)));
  vec3 cell=fract(floor(grainPos)*vec3(.1031,.1030,.0973));
  cell+=dot(cell,cell.yzx+33.33);
  float grain=fract((cell.x+cell.y)*cell.z)-.5;
  ${cloth ? 'grain+=.24*sin(grainPos.y*3.14)*cos(grainPos.x*3.14);' : ''}
  ${kind === 'scales' ? 'grain+=.45*cos(grainPos.z*3.1+sin(grainPos.y*3.1));' : ''}
  diffuseColor.rgb*=1.+grain*visibleGrain*${amount};
  `,
      );
  };
}
// The crest shares a skinned primitive with the wattles. Bend just its roots
// into the crown in bind space, retaining the existing Head weights and UVs.
export function seatPheasantCrest(root: T.Object3D) {
  root.traverse((part) => {
    if (!(part instanceof T.SkinnedMesh) || part.material.name !== 'Comb') return;
    const geometry = part.geometry;
    const p = geometry.getAttribute('position');
    if (geometry.userData.crestSeated || p.count !== 381) return;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y < 0.51) continue;
      const t = T.MathUtils.smoothstep(z, 0.017, 0.145);
      p.setXYZ(i, x * (1.5 + t), y - 0.018 * t + 0.005 * Math.sin(t * Math.PI), z + 0.054 * t);
    }
    geometry.userData.crestSeated = true;
    p.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  });
}
export function dressAsset(root: T.Object3D, kind: Surface) {
  const seen = new Set<T.Material>();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)||!o.visible) return;
    const geo = o.geometry as T.BufferGeometry;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    for (const m of [o.material].flat()) {
      if (!m || seen.has(m)) continue;
      seen.add(m);
      if (m.isMeshStandardMaterial) {
        if (!m.roughnessMap)
          m.roughness = kind === 'wet' ? 0.42 : kind === 'scales' ? 0.37 : kind === 'chitin' ? 0.49 : 0.82;
        surface(m, kind, 2 * (geo.boundingSphere?.radius ?? 0.5));
      }
    }
  });
}
export function detailLevel(distance: number, previous = 3, scale = 1) {
  const d = distance / Math.max(1, scale);
  for (let i = 0; i < 3; i++)
    if (d < (i === 0 ? 5 : i === 1 ? 16 : 45) * (previous <= i ? 1.09 : 0.92)) return i;
  return 3;
}
