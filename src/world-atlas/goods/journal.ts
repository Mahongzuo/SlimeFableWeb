import {specialties,isKeepsake,specialtyEffects,specialtyEffect,type Specialty} from '../../../content/atlas-goods';
import {onDisplay,setDisplay} from './display';
import {shelfVolumes,name,tr as l} from '../core/catalog';
import {eatFood} from '../../life/cooking';
import type {LifeData} from '../../life/state';
import type {createSpecialtyViewer} from './viewer';
import './journal.css';

const regions=shelfVolumes.flatMap(v=>v.regions).map(r=>({slug:r.id.split('/').pop()!,label:r}));
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
function button(text:string,act:()=>void){const b=node('button',text);b.type='button';b.className='btn small';b.onclick=act;return b;}
function icon(p:Specialty){
  const a=node('span');a.className='goods-icon';const index=specialties.indexOf(p)%200;
  if(isKeepsake(p.id))a.style.backgroundImage="url('./atlas-goods/keepsakes.webp')";
  a.style.backgroundPosition=(index%10)*100/9+'% '+Math.floor(index/10)*100/19+'%';return a;
}
export class SpecialtyJournal{
  private mode:'bag'|'all'='all';
  private category='all';
  private region='';private search='';private current?:Specialty;
  private viewer?:ReturnType<typeof createSpecialtyViewer>;
  private generation=0;
  close(){this.generation++;this.viewer?.dispose();this.viewer=undefined;}
  mount(host:HTMLElement,life:LifeData,save:()=>void){
    this.close();
    const shell=node('section');shell.className='goods-shelf';host.append(shell);
    const list=()=>{
      this.close();this.current=undefined;shell.replaceChildren();
      const controls=node('div');controls.className='goods-controls';
      for(const [key,cn,en] of [['bag','背包','Bag'],['all','图鉴','Collection']] as const){
        const b=button(l(cn,en),()=>{this.mode=key;list();});b.dataset.goodsMode=key;b.setAttribute('aria-pressed',String(this.mode===key));controls.append(b);
      }
      const select=node('select');select.ariaLabel=l('选择地区','Select region');select.add(new Option(l('全部地区','All regions'),''));
      for(const v of shelfVolumes){const group=node('optgroup');group.label=name(v);for(const r of v.regions)group.append(new Option(name(r),r.id.split('/').pop()));select.append(group);}
      select.value=this.region;
      const search=node('input');search.type='search';search.placeholder=l('搜索风物','Search specialties');search.ariaLabel=search.placeholder;search.value=this.search;
      const category=node('select');category.ariaLabel=l('物品类型','Item type');category.dataset.goodsCategory='true';
      for(const [value,cn,en] of [['all','全部物品','All items'],['food','饮食','Food and drink'],['souvenir','当地纪念品','Local souvenirs']])category.add(new Option(l(cn,en),value));
      category.value=this.category;
      controls.append(category,select,search);const tally=node('p'),grid=node('div');grid.className='goods-grid';shell.append(controls,tally,grid);
      const rows=()=>{
        this.region=select.value;this.search=search.value;
        this.category=category.value;
        const pool=specialties.filter(p=>(!this.region||p.region===this.region)&&(this.category==='all'||(this.category==='souvenir')===isKeepsake(p.id)));
        const found=pool.filter(p=>life.dex[p.id]).length,stock=pool.reduce((n,p)=>n+(life.bag[p.id]??0),0);
        tally.textContent=l('已收集 '+found+' / '+pool.length+' · 背包 '+stock+' 件','Discovered '+found+' / '+pool.length+' · '+stock+' in bag');
        grid.replaceChildren();
        for(const p of pool){
          const held=life.bag[p.id]??0,known=!!life.dex[p.id];
          if((this.mode==='bag'&&!held)||!(p.zh+' '+p.en).toLowerCase().includes(this.search.trim().toLowerCase()))continue;
          const b=button('',()=>detail(p));b.className='goods-card';b.dataset.goodsId=p.id;b.disabled=!known;
          if(known)b.append(icon(p));else b.append(node('span','◇'));
          b.append(node('b',l(p.zh,p.en)),node('small',known?'×'+held:l('待采集','Undiscovered')));grid.append(b);
        }
        if(!grid.children.length)grid.append(node('p',l('暂无符合条件的风物。可在地区地图上追踪菱形。','No matching specialties. Track a diamond on the region map.')));
      };
      category.onchange=select.onchange=search.oninput=rows;rows();
    };
    const detail=(p:Specialty)=>{
      this.close();this.current=p;const epoch=this.generation;shell.replaceChildren();
      const back=button(l('‹ 返回列表','‹ Back to list'),list);
      const label=regions.find(r=>r.slug===p.region)!.label;
      const title=node('h3',l(p.zh,p.en)),canvas=node('canvas'),figure=node('div');figure.className='goods-figure';figure.append(canvas);canvas.tabIndex=0;canvas.ariaLabel=l('物品模型，拖动或用方向键旋转','Item model. Drag or use the arrow keys to rotate.');
      const caption=node('small',l('拖动或使用方向键旋转','Drag or use the arrow keys to rotate'));
      const info=node('section');info.className='goods-info';
      const cn=p.cn.startsWith(p.zh+'。')?p.cn.slice(p.zh.length+1):p.cn;
      const en=p.english.startsWith(p.en+'. ')?p.english.slice(p.en.length+2):p.english;
      const desc=node('p',l(cn,en)),effect=specialtyEffects[specialtyEffect(p)],quantity=node('p'),notice=node('p');
      notice.setAttribute('role','status');const eat=button(l('食用一份','Eat one'),()=>{
        if(!eatFood(life,p.id).ok)return;
        save();update();notice.textContent=l('已享用 · '+effect[0]+' 15 分钟','Enjoyed · '+effect[1]+' for 15 minutes');
      });eat.dataset.goodsEat=p.id;
      const update=()=>{const count=life.bag[p.id]??0,unit=isKeepsake(p.id)?' 件':' 份';quantity.textContent=l('背包 '+count+unit+' · 累计收集 '+(life.dex[p.id]?.n??0)+unit,count+' in bag · '+(life.dex[p.id]?.n??0)+' collected');eat.disabled=!count;};
      info.append(node('small',name(label)),title,desc);
      if(isKeepsake(p.id)){
        info.append(node('p',l('凝露小院院内有三个陈列位。选一个位置可摆放或替换藏品。','The Dew Courtyard has three display spots. Choose a position to exhibit or replace a souvenir.')),quantity);
        const slots=node('div');slots.className='goods-controls';info.append(slots,notice);
        const redraw=()=>{
          slots.replaceChildren();const shown=onDisplay(life),names=[l('左','Left'),l('中','Centre'),l('右','Right')];
          shown.forEach((old,i)=>{
            const same=old?.id===p.id;
            const action=button(names[i]+' · '+(same?l('收回','Remove'):old?l(old.zh,old.en):l('空位','Empty')),()=>{
              if(!setDisplay(life,i,same?undefined:p.id))return;
              save();redraw();notice.textContent=same?l('已从陈列台收回','Removed from the display'):l('已摆在凝露小院','On display in the Dew Courtyard');
            });action.dataset.goodsSlot=String(i);action.setAttribute('aria-pressed',String(same));slots.append(action);
          });
        };redraw();
      }else info.append(node('p',l('食用效果 · '+effect[0]+'，持续 15 分钟','When eaten · '+effect[1]+' for 15 minutes')),quantity,eat,notice);
      const layout=node('div');layout.className='goods-detail';const art=node('div');art.append(figure,caption);layout.append(art,info);shell.append(back,layout);update();
      void import('./viewer').then(({createSpecialtyViewer})=>{
        if(epoch!==this.generation||!canvas.isConnected)return;
        this.viewer=createSpecialtyViewer(canvas);this.viewer.set(p);
      }).catch(()=>{if(epoch===this.generation){figure.replaceChildren(icon(p));caption.textContent=l('模型静态预览','Still model preview');}});
    };
    if(this.current&&life.dex[this.current.id])detail(this.current);else list();
  }
}
