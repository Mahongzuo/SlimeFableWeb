/** Share decoded clips within a context. A failed request can be retried after a short backoff. */
const caches=new WeakMap<AudioContext,Map<string,Promise<AudioBuffer|null>>>();
const decoded=new WeakMap<Promise<AudioBuffer|null>,AudioBuffer>();
export function loadRecording(ctx:AudioContext,path:string){
  let cache=caches.get(ctx);
  if(!cache){cache=new Map();caches.set(ctx,cache);}
  let pending=cache.get(path);
  if(!pending){
    pending=fetch('./audio/'+path).then(async response=>{
      if(!response.ok)throw new Error(path);
      return ctx.decodeAudioData(await response.arrayBuffer());
    }).catch(()=>{window.setTimeout(()=>cache.delete(path),4000);return null;});
    const request=pending;
    request.then(buffer=>{if(buffer)decoded.set(request,buffer);});
    cache.set(path,pending);
  }
  return pending;
}

// Repeated actions can start on the audio thread before a heavy scene update blocks JS.
export function withRecording(ctx:AudioContext,path:string,play:(buffer:AudioBuffer|null)=>void){
  const request=loadRecording(ctx,path),buffer=decoded.get(request);
  if(buffer)play(buffer);
  else void request.then(play);
}

export function playRecording(ctx:AudioContext,out:AudioNode,path:string,level:number){
  const time=performance.now();
  void loadRecording(ctx,path).then(buffer=>{
    if(!buffer||ctx.state!=='running'||document.hidden||performance.now()-time>350)return;
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=buffer;gain.gain.value=level;
    source.connect(gain).connect(out);
    source.onended=()=>{source.disconnect();gain.disconnect();};
    source.start();
  });
}

type Layer={level:number;rate:number;source?:AudioBufferSourceNode;gain?:GainNode};
export class RecordingLoops {
  private layers=new Map<string,Layer>();
  constructor(private ctx:AudioContext,private out:AudioNode,private fade=.16){}
  set(path:string,level:number,rate=1){
    const layer=this.layers.get(path),t=this.ctx.currentTime;
    if(level<.003){
      if(!layer)return;
      this.layers.delete(path);
      if(layer.source&&layer.gain){
        layer.gain.gain.setTargetAtTime(0,t,this.fade);
        layer.source.stop(t+this.fade*5);
      }
    }else if(layer){
      if(Math.abs(rate-layer.rate)>.008){
        layer.rate=rate;layer.source?.playbackRate.setTargetAtTime(rate,t,.18);
      }
      if(Math.abs(level-layer.level)<.001)return;
      layer.level=level;layer.gain?.gain.setTargetAtTime(level,t,this.fade);
    }else{
      const next:Layer={level,rate};
      this.layers.set(path,next);
      void loadRecording(this.ctx,path).then(buffer=>{
        if(this.layers.get(path)!==next)return;
        if(!buffer){this.layers.delete(path);return;}
        const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();
        next.source=source;next.gain=gain;
        source.buffer=buffer;source.loop=true;source.playbackRate.value=next.rate;gain.gain.value=0;
        gain.gain.setTargetAtTime(next.level,this.ctx.currentTime,this.fade);
        source.connect(gain).connect(this.out);
        source.onended=()=>{source.disconnect();gain.disconnect();};
        source.start();
      });
    }
  }
}
