import * as T from 'three';
import type { PlanetSurface } from './world';
import type { PlanetPreset } from './catalog';

// Landmark bearing offset (radians), pitch and boom length, in the dock tangent frame.
const views: Record<string, [number, number, number]> = {
  sun: [-0.0825, 0.35, 10],
  daisy: [0.033, 0.34, 10],
  wheat: [0.0605, 0.33, 10],
  clover: [0.0165, 0.31, 10.5],
  honey: [0.066, 0.34, 10],
  jade: [0.0825, 0.36, 10],
  jiangnan: [0.1155, 0.38, 10],
  bamboo: [0.044, 0.35, 10],
  sakura: [-0.0605, 0.32, 10],
  ginkgo: [0.011, 0.32, 10],
  aegean: [0.0385, 0.32, 10],
  coral: [0.0055, 0.35, 10],
  nile: [0.011, 0.31, 10],
  travertine: [-0.0275, 0.39, 10],
  salt: [0.022, 0.34, 10],
  ice: [-0.0055, 0.29, 11],
  fjord: [0.011, 0.31, 11],
  shroom: [0.077, 0.33, 10],
  wisteria: [0.066, 0.33, 10],
  whale: [0.022, 0.19, 13],
  mercury: [0.011, 0.32, 10],
  venus: [0.022, 0.3, 10],
  mars: [0.0385, 0.31, 10],
  io: [0.033, 0.31, 10],
  jupiter: [0.022, 0.31, 10],
  saturn: [0.022, 0.24, 11],
  uranus: [0.044, 0.26, 11],
  neptune: [0.022, 0.19, 13],
  pluto: [0.033, 0.31, 10],
  dream: [0.033, 0.28, 10],
};
function arrivalView(id: string) {
  const [yaw, pitch, zoom] = views[id] ?? [0, 0.35, 10];
  return { yaw, pitch, zoom };
}

// Step off on the scenic side of the same pad, keeping boarding range and saved positions.
export function dockView(g: PlanetSurface) {
  const view = arrivalView(g.p.id);
  const mark = g.features.find((f) => f.kind === g.p.landmark) ?? g.features[1];
  const heading = Math.atan2(-mark.n.x, -mark.n.z);
  const yaw = heading + view.yaw;
  for (const delta of [0, 0.18, -0.18, 0.36, -0.36]) {
    const n = g.at(-4 * Math.sin(yaw + delta), -4 * Math.cos(yaw + delta));
    if (!g.blocked(n) && g.floor(n) > 1) return { ...view, yaw, n };
  }
  return { ...view, yaw, n: g.at(0, 4) };
}

// Clip the boom against nearby solid scenery, including newly built homes.
// Ignore transparent decorations, grass, the ship (which has its own cutaway) and distant batches.
const ray = new T.Raycaster();
export function clearBoom(
  eye: T.Vector3,
  target: T.Vector3,
  scenery: T.Object3D,
  settlement?: { site: { item?: unknown }; node: T.Object3D }[],
) {
  const length = eye.distanceTo(target);
  ray.ray.origin.copy(target);
  ray.ray.direction.subVectors(eye, target).normalize();
  ray.near = 0.48;
  ray.far = length + 0.32;
  const hits: T.Intersection[] = [];
  const check = (root: T.Object3D) => {
    if (root.position.distanceToSquared(target) > (length + 16) ** 2) return;
    root.updateWorldMatrix(true, true);
    root.traverseVisible((o) => {
      if (o instanceof T.Mesh && !(o instanceof T.InstancedMesh) && !(o.material as T.Material).transparent)
        o.raycast(ray, hits);
    });
  };
  for (const o of scenery.children) if (o.userData.solidView) check(o);
  if (settlement) for (const { site, node } of settlement) if (!site.item) check(node);
  let arm = length;
  for (const hit of hits) arm = Math.min(arm, Math.max(0.8, hit.distance - 0.32));
  if (arm < length) eye.copy(target).addScaledVector(ray.ray.direction, arm);
}

// One shared shader program for the whole chart. The codes select geological processes.
const surfaces = {
  meadow: 0,
  dunes: 1,
  frost: 2,
  salt: 3,
  basalt: 4,
  layered: 5,
  gas: 6,
  ice: 7,
  orchard: 8,
  chalk: 9,
  dust: 10,
};
const styles: Record<string, keyof typeof surfaces> = {
  sun: 'meadow',
  daisy: 'meadow',
  wheat: 'orchard',
  clover: 'meadow',
  honey: 'orchard',
  jade: 'meadow',
  jiangnan: 'meadow',
  bamboo: 'meadow',
  sakura: 'meadow',
  ginkgo: 'meadow',
  aegean: 'chalk',
  coral: 'meadow',
  nile: 'dunes',
  travertine: 'chalk',
  salt: 'salt',
  ice: 'frost',
  fjord: 'frost',
  shroom: 'meadow',
  wisteria: 'meadow',
  whale: 'meadow',
  mercury: 'dust',
  venus: 'layered',
  mars: 'layered',
  io: 'basalt',
  jupiter: 'gas',
  saturn: 'dunes',
  uranus: 'ice',
  neptune: 'layered',
  pluto: 'ice',
  dream: 'meadow',
};
export function soilUniforms(p: PlanetPreset) {
  const ring = p.rings;
  // RingGeometry is rotated onto XZ before the mount tilt is applied.
  const axis = new T.Vector3(0, 1, 0);
  if (ring) axis.applyEuler(new T.Euler(ring.tiltX, 0, ring.tiltZ, 'ZXY'));
  return {
    damp: { value: p.id === 'jade' || p.id === 'jiangnan' || p.id === 'bamboo' ? 1 : 0 },
    relief: { value: surfaces[styles[p.id]] ?? 0 },
    ringPlane: { value: axis },
    ringRange: { value: new T.Vector2(ring?.inner ?? 0, ring?.outer ?? 0) },
  };
}

