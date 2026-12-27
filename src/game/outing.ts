import {GATE_SHELLS} from './home-rewards';
import type {SaveData} from './save-codec';
import {L,tx} from '../i18n/locale';

// A receipt is display-only. Progress, inventory and daily rewards still belong to Save.
export interface Outing {
  route:string; id:string; practice:boolean; won:boolean; first:boolean;
  souvenir?:string; paid:number; best?:string; improvement?:number;
  run:string; created:number; revision:number; at:number;
}
import {island} from './island-slot';
const key='slimefable.outing.v1'+(island==='studio'?'.studio':'');
let active:Outing|undefined;
export function beginOuting(route:string,id:string,practice:boolean){
  active={route,id,practice,won:false,first:false,paid:0,run:crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
    created:0,revision:0,at:Date.now()};
  try{sessionStorage.removeItem(key)}catch{/* Some embedded browsers disable storage. */}
}
export const currentOuting=()=>active;
function publish(s:SaveData,o:Outing){
  o.created=s.meta?.createdAt??0;o.revision=s.meta?.revision??0;o.at=Date.now();
  try{sessionStorage.setItem(key,JSON.stringify(o))}catch{/* Keep the in-level feedback. */}
  window.dispatchEvent(new Event('journey-result'));
}
export function recordOutcome(s:SaveData,id:string,kind:'completed'|'souvenirs',fresh:boolean,paid:number){
  const o=active;
  if(!o||o.practice)return;
  if(kind==='completed'&&id===o.id){
    o.won=true;o.first||=fresh;o.paid=Math.max(o.paid,paid);
  }else if(kind==='souvenirs'&&fresh&&(id===o.id||id.startsWith(o.id+'-')))o.souvenir=id;
  else return;
  publish(s,o);
}
export function recordFinish(s:SaveData,id:string,clock:string,prior:number|undefined){
  const o=active;if(!o||o.id!==id)return;
  o.won=true;
  const time=s.life.records[clock];
  if(time>0&&prior&&prior>time){o.best=clock;o.improvement=prior-time;}
  publish(s,o);
}
export function validReturn(o:Outing,from:string,id:string,s:SaveData,now:number){
  if(!o||o.route!==from||o.id!==id||!o.run||!o.revision||o.created!==s.meta?.createdAt||
    o.revision>(s.meta?.revision??0)||!(now>=o.at&&now-o.at<3600000))return false;
  if(typeof o.practice!=='boolean'||typeof o.won!=='boolean'||typeof o.first!=='boolean'||
    typeof o.run!=='string'||!Number.isSafeInteger(o.revision)||o.revision<1||
    (o.paid!==0&&o.paid!==GATE_SHELLS)||(!o.won&&(o.first||o.paid||!o.souvenir))||
    (o.souvenir&&typeof o.souvenir!=='string')||
    (o.improvement!==undefined&&(!o.won||!Number.isFinite(o.improvement)||o.improvement<=0)))return false;
  if(o.practice)return o.won&&!o.paid&&!o.first&&!o.souvenir;
  return (!o.won||s.completed.includes(id))&&(!o.souvenir||s.souvenirs.includes(o.souvenir))&&
    (!o.paid||s.homeDaily?.lastWin===id);
}
export function takeOuting(from:string,id:string,s:SaveData){
  try{
    const raw=sessionStorage.getItem(key);sessionStorage.removeItem(key);
    if(!raw)return;
    const o=JSON.parse(raw) as Outing;
    if(validReturn(o,from,id,s,Date.now()))return o;
  }catch{/* A missing or outdated receipt means a quiet return. */}
}
export function outingLines(o:Outing){
  const lines:string[]=[];
  if(o.practice)lines.push(tx(L('练习完成 · 成绩单独记录','Practice complete · separate score')));
  else if(o.won)lines.push(o.first?tx(L('首次通关 · 时光印记可在远行亭展出','First clear · exhibit your imprint at the pavilion')):
    tx(L('再次通关','Cleared again')));
  if(o.souvenir)lines.push(tx(L('新纪念品已收藏','New keepsake collected')));
  if(o.paid)lines.push(tx(L('今日首胜 · 贝壳 +','First win today · Shells +'))+o.paid);
  if(o.improvement)lines.push(tx(L('新纪录 · 快了 ','New best · faster by '))+(o.improvement/1000).toFixed(3)+' s');
  return lines;
}
