import {modeById} from '../../content/daily-modes';
import {levels} from '../../content/levels/registry';
import {moves} from '../../content/july-book';
import {Save} from '../game/save';
import {L,tx} from '../i18n/locale';
import {levelAccent} from '../audio/journal';
import {JulyRun,distance,type Point} from '../templates/july-field';
import {julyField} from '../themes/july-field';
import {deskLight} from '../themes/jan01-chapter';
import type {SlimeCharacter} from '../slime/character';
import {openChapter} from './jan01-chapter';
import type {Vec} from '../slime/types';

const query=new URLSearchParams(location.search),id=query.get('id')!,mode=modeById(id);
const seed=[...(query.get('practice')||id)].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,0);
const s=new JulyRun(id,seed),gate=s.page.gate,spawn:Vec=[0,.16,3.6];
function verb():[string,string]{
 const [zh,en,key]=moves[s.action];
 const label=s.busy?tx(L('稍等','Wait')):!s.open?tx(L('等绿色','Wait for green')):tx(L(zh,en));
 return [key,label];
}
const title=()=>tx(L(s.page.steps[s.index][0],s.page.steps[s.index][1]));
async function boot(){
 const session=mode?(await import('./mode-session')).session:undefined;
 const meta=mode??levels[id];
 if(!('source' in meta&&'fact' in meta&&'souvenir' in meta))throw Error(id);
 let stars=0;
 openChapter({id,gate,year:mode?.year??+id.slice(5),title:meta.title,source:meta.source,fact:meta.fact,souvenir:meta.souvenir,
   look:{...deskLight,fog:[26,98]},opening:title(),
   session:session&&{...session,finish(){
     const save=new Save(),r=save.data.life.records,key=session.spec.saveId+(session.practice?'-practice':'-daily');
     r[key+'-stars']=Math.max(r[key+'-stars']??0,stars);
     if(!s.errors)r[key+'-clean']=1;
     const route=gate===6?s.guard:s.side<0;
     r[key+'-july-paths']=(r[key+'-july-paths']??0)|(route?2:1);
     save.write();session.finish();
   }}},stage=>{
   const art=julyField(stage,s);
   let p:Point=[0,3.6],lastHit=-5,comeBack=0;
   let seen:SlimeCharacter['latest']=null;
   return {world:art.world,spawn,checkpoint:()=>[...spawn],diagnostics:{state:s,root:art.root},
     guidedAction:verb,
     cue:()=>s.end>=0?null:{point:s.goal,key:verb()[0],ready:!s.busy&&s.open,
       meter:s.timed?[s.pulse,.27,.87]:s.filling&&s.busy?[s.hold*2,.86,1]:undefined},
     action(a,key){
       if(s.end>=0||s.busy)return;
       if(key==='ShiftRight')key='ShiftLeft';
       if(key==='Space'&&(!s.flying||distance(p,s.goal)>.72)){a.jump();return;}
       if(!['KeyF','KeyJ','KeyG','KeyX','KeyQ','KeyC','Space','ShiftLeft'].includes(key))return;
       if(!s.press(key,p)){if(key==='KeyQ')document.body.dataset.julyPath=s.guard?'guard':'swift';return;}
       if(s.flying)a.jump();
       if(s.action==='g'){
         const [x,z]=s.pad();a.keys.delete('KeyX');a.launch([x,.16,z]);a.setMood('Spit',.35);
       }
       if(s.filling||s.action==='d')a.keys.add('KeyC');
       if(s.action==='x'){comeBack=1.3;a.keys.add('KeyX');}
       if(s.action==='e')a.setElement(3,true);
       if(s.action==='b')a.setMood('Squash',.22);
     },
     update(a,dt,t){
       if(comeBack>0){comeBack-=dt;if(comeBack<=0)a.keys.delete('KeyX');}
       if(s.busy&&(s.action==='d'||s.action==='w')){
         const [x,z]=s.goal,k=1-Math.exp(-dt*7);
         a.position[0]+=((s.action==='d'?0:x)-a.position[0])*k;
         a.position[2]+=(z-(s.action==='w'?1.7:.54)-a.position[2])*k;
       }
       p=[a.position[0],a.position[2]];
       const air=!a.grounded&&a.position[1]>.26;
       const shots:Point[]=[];
       if(s.action==='g'&&s.busy)for(const shot of a.latest?.shots??[]){
         if(shot.phase==='active')shots.push([shot.center[0],shot.center[2]]);
       }
       // A render frame can reuse the last worker mesh. Only age a throw on fresh physics frames.
       const waiting=s.action==='g'&&s.busy&&a.worker&&a.latest===seen;
       seen=a.latest;
       if(s.tick(waiting?0:dt,a.spread>.49,air,shots)){
         lastHit=t;levelAccent(s.end>=0?'prize':'ink');a.setMood('Happy',.42);
         if(s.end>=0){a.mode='observe';a.keys.clear();}
       }
       if(!s.busy)a.keys.delete('KeyC');
       art.update(t,p,air,Math.max(0,1-(t-lastHit)/.94));
       stars=Number(!art.tokens[0].visible)+Number(!art.tokens[1].visible);
     },
     buttons(){
       if(s.end>=0)return [];
       const list:[string,string][]=[];
       if(!s.index&&gate>=5)list.push(['KeyQ',gate===5?tx(L('换边 Q','Switch side Q')):s.guard?tx(L('改用快攻 Q','Swift Q')):tx(L('改用稳守 Q','Guard Q'))]);
       if(!s.flying)list.push(['Space',tx(L('弹跳','Jump'))]);
       const [key,label]=verb();
       list.push([key,label+'  '+(key==='Space'?tx(L('空格','Space')):key.replace('Key','').replace('Left',''))]);
       return list;
     },
     hint(){
       if(s.end>=0)return [title(),tx(meta.souvenir)];
       const [, , ,zh,en]=moves[s.action];
       const hint=s.busy?tx(L('看亮灯，下一步会自动标出。','Watch the light. The next marker will appear.')):
         distance(p,s.goal)>.7?tx(L('点「前往」靠近亮环，再点标记操作。也可用 WASD。','Tap Go, then tap the marker again. Or move with WASD.')):
         s.miss&&!s.open?tx(L('错过了？原地等下一段绿色。','Missed it? Wait here for green.')):
         s.miss&&s.action==='g'?tx(L('留在环里，再按 G 补投。','Stay in the ring and cast again with G.')):
         s.timed&&s.open?tx(L('现在！点标记或按 ','Now! Tap the marker or press '))+verb()[0].slice(-1):tx(L(zh,en));
       return [(s.index+1)+' / '+s.page.actions.length+'  ·  '+title()+'    '+tx(L('可选','Bonus'))+' ◆ '+stars+'/2',hint];
     },
     records:()=>({clean:Number(!s.errors),stars}),
     result:()=>tx(L('摘星','Stars'))+' '+stars+'/2',done:()=>s.end>=2.32,
     camera(a){
       if(s.view==='low')return [[4.85,1.32,5.86],[0,1.25,-4.7]];
       if(s.view==='far')return [[6.6,10.48,15.42],[0,.82,-1.1]];
       const portrait=innerWidth<innerHeight,k=Math.min(1,Math.max(0,s.end/1.61)),u=k*k*(3-2*k);
       const d=portrait?Math.min(17,6.25*innerHeight/innerWidth):7;
       const x=a.position[0]*.23,z=a.position[2]*.58;
       const eye:Vec=[x+.47,5.04+(d-7)*.49,z+d],aim:Vec=[x,.84,z-2.67];
       const dest=[portrait?.7:2.31,portrait?5.78:3.66,portrait?13.5:2.62];
       for(let i=0;i<3;i++){eye[i]+=(dest[i]-eye[i])*u;aim[i]+=([0,1.95,-6.34][i]-aim[i])*u;}
       return [eye,aim];
     }
   };
 });
}
void boot();
