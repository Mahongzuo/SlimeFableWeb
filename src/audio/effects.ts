import {voice} from './instruments';
import {fairy,type FairyCue} from './fairy';
import {accent,bodyHit,type Accent} from './journal';
import {playElementSound,playFormSound,warmElementSounds,type FormSound} from './element-audio';
import {output,preferences} from './mix';
import type {CombatCue} from '../slime/combat-impact';
import {isSlimeCue,playSlimeSample,warmSlimeSamples} from './slime-samples';

type Hit=[hz:number,end:number,seconds:number,level:number,delay?:number];
type Rustle=[hz:number,seconds:number,level:number];
interface Effect {hits?:Hit[]; rustle?:Rustle; gap:number}
const cues={
  millStream:{rustle:[1850,1.45,.048],gap:.34},
  millAxle:{hits:[[182,128,.32,.021],[368,245,.19,.008,.05],[112,85,.13,.035,.26]],rustle:[610,.27,.026],gap:.55},
  jump:{gap:.09},land:{gap:.18},splash:{gap:.20},dodge:{gap:.16},shot:{gap:.08},
  updraft:{hits:[[240,540,.28,.09],[360,720,.24,.06,.05]],rustle:[1350,.36,.20],gap:.42},
  hull:{hits:[[118,86,.22,.12],[182,126,.16,.055,.05]],gap:3},
  cast:{rustle:[1550,.21,.22],gap:.3},
  combatBlock:{hits:[[1180,810,.095,.16],[1730,1380,.13,.065,.009]],rustle:[3200,.04,.12],gap:.065},
  combatBreak:{hits:[[1850,480,.17,.16],[190,55,.24,.2]],rustle:[2450,.21,.30],gap:.065},
  combatCast:{gap:.065},combatHit:{gap:.065},combatHeavy:{gap:.09},combatReaction:{gap:.16},
  float:{hits:[[560,255,.09,.14]],rustle:[890,.09,.13],gap:.25},
  nibble:{hits:[[680,420,.055,.15]],rustle:[1200,.05,.09],gap:.16},
  bite:{hits:[[580,510,.095,.23],[720,630,.13,.21,.15]],gap:.45},
  perfectHook:{hits:[[523,659,.09,.17],[784,1046,.16,.18,.07]],gap:.28},
  splashLeap:{hits:[[340,180,.13,.16],[620,310,.11,.13,.06]],rustle:[1680,.18,.22],gap:.35},
  elementSkill:{hits:[[440,880,.16,.16],[660,990,.18,.14,.06]],rustle:[1950,.16,.13],gap:.35},
  treasure:{hits:[[587,659,.10,.15],[784,880,.12,.16,.08],[1046,1174,.20,.15,.16]],gap:.4},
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
export function playAccent(key:Accent,level=1){
  if(context)accent(context,output(context,'recorded'),key,level);
}
export function playFormCue(cue:FormSound){
  if(!context)return false;
  if(preferences.muted||!preferences.effects)return true;
  return playFormSound(context,output(context,'recorded'),cue);
}
export function playCombatCue(cue:CombatCue) {
  if(!context||preferences.muted||!preferences.effects)return;
  bodyHit(context,output(context,'recorded'),cue);
  if(playElementSound(context,output(context,'recorded'),cue))return;
  const {weight,element,source}=cue;
  if(weight==='block'){playCue('combatBlock');return;}
  if(weight==='break'){playCue('combatBreak');return;}
  playCue(weight==='cast'?(source?.kind==='skill'?'combatReaction':'combatCast'):weight==='contact'?'combatHit':weight==='reaction'?'combatReaction':'combatHeavy',element===2||element===5?1.12:1);
}
let context:AudioContext|undefined;
let onBite:(()=>void)|undefined;
export function attachEffects(ctx:AudioContext,duck:()=>void){context=ctx;onBite=duck;last.clear();warmSlimeSamples(ctx);warmElementSounds(ctx);}
const cache=new WeakMap<BaseAudioContext,AudioBuffer>();
export function noiseBuffer(ctx:BaseAudioContext){
  let buffer=cache.get(ctx);
  if(!buffer){
    buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*2.4),ctx.sampleRate);
    const samples=buffer.getChannelData(0);
    // Deterministic noise for the synthesized interaction cues.
    let seed=39531;
    for(let i=0;i<samples.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;samples[i]=seed/2147483648-1;}
    cache.set(ctx,buffer);
  }
  return buffer;
}
const last=new Map<Cue,number>();
const recorded=new Set<string>(['updraft','hull','cast','float','bite','reel','caught','football','basketball',
  'tennis','badminton','rim','net','wall','shell','plant','harvest','portal','friend'] satisfies FairyCue[]);
export function playHouseNote(index:number){
  const midi=[60,62,64,67,69][index],ctx=context;
  if(!ctx||ctx.state!=='running'||!midi||preferences.muted||!preferences.effects||document.hidden)return;
  voice(ctx,output(ctx,'effects'),{voice:'harp',beat:0,midi,duration:.46,level:.16,pan:0},ctx.currentTime,1);
}
export function playCue(name:Cue,strength=1){
  const ctx=context;
  if(!ctx||ctx.state!=='running'||preferences.muted||preferences.effects===0||document.hidden)return;
  const cue:Effect=cues[name],t=ctx.currentTime;
  if(t-(last.get(name)??-Infinity)<cue.gap)return;
  last.set(name,t);
  if(name==='bite')onBite?.();
  const gain=Math.max(.18,Math.min(1.25,strength));
  if(recorded.has(name)){fairy(name as FairyCue,gain,.96+.04*gain);return;}
  if(isSlimeCue(name)){playSlimeSample(ctx,output(ctx,'recorded'),name,gain);return;}
  const out=output(ctx,'effects');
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
