import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { assetPaths } from '../world/linqi/studio/asset-paths.js';
import { forest, meadows, pond, village, lakeBed } from './ecology';
import { OCEAN_CAUSTICS_GLSL } from '../home/render/ocean-light';
import { getRenderStyle } from '../home/render/style-pref';
import { getTerrainSplatTextures } from '../home/render/terrain-splat';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { planetWater, type PlanetWaterOpaque } from './optics';
import { createPlanetRings, createCustomMonument, createMiniChartAccent } from './landmarks';
import type { PlanetLightUniforms, PlanetMeadowMotion, PlanetWaterRipples } from './fx';
import { V, Y, align, random, clamp, ease, PlanetSurface, getPlanet } from './world';

export interface PlanetAtmosphereColors {
  sunColor: number;
  sunIntensity: number;
  bounceColor: number;
  bounceIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  skyHorizon: number;
  skyZenith: number;
  haloWarm: number;
  haloCool: number;
  daylight: number;
}

export function planetPalette(id: string): PlanetAtmosphereColors {
  const a = getPlanet(id).atmo;
  return {
    sunColor: a.sunColor,
    sunIntensity: a.sunIntensity,
    bounceColor: a.bounceColor,
    bounceIntensity: a.bounceIntensity,
    hemiSky: a.hemiSky,
    hemiGround: a.hemiGround,
    hemiIntensity: a.hemiIntensity,
    skyHorizon: a.skyHorizon,
    skyZenith: a.skyZenith,
    haloWarm: a.haloWarm,
    haloCool: a.haloCool,
    daylight: a.daylight,
  };
}

/** Shared live watercolor wrap weight synced with Dew Island render style. */
const planetWatercolorWeight = { value: 0.9 };
export function syncPlanetMaterialStyle() {
  planetWatercolorWeight.value = getRenderStyle() === 'watercolor' ? 0.92 : 0.28;
}

/**
 * Injects soft velvety sky-bounce & warm sunlit rim onto planet buildings, wood, bridge planks and props,
 * matching Dew Island's pbr-materials.ts watercolor look while staying subtle in classic mode.
 */
export function applyPlanetSoftWrap(mat: T.Material) {
  if (!(mat instanceof T.MeshStandardMaterial) || mat.userData.softWrapped) return;
  mat.userData.softWrapped = true;
  mat.roughness = Math.max(mat.roughness, 0.72);
  mat.envMapIntensity = Math.max(mat.envMapIntensity ?? 1, 0.96);
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : 'star-std'}-softwrap`;
  mat.onBeforeCompile = (shader, renderer) => {
    prevCompile?.call(mat, shader, renderer);
    shader.uniforms.uPlanetSoftWrap = planetWatercolorWeight;
    shader.fragmentShader =
      'uniform float uPlanetSoftWrap;\n' +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        if (uPlanetSoftWrap > 0.01) {
          vec3 nV = normalize(vViewPosition);
          float rim = pow(1.0 - clamp(dot(nV, normal), 0.0, 1.0), 2.8);
          vec3 coolFill = diffuseColor.rgb * vec3(0.06, 0.105, 0.13);
          reflectedLight.indirectDiffuse += (coolFill * 0.75 + diffuseColor.rgb * vec3(0.14, 0.125, 0.09) * rim) * uPlanetSoftWrap;
        }`,
      );
  };
}

export const group = (parent?: any) => {
  const g = new T.Group();
  parent?.add(g);
  return g;
};
export function mesh(parent: any, geo: any, color: any, x = 0, y = 0, z = 0) {
  const mat = color?.isMaterial ? color : new T.MeshStandardMaterial({ color, roughness: 0.82 });
  if (!color?.isMaterial) applyPlanetSoftWrap(mat);
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const box = (p: any, c: any, x: number, y: number, z: number, w: number, h: number, d: number) =>
  mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
export function ball(p: any, c: any, x: number, y: number, z: number, a: number, b = a, d = a) {
  const m = mesh(p, new T.SphereGeometry(1, 18, 12), c, x, y, z);
  m.scale.set(a, b, d);
  return m;
}
export const glow = (color: any) => new T.MeshBasicMaterial({ color });
export function ring(p: any, c: any, r: number, y: number, w = 0.03) {
  const m = mesh(p, new T.TorusGeometry(r, w, 8, 96), c, 0, y, 0);
  m.rotation.x = Math.PI / 2;
  return m;
}

const cache = new Map<string, Promise<any>>();
export async function model(id: string) {
  const url = id === 'watermill' ? assetPaths['watermill.glb'] : '/models/star/' + id + '.glb';
  if (!cache.has(id))
    cache.set(
      id,
      new GLTFLoader()
        .loadAsync(url)
        .then((g) => g.scene)
        .catch((e) => {
          cache.delete(id);
          throw e;
        }),
    );
  const m = (await cache.get(id)).clone(true);
  if (id === 'starbud') {
    // Eliminate GLB hull seam & porthole clipping (GLTFLoader strips dots, e.g. piece.022 -> piece022):
    // - piece022 (dark porthole glass) had radius 0.69 poking past the curved cream hull outside the 0.65 bezel
    // - piece003 (mint lower belly frustum) & piece005 (mint nosecone) intersected the convex cream ellipsoid piece002
    let goldMat: T.Material | null = null;
    m.traverse((o: any) => {
      const key = typeof o.name === 'string' ? o.name.replace(/\./g, '') : '';
      if (key === 'piece022') {
        o.scale.set(0.58, 0.58, 0.12);
        o.position.z = 1.28;
      } else if (key === 'piece003') {
        o.scale.set(1.07, 1.02, 1.07);
      } else if (key === 'piece004') {
        o.scale.set(1.065, 1.05, 1.065);
      } else if (key === 'piece005') {
        o.scale.set(1.045, 1.0, 1.045);
      } else if (key === 'piece007') {
        o.scale.set(1.045, 1.05, 1.045);
      } else if (key === 'piece023' && o.isMesh) {
        goldMat = o.material;
      }
    });
    // Add a clean recessed gold porthole collar sleeve sealing bezel to curved hull from all side angles
    const collarMat = goldMat ?? new T.MeshStandardMaterial({ color: 0xf5b049, roughness: 0.42, metalness: 0.45 });
    const collar = new T.Mesh(new T.CylinderGeometry(0.64, 0.64, 0.34, 32, 1, true), collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 3.05, 1.17);
    collar.name = 'PortholeCollar';
    m.add(collar);
  }
  m.traverse((o: any) => {
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
      o.userData.library = true;
      if (o.material?.isMeshStandardMaterial) {
        if (o.material.name === 'FFDB78') {
          o.material.emissive.set(0xffbc55);
          o.material.emissiveIntensity = 1.2;
        }
        applyPlanetSoftWrap(o.material);
      }
    }
  });
  return m;
}

