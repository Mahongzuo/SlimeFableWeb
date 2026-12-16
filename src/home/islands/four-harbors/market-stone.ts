import * as T from 'three';
import type {Box,Vec} from '../../../slime/types';

// Bake soft grounding from the actual furniture positions. No translucent planes.
export function marketShade(){
  const tex=new T.DataTexture(new Uint8Array(400*600*2),400,600,T.RGFormat);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
export function stampShade(tex:T.DataTexture,boxes:Box[],cx:number,cz:number,lamps:Vec[]){
  const data=tex.image.data;
  data.fill(0);
  for(const {min,max,yaw=0} of boxes){
    if(min[1]>10)continue;
    const x=(min[0]+max[0])/2-cx-385,z=(min[2]+max[2])/2-cz+37.5;
    const w=(max[0]-min[0])/2,d=(max[2]-min[2])/2;
    const r=Math.max(w,d)+2.5,c=Math.cos(yaw),s=Math.sin(yaw);
    for(let j=Math.max(0,Math.floor((z-r)*8));j<Math.min(600,(z+r)*8);j++)
      for(let i=Math.max(0,Math.floor((x-r)*8));i<Math.min(400,(x+r)*8);i++){
        const dx=(i+.5)/8-x,dz=(j+.5)/8-z;
        const u=Math.abs(dx*c-dz*s),v=Math.abs(dx*s+dz*c);
        const dist=Math.hypot(Math.max(0,u-w*.86),Math.max(0,v-d*.86));
        const a=104*Math.exp(-dist*dist*4)+64*Math.exp(-dist*dist*.55);
        const k=2*(j*400+i);
        data[k]=Math.max(data[k],a);
      }
  }
  // Channel G stores pools of lantern light. Their brightness follows dusk
  // without adding a separate scene light for each of the 100+ bulbs.
  for(const [u,h,v] of lamps){
    const x=(u-385)*8,z=(v+37.5)*8,r=15+3*h;
    for(let j=Math.max(0,Math.floor(z-2*r));j<Math.min(600,z+2*r);j++)
      for(let i=Math.max(0,Math.floor(x-2*r));i<Math.min(400,x+2*r);i++){
        const k=2*(j*400+i)+1;
        data[k]=Math.min(255,data[k]+(h>4.3?56:128)*Math.exp(-((i-x)**2+(j-z)**2)/(r*r)));
      }
  }
  tex.needsUpdate=true;
}

// Local metres. The original quay is 12 cm above land, from x=385 to 435.
// Both surfaces evaluate the same pattern so the seam needs no overlay mesh.
export const marketStone = /* glsl */ `
uniform sampler2D quayShade;
float quayGlow=0.;
float quayPath(vec2 p,vec2 a,vec2 b){
  vec2 v=b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
}
float quayBand(float d, float halfWidth, float aa){
  return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(d));
}
void eastQuay(vec2 p, float height, float up, inout vec3 albedo, inout float bump){
  vec2 dx=dFdx(p),dy=dFdy(p),fw=abs(dx)+abs(dy);
  if(p.x<357.||p.x>435.01||abs(p.y)>39.||height<9.94||height>10.17||up<.91)return;
  float aa=clamp(.52*max(fw.x,fw.y),.002,.33);
  vec2 dial=p-vec2(407.,13.);
  float r=length(dial);
  // Inlaid course from the old avenue to the stair landing, and a spur
  // from the crystal court. Break the border cleanly at intersections.
  float street=min(quayPath(p,vec2(357.,15.),vec2(377.,13.)),quayPath(p,vec2(377.,13.),vec2(386.,6.)));
  street=min(street,quayPath(p,vec2(386.,6.),vec2(386.,-1.3)));
  street=min(street,quayPath(p,vec2(386.,-1.3),vec2(389.,-4.3)));
  street=min(street,quayPath(p,vec2(389.,-4.3),vec2(438.,-4.3)));
  float entry=length(p-vec2(377.,34.));
  float spur=min(quayPath(p,vec2(377.,34.),vec2(391.,24.2)),quayPath(p,vec2(391.,24.2),vec2(396.,16.)));
  spur=min(spur,quayPath(p,vec2(396.,16.),vec2(403.,13.)));
  float lane=min(street-mix(2.4,3.55,smoothstep(389.,402.,p.x)),spur-2.12);
  lane=min(lane,entry-4.35);
  float plaza=1.-smoothstep(36.7,37.5,abs(p.y));
  float coverage=max(step(385.,p.x)*plaza,1.-smoothstep(.59,1.32,lane));
  coverage*=smoothstep(357.,369.,p.x);
  if(coverage<.001)return;
  vec2 uv=p/vec2(1.09,.64);
  uv.x+=.5*mod(floor(uv.y),2.);
  vec2 cell=floor(uv),edge=(.5-abs(fract(uv)-.5))*vec2(1.09,.64);
  float joint=min(edge.x,edge.y);
  float tint=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
  vec4 grain=textureGrad(terrainNoise,p*.38,dx*.38,dy*.38);
  float noise=grain.r+textureGrad(terrainNoise,p*2.6,dx*2.6,dy*2.6).a-.5;
  vec3 limestone=mix(vec3(.46,.37,.275),vec3(.67,.586,.46),tint);
  vec3 slate=vec3(.065,.183,.204),clay=vec3(.46,.192,.105),honey=vec3(.89,.56,.193);
  vec3 c=mix(limestone,vec3(.365,.395,.365)*(.87+.22*tint),smoothstep(.12,.46,lane));
  float rim=min(min(abs(p.x-433.65),abs(abs(p.y)-36.15)),abs(p.x-386.35));
  float line=min(abs(lane),mix(9.,rim,smoothstep(.65,1.4,lane)));
  c=mix(c,slate,quayBand(line,.34,aa));
  c=mix(c,honey,quayBand(line,.073,aa));
  c=mix(c,clay,quayBand(line-.51,.102,aa));
  if(r<8.6){
    float a=atan(dial.y,dial.x);
    float petal=abs(cos(4.*a));
    float star=abs(cos(2.*a));
    float point=3.35+pow(petal,5.)*(1.65+star*1.3);
    vec3 mosaic=mix(vec3(.71,.59,.42),slate,smoothstep(point-aa,point+aa,r));
    mosaic=mix(mosaic,clay,quayBand(r-6.94,.55,aa));
    mosaic=mix(mosaic,honey,max(quayBand(r-6.5,.085,aa),quayBand(r-7.38,.09,aa)));
    mosaic=mix(mosaic,honey,quayBand(r-point,.106,aa));
    mosaic=mix(mosaic,vec3(.92,.78,.51),quayBand(r-6.94,.31,aa)*smoothstep(.68,.84,cos(32.*a)));
    c=mix(c,mosaic*(.88+.2*tint),1.-smoothstep(7.94-aa,7.94+aa,r));
    c*=.68+.32*smoothstep(2.4,4.2,r);
  }
  float grout=quayBand(joint,.018,aa)*min(1.,.033/aa);
  c*=(.77+.41*noise)*(1.-.45*grout+.07*quayBand(joint-.04,.02,aa));
  #ifdef SITE_SOLID
  vec2 span=vec2(50.,75.);
  vec2 shade=textureGrad(quayShade,(p-vec2(385.,-37.5))/span,dx/span,dy/span).rg;
  c*=1.-shade.r;
  quayGlow=shade.g;
  #endif
  albedo=mix(albedo,c,coverage);
  bump-=coverage*.072*grout;
}`;
