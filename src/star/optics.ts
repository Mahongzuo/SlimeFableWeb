import {mobile} from '../game/mobile';
import * as T from 'three';
import { GTAOPass } from '../home/render/gtao';
import { ISLAND_FILMIC } from '../home/render/filmic';
import {
  WATER_COMMON_GLSL,
  LAKE_BAND,
  SEA_BAND,
  WATER_LAYER,
  bandUniforms,
  type WaterShared,
} from '../home/render/water-surface';
import { getRenderStyle } from '../home/render/style-pref';
import { MAX_PLANET_RIPPLES, type PlanetWaterRipples } from './fx';
import { PlanetSurface, V } from './world';

export interface PlanetOpticsState {
  sunDir: T.Vector3;
  sunColor: T.Color;
  skyHorizon: T.Color;
  skyZenith: T.Color;
  daylight: number;
  time: number;
  ice: boolean;
  underwater: number;
  underwaterDepth: number;
  globeZoom: number;
  isChart: boolean;
  gtaoEnabled: boolean;
  painterlyTier: 0 | 1 | 2;
}

export interface PlanetWaterOpaque {
  tOpaqueColor: { value: T.Texture | null };
  tOpaqueDepth: { value: T.Texture | null };
  uNear: { value: number };
  uFar: { value: number };
}

/** Shared empty ripple defaults used by mini globes on the star chart. */
const defaultRippleDirs = Array.from({ length: MAX_PLANET_RIPPLES }, () => new T.Vector4(0, 1, 0, 0));
const defaultRippleMeta = Array.from({ length: MAX_PLANET_RIPPLES }, () => new T.Vector3(-100, 1.45,.18));

/**
 * Spherical water shader upgraded to match Dew Island optics + Petit-Planet distant aesthetics:
 * - Samples captured opaque colour & depth for real refraction and Beer-Lambert depth absorption
 * - Dual-layer organic shoreline foam + velvety deep-ocean colour ramp
 * - Underwater upward-looking Snell's window & total internal reflection
 * - 12-slot spherical arc-length contact ripples driven by PlanetWaterFX
 */