export function release(root: any) {
  const disposed = new Set<any>();
  function free(o: any) {
    if (o && !disposed.has(o)) {
      disposed.add(o);
      o.dispose?.();
    }
  }
  const cleanup: any[] = [];
  root.traverse((o: any) => {
    if (o.userData.cleanup) cleanup.push(o.userData.cleanup);
  });
  cleanup.forEach((fn) => fn());
  root.traverse((o: any) => {
    if (o.isInstancedMesh) free(o);
    if (o.userData.library) return;
    free(o.geometry);
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (!mat.alphaTest && !mat.userData?.sharedMap) free(mat.map);
        free(mat);
      }
    }
    if (o.shadow) free(o.shadow);
  });
  root.removeFromParent();
}

export interface PlanetLightRig {
  sun: T.DirectionalLight;
  bounce: T.DirectionalLight;
  hemi: T.HemisphereLight;
}

/** Three-point storybook light rig aligned with Dew Island's HomeRenderPipeline balance. */
export function createPlanetLights(scene: T.Scene, planetId = 'sun'): PlanetLightRig {
  const pal = planetPalette(planetId);
  const hemi = new T.HemisphereLight(pal.hemiSky, pal.hemiGround, pal.hemiIntensity);
  scene.add(hemi);

  const sun = new T.DirectionalLight(pal.sunColor, pal.sunIntensity);
  sun.position.set(18, 35, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 0.5, far: 180 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.radius = 2.6;
  sun.shadow.intensity = 0.84;
  sun.shadow.normalBias = 0.036;
  sun.shadow.bias = -0.00018;
  scene.add(sun, sun.target);

  // Opposite-side sky/sea bounce light fills shadow faces softly without flattening relief
  const bounce = new T.DirectionalLight(pal.bounceColor, pal.bounceIntensity);
  bounce.position.set(-22, 14, -18);
  scene.add(bounce, bounce.target);

  return { sun, bounce, hemi };
}

export function lights(scene: any) {
  return createPlanetLights(scene).sun;
}

/**
 * Generates a lightweight PMREM environment map tailored to the current planet (or star chart),
 * giving all PBR meshes grounded ambient GI and sky reflections matching Dew Island's DynamicIBL.
 */
export function bakePlanetIBL(renderer: T.WebGLRenderer, planetId: string) {
  const pal = planetPalette(planetId === 'chart' ? 'sun' : planetId);
  const isChart = planetId === 'chart';
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();
  const cubeRT = new T.WebGLCubeRenderTarget(64, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const cubeCam = new T.CubeCamera(0.1, 20, cubeRT);
  const envScene = new T.Scene();
  const envGeo = new T.SphereGeometry(10, 24, 12);
  const envMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new T.Color(isChart ? 0x2c6d92 : pal.skyZenith) },
      uHorizon: { value: new T.Color(isChart ? 0x62a9bd : pal.skyHorizon) },
      uGround: { value: new T.Color(pal.hemiGround) },
      uSunCol: { value: new T.Color(pal.sunColor) },
      uDay: { value: isChart ? 0.85 : pal.daylight },
    },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      precision highp float;
      varying vec3 vD;
      uniform vec3 uZenith, uHorizon, uGround, uSunCol;
      uniform float uDay;
      void main() {
        vec3 d = normalize(vD);
        vec3 sunDir = normalize(vec3(0.55, 0.72, -0.28));
        vec3 col;
        if (d.y >= -0.02) {
          col = mix(uHorizon, uZenith, smoothstep(-0.02, 0.78, d.y));
          float sunGlow = pow(max(dot(d, sunDir), 0.0), 10.0) * 0.45 * uDay;
          col = col * 0.72 + uSunCol * sunGlow;
        } else {
          col = mix(uHorizon * 0.48, uGround * (0.28 + 0.52 * uDay), smoothstep(-0.02, -0.65, d.y));
        }
        gl_FragColor = vec4(min(col, vec3(1.5)), 1.0);
      }`,
  });
  envScene.add(new T.Mesh(envGeo, envMat));

  const prevRT = renderer.getRenderTarget();
  cubeCam.update(renderer, envScene);
  const envRT = pmrem.fromCubemap(cubeRT.texture);
  renderer.setRenderTarget(prevRT);

  cubeRT.dispose();
  pmrem.dispose();
  envGeo.dispose();
  envMat.dispose();

  return {
    texture: envRT.texture,
    dispose() {
      envRT.dispose();
    },
  };
}

/**
 * Calm teal-cerulean storybook star sea + per-planet tailored atmosphere dome (daylight, golden, sakura, ink,
 * tropical, polar aurora, Martian dust, Jovian bands, nebula twilight & deep space).
 */
export function sky(scene: any, planetOrIce: string | boolean = false) {
  const isChart = planetOrIce === 'chart';
  const preset = typeof planetOrIce === 'string' && !isChart ? getPlanet(planetOrIce) : planetOrIce === true ? getPlanet('ice') : getPlanet('sun');
  const atmo = preset.atmo;
  const isDeepSpace = !isChart && (atmo.preset === 'deep-space' || atmo.preset === 'aurora');
  const t = { value: 0 },
    aurora = { value: isChart ? 0 : atmo.aurora },
    air = { value: 0 },
    dayWeight = { value: isChart ? 0 : atmo.preset === 'deep-space' ? 0.34 : atmo.preset === 'aurora' ? 0.14 : atmo.preset === 'nebula' ? 0.56 : 0.96 },
    up = { value: Y.clone() },
    sunDir = { value: new V(0.5, 0.75, -0.25).normalize() };

  const skyHor = new T.Color(atmo.skyHorizon);
  const skyZen = new T.Color(atmo.skyZenith);
  const skyMid = skyHor.clone().lerp(skyZen, 0.48);
  const sunTint = new T.Color(atmo.sunColor);
  const cLit = new T.Color(atmo.cloudTint);
  const cShade = new T.Color(atmo.cloudShade);

  const dome = mesh(
    scene,
    new T.SphereGeometry(1800, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        t,
        aurora,
        air,
        dayWeight,
        up,
        sunDir,
        uHor: { value: skyHor },
        uMid: { value: skyMid },
        uZen: { value: skyZen },
        uSunTint: { value: sunTint },
        uCloudLit: { value: cLit },
        uCloudShade: { value: cShade },
      },
      vertexShader: `
        varying vec3 d;
        void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        precision highp float;
        varying vec3 d;
        uniform float t, aurora, air, dayWeight;
        uniform vec3 up, sunDir, uHor, uMid, uZen, uSunTint, uCloudLit, uCloudShade;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.545); }
        float noise(vec2 p){
          vec2 a = floor(p), b = fract(p);
          b = b * b * (3.0 - 2.0 * b);
          return mix(mix(hash(a), hash(a + vec2(1.0, 0.0)), b.x), mix(hash(a + vec2(0.0, 1.0)), hash(a + 1.0), b.x), b.y);
        }
        float fbm(vec2 p) {
          float f = 0.0, a = 0.52;
          for (int i = 0; i < 4; i++) {
            f += a * noise(p);
            p = mat2(1.68, 1.08, -1.08, 1.68) * p;
            a *= 0.5;
          }
          return f;
        }
        void main() {
          vec3 n = normalize(d);
          vec2 u = n.xy + vec2(n.z * 0.42, n.z * 0.18);
          float soft = fbm(u * 2.1 + t * 0.004);
          float wisp = fbm(u * 4.4 - t * 0.006);

          // Calm dreamy teal-cerulean storybook star sea
          vec3 seaDeep = vec3(0.030, 0.115, 0.195);
          vec3 seaMid = vec3(0.072, 0.255, 0.345);
          vec3 seaMist = vec3(0.145, 0.405, 0.465);
          float gradY = smoothstep(-0.65, 0.65, n.y * 0.7 + n.x * 0.3);
          vec3 c = mix(seaMid, seaDeep, gradY * 0.72);
          float band = exp(-2.4 * abs(n.y * 0.85 + 0.28 * n.x + (soft - 0.5) * 0.65));
          c = mix(c, seaMist, band * (0.28 + 0.22 * wisp));
          c += mix(vec3(0.06, 0.04, 0.14), vec3(0.02, 0.14, 0.16), soft) * band * 0.34;

          // Tailored planet atmosphere dome
          float alt = dot(n, up);
          vec3 daylight = mix(uHor, uMid, smoothstep(-0.18, 0.22, alt));
          daylight = mix(daylight, uZen, smoothstep(0.22, 0.82, alt));

          // Mie sun halo & creamy horizon scatter
          float sunCos = max(dot(n, normalize(sunDir)), 0.0);
          daylight += uSunTint * (pow(sunCos, 12.0) * 0.28 + pow(sunCos, 96.0) * 0.55) * smoothstep(-0.15, 0.2, alt);

          // Soft layered storybook cumulus clouds tinted to planet palette
          float cloudN = fbm(u * 3.4 + vec2(t * 0.008, -t * 0.004));
          float cloudMask = smoothstep(0.49, 0.68, cloudN + 0.08 * sin(alt * 6.0)) * smoothstep(-0.16, 0.14, alt) * (1.0 - smoothstep(0.58, 0.92, alt));
          vec3 cloudCol = mix(uCloudShade, uCloudLit * 1.08, smoothstep(0.49, 0.74, cloudN) + pow(sunCos, 4.0) * 0.25);
          daylight = mix(daylight, cloudCol, cloudMask * 0.78);

          c = mix(c, daylight, air * dayWeight);

          // Polar aurora ribbons (weighted per planet)
          if (aurora > 0.01) {
            float h = alt - 0.24 - 0.12 * sin(5.5 * u.x + t * 0.19) - 0.07 * sin(11.0 * u.x - t * 0.14);
            vec3 aurCol = mix(vec3(0.08, 0.88, 0.56), vec3(0.48, 0.22, 0.90), smoothstep(0.0, 0.38, h));
            c += aurora * aurCol * exp(-abs(h) * 6.4) * (0.48 + 0.52 * noise(vec2(72.0 * u.x + t * 0.25, t * 0.18))) * 1.15;
          }

          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.castShadow = dome.receiveShadow = false;
  dome.renderOrder = -3;

  const rng = random(43);
  const pos: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < 3200; i++) {
    const a = rng() * 6.283,
      y = rng() * 2 - 1,
      s = Math.sqrt(1 - y * y);
    pos.push(950 * s * Math.sin(a), 950 * y, 950 * s * Math.cos(a));
    col.push(...new T.Color(i % 4 ? 0xfff2cc : 0xb4f0ff).multiplyScalar(0.32 + rng() * 0.68).toArray());
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const stars = new T.Points(
    geo,
    new T.PointsMaterial({ vertexColors: true, size: 1.75, sizeAttenuation: false, depthWrite: false, transparent: true, opacity: 0.85 }),
  );
  dome.add(stars);

  // Twinkling warm golden 4-point storybook sparkles (matching reference star chart)
  const sparkles: { node: T.Group; phase: number; base: number }[] = [];
  for (let i = 0; i < 72; i++) {
    const a = rng() * 6.28,
      y = rng() * 1.9 - 0.95,
      k = Math.sqrt(1 - y * y),
      star = group(dome);
    star.position.set(650 * k * Math.cos(a), 650 * y, 650 * k * Math.sin(a));
    star.lookAt(0, 0, 0);
    const size = 1.15 + rng() * 2.15;
    const warm = i % 3 !== 0;
    const m1 = ball(star, glow(warm ? 0xffe48d : 0xd6f6ff), 0, 0, 0, size * 0.18, size, 0.8);
    const m2 = ball(star, glow(0xfff8d6), 0, 0, 0, size * 0.82, size * 0.16, 0.8);
    m1.castShadow = m1.receiveShadow = m2.castShadow = m2.receiveShadow = false;
    sparkles.push({ node: star, phase: rng() * 6.28, base: 1 });
  }

  const streak = group(dome);
  for (let i = 0; i < 12; i++) {
    const b = ball(streak, glow(0xffefc2), -i * 0.55, i * 0.17, 0, 0.25 * (1 - i / 12));
    b.castShadow = b.receiveShadow = false;
  }

  return (time: number, camera: any, atmosphere = 0, sunDirection?: T.Vector3) => {
    air.value = atmosphere;
    up.value.copy(camera.up);
    if (sunDirection) sunDir.value.copy(sunDirection).normalize();
    const showStars = isDeepSpace || atmo.preset === 'nebula' || atmosphere < 0.68;
    stars.visible = showStars;
    for (const sp of sparkles) {
      sp.node.visible = showStars;
      if (showStars) sp.node.scale.setScalar(0.76 + 0.34 * Math.sin(time * 2.1 + sp.phase));
    }
    t.value = time;
    dome.position.copy(camera.position);
    stars.rotation.y = time * 0.0018;
    const s = time % 18;
    streak.visible = showStars && s < 2;
    streak.position.set(-90 + s * 96, 49 - s * 31, -130);
  };
}

