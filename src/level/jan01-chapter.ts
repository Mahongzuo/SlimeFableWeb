import {recordFinish} from '../game/outing';
import {ThrowClock} from '../templates/january-flight-clock';
import {earlyCue,englishInstruction} from './december-cues';
import {approach} from './january-cue';
import {registerInstructions} from './december-instructions';
import {chapterCue,waypoint,type Cue,type WinterChapter} from './december-guide';
import {L,tx,locale} from '../i18n/locale';
import {levelAccent} from '../audio/journal';
import {landscape} from '../themes/december-landscape';
import './december-guide.css';
import {setAction} from '../ui/action-art';
import '../ui/action.css';
import {bindHelpHint,readingHelp} from './help-state';
import './jan01-chapter.css';
import * as T from 'three';
import {Stage,type StageLook} from './stage';
import {Save} from '../game/save';
import {dayIdOf} from '../game/calendar';
import {SlimeCharacter} from '../slime/character';
import type {WorldDefinition} from '../slime/world';
import type {Vec} from '../slime/types';
import {applyLevelQuality} from '../game/graphics';
export interface ChapterGame{
  guidedAction?:()=>[string,string];cue?:(actor:SlimeCharacter)=>Cue|null;world:WorldDefinition;spawn:Vec;update:(actor:SlimeCharacter,dt:number,time:number)=>void;
  action:(actor:SlimeCharacter,key:string)=>void;hint:()=>[string,string];buttons:()=>[string,string][];
  done:()=>boolean;records:()=>Record<string,number>;result:()=>string;camera:(actor:SlimeCharacter,wide:boolean)=>[Vec,Vec];
  checkpoint:()=>Vec;diagnostics:object; preview?:(container:HTMLElement)=>void; souvenirEarned?:()=>boolean; legacyTimeKey?:string; recordTime?:boolean; minimumRecords?:readonly string[];
}
interface ChapterMeta{session?:{start:()=>void;finish:()=>void;home:()=>void};id:string;title:string;year:number;gate:number;fact:string;source:string;souvenir:string;opening:string;look:StageLook}
export function openChapter(meta:ChapterMeta,build:(stage:Stage)=>ChapterGame){
  const stage=new Stage(meta.look),game=build(stage);
  const scenery=landscape(stage,meta.id.slice(0,4),meta.gate);
  if(scenery)document.body.classList.add('december-play');
  const may=meta.id.startsWith('05');
  const ui=document.createElement('main');ui.className='jan-chapter '+(meta.gate===2?'book':'seal');
  ui.innerHTML='<header><div><small></small><h1></h1></div><button data-pause>暂停</button></header><section><h2></h2><p></p><nav></nav></section><aside><b></b><span></span></aside><footer></footer>';document.body.append(ui);
  const get=<E extends HTMLElement=HTMLElement>(s:string)=>ui.querySelector(s) as E;
  const day=meta.id.slice(0,4);
  get('header small').textContent=day.startsWith('11')&&locale()==='en'?'November '+Number(day.slice(2))+' · '+meta.year+' · Gate '+meta.gate:day.startsWith('08')&&locale()==='en'?'August '+Number(day.slice(2))+' · '+meta.year+' · Gate '+meta.gate:day.startsWith('07')&&locale()==='en'?'July '+Number(day.slice(2))+' · '+meta.year+' · Gate '+meta.gate:/^0[123569]/.test(day)&&locale()==='en'
    ?(day.startsWith('09')?'September ':day.startsWith('03')?'March ':may?'May ':day.startsWith('06')?'June ':day.startsWith('02')?'February ':'January ')+Number(day.slice(2))+' · '+meta.year+' · Gate '+meta.gate
    :Number(day.slice(0,2))+' 月 '+Number(day.slice(2))+' 日 · '+meta.year+' 年 · '+'一二三四五六'[meta.gate-1]+'号门';get('h1').textContent=document.title=meta.title;
  const december=day.startsWith('12');
  const early=december&&day>='1202'&&day<='1216'?(game.diagnostics as {state:Parameters<typeof earlyCue>[0]}).state:null;
  const run=december&&day>='1217'?(game.diagnostics as {state:WinterChapter}).state:null;
  if(run&&day>='1219')registerInstructions(run);
  // The printing detent is only 0.33 units wide. Stop inside it even on a diagonal.
  const precise=run&&['contacts','layers','galaxy'].includes(run.story);
  const reach=precise?.11:.19,axis=precise?.07:.12;
  const guide=early||run||game.cue?waypoint(stage,ui):null;
  const january=day.startsWith('01')||december;
  let progress='',bufferUntil=0,leapUntil=0,leapKey='',leapX=0,leapZ=0;
  function stopDestination(){
    if(destination)for(const key of moveKeys)actor.keys.delete(key);
    destination=null;
  }
  const flight=new ThrowClock();
  const rawCue=()=>early?earlyCue(early,actor.position,!actor.grounded&&actor.position[1]>.29):run?chapterCue(run,actor.position,!actor.grounded&&actor.position[1]>.29):game.cue?.(actor);
  function targetCue():Cue|null|undefined{
    const cue=rawCue();
    if(!december||cue?.key!=='G'){flight.finish();return cue;}
    flight.observe(actor.latest?.shots??[]);
    if(flight.pending(time))return {...cue,key:'…',ready:false};
    return cue;
  }
  function confirm(){
    const cue=targetCue();
    if(!cue){game.action(actor,'KeyF');return;}
    // Accept a press just before a travelling mark enters the valid band.
    if(cue.key==='F'&&cue.meter&&!cue.ready&&Math.hypot(actor.position[0]-cue.point[0],actor.position[2]-cue.point[1])<.64){
      bufferUntil=time+.19;return;
    }
    bufferUntil=0;game.action(actor,'KeyF');
  }
  let phase:'intro'|'play'|'pause'|'done'='intro',time=0,elapsed=0,lastTools='',lastHint='',destination:Vec|null=null,reading=false;
  const moveKeys=['KeyW','KeyA','KeyS','KeyD'],practice=new URLSearchParams(location.search).has('practice');
  const actor=new SlimeCharacter(stage,{world:game.world,spawn:game.spawn,input:false,ui:false,trainingTargets:[],title:meta.title,onToast:()=>{},onReady:()=>{if(phase==='intro')start();else panel();}}).attach();
  applyLevelQuality(stage,actor,new Save().data.quality);
  function btn(host:HTMLElement,name:string,fn:()=>void,attr:string){const b=document.createElement('button');b.textContent=name;b.setAttribute(attr,'');b.onclick=()=>{fn();b.blur();};host.append(b);return b;}
  function start(){if(!actor.ready||phase!=='intro')return;phase='play';actor.mode='play';actor.yaw=0;if(meta.session)meta.session.start();else if(!practice)new Save().add('visited',meta.id);panel();}
  function home(){if(meta.session){meta.session.home();return;}const save=new Save();save.data.selectedDay=dayIdOf(new Date())===day?null:day;save.write();location.assign('./?from='+meta.id+'&date='+day);}
  function pause(){if(phase==='play'){phase='pause';actor.keys.clear();destination=null;}else if(phase==='pause')phase='play';panel();}
  function finish(){
    if(meta.session){phase='done';actor.mode='observe';actor.keys.clear();destination=null;ui.hidden=true;meta.session.finish();return;}
    const save=new Save(),records=save.data.life.records,prefix=meta.id+(practice?'-practice':'');
    const prior=records[prefix+'-ms'];
    for(const [k,v] of Object.entries(game.records())){
      const key=prefix+'-'+k,old=records[key];records[key]=game.minimumRecords?.includes(k)?Math.min(old??Infinity,v):Math.max(old??0,v);
    }
    if(game.recordTime!==false)records[prefix+'-ms']=Math.min(records[prefix+'-ms']||Infinity,Math.max(1,Math.round(elapsed*1000)));
    if(game.legacyTimeKey)records[prefix+'-'+game.legacyTimeKey]=Math.min(records[prefix+'-'+game.legacyTimeKey]||Infinity,records[prefix+'-ms']);
    if(!practice){if(game.souvenirEarned?.()??true)save.add('souvenirs',meta.id);save.add('completed',meta.id);}
    if(save.write().ok)recordFinish(save.data,meta.id,prefix+'-ms',prior);
    phase='done';actor.mode='observe';actor.keys.clear();destination=null;panel();
  }
  function panel(){get('section').hidden=phase==='play';get('aside').hidden=get('footer').hidden=phase!=='play';get('[data-pause]').hidden=phase!=='play';
    get('section').classList.toggle('receipt',phase==='done'&&!reading);
    const nav=get('nav');nav.replaceChildren();get('h2').textContent=phase==='intro'?meta.opening:phase==='pause'?'稍歇片刻':game.souvenirEarned&&!game.souvenirEarned()?'考察记录':meta.souvenir;
    get('p').textContent=phase==='done'?game.result()+'　'+meta.fact:meta.fact;
    if(phase==='intro'){btn(nav,actor.ready?'进入关卡':'史莱姆正在凝聚',start,'data-start').disabled=!actor.ready;const a=document.createElement('a');a.href=meta.source;a.textContent='历史出处';a.target='_blank';a.rel='noopener noreferrer';nav.append(a);game.preview?.(nav);}
    if(phase==='pause')btn(nav,'继续',pause,'data-resume');
    if(day.startsWith('11')&&phase==='pause')btn(nav,tx(L('另开原版挑战','Open classic')),()=>window.open(location.href+'&classic=1','_blank','noopener'),'data-classic');
    if(phase==='done')btn(nav,reading?'继续欣赏':game.souvenirEarned&&!game.souvenirEarned()?'查看考察记录':'查看'+meta.souvenir,()=>{reading=!reading;panel();},'data-read');
    if(phase==='pause'||phase==='done'&&reading)btn(nav,'再来一次',()=>location.reload(),'data-replay');
    btn(nav,'回到凝露港',home,'data-home');
  }
  function act(key:string){if(phase!=='play')return;
    if(december&&key==='KeyX')flight.finish();
    if(december&&key==='KeyG'){
      const c=rawCue();
      if(c?.key==='G'&&Math.hypot(actor.position[0]-c.point[0],actor.position[2]-c.point[1])<3.85){
        if(flight.pending(time))return;
        flight.launch(time,actor.latest?.shots??[]);
      }
    }
    if(game.guidedAction){game.action(actor,key);return;}if(key==='Space')actor.jump();else if(key==='KeyF')confirm();else game.action(actor,key);}
  if(guide){
    const marker=get<HTMLButtonElement>('.dec-point');
    marker.onclick=()=>{
      if(phase!=='play'||readingHelp())return;
      const cue=targetCue();if(!cue)return;
      // A moving gauge can already say "hold" at the next station. Allow the walk there.
      if(december&&cue.key==='…'&&!cue.meter&&cue.ready===false)return;
      const [x,z]=cue.point;
      const distance=Math.hypot(x-actor.position[0],z-actor.position[2]);
      if(game.guidedAction){
        if(distance>.7)destination=[x,0,z];
        else {stopDestination();act(game.guidedAction()[0]);}
        return;
      }
      if(day.startsWith('02')){
        if(cue.key==='➜'||distance>(cue.key==='G'?4.1:cue.key==='Shift'?3.1:.39)){destination=[x,0,z];return;}
        stopDestination();
        if(cue.ready===false&&cue.key!=='C')return;
      }
      if(january){
        if(approach(cue,distance)||december&&cue.key==='G'&&distance>3.8){destination=[x,0,z];return;}
        stopDestination();
        if(cue.meter&&cue.ready===false&&cue.key!=='C')return;
        if(cue.key==='↑ J'||cue.key==='↑ F'){
          leapKey=cue.key.slice(-1);leapX=x;leapZ=z;leapUntil=time+.65;
          act('Space');return;
        }
      }
      if(cue.key==='G'&&distance<=4.1&&(day.startsWith('02')||!cue.meter||distance<.78)){act('KeyG');return;}
      if(cue.key==='Shift'&&distance<=3.1){act('ShiftLeft');return;}
      if(/^[1-6]$/.test(cue.key)&&distance<.8){act('Digit'+cue.key);return;}
      if(distance>.39||cue.key==='➜'){
        destination=[x,0,z];return;
      }
      if(['↑ F','↑ J','↑','Space'].includes(cue.key))act('Space');
      else if(['C','F','X','J','G'].includes(cue.key))act('Key'+cue.key);
    };
  }
  function hud(){
    if(january&&leapUntil){
      const c=targetCue();
      if(!c||time>leapUntil||c.point[0]!==leapX||c.point[1]!==leapZ)leapUntil=0;
      else if(c.key===leapKey&&c.ready!==false&&!actor.grounded){
        leapUntil=0;act('Key'+leapKey);
      }
    }
    let [headline,hint]=game.hint();
    if(run){
      const state=[run.step,run.mask,run.count,run.carry,run.end>=0].join('/');
      if(state!==progress){
        if(progress)levelAccent(run.end>=0?'prize':'ink');
        progress=state;
      }
      const cue=chapterCue(run,actor.position,!actor.grounded&&actor.position[1]>.29);
      if(bufferUntil&&(cue.ready||time>=bufferUntil)){
        bufferUntil=0;if(cue.ready)game.action(actor,'KeyF');
      }
      if(locale()==='en'){
        const step=run.spec.tasks[run.step];
        headline=run.ready?'Final step':tx(step[0]);
        hint=step&&hint===run.spec.repair?'Try again. '+tx(step[1]):tx(hint);
      }
      headline=tx(headline.split(' · 藏签 ')[0])+'  ·  '+tx(L('可选','Optional'))+' ◆ '+run.marks.size+'/'+run.markCount;
      if(run.spec.pin&&!run.pin&&run.step>0&&!run.ready)hint=tx(L('按 G 补投分身，继续刚才的一步。','Press G to replace the clone and continue this step.'));
      else if(!run.step&&run.elapsed<4&&run.t>=run.until)hint=tx(L('点标记或用 WASD 靠近。','Tap the marker or use WASD. '))+tx(hint);
    }
    if(early){
      const state=[early.step,early.mask,'count' in early?early.count:early.left+early.right,early.end>=0].join('/');
      if(state!==progress){
        if(progress&&early.story!=='garden')levelAccent(early.end>=0?'prize':'ink');
        progress=state;
      }
    }
    if(!run&&bufferUntil){
      const cue=targetCue();
      if(cue?.ready||time>=bufferUntil){bufferUntil=0;if(!december||cue?.ready)game.action(actor,'KeyF');}
    }
    if(december&&locale()==='en'){
      if(/[一-龥]/.test(tx(headline))){
        const s=early??run;
        headline=s?(s.ready?'Final step':'Step '+(s.step+1)+' / '+s.spec.tasks.length)+(s.markCount?' · Optional ◆ '+s.marks.size+'/'+s.markCount:''):tx(meta.title);
      }
      if(/[一-龥]/.test(tx(hint)))hint=englishInstruction(targetCue());
    }
    if(headline+hint!==lastHint){get('aside b').textContent=headline;get('aside span').textContent=hint;lastHint=headline+hint;}
    const list=game.buttons();
    if(january||day.startsWith('02')){
      const flat=String(actor.keys.has('KeyC'));
      if(ui.dataset.flat!==flat)ui.dataset.flat=flat;
      const c=targetCue(),key=c?.key;
      const next=!key?'':key.startsWith('↑')?'space':key==='Shift'?'shiftleft':/^[1-6]$/.test(key)?'digit'+key:'key'+key.toLowerCase();
      if(ui.dataset.next!==next)ui.dataset.next=next;
    }
    const sig=JSON.stringify(list);if(sig===lastTools)return;lastTools=sig;get('footer').replaceChildren();
    for(const [key,label] of list){
      const b=btn(get('footer'),december&&locale()==='en'&&key==='KeyF'&&/[一-龥]/.test(tx(label))?'Confirm F':label,()=>{if((may||day.startsWith('03')||day.startsWith('11'))&&key==='Go')get<HTMLButtonElement>('.dec-point').click();else act(key);},'data-'+key.toLowerCase());
      // Narrative confirmations retain the verb so that the required final action stays clear.
      if(may||day.startsWith('07')||day.startsWith('09'))continue;
      if(game.guidedAction||day.startsWith('08')||day.startsWith('11'))continue;
      if(key==='Space')setAction(b,'jump','jump','Space',label);
      if(key==='KeyC')setAction(b,'dodge',label.startsWith('收身')?'jump':'flat','C',label.replace(/ C$/,''));
      if(key==='KeyG')setAction(b,'attack','clone','G',label.replace(/ G$/,''));
      if(key==='KeyX')setAction(b,'E','recall','X',label.replace(/ X$/,''));
      if(key==='KeyR')setAction(b,'R','wave','R',label.replace(/ R$/,''));
    }
  }
  get('[data-pause]').onclick=pause;addEventListener('blur',()=>{if(phase==='play'&&!readingHelp())pause();});
  addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.code==='Escape'&&!e.repeat){pause();return;}
    if(phase==='intro'&&e.code==='Enter'){start();return;}if(phase!=='play')return;
    if(moveKeys.includes(e.code)){if(destination)actor.keys.clear();destination=null;actor.keys.add(e.code);e.preventDefault();return;}
    if(e.code==='Space')e.preventDefault();if(!e.repeat){leapUntil=0;act(e.code);}
  });addEventListener('keyup',e=>actor.keys.delete(e.code));
  const ray=new T.Raycaster(),ndc=new T.Vector2(),floor=new T.Plane(new T.Vector3(0,1,0),0),point=new T.Vector3();
  stage.renderer.domElement.addEventListener('pointerdown',(e:PointerEvent)=>{if(phase!=='play')return;
    ndc.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(ndc,stage.camera);
    if(game.cue&&ray.ray.intersectPlane(floor,point)){
      const c=targetCue()?.point;
      if(c&&Math.hypot(point.x-c[0],point.z-c[1])<.63){destination=[c[0],0,c[1]];return;}
    }
    if(run&&ray.ray.intersectPlane(floor,point)){
      const cue=chapterCue(run,[point.x,0,point.z],false).point;
      const near=Math.hypot(cue[0]-point.x,cue[1]-point.z)<.53;
      destination=near?[cue[0],0,cue[1]]:[T.MathUtils.clamp(point.x,-3.4,3.4),0,T.MathUtils.clamp(point.z,-1.8,2.1)];
      return;
    }
    const hit=ray.intersectObjects(stage.scene.children,true).find(h=>h.object.userData.walkTarget);
    if(hit)destination=[hit.point.x,hit.point.y,hit.point.z];else if(ray.ray.intersectPlane(floor,point))destination=[point.x,0,point.z];
  });
  const eye=new T.Vector3(),aim=new T.Vector3(),target=new T.Vector3();let first=true;
  bindHelpHint(()=>phase==='intro'?meta.opening:phase==='done'?game.result():scenery&&locale()==='en'?get('aside').innerText:game.hint().join('　'));
