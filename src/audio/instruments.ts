import type {Instrument,Note} from './score';

// Harmonic amplitudes keep even the flute and reed soft in their upper registers.
const timbres: Record<Instrument,{harmonics:number[]; attack:number; sustain:number; tail:number}>={
  flute:{harmonics:[1,.17,.09,.026],attack:.058,sustain:.77,tail:.12},
  reed:{harmonics:[1,.095,.34,.04,.09],attack:.043,sustain:.72,tail:.12},
  guitar:{harmonics:[1,.42,.20,.085,.034],attack:.009,sustain:.16,tail:.19},
  harp:{harmonics:[1,.31,.17,.065,.026],attack:.013,sustain:.19,tail:.28},
  keys:{harmonics:[1,.34,.11,.045],attack:.018,sustain:.35,tail:.23},
  mallet:{harmonics:[1,.04,.011,.28,.013],attack:.009,sustain:.10,tail:.19},
  bass:{harmonics:[1,.28,.10],attack:.021,sustain:.31,tail:.13},
  wood:{harmonics:[1,.17,.31],attack:.006,sustain:.035,tail:.055},
};
const waves=new WeakMap<BaseAudioContext,Map<Instrument,PeriodicWave>>();
export function voice(ctx:BaseAudioContext,out:AudioNode,n:Note,when:number,secondsPerBeat:number){
  const spec=timbres[n.voice];
  let bank=waves.get(ctx);
  if(!bank){bank=new Map();waves.set(ctx,bank);}
  let wave=bank.get(n.voice);
  if(!wave){
    const imag=new Float32Array([0,...spec.harmonics]);
    wave=ctx.createPeriodicWave(new Float32Array(imag.length),imag);
    bank.set(n.voice,wave);
  }
  const osc=ctx.createOscillator(),env=ctx.createGain(),pan=ctx.createStereoPanner();
  const hold=Math.max(spec.attack+.015,n.duration*secondsPerBeat),end=when+hold+spec.tail;
  const freq=440*2**((n.midi-69)/12);
  osc.setPeriodicWave(wave);
  osc.frequency.setValueAtTime(freq*(n.voice==='wood'?1.25: .998),when);
  osc.frequency.exponentialRampToValueAtTime(freq,when+spec.attack);
  if((n.voice==='flute'||n.voice==='reed')&&hold>.28){
    const depth=n.voice==='flute'?4.8:3.4;
    const length=Math.min(1.8,hold-.12),curve=new Float32Array(40);
    for(let i=0;i<curve.length;i++){
      const sec=length*i/(curve.length-1);
      curve[i]=Math.sin(sec*2*Math.PI*4.7)*depth*Math.min(1,sec/.24);
    }
    osc.detune.setValueCurveAtTime(curve,when+.12,length);
  }
  const amp=env.gain;
  amp.setValueAtTime(.00001,when);amp.linearRampToValueAtTime(n.level,when+spec.attack);
  amp.exponentialRampToValueAtTime(n.level*spec.sustain,when+hold);
  amp.exponentialRampToValueAtTime(.00001,end);
  pan.pan.value=n.pan;
  osc.connect(env).connect(pan).connect(out);osc.start(when);osc.stop(end+.005);
  osc.onended=()=>{osc.disconnect();env.disconnect();pan.disconnect();};
}
