import {foregroundMusic} from '../../audio/journal';
import { output } from '../../audio/mix';
import type { Tape } from './progress';
let ctx: AudioContext | undefined;
let bus: GainNode | undefined;
export function stopMusic() {
  if (bus) {
    foregroundMusic(0);
    bus.disconnect();
    bus = undefined;
  }
}
function start() {
  if (typeof AudioContext === 'undefined') return;
  try {
    const c = (ctx ??= new AudioContext());
    void c.resume().catch(() => {});
    return c;
  } catch {
    return;
  }
}
// Eight little instruments. Noise is an envelope-shaped surf, steam or rain bed.
function hit(c: AudioContext, b: AudioNode, i: number, t: number, f: number, d = 0.32, amp = 0.08) {
  const g = c.createGain(),
    o = c.createOscillator();
  o.type = i === 3 ? 'sawtooth' : i === 1 || i === 5 ? 'triangle' : 'sine';
  const base = [134, 74, 320, f, 2 * f, 1420, 1.5 * f, 920][i];
  o.frequency.setValueAtTime(base, t);
  o.frequency.exponentialRampToValueAtTime(i === 0 ? 46 : i === 7 ? 1650 : base * 0.994, t + d * 0.36);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(amp, t + (i === 2 ? 0.11 : 0.009));
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  g.connect(b);
  o.connect(g);
  o.start(t);
  o.stop(t + d);
  if ([0, 1, 2, 5, 7].includes(i)) {
    const n = c.createBufferSource(),
      buffer = c.createBuffer(1, Math.ceil(c.sampleRate * (i === 2 ? d : 0.065)), c.sampleRate),
      a = buffer.getChannelData(0);
    for (let j = 0; j < a.length; j++) a[j] = (Math.random() - 0.5) * (1 - j / a.length) * 1.6;
    n.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.frequency.value = i === 5 ? 7600 : i === 2 ? 1800 : 3200;
    n.connect(filter);
    filter.connect(g);
    n.start(t);
  }
}
export function sample(i: number) {
  const c = start();
  if (!c) return;
  hit(c, output(c, 'effects'), i, c.currentTime + 0.01, 330, i === 2 ? 1.6 : 0.52, 0.14);
}
export function playTape(tape: Tape) {
  stopMusic();
  const c = start(),
    dt = 60 / tape.bpm;
  if (c) {
    const b = (bus = c.createGain());
    foregroundMusic(32*dt+1);
    b.connect(output(c, 'music'));
    const notes = tape.melody ? [9, 7, 4, 0, 2, 4, 7, 2] : [0, 4, 7, 12, 9, 7, 4, 2];
    for (let j = 0; j < 64; j++) {
      const i = tape.order[Math.floor(j / 8)],
        t = c.currentTime + 0.06 + (j * dt) / 2,
        f = 220 * 2 ** ((notes[j % 8] + [0, -3, 2, 0][Math.floor(j / 16)]) / 12);
      if (j % 8 === 0 || j % 8 === 3 || j % 8 === 6) hit(c, b, i, t, f, i === 2 ? 1.55 : 0.42, 0.13);
      hit(c, b, 6, t, f, 0.48, j % 2 ? 0.042 : 0.065);
      if (j % 4 === 0) hit(c, b, 0, t, 90, 0.35, 0.135);
      const fill = tape.beats[j % 8];
      if (fill !== undefined) hit(c, b, [4, 1, 5][fill], t, f / 2, 0.23, 0.062);
    }
  }
  return 32 * dt;
}
