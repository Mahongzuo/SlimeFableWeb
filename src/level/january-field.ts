import {levels} from '../../content/levels/registry';
import {modeById} from '../../content/daily-modes';
import {FieldRun,instructions,range,type Point} from '../templates/january-field';
import {ThrowClock} from '../templates/january-flight-clock';
import {openChapter} from './jan01-chapter';
import {deskLight} from '../themes/jan01-chapter';
import {createField} from '../themes/january-field';
import {L,tx} from '../i18n/locale';
import type {SlimeCharacter} from '../slime/character';
import type {Vec} from '../slime/types';
import {levelAccent} from '../audio/journal';
import {Save} from '../game/save';
import {chronicleMedal} from '../templates/chronicle';

const params=new URLSearchParams(location.search),id=params.get('id')!,mode=modeById(id);
const seed=Array.from(params.get('practice')??id).reduce((h,c)=>(31*h+c.charCodeAt(0))>>>0,0);
const run=new FieldRun(id,seed),{spec}=run;
const spawn:Vec=[0,.18,3.52];
const position=(a:SlimeCharacter):Point=>[a.position[0],a.position[2]];
const airborne=(a:SlimeCharacter)=>!a.grounded&&a.position[1]>.29;
const stepName=()=>tx(L(run.step[1],run.step[2]));
let stars=0;
async function start(){
 const session=mode?(await import('./mode-session')).session:undefined;
 const meta=mode??levels[id];
 if(!('source' in meta&&'fact' in meta&&'souvenir' in meta))throw Error(id);
 openChapter({id,session:session&&{...session,finish(){
   const save=new Save(),key=session.spec.saveId+(session.practice?'-practice':'-daily'),r=save.data.life.records;
   if(!run.errors)r[key+'-clean']=1;
   if(spec.gate===6&&!run.feb)r[key+'-routes']=3;
   if(spec.gate===5){
     const mask=key+'-route-mask';r[mask]=(r[mask]??0)|(run.side>0?2:1);
     if(r[mask]===3)r[key+'-routes']=1;
   }
   r[key+'-field-stars']=Math.max(r[key+'-field-stars']??0,stars);
   save.write();session.finish();
 }},title:meta.title,year:mode?.year??Number(id.slice(5)),gate:spec.gate,fact:meta.fact,source:meta.source,
   souvenir:meta.souvenir,opening:stepName(),look:{...deskLight,ink:'#1b2541',wash:'#d6e6ff',fog:[36,125]}},stage=>{
   const art=createField(stage,run);
   const flight=new ThrowClock();
   let flat=false,time=0,hit=-10,last=0,wait=-10,shot=-10,slide=0,rush=0,glide=0,elapsed=0,wrong=false;
   let actor:SlimeCharacter|undefined;
   const flatOff=(a:SlimeCharacter)=>{a.keys.delete('KeyC');flat=false;};
   const command=()=>{
     switch(run.action){
       case 'bounce':return flat?'C':'↑';
       case 'surf':return flat?'…':'C';
       case 'pin':case 'cast':return 'G';
       case 'slide':case 'shield':case 'flat':return flat?'…':'C';
       case 'jump':case 'glide':return flat?'C':'↑ J';
       case 'shot':case 'beat':return flat?'C':'J';
       case 'dash':return 'Shift';
       case 'recall':return 'X';
       default:return 'F';
     }
   };
   return {world:art.world,spawn,checkpoint:()=>[...spawn],diagnostics:{state:run,root:art.root},
     cue(a){
       if(run.end>=0)return null;
       if(id.startsWith('01')&&(slide>0||rush>0||glide>0||flight.pending(time)))return null;
       const key=command(),point=run.goal;
       if(run.feb){
         if(run.sliding||slide>0||time-shot<.65)return null;
         if(run.action==='pin'||run.action==='cast'){
           const d=range(position(a),point);
           if(d>4.1||d<.62)return {point:[point[0]*.46,point[1]+1.31],key:'➜'};
         }
       }
       if(run.action==='pin'&&range(position(a),point)>4.1)return {point:[point[0]*.46,point[1]+.92],key:'➜'};
       if(run.action==='pin'&&range(position(a),point)<.62)return {point:[point[0]*.47,point[1]+.94],key:'➜'};
       return {point,key:run.action==='charge'&&a.element!==3?'4':key==='↑ J'&&airborne(a)?'J':key,
         meter:run.timed?[run.pulse,...run.window]:run.action==='flat'&&(!run.feb||run.hold>0)?[run.hold,.92,1]:undefined,ready:run.timed?run.open:undefined};
     },
     action(a,key){
       if(run.end>=0||run.feb&&run.sliding||slide>0||rush>0||glide>0)return;
       if(key==='KeyC'){if(flat)flatOff(a);else{flat=true;a.keys.add('KeyC');}return;}
       if(key==='Digit4'&&run.action==='charge'){a.setElement(3,true);return;}
       if(!['KeyQ','KeyG','KeyF','KeyJ','KeyX','ShiftLeft','ShiftRight'].includes(key))return;
       if(key==='KeyQ'&&(run.index||spec.gate!==5))return;
       if(key==='ShiftRight')key='ShiftLeft';
       if(key==='KeyG'&&(time-shot<.69||flight.pending(time)))return;
       const prev=run.action;
       if(!run.act(key,position(a),a.position[1],airborne(a),flat,a.element===3)){
         wrong=true;wait=time+1.6;a.setMood('Squash',.18);return;
       }
       wrong=false;
       if(key==='KeyG'){
         if(!run.feb)flight.launch(time,a.latest?.shots??[]);
         const [x,z]=run.point();shot=time;a.keys.delete('KeyX');a.launch([x,.14,z]);a.setMood('Spit',.38);
       }else if(key==='KeyX')a.keys.add('KeyX');
       else if(key==='ShiftLeft'){flatOff(a);slide=.34;}
       else if(prev==='glide'){glide=.85;a.setElement(1,true);}
       else if(prev==='shot'){
         if(spec.model==='field')rush=.47;
         else a.jump();
       }
     },
     update(a,dt,t){
       actor=a;time=t;elapsed+=dt;
       if(flat)a.keys.add('KeyC');
       const p=position(a),air=airborne(a);
       if(id==='0131-1958'&&air&&a.velocity[1]<0)a.velocity[1]=Math.max(-1.46,a.velocity[1]);
       if(run.action==='bounce'&&air&&!flat&&range(p,run.goal)<.84)run.act('Space',p,a.position[1],true,false,false);
       if(run.action==='surf'&&run.sliding){
         const [x,z]=run.goal,u=run.hold;
         a.position[0]=x*(1-.83*u);a.position[2]=z-.58*Math.sin(Math.PI*u);
         a.velocity[0]=a.velocity[2]=0;
       }else if(rush>0){
         a.position[2]+=(-4.11-p[1])*Math.min(1,dt/rush);rush-=dt;
       }else if(slide>0){
         const [x,z]=run.goal,k=Math.min(1,dt/slide);
         a.position[0]+=(x-p[0])*k;a.position[2]+=(z-p[1])*k;slide-=dt;
         if(slide<=0)run.advance();
       }else if(glide>0){
         glide-=dt;a.velocity[1]=Math.max(-.26,a.velocity[1]);a.position[0]*=Math.exp(-dt*2.7);a.position[2]-=dt*.97;
         if(glide<=0)run.advance();
       }
       if(time-shot<2.4||flight.pending(time)){
         flight.observe(a.latest?.shots??[]);
         for(const m of a.latest?.shots??[]){
           if(m.phase==='active'&&run.contact([m.center[0],m.center[2]])){shot=-10;flight.finish();break;}
         }
       }
       if(a.keys.has('KeyX')&&!a.latest?.shots.length)a.keys.delete('KeyX');
       run.update(dt,p,flat&&a.spread>.52);
       if(last!==run.index||run.end>=0&&last!==-1){
         if(last!==-1){
           last=run.end>=0?-1:run.index;hit=t;levelAccent(run.end>=0?'prize':'ink');
           wrong=false;flatOff(a);a.setMood('Happy',.47);
           if(run.end>=0){a.mode='observe';a.keys.clear();}
         }
       }
       art.update(t,p,air,Math.max(0,1-(t-hit)/.92));
       stars=Number(!art.tokens[0].visible)+Number(!art.tokens[1].visible);
     },
     hint(){
       const a=run.action,d=actor?range(position(actor),run.goal):Infinity;
       const [zh,en]=instructions[a];
       let tip=tx(L(zh,en));
       if(id.startsWith('01')&&(slide>0||glide>0||rush>0))tip=tx(L('动作进行中，落稳再出发。','Wait for the move to finish.'));
       else if(flight.pending(time))tip=tx(L('分身飞向铜座，等它落稳。','Wait for the clone to land on the pad.'));
       else if(run.feb&&run.sliding)tip=tx(L('沿线滑行中…','Riding the trail…'));
       else if(run.feb&&a==='cast'){
         tip=time-shot<.65?tx(L('等分身落上铜座。','Wait for the clone to land.')):
           d>4.1||d<.62?tx(L('点标记到投射位。','Tap the marker to move into range.')):
           run.open?tx(L('现在按 G 投出第二团！','Press G now for the second cast!')):
           tx(L('等白针进绿段按 G，错过等下一圈。','Press G in green. The window repeats.'));
       }else if(run.feb&&a==='bounce'&&flat)tip=tx(L('先按 C 收身。','Press C to stand up first.'));
       else if(a==='pin'){
         tip=time-shot<.7?tx(L('等分身落上铜座。','Wait for the clone to land.')):
           d<.62?tx(L('太近了，点标记退开两步再投。','Too close. Tap the marker to back up.')):
           d<=4.1?tx(L('原地按 G 或点「投分身」，会自动瞄准铜座。','Stay here. Press G or tap Cast to aim at the pad.')):
           tx(L('点标记靠近铜座，再按 G。','Tap to approach the pad, then press G.'));
       }else if(a==='dash'&&d<=3.1)tip=tx(L('按 Shift，直接滑进金环。','Press Shift to dash into the ring.'));
       else if(d>.8)tip=run.sliding?tx(L('保持摊开，点新标记把铜块推到底。','Stay flat and tap the new mark to push the block.')):
         tx(L('点纸签或用 WASD 走到亮圈。','Tap to move or use WASD to reach the ring.'));
       else if(a==='charge'&&actor?.element===3)tip=tx(L('雷已就绪，按 F 通电。','Volt ready. Press F to power up.'));
       else if(flat&&['jump','glide','shot','beat'].includes(a))tip=tx(L('先按 C 收身。','Press C to stand up first.'));
       else if((a==='jump'||a==='glide')&&actor&&airborne(actor))tip=tx(L('现在按 J！','Press J now!'));
       else if((a==='shield'||a==='flat')&&flat)tip=tx(L('保持摊开，停在环里就好。','Stay flat and still in the ring.'));
       else if(run.timed&&a!=='shield')tip=run.open?tx(L('亮了！现在按 ','Green! Press '))+command():
         tx(wrong&&time<wait?L('错过了没关系，等下一圈变绿。','Missed it? Wait here for green.'):L('停在圈里，等白针进入绿段后按 ','Stay here. When the needle reaches green, press '))+(wrong&&time<wait?'':command());
       return [(run.index+1)+' / '+spec.steps.length+'  ·  '+stepName(),run.end>=0?meta.souvenir:tip];
     },
     buttons(){
       if(run.end>=0)return [];
       const list:[string,string][]=[['Space',tx(L('弹跳','Jump'))],['KeyC',flat?tx(L('收身 C','Rise C')):tx(L('摊开 C','Flatten C'))]];
       if(run.feb){
         if(run.action==='bounce')return flat?[list[1]]:[list[0]];
         if(!['flat','surf','shield'].includes(run.action)&&!flat)list.pop();
         if(run.sliding||slide>0||time-shot<.65)return [];
       }
       if(!run.index&&spec.gate===5)list.push(['KeyQ',tx(L('换边 Q','Switch side Q'))]);
       if(run.action==='charge')list.push(['Digit4',tx(L('雷 4','Volt 4'))]);
       if(run.action==='dash')list.push(['ShiftLeft',tx(L('滑步 Shift','Dash Shift'))]);
       else if(run.action==='pin'||run.action==='cast')list.push(['KeyG',tx(L('投分身 G','Cast G'))]);
       else if(run.action==='recall')list.push(['KeyX',tx(L('回收 X','Recall X'))]);
       else if(['jump','glide','shot','beat'].includes(run.action))list.push(['KeyJ',tx(L('行动 J','Act J'))]);
       else if(!['slide','shield','flat','surf'].includes(run.action))list.push(['KeyF',tx(L(run.action==='finish'?'收尾 F':'确认 F',run.action==='finish'?'Finish F':'Confirm F'))]);
       return list;
     },
     records(){
       const n=art.tokens.filter(t=>!t.visible).length;
       const records:Record<string,number>={clean:Number(!run.errors),'field-stars':n};
       if('template' in meta&&meta.template==='chronicle')records.medal=chronicleMedal(meta,elapsed);
       return records;
     },
     result:()=>tx(L('额外星标','Bonus stars'))+' '+art.tokens.filter(t=>!t.visible).length+'/2',
     done:()=>run.end>=2.32,
     camera(a,wide){
       if(run.view==='low')return [[4.9,1.05,5.7],[0,.67,-2.9]];
       if(run.view==='far')return [[6.5,10,15.8],[0,.68,-1.5]];
       const ratio=innerWidth/innerHeight,narrow=ratio<1,dist=run.feb?(narrow?Math.min(19,7.6/ratio):7.36):narrow?Math.min(16,6.2/ratio):6.6;
       const e=wide?1:Math.max(0,Math.min(1,run.end/1.58)),u=e*e*(3-2*e);
       const [x,,z]=a.position,focus=x*(narrow?.51:.25),cz=z*.68;
       const eye:Vec=[focus+.38,5.27+(dist-6.6)*.54,cz+dist+(glide>0?.83:0)];
       const aim:Vec=[focus,run.feb?1.32:['windmill','eiffel'].includes(spec.model)?1.27:1.06,cz-2.42];
       const finale:Vec=[1.84,narrow?5.5:3.47,run.feb?(narrow?11:4.5):narrow?8.1:3.3];
       const look:Vec=[0,run.feb&&spec.model==='rocket'?4:2.43,-6.3];
       for(let i=0;i<3;i++){eye[i]+=(finale[i]-eye[i])*u;aim[i]+=(look[i]-aim[i])*u;}
       return [eye,aim];
     }
   };
 });
}
void start();
