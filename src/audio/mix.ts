export const channels=['music','ambient','effects'] as const;
export type Channel=typeof channels[number];
interface Preferences {music:number; ambient:number; effects:number; muted:boolean}
const key='slimefable.sound.v1';
const defaults:Preferences={music:.64,ambient:.48,effects:.70,muted:false};
function load():Preferences{
  const p={...defaults};
  try{
    const data=JSON.parse(localStorage.getItem(key)??'{}');
    for(const c of channels)if(Number.isFinite(data[c]))p[c]=Math.max(0,Math.min(1,data[c]));
    p.muted=data.muted===true;
  }catch{ /* Storage is optional. */ }
  return p;
}
export let preferences=load();
const refresh=new EventTarget();
export function setPreference<K extends keyof Preferences>(name:K,value:Preferences[K]){
  preferences={...preferences,[name]:value};
  try{localStorage.setItem(key,JSON.stringify(preferences));}catch{}
  refresh.dispatchEvent(new Event('change'));
}
if(typeof window!=='undefined')window.addEventListener('storage',e=>{
  if(e.key!==key&&e.key!==null)return;
  preferences=load();refresh.dispatchEvent(new Event('change'));
});
// Recorded action sounds share the effects slider and bypass the synth's low-pass filter.
const busesByName=[...channels,'recorded'] as const;
type Bus=typeof busesByName[number];
const outputs=new WeakMap<BaseAudioContext,Record<Bus,GainNode>>();
/** Existing level-specific mute/pause controls stay upstream of the shared preferences. */
export function output(ctx:BaseAudioContext,channel:Bus){
  let buses=outputs.get(ctx);
  if(!buses){
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-12;limiter.knee.value=9;limiter.ratio.value=5;
    limiter.attack.value=.004;limiter.release.value=.19;limiter.connect(ctx.destination);
    const filters=ctx.createBiquadFilter();filters.type='lowpass';filters.frequency.value=3700;filters.Q.value=.55;
    buses={music:ctx.createGain(),ambient:ctx.createGain(),effects:ctx.createGain(),recorded:ctx.createGain()};
    buses.recorded.connect(limiter);buses.music.connect(limiter);buses.ambient.connect(limiter);buses.effects.connect(filters).connect(limiter);
    outputs.set(ctx,buses);
    const update=(instant:boolean)=>{
      for(const c of busesByName){
        const v=preferences.muted||document.hidden?0:preferences[c==='recorded'?'effects':c];
        if(instant)buses![c].gain.value=v;
        else buses![c].gain.setTargetAtTime(v,ctx.currentTime,.025);
      }
    };
    update(true);
    const changed=()=>update(false);
    refresh.addEventListener('change',changed);document.addEventListener('visibilitychange',changed);
    const closed=()=>{
      if(ctx.state!=='closed')return;
      refresh.removeEventListener('change',changed);document.removeEventListener('visibilitychange',changed);
      ctx.removeEventListener('statechange',closed);
    };
    ctx.addEventListener('statechange',closed);
  }
  return buses[channel];
}
