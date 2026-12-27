import { dailyModes } from '../../content/daily-modes';
import { days } from '../../content/registry';
import { gatesFor } from '../game/mode-gates';
import type { SaveData } from '../game/save-codec';
import { ITEMS } from '../life/catalog';

const routes = new Map<string, number>();
const chapters = new Set<string>();
for (const day of Object.values(days)) {
  gatesFor(day).forEach((gate, index) => {
    if (gate?.type === 'story') {
      for (const story of gate.stories) {
        chapters.add(story.id);
        routes.set(story.id, index + 1);
      }
      for (const archived of gate.archive) routes.set(archived.saveId, index + 1);
    } else if (gate) {
      for(const mode of [gate.challenge,...(gate.additional ?? [])]) if(mode) routes.set(mode.saveId,index+1);
    }
  });
}
const validSouvenirs = new Set([...chapters, ...dailyModes.map(mode => mode.saveId)]);

export function earned(save: SaveData): string[] {
  const result: string[] = [];
  const add = (id: string, condition: unknown) => { if(condition) result.push(id); };
  const counts = Array(7).fill(0);
  let history = 0;
  for(const id of new Set(save.completed)) {
    const gate=routes.get(id);
    if(gate) counts[gate]++;
    if(chapters.has(id)) history++;
  }
  for(let i=1;i<=6;i++) add('GATE_'+i, counts[i]);
  add('GATES_ALL',counts.slice(1).every(n=>n>0));
  for(const n of [5,20,50,100]) add('HISTORY_'+n,history>=n);
  const unique = new Set(save.souvenirs.filter(id=>validSouvenirs.has(id))).size;
  for(const n of [1,10,30,100]) add('SOUV_'+n,unique>=n);
  ['DEFENSE','MATCH','SKIRMISH','RPG'].forEach((name,i)=>add(name+'_5',counts[i+3]>=5));
  const life=save.life, home=life.home, ranch=home?.ranch, records=life.records;
  add('HOUSE_FIRST',home?.placed?.some(p=>p.house));
  add('RANCH_FIRST',ranch?.starter==='claimed'||ranch?.animals.length);
  add('CARE_FIRST',ranch?.animals.some(p=>p.lastPetDay||p.lastFedDay));
  add('PLANT_FIRST',Object.values(life.plots).some(Boolean));
  add('HARVEST_FIRST',(life.cropHarvestRevision??0)>0);
  add('FRIEND_FIRST',Object.keys(life.people?.known??{}).length);
  add('FISH_5',Object.keys(life.dex).filter(k=>ITEMS[k]?.kind==='fish').length>=5);
  const perfect=home?.fishing?.perfectCatches??0;
  add('FISH_PERFECT',perfect>=1);
  add('FISH_PERFECT_5',perfect>=5);
  add('VOYAGE_FIRST',records['voyage-distance']>0);
  add('VOYAGE_WAVE',records['voyage-waves']>=1);
  add('SPORT_FIRST',life.sports?.matches);
  const cups=['football','basketball','tennis','badminton','swim'];
  for (const sport of cups) add('CUP_'+sport.toUpperCase(), records['sports-cup-'+sport]>=1);
  add('CUP_GOLD',cups.some(s=>records['sports-cup-'+s]>=3));
  const planets=Object.values(save.starTravel?.visits??{}).filter(v=>v.visits>0).length;
  for(const n of [1,5,10]) add('STAR_'+n,planets>=n);
  return result;
}
