import {CROP_META, CROPS} from './catalog';
import {isMuseumHallRestored} from './museum';
import {addItem, record, takeItem, type LifeData, type PlotState} from './state';
/**
 * Terrace farming, all in real time. A crop only grows while it is wet: one watering keeps the soil wet for
 * WATER_MS (water element: twice as long). Weeds may sprout when watered and halve growth until burnt (fire).
 * `watered` is when the soil dries; `grown` is growth banked up to the last watering.
 */
export function giftStarterSeeds(life:LifeData){
 // Version 1 only covered five crops. Keep old inventory and grant the full pack once.
 if(life.records['gift-seeds']>=2)return false;
 for(const seed of Object.keys(CROPS))addItem(life,seed,5);
 life.records['gift-seeds']=2;
 return true
}
export const WATER_MS = 10 * 60_000, WITHER_MS = 24 * 3600_000, WEED_CHANCE = .15;
export const PLOT_IDS = [1, 2, 3].flatMap(t => [0, 1, 2].map(r => `farm-${t}-${r}`));
export type PlotPhase = 'empty' | 'sprout' | 'growing' | 'ripe' | 'withered';
const spec = (p: PlotState) => CROPS[p.crop];
const rateOf = (p: PlotState, now?: number) => {
  const weedMul = p.weeds ? .5 : 1;
  const warmMul = p.warmBoost ? 1.35 : 1;
  const steamMul = p.steamUntil && (now === undefined || now < p.steamUntil) ? 1.45 : 1;
  const seasonMul = p.seasonBoost ? 1.25 : 1;
  const museumMul = p.museumBoost ? 1.25 : 1;
  const chillMul = p.chilledUntil && (now === undefined || now < p.chilledUntil) ? .7 : 1;
  return weedMul * warmMul * steamMul * seasonMul * museumMul * chillMul;
};
/** Growth since the last watering that has not been banked yet. Wet window ends at `watered`. */
function pending(p: PlotState, now: number, wetFrom: number) { const ms = Math.max(0, Math.min(now, p.watered) - wetFrom); return ms * rateOf(p, now); }
const wetFrom = (p: PlotState) => p.wetFrom ?? p.planted;
export function growth(p: PlotState, now: number) { const s = spec(p); return s ? Math.min(1, (p.grown + pending(p, now, wetFrom(p))) / s.growMs) : 0; }
/** When the crop became (or will become) ripe, assuming no more watering. */
function ripeAt(p: PlotState) { const s = spec(p), left = s.growMs - p.grown, rate = rateOf(p), at = wetFrom(p) + left / rate; return at <= p.watered ? at : Infinity; }
export function phase(p: PlotState | null | undefined, now: number): PlotPhase {
  if (!p) return 'empty'; const g = growth(p, now);
  if (g >= 1) return now - (p.grown >= spec(p).growMs ? p.ripeSince ?? wetFrom(p) : ripeAt(p)) > WITHER_MS ? 'withered' : 'ripe';
  return g < .25 ? 'sprout' : 'growing';
}
export function plant(life: LifeData, plot: string, seed: string, now: number) {
  if (life.plots[plot] || !CROPS[seed] || !takeItem(life, seed)) return false;
  life.plots[plot] = {crop: seed, planted: now, watered: now, grown: 0}; return true;
}
export function water(life: LifeData, plot: string, now: number, element: number, rand: () => number) {
  const p = life.plots[plot]; if (!p || phase(p, now) === 'ripe' || phase(p, now) === 'withered') return false;
  const was = growth(p, now) * spec(p).growMs; p.grown = Math.min(spec(p).growMs, was);
  p.wetFrom = now; p.watered = now + (element === 0 ? 2 : 1) * WATER_MS;
  if (p.grown >= spec(p).growMs) p.ripeSince = now;
  if (!p.weeds && rand() < WEED_CHANCE) p.weeds = true;
  return true;
}
export function burnWeeds(life: LifeData, plot: string, now: number) {
  const p = life.plots[plot]; if (!p?.weeds) return false;
  p.grown = growth(p, now) * spec(p).growMs; p.wetFrom = Math.min(now, p.watered); p.weeds = false; return true;
}
export function harvest(life: LifeData, plot: string, now: number, rand: () => number): {item: string; n: number} | null {
  const p = life.plots[plot], ph = phase(p, now); if (!p || (ph !== 'ripe' && ph !== 'withered')) return null;
  life.plots[plot] = null; if (ph === 'withered') return {item: 'withered', n: 0};
  decideGiant(life,p,now,rand);life.plots[plot]=afterPicking(p,now);
  const s = spec(p), n = (s.yield[0] + Math.floor(rand() * (s.yield[1] - s.yield[0] + 1)))*(p.giantKg?3:1);
  addItem(life, s.crop, n); record(life, s.crop, n); return {item: s.crop, n};
}

