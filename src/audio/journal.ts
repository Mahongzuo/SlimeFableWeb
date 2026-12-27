import {detailedSound,playFairy,type Theme,type FairyCue} from './fairy';
import {loadRecording,playRecording} from './recordings';
import {output,preferences} from './mix';
import {playlist,Rotation} from './map-radio';
import {voyageFor, type VoyageRotation} from './voyage';
import type {CombatCue} from '../slime/combat-impact';

export const songs=['ocean','deep','atlas','stars','story','grove','pursuit','tempest'] as const;
export type Song=typeof songs[number]|Theme;
export type Encounter='fight'|'boss'|null;
export function scoreFor(away:'stars'|'atlas'|null,island:boolean,submerged:boolean,combat:Encounter):Song|null {
  return combat==='boss'?'tempest':combat?'pursuit':away??(submerged?'deep':island?null:'ocean');
}
export function levelTheme(kind?:string,template?:string):Song {
  if(kind==='match'||kind==='defense'||kind==='skirmish'||kind==='shot')return 'grove';
  if(template==='flyby'||template==='lander'||template==='solstice')return 'stars';
  if(template==='atlas'||template==='landmark'||template==='runner')return 'atlas';
  return 'story';
}

let tapeTimer:number|undefined;
export const tapeEvents=new EventTarget();
export function foregroundMusic(duration:number){
  window.clearTimeout(tapeTimer);
  if(duration>0)tapeTimer=window.setTimeout(()=>foregroundMusic(0),duration*1000);
  tapeEvents.dispatchEvent(new Event(duration>0?'playing':'end'));
}

// At most two streams during a crossfade. A turn back at a shoreline reuses the fading deck.
type Stream={song:Song;key:string;audio:HTMLAudioElement;source:MediaElementAudioSourceNode;gain:GainNode};
export class JournalScore {
  private live?:Stream;
  private tail?:Stream;
  private timer?:number;
  private paused=false;
  private offsets=new Map<string,number>();
  private rotations=new Map<string,Rotation|VoyageRotation>();
  constructor(private ctx:AudioContext,private out:AudioNode){}
  private start(s?:Stream){
    if(s&&s.audio.paused&&!this.paused&&!document.hidden)void s.audio.play().catch(()=>{ /* retry on input */ });
  }
  private retire(){
    window.clearTimeout(this.timer);
    const old=this.tail;if(!old)return;
    this.tail=undefined;
    old.audio.pause();
    this.offsets.set(old.key,old.audio.currentTime);
    old.audio.onended=old.audio.onerror=null;
    old.source.disconnect();old.gain.disconnect();
    old.audio.removeAttribute('src');old.audio.load();
  }
  set(song:Song|null,place=''){
    const key=song==='atlas'||song==='stars'?song+'/'+place:song;
    if((this.live?.key??null)===key)return;
    const now=this.ctx.currentTime;
    const reuse=this.tail?.key===key?this.tail:undefined;
    if(reuse){window.clearTimeout(this.timer);this.tail=undefined;}
    else this.retire();
    this.tail=this.live;this.live=undefined;
    if(this.tail){
      this.tail.gain.gain.setTargetAtTime(0,now,.20);
      this.timer=window.setTimeout(()=>this.retire(),1250);
    }
    if(!song||!key)return;
    if(reuse)this.live=reuse;
    else{
      const audio=new Audio();
      const original='./audio/'+(song==='flight'||song==='palace'||song==='cliff'?'fairy/':'journal/')+song+'.mp3';
      const radio=this.rotations.get(key)??voyageFor(song,place)??new Rotation(playlist(song,place));
      this.rotations.set(key,radio);
      audio.preload='auto';audio.src=radio.source(original);
      audio.onended=()=>{
        radio.next();
        audio.src=radio.source(original);
        if(this.live?.audio===audio)this.start(this.live);
      };
      audio.onerror=()=>{
        if(!radio.current)return;
        radio.current=undefined;
        audio.src=original;
        if(this.live?.audio===audio)this.start(this.live);
      };
      const offset=this.offsets.get(key);
      if(offset)audio.currentTime=offset;
      const source=this.ctx.createMediaElementSource(audio),gain=this.ctx.createGain();
      gain.gain.value=0;source.connect(gain).connect(this.out);
      this.live={audio,source,gain,song,key};
    }
    const combat=song==='pursuit'||song==='tempest';
    this.live.gain.gain.setTargetAtTime(combat?.94:.79,now,combat?.15:.37);
    this.start(this.live);
  }
  pause(){this.paused=true;this.live?.audio.pause();this.tail?.audio.pause();}
  resume(){this.paused=false;this.start(this.live);}
}

