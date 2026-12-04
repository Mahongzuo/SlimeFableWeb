import {attachEffects} from './effects';
import {islandTracks,trackGain} from './island-tracks';
import {output} from './mix';
import {playRecording,RecordingLoops} from './recordings';
import type {Island} from './score';

interface Soundscape {
  island:Island|null; shore:number; river:number; rain:number; snow:number; wind:number; sandy:boolean;
  submerged:boolean; sheltered:boolean; reading:boolean;
}
const quiet:Soundscape={island:null,shore:0,river:0,rain:0,snow:0,wind:0,sandy:false,submerged:false,sheltered:false,reading:false};
export type SurfaceSound='snow'|'sand'|'puddle';
export function weatherLevels(scene:Soundscape){
  const {rain,wind,snow}=scene,open=scene.sheltered?.28:1;
  return {
    surf:.74*scene.shore*open,river:.72*scene.river*open,
    'rain-light':Math.min(1,rain*4)*(1-rain)*.82*open,
    'rain-medium':rain*(1-.48*rain)*.72*open,
    'rain-close':rain*rain*.74*open,
    'wind-light':wind*(1-.55*scene.shore)*.64*open,
    'wind-gust':Math.max(0,wind-.38+snow*.32)*.86*open,
    thunder:Math.max(0,rain-.82)*1.6*open,
  };
}

export class ExplorationAudio {
  private away=false;
  travel(on:boolean){
    this.away=on;
    if(on){this.media?.pause();void this.ctx?.suspend().catch(()=>{})}
    else if(!document.hidden){void this.ctx?.resume().catch(()=>{});this.selectTrack()}
  }
  private ctx?:AudioContext;
  private scene={...quiet};
  private environment?:RecordingLoops;
  private movement?:RecordingLoops;
  private lastSurface=new Map<SurfaceSound,number>();
  private duck?:GainNode;
  private water?:BiquadFilterNode;
  private biteUntil=0;
  private nextSandAt=0;
  private media?:HTMLAudioElement;
  private trackGain?:GainNode;
  private current:Island|null=null;
  private switchTimer?:number;

  constructor(){
    const unlock=()=>{
      if(document.hidden||this.away)return;
      let ctx=this.ctx;
      if(!ctx){
        if(typeof AudioContext==='undefined')return;
        ctx=new AudioContext();this.init(ctx);
      }
      if(ctx.state!=='running')void ctx.resume().catch(()=>{});
      if(this.media?.paused&&this.scene.island&&this.switchTimer===undefined)this.selectTrack();
    };
    for(const event of ['pointerup','keydown','click'])window.addEventListener(event,unlock,{capture:true,passive:true});
    const suspend=()=>{this.media?.pause();void this.ctx?.suspend().catch(()=>{});};
    const resume=()=>{
      if(!this.ctx||document.hidden||this.away)return;
      void this.ctx.resume().catch(()=>{});
      if(this.switchTimer===undefined)this.selectTrack();
    };
    document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
    window.addEventListener('pagehide',suspend);window.addEventListener('pageshow',resume);
  }
  private init(ctx:AudioContext){
    this.ctx=ctx;
    this.duck=ctx.createGain();this.duck.connect(output(ctx,'music'));
    this.trackGain=ctx.createGain();this.trackGain.connect(this.duck);
    this.media=new Audio();this.media.loop=true;this.media.preload='auto';
    ctx.createMediaElementSource(this.media).connect(this.trackGain);
    this.water=ctx.createBiquadFilter();this.water.type='lowpass';this.water.Q.value=.5;
    this.water.connect(output(ctx,'ambient'));
    this.environment=new RecordingLoops(ctx,this.water,.23);
    this.movement=new RecordingLoops(ctx,output(ctx,'recorded'),.025);
    attachEffects(ctx,()=>{this.biteUntil=ctx.currentTime+.85;this.setDuck();});
  }
  private selectTrack(){
    const media=this.media,ctx=this.ctx,island=this.scene.island;
    if(!media||!ctx||this.away)return;
    if(!island){media.pause();this.current=null;return;}
    if(document.hidden)return;
    if(this.current!==island){
      media.src=islandTracks[island];this.current=island;
      const gain=this.trackGain!.gain;
      gain.cancelScheduledValues(ctx.currentTime);gain.setValueAtTime(0,ctx.currentTime);
      gain.linearRampToValueAtTime(trackGain[island],ctx.currentTime+.65);
    }
    if(media.paused)void media.play().catch(()=>{/* Retry on the next user gesture. */});
  }
  private switchTrack(){
    window.clearTimeout(this.switchTimer);this.switchTimer=undefined;
    if(!this.ctx||!this.trackGain)return;
    if(!this.current){this.selectTrack();return;}
    const t=this.ctx.currentTime,gain=this.trackGain.gain;
    gain.cancelScheduledValues(t);gain.setTargetAtTime(0,t,.085);
    this.switchTimer=window.setTimeout(()=>{
      this.switchTimer=undefined;
      if(this.current&&this.scene.island===this.current)gain.setTargetAtTime(trackGain[this.current],this.ctx!.currentTime,.16);
      this.selectTrack();
    },360);
  }
  private setDuck(){
    if(!this.ctx||!this.duck)return;
    const t=this.ctx.currentTime;
    const level=t<this.biteUntil ? .38 : this.scene.reading ? .46 : 1;
    this.duck.gain.setTargetAtTime(level,t,.14);
  }
  motion(kind:'crawl'|'swim'|null){
    this.movement?.set('slime/ue-crawl.ogg',kind==='crawl'?.55:0);
    this.movement?.set('slime/water-loop.ogg',kind==='swim'?.42:0);
  }
  surface(kind:SurfaceSound,level=.72){
    const ctx=this.ctx;
    if(!ctx||ctx.state!=='running'||document.hidden)return;
    const count=kind==='puddle'?2:3;
    const i=((this.lastSurface.get(kind)??Math.floor(Math.random()*count)) + 1 + Math.floor(Math.random()*(count-1)))%count;
    this.lastSurface.set(kind,i);
    playRecording(ctx,this.water!,'environment/'+kind+'-'+(i+1)+'.ogg',level);
  }
  update(scene:Soundscape){
    const changed=scene.island!==this.scene.island;
    this.scene=scene;
    if(changed)this.switchTrack();
    const ctx=this.ctx;if(!ctx||ctx.state!=='running')return;
    this.setDuck();
    this.water!.frequency.setTargetAtTime(scene.submerged?490:scene.sheltered?1600:16000,ctx.currentTime,.28);
    for(const [name,level] of Object.entries(weatherLevels(scene)))
      this.environment!.set('environment/'+name+'.ogg',level);
    if(scene.sandy&&scene.wind>.52&&!scene.sheltered&&!scene.submerged&&ctx.currentTime>=this.nextSandAt){
      this.surface('sand',scene.wind*.32);
      this.nextSandAt=ctx.currentTime+3+Math.random()*5;
    }
  }
}