export const stages=['播种','萌芽','幼苗','生长','孕育','成熟','枯萎'];
export function stage(p:PlotState,t:number){
 if(phase(p,t)==='withered')return 6;
 const g=growth(p,t);return [0.05,.2,.4,.65,1].filter(x=>g>=x).length;
}
export function estimate(p:PlotState,t:number){
 return Math.ceil((1-growth(p,t))*CROPS[p.crop].growMs/rateOf(p,t)/1000);
}
export function decideGiant(l:LifeData,p:PlotState,t:number,rand=Math.random){
 if(!['seed-corn','seed-cabbage'].includes(p.crop)||p.giantKg!==undefined||phase(p,t)!=='ripe')return false;
 p.giantKg=(p.fertility??0)>=.5&&p.pollinated&&rand()<(p.variant==='rare'?.25:.1)?Math.round(100+rand()*240)/10:0;
 if(p.giantKg){const id='giant-'+p.crop;l.records[id]=Math.max(l.records[id]??0,p.giantKg);l.records[id+'-first']??=t}
 return true;
}
export function afterPicking(p:PlotState,t:number):PlotState|null{
 if(p.crop!=='seed-tomato'||(p.round??1)>=3)return null;
 return {crop:p.crop,planted:t,grown:CROPS[p.crop].growMs*.6,round:(p.round??1)+1,wetFrom:t,watered:Math.max(t,p.watered),fertility:p.fertility};
}

export interface PlotWeatherEnv {
  raining: boolean;
  snowing: boolean;
  season: number;
  hasWarmShield?: boolean;
}

/**
 * Syncs real weather, current season, and restored Museum Halls (Farming +25%, Astronomy double rain retention)
 * onto a planted plot. Returns true if the plot state changed.
 */
export function syncPlotEnvironment(life: LifeData, plotId: string, env: PlotWeatherEnv, now: number): boolean {
  const p = life.plots[plotId];
  const ph = phase(p, now);
  if (!p || ph === 'empty' || ph === 'withered') return false;
  let changed = false;
  const wantSeason = CROP_META[p.crop]?.preferredSeason === env.season;
  if (!!p.seasonBoost !== wantSeason) {
    p.seasonBoost = wantSeason;
    changed = true;
  }
  const wantMuseum = isMuseumHallRestored(life, 'farming');
  if (!!p.museumBoost !== wantMuseum) {
    p.museumBoost = wantMuseum;
    changed = true;
  }
  if (env.raining && ph !== 'ripe') {
    const astro = isMuseumHallRestored(life, 'astronomy');
    const desiredEnd = now + (astro ? 2 : 1) * WATER_MS;
    if (p.watered < desiredEnd - 60_000) {
      const was = growth(p, now) * spec(p).growMs;
      p.grown = Math.min(spec(p).growMs, was);
      p.wetFrom = now;
      p.watered = Math.max(p.watered, desiredEnd);
      if (p.grown >= spec(p).growMs && !p.ripeSince) p.ripeSince = now;
      changed = true;
    }
  }
  const chilled = env.snowing && !env.hasWarmShield && !p.warmBoost && (!p.steamUntil || now >= p.steamUntil);
  if (chilled) {
    if (!p.chilledUntil || p.chilledUntil < now + 30_000) {
      p.chilledUntil = now + 90_000;
      changed = true;
    }
  } else if (p.chilledUntil) {
    p.chilledUntil = undefined;
    changed = true;
  }
  return changed;
}
