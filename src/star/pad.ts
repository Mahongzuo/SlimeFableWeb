import * as T from 'three';
import type { Box, Vec } from '../slime/types';
import { output } from '../audio/mix';
import { group, ball, box, ring, mesh, model, glow } from './art';
import { ease, clamp, V } from './world';

export const arrival: Vec = [22, 0.21, -19.5];
export const padBoxes: Box[] = [
  { name: 'star-deck', min: [18, -0.18, -27], max: [26, 0.18, -19] },
  { name: 'star-ship', min: [20.7, 0.18, -24.3], max: [23.3, 5.1, -21.7] },
  { name: 'star-observatory', min: [25, -0.1, -28], max: [29, 4, -24] },
];

export interface RocketPlume {
  root: T.Group;
  update: (time: number, power: number) => void;
}

/**
 * Volumetric multi-layer rocket exhaust plume with pulsing Mach shock diamonds,
 * turbulent flame edges, white-hot inner plasma core, and flickering thruster light.
 */
export function createRocketPlume(layer = 1, withLight = true): RocketPlume {
  const root = new T.Group();
  root.name = 'RocketPlume';
  const uTime = { value: 0 };
  const uPower = { value: 0 };

  const makeJacket = (topR: number, botR: number, len: number, isCore: boolean) => {
    const geo = new T.CylinderGeometry(topR, botR, len, 28, 16, true);
    geo.translate(0, -len * 0.5, 0);
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: isCore ? T.AdditiveBlending : T.NormalBlending,
      side: T.DoubleSide,
      uniforms: {
        uTime,
        uPower,
        uCore: { value: isCore ? 1 : 0 },
      },
      vertexShader: `
        uniform float uTime, uPower, uCore;
        varying vec2 vUv;
        varying vec3 vNormalV, vViewDir;
        void main() {
          vUv = uv;
          float down = 1.0 - uv.y;
          vec3 p = position;
          // Turbulent acoustic flutter widens slightly & ripples down the exhaust stream
          float w1 = sin(down * 14.0 - uTime * 42.0 + position.x * 5.0);
          float w2 = cos(down * 23.0 - uTime * 58.0 + position.z * 6.0);
          float flare = 1.0 + down * (0.38 - 0.16 * uCore) + (w1 * 0.08 + w2 * 0.05) * down * (0.4 + 0.6 * uPower);
          p.xz *= flare;
          p.y *= 0.55 + 1.05 * uPower;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        precision highp float;
        uniform float uTime, uPower, uCore;
        varying vec2 vUv;
        varying vec3 vNormalV, vViewDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
        }
        void main() {
          float down = 1.0 - vUv.y; // 0 at nozzle throat, 1 at tail tip
          float flow = vnoise(vec2(vUv.x * 10.0, down * 7.5 - uTime * 11.5)) * 0.65
                     + vnoise(vec2(vUv.x * 20.0 + 3.1, down * 15.0 - uTime * 19.0)) * 0.35;
          float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
          float edge = pow(clamp(ndv, 0.0, 1.0), mix(0.85, 0.95, uCore));

          // Pulsing supersonic Mach shock diamonds along exhaust axis
          float mach = pow(0.5 + 0.5 * cos(down * 24.0 - uTime * 28.0), 4.0) * (1.0 - down * 0.65);

          // High-contrast rocket flame ramp (vivid amber-orange outer jacket -> white-hot cyan-gold plasma core)
          vec3 throatCol = mix(vec3(1.0, 0.72, 0.22), vec3(0.92, 0.98, 1.35), uCore);
          vec3 midCol = mix(vec3(1.0, 0.38, 0.06), vec3(1.45, 1.24, 0.72), uCore);
          vec3 tipCol = mix(vec3(0.82, 0.14, 0.03), vec3(1.2, 0.58, 0.14), uCore);
          vec3 col = mix(throatCol, midCol, smoothstep(0.05, 0.42, down));
          col = mix(col, tipCol, smoothstep(0.4, 0.92, down));
          col += vec3(1.05, 0.9, 0.55) * mach * (0.45 + 0.6 * uCore);

          float bodyFade = smoothstep(0.0, 0.06, down) * (1.0 - smoothstep(0.44 + flow * 0.28, 1.0, down));
          float alpha = bodyFade * edge * (0.68 + 0.32 * flow) * clamp(uPower * 1.35, 0.0, 1.0);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(uCore > 0.5 ? col * alpha : col, clamp(alpha * (uCore > 0.5 ? 1.0 : 0.92), 0.0, 1.0));
        }`,
    });
    const m = new T.Mesh(geo, mat);
    m.layers.set(layer);
    m.renderOrder = 6;
    m.castShadow = m.receiveShadow = false;
    return m;
  };

  const outer = makeJacket(0.52, 0.08, 3.6, false);
  const inner = makeJacket(0.3, 0.03, 2.15, true);
  // Bright throat glow disc tucked directly inside the nozzle bell
  const throat = new T.Mesh(
    new T.SphereGeometry(0.42, 16, 12),
    new T.MeshBasicMaterial({ color: 0xfff6cf, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }),
  );
  throat.scale.set(1, 0.6, 1);
  throat.layers.set(layer);
  throat.renderOrder = 6;

  root.add(outer, inner, throat);

  let light: T.PointLight | null = null;
  if (withLight) {
    light = new T.PointLight(0xff9c3b, 0, 26, 1.45);
    light.position.set(0, -0.7, 0);
    light.layers.set(layer);
    root.add(light);
  }

  return {
    root,
    update(time: number, power: number) {
      const p = clamp(power, 0, 1.4);
      root.visible = p > 0.01;
      if (!root.visible) {
        if (light) light.intensity = 0;
        return;
      }
      uTime.value = time;
      uPower.value = p;
      const flicker = 0.88 + 0.16 * Math.sin(time * 53) + 0.08 * Math.cos(time * 89);
      throat.scale.set(0.85 + 0.35 * p, 0.45 + 0.35 * p, 0.85 + 0.35 * p);
      (throat.material as T.MeshBasicMaterial).opacity = clamp(p * 0.95, 0, 1);
      if (light) light.intensity = 52 * p * flicker;
    },
  };
}

