import * as T from 'three';
import { sourceMaterials } from '../home/islands/outer/source-materials';

// The same prefiltered noise channels and surface equations used by the outer cities.
// Load lazily on first compilation, never during the static survey or node tests.
let maps: { terrainNoise: { value: T.Texture }; terrainSlopes: { value: T.Texture } } | undefined;
function grains() {
  const load = (file: string) => {
    const tex = new T.TextureLoader().load(new URL('ocean/cangque/' + file, document.baseURI).href);
    tex.flipY = false;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    return { value: tex };
  };
  return (maps ??= { terrainNoise: load('terrain-noise.png'), terrainSlopes: load('terrain-slopes.png') });
}

// Share the director's dusk transition across every batch, including distant landmarks.
export const dusk = { value: 0 };
export const lanternGlass = 40,
  seaGlass = 41;
export const solids = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.73,
  fog: false,
  side: T.DoubleSide,
});
solids.customProgramCacheKey = () => 'postal-city-surface-1';
solids.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, grains(), { postDusk: dusk });
  const vary = 'varying vec4 vFinish; varying vec3 vTimber;\n';
  shader.vertexShader =
    vary +
    'attribute vec4 postFinish;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vFinish=postFinish; vTimber=position;',
    );
  shader.fragmentShader =
    vary +
    `
 uniform sampler2D terrainNoise,terrainSlopes;
 uniform float postDusk;
 #define FOUR_COURT
 #define SITE_ATLANTIS
 ` +
    sourceMaterials(0) +
    '\n' +
    shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <color_fragment>',
      `
 #include <color_fragment>
 float finishId=floor(vFinish.x+.5);
 vec3 baseTint=diffuseColor.rgb;
 vec3 relief=vec3(0.);
 float postRough=.72,postMetal=0.;
 vec2 uv=vFinish.yz;
 vec3 face=normalize(cross(dFdx(vTimber),dFdy(vTimber)));
 vec2 surf=abs(face.y)>.68?vTimber.xz:vec2(abs(face.x)>abs(face.z)?vTimber.z:vTimber.x,vTimber.y);
 vec4 patina=texture2D(terrainNoise,surf*.66);
 float worn=texture2D(terrainNoise,surf*3.7).a;
 if(finishId==19.||finishId==25.||finishId==18.){
   // Along the long axis of each board, also for rotating cabin frames.
   siteSurface(finishId,vTimber,vec3(uv,0.),face,vec4(0.),baseTint,diffuseColor.rgb,postRough,postMetal,relief);
   float joint=siteLine(siteJoint(vec2(uv.x,.17),.34),.009,fwidth(uv.x));
   diffuseColor.rgb=mix(diffuseColor.rgb,baseTint,.24)*(1.-.36*joint);
 }else if(finishId==5.){
   siteSurface(5.,vTimber,vTimber,face,vec4(0.),baseTint,diffuseColor.rgb,postRough,postMetal,relief);
   vec2 courses=surf/vec2(1.42,.61);
   courses.x+=.5*mod(floor(courses.y),2.);
   float joint=siteLine(siteJoint(courses,1.),.014,length(fwidth(surf)));
   diffuseColor.rgb=mix(diffuseColor.rgb,baseTint,.72)*(.84+.19*siteHash(floor(courses))+.14*patina.b)*(1.-.49*joint);
 }else if(finishId==3.){
   siteSurface(3.,vTimber,vTimber,face,vec4(0.),baseTint,diffuseColor.rgb,postRough,postMetal,relief);
   diffuseColor.rgb=mix(baseTint,vec3(.21,.28,.21),.31*smoothstep(.47,.86,patina.b))*(.75+.44*worn);
   postMetal=.61;postRough=.31+.22*patina.r;
 }else if(finishId==23.){
   vec2 tile=uv*vec2(3.1,2.9);
   float fade=1.-smoothstep(.25,.85,length(fwidth(tile)));
   float rib=cos(tile.x*6.283185)*fade;
   float lip=siteLine(abs(fract(tile.y)-.5),.05,fwidth(tile.y));
   diffuseColor.rgb*=.9+.17*rib+.18*patina.b-.31*lip;
   postRough=.44+.15*patina.r;
 }else if(finishId==31.){
   vec2 weave=uv*270.;
   diffuseColor.rgb*=.84+.23*patina.r+.08*worn+.04*(sin(weave.x)+sin(weave.y))*(1.-smoothstep(.6,3.,length(fwidth(weave))));
   postRough=.89;
 }else{
   diffuseColor.rgb*=.89+.15*patina.a+.075*worn;
   postRough=finishId==32.?.34:.67;
 }
 diffuseColor.rgb*=vFinish.w;
 `,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `
 #include <emissivemap_fragment>
 // Lit glass and a very low bounced component keep the silhouette legible.
 // No extra transparent shells or shadow-casting point lights.
 vec3 wash=vec3(.014,.021,.033)*(.54+.46*abs(face.y));
 if(finishId==3.) wash=vec3(.13,.075,.025);
 if(finishId==31.) wash=vec3(.091,.054,.026);
 if(finishId==32.) wash=vec3(.04,.22,.3);
 vec3 glow=diffuseColor.rgb*wash;
 if(finishId==${lanternGlass}.) glow=diffuseColor.rgb*vec3(2.9,1.59,.62)+vec3(.29,.079,.015);
 if(finishId==${seaGlass}.) glow=vec3(.09,.71,.93);
 totalEmissiveRadiance+=glow*smoothstep(.48,.92,postDusk);
 `,
    )
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=postRough;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=postMetal;')
    .replace(
      '#include <normal_fragment_maps>',
      `
 #include <normal_fragment_maps>
 normal=normalize(normal-.28*mat3(viewMatrix)*relief);
 `,
    );
};
