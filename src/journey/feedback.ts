import type {SaveData} from '../game/save-codec';
import type {GameUI} from '../ui/game-ui';
import type {Outing} from '../game/outing';
import {outingLines} from '../game/outing';
import {choose,type JourneyState,type Project} from './state';
import {l} from './projects';
import {newTile} from './recommend';
import {tx} from '../i18n/locale';
import {BUILD_CATALOG} from '../home/build-catalog';
import {HOME_LEVEL_PERKS} from '../life/unlocks';
import {collected,rememberDiscovery,type Look} from '../keepsakes/collection';


export function measure(s:SaveData){
  const h=s.life.home,pet=h?.ranch?.animals.find(a=>a.following);
  return {xp:h?.xp??0,level:h?.level??1,shells:s.life.earnedShells??0,pet:pet?.id,bond:pet?.affection??0,creative:h?.creative};
}
type Snapshot=ReturnType<typeof measure>;
export function gained(old:Snapshot,next:Snapshot){
  return {xp:Math.max(0,next.xp-old.xp),shells:Math.max(0,next.shells-old.shells),
    level:next.level>old.level?next.level:0,bond:next.pet&&old.pet===next.pet?Math.max(0,next.bond-old.bond):0};
}
type Gain=ReturnType<typeof gained>;
export function gainText(g:Gain,all=true){
  const lines:string[]=[];
  if(g.level){
    const item=BUILD_CATALOG.find(b=>b.unlockLevel===g.level);
    lines.push(l('家园升至 Lv.','Home reached Lv.')+g.level);
    if(HOME_LEVEL_PERKS[g.level])lines.push(tx(HOME_LEVEL_PERKS[g.level]));
    else if(item)lines.push(l('可建 ','Build ')+tx(item.name));
  }
  if(g.bond)lines.push(l('同行好感 +','Bond +')+g.bond);
  if(g.xp&&(all||!g.level))lines.push(l('家园经验 +','Home XP +')+g.xp);
  if(g.shells&&all)lines.push(l('贝壳 +','Shells +')+g.shells);
  return lines.join('  ·  ');
}
function encode(g:Gain){return [g.xp,g.shells,g.level,g.bond].join(':')}
export function recalled(j:JourneyState){
  const history=(j.choices['learn/gains']?.value??'').split('/').filter(Boolean);
  return history.map(row=>{
    const [xp,shells,level,bond]=row.split(':').map(Number);
    return gainText({xp,shells,level,bond});
  }).filter(Boolean);
}
/** Observe a local change. Never infer rewards from a button, an animation or a save merge. */
export class JourneyFeedback {
  private looks:Look[];
  private before:Snapshot;
  private pending?:Gain;
  private due=0;
  private lastGain=0;
  private receipt?:Outing;
  private tile='';
  private lastHit=-Infinity;
  private hit=0;
  private marker:HTMLElement;
  recent?:Project;
  constructor(s:SaveData,private ui:GameUI){
    this.looks=collected(s);
    this.before=measure(s);
    this.marker=document.createElement('span');
    this.marker.className='jr-hit';
    this.marker.hidden=true;this.marker.dataset.i18nSkip='';
    ui.root.querySelector('.hud')!.append(this.marker);
  }
  get summary(){return this.receipt?[...outingLines(this.receipt),this.tile].filter(Boolean).join(' · '):''}
  arriving(o:Outing,s:SaveData){
    this.receipt=o;this.tile=newTile(s,!!o.souvenir);
    if(o.first)this.recent='porch';
    this.ui.toast(this.summary||l('回到凝露港','Back at the harbor'),4200);
  }
  saved(s:SaveData,reset:boolean){
    this.looks=rememberDiscovery(s,this.looks,reset);
    const next=measure(s),g=gained(this.before,next);
    this.before=next;
    const j=s.journey;
    if(reset){this.pending=undefined;this.receipt=undefined;this.recent=undefined;return}
    if(!j||!(g.xp||g.shells||g.level||g.bond))return;
    if(this.pending&&performance.now()<=this.due){
      g.xp+=this.pending.xp;g.bond+=this.pending.bond;g.shells+=this.pending.shells;
      g.level||=this.pending.level;
    }else this.due=performance.now()+180;
    this.pending=g;
    const entries=(j.choices['learn/gains']?.value??'').split('/').filter(Boolean);
    if(this.lastGain===this.due)entries.shift();
    this.lastGain=this.due;
    choose(j,'learn/gains',[encode(g),...entries].slice(0,4).join('/').slice(0,128));
  }
  flush(canShow:boolean){
    if(!this.pending||performance.now()<this.due)return;
    if(!canShow&&performance.now()<this.due+5000)return;
    const g=this.pending;this.pending=undefined;
    if(!canShow)return;
    const showing=this.ui.root.querySelector('.toast.show')?.textContent??'';
    const showShells=!!g.shells&&!showing.includes('+'+g.shells)&&!/🐚|贝壳|shells?/i.test(showing);
    const msg=[gainText(g,false),showShells?l('贝壳 +','Shells +')+g.shells:''].filter(Boolean).join(' · ');
    if(msg)this.ui.gain(msg,!!g.level);
  }
  discover(j:JourneyState,project:Project){
    this.recent=project;
    if(j.choices['learn/recentSite']?.value!==project)choose(j,'learn/recentSite',project);
  }
  hitTarget(reaction:boolean){
    const now=performance.now();
    if(now-this.lastHit<110&&!reaction)return;
    this.hit=now-this.lastHit<1200?Math.min(3,this.hit+1):1;
    this.lastHit=now;
    const marker=this.marker;marker.hidden=false;
    marker.textContent=reaction?l('水雷共鸣','Water + lightning'):['✧','✦','✦ ✧'][this.hit-1];
    marker.dataset.beat=String(this.hit);
    marker.getAnimations().forEach(a=>a.cancel());
    const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
    const a=marker.animate(still?[{opacity:1},{opacity:1}]:[{opacity:1,translate:'0 3px'},{opacity:1,offset:.6},{opacity:0,translate:'0 -12px'}],{duration:reaction?950:360});
    a.onfinish=()=>marker.hidden=true;
  }
}
