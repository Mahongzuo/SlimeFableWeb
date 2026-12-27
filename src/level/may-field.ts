import {levels} from '../../content/levels/registry';
import {modeById} from '../../content/daily-modes';
import {commands,mayStep,mayTip,sayMay as t} from '../../content/may-help';
import {mayGates,mayVerb,verbs,type MayAction} from '../../content/may-six';
import {MayRun,dist,nearRing,type Point} from '../templates/may-field';
import {mayField,palette} from '../themes/may-field';
import {deskLight} from '../themes/jan01-chapter';
import {openChapter} from './jan01-chapter';
import {Save} from '../game/save';
import type {SlimeCharacter} from '../slime/character';
import {levelAccent} from '../audio/journal';
import type {Vec} from '../slime/types';

const params=new URLSearchParams(location.search),id=params.get('id')!,mode=modeById(id);
const spec=mayGates[id]!,run=new MayRun(spec,params.get('practice')||id);
const pos=(a:SlimeCharacter):Point=>[a.position[0],a.position[2]];
const label=(a:MayAction)=>t(...mayVerb(spec,a));
const keys:Partial<Record<string,MayAction>>={KeyC:'press',Space:'jump',KeyJ:'beat',KeyG:'cast',ShiftLeft:'dash',ShiftRight:'dash',Digit1:'water',Digit2:'wind',Digit4:'power',KeyF:'finish'};
const tool=(action:MayAction):[string,string]=>[Object.keys(keys).find(k=>keys[k]===action)!,commands[action]+' · '+t(...verbs[action])];
async function start(){
 const session=mode?(await import('./mode-session')).session:undefined;
 const meta=mode??levels[id];if(!('source' in meta&&'fact' in meta&&'souvenir' in meta))throw Error(id);
 const record=()=>({'may-clean':Number(!run.errors),'may-perfect':run.perfect});
 const {skyTop,skyHorizon}=palette(spec);
 openChapter({id,gate:spec.gate,title:meta.title,fact:meta.fact,source:meta.source,souvenir:meta.souvenir,
   year:mode?.year??+id.slice(5),opening:label(run.action),look:{...deskLight,skyTop,skyHorizon,fog:[18,52]},
   session:session&&{...session,finish(){
     const save=new Save(),r=save.data.life.records,prefix=session.spec.saveId+(session.practice?'-practice':'-daily');
     for(const [k,v] of Object.entries(record()))r[prefix+'-'+k]=Math.max(v,r[prefix+'-'+k]??0);
     if(run.lane)r[prefix+'-may-routes']=(r[prefix+'-may-routes']??0)|(run.lane===1?2:1);
     save.write();session.finish();
   }}},stage=>{
   const art=mayField(stage,run);
   let far=true,view='play',recalling=false,queuedCast=false;
   const spawn:Vec=[0,.18,3.67];
   const diagnostics={state:run,root:art.root,setView:(v:string)=>view=v};
   const guidedAction=():[string,string]=>run.busy?['',t('稍等','Wait')]:run.action==='choose'?['Space',t('左路 · 跳','Left · Jump')]:[tool(run.action)[0],commands[run.action]];
   return {world:art.world,spawn,checkpoint:()=>[run.point[0],.2,run.point[1]],diagnostics,guidedAction,
     cue:()=>run.end>=0?null:{point:run.point,key:commands[run.action],height:run.action==='jump'?1.42:undefined,meter:run.action==='beat'?[run.pulse,.43,1]:undefined,ready:run.lit},
     action(a,key){
       const action=keys[key];if(!action||!run.begin(action,pos(a)))return;
       if(action==='press')a.keys.add('KeyC');
       if(action==='jump')a.jump();
       if(action==='cast'){
         queuedCast=true;
       }
       if(action==='beat')a.setMood('Squash',.2);
       if(action==='water'||action==='wind'||action==='power')a.setElement(+commands[action]-1,true);
     },
     update(a,dt){
       if(run.clock===0)a.forward=[0,0,1];
       if(recalling&&!a.latest?.shots.length){recalling=false;a.keys.delete('KeyX');}
       const action=run.busy;
       let hit=false,inFlight=false;
       if(action==='dash'){
         const [x,z]=run.next,k=Math.min(1,dt/Math.max(.01,.41-run.elapsed));
         a.keys.add('KeyC');a.position[0]+=(x-a.position[0])*k;a.position[2]+=(z-a.position[2])*k;
       }
       if(action==='press'){a.keys.add('KeyC');hit=a.spread>.52;}
       if(action==='jump')hit=a.position[1]>.36&&!a.grounded;
       if(action==='cast'){
         const [x,z]=run.beacon;
         // Keep a tap during landing or recall. Launch once the new shot has a stable origin.
         if(queuedCast&&a.position[1]<.18&&(!recalling||run.elapsed>.68)){
           queuedCast=recalling=false;a.keys.delete('KeyX');a.launch([x,.12,z]);a.setMood('Spit',.38);
         }
         // The fluid worker may trail the UI clock. Never recall a clone just before impact.
         if(!queuedCast&&a.latest)for(const shot of a.latest.shots){
           const flying=shot.phase==='flying';
           if((flying||shot.phase==='separating')&&shot.age<1.6)inFlight=true;
           if((shot.phase==='active'||flying&&shot.center[1]<.76)&&
             Math.hypot(shot.center[0]-x,shot.center[2]-z)<.92)hit=true;
         }
       }
       run.tick(dt,hit,inFlight);
       if(action&&!run.busy){
         a.keys.delete('KeyC');
         if(action==='cast'){a.keys.add('KeyX');recalling=true;}
         if(!run.warn){a.setMood('Happy',.54);levelAccent(run.end>=0?'prize':'ink');}
       }
       far=dist(pos(a),run.point)>nearRing;
       art.update();
     },
     buttons:()=>run.end>=0?[]:far&&!run.busy?[['Go',t('前往金环','Go to the ring')]]:run.action==='choose'?
       [['Space',t('空格 · 左路弹跳','Space · Jump left')],['KeyC',t('C · 右路摊开','C · Flatten right')]]:[run.action==='finish'?['KeyF','F · '+label('finish')]:tool(run.action)],
     hint(){
       if(run.end>=0)return [label('finish'),meta.souvenir];
       const head=(run.index+1)+' / '+spec.actions.length+'　'+mayStep(id,run.index)+(spec.gate===6&&run.perfect?'　★ '+run.perfect:'');
       if(run.busy)return [head,run.busy==='beat'?t('已接招，等白针进绿格。','Queued for the next beat.'):t('正在完成这一笔…','Finishing this stamp…')];
       if(far)return [head,t('点「前往」走到金环，或用 WASD 靠近。','Tap Go or walk to the gold ring with WASD.')];
       if(run.retry&&run.action==='cast')return [head,t('还没点亮。站在金环里，再按 G 或点「投分身点灯」。','Still unlit. Stay in the ring and press G or tap the clone action again.')];
       return [head,(run.warn||run.retry?t('再试一次。','Try again. '):'')+mayTip(run.action)];
     },
     records:record,done:()=>run.end>=1.65,result:()=>t('展台已点亮。','Display lit.'),
     camera(a,wide){
       if(view==='low')return [[4.4,2.44,7.72],[0,.51,-1]];
       if(view==='far')return [[3.6,12,14],[0,.21,-1]];
       const aspect=innerWidth/innerHeight,k=Math.max(['orbit','clock','rocket','pagoda','camp','dome','radio','lighthouse','capsule'].includes(spec.model)?1.16:1.055,.77/aspect);
       const f=wide?1:Math.min(1,Math.max(run.end,0));
       return [[a.position[0]*.26+f*2,(7.25-3.4*f)*k,(9.48-5.42*f)*k],[0,.98+f*1.11,-.87-4.63*f]];
     }
   };
 });
}
void start();
