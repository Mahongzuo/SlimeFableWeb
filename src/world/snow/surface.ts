import {BASE,FINE,SIZE,interpolate,landShading,type Tile,type Impression} from './field';
import type {Preset} from '../../game/graphics';
import {groundSnowGLSL,snowWindowGLSL} from './coverage';

export const detail:Record<Preset,[number,number]>={
  low:[8,24],medium:[12,36],high:[18,48],ultra:[24,60]
};
// Keep the same support and triangle diagonal even when a tile changes tessellation.
export function grid(tile:Tile,n:number){
  const count=(n+1)**2,position=new Float32Array(count*3),layer=new Float32Array(count*2);
  const index:number[]=[];
  const shading=landShading.get(tile),land=shading?new Uint8Array(count):undefined;
  function tri(a:number,b:number,c:number){
    const y=position[a*3+1],z=position[b*3+1],w=position[c*3+1];
    if(!(land?.[a]&&land[b]&&land[c])&&Math.max(y,z,w)-Math.min(y,z,w)>.114*BASE/n+.003)return;
    if(Math.max(layer[a*2],layer[b*2],layer[c*2])>.004)index.push(a,b,c);
  }
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const k=i+j*(n+1),x=i/n,z=j/n;
    if(land&&shading)land[k]=interpolate(shading.land,BASE,x,z)>.999?1:0;
    position[3*k]=SIZE*(tile.x+x);
    position[3*k+1]=interpolate(tile.floor,BASE,x,z);
    position[3*k+2]=SIZE*(tile.z+z);
    layer[2*k]=interpolate(tile.depth,BASE,x,z);
    if(tile.pressure)layer[2*k+1]=interpolate(tile.pressure,FINE,x,z)*.01;
    if(i&&j){tri(k-n-2,k-1,k-n-1);tri(k-n-1,k-1,k);}
  }
  const normal=shading?new Float32Array(count*3):undefined;
  if(normal&&shading&&land)for(let k=0;k<count;k++){
    normal[3*k+1]=1;
    if(!land[k])continue;
    const u=(k%(n+1))/n,v=Math.floor(k/(n+1))/n;
    normal[3*k]=interpolate(shading.nx,BASE,u,v);
    normal[3*k+2]=interpolate(shading.nz,BASE,u,v);
  }
  return {position,index,layer,normal};
}
const frost=groundSnowGLSL+`
 varying vec3 vFlake; varying vec2 vTrack;
 float crystal(vec2 v){
   vec3 p=fract(vec3(v.xyx)*vec3(.1031,.11369,.13787));
   p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);
 }
 vec3 powder(vec3 eye){
   if(vTrack.x<.0035)discard;
   vec2 uv=vFlake.xz;
   #ifdef ISLAND_SNOW
     // The ground itself draws the thin, partially exposed margins.
     if(groundSnow(uv,mantle)<.98)discard;
   #endif
   float pack=clamp(vTrack.y,0.,1.);
   float grain=crystal(floor(uv*128.));
   float glint=smoothstep(.955,1.,grain)*pow(max(0.,cos(dot(eye,vec3(4.,6.,1.))+31.*grain)),8.);
   float aa=1.-smoothstep(.006,.033,length(fwidth(uv)));
   float ripple=sin(uv.x*31.+uv.y*18.+sin(uv.y*6.));
   vec3 ice=mix(powderColor,vec3(.226,.38,.571),pack);
   ice*=1.-.20*smoothstep(.6,.87,pack);
   ice*=1.-.23*smoothstep(.018,.24,pack)*(1.-smoothstep(.28,.62,pack));
   return ice+vec3(.009*ripple+aa*((grain-.5)*.057+glint*.52)-.58*min(0.,vTrack.y));
 }`;
const vertex=snowWindowGLSL+`attribute vec2 layer; varying vec2 vTrack; varying vec3 vFlake; uniform float mantle;
 vec3 snowVertex(){
   float border=snowWindow(position.xz);
   vTrack=vec2(layer.x*mantle*(1.-layer.y)*border,layer.y);
   vFlake=position+vec3(0.,vTrack.x,0.);
   return vFlake;
 }`;