export class Pad {
  root: any;
  ship: any;
  plume?: RocketPlume;
  smoke: T.Group;
  trailSmoke: T.Group;
  sparks: T.Group;
  shockwave: T.Mesh;
  padLamps: T.Mesh[] = [];
  flag: any;
  lamps: any;
  ready: Promise<void>;
  error = false;
  constructor(scene: any) {
    const p = (this.root = group(scene));
    p.name = '摘星发射台';
    p.position.set(22, 0, -23);
    const stone = 0xe8cfa5,
      gold = 0xd49846,
      wood = 0x8e5737,
      teal = 0x228c88;
    box(p, stone, 0, -0.08, 0, 8, 0.52, 8);
    this.lamps = glow(0xffe585);
    for (const r of [1.94, 3.27, 3.45]) ring(p, gold, r, 0.194, 0.021);
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12,
        x = Math.sin(a),
        z = Math.cos(a);
      const lampMat = new T.MeshBasicMaterial({ color: 0xffe585 });
      const lamp = box(p, lampMat, x * 3.36, 0.211, z * 3.36, 0.12, 0.031, 0.11);
      this.padLamps.push(lamp);
      if (i % 6 === 3) {
        box(p, teal, x * 5, 0.92, z * 5, 0.105, 1.84, 0.105);
        ball(p, this.lamps, x * 5, 1.91, z * 5, 0.17);
      }
    }
    for (let j = 0; j < 6; j++) box(p, wood, 0, 0.15 - j * 0.029, 4.19 + j * 0.39, 2.2, 0.068, 0.38);
    const scope = group(p);
    scope.position.set(-3, 0.2, -2.8);
    for (let i = -1; i <= 1; i++)
      box(scope, wood, i * 0.27, 0.62, i === 0 ? 0.27 : 0, 0.07, 1.38, 0.07).rotation.z = i * 0.39;
    const tube = mesh(scope, new T.CylinderGeometry(0.19, 0.11, 1.46, 16), gold, 0, 1.47, 0);
    tube.rotation.z = -1;
    ball(scope, teal, 0.61, 1.86, 0, 0.15);
    box(p, wood, -3, 0.85, 2.5, 0.16, 1.35, 0.16);
    ball(p, teal, -3, 1.65, 2.5, 0.44);
    const orbit = ring(p, gold, 0.6, 1.65);
    orbit.position.set(-3, 1.65, 2.5);
    orbit.rotation.x = 0.58;