export const soilFunctions = `
uniform int relief;
uniform float damp;
uniform vec3 ringPlane;
uniform vec2 ringRange;
float wash(vec2 p){
 vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(motifHash(i),motifHash(i+vec2(1,0)),f.x),
            mix(motifHash(i+vec2(0,1)),motifHash(i+1.),f.x),f.y);
}
// Difference between the two closest mineral nuclei. Filter the lines at orbit scale.
float fissure(vec2 uv){
 vec2 i=floor(uv),f=fract(uv);float a=9.,b=9.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
  vec2 k=vec2(x,y),d=k+.22+.56*vec2(motifHash(i+k),motifHash(i+k+8.))-f;
  float r=dot(d,d);b=min(b,max(a,r));a=min(a,r);
 }
 float w=length(fwidth(uv));
 return (1.-smoothstep(.012,.055+w,b-a))*(1.-smoothstep(.05,.35,w));
}
float brushWave(float x){return sin(x)*(1.-smoothstep(.4,3.,fwidth(x)));}
`;

export const paintSoil = `
vec3 pigment=diffuseColor.rgb;
float slope=1.-abs(dot(normalize(cross(dFdx(q),dFdy(q))),unitQ));
float grain=wash(sheet*1.83+pool*1.7);
float stone=smoothstep(.055,.36,slope);
pigment*=.72+.38*pool+.19*grain;
pigment=mix(pigment,uClay*(.58+.55*grain),stone*.55);
float heat=0.;
if(relief==1){
 float ripple=brushWave(sheet.x*10.+sin(sheet.y*1.9)+pool*9.);
 pigment*=.96+.11*ripple+.09*brushWave(sheet.x*1.8+sheet.y*.4+pool*5.);
}else if(relief==2){
 pigment=mix(pigment*vec3(.68,.80,1.),pigment*vec3(1.08,1.04,1.),smoothstep(.15,.74,pool));
 pigment=mix(pigment,vec3(.13,.17,.23),stone*.72);
}else if(relief==3||relief==4||relief==7){
 float scale=relief==3?.76:.42;
 vec2 warp=vec2(pool*.43+grain*.055);
 float edge=dot(weights,vec3(fissure(q.zy*scale+warp),fissure(q.xz*scale+warp),fissure(q.xy*scale+warp)));
 if(relief==4){
  float crust=smoothstep(.28,.64,pool*.8+grain*.2);
  pigment=mix(vec3(.045,.032,.046)*(.6+grain),pigment,crust);
  heat=edge*(1.-crust)*smoothstep(.15,.42,grain);
 }else if(relief==3){
  pigment=mix(pigment,vec3(1.,.90,.84),edge*.86);
 }else{
  pigment=mix(pigment,vec3(.09,.19,.33),edge*.63);
  pigment+=vec3(.10,.18,.21)*smoothstep(.6,.93,grain)*pool;
 }
}else if(relief==5||relief==9||relief==10){
 float layers=brushWave(h*13.+pool*4.+grain*.54+sheet.x*.5);
 pigment*=1.+layers*(relief==10?.055:.14);
 if(relief==9) pigment=mix(pigment,vec3(.94,.91,.78),.43*(1.-smoothstep(.0,.69,h)));
 if(relief==10) pigment*=.83+.38*wash(sheet*5.);
}else if(relief==6){
 // Storm centred on the visible hemisphere, smoothly advected into the latitude belts.
 vec2 d=(unitQ.xy-vec2(.29,.24))*vec2(3.,5.);
 float r=length(d), eddy=exp(-r*r*1.7)*smoothstep(.1,.6,unitQ.z);
 float phase=unitQ.y*49.+pool*2.+sin(unitQ.x*9.+starTime*.11)+eddy*10.;
 pigment*=.94+.19*sin(phase)+.08*sin(phase*2.7);
 vec3 storm=mix(vec3(.57,.104,.039),vec3(1.,.66,.31),.42+.32*sin(21.*r+pool*3.-starTime*.23));
 pigment=mix(pigment,storm,clamp(eddy*1.7,0.,1.));
}else if(relief==8){
 pigment*=.91+.12*brushWave(sheet.x*3.3+sheet.y*.55+pool*.9)*(1.-path);
}else{
 pigment=mix(pigment*vec3(.66,.83,.91),pigment*vec3(1.10,1.04,.90),smoothstep(.14,.8,pool));
}
if(damp>.5){
 float moss=smoothstep(.42,.68,pool*.65+grain*.35)*(1.-smoothstep(.25,1.65,h));
 pigment=mix(pigment,vec3(.085,.19,.075)*(.7+grain*.5),moss*.76);
 pigment*=mix(.74,1.,smoothstep(.06,.6,h));
}
if(ringRange.y>0.){
 float den=dot(ringPlane,uSunDir);
 float dist=-dot(ringPlane,unitQ)/(abs(den)<.001?.001:den);
 float rr=(length(unitQ+dist*uSunDir)-ringRange.x)/(ringRange.y-ringRange.x);
 float shade=step(0.,dist)*smoothstep(0.,.13,rr)*(1.-smoothstep(.87,1.,rr));
 pigment*=1.-shade*(.19+.06*cos(rr*23.));
}
diffuseColor.rgb=mix(diffuseColor.rgb,pigment,smoothstep(-.03,.20,h));
totalEmissiveRadiance+=heat*vec3(1.65,.23,.025)*(.94+.06*sin(starTime*1.6+q.x));
`;

