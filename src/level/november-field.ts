import {days} from '../../content/registry';
import {levels} from '../../content/levels/registry';
import {modeById} from '../../content/daily-modes';
import {gestures,parts} from '../../content/november-book';
import {L,tx} from '../i18n/locale';
import {Save} from '../game/save';
import {levelAccent} from '../audio/journal';
import {NovemberField,distance,type Point} from '../templates/november-field';
import {buildField,novemberSky} from '../themes/november-field';
import {openChapter} from './jan01-chapter';
import type {Vec} from '../slime/types';
import type {SlimeCharacter} from '../slime/character';

const query=new URLSearchParams(location.search),id=query.get('id')!,day=id.slice(0,4),mode=modeById(id);
const state=new NovemberField(id,query.get('practice')??id),{page}=state;
const place=(a:SlimeCharacter):Point=>[a.position[0],a.position[2]];
const spawn:Vec=[0,.15,3.34];
const label=()=>state.action==='F'?tx(L(page.zh,page.en)):tx(L(gestures[state.action][0],gestures[state.action][1]));
const key=()=>state.key.replace('Key','').replace('ShiftLeft','Shift');
const score=()=>tx(L('银杏叶','Leaves'))+' '+state.stamps+'/3'+(state.bonus?'  ·  '+tx(L('合拍','On beat'))+' ×'+state.bonus:'');
const sources:Record<string,string>={
 '1112-1866':'https://baike.baidu.com/cms/home/eventsOnHistory/11.json',
 '1112-1936':'https://files.mtc.ca.gov/library/pub/non/19212.pdf',
 '1116-1974':'https://en.wikipedia.org/wiki/Arecibo_message'
};
async function enter(){
 const chapter=days[day].chapters.find(c=>c.id===id),spec=levels[id];
 const session=mode?(await import('./mode-session')).session:undefined;
 const title=mode?.title??chapter!.quest,souvenir=mode?.souvenir??chapter!.souvenir;
 const fact=mode?.fact??chapter!.event,source=mode?.source??(spec&&'source' in spec?spec.source:sources[id]);
 const records=():Record<string,number>=>({'ginkgo':state.stamps,'on-beat':state.bonus,'clean':Number(!state.errors),
   ...(spec?.template==='almanac'?{'crystals':state.stamps}:{}),
   ...(page.gate>=5?{[state.side===1?'right':'left']:1}:{})});
 openChapter({id,gate:page.gate,title,year:mode?.year??chapter!.year,fact,source,souvenir,opening:label(),look:novemberSky(page),
   session:session&&{...session,finish(){
     const save=new Save(),r=save.data.life.records,prefix=session.spec.saveId+(session.practice?'-practice-':'-daily-');
     for(const [name,value] of Object.entries(records()))r[prefix+name]=Math.max(value,r[prefix+name]??0);
     save.write();session.finish();
   }}},stage=>{
   const art=buildField(stage,state);
   let near=false,flash=-10,last=0;
   const guidedAction=():[string,string]=>[state.key,label()];
   return {world:art.world,spawn,checkpoint:()=>[...spawn],diagnostics:{state,root:art.root},guidedAction,
     legacyTimeKey:spec?.template==='almanac'?'time':undefined,
     cue:()=>state.busy?null:{point:state.point(),key:key(),meter:state.timed?[state.pulse,.29,.88]:undefined},
     buttons(){
       if(state.busy)return [];
       const out:[string,string][]=[];
       if(!state.index&&page.gate>=5)out.push(['KeyQ',tx(L('换边 Q','Swap side Q'))]);
       out.push(near?[state.key,label()+'  '+key()]:['Go',tx(L('前往亮圈','Go to ring'))]);
       return out;
     },
     action(actor,code){
       if(code==='ShiftRight')code='ShiftLeft';
       if(state.busy||!['KeyQ','Space','KeyF','KeyG','KeyJ','KeyX','KeyC','ShiftLeft'].includes(code))return;
       if(!state.press(code,place(actor))){flash=state.time;return;}
       if(code==='KeyQ'){near=false;return;}
       const [x,z]=state.target();
       if(code==='KeyG'){actor.keys.delete('KeyX');actor.launch([x,.18,z]);actor.setMood('Spit',.38);}
       else if(code==='KeyX')actor.keys.add('KeyX');
       else if(code==='Space')actor.jump();
       else if(code==='KeyC'||code==='ShiftLeft')actor.keys.add('KeyC');
       else if(code==='KeyJ'){actor.keys.delete('KeyX');actor.launch([x,.32,z]);actor.setMood('Spit',.31);}
       else actor.setMood('Happy',.57);
       levelAccent(state.action==='F'?'prize':'ink');
     },
     update(actor,dt){
       const prev=state.action;
       if(state.remaining>0&&(prev==='C'||prev==='S')){
         actor.keys.add('KeyC');
         if(prev==='S'){
           const [x,z]=state.land,k=Math.min(1,dt/state.remaining);
           actor.position[0]+=(x-actor.position[0])*k;actor.position[2]+=(z-actor.position[2])*k;
           actor.velocity[0]=actor.velocity[2]=0;
         }
       }
       if(actor.keys.has('KeyX')&&!actor.latest?.shots.length)actor.keys.delete('KeyX');
       const pos=place(actor);
       state.tick(dt,pos);
       if(state.index!==last){
         last=state.index;actor.keys.delete('KeyC');flash=-10;
         if(prev==='J')actor.keys.add('KeyX');
         actor.setMood('Happy',.4);
       }
       if(state.end>=0){actor.keys.clear();actor.mode='observe';}
       near=distance(pos,state.point())<=.7;
       art.update();
     },
     hint(){
       if(state.end>=0)return [label(),score()];
       const subject=state.action==='F'||page.gate===6?'':tx(L(parts[page.model][0],parts[page.model][1]))+'  ·  ';
       const stage=(state.index+1)+' / '+page.actions.length+'  ·  '+subject+label();
       const title=stage+(page.gate===6&&state.combo?'  ·  '+tx(L('泡盾','Shields'))+' ×'+state.combo:'');
       if(state.busy)return [stage,score()];
       if(!near)return [title,tx(L('点「前往」或用 WASD 走进亮圈。','Tap Go or use WASD to reach the ring.'))];
       const verb=tx(L('点「','Tap “'))+label()+tx(L('」或按 ','” or press '))+key();
       return [title,verb+(state.timed?tx(L('，踩中绿段有加分。','. Green gives a bonus.')):state.time-flash<1.5?tx(L('，进度已保留。','. Progress kept.')):'')];
     },
     done:()=>state.end>=1.84,records,result:score,
     camera(a){
       if(state.view==='low')return [[4.1,1.02,5.41],[0,.84,-3.56]];
       if(state.view==='far')return [[6.7,10.1,16],[0,.6,-1.36]];
       const aspect=innerWidth/innerHeight,dist=Math.max(0,Math.min(9,5/aspect-5));
       const x=a.position[0]*.25,z=a.position[2]*.45;
       const u=Math.min(1,Math.max(0,state.end/1.38)),v=u*u*(3-2*u);
       const eye:Vec=[x+.28,5.9+dist*.54,8.12+z+dist],aim:Vec=[x,.81,z-1.77];
       const end=[1.66,3.26+dist*.27,2.42+dist],focus=[0,2.59,-6.68];
       for(let i=0;i<3;i++){eye[i]+=(end[i]-eye[i])*v;aim[i]+=(focus[i]-aim[i])*v;}
       return [eye,aim];
     }
   };
 });
}
void enter();

