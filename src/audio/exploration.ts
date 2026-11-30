import {arrange,songbook,tuneSeconds,type Island,type Note} from './score';
import {voice} from './instruments';
import {attachEffects,noiseBuffer} from './effects';
import {output,preferences} from './mix';

export class Playlist {
  private last=new Map<Island,number>();
  constructor(private storage?:Pick<Storage,'getItem'|'setItem'>){}
  next(island:Island){
    const key='slimefable.playlist.'+island;
    let previous=this.last.get(island)??-1;
    if(previous<0){
      try{
        const saved=this.storage?.getItem(key);
        if(saved && /^[0-2]$/.test(saved))previous=Number(saved);
      }catch{}
    }
    const index=(previous+1)%songbook[island].length;
    try{this.storage?.setItem(key,String(index));}catch{}
    this.last.set(island,index);
    return songbook[island][index];
  }
}
interface Soundscape {island:Island|null; shore:number; rain:number; wind:number; submerged:boolean; sheltered:boolean; reading:boolean}
const quiet:Soundscape={island:null,shore:0,rain:0,wind:0,submerged:false,sheltered:false,reading:false};
type Playing={notes:Note[]; index:number; start:number; beat:number; end:number; gain:GainNode; title:string};

export class ExplorationAudio {
  private ctx?:AudioContext;
  private beds:GainNode[]=[];
  private scene={...quiet};
  private playlist=new Playlist();
  private playing?:Playing;
  private nextAt=0;
  private duck?:GainNode;
  private water?:BiquadFilterNode;
  private biteUntil=0;

  constructor(){
    // Gates navigate to a separate document. Returning in this tab continues each island's rotation.
    try{this.playlist=new Playlist(window.sessionStorage);}catch{}
    const unlock=()=>{
      if(document.hidden)return;
      if(!this.ctx){
        if(typeof AudioContext==='undefined')return;
        try{this.init(new AudioContext());}catch{return;}
      }
      const ctx=this.ctx!;
      if(ctx.state!=='running')void ctx.resume().catch(()=>{});
    };
    // A mobile pointerdown may precede user activation. Retry on pointerup and keydown.
    for(const event of ['pointerup','keydown','click'])window.addEventListener(event,unlock,{capture:true,passive:true});
    const sync=()=>{
      const ctx=this.ctx;if(!ctx)return;
      void (document.hidden?ctx.suspend():ctx.resume()).catch(()=>{});
    };
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('pagehide',()=>{void this.ctx?.suspend().catch(()=>{});});
    window.addEventListener('pageshow',sync);
  }
  private init(ctx:AudioContext){
    this.ctx=ctx;
    this.duck=ctx.createGain();this.duck.connect(output(ctx,'music'));
    this.water=ctx.createBiquadFilter();this.water.type='lowpass';this.water.Q.value=.5;
    this.water.connect(output(ctx,'ambient'));
    for(const [hz,rate] of [[490,.74],[1550,1.14],[310,.88]]){
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
      source.buffer=noiseBuffer(ctx);source.loop=true;source.playbackRate.value=rate;
      filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.58;
      gain.gain.value=0;source.connect(filter).connect(gain).connect(this.water);
      source.start(0,rate);this.beds.push(gain);
    }
    attachEffects(ctx,()=>{this.biteUntil=ctx.currentTime+.85;this.setDuck();});
    window.setInterval(()=>this.tick(),90);
  }
  private setDuck(){
    if(!this.ctx||!this.duck)return;
    const t=this.ctx.currentTime;
    const level=t<this.biteUntil ? .38 : this.scene.reading ? .46 : 1;
    this.duck.gain.setTargetAtTime(level,t,.14);
  }
  update(scene:Soundscape){
    if(scene.island!==this.scene.island){
      this.fadeOut();this.nextAt=(this.ctx?.currentTime??0)+.45;
    }
    this.scene=scene;
    const ctx=this.ctx;if(!ctx||ctx.state!=='running')return;
    const t=ctx.currentTime;
    this.setDuck();
    this.water!.frequency.setTargetAtTime(scene.submerged?410:scene.sheltered?1300:3700,t,.28);
    const surf=.61+.39*Math.sin(t*.68+.65*Math.sin(t*.21));
    const levels=[
      .27*scene.shore*surf,
      .17*scene.rain*(scene.sheltered?.28:1),
      .105*scene.wind*(scene.sheltered?.30:1),
    ];
    this.beds.forEach((bed,i)=>bed.gain.setTargetAtTime(levels[i],t,.32));
  }
  private fadeOut(){
    const p=this.playing,ctx=this.ctx;
    if(!p||!ctx)return;
    const t=ctx.currentTime;
    const level=p.gain.gain.value;
    p.gain.gain.cancelScheduledValues(t);p.gain.gain.setValueAtTime(level,t);
    p.gain.gain.linearRampToValueAtTime(0,t+.65);
    window.setTimeout(()=>p.gain.disconnect(),720);
    this.playing=undefined;
  }
  private tick(){
    const ctx=this.ctx,island=this.scene.island;
    if(!island||!ctx||ctx.state!=='running'||document.hidden)return;
    const t=ctx.currentTime;
    if(this.playing&&t>=this.playing.end){
      this.fadeOut();this.nextAt=t+20+Math.random()*20;
    }
    if(!this.playing){
      if(t<this.nextAt)return;
      const song=this.playlist.next(island),start=t+.04,gain=ctx.createGain();
      gain.gain.setValueAtTime(.01,t);gain.gain.linearRampToValueAtTime(.85,t+.85);
      gain.connect(this.duck!);
      this.playing={notes:arrange(song),index:0,start,beat:60/song.bpm,end:start+tuneSeconds(song)+.35,gain,title:song.title};
    }
    const p=this.playing;
    while(p.index<p.notes.length){
      const n=p.notes[p.index],when=p.start+n.beat*p.beat;
      if(when>t+.32)break;
      p.index++;
      if(!preferences.muted && preferences.music>0 && when>=t-.035)voice(ctx,p.gain,n,Math.max(when,t),p.beat);
    }
  }
}
