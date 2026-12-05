import {islandDayGrade,islandLookAt} from '../islands/outer/maps';
import {marineHorizon} from './marine-horizon';
import {OCEAN_CAUSTICS_GLSL} from './ocean-light';
import * as THREE from 'three';
import {ISLAND_FILMIC} from './filmic';
import {GTAOPass} from './gtao';
import type {PostProcessHook} from './pipeline';

const FULLSCREEN_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/**
 * Pass 1: HDR Composite of Multi-Bounce GTAO + Volumetric Clouds + Height-Exponential Volumetric Fog
 * + Mie Sun Inscattering & Aerial Perspective into litHdrRT.
 */
const COMPOSITE_HDR_FRAG = `
precision highp float;
#include <packing>
varying vec2 vUv;

uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tGTAO;
uniform sampler2D tClouds;
uniform sampler2D tSkyView;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform float uNear;
uniform float uFar;
uniform float uDaylight;
uniform float uFogDensity;
uniform float uFogHeightFalloff;
uniform float uFogInscatter;
uniform float uUseGTAO;
uniform float uUseClouds;
uniform float uUseShafts;
uniform float uSeaLevel;
uniform float uTime;
uniform float uOcean;
uniform float uOvercast;
uniform vec3 uWaveNormal;
uniform float uCamDepth;
uniform float uOuterAir;
uniform float uIslandDayGrade;

const float PI = 3.14159265359;

${OCEAN_CAUSTICS_GLSL}

vec2 dirToSkyUV(vec3 d) {
  float azim = atan(d.x, d.z);
  float u = azim / (2.0 * PI) + 0.5;
  float lat = asin(clamp(d.y, -1.0, 1.0));
  float s = lat >= 0.0 ? 1.0 : -1.0;
  float v = 0.5 + 0.5 * s * sqrt(abs(lat) / (PI * 0.5));
  return vec2(fract(u), clamp(v, 0.002, 0.998));
}

// Jimenez 2016 Multi-Bounce Albedo AO approximation
vec3 multiBounceAO(float ao, vec3 albedo) {
  vec3 a = 2.0404 * albedo - 0.3324;
  vec3 b = -4.7951 * albedo + 0.6417;
  vec3 c = 2.7552 * albedo + 0.6903;
  return max(vec3(ao), ((ao * a + b) * ao + c) * ao);
}

${marineHorizon}
void main() {
  // Subtle underwater optical refraction ripple when camera is submerged
  vec4 nearView = uInvProj * vec4(vUv * 2.0 - 1.0, -1.0, 1.0);
  vec3 lens = (uCamWorld * vec4(nearView.xyz / nearView.w, 1.0)).xyz;
  float clearance = dot(lens - vec3(uCamPos.x,uSeaLevel,uCamPos.z),uWaveNormal);
  float aa = max(0.001, fwidth(clearance));
  float uUnderwater = uOcean * (1.0-smoothstep(-aa,aa,clearance));
  float rim = uOcean * (1.0-smoothstep(aa,aa+.009,abs(clearance)));
  vec2 edge = min(vUv, 1.0-vUv);
  float margin = smoothstep(0.,.035,min(edge.x,edge.y));
  vec2 sampleUv = vUv + margin * rim * normalize(vec2(dFdx(clearance),dFdy(clearance))+vec2(1.e-8)) * .012;
  if (uUnderwater > 0.01) {
    vec2 ripple = vec2(
      sin(vUv.y * 22.0 + uTime * 2.1) * 0.0022,
      cos(vUv.x * 18.0 - uTime * 1.7) * 0.0018
    ) * uUnderwater;
    sampleUv = clamp(sampleUv + ripple * margin, vec2(0.001), vec2(0.999));
  }

  vec4 scene = texture2D(tColor, sampleUv);
  float waterCoverage = clamp(1.0 - scene.a, 0.0, 1.0);
  float seaGrade = max(waterCoverage, uUnderwater);
  vec3 col = scene.rgb;
  float rawDepth = texture2D(tDepth, sampleUv).x;

  vec4 ndc = vec4(sampleUv * 2.0 - 1.0, rawDepth * 2.0 - 1.0, 1.0);
  vec4 viewPos = uInvProj * ndc;
  viewPos.xyz /= viewPos.w;
  vec3 worldPos = (uCamWorld * vec4(viewPos.xyz, 1.0)).xyz;
  vec3 rayVec = worldPos - uCamPos;
  float dist = length(rayVec);
  vec3 rd = rayVec / max(dist, 1e-4);

  bool isSky = rawDepth >= 0.9999999;

  // 1. Multi-bounce GTAO on opaque geometry (clean and subtle)
  if (!isSky && uUseGTAO > 0.5) {
    float ao = texture2D(tGTAO, sampleUv).r;
    vec3 approxAlbedo = clamp(col / max(col + vec3(0.45), vec3(0.01)), 0.08, 0.95);
    col *= mix(multiBounceAO(ao, approxAlbedo), vec3(1.), seaGrade);
  }

  vec3 sunDir = normalize(uSunDir);

  // 3. Clean stylized atmospheric perspective above water (crisp near/mid-ground, airy distant horizon!)
  if (!isSky && uUnderwater < 0.99) {
    float hFall = max(uFogHeightFalloff, 0.008);
    // Long-range weather extinction is separate from the island canopy haze.
    float effDist = max(0.0, dist - 180.0);
    float y0 = max(uCamPos.y + 4.0, 0.0);
    float dy = rd.y * effDist;
    float expInt = abs(dy * hFall) < 1e-3
      ? exp(-y0 * hFall)
      : exp(-y0 * hFall) * (1.0 - exp(-dy * hFall)) / (dy * hFall);
    float opticalDepth = uFogDensity * effDist * max(expInt, 0.0);
    // Smooth distance aerial perspective far out on the ocean horizon
    float horizonAerial = smoothstep(680.0, 2700.0, dist) * mix(1.15, 0.38, smoothstep(12.0, 120.0, worldPos.y));
    // Cap land/tree fog gracefully so stylized silhouettes always read cleanly and evenly
    float landCap = mix(0.32, mix(0.96, 0.46, smoothstep(12.0, 120.0, worldPos.y)), smoothstep(180.0, 900.0, dist));
    float fogAmount = min(clamp(1.0 - exp(-(opticalDepth + horizonAerial)), 0.0, 0.98), landCap);

    vec3 horizonDir = normalize(vec3(rd.x, max(rd.y, 0.05), rd.z));
    vec3 fogBase = texture2D(tSkyView, dirToSkyUV(horizonDir)).rgb;
    fogBase += vec3(0.010, 0.022, 0.046) * (1.0 - smoothstep(0.02, 0.35, uDaylight));

    float cosTheta = max(dot(rd, sunDir), 0.0);
    vec3 sunTint = mix(vec3(1.0, 0.48, 0.20), vec3(1.0, 0.94, 0.82), smoothstep(0.0, 0.32, max(sunDir.y, 0.0)));
    float mieGlow = pow(cosTheta, 7.0) * uFogInscatter * smoothstep(-0.04, 0.10, sunDir.y) * uDaylight;
    vec3 fogCol = fogBase + sunTint * (mieGlow * 0.35);
    // At the last ocean rings, filtered colour can straddle water and sky
    // while the nearest depth still belongs to water. Use the same airlight
    // there as the surface and dome, including the cloud panorama.
    if(dist>1200. && abs(worldPos.y-uSeaLevel)<60.){
      float marine=smoothstep(1200.,2300.,dist)*(1.-smoothstep(15.,60.,abs(worldPos.y-uSeaLevel)));
      fogCol=mix(fogCol,seaAirlight(horizonRadiance(rd.xz,tSkyView,tClouds,uUseClouds,uDaylight)),marine);
    }
    // Distant mountain proxies already carry valley mist. Keep their high
    // faces legible without reducing sea-level or foreground haze.
    float highRidge=smoothstep(900.,1550.,dist)*smoothstep(52.,170.,worldPos.y)
      *(1.-smoothstep(145.,310.,length(uCamPos.xz)));
    vec3 homeAir=mix(col,fogCol,fogAmount*(1.-seaGrade)*(1.-.64*highRidge));
    // A second, low veil separates the park, woods and distant ridges.
    // Limit sky radiance so backlighting cannot bleach the tree line.
    float veil=(.087*smoothstep(28.,94.,dist)+.17*smoothstep(78.,205.,dist))
      *uDaylight*(1.-seaGrade)*(1.-smoothstep(210.,520.,length(worldPos.xz)));
    vec3 skyWash=fogBase/max(.001,dot(fogBase,vec3(.213,.715,.072)));
    homeAir=mix(homeAir,mix(skyWash,vec3(.70,.94,1.13),.62)*.48,veil);
    // Cangque's source sh_light.js: 650 m humid scale height and spectral extinction.
    // The harbor keeps its own weather model; blend only over the northern island.
    float islandAir=max(uOuterAir,1.-smoothstep(-1400.,-800.,worldPos.z))*(1.-seaGrade);
    float k=rd.y/650.;
    float od=abs(k*dist)<.001?dist:(1.-exp(clamp(-k*dist,-80.,20.)))/k;
    // Match the source's reference view in this LUT/PMREM pipeline; its low-horizon
    // radiance is brighter than the source skyLut, so unit optical depth over-whitens the basin.
    od*=exp(-max(uCamPos.y,0.)/650.)*.38;
    od*=1.+max(0.,uFogDensity-.00014)*1100.;
    vec3 trans=exp(-od*vec3(.00030,.00034,.00040));
    vec3 clearSky=texture2D(tSkyView,dirToSkyUV(normalize(vec3(rd.x,max(rd.y,0.)+.035,rd.z)))).rgb;
    vec3 blueSky=texture2D(tSkyView,dirToSkyUV(normalize(vec3(-sunDir.z,.1,sunDir.x)))).rgb*vec3(1.07,1.,.93);
    vec3 inscatter=mix(clearSky,blueSky,.39*exp(-od*.00015));
    inscatter*=mix(vec3(1.),vec3(1.10,.98,.78),uDaylight*(1.-smoothstep(.10,.55,sunDir.y)));
    vec3 atmospheric=mix(homeAir,col*trans+inscatter*(1.-exp(-od*.00033)),islandAir);
    // In clear weather the horizon LUT describes the bright sky behind an island.
    // Retain the illuminated surface colour where that sky would swamp distant land.
    float outerLand=smoothstep(320.,750.,length(worldPos.xz))*smoothstep(300.,1000.,dist)*(1.-seaGrade);
    float mist=max(smoothstep(.00008,.00029,uFogDensity),smoothstep(.55,.95,uOvercast));
    float airy=1.-exp(-max(0.,dist-250.)*.000085);
    vec3 luma=vec3(.2126,.7152,.0722);
    vec3 air=mix(fogCol,inscatter,islandAir);
    float limit=dot(col,luma)*1.65+mix(.008,.10,uDaylight);
    air*=min(1.,limit/max(.001,dot(air,luma)));
    col=mix(atmospheric,mix(col,air,.36*airy),outerLand*(1.-mist));
  }
  // Forward-scattered light over the old cities' canals and tree lines.
  if(uIslandDayGrade>.001&&uUnderwater<.01){
    float againstSun=pow(max(0.,dot(rd,sunDir)),13.);
    float belowSun=exp(-3.6*abs(rd.y-max(0.,sunDir.y)*.45));
    float haze=isSky?.22:smoothstep(30.,270.,dist)*.38;
    col+=vec3(1.0,.81,.50)*haze*againstSun*belowSun*uIslandDayGrade*uDaylight*(1.-.72*uOvercast);
  }

  // 4. Underwater HDR Post-Processing: spectral absorption, animated seabed caustics, volumetric sun shafts & plankton bokeh!
  if (uUnderwater > 0.001) {
    float uwDist = min(dist, rd.y > .001 ? max(.1,uCamDepth)/rd.y : dist);
    float depthFrac = clamp(uCamDepth / 14.0, 0.0, 1.0);
    // Spectral water tint transitions smoothly from sunlit turquoise-aqua shallows to luminous abyssal cobalt
    vec3 shallowFog = vec3(0.007, 0.101, 0.118) * (0.20 + 0.80 * uDaylight);
    vec3 deepFog = vec3(0.003, 0.030, 0.061) * (0.22 + 0.78 * uDaylight);
    vec3 uwFogCol = mix(shallowFog, deepFog, smoothstep(0.0, 0.85, depthFrac)) * (.055 + .945*exp(-uCamDepth*.009));

    float cloudSun = uUseClouds > .5 ? oceanSunTransmission(tClouds, uCamPos, uCamPos, sunDir) : 1.;
    // Projected animated solar caustics on submerged seabed/reefs/creatures
    if (!isSky && worldPos.y < uSeaLevel - 0.05) {
      vec3 focus = oceanCaustics(worldPos, sunDir, uSeaLevel, uTime, uDaylight, uOvercast);
      vec3 bed = lightSeabed(col, focus * mix(.22,1.,cloudSun), uSeaLevel - worldPos.y, sunDir.y);
      col = mix(bed, col, waterCoverage);
    }

    // Beer-Lambert underwater color absorption (reds attenuate rapidly, cyan/blue carry far)
    vec3 absorb = mix(vec3(0.11, 0.036, 0.018), vec3(0.16, 0.062, 0.032), depthFrac);
    vec3 trans = exp(-uwDist * absorb);
    vec3 uwCol = col * trans * (.08+.92*exp(-uCamDepth*.075)) + uwFogCol * (1.0 - trans);

    // Volumetric underwater god-rays streaming down from the sunlit water surface
    float upBias = smoothstep(-0.25, 0.85, rd.y);
    float sunAlign = pow(max(dot(rd, normalize(vec3(sunDir.x, max(sunDir.y, 0.35), sunDir.z))), 0.0), 4.0);
    int taps=uUseShafts>.5 ? 8 : 2;
    float rayBands=0.;
    for(int j=0;j<8;j++){
      if(j>=taps)break;
      vec3 beam=uCamPos+rd*(float(j)+.5)/float(taps)*min(uwDist,40.);
      vec2 entry=beam.xz+sunDir.xz*(uSeaLevel-beam.y)/max(.18,sunDir.y);
      float lattice=sin(entry.x*.8+sin(entry.y*.47+uTime*.36))+cos(entry.y*.65-uTime*.41);
      rayBands+=exp(-7.*abs(lattice))/float(taps);
    }
    float rayFade = exp(-uCamDepth * 0.12) * uDaylight * smoothstep(-0.04, 0.15, sunDir.y);
    uwCol += vec3(0.18, 0.62, 0.70) * rayBands * cloudSun * (0.24 * upBias + 0.55 * sunAlign) * rayFade * (1.-.9*uOvercast) * (.18+.34*uUseShafts);

    // Gentle floating luminescent underwater plankton motes
    vec2 moteGrid = floor((sampleUv * vec2(18.0, 11.0)) + vec2(sin(uTime * 0.22) * 0.8, -uTime * 0.18));
    vec2 moteF = fract((sampleUv * vec2(18.0, 11.0)) + vec2(sin(uTime * 0.22) * 0.8, -uTime * 0.18));
    float moteHash = fract(sin(dot(moteGrid, vec2(127.1, 311.7))) * 43758.5453);
    float mote = step(0.84, moteHash) * smoothstep(0.16, 0.0, length(moteF - vec2(0.5 + 0.25 * sin(moteHash * 20.0 + uTime))));
    vec3 moteTint = mix(vec3(0.55, 0.92, 0.98), vec3(0.35, 0.85, 1.0), depthFrac);
    uwCol += moteTint * mote * (.012+.012*depthFrac);

    // Soft underwater depth vignette
    float uwVig = smoothstep(0.45, 1.25, length((vUv - 0.5) * 1.45));
    uwCol *= 1.0 - uwVig * (0.18 + 0.16 * depthFrac);

    col = mix(col, uwCol, uUnderwater);
  }

  gl_FragColor = vec4(max(col, vec3(0.0)), seaGrade);
}`;

