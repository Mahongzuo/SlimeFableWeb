import {attachWildlife,resetWildlife} from './close-wildlife';
import {GelContact,contactMix} from './close-contact';
import {field} from '../home/ecology/seasons';
import type {SlimeCharacter} from '../slime/character';
import {attachFairy,type Theme,type Habitat} from './fairy';
import {JournalScore,tapeEvents,scoreFor,bindPaper,accent,type Encounter} from './journal';
import {attachEffects,playCue} from './effects';
import {HomeRotation,islandTracks,trackGain} from './island-tracks';
import {playlist,Rotation} from './map-radio';
import {voyageFor, type VoyageRotation} from './voyage';
import {output} from './mix';
import {playRecording,RecordingLoops} from './recordings';
import type {Island} from './score';

interface Soundscape {
  special?:Theme; habitat?:Habitat; boatSpeed?:number; planeSpeed?:number;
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
  // Travel silences only the island mix. The same context carries the player's combat cues.
  private away:'atlas'|'stars'|null=null;
  private score?:JournalScore;
  private combat:Encounter=null;
  private destination='';
  private radio?:Rotation|HomeRotation|VoyageRotation;
  setDestination(id:string){
    if(id===this.destination)return;
    this.destination=id;this.arrange();
  }
  private bed?:GainNode;
  private alternate=false;
  private duckLevel=-1;
  private tape=false;
  private phrase=false;
  private habitats?:RecordingLoops;
  private submerged=false;
  private diveTimer?:number;
  encounter(next:Encounter){
    if(this.combat===next)return;
    this.combat=next;this.arrange();
  }
  private arrange(){
    if(!this.ctx||!this.score||!this.bed)return;
    const song=!this.away&&!this.combat&&!this.submerged&&this.scene.special||scoreFor(this.away,!!this.scene.island,this.submerged,this.combat);
    this.score.set(song,this.destination);
    if(this.alternate!==!!song){
      this.alternate=!!song;
      this.bed.gain.setTargetAtTime(song?0:1,this.ctx.currentTime,.22);
    }
  }
  private islandBuses:GainNode[]=[];
  private islandBus(ctx:AudioContext,out:AudioNode){
    const gate=ctx.createGain();
    gate.gain.value=this.away?0:1;
    gate.connect(out);this.islandBuses.push(gate);
    return gate;
  }
  travel(on:boolean,place:'atlas'|'stars'='atlas'){
    resetWildlife();
    this.stopAtlasMotion();
    this.atlasWeatherTime=0;
    this.weather(quiet);
    this.away=on?place:null;
    this.destination='';
    this.combat=null;
    this.arrange();this.setDuck();
    for(const gate of this.islandBuses)gate.gain.setTargetAtTime(on?0:1,gate.context.currentTime,.015);
    if(on)this.media?.pause();
    else if(!document.hidden){void this.ctx?.resume().catch(()=>{});this.selectTrack()}
  }
  private ctx?:AudioContext;
  private scene={...quiet};
  private environment?:RecordingLoops;
  private movement?:RecordingLoops;
  private contact?:GelContact;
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
    tapeEvents.addEventListener('playing',()=>{this.tape=true;this.setDuck();});
    tapeEvents.addEventListener('end',()=>{this.tape=false;this.setDuck();});
    const unlock=()=>{
      if(document.hidden)return;
      let ctx=this.ctx;
      if(!ctx){
        if(typeof AudioContext==='undefined')return;
        ctx=new AudioContext();this.init(ctx);
      }
      if(ctx.state!=='running')void ctx.resume().catch(()=>{});
      this.score?.resume();
      if(this.media?.paused&&this.scene.island&&this.switchTimer===undefined)this.selectTrack();
    };
    for(const event of ['pointerdown','pointerup','keydown','click'])window.addEventListener(event,unlock,{capture:true,passive:true});
    bindPaper((key,v)=>{if(this.ctx)accent(this.ctx,output(this.ctx,'recorded'),key,v);});
    const suspend=()=>{resetWildlife();this.motion(null);this.score?.pause();this.media?.pause();void this.ctx?.suspend().catch(()=>{});};
    const resume=()=>{
      if(!this.ctx||document.hidden)return;
      void this.ctx.resume().catch(()=>{});
      this.score?.resume();if(this.switchTimer===undefined)this.selectTrack();
    };
    document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
    window.addEventListener('pagehide',suspend);window.addEventListener('pageshow',resume);
  }
  private init(ctx:AudioContext){
    this.ctx=ctx;
    this.duck=ctx.createGain();this.duck.connect(output(ctx,'music'));
    this.bed=ctx.createGain();this.bed.connect(this.duck);
    this.score=new JournalScore(ctx,this.duck);
    this.trackGain=ctx.createGain();this.trackGain.connect(this.bed);
    this.media=new Audio();this.media.preload='auto';
    this.media.onended=()=>{
      if(!this.radio||!this.current)return;
      this.radio.next();this.loadIsland(this.current);
      this.selectTrack();
    };
    this.media.onerror=()=>{
      if(!this.radio?.current||!this.current)return;
      this.radio.current=undefined;this.loadIsland(this.current);this.selectTrack();
    };
    ctx.createMediaElementSource(this.media).connect(this.trackGain);
    this.water=ctx.createBiquadFilter();this.water.type='lowpass';this.water.Q.value=.5;
    // Only habitat loops belong exclusively to the islands. Weather and
    // surface contacts follow the player into the atlas.
    this.water.connect(output(ctx,'ambient'));
    this.habitats=new RecordingLoops(ctx,this.islandBus(ctx,output(ctx,'ambient')),.48);
    attachFairy(ctx,on=>{this.phrase=on;this.setDuck();});
    this.environment=new RecordingLoops(ctx,this.water,.23);
    attachWildlife(ctx,this.water);
    const actions=output(ctx,'recorded');
    this.contact=new GelContact(ctx,actions);
    this.movement=new RecordingLoops(ctx,actions,.025);
    this.arrange();this.setDuck();
    attachEffects(ctx,()=>{this.biteUntil=ctx.currentTime+.85;this.setDuck();});
  }
  private islandGain(island:Island){
    if(!this.radio?.current)return trackGain[island];
    return island==='home'?1:.89;
  }
  private loadIsland(island:Island){
    this.media!.src=this.radio!.source(islandTracks[island]);
    const now=this.ctx!.currentTime,gain=this.trackGain!.gain;
    gain.cancelScheduledValues(now);gain.setValueAtTime(0,now);
    gain.linearRampToValueAtTime(this.islandGain(island),now+.65);
  }
  private selectTrack(){
    const media=this.media,ctx=this.ctx,island=this.scene.island;
    if(!media||!ctx||this.away)return;
    if(!island){media.pause();this.current=null;return;}
    if(document.hidden)return;
    if(this.current!==island){
      this.current=island;
      this.radio=island==='home'?new HomeRotation():voyageFor(island)??new Rotation(playlist(island));
      this.loadIsland(island);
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
      if(this.current&&this.scene.island===this.current)gain.setTargetAtTime(this.islandGain(this.current),this.ctx!.currentTime,.16);
      this.selectTrack();
    },360);
  }
  private setDuck(){
    if(!this.ctx||!this.duck)return;
    const t=this.ctx.currentTime;
    const level=this.tape ? 0 : this.phrase ? .22 : t<this.biteUntil ? .38 : !this.away&&this.scene.reading ? .46 : 1;
    if(level===this.duckLevel)return;
    this.duckLevel=level;
    this.duck.gain.setTargetAtTime(level,t,.14);
  }
  private weather(scene:Soundscape){
    if(!this.ctx||!this.environment||!this.water)return;
    this.water.frequency.setTargetAtTime(scene.submerged?490:scene.sheltered?1600:16000,this.ctx.currentTime,.28);
    for(const [name,level] of Object.entries(weatherLevels(scene)))
      this.environment.set('environment/'+name+'.ogg',level);
  }
  private atlasWeatherTime=0;
  private atlasWet=false;
  stopAtlasMotion(){
    this.motion(null);
    this.atlasWet=false;
  }
  atlasStep(dt:number,s:SlimeCharacter,w:{wind:number;rain:number;snow:number;cover:number;wet:number},_grass:number){
    if(this.away!=='atlas')return;
    const wet=s.swimming||s.submerged;
    if(wet&&!this.atlasWet)playCue('splash');
    this.atlasWet=wet;
    const speed=Math.hypot(s.velocity[0],s.submerged?s.velocity[1]:0,s.velocity[2]);
    const moving=speed>.55&&(wet||s.grounded);
    this.motion(moving?(wet?'swim':s.humanoid?null:'crawl'):null,speed);
    this.atlasWeatherTime-=dt;
    if(this.atlasWeatherTime<=0){
      this.atlasWeatherTime=.16;
      this.weather({...quiet,wind:w.wind,rain:w.rain,snow:w.snow,submerged:s.submerged});
      this.setDuck();
    }
  }
  motion(kind:'crawl'|'swim'|null,speed=4){
    const crawling=kind==='crawl',mix=contactMix(speed);
    this.movement?.set('close/adhesion.ogg',crawling?mix.level:0,mix.rate);
    // Keep just a little of the old dry friction underneath the gel.
    this.movement?.set('slime/ue-crawl.ogg',crawling?.052*mix.level:0,mix.rate);
    this.contact?.update(crawling,speed);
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
    if(typeof window!=='undefined'&&scene.submerged!==this.scene.submerged){
      window.clearTimeout(this.diveTimer);
      this.diveTimer=window.setTimeout(()=>{
        this.submerged=this.scene.submerged;this.arrange();
      },scene.submerged?950:550);
    }
    const transition=scene.special!==this.scene.special;
    this.scene=scene;
    if(changed)this.switchTrack();
    if(changed||transition)this.arrange();
    const ctx=this.ctx;if(!ctx||ctx.state!=='running')return;
    this.setDuck();
    this.weather(scene);
    for(const key of ['woods','garden','night','field']){
      const cold=field.snow||field.season===3;
      const insects=key==='night'||key==='field';
      const volume=insects&&(cold||field.rain)?0:cold?.10:.22;
      this.habitats!.set('fairy/'+key+'.ogg',scene.habitat===key&&!scene.submerged&&!scene.sheltered?volume*(1-.7*scene.rain):0);
    }
    this.habitats!.set('fairy/under.ogg',scene.submerged?.38:0);
    this.habitats!.set('fairy/prop.ogg',scene.planeSpeed===undefined?0:.16+Math.min(.28,scene.planeSpeed*.005),
      .8+Math.min(.46,(scene.planeSpeed??0)*.008));
    this.habitats!.set('fairy/wake.ogg',Math.min(.68,(scene.boatSpeed??0)*.055),.86+Math.min(.41,(scene.boatSpeed??0)*.03));
    if(scene.sandy&&scene.wind>.52&&!scene.sheltered&&!scene.submerged&&ctx.currentTime>=this.nextSandAt){
      this.surface('sand',scene.wind*.32);
      this.nextSandAt=ctx.currentTime+3+Math.random()*5;
    }
  }
}
