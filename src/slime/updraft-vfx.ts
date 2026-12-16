import {mobile} from '../game/mobile';
import {clamp, smooth, type Vec} from './types';

// All heights are relative to the feet, including in a planet's local gravity frame.
const WIND = /* glsl */ `
uniform float uTime;
uniform float uCanopy;
uniform float uFront;
uniform float uTail;
uniform float uAlpha;
uniform float uLaunch;
attribute vec4 aSeed;
varying vec2 vUv;
varying float vOpacity;
float envelope(float t) {
  return uAlpha * smoothstep(uTail - .26, uTail, t) * (1.0 - smoothstep(uFront - .28, uFront, t));
}
vec2 sway(float t) {
  return vec2(sin(t * 5.6 - uTime * 2.2), cos(t * 6.3 - uTime * 1.7)) * .042;
}
`;

const AIR_VERT = /* glsl */ `
${WIND}
varying float vPhase;
varying float vCurl;

// The short, broken curls spread apart at takeoff and fall away as the canopy fills.
vec3 path(float t) {
  float phase = aSeed.x;
  if (aSeed.w < 0.0) {
    float a = phase + t * 5.1 - uTime * 3.0;
    float r = aSeed.y * (.75 + .48 * uLaunch) * (1.0 - .18 * t);
    return vec3(cos(a) * r, aSeed.w - .58 * uLaunch + .16 * t, sin(a) * r);
  }

  // The outer wisps peel away from the slower, diffuse air in the middle.
  float sweep = 7.3 * t - 1.78 * uTime + phase;
  float angle = phase + t * aSeed.w - 1.38 * uTime + .105 * sin(sweep);
  float radius = aSeed.y * (.94 + .08 * cos(sweep) + .38 * smoothstep(.59, 1.0, t) * uCanopy);
  vec2 p = radius * vec2(cos(angle), sin(angle)) + sway(t);
  float bottom = mix(-.63, -1.39, uLaunch) + .09 * sin(phase + uTime * 1.6);
  float y = mix(bottom, .22 + .14 * cos(phase), t);
  return vec3(p.x, y, p.y);
}
void main() {
  vUv = uv;
  vPhase = aSeed.x;
  vCurl = step(aSeed.w, 0.0);
  float t = uv.x;
  vec3 p = path(t);
  vec3 eye = (modelViewMatrix * vec4(p, 1.0)).xyz;
  vec3 tangent = normalize(mat3(modelViewMatrix) * (path(t + .002) - p));
  vec2 dir = tangent.xy + tangent.z * eye.xy / max(.01, -eye.z);
  vec2 side = vec2(-dir.y, dir.x) / max(.12, length(dir));
  float taper = max(0.0, sin(t * 3.141593));
  float wave = .86 + .14 * sin(10.0 * t - 4.1 * uTime + vPhase);
  float width = aSeed.z * (.16 + .84 * sqrt(taper)) * wave;
  eye.xy += side * (uv.y * 2.0 - 1.0) * width;
  float fade = smoothstep(.0, .34, t) * (1.0 - smoothstep(.64, 1.0, t));
  float gain = mix(envelope(t), uAlpha * (1.0 - smoothstep(.26, .94, uLaunch)), vCurl);
  vOpacity = fade * gain * smoothstep(.12, .56, length(dir));
  if (aSeed.w > 0.0 && aSeed.y < .15) vOpacity *= .43;
  gl_Position = projectionMatrix * vec4(eye, 1.0);
}
`;