/** Outer translucent atmospheric rim halo shell that softly lifts every planet off the starry sky. */
function atmosphereShell(g: PlanetSurface, light: PlanetLightUniforms, mini: boolean) {
  const pal = planetPalette(g.p.id);
  const geo = new T.SphereGeometry(g.r * (mini ? 1.15 : 1.13), 48, 32);
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      uSunDir: light.uSunDir,
      uWarm: { value: new T.Color(pal.haloWarm) },
      uCool: { value: new T.Color(pal.haloCool) },
      uStrength: { value: mini ? 0.92 : 0.22 },
    },
    vertexShader: `
      varying vec3 vNormalW, vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      precision highp float;
      varying vec3 vNormalW, vWorld;
      uniform vec3 uSunDir, uWarm, uCool;
      uniform float uStrength;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorld);
        // BackSide normal points outward; near silhouette dot(-N, V) approaches 0
        float viewEdge = clamp(dot(-N, V), 0.0, 1.0);
        float halo = pow(clamp(1.0 - viewEdge, 0.0, 1.0), 2.8) * smoothstep(0.0, 0.36, viewEdge);
        float sunSide = clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uCool, uWarm, smoothstep(0.25, 0.85, sunSide));
        float alpha = halo * (0.42 + 0.58 * sunSide) * uStrength;
        gl_FragColor = vec4(col * alpha, alpha);
      }`,
  });
  const m = new T.Mesh(geo, mat);
  m.name = '星球大气柔光壳';
  m.renderOrder = 3;
  return m;
}

