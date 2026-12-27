import type * as T from 'three';
import {L,onLocale,tx} from '../i18n/locale';
import {playCue} from '../audio/effects';
import {MillDrive,millRecipes,type MillAction} from '../life/terrace-mill';
import type {LifeData} from '../life/state';
import type {Vec} from '../slime/types';
import {millGuide} from '../ui/guide-catalog';
import type {Interactable} from '../zones/types';
import {millLandscape,wheelCentre} from './mill-landscape';
import type {HomeRenderPipeline} from './render/pipeline';
import './terrace-mill.css';

const tr=(zh:string,en:string)=>tx(L(zh,en));
const products:Record<string,ReturnType<typeof L>[]>={
  'mill-flour':[L('小麦','Wheat'),L('精面粉','Flour')],
  'mill-rice':[L('稻谷','Rice'),L('江南晶米','Polished rice')],
  'mill-coffee':[L('咖啡豆','Coffee beans'),L('手冲咖啡粉','Ground coffee')],
};

export class TerraceMill{
  readonly drive:MillDrive;
  readonly scenery:ReturnType<typeof millLandscape>;
  readonly spots:Interactable[];
  private panel=document.createElement('dialog');
  private help=false;
  private refresh=0;
  private saved=0;
  private statusKey='';
  private element=0;
  private rain=0;
  private notice='';
  private lock:(value:boolean)=>void=()=>{};
  get open(){return this.panel.open;}
  get coastal(){return !this.life.home?.expansions.some(e=>e.gx===-3&&e.gz===-1);}
  get shoreBoxes(){return this.coastal?this.scenery.shoreBoxes:[];}
  constructor(mill:T.Object3D,private life:LifeData,private save:()=>void,pipeline:HomeRenderPipeline){
    this.drive=new MillDrive(life);
    this.scenery=millLandscape(mill.parent!,mill,pipeline);
    this.spots=[this.spot('door',[-97.89,4.4,-3.44]),this.spot('sluice',[-97.94,4.4,-6.43])];
    const d=this.panel;
    d.className='terrace-mill';d.dataset.i18nSkip='';document.body.append(d);
    d.addEventListener('cancel',e=>{e.preventDefault();this.back();});
    d.onclick=e=>{
      const key=(e.target as Element).closest('button')?.dataset.mill;
      if(key)this.act(key);
    };
    window.addEventListener('keydown',e=>{
      if(!d.open)return;
      e.stopImmediatePropagation();
      if(e.code==='Escape'||e.code==='F1'){
        e.preventDefault();
        if(!e.repeat)this.act(e.code==='F1'?'help':'back');
      }
    },true);
    onLocale(()=>{if(this.open)this.paint();});
  }
  bindLock(lock:(value:boolean)=>void){this.lock=lock;}
  private spot(id:string,position:Vec):Interactable{
    return {id:'terrace-mill-'+id,position,radius:2.65,
      prompt:()=>({title:tx(millGuide.title)+' · '+this.status(),sub:tr('按 F 或点这里操作水闸和石磨','Press F or tap for the sluice and grindstone')}),
      act:()=>{
        if(this.open)return;
        this.help=false;this.notice='';this.lock(true);
        this.paint();this.panel.showModal();
      }};
  }
  private status(){
    const m=this.drive;
    if(m.progress>=1)return tr('待领取','Ready');
    if(m.frozen)return tr('已冻结','Frozen');
    if(m.closed)return tr('已关闸','Closed');
    if(!m.running)return tr('引水中','Filling');
    if(m.slot)return Math.floor(m.progress*100)+'%';
    return m.boosted?tr('注水中','Surging'):this.rain>.1?tr('雨水增流','Rain boost'):tr('可加工','Available');
  }
  private back(){
    if(this.help){this.help=false;this.paint();return;}
    this.panel.close();this.lock(false);this.save();
  }
  private act(key:string){
    if(key==='back')return this.back();
    if(key==='help'){this.help=!this.help;this.paint();return;}
    const m=this.drive;
    if(key==='collect'){
      if(!m.collect())return;
      this.notice=tr('成品已收入背包','Goods added to your bag');
      playCue('harvest');
    }else if(key.startsWith('mill-')){
      if(!m.start(key))return;
      this.notice='';playCue('plant');
    }else{
      if((key==='water'||key==='frost')&&this.element!==0||key==='fire'&&this.element!==2)return;
      if(!m.control(key as MillAction))return;
      this.notice='';playCue(key==='gate'?'millAxle':'elementSkill');
    }
    this.save();this.paint();
  }
  magic(kind:string,point:T.Vector3,radius:number){
    if(kind!=='frost'&&kind!=='fire')return;
    if(Math.hypot(point.x-wheelCentre[0],point.z-wheelCentre[2])>radius+1.32||Math.abs(point.y-wheelCentre[1])>radius+1.52)return;
    if(this.drive.control(kind))this.save();
  }
  private paint(){
    const m=this.drive,d=this.panel;
    const button=(key:string,text:string,disabled=false)=>`<button type="button" data-mill="${key}" ${disabled?'disabled':''}>${text}</button>`;
    const header=`<header><h2>${tx(millGuide.title)}</h2>${this.help?'':button('help',tr('F1 帮助','F1 Help'))}${button('back',this.help?tr('返回','Back'):tr('离开','Leave'))}</header>`;
    if(this.help){
      d.innerHTML=header+[millGuide.summary,...millGuide.bullets].map(line=>'<p>'+tx(line)+'</p>').join('');
      d.scrollTop=0;return;
    }
    this.statusKey=[m.closed,m.frozen,m.boosted,m.running,m.progress>=1,m.slot?.recipeId].join();
    const options=millRecipes.map(r=>{
      const [input,output]=products[r.id],have=this.life.bag[r.inputId]??0;
      return button(r.id,`<b>${tx(input)} ×${r.inputCount} → ${tx(output)} ×${r.outputCount}</b><small>${tr('背包','Bag')} ${have} · ${r.durationMs/60000} ${tr('分钟','min')}</small>`,!m.running||have<r.inputCount);
    }).join('');
    const batch=m.slot?button('collect',tx(products[m.slot.recipeId][1])+' ×'+m.slot.outputCount+' · '+(m.progress>=1?tr('领取','Collect'):tr('加工中','Milling')),m.progress<1):options;
    const action=m.frozen?button('fire',tr('火属性解冻','Thaw with Fire'),this.element!==2):
      button('water',m.boosted?tr('注水中','Surging'):tr('注水 30 秒','Surge 30 s'),this.element!==0||m.closed||m.boosted)+
      button('frost',tr('寒霜 8 秒','Frost 8 s'),this.element!==0||m.closed);
    d.innerHTML=header+`<div class="mill-flow"><strong></strong><span></span></div>
      ${m.slot?'<progress max="1"></progress>':''}
      <div class="mill-gates">${button('gate',m.closed?tr('开闸','Open sluice'):tr('关闸','Close sluice'))}${action}</div>
      <div class="mill-goods">${batch}</div>
      <footer>${this.notice|| (m.frozen?tr('等待消融，或切换火属性解冻。','Wait for thawing or switch to Fire.'):
        this.element!==0?tr('切到水属性可注水或冻结。','Switch to Water for Surge or Frost.'):
        tr('离开后继续加工，关闸后暂停。','Work continues when you leave. Close the sluice to pause.'))}</footer>`;
    this.meters();
  }
  private meters(){
    const m=this.drive;
    this.panel.querySelector('strong')!.textContent=this.status();
    this.panel.querySelector('span')!.textContent=(this.rain>.1?tr('雨水 · ','Rain · '):'')+tr('轮速 ','Wheel ')+m.speed.toFixed(1)+'×';
    const bar=this.panel.querySelector('progress');
    if(bar)bar.value=m.progress;
  }
  update(t:number,dt:number,pos:readonly number[],element:number,rain:number,day:number){
    this.rain=rain;this.element=element;
    const m=this.drive,done=m.progress>=1;
    m.tick(dt,rain);
    if(m.slot&&!done&&((this.saved+=dt)>12||m.progress>=1)){this.saved=0;this.save();}
    const distance=Math.hypot(pos[0]-wheelCentre[0],pos[2]-wheelCentre[2]);
    this.scenery.update(t,dt,m,day,distance,distance<78&&this.coastal);
    if(this.open&&!this.help&&(this.refresh-=dt)<=0){
      this.refresh=.15;
      if(this.statusKey!==[m.closed,m.frozen,m.boosted,m.running,m.progress>=1,m.slot?.recipeId].join())this.paint();
      else this.meters();
    }
  }
}
