import * as T from 'three';

import {SEA_LEVEL} from '../../layout';
import placement from './placement.json';

const palette=[
  0xdad0b5,0xb9afa1,0xe7d8c1,0xd7ac51,0x817e70,0x556d64,0x3f5c5c,0x735740,
  0x75817b,0xd6cab0,0x777961,0x73b7a9,0xb59a77,0xc0b297,0xcfbfa6,0x908c7a,
  0x7cc0c5,0x417e85,0xa33d31,0x72503f,0x43675d,0xc59b46,0xc1a051,0x537a62,
  0x505b65,0x745449,0xe6dcc7,0xa29d8b,0x7a674d,0xb3aaa0,0x628883,0x899c6c
].map(c=>new T.Color(c));
// Linear material colours from the source G-buffer.
for(const [id,r,g,b] of [[18,.39,.047,.025],[19,.12,.048,.021],[20,.035,.18,.16],[21,.68,.37,.09],[22,.72,.32,.048],[23,.052,.15,.135],[24,.116,.145,.155],[26,.65,.61,.51],[27,.4,.405,.385]])palette[id].setRGB(r,g,b);
const water=new T.Color(0x5b9696),leaf=new T.Color(0xffffff) ;
export async function bytes(name:string,signal:AbortSignal){
  const response=await fetch(new URL('ocean/cangque/'+name+'.gz',document.baseURI),{signal});
  if(!response.ok||!response.body)throw Error('沧阙岛资源 '+name+' '+response.status);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
/** Each region shares one HTTP request; individual cells are inflated only on approach. */
export class RegionStore{
  private regions=new Map<string,Promise<{raw:ArrayBuffer;start:number;index:Record<string,[number,number]>}>>();
  async cell(prefix:string,id:string,signal:AbortSignal){
    const [ix,iz]=id.split('_').map(Number),key=Math.floor(ix/5)+'_'+Math.floor(iz/5);
    let region=this.regions.get(key);
    if(!region){
      region=(async()=>{
        const url=new URL('ocean/cangque/r'+key+'.pack',document.baseURI);
        const res=await fetch(url,{signal});if(!res.ok)throw Error('沧阙岛资源 '+url.pathname+' '+res.status);
        const raw=await res.arrayBuffer(),length=new DataView(raw).getUint32(0,true);
        return {raw,start:4+length,index:JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,length)))};
      })();
      region.catch(()=>{if(this.regions.get(key)===region)this.regions.delete(key);});
    }
    this.regions.delete(key);this.regions.set(key,region);
    if(this.regions.size>16)this.regions.delete(this.regions.keys().next().value!);
    const {raw,start,index}=await region,[off,n]=index[prefix+id];
    return new Response(new Blob([new Uint8Array(raw,start+off,n)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  clear(){this.regions.clear();}
}
export async function data<T>(name:string,signal:AbortSignal):Promise<T>{
  return JSON.parse(new TextDecoder().decode(await bytes(name,signal)));
}
export function modelGeometry(buffer:ArrayBuffer,kind:number){
  const [count,nIndices]=new Uint32Array(buffer,0,2),f=new Float32Array(buffer,8,count*5);
  const s=new Int8Array(buffer,8,count*20),u=new Uint8Array(buffer,8,count*20);
  const pos=new Float32Array(count*3),normal=new Int8Array(count*3),color=new Uint8Array(count*3);
  const mat=new Uint8Array(count*4);
  for(let i=0;i<count;i++){
    const k=i*20,id=u[k+16],p=i*3;
    pos[p]=f[i*5];pos[p+1]=f[i*5+1];pos[p+2]=f[i*5+2];
    normal.set(s.subarray(k+12,k+15),p);
    const c=kind===4?water:palette[id]??leaf;
    mat.set(u.subarray(k+16,k+20),i*4);
    const ao=Math.max(.5,s[k+15]/127);
    color[p]=255*c.r*ao;color[p+1]=255*c.g*ao;color[p+2]=255*c.b*ao;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.BufferAttribute(normal,3,true));
  geo.setAttribute('color',new T.BufferAttribute(color,3,true));
  geo.setAttribute('sourceMat',new T.BufferAttribute(mat,4,true));
  geo.setIndex(new T.BufferAttribute(new Uint32Array(buffer,8+count*20,nIndices),1));return geo;
}
export function groundGeometry(x:number,z:number,n:number,h:Float32Array,mask:Uint8Array,soil:Uint8Array){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],c=new T.Color();
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*n+i,px=x+i*128/(n-1),pz=z+j*128/(n-1);
    positions.push(px,h[k]+SEA_LEVEL,pz+placement.z);
    c.setRGB(soil[k*3]/255,soil[k*3+1]/255,soil[k*3+2]/255,T.SRGBColorSpace);colors.push(c.r,c.g,c.b);
    if(i<n-1&&j<n-1 && !(Math.abs(px+64/(n-1))<374 && Math.abs(pz+64/(n-1))<370))
      indices.push(k,k+n,k+1,k+1,k+n,k+n+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mat=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){mat[i*4]=10;mat[i*4+3]=mask[i];}
  geo.setAttribute('sourceMat',new T.BufferAttribute(mat,4,true));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
}

