import {ARTISAN_RECIPES, collectMachine, startMachine} from './artisan';
import {hasBuff} from './cooking';
import {recordRoutineAction} from './daily-routine';
import {ensureHome, type LifeData} from './state';
import {addHomeXp} from './unlocks';

export const MILL_ID='native-terrace-mill';
export const millRecipes=ARTISAN_RECIPES.filter(r=>['mill-flour','mill-rice','mill-coffee'].includes(r.id));
export const MILL_RADIANS=.68;
export type MillAction='gate'|'water'|'frost'|'fire';

/** One saved batch. Rain is sampled live, offline time uses normal spring flow. */
export class MillDrive {
  private readonly state;
  speed=0;
  flow=0;
  angle=0;
  frozen=false;
  boosted=false;
  constructor(readonly life:LifeData, now=Date.now()){
    this.state=ensureHome(life).terraceMill??={closed:false,iceUntil:0,rushUntil:0};
    this.flow=this.speed=this.target(now,0);
    this.tick(0,0,now);
  }
  get closed(){return this.state.closed;}
  get slot(){return this.life.home?.machines?.[MILL_ID];}
  get progress(){
    const slot=this.slot;
    return slot?.wheel?slot.wheel.ms/slot.durationMs:0;
  }
  get running(){return !this.closed&&!this.frozen&&this.speed>.04;}
  private target(now:number,rain:number){
    this.frozen=this.state.iceUntil>now;
    this.boosted=this.state.rushUntil>now;
    return this.closed||this.frozen?0:1+Math.min(1,Math.max(0,rain))*.6+(this.boosted?1:0);
  }
  tick(dt:number,rain:number,now=Date.now()){
    const rate=this.target(now,rain);
    if(this.frozen)this.flow=this.speed=0;
    this.flow+=(rate-this.flow)*(1-Math.exp(-4*dt));
    this.speed+=(this.flow-this.speed)*(1-Math.exp(-1.9*dt));
    if(!rate&&this.flow<.01)this.flow=0;
    if(!rate&&this.speed<.01)this.speed=0;
    this.angle=(this.angle-this.speed*MILL_RADIANS*dt)%(2*Math.PI);
    const slot=this.slot,work=slot?.wheel;
    if(!slot||!work||now<=work.at||work.ms>=slot.durationMs)return;
    const elapsed=now-work.at;
    let ms=this.running?elapsed*this.speed:0;
    if(!dt||elapsed>2000){
      // A suspended tab must not extend a timed boost or mill through a frozen sluice.
      const from=Math.max(work.at,this.state.iceUntil);
      ms=this.closed?0:Math.max(0,now-from)+Math.max(0,Math.min(now,this.state.rushUntil)-from);
    }
    const level=this.life.home?.level??1;
    work.ms=Math.min(slot.durationMs,work.ms+ms*(level>=9?1.25:level>=7?1.15:1)*(hasBuff(this.life,'artisan_speed',now)?1.25:1));
    work.at=now;
  }
  control(action:MillAction,now=Date.now()){
    if(action==='water'&&(this.closed||this.frozen||this.boosted))return false;
    if(action==='fire'&&!this.frozen)return false;
    if(action==='frost'&&(this.frozen||this.closed))return false;
    if(action==='gate')this.state.closed=!this.closed;
    if(action==='water')this.state.rushUntil=now+30000;
    if(action==='frost')this.state.iceUntil=now+8000;
    if(action==='fire')this.state.iceUntil=0;
    if(this.slot?.wheel)this.slot.wheel.at=now;
    this.target(now,0);
    if(this.frozen)this.flow=this.speed=0;
    return true;
  }
  start(id:string,now=Date.now()){
    if(!this.running||!millRecipes.some(r=>r.id===id))return false;
    const {slot}=startMachine(this.life,MILL_ID,id,now);
    if(!slot)return false;
    slot.wheel={at:now,ms:0};
    return true;
  }
  collect(now=Date.now()){
    if(this.progress<1)return false;
    if(!collectMachine(this.life,MILL_ID,now).ok)return false;
    addHomeXp(this.life,14);
    recordRoutineAction(this.life,'artisan_work');
    return true;
  }
}
