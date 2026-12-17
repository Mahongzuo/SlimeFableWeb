import type {GroundSurface} from '../../slime/world';
import {BASE,SIZE,landShading,type Tile} from './field';

// The sand mesh is much coarser than the local snow. Interpolate its smooth
// normals across the snow instead of lighting each 2 m sand facet separately.
export const sandNormals=new WeakMap<GroundSurface,ArrayLike<number>>();
export function shadeSand(tile:Tile,surfaces:GroundSurface[]){
  const x=tile.x*SIZE,z=tile.z*SIZE;
  for(const surface of surfaces){
    const normals=sandNormals.get(surface),{min,max,grid}=surface;
    if(!normals||!grid||x<min[0]||z<min[1]||x+SIZE>max[0]||z+SIZE>max[1])continue;
    const n=tile.floor.length,w=grid.width,land=new Uint8Array(n),nx=new Float32Array(n),nz=new Float32Array(n);
    for(let i=0;i<n;i++){
      const u=(x+(i%(BASE+1))*SIZE/BASE-min[0])*(w-1)/(max[0]-min[0]);
      const v=(z+Math.floor(i/(BASE+1))*SIZE/BASE-min[1])*(grid.height-1)/(max[1]-min[1]);
      const a=Math.min(w-2,Math.floor(u)),b=Math.min(grid.height-2,Math.floor(v)),k=b*w+a;
      const dx=u-a,dz=v-b,h=grid.values;
      // Keep rocks and platforms above the sand separate.
      const y=(h[k]*(1-dx)+h[k+1]*dx)*(1-dz)+(h[k+w]*(1-dx)+h[k+w+1]*dx)*dz;
      if(Math.abs(tile.floor[i]-y)>.001)continue;
      const sample=(j:number)=>dx+dz<=1?
        normals[j]*(1-dx-dz)+normals[j+3]*dx+normals[j+w*3]*dz:
        normals[j+(w+1)*3]*(dx+dz-1)+normals[j+3]*(1-dz)+normals[j+w*3]*(1-dx);
      const up=Math.max(.1,sample(k*3+1));
      land[i]=1;nx[i]=sample(k*3)/up;nz[i]=sample(k*3+2)/up;
    }
    landShading.set(tile,{land,nx,nz});
    return;
  }
}

// Home has one deformable window. Outside it, the ground and grass shaders
// represent undisturbed snow without allocating more tiles or worker data.
export const homeSnowEye = {value: new Float32Array(3)};
// Offshore meadows can be streamed while Home is still in the scene.
export const islandSnowEye = {value: new Float32Array(3)};
export const islandGrassDepth = {value:0};
export const snowWindowGLSL = `
  uniform vec3 snowEye;
  float snowWindow(vec2 p){
    return 1.-smoothstep(snowEye.z-3.,snowEye.z,distance(p,snowEye.xy));
  }`;

// Snow hides the soil well before reaching full depth. Thin patches retreat
// in world space, so their edges stay put as the player crosses a tile.
export const groundSnowGLSL = `
  const vec3 powderColor=vec3(.715,.84,.978);
  float snowNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec4 a=fract((i.x+vec4(0.,1.,0.,1.))*.1031);
    vec4 b=fract((i.y+vec4(0.,0.,1.,1.))*.11369);
    vec4 h=fract((a+b+19.19)*(a*b+3.71));
    return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
  }
  float groundSnow(vec2 p,float cover){
    if(cover>=.20)return 1.;
    if(cover<=.005)return 0.;
    float drift=.65*snowNoise(p*.39)+.35*snowNoise(mat2(1.73,1.36,-1.36,1.73)*p);
    return smoothstep(.005,.105,cover-.095*drift);
  }`;
