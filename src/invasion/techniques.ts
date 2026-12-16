import type {Boss,Species} from './book';
import {patternOf,phaseOf,tuning} from './difficulty';
import {attacks,design,element,l,trick} from './species';

const native={mantis:'cross',io:'fan',jinan:'wave',hopper:'leap',moth:'fan',skink:'dash',spark:'shield',jelly:'wave',fish:'dive'} as const;
export const specialty=(id:Species)=>design(id)?.move??native[id as keyof typeof native];
export const aid=(id:Species)=>['moth','nectar','cloud','finch','moss'].includes(id)?'heal':
  ['spark','rime','windmill','starfish','tern','wasp','cone'].includes(id)?'shield':undefined;
export const ranged=(id:Species)=>!!aid(id)||['mine','fan','wave','shield'].includes(specialty(id));
export function repertoire(boss:Boss,id:Species,phase:ReturnType<typeof phaseOf>){
  const style=specialty(id),far=ranged(id);
  if(id!==boss){
    if(aid(id))return [4,11,8,far?9:3,4,7];
    if(far)return [8,4,9,7,4];
    return [3,0,4,9,7];
  }
  const base=patternOf(boss,phase,far);
  const extra=style==='mine'||style==='dive'?8:style==='spin'||style==='wave'||style==='shield'?7:9;
  // Keep phase openers and insert a family move and an area-denial move.
  return [...base.slice(0,2),extra,...base.slice(2,4),extra===7?9:7,...base.slice(4),extra===8?9:8];
}
export function moveName(boss:Boss,id:Species,k:number){
  if(k===11)return aid(id)==='heal'?l('回春','Mend'):l('护佑','Ward');
  if(k>=7)return element(id)+l(['环 · 靠近或跳跃','痕 · 连续落点','刃 · 侧移'][k-7],[' ring · close in or jump',' marks · keep moving',' arc · sidestep'][k-7]);
  if(id===boss)return trick(boss,k);
  if(k===4){
    const d=design(id);
    if(d)return l(d.attack,d.action);
    return ({hopper:l('弹跳扑击','Reed leap'),moth:l('露光散射','Dew fan'),skink:l('炭火疾冲','Cinder dash'),spark:l('晶壳震荡','Crystal guard'),jelly:l('莲灯波','Lotus wave'),fish:l('碧鳞飞跃','Jade dive')} as Record<string,string>)[id];
  }
  return k===3?l('飞扑','Pounce'):l('扑咬','Bite');
}
export function technique(boss:Boss,id:Species,k:number){
  const major=id===boss;
  const style=k===4?specialty(id):k===5?(boss==='mantis'?'veil':boss==='jinan'?'spin':'mine'):
    k===6?'tempest':k===7?'ring':k===8?'echo':k===9?'fan':k===11?'aid':k===3?'leap':'strike';
  const motion=major?(attacks[k]??(k===7?'Heavy':k===8?'R':'Cross')):k===0?'Slash':k===3?'Jump':'E';
  const duration=major?([1,1.2,1.5,1.05,1.6,1.8,2.4,1.5,1.8,1.3][k]):k===0?1:k===3?1.05:1.6;
  const beats=style==='echo'?[.4,.62,.84]:k===6?[.36,.57,.79]:style==='spin'||k===1?[.45,.67]:[.57];
  const damage=major?[124,96,214,152,184,175,139,190,96,168][k]:k===11?0:k===8?43:k===0?76:89;
  return {style,motion,duration,beats,power:Math.round(damage*tuning(boss).damage)};
}
