import { elements } from '../../slime/elements';
import type { SlimeCharacter } from '../../slime/character';

const CONTACT_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CONTACT_FRAG = `
precision highp float;
uniform float uOpacity;
uniform vec3 uTint;
uniform float uDaylight;
varying vec2 vUv;
void main() {
  float d = length(vUv * 2.0 - 1.0);
  if (d > 1.0) discard;
  float core = pow(max(0.0, 1.0 - d), 1.85) * uOpacity;
  float ring = smoothstep(0.46, 0.72, d) * (1.0 - smoothstep(0.72, 0.98, d)) * uOpacity * 0.62;
  vec3 tint = uTint * mix(0.28, 0.92, uDaylight);
  vec3 col = mix(vec3(0.018, 0.036, 0.048), tint, clamp(ring * 1.6, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(core + ring * 0.45, 0.0, 0.64));
}
`;

const SHADOW_DEPTH_VERT = `
attribute float cluster;
uniform vec3 uOffset;
uniform vec3 uBodyScale;
uniform vec3 uBodyShift;
void main() {
  vec3 p = position;
  if (cluster < 0.5) p = (p + uOffset) * uBodyScale + uBodyShift;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const SHADOW_DEPTH_FRAG = `
precision highp float;
void main() {
  gl_FragColor = vec4(1.0);
}
`;

export interface SlimeTransform {
  offset: readonly [number, number, number];
  scale: readonly [number, number, number];
  shift: readonly [number, number, number];
}

/**
 * Dual-layer slime shadow for cloud-disc volumes:
 * 1. Directional sun shadow caster registered into the upstream 4-cascade CSM system.
 * 2. Ground-hugging contact soft shadow + element caustic ring for body and up to 5 clones.
 */
export function installShadows(stage: any, s: SlimeCharacter, geo: any) {
  const { T, renderer, world, G } = stage;

  // Layer 1: Directional CSM shadow proxy mounted inside the active sector wedge group.
  const depthMat = new T.ShaderMaterial({
    vertexShader: SHADOW_DEPTH_VERT,
    fragmentShader: SHADOW_DEPTH_FRAG,
    side: T.DoubleSide,
    colorWrite: false,
    uniforms: {
      uOffset: { value: new T.Vector3() },
      uBodyScale: { value: new T.Vector3(1, 1, 1) },
      uBodyShift: { value: new T.Vector3() },
    },
  });
  const proxy = new T.Mesh(geo, depthMat);
  proxy.name = 'atlas-slime-shadow-proxy';
  proxy.frustumCulled = false;
  proxy.visible = false;
  proxy.layers.disable(0);
  world.shadows.register(proxy, depthMat, 0b0011);

  // Layer 2: Ground contact shadow discs + element caustic ring (body + 5 clones).
  const scene = new T.Scene();
  const planeGeo = new T.PlaneGeometry(1, 1);
  planeGeo.rotateX(-Math.PI / 2);
  const discs: any[] = [];
  for (let i = 0; i < 6; i++) {
    const mat = new T.ShaderMaterial({
      vertexShader: CONTACT_VERT,
      fragmentShader: CONTACT_FRAG,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uOpacity: { value: 0.44 },
        uTint: { value: new T.Color(0x22a88c) },
        uDaylight: { value: 1 },
      },
    });
    const mesh = new T.Mesh(planeGeo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    discs.push(mesh);
  }

  const up = new T.Vector3(0, 1, 0);
  const norm = new T.Vector3();
  const quat = new T.Quaternion();

  function sampleNormal(x: number, z: number, floor: number) {
    const e = 0.22;
    const xp = s.world.support(x + e, z, floor + 0.35, true);
    const xn = s.world.support(x - e, z, floor + 0.35, true);
    const zp = s.world.support(x, z + e, floor + 0.35, true);
    const zn = s.world.support(x, z - e, floor + 0.35, true);
    if (
      xp === null ||
      xn === null ||
      zp === null ||
      zn === null ||
      Math.abs(xp - xn) > 0.32 ||
      Math.abs(zp - zn) > 0.32
    ) {
      return norm.set(0, 1, 0);
    }
    return norm.set(xn - xp, 2 * e, zn - zp).normalize();
  }

  function syncCaster(transform: SlimeTransform) {
    const frame = s.renderer.frame;
    const count = s.renderer.mesh.geometry.drawRange.count;
    const show = !stage.spectate && !s.humanoid && !!frame && count > 0 && !!stage.sector;
    proxy.visible = show;
    if (!show) return;
    if (proxy.parent !== stage.sector) stage.sector.add(proxy);
    depthMat.uniforms.uOffset.value.set(transform.offset[0], transform.offset[1], transform.offset[2]);
    depthMat.uniforms.uBodyScale.value.set(transform.scale[0], transform.scale[1], transform.scale[2]);
    depthMat.uniforms.uBodyShift.value.set(transform.shift[0], transform.shift[1], transform.shift[2]);
    proxy.updateMatrixWorld(true);
  }

  function drawContact(cam: any, transform: SlimeTransform) {
    const frame = s.renderer.frame;
    if (stage.spectate || s.humanoid || !frame) return;
    const daylight = 1 - 0.82 * (G.uNight?.value ?? 0);
    const tintHex = s.element === 1 ? 0x22a88c : elements[s.element].color;
    let any = false;
    for (let i = 0; i < 6; i++) {
      const disc = discs[i];
      const c = frame.centers[i];
      const r = frame.radii[i];
      if (!c || !r) {
        disc.visible = false;
        continue;
      }
      const cx = c[0] + (i === 0 ? transform.offset[0] : 0);
      const cy = c[1] + (i === 0 ? transform.offset[1] : 0);
      const cz = c[2] + (i === 0 ? transform.offset[2] : 0);
      const solidFloor = s.world.support(cx, cz, cy + 0.16, true);
      const fluidLevel = s.world.fluid(cx, cz);
      const inOpenWater = fluidLevel !== null && (solidFloor === null || solidFloor < fluidLevel - 0.18);
      const floor = inOpenWater ? null : solidFloor;
      if (floor === null) {
        disc.visible = false;
        continue;
      }
      const air = Math.max(0, cy - floor);
      const opacity = 0.46 * Math.max(0, 1 - air / 2.3) * (i === 0 ? transform.scale[0] : 1);
      if (opacity <= 0.01) {
        disc.visible = false;
        continue;
      }
      const n = sampleNormal(cx, cz, floor);
      const lift = 0.014 + (1 - n.y) * 0.06;
      disc.position.set(cx, floor + lift, cz);
      quat.setFromUnitVectors(up, n);
      disc.quaternion.copy(quat);
      const domeScale = (i === 0 ? 1 + (frame.shapeBlend ?? 1) * 0.32 : 1) * (i === 0 ? transform.scale[0] : 1);
      disc.scale.set(r[0] * 2.9 * domeScale, 1, r[2] * 2.9 * domeScale);
      disc.material.uniforms.uOpacity.value = opacity;
      disc.material.uniforms.uTint.value.set(tintHex);
      disc.material.uniforms.uDaylight.value = daylight;
      disc.visible = true;
      any = true;
    }
    if (!any) return;
    const prevAuto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(scene, cam);
    renderer.autoClear = prevAuto;
  }

  return {
    syncCaster,
    drawContact,
    dispose() {
      const casters = world?.shadows?.casters;
      if (Array.isArray(casters)) {
        const idx = casters.indexOf(proxy);
        if (idx >= 0) casters.splice(idx, 1);
      }
      proxy.removeFromParent();
      depthMat.dispose();
      planeGeo.dispose();
      for (const disc of discs) {
        disc.removeFromParent();
        disc.material.dispose();
      }
      scene.clear();
    },
  };
}