// Keep existing maps, alpha tests, skinning and lighting. Local coordinates make the
// brush grain follow the building or stem as its tangent frame rotates around the planet.
export function finishSurface(mat: T.MeshStandardMaterial, kind: 'building' | 'bark' | 'bamboo' | 'cap' | 'crystal') {
  if (mat.userData.starFinish) return;
  mat.userData.starFinish = true;
  const name = mat.name.toLowerCase();
  const glass = /glass|window|pane|stained/.test(name) || mat.transparent;
  const metal = /brass|metal|bronze|gold|copper/.test(name) || mat.metalness > 0.36;
  if (glass || metal) {
    mat.roughness = glass ? 0.18 : 0.32;
    if (metal) mat.metalness = Math.max(0.46, mat.metalness);
    if (glass && !mat.transparent && mat.emissive.getHex() === 0) {
      mat.emissive.set(0xffb25f);
      mat.emissiveIntensity = 0.26;
    }
    return;
  }
  const prev = mat.onBeforeCompile,
    key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-brush-' + kind;
  const brush = {
    bark: `float a=atan(P.z,P.x);float streak=sin(15.*a+1.3*sin(6.*a+P.y*5.)+P.y*1.7);
    diffuseColor.rgb*=.86+.12*streak+.09*sin(31.*a+P.y*4.);`,
    bamboo: `float joint=fract((P.y+.5)*8.);
    diffuseColor.rgb*=mix(vec3(.65,.74,.69),vec3(1.05,1.14,.93),smoothstep(.01,.12,joint));
    diffuseColor.rgb+=vec3(.13,.15,.045)*(1.-smoothstep(.01,.046,abs(joint-.075)));`,
    cap: `float ribs=.5+.5*cos(36.*atan(P.z,P.x));
    float under=1.-smoothstep(-.05,.012,P.y);
    diffuseColor.rgb*=1.-under*(.24+.50*ribs);
    totalEmissiveRadiance+=under*vec3(.13,.38,.45)*ribs;`,
    crystal: `float face=pow(abs(sin(3.*atan(P.z,P.x))),4.);
    diffuseColor.rgb*=.6+.44*(P.y+.5)+.21*face;
    totalEmissiveRadiance*=.28+.65*smoothstep(-.48,.48,P.y);
    totalEmissiveRadiance+=vec3(.12,.16,.16)*face*smoothstep(-.1,.5,P.y);`,
    building: `vec3 paint=diffuseColor.rgb;
    float wood=smoothstep(.015,.12,paint.r-paint.b)*(1.-smoothstep(.32,.68,paint.g));
    float roof=smoothstep(.012,.10,paint.b-paint.r);
    vec2 uv=vec2(P.x+P.z*.79,P.y+P.z*.23);
    float fibre=uv.y*61.+2.*sin(uv.x*3.+uv.y*6.)+sin(uv.x*8.);
    float stria=sin(fibre)*(1.-smoothstep(.4,3.,fwidth(fibre)));
    float tile=uv.x*27.;
    float ridge=cos(tile)*(1.-smoothstep(.4,3.,fwidth(tile)));
    float patina=sin(uv.x*7.+sin(uv.y*5.))*sin(uv.y*9.+uv.x*2.);
    diffuseColor.rgb*=.97+.057*patina+wood*(.105*stria+.052*sin(fibre*.31))+roof*.12*ridge;
    diffuseColor.rgb*=mix(vec3(.78,.79,.83),vec3(1.),smoothstep(-.07,.38,P.y));`,
  }[kind];
  mat.onBeforeCompile = function (s, r) {
    prev.call(this, s, r);
    s.vertexShader =
      'varying vec3 vBrush;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrush=position;');
    s.fragmentShader =
      'varying vec3 vBrush;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n{vec3 P=vBrush;' + brush + '}\n',
      );
  };
}
