import {choose,projects,type Project} from './state';
import {l,gate,title,desc,order,selected,commission} from './projects';
import {place,type Goal} from './guide';
import {nextUse} from './recommend';
import type {JourneyDirector} from './director';
import {registerGuideSection} from '../ui/guide-catalog';
import {badges,titles,worn,has,slots,trialId} from './first';
import {elements,ELEMENT_ORDER} from '../slime/elements';
import {tx} from '../i18n/locale';
import {designs,layout} from './design';
import {BUILD_ITEMS} from '../home/build-catalog';
import './journey.css';
import {renderAdventure} from './adventure';
import {renderWelcome} from './welcome';
import {arrivalHelp} from './arrival';
import {caption,cursor} from './lessons';

function node<K extends keyof HTMLElementTagNameMap>(e:HTMLElement,key:K,text='',cl=''){
  const n=document.createElement(key);n.textContent=text;n.className=cl;e.append(n);return n;
}
function button(el:HTMLElement,label:string,fn:()=>void,cl=''){
  const b=node(el,'button',label,cl);b.type='button';b.onclick=fn;return b;
}
export function help(d?:JourneyDirector){
  const q=d?.intro.current,touch=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
  registerGuideSection({id:'journey',order:1.2,icon:'✦',title:l('远行与归港','Out and home'),subtitle:l('按 B 或点目标换路线。所有地图随时开放。','Press B or tap the goal to change route. All maps stay open.'),cards:[
    ...(d&&q?[{icon:'✦',title:caption(q),summary:l(...q.tip),bullets:q.steps.map(([id,a,b],i)=>(i===cursor(d.j,q)?'→ ':'')+(q.id==='arrival'&&touch?arrivalHelp(id,true,true):l(a,b)))}]:[]),
    {icon:'✦',title:l('我的冒险','My adventure'),summary:l('先移动、转向、跳跃、换属性、试放技能，再选读信、种田或建造。点手账 → 探索兴趣可重学。','Walk, look around, jump, switch elements and cast a skill. Choose the letter, farming or building. Replay from Journal → Explore.'),bullets:[
      touch?l('推动左摇杆移动，拖空白处转向，点跳跃、另一头像和亮起的技能。','Walk with the left stick. Drag to look, tap Jump, another portrait and a ready skill.'):l('按住 Alt 显示鼠标并点击，松开继续转向。用 WASD 移动、空格跳跃、1–6 换属性、E 放技能。','Hold Alt to show the cursor and click. Release to look. Walk with WASD, jump with Space, switch with 1–6 and cast with E.'),
      l('× 收起，跳过后在稍后再做继续。关闭全部引导后可在手账恢复。','Minimise with × or skip to Later. Restore guidance in the journal.'),
      l('在岛民委托选单，备齐后到公园木牌确认。缺材料先去田里、钓台或小厨。','Accept a request, gather supplies and confirm at the park board. Try farming, fishing or cooking.') ]},
    {icon:'✦',title:l('六种属性','Six elements'),summary:l('数字 1–6 或点头像切换风、火、水、雷、物、暗。点技能或按 E、R、Q。','Use 1–6 or portraits for Wind, Fire, Water, Lightning, Physical and Dark. Tap skills or use E, R, Q.'),bullets:[
      l('在凝露港自由探索时，每种原生 Q 首次施放免能量，所有技能正常冷却。手账里的「我的第一次」记录试招和可佩戴称号。','In free exploration at the port, your first native Q per element costs no energy. All cooldowns apply. Firsts in the journal tracks your trials and titles.'),
      l('先移动，再试疾风步。想换玩法就走开，或在手账隐藏引导。伙伴可随时从伙伴菜单免费领养。','Move, then try Gale Step. Walk away or hide tips in the journal. Adopt whenever you like from Companions.')]},
    {icon:'⌂',title:l('做一座自己的小院','Design your courtyard'),summary:l('按 V 或点建造，选「建造灵感」。平移到开阔草地，点方案里的物件，再点场地摆放。','Press V or tap Build, then Design ideas. Pan to open grass, select a piece and tap the ground.'),bullets:[
      l('扩地时点相邻的＋，核对面积、贝壳和新地布置，点「确认开垦并布置」。贝壳不足可减少地块，等级不足先用净地。','In Expand, tap an adjacent +, check size, shells and layout, then confirm. Pick fewer plots if short on shells or empty land if a layout is locked.'),
      l('用 Q、E 或旋转按钮转向，R 缩放。受阻就换位置。相邻作品请放在 10 米内，可用移动工具调整，点撤销重来。','Rotate with Q, E or Rotate. Scale with R. Move away from obstacles. Keep the pieces within 10 m, reposition with Move or Undo and retry.'),
      l('养成岛可免费试摆，确认放置才扣贝壳。点建造栏的岛名可切换到独立的创造岛，免费搭建不会影响养成岛。','Preview for free on Garden Island and pay on placement. Tap the island name in Build to switch to Creative Island. Building there is free and leaves your garden untouched.'),
      l('拼好后可保存布局快照，用方块、地形和小路装饰。点完成离开建造。打开 F2 菜单 → 双岛与蓝图，查看蓝图和复制规则。','Save a layout snapshot, then decorate with blocks, terrain and paths. Tap Finish to leave Build. See F2 → Islands & plans for blueprints and copying rules.')]},
    {icon:'◇',title:l('风从哪里来','Where the wind starts'),summary:l('手账选「风从哪里来」，绕过蓝花坛，到临水亭按 F 或点互动。','Choose Where the wind starts in the journal. Walk around the flowers to the pavilion. Press F or tap.'),bullets:[
      l('第一环跳起穿过。第二环前连跳两次，再按一次空格或跳跃撑伞。落地后可在环旁重试。','Jump through the first ring. Double jump and tap Jump or Space a third time to glide near the second. Land and retry if needed.'),
      l('在金光处拾铃片，回到亭前按 F，点挂上风铃。可跳过或从 B 继续，收集都可选。','Pick up the glowing fragment. Return, interact and hang the chime. Skip or resume in B. Collectibles are optional.') ]},
    {icon:'♫',title:l('把旅程带回来','Bring the journey home'),summary:l('点目标追踪，M 看路线。B → 我的凝露港查看缺少的成果。','Track a goal and open M for routes. B → My port shows missing discoveries.'),bullets:[
      l('北京可选改风筝，按风向放飞。花园港找诺拉，调水后亲自指挥。向阳星观察三种居民，再采集一件样本。','Customise a Beijing kite and launch with the wind. Find Nora at Garden Pier, balance the water and conduct. Observe three Sun residents and collect a sample.'),
      l('看到岛上邀请后点“带我去”，到标牌旁亲手建设。选“稍后”后，可在手账的“继续冒险”中恢复邀请。刚获得的经验、贝壳与同行好感也能在那里回看。','Accept an island invitation to track its sign. Build on site. Restore deferred invitations and review recent XP, shells and bond in Adventure.'),
      l('手账选择可建设的设施，追踪到现场按 F 或点互动。选展示品，亲手建设或举办活动。主动寻宝时跟着伙伴到金光处互动。没有伙伴时海鸥会飞到宝物上方盘旋，离开可重来。','Track a ready site in My port. Press F or tap. Select a display, build or host an event. Start a hunt and follow your companion to the glow. If you have no companion, a gull circles the treasure. Interact there or leave to retry.'),
      l('初建、扩建、繁荣需要 1、3、6 个来源，繁荣还要完成邀请。同一地区的多道美食算一个来源。扩建后可轮展三轮，繁荣后可巡展六轮。三处初建能筹备庆典，五处齐备可开幕。','Build with 1, 3 and 6 sources. Food from one city counts once. Expand for three showcase rounds. Fulfil the invitation for the final tier and six rounds. Three sites unlock rehearsals, five the festival.')]}
  ]});
}
export class JourneyJournal {
  private page='adventure';
  contextHelp(){help(this.d)}
  tab(page:string){this.selected=undefined;this.page=page;this.detail=false;this.count=0;}
  private selected?:Project;
  private el?:HTMLElement;
  private detail=false;
  private count=0;
  constructor(private d:JourneyDirector){}
  open(p?:Project){
    this.selected=p;this.page=p?'port':'adventure';this.detail=false;this.count=0;
  }
  mount(el:HTMLElement){
    this.el=el;el.scrollTop=0;this.render();
  }
  private render(reset=true){
    const {d,el}=this;
    if(!el)return;
    const j=d.j,out=d.out;
    const scroll=el.querySelector('.jr-body')?.scrollTop??0;
    el.querySelector('.jr')?.remove();
    const root=node(el,'div','','jr');root.dataset.i18nSkip='';
    const tabs=node(root,'div','','jr-tabs');
    for(const [id,name] of [['adventure',l('继续冒险','Adventure')],['welcome',l('迎新信','Welcome')],['trails',l('探索兴趣','Explore')],['later',l('稍后再做','Later')],['orders',l('岛民委托','Requests')],['pets',l('我的伙伴','Companions')],['port',l('我的凝露港','My port')],['memories',l('冒险回忆','Memories')]]){
      button(tabs,name,()=>{this.page=id;this.selected=undefined;this.render()},this.page===id?'on':'').dataset.journalPage=id;
    }
    const body=node(root,'div','','jr-body');
    const row=(parent:HTMLElement,cl='')=>node(parent,'div','','jr-row '+cl);
    const card=(g:Goal,featured=false)=>{
      const box=row(body,featured?'lead':''),text=node(box,'div');
      node(text,'small',(g.done?'✓ ':'')+(featured?l('继续我的旅程','Continue my journey')+'   ·   '+title(g.project):title(g.project)));
      node(text,'strong',g.text);node(text,'p',g.clue);
      button(box,d.verb(g),()=>d.follow(g),'go').dataset.goal=g.id;
    };
    if(this.page==='welcome'){
      renderWelcome(body,d.s);
    }else if(renderAdventure(body,this.page,d,page=>{this.tab(page);this.render()})){
      // Current overview and route detail share the same scroll container.
    }else if(this.page==='near'){
      if(worn(j))node(body,'strong',l('我的称号 · ','My title · ')+worn(j));
      if(d.current)card(d.current,true);
      const prefs=node(body,'div','','jr-tools');
      const toggle=(key:string,on:string,off:string)=>{
        const yes=j.choices[key]?.value==='1';
        button(prefs,yes?off:on,()=>{choose(j,key,yes?'':'1');if(key==='hide'&&!yes)d.cancelAuto();d.commit();this.render()});
      };
      button(prefs,d.intro.hidden?l('恢复引导','Show guide'):l('关闭全部引导','Turn off tips'),()=>{d.intro.hide();this.render()});
      if(d.onMainland()){
        button(prefs,l('开始建造','Build'),()=>d.startBuild(j.choices.design?.value??''));
        button(prefs,l('伙伴','Companions'),()=>d.pets());
        if(j.steps<5)button(prefs,l('风从哪里来','Where the wind starts'),()=>d.startWind()).dataset.goal='wind';
      }
      button(prefs,l('取消追踪','Unpin'),()=>{d.unpin();this.render()});
      button(prefs,l('玩法说明','How to play'),()=>{this.detail=!this.detail;this.render()});
      if(this.detail)node(body,'p',l('跟纸鸢到临水亭。先跳，再连跳两次并第三次按跳跃滑翔。落地可重试。在光点按 F 或点拾取，回亭挂铃。各地的故事、风物和观察会保留。在我的凝露港选址追踪后亲手建设，选择藏品或举办活动。','Follow the kite. Jump, then double jump and press Jump again to glide. Land and retry. Use F or tap at the light, then hang the chime. Your stories and finds persist. Select a ready site in My port to build, exhibit or host.'));
      for(const g of d.goals)if(g!==d.current)card(g);
    }else if(this.page==='design'){
      node(body,'h3',l('把空地变成家','Make a place your own'));
      node(body,'p',d.onMainland()?l('选一个灵感，自己布置。相距 10 米内的物件可以组成作品，完成后可保存快照。','Choose an idea and arrange it yourself. Place pieces within 10 m and save a snapshot.'):l('回到凝露港就能开始这些作品。','Return to port to start these designs.'));
      for(const p of designs()){
        const box=row(body),text=node(box,'div'),done=layout(p.items,d.s.life.home?.placed??[]);
        node(text,'strong',p.name+' · '+done.length+'/'+p.items.length);
        node(text,'p',p.items.map(id=>(done.includes(id)?'✓ ':'')+tx(BUILD_ITEMS[id].name)).join('  ·  '));
        node(text,'small',p.reward);
        if(d.onMainland())button(box,l('动手搭建','Design'),()=>d.startBuild(p.id),'go').dataset.design=p.id;
      }
      if(d.onMainland())button(body,l('自由搭建 · 方块、地形与装饰','Free build · blocks, terrain and decor'),()=>d.startBuild(''));
    }else if(this.page==='first'){
      node(body,'h3',l('个人资料 · ','Profile · ')+(worn(j)||l('选择称号','Pick a title')));
      const options=node(body,'div','','jr-tools');
      for(const [id,zh,en] of titles){
        const active=j.choices.title?.value===id;
        const btn=button(options,(active?'✓ ':'')+l(zh,en),()=>{choose(j,'title',active?'':id);d.commit();this.render(false)},active?'on':'');
        btn.disabled=!has(j,id);btn.dataset.title=id;
      }
      node(body,'p',l('点亮的称号可以随时佩戴或摘下。','Tap an unlocked title to wear or remove it.'));
      node(body,'h3',l('凝露港 · 首次施放','Port · First casts')+'   '+j.marks.filter(k=>k.startsWith('first/cast/')).length+'/18');
      const skills=node(body,'div','','jr-tools');
      for(const id of ELEMENT_ORDER)node(skills,'span',tx(elements[id].name)+'  '+slots.map(k=>has(j,trialId(id,k))?'✓':k).join(' '),'jr-trial');
      node(body,'h3',l('我的第一次','Firsts')+' · '+badges.filter(([id])=>has(j,id)).length+'/'+badges.length);
      const list=node(body,'div','','jr-tools');
      for(const [id,zh,en] of badges)node(list,'span',(has(j,id)?'✓ ':'○ ')+l(zh,en),'jr-trial'+(has(j,id)?' earned':''));
    }else if(this.page==='port'){
      for(const p of this.selected?[this.selected]:projects){
        const g=gate(j,p,out),near=d.at(p);
        const block=node(body,'div','','jr-project'),head=row(block);
        const label=node(head,'div');
        node(label,'small',[l('筹备','Plans'),l('初建','Built'),l('扩建','Expanded'),l('繁荣','Flourishing')][g.stage]+'   ·   '+l('来源 ','Sources ')+g.count+(g.need?' / '+g.need:''));
        node(label,'strong',title(p));node(label,'p',nextUse(p,j,out));
        if(g.need){const meter=node(label,'progress','','jr-steps');meter.max=g.need;meter.value=Math.min(g.need,g.count);meter.ariaLabel=title(p)}
        if(!this.selected){
          button(head,g.build?l('可建设','Ready'):l('查看','View'),()=>{this.selected=p;this.render()},g.build?'go':'');
          continue;
        }
        node(block,'p',(g.signed?'✓ ':commission(d.s,p,out)?'◎ ':'◇ ')+order(p));
        const actions=node(block,'div','','jr-tools');
        if(near){
          if(g.build)button(actions,(p==='porch'&&j.steps===4?l('挂上风铃','Hang chime'):[l('亲手建设','Build'),l('扩建设施','Expand'),l('升级繁荣','Complete')][g.stage]),()=>{d.construct(p);this.render()},'go').dataset.build=p;
          if(g.stage)button(actions,d.activity(p),()=>d.perform(p),'go').dataset.play=p;
          if(g.stage>=2)button(actions,g.stage===3?l('全港巡展 · 六轮','Grand show · 6 rounds'):l('轮换巡展 · 三轮','Showcase · 3 rounds'),()=>d.tour(p)).dataset.tour=p;
        }else if(g.stage||g.build)button(actions,l('前往设施','Find site'),()=>d.findSite(p),'go');
        button(actions,l('全部设施','All sites'),()=>{this.selected=undefined;this.render()});
        if(g.stage&&near&&p==='fair'){
          for(const [k,a,b,u,v] of [['theme','sun','sea',l('暖阳','Sun'),l('海洋','Sea')],['decoration','lantern','stars',l('灯笼','Lanterns'),l('星星','Stars')],['program','music','dance',l('合奏','Music'),l('舞会','Dance')]]){
            const options=node(block,'div','','jr-tools');
            for(const [id,t] of [[a,u],[b,v]])button(options,t,()=>{choose(j,k,id);d.commit();this.render(false)},(j.choices[k]?.value??a)===id?'on':'');
          }
        }
        if(out[p].length){
          node(block,'h3',l('旅行成果','Discoveries')+' · '+(selected(j,out,p)?.name??''));
          const opts=node(block,'div','','jr-tools');
          for(const e of out[p].slice(0,12+this.count)){
            const b=button(opts,e.name,()=>{choose(j,'show/'+p,e.id);d.commit();this.render(false)},selected(j,out,p)?.id===e.id?'on':'');
            b.disabled=!near||!g.stage;
          }
          if(out[p].length>12+this.count)button(opts,l('更多','More'),()=>{this.count+=24;this.render(false)});
        }
        for(const q of d.invitations(p))card(q);
      }
    }else if(this.page==='news'){
      for(const q of d.invitations())card(q);
    }else{
      const visits=j.marks.filter(v=>v.startsWith('visit/')).map(k=>k.slice(6));
      node(body,'h3',l('到过的地方','Places visited')+' · '+visits.length);
      for(const id of visits.reverse()){
        const go=d.destination(id);
        if(go)card(go);
      }
      for(const p of projects)node(body,'p',title(p)+'   ·   '+out[p].length+'   '+out[p].slice(-4).map(v=>v.name).join(' / '));
      node(body,'small',place(d.region));
    }
    const current=tabs.querySelector<HTMLElement>('.on');if(current)tabs.scrollLeft=Math.max(0,current.offsetLeft-tabs.offsetLeft-12);
    if(!reset)body.scrollTop=scroll;
  }
}
