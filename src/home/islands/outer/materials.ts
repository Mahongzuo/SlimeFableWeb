import {groundGLSL,groundUniforms} from '../../foliage/meadow-ground';
import {snowFinish} from '../../../world/snow/finish';
import * as T from 'three';
import {SEA_LEVEL} from '../../layout';
import {mountainMaterial} from '../cangque/mountain-material';
import {IslandShadows,islandShadowShader,patchIslandShadows} from '../cangque/shadows';
import {islandMagicFieldShader,islandMagicUniforms} from '../../../magic/environment-surfaces';
import type {SiteMap} from './maps';
import {IslandAssets} from './assets';

import {atlantisCityGround,sourceMaterials} from './source-materials';
import {atlantisFalls} from './atlantis-falls';
import {marketStone,marketShade} from '../four-harbors/market-stone';

export async function islandMaterials(map:SiteMap,assets:IslandAssets,ctx:any,signal:AbortSignal,shadows:IslandShadows){
 const [raw,canopy,grain,noise,slopes,waves,visibility]=await Promise.all([assets.read('ground-mask'),texture('canopy.webp'),texture('stone.webp'),texture('terrain-noise.png'),texture('terrain-slopes.png'),texture('canal-waves.webp'),map.id==='four-harbors'?assets.read('court-occlusion'):undefined]);
 async function texture(file:string){
   const res=await fetch(new URL('ocean/cangque/'+file,document.baseURI),{signal});
   if(!res.ok)throw Error('海岛纹理 '+file);
   return createImageBitmap(await res.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
 }
 if(signal.aborted){for(const b of [canopy,grain,noise,slopes,waves])b.close();signal.throwIfAborted();}
 const leaf=new T.Texture(canopy),stone=new T.Texture(grain),mask=new T.DataTexture(new Uint8Array(raw),1024,1024),canalWaves=new T.Texture(waves);
 for(const tex of [leaf,stone,mask,canalWaves]){tex.flipY=false;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;}
 canalWaves.wrapS=canalWaves.wrapT=T.RepeatWrapping;
 leaf.anisotropy=2;
 stone.wrapS=stone.wrapT=T.RepeatWrapping;
 const quayShade=visibility?marketShade():null;
 const courtAO=visibility?new T.Data3DTexture(new Uint8Array(visibility),256,112,256):null;
 if(courtAO){courtAO.format=T.RGBAFormat;courtAO.minFilter=courtAO.magFilter=T.LinearFilter;courtAO.needsUpdate=true;}
 const terrainNoise=new T.Texture(noise),terrainSlopes=new T.Texture(slopes),dry=new T.DataTexture(new Uint8Array(4),1,1);
 for(const t of [terrainNoise,terrainSlopes]){t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;}dry.needsUpdate=true;
 const uniforms={terrainNoise:{value:terrainNoise},terrainSlopes:{value:terrainSlopes},falls:{value:dry},...islandMagicUniforms(ctx),atlas:{value:leaf},grain:{value:stone},mask:{value:mask},siteTime:ctx.U.uTime??{value:0},
   sitePlantQuality:{value:0},siteLeafPixels:{value:256},siteSun:ctx.U.uSunDir??{value:new T.Vector3(0,1,0)},siteDaylight:ctx.U.uDaylight??{value:1}};
 let highLeaf:T.Texture|undefined,requestedHigh=false;
 function setQuality(quality:number){
   uniforms.sitePlantQuality.value=quality;
   uniforms.atlas.value=quality>=.65&&highLeaf?highLeaf:leaf;
   uniforms.siteLeafPixels.value=uniforms.atlas.value===leaf?256:512;
   if(quality<.65||requestedHigh)return;
   requestedHigh=true;
   texture('canopy-high.webp').then(image=>{
    if(signal.aborted){image.close();return;}
    highLeaf=new T.Texture(image);
    highLeaf.flipY=false;highLeaf.generateMipmaps=true;highLeaf.anisotropy=4;highLeaf.needsUpdate=true;
    setQuality(uniforms.sitePlantQuality.value);
   }).catch(e=>{if(!signal.aborted)console.warn(map.name,'精细叶片图集',e);});
 }
 const center='vec3('+map.center[0].toFixed(3)+','+SEA_LEVEL.toFixed(3)+','+map.center[1].toFixed(3)+')';
 const attr='attribute float sourceAO; varying float siteAO; attribute vec4 sourceMat; varying vec4 siteMat; varying vec3 cqPosition; varying vec4 siteTint; varying vec3 siteLocal,siteBase;';
 const vertex=`siteAO=sourceAO;siteBase=color.rgb;siteLocal=position;vec4 w=vec4(transformed,1.);siteTint=vec4(1.,1.,1.,-1.);
 #ifdef USE_INSTANCING
 w=instanceMatrix*w;
 #endif
 #ifdef USE_INSTANCING_COLOR
 siteTint=vec4(fract(instanceColor.rgb),floor(instanceColor.r));
 #endif
 cqPosition=(modelMatrix*w).xyz-${center};siteMat=sourceMat;`;
 const leafUniforms='uniform float sitePlantQuality,siteLeafPixels,siteDaylight;uniform vec3 siteSun;\n';
 const card=`float tile=id-32.;
 vec2 cardUV=(vec2(mod(tile,4.),floor(tile/4.))+siteMat.yz*.98+.01)/vec2(4.,3.);
 vec4 card=texture2D(atlas,cardUV);vec2 edge=abs(siteMat.yz-.5)*2.;
 bool vine=tile==6.||tile>=8.;
 float span=vine?min(length(dFdx(siteMat.yz)),length(dFdy(siteMat.yz))):max(length(dFdx(siteMat.yz)),length(dFdy(siteMat.yz)));
 float cutout=sitePlantQuality<.45?.33:.46-.045*clamp(log2(max(1.,span*siteLeafPixels)),0.,4.);
 if(card.a*(1.-smoothstep(vine?.95:.75,1.,max(edge.x,edge.y)))<cutout)discard;`;
 function surfaceMaterial(layer:'solid'|'terrain'|'plant',family=0){
 const main=new T.MeshStandardMaterial({vertexColors:true,side:layer==='plant'?T.DoubleSide:T.FrontSide,roughness:.73,fog:false});
 const atlantis=map.id==='atlantis';
 main.customProgramCacheKey=()=>map.id+'-'+layer+'-'+family;
 main.onBeforeCompile=shader=>{
   shader.defines={...shader.defines,[layer==='plant'?'SITE_PLANT':layer==='terrain'?'SITE_TERRAIN':'SITE_SOLID']:1};
   if(atlantis)shader.defines.SITE_ATLANTIS=1;
   Object.assign(shader.uniforms,uniforms);
   if(layer==='terrain'){
     Object.assign(shader.uniforms,groundUniforms(ctx));
     shader.fragmentShader=groundGLSL+shader.fragmentShader;
   }
   if(courtAO&&layer==='solid'){shader.defines.FOUR_COURT=1;shader.uniforms.courtAO={value:courtAO};}
   shader.vertexShader=attr+'\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+vertex);
   shader.fragmentShader='varying float siteAO; varying vec4 siteMat; varying vec3 cqPosition; varying vec4 siteTint; varying vec3 siteLocal,siteBase; uniform float siteTime;uniform sampler2D atlas,grain,mask,falls;\nvec3 landColor(){return vec3(.12,.17,.06);}\n'+(layer==='terrain'?mountainMaterial+islandMagicFieldShader+(atlantis?atlantisCityGround:''):layer==='solid'?'uniform sampler2D terrainNoise,terrainSlopes;\n'+sourceMaterials(family):'')+'\n'+shader.fragmentShader;
   if(layer==='plant')shader.fragmentShader=leafUniforms+shader.fragmentShader;
   const market=map.id==='four-harbors'&&(layer==='terrain'||layer==='solid'&&family===6);
   if(market&&quayShade)shader.uniforms.quayShade={value:quayShade};
   if(market)shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+marketStone);
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`float id=floor(siteMat.x*255.+.5);vec3 wp=cqPosition+${center};
     vec2 lp=mat2(${Math.cos(map.yaw).toFixed(8)},${Math.sin(map.yaw).toFixed(8)},${(-Math.sin(map.yaw)).toFixed(8)},${Math.cos(map.yaw).toFixed(8)})*cqPosition.xz;
     float rock=texture2D(grain,lp*.085+cqPosition.yy*.061).r;
     float metal=0.,rough=.78,bump=0.;vec3 macroN=vec3(0.);
     diffuseColor.rgb=siteBase;
     #ifdef SITE_PLANT
     if(id>=32.&&id<64.){
       ${card}
       float grain=vine?card.b:siteMat.w;
       diffuseColor.rgb=siteTint.rgb*(.55+.75*card.r)*mix(vec3(1.12,1.03,.85),vec3(.85,.97,1.02),grain);
       rough=vine?.42:.50;
       if(vine) {
         vec3 n=inverseTransformDirection(normalize(vNormal),viewMatrix);
         macroN=normalize(n+.23*(sin(grain*25.)*vec3(1.,0.,0.)+cos(grain*25.)*vec3(0.,0.,1.)));
       }
       if(card.g>.5){const vec3 blossoms[8]=vec3[8](vec3(.52,.08,.24),vec3(.80,.36,.50),vec3(.42,.30,.66),vec3(.26,.32,.66),vec3(.70,.68,.62),vec3(.60,.12,.34),vec3(.52,.40,.72),vec3(.84,.50,.58));vec3 petal=blossoms[int(clamp(siteTint.a,0.,7.))];
         diffuseColor.rgb=petal*(.75+.6*card.r)*(.84+.3*grain)*clamp(dot(siteTint.rgb,vec3(3.)),0.,1.);}
     }else if(id==7.)diffuseColor.rgb=vec3(.17,.12,.08);
     #elif defined(SITE_TERRAIN)
     {
       vec4 m=texture2D(mask,(lp+1024.)/2048.);if(any(greaterThan(abs(lp),vec2(1024.))))m=vec4(0.);
       #ifdef SITE_ATLANTIS
       if(id==13.){
         float beds=m.a*(1.-smoothstep(419.,420.,length(lp)));
         atlantisGround(vec3(lp.x,cqPosition.y,lp.y),vec4(m.r,beds,m.g,0.),diffuseColor.rgb,rough,metal,bump);
       }
       else
       #endif
       {
         float turf=(1.-max(m.r,m.g))*(1.-m.b)*smoothstep(.6,2.4,cqPosition.y);
         vec4 grainA=texture2D(terrainNoise,lp*.45),grainB=texture2D(terrainNoise,lp*2.7);
         vec3 lawn=mix(vec3(.07,.115,.035),vec3(.15,.18,.06),smoothstep(.3,.7,texture2D(terrainNoise,lp*.06).r+(grainA.g-.3)*.4))*(.7+.6*grainB.a)*(.85+.3*grainA.a);
         vec3 soil=mix(vec3(.69,.66,.58)*(.85+.3*grainA.r),lawn,turf);
         soil=mix(soil,mix(vec3(.16,.095,.04),vec3(.23,.32,.074),m.a),m.b);
         vec3 n=abs(normalize(cross(dFdx(cqPosition),dFdy(cqPosition))));
         float cliff=smoothstep(.35,.82,1.-n.y)*smoothstep(16.,80.,cqPosition.y);
         diffuseColor.rgb=mix(soil,vec3(.43,.43,.38)*(.69+.36*rock+.1*sin(cqPosition.y*.25+rock*3.)),cliff);
         if(id==10.&&cqPosition.y>22.){float h;vec3 nw=inverseTransformDirection(normalize(vNormal),viewMatrix);diffuseColor.rgb=mountain(vec3(lp.x,cqPosition.y,lp.y),nw,h,rough,macroN);}
       }
       float sod=sodAt(wp.xz)*smoothstep(.7,.93,inverseTransformDirection(normalize(vNormal),viewMatrix).y);
       diffuseColor.rgb=islandSod(diffuseColor.rgb,wp.xz,sod);
       ${market?'eastQuay(lp,cqPosition.y,inverseTransformDirection(normalize(vNormal),viewMatrix).y,diffuseColor.rgb,bump);':''}
       vec4 field=magicField(wp.xz);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.036,.021,.012),field.r);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.72,.81),field.g*.8);
     }
     #else
     {
       // The instance color carries the source tint and variant, independently of albedo.
       vec3 normalWorld=inverseTransformDirection(normalize(vNormal),viewMatrix);
       vec3 sourceNormal=normalWorld;
       sourceNormal.xz=mat2(${Math.cos(map.yaw).toFixed(8)},${Math.sin(map.yaw).toFixed(8)},${(-Math.sin(map.yaw)).toFixed(8)},${Math.cos(map.yaw).toFixed(8)})*normalWorld.xz;
       vec3 relief;
       siteSurface(id,vec3(lp.x,cqPosition.y,lp.y),siteLocal,sourceNormal,siteMat,siteTint.rgb,diffuseColor.rgb,rough,metal,relief);
       ${market?'if(id==4.)eastQuay(lp,cqPosition.y,normalWorld.y,diffuseColor.rgb,bump);':''}
       if(dot(relief,relief)>.000001){macroN=normalize(sourceNormal-relief);macroN.xz=mat2(${Math.cos(map.yaw).toFixed(8)},${(-Math.sin(map.yaw)).toFixed(8)},${Math.sin(map.yaw).toFixed(8)},${Math.cos(map.yaw).toFixed(8)})*macroN.xz;}
       if(id==5.){vec2 v=lp*.95+sin(lp.yx*.64+siteTime*.64)*.62;diffuseColor.rgb*=1.+.28*pow(max(0.,1.-abs(sin(v.x+siteTime*.16)+sin(v.y-siteTime*.08))),8.);}
     }
     #endif`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nif(dot(macroN,macroN)>.1)normal=normalize(mat3(viewMatrix)*macroN);normal=normalize(normal+vec3(-dFdx(bump),-dFdy(bump),0.)*2.);');
   if(courtAO&&layer==='solid')shader.fragmentShader='uniform highp sampler3D courtAO;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
     float visibility=siteAO;
     #ifdef FOUR_COURT
     vec3 face=inverseTransformDirection(normalize(vNormal),viewMatrix);
     vec3 uvw=(cqPosition+vec3(128.,-15.,128.)+face*.95)/vec3(256.,112.,256.);
     if(all(greaterThan(uvw,vec3(0.)))&&all(lessThan(uvw,vec3(1.)))){
       vec4 field=texture(courtAO,uvw);
       float blocked=field.r+dot((field.gba*255.-128.)/127.,face)*.70;
       visibility*=clamp(1.-1.45*max(0.,blocked-.025),.27,1.);
     }
     #endif
     reflectedLight.indirectDiffuse*=visibility;reflectedLight.indirectSpecular*=mix(.34,1.,visibility);`);
   patchIslandShadows(shader,shadows,true);
   if(market&&layer==='solid')shader.fragmentShader='uniform float siteDaylight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     outgoingLight+=diffuseColor.rgb*vec3(.49,.24,.084)*quayGlow*(1.-smoothstep(.06,.53,siteDaylight));
     #include <opaque_fragment>`);
   if(layer==='plant')shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     if(id>=32.&&id<64.&&sitePlantQuality>=.45){
       vec3 viewSun=normalize(mat3(viewMatrix)*siteSun);
       float through=pow(max(0.,dot(normalize(vViewPosition),-viewSun)),3.);
       float rim=.35+.65*max(0.,dot(-geometryNormal,viewSun));
       float lit=.25+.75*mix(1.,cqFarShadow(cqPosition,vec3(0.,1.,0.)),cqShadowsReady);
       outgoingLight+=diffuseColor.rgb*vec3(1.1,1.02,.69)*through*rim*siteDaylight*lit*.70;
     }
     #include <opaque_fragment>`);
 };
 // Imported quay slabs share a material batch with vertical architecture.
 const quayY=(map.arrival[1]+SEA_LEVEL).toFixed(3);
 return layer==='plant'?main:snowFinish(main,false,'true',
   layer==='terrain'?'true':`abs(frostPoint.y-${quayY})<.06`);
 }
 const land=surfaceMaterial('terrain'),plant=surfaceMaterial('plant');
 const main=[...Array.from({length:7},(_,family)=>surfaceMaterial('solid',family)),land];
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 depth.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{atlas:uniforms.atlas,sitePlantQuality:uniforms.sitePlantQuality,siteLeafPixels:uniforms.siteLeafPixels});
   shader.vertexShader='attribute vec4 sourceMat; varying vec4 siteMat;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsiteMat=sourceMat;');
   shader.fragmentShader=leafUniforms+'varying vec4 siteMat; uniform sampler2D atlas;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nfloat id=floor(siteMat.x*255.+.5);if(id>=32.&&id<64.){'+card+'}');
 };
 const crystal=new T.MeshPhysicalMaterial({fog:false,color:0xfbf6e7,transmission:.94,ior:1.52,thickness:6.2,dispersion:.22,roughness:.065,envMapIntensity:1.45});
 crystal.onBeforeCompile=sh=>{
   sh.uniforms.siteTime=uniforms.siteTime;sh.uniforms.terrainNoise=uniforms.terrainNoise;
   const vary='varying vec3 prismP,prismV,prismN; varying vec2 prismSlab;\n';
   sh.vertexShader='attribute vec4 sourceMat;\n'+vary+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
     mat4 prismModel=modelMatrix*instanceMatrix;
     vec3 scale=vec3(length(prismModel[0].xyz),length(prismModel[1].xyz),length(prismModel[2].xyz));
     mat3 axes=mat3(prismModel[0].xyz/scale.x,prismModel[1].xyz/scale.y,prismModel[2].xyz/scale.z);
     prismP=position*scale;prismN=normal;prismSlab=vec2(sourceMat.y,sourceMat.z*scale.x);
     prismV=transpose(axes)*(cameraPosition-(prismModel*vec4(position,1.)).xyz);`);
   sh.fragmentShader=vary+'uniform float siteTime; uniform sampler2D terrainNoise;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     vec3 Vp=normalize(prismV),N=normalize(prismN);if(dot(N,Vp)<0.)N=-N;
     vec3 ray=refract(-Vp,N,1./1.52);
     float ap=max(dot(prismP.xz,normalize(N.xz+.00001)),.3),travel=ap*6.;bool slab=prismSlab.x>.002;
     if(slab)travel=prismSlab.y/max(abs(ray.z),.25);
     else for(int side=0;side<6;side++){float a=float(side)*1.047198;vec2 edge=vec2(cos(a),sin(a));float q=dot(ray.xz,edge);
       if(q>.0001)travel=min(travel,max(0.,(ap*1.02-dot(prismP.xz,edge))/q));}
     float veil=0.;for(int k=0;k<2;k++){
       vec3 pn=normalize(k==0?vec3(.62,.55,.56):vec3(-.5,.7,.51));
       float spacing=k==0?17.:11.,start=dot(prismP,pn)/spacing,finish=dot(prismP+ray*travel,pn)/spacing;
       if(floor(start)!=floor(finish)){float pk=max(floor(start),floor(finish));vec3 hp=prismP+ray*((pk*spacing-dot(prismP,pn))/dot(ray,pn));
         vec4 n=texture2D(terrainNoise,(hp.xy+hp.zz*vec2(.6,-.4))/12.+pk*.37+siteTime*vec2(.004,.011));
         veil+=smoothstep(.50,.72,n.r)*(.5+.5*n.b)*(.35+.65*pow(1.-abs(dot(ray,pn)),2.));}}
     float t=clamp(-dot(prismP.xz,ray.xz)/max(dot(ray.xz,ray.xz),.0001),0.,travel);
     vec2 axis=prismP.xz+ray.xz*t;
     float core=slab?0.:exp(-dot(axis,axis)/max(.008,ap*ap*.09))*(.38+.62*exp(-max(prismP.y,0.)*.026));
     float edge=pow(1.-abs(dot(Vp,N)),3.);
     float facet=.5+.5*sin(dot(floor(N*4.+.23),vec3(12.9,37.4,18.7)));
     float daylight=.12;
     #if NUM_DIR_LIGHTS > 0
     daylight=clamp(directionalLights[0].color.g*.32,.10,1.);
     #endif
     totalEmissiveRadiance+=daylight*(vec3(.98,.92,.81)*((slab?.025:.15)+(slab?.12:.34)*facet+veil*(slab?.44:.96)+core*2.6)+edge*vec3(.44,.34,.24));
   `);
 };
 const petal=crystal.clone();petal.onBeforeCompile=crystal.onBeforeCompile;petal.transparent=true;petal.opacity=.53;petal.depthWrite=false;petal.thickness=1.6;
 const glass=new T.MeshPhysicalMaterial({fog:false,color:0xbadcd6,transparent:true,opacity:.32,depthWrite:false,roughness:.12,metalness:.23,clearcoat:.8});
 const cascade=map.id==='atlantis'?atlantisFalls(ctx.U,terrainNoise,shadows,new T.Vector3(map.center[0],SEA_LEVEL,map.center[1])):
   new T.MeshStandardMaterial({fog:false,color:0x695076,emissive:0x352577,emissiveIntensity:.68,roughness:.20,metalness:.28,side:T.DoubleSide});
 if(cascade instanceof T.MeshStandardMaterial)cascade.onBeforeCompile=sh=>{
   sh.uniforms.siteTime=uniforms.siteTime;sh.uniforms.terrainNoise=uniforms.terrainNoise;
   sh.vertexShader='attribute vec4 sourceMat; varying vec3 flowPos,flowUV;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nflowPos=position;flowUV=sourceMat.yzw;');
   sh.fragmentShader='varying vec3 flowPos,flowUV; uniform float siteTime;uniform sampler2D terrainNoise;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     if(abs(flowUV.x*255.-6.)<.5){
       float run=flowUV.z*160.;vec2 uv=vec2(flowUV.y*2.5,run*.045);
       vec4 a=texture2D(terrainNoise,uv+vec2(.01,-.085)*siteTime),b=texture2D(terrainNoise,uv*vec2(1.83,.74)+vec2(.31,-.117*siteTime));
       float strand=pow(.5+.5*cos(flowUV.y*16.+1.35*sin(run*.26-siteTime*1.45)+2.8*(a.r-.5)),10.);
       diffuseColor.rgb=mix(vec3(.026,.009,.10),vec3(.19,.037,.38),a.r);
       totalEmissiveRadiance=vec3(.53,.14,1.)*(smoothstep(.38,.76,a.b+.45*b.b)*.69+strand*.29)+vec3(.94,.32,.62)*pow(b.b,3.)*.61;
     }`);
 };
 // The original water mesh stores the indigo pool/ring flag per vertex. Rivers and outer canals share the other branch.
 function tintRingWater(mat:T.ShaderMaterial){
   mat.uniforms.ringNoise=uniforms.terrainNoise;
   mat.vertexShader='attribute vec4 sourceMat;varying vec3 ringCoord;\n'+mat.vertexShader.replace('vWorld = w.xyz;','vWorld = w.xyz;ringCoord=vec3(position.xz,sourceMat.y*255.);');
   mat.fragmentShader='varying vec3 ringCoord; uniform sampler2D ringNoise;\n'+mat.fragmentShader.replace('vec3 col = mix(refr, refl, F);',`vec3 col = mix(refr, refl, F);
     if(abs(ringCoord.z-1.)<.25){
       float r=length(ringCoord.xy),an=atan(ringCoord.y,ringCoord.x)/6.283185,rv=r*.125,tm=t,fl=tm*.03;
       float nt=r<50.?25.:r<65.?46.:r<80.?56.:82.;
       vec2 sw=texture2D(ringNoise,vec2(an*round(nt*.07),rv*.11)+vec2(fl*.5,tm*.011)).rg-.5;
       float f1=texture2D(ringNoise,vec2(an*round(nt*.13),rv*.27)+vec2(fl,tm*.004)+sw*.14).b;
       float f2=texture2D(ringNoise,vec2(an*round(nt*.21),rv*.43)+vec2(fl*1.7,.3-tm*.009)-sw*.11).b;
       float f3=texture2D(ringNoise,vec2(an*round(nt*.47),rv*.93)+vec2(fl*2.8,tm*.017)+sw*.2).b;
       float glow=(f1*.9+f2*.7+f3*.4)*(.72+.28*sin(r*.22-tm*1.5+sw.x*5.))*(.4+1.6*exp(-r/45.));
       vec3 under=bed*exp(-vec3(2.4,3.,1.3)*thick)+vec3(.011,.006,.12)*light*(1.-exp(-2.5*thick));
       col=mix(under,refl*vec3(.2,.17,.5),min(F,.55))+mix(vec3(.5,.28,1.),vec3(1.,.4,.62),clamp(f2*1.4,0.,1.))*glow*.6*(1.-F);
     }`);
   mat.needsUpdate=true;
 }
 function finishCanal(mat:T.ShaderMaterial){
  mat.defines.SOURCE_ISLAND_CANAL=1;
  Object.assign(mat.uniforms,shadows.uniforms,{uCanalCenter:{value:new T.Vector3(map.center[0],SEA_LEVEL,map.center[1])},tCanalNoise:uniforms.terrainNoise,uCanalQuality:uniforms.sitePlantQuality});
  mat.fragmentShader='#include <packing>\n#define SITE_COMPACT_SHADOW\n'+islandShadowShader+
   '\nuniform vec3 uCanalCenter;uniform sampler2D tCanalNoise;uniform float uCanalQuality;\n'+mat.fragmentShader;
  mat.needsUpdate=true;
 }
 return {quayShade,main,land,plant,depth,crystal,petal,glass,cascade,tintRingWater,finishCanal,canalWaves,setQuality,dispose(){quayShade?.dispose();courtAO?.dispose();highLeaf?.image.close();highLeaf?.dispose();for(const m of [...main,plant,depth,crystal,petal,glass,cascade,leaf,stone,mask,terrainNoise,terrainSlopes,dry,canalWaves])m.dispose();for(const b of [canopy,grain,noise,slopes,waves])b.close();}};
}
