import * as T from 'three';
import {RNG} from './procgen/math';

// Positions in metres. The same footprints drive the planting and shade in
// the original ground material. Keep the gaps between drifts open for paths.
export const screens=[
  [20.6,12.2,-1.13,3.75],[21.45,17.3,-Math.PI/2,4.35],[20.45,22.6,-1.99,3.6],
] as const;
export const planters=[
  [2.2,11.3,3.45,1.5],[2.2,23.6,2.7,1.1],[22.7,12.8,2.3,1.1],[22.4,29.5,2.5,1.1],
] as const;

export type PlantKind='blue'|'lilac'|'ivory'|'fern'|'stone';
export type Plant={kind:PlantKind;x:number;z:number;size:number;yaw:number;raised:boolean};
export function gardenSpots(){
  const rand=RNG(5917), out:Plant[]=[];
  function place(kind:PlantKind,x:number,z:number,size:number,raised=false){
    out.push({kind,x,z,size,yaw:rand()*Math.PI*2,raised});
  }
  for(const [i,[x,z,w,d]] of planters.entries()){
    for(let j=0;j<5;j++){
      const u=(j-2)*.19;
      place(j===1?'ivory':i%2?'blue':'lilac',x+w*u,z+.09*Math.sin(4*j),(.61+.15*Math.cos(j*2+i))*d,true);
      place('fern',x+w*u,z+d*(j%2 ? .28:-.28),.42*d,true);
      place('fern',x+w*(u+.026),z+d*(j%2 ? -.31 : .31),(.19+.10*rand())*d,true);
      place('stone',x+w*(u-.027),z+d*(j%2 ? -.29 : .29),(.16+.12*rand())*d,true);
    }
  }
  function drift(x:number,z:number,yaw:number,span:number,size:number,tone:PlantKind){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const local=(kind:PlantKind,u:number,v:number,r:number)=>
      place(kind,x+u*c-v*s,z+u*s+v*c,r);
    for(let i=0;i<7;i++){
      const t=i/6, u=(t-.5)*span, v=(.18*Math.sin(t*6)+.17*(rand()-.5))*size;
      const r=size*(.46+.55*Math.sin(Math.PI*t))*(.82+.27*rand());
      local(i===0||i===6?'fern':i===2?'ivory':tone,u,v,r);
      local('fern',u+.12,v+size*(.32+.15*rand()),r*.62);
      if(i%2===0)local('stone',u-.13,v+size*.34,r*(.46+.32*rand()));
    }
  }
  // Leave the moon windows, gaps between walls and the backs of the doors clear.
  for(const [i,[x,z,yaw,w]] of screens.entries()){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(const side of [-1,1]){
      const u=side*w*.28,v=-.54;
      drift(x+u*c+v*s,z-u*s+v*c,-yaw,w*.36,.78,i===1?'blue':'lilac');
      place('fern',x+u*c+.37*s,z-u*s+.37*c,.56);
    }
  }
  // Willow feet and the two banks of the walk from the court into the park.
  drift(-.55,25.67,.48,3.0,.85,'blue');
  drift(24.64,28.6,1.8,2.6,.86,'ivory');
  drift(24.95,12.6,1.05,2.3,.72,'blue');
  drift(25.3,22.85,1.68,2.1,.73,'fern');
  drift(4.92,29.72,.92,3.4,.83,'lilac');
  drift(14.13,32.35,.72,3.2,.82,'blue');
  // Flank the cottage entrance, with a clear opening across its full width.
  drift(-25.85,23.94,0,4.95,.94,'blue');
  drift(-16.16,23.97,Math.PI,4.75,.85,'lilac');
  drift(-12.1,18.2,1.55,3.15,.73,'fern');
  // Windmill hill. Stagger small outcrops to reveal the stairs from below.
  for(const [x,z,r] of [[15.1,57.6,1.26],[16.1,57.2,.83],[14.3,57.9,.68],
    [23.8,57.2,.96],[24.55,57.7,.58]] as const)place('stone',x,z,r);
  drift(15.18,57.48,-.45,4.3,1.04,'ivory');
  drift(23.94,57.24,.48,3.4,.97,'fern');
  return out;
}

const N=512;
let cached:T.DataTexture|undefined;
export function borderShade(){
  if(cached)return cached;
  // One channel, 12.5 cm per texel, zero at the perimeter. +V follows +Z.
  const pixels=new Uint8Array(N*N);
  const stamp=(x:number,z:number,r:number)=>{
    const cx=(x+32)*8-.5,cy=(z-2)*8-.5,rad=r*8;
    for(let j=Math.max(0,Math.floor(cy-rad));j<=Math.min(N-1,cy+rad);j++)
      for(let i=Math.max(0,Math.floor(cx-rad));i<=Math.min(N-1,cx+rad);i++){
        const f=Math.max(0,1-((i-cx)**2+(j-cy)**2)/(rad*rad));
        pixels[j*N+i]=Math.max(pixels[j*N+i],Math.round(255*f*f));
      }
  };
  for(const p of gardenSpots())stamp(p.x,p.z,p.size*.92+.22);
  for(const [x,z,yaw,w] of screens)for(let u=-w/2;u<=w/2;u+=.14)
    stamp(x+u*Math.cos(yaw),z-u*Math.sin(yaw),.64);
  for(const [x,z,w,d] of planters)for(let u=-w/2;u<=w/2;u+=.16)
    stamp(x+u,z,d*.78);
  for(const [x,z] of [[-.4,25.5],[24.8,12.2],[24.7,28.8],[25.4,17.2],[25.4,23.3]])stamp(x,z,1.45);
  cached=new T.DataTexture(pixels,N,N,T.RedFormat);
  cached.magFilter=T.LinearFilter;cached.minFilter=T.LinearMipmapLinearFilter;
  cached.generateMipmaps=true;cached.needsUpdate=true;
  return cached;
}
