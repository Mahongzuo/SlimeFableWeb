import {snowFinish} from '../../../world/snow/finish';
import * as T from 'three';
import {crew} from './score';

// R: broad clouds, G: stone grain, B: marble filaments, A: hammer marks.
// Integer lattice periods make every mip tile across bay boundaries.
export function relief(){
  const size=256,pixels=new Uint8Array(size*size*4);
  let seed=1860;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const lattice=Float32Array.from({length:size*size},random);
  function octave(u:number,v:number,n:number){
    const x=Math.floor(u*n),y=Math.floor(v*n);
    const s=u*n-x,t=v*n-y;
    const f=s*s*(3-2*s),g=t*t*(3-2*t);
    const a=(i:number,j:number)=>lattice[(i&(n-1))+size*(j&(n-1))];
    return (1-g)*((1-f)*a(x,y)+f*a(x+1,y))+g*((1-f)*a(x,y+1)+f*a(x+1,y+1));
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size,k=4*(i+j*size);
    const a=.52*octave(u,v,4)+.28*octave(u,v,8)+.13*octave(u,v,16)+.07*octave(u,v,32);
    const b=.5*octave(u,v,32)+.28*octave(u,v,64)+.22*octave(u,v,128);
    const vein=Math.abs(octave(u+a*.24,v+b*.029,8)-.48);
    pixels[k]=255*a;pixels[k+1]=255*b;
    pixels[k+2]=255*Math.exp(-vein*32);pixels[k+3]=255*random();
  }
  const map=new T.DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;map.anisotropy=4;
  return map;
}
const common=`
uniform highp sampler3D palaceVolume;
uniform float overture;
uniform vec3 handLamp;
vec3 palaceProbe(vec3 p){
  vec3 encoded=texture(palaceVolume,(p+vec3(112.,4.,60.))/vec3(224.,48.,176.)).rgb;
  return encoded*encoded*4.;
}
uniform sampler2D patina,contactField,lampShadow;
uniform float clockTime,siteDay;
varying vec3 localSite;
varying float surfaceId;
float seam(vec2 p,float w){
  vec2 a=.5-abs(fract(p)-.5);
  vec2 aa=max(fwidth(p),vec2(.001));
  vec2 line=(1.-smoothstep(vec2(w)-aa*.48,vec2(w)+aa*.48,a))*min(vec2(1.),2.*w/aa);
  return max(line.x,line.y);
}
`;
const detail=`
  vec3 site=localSite;
  float id=floor(surfaceId+.5);
  vec3 face=abs(normalize(cross(dFdx(site),dFdy(site))));
  vec2 plane=face.y>.67?site.xz:(face.z>face.x?site.xy:site.zy);
  vec4 cloud=texture2D(patina,plane*.086);
  vec4 rock=texture2D(patina,plane*.47+cloud.rg*.015);
  float fine=texture2D(patina,plane*2.).a;
  float shade=.96+.19*(rock.g-.5)+.11*(fine-.5);
  float polished=0.,metal=0.;
  bool nave=abs(site.x)<16.&&site.z<=0.&&site.z>=-48.;
  bool interior=nave||(abs(site.x)<92.&&site.z< -4.&&site.z> -33.);
  float dim=interior?mix(.42,.95,smoothstep(7.4,27.,site.y)):1.;
  float contact=texture2D(contactField,(site.xz+vec2(110.,56.))/vec2(220.,128.)).r;
  float receiver=1.-smoothstep(.09,1.44,abs(site.y-(site.z<8.08?7.4:site.z<37.08?4.8:2.4)));
  if(id==11.)receiver=1.;
  if(face.y>.8&&(id==7.||id==3.)){
    vec2 q=site.xz-(site.z<0.?vec2(${crew[2][0]},${crew[2][2]}.):vec2(${crew[1][0]},${crew[1][2]}));
    shade*=1.-.76*exp(-dot(q,q)*6.);
  }
  if(id==7.||id==8.||id==11.||id==3.)shade*=mix(1.,max(.12,contact),receiver);
  if(interior){
    vec2 roof=site.xz+site.y*vec2(-.57,.24);
    float lattice=seam(roof*vec2(.38,.22),.028);
    float filtered=smoothstep(.23,.78,texture2D(patina,roof*.11).r);
    shade*=mix(.57,1.28,filtered)*(1.-.23*lattice);
    if(id==7.&&face.y>.7){
      float under=mix(smoothstep(6.8,10.,abs(site.x)),smoothstep(4.,8.,abs(site.z+21.)),nave?0.:1.);
      shade*=1.-.57*under;
      float inlay=abs(length(vec2(abs(site.x)-44.,site.z+21.))-5.74);
      if(inlay<.56)diffuseColor.rgb=inlay<.39?vec3(.073,.081,.057):vec3(.48,.28,.076);
    }
  }
  float heightNoise=rock.a*.17+rock.g*.48+cloud.r*.35;
  if(id==1.||id==2.||id==6.){
    metal=id==1.?.43:.76;
    polished=(id==1.?.51:.76)+.15*(rock.g-.5)+.12*(cloud.r-.5);
    shade*=.87+cloud.r*.28;
    if(id==2.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.036,.116,.092),.75*smoothstep(.67,.81,cloud.r+.14*rock.b));
  }else if(id==3.||id==7.||id==8.){
    vec2 tile=plane*(id==7.&&face.y>.7?.76:1.1);
    if(id!=7.||face.y<.7){tile.x*=.57;tile.x+=.5*mod(floor(tile.y),2.);}
    vec2 cell=floor(tile);
    float mortar=seam(tile,.009);
    float variation=texture2D(patina,(cell+.5)/256.).a;
    shade*=(.94+variation*.12-.33*mortar-.12*rock.b-.13*cloud.b);
    heightNoise-=.7*mortar;
    float waterEdge=min(abs(length(vec2(abs(site.x)-32.,site.z-26.6))-8.21),
        min(abs(length(vec2(abs(site.x)-62.,site.z-26.6))-5.01),abs(length(vec2(abs(site.x)-44.,site.z+21.))-5.01)));
    float wet=(1.-smoothstep(.0,1.32,waterEdge+.65*(cloud.g-.5)))*step(.6,face.y);
    polished+=wet*.51;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.63,.76,.83),wet);
    if(face.y>.85&&site.z>=8.&&abs(site.x)<7.5){
      // Marquetry on the walking surface, including the sloping stair flights.
      float d=abs(site.x);
      float curb=abs(d-4.84);
      vec2 pattern=vec2(d-4.84,mod(site.z+.4,.8)-.4);
      float diamond=abs(pattern.x)+abs(pattern.y);
      if(curb<.41){
        vec3 mosaic=diamond<.27?vec3(.073,.216,.186):vec3(.167,.277,.237);
        if(abs(diamond-.265)<.039||abs(curb-.353)<.036)mosaic=vec3(.72,.46,.18);
        diffuseColor.rgb=mix(diffuseColor.rgb,mosaic,.89);
      }
      if(abs(d-4.22)<.065||abs(d-5.47)<.06)diffuseColor.rgb*=vec3(.39,.51,.54);
      float wear=smoothstep(.43,.74,cloud.r)*smoothstep(.63,.84,rock.g);
      shade*=.92+.17*variation-.13*wear;
      polished+=.23-.17*wear;
    }
    if(face.y>.92&&site.z>18.&&site.z<36.&&abs(site.x)>7.5){
      float band=abs(site.z-26.6);
      if(abs(band-2.37)<.12||abs(band-2.72)<.04)diffuseColor.rgb=vec3(.064,.183,.16);
    }
    if(id==7.&&face.y>.7){
      polished+=.57-.26*mortar+.11*rock.a;
      float border=abs(abs(site.x)-3.35);
      if(nave){
        float line=1.-smoothstep(.35,.41,border);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.069,.097,.092),line);
        if(abs(border-.28)<.035||abs(border-.09)<.038)diffuseColor.rgb=vec3(.59,.38,.13);
        if(abs(site.x)<3.)shade*=.88+.12*mod(cell.x+cell.y,2.);
      }
      // Roof bars and gallery shade on polished stone, with real shadows above.
      vec2 projected=site.xz+vec2(site.z*.34,0.);
      float bars=seam(projected*vec2(.43,.26),.018);
      shade*=mix(.86,.52,smoothstep(5.,9.,abs(site.x))*(nave?1.:0.))*(1.-.19*bars);
      shade*=1.-.27*(1.-smoothstep(0.,1.32,abs(abs(site.x)-5.47)))*(nave?1.:0.);
    }
  }else if(id==5.){
    vec2 uv=plane*vec2(.42,2.2);
    float grain=texture2D(patina,uv+cloud.gb*.25).r;
    shade*=.76+grain*.45;polished=.46+.15*grain;
  }else if(id==9.){
    shade*=.52+.5*cloud.r+.18*rock.g;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.59,.83,.71),step(diffuseColor.r,diffuseColor.g));
  }else if(id==10.){
    vec2 drift=vec2(.071,.031)*clockTime;
    vec4 f=texture2D(patina,plane*.18+drift);
    vec4 g=texture2D(patina,plane*.34-drift.yx);
    heightNoise=f.r+g.r;shade*=.66+.76*f.g+.5*g.b;
    polished=.86;metal=.34;
  }else if(id==11.){
    // Cut paths into the grass in this material, without a second ground plane.
    float path=1.-smoothstep(1.5,1.75,abs(site.z-47.)+.44*(rock.r-.5));
    vec3 turf=mix(vec3(.042,.087,.029),vec3(.237,.257,.073),smoothstep(.14,.87,cloud.r*.77+rock.a*.23));
    turf*=.54+.76*rock.g+.23*fine;
    float lawn=smoothstep(.85,2.38,site.y+.7*(cloud.r-.5));
    vec3 sand=mix(vec3(.106,.116,.097),vec3(.54,.42,.23),smoothstep(.02,1.34,site.y));
    if(site.y>-.21)diffuseColor.rgb=sand*(.79+.41*rock.g);
    float moss=smoothstep(.45,.81,cloud.r+.18*rock.b);
    turf=mix(turf,vec3(.054,.157,.049),moss*.62);
    vec2 shrub=vec2(abs(site.x),site.z-59.);
    float rootDist=length(vec2(min(min(abs(shrub.x-15.),abs(shrub.x-31.)),min(abs(shrub.x-44.),abs(shrub.x-65.))),shrub.y));
    turf*=.49+.51*smoothstep(.2,5.2,rootDist);
    float scatter=step(.992,texture2D(patina,plane*.079).a)*step(.46,rock.g);
    turf=mix(turf,vec3(.87,.24,.32),scatter*(1.-smoothstep(3.,8.,rootDist)));
    float distanceToHedge=min(abs(site.z-41.),abs(site.z-53.));
    turf*=mix(.57,1.,smoothstep(.68,2.,distanceToHedge));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(turf,vec3(.4,.324,.225)*(.68+.6*rock.r),path),lawn);
    shade*=.81+.31*cloud.r;
  }
  if(id==5.){
    float pore=texture2D(patina,plane*vec2(1.3,7.)+cloud.rg*.14).r;
    shade*=.63+.41*pore;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.29,.54,.17))),.18);
  }
  diffuseColor.rgb*=shade*dim;
`;