/** Plush multi-lobed storybook cloud banks with warm sunlit top & cool sky shadow underneath. */
function plushClouds(root: T.Group, g: PlanetSurface, light: PlanetLightUniforms, mini: boolean) {
  const clouds = group(root);
  const atmo = g.p.atmo;
  const bankCount = mini ? Math.min(4, Math.max(2, Math.round(atmo.cloudCount * 0.5))) : atmo.cloudCount;
  if (bankCount <= 0) return clouds;
  const cloudMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uSunDir: light.uSunDir,
      uDaylight: light.uDaylight,
      uLitCol: { value: new T.Color(atmo.cloudTint) },
      uShadeCol: { value: new T.Color(atmo.cloudShade) },
    },
    vertexShader: `
      varying vec3 vN, vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      precision highp float;
      varying vec3 vN, vW;
      uniform vec3 uSunDir, uLitCol, uShadeCol;
      uniform float uDaylight;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        vec3 L = normalize(uSunDir);
        float wrap = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uShadeCol, uLitCol * 1.04, smoothstep(0.15, 0.88, wrap)) * (0.42 + 0.58 * uDaylight);
        float softEdge = smoothstep(0.06, 0.45, abs(dot(N, V)));
        gl_FragColor = vec4(col, softEdge * 0.74);
        #include <colorspace_fragment>
      }`,
  });

  const puffGeo = new T.SphereGeometry(1, mini ? 10 : 14, mini ? 8 : 10);
  for (let i = 0; i < bankCount; i++) {
    const a = i * 2.399 + 0.5 + g.p.seed * 0.01;
    const lat = 0.34 * Math.sin(2.7 * i + 0.4);
    const n = new V(Math.cos(a), lat, Math.sin(a)).normalize();
    const bank = group(clouds);
    bank.position.copy(g.point(n, g.r * (mini ? 0.18 : 0.21)));
    bank.quaternion.copy(align(n));
    const puffs: [number, number, number, number, number, number][] = [
      [0, 0.14, 0, 1.05, 0.52, 0.72],
      [-0.78, -0.02, 0.12, 0.78, 0.40, 0.60],
      [0.82, -0.04, -0.08, 0.74, 0.38, 0.58],
      [-0.36, 0.24, -0.18, 0.68, 0.44, 0.56],
      [0.38, 0.20, 0.22, 0.64, 0.42, 0.54],
    ];
    const scale = g.r * (mini ? 0.056 : 0.052);
    for (const [px, py, pz, sx, sy, sz] of puffs) {
      const m = new T.Mesh(puffGeo, cloudMat);
      m.position.set(px * scale, py * scale, pz * scale);
      m.scale.set(sx * scale, sy * scale, sz * scale);
      m.castShadow = m.receiveShadow = false;
      m.renderOrder = 2;
      bank.add(m);
    }
  }
  return clouds;
}

