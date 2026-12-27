/** Run with tsx. Export the same IDs, sites and calendar rules used by the live game. */
import {writeFileSync, mkdirSync} from 'node:fs';
import {ecologyCatalog,ecologyZones,ecologyKinds} from '../src/home/ecology/catalog';
import {animalRule,hasAnimalRule} from '../src/home/ecology/seasons';
import {CRITTER_KINDS} from '../src/life/critters';
import {HABITAT_SPECIES} from '../src/life/habitat';
import {RANCH_SPECIES} from '../src/life/ranch';

const folder='qa/evidence/seasonal-wildlife';
mkdirSync(folder,{recursive:true});
const text=['# 群岛出没表','',
'季节按游戏世界时间计算。只列野生出现条件。玩家收养的伙伴、摆件、剧情和钓鱼另按各自逻辑处理。保护区、建造来客与牧场遭遇还要满足原有栖息地和解锁条件。',
'',
'「避雪」包括切到降雪、当前正在下雪及残雪未化。适合的气候恢复并稳定后，才重新参与附近点位筛选。海洋和史前条目保留原有水域或特殊场景规则。','',
'|名称|标识|类别|范围|季节|时段|天气|','|---|---|---|---|---|---|---|'];
function row(id:string,name:string,kind:string,zone:string){
  if(!hasAnimalRule(id))throw new Error(id);
  const r=animalRule(id);
  const seasons=['春','夏','秋','冬'].filter((_,i)=>r.months&(1<<i)).join('');
  const hours={any:'全天',day:'06–19',night:'19–06',evening:'16–22'}[r.hours];
  const weather={all:'不限',warm:'避雪',dry:'避雨雪',wet:'雨中或雨后，避雪'}[r.weather];
  text.push('|'+[name,id,kind,zone,seasons,hours,weather].join('|')+'|');
}
for(const s of ecologyCatalog)row(s.id,s.name,ecologyKinds[s.kind],ecologyZones[s.zone]);
for(const s of CRITTER_KINDS)row(s.id,s.id.slice(8),'接触捕捉',s.zone);
for(const s of HABITAT_SPECIES)row(s.id,s.name,'建造来客','对应搭建条件');
for(const s of RANCH_SPECIES)row(s.id,s.name,'牧场与保护区',s.zones.join('、')||'单独解锁');
writeFileSync(folder+'/calendar.md',text.join('\n')+'\n');
