import * as THREE from 'three';
import {homeSurfaceMaterial} from '../architecture-surfaces';
import type {ZoneContext} from '../../zones/types';
import {climateMaterial} from '../climate-material';
import {getFoliageAtlas} from './foliage-atlas';
import {HOME_SPECIES, PLANT_MAT, homeTree, homeWillow, type HomeSpeciesId, type HomeTree} from '../procgen/plants';
import {MeshBuilder, type BuiltMesh} from '../procgen/mesh-builder';
import {RNG, vnorm} from '../procgen/math';
import {toGeometry} from '../procgen/mesh-builder';

const SPECIES_SEED: Record<HomeSpeciesId, number> = {camphor: 71203, ginkgo: 52817, maple: 90631};
const treeCache = new Map<HomeSpeciesId, HomeTree>();
const speciesTree = (species: HomeSpeciesId) => {
  let tree = treeCache.get(species);
  if (!tree) treeCache.set(species, tree = homeTree(SPECIES_SEED[species], HOME_SPECIES[species]));
  return tree;
};

/**
 * Leaf crown of a skeleton tree: clusters of leaf-sprig cards at the twig ends, shaded with the crown's normal
 * and darker inside so it reads as a volume. Sits on the shared trunk (top at y = 3.05); two crossed sprays at
 * the fork keep the trunk end inside foliage (tests/home-waterside.test.ts).
 * Attributes: position, normal (unit), uv (foliage atlas Q0), color (occlusion).
 * The index buffer is ordered so `lowDetailIndexCount` still covers every twig end.
 */
export function buildBroadleafCanopyGeometry(species: HomeSpeciesId = 'camphor'): THREE.BufferGeometry {
  const tree = speciesTree(species);
  const geo = toGeometry(tree.leaves, {
    floatNormals: true,
    uv: leafUv,
  });
  geo.userData.lowDetailIndexCount = 6 * (2 + tree.tips.length * Math.ceil(HOME_SPECIES[species].cards / 2));
  return geo;
}

/** Boughs and twigs of the same tree as `buildBroadleafCanopyGeometry(species)`. Not solid: named `tree-branches`. */
export function buildBroadleafBranchGeometry(species: HomeSpeciesId = 'camphor'): THREE.BufferGeometry {
  return toGeometry(speciesTree(species).branches);
}

/** Atlas tile of a leaf card: broadleaf sprigs (Q0) or willow withes (Q3). */
const leafUv = (mat: number, ea: number, eb: number): [number, number] =>
  mat === PLANT_MAT.WITHE ? [0.51 + 0.48 * ea / 255, 0.49 - 0.48 * eb / 255] : [0.01 + 0.48 * ea / 255, 0.99 - 0.48 * eb / 255];

let willow: {wood: BuiltMesh; leaves: BuiltMesh} | null = null;
/** Weeping willow in metres (see WILLOW_SIZE): trunk and boughs, and the withe cards that hang from them. */
export function buildWillowGeometry() {
  willow ??= homeWillow(38211);
  return {wood: toGeometry(willow.wood), leaves: toGeometry(willow.leaves, {floatNormals: true, uv: leafUv})};
}

/**
 * Pine pad: a flat cloud of needle sprays (foliage atlas Q1) round a bough end. Three level cards close it from
 * above and below, a ring of raised sprays gives the rim, and short upright sprays give the top its tufts.
 * Unit size; forest.ts flattens and scales it per tier.
 */
export function buildPineBoughGeometry(): THREE.BufferGeometry {
  const mb = new MeshBuilder(128), rng = RNG(5519);
  const spray = (c: [number, number, number], yaw: number, pitch: number, half: number, ao: number) => {
    // `pitch` 0 lies level with its tip pointing outward along `yaw`; 1.57 stands upright
    const out: [number, number, number] = [Math.cos(yaw), 0, Math.sin(yaw)], cp = Math.cos(pitch), sp = Math.sin(pitch);
    const up: [number, number, number] = [out[0] * cp * half, sp * half, out[2] * cp * half];
    const n = vnorm([c[0] * 0.45 - out[0] * sp * 0.3, 0.88, c[2] * 0.45 - out[2] * sp * 0.3]);
    mb.mat = PLANT_MAT.LEAF; mb.ec = (rng() * 255) | 0;
    mb.card(c, [-out[2] * half, 0, out[0] * half], up, n, ao);
  };
  for (let i = 0; i < 3; i++) spray([0, 0.02 * i, 0], i * 2.094 + 0.3, 0.04, 1.0, 0.62);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + rng() * 0.4, r = 0.42 + 0.14 * rng(); spray([Math.cos(a) * r, 0.1 + 0.1 * rng(), Math.sin(a) * r], a, 0.38 + 0.3 * rng(), 0.52 + 0.14 * rng(), 0.86 + 0.14 * rng()); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + rng(), r = 0.2 * rng(); spray([Math.cos(a) * r, 0.2 + 0.08 * rng(), Math.sin(a) * r], a, 0.95 + 0.4 * rng(), 0.4 + 0.1 * rng(), 1); }
  return toGeometry(mb.build(true), {floatNormals: true, uv: (_m, ea, eb) => [0.51 + 0.48 * ea / 255, 0.99 - 0.48 * eb / 255]});
}

