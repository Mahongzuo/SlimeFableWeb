import * as T from 'three';
import {MEADOW_WIND_GLSL} from './meadow-motion';
import {meadowPalette} from './meadow-palette';
import {turfGLSL} from './meadow-lod.js';
import type {MeadowSurface} from './meadow-field';
import {surfaceClimate} from '../climate-material';

const size=1024, span=size/2;
type Tile={x:number,z:number,n:number,cover:Uint8Array};
/** One half-metre coverage window shared across all terrain materials. Copy only
 * when the stack of fields, a footprint, or the snapped window has changed. */
export class GroundMeadow {
  readonly pixels=new Uint8Array(size*size);
  readonly texture=new T.DataTexture(this.pixels,size,size,T.RedFormat);
  readonly origin=new T.Vector2(Infinity,Infinity);
  private tiles=new Set<Tile>();
  private versions=new Map<MeadowSurface,number>();
  dirty=true;
  constructor(){
    this.texture.minFilter=this.texture.magFilter=T.LinearFilter;
    this.texture.needsUpdate=true;
  }
  // Outlying city ground streams farther than its blade batches.
  tile(x:number,z:number,n:number,cover:Uint8Array){
    const t={x,z,n,cover};
    this.tiles.add(t);this.dirty=true;
    return ()=>{this.tiles.delete(t);this.dirty=true;};
  }
  sync(x:number,z:number,fields:readonly {surface:MeadowSurface}[],lots:Map<string,{surface:MeadowSurface}>){
    const ox=Math.round(x/128)*128-span/2,oz=Math.round(z/128)*128-span/2;
    if(!this.dirty&&this.origin.x===ox&&this.origin.y===oz&&this.versions.size===fields.length+lots.size){
      for(const f of fields)if(this.versions.get(f.surface)!==f.surface.texture.version){this.dirty=true;break;}
      for(const f of lots.values())if(this.versions.get(f.surface)!==f.surface.texture.version){this.dirty=true;break;}
      if(!this.dirty)return;
    }
    this.dirty=false;this.versions.clear();this.origin.set(ox,oz);
    const dst=this.pixels;dst.fill(0);
    for(const t of this.tiles){
      const a=(t.x-ox)*2,b=(t.z-oz)*2,scale=(t.n-1)/256;
      for(let j=Math.max(0,-b);j<Math.min(256,size-b);j++){
        const row=Math.round(j*scale)*t.n,base=(b+j)*size+a;
        for(let i=Math.max(0,-a);i<Math.min(256,size-a);i++)dst[base+i]=t.cover[row+Math.round(i*scale)];
      }
    }
    const stamp=({surface:s}:{surface:MeadowSurface})=>{
      this.versions.set(s,s.texture.version);
      const a=Math.round((s.area.min[0]-ox)*2),b=Math.round((s.area.min[1]-oz)*2);
      if(a>=size||b>=size||a+s.width<=0||b+s.height<=0)return;
      for(let j=Math.max(0,-b);j<Math.min(s.height-1,size-b);j++){
        const base=(j+b)*size+a;
        for(let i=Math.max(0,-a);i<Math.min(s.width-1,size-a);i++){
          const k=(j*s.width+i)*4;
          dst[base+i]=Math.max(dst[base+i],Math.round(255*s.data[k+1]*s.data[k+3]));
        }
      }
    };
    fields.forEach(stamp);lots.forEach(stamp);
    this.texture.needsUpdate=true;
  }
}

export function groundUniforms(ctx:any){
  const field:GroundMeadow=ctx.grassField.groundMask;
  return {uSod:{value:field.texture},uSodOrigin:{value:field.origin},uMeadowPhase:ctx.U.uMeadowPhase,
    uMeadowWind:ctx.U.uMeadowWind,uSodSnow:surfaceClimate.snow,uSodSeason:surfaceClimate.season,
    uSodWet:surfaceClimate.wet,uSodQuality:ctx.U.uGrassDensity};
}
export const sodLookup=`
uniform sampler2D uSod;
uniform vec2 uSodOrigin;
float sodAt(vec2 p){
  vec2 uv=(p-uSodOrigin+.25)/512.;
  vec2 edge=min(uv,1.-uv);
  return texture2D(uSod,uv).r*smoothstep(0.,.10,min(edge.x,edge.y));
}
 `;
export const sodColorGLSL=meadowPalette+MEADOW_WIND_GLSL+turfGLSL+`
uniform float uSodSnow,uSodSeason,uSodWet,uSodQuality;
float sodBrush(vec2 p){
  float px=max(length(dFdx(p)),length(dFdy(p)));
  return turfBrush(p,meadowWave(p),uMeadowWind*step(.4,uSodQuality),px);
}
vec3 sodSeason(vec3 col){
  if(uSodSeason>1.5)col*=uSodSeason>2.5?vec3(.84,.95,1.01):vec3(1.12,1.04,.78);
  return col*(1.-.15*uSodWet);
}
vec3 islandSod(vec3 base,vec2 p,float weight){
  float swath=smoothstep(.13,.9,meadowBand(p)*.61+meadowBank(p)*.39);
  vec3 grass=mix(vec3(.032,.114,.025),vec3(.116,.228,.049),swath);
  return mix(base,sodSeason(grass)*sodBrush(p),.94*smoothstep(.06,.62,weight)*(1.-uSodSnow));
}
`;
export const groundGLSL=sodLookup+sodColorGLSL;
