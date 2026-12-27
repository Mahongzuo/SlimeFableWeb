import type {JourneyDirector} from './director';
import {choose,projects} from './state';
import {caption,complete,cursor,invites,later,lesson,lessons,suggest,trails,type Lesson} from './lessons';
import {l,gate,title} from './projects';
import {brickHint,homeProgress} from './recommend';
import {recalled} from './feedback';
import {followups} from './activity';
import {invitationArt} from './invite-art';
import {handIcon} from '../ui/hand-icons';
import {tx} from '../i18n/locale';
import {maturity,mealState} from '../life/companion-care';
import {packThumbUrl} from '../home/model-pack';
import {beijingDay, gameDay} from '../life/clock';
import {requester,today} from '../life/requests';
import {ITEMS} from '../life/catalog';
import {palLine} from '../keepsakes/collection';
import './adventure.css';

function node<K extends keyof HTMLElementTagNameMap>(parent:HTMLElement,tag:K,text='',cls=''){
  const el=document.createElement(tag);el.textContent=text;el.className=cls;parent.append(el);return el;
}
function btn(parent:HTMLElement,text:string,action:()=>void,cls=''){
  const b=node(parent,'button',text,cls);b.type='button';b.onclick=action;return b;
}
const art=['#96c1ca','#e4af80','#a8c491','#eab4ac','#a6cbb4','#a9b3d2'];
export function renderAdventure(body:HTMLElement,page:string,d:JourneyDirector,go:(page:string)=>void){
  const a=d.intro,j=d.j,life=d.s.life,ranch=life.home?.ranch,q=a.current;
  const heading=(text:string)=>node(body,'h3',text,'ad-title');
  const tools=(parent:HTMLElement=body)=>node(parent,'div','','jr-tools');
  const clearReturn=()=>{choose(j,'learn/return','');d.commit()};
  const row=(v:Lesson)=>{
    const ok=complete(j,v),i=cursor(j,v),name=caption(v);
    const r=node(body,'div','','jr-row ad-row'),copy=node(r,'div');
    const label=trails.find(t=>t[0]===v.trail);
    node(copy,'small',(label?l(label[1],label[2]):l('初到凝露岛','Arrival'))+'   ·   '+(ok?'✓':i+' / '+v.steps.length));
    node(copy,'strong',name);
    const next=v.steps[i];node(copy,'p',next?l(next[1],next[2]):l(...v.tip));
    const b=btn(r,ok?l('重学','Replay'):i||later(j,v)?l('继续','Resume'):l('出发','Start'),()=>a.start(v.id,ok),'go');
    b.dataset.lesson=v.id;
  };
  const adoption=()=>{
    if(ranch?.starter!=='claimed'&&d.onMainland()){
      const card=node(body,'div','','jr-row ad-row');node(card,'strong',l('有一只伙伴在等你','A friend is waiting'));
      btn(card,l('免费领养','Adopt free'),()=>{a.h.close();a.h.adopt()},'go').dataset.adoptFree='';
    }
  };
  const books=()=>{
    const t=tools();
    btn(t,l('探索兴趣','Explore'),()=>go('trails'),'go');
    btn(t,l('稍后再做','Later')+' '+lessons.filter(v=>later(j,v)).length,()=>go('later'));
    btn(t,l('附近玩法','Nearby'),()=>go('near')).dataset.subpage='near';
    btn(t,a.hidden?l('恢复引导','Show guide'):l('关闭全部引导','Turn off tips'),()=>{a.hide();go('adventure')}).dataset.guideToggle='';
  };
  const cards=()=>{
    const group=node(body,'div','','ad-cards');
    for(const [i,[id,zh,en]] of invites.entries()){
      const route=lessons.filter(v=>v.trail===id);
      const next=route.find(v=>!complete(j,v)&&!later(j,v));
      const b=btn(group,'',()=>{clearReturn();if(next)a.start(next.id);else go('trail/'+id)});
      b.dataset.invite=id;b.style.setProperty('--ink-wash',art[i]);
      const image=node(b,'span','','ad-picture');image.innerHTML=invitationArt(id);
      node(b,'strong',l(zh,en));node(b,'small',next?caption(next):l('查看旅程','See trail'));
    }
  };
  if(page==='invites'){
    const letter=node(body,'div','','ad-letter');
    node(letter,'h3',l('欢迎来到凝露岛！','Welcome to Dewdrop Island!'));
    node(letter,'p',l('岛上有许多有趣的地方，大家都想认识你。今天，你想带着小伙伴做些什么？','Everyone is looking forward to meeting you. What would you like to do with your little friend today?'));
    node(letter,'small',l('柳岸码头 · 阿海叔','Hai · Willow Pier'));
    cards();books();
  }else if(page==='welcome'||page==='adventure'&&j.choices['learn/return']?.value){
    heading(l('欢迎回来，旅行者','Welcome back, traveller'));
    node(body,'p',l('岛上有了新的邀请。旧有足迹、伙伴和家园都在，随时可以重新练习。','New invitations await. Your friends, home and discoveries are safe. Practise whenever you like.'));
    adoption();
    const t=tools();
    btn(t,l('继续原旅程','Continue my journey'),()=>{clearReturn();go('adventure')},'go');
    btn(t,l('从头学习','Start the tour'),()=>{clearReturn();a.start('arrival',true)});
    cards();
  }else if(page==='adventure'){
    const step=a.step;
    if(q){
      const lead=node(body,'section','','ad-lead');
      node(lead,'small',step?l('正在进行','In progress')+'   '+(cursor(j,q)+1)+' / '+q.steps.length:l('✓  已完成','✓  Complete'));
      node(lead,'h3',caption(q));
      if(step)node(lead,'p',l(step[1],step[2]));
      node(lead,'p',q.id==='fish'?a.fishingTip:l(...q.tip));
      const t=tools(lead);
      if(step){
        btn(t,l('继续追踪','Resume'),()=>{if(a.hidden)a.hide();if(a.folded)a.fold();a.h.close()},'go').dataset.resume='';
        btn(t,l('跳过','Skip'),()=>{a.h.close();a.skip()}).dataset.skip='';
        if(q.id==='orders')btn(t,l('查看委托','Requests'),()=>go('orders'));
        if(q.trail==='home'&&d.onMainland())btn(t,l('开始建造','Build'),()=>d.startBuild(q.id==='yard'?'garden':''));
        if(step[3]?.startsWith('site-'))btn(t,l('查看设施','Show site'),()=>{a.h.close();a.primary()});
      }else btn(t,l('选择新邀请','Choose an invitation'),()=>go('invites'),'go');
      btn(t,l('详细帮助','Help'),()=>{a.h.close();a.h.help()});
    }else heading(l('今天想去哪里？','Where to next?'));
    books();adoption();
    const log=node(body,'section','','jr-recap');
    node(log,'strong',homeProgress(d.s));
    if(d.feedback.summary)node(log,'p',d.feedback.summary);
    const moment=j.choices['learn/moment']?.value;
    const tips=followups();
    if(moment&&Object.hasOwn(tips,moment))node(log,'p',tips[moment as keyof typeof tips]);
    const list=recalled(j);
    if(list.length){
      const details=node(log,'details');
      node(details,'summary',l('最近收获','Recent gains')+'  ·  '+list[0]);
      for(const line of list.slice(1))node(details,'p',line);
    }
    const hint=brickHint(d.s);
    if(hint&&d.s.souvenirs.length)node(log,'small',hint);
    const goal=tools(log);
    btn(goal,l('我的凝露港','My harbor'),()=>go('port'),'go');
    btn(goal,l('我的第一次','My firsts'),()=>go('first'));
    const quiet=!!j.choices['learn/quiet']?.value;
    btn(goal,quiet?l('恢复动效','Enable motion'):l('减少动效','Reduce motion'),()=>{
      choose(j,'learn/quiet',quiet?'':'1');d.commit();go('adventure');
    });
    const held=projects.filter(p=>j.choices['learn/pass/'+p+'/'+gate(j,p,d.out).stage]?.value&&gate(j,p,d.out).build);
    if(held.length)btn(goal,l('恢复建设邀请','Restore invitations'),()=>{
      for(const p of held)choose(j,'learn/pass/'+p+'/'+gate(j,p,d.out).stage,'');
      d.restoreOffers();go('adventure');
    });
    if(!q)cards();
    else {
      heading(l('接下来可以试试','More to explore'));
      for(const v of suggest(j,q))row(v);
      if(q.id==='fish'&&ranch?.animals.length)btn(body,l('给伙伴喂食','Feed a friend'),()=>go('pets'));
    }
    const ready=projects.filter(p=>gate(j,p,d.out).build);
    if(ready.length){
      heading(l('岛上有了新变化','Your island is changing'));
      const t=tools();for(const p of ready)btn(t,title(p)+'  ›',()=>{a.h.close();d.open(p)});
    }
  }else if(page==='trails'){
    heading(l('选一条自己喜欢的路','Choose a trail'));
    const group=node(body,'div','','ad-cards ad-trails');
    for(const [i,[id,zh,en,icon]] of trails.entries()){
      const tasks=lessons.filter(v=>v.trail===id);
      const b=btn(group,'',()=>go('trail/'+id));
      b.dataset.trail=id;b.style.setProperty('--ink-wash',art[i%art.length]);
      node(b,'span','','ad-picture').innerHTML=handIcon(icon,{size:38});
      node(b,'strong',l(zh,en));
      node(b,'small',tasks.filter(v=>complete(j,v)).length+' / '+tasks.length+'   ›');
    }
    const extra=tools();
    btn(extra,l('附近玩法','Nearby'),()=>go('near'));
    btn(extra,l('建造灵感','Design ideas'),()=>go('design')).dataset.subpage='design';
    btn(extra,l('新的邀请','Invitations'),()=>go('news')).dataset.subpage='news';
    btn(extra,l('重学基础操作','Practise controls'),()=>a.start('arrival',true));
    btn(extra,l('去临水亭读信','Visit the pavilion'),()=>a.start('welcome',complete(j,lesson('welcome')!)));
    btn(extra,l('重读阿海叔的信','Read Hai’s letter'),()=>go('invites'));
  }else if(page.startsWith('trail/')){
    const id=page.slice(6),t=trails.find(t=>t[0]===id)!;
    btn(body,l('‹ 全部路线','‹ All trails'),()=>go('trails'));
    heading(l(t[1],t[2]));
    for(const v of lessons.filter(v=>v.trail===id))row(v);
  }else if(page==='later'){
    const waiting=lessons.filter(v=>later(j,v));
    heading(l('暂时搁下的冒险','Saved for later'));
    if(!waiting.length)node(body,'p',l('跳过或切换的任务会留在这里。','Skipped and paused adventures appear here.'));
    for(const v of waiting)row(v);
    heading(l('其他未完成任务','Other unfinished tasks'));
    for(const v of lessons.filter(v=>!complete(j,v)&&!later(j,v)&&v!==q))row(v);
  }else if(page==='memories'){
    const t=tools();btn(t,l('足迹','Footprints'),()=>go('log'));btn(t,l('称号与第一次','Titles and firsts'),()=>go('first')).dataset.subpage='first';
    heading(l('冒险回忆 · 可重学','Memories · Practise again'));
    node(body,'p',l('重学不会重置已有成果或重复发奖。','Replays preserve your discoveries and do not pay again.'));
    for(const v of lessons.filter(v=>complete(j,v)))row(v);
    for(const pet of ranch?.animals??[])if(pet.affection>=500||maturity(pet)===1)
      node(body,'p',pet.name+' · '+(pet.affection>=500?l('五星挚友','Five-heart friend'):l('成长纪念','All grown up'))+' · '+gameDay(pet.adoptedAt));
  }else if(page==='pets'){
    heading(l('我的伙伴','My companions'));adoption();
    const memory=j.choices['learn/keepsake']?.value;
    if(memory)node(body,'p',palLine(d.s,memory));
    if(d.onMainland())btn(body,l('照料与召唤','Feed and call'),()=>d.pets(),'go');
    for(const pet of ranch?.animals??[]){
      const card=node(body,'div','','jr-row ad-row');
      const icon=node(card,'img');icon.src=packThumbUrl(pet.speciesId);icon.width=62;icon.alt='';
      const text=node(card,'div');node(text,'strong',tx(pet.name));
      node(text,'p',tx(mealState(pet))+' · '+l('成长 ','Growth ')+Math.floor(maturity(pet)*100)+'% · ♥ '+pet.affection+'/500');
      node(text,'small',pet.care?.lastTrip===beijingDay()?l('今天已经一起冒险了','Today’s outing complete'):l('每天首次同行任务 +15 亲密度','First daily outing +15 affection'));
      if(pet.affection>=500)btn(card,l('回忆','Memories'),()=>go('memories'));
    }
    row(lesson('seek')!);
  }else if(page==='orders'){
    heading(l('岛民委托','Resident requests'));
    node(body,'p',l('选定一单后前往公园门口木牌，确认才会扣除物品。随每日奖励更新。','Choose an order. Only confirming at the park board spends items. Orders change at the daily reset.'));
    for(const r of today(life,beijingDay())){
      const item=ITEMS[r.item],count=life.bag[r.item]??0;
      const selected=r.id===a.order?.id;
      const box=node(body,'div','','jr-row ad-row'),copy=node(box,'div');
      node(copy,'small',tx(requester(r))+' · '+l('贝壳 +','Shells +')+r.reward);
      node(copy,'strong',tx(item.name)+'  '+count+'/'+r.count);
      node(copy,'p',item.kind==='fish'?l('钓台 · 查看鱼谱','Pier · See fish guide'):item.kind==='crop'?l('梯田 · 播种收获','Terraces · Sow and harvest'):l('小厨 · 查看配方','Kitchen · See recipe'));
      if(r.done)node(box,'b',l('已完成','Done'));
      else if(selected&&a.atBoard()&&count>=r.count){
        btn(box,l('确认交付','Deliver'),()=>{a.deliver(r.id);go('orders')},'go').dataset.deliver=r.id;
      }else btn(box,selected?l('继续追踪','Track'):l('接单','Accept'),()=>a.accept(r.id),'go').dataset.request=r.id;
    }
  }else return false;
  return true;
}
