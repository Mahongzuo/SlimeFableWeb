import * as T from 'three';
import type { SlimeCharacter } from '../../slime/character';

// Keep bubbles in sector space after emission so they lag behind a moving diver.
export function diveBubbles(scene: T.Scene) {
  const count = 36,
    positions = new Float32Array(count * 3),
    life = new Float32Array(count);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3));
  geo.setAttribute('life', new T.BufferAttribute(life, 1));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { pixels: { value: 720 } },
    vertexShader: `
 attribute float life;uniform float pixels;varying float fade;
 void main(){
 vec4 eye=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*eye;
 fade=smoothstep(0.,.32,life)*(1.-smoothstep(.9,1.,life));
 gl_PointSize=clamp(pixels*projectionMatrix[1][1]*.018/max(.1,-eye.z),2.,24.);
 }`,
    fragmentShader: `
 varying float fade;
 void main(){
 vec2 uv=gl_PointCoord*2.-1.;float r=length(uv);
 if(r>1.||fade<.01)discard;
 float rim=smoothstep(.55,.88,r)*(1.-smoothstep(.88,1.,r));
 float shine=exp(-32.*dot(uv+vec2(.32,.4),uv+vec2(.32,.4)));
 gl_FragColor=vec4(.54+shine,.92+shine,1.,fade*(.045+.38*rim+.68*shine));
 }`,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);
  let cursor = 0,
    clock = 0;
  return {
    reset() {
      life.fill(0);
      points.visible = false;
      clock = 0;
    },
    update(dt: number, s: SlimeCharacter, height: number) {
      const [x, y, z] = s.position,
        h = s.world.fluid(x, z);
      mat.uniforms.pixels.value = height;
      if (h !== null && y < h - 0.55) {
        clock += dt * (3 + Math.min(12, Math.hypot(...s.velocity) * 3));
        if (clock >= 1) {
          clock -= 1;
          const i = cursor++ % count,
            angle = cursor * 2.4;
          positions.set([x + 0.23 * Math.cos(angle), y + 0.27, z + 0.23 * Math.sin(angle)], 3 * i);
          life[i] = 1;
        }
      } else clock = 0;
      let live = false;
      for (let i = 0; i < count; i++)
        if (life[i] > 0) {
          const j = i * 3,
            level = s.world.fluid(positions[j], positions[j + 2]);
          positions[j] += Math.sin(i + life[i] * 8) * dt * 0.095;
          positions[j + 1] += dt * (0.45 + 0.08 * (i % 5));
          life[i] = level === null || positions[j + 1] >= level ? 0 : Math.max(0, life[i] - dt * 0.59);
          live ||= life[i] > 0;
        }
      points.visible = live;
      if (live) geo.attributes.position.needsUpdate = geo.attributes.life.needsUpdate = true;
    },
  };
}
