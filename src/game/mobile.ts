/** Classify tablets that request the desktop Safari site, without treating touch PCs as phones. */
export function isMobileDevice(nav: Pick<Navigator,'userAgent'|'maxTouchPoints'|'platform'>) {
  return /Android|iPhone|iPad|iPod/i.test(nav.userAgent) ||
    (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}
export const mobile = typeof navigator !== 'undefined' && isMobileDevice(navigator);

// A missed frame does not force another whole two-vsync wait. The game clocks
// still read elapsed time between accepted frames.
// Levels 2 and 3 deliberately share a scale. Step down in decoration cost
// before reallocating render targets, and wait 12 calm seconds to step up.
const SCALES=[.55,.625,.7,.7,.775,.85];
export class MobileBudget {
  private deadline=0;
  private last=0;
  private samples=0;
  private duration=0;
  private calm=0;
  auto=true;
  level=3;
  get scale(){return SCALES[this.level]}
  get pressure(){return this.auto&&this.level<=2}
  reset(auto:boolean){
    this.auto=auto;this.level=3;
    this.last=this.deadline=this.calm=this.samples=this.duration=0;
  }
  due(now:number,changed?:()=>void){
    if(!this.auto)return true;
    const period=1000/30;
    if(now+1.25<this.deadline)return false;
    const elapsed=now-this.last;
    this.deadline=Math.max(now+period*.5, this.deadline+period);
    if(!this.last||elapsed>250){
      this.deadline=now+period;this.last=now;this.duration=this.samples=this.calm=0;
      return true;
    }
    this.last=now;
    this.duration+=elapsed;this.samples++;
    if(this.duration>=2000){
      const avg=this.duration/this.samples;
      this.calm=avg<34.2?this.calm+1:0;
      if(avg>36&&this.level>0){
        this.level--;
        changed?.();
      }else if(this.calm>=6&&this.level<SCALES.length-1){
        this.level++;
        this.calm=0;changed?.();
      }
      this.duration=this.samples=0;
    }
    return true;
  }
}
export const mobileBudget=new MobileBudget();
