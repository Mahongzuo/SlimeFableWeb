import { withRecording } from './recordings';
import { preferences } from './mix';

// Keep sustained movement behind the other action cues, especially the sharper releases.
const rollGain = 10 ** (-6 / 20);
const peelGain = 10 ** (-9 / 20);

export function contactMix(speed: number) {
  const glide = Math.min(1, Math.max(0, (speed - 0.55) / 5.5));
  return {
    level: (0.48 + 0.34 * glide) * rollGain,
    rate: 0.79 + 0.31 * glide,
    peel: (0.32 + 0.18 * glide) * peelGain,
  };
}

// Transient suction at first contact and intermittent stretches of the skin.
// Audio time keeps the texture independent of the rendering frame rate.
export class GelContact {
  private moving = false;
  private index = 0;
  private next = 0;
  private source?: AudioBufferSourceNode;
  private gain?: GainNode;
  private generation = 0;
  constructor(
    private ctx: AudioContext,
    private out: AudioNode,
  ) {}
  update(active: boolean, speed: number) {
    const ctx = this.ctx,
      now = ctx.currentTime;
    if (!active || !preferences.effects || preferences.muted || document.hidden || ctx.state !== 'running') {
      if (!this.moving) return;
      this.moving = false;
      this.generation++;
      this.gain?.gain.setTargetAtTime(0, now, 0.014);
      this.source?.stop(now + 0.07);
      this.source = undefined;
      this.gain = undefined;
      this.next = Math.min(this.next, now + 0.13);
      return;
    }
    const onset = !this.moving;
    this.moving = true;
    if (now < this.next) return;
    const { rate, peel } = contactMix(speed);
    this.next = now + (0.62 + Math.random() * 0.53) / rate;
    const generation = ++this.generation;
    this.index = (this.index + 1 + Math.floor(Math.random() * 2)) % 3;
    withRecording(ctx, 'close/release.ogg', (buffer) => {
      if (
        !buffer ||
        generation !== this.generation ||
        !this.moving ||
        preferences.muted ||
        !preferences.effects ||
        ctx.currentTime - now > 0.22 ||
        ctx.state !== 'running' ||
        document.hidden
      )
        return;
      const source = (this.source = ctx.createBufferSource()),
        gain = (this.gain = ctx.createGain());
      source.buffer = buffer;
      source.playbackRate.value = rate * (0.87 + Math.random() * 0.12);
      gain.gain.value = peel * (onset ? 1 : 0.8);
      source.connect(gain).connect(this.out);
      source.onended = () => {
        if (this.source === source) {
          this.source = undefined;
          this.gain = undefined;
        }
        source.disconnect();
        gain.disconnect();
      };
      source.start(0, this.index * 0.5, 0.49);
    });
  }
}
