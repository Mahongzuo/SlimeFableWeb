import {groundGLSL,groundUniforms} from '../../foliage/meadow-ground';
import * as T from 'three';
import {stoneGrain,surfaceRelief} from '../../render/surface-relief';
import placement from './placement.json';
import {SEA_LEVEL} from '../../layout';
import {getTerrainSplatTextures} from '../../render/terrain-splat';
import {islandMagicFieldShader,islandMagicUniforms} from '../../../magic/environment-surfaces';
import {bytes} from './graphics';
import {mountainMaterial} from './mountain-material';
import {patchIslandShadows,type IslandShadows} from './shadows';

/** Shared source colours and PBR materials lit by the current game sun. */
export async function islandSurfaces(mask:T.DataTexture,signal:AbortSignal,daylight:{value:number},ctx:{U:{uSunDir:{value:T.Vector3}}},shadows:IslandShadows){
  const owned:T.Texture[]=[];
  const url=(file:string)=>new URL('ocean/cangque/'+file,document.baseURI);
  async function fetchAsset(file:string){
    const r=await fetch(url(file),{signal});if(!r.ok)throw Error('沧阙岛纹理 '+file+' '+r.status);return r;
  }
  async function texture(file:string,mipmap=true){
    const bitmap=await createImageBitmap(await (await fetchAsset(file)).blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'});
    if(signal.aborted){bitmap.close();throw new DOMException('取消载入','AbortError');}
    const t=new T.Texture(bitmap);t.flipY=false;t.generateMipmaps=mipmap;t.minFilter=mipmap?T.LinearMipmapLinearFilter:T.LinearFilter;
    t.needsUpdate=true;owned.push(t);return t;
  }
  const dispose=()=>{for(const t of owned){t.dispose();t.image.close();}owned.length=0;};
  const [jobs,fallData]=await Promise.all([
    Promise.allSettled(['canopy.webp','stone.webp','highlands.webp','canal-waves.webp','terrain-noise.png','terrain-slopes.png'].map(file=>texture(file))),
    Promise.allSettled([bytes('mountain-falls',signal)]).then(([job])=>job),
  ]);
  for(const job of jobs)if(job.status==='rejected'){dispose();throw job.reason;}
  if(fallData.status==='rejected'){dispose();throw fallData.reason;}
  const [canopy,grain,highlands,waves,terrainNoise,terrainSlopes]=jobs.map(j=>(j as PromiseFulfilledResult<T.Texture>).value);
  const falls=new T.DataTexture(new Uint8Array(fallData.value),2048,2048,T.RedFormat);
  falls.generateMipmaps=true;falls.minFilter=T.LinearMipmapLinearFilter;falls.magFilter=T.LinearFilter;falls.needsUpdate=true;
  waves.wrapS=waves.wrapT=grain.wrapS=grain.wrapT=T.RepeatWrapping;canopy.anisotropy=4;
  for(const t of [terrainNoise,terrainSlopes]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;}
  const uniforms={terrainNoise:{value:terrainNoise},terrainSlopes:{value:terrainSlopes},canopy:{value:canopy},grain:{value:grain},highlands:{value:highlands},courtMask:{value:mask},
    turfMap:{value:getTerrainSplatTextures()?.turfAlbedo},stoneGrain:{value:stoneGrain()},falls:{value:falls},daylight,
    crownQuality:{value:0},crownPixels:{value:256},crownSun:ctx.U.uSunDir};
  let highCanopy:T.Texture|undefined,requestedHigh=false;
  function setQuality(quality:number){
    uniforms.crownQuality.value=quality;
    uniforms.canopy.value=quality>=.65&&highCanopy?highCanopy:canopy;
    uniforms.crownPixels.value=uniforms.canopy.value===canopy?256:512;
    if(quality<.65||requestedHigh)return;
    requestedHigh=true;
    texture('canopy-high.webp').then(t=>{highCanopy=t;t.anisotropy=4;setQuality(uniforms.crownQuality.value);})
      .catch(e=>{if(!signal.aborted)console.warn('沧阙岛精细叶片图集',e);});
  }
  const crownUniforms='uniform float crownQuality,crownPixels;uniform vec3 crownSun;\n';
  const crownCutout=`
    bool vine=tile==6.||tile>=8.;
    float footprint=vine?min(length(dFdx(q)),length(dFdy(q))):max(length(dFdx(q)),length(dFdy(q)));
    float cutoff=crownQuality<.45?.33:.45-.045*clamp(log2(max(1.,footprint*crownPixels)),0.,4.);
    float rim=1.-smoothstep(vine?.95:.72,1.,max(edge.x,edge.y));`;
  function surface(horizon:boolean){
    const mat=new T.MeshStandardMaterial({fog:false,vertexColors:!horizon,side:horizon?T.FrontSide:T.DoubleSide,roughness:.8,envMapIntensity:.55});
    mat.customProgramCacheKey=()=>horizon?'cangque-mountain':'cangque-surface';
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms,horizon?{}:{...islandMagicUniforms(ctx),...groundUniforms(ctx)});
      shader.vertexShader=(horizon?'':'attribute vec4 sourceMat;varying vec4 cqMat;varying float flower;varying vec2 plantMagic;\n')+
        'varying vec3 cqPosition;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp;
        #endif
        cqPosition=(modelMatrix*wp).xyz-vec3(0.,${SEA_LEVEL},${placement.z});
        ${horizon?'':`cqMat=sourceMat;flower=0.;plantMagic=vec2(0.);
          #ifdef USE_INSTANCING_COLOR
          flower=floor(instanceColor.r);vColor.xyz=color.xyz*fract(instanceColor);
          plantMagic=floor(instanceColor.gb)/255.;
          #endif
        `}`);
      shader.fragmentShader=`varying vec3 cqPosition;
        uniform sampler2D highlands,grain,falls;
        uniform float daylight;
        ${surfaceRelief}
        vec3 landColor(){vec2 uv=(cqPosition.xz+vec2(3072.,4224.))/6144.;
          vec3 c=texture2D(highlands,uv).rgb;return c*c;}
        ${mountainMaterial}
        ${horizon?'':`${crownUniforms}uniform sampler2D canopy,courtMask,turfMap;
        varying vec4 cqMat;varying float flower;varying vec2 plantMagic;
        vec3 paneInterior(vec2 uv,vec3 view,vec3 planeNormal,vec3 p,float seed,bool door){
          vec3 across=normalize(cross(vec3(0.,1.,0.),planeNormal)+vec3(.00001,0.,0.));
          float alignment=dot(across,dFdx(p))*dFdx(uv.x)+dot(across,dFdy(p))*dFdy(uv.x);
          vec2 ray=vec2(dot(-view,across)*sign(alignment+.00000001),-view.y)/max(.18,abs(dot(view,planeNormal)));
          vec2 inner=uv+ray*(door?.28:.62);
          float aperture=smoothstep(.0,.22,min(min(inner.x,1.-inner.x),min(inner.y,1.-inner.y)));
          vec3 wall=mix(vec3(.015,.014,.013),vec3(.071,.058,.043),aperture);
          wall*=mix(.67,1.21,seed)*(1.10-.45*clamp(inner.y,0.,1.));
          if(door)return wall*vec3(.79,.93,1.);
          float edge=seed>.49?uv.x:1.-uv.x;
          float width=mix(.11,.38,fract(seed*6.));
          float curtain=(1.-smoothstep(width-fwidth(edge),width+fwidth(edge)+.001,edge))*step(.37,seed);
          return mix(wall,vec3(.17,.15,.124)*(.84+.16*cos(edge*37.)),curtain*.83);
        }
        ${islandMagicFieldShader}
${groundGLSL}`}
`+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',horizon?
        'float heightM,finishRough;vec3 macroNormal;diffuseColor.rgb=mountain(cqPosition,inverseTransformDirection(vNormal,viewMatrix),heightM,finishRough,macroNormal);':`#include <color_fragment>
        float id=floor(cqMat.x*255.+.5);vec3 p=cqPosition;
        vec2 materialUV=cqMat.yz;
        float gran=texture2D(grain,p.xz*.12+p.xy*.14).r;
        vec3 face=abs(normalize(cross(dFdx(p),dFdy(p))));
        vec2 st=face.y>.57?p.xz:vec2(face.x>face.z?p.z:p.x,p.y);
        float heightM=0., finishRough=.77;vec3 macroNormal=vec3(0.,1.,0.);
        bool glazing=id==6.||id==30.;
        float paneGlow=0.;
        bool masonry=id==27.||id==1.||id==14.||id==4.||id==0.||id==29.;
        bool cutStone=masonry||id==9.||id==12.||id==15.||id==5.;
        if(id>=32.){
          float tile=id-32.;vec2 uv=(vec2(mod(tile,4.),floor(tile/4.))+materialUV*.98+.01)/vec2(4.,3.);
          vec4 card=texture2D(canopy,uv);
          vec2 q=materialUV,edge=abs(q-.5)*2.;
          ${crownCutout}
          if(card.a*rim<cutoff+plantMagic.x*.34)discard;
          float leafGrain=vine?card.b:cqMat.w;
          diffuseColor.rgb*= (.65+.80*card.r)*mix(vec3(1.12,1.03,.85),vec3(.85,.97,1.02),leafGrain);
          finishRough=vine?.44:.53;
          if(card.g>.5){
            const vec3 petals[8]=vec3[8](vec3(.52,.08,.24),vec3(.8,.36,.5),vec3(.42,.3,.66),vec3(.26,.32,.66),vec3(.7,.68,.62),vec3(.6,.12,.34),vec3(.52,.4,.72),vec3(.84,.5,.58));
            diffuseColor.rgb=petals[int(flower+.5)]*(.75+.6*card.r)*(.85+.3*cqMat.w);
          }
        }else if(id>=22.&&id<=24.){
          float rows=materialUV.x*cqMat.w*255.,tiles=materialUV.y*25.;
          vec2 aa=fwidth(vec2(rows,tiles));
          float rowFade=1.-smoothstep(.15,.65,aa.x), tileFade=1.-smoothstep(.15,.65,aa.y);
          float roll=(.5+.5*cos(rows*6.28318))*rowFade;
          float lap=fract(tiles);
          float lip=smoothstep(.06,.91,lap)*(1.-smoothstep(.93,1.,lap))*tileFade;
          heightM=.038*roll+.017*lip;
          finishRough=(id==22.?.31:id==23.?.42:.62)+.10*(1.-roll);
          diffuseColor.rgb*= (.88+.20*roll+.065*lip)*(.94+.12*gran);
        }else if(id==10. && p.y>20.){
          diffuseColor.rgb=mountain(p,inverseTransformDirection(vNormal,viewMatrix),heightM,finishRough,macroNormal);
        }else if(cutStone||id==13.||id==10.){
          vec3 rock=mineralAt(st);
          float coverage=id==13.?texture2D(courtMask,(p.xz+384.)/768.).r:id==10.?cqMat.w:0.;
          float faceH=masonry||id==13.?slabFace(st,vec2(1.85,.74),.047):1.;
          if(id==10.)diffuseColor.rgb=mix(diffuseColor.rgb,landColor(),.65);
          diffuseColor.rgb*=(.83+.34*rock.r)*mix(.76,1.,faceH);
          float bevelDetail=1.-smoothstep(.035,.19,max(fwidth(st.x),fwidth(st.y)));
          heightM=(.005*rock.b+.017*faceH*bevelDetail)*(1.-coverage);
          finishRough=mix(.93,clamp(rock.g+.08,.48,.89),faceH*(1.-coverage));
          if(id==10.||id==13.)diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(turfMap,p.xz*.24).rgb*vec3(.105,.19,.043),coverage);
          if(coverage>.01){
            vec2 rootXZ=vec2(p.x,p.z+(${placement.z}));
            diffuseColor.rgb=islandSod(diffuseColor.rgb,rootXZ,coverage);
            vec4 env=magicField(rootXZ);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.022,.017),coverage*env.r*.92);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.45,.69,.81),coverage*env.g*.68);
            diffuseColor.rgb+=vec3(.40,.065,.006)*coverage*env.b;
          }
        }else if(id==2.||id==26.){
          vec3 lime=mineralAt(st*.72);
          float plasterTone=texture2D(grain,st*.065).r;
          diffuseColor.rgb*=.78+.19*lime.r+.17*plasterTone;
          heightM=.006*lime.b+.004*plasterTone;finishRough=.78+.16*lime.g;
        }else if(glazing){
          vec3 worldPosition=p+vec3(0.,${SEA_LEVEL},${placement.z});
          vec3 view=normalize(cameraPosition-worldPosition);
          vec3 paneNormal=inverseTransformDirection(normalize(vNormal),viewMatrix);
          float seed=fract(cqMat.w+texture2D(grain,floor(p.xz*.23+p.yy*.013)*.131).r*.27);
          diffuseColor.rgb=paneInterior(materialUV,view,paneNormal,p,seed,id==30.);
          finishRough=(id==30.?.10:.085)+.045*seed;
          paneGlow=step(.80,seed)*(1.-smoothstep(.08,.42,daylight))*(id==6.?.042:.013);
        }else if(id==20.||id==21.){
          vec3 finish=mineralAt(st*.80);
          finishRough=(id==21.?.32:.41)+.15*finish.g;
          diffuseColor.rgb*=.83+.31*finish.r;
          heightM=.0025*finish.b;
        }else if(id==18.||id==19.||id==25.){
          vec3 fibres=mineralAt(vec2((p.x+.76*p.z)*3.7,p.y*.34));
          float grainLine=sin(st.x*46.+fibres.r*6.)*(1.-smoothstep(.025,.12,fwidth(st.x)));
          heightM=.0055*fibres.b+.0018*grainLine;
          finishRough=(id==18.?.34:.53)+.20*fibres.g;
          diffuseColor.rgb*=.89+.22*fibres.r;
        }else{
          finishRough=id==3.||id==8.?.32:.77;
          diffuseColor.rgb*=.89+.22*gran;
        }
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.018,.014),plantMagic.x*.95);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.72,.88),plantMagic.y*.82);`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=finishRough;`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        ${horizon?'':'metalnessFactor=id==3.||id==8.?.84:id==21.?.44:id==22.?.12:0.;'}`);
      if(!horizon)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
        #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
          if(glazing)radiance*=1.62;
        #endif`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        ${horizon?`normal=normalFromHeight(normalize(mat3(viewMatrix)*macroNormal),-vViewPosition,heightM);`:`if(id>=32.)normal=normalize(vNormal);
        if(id==10. && p.y>20.)normal=normalize(mat3(viewMatrix)*macroNormal);
        vec3 reliefNormal=normalFromHeight(normal,-vViewPosition,heightM);
        if(id<32.)normal=reliefNormal;`}`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        ${horizon?'':`if(id>=32.){
          float back=pow(max(0.,dot(normalize(vViewPosition),-normalize(mat3(viewMatrix)*crownSun))),3.);
          outgoingLight+=diffuseColor.rgb*(.035+.17*daylight);
          if(crownQuality>=.45)outgoingLight+=diffuseColor.rgb*vec3(1.08,1.09,.72)*back*daylight*.45;
        } if(glazing)outgoingLight+=vec3(1.,.69,.40)*paneGlow;`}
        #include <opaque_fragment>`);
      patchIslandShadows(shader,shadows);
    };
    return mat;
  }
  const main=surface(false),mountain=surface(true);
  const crownDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  crownDepth.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{canopy:uniforms.canopy,crownQuality:uniforms.crownQuality,crownPixels:uniforms.crownPixels});
    shader.vertexShader='attribute vec4 sourceMat;varying vec3 leafCard;varying float plantBurn;\n'+shader.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>
      leafCard=vec3(sourceMat.x*255.-32.,sourceMat.yz);plantBurn=0.;
      #ifdef USE_INSTANCING_COLOR
        plantBurn=floor(instanceColor.g)/255.;
      #endif`);
    shader.fragmentShader=crownUniforms+'uniform sampler2D canopy;varying vec3 leafCard;varying float plantBurn;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
      if(leafCard.x>=-.01){
        float tile=floor(leafCard.x+.5);vec2 q=leafCard.yz,edge=abs(q-.5)*2.;
        vec2 uv=(vec2(mod(tile,4.),floor(tile/4.))+q*.98+.01)/vec2(4.,3.);
        ${crownCutout}
        if(texture2D(canopy,uv).a*rim<cutoff+plantBurn*.34)discard;
      }`);
  };
  return {main,mountain,crownDepth,waves,setQuality,dispose(){main.dispose();mountain.dispose();crownDepth.dispose();falls.dispose();dispose();}};
}

