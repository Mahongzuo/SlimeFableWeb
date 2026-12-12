import type {HomeBuilder} from '../home/builder';
import {BUILD_ITEMS} from '../home/build-catalog';
import type {JourneyDirector} from './director';
import {l} from './projects';
import {choose} from './state';
import {has} from './first';
import {tx} from '../i18n/locale';

export function designs(){
  return [
    {id:'garden',name:l('窗下菜园','Kitchen garden'),items:['farm-bed-wood','facility-flowerbed','build-thatch'],reward:l('回到田边播种，给花圃留一条小径。','Sow at the bed and add a path to the flowers.')},
    {id:'yard',name:l('月门小院','Moon courtyard'),items:['build-thatch','build-moon-gate','facility-flowerbed'],reward:l('试着用方块砌一段矮墙，给门口留出空隙。','Build a low voxel wall with a gap at the gate.')},
    {id:'gallery',name:l('旅行纪念亭','Souvenir pavilion'),items:['pack-pavilion','facility-pedestal'],reward:l('在展台陈列纪念品，画一条通往亭子的路。','Display a souvenir and paint a path to your pavilion.')},
    {id:'farm',name:l('从农场到餐桌','Farm to table'),items:['meadow-coop','farm-bed-wood','meadow-kitchen'],reward:l('去鸡舍领幼鸡，收获后到小厨试菜。','Meet your chicks and cook your harvest.')}
  ];
}
type Placed={itemId:string;x:number;z:number};
// Count actual neighbours, including existing gardens. Undo and moving away update the checklist.
export function layout(items:string[],placed:Placed[]){
  let best:string[]=[];
  for(const anchor of placed){
    if(!items.includes(anchor.itemId))continue;
    const found=items.filter(id=>placed.some(p=>p.itemId===id&&Math.hypot(p.x-anchor.x,p.z-anchor.z)<=10));
    if(found.length>best.length)best=found;
    if(found.length===items.length)break;
  }
  return best;
}
export class BuildCoach {
  private el=document.createElement('div');
  private stamp='';
  private next=0;
  private focused='';
  private menu=false;
  constructor(private d:JourneyDirector,private b:HomeBuilder,root:HTMLElement){
    this.el.className='jr-design';this.el.hidden=true;this.el.dataset.i18nSkip='';
    this.el.onpointerdown=e=>e.stopPropagation();
    root.append(this.el);
  }
  frame(t:number){
    const {d,b,el}=this, j=d.j;
    el.hidden=!b.active||j.choices.hide?.value==='1'&&!j.choices.design?.value;
    if(el.hidden){this.focused='';this.stamp='';return}
    if(t<this.next)return;
    this.next=t+.3;
    const home=d.s.life.home!,all=designs(),plan=all.find(x=>x.id===j.choices.design?.value);
    if(!plan)this.focused='';
    if(plan&&plan.id!==this.focused){
      this.focused=plan.id;
      b.focusDesign(plan.items);
      const placed=layout(plan.items,home.placed),first=plan.items.find(k=>!placed.includes(k));
      if(first)b.selectItem(first);
    }
    const stamp=[this.menu,plan?.id,all[0].name,home.creative,b.selectedItemId,d.s.meta?.revision,home.placed.length,d.s.life.coins].join('/');
    if(this.stamp===stamp)return;
    this.stamp=stamp;el.replaceChildren();
    const btn=(s:string,fn:()=>void)=>{
      const a=document.createElement('button');a.type='button';a.textContent=s;
      a.onclick=()=>{fn();this.stamp='';this.next=0};el.append(a);return a;
    };
    const choosePlan=(id:string)=>{this.menu=false;this.focused='';choose(j,'design',id);d.commit()};
    if(this.menu){
      for(const p of all)btn((has(j,'design/'+p.id)?'✓ ':'')+p.name,()=>choosePlan(p.id));
      btn(l('自由建房','Design a home'),()=>{choosePlan('');b.studioAction('house')});
      btn(l('自由建造','Free build'),()=>choosePlan(''));return;
    }
    btn(plan?.name??l('建造灵感','Design ideas'),()=>this.menu=true);
    if(!plan)return;
    const done=layout(plan.items,home.placed),id=plan.items.find(k=>!done.includes(k));
    const info=document.createElement('span');el.append(info);
    if(id){
      const item=BUILD_ITEMS[id],cost=home.creative?0:item.price;
      info.textContent=(done.length+1)+'/'+plan.items.length+' · '+(!done.length?l('平移找空地，点地放置','Pan to open ground and tap'):l('在作品 10 m 内摆放，可旋转调整','Place within 10 m. Rotate to fit.'));
      btn(tx(item.name)+' · '+cost+' 🐚',()=>b.selectItem(id)).dataset.piece=id;
      if(b.selectedItemId===id)btn(l('旋转','Rotate'),()=>b.transform(false));
      if(cost>d.s.life.coins)btn(l('开启免费创造','Enable free creative'),()=>b.studioAction('creative',true));
    }else{
      info.textContent='✓ '+plan.reward;
      d.action('design/'+plan.id);d.action('designer');
      btn(l('保存布局快照','Save layout'),()=>b.saveSnapshot(plan.name));
    }
    btn('×',()=>choosePlan('')).ariaLabel=l('收起方案','Close plan');
  }
}
