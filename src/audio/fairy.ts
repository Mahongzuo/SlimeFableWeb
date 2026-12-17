import clips from './fairy-clips.json';
import {loadRecording,withRecording} from './recordings';
import {output,preferences} from './mix';

export type FairyCue=keyof typeof clips;
export type Moment='adopt'|'build'|'victory'|'discover'|'task'|'nocturne';
export type Theme='palace'|'cliff'|'flight';
export type Habitat='woods'|'field'|'garden'|'night';
const file=(key:FairyCue)=>'fairy/'+clips[key][0]+'.ogg';
const counters=new WeakMap<AudioContext,{last:Map<string,number>;alternate:Set<string>;voices:number}>();
let home:AudioContext|undefined,duck:(active:boolean)=>void;
let phrase:AudioBufferSourceNode|undefined;
let recent=-1000,voiceAt=-1;
export function attachFairy(ctx:AudioContext,change:(active:boolean)=>void){
  home=ctx;duck=change;voiceAt=-1;
}
export function detailedSound(){return performance.now()-recent<120;}
export function warmFairy(key:FairyCue){if(home)void loadRecording(home,file(key));}

export function playFairy(ctx:AudioContext,out:AudioNode,key:FairyCue,level=1,rate=1,music=false,ambient=false,fallback?:()=>void){
  if(ctx.state!=='running'||document.hidden||preferences.muted||!(music?preferences.music:ambient?preferences.ambient:preferences.effects))return false;
  let state=counters.get(ctx);
  if(!state){state={last:new Map(),alternate:new Set(),voices:0};counters.set(ctx,state);}
  const t=ctx.currentTime,now=performance.now();
  const important=key==='bite'||key==='caught';
  if(t-(state.last.get(key)??-10)<(music?2:.075)||(!music&&!important&&state.voices>=6))return false;
  if(music&&phrase&&key!=='nocturne')return false;
  state.last.set(key,t);
  if(!music){
    if(!ambient)recent=now;
    state.voices++;
    const other=(key+'2') as FairyCue;
    if(Object.hasOwn(clips,other)){
      if(state.alternate.delete(key))key=other;
      else state.alternate.add(key);
    }
  }
  if(music)recent=now;
  const [,start,length]=clips[key];
  // Embarking and scene transfers can synchronously compile terrain and water shaders.
  const transition=key==='portal'||key==='through'||key==='exit'||key==='board'||key==='depart'||key==='start'||key==='accelerate';
  const deadline=transition?2200:music?950:400;
  withRecording(ctx,file(key),buffer=>{
    if(!buffer||ctx.state!=='running'||document.hidden||performance.now()-now>deadline
      ||(music&&phrase&&key!=='nocturne')){
      if(!music)state.voices--;
      else if(key==='nocturne')fallback?.();
      return;
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=buffer;
    source.playbackRate.value=music?1:rate*(.974+.052*Math.random());
    gain.gain.value=level*(music?.88:important?.93:.68/Math.sqrt(Math.max(1,state.voices*.6)));
    source.connect(gain).connect(out);
    source.onended=()=>{
      source.disconnect();gain.disconnect();
      if(!music)state.voices--;
      else if(phrase===source){phrase=undefined;duck(false);}
    };
    if(music){phrase?.stop();phrase=source;duck(true);}
    source.start(0,Number(start),Number(length));
  });
  return true;
}

export function fairy(key:FairyCue,level=1,rate=1){
  if(home)playFairy(home,output(home,'recorded'),key,level,rate);
}
export function playWildlife(key:FairyCue,level:number){
  if(home&&preferences.ambient)playFairy(home,output(home,'ambient'),key,level,1,false,true);
}
export function celebrate(key:Moment,fallback?:()=>void){
  if(preferences.muted||!preferences.music)return true;
  return !!home&&playFairy(home,output(home,'music'),key,1,1,true,false,fallback);
}
export const petVoices:Record<string,FairyCue>={
  capybara:'capy','golden-retriever':'pup','orange-tabby':'kit',chick:'chick',duckling:'duck',
  hamster:'ham','guinea-pig':'pig','lop-eared-rabbit':'rabbit',hedgehog:'hedge',budgerigar:'budgie',
  hen:'chick','pekin-duck':'duck',
};
const gestures:Record<string,FairyCue>={eat:'feed',walk:'run',run:'run',fly:'wings',float:'petSwim',
  swim:'petSwim',sniff:'sniff',sleep:'sleep',stretch:'stretch',sit:'settle',pet:'pet',feed:'feed'};
export function petSound(id:string,pose:string,level=1){
  const action=gestures[pose];
  if(action)fairy(action,.77*level,pose==='walk'?.78:1);
  if(action&&pose!=='pet'&&pose!=='feed')return;
  const key=petVoices[id.replace(/^ranch-/,'').replace(/-far$/,'')];
  if(!home||home.currentTime<voiceAt||!key)return;
  voiceAt=home.currentTime+.82;
  fairy(pose==='notice'||pose==='idle'?key:(key+'Joy') as FairyCue,.72*level);
}
