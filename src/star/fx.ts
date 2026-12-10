import type {WaterContact} from './contact';
import * as T from 'three';
import { elements } from '../slime/elements';
import { PlanetSurface, Walker, V, Y, align, clamp } from './world';

export const MAX_PLANET_RIPPLES = 12;
export const MEADOW_TRAIL_SLOTS = 6;
const MAX_TRAIL_STAMPS = 96;
const MAX_TRAIL_BUBBLES = 48;
const MAX_FLAMES = 64;
const MAX_ARC_SEGS = 120;
const MAX_DROPS = 76;
const MAX_SWIM_BUBBLES = 44;
const MAX_STEAM = 14;
const CROWN_EDGES = 64;

export interface PlanetLightUniforms {
  uSunDir: { value: T.Vector3 };
  uSunColor: { value: T.Color };
  uSkyHorizon: { value: T.Color };
  uSkyZenith: { value: T.Color };
  uDaylight: { value: number };
  uTime: { value: number };
}

export type PlanetTrailKind = 'liquid' | 'crater' | 'flame' | 'volt' | 'snow' | 'none';

/** Classify ground trail behaviour for each element (mirrors Dew Island wet-film + contact-fx). */
export function trailKindForElement(element: number, isSnow: boolean, wetCarry = false): PlanetTrailKind {
  if (wetCarry && (element === 2 || element === 3)) return 'liquid';
  if (element === 2) return 'flame';
  if (element === 3) return 'volt';
  if (element === 5) return 'crater';
  if (element === 0 || element === 1 || element === 4) return 'liquid';
  return isSnow ? 'snow' : 'none';
}

/** Estimate the local surface normal on the sphere using central differences in the tangent plane. */
export function sampleSurfaceNormal(g: PlanetSurface, dir: T.Vector3, out = new V()): T.Vector3 {
  const q = align(dir);
  const eps = 0.24;
  const px = new V(eps, g.r, 0).normalize().applyQuaternion(q);
  const nx = new V(-eps, g.r, 0).normalize().applyQuaternion(q);
  const pz = new V(0, g.r, eps).normalize().applyQuaternion(q);
  const nz = new V(0, g.r, -eps).normalize().applyQuaternion(q);
  const hx = g.floor(px) - g.floor(nx);
  const hz = g.floor(pz) - g.floor(nz);
  return out.set(-hx, 2 * eps, -hz).normalize().applyQuaternion(q).normalize();
}

/**
 * Spherical grass & wildflower bending tracker (3D world-space equivalent of Dew Island's MeadowMotion).
 * Keeps grass parted while standing, widens on spread/dash/landing impact, and leaves a decaying spring-back trail.
 */
export class PlanetMeadowMotion {
  readonly foot = new T.Vector4(0, 0, 0, 0);
  readonly trail = Array.from({ length: MEADOW_TRAIL_SLOTS }, () => new T.Vector4(0, 0, 0, 0));
  readonly uniforms = {
    uSlimePos: { value: this.foot },
    uSlimeTrail: { value: this.trail },
  };
  private readonly lastPrint = new T.Vector4(0, 0, 0, 0);
  private readonly tmpPos = new V();

  reset() {
    this.foot.set(0, 0, 0, 0);
    this.lastPrint.set(0, 0, 0, 0);
    for (const t of this.trail) t.set(0, 0, 0, 0);
  }

  update(dt: number, w: Walker) {
    for (const print of this.trail) print.w = Math.max(0, print.w - dt * 2.15);
    const floor = w.ground.floor(w.n);
    const clearance = w.alt - floor;
    const onGrass = !w.wet && floor > 0.55 && clearance <= (this.foot.w > 0 ? 0.62 : 0.48);
    if (!onGrass) {
      this.foot.w = Math.max(0, this.foot.w - dt * 6);
      if (this.foot.w < 0.01) {
        this.foot.w = 0;
        this.lastPrint.w = 0;
      }
      return;
    }
    const liftFade = 1 - clamp((clearance - 0.1) / 0.46);
    const radius = (0.58 + 0.58 * w.spread + (w.dashTime > 0 ? 0.34 : 0) + w.impact * 0.38) * liftFade;
    this.tmpPos.copy(w.n).multiplyScalar(w.ground.r + w.alt);
    this.foot.set(this.tmpPos.x, this.tmpPos.y, this.tmpPos.z, radius);

    if (this.lastPrint.w <= 0) {
      this.lastPrint.copy(this.foot);
      return;
    }
    const dist = Math.hypot(
      this.tmpPos.x - this.lastPrint.x,
      this.tmpPos.y - this.lastPrint.y,
      this.tmpPos.z - this.lastPrint.z,
    );
    const step = w.dashTime > 0 ? 0.11 : 0.18;
    if (dist < step) {
      this.lastPrint.w = Math.max(this.lastPrint.w, radius);
      return;
    }
    if (dist <= 3.2) {
      for (let i = this.trail.length - 1; i > 0; i--) this.trail[i].copy(this.trail[i - 1]);
      this.trail[0].copy(this.lastPrint);
      this.trail[0].w *= 0.9;
    }
    this.lastPrint.copy(this.foot);
  }
}

/**
 * Spherical water contact ripple ring buffer shared between PlanetWaterFX and planetWater shader.
 */
export class PlanetWaterRipples {
  readonly dirs = Array.from({ length: MAX_PLANET_RIPPLES }, () => new T.Vector4(0, 1, 0, 0));
  readonly meta = Array.from({ length: MAX_PLANET_RIPPLES }, () => new T.Vector3(-100, 1.45, 0.18));
  readonly uniforms = {
    uContact: { value: new T.Vector4(0, 0, 0, 0) },
    uRippleDir: { value: this.dirs },
    uRippleMeta: { value: this.meta },
  };
  private cursor = 0;
  count = 0;

  emit(dir: T.Vector3, time: number, strength: number, speed = 1.48, radius = 0.18) {
    const d = dir.clone().normalize();
    this.dirs[this.cursor].set(d.x, d.y, d.z, clamp(strength, 0.05, 1.2));
    this.meta[this.cursor].set(time, speed, radius);
    this.cursor = (this.cursor + 1) % MAX_PLANET_RIPPLES;
    this.count++;
  }

  reset() {
    this.uniforms.uContact.value.w = 0;
    this.cursor = 0;
    this.count = 0;
    for (let i = 0; i < MAX_PLANET_RIPPLES; i++) {
      this.dirs[i].set(0, 1, 0, 0);
      this.meta[i].set(-100, 1.45, 0.18);
    }
  }
}

