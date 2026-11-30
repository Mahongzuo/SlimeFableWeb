import {output,preferences} from './mix';
import type {ImpactWeight} from '../slime/combat-impact';

type Hit=[hz:number,end:number,seconds:number,level:number,delay?:number];
type Rustle=[hz:number,seconds:number,level:number];
interface Effect {hits?:Hit[]; rustle?:Rustle; gap:number}
const cues={
  grass:{hits:[[130,82,.085,.09]],rustle:[750,.075,.085],gap:.26},
  wood:{hits:[[215,122,.10,.12],[340,210,.07,.043]],gap:.28},
  land:{hits:[[178,70,.17,.19],[230,110,.09,.05,.025]],gap:.18},
  splash:{rustle:[1100,.25,.30],hits:[[210,75,.12,.085]],gap:.19},
  paddle:{rustle:[860,.19,.18],gap:.53},
  hull:{hits:[[118,86,.22,.12],[182,126,.16,.055,.05]],gap:3},
  cast:{rustle:[1550,.21,.22],gap:.3},
  combatCast:{hits:[[410,245,.07,.075]],rustle:[1450,.065,.09],gap:.065},
  combatHit:{hits:[[340,156,.095,.14],[710,443,.06,.053]],rustle:[1780,.075,.11],gap:.065},
  combatHeavy:{hits:[[190,62,.17,.23],[630,360,.11,.079]],rustle:[1250,.145,.17],gap:.09},
  combatReaction:{hits:[[325,96,.19,.20],[930,1320,.14,.085,.02]],rustle:[1800,.13,.16],gap:.09},
  float:{hits:[[560,255,.09,.14]],rustle:[890,.09,.13],gap:.25},
  bite:{hits:[[580,510,.095,.23],[720,630,.13,.21,.15]],gap:.45},
  reel:{hits:[[320,205,.041,.065],[360,235,.043,.052,.085]],gap:.43},
  caught:{hits:[[396,406,.14,.16],[510,525,.16,.15,.10],[640,655,.22,.14,.20]],gap:.8},
  football:{hits:[[150,62,.12,.24]],rustle:[620,.08,.12],gap:.095},
  basketball:{hits:[[188,78,.115,.16]],gap:.12},
  tennis:{hits:[[380,170,.082,.18]],rustle:[1050,.065,.13],gap:.085},
  badminton:{rustle:[1630,.07,.18],hits:[[620,330,.05,.075]],gap:.1},
  rim:{hits:[[378,342,.22,.16],[564,527,.15,.065]],gap:.18},
  net:{rustle:[1780,.19,.26],gap:.2},
  wall:{hits:[[175,98,.12,.13]],rustle:[680,.16,.22],gap:.24},
  shell:{hits:[[480,520,.12,.14],[640,680,.15,.12,.07]],gap:.22},
  plant:{rustle:[680,.11,.15],hits:[[157,102,.09,.12]],gap:.3},
  harvest:{hits:[[302,375,.14,.14],[465,490,.15,.11,.08]],gap:.45},
  portal:{hits:[[310,392,.23,.13],[465,565,.20,.11,.06]],rustle:[1000,.22,.12],gap:.4},
  friend:{hits:[[330,338,.18,.14],[415,425,.18,.13,.12],[493,501,.25,.12,.23]],gap:.8},
} satisfies Record<string,Effect>;
export type Cue=keyof typeof cues;
export function playCombatCue({weight,element}:{weight:ImpactWeight;element:number}) {
  playCue(weight==='cast'?'combatCast':weight==='contact'?'combatHit':weight==='reaction'?'combatReaction':'combatHeavy',element===2||element===5?1.12:1);
}
let context:AudioContext|undefined;
let onBite:(()=>void)|undefined;
export function attachEffects(ctx:AudioContext,duck:()=>void){context=ctx;onBite=duck;}
const cache=new WeakMap<BaseAudioContext,AudioBuffer>();
export function noiseBuffer(ctx:BaseAudioContext){
  let buffer=cache.get(ctx);
  if(!buffer){
    buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*2.4),ctx.sampleRate);
    const samples=buffer.getChannelData(0);
    // Deterministic white noise, shared by surf, rain, and short contact sounds.
    let seed=39531;
    for(let i=0;i<samples.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;samples[i]=seed/2147483648-1;}
    cache.set(ctx,buffer);
  }
  return buffer;
}
const last=new Map<Cue,number>();
export function playCue(name:Cue,strength=1){
  const ctx=context;
  if(!ctx||ctx.state!=='running'||preferences.muted||preferences.effects===0||document.hidden)return;
  const cue:Effect=cues[name],t=ctx.currentTime;
  if(t-(last.get(name)??-Infinity)<cue.gap)return;
  last.set(name,t);
  if(name==='bite')onBite?.();
  const gain=Math.max(.18,Math.min(1.25,strength)),out=output(ctx,'effects');
  function envelope(start:number,length:number,level:number){
    const env=ctx!.createGain();
    env.gain.setValueAtTime(.00001,start);env.gain.linearRampToValueAtTime(level*gain,start+.009);
    env.gain.exponentialRampToValueAtTime(.00001,start+length);env.connect(out);
    return env;
  }
  for(const [hz,end,length,level,delay=0] of cue.hits??[]){
    const start=t+delay,osc=ctx.createOscillator(),env=envelope(start,length,level);
    osc.type='sine';osc.frequency.setValueAtTime(hz,start);osc.frequency.exponentialRampToValueAtTime(end,start+length);
    osc.connect(env);osc.start(start);osc.stop(start+length+.005);osc.onended=()=>{osc.disconnect();env.disconnect();};
  }
  if(cue.rustle){
    const [hz,length,level]=cue.rustle,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=envelope(t,length,level);
    src.buffer=noiseBuffer(ctx);filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.66;
    src.connect(filter).connect(env);src.start(t,Math.random());src.stop(t+length+.01);
    src.onended=()=>{src.disconnect();filter.disconnect();env.disconnect();};
  }
}
