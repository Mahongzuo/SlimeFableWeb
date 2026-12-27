import type {CombatCue} from '../slime/combat-impact';
import {loadRecording,withRecording} from './recordings';
import regions from './element-clips.json';
import performers from './performers.json';

const elements=['water','wind','fire','volt','dark','stone'] as const;
const combos=['basic1','basic2','basic3','basic4'] as const;
const file=(element:string)=>'elements/'+element+'.ogg';

function region(bank:keyof typeof regions,name:string){
  const clips:Record<string,number[]>=regions[bank];
  const range=clips[name];
  if(range)return {path:file(bank),name,offset:range[0],duration:range[1]};
}

export function elementClip(cue:CombatCue){
  const element=elements[cue.element];
  if(!element)return;
  const {weight,source,tide,magic}=cue;
  if(tide)return region('water',typeof tide==='number'?'drop'+tide:tide);
  if(magic)return region(element,magic);
  // Physical swings and their contacts keep the player's original recording path.
  if(element==='stone'&&source?.kind!=='skill')return;
  if(weight==='block'||weight==='break')return region('forms',weight==='block'?'guard':'shatter');
  if(weight==='execute')return region(element,'heavy');
  if(weight==='cast'){
    if(source?.kind==='skill')return region(element,source.slot);
    if(source?.kind==='basic')return region(element,combos[source.step]);
    return;
  }
  return region(element,weight);
}

export function warmElementSounds(ctx:AudioContext){
  for(const bank of Object.keys(regions))void loadRecording(ctx,file(bank));
  void loadRecording(ctx,file('performers'));
}

interface Voice {source:AudioBufferSourceNode;gain:GainNode;cast:boolean}
const mixers=new WeakMap<AudioNode,{voices:Set<Voice>;lastContact:number}>();
type Clip=NonNullable<ReturnType<typeof region>>;