/**
 * Spherical 6-element ground trail & contact effects:
 * - Water / Wind / Dark: glossy organic wet liquid film with Fresnel sky reflection, sun glint & micro-bubbles
 * - Physical: matte fractured stone imprint with Voronoi cracks (zero water sheen)
 * - Fire: rising sunlit flame tongues along spherical surface normal
 * - Volt: branching grounded electric arcs hugging terrain floor
 * - Snow planet: subtle cool-blue pressed snow track beneath every element
 */
export class PlanetTrail {
  private readonly group = new T.Group();
  private readonly stampGeo: T.InstancedBufferGeometry;
  private readonly stampMat: T.ShaderMaterial;
  private readonly stampMesh: T.Mesh;
  private readonly aCenter: T.InstancedBufferAttribute;
  private readonly aNormal: T.InstancedBufferAttribute;
  private readonly aMeta: T.InstancedBufferAttribute;
  private readonly aTint: T.InstancedBufferAttribute;
  private stampCursor = 0;

  private readonly bubbleGeo: T.InstancedBufferGeometry;
  private readonly bubbleMat: T.ShaderMaterial;
  private readonly bubbleMesh: T.Mesh;
  private readonly bBase: T.InstancedBufferAttribute;
  private readonly bNorm: T.InstancedBufferAttribute;
  private readonly bMeta: T.InstancedBufferAttribute;
  private bubbleCursor = 0;

  private readonly flameGeo: T.InstancedBufferGeometry;
  private readonly flameMat: T.ShaderMaterial;
  private readonly flameMesh: T.Mesh;
  private readonly fBase: T.InstancedBufferAttribute;
  private readonly fUp: T.InstancedBufferAttribute;
  private readonly fLaunch: T.InstancedBufferAttribute;
  private flameCursor = 0;
  private flameEmitted = -Infinity;

  private readonly arcGeo: T.InstancedBufferGeometry;
  private readonly arcMat: T.ShaderMaterial;
  private readonly arcMesh: T.Mesh;
  private readonly arcStart: T.InstancedBufferAttribute;
  private readonly arcEnd: T.InstancedBufferAttribute;
  private readonly arcWidth: T.InstancedBufferAttribute;
  private arcCount = 0;

  private lastStampPos = new V(1e6, 0, 0);
  private lastSpreadStamp = -10;
  stampsEmitted = 0;