function frame(raw:number){
  if(readingHelp())return;const dt=T.MathUtils.clamp(raw,0,.05);
    if(phase!=='pause'){time+=dt;
      if(phase==='play'&&destination){for(const k of moveKeys)actor.keys.delete(k);const x=destination[0]-actor.position[0],z=destination[2]-actor.position[2];
        if(Math.hypot(x,z)<reach)stopDestination();
        else{if(Math.abs(x)>axis)actor.keys.add(x>0?'KeyD':'KeyA');if(Math.abs(z)>axis)actor.keys.add(z>0?'KeyS':'KeyW');}}
      actor.update(time,dt);
      if(phase==='play'){elapsed+=dt;game.update(actor,dt,time);if(actor.position[1]<-1.8){actor.teleport(game.checkpoint());destination=null;actor.keys.clear();}hud();if(game.done())finish();}
    }
    const [from,to]=game.camera(actor,phase==='done');const blend=first?1:1-Math.exp(-dt*5);
    eye.lerp(target.fromArray(from),blend);aim.lerp(target.fromArray(to),blend);stage.camera.position.copy(eye);stage.camera.lookAt(aim);first=false;
    if(guide)guide(phase==='play'&&(!run||run.end<0)?targetCue()??null:null,actor.position,time);
    if(guide&&game.guidedAction&&phase==='play'){
      const tag=get('.dec-point'),c=targetCue();
      if(c){
        const far=Math.hypot(c.point[0]-actor.position[0],c.point[1]-actor.position[2])>.7;
        const label=far?tx(L('前往','Go')):game.guidedAction()[1];
        const text=get('.dec-point b');if(text.textContent!==label)text.textContent=label;
        tag.classList.toggle('lit',!far);
      }
    }
    scenery?.(time);stage.render(dt,actor);
  }
  stage.camera.fov=47;stage.camera.updateProjectionMatrix();panel();const clock=new T.Clock();stage.setAnimationLoop(()=>frame(clock.getDelta()));
  Object.assign(window,{__slime:actor,__level:{spec:meta,stage,game,get phase(){return phase;},step:frame}});
}
