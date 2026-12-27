import {levels} from '../../content/levels/registry';
import {modeById} from '../../content/daily-modes';
import {keys,label,septemberRoute,timed} from '../../content/september-book';
import {SeptemberRun,goText,instruction} from '../templates/september-field';
import {rpgConfigs} from '../templates/january-rpg';
import {septemberField} from '../themes/september-field';
import {night} from '../themes/september-theatre';
import {openChapter} from './jan01-chapter';
import {deskLight} from '../themes/jan01-chapter';
import {L,tx} from '../i18n/locale';
import {levelAccent} from '../audio/journal';
import {Save} from '../game/save';
import type {Vec} from '../slime/types';

const params=new URLSearchParams(location.search),id=params.get('id')!,mode=modeById(id);
const route=septemberRoute(id)!,s=new SeptemberRun(route,params.get('practice')??id);
const {day,model,gate,relay}=route,dark=night(model);
const title=()=>gate===5?tx(relay.names[s.index]??relay.finale):
 gate===6?(s.action==='F'?tx(rpgConfigs[day].ending):tx(L('驱散雾团','Clear the mist'))+'  '+s.seals+'/2'):
 route.purpose?tx(route.purpose):tx(L('完成展页','Complete the page'));
const stars=()=>Number(!!(s.stars&1))+Number(!!(s.stars&2));
const records=()=>({clean:Number(!s.misses),'september-stars':stars()});
function pageTitle(name:string){
 if(gate!==2)return name;
 // Drop only the superseded drill subtitle. Keep the event and Saros number.
 return name.replace(/ · (沿水线取样|敲醒共鸣器|登上高台|接通最后一环|留在彼岸的光|隔空双印)$/,'');
}
async function start(){
 const session=mode?(await import('./mode-session')).session:undefined;
 const meta=mode??levels[id];
 if(!('fact' in meta&&'source' in meta&&'souvenir' in meta))throw Error(id);
 openChapter({id,gate,title:tx(pageTitle(meta.title))===pageTitle(meta.title)&&tx(meta.title)!==meta.title?tx(meta.title).split(' · ')[0]:pageTitle(meta.title),
   year:mode?.year??Number(id.slice(5)),source:meta.source,fact:meta.fact,souvenir:meta.souvenir,
   opening:goText(),look:{...deskLight,skyTop:dark?'#152543':'#63b7c2',skyHorizon:dark?'#8796bd':'#ffe0ae',
   ink:'#27314c',hemiGround:'#b68d79',fog:[22,54]},session:session&&{...session,finish(){
     const save=new Save(),values=save.data.life.records,prefix=session.spec.saveId+(session.practice?'-practice':'-daily');
     for(const [k,v] of Object.entries(records()))values[prefix+'-'+k]=Math.max(values[prefix+'-'+k]??0,v);
     save.write();session.finish();
   }}},stage=>{
   const art=septemberField(stage,s);
   let near=false,wrong=false,fromX=0,fromZ=0;
   return {world:art.world,spawn:[0,.12,3.57],checkpoint:()=>[s.goal[0],.12,s.goal[1]],diagnostics:{state:s,root:art.root},
     guidedAction:()=>[keys[s.action],label(s.action)],
     cue(a){
       if(s.busy)return null;
       const show=timed(s.action)&&s.near(a.position[0],a.position[2])&&!s.retry;
       return {point:s.goal,key:keys[s.action].replace('Key',''),meter:show?[s.pulse,.32,1]:undefined,ready:s.ready};
     },
     action(a,key){
       if(key==='Go'){document.querySelector<HTMLButtonElement>('.jan-chapter .dec-point')?.click();return;}
       if(s.busy||!Object.values(keys).includes(key)&&key!=='ShiftRight')return;
       const [x,,z]=a.position;
       wrong=!s.press(key==='ShiftRight'?'ShiftLeft':key,x,z);
       if(wrong)return;
       fromX=x;fromZ=z;
       levelAccent(s.action==='F'?'prize':'ink');
       switch(s.action){
         case 'B':a.jump();break;
         case 'C':case 'H':case 'S':a.keys.add('KeyC');a.setMood('Squash',.37);break;
         case 'G':case 'P':a.keys.delete('KeyX');a.launch(art.target());a.setMood('Spit',.43);break;
         case 'X':a.keys.add('KeyX');break;
         case 'E':a.setElement(3,true);break;
         case 'J':a.launch([0,.54,-4.59]);a.setMood('Spit',.4);break;
         default:a.setMood('Happy',.48);
       }
     },
     update(a,dt,t){
       const action=s.action,active=s.anim>0;
       if(active){
         if(['C','H','S'].includes(action))a.keys.add('KeyC');
         if(action==='S'){
           const [x,z]=s.points[s.index+1],u=1-(s.anim/s.duration)**2;
           a.position[0]=fromX+(x-fromX)*u;a.position[2]=fromZ+(z-fromZ)*u;
           a.velocity[0]=a.velocity[2]=0;
         }
       }
       s.tick(dt);
       if(active&&!s.anim){
         a.keys.delete('KeyC');a.keys.delete('KeyX');
         if(action==='J'||action==='P')a.keys.add('KeyX');
       }
       const [x,,z]=a.position;
       near=s.near(x,z);
       if(!near)wrong=false;
       if(Math.hypot(x+3.16,z-1.42)<.68)s.stars|=1;
       if(Math.hypot(x-3.16,z+1.61)<.68)s.stars|=2;
       art.update(t);
     },
     hint(){
       const heading=(s.index+1)+' / '+s.points.length+'　'+title()+'　✦ '+stars()+'/2';
       if(s.end>=0)return [heading,tx(L('盖好啦！','Stamped!'))];
       if(s.anim)return [heading,'✓ '+label(s.action)];
       return [heading,!near?goText():s.retry?tx(L('已帮你对准，再按一次。','Aligned for you. Press again.'))+' '+label(s.action):
         (wrong?tx(L('请按','Press'))+' ':'')+label(s.action)+' · '+instruction(s.action)];
     },
     buttons:()=>s.busy?[]:near?[[keys[s.action],label(s.action)]]:[['Go',tx(L('走到金环','Walk to ring'))]],
     records,done:()=>s.end>=2.14,result:()=>tx(L('星签','Star tabs'))+' '+stars()+'/2',
     camera(a,wide){
       if(s.view==='low')return [[4.6,1.13,5.81],[0,.63,-3.1]];
       if(s.view==='far')return [[6.2,11,16],[0,.72,-1.32]];
       const ratio=innerWidth/innerHeight,extra=Math.max(0,Math.min(6,5.15/ratio-5));
       const [x,,z]=a.position,cx=x*.28,cz=z*.6;
       const eye:Vec=[cx+.28,5.76+extra*.58,cz+7.14+extra],focus:Vec=[cx,.93,cz-2.52];
       const f=wide?1:Math.max(0,Math.min(1,s.end/1.28)),u=f*f*(3-2*f);
       const finish:Vec=[1.49,4.36,1.82+extra*1.81],aim:Vec=[0,2.13,-8.78];
       for(let i=0;i<3;i++){eye[i]+=(finish[i]-eye[i])*u;focus[i]+=(aim[i]-focus[i])*u;}
       return [eye,focus];
     }
   };
 });
}
void start();
