import type {CollisionWorld} from '../../slime/world';
import {BASE,SIZE,clamp,landShading,type Tile} from './field';
import {siteInfo} from '../../home/islands/glass/sites';
import {houseRoom,HOUSE} from '../../home/ninglu-layout';
import {snowGround,underRoof} from './receivers';
import {pathDistance,WINDMILL_STAIRS} from '../map';

export type District={id:string;grass?:(x:number,z:number)=>number;land?:(x:number,z:number)=>number|undefined};
const [px,pz]=siteInfo['crystal-palace'].center,[cx,cz]=siteInfo['cliff-house'].center;
export function sheltered(id:string,x:number,z:number){
  if(id==='home'&&houseRoom(x,HOUSE.y+.16,z)!=='outside')return true;
  if(id==='crystal-palace'){
    const u=Math.abs(x-px),v=z-pz;
    return u<16&&v>=-64&&v<.3 || u>=16&&u<72&&v>-42&&v<-4 || u>=72&&u<92&&v>-43&&v<-3;
  }
  if(id==='cliff-house'){
    const u=x-cx,v=z-cz;
    return (u>-60&&u<20&&v>-28&&v<24)||(u>42&&u<82&&v>-19&&v<4);
  }
  return false;
}
function thickness(d:District,x:number,z:number,h:number,rise:number,water:number|null){
  if(h<-500||sheltered(d.id,x,z)||rise>.42||water!==null&&water>=h-.012)return 0;
  const shore=water===null?1:clamp((h-water-.012)/.23);
  const wind=Math.sin(x*1.45+z*.78+Math.sin(z*2.6)*.42)*.56+Math.sin(z*3.2-x*.68)*.29+Math.cos(x*5+z*4)*.15;
  let depth=.18;
  if(rise>.115)depth=.038;
  else if(d.id==='crystal-palace'){
    const u=Math.abs(x-px),v=z-pz;
    depth=v>67?.062:u<7.5&&v>8?(rise>.012?.046:.085):h>2.13?.086:.136;
  }else if(d.id==='cliff-house'){
    depth=z-cz>40?.063:h>2.1?.08:.154;
  }else if(d.id==='home'){
    if(Math.hypot(x-10,z-17)<9.7||pathDistance(x,z)<1.9)depth=.083;
    else if(h<.01&&z<35&&x>-32)depth=.125;
  }else if(d.id!=='sea'){
    const ground=d.land?.(x,z);
    if(ground!==undefined&&h-ground>.13)depth=water!==null||h<2?.064:.078;
    else if(d.grass)depth=.085+.101*clamp(d.grass(x,z)*3);
    else depth=rise<.002?.09:.165;
  }
  return shore*depth*(1+wind*.157);
}
// Only the highest walkable layer collects snow. Bridge supports, interior
// floors and the seabed can never read a different storey's pressure.
export function substrate(w:CollisionWorld,d:District,i:number,j:number):Tile{
  w=snowGround(w);
  const n=BASE+1,m=n+2,raw=new Float32Array(m*m);
  const tile={x:i,z:j,floor:new Float32Array(n*n),depth:new Float32Array(n*n)};
  const shading=d.id==='home'?{land:new Uint8Array(n*n),nx:new Float32Array(n*n),nz:new Float32Array(n*n)}:undefined;
  if(shading)landShading.set(tile,shading);
  for(let v=-1;v<=n;v++)for(let u=-1;u<=n;u++){
    const x=i*SIZE+u/4,z=j*SIZE+v/4;
    raw[u+1+(v+1)*m]=w.support(x,z,Infinity,true,true)??-10000;
  }
  for(let v=0;v<n;v++)for(let u=0;u<n;u++){
    const k=u+1+(v+1)*m,h=raw[k],index=u+v*n,x=i*SIZE+u/4,z=j*SIZE+v/4;
    const rise=Math.max(Math.abs(h-raw[k+1]),Math.abs(h-raw[k-1]),Math.abs(h-raw[k+m]),Math.abs(h-raw[k-m]));
    tile.floor[index]=h;
    // The native terrain is a continuous triangle mesh, even where a steep
    // hillside rises faster than a stair. Keep deck and stair edges separate.
    const land=shading&&w.terrain(x,z);
    const natural=land!=null&&Math.abs(land-h)<.001;
    if(shading&&natural){
      shading.land[index]=1;
      // The halo is identical on either side of a tile edge, including when
      // just one tile is refined for a print. Ignore vertical ledges.
      const sample=(q:number)=>Math.abs(raw[q]-h)<.35?raw[q]:h;
      shading.nx[index]=(sample(k-1)-sample(k+1))*BASE/(2*SIZE);
      shading.nz[index]=(sample(k-m)-sample(k+m))*BASE/(2*SIZE);
    }
    // The narrow treads receive a dusting in their material. Sampling the
    // risers on the 25 cm grid would leave disconnected rectangular patches.
    const stairs=WINDMILL_STAIRS;
    const tread=d.id==='home'&&!natural&&Math.abs(x-stairs.x)<1&&z>=stairs.front&&z<=stairs.landing;
    tile.depth[index]=tread||underRoof(w,x,z,h)?0:thickness(d,x,z,h,natural?0:rise,w.fluid(x,z));
  }
  return tile;
}