export function planetWater(
  g: PlanetSurface,
  terrain: T.BufferGeometry,
  time: { value: number },
  shared: WaterShared,
  ripples?: PlanetWaterRipples,
  opaque?: PlanetWaterOpaque,
) {
  const geo = new T.BufferGeometry();
  const a = terrain.attributes.position.clone();
  geo.setAttribute('position', a);
  const h = new Float32Array(a.count);
  const n = new V();
  for (let i = 0; i < a.count; i++) {
    n.fromBufferAttribute(a, i);
    h[i] = g.r - n.length();
    n.setLength(g.r);
    a.setXYZ(i, n.x, n.y, n.z);
  }
  // The fragment shader discards bed <= 0.001. Interpolated depth cannot
  // exceed all three endpoints, so retain every shoreline triangle exactly.
  const source = terrain.index!.array,
    wet = source.slice();
  let count = 0;
  for (let i = 0; i < source.length; i += 3) {
    const x = source[i],
      y = source[i + 1],
      z = source[i + 2];
    if (Math.max(h[x], h[y], h[z]) <= 0.001) continue;
    wet[count++] = x;
    wet[count++] = y;
    wet[count++] = z;
  }
  geo.setIndex(new T.BufferAttribute(wet.subarray(0, count), 1));
  geo.setAttribute('depthMetres', new T.BufferAttribute(h, 1));
  geo.computeBoundingSphere();

  const wSpec = g.p.water;
  const uniforms = {
    ...bandUniforms(g.p.id === 'jade' ? LAKE_BAND : SEA_BAND),
    tFoam: shared.tFoam,
    tWaterNormal0: shared.tWaterNormal0,
    tWaterNormal1: shared.tWaterNormal1,
    tOpaqueColor: opaque ? opaque.tOpaqueColor : { value: null },
    tOpaqueDepth: opaque ? opaque.tOpaqueDepth : { value: null },
    uHasOpaque: { value: opaque ? 1 : 0 },
    uNear: opaque ? opaque.uNear : { value: 0.035 },
    uFar: opaque ? opaque.uFar : { value: 4000 },
    uSunDir: { value: new V(0.5, 0.75, 0.35).normalize() },
    uSunColor: { value: new T.Color(g.p.atmo.sunColor) },
    uSkyHorizon: { value: new T.Color(g.p.atmo.skyHorizon) },
    uSkyZenith: { value: new T.Color(g.p.atmo.skyZenith) },
    uStorm: { value: 0 },
    uDaylight: { value: g.p.atmo.daylight },
    uWaterTime: time,
    uPlanetR: { value: g.r },
    uGlobeZoom: { value: 0 },
    uContact: ripples?.uniforms.uContact ?? {value:new T.Vector4(0,0,0,0)},
    uRippleDir: ripples ? ripples.uniforms.uRippleDir : { value: defaultRippleDirs },
    uRippleMeta: ripples ? ripples.uniforms.uRippleMeta : { value: defaultRippleMeta },
    uWaterShallow: { value: new T.Color(wSpec.shallow) },
    uWaterDeep: { value: new T.Color(wSpec.deep) },
    uFoamColor: { value: new T.Color(wSpec.foam) },
    uAbsorb: { value: new T.Vector3(...wSpec.absorb) },
    uWaterGlow: { value: new T.Color(wSpec.glowColor) },
    uGlowStrength: { value: wSpec.glowStrength },
    uIceCrust: { value: wSpec.iceCrust },
    uWaterStyle: { value: ({salt:1,neptune:2,whale:3,travertine:4,coral:5} as Record<string,number>)[g.p.id] ?? 0 },
    uFlowSpeed: { value: wSpec.flowSpeed },
    uUseCustomWater: { value: g.p.id === 'sun' || g.p.id === 'jade' || g.p.id === 'ice' ? 0 : 1 },
    ice: { value: g.p.terrain.frost },
  };

  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float depthMetres;
      varying float bed;
      varying vec3 p, world;
      varying vec4 vClip;
      void main() {
        bed = depthMetres;
        p = position;
        vec4 w = modelMatrix * vec4(p, 1.0);
        world = w.xyz;
        vClip = projectionMatrix * viewMatrix * w;
        gl_Position = vClip;
      }`,
    fragmentShader:
      WATER_COMMON_GLSL +
      `
      varying float bed;
      varying vec3 p, world;
      varying vec4 vClip;
      uniform int uWaterStyle;
      uniform float ice, uPlanetR, uGlobeZoom, uHasOpaque, uGlowStrength, uIceCrust, uFlowSpeed, uUseCustomWater;
      uniform vec3 uSkyHorizon, uSkyZenith, uWaterShallow, uWaterDeep, uFoamColor, uAbsorb, uWaterGlow;
      uniform vec4 uRippleDir[${MAX_PLANET_RIPPLES}];
      uniform vec4 uContact;
      uniform vec3 uRippleMeta[${MAX_PLANET_RIPPLES}];

      float sphericalRipples(vec3 unitP, vec3 X, vec3 Z, float t, inout vec2 slope) {
        float crest = 0.0;
        for (int i = 0; i < ${MAX_PLANET_RIPPLES}; i++) {
          vec4 rd = uRippleDir[i];
          if (rd.w <= 0.001) continue;
          float age = t - uRippleMeta[i].x;
          if (age < 0.0 || age > 2.4) continue;
          float cosA = clamp(dot(unitP, rd.xyz), -1.0, 1.0);
          float arc = length(unitP-rd.xyz) * uPlanetR;
          if (arc > 6.5) continue;
          float speed = uRippleMeta[i].y;
          float front = arc - uRippleMeta[i].z - age * speed;
          float band = exp(-front * front * 22.0) * exp(-age * 1.45) * rd.w;
          vec3 tangent = unitP - rd.xyz * cosA;
          float tLen = length(tangent);
          vec2 dirXZ = tLen > 0.0001 ? vec2(dot(tangent, X), dot(tangent, Z)) / tLen : vec2(1.0, 0.0);
          float wave = cos(front * 15.0);
          slope += dirXZ * wave * band * 1.15;
          crest = max(crest, band * max(0.0, wave));
        }
        return crest;
      }

      void main() {
        if (bed <= 0.001) discard;
        vec3 nLocal = normalize(p);
        vec3 up = normalize(world - modelMatrix[3].xyz);
        vec3 V = normalize(cameraPosition - world);
        vec3 axis = abs(up.y) < 0.96 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 X = normalize(cross(axis, up));
        vec3 Z = cross(up, X);

        // Seamless triplanar-ish tangent coordinates on the sphere
        vec2 q = vec2(dot(p, X), dot(p, Z)) + vec2(p.y * 0.27, p.x * 0.19);
        vec2 flow = vec2(0.036, -0.058) * uFlowSpeed;
        vec2 s = wDetailSlope(q, flow, uWaterTime * uFlowSpeed) * mix(0.42, 0.24, uGlobeZoom) * (1.0 - uIceCrust * 0.62);
        float rippleCrest = sphericalRipples(nLocal, X, Z, uWaterTime, s);
        if(uContact.w>0.){
          float edge=length(nLocal-uContact.xyz)*uPlanetR-uContact.w;
          rippleCrest=max(rippleCrest,.42*exp(-edge*edge*490.));
        }
        vec3 N = normalize(up + (X * s.x + Z * s.y));
        vec3 L = normalize(uSunDir);

        vec2 suv = clamp(vClip.xy / max(vClip.w, 0.0001) * 0.5 + 0.5, vec2(0.002), vec2(0.998));

        // Underwater upward view: physical Snell's window + total internal reflection
        if (!gl_FrontFacing) {
          vec3 iN = normalize(-N);
          float incidence = max(dot(iN, V), 0.0);
          float window = smoothstep(0.58, 0.72, incidence);
          vec2 lookUv = clamp(suv + (mat3(viewMatrix) * N).xy * 0.018, vec2(0.002), vec2(0.998));
          vec3 skyCol = mix(uSkyHorizon, uSkyZenith, clamp(incidence, 0.0, 1.0));
          if (uHasOpaque > 0.5) {
            float dScene = texture2D(tOpaqueDepth, lookUv).x;
            if (dScene < 0.99999 && dScene > gl_FragCoord.z) {
              skyCol = mix(skyCol, texture2D(tOpaqueColor, lookUv).rgb, 0.86);
            }
          }
          vec3 deepRefl = mix(vec3(0.04, 0.22, 0.30), vec3(0.14, 0.48, 0.56), pow(1.0 - incidence, 1.5)) * (0.32 + 0.68 * uDaylight);
          vec3 col = mix(deepRefl, skyCol * vec3(0.84, 0.98, 1.0), window);
          gl_FragColor = vec4(col, 0.92);
          #include <colorspace_fragment>
          return;
        }

        float ndv = clamp(dot(N, V), 0.001, 1.0);
        float fres = 0.038 + 0.86 * pow(1.0 - ndv, 4.4);
        float depth = max(0.0, bed);

        // Water colour band: classic Dew-Island band for sun/jade/ice, bespoke liquid palettes for all other worlds
        vec3 classicBand = wBand(depth * mix(1.9, 2.55, uGlobeZoom));
        vec3 customBand = mix(uWaterShallow, uWaterDeep, smoothstep(0.05, mix(2.2, 1.5, uGlobeZoom), depth));
        vec3 shallowDeep = mix(classicBand, customBand, uUseCustomWater);
        vec3 orbitTint = mix(vec3(1.0), mix(vec3(0.76, 0.92, 1.12), vec3(0.56, 0.78, 1.08), smoothstep(0.6, 3.2, depth)), uGlobeZoom * 0.65 * (1.0 - uUseCustomWater * 0.72));
        vec3 bodyCol = shallowDeep * orbitTint * (0.26 + 0.74 * uDaylight);

        // Refracted seabed from opaqueCopy when available
        vec3 refr = bodyCol;
        float thick = depth / max(ndv, 0.2);
        if (uHasOpaque > 0.5) {
          float waterZ = wLinearDepth(gl_FragCoord.z);
          float sceneZ = wLinearDepth(texture2D(tOpaqueDepth, suv).x);
          float screenThick = max(0.0, sceneZ - waterZ);
          if (screenThick > 0.001) thick = min(thick, screenThick * 1.15 + depth * 0.35);
          vec2 ruv = clamp(suv + (mat3(viewMatrix) * (N - up)).xy * min(0.028, 0.004 + depth * 0.015), vec2(0.002), vec2(0.998));
          if (wLinearDepth(texture2D(tOpaqueDepth, ruv).x) < waterZ) ruv = suv;
          vec3 bedCol = texture2D(tOpaqueColor, ruv).rgb;
          vec3 absorb = mix(uAbsorb, uAbsorb * 1.28, uGlobeZoom);
          vec3 trans = exp(-absorb * thick);
          refr = bedCol * trans + bodyCol * (1.0 - trans);
        }

        // Sky reflection + gentle horizon gradient
        vec3 R = reflect(-V, N);
        float skyAlt = clamp(dot(R, up) * 0.55 + 0.45, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, smoothstep(0.15, 0.92, skyAlt));
        float reflWeight = fres * mix(0.84, 0.62, uGlobeZoom) * (1.0 - uGlowStrength * 0.55);
        vec3 color = mix(refr, skyRefl, clamp(reflWeight + uIceCrust * 0.22, 0.0, 0.92));

        // Sun sheen & thresholded sparkles
        color += wSun(
          vec3(dot(N, X), dot(N, up), dot(N, Z)),
          vec3(dot(V, X), dot(V, up), dot(V, Z)),
          vec3(dot(L, X), dot(L, up), dot(L, Z)),
          mix(0.075, 0.14, uGlobeZoom),
          mix(0.75, 0.32, uGlobeZoom)
        );
        color = mix(color, uWaterShallow * (0.45 + 0.55 * uDaylight), ice * 0.20 * (1.0 - uUseCustomWater * 0.5));

        // Organic dual-layer shoreline foam + glowing magma/bioluminescent veins
        vec2 fA = q * 0.24 + flow * uWaterTime * 0.055;
        vec2 fB = mat2(0.8, -0.6, 0.6, 0.8) * q * 0.44 - flow * uWaterTime * 0.032;
        vec3 texA = texture2D(tFoam, fA).rgb;
        vec3 texB = texture2D(tFoam, fB).rgb;
        float wispy = texA.r * 0.58 + texB.r * 0.42;
        if (uGlowStrength > 0.01) {
          float pulse = 0.72 + 0.28 * sin(uWaterTime * 1.8 + wispy * 6.28);
          float vein = smoothstep(0.32, 0.78, wispy);
          color += uWaterGlow * uGlowStrength * (0.38 + 0.92 * vein * pulse);
        }
        float lap = 0.03 * sin(uWaterTime * 1.45 + texA.g * 6.283);
        float thinRim = (1.0 - smoothstep(0.0, 0.095 + lap * 0.5, depth)) * smoothstep(0.24, 0.66, wispy + 0.24);
        float softBand = 1.0 - smoothstep(0.0, mix(0.28, 0.46, uGlobeZoom) + lap, depth);
        float shoreFoam = clamp(max(thinRim * 0.82, softBand * softBand * smoothstep(0.40, 0.82, wispy) * 0.62), 0.0, 0.88);
        vec3 foamCol = uFoamColor * mix(0.38 + 0.62 * uDaylight, 1.15, clamp(uGlowStrength, 0.0, 1.0));
        color = mix(color, foamCol, shoreFoam * 0.66);

        if(uWaterStyle==1) color=mix(color,skyRefl,.18+.32*fres);
        if(uWaterStyle==2) color=mix(color,foamCol,.64*smoothstep(.63,.79,wispy));
        if(uWaterStyle==3) color+=vec3(.10,.78,.86)*smoothstep(.58,.81,wispy)*(.45+.55*shoreFoam);
        if(uWaterStyle==4) color=mix(color,foamCol,.54*(1.-smoothstep(.04,.24,depth))*(.55+wispy));
        if(uWaterStyle==5) color=mix(color,uWaterShallow,.32*(1.-smoothstep(.15,1.65,depth)));
        // Contact ripple crest foam
        color = mix(color, foamCol, clamp(rippleCrest * 0.72, 0.0, 0.52));

        // Soft shoreline alpha feathering (prevents hard waterline Z-seam)
        float alpha = uHasOpaque > 0.5
          ? clamp(smoothstep(0.0, 0.055, depth) * mix(0.96, 1.0, uGlobeZoom), 0.0, 1.0)
          : clamp(0.42 + 0.45 * smoothstep(0.0, 2.0, depth) + fres * 0.42 + shoreFoam * 0.25, 0.35, 0.96);

        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }`.replace('uniform float ice, uPlanetR', 'uniform mat4 modelMatrix; uniform float ice, uPlanetR'),
  });

  const m = new T.Mesh(geo, mat);
  m.name = '凝露水面 · 球面水深与岸沫';
  m.layers.set(WATER_LAYER);
  m.renderOrder = 1;
  return m;
}

const QUAD_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const BLOOM_EXTRACT_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform float uThreshold;
  void main() {
    vec3 c = texture2D(tColor, vUv).rgb;
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float knee = 0.38;
    float soft = clamp(lum - uThreshold + knee, 0.0, 2.0 * knee);
    soft = (soft * soft) / (4.0 * knee + 0.0001);
    float contrib = max(soft, lum - uThreshold) / max(lum, 0.0001);
    gl_FragColor = vec4(min(c * contrib, vec3(2.8)), 1.0);
  }`;

const GAUSS_BLUR_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tIn;
  uniform vec2 uDir;
  void main() {
    const float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
    vec4 acc = texture2D(tIn, vUv) * w[0];
    for (int i = 1; i < 5; i++) {
      vec2 off = uDir * float(i) * 1.65;
      acc += texture2D(tIn, clamp(vUv + off, vec2(0.002), vec2(0.998))) * w[i];
      acc += texture2D(tIn, clamp(vUv - off, vec2(0.002), vec2(0.998))) * w[i];
    }
    gl_FragColor = acc;
  }`;

const GRADE_TONEMAP_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform sampler2D tAO;
  uniform sampler2D tBloom;
  uniform float uUseAO;
  uniform float uWatercolor;
  uniform float uDaylight;
  uniform float uIce;
  uniform float uUnderwater;
  uniform float uUnderwaterDepth;
  uniform float uGlobeZoom;
  uniform float uTime;

  ${ISLAND_FILMIC}

  vec3 multiBounceAO(float ao, vec3 albedo) {
    vec3 a = 2.0404 * albedo - 0.3324;
    vec3 b = -4.7951 * albedo + 0.6417;
    vec3 c = 2.7552 * albedo + 0.6903;
    return max(vec3(ao), ((ao * a + b) * ao + c) * ao);
  }

  vec3 stylizedFilmic(vec3 x) {
    const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec2 sampleUv = vUv;
    if (uUnderwater > 0.01) {
      vec2 edge = min(vUv, 1.0 - vUv);
      float margin = smoothstep(0.0, 0.04, min(edge.x, edge.y));
      vec2 wave = vec2(sin(vUv.y * 20.0 + uTime * 2.1) * 0.0022, cos(vUv.x * 16.0 - uTime * 1.7) * 0.0018);
      sampleUv = clamp(vUv + wave * uUnderwater * margin, vec2(0.002), vec2(0.998));
    }

    vec3 col = texture2D(tColor, sampleUv).rgb;
    float rawD = texture2D(tDepth, sampleUv).x;
    bool isSky = rawD >= 0.99999;

    // 1. Multi-bounce GTAO (clean luminous coloured shadows, never grey mud)
    if (!isSky && uUseAO > 0.5) {
      float ao = texture2D(tAO, sampleUv).r;
      vec3 approxAlbedo = clamp(col / max(col + vec3(0.45), vec3(0.01)), 0.08, 0.95);
      vec3 mb = multiBounceAO(ao, approxAlbedo);
      col *= mix(vec3(1.0), mb, 0.72 * (1.0 - uUnderwater * 0.7));
    }

    // 2. Underwater optical scatter, light beams & subtle floating plankton
    if (uUnderwater > 0.01) {
      float dFrac = clamp(uUnderwaterDepth / 6.0, 0.0, 1.0);
      vec3 uwTint = mix(vec3(0.04, 0.24, 0.30), vec3(0.015, 0.11, 0.19), dFrac) * (0.28 + 0.72 * uDaylight);
      col = mix(col, col * vec3(0.66, 0.94, 0.98) + uwTint * 0.42, uUnderwater * 0.62);
      float rays = exp(-5.0 * abs(sin(sampleUv.x * 9.0 + sampleUv.y * 2.4 + uTime * 0.55))) * smoothstep(0.25, 0.98, sampleUv.y);
      col += vec3(0.16, 0.54, 0.62) * rays * uUnderwater * (1.0 - dFrac * 0.55) * uDaylight * 0.22;
      vec2 mg = floor(sampleUv * vec2(16.0, 10.0) + vec2(sin(uTime * 0.24) * 0.7, -uTime * 0.16));
      vec2 mf = fract(sampleUv * vec2(16.0, 10.0) + vec2(sin(uTime * 0.24) * 0.7, -uTime * 0.16));
      float mh = fract(sin(dot(mg, vec2(127.1, 311.7))) * 43758.5453);
      float mote = step(0.85, mh) * smoothstep(0.15, 0.0, length(mf - vec2(0.5 + 0.22 * sin(mh * 18.0 + uTime))));
      col += vec3(0.52, 0.92, 0.98) * mote * uUnderwater * 0.05;
    }

    // 3. Soft dreamy HDR Bloom (enhances sunlit dome rim, clouds, stars & sparkles)
    vec3 bloom = texture2D(tBloom, sampleUv).rgb;
    float night = 1.0 - smoothstep(0.1, 0.75, uDaylight);
    float wc = uWatercolor * (1.0 - uIce * 0.42);
    col += bloom * mix(0.22, 0.32, max(wc, uGlobeZoom * 0.7));

    // 4. Dew Island Stylized Filmic + Ghibli Watercolor split-tone grade
    vec3 exposed = max(col, vec3(0.0)) * mix(1.06, 1.14, wc);
    vec3 stylized = stylizedFilmic(exposed);
    vec3 film = islandFilmic(exposed * 1.48);
    col = mix(film, stylized, mix(0.26, 0.84, wc));

    float l0 = dot(col, vec3(0.2126, 0.7152, 0.0722));
    vec3 wcShadow = mix(vec3(0.86, 0.98, 1.11), vec3(0.90, 0.95, 1.08), max(night, uIce));
    vec3 wcHigh = mix(vec3(1.07, 1.02, 0.91), vec3(0.97, 1.01, 1.07), max(night, uIce));
    col *= mix(vec3(1.0), mix(wcShadow, wcHigh, smoothstep(0.06, 0.66, l0)), mix(0.32, 0.92, wc));

    // Soft cool-cerulean ambient sky bounce in deep daytime shadows (kills muddy grey-brown)
    float shadowMask = (1.0 - smoothstep(0.04, 0.36, l0)) * (1.0 - night);
    col += vec3(0.011, 0.030, 0.044) * shadowMask * mix(0.45, 1.0, wc);

    // Harmonize overly neon chartreuse foliage toward soft storybook emerald/warm-meadow green
    float greenDom = clamp((col.g - max(col.r, col.b)) * 2.5, 0.0, 1.0) * (1.0 - night) * (1.0 - uIce);
    float grassCool = 1.0 - smoothstep(0.18, 0.56, l0);
    col = mix(col, col * mix(vec3(0.97, 0.98, 1.03), vec3(0.88, 0.96, 1.14), grassCool), greenDom * mix(0.18, 0.38, wc));

    // Vibrance lift & clean gentle vignette
    float maxC = max(col.r, max(col.g, col.b));
    float minC = min(col.r, min(col.g, col.b));
    float curSat = (maxC - minC) / max(maxC, 0.0001);
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(l), col, mix(1.04, 1.11, wc) + 0.08 * (1.0 - curSat));
    float vig = smoothstep(0.72, 1.48, length((vUv - 0.5) * 1.45));
    col *= 1.0 - vig * mix(0.05, 0.11, uGlobeZoom);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }`;

const WATERCOLOR_PASS_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform mat4 uInvProj;
  uniform vec2 uTexel;
  uniform float uWatercolor;
  uniform float uPainterlyTier;
  uniform float uDaylight;
  uniform float uIce;
  uniform float uGlobeZoom;
  uniform float uUnderwater;

  vec3 viewPosAt(vec2 uv) {
    float d = texture2D(tDepth, clamp(uv, vec2(0.001), vec2(0.999))).x;
    vec4 clip = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    vec4 vp = uInvProj * clip;
    return vp.xyz / max(vp.w, 1e-5);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float paperNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec3 col = texture2D(tColor, vUv).rgb;
    float wc = uWatercolor * (1.0 - uUnderwater * 0.72);
    if (wc < 0.01) {
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    float rawD = texture2D(tDepth, vUv).x;
    bool isSky = rawD >= 0.99999;
    vec3 vpC = viewPosAt(vUv);
    float dist = isSky ? 500.0 : -vpC.z;

    // Soften brush & ink on distant miniature globes so small trees & silhouettes stay silky
    float nearWeight = 1.0 - uGlobeZoom * 0.62;
    float painterly = 0.62 * wc * nearWeight;

    // 1. Edge-preserving painterly brush wash (Tier 2: 4-quadrant Kuwahara, Tier 1: 5-tap depth-bilateral)
    if (!isSky && painterly > 0.02 && uPainterlyTier > 0.5) {
      float radius = mix(1.25, 2.05, smoothstep(5.0, 38.0, dist));
      vec2 stepUv = uTexel * radius;
      float depthGate = max(0.35, dist * 0.048);

      if (uPainterlyTier > 1.5) {
        vec3 m0 = col, m1 = col, m2 = col, m3 = col;
        vec3 s0 = col * col, s1 = s0, s2 = s0, s3 = s0;
        float w0 = 1.0, w1 = 1.0, w2 = 1.0, w3 = 1.0;
        vec2 offs[8];
        offs[0] = vec2(-1.0, 0.0); offs[1] = vec2(1.0, 0.0);
        offs[2] = vec2(0.0, -1.0); offs[3] = vec2(0.0, 1.0);
        offs[4] = vec2(-1.0, -1.0); offs[5] = vec2(1.0, -1.0);
        offs[6] = vec2(-1.0, 1.0); offs[7] = vec2(1.0, 1.0);
        vec3 sc[8];
        float sw[8];
        for (int i = 0; i < 8; i++) {
          vec2 uv = clamp(vUv + offs[i] * stepUv, vec2(0.001), vec2(0.999));
          vec3 vp = viewPosAt(uv);
          sw[i] = 1.0 - smoothstep(depthGate * 0.45, depthGate * 1.4, abs(-vp.z - dist));
          sc[i] = texture2D(tColor, uv).rgb;
        }
        m0 += sc[0]*sw[0] + sc[2]*sw[2] + sc[4]*sw[4]; s0 += sc[0]*sc[0]*sw[0] + sc[2]*sc[2]*sw[2] + sc[4]*sc[4]*sw[4]; w0 += sw[0]+sw[2]+sw[4];
        m1 += sc[1]*sw[1] + sc[2]*sw[2] + sc[5]*sw[5]; s1 += sc[1]*sc[1]*sw[1] + sc[2]*sc[2]*sw[2] + sc[5]*sc[5]*sw[5]; w1 += sw[1]+sw[2]+sw[5];
        m2 += sc[0]*sw[0] + sc[3]*sw[3] + sc[6]*sw[6]; s2 += sc[0]*sc[0]*sw[0] + sc[3]*sc[3]*sw[3] + sc[6]*sc[6]*sw[6]; w2 += sw[0]+sw[3]+sw[6];
        m3 += sc[1]*sw[1] + sc[3]*sw[3] + sc[7]*sw[7]; s3 += sc[1]*sc[1]*sw[1] + sc[3]*sc[3]*sw[3] + sc[7]*sc[7]*sw[7]; w3 += sw[1]+sw[3]+sw[7];
        m0 /= w0; m1 /= w1; m2 /= w2; m3 /= w3;
        float v0 = dot(max(s0/w0 - m0*m0, vec3(0.0)), vec3(1.0));
        float v1 = dot(max(s1/w1 - m1*m1, vec3(0.0)), vec3(1.0));
        float v2 = dot(max(s2/w2 - m2*m2, vec3(0.0)), vec3(1.0));
        float v3 = dot(max(s3/w3 - m3*m3, vec3(0.0)), vec3(1.0));
        vec3 best = m0; float minV = v0;
        if (v1 < minV) { minV = v1; best = m1; }
        if (v2 < minV) { minV = v2; best = m2; }
        if (v3 < minV) { best = m3; }
        float maxV = max(max(v0, v1), max(v2, v3));
        col = mix(col, best, painterly * mix(0.45, 0.72, smoothstep(5.0, 36.0, dist)));
        float pool = smoothstep(0.015, 0.095, maxV - minV) * painterly;
        float pLum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(col, mix(vec3(pLum), col, 1.16) * 0.94, pool * 0.34);
      } else {
        vec3 acc = col * 2.0;
        float wSum = 2.0;
        vec2 crossOff[4];
        crossOff[0] = vec2(-1.0, 0.0); crossOff[1] = vec2(1.0, 0.0);
        crossOff[2] = vec2(0.0, -1.0); crossOff[3] = vec2(0.0, 1.0);
        for (int i = 0; i < 4; i++) {
          vec2 uv = clamp(vUv + crossOff[i] * stepUv, vec2(0.001), vec2(0.999));
          vec3 vp = viewPosAt(uv);
          vec3 s = texture2D(tColor, uv).rgb;
          float w = (1.0 - smoothstep(depthGate * 0.4, depthGate * 1.3, abs(-vp.z - dist))) * exp(-dot(s - col, s - col) * 18.0);
          acc += s * w;
          wSum += w;
        }
        col = mix(col, acc / wSum, painterly * 0.56);
      }
    }

    // 2. Warm sepia dip-pen silhouettes & creases (matches Dew Island UI & buildings, gently fades on orbit)
    float inkStrength = 0.56 * wc * nearWeight * (1.0 - uIce * 0.45);
    if (!isSky && inkStrength > 0.02) {
      vec2 px = uTexel * mix(1.15, 0.88, smoothstep(8.0, 48.0, dist));
      vec3 vpL = viewPosAt(vUv - vec2(px.x, 0.0));
      vec3 vpR = viewPosAt(vUv + vec2(px.x, 0.0));
      vec3 vpD = viewPosAt(vUv - vec2(0.0, px.y));
      vec3 vpU = viewPosAt(vUv + vec2(0.0, px.y));
      float dL = -vpL.z, dR = -vpR.z, dD = -vpD.z, dU = -vpU.z;
      float depthJump = max(max(abs(dL - dist), abs(dR - dist)), max(abs(dD - dist), abs(dU - dist))) / max(dist, 0.65);
      float silEdge = smoothstep(0.032, 0.098, depthJump);
      float creaseEdge = 0.0;
      if (uPainterlyTier > 0.5) {
        vec3 nA = normalize(cross(vpC - vpL, vpC - vpD) + vec3(1e-6));
        vec3 nB = normalize(cross(vpR - vpC, vpU - vpC) + vec3(1e-6));
        float grazing = smoothstep(0.22, 0.48, abs(dot(nA, normalize(-vpC))));
        creaseEdge = smoothstep(0.22, 0.60, 1.0 - clamp(dot(nA, nB), -1.0, 1.0)) * grazing * 0.72;
      }
      float distFade = 1.0 - smoothstep(28.0, 88.0, dist);
      float wobble = 0.82 + 0.26 * paperNoise(gl_FragCoord.xy * 0.16);
      float edgeMask = clamp(max(silEdge, creaseEdge) * distFade * wobble, 0.0, 1.0);
      vec3 sepia = mix(vec3(0.044, 0.028, 0.019), vec3(0.022, 0.030, 0.052), max(1.0 - uDaylight, uIce * 0.6));
      vec3 inkCol = mix(col * 0.36, sepia, 0.58);
      col = mix(col, inkCol, edgeMask * inkStrength * mix(0.74, 0.44, 1.0 - uDaylight));
    }

    // 3. Subtle cold-press watercolor paper tooth
    float grain = 0.38 * wc * (1.0 - uIce * 0.55) * (1.0 - uGlobeZoom * 0.55);
    if (grain > 0.01) {
      float tooth = (paperNoise(gl_FragCoord.xy * 0.14) * 0.64 + paperNoise(gl_FragCoord.xy * 0.44 + vec2(17.3, 41.9)) * 0.36) - 0.5;
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float weight = (0.36 + 0.64 * smoothstep(0.05, 0.56, lum)) * (0.32 + 0.68 * uDaylight);
      col *= 1.0 + tooth * grain * 0.095 * weight * vec3(1.06, 1.0, 0.90);
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }`;

const BLIT_SRGB_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tColor;
  void main() {
    gl_FragColor = vec4(texture2D(tColor, vUv).rgb, 1.0);
    #include <colorspace_fragment>
  }`;

/**
 * Unified MSAA + HDR + Water Opaque-Copy + Multi-Bounce GTAO + Gaussian Bloom + Watercolor/Filmic pipeline
 * used across ALL star travel phases (chart, cruise, landing, walk).
 */
export class PlanetOptics {
  readonly ao = new GTAOPass();
  readonly target: T.WebGLRenderTarget;
  readonly opaqueCopy: T.WebGLRenderTarget;
  readonly resolvedTarget: T.WebGLRenderTarget;
  private readonly gradeTarget: T.WebGLRenderTarget;
  private readonly bloomA: T.WebGLRenderTarget;
  private readonly bloomB: T.WebGLRenderTarget;
  private readonly quadScene = new T.Scene();
  private readonly quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quadMesh: T.Mesh;
  private readonly bloomExtractMat: T.ShaderMaterial;
  private readonly gaussMat: T.ShaderMaterial;
  private readonly gradeMat: T.ShaderMaterial;
  private readonly watercolorMat: T.ShaderMaterial;
  private readonly blitMat: T.ShaderMaterial;
  private readonly dummyTex: T.DataTexture;
  private readonly size = new T.Vector2();
  private opaqueInitialized = false;

  readonly waterOpaque: PlanetWaterOpaque;

  constructor(renderer: T.WebGLRenderer) {
    const baseOpts = {
      type: T.HalfFloatType,
      format: T.RGBAFormat,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
    };
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const samples: number[] = Array.from(
      gl.getInternalformatParameter?.(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) ?? [],
    );
    const cap = mobile?0:navigator.maxTouchPoints > 1 ? 2 : 4;
    const msaa = Math.max(0, ...samples.filter((n) => n <= cap));

    this.target = new T.WebGLRenderTarget(1, 1, { ...baseOpts, samples: msaa });
    this.target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);

    this.opaqueCopy = new T.WebGLRenderTarget(1, 1, { ...baseOpts, stencilBuffer: false });
    this.opaqueCopy.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);

    this.gradeTarget = new T.WebGLRenderTarget(1, 1, { ...baseOpts, depthBuffer: false, stencilBuffer: false });
    this.resolvedTarget = new T.WebGLRenderTarget(1, 1, { ...baseOpts, depthBuffer: false, stencilBuffer: false });
    this.bloomA = new T.WebGLRenderTarget(1, 1, { ...baseOpts, depthBuffer: false, stencilBuffer: false });
    this.bloomB = new T.WebGLRenderTarget(1, 1, { ...baseOpts, depthBuffer: false, stencilBuffer: false });

    this.dummyTex = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, T.RGBAFormat);
    this.dummyTex.needsUpdate = true;

    this.waterOpaque = {
      tOpaqueColor: { value: this.opaqueCopy.texture },
      tOpaqueDepth: { value: this.opaqueCopy.depthTexture },
      uNear: { value: 0.035 },
      uFar: { value: 4000 },
    };

    this.bloomExtractMat = new T.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: BLOOM_EXTRACT_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: { tColor: { value: this.target.texture }, uThreshold: { value: 0.88 } },
    });
    this.gaussMat = new T.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: GAUSS_BLUR_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: { tIn: { value: null }, uDir: { value: new T.Vector2() } },
    });
    this.gradeMat = new T.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: GRADE_TONEMAP_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: this.target.texture },
        tDepth: { value: this.target.depthTexture },
        tAO: { value: this.ao.texture },
        tBloom: { value: this.bloomA.texture },
        uUseAO: { value: 1 },
        uWatercolor: { value: 1 },
        uDaylight: { value: 1 },
        uIce: { value: 0 },
        uUnderwater: { value: 0 },
        uUnderwaterDepth: { value: 0 },
        uGlobeZoom: { value: 0 },
        uTime: { value: 0 },
      },
    });
    this.watercolorMat = new T.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: WATERCOLOR_PASS_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: this.gradeTarget.texture },
        tDepth: { value: this.target.depthTexture },
        uInvProj: { value: new T.Matrix4() },
        uTexel: { value: new T.Vector2() },
        uWatercolor: { value: 1 },
        uPainterlyTier: { value: 2 },
        uDaylight: { value: 1 },
        uIce: { value: 0 },
        uGlobeZoom: { value: 0 },
        uUnderwater: { value: 0 },
      },
    });
    this.blitMat = new T.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: BLIT_SRGB_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: { tColor: { value: this.resolvedTarget.texture } },
    });

    this.quadMesh = new T.Mesh(new T.PlaneGeometry(2, 2), this.blitMat);
    this.quadMesh.frustumCulled = false;
    this.quadScene.add(this.quadMesh);
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(this.target);
      for (const mat of [this.bloomExtractMat, this.gaussMat, this.gradeMat, this.watercolorMat]) {
        this.quadMesh.material = mat;
        renderer.compile(this.quadScene, this.quadCam);
      }
      renderer.setRenderTarget(null);
      this.quadMesh.material = this.blitMat;
      renderer.compile(this.quadScene, this.quadCam);
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  // Submit programs early with the actual HDR target and light counts. Do
  // not poll compileAsync after cancellation has disposed the materials.
  warm(r: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, root: T.Object3D = scene) {
    const target = r.getRenderTarget(),
      shadows = r.shadowMap.enabled,
      mask = camera.layers.mask;
    try {
      r.shadowMap.enabled = true;
      r.setRenderTarget(this.target);
      // Temporary flat lists borrow renderables without reparenting them.
      // Lights come from the target scene exactly once, filtered by the camera.
      const opaque = new T.Group(),
        water = new T.Group();
      root.traverse((o) => {
        if (!(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points || o instanceof T.Sprite)) return;
        (o.layers.isEnabled(WATER_LAYER) ? water : opaque).children.push(o);
      });
      camera.layers.disable(WATER_LAYER);
      r.compile(opaque, camera, scene);
      if (water.children.length) {
        camera.layers.set(WATER_LAYER);
        r.compile(water, camera, scene);
      }
    } finally {
      camera.layers.mask = mask;
      r.shadowMap.enabled = shadows;
      r.setRenderTarget(target);
    }
  }

  private ensureSizes(r: T.WebGLRenderer) {
    r.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x | 0);
    const h = Math.max(1, this.size.y | 0);
    if (this.target.width !== w || this.target.height !== h) {
      this.target.setSize(w, h);
      this.opaqueCopy.setSize(w, h);
      this.gradeTarget.setSize(w, h);
      this.resolvedTarget.setSize(w, h);
      this.ao.resize(w, h);
      const bw = Math.max(1, Math.round(w / 4));
      const bh = Math.max(1, Math.round(h / 4));
      this.bloomA.setSize(bw, bh);
      this.bloomB.setSize(bw, bh);
      this.opaqueInitialized = false;
    }
    this.watercolorMat.uniforms.uTexel.value.set(1 / w, 1 / h);
  }

  private captureOpaque(r: T.WebGLRenderer) {
    if (!this.opaqueInitialized) {
      r.setRenderTarget(this.opaqueCopy);
      r.clear();
      r.setRenderTarget(this.target);
      this.opaqueInitialized = true;
    }
    const props = r.properties as any;
    const src = props.get(this.target);
    const dst = props.get(this.opaqueCopy);
    const readFb = src?.__webglMultisampledFramebuffer ?? src?.__webglFramebuffer;
    if (!readFb || !dst?.__webglFramebuffer) return;
    const gl = r.getContext() as WebGL2RenderingContext;
    const state = r.state as any;
    const w = this.target.width,
      h = this.target.height;
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, readFb);
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.__webglFramebuffer);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, readFb);
  }

  private blitQuad(r: T.WebGLRenderer, mat: T.ShaderMaterial, dst: T.WebGLRenderTarget | null) {
    this.quadMesh.material = mat;
    r.setRenderTarget(dst);
    r.render(this.quadScene, this.quadCam);
  }

  /**
   * Renders opaque scene -> captures opaqueCopy -> renders spherical water -> GTAO -> Gaussian Bloom ->
   * Filmic/Watercolor tonemap into resolvedTarget, then blits resolvedTarget to the screen.
   */
  draw(r: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, state: PlanetOpticsState, hasWater = true) {
    this.ensureSizes(r);
    this.waterOpaque.uNear.value = camera.near;
    this.waterOpaque.uFar.value = camera.far;

    const prevMask = camera.layers.mask;
    const prevAuto = r.autoClear;

    // Pass 1: Opaque scene (everything except WATER_LAYER)
    camera.layers.disable(WATER_LAYER);
    r.autoClear = true;
    r.setRenderTarget(this.target);
    r.render(scene, camera);

    if (hasWater) {
      const prevShadowAuto = r.shadowMap.autoUpdate;
      try {
        this.captureOpaque(r);
        r.shadowMap.autoUpdate = false;
        camera.layers.set(WATER_LAYER);
        r.autoClear = false;
        r.setRenderTarget(this.target);
        r.render(scene, camera);
      } finally {
        r.shadowMap.autoUpdate = prevShadowAuto;
        camera.layers.mask = prevMask;
        r.autoClear = prevAuto;
      }
    }
    camera.layers.mask = prevMask;
    r.autoClear = true;

    // Pass 3: GTAO (skip on star chart where depth range is huge, keep on planet walk & landing)
    const runAO = !mobile && state.gtaoEnabled && !state.isChart;
    if (runAO) {
      this.ao.render(r, camera, this.target.depthTexture, 1.35, 0.86);
    }

    // Pass 4: Soft-knee separable Gaussian Bloom at 1/4 resolution
    this.bloomExtractMat.uniforms.uThreshold.value = state.isChart ? 0.78 : state.ice ? 0.76 : 0.92;
    this.blitQuad(r, this.bloomExtractMat, this.bloomA);
    this.gaussMat.uniforms.tIn.value = this.bloomA.texture;
    this.gaussMat.uniforms.uDir.value.set(1 / this.bloomA.width, 0);
    this.blitQuad(r, this.gaussMat, this.bloomB);
    this.gaussMat.uniforms.tIn.value = this.bloomB.texture;
    this.gaussMat.uniforms.uDir.value.set(0, 1 / this.bloomB.height);
    this.blitQuad(r, this.gaussMat, this.bloomA);

    // Pass 5: Dew Island Filmic / Ghibli split-tone & underwater optical pass
    const wcWeight = !mobile && getRenderStyle() === 'watercolor' ? 1 : 0;
    const gu = this.gradeMat.uniforms;
    gu.tAO.value = runAO ? this.ao.texture : this.dummyTex;
    gu.uUseAO.value = runAO ? 1 : 0;
    gu.uWatercolor.value = wcWeight;
    gu.uDaylight.value = state.daylight;
    gu.uIce.value = state.ice ? 1 : 0;
    gu.uUnderwater.value = state.underwater;
    gu.uUnderwaterDepth.value = state.underwaterDepth;
    gu.uGlobeZoom.value = state.isChart ? 1 : state.globeZoom;
    gu.uTime.value = state.time;
    this.blitQuad(r, this.gradeMat, wcWeight > 0.01 ? this.gradeTarget : this.resolvedTarget);

    // Pass 6: Watercolor brush softening, warm sepia dip-pen outlines & cold-press paper tooth
    if (wcWeight > 0.01) {
      const wu = this.watercolorMat.uniforms;
      wu.uInvProj.value.copy(camera.projectionMatrixInverse);
      wu.uWatercolor.value = wcWeight;
      wu.uPainterlyTier.value = state.painterlyTier;
      wu.uDaylight.value = state.daylight;
      wu.uIce.value = state.ice ? 1 : 0;
      wu.uGlobeZoom.value = state.isChart ? 1 : state.globeZoom;
      wu.uUnderwater.value = state.underwater;
      this.blitQuad(r, this.watercolorMat, this.resolvedTarget);
    }

    // Pass 7: Final display sRGB blit to screen
    this.blitQuad(r, this.blitMat, null);
    r.autoClear = prevAuto;
  }

  dispose() {
    this.ao.dispose();
    this.target.dispose();
    this.opaqueCopy.dispose();
    this.gradeTarget.dispose();
    this.resolvedTarget.dispose();
    this.bloomA.dispose();
    this.bloomB.dispose();
    this.dummyTex.dispose();
    this.quadMesh.geometry.dispose();
    this.bloomExtractMat.dispose();
    this.gaussMat.dispose();
    this.gradeMat.dispose();
    this.watercolorMat.dispose();
    this.blitMat.dispose();
  }
}