  constructor(
    scene: T.Scene,
    readonly g: PlanetSurface,
    readonly light: PlanetLightUniforms,
  ) {
    this.group.name = '星旅 · 史莱姆球面拖尾';
    scene.add(this.group);

    // 1. Conforming spherical decal stamps (3x3 subdivided quad hugs hills cleanly)
    const baseQuad = new T.PlaneGeometry(2, 2, 2, 2);
    this.stampGeo = new T.InstancedBufferGeometry();
    this.stampGeo.index = baseQuad.index;
    this.stampGeo.attributes.position = baseQuad.attributes.position;
    this.stampGeo.attributes.uv = baseQuad.attributes.uv;
    this.aCenter = new T.InstancedBufferAttribute(new Float32Array(MAX_TRAIL_STAMPS * 4), 4).setUsage(T.DynamicDrawUsage);
    this.aNormal = new T.InstancedBufferAttribute(new Float32Array(MAX_TRAIL_STAMPS * 3), 3).setUsage(T.DynamicDrawUsage);
    this.aMeta = new T.InstancedBufferAttribute(new Float32Array(MAX_TRAIL_STAMPS * 4), 4).setUsage(T.DynamicDrawUsage);
    this.aTint = new T.InstancedBufferAttribute(new Float32Array(MAX_TRAIL_STAMPS * 4), 4).setUsage(T.DynamicDrawUsage);
    this.aMeta.array.fill(-100);
    this.stampGeo.setAttribute('aCenter', this.aCenter);
    this.stampGeo.setAttribute('aNormal', this.aNormal);
    this.stampGeo.setAttribute('aMeta', this.aMeta);
    this.stampGeo.setAttribute('aTint', this.aTint);
    this.stampGeo.instanceCount = MAX_TRAIL_STAMPS;

    this.stampMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uTime: light.uTime,
        uSunDir: light.uSunDir,
        uSunColor: light.uSunColor,
        uSkyHorizon: light.uSkyHorizon,
        uSkyZenith: light.uSkyZenith,
        uDaylight: light.uDaylight,
        uPlanetR: { value: g.r },
      },
      vertexShader: `
        attribute vec4 aCenter, aMeta, aTint;
        attribute vec3 aNormal;
        uniform float uTime, uPlanetR;
        varying vec2 vLocal;
        varying vec3 vWorld, vNorm;
        varying vec4 vMeta, vTint;
        varying float vAge;
        void main() {
          float life = max(0.01, aMeta.y);
          vAge = (uTime - aMeta.x) / life;
          vLocal = position.xy;
          vMeta = aMeta;
          vTint = aTint;
          if (vAge < 0.0 || vAge >= 1.0 || aCenter.w <= 0.001) {
            vWorld = vec3(0.0);
            vNorm = vec3(0.0, 1.0, 0.0);
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }
          vec3 N = normalize(aNormal);
          vec3 refAxis = abs(N.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 T = normalize(cross(refAxis, N));
          vec3 B = cross(N, T);
          float ang = aTint.w * 6.2831853;
          float c = cos(ang), s = sin(ang);
          vec3 Tx = T * c + B * s;
          vec3 Bx = -T * s + B * c;
          float r = aCenter.w * (1.0 - 0.16 * smoothstep(0.62, 1.0, vAge));
          vec3 p = aCenter.xyz + (Tx * position.x + Bx * position.y) * r;
          // Follow sphere curvature softly so outer quad corners never float above hills
          float sag = dot(position.xy, position.xy) * r * r / max(2.0 * uPlanetR, 20.0);
          p -= normalize(aCenter.xyz) * sag;
          vWorld = p;
          vNorm = N;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        precision highp float;
        uniform float uTime, uDaylight;
        uniform vec3 uSunDir, uSunColor, uSkyHorizon, uSkyZenith;
        varying vec2 vLocal;
        varying vec3 vWorld, vNorm;
        varying vec4 vMeta, vTint;
        varying float vAge;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        vec2 hash2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
        float voronoiEdge(vec2 p){
          vec2 n=floor(p),f=fract(p);float md1=8.,md2=8.;
          for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
            vec2 g=vec2(float(i),float(j)),o=hash2(n+g),r=g+o-f;
            float d=dot(r,r);
            if(d<md1){md2=md1;md1=d;}else if(d<md2){md2=d;}
          }
          return sqrt(md2)-sqrt(md1);
        }
        void main() {
          if (vAge < 0.0 || vAge >= 1.0) discard;
          float ang = atan(vLocal.y, vLocal.x);
          float seed = vTint.w * 31.7;
          float wobble = 0.09 * sin(ang * 3.0 + seed) + 0.055 * cos(ang * 5.0 - seed * 1.4);
          float r = length(vLocal) / max(0.55, 0.90 + wobble);
          float lifeFade = smoothstep(0.0, 0.06, vAge) * (1.0 - smoothstep(0.52, 1.0, vAge));
          float mask = (1.0 - smoothstep(0.62, 1.0, r)) * lifeFade * vMeta.w;
          if (mask < 0.015) discard;

          float kind = vMeta.z;
          vec3 N = normalize(vNorm);
          vec3 V = normalize(cameraPosition - vWorld);
          vec3 L = normalize(uSunDir);

          // Snow track (kind > 5.5)
          if (kind > 5.5) {
            float rim = smoothstep(0.58, 0.88, r) * (1.0 - smoothstep(0.88, 1.0, r));
            float bowl = 1.0 - smoothstep(0.0, 0.85, r);
            vec3 col = mix(vec3(0.42, 0.59, 0.80), vec3(0.86, 0.94, 1.0), rim * 0.85);
            gl_FragColor = vec4(col, (bowl * 0.34 + rim * 0.22) * lifeFade * vMeta.w);
            #include <colorspace_fragment>
            return;
          }

          // Physical stone crater (kind == 5)
          if (kind > 4.5 && kind < 5.5) {
            vec2 cp = vLocal * 2.4 + vec2(seed * 0.13, seed * 0.07);
            float e1 = voronoiEdge(cp);
            float crack = (1.0 - smoothstep(0.03, 0.13, e1)) * (1.0 - smoothstep(0.55, 0.96, r));
            float bowl = pow(max(0.0, 1.0 - r), 1.35);
            float rim = smoothstep(0.60, 0.84, r) * (1.0 - smoothstep(0.84, 1.0, r));
            float ndotl = 0.35 + 0.65 * clamp(dot(N, L), 0.0, 1.0);
            vec3 stone = mix(vec3(0.28, 0.25, 0.21), vec3(0.12, 0.10, 0.09), bowl * 0.85);
            stone = mix(stone, vec3(0.58, 0.53, 0.44), rim * 0.72);
            stone = mix(stone, vec3(0.04, 0.035, 0.03), crack * 0.88);
            gl_FragColor = vec4(stone * ndotl * mix(0.45, 1.0, uDaylight), mask * 0.82);
            #include <colorspace_fragment>
            return;
          }

          // Glossy wet liquid film (Water 0, Wind 1, Dark 4)
          vec3 refA = abs(N.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 T = normalize(cross(refA, N));
          vec3 B = cross(N, T);
          float waveX = sin(vLocal.x * 11.0 + uTime * 2.4 + seed) * 0.06;
          float waveY = cos(vLocal.y * 11.0 - uTime * 2.1 + seed) * 0.06;
          float meniscus = smoothstep(0.45, 0.92, r) * 0.32;
          vec2 grad = vLocal / max(0.05, length(vLocal)) * meniscus + vec2(waveX, waveY);
          vec3 Nwet = normalize(N - T * grad.x - B * grad.y);
          float ndv = clamp(dot(Nwet, V), 0.0, 1.0);
          float fres = 0.04 + 0.96 * pow(1.0 - ndv, 4.5);
          vec3 R = reflect(-V, Nwet);
          float upDot = clamp(dot(R, N) * 0.5 + 0.5, 0.0, 1.0);
          vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, upDot);
          float spec = pow(max(dot(Nwet, normalize(L + V)), 0.0), 180.0);
          float rimBand = smoothstep(0.66, 0.90, r) * (1.0 - smoothstep(0.90, 1.0, r));

          vec3 col = mix(vTint.rgb * 0.48 + vec3(0.05, 0.11, 0.14), skyRefl * 0.92, clamp(0.24 + fres * 0.62, 0.0, 0.78));
          col += uSunColor * spec * mix(0.28, 1.05, uDaylight) * (1.0 - vAge * 0.6);
          col += vTint.rgb * rimBand * 0.26 * mix(0.35, 1.0, uDaylight);

          float alpha = mask * (kind > 0.5 && kind < 1.5 ? 0.56 : 0.68);
          if (kind > 3.5 && kind < 4.5) {
            col = mix(vec3(0.015, 0.018, 0.032), skyRefl * 0.35 + uSunColor * spec * 0.65, fres * 0.6 + spec * 0.5);
            alpha = mask * 0.86;
          }
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
          #include <colorspace_fragment>
        }`,
    });
    this.stampMesh = new T.Mesh(this.stampGeo, this.stampMat);
    this.stampMesh.name = '星旅 · 液膜拖尾';
    this.stampMesh.frustumCulled = false;
    this.stampMesh.renderOrder = 2;
    this.group.add(this.stampMesh);

    // 2. Micro-bubbles rising from Water / Wind trail
    const bQuad = new T.PlaneGeometry(2, 2);
    this.bubbleGeo = new T.InstancedBufferGeometry();
    this.bubbleGeo.index = bQuad.index;
    this.bubbleGeo.attributes.position = bQuad.attributes.position;
    this.bBase = new T.InstancedBufferAttribute(new Float32Array(MAX_TRAIL_BUBBLES * 3), 3).setUsage(T.DynamicDrawUsage);
    this.bNorm = new T.InstancedBufferAttribute(new Float32Array(MAX_TRAIL_BUBBLES * 3), 3).setUsage(T.DynamicDrawUsage);
    this.bMeta = new T.InstancedBufferAttribute(new Float32Array(MAX_TRAIL_BUBBLES * 4), 4).setUsage(T.DynamicDrawUsage);
    this.bMeta.array.fill(-100);
    this.bubbleGeo.setAttribute('aBase', this.bBase);
    this.bubbleGeo.setAttribute('aNorm', this.bNorm);
    this.bubbleGeo.setAttribute('aMeta', this.bMeta);
    this.bubbleGeo.instanceCount = MAX_TRAIL_BUBBLES;
    this.bubbleMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      uniforms: { uTime: light.uTime, uDaylight: light.uDaylight },
      vertexShader: `
        attribute vec3 aBase, aNorm;
        attribute vec4 aMeta;
        uniform float uTime;
        varying vec2 vUv;
        varying float vFade;
        void main() {
          float t = (uTime - aMeta.x) / max(0.1, aMeta.y);
          vUv = position.xy;
          vFade = step(0.0, t) * step(t, 1.0) * (1.0 - smoothstep(0.68, 1.0, t));
          if (vFade < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float rise = max(0.0, t - 0.25) * 0.16;
          float grow = mix(0.35, 1.0, smoothstep(0.0, 0.45, t)) * (1.0 + smoothstep(0.68, 0.9, t) * 1.4);
          vec3 p = aBase + normalize(aNorm) * rise;
          vec4 eye = viewMatrix * vec4(p, 1.0);
          eye.xy += position.xy * aMeta.z * grow;
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `
        precision highp float;
        uniform float uDaylight;
        varying vec2 vUv;
        varying float vFade;
        void main() {
          float r = length(vUv);
          if (vFade < 0.01 || r > 1.0) discard;
          float rim = pow(r, 4.0) * (1.0 - smoothstep(0.84, 1.0, r));
          float glint = exp(-length(vUv - vec2(-0.34, 0.38)) * 8.5);
          vec3 c = (vec3(0.62, 0.88, 0.96) + glint * 0.9) * mix(0.42, 1.0, uDaylight);
          gl_FragColor = vec4(c, (rim * 0.85 + glint * 0.7) * vFade);
          #include <colorspace_fragment>
        }`,
    });
    this.bubbleMesh = new T.Mesh(this.bubbleGeo, this.bubbleMat);
    this.bubbleMesh.frustumCulled = false;
    this.bubbleMesh.renderOrder = 4;
    this.group.add(this.bubbleMesh);

    // 3. Fire contact flames (rising along local sphere normal)
    const fQuad = new T.PlaneGeometry(2, 2);
    this.flameGeo = new T.InstancedBufferGeometry();
    this.flameGeo.index = fQuad.index;
    this.flameGeo.attributes.position = fQuad.attributes.position;
    this.fBase = new T.InstancedBufferAttribute(new Float32Array(MAX_FLAMES * 3), 3).setUsage(T.DynamicDrawUsage);
    this.fUp = new T.InstancedBufferAttribute(new Float32Array(MAX_FLAMES * 3), 3).setUsage(T.DynamicDrawUsage);
    this.fLaunch = new T.InstancedBufferAttribute(new Float32Array(MAX_FLAMES * 4), 4).setUsage(T.DynamicDrawUsage);
    this.fLaunch.array.fill(-100);
    this.flameGeo.setAttribute('aBase', this.fBase);
    this.flameGeo.setAttribute('aUp', this.fUp);
    this.flameGeo.setAttribute('aLaunch', this.fLaunch);
    this.flameGeo.instanceCount = MAX_FLAMES;
    this.flameMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      uniforms: { uTime: light.uTime },
      vertexShader: `
        attribute vec3 aBase, aUp;
        attribute vec4 aLaunch;
        uniform float uTime;
        varying vec2 vUv;
        varying float vAge, vSeed;
        void main() {
          vSeed = aLaunch.y;
          vAge = (uTime - aLaunch.x) / (0.34 + 0.28 * vSeed);
          vUv = position.xy;
          if (vAge < 0.0 || vAge >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec3 up = normalize(aUp);
          vec3 refA = abs(up.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 T = normalize(cross(refA, up));
          vec3 B = cross(up, T);
          float t = clamp(vAge, 0.0, 1.0);
          vec3 p = aBase + up * (t * (0.34 + 0.30 * vSeed)) + (T * aLaunch.z + B * aLaunch.w) * t;
          vec4 eye = viewMatrix * vec4(p, 1.0);
          float swell = (0.68 + 0.36 * sin(t * 3.14159)) * (1.0 - 0.52 * t);
          eye.xy += position.xy * vec2(0.095 + 0.04 * vSeed, 0.16 + 0.095 * vSeed) * swell;
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv;
        varying float vAge, vSeed;
        void main() {
          if (vAge < 0.0 || vAge >= 1.0) discard;
          float h = vUv.y * 0.5 + 0.5;
          float curl = sin(h * 6.0 + vSeed * 24.0 + vAge * 7.5) * 0.25 * h;
          float r = length(vec2((vUv.x - curl) / max(0.16, 1.0 - 0.76 * h), vUv.y));
          float body = 1.0 - smoothstep(0.36, 1.0, r);
          if (body < 0.015) discard;
          vec3 c = mix(vec3(0.95, 0.09, 0.01), vec3(1.55, 0.44, 0.03), body);
          c = mix(c, vec3(1.85, 1.25, 0.32), (1.0 - smoothstep(0.05, 0.65, r)) * (1.0 - h));
          gl_FragColor = vec4(c, body * (1.0 - smoothstep(0.45, 1.0, vAge)) * 0.9);
          #include <colorspace_fragment>
        }`,
    });
    this.flameMesh = new T.Mesh(this.flameGeo, this.flameMat);
    this.flameMesh.frustumCulled = false;
    this.flameMesh.renderOrder = 5;
    this.group.add(this.flameMesh);

    // 4. Volt branching grounded arcs
    const aQuad = new T.PlaneGeometry(2, 2);
    this.arcGeo = new T.InstancedBufferGeometry();
    this.arcGeo.index = aQuad.index;
    this.arcGeo.attributes.position = aQuad.attributes.position;
    this.arcStart = new T.InstancedBufferAttribute(new Float32Array(MAX_ARC_SEGS * 3), 3).setUsage(T.DynamicDrawUsage);
    this.arcEnd = new T.InstancedBufferAttribute(new Float32Array(MAX_ARC_SEGS * 3), 3).setUsage(T.DynamicDrawUsage);
    this.arcWidth = new T.InstancedBufferAttribute(new Float32Array(MAX_ARC_SEGS * 2), 2).setUsage(T.DynamicDrawUsage);
    this.arcGeo.setAttribute('aStart', this.arcStart);
    this.arcGeo.setAttribute('aEnd', this.arcEnd);
    this.arcGeo.setAttribute('aWidth', this.arcWidth);
    this.arcGeo.instanceCount = 0;
    this.arcMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader: `
        attribute vec3 aStart, aEnd;
        attribute vec2 aWidth;
        varying float vAcross;
        void main() {
          vec4 a = viewMatrix * vec4(aStart, 1.0);
          vec4 b = viewMatrix * vec4(aEnd, 1.0);
          vec2 dir = b.xy - a.xy;
          dir /= max(0.0001, length(dir));
          vAcross = position.y;
          float t = position.x * 0.5 + 0.5;
          vec4 eye = mix(a, b, t);
          eye.xy += vec2(-dir.y, dir.x) * vAcross * mix(aWidth.x, aWidth.y, t) * 0.022;
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `
        precision highp float;
        varying float vAcross;
        void main() {
          float d = abs(vAcross);
          float halo = exp(-3.4 * d);
          vec3 c = mix(vec3(0.36, 0.10, 0.98), vec3(1.42, 1.18, 1.72), 1.0 - smoothstep(0.08, 0.38, d));
          gl_FragColor = vec4(c, max(halo * 0.85, 1.0 - smoothstep(0.22, 0.58, d)));
          #include <colorspace_fragment>
        }`,
    });
    this.arcMesh = new T.Mesh(this.arcGeo, this.arcMat);
    this.arcMesh.frustumCulled = false;
    this.arcMesh.renderOrder = 5;
    this.group.add(this.arcMesh);
  }

  private pushStamp(dir: T.Vector3, floor: number, radius: number, kindCode: number, tint: T.Color, life: number, strength: number, time: number) {
    const i = this.stampCursor++ % MAX_TRAIL_STAMPS;
    const norm = sampleSurfaceNormal(this.g, dir);
    const pos = this.g.point(dir, floor + 0.016);
    this.aCenter.setXYZW(i, pos.x, pos.y, pos.z, radius);
    this.aNormal.setXYZ(i, norm.x, norm.y, norm.z);
    this.aMeta.setXYZW(i, time, life, kindCode, strength);
    this.aTint.setXYZW(i, tint.r, tint.g, tint.b, Math.random());
    this.aCenter.needsUpdate = this.aNormal.needsUpdate = this.aMeta.needsUpdate = this.aTint.needsUpdate = true;
    this.stampsEmitted++;
  }

  private spawnBubbles(pos: T.Vector3, norm: T.Vector3, radius: number, time: number) {
    const q = align(norm);
    for (let k = 0; k < 2; k++) {
      const i = this.bubbleCursor++ % MAX_TRAIL_BUBBLES;
      const a = Math.random() * Math.PI * 2;
      const r = radius * (0.2 + Math.random() * 0.65);
      const off = new V(Math.cos(a) * r, 0.02, Math.sin(a) * r).applyQuaternion(q);
      this.bBase.setXYZ(i, pos.x + off.x, pos.y + off.y, pos.z + off.z);
      this.bNorm.setXYZ(i, norm.x, norm.y, norm.z);
      this.bMeta.setXYZW(i, time + k * 0.14, 1.1 + Math.random() * 0.85, 0.012 + Math.random() * 0.015, 0);
    }
    this.bBase.needsUpdate = this.bNorm.needsUpdate = this.bMeta.needsUpdate = true;
  }

  private emitFlames(pos: T.Vector3, up: T.Vector3, radius: number, time: number) {
    const q = align(up);
    for (let k = 0; k < 5; k++) {
      const i = this.flameCursor++ % MAX_FLAMES;
      const a = Math.random() * Math.PI * 2;
      const s = Math.random();
      const r = radius * (0.86 + 0.42 * s);
      const off = new V(Math.cos(a) * r, 0.05, Math.sin(a) * r).applyQuaternion(q);
      this.fBase.setXYZ(i, pos.x + off.x, pos.y + off.y, pos.z + off.z);
      this.fUp.setXYZ(i, up.x, up.y, up.z);
      this.fLaunch.setXYZW(i, time, s, Math.cos(a) * (0.07 + s * 0.11), Math.sin(a) * (0.07 + s * 0.11));
    }
    this.fBase.needsUpdate = this.fUp.needsUpdate = this.fLaunch.needsUpdate = true;
  }

  private pushArc(a: T.Vector3, b: T.Vector3, w0: number, w1: number) {
    if (this.arcCount >= MAX_ARC_SEGS) return;
    this.arcStart.setXYZ(this.arcCount, a.x, a.y, a.z);
    this.arcEnd.setXYZ(this.arcCount, b.x, b.y, b.z);
    this.arcWidth.setXY(this.arcCount, w0, w1);
    this.arcCount++;
  }

  private emitVoltArcs(w: Walker, radius: number, time: number) {
    const phase = Math.floor(time * 13);
    const noise = (k: number) => {
      const n = Math.sin(phase * 19.3 + k * 127.3) * 43758.55;
      return n - Math.floor(n);
    };
    const q = align(w.n);
    const r = w.ground.r;
    const baseFloor = w.ground.floor(w.n);
    for (let j = 0; j < 3; j++) {
      const k = j * 23;
      const ang = ((j + noise(k) * 0.78) * Math.PI * 2) / 3;
      const dx = Math.cos(ang),
        dz = Math.sin(ang);
      const reach = 0.24 + noise(k + 1) * 0.34;
      let prev = w.ground.point(
        new V(dx * radius * 0.78, r, dz * radius * 0.78).normalize().applyQuaternion(q),
        baseFloor + 0.12,
      );
      for (let step = 1; step <= 5; step++) {
        const t = step / 5;
        const jit = (noise(k + step + 2) - 0.5) * 0.16;
        const lx = dx * (radius * 0.78 + t * reach) - dz * jit;
        const lz = dz * (radius * 0.78 + t * reach) + dx * jit;
        const dir = new V(lx, r, lz).normalize().applyQuaternion(q);
        const fl = w.ground.floor(dir);
        if (Math.abs(fl - baseFloor) > 0.45) break;
        const next = w.ground.point(dir, fl + 0.025 + (1 - t) * (0.06 + noise(k + step + 10) * 0.06));
        this.pushArc(prev, next, 1 - (step - 1) * 0.15, step === 5 ? 0.08 : 1 - step * 0.15);
        if (step === 3) {
          const bDir = new V(lx - dz * 0.14 + dx * 0.05, r, lz + dx * 0.14 + dz * 0.05).normalize().applyQuaternion(q);
          const bFl = w.ground.floor(bDir);
          if (Math.abs(bFl - baseFloor) < 0.45) {
            const branch = w.ground.point(bDir, bFl + 0.025);
            this.pushArc(next, branch, 0.55, 0.08);
          }
        }
        prev = next;
      }
    }
  }

  update(w: Walker, element: number, time: number, wetCarry: boolean) {
    this.arcCount = 0;
    const isSnow = this.g.p.id === 'ice';
    const floor = this.g.floor(w.n);
    const onDryGround = w.grounded && !w.wet && floor > 0.02;
    const radius = 0.34 + 0.38 * w.spread + (w.impact > 0.3 ? 0.14 : 0);
    const kind = trailKindForElement(element, isSnow, wetCarry);

    if (onDryGround) {
      const foot = this.g.point(w.n, floor);
      const dist = foot.distanceTo(this.lastStampPos);
      const moveStep = w.spread > 0.35 ? 0.14 : 0.17;
      const shouldStamp = dist >= moveStep || (w.impact > 0.45 && dist > 0.05) || (w.spread > 0.45 && time - this.lastSpreadStamp > 0.32);

      if (shouldStamp) {
        if (kind === 'liquid' || kind === 'crater') {
          const el = wetCarry && (element === 2 || element === 3) ? 0 : element;
          const tint = new T.Color(elements[el].color);
          const life = el === 5 ? 9.5 : 7.0;
          this.pushStamp(w.n, floor, radius, el, tint, life, w.spread > 0.3 ? 0.96 : 0.85, time);
          if (el === 0 || el === 1) this.spawnBubbles(foot, w.n, radius, time);
        }
        if (isSnow && floor > 0.65) {
          this.pushStamp(w.n, floor, radius * 0.92, 6, new T.Color(0x7ca2cc), 8.5, 0.72, time);
        }
        this.lastStampPos.copy(foot);
        if (w.spread > 0.45) this.lastSpreadStamp = time;
      }

      if (element === 2 && time - this.flameEmitted > 0.048) {
        this.emitFlames(foot, w.n, radius, time);
        this.flameEmitted = time;
      } else if (element === 3) {
        this.emitVoltArcs(w, radius, time);
      }
    }

    this.arcGeo.instanceCount = this.arcCount;
    this.arcMesh.visible = this.arcCount > 0;
    if (this.arcCount > 0) {
      this.arcStart.needsUpdate = this.arcEnd.needsUpdate = this.arcWidth.needsUpdate = true;
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.stampGeo.dispose();
    this.stampMat.dispose();
    this.bubbleGeo.dispose();
    this.bubbleMat.dispose();
    this.flameGeo.dispose();
    this.flameMat.dispose();
    this.arcGeo.dispose();
    this.arcMat.dispose();
  }
}

interface Drop {
  p: T.Vector3;
  v: T.Vector3;
  up: T.Vector3;
  r: number;
  age: number;
}
interface SwimBubble {
  p: T.Vector3;
  up: T.Vector3;
  r: number;
  speed: number;
  age: number;
  life: number;
}
interface SteamPuff {
  mesh: T.Sprite;
  up: T.Vector3;
  age: number;
}

/**
 * Spherical water interaction VFX:
 * - Drives spherical contact ripples on planetWater (entry splash, wading/swimming wake, idle breathing rings)
 * - Radial gravity-accurate splash crowns & refractive water droplets
 * - Underwater swim bubbles & Fire-in-water steam puffs
 */
export class PlanetWaterFX {
  private readonly group = new T.Group();
  private readonly drops: Drop[] = Array.from({ length: MAX_DROPS }, () => ({
    p: new V(),
    v: new V(),
    up: Y.clone(),
    r: 0,
    age: 0,
  }));
  private readonly spray: T.InstancedMesh;
  private readonly sprayMat: T.ShaderMaterial;
  private readonly crowns: { mesh: T.Mesh; age: number; power: number; seed: number }[] = [];
  private readonly swimBubbles: SwimBubble[] = Array.from({ length: MAX_SWIM_BUBBLES }, () => ({
    p: new V(),
    up: Y.clone(),
    r: 0,
    speed: 0.5,
    age: 0,
    life: 0,
  }));
  private readonly swimMesh: T.InstancedMesh;
  private readonly steam: SteamPuff[] = [];
  private readonly steamTex: T.CanvasTexture;
  private readonly pose = new T.Object3D();
  private readonly axis = new V();

  private dropCursor = 0;
  private swimCursor = 0;
  private touchingWater = false;
  private wasBelow=false;
  private lastContact=new V();
  private splashCooldown = 0;
  private wakeAccum = 0;
  private idleRipple = 0;
  private swimClock = 0;
  private steamClock = 0;
  wetCarryTimer = 0;

  constructor(
    scene: T.Scene,
    readonly g: PlanetSurface,
    readonly ripples: PlanetWaterRipples,
    readonly light: PlanetLightUniforms,
  ) {
    this.group.name = '星旅 · 球面水花与气泡';
    scene.add(this.group);

    this.sprayMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uSunDir: light.uSunDir,
        uSunColor: light.uSunColor,
        uDaylight: light.uDaylight,
      },
      vertexShader: `
        varying vec3 vN, vEye;
        void main() {
          mat4 m = modelMatrix * instanceMatrix;
          vec3 p = (m * vec4(position, 1.0)).xyz;
          vN = normalize(mat3(m) * normal);
          vEye = cameraPosition - p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        precision highp float;
        uniform vec3 uSunDir, uSunColor;
        uniform float uDaylight;
        varying vec3 vN, vEye;
        void main() {
          vec3 n = normalize(vN), v = normalize(vEye), l = normalize(uSunDir);
          float rim = pow(1.0 - max(0.0, dot(n, v)), 2.0);
          float shine = pow(max(dot(n, normalize(l + v)), 0.0), 48.0);
          vec3 tint = mix(vec3(0.14, 0.45, 0.52), vec3(0.76, 0.94, 1.0), rim);
          vec3 c = tint * (0.38 + 0.62 * uDaylight) + uSunColor * shine * uDaylight;
          gl_FragColor = vec4(c, 0.22 + 0.52 * rim + 0.34 * shine);
          #include <colorspace_fragment>
        }`,
    });
    this.spray = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), this.sprayMat, MAX_DROPS);
    this.spray.count = 0;
    this.spray.frustumCulled = false;
    this.spray.renderOrder = 5;
    this.spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.group.add(this.spray);

    for (let k = 0; k < 3; k++) {
      const coords = new Float32Array((CROWN_EDGES + 1) * 2 * 3);
      const idx: number[] = [];
      for (let i = 0; i < CROWN_EDGES; i++) {
        const j = i * 2;
        idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(coords, 3).setUsage(T.DynamicDrawUsage));
      geo.setIndex(idx);
      const mat = new T.MeshStandardMaterial({
        color: 0xc8f2ed,
        roughness: 0.16,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      });
      const mesh = new T.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      this.group.add(mesh);
      this.crowns.push({ mesh, age: 1, power: 0, seed: 0 });
    }

    this.swimMesh = new T.InstancedMesh(
      new T.SphereGeometry(1, 8, 6),
      new T.MeshBasicMaterial({ color: 0xd8f8ff, transparent: true, opacity: 0.52, depthWrite: false }),
      MAX_SWIM_BUBBLES,
    );
    this.swimMesh.count = 0;
    this.swimMesh.frustumCulled = false;
    this.swimMesh.renderOrder = 5;
    this.swimMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.group.add(this.swimMesh);

    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 28);
    grad.addColorStop(0, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.5, 'rgba(240,250,255,0.38)');
    grad.addColorStop(1, 'rgba(240,250,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    this.steamTex = new T.CanvasTexture(c);
    for (let i = 0; i < MAX_STEAM; i++) {
      const sp = new T.Sprite(
        new T.SpriteMaterial({ map: this.steamTex, color: 0xf0faf8, transparent: true, opacity: 0, depthWrite: false }),
      );
      sp.visible = false;
      sp.renderOrder = 5;
      this.group.add(sp);
      this.steam.push({ mesh: sp, up: Y.clone(), age: 1 });
    }
  }

  private emitDroplet(dir: T.Vector3, power: number, angle: number) {
    const d = this.drops[this.dropCursor++ % MAX_DROPS];
    const q = align(dir);
    const footR = 0.2 + Math.random() * 0.14;
    const radial = 0.55 + Math.random() * power * 0.92;
    const upSpeed = 1.2 + Math.random() * power * 1.85;
    const surface = this.g.point(dir, 0.04);
    const localOff = new V(Math.cos(angle) * footR, 0, Math.sin(angle) * footR).applyQuaternion(q);
    d.p.copy(surface).add(localOff);
    d.v.set(Math.cos(angle) * radial, upSpeed, Math.sin(angle) * radial).applyQuaternion(q);
    d.up.copy(dir).normalize();
    d.r = (0.013 + 0.022 * Math.random() ** 1.6) * (0.85 + 0.2 * power);
    d.age = 0;
  }

  splash(dir: T.Vector3, speed: number, time: number) {
    this.splashCooldown = 0.36;
    const power = clamp(speed * 0.26, 0.48, 2.2);
    const crown = this.crowns.reduce((a, b) => (a.age > b.age ? a : b));
    crown.age = 0;
    crown.power = power;
    crown.seed = Math.random() * 6.283;
    crown.mesh.position.copy(this.g.point(dir, 0.018));
    crown.mesh.quaternion.copy(align(dir));
    crown.mesh.visible = true;

    const count = Math.round(14 + power * 15);
    for (let i = 0; i < count; i++) this.emitDroplet(dir, power, ((i + Math.random()) * Math.PI * 2) / count);
    this.ripples.emit(dir, time, 0.44 + power * 0.18, 1.55);
  }

  update(dt: number, w: Walker, element: number, time: number, contact?: WaterContact) {
    const inWater = !!contact?.touching;
    const ring = this.ripples.uniforms.uContact.value;
    ring.w = 0;
    if (inWater || contact?.submerged) this.wetCarryTimer = 1.8;
    else this.wetCarryTimer = Math.max(0, this.wetCarryTimer - dt);
    this.splashCooldown = Math.max(0, this.splashCooldown - dt);
    if (contact?.touching) {
      const { center, rear, radius } = contact;
      ring.set(center.x, center.y, center.z, radius);
      if (!this.touchingWater && (!this.splashCooldown || this.wasBelow))
        this.splash(center, Math.max(1.2, Math.abs(w.vy) * 0.72 + w.speed * 0.5), time);
      const distance = this.touchingWater ? center.distanceTo(this.lastContact) * this.g.r : 0;
      this.lastContact.copy(center);
      const moving = distance > dt * 0.08 && distance < 2;
      if (moving) {
        this.wakeAccum += distance;
        const spacing = Math.max(0.16, radius * 0.86);
        if (this.wakeAccum >= spacing) {
          this.wakeAccum %= spacing;
          this.ripples.emit(rear, time, w.speed > 4.6 ? 0.23 : w.wet ? 0.17 : 0.12, 1.38, 0.055);
          if (w.speed > 4.6) this.emitDroplet(rear, 0.62, Math.random() * Math.PI * 2);
        }
      } else this.wakeAccum = 0;
      this.idleRipple = moving ? 0 : this.idleRipple + dt;
      if (this.idleRipple >= 1.15) {
        this.idleRipple = 0;
        this.ripples.emit(center, time, 0.14, 1.18, radius);
      }
    } else this.wakeAccum = this.idleRipple = 0;
    this.wasBelow = !!contact?.submerged;
    this.touchingWater = inWater;
    // Update splash droplets under real planet radial gravity
    const gravity = 13.5 * this.g.p.gravity;
    let activeDrops = 0;
    for (const d of this.drops) {
      if (d.r <= 0) continue;
      d.age += dt;
      d.p.addScaledVector(d.v, dt);
      d.v.addScaledVector(d.up, -gravity * dt);
      if (d.p.length() < this.g.r || d.age > 2.4) {
        d.r = 0;
        continue;
      }
      this.pose.position.copy(d.p);
      this.pose.quaternion.setFromUnitVectors(Y, this.axis.copy(d.v).normalize());
      this.pose.scale.set(d.r, d.r * (1.15 + 0.28 * d.v.length()), d.r);
      this.pose.updateMatrix();
      this.spray.setMatrixAt(activeDrops++, this.pose.matrix);
    }
    this.spray.count = activeDrops;
    this.spray.instanceMatrix.needsUpdate = activeDrops > 0;

    // Update splash crowns
    for (const c of this.crowns) {
      if (!c.mesh.visible) continue;
      c.age += dt;
      const phase = c.age / 0.42;
      if (phase >= 1) {
        c.mesh.visible = false;
        continue;
      }
      const pos = c.mesh.geometry.attributes.position as T.BufferAttribute;
      const h = Math.sin(Math.PI * phase) ** 0.72;
      for (let i = 0; i <= CROWN_EDGES; i++) {
        const a = (i / CROWN_EDGES) * Math.PI * 2;
        const crest = 0.58 + 0.24 * Math.sin(7 * a + c.seed) + 0.18 * Math.sin(13 * a - c.seed);
        const r = 0.24 + phase * (0.4 + 0.12 * c.power) + 0.035 * Math.sin(3 * a + c.seed);
        const rim = r + h * (0.06 + 0.048 * c.power);
        pos.setXYZ(i * 2, r * Math.cos(a), 0, r * Math.sin(a));
        pos.setXYZ(i * 2 + 1, rim * Math.cos(a), h * crest * (0.2 + 0.15 * c.power), rim * Math.sin(a));
      }
      pos.needsUpdate = true;
      c.mesh.geometry.computeVertexNormals();
      (c.mesh.material as T.MeshStandardMaterial).opacity = (1 - phase) * 0.44;
    }

    // Underwater swim bubbles
    this.swimClock -= dt;
    if (w.wet && w.alt < -0.16 && this.swimClock <= 0) {
      this.swimClock = w.speed > 0.5 ? 0.075 : 0.22;
      const b = this.swimBubbles[this.swimCursor++ % MAX_SWIM_BUBBLES];
      const q = align(w.n);
      const off = new V((Math.random() - 0.5) * 0.45, 0.08, (Math.random() - 0.5) * 0.45).applyQuaternion(q);
      b.p.copy(this.g.point(w.n, w.alt)).add(off);
      b.up.copy(w.n);
      b.r = 0.02 + Math.random() * 0.028;
      b.speed = 0.42 + Math.random() * 0.35;
      b.age = 0;
      b.life = 1.6 + Math.random() * 1.1;
    }
    let activeBubbles = 0;
    for (const b of this.swimBubbles) {
      if (b.life <= 0) continue;
      b.age += dt;
      b.p.addScaledVector(b.up, b.speed * dt);
      if (b.age >= b.life || b.p.length() >= this.g.r - 0.02) {
        b.life = 0;
        continue;
      }
      this.pose.position.copy(b.p);
      this.pose.quaternion.identity();
      this.pose.scale.setScalar(b.r * (0.65 + 0.55 * (b.age / b.life)));
      this.pose.updateMatrix();
      this.swimMesh.setMatrixAt(activeBubbles++, this.pose.matrix);
    }
    this.swimMesh.count = activeBubbles;
    this.swimMesh.instanceMatrix.needsUpdate = activeBubbles > 0;

    // Fire-in-water steam mist
    this.steamClock -= dt;
    if (inWater && element === 2 && this.steamClock <= 0) {
      this.steamClock = 0.14;
      const puff = this.steam.find((s) => !s.mesh.visible);
      if (puff) {
        const q = align(w.n);
        const off = new V((Math.random() - 0.5) * 0.4, 0.24, (Math.random() - 0.5) * 0.4).applyQuaternion(q);
        puff.mesh.position.copy(this.g.point(w.n, Math.max(w.alt, 0))).add(off);
        puff.up.copy(w.n);
        puff.age = 0;
        puff.mesh.visible = true;
      }
    }
    for (const puff of this.steam) {
      if (!puff.mesh.visible) continue;
      puff.age += dt;
      if (puff.age >= 1.15) {
        puff.mesh.visible = false;
        continue;
      }
      puff.mesh.position.addScaledVector(puff.up, dt * 0.52);
      puff.mesh.scale.setScalar(0.18 + puff.age * 0.44);
      (puff.mesh.material as T.SpriteMaterial).opacity = 0.24 * Math.sin(clamp(puff.age / 1.15) * Math.PI);
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.spray.geometry.dispose();
    this.sprayMat.dispose();
    for (const c of this.crowns) {
      c.mesh.geometry.dispose();
      (c.mesh.material as T.Material).dispose();
    }
    this.swimMesh.geometry.dispose();
    (this.swimMesh.material as T.Material).dispose();
    for (const s of this.steam) (s.mesh.material as T.Material).dispose();
    this.steamTex.dispose();
  }
}

