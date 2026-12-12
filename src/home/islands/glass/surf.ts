import * as T from 'three';
import north from '../cangque/placement.json';
import {voyageMaps,coastMargin} from '../outer/maps';

// One scanline per fixed island. Use existing polar surveys, including their seam at angle zero.
const shores=[...voyageMaps,{...north,id:'cangque',center:[0,north.z],yaw:0}];
const width=Math.max(...shores.map(s=>s.shore.length));
export function surfTable(){
  const data=new Float32Array(width*shores.length);
  shores.forEach((s,i)=>data.set(s.shore,i*width));
  const texture=new T.DataTexture(data,width,shores.length,T.RedFormat,T.FloatType);
  texture.needsUpdate=true;
  return texture;
}
export function nearestCoast(x:number,z:number,out?:T.Vector4,info?:T.Vector4){
  let distance=Infinity,index=-1;
  for(let i=0;i<shores.length;i++){
    const d=i===voyageMaps.length?northDistance(x,z):coastMargin(voyageMaps[i],x,z);
    if(Math.abs(d)<Math.abs(distance)){distance=d;index=i;}
  }
  if(out&&info){
    out.w=0;info.z=0;
    if(index>=0&&Math.abs(distance)<650){
      const s=shores[index];
      out.set(s.center[0],s.center[1],s.yaw,s.shore.length);
      info.set((index+.5)/shores.length,1/width,s.id==='cliff-house'?2:s.id==='crystal-palace'?1:0,1);
    }
  }
  return distance;
}
function northDistance(x:number,z:number){
  z-=north.z;
  const p=(Math.atan2(z,x)/(2*Math.PI)+1)%1*north.shore.length,i=Math.floor(p);
  return Math.hypot(x,z)-T.MathUtils.lerp(north.shore[i],north.shore[(i+1)%north.shore.length],p-i);
}
export const COAST_GLSL=`
uniform vec4 uFixedCoast,uCoastRow;
uniform sampler2D tFixedCoast;
float fixedShore(vec2 p){
  if(uFixedCoast.w<1.)return 10000.;
  vec2 v=p-uFixedCoast.xy;
  float n=uFixedCoast.w;
  float a=fract((atan(v.y,v.x)+uFixedCoast.z)*.15915494309+1.)*n;
  float i=floor(a);
  float r0=texture2D(tFixedCoast,vec2((i+.5)*uCoastRow.y,uCoastRow.x)).r;
  float r1=texture2D(tFixedCoast,vec2((mod(i+1.,n)+.5)*uCoastRow.y,uCoastRow.x)).r;
  return length(v)-mix(r0,r1,fract(a));
}
`;
