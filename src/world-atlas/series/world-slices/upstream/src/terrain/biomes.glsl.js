import { GRID_SIZE as MAP_WIDTH } from '../config.js';
// Per-country ground shading: each wedge maps the eight splat channels to its own materials.
import { GROUND } from './materials.glsl.js';
import { BIOMES, BLOCKY, WATER, rockScale, wallExtra, shadeExtra } from '@map/biomes.glsl.js';

export function terrainFragment(biome, LIB) {
  return /* glsl */ `
precision highp float;
${LIB}
uniform float uClipY;
uniform sampler2D uNormalMap;
uniform sampler2D uSplatA;
uniform sampler2D uSplatB;
uniform sampler2D uGrassMask;
varying vec3 vW;
varying vec2 vDisc;
varying vec2 vMap;
${GROUND}
#define ADD(W, EXPR) if (W > 0.004) { Mat mm = EXPR; acc.alb += mm.alb*(W); acc.rough += mm.rough*(W); acc.h += mm.h*(W); }

void main(){
  if (vW.y < uClipY) discard;
  vec2 st = vMap/${MAP_WIDTH.toFixed(1)} + 0.5;
  vec4 nm = texture(uNormalMap, st);
  vec3 N0;
  N0.xz = nm.rg*2.0 - 1.0;
  N0.y = sqrt(max(0.02, 1.0 - dot(N0.xz, N0.xz)));
  N0 = normalize(N0);
  float slope = 1.0 - N0.y;
  vec2 uv = vDisc;
  float px = max(length(fwidth(vDisc)), 1e-4);
  // organic splat boundaries
  vec2 warp = vec2(nz(uv*0.071), nz2(uv*0.071)) - 0.5;
  warp += (vec2(nz(uv*0.29 + 0.5), nz2(uv*0.29 + 0.5)) - 0.5)*0.35;
  vec2 st2 = st + warp*(2.6/${MAP_WIDTH.toFixed(1)});
  vec4 wa = texture(uSplatA, st2);
  vec4 wb = texture(uSplatB, st2);
  float tot = dot(wa, vec4(1.0)) + dot(wb, vec4(1.0));
  wa /= max(tot, 1e-3); wb /= max(tot, 1e-3);
  Mat acc; acc.alb = vec3(0.0); acc.rough = 0.0; acc.h = 0.0;
${BIOMES[biome]}
  // steep faces become rock, mapped from three sides so nothing smears
  if (steepRock > 0.004) {
    vec3 aN = pow(abs(N0), vec3(4.0)); aN /= dot(aN, vec3(1.0));
    Mat rx = rockM(vec2(vDisc.y, vW.y*1.25), px, rockA, rockB, 2.4, ${rockScale(biome)});
    Mat rz = rockM(vec2(vDisc.x, vW.y*1.25), px, rockA, rockB, 2.4, ${rockScale(biome)});
    vec3 side = (rx.alb*aN.x + rz.alb*aN.z)/max(aN.x + aN.z, 1e-3);
    float sh = (rx.h*aN.x + rz.h*aN.z)/max(aN.x + aN.z, 1e-3);
    // vertical water streaks and horizontal ledges
    float streak = texture(uNoise, vec2((vDisc.x + vDisc.y)*0.023, vW.y*0.0021)).g;
    float ledge = texture(uNoise, vec2(vW.y*0.021, (vDisc.x - vDisc.y)*0.0012)).r;
    side *= 0.72 + 0.56*streak;
    side *= 0.86 + 0.28*ledge;
    sh += ledge*0.6;
    if (${(BLOCKY[biome] || 0).toFixed(2)} > 0.0) {
      // courses and joints, mapped from the two vertical sides
      float along = aN.x > aN.z ? vDisc.y : vDisc.x;
      vec2 big = bedding(vec2(along, vW.y), px, 3.6), fine = bedding(vec2(along + 17.0, vW.y + 5.0), px, 0.85);
      float k = ${(BLOCKY[biome] || 0).toFixed(2)}*(1.0 - smoothstep(0.35, 0.85, N0.y));
      side *= mix(1.0, big.x*mix(1.0, fine.x, 0.6), k);
      sh += (big.y + fine.y*0.7)*k;
    }${wallExtra(biome)}
    acc.alb = mix(acc.alb, side, steepRock);
    acc.h = mix(acc.h, sh, steepRock);
    acc.rough = mix(acc.rough, 0.86, steepRock);
  }
  // macro variation breaks up any repetition at altitude
  float macroA = texture(uNoise, uv*0.00093).r, macroB = texture(uNoise, uv*0.0037 + 0.41).g;
  acc.alb *= 0.84 + 0.34*macroA*macroB*2.0*0.5 + (macroB - 0.5)*0.22;

  float wl = ${WATER[biome].toFixed(1)};
  float h = vW.y;
  if (wl > -9000.0) {
    float wet = smoothstep(wl + 0.62 + (nz(uv*0.09) - 0.5)*0.5, wl + 0.06, h);
    acc.alb *= 1.0 - 0.42*wet;
    acc.rough = mix(acc.rough, 0.18, wet*0.85);
    if (h < wl - 0.05) {
      float d = wl - h;
      vec2 q = uv*0.11;
      float c1 = texture(uNoise, q + vec2(uTime*0.021, uTime*0.013)).a;
      float c2 = texture(uNoise, q*1.37 - vec2(uTime*0.017, -uTime*0.019)).a;
      float caus = pow(1.0 - min(c1, c2), 5.0);
      acc.alb *= 1.0 + caus*2.2*exp(-d*0.12)*lodFade(px, 2.0);
    }
  }
  // roots of the grass sit in shade
  float gm = texture(uGrassMask, st).r;
  acc.alb *= 1.0 - gm*0.16*smoothstep(90.0, 20.0, distance(vW, cameraPosition));

  // the tips near the core are scorched volcanic rock threaded with glowing fissures
  float rc = length(vDisc);
  float core = smoothstep(250.0, 120.0, rc + (nz(uv*0.011) - 0.5)*90.0);
  vec3 emis = vec3(0.0);
  if (core > 0.001) {
    Mat b = rockM(uv, px, vec3(0.016,0.013,0.012), vec3(0.075,0.052,0.040), 3.1);
    acc.alb = mix(acc.alb, b.alb, core);
    acc.h = mix(acc.h, b.h*1.6, core);
    vec3 c = cellEdge(uv*0.115 + (nz2(uv*0.05) - 0.5)*0.9);
    float crack = (1.0 - smoothstep(0.012, 0.085, c.x))*smoothstep(0.52, 0.80, nz(uv*0.017 + uTime*0.002));
    emis = vec3(3.4,0.82,0.13)*crack*core*smoothstep(210.0, 70.0, rc);
  }

  vec3 N = bumpN(N0, vW, acc.h, 1.0);
  vec3 V = normalize(cameraPosition - vW);
  float ao = nm.b;
  float sh = sunShadow(vW, N0);
  vec3 col = shadeSurface(vW, N, V, acc.alb, clamp(acc.rough, 0.05, 1.0), 0.0, ao, sh) + emis;
  ${shadeExtra(biome)}
  gl_FragColor = vec4(applyFog(col, vW), 1.0);
}
`;
}
