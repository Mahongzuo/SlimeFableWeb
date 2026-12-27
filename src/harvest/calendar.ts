import {L, tx} from '../i18n/locale';
import {beijingDay} from '../life/clock';
import {addItem, type LifeData, type RoutineActionKind} from '../life/state';
import type {Project} from '../journey/state';

const dayMs = 86400000;
export function weekOf(day: string) {
  // day is already a Beijing civil date. Anchor to a Monday, independent of host time zone.
  return Math.floor((Date.parse(day + 'T00:00:00Z') - Date.UTC(2026, 0, 5)) / (7 * dayMs));
}
export const seasons = [
  L('春日纸鸢', 'Spring kites'), L('夏夜音乐', 'Summer music'),
  L('秋收集市', 'Harvest market'), L('冬日观星', 'Winter skies'),
];
export const seasonId = (week: number) => (week % 4 + 4) % 4;
export const seasonColors = [0x699949, 0x117f8f, 0xcd6629, 0x6266be];
export const stageHints = [
  L('去风车公园陪阿筝试风，或放飞纸鸢。','Check the wind with Zheng at Windmill Park or fly a kite.'),
  L('在公园与冬冬合拍，或到海风音乐台合奏。','Join Dong’s beat in the park or perform on the Sea Stage.'),
  L('收获一块田，或在风物集市招待试吃。','Harvest a crop or host a tasting at the Market.'),
  L('在星光观测台放映、每日观星或向博物苑捐献。','Project the sky, claim your daily stargazing gift or donate to the museum.'),
];
type Activity = RoutineActionKind | Project | 'kite' | 'drum' | 'invite' | 'greet';
export const tracks = [
  [L('收获农作物', 'Harvest a crop'), L('钓到一条鱼', 'Catch a fish'), L('在工坊加工', 'Work at a machine'), L('照料伙伴', 'Care for a friend')],
  [L('观察野外动物', 'Observe wildlife'), L('出海航行', 'Go sailing'), L('采集星球物产', 'Explore a planet'), L('探索地图册', 'Explore the atlas')],
];
const actions:Activity[][][] = [
  [['farm_harvest'], ['fish_catch'], ['artisan_work'], ['pet_care']],
  [['ecology_spot','wildlife_meet'], ['voyage_sail'], ['star_explore'], ['atlas_explore']],
  [['kite'], ['drum','music'], ['farm_harvest','market','invite'], ['sky','stargaze_or_museum']],
];
export function noteActivity(life:LifeData, action:Activity, day=beijingDay()) {
  const week=weekOf(day);
  if (!Number.isFinite(week)) return;
  const stage=seasonId(week);
  actions.forEach((track,i) => {
    if(track[stage].includes(action)) life.records['harvest/week/'+week+'/'+i]??=1;
  });
  // The local route to the stage and dome does not require a time gate or a crossing.
  if(action==='drum') life.records['harvest/drum']=1;
  if(action==='kite') life.records['harvest/kite']=1;
  if(action==='fish_catch'||action==='stargaze_or_museum') life.records['harvest/sky']=1;
  if(action==='farm_harvest') life.records['harvest/crop']=1;
}
export function tickets(life:LifeData, day=beijingDay()) {
  const now=weekOf(day);
  const pending = Object.keys(life.records).flatMap(key=>{
    const m=/^harvest\/week\/(-?\d+)\/([012])$/.exec(key);
    if(!m||life.records[key]!==1||+m[1]>=now)return [];
    return [{week:+m[1],i:+m[2],key}];
  }).sort((a,b)=>b.week-a.week);
  return [...actions.map((_,i)=>({week:now,i,key:'harvest/week/'+now+'/'+i})),...pending];
}
export function collectTicket(life:LifeData, key:string, day=beijingDay()){
  const ticket=tickets(life,day).find(t=>t.key===key);
  if(!ticket||life.records[key]!==1)return false;
  life.records[key]=2;
  addItem(life,'bait-seasons',2);
  if(ticket.i===2)life.records['harvest/season/'+seasonId(ticket.week)]=1;
  return true;
}
export function ticketLabel(i:number,week:number){
  const s=seasonId(week);
  return tx(i===2?stageHints[s]:tracks[i][s]);
}
