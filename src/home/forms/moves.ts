import type {Vec} from '../../slime/types';
import {FLOROLO_MOVES,LILY_SKILL_CD,LILY_ULT_CD} from './vendor/florolo-combat.js';
import {spells} from './vendor/guardian-combat.js';

// Animation windows, root travel and damage are from Bellfall's playable duel.
export type FormId='phoebe'|'guardian'|'florolo';
// The body can recover before the last bell fragments or finale flowers disappear.
export const playerUltimateDurations:Record<FormId,number>={phoebe:8.1,guardian:3.54,florolo:3.90};
export type FormChoice=FormId|'slime';
export type FormCommand='light'|'heavy'|'skill'|'technique'|'ultimate'|'dodge';
export type MoveName=FormCommand|'slash1'|'slash2'|'slash3'|'slash4';
export interface Move {
  duration:number;impact:number;cancel:number;slide:number;reach:number;damage:number;pressure:number;
  beats?:number[];radius?:number;pose?:number[];cd?:number;
}
export const swordMoves:Partial<Record<MoveName,Move>>={
  slash1:{duration:.34,impact:.105,cancel:.225,slide:1.15,reach:2.12,damage:73,pressure:14,pose:[5,5.94]},
  slash2:{duration:.38,impact:.145,cancel:.245,slide:1.35,reach:2.23,damage:88,pressure:18,pose:[6.04,6.54]},
  slash3:{duration:.49,impact:.19,cancel:.335,slide:1.55,reach:2.38,damage:124,pressure:24,pose:[6.65,7.28]},
  slash4:{duration:.68,impact:.31,cancel:.54,slide:1.72,reach:2.55,damage:154,pressure:32,pose:[7.67,8.26]},
  heavy:{duration:.66,impact:.28,cancel:.49,slide:1.8,reach:2.56,damage:170,pressure:38,pose:[7.67,8.26]},
  skill:{duration:.9,impact:.18,cancel:.72,slide:5.1,reach:2.75,damage:190,pressure:45,pose:[4.95,8.22],cd:4.5},
  technique:{duration:.85,impact:.29,cancel:.68,slide:0,reach:5.2,damage:77,pressure:20,beats:[.29,.63],pose:[7.6,8.28],cd:6},
  ultimate:{duration:8.1,impact:0,cancel:8.1,slide:0,reach:10,damage:45,pressure:20,cd:10},
};
export const swordMarks=[
  [.18,-.85,1.02],[.35,1.23,.4],[.52,-1.08,-.13],[.72,.72,1.06],
];
export const shotCues=[
  [.60,'move'],[2.94,'block'],[5.12,'move'],[5.67,'cut'],[6.47,'cut'],[7.43,'cut'],[8.2,'cut'],[8.5,'break'],[9.72,'wave'],
] as const;
const tempo=[[0,0],[2.35,4.42],[3.04,5.39],[5.18,8.5],[6.02,9.72],[8.1,14.3]];
export function shotTime(t:number){
  let i=1;while(i<tempo.length-1&&t>tempo[i][0])i++;
  const [start,from]=tempo[i-1],[end,to]=tempo[i];
  return from+(to-from)*Math.min(1,(t-start)/(end-start));
}
export function moveFor(form:FormId,name:MoveName):Move{
  if(name==='dodge'){
    const duration=form==='guardian'?.27:.29;
    return {duration,impact:duration,cancel:form==='guardian'?duration:.20,slide:2.95,reach:0,damage:0,pressure:0,cd:form==='guardian'?2.1:.45};
  }
  if(form==='guardian'){
    const spell=spells[name];
    return {duration:spell.wind+spell.recover,impact:spell.wind,cancel:spell.wind+spell.recover,slide:0,
      reach:spell.speed?18:12,damage:spell.damage,pressure:spell.damage*.22,cd:spell.cd,radius:spell.radius};
  }
  if(form==='florolo'){
    const move=FLOROLO_MOVES[name] as Move;
    return {...move,cd:name==='skill'?LILY_SKILL_CD:name==='ultimate'?LILY_ULT_CD:move.cd};
  }
  return swordMoves[name]!;
}
export const flatGap=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export const face=(a:Vec,b:Vec)=>Math.atan2(b[0]-a[0],b[2]-a[2]);
export const angleGap=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const offset=(p:Vec,yaw:number,d:number):Vec=>[p[0]+Math.sin(yaw)*d,p[1],p[2]+Math.cos(yaw)*d];