export function palaceSurfaces(time:{value:number},day:{value:number},lantern:{value:T.Vector3}){
  const map=relief();
  const contact=new T.DataTexture(new Uint8Array([255]),1,1,T.RedFormat);
  contact.needsUpdate=true;
  const shadows=contact.clone();
  const volume=new T.Data3DTexture(new Uint8Array(4),1,1,1);
  volume.magFilter=volume.minFilter=T.LinearFilter;volume.needsUpdate=true;
  const performanceLight={value:0};
  function finish(kind:'enamel'|'glass'|'garden'){
    const glass=kind==='glass',garden=kind==='garden';
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,flatShading:!garden,
      side:garden?T.FrontSide:T.DoubleSide,transparent:glass,depthWrite:!glass});
    mat.forceSinglePass=true;
    mat.customProgramCacheKey=()=> 'exhibition-'+kind;
    mat.onBeforeCompile=s=>{
      s.uniforms.handLamp=lantern;
      s.uniforms.lampShadow={value:shadows};s.uniforms.palaceVolume={value:volume};s.uniforms.overture=performanceLight;
      s.uniforms.siteDay=day;s.uniforms.patina={value:map};s.uniforms.contactField={value:contact};s.uniforms.clockTime=time;
      s.vertexShader='varying vec3 localSite; varying float surfaceId; '+(garden?'':'attribute float family;')+'\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        localSite=${garden?'position':'(instanceMatrix*vec4(position,1.)).xyz'};
        surfaceId=${garden?'11.':'family'};
      `);
      s.fragmentShader=common+s.fragmentShader;
      if(glass){
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 eye=normalize(vViewPosition);
          vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          float rim=pow(1.-abs(dot(normal,eye)),3.);
          vec3 sky=mix(vec3(.031,.116,.117),vec3(.36,.68,.92),smoothstep(-.15,.69,reflected.y));
          float mottling=texture2D(patina,localSite.xy*.052+localSite.z*.073).r;
          float sheen=smoothstep(.86,1.,dot(reflected,normalize(vec3(.68,.35,.32))));
          vec2 wave=vec2(atan(reflected.x,reflected.z),reflected.y);
          vec3 cirrus=vec3(.61,.77,.91)*smoothstep(.47,.68,texture2D(patina,wave*vec2(.52,1.13)+localSite.xy*.004).r);
          sky+=.42*cirrus;
          outgoingLight=mix(outgoingLight,sky*(.09+.91*siteDay),.57+.28*rim)+pow(sheen,6.)*vec3(.83,.64,.39)*siteDay;
          float facing=smoothstep(-.08,.35,reflected.y);
          outgoingLight*=.73+.16*facing;
          float evening=1.-smoothstep(.06,.56,siteDay);
          vec3 bounced=palaceProbe(localSite);
          float sheet=.55+.45*mottling;
          vec3 coolSky=mix(vec3(.037,.063,.132),vec3(.078,.165,.29),facing);
          float streak=pow(max(0.,dot(reflected,normalize(vec3(-.5,.56,.32)))),26.);
          vec3 silver=vec3(.46,.64,1.)*streak*(.31+.69*mottling);
          vec3 panes=(coolSky*(.49+.63*rim)+silver+.31*bounced)*sheet;
          outgoingLight=mix(outgoingLight,panes,evening);
          diffuseColor.a=.21+.38*rim+.21*mottling-.046*evening;
          #include <opaque_fragment>
        `);
      }else{
        s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+detail)
          .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(.86-polished*.77,.13,.93);')
          .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=metal;')
          .replace('#include <opaque_fragment>',`
            if(interior){
              float dist=length(vViewPosition);
              vec3 viewDir=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
              float haze=(1.-exp(-.0078*dist))*smoothstep(-4.,9.,-site.z);
              float shafts=0.;
              for(int i=0;i<4;i++){
                vec3 rayPoint=site+viewDir*dist*(float(i)+.5)*.25;
                vec2 q=rayPoint.xz+vec2(-.62,.34)*rayPoint.y;
                float filtered=texture2D(patina,q*.038).r;
                shafts+=smoothstep(.46,.76,filtered)*smoothstep(8.,19.,rayPoint.y);
              }
              vec3 scattering=vec3(.52,.436,.34)*(.76+.24*shafts)*(.07+.93*siteDay);
              outgoingLight=mix(outgoingLight,scattering,haze*.84);
            }
            vec3 p=vec3(abs(site.x),site.y,site.z);
            float stage=1.-smoothstep(6.,19.,length(vec3(p.x*.76,p.y-15.,p.z+36.)));
            if(siteDay<.72){
              float night=1.-smoothstep(.035,.72,siteDay);
              vec3 wn=inverseTransformDirection(normal,viewMatrix);
              vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
              vec3 reflected=reflect(-eye,wn);
              vec3 moon=normalize(vec3(-.52,.69,.31));
              float up=.5+.5*wn.y;
              vec3 sky=vec3(.045,.088,.185)*(.18+.28*up+.91*max(dot(wn,moon),0.));
              vec3 probe=palaceProbe(site+.47*wn);
              vec3 sheen=palaceProbe(site+reflected*mix(3.,8.,polished));
              float grazing=pow(1.-clamp(dot(eye,wn),0.,1.),3.);
              float spec=pow(max(0.,dot(moon,reflected)),mix(8.,72.,polished));
              // Direction of maximum incoming radiance. The gradient recovers key
              // direction from the same baked field that supplies the fill.
              vec3 ramp=palaceProbe(site+wn*1.18)-palaceProbe(site-wn*1.18);
              float toward=dot(ramp,vec3(.46,.47,.07));
              float key=smoothstep(-.14,.19,toward);
              float castMask=texture2D(lampShadow,(site.xz+vec2(110.,56.))/vec2(220.,128.)).r;
              float visibility=mix(1.,.24+.76*castMask,receiver*face.y);
              vec3 ambient=diffuseColor.rgb*(sky+probe*(.164+.79*key)*visibility);
              if(id==2.){
                // Narrow window reflections in brass, with an oxidised lower hemisphere.
                float rib=pow(.5+.5*cos(atan(reflected.x,reflected.z)*14.),6.);
                float band=exp(-abs(reflected.y-.16)*4.);
                vec3 brass=mix(vec3(.21,.5,.52),vec3(1.,.69,.32),step(diffuseColor.g,diffuseColor.r));
                ambient*=.36;
                ambient+=brass*(.05+sheen)*band*(.16+1.72*rib);
                ambient+=brass*(.36*spec+.17*grazing*up);
              }
              if(id==9.)ambient+=vec3(.009,.02,.018)*(.17+.48*up+grazing)*shade;
              if(id==6.)ambient+=stage*vec3(.15,.089,.038)*(.22+.78*pow(abs(normal.x),3.));
              ambient+=polished*(.024+.069*metal+.16*grazing)*(sheen+vec3(.41,.62,1.)*spec);
              if(id==7.&&face.y>.7&&interior&&p.x<13.){
                float stripe=pow(.5+.5*cos((site.x+.17*rock.g)*2.83),2.);
                ambient+=vec3(1.,.56,.23)*(.19+.81*stripe)*exp(-abs(site.z+28.65)*.144)*(.02+.12*grazing);
              }
              vec3 lanternDir=handLamp-site;
              ambient+=diffuseColor.rgb*vec3(1.,.51,.146)*2.14*max(0.,dot(wn,normalize(lanternDir)))/(1.+dot(lanternDir,lanternDir)*1.74);
              if(id==12.)ambient=vec3(4.3,2.46,.83);
              float mist=1.-exp(-length(vViewPosition)*.0025);
              vec3 air=vec3(.018,.039,.091)+probe*.027;
              outgoingLight=mix(outgoingLight,outgoingLight*.25+mix(ambient,air,mist),night);
            }
            outgoingLight+=overture*stage*(.23+diffuseColor.rgb)*mix(vec3(.25,.57,1.),vec3(1.,.41,.1),.5+.5*cos(clockTime*4.-p.x*.79));
            outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.25,.64,.11))),.104);
            #include <opaque_fragment>
          `)
          .replace('#include <normal_fragment_maps>',`
            #include <normal_fragment_maps>
            vec3 perturb=dFdx(heightNoise)*normalize(dFdx(vViewPosition))+dFdy(heightNoise)*normalize(dFdy(vViewPosition));
            normal=normalize(normal+perturb*(id==2.?.021:.12));
          `);
      }
    };
    return snowFinish(mat,glass,'true',garden?'true':glass?'false':'id==7.||id==8.||id==3.');
  }
  const garden=finish('garden');
  garden.addEventListener('dispose',()=>{map.dispose();contact.dispose();shadows.dispose();volume.dispose();});
  return {contact,volume,shadows,performanceLight,garden,enamel:finish('enamel'),glass:finish('glass')};
}