/** Pass 2a: Extract center-weighted log2 luminance into 64x64 RT for Auto Exposure. */
const LOG_LUMA_INIT_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tHdr;
void main() {
  vec3 c = texture2D(tHdr, vUv).rgb;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Weight ground/landscape strongly so bright sky never drags the sunlit island dark!
  vec2 d = vUv - vec2(0.5, 0.36);
  float w = exp(-dot(d, d) * 3.0) * (vUv.y > 0.64 ? 0.24 : 1.0);
  float logL = log2(clamp(luma, 0.004, 10.0));
  gl_FragColor = vec4(logL * w, w, luma, 1.0);
}`;

/** Pass 2b: 4x4 box downsample for log-luminance chain. */
const DOWNSAMPLE_4X_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tIn;
uniform vec2 uTexel;
void main() {
  vec4 s = vec4(0.0);
  for (float y = -1.5; y <= 1.5; y += 1.0) {
    for (float x = -1.5; x <= 1.5; x += 1.0) {
      s += texture2D(tIn, clamp(vUv + vec2(x, y) * uTexel, vec2(0.001), vec2(0.999)));
    }
  }
  gl_FragColor = s * 0.0625;
}`;

/** Pass 2c: Temporal eye-adaptation smoothing in 1x1 RT. */
const ADAPT_EXPOSURE_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tCurr;
uniform sampler2D tPrev;
uniform float uDt;
uniform float uInstant;
void main() {
  vec4 curr = texture2D(tCurr, vec2(0.5));
  float avgLogL = curr.r / max(curr.g, 1e-4);
  float currL = clamp(exp2(avgLogL), 0.004, 16.0);
  float prevL = texture2D(tPrev, vec2(0.5)).r;
  if (uInstant > 0.5 || !(prevL > 1e-5 && prevL < 1e4)) {
    gl_FragColor = vec4(currL, currL, currL, 1.0);
    return;
  }
  float tau = currL > prevL ? 1.1 : 1.8;
  float adapted = prevL + (currL - prevL) * (1.0 - exp(-uDt / tau));
  gl_FragColor = vec4(adapted, currL, 0.0, 1.0);
}`;

/** Pass 3a: Extract exposed log-luminance + soft RGB bloom highlights at 128x72. */
const LOCAL_LUMA_EXTRACT_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tHdr;
uniform sampler2D tExposure;
uniform float uTargetKey;
uniform float uBias;
uniform float uDaylight;
void main() {
  float night = 1.0 - smoothstep(0.05, 0.55, uDaylight);
  float effTargetKey = mix(uTargetKey, 0.058, night);
  float maxEv = mix(5.5, 1.25, night);
  float avgL = max(texture2D(tExposure, vec2(0.5)).r, 0.02);
  float evMult = clamp((effTargetKey / avgL) * exp2(uBias), 0.30, maxEv);
  vec3 c = texture2D(tHdr, vUv).rgb * evMult;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float logL = log2(max(luma, 1e-4));
  // Soft-knee HDR bloom extract for sun rim, sunlit clouds, ocean glints, moonlight & warm night lanterns
  float knee = 0.40;
  float thresh = mix(1.28, 0.85, night);
  float soft = clamp(luma - thresh + knee, 0.0, 2.0 * knee);
  soft = (soft * soft) / (4.0 * knee + 1e-4);
  float contrib = max(soft, luma - thresh) / max(luma, 1e-4);
  vec3 bloom = min(c * contrib, vec3(3.5));
  gl_FragColor = vec4(bloom, logL);
}`;