/** Tapered limb along x (from -0.5 to 0.5, unit thickness) for pine branches; forest.ts scales it per tier. */
export function buildTaperedLimbGeometry(): THREE.BufferGeometry {
  const mb = new MeshBuilder(64);
  mb.tube([[-0.5, 0, 0, 0.5], [-0.1, 0.04, 0, 0.42], [0.25, 0.02, 0, 0.3], [0.5, -0.03, 0, 0.16]], 6, true);
  return toGeometry(mb.build());
}

/** Organic tapered trunk with 4 fluted root buttresses and top cap solidly penetrating into canopy core (y = 3.05). */
export function buildGnarledTrunkGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.13, 0.28, 3.05, 12, 7, false);
  geo.translate(0, 3.05 * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = y / 3.05;
    const ang = Math.atan2(z, x);
    // 4-lobe organic root buttress flare near ground (keeps center axis intact for raycast tests!)
    const rootT = Math.pow(Math.max(0, 1 - t * 3.1), 2);
    const buttress = 1 + rootT * (0.42 + 0.32 * (0.5 + 0.5 * Math.cos(ang * 4.0 + 0.4)));
    const bendX = Math.sin(t * Math.PI) * 0.065;
    const bendZ = Math.cos(t * Math.PI * 0.8) * 0.042 * t;
    pos.setXYZ(i, x * buttress + bendX, y, z * buttress + bendZ);
  }
  geo.computeVertexNormals();
  return geo;
}

let foliageUniforms: any = null;
/** The Home stage's shared uniforms (time, wind, sun), for foliage built outside a zone such as generated pack plants. */
export function bindFoliageUniforms(U: any) { foliageUniforms = U; }
export const foliageContext = () => ({ctx: {U: foliageUniforms ?? {uTime: {value: 0}}}}) as unknown as ZoneContext;

/** Shared alpha-cutout volumetric foliage material with wind flutter + meadow sunlit crown dabs + backlit rim + climate seasons. */
export function createLeafCardMaterial(z: ZoneContext, swayAmount = 0.06, evergreen = false): THREE.MeshStandardMaterial {
  const {map} = getFoliageAtlas();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    vertexColors: true,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.74,
    metalness: 0.0,
    envMapIntensity: 0.96,
  });

  const U = z.ctx.U;
  mat.onBeforeCompile = (shader: any) => {
    shader.uniforms.uTime = U.uTime;
    shader.uniforms.uWind = U.uWind ?? {value: 0.5};
    shader.uniforms.uSunDir = U.uSunDir ?? {value: new THREE.Vector3(0.4, 0.7, 0.5)};
    shader.uniforms.uSunColor = U.uSunColor ?? {value: new THREE.Color(0xfff1d5)};
    shader.uniforms.uGrassSssStrength = U.uGrassSssStrength ?? {value: 0.82};
    shader.uniforms.uFoliageQuality = U.uGrassDensity ?? {value: 1};

    shader.vertexShader =
      `uniform float uTime, uWind;
       varying vec3 vLeafWorld;
       varying float vLeafHeight,vLeafDistance;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 instP = instanceMatrix[3].xyz;
        #else
          vec3 instP = vec3(0.0);
        #endif
        float h = max(position.y, 0.0);
        vLeafHeight = clamp((position.y - 2.1) / 2.5, 0.0, 1.0);
        float ph = dot(instP.xz, vec2(0.31, 0.23)) + dot(position.xz, vec2(1.9, 1.4));
        float mainSway = sin(uTime * 1.45 + dot(instP.xz, vec2(0.18, 0.14))) * 0.65;
        float flutter = sin(uTime * 3.8 + ph) * 0.35;
        float amp = ${swayAmount.toFixed(3)} * (0.45 + uWind * 0.95);
        transformed.x += (mainSway * h * 0.25 + flutter) * amp;
        transformed.z += (cos(uTime * 1.2 + ph * 0.5) * h * 0.18 + flutter * 0.7) * amp;
        #ifdef USE_INSTANCING
          vLeafWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vLeafWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif
        vLeafDistance=length(cameraPosition-vLeafWorld);`,
      );

    shader.fragmentShader =
      `uniform vec3 uSunDir, uSunColor;
       uniform float uGrassSssStrength,uFoliageQuality;
       varying vec3 vLeafWorld;
       varying float vLeafHeight,vLeafDistance;\n` +
      shader.fragmentShader
        .replace('#include <alphatest_fragment>', `
          #ifdef USE_ALPHATEST
            float coverage=alphaTest-.075*step(.45,uFoliageQuality)*smoothstep(32.,118.,vLeafDistance);
            #ifdef ALPHA_TO_COVERAGE
              diffuseColor.a=smoothstep(coverage,coverage+fwidth(diffuseColor.a)+.0001,diffuseColor.a);
              if(diffuseColor.a==0.)discard;
            #else
              if(diffuseColor.a<coverage)discard;
            #endif
          #endif`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Meadow-inspired vertical crown tint: cool-deep shade underneath, warm sunlit lime-gold dabs at top
          vec3 underShade = diffuseColor.rgb * vec3(0.68, 0.81, 1.04);
          vec3 topSunlit = diffuseColor.rgb * vec3(1.12, 1.06, 0.93);
          diffuseColor.rgb = mix(underShade, topSunlit, smoothstep(0.10, 0.90, vLeafHeight));`,
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          // Backlit foliage translucency + sunlit golden rim light
          vec3 lV = normalize(cameraPosition - vLeafWorld);
          vec3 lL = normalize(uSunDir);
          float sunVis = smoothstep(-0.04, 0.10, lL.y);
          float back = pow(max(dot(lV, -lL), 0.0), 2.8);
          float rim = pow(1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0), 2.2) * vLeafHeight;
          float trans = back * 0.78 + 0.15 * max(lL.y, 0.0) + rim * 0.32;
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.05, 1.14, 0.87) * uSunColor * trans * mix(.52,.67,step(.45,uFoliageQuality)) * uGrassSssStrength * sunVis;`,
        );
  };
  mat.customProgramCacheKey = () => `meadow-vol-leaf-v3-${swayAmount}-${evergreen ? 'ev' : 'dec'}`;
  if (!evergreen) climateMaterial(mat, 'leaves');
  else climateMaterial(mat, 'structure');
  return mat;
}

