import type { IslandMagicPlant, IslandMagicSite } from '../../magic/contracts';
import { inside } from '../core/catalog';
import type { Terrain } from '../collision/terrain';

type Run = {
  sorted: Float32Array;
  sig: number;
  cells: {cx:number;cz:number;start:number;n:number}[];
};
type Index = {run: Run; size:number; buckets:Map<number,Run['cells'][number]>};
type Species = {name:string; height:number; levels:Index[]};
type Slot = {run:Run; offset:number};
export function family(name:string) {
  if (/^maple/.test(name)) return 1;
  if (/^cherry/.test(name)) return 2;
  if (/^(bamboo|cedar|fir|spruce|pine|cypress|juniper|pinyon|redwood)/.test(name)) return 3;
  if (/^(palm|coconut|datepalm|tropic|jungle|acacia|agave|cactus|emergent|eucalypt|mango|mangrove|olive|drybush)/.test(name)) return 4;
  return /^(crop|reed|fern|lavender|flowers|lupin|tuft|tallgrass|scrub|bush)/.test(name)?5:0;
}
// The fourth tint lane is unused on vegetation. A float represents all 19 bits exactly.
export function plantCode(group:number,burn:number,frost:number) {
  return group*65536+Math.round(255*burn)*256+Math.round(255*frost);
}
const cell=(x:number, size:number)=>Math.floor((x+4096)/size);
const key=(i:number,j:number)=>8192*i+j;
const discs = new WeakMap<object,Species[]>();
function indexDisc(stage:any){
  let species=discs.get(stage);
  if(species)return species;
  species=[];
  for(const [name,set] of stage.world.sets){
    const first=set.levels[0];
    if(!first?.vegetation||!first.run)continue;
    const code=plantCode(family(name),0,0);
    const levels:Index[]=[];
    for(const level of set.levels){
      const run:Run=level.run, size=level.cell, buckets:Index['buckets']=new Map();
      for(const chunk of run.cells)buckets.set(key(cell(chunk.cx,size),cell(chunk.cz,size)),chunk);
      for(let k=11;k<run.sorted.length;k+=12)run.sorted[k]=code;
      run.sig=-1;
      levels.push({run,size,buckets});
    }
    species.push({name,height:first.size,levels});
  }
  discs.set(stage,species);
  return species;
}
export class AtlasPlants implements IslandMagicSite {
  readonly species:Species[];
  private slots=new Map<string,Slot[]>();
  readonly c:number;
  readonly s:number;
  constructor(readonly t:Terrain){
    this.species=indexDisc(t.stage);
    const {c,s}=t.stage.world.ctx[t.r.i];this.c=c;this.s=s;
  }
  bed(x:number,z:number){return inside(this.t.r,x,z)?this.t.height(x,z):undefined}
  waterLevel(x:number,z:number){return this.t.water(x,z)}
  soilCover(x:number,z:number){
    const {t,c,s}=this;
    if(!inside(t.r,x,z))return 0;
    const scale=4096/(t.r.n===5?7168:4480);
    const i=Math.floor((c*x+s*z)*scale+2048),j=Math.floor((-s*x+c*z)*scale+2048);
    const mask=t.stage.world.terrain.grass;
    const value=mask?.[i+j*4096]??0;
    return Math.min(1,value/(mask?.BYTES_PER_ELEMENT===1?255:1)*1.8);
  }
  plantsNear(x:number,z:number,radius:number){
    const {c,s}=this, X=c*x+s*z,Z=-s*x+c*z;
    const result:IslandMagicPlant[]=[];
    for(const {name,height,levels} of this.species){
      const {size,run,buckets}=levels[0],a=run.sorted,d=radius+2;
      for(let i=cell(X-d,size);i<=cell(X+d,size);i++)
      for(let j=cell(Z-d,size);j<=cell(Z+d,size);j++){
        const chunk=buckets.get(key(i,j));if(!chunk)continue;
        for(let k=chunk.start*12;k<(chunk.start+chunk.n)*12;k+=12){
          const u=a[k],v=a[k+2],h=Math.max(.25,height*a[k+5]);
          const r=Math.min(2,Math.max(.25,h*.21));
          if(Math.abs(u-X)>d||Math.abs(v-Z)>d||Math.hypot(u-X,v-Z)>radius+r)continue;
          const px=c*u-s*v,pz=s*u+c*v;
          if(!inside(this.t.r,px,pz))continue;
          const id=[this.t.r.id,name,u,a[k+1],v].join('|');
          if(!this.slots.has(id)&&radius<=10){
            const slots=[{run,offset:k+11}];
            for(let l=1;l<levels.length;l++){
              const other=levels[l],b=other.run.sorted;
              const block=other.buckets.get(key(cell(u,other.size),cell(v,other.size)));
              if(!block)continue;
              for(let n=block.start*12;n<(block.start+block.n)*12;n+=12)
                if(b[n]===u&&b[n+2]===v&&b[n+1]===a[k+1]){slots.push({run:other.run,offset:n+11});break}
            }
            this.slots.set(id,slots);
          }
          result.push({id,x:px,y:a[k+1],z:pz,height:h,radius:r});
        }
      }
    }
    return result;
  }
  paintPlant(id:string,burn:number,frost:number){
    const slots=this.slots.get(id);if(!slots)return;
    for(const {run,offset} of slots){
      const next=plantCode(Math.floor(run.sorted[offset]/65536),burn,frost);
      if(run.sorted[offset]!==next){run.sorted[offset]=next;run.sig=-1}
    }
  }
}