/**
 * Calibrated spherical terrain tailored per planet:
 * - Supports all 30 planets' bespoke surface palettes, banded gas-giant strata, desert oasis rims, snow peaks
 * - Sculptural turf-lip contact shadow + layered shore & clay stratification
 * - Procedural storybook clover/star blossom motif visible from orbit
 */
function land(g: PlanetSurface, mini: boolean, time: { value: number }, shared: any, light: PlanetLightUniforms) {
  const ts = g.p.terrain;
  const snow = ts.frost >= 0.7;
  const r = g.r;
  const pal = planetPalette(g.p.id);
  // Keep Star Chart silky fast for 30 planets (26 segments = ~4K verts/globe), full detail on landing
  const segments = mini ? 26 : r <= 44 ? 132 : r <= 82 ? 172 : 208;
  const cube = new T.BoxGeometry(2, 2, 2, segments, segments, segments);
  cube.deleteAttribute('normal');
  cube.deleteAttribute('uv');
  const geo = mergeVertices(cube, 1e-6);
  cube.dispose();

  // Compress the grid around the axes, keeping all twelve cube edges welded.
  const density = snow && !mini ? 2.35 : 1.6;
  const warp = (v: number) => Math.sinh(v * density) / Math.sinh(density);
  const raw = geo.attributes.position;
  for (let i = 0; i < raw.count; i++) raw.setXYZ(i, warp(raw.getX(i)), warp(raw.getY(i)), warp(raw.getZ(i)));

  const pos = geo.attributes.position;
  const colors: number[] = [];
  const n = new V();
  const c = new T.Color();
  const darkCol = new T.Color(ts.grassDark);
  const lightCol = new T.Color(ts.grassLight);
  const peakCol = ts.peakColor != null ? new T.Color(ts.peakColor) : null;
  const bandCol = ts.bandColor != null ? new T.Color(ts.bandColor) : null;
  const oasisCol = new T.Color(g.p.flora.grassTip);

  // Bake soft canopy & building contact AO directly into terrain vertices
  const cells = new Map<string, any[]>();
  for (const tree of [...g.trees, ...g.features.filter((f) => f.block && f.kind !== 'rocket')]) {
    const [x, y, z] = tree.n
      .clone()
      .multiplyScalar(r / 12)
      .toArray()
      .map(Math.floor);
    for (let a = x - 1; a <= x + 1; a++)
      for (let b = y - 1; b <= y + 1; b++)
        for (let d = z - 1; d <= z + 1; d++) {
          const key = [a, b, d].join();
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key)!.push(tree);
        }
  }

  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    const h = g.height(n);
    const x = n.x * r,
      z = n.z * r;
    const tint = clamp(
      0.54 +
        0.34 * g.noise.noise3d(x * 0.083, n.y * r * 0.083, z * 0.083) +
        0.12 * g.noise.noise3d(x * 0.41, n.y * r * 0.41, z * 0.41),
    );
    c.copy(darkCol).lerp(lightCol, tint);

    // Latitudinal gas-giant or sandstone strata bands
    if (ts.bandContrast > 0.01 && bandCol) {
      const bandWave = 0.5 + 0.5 * Math.sin(n.y * 18.0 + g.noise.noise3d(n.x * 2.4, n.y * 2.4, n.z * 2.4) * 1.6);
      c.lerp(bandCol, bandWave * ts.bandContrast);
    }

    // Lush oasis green strip hugging waterways on desert / Martian worlds
    if (ts.oasisGrassOnly && h > 0.2 && h < 2.25) {
      const oasisW = 1 - ease((h - 0.85) / 1.35);
      c.lerp(oasisCol, oasisW * 0.72);
    }

    let shade = 1;
    for (const tree of cells.get(
      n
        .clone()
        .multiplyScalar(r / 12)
        .toArray()
        .map(Math.floor)
        .join(),
    ) ?? []) {
      const d = (n.distanceTo(tree.n) * r) / tree.size;
      shade = Math.min(shade, 0.46 + 0.54 * ease(d / 0.56));
    }
    c.multiplyScalar(shade);
    if (peakCol && h > 6.5) c.lerp(peakCol, clamp((h - 6.5) / 5.5) * 0.55);
    colors.push(c.r, c.g, c.b);
    n.multiplyScalar(r + h);
    pos.setXYZ(i, n.x, n.y, n.z);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.85 });
  const globeZoom = { value: mini ? 1 : 0 };
  mat.userData.globeZoom = globeZoom;

  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 vSoil; varying vec3 vSoilNormalW;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSoil = position;\nvSoilNormalW = normalize(mat3(modelMatrix) * normalize(position));',
      );
    const tex = getTerrainSplatTextures()!;
    s.uniforms.tCaustics = shared.tCaustics;
    s.uniforms.starTime = time;
    s.uniforms.turf = { value: tex.turfAlbedo };
    s.uniforms.sand = { value: tex.sandAlbedo };
    s.uniforms.turfN = { value: tex.turfNormal };
    s.uniforms.planetR = { value: r };
    s.uniforms.frost = { value: ts.frost };
    s.uniforms.uGlobeZoom = globeZoom;
    s.uniforms.uSunDir = light.uSunDir;
    s.uniforms.uDaylight = light.uDaylight;
    s.uniforms.uHaloWarm = { value: new T.Color(pal.haloWarm) };
    s.uniforms.uHaloCool = { value: new T.Color(pal.haloCool) };
    s.uniforms.uSoftWrap = planetWatercolorWeight;
    s.uniforms.uShoreSand = { value: new T.Color(ts.shoreSand) };
    s.uniforms.uClay = { value: new T.Color(ts.clay) };
    s.uniforms.uBedDeep = { value: new T.Color(ts.bedDeep) };
    s.uniforms.uBedShallow = { value: new T.Color(ts.bedShallow) };
    s.uniforms.uPathCol = { value: new T.Color(ts.pathColor) };
    s.uniforms.uMotifA = { value: new T.Color(ts.motifColorA) };
    s.uniforms.uMotifB = { value: new T.Color(ts.motifColorB) };
    s.uniforms.uMotifStrength = { value: ts.motifStrength };

    s.fragmentShader =
      OCEAN_CAUSTICS_GLSL +
      `uniform float starTime, planetR, frost, uGlobeZoom, uDaylight, uSoftWrap, uMotifStrength;
       uniform vec3 uSunDir, uHaloWarm, uHaloCool, uShoreSand, uClay, uBedDeep, uBedShallow, uPathCol, uMotifA, uMotifB;
       uniform sampler2D turf, sand, turfN;
       varying vec3 vSoil, vSoilNormalW;

       float motifHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
       vec3 meadowMotif(vec2 uv) {
         vec2 cell = floor(uv), f = fract(uv) - 0.5;
         float rnd = motifHash(cell);
         if (rnd < 0.62) return vec3(0.0);
         vec2 off = (vec2(motifHash(cell + 7.1), motifHash(cell + 19.3)) - 0.5) * 0.42;
         vec2 d = f - off;
         float ang = atan(d.y, d.x) + rnd * 6.28;
         float rad = length(d);
         float petals = 0.14 + 0.055 * cos(ang * 5.0);
         float shape = 1.0 - smoothstep(petals * 0.68, petals, rad);
         float isFlower = step(0.84, rnd);
         return mix(uMotifA, uMotifB, isFlower) * shape * mix(0.24, 0.42, isFlower);
       }\n` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 q = vSoil;
          vec3 unitQ = normalize(q);
          float h = length(q) - planetR + 0.032 * sin(3.0 * q.x + sin(q.z * 3.0)) + 0.016 * sin(q.y * 9.0 + q.z * 5.0);

          vec3 bank = mix(uShoreSand, uClay, smoothstep(0.22, 0.34, h));
          float turfLipShadow = smoothstep(0.56, 0.74, h) * (1.0 - smoothstep(0.76, 0.89, h));
          bank = mix(bank, uClay * 0.58, turfLipShadow * 0.82);
          float grassMask = smoothstep(0.76, 0.88, h);
          vec3 grassCol = diffuseColor.rgb;
          grassCol *= 1.0 + 0.10 * smoothstep(0.78, 0.92, h) * (1.0 - smoothstep(0.92, 1.25, h));
          bank = mix(bank, grassCol, grassMask);

          vec3 bed = mix(uBedDeep, uBedShallow, smoothstep(-3.4, -0.08, h));
          diffuseColor.rgb = mix(bed, bank, smoothstep(-0.08, 0.07, h));

          vec3 weights = pow(abs(unitQ), vec3(5.0));
          weights /= dot(weights, vec3(1.0));
          vec3 turfColor =
            texture2D(turf, q.zy * 0.36).rgb * weights.x +
            texture2D(turf, q.xz * 0.36).rgb * weights.y +
            texture2D(turf, q.xy * 0.36).rgb * weights.z;
          vec2 uvS = q.xz * 0.26 + q.y * vec2(0.17, 0.11);
          vec3 sandColor = texture2D(sand, uvS).rgb;

          float trail = abs(q.x - 0.7 * sin(q.z)) + 0.12 * sin(4.0 * q.z) + 0.09 * sin(9.0 * q.x + q.z);
          float path = (1.0 - smoothstep(0.68, 1.24, trail)) * smoothstep(0.0, 3.0, q.y) * (1.0 - smoothstep(7.0, 11.0, abs(q.z))) * smoothstep(1.0, 1.4, h);
          diffuseColor.rgb *= mix(vec3(1.0), clamp(turfColor * 1.16 + 0.04, 0.74, 1.18), grassMask * (1.0 - frost * 0.75));
          diffuseColor.rgb = mix(diffuseColor.rgb, uPathCol, path * 0.80);
          diffuseColor.rgb *= 0.88 + 0.26 * sandColor.r;

          float motifWeight = grassMask * (1.0 - path) * uMotifStrength * mix(0.06, 0.94, uGlobeZoom);
          if (motifWeight > 0.01) {
            float scaleM = 1.65 / max(1.0, planetR / 32.0);
            vec3 mCol =
              meadowMotif(q.zy * scaleM) * weights.x +
              meadowMotif(q.xz * scaleM) * weights.y +
              meadowMotif(q.xy * scaleM) * weights.z;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.82 + mCol * 0.95, clamp(length(mCol) * motifWeight * 1.35, 0.0, 0.58));
          }

          if (h < 0.0) {
            diffuseColor.rgb = lightSeabed(diffuseColor.rgb, oceanCaustics(vec3(q.x, h, q.z), normalize(uSunDir), 0.0, starTime, uDaylight, 0.0), -h, 0.8);
          }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          vec2 nSlope = texture2D(turfN, vSoil.xz * 0.42 + vSoil.y * vec2(0.29, 0.17)).rg * 2.0 - 1.0;
          normal = normalize(normal + vec3(nSlope.x, nSlope.y, 0.0) * 0.09);`,
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          vec3 vDir = normalize(vViewPosition);
          vec3 wN = normalize(vSoilNormalW);
          float rim = pow(1.0 - clamp(dot(vDir, normal), 0.0, 1.0), 3.0);
          float sunSide = clamp(dot(wN, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
          vec3 shadowLift = diffuseColor.rgb * mix(vec3(0.055, 0.115, 0.145), vec3(0.04, 0.08, 0.16), frost);
          reflectedLight.indirectDiffuse += shadowLift * (0.65 + 0.55 * uSoftWrap) * (1.0 - sunSide * 0.45);
          vec3 atmoRim = mix(uHaloCool, uHaloWarm, smoothstep(0.28, 0.82, sunSide));
          reflectedLight.indirectDiffuse += atmoRim * rim * mix(0.14, 0.48, uGlobeZoom) * (0.45 + 0.55 * uDaylight);`,
        );
  };
  return { geo, mat, globeZoom };
}

