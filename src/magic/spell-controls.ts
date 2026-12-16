export const CHANNEL_DELAY_MS = 280;

type ChannelPhase = 'start' | 'hold' | 'release' | 'cancel';

/** A pointer belongs to its original action until it ends or is cancelled. */
export class SpellPress {
  private pointer: number | null = null;
  private since = 0;
  private element = 0;
  private channeling = false;

  constructor(private readonly channel: (element: number, phase: ChannelPhase, dt: number) => void,
              private readonly tap: () => void) {}

  begin(pointer: number, element: number, now: number) {
    if (this.pointer !== null) return;
    this.pointer = pointer;
    this.since = now;
    this.element = element;
  }

  progress(now: number) {
    return this.pointer === null ? 0 : Math.min(1, Math.max(0,(now - this.since) / CHANNEL_DELAY_MS));
  }

  step(now: number, dt: number) {
    if (this.pointer === null || now - this.since < CHANNEL_DELAY_MS) return;
    if (!this.channeling) {
      this.channeling = true;
      this.channel(this.element, 'start', 0);
    }
    if (dt > 0) this.channel(this.element, 'hold', dt);
  }

  end(pointer: number, now: number) {
    if (pointer !== this.pointer) return;
    this.step(now, 0);
    this.pointer = null;
    if (this.channeling) this.channel(this.element, 'release', 0);
    else this.tap();
    this.channeling = false;
  }

  cancel(pointer?: number) {
    if (pointer !== undefined && pointer !== this.pointer) return;
    if (this.channeling) this.channel(this.element, 'cancel', 0);
    this.pointer = null;
    this.channeling = false;
  }
}