    // Clean twin-leg launchpad sign positioned well clear of the corner lamp post (3.53, 3.53)
    // Posts sit strictly BEHIND the teal board so zero wood clips through the sign face!
    const signX = 2.45;
    const signZ = 3.05;
    box(p, wood, signX - 0.62, 0.78, signZ - 0.11, 0.11, 1.48, 0.1);
    box(p, wood, signX + 0.62, 0.78, signZ - 0.11, 0.11, 1.48, 0.1);
    box(p, teal, signX, 1.48, signZ, 1.78, 0.68, 0.1);
    box(p, gold, signX, 1.84, signZ, 1.84, 0.055, 0.12);
    box(p, gold, signX, 1.12, signZ, 1.84, 0.055, 0.12);
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 140;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#fff2bf';
    c.font = 'bold 49px Microsoft YaHei';
    c.textAlign = 'center';
    c.fillText('✦ 摘星发射台', 192, 90);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    mesh(p, new T.PlaneGeometry(1.69, 0.63), new T.MeshBasicMaterial({ map, transparent: true }), signX, 1.48, signZ + 0.062);

    box(p, gold, -3, 2.28, -3.76, 0.052, 4.3, 0.052);
    this.flag = group(p);
    this.flag.position.set(-3, 4, -3.76);
    box(this.flag, teal, 0.57, 0, 0, 1.14, 0.62, 0.032);
    ball(this.flag, gold, 0.54, 0, 0.023, 0.137, 0.137, 0.025);
    for (let i = 0; i < 5; i++) box(this.flag, gold, 0.14 + i * 0.14, -0.46, 0, 0.025, 0.21 + i * 0.026, 0.025);
    for (let i = 0; i < 52; i++) {
      const x = (i % 2 ? 1 : -1) * (4.1 + 0.65 * Math.sin(i * 3)),
        z = 3 + 1.4 * Math.cos(i * 4.1);
      box(p, 0x75a643, x, 0.18, z, 0.04, 0.39, 0.04);
      for (let j = 0; j < 5; j++)
        ball(p, 0xffdf60, x + 0.067 * Math.sin(j * 1.257), 0.42 + 0.067 * Math.cos(j * 1.257), z, 0.047);
    }

