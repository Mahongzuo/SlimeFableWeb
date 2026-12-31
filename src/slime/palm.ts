import {inks,ornament,paper} from './palm-crowns';
import {getSkin,palmArt,palmIndex} from './skin-pref';
import type {MeshFrame} from './types';

export const palmPaint=`
// Adapted from DigtalLifePro/paint.glsl. Paint in the source palette, then
// convert once to the linear colour of the shared render target.
uniform float uPalm;
uniform sampler2D baseCoat;
uniform vec3 inkColor;
uniform float element;
uniform vec4 uStrike,uReaction;
float oval(vec2 p, vec2 size, float ang,float k){
  float c=cos(ang),s=sin(ang);
  return 1.-smoothstep(k,1.,length((p*mat2(c,-s,s,c))/size));
}

float spot(vec2 p,vec2 r){return 1.-smoothstep(.92,1.06,length(p/r));}
#ifndef SHARED_DEW_FACE
vec3 expression(vec3 c, vec2 p){
 if(abs(p.x)>.75||p.y>.7||p.y<-.37)return c;
 vec3 dark=vec3(.176,.112,.095);
 vec3 milk=vec3(1.,.982,.829);
 float fierce=uStrike.x,wink=uStrike.y,squeeze=uStrike.z,star=uStrike.w;
 float focus=uReaction.x,spit=uReaction.y,surprise=uReaction.z,sleepy=uReaction.w;
 float effort=max(fierce,focus*.68);
 float hurt=uFaceExtra.y;
 vec2 eye=p-vec2(0.,.285);
 float side=sign(eye.x);
 eye.x=abs(eye.x)-.203;
 eye.x-=eye.y*.095*side;
 vec2 brow=eye-vec2(.007,.137+eye.x*.64);
 c=mix(c,dark,effort*spot(brow,vec2(.105,.026)));
 float shut=max(max(uBlink,1.-smoothstep(.17,.64,uFacePose.y)),step(.0,side)*max(wink,uFaceExtra.z));
 shut=max(shut,squeeze)*(1.-max(star,effort));
 float wide=.052*uFacePose.x+.047*shut+.034*star+.013*effort;
 float across=min(abs(eye.x)/wide,1.);
 eye.y-=mix(.065*shut*(1.-across*across)*sign(uFacePose.z),.54*eye.x,squeeze);
 eye.y-=effort*.42*eye.x;
 vec2 r=vec2(wide,mix(mix(.132*uFacePose.y,.147,star)*(1.-.22*effort),.021,shut));
 if(element>2.5)c=mix(c,milk,.79*spot(eye,r+.010));
 c=mix(c,dark,spot(eye,r));
 c=mix(c,vec3(.385,.262,.145),.9*spot(eye+vec2(0.,.025),r*.78)*smoothstep(.0,.095,-eye.y));
 vec2 glint=eye-vec2(-.014*side,min(.063,r.y*.57));
 c=mix(c,milk,(1.-shut)*(1.-star)*spot(glint,vec2(.017,.032)));
 vec2 shine=abs(eye/vec2(.074,.128));
 float gleam=sqrt(shine.x)+sqrt(shine.y);
 c=mix(c,vec3(1.,.94,.58),star*(1.-smoothstep(.96,1.08,gleam)));
 vec2 drop=vec2(abs(p.x)-.247,p.y-.126);
 c=mix(c,vec3(.53,.86,1.),hurt*spot(drop,vec2(.037,.065)));
 c=mix(c,milk,hurt*spot(drop-vec2(.008,.02),vec2(.011,.019)));
 vec2 cheek=vec2(abs(p.x)-.35,p.y-.067);
 float pink=uFaceExtra.x*.34+.18;
 c=mix(c,vec3(1.,.53,.43),pink*exp(-dot(cheek*9.,cheek*9.)));
 for(int i=-1;i<=1;i++){
  vec2 mark=cheek-vec2(float(i)*.048,0.);
  mark.x-=.46*mark.y;
  c=mix(c,vec3(1.,.435,.335),.99*spot(mark,vec2(.010,.061)));
 }
 float roundLip=max(max(spit,surprise),max(sleepy,squeeze));
 vec2 size=vec2(.092+uFaceMouth.x*.09,.118+.022*uFaceMouth.y);
 size+=vec2(.048,.044)*star+vec2(.038,-.044)*wink+vec2(.027,.054)*fierce;
 size=mix(size,vec2(.061+.021*surprise,.096+.039*surprise),roundLip);
 float pout=max(hurt,focus);
 size*=1.-.56*sleepy;
 vec2 m=p/size;
 float d=mix(max(length(vec2(m.x,m.y*.78)),m.y+.12*(1.-m.x*m.x)+.36)-.99,
             length(m)-1.,max(roundLip,fierce*.8));
 vec3 base=c;
 c=mix(c,dark,1.-smoothstep(-.024,.052,d));
 vec3 inner=mix(vec3(.57,.175,.10),vec3(1.,.535,.33),smoothstep(-.04,.03,.67-length((m+vec2(-.16,.86))*vec2(.63,.84))));
 inner=mix(inner,milk,wink*smoothstep(-.86,-.7,m.y));
 c=mix(c,inner,1.-smoothstep(-.132,-.061,d));
 float lip=spot(p-vec2(0.,.013-.046*hurt*pow(min(1.,abs(p.x)*11.),2.)),vec2(.098,.022));
 return mix(c,mix(base,dark,lip),pout);
}
#endif
vec3 paint(vec3 N,vec3 pos,float flatten){
 vec2 p=pos.xy;
 float t=uTime;
 float z=pos.z, ang=atan(z,pos.x+.00001);
 float height=pos.y;
 float rim=1.-smoothstep(.0,.42,max(0.,N.z));
 float hem=1.-smoothstep(-.81,-.14,height);
 float back=1.-smoothstep(-.82,.0,z);
 vec2 uv=vec2(.5+.432*p.x+.074*z*back,.50+.505*(height-.10)-.05*z);
 // Blend in a second projection around the flanks to avoid stretched edge texels.
 float flank=(1.-flatten)*smoothstep(.53,.95,abs(p.x))*smoothstep(.55,.92,length(pos.xz));
 vec2 sideUV=vec2(.5+.43*z*sign(p.x),uv.y);
 float pulse=.5+.5*sin(t*3.8);
 if(element<.5)uv.y+=.018*sin(p.x*6.-t*2.+z*3.)*hem;
 else if(element<1.5)uv.x+=.016*sin(t*5.+height*7.+p.x*9.);
 else if(element<2.5)uv.y+=.014*sin(p.x*14.+t*2.+z*4.);
 else if(element<3.5)uv.x+=.004*sin(height*41.+t*8.)*pow(pulse,8.);
 else if(element>4.5)uv+=.015*vec2(cos(t),sin(t));
 vec2 tile=vec2(mod(element,3.),1.-floor(element/3.));
 vec3 c=textureLod(baseCoat,(tile+clamp(uv,.016,.984))/vec2(3.,2.),clamp(log2(max(1.,length(fwidth(uv))*280.)),0.,3.)).rgb;
 if(flank>0.){
  vec2 seam=clamp(sideUV,.016,.984);
  c=mix(c,textureLod(baseCoat,(tile+seam)/vec2(3.,2.),1.).rgb,.8*flank);
 }
 vec3 light=vec3(1.,.986,.787);
 if(element<.5){
  c=mix(c,vec3(.73,.98,.57),.18);
  c+=vec3(.12,.088,.0)*pow(max(0.,sin(12.*height+sin(6.*ang)-t*2.)),6.)*hem;
 }else if(element<1.5){
  c+=vec3(.4,.31,.07)*exp(-6.*dot(p+vec2(.0,.39),p+vec2(.0,.39)))*(.48+.52*pulse);
 }else if(element<2.5){
  c+=vec3(.19,.23,.23)*pow(max(0.,sin(26.*height+sin(6.*ang+t*2.)+t*2.)),8.)*(.16+hem+back);
 }else if(element<3.5){
  c+=vec3(.41,.32,.13)*smoothstep(.53,.86,c.r)*pow(pulse,6.);
 }else if(element<4.5){
  c*=.98+.075*floor((N.y-N.x)*3.)/3.;
 }else{
  c+=.50*smoothstep(.49,.97,c.r)*sin(t*3.+p.x*18.+p.y*12.);
 }
 c*=.951+.075*N.y-.066*N.x;
 c=mix(c,light,rim*(.32+.18*max(0.,-N.x)));
 float wave=sin(13.*ang+.22*sin(32.*ang)-4.*height);
 float cord=smoothstep(-.81,-.67,height)*(1.-smoothstep(-.65,-.32,height));
 c+=cord*(pow(max(wave,0.),4.)*vec3(.19,.146,.064)-.12*max(0.,-wave));
 c=mix(c,inkColor,.48*(1.-smoothstep(-.814,-.735,height)));
 // Highlights travel with the light. Markings and the face stay on the rest mesh.
 if(height>.26){
 c=mix(c,light,.66*oval(N.xy-vec2(-.48,.775),vec2(.157,.046),.74,.68)*smoothstep(.3,.45,N.z));
 c=mix(c,light,.73*spot(N.xy-vec2(-.282,.844),vec2(.039,.028))*step(.4,N.z));
 c=mix(c,light,.45*oval(N.xy-vec2(.62,.647),vec2(.117,.041),-.86,.56)*step(.3,N.z));
 }
 return c;
}

vec3 palmBody(vec3 local,vec3 radii,vec3 right,vec3 N,float ndv,float spread){
 float flatten=smoothstep(.28,.96,spread);
 vec3 coord=vec3(dot(local,right),local.y,dot(local,uForward));
 float width=max(.01,(radii.x+radii.z)*.5);
 vec3 pos=coord/vec3(width,radii.y,width);
 #ifndef SHARED_DEW_FACE
 // Transition from the bell's front to its upper face as it flattens.
 float turn=flatten*1.5707963;
 vec2 axis=vec2(cos(turn),sin(turn));
 // Keep the expression upright from behind as the face rolls onto the top.
 // Rotate the face frame without rotating the painted texture with the camera.
 vec2 eyeRight=normalize(vec2(viewMatrix[0].x,viewMatrix[2].x)+vec2(.00001,0.));
 float turnFace=atan(dot(eyeRight,uForward.xz),dot(eyeRight,right.xz))*smoothstep(.05,.98,flatten);
 float ca=cos(turnFace),sa=sin(turnFace);
 vec2 head=mat2(ca,-sa,sa,ca)*pos.xz;
 vec2 uv=vec2(head.x,dot(vec2(pos.y,head.y),vec2(axis.x,-axis.y)));
 float front=dot(vec2(pos.y,head.y),axis.yx);
 #endif
 // Leave room for ripples within each atlas cell. Sampling clamped edge
 // texels on the expanded skirt would leave vertical streaks at the hem.
 vec3 bell=vec3(pos.x*.79,pos.y*.66+.15,pos.z*.78);
 vec3 sheet=vec3(pos.x*.91,.18-.73*pos.z,.50);
 vec3 mapPos=mix(bell,sheet,flatten);
 vec3 viewN=normalize(mat3(viewMatrix)*N);
 vec3 c=paint(viewN,mapPos,flatten);
 float radius=length(pos.xz);
 float roll=smoothstep(.77,1.07,radius);
 c=mix(c,c*.77+inkColor*.13,roll*flatten);
 c+=flatten*vec3(.27,.25,.16)*exp(-pow(abs(radius-.98)*31.,2.))*(.6-.35*pos.x);
 c=mix(c,vec3(1.,.988,.856),flatten*.64*oval(vec2(pos.x,pos.z)+vec2(.43,.67),vec2(.19,.052),.52,.66));
 #ifndef SHARED_DEW_FACE
 vec2 p=uv-vec2(0.,mix(.14,-.48,flatten)+uFacePose.w*.45);
 p.x*=mix(.85,1.,flatten);
 p.y*=mix(1.,1.6,flatten);
 float show=mix(smoothstep(.14,.54,front),smoothstep(.05,.75,N.y),smoothstep(.52,.9,flatten));
 if(show>0.)c=mix(c,expression(c,p),show);
 #endif
 // Inner contour tied to screen-space coverage, including the mirror pass.
 float edge=clamp(fwidth(ndv)*2.2,.065,.38);
 c=mix(inkColor,c,smoothstep(.01,edge+.01,ndv));
 return sRGBTransferEOTF(vec4(clamp(c,0.,1.),1.)).rgb*mix(.70,1.,uDaylight);
}
`;

