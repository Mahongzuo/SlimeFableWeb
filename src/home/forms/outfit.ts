import {ELEMENT_ORDER,elements} from '../../slime/elements';
import {fighters,names,type FormJournal} from './journal';
import {arts,eligible,equipped,known,ranks,slots,validKit,type Profile,type Slot,type Kit} from './loadout';
import {tiers} from './repertoire';

const patterns:Record<string,string>={
  blade:'近身扇斩',lance:'直线突进',mirror:'三向飞刃',cross:'纵横两斩',saber:'双段近斩',prism:'两侧夹击',
  wheel:'扩环后近斩',star:'落剑后分裂',comet:'突进再折返',sun:'两轮飞刃接十字斩',
  thorn:'直线飞棘',lily:'落点开花',crescent:'先外环再中心',feather:'两轮扇射',string:'交叉弦线',
  current:'收潮后引爆',bud:'斜向三朵花',moth:'前后夹击',eclipse:'双圈接外环',lotus:'三花合拢再扩散',
  needle:'三连冰锥',ridge:'直线冰脊',bell:'向外扩环',flake:'中心向六瓣扩散',wall:'双侧再合拢',
  shard:'五向散射',cage:'冰环接十字',fault:'连续四道地裂',fin:'飞弹接冰环',crown:'收潮、扩散、中心爆发',
};
function el<K extends keyof HTMLElementTagNameMap>(tag:K,text='',cls=''){
  const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;
}
function button(text:string,click:()=>void){
  const b=el('button',text);b.type='button';b.onclick=click;return b;
}
export interface Editor {
  profile:Profile;slot:Slot;draft:Partial<Record<Profile,Kit>>;source?:typeof fighters[number];
}
export function drawOutfit(body:HTMLElement,foot:HTMLElement,editor:Editor,book:FormJournal,
  nativeName:(element:number,slot:Slot)=>string,save:()=>void,cancel:()=>void){
  const {profile:p,slot}=editor;
  const kit=editor.draft[p]??{...book.kits[p]?.kit};
  const redraw=()=>{body.replaceChildren();foot.replaceChildren();drawOutfit(body,foot,editor,book,nativeName,save,cancel);body.scrollTop=0;};
  const select=el('select');select.setAttribute('aria-label','装配形态');
  for(const id of ELEMENT_ORDER)select.add(new Option(elements[id].name+'系史莱姆','slime-'+id));
  for(const id of fighters){
    const opt=new Option(names[id]+(book.wins[id]?'':' · 未解锁'),id);opt.disabled=!book.wins[id];select.add(opt);
  }
  select.value=p;select.onchange=()=>{editor.profile=select.value as Profile;editor.source=undefined;redraw();};
  const top=el('div','','outfit-profile'),reset=button('恢复本套默认',()=>{editor.draft[p]={};redraw();});
  top.append(select,reset);body.append(top);
  const row=el('div','','outfit-slots');
  const base=(s:Slot)=>nativeName(Number(p.slice(6)),s);
  for(const s of slots){
    const a=equipped(p,kit,s),b=button('',()=>{editor.slot=s;editor.source=undefined;redraw();});
    b.dataset.slot=s;b.setAttribute('aria-pressed',String(s===slot));
    b.append(el('small',s+'   '+(a&&a.owner!==p?'借招':s==='Q'?'终式':'招式')),el('strong',a?.name??base(s)));
    row.append(b);
  }
  body.append(row);
  const hint=el('p',slot==='Q'?'终式由本形态独享。':'点选招式装入 '+slot+'。每套可借一招，选择另一招会替换原借招。','outfit-hint');
  body.append(hint);
  const current=equipped(p,kit,slot);
  const set=(id?:string)=>{
    const next={...kit};
    if(id)next[slot]=id;else delete next[slot];
    if(slot!=='Q'){
      const other=slot==='E'?'R':'E',peer=equipped(p,kit,other),picked=equipped(p,next,slot);
      if(peer&&picked&&(peer.id===picked.id||peer.owner!==p&&picked.owner!==p)){
        if(current&&current.owner===p)next[other]=current.id;else delete next[other];
        if(!validKit(book,p,next)&&!p.startsWith('slime-')){
          next[other]=p+'.'+(picked.native==='E'?'R':'E');
        }
      }
    }
    if(!validKit(book,p,next)){hint.textContent='这套搭配不可用，请先恢复默认。';return;}
    editor.draft[p]=next;redraw();
  };
  if(p.startsWith('slime-')){
    const b=button(base(slot)+' · 本系原招',()=>set());b.className='outfit-native';
    b.setAttribute('aria-pressed',String(!current));body.append(b);
    if(slot==='Q'){footer();return;}
  }
  const source=slot==='Q'?p as typeof fighters[number]:editor.source??current?.owner??fighters.find(id=>book.wins[id])??'phoebe';
  if(slot!=='Q'){
    const tabs=el('div','','outfit-sources');
    for(const id of fighters){
      const b=button(names[id],()=>{editor.source=id;redraw();});
      const img=el('img');img.alt='';img.src='./forms/pick-'+id+'.webp';b.prepend(img);
      b.dataset.source=id;b.setAttribute('aria-pressed',String(id===source));tabs.append(b);
    }
    body.append(tabs);
  }
  const list=el('div','','outfit-list');
  for(const a of arts.filter(a=>a.owner===source&&eligible(p,slot,a))){
    const open=known(book,a),active=current?.id===a.id;
    const b=button('',()=>set(a.id));b.dataset.art=a.id;b.disabled=!open;b.setAttribute('aria-pressed',String(active));
    const status=active?'已装备':!open?'胜过'+names[source]+' · '+tiers[ranks[a.rank]].label:a.native?'原招':tiers[ranks[a.rank]].label;
    const detail=a.move?patterns[a.move.motif]:a.ultimate?'专属演出':'角色原招';
    b.append(el('strong',a.name),el('small',status),el('span',detail+'  ·  '+a.cd+' 秒冷却'));
    list.append(b);
  }
  body.append(list);footer();
  function footer(){foot.append(button('保存搭配',save),button('取消',cancel));}
}