export const clips=['dash0','dash1','dash2','tap','crush','guard','shatter','hurt','paper','select','shift','prize','place','recall','ink','wake'] as const;
export type Accent=typeof clips[number]|'dash';
const meters=new WeakMap<AudioNode,{times:Map<string,number>;dash:number}>();
export function warmAccents(ctx:AudioContext){
  for(const name of ['dash0','tap','crush','select'])void loadRecording(ctx,'journal/'+name+'.mp3');
}
export function accent(ctx:AudioContext,out:AudioNode,key:Accent,level=1){
  if(document.hidden||preferences.muted||!preferences.effects)return;
  let meter=meters.get(out);
  if(!meter){meter={times:new Map(),dash:0};meters.set(out,meter);}
  const now=ctx.currentTime;
  const gap=key==='tap'?.085:key==='prize'?.42:key==='dash'?.14:.115;
  if(now-(meter.times.get(key)??-1)<gap)return;
  meter.times.set(key,now);
  const file=key==='dash'?'dash'+(meter.dash++%3):key;
  playRecording(ctx,out,'journal/'+file+'.mp3',level);
}
export function impact(cue:CombatCue){
  if(cue.tide||cue.weight==='cast')return;
  switch(cue.weight){
    case 'block':return 'guard';
    case 'break':return 'shatter';
    case 'contact':return 'tap';
    default:return 'crush';
  }
}
export function bodyHit(ctx:AudioContext,out:AudioNode,cue:CombatCue){
  const key=impact(cue);
  if(key)accent(ctx,out,key,key==='tap'?.79:.85);
}

// Shared, quiet navigation feedback. Action buttons already have a success cue.
export function bindPaper(play:(key:Accent,volume:number)=>void){
  window.addEventListener('click',event=>{
    if(!(event.target instanceof Element))return;
    const b=event.target.closest('button,summary,[role="tab"]');
    if(!b||b.matches(':disabled,[aria-disabled=true]')||b.closest('.mist-action,.form-party,.slime-hud,[data-element],[data-mute],.audio-settings'))return;
    if(detailedSound())return;
    play(b.matches('summary,[role="tab"],[data-tab],[data-action="close"],[data-home]')?'paper':'select',.58);
  });
  window.addEventListener('keydown',e=>{
    if(!e.repeat&&['F1','F2','Escape'].includes(e.code))play('paper',.55);
  },true);
}

// One level per document. Keep local challenge mute independent of the global slider.
let levelMix:{ctx:AudioContext;score:JournalScore;music:GainNode;effects:GainNode}|undefined;
export function levelMotion(action:'jump'|'dodge'|'shot'|'shift'|'recall'){
  if(!levelMix||muted)return;
  if(action==='jump'||action==='shot')playRecording(levelMix.ctx,levelMix.effects,
    action==='jump'?'slime/jump-jelly.ogg':'slime/shot.ogg',.68);
  else levelAccent(action==='dodge'?'dash':action);
}
let home:Song='story',encounter:Encounter=null,muted=false;
export function levelBattle(next:Encounter){
  if(next===encounter)return;
  encounter=next;
  levelMix?.score.set(scoreFor(null,true,false,next)??home);
}
export function muteLevel(value:boolean){
  muted=value;
  if(levelMix){
    const {ctx,music,effects}=levelMix;
    for(const bus of [music,effects])bus.gain.setTargetAtTime(value?0:1,ctx.currentTime,.02);
  }
}
export function levelFairy(key:FairyCue,volume=1){
  if(levelMix&&!muted)playFairy(levelMix.ctx,levelMix.effects,key,volume);
}
export function levelAccent(key:Accent,volume=1){
  if(levelMix&&!muted)accent(levelMix.ctx,levelMix.effects,key,volume);
}
export function mountLevelSound(kind?:string,template?:string,combatMute=false){
  home=levelTheme(kind,template);
  try{
    const key=kind==='match'?'slimefable-match-muted-v1':combatMute?'slimefable.combatAudioMuted':null;
    if(key)muted=localStorage.getItem(key)==='1';
  }catch{}
  const unlock=()=>{
    if(document.hidden||typeof AudioContext==='undefined')return;
    if(!levelMix){
      const ctx=new AudioContext(),music=ctx.createGain(),effects=ctx.createGain();
      music.connect(output(ctx,'music'));effects.connect(output(ctx,'recorded'));
      levelMix={ctx,music,effects,score:new JournalScore(ctx,music)};
      music.gain.value=effects.gain.value=muted?0:1;
      levelMix.score.set(scoreFor(null,true,false,encounter)??home);
    }
    if(levelMix.ctx.state==='suspended')void levelMix.ctx.resume().catch(()=>{});
    levelMix.score.resume();
  };
  for(const type of ['pointerdown','pointerup','keydown','click'])window.addEventListener(type,unlock,true);
  const pause=()=>{levelMix?.score.pause();void levelMix?.ctx.suspend().catch(()=>{});};
  const resume=()=>{if(levelMix)unlock();};
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
  window.addEventListener('pagehide',pause);window.addEventListener('pageshow',resume);
  bindPaper(levelAccent);
}