/** Pass 3b: Wide separable Gaussian blur for both bloom & regional low-frequency brightness map. */
const GAUSS_BLUR_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tIn;
uniform vec2 uDir;
void main() {
  const float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec4 acc = texture2D(tIn, vUv) * w[0];
  for (int i = 1; i < 5; i++) {
    vec2 off = uDir * float(i) * 1.75;
    acc += texture2D(tIn, clamp(vUv + off, vec2(0.002), vec2(0.998))) * w[i];
    acc += texture2D(tIn, clamp(vUv - off, vec2(0.002), vec2(0.998))) * w[i];
  }
  gl_FragColor = acc;
}`;

/**
 * Pass 4: Crisp Stylized Anime/Open-World Tone Mapping (Genshin / Wuthering Waves inspired):
 * - Airy HDR RGB Bloom on sun, clouds & ocean sparkle
 * - Vibrant ACES-stylized Filmic curve (clean whites & vivid greens/blues without AgX pastel washout)
 * - Subtle warm-sun / cool-shadow split toning, vibrance & crisp micro-clarity
 */
const FINAL_TONEMAP_FRAG = `
precision highp float;
varying vec2 vUv;

uniform sampler2D tHdr;
uniform sampler2D tExposure;
uniform sampler2D tLocalLuma;
uniform float uTargetKey;
uniform float uBias;
uniform float uShadowBoost;
uniform float uSourceIsland;
uniform float uIslandDayGrade;
uniform float uHighlightCompress;
uniform float uSaturation;
uniform float uFade;
uniform float uDaylight;
uniform float uWatercolor;

