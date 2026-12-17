import {groundSnowGLSL} from '../world/snow/coverage';
import {SEA_LEVEL} from './layout';

// Shared uniforms keep streamed models, the build preview and native scenery in sync.
export const surfaceClimate = {season:{value:0}, snow:{value:0}, wet:{value:0}};
type Surface = 'terrain' | 'court' | 'flowers' | 'leaves' | 'structure' | 'model';
const patched = new WeakSet<object>();

export function climateMaterial(mat:any, surface:Surface) {
  if (patched.has(mat)) return mat;
  patched.add(mat);
  const meadow=surface==='terrain'||surface==='flowers';
  const ground=surface==='terrain'||surface==='court';
  const receives=ground||meadow||surface==='structure';
  const previous = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = function(shader:any, renderer:any) {
    previous.call(this,shader,renderer);
    shader.uniforms.seasonIndex=surfaceClimate.season;
    shader.uniforms.snowCover=surfaceClimate.snow;
    shader.uniforms.surfaceWet=surfaceClimate.wet;
    shader.vertexShader = 'varying vec3 climatePoint;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 climateLocal=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        climateLocal=instanceMatrix*climateLocal;
      #endif
      climatePoint=(modelMatrix*climateLocal).xyz;`);
    shader.fragmentShader = (ground?groundSnowGLSL:'')+'varying vec3 climatePoint; uniform float seasonIndex,snowCover,surfaceWet;\n' + shader.fragmentShader.replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      vec3 baseColor=diffuseColor.rgb;
      float green=smoothstep(.005,.09,baseColor.g-baseColor.b)*smoothstep(-.035,.055,baseColor.g-baseColor.r);
      float fleck=.5+.5*sin(dot(climatePoint.xz,vec2(.63,.47))+sin(climatePoint.z*1.4));
      float lum=dot(baseColor,vec3(.26,.59,.15));
      ${meadow||surface==='leaves'?`
      vec3 seasonal=baseColor*vec3(1.13,1.27,.91)+vec3(.022,.043,.009)*fleck;
      if(seasonIndex>.5)seasonal=baseColor*vec3(.63,.95,.78);
      if(seasonIndex>1.5){
        ${meadow?`
        // Keep meadow lawns fresh sunlit green-gold in autumn (avoid muddy olive-grey!)
        seasonal=mix(baseColor*vec3(1.04,1.18,.78),vec3(1.24,1.26,.54)*(lum+.08),fleck*.24);`:`
        float grove=.5+.5*sin(climatePoint.x*.14+climatePoint.z*.20);
        vec3 amber=mix(vec3(1.88,.48,.16),vec3(1.92,1.26,.22),fleck)*(lum+.085);
        seasonal=mix(baseColor*vec3(.92,1.24,.78),amber,smoothstep(.26,.72,grove));`}
      }
      if(seasonIndex>2.5)seasonal=mix(baseColor,vec3(lum)*vec3(.92,1.04,1.13),.70);
      diffuseColor.rgb=mix(baseColor,seasonal,green*${meadow?'.83':'1.'});`:''}
      vec3 face=cross(dFdx(climatePoint),dFdy(climatePoint));
      float upward=smoothstep(.13,.74,face.y/max(length(face),.000001));
      ${meadow?`
      if(seasonIndex<.5){
        vec2 meadowUV=climatePoint.xz*3.6;
        vec2 cell=floor(meadowUV);
        vec2 center=.23+.54*fract(sin(vec2(dot(cell,vec2(2.7,8.3)),dot(cell,vec2(4.9,3.2))))*2871.3);
        float petal=1.-smoothstep(.052,.14,length(fract(meadowUV)-center));
        float meadow=smoothstep(.70,.90,fleck)*upward*green;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.83,.61),petal*meadow*.68);
      }`:''}
      diffuseColor.rgb*=1.-surfaceWet*(.06+.15*upward);
      ${ground?`
      float mantle=groundSnow(climatePoint.xz,snowCover)*upward
                   *${surface==='court'?'.48':`smoothstep(.012,.23,climatePoint.y-(${SEA_LEVEL}))`};
      diffuseColor.rgb=mix(diffuseColor.rgb,powderColor,mantle);`:`
      float mantle=${receives?'snowCover*smoothstep(.30,.94,face.y/max(length(face),.000001))*clamp(.74+fleck*.26,0.,1.)':'0.'};
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.88,.93),mantle*.94);`}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor*(1.-surfaceWet*.52)+${receives?'snowCover*.14':'0.'},.14,1.);`);
  };
  mat.customProgramCacheKey=()=>key+'-home-climate-'+surface;
  mat.needsUpdate=true;
  return mat;
}
