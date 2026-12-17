import {snowFinish} from '../../../world/snow/finish';
import * as T from 'three';
import type {Build} from './build';
import {assemble,readPack} from './exhibition';
import {relief} from './surfaces';
import {pools} from './sites';

const common=`
uniform sampler2D coastGrain;
uniform float coastDay,coastTime;
varying vec3 hotelPos;
varying float trade;
float joint(vec2 p,float w){
  vec2 f=abs(fract(p)-.5);
  vec2 d=max(fwidth(p),vec2(.0001));
  vec2 m=smoothstep(.5-w-d*.5,.5-w+d*.5,f)*min(vec2(1.),vec2(w*2.)/d);
  return max(m.x,m.y);
}
float bathEdge(vec2 p){
  float d=100.;
  ${pools.map(([x,z,w,h])=>`{vec2 e=abs(p-vec2(${x}.,${z}.))-vec2(${w/2}.,${h/2}.);d=min(d,max(e.x,e.y));}`).join('\n')}
  return d;
}
`;
const finish=`
  vec3 p=hotelPos;
  vec3 face=abs(normalize(cross(dFdx(p),dFdy(p))));
  vec2 uv=face.y>.68?p.xz:face.x>face.z?p.zy:p.xy;
  vec4 macro=texture2D(coastGrain,uv*.068);
  vec4 patina=texture2D(coastGrain,uv*.38+.034*macro.rg);
  float bump=.32*patina.a+.4*patina.g+.28*macro.r;
  float rough=.73,metal=.02,grain=macro.r-.5;
  float night=1.-smoothstep(.05,.68,coastDay);
  float lamp=0.;
  float id=floor(trade+.5);
  float ao=1.;
  float pool=100.;
  if(p.x<21.&&p.x> -61.&&p.z> -29.&&p.z<25.&&p.y<=4.11)pool=bathEdge(p.xz);
  if(id==16.){
    float h=p.y+.18*p.x+.23*p.z+grain*1.84+patina.g*.11;
    float line=fract(h*.82);
    float ledge=smoothstep(.74,.99,line);
    float cracks=smoothstep(.48,.89,patina.b);
    float fissure=smoothstep(.62,.94,texture2D(coastGrain,vec2((p.x+p.z)*.094,h*.043)+.054*macro.rg).b);
    cracks+=fissure;
    bump+=ledge*.21-cracks*.47;
    float wet=1.-smoothstep(.04,1.78,p.y+.32*grain);
    vec3 basalt=mix(vec3(.069,.068,.075),vec3(.34,.29,.244),macro.r*.74+patina.g*.31);
    float moss=smoothstep(.49,.73,macro.r+.12*patina.b+face.y*.13)*smoothstep(.54,2.,p.y);
    diffuseColor.rgb=mix(basalt,vec3(.091,.143,.046),moss*.84)*(.68+.46*patina.g+.14*fract(h)-.31*ledge-.31*cracks);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.23,.39,.47),wet);
    rough=.9-wet*.71;ao=.62+.38*smoothstep(.03,3.6,p.y);
  }else if(id==19.){
    float t=smoothstep(.44,2.35,p.y+grain*.86);
    vec3 sand=mix(vec3(.196,.157,.114),vec3(.59,.46,.26),smoothstep(-.09,.95,p.y));
    vec3 turf=mix(vec3(.032,.083,.041),vec3(.22,.286,.078),macro.r*.86+patina.g*.14);
    if(p.y>-.18)diffuseColor.rgb=mix(sand,turf,t)*(.63+.69*patina.g+.22*patina.a);
    ao*=.46+.54*smoothstep(.6,8.,length(max(abs(p.xz-vec2(62.,-8.))-vec2(27.,21.),vec2(0.))));
    if(pool<0.)id=17.;
  }else if(id==14.){
    vec2 roof=uv*vec2(2.37,3.8);roof.x+=mod(floor(roof.y),2.)*.5;
    float tile=joint(roof,.041);
    float scale=fract(roof.y);
    bump+=scale*.29-.53*tile;
    diffuseColor.rgb*=vec3(.93,.84,.82)*(.85+.38*grain+.26*scale-.43*tile+.11*patina.g);
    rough=.58+grain*.2;
  }else if(id==15.){
    float sun=mix(.38,1.,smoothstep(.32,.76,macro.r));
    diffuseColor.rgb=vec3(.057,.156,.213)*(.42+patina.r)*sun;
    rough=.16;metal=.46;
  }else if(id==13.){
    float siding=joint(vec2(uv.y*2.92,.38),.031);
    diffuseColor.rgb*=.88+.23*patina.g-.22*siding+.13*grain;
    bump-=.5*siding;
    ao*=.72+.28*smoothstep(.0,.74,abs(mod(p.y-10.4,5.33)-4.95));
  }else if(id==5.){
    vec2 plank=uv*vec2(.31,3.24);plank.x+=fract(sin(floor(plank.y)*31.17)*17.38);
    vec2 board=floor(plank);
    float edge=joint(plank,.014);
    float curl=sin(uv.y*61.+6.8*macro.r+patina.g*2.);
    float knots=texture2D(coastGrain,vec2(.13*uv.x,uv.y*1.43)+vec2(.0,grain*.29)).g;
    diffuseColor.rgb*=vec3(.91,.91,1.)*(.57+.49*knots+.066*curl+.33*texture2D(coastGrain,(board+.5)/256.).a-.48*edge);
    bump+=knots+.17*curl-.44*edge;rough=.69+.23*grain;
    if(pool<8.){
      float wet=1.-smoothstep(.2,2.47,pool+grain*2.71);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.64,.72),wet);
      rough-=wet*.39;
      ao*=.81+.19*step(.18,mod(p.x+60.,8.));
    }
  }else if(id==3.){
    vec2 st=uv*vec2(.76,1.43);st.x+=mod(floor(st.y),2.)*.5;
    float grout=joint(st,.016);
    diffuseColor.rgb*=(.86+.25*patina.g+.14*grain-.28*grout-.11*patina.b);
    bump-=grout*.48;
    if(p.y>10.36&&p.y<10.44&&face.y>.9&&abs(p.x-62.)<19.5&&p.z<3.5&&p.z> -17.5){
      vec2 k=abs(p.xz-vec2(62.,-6.));
      float border=min(6.-k.x,8.-k.y);
      if(abs(border)<.29)diffuseColor.rgb=abs(border)<.19?vec3(.043,.137,.136):vec3(.56,.31,.077);
      else if(border>.28)diffuseColor.rgb*=.75+.25*mod(floor(p.x)+floor(p.z),2.);
      rough=.31;
    }
  }else if(id==1.||id==2.){
    metal=id==2.?.63:.27;rough=.35+.32*grain;
    if(id==2.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.044,.125,.117),smoothstep(.67,.83,macro.r+patina.b*.11));
  }
  if(id==17.||pool<.044&&p.y<3.91){
    vec2 sampleUV=uv*5.5;
    float grout=joint(sampleUV,.056);
    float section=mod(floor(p.x*.045)+floor(p.z*.043)+5.,3.);
    vec3 glaz=mix(vec3(.021,.29,.315),vec3(.095,.228,.44),section*.36);
    if(abs(p.y-3.59)<.136)glaz=mix(vec3(.74,.68,.47),vec3(.024,.106,.196),mod(floor(uv.x*5.5),2.));
    diffuseColor.rgb=mix(glaz,vec3(.71,.8,.74),grout*.63)*(.69+patina.g*.53);
    float light=texture2D(coastGrain,uv*.17+coastTime*.015).b*texture2D(coastGrain,uv*.21-coastTime*.017).g;
    diffuseColor.rgb+=vec3(.27,.71,.81)*light;
    rough=.23;bump-=grout*.76;
  }
  if(pool<9.&&p.y<4.1){
    vec2 beam=abs(fract((p.xz+p.y*vec2(.56,.21))/vec2(8.,2.))-.5);
    ao*=.94-.23*smoothstep(.455,.493,max(beam.x,beam.y));
    lamp+=.31*exp(-abs(pool)*.52);
  }
  float pier=length(vec2(abs(p.x)-5.58,min(abs(p.z-70.),min(abs(p.z-85.),abs(p.z-104.)))));
  lamp+=.87*exp(-pier*pier*.079);
  if(p.x>29.){
    lamp+=.51*exp(-.063*pow(abs(abs(p.x-62.)-4.82),2.)-.068*pow(abs(mod(p.z-17.5,7.)-3.5),2.))*step(13.,p.z)*step(p.z,45.);
    float porch=exp(-.075*abs(p.z-5.))*smoothstep(3.,11.,p.y);
    lamp+=porch*(.081+.24*pow(.5+.5*cos((p.x-62.)*1.89),2.));
    lamp+=.31*exp(-.16*abs(p.y-8.))*exp(-.52*abs(p.z-13.));
    if(p.z<3.6&&p.z> -17.6&&abs(p.x-62.)<19.51&&p.y<27.55){
      ao*=.68;
      lamp+=.7*exp(-.014*dot(p.xz-vec2(62.,-6.),p.xz-vec2(62.,-6.)));
    }
  }
  diffuseColor.rgb*=ao;
`;
function coat(b:Build,mat:T.MeshStandardMaterial,map:T.Texture,kind:string){
  const packed=kind==='hotel',ground=kind==='ground',glazed=kind==='glass';
  const family=ground?'19.':kind==='stone'?'16.':kind==='stem'?'2.':kind==='block'?'0.':'1.';
  mat.customProgramCacheKey=()=> 'headland-'+kind;
  mat.onBeforeCompile=s=>{
    s.uniforms.coastGrain={value:map};s.uniforms.coastTime=b.ctx.U.uTime??{value:0};s.uniforms.coastDay=b.daylight;
    s.vertexShader='varying vec3 hotelPos;varying float trade;'+(packed?'attribute float family;':'')+'\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      hotelPos=${ground||kind==='craft'?'position':'(instanceMatrix*vec4(position,1.)).xyz'};
      trade=${packed?'family':family};
    `);
    s.fragmentShader=common+s.fragmentShader;
    if(glazed){
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 eye=normalize(vViewPosition);
          vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          float glint=pow(1.-abs(dot(normal,eye)),3.);
          float fogged=texture2D(coastGrain,hotelPos.xy*.13+hotelPos.z*.074).r;
          vec3 sky=mix(vec3(.051,.145,.192),vec3(.41,.66,.86),smoothstep(-.05,.74,ray.y));
          vec3 glow=vec3(.77,.44,.19)*(.075+.18*fogged)*exp(-.077*abs(hotelPos.y-14.));
          outgoingLight=mix(glow+sky*.091,sky*(.46+glint+.36*fogged),coastDay);
          diffuseColor.a=.16+.38*glint+.16*fogged;
          #include <opaque_fragment>
      `);return;
    }
    const classify=kind==='block'||kind==='craft'?`
      if(diffuseColor.r>diffuseColor.g*1.62)tradeKind=5.;
      else if(diffuseColor.r>.44)tradeKind=3.;else tradeKind=1.;
    `:'';
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat tradeKind=trade;'+classify+finish.replace('floor(trade+', 'floor(tradeKind+'))
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(rough,.09,.97);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
        normal=normalize(normal+.16*(dx*dFdx(bump)/max(.001,length(dx))+dy*dFdy(bump)/max(.001,length(dy))));
      `)
      .replace('#include <opaque_fragment>',`
        vec3 view=normalize(vViewPosition);
        float rim=pow(1.-abs(dot(normal,view)),3.);
        vec3 goldLight=vec3(1.,.53,.185);
        if(id==14.)outgoingLight*=mix(vec3(1.),vec3(.16,.23,.42),night);
        if(id==13.||id==3.)outgoingLight*=1.-night*.49;
        outgoingLight+=night*diffuseColor.rgb*(vec3(.042,.079,.146)+lamp*goldLight);
        if(id==15.){
          vec3 ray=inverseTransformDirection(reflect(-view,normal),viewMatrix);
          float lit=.07+.93*step(.31,texture2D(coastGrain,(floor(p.xz/3.)+floor(p.y/5.)+.5)/256.).a);
          outgoingLight+=night*goldLight*lit*(.58+.92*macro.r)+coastDay*(.21+rim)*vec3(.24,.42,.59)*smoothstep(-.38,.8,ray.y);
        }
        if(id==12.)outgoingLight=vec3(2.7,1.43,.54);
        #include <opaque_fragment>
      `);
  };
  if(packed||ground||glazed||kind==='roof')snowFinish(mat,glazed,'true',
    ground?'true':packed?'abs(hotelPos.y-10.4)<.06':'false');
}

export function waterfront(b:Build){
  const map=relief();
  b.cleanup.push(()=>map.dispose());
  return (mat:T.MeshStandardMaterial,kind:string)=>coat(b,mat,map,kind);
}

export function mountHeadland(b:Build){
  const ctrl=new AbortController();
  b.root.userData.headlandReady=false;
  b.cleanup.push(()=>ctrl.abort());
  readPack(ctrl.signal,'headland.bin.gz').catch(err=>{
    if(ctrl.signal.aborted)throw err;
    return readPack(ctrl.signal,'headland.bin.gz');
  }).then(data=>{
    if(ctrl.signal.aborted)return;
    const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true});
    b.finishSurface!(mat,'hotel');
    assemble(data,b,{enamel:mat,glass:mat});
  }).catch(e=>{if(!ctrl.signal.aborted)console.error(e);});
}