const AIR_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vPhase;
varying float vCurl;
varying float vOpacity;
float plume(float x) {return exp(-x * x);}
void main() {
  float t = vUv.x;
  float wave = t * 8.3 - uTime * 4.7 + vPhase;
  float curl = sin(wave * .72);
  float v = vUv.y * 2.0 - 1.0 + .13 * curl;
  float pulse = .5 + .5 * cos(wave);
  // A soft veil with a shifting fold, broken along its length by passing eddies.
  float mist = plume(v * 1.92);
  float fold = plume((v + .19 * sin(wave * .51)) * 4.5);
  float crest = plume((v - .31 + .21 * cos(wave * .64)) * 9.0);
  float wisp = plume((v + .53 + .14 * curl) * 13.0);
  float loft = .54 + .46 * pulse;
  float density = mist * (.15 + .07 * curl) + fold * .22 * loft
                + crest * .30 * pulse + wisp * .16 * (1.0 - pulse);
  float light = clamp(fold * .39 + crest * .73 + wisp * .49 + .16 * pulse, 0.0, 1.0);
  vec3 color = mix(vec3(.14, .26, .33), vec3(.74, .91, .98), light);
  float alpha = density * vOpacity * (.81 + vCurl * .09);
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

const SEED_VERT = /* glsl */ `
${WIND}
varying float vKind;
varying float vTurn;
void main() {
  vUv = uv;
  vKind = aSeed.w;
  float life = fract(aSeed.x + uTime * aSeed.y);
  float drift = aSeed.z + life * 2.4 + .32 * sin(5.0 * life + aSeed.z);
  float large = step(.5, vKind);
  float r = mix(.19, .53, large) + .11 * sin(aSeed.z * 7.0) + life * life * .20;
  vec2 orbit = vec2(cos(drift), sin(drift));
  vec2 p = sway(life) + orbit * r;
  float y = mix(mix(-.57, -1.39, uLaunch), .42 + .25 * large, life);
  vec4 eye = modelViewMatrix * vec4(p.x, y, p.y, 1.0);
  float flutter = sin(uTime * 3.4 + aSeed.z * 2.0);
  float angle = .55 * flutter + .52 * cos(drift) + (vKind == 1.0 ? aSeed.z + 2.2 * life : 0.0);
  vTurn = cos(4.3 * uTime + aSeed.z);
  float size = vKind == 2.0 ? .184 : (vKind == 1.0 ? .129 : .036);
  vec2 offset = position.xy * size * (.94 + .19 * sin(aSeed.z * 3.0));
  if (vKind == 1.0) offset.x *= .46 + .54 * abs(vTurn);
  eye.xy += mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * offset;
  float fade = smoothstep(.0, .17, life) * (1.0 - smoothstep(.73, 1.0, life));
  vOpacity = envelope(life) * fade * mix(.63 + .35 * flutter, 1.0, large);
  gl_Position = projectionMatrix * eye;
}
`;

const SEED_FRAG = /* glsl */ `
varying vec2 vUv;
varying float vOpacity;
varying float vKind;
varying float vTurn;
float line(float d, float width) {
  float aa = max(.008, fwidth(d) * .56);
  return 1.0 - smoothstep(width - aa, width + aa, abs(d));
}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  vec3 color = vec3(.88, .99, 1.0);
  float mask;
  if (vKind > .5 && vKind < 1.5) {
    // A curled leaf, with a midrib that rolls from shade to light.
    float h = clamp((p.y + .68) / 1.57, 0.0, 1.0);
    float x = p.x - .33 * h * h + .13 * sin(h * 4.0);
    float halfWidth = .43 * sin(h * 3.141593) * (1.22 - .48 * h);
    mask = line(x, halfWidth) * step(-.68, p.y) * step(p.y, .89);
    mask = max(mask, line(p.x - .21 * (p.y + .68), .028) * step(-.94, p.y) * step(p.y, -.54));
    float side = smoothstep(-.06, .06, x) * vTurn;
    color = mix(vec3(.032, .08, .014), vec3(.29, .52, .095), .50 + .32 * side + .16 * p.y);
    color += vec3(.22, .21, .08) * line(x, .025);
  } else if (vKind > 1.5) {
    // Dandelion seed. Fine radiating hairs spring from the tip of a bowed stalk.
    vec2 q = p - vec2(.0, .11);
    float angle = atan(q.x, q.y);
    float r = length(q);
    float spread = 1.0 - smoothstep(1.20, 1.43, abs(angle));
    float edge = .70 + .055 * cos(15.0 * angle);
    float hairs = .5 + .5 * cos(19.0 * angle + 1.7 * r);
    float tuft = spread * (1.0 - smoothstep(edge - .18, edge, r)) * (.11 + .72 * hairs * hairs);
    float stalk = line(q.x + .25 * q.y * q.y, .022) * step(-.78, q.y) * step(q.y, .06);
    float seed = length((q + vec2(.16, .82)) * vec2(1.9, .85));
    mask = max(max(tuft, stalk), 1.0 - smoothstep(.065, .135, seed));
    color = mix(vec3(.39, .26, .13), vec3(.83, .84, .77), smoothstep(-.82, -.56, q.y));
  } else {
    p.x *= 1.42;
    mask = exp(-5.0 * dot(p,p));
  }
  float alpha = mask * vOpacity;
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

// One draw per family, no per-frame geometry uploads.
function strips(T: any, segments: number, seeds: number[][]) {
  const plane = new T.PlaneGeometry(1, 1, segments, 1);
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex(plane.index);
  geometry.setAttribute('position', plane.attributes.position);
  geometry.setAttribute('uv', plane.attributes.uv);
  geometry.setAttribute('aSeed', new T.InstancedBufferAttribute(new Float32Array(seeds.flat()), 4));
  geometry.instanceCount = seeds.length;
  return geometry;
}

export class UpdraftVfx {
  readonly root: any;
  private readonly curls: any;
  private readonly reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly uniforms = {
    uTime: {value: 0}, uCanopy: {value: 0}, uAlpha: {value: 0},
    uFront: {value: 0}, uTail: {value: 0}, uLaunch: {value: 0},
  };
  private previous = 0;
  private age = 0;

  constructor(T: any, scene: any, layer = 1) {
    this.root = new T.Group();
    this.root.name = 'slime-updraft-vfx';
    this.root.visible = false;
    scene.add(this.root);
    const add = (geo: any, name: string, order: number, vertexShader = AIR_VERT, fragmentShader = AIR_FRAG) => {
      const mat = new T.ShaderMaterial({
        uniforms: this.uniforms, vertexShader, fragmentShader, side: T.DoubleSide, forceSinglePass: true,
        transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.NormalBlending,
      });
      const mesh = new T.Mesh(geo, mat);
      mesh.name = name;
      mesh.layers.set(layer);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.root.add(mesh);
      return mesh;
    };
    // Phase, radius, half width, then either launch height (negative) or angular sweep.
    this.curls = add(strips(T, 48, [
      [.3, .69, .098, -.53], [3.6, .62, .067, -.47], [1.7, .52, .077, -.32],
    ]), 'updraft-curls', 23);
    const air = [
      [.24, .222, .207, 6.48], [3.26, .227, .181, 6.12], [1.1, .085, .275, 3.65],
      [4.62, .309, .078, 5.14], [2.12, .306, .086, 5.65],
    ];
    add(strips(T, mobile ? 40 : 64, mobile || this.reducedMotion ? air.slice(0, 4) : air), 'updraft-air', 24);

    const count = this.reducedMotion ? 10 : mobile ? 15 : 23;
    const seeds = Array.from({length: count}, (_, i) => {
      const kind = i % 5 === 0 ? 1 : i % 7 === 1 ? 2 : 0;
      const speed = (kind ? .52 : .83) + .24 * ((i * .414214) % 1);
      return [((i + 1) * .618034) % 1, speed, i * 2.39996, kind];
    });
    add(strips(T, 1, seeds), 'updraft-seeds', 25, SEED_VERT, SEED_FRAG);
  }

  reset() {
    this.previous = 0;
    this.age = 0;
    this.uniforms.uFront.value = 0;
    this.uniforms.uTail.value = 0;
    this.root.visible = false;
  }

  update(dt: number, position: Vec, intensity: number, openAmount: number, _element: number, visible: boolean) {
    if (!visible || intensity <= .004) {
      this.reset();
      return;
    }
    this.root.visible = true;
    this.root.position.set(...position);
    const u = this.uniforms;
    const step = clamp(dt, 0, .05);
    this.age += step;
    u.uTime.value += step * (this.reducedMotion ? .38 : 1);
    u.uCanopy.value = smooth(openAmount);
    u.uLaunch.value = smooth(this.age / .72);
    this.curls.visible = u.uLaunch.value < .94;
    u.uFront.value = Math.min(1.28, u.uFront.value + step * 6.1);
    const fading = intensity < this.previous;
    u.uTail.value = fading ? (1 - intensity) * .94 : Math.max(0, u.uTail.value - step * 6);
    u.uAlpha.value = smooth(intensity);
    this.previous = intensity;
  }

  dispose() {
    this.root.removeFromParent();
    for (const child of this.root.children) {
      child.geometry.dispose();
      child.material.dispose();
    }
  }
}
