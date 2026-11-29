import {magicFieldShader,magicTexture} from './environment-surfaces';

/** Dye the existing lit surface using the same persistent ash and frost field as the meadow. */
export function scorchCropMaterial(material:any,ctx:object|undefined){
  if(!ctx || !material?.isMaterial || material.userData.cropScorch)return material;
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.userData.cropScorch=true;
  material.onBeforeCompile=function(shader:any,renderer:any){
    previous.call(this,shader,renderer);
    shader.uniforms.uWildMagic={value:magicTexture(ctx)};
    shader.vertexShader='varying vec2 vCropScorchXZ;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`#include <project_vertex>
      vec4 cropPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        cropPoint=instanceMatrix*cropPoint;
      #endif
      vCropScorchXZ=(modelMatrix*cropPoint).xz;`);
    shader.fragmentShader=magicFieldShader+'\nvarying vec2 vCropScorchXZ;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      vec4 soilState=magicField(vCropScorchXZ);
      float soot=smoothstep(.035,.57,soilState.r);
      float crack=fract(sin(dot(floor(vCropScorchXZ*27.),vec2(13.71,63.27)))*12753.42);
      vec3 carbon=vec3(.0032,.0029,.0026)*(.6+.7*crack)+min(outgoingLight,vec3(.55))*.016;
      outgoingLight=mix(outgoingLight,carbon,soot);
      vec3 rime=vec3(.35,.53,.62)+min(outgoingLight,vec3(.85))*.21;
      outgoingLight=mix(outgoingLight,rime,smoothstep(.06,.72,soilState.g)*.85);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>key+'-crop-ash-frost-v1';
  material.needsUpdate=true;
  return material;
}
