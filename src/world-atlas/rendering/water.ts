import { diveBubbles } from './bubbles';
import * as Host from 'three';
import { SeaFX } from '../../home/sea-fx';
import { OCEAN_CAUSTICS_GLSL } from '../../home/render/ocean-light';
import { submergedLight } from '../../home/render/submersion';
import type { SlimeCharacter } from '../../slime/character';
import { drawBorrowed } from './borrowed';

function insert(source: string, marker: string, code: string) {
  if (!source.includes(marker)) throw Error('Atlas shader hook missing ' + marker);
  return source.replace(marker, () => code);
}

// Disturb the original surface normals and foam in place. No second water plane.
const rings = `
 if(uContactOn>0. && distance(vW, uContactCenter)<16.){
   for(int i=0;i<8;i++){
     vec4 hit=uContactWave[i];
     float age=uContactTime-hit.z;
     if(age<0. || age>2.4 || hit.w<=0.)continue;
     vec2 delta=vW.xz-hit.xy;
     float radius=length(delta), edge=radius-.18-age*1.42;
     float fade=hit.w*(1.-smoothstep(.05,2.4,age));
     float band=exp(-edge*edge*13.)*fade;
     g+=delta/max(radius,.01)*band*.56*sin(edge*17.);
     foam+=band*(.35+.36*cos(edge*17.))*smoothstep(.18,.75,nz2(vW.xz*5.+age*.3));
   }
 }
`;
const optics = `
uniform sampler2D atlasDepth;
uniform mat4 atlasInv, atlasWorld;
uniform float atlasWet, uSeaLevel, uDaylight;
uniform vec3 atlasSun;
${OCEAN_CAUSTICS_GLSL}
float coverage(vec2 uv){
 if(atlasWet<.5)return 0.;
 vec4 lens=atlasInv*vec4(uv*2.-1.,-1.,1.);
 float dy=(atlasWorld*vec4(lens.xyz/lens.w,1.)).y-uSeaLevel;
 float aa=max(.005,fwidth(dy));
 return 1.-smoothstep(-aa,aa,dy);
}
vec3 submerged(vec3 col,vec2 sampleUv,float uUnderwater){
 if(uUnderwater<=.001)return col;
 float depth=texture(atlasDepth,sampleUv).r;
 vec4 eye=atlasInv*vec4(sampleUv*2.-1.,depth*2.-1.,1.);
 vec3 worldPos=(atlasWorld*vec4(eye.xyz/eye.w,1.)).xyz;
 vec3 uCamPos=atlasWorld[3].xyz,sunDir=atlasSun,rd=normalize(worldPos-uCamPos);
 float dist=distance(worldPos,uCamPos),uCamDepth=max(0.,uSeaLevel-uCamPos.y);
 float uOvercast=0.,uUseShafts=1.,waterCoverage=0.;
 bool isSky=depth>=.999999;
 ${submergedLight()}
 return col;
}`;

