export const RESET_HOLD_MS=1200;

/** Short taps toggle. A held Alt always restores the previous camera control. */
export class CursorGesture {
  private since=0;
  private used=false;
  latched=false;
  down(now:number){this.since=now;this.used=false;}
  use(){this.used=true;}
  release(now:number){
    this.latched=!this.latched&&!this.used&&now-this.since<260;
    return this.latched;
  }
  reset(){this.latched=false;this.used=true;}
}