export async function globe(
  g: PlanetSurface,
  mini: boolean,
  shared: any,
  marine?: Parameters<typeof lakeBed>[2],
  opts?: {
    ripples?: PlanetWaterRipples;
    waterOpaque?: PlanetWaterOpaque;
    meadowMotion?: PlanetMeadowMotion;
  },
) {
  const root = group();
  const pal = planetPalette(g.p.id);
  const time = { value: 0 };
  const light: PlanetLightUniforms = {
    uSunDir: { value: new V(0.55, 0.72, -0.28).normalize() },
    uSunColor: { value: new T.Color(pal.sunColor) },
    uSkyHorizon: { value: new T.Color(pal.skyHorizon) },
    uSkyZenith: { value: new T.Color(pal.skyZenith) },
    uDaylight: { value: pal.daylight },
    uTime: time,
  };

  const motions: ((t: number) => void)[] = [];
  const { geo, mat, globeZoom } = land(g, mini, time, shared, light);
  const landMesh = mesh(root, geo, mat);
  landMesh.name = '星球地表';

  const water = planetWater(g, geo, time, shared, opts?.ripples, opts?.waterOpaque);
  root.add(water);

  const halo = atmosphereShell(g, light, mini);
  root.add(halo);

  // Planetary rings (Saturn, Uranus, Neptune, Jupiter, Dream) — visible both on chart and overhead on surface!
  if (g.p.rings) {
    root.add(createPlanetRings(g.r, g.p.rings, light, mini));
  }

  const trees = forest(root, g, light, mini);
  const grass = mini ? null : meadows(root, g, light, opts?.meadowMotion);
  const fish = mini || !g.p.water.swimmableFish ? null : pond(root, g);

  let homes: Awaited<ReturnType<typeof village>> | undefined;
  root.userData.cleanup = () => {
    grass?.dispose();
    fish?.dispose();
    homes?.dispose();
  };
  try {
    if (marine && !mini && g.p.water.swimmableFish) await lakeBed(root, g, marine);
    if (!mini) homes = await village(root, g, mini);
  } catch (e) {
    release(root);
    throw e;
  }

  let ship: any;
  try {
    if (mini && g.p.id !== 'sun') {
      const accent = createMiniChartAccent(g.p);
      if (accent) {
        const anchor = g.at(-6, -8);
        accent.position.copy(g.point(anchor, Math.max(0.5, g.height(anchor)) - 0.1));
        accent.quaternion.copy(align(anchor));
        root.add(accent);
      }
    }
    for (const f of g.features) {
      if (f.kind.startsWith('studio/') || (mini && f.kind !== 'windmill')) continue;
      const mount = group(root);
      mount.position.copy(g.point(f.n, g.height(f.n) - 0.08));
      mount.quaternion.copy(align(f.n));
      if (f.yaw) mount.rotateY(f.yaw);
      if (f.kind.startsWith('monument/')) {
        const mon = createCustomMonument(f.kind.slice(9), g.p, motions);
        const bounds = new T.Box3().setFromObject(mon);
        const size = bounds.getSize(new V());
        const s = f.size / Math.max(size.x, size.y, size.z, 1);
        mon.scale.setScalar(s);
        mon.position.y = -bounds.min.y * s;
        mount.add(mon);
        if (f.block > 1.2) {
          mesh(mount, new T.CylinderGeometry(f.block + 0.45, f.block + 0.68, 1.35, 20), g.p.terrain.clay, 0, -0.69, 0);
        }
        continue;
      }
      if (f.kind === 'bridge') {
        mount.position.copy(g.point(f.n, 1.8));
        for (let i = -12; i <= 12; i++)
          box(
            mount,
            [0xb37747, 0xbf8552, 0xb77948, 0xa96d41, 0xbc8050][(i + 12) % 5],
            i * 0.53,
            0,
            0,
            0.52,
            0.21,
            2.55,
          );
        for (const end of [-1, 1]) box(mount, 0x857363, end * 6.18, -0.56, 0, 0.84, 0.91, 2.31);
        for (const z of [-1.2, 1.2]) {
          box(mount, 0x885538, 0, 0.86, z, 13, 0.1, 0.1);
          for (let i = -6; i <= 6; i += 3) box(mount, 0x754632, i, -0.34, z, 0.19, 2.54, 0.19);
        }
        continue;
      }
      if (f.kind === 'spring') {
        mount.position.copy(g.point(f.n, 0));
        for (let i = 0; i < 9; i++) {
          const m = ball(
            mount,
            new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, depthWrite: false }),
            Math.sin(i) * 3,
            0,
            Math.cos(i) * 3,
            0.85,
            0.38,
            0.75,
          );
          m.castShadow = m.receiveShadow = false;
          motions.push((t) => {
            m.position.y = (t * 0.52 + i) % 3;
            m.material.opacity = 0.16 * (1 - m.position.y / 3);
          });
        }
        continue;
      }
      if (f.kind === 'treehouse') {
        mesh(mount, new T.CylinderGeometry(1, 1.5, 6, 12), 0x764631, 0, 3, 0);
        box(mount, 0xa67147, 0, 5, 0, 6, 0.3, 5);
        for (let i = 0; i < 7; i++)
          ball(mount, 0x489447, 2.7 * Math.sin(i), 8.8 + Math.sin(i * 3), 2.7 * Math.cos(i), 2.8);
      }
      const obj = await model(f.kind === 'rocket' ? 'starbud' : f.kind === 'treehouse' ? 'cabin' : f.kind);
      mount.add(obj);
      const bounds = new T.Box3().setFromObject(obj);
      const size = bounds.getSize(new V());
      const s = f.kind === 'treehouse' ? 1 : f.size / Math.max(size.y, size.x, size.z);
      obj.scale.multiplyScalar(s);
      obj.position.y = (f.kind === 'treehouse' ? 5 : 0) - bounds.min.y * s;
      if (f.kind === 'rocket') {
        ship = mount;
        obj.traverse((o: any) => {
          if (o.name.startsWith('Passenger')) o.visible = false;
        });
      } else mesh(mount, new T.CylinderGeometry(f.block + 0.45, f.block + 0.65, 1.35, 24), 0x906545, 0, -0.69, 0);
      if (f.kind === 'windmill') {
        const hub = group(obj);
        hub.position.set(0, 5.25, 1.94);
        obj.updateWorldMatrix(true, true);
        hub.updateWorldMatrix(true, false);
        const blades: any[] = [];
        obj.traverse((o: any) => {
          if (o.name.startsWith('Sail')) blades.push(o);
        });
        blades.forEach((o) => hub.attach(o));
        motions.push((t) => (hub.rotation.z = t * 0.36));
      }
    }
  } catch (e) {
    release(root);
    throw e;
  }

  const clouds = plushClouds(root, g, light, mini);

  // Per-planet ambient airborne atmosphere particles (butterflies, sakura/autumn petals, snow, embers, fireflies, spores, lanterns)
  if (!mini && g.p.particles !== 'none') {
    const kind = g.p.particles;
    const count = kind === 'butterflies' ? 16 : kind === 'lanterns' ? 14 : 26;
    for (let i = 0; i < count; i++) {
      const n = g.at(Math.sin(i * 3.2) * 14, Math.cos(i * 2.5) * 14);
      const anchor = group(root);
      anchor.position.copy(g.point(n, Math.max(0, g.height(n)) + (kind === 'lanterns' ? 2.8 : 1.4)));
      anchor.quaternion.copy(align(n));
      const actor = group(anchor);
      if (kind === 'butterflies') {
        const left = ball(actor, 0xffb845, -0.075, 0, 0, 0.095, 0.014, 0.061);
        const right = ball(actor, 0xffe788, 0.075, 0, 0, 0.095, 0.014, 0.061);
        left.castShadow = right.castShadow = false;
        motions.push((t) => {
          actor.position.set(Math.sin(t + i), 0.26 * Math.sin(t * 2 + i), Math.cos(t * 0.7 + i));
          left.rotation.z = Math.sin(t * 18 + i);
          right.rotation.z = -left.rotation.z;
        });
      } else if (kind === 'petals') {
        const col = g.p.flora.canopyColors[i % g.p.flora.canopyColors.length] ?? 0xffc4da;
        const p = ball(actor, col, 0, 0, 0, 0.09, 0.02, 0.06);
        p.castShadow = p.receiveShadow = false;
        motions.push((t) => {
          const drop = 4.2 - ((t * 0.55 + i * 0.73) % 4.2);
          actor.position.set(Math.sin(t * 1.1 + i) * 1.6, drop, Math.cos(t * 0.9 + i * 1.3) * 1.6);
          p.rotation.set(t * 2.2 + i, t * 1.5, t * 1.9);
        });
      } else if (kind === 'snow') {
        const p = ball(actor, glow(0xeef8ff), 0, 0, 0, 0.055);
        p.castShadow = p.receiveShadow = false;
        motions.push((t) => {
          const drop = 5.4 - ((t * 0.72 + i * 0.91) % 5.4);
          actor.position.set(Math.sin(t * 0.8 + i) * 1.8, drop, Math.cos(t * 0.7 + i) * 1.8);
        });
      } else if (kind === 'embers') {
        const p = ball(actor, glow(i % 2 ? 0xff9a2e : 0xffe46b), 0, 0, 0, 0.065);
        p.castShadow = p.receiveShadow = false;
        motions.push((t) => {
          const rise = (t * 0.95 + i * 0.67) % 5.0;
          actor.position.set(Math.sin(t * 1.6 + i) * 1.2, rise, Math.cos(t * 1.3 + i) * 1.2);
          p.scale.setScalar(0.065 * (1 - rise / 5.2));
        });
      } else if (kind === 'lanterns') {
        const body = mesh(actor, new T.CylinderGeometry(0.18, 0.14, 0.34, 8), glow(i % 3 ? 0xffcb68 : 0xff9662), 0, 0, 0);
        body.castShadow = body.receiveShadow = false;
        motions.push((t) => {
          const rise = (t * 0.32 + i * 1.1) % 7.5;
          actor.position.set(Math.sin(t * 0.45 + i) * 1.4, rise, Math.cos(t * 0.4 + i) * 1.4);
        });
      } else {
        // fireflies / bioluminescent spores
        const col = kind === 'spores' ? (i % 2 ? 0x6efce4 : 0xd694ff) : 0xffe878;
        const p = ball(actor, glow(col), 0, 0, 0, 0.075);
        p.castShadow = p.receiveShadow = false;
        motions.push((t) => {
          actor.position.set(Math.sin(t * 0.9 + i * 1.7) * 1.8, 0.8 + 0.85 * Math.sin(t * 1.4 + i), Math.cos(t * 0.8 + i) * 1.8);
          p.scale.setScalar(0.075 * (0.65 + 0.45 * Math.sin(t * 3.4 + i * 2.1)));
        });
      }
    }
  }

  return {
    root,
    ship,
    water,
    fish,
    light,
    setEnvironment(sunDir: T.Vector3, zoomRatio: number, quality = 1) {
      light.uSunDir.value.copy(sunDir).normalize();
      globeZoom.value = mini ? 1 : clamp(zoomRatio);
      water.material.uniforms.uSunDir.value.copy(light.uSunDir.value);
      water.material.uniforms.uSunColor.value.copy(light.uSunColor.value);
      water.material.uniforms.uSkyHorizon.value.copy(light.uSkyHorizon.value);
      water.material.uniforms.uSkyZenith.value.copy(light.uSkyZenith.value);
      water.material.uniforms.uDaylight.value = light.uDaylight.value;
      water.material.uniforms.uGlobeZoom.value = globeZoom.value;
      (halo.material as T.ShaderMaterial).uniforms.uStrength.value = mini ? 0.96 : 0.14 + 0.84 * globeZoom.value;
      grass?.setQuality(quality, globeZoom.value);
    },
    update(t: number, camera?: T.Camera, slimePos?: T.Vector3) {
      fish?.update(t);
      homes?.update(t);
      if (camera) {
        trees(camera);
        grass?.update(camera, slimePos);
      }
      time.value = t;
      clouds.rotation.y = t * 0.013;
      motions.forEach((fn) => fn(t));
    },
  };
}
