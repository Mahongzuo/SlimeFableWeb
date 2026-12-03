import type {CombatCue} from '../slime/combat-impact';
import {loadRecording} from './recordings';
import regions from './element-clips.json';

const elements=['water','wind','fire','volt','dark','stone'] as const;
const combos=['basic1','basic2','basic3','basic4'] as const;
const file=(element:string)=>'elements/'+element+'.ogg';

export function elementClip(cue:CombatCue){
  const element=elements[cue.element];
  if(!element)return;
  const {weight,source}=cue;
  if(weight==='block'||weight==='break'||weight==='execute')return;
  let name:string;
  if(weight==='cast'){
    if(source?.kind==='skill')name=source.slot;
    else if(source?.kind==='basic'&&combos[source.step])name=combos[source.step];
    else return;
  }else{
    name=weight==='contact'?'contact':weight==='reaction'?'reaction':'heavy';
  }
  const clips:Record<string,number[]>=regions[element];
  const range=clips[name];
  if(range)return {path:file(element),name,offset:range[0],duration:range[1]};
}

export function warmElementSounds(ctx:AudioContext){
  for(const element of elements)void loadRecording(ctx,file(element));
}

interface Voice {source:AudioBufferSourceNode;gain:GainNode;cast:boolean}
const mixers=new WeakMap<AudioNode,{voices:Set<Voice>;lastContact:number}>();

/** Return true for a handled cue, including one intentionally quieted during a hit flurry. */
export function playElementSound(ctx:AudioContext,out:AudioNode,cue:CombatCue){
  const clip=elementClip(cue);
  if(!clip)return false;
  if(ctx.state!=='running'||document.hidden)return true;
  let mixer=mixers.get(out);
  if(!mixer){mixer={voices:new Set(),lastContact:-Infinity};mixers.set(out,mixer);}
  const cast=cue.weight==='cast',now=ctx.currentTime;
  if(!cast){
    if(cue.weight==='contact'&&now-mixer.lastContact<.095)return true;
    mixer.lastContact=now;
  }
  const {voices}=mixer,requested=performance.now();
  void loadRecording(ctx,clip.path).then(buffer=>{
    if(!buffer||document.hidden||ctx.state!=='running'||performance.now()-requested>350)return;
    if(voices.size>=4){
      const oldestHit=Array.from(voices).find(voice=>!voice.cast);
      if(!cast&&!oldestHit)return;
      const old=oldestHit??voices.values().next().value!;
      old.gain.gain.setTargetAtTime(0,ctx.currentTime,.008);old.source.stop(ctx.currentTime+.03);
      voices.delete(old);
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    const voice={source,gain,cast};voices.add(voice);
    source.buffer=buffer;gain.gain.value=cast?1:.78;
    source.connect(gain).connect(out);
    source.onended=()=>{voices.delete(voice);source.disconnect();gain.disconnect();};
    source.start(0,clip.offset,clip.duration);
  });
  return true;
}
