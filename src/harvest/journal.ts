import type {SaveData} from '../game/save-codec';
import {L, tx} from '../i18n/locale';
import {ITEMS, type ItemKind} from '../life/catalog';
import {beijingDay} from '../life/clock';
import {ensureLedger} from '../life/shell-wallet';
import {collectTicket, seasons, seasonId, ticketLabel, tickets, weekOf} from './calendar';
import {applyDisplay, canDisplay, craftBait, displays, sharedTaste, sponsor, tasteMemory, toggleSponsor, upgrades, visitors} from './market';

function text(zh:string,en:string){return tx(L(zh,en))}
function node<K extends keyof HTMLElementTagNameMap>(parent:HTMLElement,tag:K,label=''){
  const el=document.createElement(tag);
  el.textContent=label;parent.append(el);return el;
}

export function mountHarvest(body:HTMLElement,save:SaveData,saveChanges:()=>void,toast:(s:string)=>void){
  const {life}=save;
  const chosen=new Map<string,string>();
  function paint(){
    const top=body.scrollTop;
    body.replaceChildren();
    const sheet=node(body,'section');
    sheet.className='life-events';
    const day=beijingDay(),week=weekOf(day);
    const levels=save.journey?.levels??{};
    function card(name:string,description:string){
      const box=node(sheet,'article');
      node(box,'h3',name);
      node(box,'p',description);
      return box;
    }
    function action(box:HTMLElement,label:string,id:string,fn:()=>boolean,disabled=false,reply=''){
      const b=node(box,'button',label);
      b.type='button';b.dataset.harvest=id;b.disabled=disabled;
      b.onclick=()=>{
        if(!b.isConnected||b.disabled)return;
        if(day!==beijingDay()){paint();return;}
        if(fn()){
          saveChanges();
          if(reply)toast(reply);
        }else toast(text('查看材料、设施和领取状态。','Check supplies, buildings and claim status.'));
        paint();
      };
    }
    function picker(box:HTMLElement,key:string,kinds:ItemKind[],label:string){
      const keys=Object.keys(life.bag).filter(id=>life.bag[id]>0&&kinds.includes(ITEMS[id]?.kind));
      const select=node(box,'select');
      select.setAttribute('aria-label',label);select.dataset.ingredient=key;
      select.disabled=!keys.length;
      if(!keys.length)node(select,'option',label).value='';
      for(const id of keys){
        const op=node(select,'option',tx(ITEMS[id].name)+' × '+life.bag[id]);
        op.value=id;
        if(chosen.get(key)===id)op.selected=true;
      }
      select.onchange=()=>chosen.set(key,select.value);
      return select;
    }
    const current=card(tx(seasons[seasonId(week)])+' · '+text('本周邀请','This week'),
      text('春夏秋冬四个主题每周轮换，每周一随每日奖励更新。每项可领四季团饵 ×2，合办活动还送展示配色。已完成的可补领。','The four seasonal themes rotate at the Monday reward reset. Each activity gives 2 four-season baits. The joint event also unlocks a palette. Unclaimed rewards stay here.'));
    for(const t of tickets(life,day)){
      const row=node(current,'div');
      const done=life.records[t.key]??0;
      node(row,'span',(t.week===week?'':tx(seasons[seasonId(t.week)])+' · ')+ticketLabel(t.i,t.week));
      action(row,done===2?text('已领取','Claimed'):done===1?text('领取','Claim'):text('进行中','Open'),t.key,
        ()=>collectTicket(life,t.key),done!==1,text('收到四季团饵 ×2。抛竿前点挂饵切换。','Two four-season baits received. Tap Bait before casting.'));
    }
    const bait=card(text('四季团饵','Four-season bait')+' × '+(life.bag['bait-seasons']??0),
      text('一份作物制三份，制好即挂饵。鱼王全年可遇，当季更常见。春鲤在运河和湖泊，夏旗鱼在港口，秋鲟在湖泊，冬冰鱼在瀑布和湖泊。','Craft 3 per crop and equip immediately. Legends bite year-round, more often in season. Find spring koi in canals or lakes, summer marlin at the harbour, autumn sturgeon in lakes and winter icefish at waterfalls or lakes.'));
    const crop=picker(bait,'bait',['crop'],text('请先收获作物','Harvest a crop first'));
    action(bait,text('制作并挂饵','Craft & equip'),'bait',()=>craftBait(life,crop.value),crop.disabled,text('四季团饵已挂好。','Four-season bait equipped.'));
    const friends=card(text('街坊试吃','Neighbour tastings'),levels.market?
      text('选一份作物或料理。每天每人一次，喜爱的食物加 15 繁荣，其他加 8。','Choose a crop or dish. Invite each friend once a day. Favourites earn 15 prosperity, other food earns 8.'):
      text('收获作物后，到「我的旅程」找到风物集市，靠近后建造。','Harvest a crop, find the Market in My Journey and build it on site.'));
    const dish=picker(friends,'sample',['crop','food'],text('需要作物或料理','Bring produce or food'));
    for(const v of visitors){
      const row=node(friends,'div'),given=!!life.records['harvest/invite/'+v.id+'/'+day];
      const visits=life.records['harvest/guest/'+v.id]??0;
      node(row,'span',tx(v.name)+' · '+text('喜欢','Likes ')+tx(ITEMS[v.favorite].name)+' · '+visits+text(' 次',' visits'));
      action(row,given?text('今日已聚','Visited'):text('邀请','Invite'),'taste/'+v.id,
        ()=>sharedTaste(save,v.id,dish.value),given||!levels.market||dish.disabled);
      const line=tasteMemory(life,v.id);
      if(line)node(friends,'small',line);
    }
    const count=Object.keys(levels).filter(k=>k!=='fair').length;
    const sponsors=card(text('一起办庆典','Host a festival')+' · '+count+'/5',
      text('三处可筹备，五处可开幕。到庆典广场选节目，亲手主持。赞助只改外观，每件需一份加工品和标出的贝壳。','Prepare with three sites and open with five. Choose a programme and host it at Festival Square. Optional decorations cost one artisan good plus the shells shown.'));
    const goods=picker(sponsors,'sponsor',['artisan'],text('先在水磨加工一份谷物','Mill some grain first'));
    for(const u of upgrades){
      const row=node(sponsors,'div'),owned=!!life.records['harvest/'+u.id];
      const active=save.journey?.choices['show/sponsor/'+u.id]?.value==='on';
      node(row,'span',tx(u.name)+(owned?'':' · '+u.cost+text(' 贝壳',' shells')));
      if(owned&&u.id!=='finish')action(row,active?text('收起','Hide'):text('展示','Display'),u.id,()=>toggleSponsor(save,u.id));
      else action(row,owned?text('已解锁','Unlocked'):levels[u.site]?text('赞助','Sponsor'):u.site==='market'?text('先建集市','Build Market'):text('先建广场','Build Square'),
        u.id,()=>sponsor(save,u.id,goods.value),owned||!levels[u.site]||goods.disabled||life.coins<u.cost,
        u.id==='finish'?text('琥珀花冠已解锁。前往外观与成就试戴。','Amber wreath unlocked. Try it in Looks & achievements.'):text('装饰已展示。','Decoration displayed.'));
    }
    const themes=card(text('港口展台配色','Port displays')+' · '+(life.home?.xp??0)+text(' 繁荣',' prosperity'),
      text('达到所示繁荣即可使用。四季主题通过对应的合办活动领取。','Reach the indicated prosperity to use a colour. Claim seasonal colours through the matching joint events.'));
    for(const d of displays){
      const unlocked=canDisplay(life,d.id),active=(save.journey?.choices['show/harbor-palette']?.value??'base')===d.id;
      action(themes,(active?'✓ ':'')+tx(d.name)+(!unlocked&&d.xp?' · '+d.xp:''),'display/'+d.id,()=>applyDisplay(save,d.id),!unlocked||active);
    }
    const w=ensureLedger(life,day),gate=w.todayBySource.gate??0;
    const ledger=card(text('今日收支','Today’s ledger')+' · '+day,text('下列为今日流水。退还单列，建造支出包含在总支出内。','Refunds are separate. Construction is included in total spending.'));
    for(const [name,value] of [
      [text('其他游玩收入','Other play income'),w.todayEarned-gate],[text('时光门首胜','First gate wins'),gate],
      [text('赠款','Grants'),w.todayGranted??0],[text('总支出','Total spent'),w.todaySpent],
      [text('其中建造','Construction'),w.todayBuilding??0],[text('退还','Refunds'),w.todayRefunded??0],[text('余额','Balance'),life.coins],
    ] as const){
      const row=node(ledger,'div');node(row,'span',name);node(row,'b',String(value));
    }
    body.scrollTop=top;
  }
  paint();
}