function material(T:any,cover:{value:number},atlas:any,eye:any){
  if(atlas)return new T.ShaderMaterial({
    // Keep the atlas pavement, shadows, fog and weather already in the HDR
    // buffer. The raised mesh supplies depth; only a footprint changes colour.
    transparent:true,depthWrite:true,blending:T.CustomBlending,
    blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{mantle:cover,snowEye:eye,sun:atlas.G.uSunDir},
    vertexShader:vertex+`
      varying vec3 wp;
      void main(){wp=(modelMatrix*vec4(snowVertex(),1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:snowWindowGLSL+`
      varying vec3 wp,vFlake; varying vec2 vTrack; uniform vec3 sun;
      void main(){
        if(vTrack.x<.0035)discard;
        vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
        float press=clamp(vTrack.y,0.,1.);
        float ridge=clamp(-vTrack.y*6.,0.,1.);
        float edge=smoothstep(0.,.16,abs(vTrack.y));
        float light=dot(n,sun)-sun.y;
        vec3 tint=vec3(1.)-press*vec3(.65,.54,.39)+vec3(.17*ridge+.32*edge*light);
        // Fade impressions with snow depth at the edge of the local field.
        float fade=snowWindow(vFlake.xz)*smoothstep(.0035,.014,vTrack.x);
        gl_FragColor=vec4(mix(vec3(1.),tint,fade),1.);
      }`
  });
  const mat=new T.MeshStandardMaterial({roughness:.83,metalness:0,flatShading:false});
  mat.onBeforeCompile=(s:any)=>{
    s.uniforms.mantle=cover;s.uniforms.snowEye=eye;
    s.vertexShader=vertex+'\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=snowVertex();');
    s.fragmentShader='#define ISLAND_SNOW\nuniform float mantle;\n'+frost+'\n'+s.fragmentShader.replace('#include <color_fragment>',
      'diffuseColor.rgb=powder(normalize(vViewPosition));')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=.87-.39*max(0.,vTrack.y);')
      .replace('#include <normal_fragment_maps>',`
        vec3 facet=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        normal=normalize(mix(normal,facet,.07+.51*smoothstep(.08,.60,abs(vTrack.y)))+
          vec3(.018*sin(vFlake.x*59.),.018*cos(vFlake.z*57.),0.));`);
  };
  mat.customProgramCacheKey=()=> 'packed-snow-islands';
  return mat;
}

export class SnowSurface{
  private meshes=new Map<number,any>();
  private material:any;
  readonly cover={value:0};
  readonly eye:{value:any};
  private dust:any;
  private next=0;
  private velocities=new Float32Array(384);
  private life=new Float32Array(128);
  constructor(private T:any,readonly parent:any,private atlas?:any){
    this.eye={value:new T.Vector3()};this.material=material(T,this.cover,atlas,this.eye);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(384),3));
    geo.setAttribute('life',new T.BufferAttribute(this.life,1));
    this.dust=new T.Points(geo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`attribute float life;varying float a;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);a=life*2.;gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(life*31./max(.1,-p.z),1.,12.);}`,
      fragmentShader:`varying float a;void main(){gl_FragColor=vec4(.83,.92,1.,a*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}`
    }));
    this.dust.frustumCulled=false;this.dust.visible=false;this.add(this.dust);
  }
  private add(m:any){
    if(!this.atlas)m.layers.set(1);
    this.parent.add(m);
  }
  release(id:number){
    const mesh=this.meshes.get(id);
    if(mesh){mesh.removeFromParent();mesh.geometry.dispose();this.meshes.delete(id);}
  }
  draw(id:number,tile:Tile,preset:Preset){
    const n=tile.pressure?detail[preset][1]:BASE;
    let mesh=this.meshes.get(id);
    if(!mesh||mesh.userData.n!==n){
      this.release(id);
      const T=this.T,{position,index,layer,normal}=grid(tile,n);
      if(!index.length)return;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(position,3));
      geo.setAttribute('layer',new T.BufferAttribute(layer,2));
      geo.setIndex(index);
      if(normal)geo.setAttribute('normal',new T.BufferAttribute(normal,3));
      else geo.computeVertexNormals();
      mesh=new T.Mesh(geo,this.material);mesh.name='Snow '+id;
      mesh.userData.n=n;mesh.receiveShadow=true;
      this.meshes.set(id,mesh);this.add(mesh);return;
    }
    if(!tile.pressure)return;
    const attr=mesh.geometry.attributes.layer;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)
      attr.array[(i+j*(n+1))*2+1]=interpolate(tile.pressure,FINE,i/n,j/n)*.01;
    attr.needsUpdate=true;
  }
  spray(p:Impression,speed:number){
    const attr=this.dust.geometry.attributes.position;
    const amount=Math.ceil(p.impact*28+Math.min(speed,6));
    for(let j=0;j<amount;j++){
      const i=this.next++%128,t=Math.random()*Math.PI*2,dx=Math.cos(t),dz=Math.sin(t);
      const r=p.body.contour[Math.floor(t*16/Math.PI)]+.05;
      attr.setXYZ(i,p.x+dx*r,p.body.center[1]+.04,p.z+dz*r);
      const v=.25+Math.random()*(.64+p.impact*1.35);
      this.velocities.set([dx*v-p.dx*.18,.46+Math.random()*(.68+p.impact*1.7),dz*v-p.dz*.18],i*3);
      this.life[i]=.2+Math.random()*.24;this.dust.visible=true;
    }
  }
  animate(dt:number){
    if(!this.dust.visible)return;
    const attr=this.dust.geometry.attributes.position;
    let live=false;
    for(let i=0;i<128;i++)if(this.life[i]>0){
      this.life[i]=Math.max(0,this.life[i]-dt);live=true;
      this.velocities[i*3+1]-=6.8*dt;
      for(let k=0;k<3;k++)attr.array[i*3+k]+=this.velocities[i*3+k]*dt;
    }
    attr.needsUpdate=this.dust.geometry.attributes.life.needsUpdate=true;
    this.dust.visible=live;
  }
  dispose(){
    for(const id of this.meshes.keys())this.release(id);
    this.material.dispose();this.dust.removeFromParent();this.dust.geometry.dispose();this.dust.material.dispose();
  }
}
