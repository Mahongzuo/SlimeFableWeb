import {cardFragment,tuftAtlas} from '../home/foliage/meadow-lod.js';
import { finishSurface } from './illustration';
import { botanicalDetails, crownSize } from './botany';
import { scatterMeadow, type MeadowData, type MeadowLayer } from './bake';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  buildBroadleafCanopyGeometry,
  buildBroadleafBranchGeometry,
  buildGnarledTrunkGeometry,
  buildPineBoughGeometry,
  createLeafCardMaterial,
} from '../home/foliage/tree-ism';
import { getFlowerGeometries } from '../home/foliage/grass-ism';
import { createStudioVisual, updateStudioVisual } from '../home/studio/models';
import { BUILD_CATALOG } from '../home/build-catalog';
import { landscapeAssetUrl } from '../home/architecture-assets';
import { spawnSimPondActor, type SimPondSpeciesId } from '../home/simpond-assets';
import type { MarineModels } from '../home/marine-models';
import { anglingFish, disposeFish } from '../home/angling-fish';
import { extraFish } from '../life/fish-species';
import { applyPlanetSoftWrap } from './art';
import { MEADOW_TRAIL_SLOTS, type PlanetLightUniforms, type PlanetMeadowMotion } from './fx';
import { PlanetSurface, V, Y, align, random, clamp, ease } from './world';

const transform = (g: PlanetSurface, n: T.Vector3, scale: number, angle: number, h = g.height(n)) =>
  new T.Matrix4().compose(
    g.point(n, h),
    align(n).multiply(new T.Quaternion().setFromAxisAngle(Y, angle)),
    new V(scale, scale, scale),
  );

function batch(root: T.Object3D, geo: T.BufferGeometry, mat: T.Material, rows: any[], name: string, shadow = true) {
  if (!rows.length) return;
  const m = new T.InstancedMesh(geo, mat, rows.length);
  m.name = name;
  rows.forEach(([matrix, color], i) => {
    m.setMatrixAt(i, matrix);
    if (color != null) m.setColorAt(i, new T.Color(color));
  });
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.computeBoundingSphere();
  root.add(m);
  return m;
}

/**
 * Continuous monotonic distance density curve for spherical meadows (exported for unit tests).
 * Guarantees zero abrupt step cliffs while keeping distant hillsides lushly carpeted up to the horizon.
 */
export function sphericalGrassDensity(distance: number, quality = 1, floorMin = 0.16): number {
  const d = Math.max(9.5, distance);
  const raw = Math.max(floorMin, Math.pow(9.5 / d, 1.14));
  return clamp(raw * (0.45 + 0.55 * clamp(quality)), 0, 1);
}

/**
 * Exact spherical horizon visibility test for a static surface patch (exported for unit tests).
 * Only culls patches that sit strictly behind the planet's geometric horizon.
 */
export function isPatchHorizonVisible(
  patchNormal: T.Vector3,
  patchRadius: number,
  planetR: number,
  cameraPos: T.Vector3,
): boolean {
  const camDist = cameraPos.length();
  if (camDist <= planetR + 2.5) return true;
  const horizonCos = clamp((planetR - 4.5) / camDist, 0, 0.995);
  const angularMargin = (patchRadius + 5.0) / Math.max(10, planetR);
  const dot = (patchNormal.x * cameraPos.x + patchNormal.y * cameraPos.y + patchNormal.z * cameraPos.z) / camDist;
  return dot >= horizonCos - angularMargin;
}

