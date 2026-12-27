import * as T from 'three';
import type {HomeRenderPipeline} from './render/pipeline';
import {bandUniforms,LAKE_BAND,WATER_COMMON_GLSL,WATER_LAYER} from './render/water-surface';
import {OCEAN_CAUSTICS_GLSL} from './render/ocean-light';
import {SEA_LEVEL} from './layout';

// The flume is suspended above the wheel. Use the island's opaque copy, but cap
// optical depth so distant scenery behind the falling sheet never reads as deep water.
export function millWater(pipeline?:HomeRenderPipeline){
  const phase={value:0},ice={value:0},flow={value:1};
  const mat=new T.ShaderMaterial({
    name:'MillWater',side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:true,
    uniforms:{...pipeline?.water,...bandUniforms(LAKE_BAND),millPhase:phase,millIce:ice,millFlow:flow,seaLevel:{value:SEA_LEVEL}},
    vertexShader:`
      attribute float impact;
      varying vec3 vStream,vWorld,vNormal;
      varying vec4 vClip;
      void main(){
        vStream=vec3(uv,impact);
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        vNormal=mat3(modelMatrix)*normal;
        vClip=projectionMatrix*viewMatrix*vec4(vWorld,1.);
        gl_Position=vClip;
      }`,
    fragmentShader:`
      ${WATER_COMMON_GLSL}
      ${OCEAN_CAUSTICS_GLSL}
      varying vec3 vStream,vWorld,vNormal;
      varying vec4 vClip;
      uniform float millPhase,millIce,millFlow,seaLevel;
      void main(){
        vec3 V=normalize(cameraPosition-vWorld);
        vec3 base=normalize(vNormal);
        float fall=1.-smoothstep(.55,.995,base.y);
        float edge=abs(2.*vStream.x-1.);
        float flow=smoothstep(.02,1.25,millFlow);
        float hit=smoothstep(.35,1.,vStream.z);
        vec2 p=vec2(vStream.x-.5,vStream.y);
        vec2 drift=vec2(0.,millPhase);
        vec3 froth=texture2D(tFoam,(p-drift)*vec2(.52,.21)).rgb;
        vec3 curls=texture2D(tFoam,(p-.66*drift)*vec2(.81,.36)+froth.g*.06).rgb;
        vec2 slope=wDetailSlope((p-.8*drift)*vec2(1.65,.94),vec2(0.),millPhase);
        slope*=vec2(.28,.23)+flow*(vec2(.19,.14)+hit*.23);
        slope.x+=(froth.g-.5)*(.05+.21*fall)*flow;
        if(uRain>.01 && millIce<.5){
          vec2 xz=vWorld.xz;
          float ring=rainRings(xz,uWaterTime);
          slope+=vec2(rainRings(xz+vec2(.045,0.),uWaterTime)-ring,
                      rainRings(xz+vec2(0.,.045),uWaterTime)-ring)*.55*uRain;
        }
        slope*=(1.-.86*millIce)/(1.+.034*length(cameraPosition-vWorld));
        vec3 ripple=vec3(-base.y*slope.y,base.x*slope.y,slope.x);
        vec3 N=normalize(base+ripple);
        if(!gl_FrontFacing)N=-N;

        vec2 uv=vClip.xy/vClip.w*.5+.5;
        float z=wLinearDepth(gl_FragCoord.z);
        float thick=clamp(wLinearDepth(texture2D(tOpaqueDepth,uv).r)-z,0.,1.2);
        vec2 offset=(mat3(viewMatrix)*ripple).xy*min(.043,.11*thick);
        vec2 refrUV=clamp(uv+offset,.002,.998);
        if(texture2D(tOpaqueDepth,refrUV).r<gl_FragCoord.z)refrUV=uv;
        vec3 bed=texture2D(tOpaqueColor,refrUV).rgb;
        if(thick<1.15 && millIce<.5 && uDaylight>.05){
          float bedZ=texture2D(tOpaqueDepth,refrUV).r;
          vec4 q=uInvProj*vec4(refrUV*2.-1.,bedZ*2.-1.,1.);
          vec3 receiver=cameraPosition+transpose(mat3(viewMatrix))*(q.xyz/q.w);
          float immersion=vWorld.y-receiver.y;
          vec3 focus=oceanCaustics(receiver,uSunDir,vWorld.y,millPhase,uDaylight,uStorm);
          bed=lightSeabed(bed,focus*.68,clamp(immersion,0.,.4),uSunDir.y);
        }
        float light=(.085+.915*uDaylight)*(1.-.38*uStorm);
        float depth=mix(.93,.38,edge*edge)+.21*(curls.g-.5);
        vec3 body=wBand(depth)*light*(.32+.29*max(uSunDir.y,0.));
        float path=min(thick,.62-.34*fall);
        vec3 trans=exp(-vec3(2.4,1.68,1.52)*path);
        vec3 col=mix(body,bed*vec3(.59,.84,.89),trans);

        vec3 R=reflect(-V,N);
        vec4 ssr=wTraceSSR((viewMatrix*vec4(vWorld,1.)).xyz,mat3(viewMatrix)*R,gl_FragCoord.xy);
        vec3 reflection=mix(wSky(R),ssr.rgb,ssr.a);
        float fresnel=pow(1.-clamp(dot(N,V),0.,1.),5.);
        col=mix(col,reflection,.075+.58*fresnel);
        col+=min(wSun(N,V,normalize(uSunDir),.095,.05),vec3(.64))*.38;

        // Air is entrained at paddle and step impacts. Keep the quiet reaches clear.
        float noise=.58*froth.r+.42*curls.r;
        float strands=texture2D(tFoam,(p-drift)*vec2(1.48,.095)+.055*curls.g).r;
        float foam=smoothstep(.46,.75,noise)*(.76*hit+.11*smoothstep(.64,1.,edge));
        foam+=.36*fall*smoothstep(.44,.79,strands);
        col=mix(col,vec3(.81,.91,.88)*light,flow*foam);
        vec3 frost=mix(vec3(.28,.51,.56),vec3(.78,.89,.92),noise);
        col=mix(col,frost*light,.82*millIce);
        float alpha=smoothstep(0.,.025,thick);
        // Feather the sheet at the paddle tips and where the last drop meets the surf.
        float sheet=smoothstep(6.6,6.7,vWorld.y)*(1.-smoothstep(7.44,7.58,vWorld.y));
        alpha*=1.-sheet*smoothstep(.72+.22*strands,1.,edge);
        alpha*=smoothstep(-.04,.23,vWorld.y-seaLevel+.37*(noise-.5));
        if(alpha<.01)discard;
        gl_FragColor=vec4(col,alpha);
      }`,
  });
  function bind(mesh:T.Mesh){
    mesh.layers.set(WATER_LAYER);
    mesh.renderOrder=-19;
    mesh.onBeforeRender=renderer=>pipeline?.captureOpaque(renderer);
  }
  return {mat,phase,ice,flow,bind};
}
