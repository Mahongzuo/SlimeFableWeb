import {levels} from '../../content/levels/registry';
import {modeById} from '../../content/daily-modes';
import {MarchRun,how,tr,type Point} from '../templates/march-stage';
import {buildMarch} from '../themes/march-stage';
import {deskLight} from '../themes/jan01-chapter';
import {openChapter} from './jan01-chapter';
import {levelAccent} from '../audio/journal';
import {Save} from '../game/save';
import {L,tx} from '../i18n/locale';
import {chronicleMedal} from '../templates/chronicle';
import type {Vec} from '../slime/types';
import type {SlimeCharacter} from '../slime/character';

const params=new URLSearchParams(location.search),id=params.get('id')!,mode=modeById(id);
const seed=Array.from(params.get('practice')??id).reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,0);
const run=new MarchRun(id,seed),gate=run.spec.gate;
const spawn:Vec=[0,.12,3.46];
const points:Point[]=run.stations;
const near=(a:SlimeCharacter)=>Math.hypot(a.position[0]-points[run.index][0],a.position[2]-points[run.index][1])<=.7;
const command=():[string,string]=>{
 switch(run.move){
  case 'cast':return ['KeyG',tx(L('投分身 G','Cast G'))];
  case 'choose':case 'press':return ['KeyC',tx(L('摊开 C','Flatten C'))];
  case 'leap':return ['Space',tx(L('弹跳 Space','Jump Space'))];
  case 'pulse':return ['KeyF',tx(L('接拍 F','Tap F'))];
  case 'beat':return ['KeyJ',tx(L('击拍 J','Beat J'))];
  case 'charge':return ['Digit4',tx(L('雷 4','Volt 4'))];
  case 'recall':return ['KeyX',tx(L('回收 X','Recall X'))];
  default:return ['KeyF',tx(L('完成 F','Finish F'))];
 }
};
async function start(){
 const session=mode?(await import('./mode-session')).session:undefined;
 const meta=mode??levels[id];
 if(!('source' in meta&&'fact' in meta&&'souvenir' in meta))throw Error(id);
 const records=()=>({clean:Number(!run.errors),'spring-stars':run.stars});
 openChapter({id,gate,title:meta.title,year:mode?.year??Number(id.slice(5)),source:meta.source,fact:meta.fact,
  opening:run.label,souvenir:meta.souvenir,look:{...deskLight,fog:[35,110]},session:session&&{...session,finish(){
   const save=new Save(),key=session.spec.saveId+(session.practice?'-practice':'-daily'),r=save.data.life.records;
   for(const [name,value] of Object.entries(records()))r[key+'-'+name]=Math.max(value,r[key+'-'+name]??0);
   if(run.route)r[key+'-routes']=(r[key+'-routes']??0)|(run.route<0?1:2);
   save.write();session.finish();
  }}},stage=>{
   const art=buildMarch(stage,run);
   let priorShot=0,waitingFrames=0,frame:SlimeCharacter['latest']=null;
   let elapsed=0,last=-1,press=false,leaping=false,nearby=false,recover=0;
   function advance(a:SlimeCharacter){
    const end=run.move==='finish';
    run.advance();last=elapsed;press=leaping=false;a.keys.delete('KeyC');nearby=near(a);
    levelAccent(end?'prize':'ink');a.setMood('Happy',.37);
    if(end){a.keys.clear();a.mode='observe';}
   }
   return {world:art.world,spawn,checkpoint:()=>[...spawn],diagnostics:{state:run,root:art.root},guidedAction:command,
    cue(){
     if(run.end>=0)return null;
     return {point:points[run.index],key:run.key,meter:run.timed?[run.pulse,run.band,1-run.band*.42]:press?[run.hold/.42,.92,1]:undefined,ready:run.timed?run.ready:undefined};
    },
    action(a,key){
     if(run.end>=0||run.flight||leaping||press||elapsed-last<.2)return;
     if(key==='Space'&&run.move!=='choose'&&run.move!=='leap'){a.jump();return;}
     if(!near(a)||key!==command()[0]&&!(run.move==='choose'&&key==='Space'))return;
     if(run.timed&&!run.ready){if(!run.missed)run.errors++;run.missed=true;return;}
     switch(run.move){
      case 'cast':{
       const [x,z]=run.target;
       priorShot=Math.max(0,...(a.latest?.shots.map(s=>s.id)??[]));waitingFrames=0;frame=a.latest;
       a.keys.delete('KeyX');a.launch([x,.09,z]);run.flight=.001;a.setMood('Spit',.4);return;
      }
      case 'choose':run.route=key==='Space'?1:-1;
       if(run.route>0){a.jump();leaping=true;return;}
       press=true;return;
      case 'press':press=true;return;
      case 'leap':a.jump();leaping=true;return;
      case 'recall':a.keys.add('KeyX');break;
      case 'charge':a.setElement(3,true);break;
      case 'beat':if(run.route>0)a.jump();else recover=.46;break;
     }
     advance(a);
    },
    update(a,dt,t){
     elapsed+=dt;run.tick(dt);nearby=near(a);
     if(press||recover>0){
      a.keys.add('KeyC');
      if(recover>0){recover-=dt;if(recover<=0)a.keys.delete('KeyC');}
      if(press){
       if(!nearby){press=false;run.hold=0;a.keys.delete('KeyC');}
       else if(a.spread>.35&&(run.hold+=dt)>=.42)advance(a);
      }
     }
     if(leaping){
      run.hold+=dt;
      if(!a.grounded&&a.position[1]>.24)advance(a);
      else if(run.hold>.9){leaping=false;run.hold=0;}
     }
     // The fluid worker can run many display frames behind. Never recall an in-flight clone on a wall timer.
     if(run.flight&&a.latest&&frame!==a.latest){
      frame=a.latest;
      const [x,z]=run.target;
      const shot=frame.shots.find(s=>s.id>priorShot);
      if(shot?.phase==='active'&&Math.hypot(shot.center[0]-x,shot.center[2]-z)<.84){
       advance(a);if(run.move!=='recall')a.keys.add('KeyX');
      }else if(shot?shot.age>1.75||shot.phase==='returning'||shot.phase==='merging':++waitingFrames>10){
       run.flight=0;run.missed=true;run.errors++;a.keys.add('KeyX');
      }
     }
     if(a.keys.has('KeyX')&&!a.latest?.shots.length)a.keys.delete('KeyX');
     if(Math.abs(a.position[0])>4.64||a.position[2]<-4.64||a.position[2]>4.64){
      a.teleport([...spawn]);a.keys.clear();
     }
     art.update(t,a.position[0],a.position[2],Math.min(1,(elapsed-last)*1.63));
    },
    hint(){
     const line=(run.index+1)+' / '+run.steps.length+'  ·  '+run.label;
     if(run.end>=0)return [line,tx(meta.souvenir)];
     if(!nearby)return [line,tx(L('点「前往」或用 WASD 走进金环。','Tap Go or use WASD to reach the gold ring.'))];
     if(run.flight)return [line,tx(L('分身已投出，等靶心亮起。','Clone launched. Wait for the target to light up.'))];
     if(press)return [line,tx(L('停在圈里，等印记填满。','Stay in the ring until the seal fills.'))];
     if(run.missed)return [line,run.timed?tx(L('绿段已加宽，亮起再按 ','Wider green zone. When lit, press '))+run.key:tx(L('站稳再按 G，不用重新走。','Stand still and press G again.'))];
     if(run.move==='choose')return [line,tr(how.choose)];
     if(run.move==='beat'&&run.ready)return [line,tx(L('现在按 J！','Press J now!'))];
     return [line,run.move==='cast'&&gate===5&&run.index===3?tx(L('按 G 投出最后一个分身，稍后按 X 收回。','Cast the last clone with G. Recall it on the next step.')):tr(how[run.move])];
    },
    buttons(){
     if(run.end>=0)return [];
     if(!nearby)return [['Go',tx(L('前往金环','Go to ring'))]];
     const leap:[string,string]=['Space',tx(L('弹跳 Space','Jump Space'))];
     return run.move==='choose'?[leap,command()]:[command()];
    },
    records(){return {...records(),...('template' in meta&&meta.template==='chronicle'?{medal:chronicleMedal(meta,elapsed)}:{})};},
    done:()=>run.end>=2.35,result:()=>tx(L('可选星标','Optional stars'))+' '+run.stars+'/2',
    camera(a,wide){
     if(run.view==='low')return [[4.6,1.27,5.1],[0,.76,-3.64]];
     if(run.view==='far')return [[6.2,10,15.1],[0,.64,-1.52]];
     const aspect=innerWidth/innerHeight,narrow=aspect<1,d=narrow?Math.min(17,6.35/aspect):7.1;
     const z=a.position[2]*.54,x=a.position[0]*.17;
     const from:Vec=[x+.34,5.64+(d-7.1)*.55,z+d],to:Vec=[x,.82,z-2.17];
     const end:Vec=[1.63,narrow?5.65:3.36,narrow?7.65:2.65],look:Vec=[0,2.24,-6.63];
     const u=wide?1:Math.min(1,Math.max(0,run.end/1.56)),k=u*u*(3-2*u);
     for(let i=0;i<3;i++){from[i]+=(end[i]-from[i])*k;to[i]+=(look[i]-to[i])*k;}
     return [from,to];
    }
   };
 });
}
void start();
