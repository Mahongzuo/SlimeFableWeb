import {playFairy,type FairyCue} from '../audio/fairy';
import { output } from '../audio/mix';
import { noiseBuffer } from '../audio/effects';
let audio: AudioContext | undefined;
export function wake() {
  if (typeof AudioContext !== 'undefined') {
    audio ??= new AudioContext();
    void audio.resume();
  }
}
export function cue(beat: string, fry = false) {
  if (!audio) return;
  const sounds:Record<string,FairyCue>={'切配':'chop','下锅':fry?'fry':'boil','掌勺':'stir','揭盖':'boil','装盘':'dish',ripen:'ripe',giant:'ripe','鸡':'chick'};
  if(sounds[beat]){playFairy(audio,output(audio,'recorded'),sounds[beat],.87,beat==='giant'?1.22:1);return;}
  score(audio, output(audio, 'effects'), audio.currentTime, beat, fry);
}
export function score(ctx: BaseAudioContext, bus: AudioNode, t: number, beat: string, fry: boolean) {
  function note(delay: number, hz: number, end: number, len: number, gain: number, noise = false) {
    const at = t + delay,
      env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0001, at + len);
    env.connect(bus);
    if (noise) {
      const src = ctx.createBufferSource(),
        f = ctx.createBiquadFilter();
      src.buffer = noiseBuffer(ctx);
      src.loop = true;
      f.type = 'bandpass';
      f.frequency.value = hz;
      f.Q.value = 0.75;
      src.connect(f).connect(env);
      src.start(at);
      src.stop(at + len);
      return;
    }
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + len);
    osc.connect(env);
    osc.start(at);
    osc.stop(at + len);
  }
  if (beat === '切配')
    for (let i = 0; i < 4; i++) {
      note(i * 0.21, 360, 90, 0.09, 0.12);
      note(i * 0.21, 1800, 0, 0.08, 0.2, true);
    }
  if (beat === '下锅') note(0, 900, 0, 0.65, 0.33, true);
  if (beat === '掌勺')
    for (let i = 0; i < 27; i++) {
      note(i * 0.09, fry ? 2600 : 430, 0, 0.35, 0.12, true);
      note(i * 0.09, 180 + 72 * (i % 4), 650, 0.062, fry ? 0.015 : 0.045);
    }
  if (beat === '揭盖') {
    note(0, 2100, 0, 1.1, 0.27, true);
    note(0, 960, 950, 0.28, 0.08);
  }
  if (beat === '装盘') {
    note(0.5, 660, 660, 0.43, 0.08);
    note(0.65, 990, 990, 0.62, 0.06);
  }
  if (beat === 'ripen' || beat === 'giant') {
    for (const [i, hz] of (beat === 'giant' ? [523, 659, 784, 1047, 1568] : [523, 659, 1047]).entries())
      note(0.115 * i, hz * 0.97, hz, 0.34, 0.064);
  }
  if (beat === '鸡') {
    for (let i = 0; i < 3; i++) note(0.17 * i, 1580 + i * 110, 2700, 0.105, 0.032);
  }
}