function play(ctx:AudioContext,out:AudioNode,clip:Clip,cast:boolean,level:number,rate:number){
  if(ctx.state!=='running'||document.hidden)return;
  let mixer=mixers.get(out);
  if(!mixer){mixer={voices:new Set(),lastContact:-Infinity};mixers.set(out,mixer);}
  if(!cast){
    if(clip.name==='contact'&&ctx.currentTime-mixer.lastContact<.095)return;
    mixer.lastContact=ctx.currentTime;
  }
  const {voices}=mixer,requested=performance.now();
  withRecording(ctx,clip.path,buffer=>{
    if(!buffer||document.hidden||ctx.state!=='running'||performance.now()-requested>350)return;
    if(voices.size>=5){
      const oldestHit=Array.from(voices).find(voice=>!voice.cast);
      if(!cast&&!oldestHit)return;
      const old=oldestHit??voices.values().next().value!;
      old.gain.gain.setTargetAtTime(0,ctx.currentTime,.008);old.source.stop(ctx.currentTime+.03);
      voices.delete(old);
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    const voice={source,gain,cast};voices.add(voice);
    source.buffer=buffer;gain.gain.value=level;
    source.playbackRate.value=rate;
    source.connect(gain).connect(out);
    source.onended=()=>{voices.delete(voice);source.disconnect();gain.disconnect();};
    source.start(0,clip.offset,clip.duration);
  });
}

/** Return true for a handled cue, including one intentionally quieted during a hit flurry. */
export function playElementSound(ctx:AudioContext,out:AudioNode,cue:CombatCue){
  const clip=elementClip(cue);
  if(!clip)return false;
  const cast=cue.weight==='cast'||!!cue.tide;
  const basic=cue.source?.kind==='basic'?cue.source:undefined;
  const technique=basic?.technique;
  const pitch=technique==='plunge'?.82:technique==='counter'?1.19:technique?1.09:1;
  // Slight variation on repeated strokes only. Keep spell timing and the four drop notes fixed.
  const vary=!cue.tide&&(basic||!cast||cue.magic==='channel');
  play(ctx,out,clip,cast,cast?1:.78,pitch*(vary?.965+Math.random()*.07:1));
  return true;
}

export interface FormSound {
  form:'phoebe'|'guardian'|'florolo';type:string;name?:string;
  index?:number;sound?:string;finale?:boolean;voices?:number;snowy?:boolean;run?:boolean;
}

export function formClip({form,type,name='',index=0,sound,finale,voices=0,snowy,run}:FormSound){
  const sample=(key:string,rate=1,level=1)=>{
    const [offset,duration]=performers[key as keyof typeof performers];
    return {clip:{path:file('performers'),name:key,offset,duration},rate,level};
  };
  if(type==='step')return sample(form+(snowy?'Snow':'')+index%3,run?1.045:1,run?.76:.62);
  if(type==='jump')return sample(form+'Jump',1,.78);
  if(type==='land')return sample(form+(snowy?'SnowLand':'Land'),1,.84);
  const pick=(key:keyof typeof regions.forms,rate=1,level=1)=>({clip:region('forms',key)!,rate,level});
  const step=['slash1','slash2','slash3','slash4'].indexOf(name);
  const beat=step>=0?step:index;
  const scale=[1,1.189,1.498,1.782,2];
  if(type==='resonant')return pick(form==='guardian'?'icicle':form==='florolo'?'petal':'cut',name==='plunge'?.73:1.12);
  if(type==='enemyRelease'){
    // Borrowed repertoires also use the visitor's release events. Keep the windup warning.
    return pick(form==='guardian'?'icicle':form==='phoebe'?'cut':'note',scale[beat%5],.65);
  }
  if(form==='florolo'){
    if(type==='move'&&name!=='dodge'){
      if(step>=0)return sample('flick'+step%3,1,.71);
      if(name==='heavy')return sample('gather');
      if(name==='skill')return sample('bloom');
      if(name==='technique')return sample('whirl');
      if(name==='ultimate')return sample('overture');
    }
    if(type==='scoreBeat'){
      if(finale)return sample('coda');
      if(step>=0)return sample('pluck'+step%3);
      if(name==='heavy')return sample(voices>0?'chord'+Math.min(3,voices):'note');
      if(name==='skill')return sample('dew'+index%3);
      if(name==='technique')return sample(index?'answer':'outward');
      if(name==='ultimate')return sample('pulse'+index%4);
      return pick('note',scale[beat%5]);
    }
    if(type==='flowerReturn')return sample('return');
  }
  if(form==='guardian'){
    if(type==='bellCharge')return pick(name==='ultimate'?'seal':'frost',step<0?.85:1+step*.07,.76);
    if(type==='bellRelease')return pick(name==='ultimate'?'break':'icicle',name==='heavy'?.73:1);
    if(type==='bellLand')return pick('fall',name==='ultimate'?.8:1);
  }
  if(form==='phoebe'){
    if(type==='move'&&name!=='dodge'){
      if(step>=0)return pick((['slash1','slash2','slash3','slash4'] as const)[step]);
      return pick(name==='ultimate'?'seal':name==='heavy'?'slash4':'draw');
    }
    if(type==='returnCut'||type==='cut')return pick('cut',.94+.08*index);
    if(type==='ultimateCue'){
      if(sound==='cut')return pick('slash4',1.14-.08*index);
      return pick(sound==='move'?'draw':sound==='block'?'seal':'break');
    }
  }
}

const steps=new WeakMap<AudioNode,number>();
export function playFormSound(ctx:AudioContext,out:AudioNode,cue:FormSound){
  if(cue.type==='step'){
    const index=((steps.get(out)??-1)+1)%3;
    steps.set(out,index);cue={...cue,index};
  }
  const voice=formClip(cue);
  if(!voice)return false;
  play(ctx,out,voice.clip,true,voice.level,voice.rate);
  return true;
}
