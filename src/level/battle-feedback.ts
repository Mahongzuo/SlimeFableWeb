import {output} from '../audio/mix';
export {FluidEchoes} from '../home/forms/fluid-echo';

export class DodgeAudio {
 private audio?:AudioContext;
 private air?:GainNode;
 constructor(private ship:boolean){}
 play(){
  if(!this.audio){
   const ctx=this.audio=new AudioContext();
   const len=ctx.sampleRate*2,buffer=ctx.createBuffer(1,len,ctx.sampleRate),samples=buffer.getChannelData(0);
   let previous=0;
   for(let i=0;i<len;i++){previous=.97*previous+.03*(Math.random()*2-1);samples[i]=previous;}
   const wind=ctx.createBufferSource();wind.buffer=buffer;wind.loop=true;
   const filter=ctx.createBiquadFilter();filter.frequency.value=this.ship?680:1200;
   this.air=ctx.createGain();this.air.gain.value=.12;
   wind.connect(filter).connect(this.air).connect(output(ctx,'ambient'));wind.start();
  }
  void this.audio.resume().catch(()=>{});
 }
 perfect(){
  const a=this.audio;if(!a||!this.air)return;
  const t=a.currentTime,g=this.air.gain;g.cancelScheduledValues(t);g.setTargetAtTime(.016,t,.015);g.setTargetAtTime(.12,t+.19,.07);
  for(const [delay,pitch,amp] of [[0,740,.11],[.055,1110,.06],[.15,1480,.026]]){
   const tone=a.createOscillator(),env=a.createGain(),start=t+delay;tone.frequency.value=pitch;
   env.gain.setValueAtTime(.0001,start);env.gain.exponentialRampToValueAtTime(amp,start+.009);env.gain.exponentialRampToValueAtTime(.0001,start+.29);
   tone.connect(env).connect(output(a,'effects'));tone.start(start);tone.stop(start+.31);
  }
 }
 pause(){void this.audio?.suspend().catch(()=>{});}
}