/** Dew-Island-inspired 11-blade lush curved tapered grass clump (soft upward normals, full meadow volume). */
function curvedGrassClump(): T.BufferGeometry {
  const rng = random(4711);
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const blades = 11;

  for (let b = 0; b < blades; b++) {
    const start = pos.length / 3;
    const ang = (b / blades) * Math.PI * 2 + (rng() - 0.5) * 0.55;
    const rad = b < 2 ? rng() * 0.05 : 0.07 + rng() * 0.22;
    const ox = Math.cos(ang) * rad;
    const oz = Math.sin(ang) * rad;
    const dirX = Math.cos(ang + (rng() - 0.5) * 0.65);
    const dirZ = Math.sin(ang + (rng() - 0.5) * 0.65);
    const sideX = -dirZ;
    const sideZ = dirX;
    const tall = b % 3 === 0;
    const h = tall ? 0.30 + rng() * 0.24 : 0.16 + rng() * 0.17;
    const w = 0.022 + rng() * 0.015;
    const arch = (tall ? 0.08 : 0.05) + rng() * 0.09;

    const segs: [number, number][] = [
      [0, 1.0],
      [0.54, 0.64],
    ];
    for (const [t, wMul] of segs) {
      const cx = ox + dirX * arch * t * t;
      const cz = oz + dirZ * arch * t * t;
      const cy = h * t;
      for (const s of [-1, 1]) {
        pos.push(cx + sideX * w * wMul * s, cy, cz + sideZ * w * wMul * s);
        norm.push(dirX * 0.28 + sideX * 0.15 * s, 0.92, dirZ * 0.28 + sideZ * 0.15 * s);
        uv.push((s + 1) * 0.5, t);
      }
    }
    pos.push(ox + dirX * arch, h, oz + dirZ * arch);
    norm.push(dirX * 0.35, 0.92, dirZ * 0.35);
    uv.push(0.5, 1.0);

    idx.push(start, start + 1, start + 2, start + 1, start + 3, start + 2, start + 2, start + 3, start + 4);
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

const defaultFoot = new T.Vector4(0, -9999, 0, 0);
const defaultTrail = Array.from({ length: MEADOW_TRAIL_SLOTS }, () => new T.Vector4(0, -9999, 0, 0));

/** Shared Dew-Island-grade spherical grass shader with shadows, SSS, wind wave, continuous LOD & slime bending. */
function createSphericalGrassMaterial(g: PlanetSurface, light: PlanetLightUniforms, motion?: PlanetMeadowMotion) {
  const baseTint = new T.Color(g.p.flora.grassBase);
  const tipTint = new T.Color(g.p.flora.grassTip);

  const uniforms = {
    ...T.UniformsUtils.clone(T.UniformsLib.lights),
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    uTime: light.uTime,
    uSunDir: light.uSunDir,
    uSunColor: light.uSunColor,
    uDaylight: light.uDaylight,
    uSlimePos: motion ? motion.uniforms.uSlimePos : { value: defaultFoot },
    uSlimeTrail: motion ? motion.uniforms.uSlimeTrail : { value: defaultTrail },
    uTuftAtlas: { value: tuftAtlas(T) },
    uPatchScale: { value: Math.min(1,g.r/48) },
    uBaseTint: { value: baseTint },
    uTipTint: { value: tipTint },
    uQualityScale: { value: 1.0 },
    uGlobeFade: { value: 1.0 },
    uFloorMin: { value: g.r <= 44 ? 0.22 : 0.14 },
  };

  return new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    lights: true,
    fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      attribute vec4 aRoot;
      attribute vec4 aMeta;
      uniform float uTime, uDaylight, uQualityScale, uGlobeFade, uFloorMin, uPatchScale;
      varying vec3 vTuft;
      uniform vec3 uSunDir, uSunColor, uBaseTint, uTipTint;
      uniform vec4 uSlimePos;
      uniform vec4 uSlimeTrail[${MEADOW_TRAIL_SLOTS}];
      varying vec3 vColor;
      varying float vTip;

      void main() {
        vTuft=vec3(-1.);
        vec3 root = aRoot.xyz;
        float baseScale = aRoot.w;
        float yaw = aMeta.x;
        float seed = aMeta.y;
        float canopyAO = aMeta.z;
        float rank = aMeta.w;

        // Continuous distance density with smooth grow/shrink & width compensation (zero pop-in!)
        float camD = length(root - cameraPosition);
        float nearD = uSlimePos.w > 0.001 ? min(camD, length(root - uSlimePos.xyz)) : camD;
        float keep = max(uFloorMin, pow(9.5 / max(9.5, nearD), 1.14)) * uQualityScale * uGlobeFade;
        float grow = smoothstep(0.0, 0.24, (keep * 1.18 - rank) / max(0.18 * keep, 0.001));
        if (grow < 0.025) {
          vColor = vec3(0.0);
          vTip = 0.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }

        // Local tangent frame on the sphere from radial up vector
        vec3 N = normalize(root);
        vec3 refAxis = abs(N.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 T = normalize(cross(refAxis, N));
        vec3 B = cross(N, T);
        float cy = cos(yaw), sy = sin(yaw);
        vec3 Tx = T * cy + B * sy;
        vec3 Bx = -T * sy + B * cy;

        // The root is in planet coordinates. Rotate the two cards around
        // the radial normal, never around a global up vector.
        float stepD=camD*clamp(1.85/projectionMatrix[1][1],.84,1.18)/uPatchScale;
        bool card=stepD>18.+12.*fract(seed*43.1);
        int strip=gl_VertexID/5;
        if(card&&strip>=2){gl_Position=vec4(2.,2.,2.,1.);vColor=vec3(0.);vTip=0.;return;}
        float t = card?min(1.,uv.y*2.):uv.y;
        vTip = t;
        float widthComp = min(2.45, pow(1.0 / max(0.09, keep), 0.42));
        vec3 lp = position;
        lp.xz *= baseScale * widthComp * mix(0.85, 1.0, grow);
        lp.y *= baseScale * grow;
        if(card){
          float up=abs(dot(N,normalize(cameraPosition-root)));
          float retire=1.-.76*smoothstep(34.,78.,stepD);
          float halfWidth=(.22+.18*seed)*baseScale*min(1.,grow*2.)*mix(1.,.56,up)*retire;
          lp.xz=(strip==0?vec2(1.,0.):vec2(0.,1.))*halfWidth*(2.*uv.x-1.);
          lp.y=t*(.37+.2*seed)*baseScale*grow*(1.-.58*up)*retire;
          vTuft=vec3(uv.x,t,floor(seed*8.));
        }

        // Spherical slime grass-parting (current body + decaying spring-back trail)
        float pressure = 0.0;
        float totalW = 0.0;
        vec3 awaySum = vec3(0.0);
        for (int j = 0; j < ${MEADOW_TRAIL_SLOTS + 1}; j++) {
          vec4 actor = j == 0 ? uSlimePos : uSlimeTrail[j - 1];
          if (actor.w <= 0.001) continue;
          vec3 delta = root - actor.xyz;
          float radialDiff = abs(dot(delta, N));
          vec3 tang = delta - N * dot(delta, N);
          float d = length(tang);
          float rad = actor.w + 0.16;
          if (d < rad && radialDiff < 0.9) {
            float p = 1.0 - smoothstep(0.04, rad, d);
            pressure = max(pressure, p);
            awaySum += (tang / max(0.04, d)) * p;
            totalW += p;
          }
        }

        // Seamless 3D travelling wind wave across the sphere
        float wavePhase = dot(root, vec3(0.16, 0.11, 0.13)) - uTime * 1.55;
        float gust = 0.5 + 0.5 * (0.76 * sin(wavePhase) + 0.24 * sin(wavePhase * 1.62 + dot(root, vec3(-0.07, 0.08, 0.05))));
        float windAmp = (0.08 + 0.14 * gust) * (1.0 - smoothstep(0.08, 0.82, pressure));
        vec3 windDir = normalize(T * 0.82 + B * 0.57);

        vec3 bendWorld = windDir * (windAmp * baseScale * t * t);
        if (totalW > 0.001) {
          vec3 pushDir = awaySum / totalW;
          bendWorld += pushDir * (0.36 * pressure * baseScale * t * t);
          lp.y *= 1.0 - 0.26 * pressure * t;
        }

        vec3 wp = root + Tx * lp.x + Bx * lp.z + N * lp.y + bendWorld;
        vec4 mvPosition=viewMatrix*vec4(wp,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>

        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * vec4(wp + N * 0.055, 1.0);
        #endif

        // Dew-Island-aligned colour gradient: cool emerald roots -> warm sunlit tips + canopy AO + sun SSS
        vec3 L = normalize(uSunDir);
        float sunDot = clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0);
        float hueShift = (seed - 0.5) * 0.18;
        vec3 rootCol = uBaseTint * mix(vec3(0.56, 0.70, 0.74), vec3(0.86, 0.94, 0.80), sunDot);
        vec3 tipCol = uTipTint * vec3(1.0 + hueShift, 1.0, 1.0 - hueShift * 0.7);
        vec3 col = mix(rootCol, tipCol, smoothstep(0.08, 0.92, t));
        col *= mix(0.52, 1.0, canopyAO);
        col *= 0.26 + 0.74 * uDaylight;

        // Warm backlit translucency & wind-gust sheen on blade tips
        vec3 V = normalize(cameraPosition - wp);
        float back = pow(max(dot(V, -L), 0.0), 2.4);
        col += uTipTint * uSunColor * (0.14 + 0.44 * back) * t * t * sunDot * uDaylight;
        col += col * vec3(0.32, 0.28, 0.08) * t * t * gust * sunDot * uDaylight;

        // Soft ambient lift on shadow hemisphere so far ridges never turn muddy black
        col += uBaseTint * vec3(0.08, 0.15, 0.18) * (1.0 - sunDot) * (0.35 + 0.65 * uDaylight);
        if(card){
          vec3 mean=mix(rootCol,tipCol,.52)*mix(.52,1.,canopyAO)*(.26+.74*uDaylight);
          col=mix(col,mean,.57+.30*smoothstep(26.,67.,stepD));
        }
        vColor = col;
      }`,
    fragmentShader: `
      #include <packing>
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        uniform sampler2D directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
        varying vec4 vDirectionalShadowCoord[NUM_DIR_LIGHT_SHADOWS];
      #endif
      varying vec3 vColor;
      varying float vTip;
      #include <fog_pars_fragment>
      ${cardFragment}
      void main() {
        vec3 shade = vec3(1.0);
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec3 sc = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
          if (all(greaterThanEqual(sc, vec3(0.0))) && all(lessThanEqual(sc, vec3(1.0)))) {
            float light = step(sc.z - 0.0007, unpackRGBAToDepth(texture2D(directionalShadowMap[0], sc.xy)));
            shade = mix(vec3(0.50, 0.60, 0.72), vec3(1.0), light);
          }
        #endif
        gl_FragColor = vec4(vColor * shade * tuftLight(), 1.0);
        #include <fog_fragment>
      }`,
  });
}

/** Dew-Island-aligned spherical wildflower shader with smooth distance fade, petal SSS & slime parting. */
function createSphericalFlowerMaterial(light: PlanetLightUniforms, motion?: PlanetMeadowMotion) {
  const mat = new T.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.0,
    side: T.DoubleSide,
    envMapIntensity: 0.92,
  });
  const uniforms = {
    uTime: light.uTime,
    uSunDir: light.uSunDir,
    uSunColor: light.uSunColor,
    uDaylight: light.uDaylight,
    uSlimePos: motion ? motion.uniforms.uSlimePos : { value: defaultFoot },
    uSlimeTrail: motion ? motion.uniforms.uSlimeTrail : { value: defaultTrail },
    uQualityScale: { value: 1.0 },
    uGlobeFade: { value: 1.0 },
  };
  mat.userData.extraUniforms = uniforms;

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `attribute vec4 aRoot;
       attribute vec4 aMeta;
       uniform float uTime, uQualityScale, uGlobeFade;
       uniform vec4 uSlimePos;
       uniform vec4 uSlimeTrail[${MEADOW_TRAIL_SLOTS}];
       varying float vFlowerTip;
       varying vec3 vFlowerWorld;\n` +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          vec3 fN = normalize(aRoot.xyz);
          vec3 fRef = abs(fN.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 fT = normalize(cross(fRef, fN));
          vec3 fB = cross(fN, fT);
          float fCy = cos(aMeta.x), fSy = sin(aMeta.x);
          vec3 fTx = fT * fCy + fB * fSy;
          vec3 fBx = -fT * fSy + fB * fCy;
          objectNormal = normalize(fTx * objectNormal.x + fN * objectNormal.y + fBx * objectNormal.z);`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vFlowerTip = uv.y;
          vec3 fRoot = aRoot.xyz;
          float fCamD = length(fRoot - cameraPosition);
          float fNearD = uSlimePos.w > 0.001 ? min(fCamD, length(fRoot - uSlimePos.xyz)) : fCamD;
          float fKeep = max(0.18, pow(11.0 / max(11.0, fNearD), 1.08)) * uQualityScale * uGlobeFade;
          float fGrow = smoothstep(0.0, 0.25, (fKeep * 1.18 - aMeta.w) / max(0.20 * fKeep, 0.001));
          if (fGrow < 0.02) {
            transformed = fRoot - fN * 3.0;
          } else {
            vec3 flp = transformed * (aRoot.w * fGrow);
            float fPress = 0.0, fTotW = 0.0;
            vec3 fAway = vec3(0.0);
            for (int j = 0; j < ${MEADOW_TRAIL_SLOTS + 1}; j++) {
              vec4 act = j == 0 ? uSlimePos : uSlimeTrail[j - 1];
              if (act.w <= 0.001) continue;
              vec3 dl = fRoot - act.xyz;
              vec3 tg = dl - fN * dot(dl, fN);
              float d = length(tg), rad = act.w + 0.34;
              if (d < rad && abs(dot(dl, fN)) < 1.1) {
                float p = 1.0 - smoothstep(0.05, rad, d);
                fPress = max(fPress, p);
                fAway += (tg / max(0.04, d)) * p;
                fTotW += p;
              }
            }
            float fWave = sin(dot(fRoot, vec3(0.16, 0.11, 0.13)) - uTime * 1.55) * 0.09 * (1.0 - smoothstep(0.1, 0.8, fPress));
            vec3 fBend = normalize(fT * 0.82 + fB * 0.57) * (fWave * flp.y * vFlowerTip);
            if (fTotW > 0.001) {
              fBend += (fAway / fTotW) * (0.34 * fPress * aRoot.w * vFlowerTip);
              flp.y *= 1.0 - 0.32 * fPress * vFlowerTip;
            }
            transformed = fRoot + fTx * flp.x + fN * flp.y + fBx * flp.z + fBend;
          }
          vFlowerWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

    shader.fragmentShader =
      `uniform vec3 uSunDir, uSunColor;
       uniform float uDaylight;
       varying float vFlowerTip;
       varying vec3 vFlowerWorld;\n` +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 fV = normalize(cameraPosition - vFlowerWorld);
        vec3 fL = normalize(uSunDir);
        float back = pow(max(dot(fV, -fL), 0.0), 2.4);
        reflectedLight.directDiffuse += diffuseColor.rgb * (0.16 + 0.46 * back) * smoothstep(0.42, 0.95, vFlowerTip) * uSunColor * uDaylight;`,
      );
  };
  mat.customProgramCacheKey = () => 'star-spherical-flower-v1';
  return mat;
}

interface PatchLayer {
  mesh: T.Mesh;
  geo: T.InstancedBufferGeometry;
  total: number;
  isFlower: boolean;
}
interface MeadowPatch {
  center: T.Vector3;
  normal: T.Vector3;
  sphere: T.Sphere;
  layers: PatchLayer[];
}

function makeInstancedLayer(
  baseGeo: T.BufferGeometry,
  mat: T.Material,
  { rootArr, metaArr }: MeadowLayer,
  name: string,
  isFlower: boolean,
): PatchLayer | null {
  const total = rootArr.length / 4;
  if (!total) return null;
  const geo = new T.InstancedBufferGeometry();
  geo.index = baseGeo.index;
  for (const [k, attr] of Object.entries(baseGeo.attributes)) geo.setAttribute(k, attr);

  geo.setAttribute('aRoot', new T.InstancedBufferAttribute(rootArr, 4));
  geo.setAttribute('aMeta', new T.InstancedBufferAttribute(metaArr, 4));
  geo.instanceCount = total;

  const mesh = new T.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return { mesh, geo, total, isFlower };
}

/**
 * Full-planet static spherical meadow & wildflower system:
 * - Pre-baked once into coarse cube-face patches (zero runtime cell creation/destruction or stutter)
 * - Only culls patches behind the spherical horizon or outside the camera frustum
 * - Continuous rank-ordered GPU density thinning + blade width compensation eliminates hard 20m cutoffs
 */
export function meadows(root: T.Group, g: PlanetSurface, light: PlanetLightUniforms, motion?: PlanetMeadowMotion, baked?: MeadowData) {
  if (g.p.flora.grassDensity <= 0.01) {
    return {
      patchCount: 0,
      setQuality() {},
      update() {},
      dispose() {},
    };
  }
  const small = g.r <= 44;
  const grassGeo = curvedGrassClump();
  const flowers = getFlowerGeometries();
  const flowerGeos = [
    flowers.daisy.clone(),
    flowers.buttercup.clone(),
    flowers.lupin.clone(),
    flowers.poppy.clone(),
    flowers.gentian.clone(),
  ];

  const grassMat = createSphericalGrassMaterial(g, light, motion);
  const flowerMat = createSphericalFlowerMaterial(light, motion);
  const floorMin = small ? 0.22 : 0.14;

  const group = new T.Group();
  group.name = '星旅 · 全星静态草甸';
  root.add(group);
  const patches: MeadowPatch[] = (baked ?? scatterMeadow(g)).map(patch => {
    const layers: PatchLayer[] = [];
    patch.layers.forEach((data, i) => {
      const layer = i === 0
        ? makeInstancedLayer(grassGeo, grassMat, data, 'meadow-grass', false)
        : makeInstancedLayer(flowerGeos[i-1], flowerMat, data, 'meadow-flower-' + (i-1), true);
      if (layer) {
        group.add(layer.mesh);
        layers.push(layer);
      }
    });
    const center = new V().fromArray(patch.center);
    return { center, normal: new V().fromArray(patch.normal), sphere: new T.Sphere(center, patch.radius), layers };
  });

  const frustum = new T.Frustum();
  const vp = new T.Matrix4();
  let qualityVal = 1.0;
  let globeFadeVal = 1.0;

  return {
    patchCount: patches.length,
    setQuality(quality: number, globeZoom: number) {
      qualityVal = clamp(quality, 0.25, 1.0);
      // Keep full meadow while walking; gracefully fade into painted storybook turf when zoomed way out to map globe
      globeFadeVal = 1 - ease((globeZoom - 0.58) / 0.36);
      grassMat.uniforms.uQualityScale.value = 0.45 + 0.55 * qualityVal;
      grassMat.uniforms.uGlobeFade.value = globeFadeVal;
      const fu = flowerMat.userData.extraUniforms;
      fu.uQualityScale.value = 0.45 + 0.55 * qualityVal;
      fu.uGlobeFade.value = globeFadeVal;
    },
    update(camera: T.Camera, slimePos?: T.Vector3) {
      if (globeFadeVal < 0.02) {
        group.visible = false;
        return;
      }
      group.visible = true;
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(vp);
      const camPos = camera.position;

      for (const patch of patches) {
        const visible =
          isPatchHorizonVisible(patch.normal, patch.sphere.radius, g.r, camPos) && frustum.intersectsSphere(patch.sphere);
        if (!visible) {
          for (const l of patch.layers) l.mesh.visible = false;
          continue;
        }
        const dCam = Math.max(0, camPos.distanceTo(patch.center) - patch.sphere.radius);
        const dMin = slimePos ? Math.min(dCam, Math.max(0, slimePos.distanceTo(patch.center) - patch.sphere.radius)) : dCam;
        const keep = sphericalGrassDensity(dMin, qualityVal, floorMin) * globeFadeVal;
        const grassBudget = clamp(keep * 1.25, 0, 1);
        const flowerBudget = clamp(Math.max(0.18, Math.pow(11 / Math.max(11, dMin), 1.08)) * (0.45 + 0.55 * qualityVal) * globeFadeVal * 1.25, 0, 1);

        for (const l of patch.layers) {
          const count = Math.ceil(l.total * (l.isFlower ? flowerBudget : grassBudget));
          // All instances in a distant patch have switched to the two
          // leading strips, so skip the other nine before vertex shading.
          if(!l.isFlower)l.geo.setDrawRange(0,dCam*.84>30*Math.min(1,g.r/48)?18:Infinity);
          l.geo.instanceCount = Math.min(l.total, count);
          l.mesh.visible = count > 0;
        }
      }
    },
    dispose() {
      group.removeFromParent();
      for (const p of patches) for (const l of p.layers) l.geo.dispose();
      grassGeo.dispose();
      flowerGeos.forEach((f) => f.dispose());
      grassMat.dispose();
      flowerMat.dispose();
    },
  };
}

/** Persistent flower drifts use the island's actual flower meshes, enhanced for atlas readability. */
function flowerDrifts(root: T.Group, g: PlanetSurface, mini: boolean) {
  if (!g.p.flora.hasDrifts || (mini && g.p.id !== 'sun')) return;
  const rng = random(g.p.seed + 83);
  const flowers = getFlowerGeometries();
  const rows: any[][] = [[], [], []];
  const driftCount = g.p.id === 'sun' ? 165 : 120;
  for (let i = 0; i < driftCount; i++) {
    const center = g.randomDir(rng);
    if (g.height(center) < 1.35 || g.clear(center) || g.arable(center) || g.blocked(center)) continue;
    const frame = align(center);
    const kind = i % 3;
    for (let j = 0; j < 9; j++) {
      const n = g.at((rng() - 0.5) * 5, (rng() - 0.5) * 3).applyQuaternion(frame);
      if (g.height(n) < 1.12 || g.clear(n) || g.arable(n) || g.blocked(n)) continue;
      const size = (0.85 + rng() * 0.7) * (mini ? 3.1 : 1.18);
      rows[kind].push([transform(g, n, size, rng() * 6.28, g.height(n) - 0.035)]);
    }
  }
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.78 });
  applyPlanetSoftWrap(material);
  [flowers.daisy, flowers.buttercup, flowers.poppy].forEach((geo, i) =>
    batch(root, geo.clone(), material, rows[i], '花野星群 · 花坡', false),
  );
}

/** Soft plush cloud-puff geometry for distant broadleaf/sakura/autumn trees (white base tinted per instance). */
function buildPlushPuffGeometry(topHex = 0xd2e46c, midHex = 0x6db64c, botHex = 0x366e4e): T.BufferGeometry {
  const geo = new T.SphereGeometry(1, 14, 10);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const topCol = new T.Color(topHex);
  const midCol = new T.Color(midHex);
  const botCol = new T.Color(botHex);
  const tmp = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const bump = 1 + 0.09 * Math.sin(x * 4.5 + z * 3.2) * Math.cos(y * 3.8);
    const sy = y < 0 ? y * 0.72 : y * 0.92;
    pos.setXYZ(i, x * bump, sy * bump, z * bump);
    const t = clamp(y * 0.55 + 0.52);
    tmp.copy(botCol).lerp(midCol, smoothstepNum(0.1, 0.58, t)).lerp(topCol, smoothstepNum(0.54, 0.96, t));
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Rounded snow-capped cushion tier for Ice/Nordic distant pines. */
function buildRoundedSnowTierGeometry(): T.BufferGeometry {
  const geo = new T.SphereGeometry(1, 14, 10);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const snowCol = new T.Color(0xeef8ff);
  const pineCol = new T.Color(0x2f6b64);
  const tmp = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const skirt = y < 0 ? 1.08 + 0.14 * (-y) : 1.0 - 0.18 * y;
    pos.setXYZ(i, x * skirt, y * 0.52, z * skirt);
    tmp.copy(pineCol).lerp(snowCol, smoothstepNum(-0.08, 0.34, y));
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted giant mushroom cap geometry (flattened velvet umbrella dome). */
function buildMushroomCapGeometry(): T.BufferGeometry {
  const geo = new T.SphereGeometry(1, 24, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const flare = 1 + 0.08 * Math.sin(Math.atan2(z, x) * 5.0);
    pos.setXYZ(i,x*flare,y>0?y*.62:y*.12,z*flare);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Faceted crystal spire geometry for alien/salt/Solar-System planets. */
function buildCrystalSpireGeometry(): T.BufferGeometry {
  const geo = new T.LatheGeometry([new T.Vector2(.29,-.5),new T.Vector2(.25,.19),new T.Vector2(.015,.49),new T.Vector2(0,.50)],6);
  geo.translate(0, 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Curved tropical palm frond blade geometry. */
function buildPalmFrondGeometry(): T.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const segs = 5;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * 1.15;
    const y = Math.sin(t * Math.PI * 0.78) * 0.24 - t * t * 0.22;
    const w = Math.sin(t * Math.PI) * 0.22 + 0.02;
    pos.push(-w, y, z, w, y, z);
    if (i < segs) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function smoothstepNum(edge0: number, edge1: number, x: number) {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export async function forest(root: T.Group, g: PlanetSurface, light: PlanetLightUniforms, mini: boolean) {
  flowerDrifts(root, g, mini);
  if(!mini)botanicalDetails(root,g);
  const arch = g.p.flora.archetype;
  const detailed = !mini;
  const snow = arch === 'snow-pine';
  const rng = random(g.p.seed);
  const palette = g.p.flora.canopyColors;
  const farTints = g.p.flora.farTint;

  // Wire live planet sun direction & colour into Dew Island's leaf-card shader
  const ctx: any = {
    ctx: {
      U: {
        uTime: light.uTime,
        uWind: { value: 0.42 },
        uSunDir: light.uSunDir,
        uSunColor: light.uSunColor,
        uGrassSssStrength: { value: 0.96 },
        uGrassDensity: { value: 1.0 },
      },
    },
  };
  // Standard green broadleaf leaf-card trees for green broadleaf & snow-pine; sakura/autumn use plush tinted blossom crowns so pink/gold/crimson stay vivid up close!
  const useStandardTrees = arch === 'broadleaf' || snow;
  const leaf = detailed && useStandardTrees ? createLeafCardMaterial(ctx, 0.046, snow) : null;
  const wood = new T.MeshStandardMaterial({ color: g.p.flora.trunkColor, roughness: 0.94, vertexColors: true });
  applyPlanetSoftWrap(wood);
  finishSurface(wood,'bark');
  if (leaf) {
    const compile = leaf.onBeforeCompile;
    leaf.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.uniforms.seasonIndex = { value: arch === 'autumn' ? 2 : 0 };
      shader.uniforms.snowCover = { value: snow ? 0.68 : 0 };
      shader.uniforms.surfaceWet = { value: 0 };
    };
  }

  const trunk = detailed && useStandardTrees ? buildGnarledTrunkGeometry() : null;
  const bough = detailed && useStandardTrees ? (snow ? buildPineBoughGeometry() : buildBroadleafCanopyGeometry()) : null;
  const limbs = detailed && useStandardTrees && !snow ? buildBroadleafBranchGeometry() : null;
  const bark = new T.MeshStandardMaterial({ color: g.p.flora.trunkColor, roughness: 0.92 });
  applyPlanetSoftWrap(bark);
  finishSurface(bark,arch==='bamboo'?'bamboo':'bark');

  // Specialized geometries for bespoke cultural & planetary flora archetypes
  const isNeutralPuff = arch === 'sakura' || arch === 'autumn';
  const farCanopyGeo =
    arch === 'snow-pine'
      ? buildRoundedSnowTierGeometry()
      : arch === 'mushroom'
        ? buildMushroomCapGeometry()
        : arch === 'crystal'
          ? buildCrystalSpireGeometry()
          : isNeutralPuff
            ? buildPlushPuffGeometry(0xffffff, 0xe8e4e0, 0x9e9498)
            : buildPlushPuffGeometry();
  const farCanopyMat = new T.MeshStandardMaterial({
    vertexColors: arch === 'broadleaf' || arch === 'snow-pine' || arch === 'sakura' || arch === 'autumn',
    color: 0xffffff,
    roughness: arch === 'crystal' ? 0.28 : 0.9,
    metalness: arch === 'crystal' ? 0.14 : 0.0,
    emissive: arch === 'mushroom' || arch === 'crystal' ? new T.Color(palette[0] ?? 0x8ef2ff) : new T.Color(0x000000),
    emissiveIntensity: arch === 'mushroom' ? 0.26 : arch === 'crystal' ? 0.32 : 0,
    envMapIntensity: 0.9,
    side: arch === 'palm' || arch === 'desert' ? T.DoubleSide : T.FrontSide,
  });
  applyPlanetSoftWrap(farCanopyMat);
  if(arch==='mushroom'||arch==='crystal')finishSurface(farCanopyMat,arch==='mushroom'?'cap':'crystal');

  const palmFrondGeo = arch === 'palm' || arch === 'desert' || arch === 'bamboo' ? buildPalmFrondGeometry() : null;
  const palmMat =
    arch === 'palm' || arch === 'desert' || arch === 'bamboo'
      ? new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, side: T.DoubleSide })
      : null;
  if (palmMat) applyPlanetSoftWrap(palmMat);

  const farStemGeo = new T.CylinderGeometry(
    arch === 'bamboo' ? 0.42 : arch === 'mushroom' ? 0.6 : 0.65,
    arch === 'bamboo' ? 0.5 : arch === 'mushroom' ? 1.15 : 1.05,
    1,
    8,
  );
  const cypressConeGeo = arch === 'cypress' ? new T.SphereGeometry(1, 12, 10) : null;

  const patches = new Map<string, any[]>();
  const groups: { node: T.Group; far: T.Group; center: T.Vector3 }[] = [];
  // Cap mini-globe tree count cleanly so 30 planets on Star Chart render at 60 FPS
  const miniStep = mini ? Math.max(1, Math.ceil(g.trees.length / 46)) : 1;
  const activeTrees = miniStep > 1 ? g.trees.filter((_, idx) => idx % miniStep === 0) : g.trees;

  for (const tree of activeTrees) {
    const key = mini ? 'chart' : tree.n
      .clone()
      .multiplyScalar(g.r / 25)
      .toArray()
      .map(Math.floor)
      .join();
    if (!patches.has(key)) patches.set(key, []);
    patches.get(key)!.push(tree);
  }

  let sliceStart = performance.now();
  for (const trees of patches.values()) {
    // Snow pines alone can generate tens of thousands of branch transforms.
    if (!mini && performance.now() - sliceStart > 6) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      sliceStart = performance.now();
    }
    const node = new T.Group();
    root.add(node);

    // 1. High-detail close-up pass for broadleaf/sakura/autumn/snow-pine
    if (detailed && useStandardTrees && trunk && bough && leaf) {
      const trunks: any[] = [];
      const crowns: any[] = [];
      const branches: any[] = [];
      for (const f of trees) {
        const s = crownSize(f) / (snow ? 3.1 : 5.7);
        const m = transform(g, f.n, s, rng() * 6.28, g.height(f.n) - 0.12);
        trunks.push([m]);
        branches.push([m]);
        if (!snow) {
          crowns.push([m, palette[Math.floor(rng() * palette.length)]]);
        } else {
          for (let j = 0; j < 6; j++) {
            const w = 1.08 - j * 0.16,
              y = 0.78 + j * 0.42;
            for (let k = 0; k < 5; k++) {
              const a = k * 1.257 + j * 1.7,
                sx = Math.cos(a) * w * 0.48,
                sz = Math.sin(a) * w * 0.48;
              const mat = m
                .clone()
                .multiply(new T.Matrix4().makeTranslation(sx, y, sz))
                .multiply(new T.Matrix4().makeRotationY(-a))
                .scale(new V(w * 0.73, 0.35, w * 0.56));
              crowns.push(
                [mat, palette[0] ?? 0x26655c],
                [
                  m
                    .clone()
                    .multiply(new T.Matrix4().makeTranslation(sx, y + 0.12, sz))
                    .multiply(new T.Matrix4().makeRotationY(-a))
                    .scale(new V(w * 0.65, 0.28, w * 0.49)),
                  0xe6f7ff,
                ],
              );
            }
          }
        }
      }
      batch(node, trunk, bark, trunks, '林栖 · 树干');
      if (limbs) batch(node, limbs, wood, branches, '林栖 · 枝条');
      batch(node, bough, leaf, crowns, '凝露岛 · 叶簇');
    }

    // 2. Sculpted storybook & bespoke-archetype pass (used always for bamboo/palm/cypress/mushroom/crystal, and as far/mini LOD for standard trees)
    const far = new T.Group();
    root.add(far);
    const shapes: any[] = [];
    const stems: any[] = [];
    const fronds: any[] = [];

    for (const [i, f] of trees.entries()) {
      if (mini && snow && i % 2 === 1) continue;
      const sizeScale = crownSize(f) * (mini ? (snow ? 1.35 : 1.1) : 1);
      const m = transform(g, f.n, sizeScale, i * 1.7, g.height(f.n) - 0.1);
      const col = palette[i % palette.length];
      const tint = isNeutralPuff ? col : farTints[i % farTints.length];

      if (arch === 'crystal') {
        // Faceted glowing mineral/ice crystal spire cluster (no wooden trunk)
        shapes.push([m.clone().scale(new V(0.45, 0.85, 0.45)), col]);
        for (let j = 0; j < 3; j++) {
          const a = j * 2.094 + i * 0.7;
          const q = m
            .clone()
            .multiply(new T.Matrix4().makeTranslation(Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14))
            .multiply(new T.Matrix4().makeRotationY(a))
            .multiply(new T.Matrix4().makeRotationZ(0.24))
            .scale(new V(0.28, 0.56 - j * 0.08, 0.28));
          shapes.push([q, palette[(i + j + 1) % palette.length]]);
        }
      } else if (arch === 'mushroom') {
        stems.push([
          m
            .clone()
            .multiply(new T.Matrix4().makeTranslation(0, 0.28, 0))
            .scale(new V(0.11, 0.58, 0.11)),
        ]);
        shapes.push([
          m
            .clone()
            .multiply(new T.Matrix4().makeTranslation(0, 0.55, 0))
            .scale(new V(0.36, 0.34, 0.36)),
          col,
        ]);
      } else if (arch === 'bamboo') {
        // Multi-culm graceful Oriental bamboo grove with slender green canes & airy layered bamboo leaf sprays
        for (let b = 0; b < 4; b++) {
          const a = b * 1.57 + i * 0.9;
          const bx = Math.cos(a) * 0.13;
          const bz = Math.sin(a) * 0.13;
          const bh = .76+(b%3)*.16+.09*Math.sin(i*2+b);
          stems.push([
            m
              .clone()
              .multiply(new T.Matrix4().makeTranslation(bx, bh * 0.5, bz))
              .multiply(new T.Matrix4().makeRotationZ((b - 1.5) * 0.045))
              .scale(new V(0.024, bh, 0.024)),
          ]);
          if (palmFrondGeo && palmMat) {
            for (const lvl of [0.58, 0.78, 0.94]) {
              for (let lf = 0; lf < 3; lf++) {
                const la = a + lf * 2.094 + lvl * 4.0;
                fronds.push([
                  m
                    .clone()
                    .multiply(new T.Matrix4().makeTranslation(bx * (1 + lvl * 0.35), bh * lvl, bz * (1 + lvl * 0.35)))
                    .multiply(new T.Matrix4().makeRotationY(la))
                    .multiply(new T.Matrix4().makeRotationX(0.28))
                    .scale(new V(0.18, 0.14, 0.24)),
                  palette[(i + b + lf) % palette.length],
                ]);
              }
            }
          }
        }
      } else if ((arch === 'palm' || arch === 'desert') && palmFrondGeo && palmMat) {
        // Gently curved tropical/oasis palm trunk + radiating 7-frond rosette
        for (let seg = 0; seg < 3; seg++) {
          const lean = seg * 0.05;
          stems.push([
            m
              .clone()
              .multiply(new T.Matrix4().makeTranslation(lean, 0.14 + seg * 0.26, 0))
              .multiply(new T.Matrix4().makeRotationZ(-0.14 - seg * 0.06))
              .scale(new V(0.055 - seg * 0.008, 0.28, 0.055 - seg * 0.008)),
          ]);
        }
        const top = m.clone().multiply(new T.Matrix4().makeTranslation(0.14, 0.82, 0));
        for (let fIdx = 0; fIdx < 7; fIdx++) {
          const a = (fIdx / 7) * Math.PI * 2 + i * 0.5;
          fronds.push([
            top
              .clone()
              .multiply(new T.Matrix4().makeRotationY(a))
              .multiply(new T.Matrix4().makeRotationX(-0.12))
              .scale(new V(0.36, 0.36, 0.36)),
            col,
          ]);
        }
      } else if (arch === 'cypress' && cypressConeGeo) {
        // Tall slender Tuscan / Mediterranean cypress spire
        stems.push([
          m
            .clone()
            .multiply(new T.Matrix4().makeTranslation(0, 0.14, 0))
            .scale(new V(0.05, 0.28, 0.05)),
        ]);
        for (let tier = 0; tier < 3; tier++) {
          const rad = (.17-tier*.042)*(1+.15*Math.sin(i*3+tier));
          const y = 0.42 + tier * 0.24;
          shapes.push([
            m
              .clone()
              .multiply(new T.Matrix4().makeTranslation(0, y, 0))
              .scale(new V(rad, 0.34 - tier * 0.06, rad)),
            col,
          ]);
        }
      } else if (snow) {
        stems.push([
          m
            .clone()
            .multiply(new T.Matrix4().makeTranslation(0, 0.28, 0))
            .scale(new V(0.068, 0.58, 0.068)),
        ]);
        for (let j = 0; j < 3; j++) {
          const w = 0.30 - j * 0.068;
          const y = 0.38 + j * 0.20;
          shapes.push([
            m
              .clone()
              .multiply(new T.Matrix4().makeTranslation(0, y, 0))
              .scale(new V(w, w * 0.85, w)),
            0xffffff,
          ]);
        }
      } else {
        // Multi-lobed plush umbrella/cloud tree crown (broadleaf, sakura, autumn)
        stems.push([
          m
            .clone()
            .multiply(new T.Matrix4().makeTranslation(0, 0.28, 0))
            .scale(new V(0.068, 0.58, 0.068)),
        ]);
        shapes.push([
          m
            .clone()
            .multiply(new T.Matrix4().makeTranslation(0, 0.78, 0))
            .scale(new V(0.28, 0.22, 0.28)),
          tint,
        ]);
        for (let j = 0; j < 5; j++) {
          const a = j * 1.257 + i * 0.9;
          if(!mini){
            const arm=m.clone().multiply(new T.Matrix4().makeRotationY(-a)).multiply(new T.Matrix4().makeTranslation(.10,.50,0)).multiply(new T.Matrix4().makeRotationZ(-.62));
            stems.push([arm.scale(new V(.026,.39,.026))]);
          }
          const w = 0.20 + 0.035 * Math.sin(i + j * 2.1);
          shapes.push([
            m
              .clone()
              .multiply(
                new T.Matrix4().makeTranslation(0.18 * Math.cos(a), 0.62 + 0.06 * Math.sin(j * 3), 0.18 * Math.sin(a)),
              )
              .scale(new V(w * 1.15, w * 0.85, w * 1.15)),
            tint,
          ]);
        }
      }
    }

    if (stems.length) batch(far, farStemGeo, bark, stems, '远树干', true);
    if (fronds.length && palmFrondGeo && palmMat) batch(far, palmFrondGeo, palmMat, fronds, '棕榈叶', true);
    if (shapes.length) batch(far, cypressConeGeo ?? farCanopyGeo, farCanopyMat, shapes, '远树冠', true);

    const center = g.point(trees[0].n);
    groups.push({ node, far, center });
    const useNode = detailed && useStandardTrees;
    node.visible = useNode;
    far.visible = !useNode;
  }

  if (!detailed || !useStandardTrees) {
    trunk?.dispose();
    bough?.dispose();
    limbs?.dispose();
    leaf?.dispose();
    wood.dispose();
  }

  return (camera: T.Camera) => {
    for (const { node, far, center } of groups) {
      if (!useStandardTrees) {
        node.visible = false;
        far.visible = true;
        continue;
      }
      const d = camera.position.distanceTo(center);
      node.visible = detailed && (g.r <= 44 ? d < 140 : d < 105);
      far.visible = !node.visible;
    }
  };
}

/** Borrow the harbour reef library. Only the instance buffers belong to this scene. */
export async function lakeBed(root: T.Group, g: PlanetSurface, library: MarineModels) {
  const rng = random(g.p.seed + 142);
  for (const id of ['rocks', 'seaweed', 'seaweed_tall']) {
    const { scene } = await library.load(id);
    scene.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(scene);
    const center = bounds.getCenter(new V());
    const size = bounds.getSize(new V());
    const norm = new T.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z);
    const placements: any[] = [];
    const basin = g.at(11, -18);
    for (let i = 0; i < 82; i++) {
      const a = rng() * Math.PI * 2,
        d = 2.4 + rng() * 5.2,
        n = g.at(11 + d * Math.cos(a), -18 + d * Math.sin(a)),
        h = g.height(n);
      if (h > -0.55) continue;
      const outer = n.distanceTo(basin) * g.r > 4.25;
      if (!outer && id === 'seaweed_tall') continue;
      const height = outer ? 0.24 + 0.48 * rng() : 0.12 + 0.16 * rng();
      const scale = Math.min(-h * 0.55, height) / Math.max(0.01, id === 'rocks' ? Math.max(size.x, size.z) : size.y);
      placements.push(transform(g, n, scale, rng() * Math.PI * 2, h - 0.07).multiply(norm));
    }
    scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const m = new T.InstancedMesh(o.geometry, o.material, placements.length);
      m.userData.library = true;
      m.name = '凝露岛湖底 · ' + id;
      m.receiveShadow = true;
      placements.forEach((pose, i) => m.setMatrixAt(i, pose.clone().multiply(o.matrixWorld)));
      root.add(m);
    });
  }
}

export function pond(root: T.Group, g: PlanetSurface) {
  const ids: SimPondSpeciesId[] =
    g.p.id === 'sun' ? ['koi-kohaku', 'koi-showa', 'goldfish-comet'] : ['perch', 'golden-orfe', 'bluegill'];
  const species = extraFish
    .filter((s) => s.water === (g.p.id === 'ice' ? 'waterfall' : 'lake') && s.id.startsWith('fish-cove-'))
    .slice(0, 3);
  const fish = Array.from({ length: 22 }, (_, i) => {
    const parent = new T.Group();
    root.add(parent);
    const spec = species[Math.floor(i / 3) % species.length];
    const actor =
      i % 3
        ? spawnSimPondActor(ids[Math.floor(i / 2) % ids.length], { layer: 0, scale: 1.23, groundOnFeet: false })
        : null;
    const model = actor?.group ?? anglingFish(spec.id, false);
    if (!actor) {
      model.scale.setScalar(0.57);
      model.name = spec.name;
    }
    parent.add(model);
    return { parent, model, actor };
  });
  let last = 0;
  return {
    species,
    update(t: number) {
      const dt = Math.min(0.06, t - last);
      last = t;
      fish.forEach(({ parent, model, actor }, i) => {
        const a = t * (0.21 + (i % 4) * 0.032) + i * 2.4,
          rad = 1.3 + (i % 6) * 0.55,
          n = g.at(11 + rad * Math.sin(a), -18 + rad * 0.75 * Math.cos(a));
        parent.position.copy(g.point(n, Math.max(g.height(n) + 0.26, -0.42 - 0.25 * (i % 5) + 0.09 * Math.sin(t + i))));
        parent.quaternion.copy(align(n));
        model.rotation.y =
          Math.atan2(Math.cos(a), -0.75 * Math.sin(a)) - (actor ? 0 : Math.PI / 2) + 0.09 * Math.sin(5 * t + i);
        actor?.update(dt, 1.8, 0.17);
      });
    },
    dispose() {
      for (const { parent, model, actor } of fish) {
        parent.removeFromParent();
        model.removeFromParent();
        if (actor) actor.dispose();
        else disposeFish(model);
      }
    },
  };
}

const PACK_ALIAS: Record<string, string> = {
  'water-stilt': 'waterside-stilt-house',
  'water-lily': 'waterside-lily',
  reeds: 'waterside-reeds',
  'shore-stones': 'waterside-shore-stones',
};
const packGlbCache = new Map<string, Promise<T.Object3D>>();
const packLoader = new GLTFLoader();

async function loadLandscapeGlb(rawId: string): Promise<T.Object3D> {
  const id = PACK_ALIAS[rawId] ?? rawId;
  let promise = packGlbCache.get(id);
  if (!promise) {
    const url = landscapeAssetUrl(id, 'glb');
    const loaded: Promise<T.Object3D> = packLoader
      .loadAsync(url)
      .then((gltf) => gltf.scene)
      .catch((e) => {
        packGlbCache.delete(id);
        throw e;
      });
    packGlbCache.set(id, loaded);
    promise = loaded;
  }
  const clone = (await promise).clone(true);
  clone.traverse((o: any) => {
    o.layers.set(0);
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
      o.userData.library = true;
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(applyPlanetSoftWrap);
      }
    }
  });
  return clone;
}

export async function village(root: T.Group, g: PlanetSurface, mini: boolean) {
  const instances: any[] = [];
  const lamps: T.Vector3[] = [];
  const beacons:T.Group[]=[];
  try {
    for (const f of g.features.filter((f) => f.kind.startsWith('studio/'))) {
      const id = f.kind.slice(7);
      const def = BUILD_CATALOG.find((d) => d.sourceId === id);
      const node = new T.Group();
      root.add(node);
      node.userData.solidView=f.block>1;
      node.position.copy(g.point(f.n, g.height(f.n) - 0.07));
      node.quaternion.copy(align(f.n));
      node.rotateY(f.yaw ?? 0);

      if (def) {
        const prop: any = { id: f.id, itemId: def.id, x: 0, z: 0, y: 0, yaw: 0, scale: f.size / def.width };
        const visual = createStudioVisual(
          def,
          prop,
          () => 0,
          () => null,
        );
        if (!visual) throw Error(id);
        instances.push({ visual, prop });
        node.add(visual.group);
        await visual.group.userData.ready;
        node.traverse((o: any) => {
          o.layers.set(0);
          if (o.isMesh) {
            o.castShadow = o.receiveShadow = true;
            if (o.material) {
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              mats.forEach(applyPlanetSoftWrap);
            }
          }
        });
      } else {
        // Direct high-precision architecture / dreamworld GLB pack asset (cached & library-tagged for zero leaks)
        const obj = await loadLandscapeGlb(id);
        const bounds = new T.Box3().setFromObject(obj);
        const sz = bounds.getSize(new V());
        const horiz = Math.max(sz.x, sz.z, 0.2);
        const s = f.size / horiz;
        obj.scale.setScalar(s);
        obj.position.y = -bounds.min.y * s;
        node.add(obj);
      }

      if(f.block>1.4){
        // The studio and GLB caches also serve the island. Only own the material copies.
        const copies=new Map<T.Material,T.Material>();
        const restore:(()=>void)[]=[];
        const copy=(src:T.Material)=>{
          if(!(src instanceof T.MeshStandardMaterial))return src;
          if(!copies.has(src)){
            const mat=src.clone();
            mat.onBeforeCompile=src.onBeforeCompile;
            const key=src.customProgramCacheKey();
            mat.customProgramCacheKey=()=>key;
            mat.userData.sharedMap=true;
            if(id==='build-chapel'&&mat.userData.sharedHomeSurface&&mat.transparent){
              mat.emissive.set(0x9156cb);
              mat.emissiveIntensity=.52;
            }
            finishSurface(mat,'building');
            copies.set(src,mat);
          }
          return copies.get(src)!;
        };
        node.traverse(o=>{
          if(!(o instanceof T.Mesh))return;
          const original=o.material;
          o.material=Array.isArray(original)?original.map(copy):copy(original);
          restore.push(()=>{o.material=original;});
        });
        node.userData.cleanup=()=>{restore.forEach(fn=>fn());copies.forEach(m=>m.dispose());};
      }
      if (f.block > 1.4) {
        const baseMat = new T.MeshStandardMaterial({ color: g.p.terrain.clay, roughness: 0.9 });
        applyPlanetSoftWrap(baseMat);
        const base = new T.Mesh(new T.CylinderGeometry(f.block * 1.18, f.block * 1.27, 0.87, 20), baseMat);
        base.position.y = -0.49;
        base.receiveShadow = true;
        node.add(base);
      }
      if(!mini && id==='build-lighthouse'){
        // The lantern room occupies 74–87% of the tower. Measure it in the local
        // upright frame so the beam also tracks towers on the far hemisphere.
        const bounds=new T.Box3(),inverse=node.matrixWorld.clone();
        node.updateWorldMatrix(true,true);
        inverse.copy(node.matrixWorld).invert();
        node.traverse(o=>{
          if(!(o instanceof T.Mesh))return;
          o.geometry.computeBoundingBox();
          bounds.union(o.geometry.boundingBox!.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld)));
        });
        const top=bounds.max.y;
        if(Number.isFinite(top)&&top>0){
          const pivot=new T.Group();
          pivot.position.y=top*.807;
          const lens=new T.Mesh(new T.SphereGeometry(top*.035,12,8),new T.MeshBasicMaterial({color:0xffedaa}));
          const beam=new T.Mesh(new T.CylinderGeometry(top*.19,top*.025,top*1.32,24,1,true),new T.ShaderMaterial({
            transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
            vertexShader:`varying float reach;void main(){reach=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
            fragmentShader:`varying float reach;void main(){gl_FragColor=vec4(1.,.69,.26,.115*pow(1.-clamp(reach,0.,1.),2.));}`
          }));
          beam.rotation.z=-Math.PI/2;beam.position.x=top*.66;
          pivot.add(lens,beam);node.add(pivot);beacons.push(pivot);
        }
      }
      if (!mini && g.p.warmLights && f.block >= 1.8) {
        lamps.push(new V(0, 1.85, f.block + 0.7).applyQuaternion(node.quaternion).add(node.position));
      }
    }
  } catch (e) {
    instances.forEach((x) => x.visual.dispose());
    throw e;
  }
  // Three evaluates every point light in every lit fragment, even across the
  // planet. Keep a fixed program variant and fade at the nearest-light cutoff.
  const lights = lamps.slice(0, 4).map((position) => {
    const light = new T.PointLight(0xffb454, 28, 10, 1.5);
    light.position.copy(position);
    root.add(light);
    return light;
  });
  let last = 0;
  return {
    update(t: number, camera?: T.Camera) {
      for(const beacon of beacons)beacon.rotation.y=t*.42;
      if (camera && lamps.length > lights.length) {
        const eye = camera.position;
        lamps.sort((a, b) => a.distanceToSquared(eye) - b.distanceToSquared(eye));
        const cutoff = lamps[lights.length].distanceTo(eye);
        for (const [i, light] of lights.entries()) {
          light.position.copy(lamps[i]);
          light.intensity = 28 * ease((cutoff - lamps[i].distanceTo(eye)) / 2);
        }
      }
      const dt = Math.min(0.08, t - last);
      last = t;
      for (const { visual, prop } of instances)
        updateStudioVisual(
          visual,
          prop,
          t,
          dt,
          { x: 0, z: 0 },
          () => 0,
          () => null,
        );
    },
    dispose() {
      instances.forEach((x) => x.visual.dispose());
    },
  };
}
