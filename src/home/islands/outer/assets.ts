import {surfaceFamily} from './source-materials';
import {modelGeometry} from '../cangque/graphics';
import {BufferAttribute,type BufferGeometry} from 'three';

type Pack={raw:ArrayBuffer;start:number;index:Record<string,[number,number]>};
export class IslandAssets{
 private packs=new Map<string,Promise<Pack>>();
 private models=new Map<string,Promise<BufferGeometry>>();
 constructor(private id:string,private signal:AbortSignal){}
 private async fetch(name:string){
   const r=await fetch(new URL('ocean/'+this.id+'/'+name,document.baseURI),{signal:this.signal});
   if(!r.ok)throw Error(this.id+' '+name+' '+r.status);return r;
 }
 async read(name:string){
   const cell=/^[bgdl](-?\d+)_(-?\d+)$/.exec(name),model=/^[mf](\d+)$/.exec(name),plant=/^(high|middle)(\d+)$/.exec(name);
   const key=cell?'r'+Math.floor(+cell[1]/4)+'_'+Math.floor(+cell[2]/4):model?'models'+Math.floor(+model[1]/6):plant?'foliage-'+plant[1]:undefined;
   let stream:ReadableStream<Uint8Array>;
   if(key){
     let job=this.packs.get(key);
     if(!job){
       job=this.fetch(key+'.pack').then(async res=>{
        const raw=await res.arrayBuffer(),n=new DataView(raw).getUint32(0,true);
        return {raw,start:4+n,index:JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n)))};
       });this.packs.set(key,job);job.catch(()=>{if(this.packs.get(key)===job)this.packs.delete(key);});
       if(this.packs.size>36)this.packs.delete(this.packs.keys().next().value!);
     }
     const {raw,index,start}=await job,range=index[plant?plant[2]:name];
     if(!range)throw Error(this.id+' missing '+name);
     const [off,len]=range;
     stream=new Blob([new Uint8Array(raw,start+off,len)]).stream();
   }else stream=(await this.fetch(name+'.gz')).body!;
   return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 }
 async json<T>(name:string):Promise<T>{return JSON.parse(new TextDecoder().decode(await this.read(name)));}
 geometry(t:number,kind:number,far:boolean,detail?:'high'|'middle'){
   const name=(detail??(far?'f':'m'))+t;let job=this.models.get(name);
   if(!job){
    job=this.read(name).then(b=>{this.signal.throwIfAborted();const geo=modelGeometry(b,kind);
      const bytes=new Int8Array(b,8),ao=new Uint8Array(geo.getAttribute('position').count);
      for(let i=0;i<ao.length;i++)ao[i]=Math.round(255*Math.max(0,bytes[i*20+15]/127));
      geo.setAttribute('sourceAO',new BufferAttribute(ao,1,true));
      if(kind===0){
        const attr=geo.getAttribute('sourceMat'),index=geo.index!,buckets:number[][]=Array.from({length:8},()=>[]);
        for(let j=0;j<index.count;j+=3){const vertex=index.getX(j),family=surfaceFamily(Math.round(attr.getX(vertex)*255),this.id==='atlantis');
          buckets[family].push(vertex,index.getX(j+1),index.getX(j+2));}
        let start=0;
        for(let family=0;family<buckets.length;family++){
          const bucket=buckets[family];if(!bucket.length)continue;
          index.array.set(bucket,start);geo.addGroup(start,bucket.length,family);start+=bucket.length;
        }
      }
      return geo;});this.models.set(name,job);
    job.catch(()=>{if(this.models.get(name)===job)this.models.delete(name);});
   }return job;
 }
 clear(){for(const g of this.models.values())g.then(geo=>geo.dispose(),()=>{});this.models.clear();this.packs.clear();}
}