export function waterEffects(stage: any, s: SlimeCharacter, ctx: any, cam: any) {
  const { T, pipeline, G } = stage,
    scene = new Host.Scene();
  const bubbles = diveBubbles(scene);
  const events = Array.from({ length: 8 }, () => new Host.Vector4(0, 0, -100, 0));
  const time = { value: 0 },
    day = { value: 1 },
    sun = new Host.DirectionalLight();
  sun.userData.offset = new Host.Vector3();
  scene.add(sun, new Host.HemisphereLight(0xe5ffff, 0x668899, 1.6));
  const fx = new SeaFX({
    scene,
    sun,
    mats: ctx.mats,
    U: { uTime: time, uSun: day },
    waterWaves: { events, cursor: 0 },
  });
  const waves = events.map(() => new T.Vector4());
  const contact = {
    uContactWave: { value: waves },
    uContactCenter: { value: new T.Vector3() },
    uContactTime: time,
    uContactOn: { value: 0 },
  };
  for (const m of stage.world.water.mats.values()) {
    Object.assign(m.uniforms, contact);
    m.fragmentShader =
      'uniform vec4 uContactWave[8];uniform vec3 uContactCenter;uniform float uContactTime,uContactOn;\n' +
      insert(m.fragmentShader, 'float flatten =', rings + '\n float flatten =');
    m.needsUpdate = true;
  }
  const caustics = new T.TextureLoader().load(new URL('ocean/caustics.png', document.baseURI).href);
  caustics.wrapS = caustics.wrapT = T.RepeatWrapping;
  const post = pipeline.composite.material;
  const u = {
    atlasDepth: { value: null },
    atlasInv: { value: cam.projectionMatrixInverse },
    atlasWorld: { value: cam.matrixWorld },
    atlasWet: { value: 0 },
    uSeaLevel: { value: 0 },
    uDaylight: day,
    atlasSun: { value: new T.Vector3() },
    tCaustics: { value: caustics },
  };
  Object.assign(post.uniforms, u);
  let fs = insert(
    post.fragmentShader,
    'void main(){\n  vec2 uv = vUv;',
    optics +
      `
 void main(){
 float wet=coverage(vUv);
 vec2 uv=clamp(vUv+wet*vec2(.0022*sin(vUv.y*22.+uTime*2.1),.0018*cos(vUv.x*18.-uTime*1.7)),0.,1.);`,
  );
  for (const uv of ['uv + off[i]*o', 'uv']) {
    const fetch = 'texture(tHdr, ' + uv + ').rgb';
    fs = insert(fs, fetch, 'submerged(' + fetch + ', ' + uv + ', wet)');
  }
  post.fragmentShader = fs;
  post.needsUpdate = true;
  const v = new T.Vector3();
  let last = 0;
  function reset() {
    fx.reset();
    bubbles.reset();
    for (const e of events) e.w = 0;
    last = 0;
  }
  return {
    reset,
    draw() {
      const group = stage.sector,
        dt = Math.min(0.05, Math.max(0, stage.clock - last));
      last = stage.clock;
      time.value = last;
      day.value = 1 - 0.84 * G.uNight.value;
      u.atlasSun.value.copy(G.uSunDir.value).applyQuaternion(group.quaternion.clone().invert());
      sun.position.copy(u.atlasSun.value);
      sun.userData.offset.copy(sun.position);
      const level = s.world.fluid(cam.position.x, cam.position.z);
      u.atlasDepth.value = pipeline.main.depthTexture;
      u.uSeaLevel.value = level ?? 0;
      u.atlasWet.value = level !== null && cam.position.y < level + cam.near * 2 ? 1 : 0;
      const [x, y, z] = s.position,
        h = s.world.fluid(x, z);
      const touching = h !== null && y < h + 0.06 && y > h - 0.72;
      fx.update(dt, {
        position: s.position,
        velocity: s.velocity,
        forward: s.forward,
        element: s.element,
        world: s.world,
        swimming: touching && s.swimming,
      });
      contact.uContactOn.value = 1;
      contact.uContactCenter.value
        .set(x, h ?? y, z)
        .applyQuaternion(group.quaternion)
        .add(group.position);
      events.forEach((e, i) => {
        v.set(e.x, 0, e.y).applyQuaternion(group.quaternion).add(group.position);
        waves[i].set(v.x, v.z, e.z, e.w);
      });
      bubbles.update(dt, s, pipeline.h);
      cam.layers.enable(1);
      drawBorrowed(stage, scene, cam);
      cam.layers.disable(1);
    },
    hide() {
      u.atlasWet.value = contact.uContactOn.value = 0;
    },
    dispose() {
      caustics.dispose();
      scene.traverse((o: any) => {
        o.geometry?.dispose();
        o.material?.dispose();
        o.dispose?.();
      });
      scene.clear();
    },
  };
}
