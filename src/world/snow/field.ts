import type { Deposit } from '../../slime/contact';

// The worker only needs the immutable substrate and signed compaction cells.
// Matches the diagonal used by the visible triangle mesh. Coordinates in metres.
export const SIZE=3, BASE=12, FINE=60;
export type Tile={x:number;z:number;floor:Float32Array;depth:Float32Array;pressure?:Int8Array};
// Render-only samples stay on the main thread when sending pressure to the worker.
export const landShading=new WeakMap<Tile,{land:Uint8Array;nx:Float32Array;nz:Float32Array}>();
export type SnowField={cover:number;tiles:Map<number,Tile>};
export type SnowDelta={cover:number;set:Tile[];remove:number[];reset:boolean};
export const key=(i:number,j:number)=>i+65536*j;
export const clamp=(x:number)=>Math.min(1,Math.max(0,x));
export function applyDelta(old:SnowField|undefined,d:SnowDelta){
  if(!d.cover)return undefined;
  const field=old&&!d.reset?old:{cover:d.cover,tiles:new Map<number,Tile>()};
  field.cover=d.cover;
  for(const id of d.remove)field.tiles.delete(id);
  for(const tile of d.set)field.tiles.set(key(tile.x,tile.z),tile);
  return field;
}
export function interpolate(a:Float32Array|Int8Array|Uint8Array,n:number,x:number,z:number){
  const u=clamp(x)*n,v=clamp(z)*n,i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v));
  const k=i+j*(n+1),dx=u-i,dz=v-j;
  return dx+dz<=1?a[k]*(1-dx-dz)+a[k+1]*dx+a[k+n+1]*dz:
    a[k+n+2]*(dx+dz-1)+a[k+1]*(1-dz)+a[k+n+1]*(1-dx);
}
export function snowAt(field:SnowField,x:number,z:number,y:number){
  const i=Math.floor(x/SIZE),j=Math.floor(z/SIZE),tile=field.tiles.get(key(i,j));
  if(!tile)return 0;
  const u=x/SIZE-i,v=z/SIZE-j;
  if(Math.abs(interpolate(tile.floor,BASE,u,v)-y)>.105)return 0;
  const factor=tile.pressure?1-interpolate(tile.pressure,FINE,u,v)*.01:1;
  return field.cover*interpolate(tile.depth,BASE,u,v)*factor;
}

export type Track={pressure:Int8Array;last:Float32Array;peak:Int8Array;expires:number};
export function fresh():Track{
  const count=(FINE+1)**2;
  return {pressure:new Int8Array(count),last:new Float32Array(count).fill(-100),peak:new Int8Array(count),expires:0};
}
export function recover(track:Track,time:number){
  let changed=false;
  for(let i=0;i<track.pressure.length;i++){
    if(!track.pressure[i])continue;
    const p=Math.round(track.peak[i]*clamp(1-(time-track.last[i])/72));
    if(p!==track.pressure[i]){track.pressure[i]=p;changed=true;}
  }
  return changed;
}
export interface Impression {x:number;z:number;body:Deposit;impact:number;turn:number;dx:number;dz:number;settle?:number}
export function imprint(tile:Tile,t:Track,s:Impression,now:number){
  const {x,z,body,dx,dz,turn,impact}=s;
  const cx=(x-tile.x*SIZE)*20,cz=(z-tile.z*SIZE)*20,reach=(body.radius+.24)*20;
  const hi=Math.min(FINE,Math.ceil(cx+reach)),end=Math.min(FINE,Math.ceil(cz+reach));
  let changed=false;
  for(let j=Math.max(0,Math.floor(cz-reach));j<=end;j++){
    for(let i=Math.max(0,Math.floor(cx-reach));i<=hi;i++){
      const a=(i-cx)*.05,b=(j-cz)*.05,r=Math.sqrt(a*a+b*b);
      if(r>body.radius+.24)continue;
      const bin=Math.floor(Math.atan2(b,a)*16/Math.PI+32)%32;
      const radius=Math.max(.07,body.contour[bin]),edge=r-radius;
      if(edge>.22||Math.abs(interpolate(tile.floor,BASE,i/FINE,j/FINE)-body.center[1])>.32)continue;
      const k=i+j*(FINE+1),old=t.pressure[k],age=now-t.last[k];
      let p=old;
      if(edge<.06){
        const falloff=clamp((.06-edge)/Math.min(.19,radius+.045));
        const target=(64-16*clamp((body.radius-.52)*2)+impact*21+(s.settle??0))*falloff;
        const repeat=age>.65&&old>0?Math.min(90,old+23*falloff):0;
        p=Math.round(Math.max(old,repeat,target));
      }else if(old<=0){
        const side=(a*dz-b*dx)/(r+.001);
        p=Math.min(old,-Math.round((14+impact*6+turn*side*6)*Math.sin(Math.PI*(edge-.06)/.16)));
      }
      if(p!==old){t.pressure[k]=p;changed=true;}
      if(p!==0){t.last[k]=now;t.peak[k]=p;t.expires=now+72;}
    }
  }
  return changed;
}
// One stroke per contact id, never bridge a teleport, a jump or a change of storey.
export function sweep(prev:Deposit|undefined,d:Deposit,impact:number,turn:number,emit:(p:Impression)=>void){
  const [x,y,z]=d.center;
  let dx=prev?x-prev.center[0]:0,dz=prev?z-prev.center[2]:0;
  if(prev&&(Math.hypot(dx,dz)>2.4||Math.abs(prev.center[1]-y)>.46))dx=dz=0;
  const len=Math.hypot(dx,dz),n=Math.max(1,Math.ceil(len/.075));
  for(let i=1;i<=n;i++)emit({x:x-dx*(1-i/n),z:z-dz*(1-i/n),body:d,impact,turn,dx:dx/(len||1),dz:dz/(len||1)});
}

// An individual contact is smaller and shallower than the slime's continuous trail.
export function pawPrint(tile:Tile,track:Track,x:number,z:number,dx:number,dz:number,r:number,time:number){
  const scale=FINE/SIZE,cx=(x-tile.x*SIZE)*scale,cz=(z-tile.z*SIZE)*scale,reach=r*1.3*scale;
  let changed=false;
  for(let j=Math.max(0,Math.ceil(cz-reach));j<=Math.min(FINE,cz+reach);j++){
    for(let i=Math.max(0,Math.ceil(cx-reach));i<=Math.min(FINE,cx+reach);i++){
      const a=(i-cx)/(r*scale),b=(j-cz)/(r*scale);
      const d2=((a*dx+b*dz)/1.3)**2+(a*dz-b*dx)**2;
      if(d2>=1||interpolate(tile.depth,BASE,i/FINE,j/FINE)<.004)continue;
      const k=i+j*(FINE+1),value=Math.round((12+230*r)*clamp(1-d2)**1.25);
      if(value<=track.pressure[k])continue;
      track.pressure[k]=track.peak[k]=value;track.last[k]=time;
      track.expires=time+72;changed=true;
    }
  }
  return changed;
}
