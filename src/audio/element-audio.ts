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
  if(cue.tide){
    if(ctx.state!=='running'||document.hidden)return true;
    const tone=(hz:number,end:number,length:number,level:number,delay=0)=>{
      const osc=ctx.createOscillator(),gain=ctx.createGain(),at=ctx.currentTime+delay;
      osc.frequency.setValueAtTime(hz,at);osc.frequency.exponentialRampToValueAtTime(end,at+length);
      gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(level,at+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,at+length);
      osc.connect(gain).connect(out);osc.start(at);osc.stop(at+length+.01);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
    };
    if(cue.tide==='open'){
      tone(587,587,.94,.13);tone(1176,1174,.76,.064);tone(1740,1760,.62,.035,.045);
    }else if(cue.tide==='burst'){
      tone(184,47,.65,.23);tone(114,54,.48,.12,.055);
      for(let i=0;i<7;i++)tone(1290+281*i,850+281*i,.24+i*.04,.042,i*.012);
    }else{
      const hz=[659,784,988,1175][cue.tide-1];
      tone(hz*.89,hz,.28,.102);tone(hz*2,hz*2,.32,.036,.02);
    }
    return true;
  }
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
    const special=cue.source?.kind==='basic'&&cue.source.technique;
    if(special&&cue.weight!=='block'){
      const tone=ctx.createOscillator(),env=ctx.createGain(),now=ctx.currentTime;
      const dive=special==='plunge',counter=special==='counter';
      const length=cast?.09:dive?.24:.14;
      tone.type=counter?'triangle':'sine';
      tone.frequency.setValueAtTime(cast?220:dive?143:counter?990:510,now);
      tone.frequency.exponentialRampToValueAtTime(cast?660:dive?37:counter?440:165,now+length);
      env.gain.setValueAtTime(0,now);env.gain.linearRampToValueAtTime(cast?.025:dive?.17:.06,now+.005);
      env.gain.exponentialRampToValueAtTime(.0001,now+length);
      tone.connect(env).connect(out);tone.onended=()=>{tone.disconnect();env.disconnect()};
      tone.start(now);tone.stop(now+length);
    }
  });
  return true;
}
