import type {Preset} from '../../game/graphics';

export const weatherBudget = {
  low:    {tier:0, snow:1200, rain:700,  far:0},
  medium: {tier:1, snow:2400, rain:1350, far:.23},
  high:   {tier:2, snow:5000, rain:2600, far:.32},
  ultra:  {tier:3, snow:8000, rain:4000, far:.38},
} as const satisfies Record<Preset,object>;

// Each prefix has the same spatial distribution, including during a front change.
export function seeds(count:number) {
  let state=379;
  const data=new Float32Array(count*4);
  for(let i=0;i<data.length;i++)data[i]=(state=state*16807%2147483647)/2147483647;
  return data;
}

export const gridSize=24, step=1.25;
export type Surface=(x:number,z:number)=>number;
// React before the engine's 180-frame auto quality window. Manual presets stay fixed.
export class WeatherLoad {
  level=0;
  private elapsed=0;
  private frames=0;
  sample(dt:number,auto:boolean){
    if(!auto){this.frames=this.elapsed=this.level=0;return 0}
    if(dt<=0||dt>.25)return this.level;
    this.elapsed+=dt;
    if(++this.frames>=48){
      const average=this.elapsed/this.frames;
      this.level=Math.max(0,Math.min(3,this.level+(average>.026?1:average<.019?-1:0)));
      this.elapsed=this.frames=0;
    }
    return this.level;
  }
}
// Toroidal CPU cache. Upload a single R32F tile. Reuse valid columns when walking,
// refresh moving roofs and waves a few rows at a time, never query per snowflake.
export class Shelter {
  readonly data=new Float32Array(gridSize*gridSize).fill(-10000);
  x=Infinity; z=Infinity;
  private row=0;
  private last=-1;
  update(x:number,z:number,time:number,surface:Surface,reset=false){
    const left=Math.floor(x/step)-gridSize/2,top=Math.floor(z/step)-gridSize/2;
    if(!reset&&left===this.x&&top===this.z&&time-this.last<.085)return false;
    const refresh=time-this.last>=.085;
    for(let j=top;j<top+gridSize;j++){
      const row=(j%gridSize+gridSize)%gridSize;
      const stale=reset||j<this.z||j>=this.z+gridSize||refresh&&Math.floor(row/3)===this.row;
      for(let i=left;i<left+gridSize;i++){
        if(!stale&&i>=this.x&&i<this.x+gridSize)continue;
        const h=surface((i+.5)*step,(j+.5)*step);
        this.data[row*gridSize+(i%gridSize+gridSize)%gridSize]=Number.isFinite(h)?h:-10000;
      }
    }
    if(refresh){this.row=(this.row+1)%(gridSize/3);this.last=time}
    this.x=left;this.z=top;
    return true;
  }
}