// Each ornament is a billboard rooted on a real surface. All twelve pieces
// (a pair for the player and each of five shots) share a texture and draw.
const vertex=`
attribute vec4 placement;
uniform float element,uTime,mirror,plane;
varying vec2 tex;
varying float worldY;
void main(){
 vec3 root=placement.w<.5?(modelMatrix*vec4(position,1.)).xyz:position;
 worldY=root.y;
 float side=placement.z;
 vec2 p=uv-vec2(element<.5?.055:.5,.092);
 if(element<.5)p.y+=p.x*p.x*.085*sin(4.*uTime);
 float tilt=.055*sin(3.*uTime+side);
 p=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p*placement.xy;
 if(placement.w<.5)p*=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
 vec3 right=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
 vec3 up=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
 if(abs(element-3.)<.1||abs(element-5.)<.1)p.x+=side*placement.x*.62;
 vec3 point=root+right*p.x+up*p.y;
 if(mirror>.5)point.y=2.*plane-point.y;
 vec2 q=vec2(side<0.?1.-uv.x:uv.x,uv.y);
 tex=(vec2(mod(element,3.),1.-floor(element/3.))+.003+.994*q)/vec2(3.,2.);
 gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
const fragment=`
varying vec2 tex;
varying float worldY;
uniform sampler2D marks,sceneDepth;
uniform vec2 uResolution;
uniform float mirror,plane,checkDepth,uReflectionPass,uDaylight;
void main(){
 if(mirror>.5&&worldY<plane-.04)discard;
 if(checkDepth>.5&&uReflectionPass<.5&&gl_FragCoord.z>texture2D(sceneDepth,gl_FragCoord.xy/uResolution).r+.00001)discard;
 vec4 c=texture2D(marks,tex);
 if(c.a<.38)discard;
 gl_FragColor=vec4(c.rgb*mix(.70,1.,uDaylight),1.);
 #include <colorspace_fragment>
}`;

export class PalmSkin{
 private geo:any;
 private marks={value:null as any};
 private peak=new Float32Array(12);
 private palette:any[];
 readonly mesh:any;
 occupied=false;
 constructor(private T:any,private u:any){
  this.palette=inks.map(color=>new T.Color(color).convertLinearToSRGB());
  const geo=this.geo=new T.BufferGeometry();
  for(const [name,size] of [['position',3],['placement',4],['uv',2]] as const)
   geo.setAttribute(name,new T.BufferAttribute(new Float32Array(48*size),size).setUsage(T.DynamicDrawUsage));
  const index:number[]=[];
  for(let j=0;j<48;j+=4){
   index.push(j,j+1,j+2,j+2,j+1,j+3);
   geo.attributes.uv.array.set([0,0,1,0,0,1,1,1],2*j);
  }
  geo.setIndex(index);geo.setDrawRange(0,0);
  this.mesh=this.layer();
 }
 layer(atlas?:any,mirror=false){
  const u=this.u;
  const uniforms={marks:this.marks,element:u.element,uTime:u.uTime,uDaylight:u.uDaylight,
   mirror:{value:+mirror},plane:atlas?.uReflPlaneY??{value:0},
   checkDepth:atlas?.atlasOcclude??{value:atlas?0:1},sceneDepth:atlas?.atlasSceneDepth??(atlas?{value:null}:u.uDepth),
   uResolution:atlas?.uResolution??u.uResolution,uReflectionPass:atlas?.uReflectionPass??u.uReflectionPass};
  const mat=new this.T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:this.T.DoubleSide});
  const mesh=new this.T.Mesh(this.geo,mat);
  mesh.frustumCulled=false;mesh.renderOrder=2;mesh.name='Palm ornaments';
  return mesh;
 }
 private prepare(){
  const art=palmArt!;
  const coat=new this.T.Texture(art.coat);
  coat.needsUpdate=true;this.u.baseCoat.value=coat;
  const sheet=paper(960,640),ctx=sheet.getContext('2d')!;
  for(let i=0;i<6;i++)ctx.drawImage(ornament(i,art.wind),320*(i%3),320*Math.floor(i/3));
  const texture=new this.T.CanvasTexture(sheet);
  texture.colorSpace=this.T.SRGBColorSpace;
  this.marks.value=texture;
 }
 update(frame:MeshFrame,geometry:any,element:number,time:number){
  const u=this.u,active=getSkin()==='palm'&&!!palmArt;
  u.uPalm.value=+active;
  const geo=this.geo;
  geo.setDrawRange(0,0);
  if(!active)return false;
  if(!this.marks.value)this.prepare();
  const id=palmIndex[element]??0;
  u.element.value=id;u.inkColor.value.copy(this.palette[id]);
  const pair=id===3||id===5;
  const {position,placement}=geo.attributes;
  const {centers,radii,clusterIds}=frame,off=u.uOffset.value;
  const leanX=frame.wobble?.x??0,leanZ=frame.wobble?.z??0;
  // Worker buffers may already have been transferred back to the solver.
  const data=geometry.attributes.position.array,slots=geometry.attributes.cluster.array;
  this.peak.fill(-Infinity);
  // The planet may have already fitted these vertices to its terrain.
  for(let i=0;i<frame.count;i++){
   const slot=slots[i], c=centers[slot],r=radii[slot],j=i*3;
   const x=(data[j]-c[0]-(slot?0:leanX))/r[0],z=(data[j+2]-c[2]-(slot?0:leanZ))/r[2];
   if(x*x+z*z>.40)continue;
   const h=data[j+1],k=2*slot+(pair&&x>0?1:0);
   if(h>this.peak[k])this.peak[k]=h;
  }
  let pieces=0;
  for(let slot=0;slot<clusterIds.length;slot++){
   const main=clusterIds[slot]===0;
   if(main&&this.occupied)continue;
   const c=u.uCenters.value[slot],r=radii[slot],spread=main?frame.spread:0;
   const radius=(r[0]+r[2])*.5;
   const w=Math.min(radius,main?.32:.16);
   const size=w*(id===0?1.02:pair?.61:id===4?.76:.68)*(1+.32*spread);
   const height=size*(1-.37*spread+.055*Math.sin(time*(id===1?7:3)));
   for(let part=0;part<(pair?2:1);part++){
    const side=pair&&part===0?-1:1;
    const top=this.peak[2*slot+part];
    if(!Number.isFinite(top))continue;
    const y=top+(main?off.y:0)-(pair?.05:0)*w;
    for(let j=0;j<4;j++){
     const i=pieces*4+j;
     position.setXYZ(i,c.x+(main?leanX:0),y,c.z+(main?leanZ:0));
     placement.setXYZW(i,size,height,side,slot);
    }
    pieces++;
   }
  }
  position.needsUpdate=placement.needsUpdate=true;
  geo.setDrawRange(0,pieces*6);
  return true;
 }
 dispose(){
  this.geo.dispose();this.mesh.material.dispose();this.marks.value?.dispose();this.u.baseCoat.value?.dispose();
 }
}
