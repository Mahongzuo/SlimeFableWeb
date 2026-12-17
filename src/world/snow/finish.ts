import {groundSnowGLSL} from './coverage';
import {surfaceClimate} from '../../home/climate-material';
const done=new WeakSet<object>();
// The streamed islands overwrite albedo, roughness and metalness at different
// shader chunks. Apply weather after those overrides, before lighting.
export function snowFinish(material:any,glass=false,receiver='true',ground='false'){
  if(done.has(material))return material;
  done.add(material);
  const compile=material.onBeforeCompile,cache=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cache+'-snow-v4-'+glass+receiver+'-'+ground;
  material.onBeforeCompile=function(shader:any,r:any){
    compile.call(this,shader,r);
    shader.uniforms.isleMantle=surfaceClimate.snow;
    shader.fragmentShader=groundSnowGLSL+'uniform float isleMantle;\n'+shader.fragmentShader.replace('#include <lights_physical_fragment>',`
      vec3 frostPoint=cameraPosition-(vViewPosition*mat3(viewMatrix));
      vec3 frostFace=cross(dFdx(frostPoint),dFdy(frostPoint));
      bool snowGround=(${ground});
      float frostUp=frostFace.y/max(1e-9,length(frostFace));
      float dusting=(${receiver})?(snowGround?smoothstep(.13,.74,frostUp):smoothstep(.26,.95,frostUp)):0.;
      vec2 wing=abs(frostPoint.xz-vec2(846.,-328.));
      vec2 bath=frostPoint.xz-vec2(-710.,950.);
      if(wing.x<98. && frostPoint.z< -328. && frostPoint.z> -392. && frostPoint.y<12. &&
        (wing.x<16.||wing.y>3.&&wing.y<43.))dusting=0.;
      if(bath.x> -60.&&bath.x<20.&&bath.y> -28.&&bath.y<24.&&frostPoint.y<10.)dusting=0.;
      if(abs(bath.x-62.)<20.&&bath.y> -19.&&bath.y<4.&&frostPoint.y<24.)dusting=0.;
      // Match the local powder on walkable surfaces. Glass, roofs and
      // decorative finishes retain their lighter accumulation curve.
      if(snowGround){
        dusting*=groundSnow(frostPoint.xz,isleMantle)*smoothstep(-.368,-.138,frostPoint.y);
        normal=normalize(mix(normal,nonPerturbedNormal,dusting));
      }else{
        dusting*=isleMantle*smoothstep(-.37,-.07,frostPoint.y)*(.89+.055*sin(dot(frostPoint.xz,vec2(2.6,3.3))));
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,snowGround?powderColor:vec3(.76,.855,.965),dusting);
      roughnessFactor=mix(roughnessFactor,.87,dusting);
      metalnessFactor*=1.-dusting;
      #include <lights_physical_fragment>`);
    if(glass)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      diffuseColor.a=mix(diffuseColor.a,.91,dusting);
      #include <opaque_fragment>`);
  };
  return material;
}
