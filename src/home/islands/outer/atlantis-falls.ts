import * as T from 'three';
import {islandShadowShader,type IslandShadows} from '../cangque/shadows';

// GLSL port of Atlantis fsCascade. The source mesh encodes sheet, foam and
// mist in a byte, followed by height remaining and drop from the lip.
export function atlantisFalls(U:any,noise:T.Texture,shadows:IslandShadows,origin:T.Vector3){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...shadows.uniforms,noiseMap:{value:noise},origin:{value:origin},
      clock:U.uTime,sunDir:U.uSunDir,sunColor:U.uSunColor,daylight:U.uDaylight,zenith:U.uSkyZenith,horizon:U.uSkyHorizon},
    vertexShader:`attribute vec4 sourceMat;
      varying vec3 local,world,face,params;
      void main(){
        mat4 placement=modelMatrix*instanceMatrix;
        local=position;world=(placement*vec4(position,1.)).xyz;
        face=mat3(placement)*normal;params=sourceMat.yzw;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`#include <packing>
      #define SITE_COMPACT_SHADOW
      ${islandShadowShader}
      uniform float clock,daylight;
      uniform vec3 origin,sunDir,sunColor,zenith,horizon;
      uniform sampler2D noiseMap;
      varying vec3 local,world,face,params;
      vec4 band(float arc,float turns,float v,float shift,float dx,float dy){
        return textureGrad(noiseMap,vec2(arc*round(turns)+shift,v),vec2(dx,0.),vec2(0.,dy));
      }
      float pulse(float r,float phase){
        float q=(r-22.-60.*phase)/14.;
        return exp(-q*q)*smoothstep(0.,.35,phase);
      }
      void main(){
        vec3 V=normalize(cameraPosition-world),N=normalize(face);
        if(dot(N,V)<0.)N=-N;
        float r=length(local.xz),arc=atan(local.z,local.x)/6.2831853,circ=6.2831853*round(r);
        float dx=length(dFdx(local)),dy=length(dFdy(local));
        float sh=cqShadowsReady>.5?cqFarShadow(world-origin,N):1.;
        float phase=mod(clock,12.),beat=exp(-pow(min(phase,12.-phase)/.7,2.)),slow=.5+.5*sin(clock*.897598);
        float live=.4+1.6*exp(-r/45.)+.35*slow+.8*beat;
        float pl=(pulse(r,phase)+.55*pulse(r,phase-.75))*exp(-r/420.)*mix(.89,.45,clamp(r/340.,0.,1.));
        vec3 froth=vec3(.5,.45,.8)*(zenith*.8+sunColor*daylight*(.02+.07*sh))
          +vec3(.42,.25,1.)*(.1+.1*live)*(1.+3.*pl);
        float kind=round(params.x*255.),alpha,t=clock,frothWeight=1.;
        vec3 col;
        if(kind==3.){
          float h=params.z*16.,left=params.y*16.,tau=sqrt(h+.06),gv=dy*.5/tau;
          vec4 a=band(arc,circ/3.3,tau*.21-t*.13,0.,dx/3.3,gv*.21);
          vec4 b=band(arc,circ/.8,tau*.5-t*.3,0.,dx/.8,gv*.5);
          float strand=band(arc,circ/1.7,tau*.035-t*.02,0.,dx/1.7,gv*.035).r;
          float f1=band(arc,circ/16.,tau*.07-t*.045,0.,dx/16.,gv*.07).b;
          float f2=band(arc,circ/9.5,tau*.12-t*.08,.3,dx/9.5,gv*.12).b;
          float grow=smoothstep(.15,3.5,h),rope=smoothstep(.42,.7,strand+(b.r-.5)*.35)*grow;
          float thin=(1.-smoothstep(.3,.55,strand+(a.r-.5)*.3))*grow;
          vec3 tangent=vec3(-N.z,0.,N.x);
          N=normalize(N+tangent/max(.001,length(tangent))*((a.r-.5)*.3+(b.a-.5)*(.12+.75*grow))+vec3(0.,(b.r-.5)*.25*grow,0.));
          float F=.03+.97*pow(1.-max(.001,dot(N,V)),5.);
          col=vec3(.011,.006,.12)*(.35+.65*sh)*(.75+.5*a.r)*(1.-.5*thin);
          float glow=(f1*.9+f2*.7)*live*(1.+4.*pl)*mix(.25,1.,smoothstep(.2,2.5,h))+pl*1.2;
          col+=mix(vec3(.5,.28,1.),vec3(1.,.4,.62),clamp(f2*1.4,0.,1.))*glow*.45*(.55+.7*rope);
          col+=vec3(.4,.25,1.)*rope*(.07+.16*b.r)*(.8+.5*slow);
          vec3 reflection=reflect(-V,N);
          col=col*(1.-F)+mix(horizon,zenith,clamp(reflection.y,0.,1.))*vec3(.2,.17,.5)*min(F,.55)*(1.-.6*rope);
          col+=sunColor*sh*daylight*.055*pow(max(0.,dot(reflection,sunDir)),mix(128.,32.,rope));
          float churn=1.-smoothstep(0.,max(.001,min(2.4,.28*(h+left))*(.55+.9*a.r)),left);
          frothWeight=clamp(churn*(.72+.2*rope+.28*b.a),0.,1.);
          col=mix(col,froth*(.7+.5*b.r),frothWeight);
          alpha=mix(.72,.999,smoothstep(0.,.12,h));
        }else if(kind==4.){
          float v=params.z,gr=dx/4.,d=(1.-v)*(1.-v);
          vec4 a=band(arc,circ/1.9,v*.7-t*.09,0.,dx/1.9,gr*.7),b=band(arc,circ/.6,v*2.2-t*.23,.3,dx/.6,gr*2.2);
          alpha=smoothstep(.66-.6*d,.8-.45*d,a.r*.65+b.a*.45+.12*sin(t*1.7+a.a*9.)*d)*(1.-smoothstep(.8,1.,v))*(.55+.45*params.y)*.9;
          col=froth*(.75+.5*b.r)*(.8+.3*d);
        }else{
          float v=params.z,a=band(arc,circ/6.,v*.5-t*.05,0.,dx/6.,dy*.12).r,b=band(arc,circ/2.3,v*1.1-t*.11,.4,dx/2.3,dy*.3).r;
          alpha=smoothstep(.2+.75*v,.7+.55*v,a*.75+b*.65+.1)*(1.-v*v)*smoothstep(.08,.5,abs(dot(N,V)))*(.3+.3*params.y);
          col=froth*(.8+.4*b);
        }
        // Calibrated against fsCascade under its original sun. The harbour
        // resolves HDR through a warmer film curve and its lit marble is much
        // brighter through thin alpha than the source's deferred backing.
        col*=mix(vec3(.20,.23,.27),vec3(.81,.63,.61),frothWeight);
        gl_FragColor=vec4(col,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