let sharedTrunkGeo: THREE.BufferGeometry | null = null;
let sharedPineGeo: THREE.BufferGeometry | null = null;
const sharedCrowns = new Map<HomeSpeciesId, {crown: THREE.BufferGeometry; branches: THREE.BufferGeometry}>();
const SPECIES_ORDER: HomeSpeciesId[] = ['camphor', 'maple', 'ginkgo'];

/** Each grove gets one species, chosen from its palette, so neighbouring groves differ in silhouette. */
export function speciesForPalette(colors: readonly number[]): HomeSpeciesId {
  let h = 0;
  for (const c of colors) h = (Math.imul(h ^ c, 0x9e3779b1) >>> 0);
  return SPECIES_ORDER[h % SPECIES_ORDER.length];
}

/**
 * Instanced broadleaf trees for kit.ts:trees(): three draw calls per grove.
 * `tree-trunks` is solid and unchanged; `tree-branches` and `tree-foliage` can be walked through.
 */
export function createBroadleafTreesISM(
  z: ZoneContext,
  spots: [number, number, number][],
  colors = [0x5d9452, 0x6ea65a, 0x4b824d],
) {
  const {T} = z;
  const g = new T.Group();
  g.name = 'trees';
  const n = spots.length;
  const species = speciesForPalette(colors);

  sharedTrunkGeo ??= buildGnarledTrunkGeometry();
  let shared = sharedCrowns.get(species);
  if (!shared) sharedCrowns.set(species, shared = {crown: buildBroadleafCanopyGeometry(species), branches: buildBroadleafBranchGeometry(species)});

  const trunkMat = homeSurfaceMaterial('bark', 0x83674e, {side: THREE.DoubleSide});
  const branchMat = homeSurfaceMaterial('bark', 0x83674e, {mapping: 'vertical', vertexColors: true});
  const leafMat = createLeafCardMaterial(z, 0.055);

  const trunk = new T.InstancedMesh(sharedTrunkGeo, trunkMat, n);
  trunk.name = 'tree-trunks';
  const branches = new T.InstancedMesh(shared.branches, branchMat, n);
  branches.name = 'tree-branches';
  const crown = new T.InstancedMesh(shared.crown, leafMat, n);
  crown.name = 'tree-foliage';
  // Low foliage quality draws half the cards of every cluster.
  const quality = z.ctx.U?.uGrassDensity, crownGeo = shared.crown;
  crown.onBeforeRender = () => {
    crownGeo.setDrawRange(0, quality && quality.value < 0.45 ? crownGeo.userData.lowDetailIndexCount : Infinity);
  };

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const c = new THREE.Color();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();

  spots.forEach(([x, zz, s], i) => {
    const y = z.ground(x, zz);
    const yaw = z.rand() * Math.PI * 2;
    e.set(0, yaw, 0);
    q.setFromEuler(e);
    m.compose(p.set(x, y, zz), q, sc.set(s, s, s));
    trunk.setMatrixAt(i, m);
    branches.setMatrixAt(i, m);
    crown.setMatrixAt(i, m);
    const base = colors[i % colors.length];
    crown.setColorAt(i, c.setHex(base).offsetHSL((z.rand() - 0.5) * 0.028, 0.04, (z.rand() - 0.5) * 0.07));
  });

  trunk.instanceMatrix.needsUpdate = true;
  branches.instanceMatrix.needsUpdate = true;
  crown.instanceMatrix.needsUpdate = true;
  if (crown.instanceColor) crown.instanceColor.needsUpdate = true;

  for (const mesh of [trunk, branches, crown]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

export function getSharedPineBoughGeometry(): THREE.BufferGeometry {
  sharedPineGeo ??= buildPineBoughGeometry();
  return sharedPineGeo;
}