    // 1. Billowing multi-tinted pad ignition steam/smoke clouds (64 puffs)
    this.smoke = group(p);
    const puffGeo = new T.SphereGeometry(1, 12, 9);
    for (let i = 0; i < 64; i++) {
      const m = new T.Mesh(
        puffGeo,
        new T.MeshStandardMaterial({
          color: 0xfff6eb,
          emissive: 0xff9a3c,
          emissiveIntensity: 0.25,
          roughness: 0.96,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      m.castShadow = m.receiveShadow = false;
      m.renderOrder = 4;
      this.smoke.add(m);
    }
    this.smoke.visible = false;

    // 2. Continuous rising exhaust contrail clouds trailing behind the climbing rocket (28 puffs)
    this.trailSmoke = group(p);
    for (let i = 0; i < 28; i++) {
      const m = new T.Mesh(
        puffGeo,
        new T.MeshBasicMaterial({ color: 0xfff3de, transparent: true, opacity: 0, depthWrite: false }),
      );
      m.castShadow = m.receiveShadow = false;
      m.renderOrder = 4;
      this.trailSmoke.add(m);
    }
    this.trailSmoke.visible = false;

    // 3. Radial high-speed orange-gold ignition sparks blasting across the deck (72 sparks)
    this.sparks = group(p);
    const sparkGeo = new T.BoxGeometry(0.055, 0.055, 0.32);
    for (let i = 0; i < 72; i++) {
      const m = new T.Mesh(
        sparkGeo,
        new T.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xfff4b0 : i % 2 === 0 ? 0xffa634 : 0xff6b24,
          transparent: true,
          opacity: 0,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      m.castShadow = m.receiveShadow = false;
      m.renderOrder = 6;
      this.sparks.add(m);
    }
    this.sparks.visible = false;

    // 4. Expanding golden ignition shockwave ring sweeping the launchpad deck
    this.shockwave = new T.Mesh(
      new T.RingGeometry(0.76, 1.0, 48),
      new T.MeshBasicMaterial({
        color: 0xffe49e,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.shockwave.rotation.x = -Math.PI / 2;
    this.shockwave.position.y = 0.26;
    this.shockwave.renderOrder = 5;
    this.shockwave.visible = false;
    p.add(this.shockwave);

    this.ready = this.load().catch((e) => {
      this.error = true;
      console.error(e);
    });
    p.traverse((o) => o.layers.set(1));
  }
  async load() {
    const [ship, obs] = await Promise.all([model('starbud'), model('observatory')]);
    this.ship = ship;
    this.root.add(ship, obs);
    obs.position.set(5, -0.03, -3);
    this.plume = createRocketPlume(1, true);
    this.plume.root.position.set(0, 0.42, 0);
    ship.add(this.plume.root);
    this.root.traverse((o) => o.layers.set(1));
    this.reset();
  }
  passenger(on: boolean) {
    this.ship?.traverse((o) => {
      if (o.name.startsWith('Passenger')) o.visible = on;
    });
  }
  reset() {
    if (!this.ship) return;
    this.ship.position.set(0, 0.19, 0);
    this.ship.rotation.set(0, 0, 0);
    this.plume?.update(0, 0);
    this.smoke.visible = this.trailSmoke.visible = this.sparks.visible = this.shockwave.visible = false;
    this.padLamps.forEach((m) => (m.material as T.MeshBasicMaterial).color.setHex(0xffe585));
    this.passenger(false);
  }
  launch(t: number, camera: any) {
    // Realistic rocket acceleration curve: boarding (0..1.35), main ignition hold-down (1.35..2.3),
    // heavy dramatic liftoff & accelerating ascent (2.3..7.55)
    const liftT = Math.max(0, t - 2.15);
    const h = 1.45 * liftT ** 2 + 2.35 * Math.max(0, t - 3.85) ** 3;
    this.passenger(true);
    const board = ease(t / 1.3);
    this.ship.traverse((o) => {
      if (!o.name.startsWith('Passenger')) return;
      o.userData.seat ??= o.position.clone();
      o.position.copy(o.userData.seat);
      o.position.y += -2.66 * (1 - board) + 0.7 * Math.sin(board * Math.PI);
      o.position.z += 2.12 * (1 - board);
    });

    // Countdown sequential chase on pad ring lamps
    const activeLamp = Math.floor(t * 28) % this.padLamps.length;
    this.padLamps.forEach((m, i) => {
      const mat = m.material as T.MeshBasicMaterial;
      if (t > 1.25 && t < 3.6) {
        const hot = Math.abs(((i - activeLamp + 24) % 24) - 12) > 9;
        mat.color.setHex(hot ? 0xff7b28 : 0xfff2b0);
      } else {
        mat.color.setHex(0xffe585);
      }
    });

    // Engine hold-down vibration rumble right before & during initial liftoff
    const rumble = t > 1.25 && t < 3.4 ? Math.sin(ease((t - 1.25) / 0.5) * Math.PI * 0.5) * (1 - ease((t - 2.2) / 1.2)) : 0;
    const jx = rumble * 0.045 * Math.sin(t * 95);
    const jz = rumble * 0.045 * Math.cos(t * 113);
    this.ship.position.set(jx, 0.19 + h, jz);
    // Subtle gravity-turn pitch tilt as the rocket punches high into the sky
    this.ship.rotation.z = -0.14 * ease((t - 4.4) / 3.1);

    // Volumetric Mach-diamond plasma plume
    const power = t < 1.25 ? 0 : ease((t - 1.25) / 0.65) * (1.0 + 0.35 * ease((t - 2.2) / 1.8));
    this.plume?.update(t, power);

    // Expanding deck ignition shockwave ring
    if (t > 1.45 && t < 3.1) {
      const sf = ease((t - 1.45) / 1.55);
      this.shockwave.visible = true;
      this.shockwave.scale.setScalar(1.2 + sf * 9.6);
      (this.shockwave.material as T.MeshBasicMaterial).opacity = 0.72 * (1 - sf) * (1 - sf);
    } else {
      this.shockwave.visible = false;
    }

    // 64 billowing multi-tinted launchpad steam & smoke clouds
    this.smoke.visible = t > 1.3 && t < 6.8;
    if (this.smoke.visible) {
      this.smoke.children.forEach((obj, i) => {
        const m = obj as T.Mesh;
        const mat = m.material as T.MeshStandardMaterial;
        const ringLayer = i % 3;
        const age = t - 1.32 - (i * 0.028) % 1.45;
        const life = 2.6 + ringLayer * 0.7;
        const f = clamp(age / life, 0, 1);
        if (age <= 0 || f >= 1) {
          m.visible = false;
          return;
        }
        m.visible = true;
        const a = i * 2.39996 + ringLayer * 0.5;
        const radial = (1.1 + 9.2 * Math.pow(f, 0.72)) * (0.82 + ringLayer * 0.18);
        const rise = 0.32 + Math.pow(f, 1.35) * (2.6 + ringLayer * 1.4) + 0.45 * Math.sin(a * 3 + f * 4);
        m.position.set(Math.sin(a) * radial, rise, Math.cos(a) * radial);
        const sc = (0.35 + f * (2.25 + ringLayer * 0.55)) * (0.8 + 0.35 * Math.sin(i * 1.7));
        m.scale.set(sc, sc * 0.82, sc);
        // Inner hot firelit underside fades to sunlit fluffy cream smoke outward
        const heat = Math.max(0, 1 - f * 2.1) * (1 - ease((t - 3.9) / 1.3));
        mat.emissive.setHex(heat > 0.35 ? 0xff7014 : 0xffaa44);
        mat.emissiveIntensity = 1.4 * heat;
        mat.opacity = 0.82 * Math.sin(clamp(f * 3.5, 0, 1) * Math.PI * 0.5) * (1 - f) * (1 - f * 0.35);
      });
    }

    // Continuous rising exhaust contrail puffs behind the ascending rocket
    this.trailSmoke.visible = t > 2.0 && t < 7.6;
    if (this.trailSmoke.visible) {
      this.trailSmoke.children.forEach((obj, i) => {
        const m = obj as T.Mesh;
        const mat = m.material as T.MeshBasicMaterial;
        const cyc = ((t - 2.0) * 1.65 + i / 28) % 1;
        const back = 1.6 + cyc * 14.5;
        const a = i * 2.399;
        const spread = 0.22 + cyc * 2.35;
        m.position.set(Math.sin(a) * spread, Math.max(0.4, h - back), Math.cos(a) * spread);
        const sc = 0.48 + cyc * 2.15;
        m.scale.setScalar(sc);
        mat.opacity = 0.52 * (1 - cyc) * (1 - cyc);
      });
    }

    // 72 high-velocity golden ignition sparks blasting outward & arcing upward
    this.sparks.visible = t > 1.35 && t < 5.6;
    if (this.sparks.visible) {
      this.sparks.children.forEach((obj, i) => {
        const m = obj as T.Mesh;
        const mat = m.material as T.MeshBasicMaterial;
        const age = (t - 1.35 + (i % 17) * 0.11) % 1.45;
        const f = clamp(age / 1.35, 0, 1);
        const fadeLaunch = 1 - ease((t - 3.6) / 1.8);
        const a = i * 2.39996;
        const speed = 5.5 + (i % 7) * 1.4;
        const dist = 0.8 + speed * f;
        const sy = 0.35 + (2.4 + (i % 5) * 0.9) * f - 2.2 * f * f;
        if (sy < 0.15 || fadeLaunch <= 0.01) {
          m.visible = false;
          return;
        }
        m.visible = true;
        m.position.set(Math.sin(a) * dist, sy, Math.cos(a) * dist);
        m.rotation.set(-0.35 + f * 0.7, a, 0);
        mat.opacity = (1 - f) * fadeLaunch;
      });
    }

    // Unobstructed low-angle cinematic tracking camera from the open front-left plaza (clear of bamboo grove)
    const k = ease((t - 2.0) / 5.2);
    const camShake = rumble * 0.14 + (t > 2.2 && t < 5.2 ? 0.06 * (1 - ease((t - 2.2) / 3.0)) : 0);
    const sx = camShake * Math.sin(t * 71);
    const sy = camShake * Math.cos(t * 83);
    camera.position.set(16.8 - 6.5 * k + sx, 2.3 + h * 0.94 + 13.5 * k + sy, -14.0 - 20.0 * k);
    camera.lookAt(new V(22, 2.5 + h * 1.02, -23));
    camera.updateMatrixWorld();
  }
}

export class Score {
  ctx = new AudioContext();
  engine = this.ctx.createGain();
  music = this.ctx.createGain();
  last = -1;
  constructor() {
    const c = this.ctx;
    this.engine.gain.value = this.music.gain.value = 0;
    this.engine.connect(output(c, 'effects'));
    this.music.connect(output(c, 'music'));
    const data = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const samples = data.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const noise = c.createBufferSource(),
      filter = c.createBiquadFilter();
    noise.buffer = data;
    noise.loop = true;
    filter.frequency.value = 550;
    noise.connect(filter).connect(this.engine);
    noise.start();
    const hum = c.createOscillator();
    hum.frequency.value = 55;
    hum.connect(this.engine);
    hum.start();
    void c.resume();
  }
  update(t: number, launch: boolean, paused: boolean) {
    const c = this.ctx,
      now = c.currentTime;
    this.engine.gain.setTargetAtTime(
      paused || !launch ? 0 : 0.18 * ease((t - 1.1) / 1.4) * (1 - ease((t - 6.8) / 2.6)),
      now,
      0.11,
    );
    this.music.gain.setTargetAtTime(paused || (launch && t < 7.6) ? 0 : 0.16, now, 0.45);
    const beat = Math.floor(t / 2.4);
    if (beat === this.last || (launch && t < 7)) return;
    this.last = beat;
    for (const f of [146.83, 220, [587, 494, 370, 440, 659, 494, 330, 440][beat % 8]]) {
      const o = c.createOscillator(),
        v = c.createGain();
      o.frequency.value = f;
      v.gain.value = 0;
      v.gain.linearRampToValueAtTime(f > 300 ? 0.21 : 0.1, now + 0.34);
      v.gain.exponentialRampToValueAtTime(0.001, now + 5);
      o.connect(v).connect(this.music);
      o.start();
      o.stop(now + 5);
    }
  }
  close() {
    void this.ctx.close();
  }
}