${ISLAND_FILMIC}
// Crisp stylized Filmic / Narkowicz ACES curve with clean highlight roll-off and rich chroma retention
vec3 stylizedFilmic(vec3 x) {
  // Subtle matrix pre-lift keeps sky blue & meadow green vivid through the shoulder
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  float night = 1.0 - smoothstep(0.05, 0.55, uDaylight);
  float wc = clamp(uWatercolor * (1.0 - uSourceIsland), 0.0, 1.0);
  float effTargetKey = mix(uTargetKey, 0.058, night);
  float maxEv = mix(5.5, 1.25, night);
  float avgL = max(texture2D(tExposure, vec2(0.5)).r, 0.02);
  float evMult = clamp((effTargetKey / avgL) * exp2(uBias), 0.30, maxEv);

  vec4 hdr = texture2D(tHdr, vUv);
  vec3 col = hdr.rgb * evMult;

  // Regional Local Exposure + airy RGB Bloom packed in tLocalLuma (rgb = bloom, a = localLogL)
  vec4 localSample = texture2D(tLocalLuma, vUv);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float logL = log2(max(luma, 1e-4));
  float localLogL = localSample.a;
  float detail = logL - localLogL;

  // Gentle shadow lift + light highlight recovery; restrain night shadow lift so UDS moonlit shadows keep depth
  float midLog = log2(max(effTargetKey, 0.06));
  float delta = localLogL - midLog;
  float landGrade = 1.0 - clamp(hdr.a,0.0,1.0);
  float effShadowBoost = (uShadowBoost + wc * mix(.12,-.09,landGrade)) * mix(1.0, 0.22, night);
  float compressedDelta = delta >= 0.0
    ? delta * (1.0 - uHighlightCompress)
    : delta * (1.0 - effShadowBoost);
  float targetLogL = midLog + compressedDelta + detail * mix(1.08, 1.03, wc);
  float localGain = clamp(exp2(targetLogL - logL), 0.42, mix(3.0, 1.45, night));
  col *= localGain;

  // Airy luminous HDR Bloom (sun rim, cloud silver lining, water sparkles, glowing shards/portals/lanterns)
  col += localSample.rgb * mix(mix(0.18, 0.28, wc), 0.15, night);

  // Crisp Stylized Filmic tone mapping -> linear [0..1] display-referred
  col = stylizedFilmic(max(col, vec3(0.0)) * mix(mix(1.12, 1.18, wc), 1.04, night));

  // Ghibli Watercolor split-tone: luminous cool turquoise-blue shadows x warm golden-cream sunlit highlights
  float l0 = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 classicShadow = mix(vec3(1.035, 1.005, .966), vec3(.96, .95, 1.025), night);
  vec3 wcShadow = mix(vec3(0.84, 0.98, 1.13), vec3(0.92, 0.96, 1.06), night);
  vec3 classicHigh = mix(vec3(1.03, 1.01, 0.97), vec3(0.96, 1.00, 1.06), night);
  vec3 wcHigh = mix(vec3(1.09, 1.025, 0.895), vec3(0.97, 1.01, 1.07), night);
  vec3 shadowTint = mix(classicShadow, wcShadow, wc);
  vec3 highTint = mix(classicHigh, wcHigh, wc);
  col *= mix(shadowTint, highTint, smoothstep(0.06, 0.64, l0));

  // Soft cool-cerulean ambient sky bounce in deep daytime shadows (kills muddy grey-brown shadows)
  float shadowMask = (1.0 - smoothstep(0.03, 0.36, l0)) * (1.0 - night) * wc;
  col += mix(vec3(.012,.032,.044),vec3(.006,.018,.031),landGrade) * shadowMask;

  // Harmonize overly neon chartreuse foliage toward Ghibli emerald-meadow green (cool teal bases, warm tips)
  float greenDom = clamp((col.g - max(col.r, col.b)) * 2.8, 0.0, 1.0) * wc * (1.0 - night);
  float grassCool = 1.0 - smoothstep(0.16, 0.55, l0);
  col = mix(col, col * mix(vec3(0.96, 0.97, 1.04), vec3(0.86, 0.96, 1.18), grassCool), greenDom * 0.42);

  // Enrich daytime cerulean sky blues & airy cream clouds in watercolor mode
  float blueDom = clamp((col.b - col.r) * 2.4, 0.0, 1.0) * wc * (1.0 - night);
  col = mix(col, col * vec3(0.88, 1.03, 1.14), blueDom * 0.48);

  // Smart vibrance + saturation (enriches meadow greens & turquoise sea while protecting crisp cream whites)
  float maxC = max(col.r, max(col.g, col.b));
  float minC = min(col.r, min(col.g, col.b));
  float curSat = (maxC - minC) / max(maxC, 1e-4);
  float effSat = uSaturation + wc * mix(.14,-.06,landGrade) * (1.0 - night);
  float vib = (effSat - 1.0) * (1.0 - curSat * 0.48);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, mix(mix(0.98, 1.05, wc), 0.88, night) + 0.55 * vib);

  // Clean crisp contrast lift
  col = clamp((col - 0.5) * mix(1.04, 1.01, wc) + mix(mix(0.515, 0.526, wc), 0.500, night), 0.0, 1.0);

  // Minimal airy edge framing
  float vig = smoothstep(0.82, 1.55, length((vUv - 0.5) * 1.45));
  col *= 1.0 - vig * 0.04;

  // Bring the water towards the harbor filmic palette without globally lifting deep-sea shadows.
  vec3 marine = hdr.rgb * mix(0.76, 0.92, wc);
  vec3 optical = marine / (vec3(1.0) + marine);
  vec3 painted = stylizedFilmic(hdr.rgb * clamp(evMult, 0.75, mix(1.30, 1.55, wc)));
  // In watercolor mode, transform muted slate bay water into sunlit Ghibli cerulean-turquoise sea
  vec3 wcSeaTint = mix(vec3(0.76, 1.09, 1.24), vec3(0.94, 1.06, 1.12), smoothstep(0.32, 0.85, dot(painted, vec3(0.2126, 0.7152, 0.0722))));
  painted *= mix(vec3(1.0), wcSeaTint, wc * (1.0 - night));
  float sunlit = smoothstep(.009,.09, dot(hdr.rgb, vec3(.2126,.7152,.0722)));
  col = mix(col, mix(optical, painted, mix(.44, .78, wc) * sunlit), hdr.a);

  vec3 filmInput=(hdr.rgb+localSample.rgb*mix(.04,.16,wc))*evMult*mix(vec3(1.13,1.012,.86),vec3(1.06,1.,.94),night);
  // Local exposure has a limited influence on the film response, especially in deep shade.
  vec3 film=islandFilmic(filmInput*mix(1.,localGain,.22)*1.55);
  // In watercolor mode keep most of the vibrant Ghibli stylized grade instead of letting AgX mute it
  col=mix(col,film,mix(mix(.94, .16, wc), .45, night));
  float sourceLuma=dot(hdr.rgb,vec3(.2126,.7152,.0722));
  vec3 cityBalance=mix(vec3(.85,.94,1.12),vec3(1.11,1.025,.84),smoothstep(.19,1.05,sourceLuma));
  vec3 sourceWhite=mix(vec3(1.13,1.012,.86),cityBalance,uIslandDayGrade);
  vec3 sourceFilm=islandFilmic((hdr.rgb+localSample.rgb*mix(.04,.20,uIslandDayGrade))*.8*sourceWhite);
  col=mix(col,sourceFilm,uSourceIsland*(1.-night));
  // Lift the moonlit toe smoothly while emissive signs keep their daytime white point.
  float moonLuma=dot(col,vec3(.2126,.7152,.0722));
  col*=1.+night*.58*(1.-smoothstep(.015,.24,moonLuma));
  // Fade-in transition from pale sky mist
  col = mix(vec3(0.84, 0.92, 0.98), col, uFade);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), hdr.a);
}`;

/**
 * Pass 5: Stylized Ghibli Watercolor Painterly Post-Process (0 extra scene passes).
 * Combines distance-attenuated depth/normal warm-sepia dip-pen outlines,
 * quality-scaled edge-preserving painterly brush softening, pigment edge pooling,
 * and subtle cold-press watercolor paper tooth.
 */
const WATERCOLOR_PAINTERLY_FRAG = `
precision highp float;
varying vec2 vUv;

uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform mat4 uInvProj;
uniform vec2 uTexel;
uniform float uWatercolor;
uniform float uInkStrength;
uniform float uPainterly;
uniform float uPaperGrain;
uniform float uPainterlyTier;
uniform float uDaylight;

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
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec4 center = texture2D(tColor, vUv);
  vec3 col = center.rgb;
  float seaMask = center.a;
  if (uWatercolor < 0.01) {
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  float rawD = texture2D(tDepth, vUv).x;
  bool isSky = rawD >= 0.99999;
  vec3 vpC = viewPosAt(vUv);
  float dist = isSky ? 500.0 : -vpC.z;

  // 1. Edge-preserving painterly watercolor brush softening (tier 2: 4-sector Kuwahara, tier 1: 5-tap depth-bilateral)
  if (!isSky && uPainterly > 0.01 && uPainterlyTier > 0.5) {
    float radius = mix(1.35, 2.35, smoothstep(5.0, 44.0, dist));
    vec2 stepUv = uTexel * radius;
    float depthGate = max(0.35, dist * 0.045);

    if (uPainterlyTier > 1.5) {
      // Lightweight 4-quadrant depth-gated Kuwahara (2x2 per quadrant = 9 shared/offset taps)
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
        float dw = 1.0 - smoothstep(depthGate * 0.45, depthGate * 1.4, abs(-vp.z - dist));
        sc[i] = texture2D(tColor, uv).rgb;
        sw[i] = dw;
      }
      // Q0: top-left (-1,0), (0,-1), (-1,-1)
      m0 += sc[0]*sw[0] + sc[2]*sw[2] + sc[4]*sw[4];
      s0 += sc[0]*sc[0]*sw[0] + sc[2]*sc[2]*sw[2] + sc[4]*sc[4]*sw[4];
      w0 += sw[0] + sw[2] + sw[4];
      // Q1: top-right (1,0), (0,-1), (1,-1)
      m1 += sc[1]*sw[1] + sc[2]*sw[2] + sc[5]*sw[5];
      s1 += sc[1]*sc[1]*sw[1] + sc[2]*sc[2]*sw[2] + sc[5]*sc[5]*sw[5];
      w1 += sw[1] + sw[2] + sw[5];
      // Q2: bottom-left (-1,0), (0,1), (-1,1)
      m2 += sc[0]*sw[0] + sc[3]*sw[3] + sc[6]*sw[6];
      s2 += sc[0]*sc[0]*sw[0] + sc[3]*sc[3]*sw[3] + sc[6]*sc[6]*sw[6];
      w2 += sw[0] + sw[3] + sw[6];
      // Q3: bottom-right (1,0), (0,1), (1,1)
      m3 += sc[1]*sw[1] + sc[3]*sw[3] + sc[7]*sw[7];
      s3 += sc[1]*sc[1]*sw[1] + sc[3]*sc[3]*sw[3] + sc[7]*sc[7]*sw[7];
      w3 += sw[1] + sw[3] + sw[7];

      m0 /= w0; m1 /= w1; m2 /= w2; m3 /= w3;
      float v0 = dot(max(s0 / w0 - m0 * m0, vec3(0.0)), vec3(1.0));
      float v1 = dot(max(s1 / w1 - m1 * m1, vec3(0.0)), vec3(1.0));
      float v2 = dot(max(s2 / w2 - m2 * m2, vec3(0.0)), vec3(1.0));
      float v3 = dot(max(s3 / w3 - m3 * m3, vec3(0.0)), vec3(1.0));

      vec3 best = m0; float minV = v0;
      if (v1 < minV) { minV = v1; best = m1; }
      if (v2 < minV) { minV = v2; best = m2; }
      if (v3 < minV) { best = m3; }
      float maxV = max(max(v0, v1), max(v2, v3));

      // Keep water sparkles crisp while softening terrain/stone/roofs/foliage into watercolor brush washes
      float brushAmt = uPainterly * uWatercolor * mix(0.55, 0.86, smoothstep(5.0, 42.0, dist)) * (1.0 - seaMask * 0.72);
      col = mix(col, best, brushAmt);

      // Subtle watercolor pigment pooling ("wet-edge") where neighboring brush regions meet
      float pool = smoothstep(0.012, 0.09, maxV - minV) * (1.0 - seaMask) * uPainterly * uWatercolor;
      float pLum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 pooled = mix(vec3(pLum), col, 1.18) * 0.93;
      col = mix(col, pooled, pool * 0.42);
    } else {
      // Medium preset: fast 5-tap depth-aware bilateral soften
      vec3 acc = col * 2.0;
      float wSum = 2.0;
      vec2 crossOff[4];
      crossOff[0] = vec2(-1.0, 0.0); crossOff[1] = vec2(1.0, 0.0);
      crossOff[2] = vec2(0.0, -1.0); crossOff[3] = vec2(0.0, 1.0);
      for (int i = 0; i < 4; i++) {
        vec2 uv = clamp(vUv + crossOff[i] * stepUv, vec2(0.001), vec2(0.999));
        vec3 vp = viewPosAt(uv);
        vec3 s = texture2D(tColor, uv).rgb;
        float dw = 1.0 - smoothstep(depthGate * 0.4, depthGate * 1.3, abs(-vp.z - dist));
        float cw = exp(-dot(s - col, s - col) * 18.0);
        float w = dw * cw;
        acc += s * w;
        wSum += w;
      }
      float brushAmt = uPainterly * uWatercolor * 0.65 * (1.0 - seaMask * 0.78);
      col = mix(col, acc / wSum, brushAmt);
    }
  }

  // 1.5. Ghibli Aerial Perspective Wash: shift distant olive hills/mountains toward airy cerulean-mist blue
  if (!isSky && seaMask < 0.35) {
    float farWash = smoothstep(70.0, 235.0, dist) * (1.0 - seaMask * 2.5) * uWatercolor * uDaylight;
    vec3 mistCerulean = vec3(0.36, 0.56, 0.74);
    col = mix(col, mistCerulean, clamp(farWash, 0.0, 1.0) * 0.34);
  }

  // 2. Warm Sepia Dip-Pen Silhouettes & Structural Crease Ink (distance-faded, water/sky masked)
  float edgeMask = 0.0;
  if (!isSky && uInkStrength > 0.01 && seaMask < 0.85) {
    vec2 px = uTexel * mix(1.22, 0.92, smoothstep(8.0, 56.0, dist));
    vec3 vpL = viewPosAt(vUv - vec2(px.x, 0.0));
    vec3 vpR = viewPosAt(vUv + vec2(px.x, 0.0));
    vec3 vpD = viewPosAt(vUv - vec2(0.0, px.y));
    vec3 vpU = viewPosAt(vUv + vec2(0.0, px.y));

    float dL = -vpL.z, dR = -vpR.z, dD = -vpD.z, dU = -vpU.z;
    // Relative depth discontinuity catches clean architectural, tree-trunk & portal silhouettes
    float depthJump = max(max(abs(dL - dist), abs(dR - dist)), max(abs(dD - dist), abs(dU - dist))) / max(dist, 0.65);
    float silEdge = smoothstep(0.028, 0.092, depthJump);

    // Reconstructed view-space normal crease (on medium/high/ultra) catches pavilion eaves, beams & arch bevels
    float creaseEdge = 0.0;
    if (uPainterlyTier > 0.5) {
      vec3 dxL = vpC - vpL; vec3 dxR = vpR - vpC;
      vec3 dyD = vpC - vpD; vec3 dyU = vpU - vpC;
      vec3 nA = normalize(cross(dxL, dyD) + vec3(1e-6));
      vec3 nB = normalize(cross(dxR, dyU) + vec3(1e-6));
      float nDot = clamp(dot(nA, nB), -1.0, 1.0);
      // Suppress noisy grazing-angle flat ground creases so flagstones stay spotless
      vec3 vDir = normalize(-vpC);
      float grazing = smoothstep(0.18, 0.42, abs(dot(nA, vDir)));
      creaseEdge = smoothstep(0.18, 0.56, 1.0 - nDot) * grazing * 0.86;
    }

    float distFade = 1.0 - smoothstep(32.0, 96.0, dist);
    float landMask = 1.0 - smoothstep(0.12, 0.68, seaMask);
    // Gentle paper-tooth modulation makes lines feel hand-drawn rather than rigid digital vectors
    float lineWobble = 0.80 + 0.30 * paperNoise(gl_FragCoord.xy * 0.16);
    edgeMask = clamp(max(silEdge, creaseEdge) * distFade * landMask * lineWobble, 0.0, 1.0);

    // Linear warm sepia ink tinted by underlying surface pigment (matches Direction A UI #3a2e25)
    vec3 sepiaLinear = mix(vec3(0.042, 0.026, 0.018), vec3(0.022, 0.028, 0.048), 1.0 - uDaylight);
    vec3 inkCol = mix(col * 0.34, sepiaLinear, 0.62);
    float inkAlpha = edgeMask * mix(.82,.40,smoothstep(9.,48.,dist)) * uInkStrength * uWatercolor * mix(0.78, 0.44, 1.0 - uDaylight);
    col = mix(col, inkCol, inkAlpha);
  }

  // 3. Cold-Press Watercolor Paper Tooth (warm fibrous modulation in sunlit highlights/midtones)
  if (uPaperGrain > 0.01) {
    float gCoarse = paperNoise(gl_FragCoord.xy * 0.14);
    float gFine = paperNoise(gl_FragCoord.xy * 0.45 + vec2(17.3, 41.9));
    float tooth = (gCoarse * 0.64 + gFine * 0.36) - 0.5;
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    // Stronger on sunlit paper-like highlights/skies/flagstones, restrained in dark night tones
    float toothWeight = (0.38 + 0.62 * smoothstep(0.05, 0.58, lum)) * (0.28 + 0.72 * uDaylight);
    float amp = uPaperGrain * uWatercolor * 0.105 * toothWeight;
    col *= 1.0 + tooth * amp * vec3(1.07, 1.0, 0.89);
  }

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export class HomePostProcess implements PostProcessHook {
  private gtao = new GTAOPass();
  private litHdrRT: THREE.WebGLRenderTarget;
  private tonemappedRT: THREE.WebGLRenderTarget;
  private lum64RT: THREE.WebGLRenderTarget;
  private lum16RT: THREE.WebGLRenderTarget;
  private lum4RT: THREE.WebGLRenderTarget;
  private lum1RT: THREE.WebGLRenderTarget;
  private adaptRT: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private adaptIdx = 0;
  private localRT: THREE.WebGLRenderTarget;
  private localBlurRT: THREE.WebGLRenderTarget;

  private compositeMat: THREE.ShaderMaterial;
  private logInitMat: THREE.ShaderMaterial;
  private downMat: THREE.ShaderMaterial;
  private adaptMat: THREE.ShaderMaterial;
  private localExtractMat: THREE.ShaderMaterial;
  private gaussMat: THREE.ShaderMaterial;
  private finalMat: THREE.ShaderMaterial;
  private watercolorMat: THREE.ShaderMaterial;

  private quadScene: THREE.Scene;
  private quadCam: THREE.OrthographicCamera;
  private quadMesh: THREE.Mesh;
  private dummyTex: THREE.DataTexture;

  /** Set true in automated calibration captures to snap auto-exposure instantaneously. */
  instantExposure = false;

  constructor() {
    const opts = {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.litHdrRT = new THREE.WebGLRenderTarget(1, 1, opts);
    this.tonemappedRT = new THREE.WebGLRenderTarget(1, 1, opts);
    this.lum64RT = new THREE.WebGLRenderTarget(64, 64, opts);
    this.lum16RT = new THREE.WebGLRenderTarget(16, 16, opts);
    this.lum4RT = new THREE.WebGLRenderTarget(4, 4, opts);
    this.lum1RT = new THREE.WebGLRenderTarget(1, 1, opts);
    this.adaptRT = [new THREE.WebGLRenderTarget(1, 1, opts), new THREE.WebGLRenderTarget(1, 1, opts)];
    this.localRT = new THREE.WebGLRenderTarget(128, 72, opts);
    this.localBlurRT = new THREE.WebGLRenderTarget(128, 72, opts);

    this.dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    this.dummyTex.needsUpdate = true;

    this.compositeMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: COMPOSITE_HDR_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: {value: null},
        tDepth: {value: null},
        tCaustics: {value: null},
        tGTAO: {value: this.dummyTex},
        tClouds: {value: this.dummyTex},
        tSkyView: {value: null},
        uInvProj: {value: new THREE.Matrix4()},
        uCamWorld: {value: new THREE.Matrix4()},
        uCamPos: {value: new THREE.Vector3()},
        uSunDir: {value: new THREE.Vector3(0.4, 0.7, 0.5)},
        uNear: {value: 0.14},
        uFar: {value: 3200},
        uDaylight: {value: 1},
        uFogDensity: {value: 0.001},
        uFogHeightFalloff: {value: 0.032},
        uFogInscatter: {value: 0.52},
        uUseGTAO: {value: 1},
        uUseClouds: {value: 1},
        uUseShafts: {value: 1},
        uSeaLevel: {value: -0.38},
        uTime: {value: 0},
        uOcean: {value: 0}, uOvercast: {value: 0}, uWaveNormal: {value: new THREE.Vector3(0,1,0)},
        uCamDepth: {value: 0}, uOuterAir:{value:0},uIslandDayGrade:{value:0},
      },
    });

    this.logInitMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: LOG_LUMA_INIT_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {tHdr: {value: null}},
    });
    this.downMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: DOWNSAMPLE_4X_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {tIn: {value: null}, uTexel: {value: new THREE.Vector2(1 / 64, 1 / 64)}},
    });
    this.adaptMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: ADAPT_EXPOSURE_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {tCurr: {value: null}, tPrev: {value: null}, uDt: {value: 1 / 60}, uInstant: {value: 0}},
    });
    this.localExtractMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: LOCAL_LUMA_EXTRACT_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {tHdr: {value: null}, tExposure: {value: null}, uTargetKey: {value: 0.24}, uBias: {value: 0}, uDaylight: {value: 1}},
    });
    this.gaussMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: GAUSS_BLUR_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {tIn: {value: null}, uDir: {value: new THREE.Vector2(1 / 128, 0)}},
    });
    this.finalMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: FINAL_TONEMAP_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tHdr: {value: null},
        tExposure: {value: null},
        tLocalLuma: {value: null},
        uTargetKey: {value: 0.24},
        uBias: {value: 0},
        uShadowBoost: {value: 0.28},
        uSourceIsland:{value:0},
        uIslandDayGrade:{value:0},
        uHighlightCompress: {value: 0.34},
        uSaturation: {value: 1.06},
        uFade: {value: 1},
        uDaylight: {value: 1},
        uWatercolor: {value: 0.88},
      },
    });
    this.watercolorMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: WATERCOLOR_PAINTERLY_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: {value: null},
        tDepth: {value: null},
        uInvProj: {value: new THREE.Matrix4()},
        uTexel: {value: new THREE.Vector2(1 / 1280, 1 / 720)},
        uWatercolor: {value: 0.88},
        uInkStrength: {value: 0.46},
        uPainterly: {value: 0.52},
        uPaperGrain: {value: 0.30},
        uPainterlyTier: {value: 2},
        uDaylight: {value: 1},
      },
    });

    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMat);
    this.quadMesh.frustumCulled = false;
    this.quadScene.add(this.quadMesh);
  }

  resize(w: number, h: number) {
    const rw = Math.max(1, w), rh = Math.max(1, h);
    this.litHdrRT.setSize(rw, rh);
    this.tonemappedRT.setSize(rw, rh);
    this.gtao.resize(w, h);
  }

  render(args: Parameters<PostProcessHook['render']>[0]) {
    const {
      renderer, camera, hdrColor, hdrDepth, cloudsTex, skyViewTex,
      sunDir, daylight, fogDensity, time, fade, params, gtaoEnabled, shaftsEnabled, resolvedTarget,
    } = args;

    const prevRT = renderer.getRenderTarget();

    // 1. GTAO (normals reconstructed from depth)
    const runGTAO = gtaoEnabled && params.gtaoIntensity > 0.01;
    if (runGTAO) {
      this.gtao.render(renderer, camera, hdrDepth, params.gtaoRadius, params.gtaoIntensity);
    }

    // 2. HDR Composite (GTAO + Clouds + Height-Exponential Volumetric Fog + Aerial Perspective)
    const cu = this.compositeMat.uniforms;
    cu.tColor.value = hdrColor;
    cu.tDepth.value = hdrDepth;
    cu.tCaustics.value = args.causticsMap ?? this.dummyTex;
    cu.tGTAO.value = runGTAO ? this.gtao.texture : this.dummyTex;
    cu.tClouds.value = cloudsTex ?? this.dummyTex;
    cu.tSkyView.value = skyViewTex;
    cu.uInvProj.value.copy(camera.projectionMatrixInverse);
    cu.uCamWorld.value.copy(camera.matrixWorld);
    cu.uCamPos.value.copy(camera.position);
    cu.uOuterAir.value=islandLookAt(camera.position.x,camera.position.z);
    cu.uIslandDayGrade.value=islandDayGrade(camera.position.x,camera.position.z);
    cu.uSunDir.value.copy(sunDir);
    cu.uNear.value = camera.near;
    cu.uFar.value = camera.far;
    cu.uDaylight.value = daylight;
    cu.uFogDensity.value = fogDensity;
    cu.uFogHeightFalloff.value = params.fogHeightFalloff;
    cu.uFogInscatter.value = params.fogInscatterStrength;
    cu.uUseGTAO.value = runGTAO ? 1 : 0;
    cu.uUseClouds.value = cloudsTex ? 1 : 0;
    cu.uUseShafts.value = shaftsEnabled ? 1 : 0;
    cu.uTime.value = time;
    const seaLevel = args.seaLevel ?? -0.38;
    const camSub = Math.max(0, seaLevel - camera.position.y);
    cu.uOcean.value = args.waveNormal ? 1 : 0;
    cu.uWaveNormal.value.fromArray(args.waveNormal ?? [0,1,0]);
    cu.uOvercast.value = args.overcast ?? 0;
    cu.uSeaLevel.value = seaLevel;
    cu.uCamDepth.value = camSub;
    this.quadMesh.material = this.compositeMat;
    renderer.setRenderTarget(this.litHdrRT);
    renderer.render(this.quadScene, this.quadCam);

    // 3. GPU Auto Exposure: 64 -> 16 -> 4 -> 1 log-luminance pyramid + temporal adaptation
    this.logInitMat.uniforms.tHdr.value = this.litHdrRT.texture;
    this.quadMesh.material = this.logInitMat;
    renderer.setRenderTarget(this.lum64RT);
    renderer.render(this.quadScene, this.quadCam);

    this.quadMesh.material = this.downMat;
    this.downMat.uniforms.tIn.value = this.lum64RT.texture;
    this.downMat.uniforms.uTexel.value.set(1 / 64, 1 / 64);
    renderer.setRenderTarget(this.lum16RT);
    renderer.render(this.quadScene, this.quadCam);

    this.downMat.uniforms.tIn.value = this.lum16RT.texture;
    this.downMat.uniforms.uTexel.value.set(1 / 16, 1 / 16);
    renderer.setRenderTarget(this.lum4RT);
    renderer.render(this.quadScene, this.quadCam);

    this.downMat.uniforms.tIn.value = this.lum4RT.texture;
    this.downMat.uniforms.uTexel.value.set(1 / 4, 1 / 4);
    renderer.setRenderTarget(this.lum1RT);
    renderer.render(this.quadScene, this.quadCam);

    const prevAdapt = this.adaptRT[this.adaptIdx];
    const nextAdapt = this.adaptRT[1 - this.adaptIdx];
    this.adaptMat.uniforms.tCurr.value = this.lum1RT.texture;
    this.adaptMat.uniforms.tPrev.value = prevAdapt.texture;
    this.adaptMat.uniforms.uDt.value = 1 / 60;
    this.adaptMat.uniforms.uInstant.value = this.instantExposure || time < 0.08 ? 1 : 0;
    this.quadMesh.material = this.adaptMat;
    renderer.setRenderTarget(nextAdapt);
    renderer.render(this.quadScene, this.quadCam);
    this.adaptIdx = 1 - this.adaptIdx;

    // 4. Local Tone Mapping low-frequency luminance pyramid (128x72 + 2-pass wide Gaussian blur)
    this.localExtractMat.uniforms.tHdr.value = this.litHdrRT.texture;
    this.localExtractMat.uniforms.tExposure.value = nextAdapt.texture;
    this.localExtractMat.uniforms.uTargetKey.value = params.exposureTarget;
    this.localExtractMat.uniforms.uBias.value = params.exposureBias;
    this.localExtractMat.uniforms.uDaylight.value = daylight;
    this.quadMesh.material = this.localExtractMat;
    renderer.setRenderTarget(this.localRT);
    renderer.render(this.quadScene, this.quadCam);

    this.quadMesh.material = this.gaussMat;
    this.gaussMat.uniforms.tIn.value = this.localRT.texture;
    this.gaussMat.uniforms.uDir.value.set(1 / 128, 0);
    renderer.setRenderTarget(this.localBlurRT);
    renderer.render(this.quadScene, this.quadCam);

    this.gaussMat.uniforms.tIn.value = this.localBlurRT.texture;
    this.gaussMat.uniforms.uDir.value.set(0, 1 / 72);
    renderer.setRenderTarget(this.localRT);
    renderer.render(this.quadScene, this.quadCam);

    // 5. Final Local Exposure + Ghibli/Filmic Tone Mapping
    const wcActive = args.watercolorStyle ? Math.max(0, Math.min(1, params.watercolorGrade)) : 0;
    const wcHome = wcActive * (1 - cu.uOuterAir.value);
    const fu = this.finalMat.uniforms;
    fu.uSourceIsland.value=cu.uOuterAir.value;
    fu.uIslandDayGrade.value=cu.uIslandDayGrade.value;
    fu.tHdr.value = this.litHdrRT.texture;
    fu.tExposure.value = nextAdapt.texture;
    fu.tLocalLuma.value = this.localRT.texture;
    fu.uTargetKey.value = params.exposureTarget;
    fu.uBias.value = params.exposureBias;
    fu.uShadowBoost.value = params.localShadowBoost;
    fu.uHighlightCompress.value = params.localHighlightCompress;
    fu.uSaturation.value = params.saturation;
    fu.uFade.value = fade;
    fu.uDaylight.value = daylight;
    fu.uWatercolor.value = wcActive;
    this.quadMesh.material = this.finalMat;

    if (wcHome > 0.01 && (params.inkStrength > 0.01 || params.painterlyStrength > 0.01 || params.paperGrainStrength > 0.01)) {
      renderer.setRenderTarget(this.tonemappedRT);
      renderer.render(this.quadScene, this.quadCam);

      // 6. Watercolor Painterly Pass (edge-preserving brush + warm sepia dip-pen ink + cold-press paper tooth)
      const wu = this.watercolorMat.uniforms;
      wu.tColor.value = this.tonemappedRT.texture;
      wu.tDepth.value = hdrDepth;
      wu.uInvProj.value.copy(camera.projectionMatrixInverse);
      wu.uTexel.value.set(1 / Math.max(1, resolvedTarget.width), 1 / Math.max(1, resolvedTarget.height));
      wu.uWatercolor.value = wcHome;
      wu.uInkStrength.value = params.inkStrength;
      wu.uPainterly.value = params.painterlyStrength;
      wu.uPaperGrain.value = params.paperGrainStrength;
      wu.uPainterlyTier.value = args.painterlyTier ?? 2;
      wu.uDaylight.value = daylight;
      this.quadMesh.material = this.watercolorMat;
      renderer.setRenderTarget(resolvedTarget);
      renderer.render(this.quadScene, this.quadCam);
    } else {
      renderer.setRenderTarget(resolvedTarget);
      renderer.render(this.quadScene, this.quadCam);
    }

    renderer.setRenderTarget(prevRT);
  }

  dispose() {
    this.gtao.dispose();
    this.litHdrRT.dispose();
    this.tonemappedRT.dispose();
    this.lum64RT.dispose();
    this.lum16RT.dispose();
    this.lum4RT.dispose();
    this.lum1RT.dispose();
    this.adaptRT[0].dispose();
    this.adaptRT[1].dispose();
    this.localRT.dispose();
    this.localBlurRT.dispose();
    this.dummyTex.dispose();
    this.compositeMat.dispose();
    this.logInitMat.dispose();
    this.downMat.dispose();
    this.adaptMat.dispose();
    this.localExtractMat.dispose();
    this.gaussMat.dispose();
    this.finalMat.dispose();
    this.watercolorMat.dispose();
    this.quadMesh.geometry.dispose();
  }
}