/**
 * World-space directional shadow caster & element-tinted contact caustic shadow disc for the slime on a sphere.
 */
export class PlanetSlimeShadow {
  private readonly proxy: T.Mesh;
  private readonly disc: T.Mesh;
  private readonly discMat: T.ShaderMaterial;

  constructor(scene: T.Scene) {
    this.proxy = new T.Mesh(
      new T.SphereGeometry(1, 14, 10),
      new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    );
    this.proxy.name = '星旅 · 史莱姆投影代理';
    this.proxy.castShadow = true;
    this.proxy.receiveShadow = false;
    scene.add(this.proxy);

    this.discMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      uniforms: {
        uOpacity: { value: 0.44 },
        uTint: { value: new T.Color(0x22a88c) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        precision highp float;
        uniform float uOpacity;
        uniform vec3 uTint;
        varying vec2 vUv;
        void main() {
          float d = length(vUv * 2.0 - 1.0);
          float core = pow(max(0.0, 1.0 - d), 1.8) * uOpacity;
          float ring = smoothstep(0.46, 0.72, d) * (1.0 - smoothstep(0.72, 0.98, d)) * uOpacity * 0.65;
          vec3 col = mix(vec3(0.04, 0.11, 0.14), uTint, clamp(ring * 1.65, 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(core + ring * 0.5, 0.0, 0.62));
          #include <colorspace_fragment>
        }`,
    });
    const plane = new T.PlaneGeometry(1, 1);
    plane.rotateX(-Math.PI / 2);
    this.disc = new T.Mesh(plane, this.discMat);
    this.disc.name = '星旅 · 史莱姆接触影';
    this.disc.renderOrder = 3;
    scene.add(this.disc);
  }

  update(w: Walker, element: number, radii?: readonly [number, number, number], centerY = 0.24, visible = true) {
    this.proxy.visible = visible;
    const rx = radii ? clamp(radii[0], 0.22, 0.85) : 0.34 + 0.28 * w.spread;
    const ry = radii ? clamp(radii[1], 0.1, 0.6) : 0.24 * (1 - 0.55 * w.spread);
    const rz = radii ? clamp(radii[2], 0.22, 0.85) : 0.34 + 0.28 * w.spread;
    this.proxy.position.copy(w.ground.point(w.n, w.alt + centerY));
    this.proxy.quaternion.copy(w.q);
    this.proxy.scale.set(rx * 0.95, ry * 0.95, rz * 0.95);

    const floor = w.ground.floor(w.n);
    const inDeepWater = floor < -0.18 && w.alt < 0.05;
    this.disc.visible = visible && !inDeepWater;
    if (this.disc.visible) {
      const norm = sampleSurfaceNormal(w.ground, w.n);
      this.disc.position.copy(w.ground.point(w.n, floor + 0.017));
      this.disc.quaternion.copy(align(norm));
      const domeScale = 2.85 * Math.max(rx, rz);
      this.disc.scale.set(domeScale, 1, domeScale);
      const air = Math.max(0, w.alt - floor);
      this.discMat.uniforms.uOpacity.value = 0.46 * Math.max(0, 1 - air / 2.6);
      this.discMat.uniforms.uTint.value.set(element === 1 ? 0x22a88c : elements[element].color);
    }
  }

  dispose() {
    this.proxy.removeFromParent();
    this.proxy.geometry.dispose();
    (this.proxy.material as T.Material).dispose();
    this.disc.removeFromParent();
    this.disc.geometry.dispose();
    this.discMat.dispose();
  }
}

/** Unified bundle for all planet-surface slime environmental interactions. */
export class PlanetFX {
  readonly meadow: PlanetMeadowMotion;
  readonly ripples: PlanetWaterRipples;
  readonly trail: PlanetTrail;
  readonly water: PlanetWaterFX;
  readonly shadow: PlanetSlimeShadow;

  constructor(
    scene: T.Scene,
    g: PlanetSurface,
    light: PlanetLightUniforms,
    meadow = new PlanetMeadowMotion(),
    ripples = new PlanetWaterRipples(),
  ) {
    this.meadow = meadow;
    this.ripples = ripples;
    this.trail = new PlanetTrail(scene, g, light);
    this.water = new PlanetWaterFX(scene, g, this.ripples, light);
    this.shadow = new PlanetSlimeShadow(scene);
  }

  update(
    dt: number,
    w: Walker,
    element: number,
    time: number,
    radii?: readonly [number, number, number],
    centerY = 0.24,
    showShadow = true,
    contact?:WaterContact,
  ) {
    this.meadow.update(dt, w);
    this.water.update(dt, w, element, time,contact);
    this.trail.update(w, element, time, this.water.wetCarryTimer > 0);
    this.shadow.update(w, element, radii, centerY, showShadow);
  }

  dispose() {
    this.trail.dispose();
    this.water.dispose();
    this.shadow.dispose();
  }
}
