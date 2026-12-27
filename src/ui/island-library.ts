import './island-library.css';
import {pierGuide} from '../home/duck-hop/story';
import {archivedPortable} from '../world-atlas/persistence/districts';
import {L,tx,locale,onLocale} from '../i18n/locale';
import {registerGuideSection} from './guide-catalog';
import type {Save,SaveData} from '../game/save';
import {creative,preview,travelTo,type Island} from '../game/island-slot';
import {copyToStudio,islandRaw,otherIsland} from '../game/island-transfer';
import {decodePlan,encodePlan,planQuote,MAX_PLAN_SIZE,type Design} from '../game/island-plans';
import {VOXEL_ITEMS} from '../home/voxel-catalog';
import {layout} from '../home/houses/design';

const t=(zh:string,en:string)=>tx(L(zh,en));
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
type Page='islands'|'plans'|'awards';
const label=(s:Island)=>s==='garden'?t('养成岛','Garden Island'):t('创造岛','Creative Island');
const current=creative?'studio':'garden',other=creative?'garden':'studio';
const help=()=>[
  [t('迎新信','Welcome letter'),t('养成岛抵达送 288 贝壳，领养伙伴、完成建造、收获作物、解开岛上秘密或抵达外岛，再分别送 100、200、100、200。顺序不限，自动到账，永不过期。打开手账 → 我的旅程 → 迎新信查看赠品。','Garden Island grants 288 shells on arrival, then 100 for adoption, 200 for building, 100 for harvesting and 200 for solving an island secret or visiting an outer island. Automatic, in any order, with no deadline. See Journal → My journey → Welcome.')],
  [tx(pierGuide[0]),tx(pierGuide[1])],
  [t('橘猫偷分身','The tabby and the split'),t('在风车公园或松果林，按住 G 瞄准几步外的干地，点击发射分身。猫会扑过来，等一会儿它就抱着睡。再发一团引来玩伴。按住 X 拿回来，或走远让它送还。触屏用快捷菜单的分身和召回。','In Windmill Park or Pinecone Grove, hold G and click to land a split on dry ground a few steps away. Wait for a catnap or send another split to attract a second cat. Hold X to recall, or walk away for a delivery. Touch players can use Split and Recall in quick actions.')],
  [t('萤火光绘','Firefly drawing'),t('19 点至次日 6 点，在风车公园中央小路西侧的草地或松果林林缘找光点。夏季晴夜可直接玩，其他夜晚切雷属性唤出光点。按 C 或点摊开收光。跑动画线，转镜头卷起光点，切元素换色。起跳放出光画，再摊开重画，走远结束。','From 19:00 to 06:00, find lights on the grass west of the central path in Windmill Park or on the edge of Pinecone Grove. On clear summer nights use any element, otherwise use Lightning. Press C or Spread to gather lights. Run to draw, turn the camera to swirl and switch elements for colour. Jump to release, spread again to redraw or walk away to finish.')],
  [t('水獭滑冰队','Otter skating'),t('从镜湖南岸朝湖面用水属性长按攻击铺冰。踏上冰道向前走，水獭会从后面助推。绕一圈回到起点，水獭会自己滑。停下可拍照，火属性能融冰。离开后冰会自然化开，落水可重新铺路。','From the south bank of Mirror Lake, hold Attack with Water to freeze a path. Walk along it for a push from the otters. Close a loop and they skate it themselves. Stop for photos. Fire melts ice. Leave for a natural thaw, or freeze another path if you fall in.')],
  [t('温泉小客人','Hot spring guests'),t('在家园放置露天温泉池，用火或水属性按 F 或点互动。火引来猫，水引来小鸭，水豚两种都来。附近放花圃招兔子、蜂箱招小鸟，睡莲、竹子也能引来客人。进池按住摊开，让水豚靠过来。跳一下起身。退远再回来可重新泡。','Place an outdoor hot spring and press F or tap Interact with Fire or Water. Fire attracts a cat, Water a duckling, and both a capybara. Nearby flower beds attract rabbits and hives attract birds. Lilies and bamboo also attract visitors. Hold Spread in the pool for a cuddle. Jump to get up. Step away and return for another bath.')],
  [t('安静合影','Quiet photos'),t('按 B 打开手账，在收藏的生态观察里翻看动物奇遇，点「查看动作」找回线索。停下后按 F3 隐藏界面，或按 O 合影。','Open the journal with B. In Collections, find Animal encounters under Ecology and select Show controls. Stop and press F3 to hide the UI or O for photos.')],
  [t('两座岛','Two islands'),t('从 F2 菜单、存档管理或建造时的岛名进入。养成岛可以免费试摆，确认才扣贝壳。复制后两座岛分别保存。切岛前先完成建造并回到凝露岛。','Open from F2, Saves or the island name in Build. Preview freely and pay on placement. Copies progress separately. Finish building and return to the harbour before switching.')],
  [t('建筑蓝图','Blueprints'),t('先在自由建房的蓝图页保存住宅，或在积木页保存选区。选择作品，复制文字或下载文件。接收方预览后收入蓝图库，再回到对应建造页放置。','Save a home in Plans or a block selection in Blocks. Copy its text or save a file. Preview a received plan, add it to your library and place it from its own build tab.')],
  [t('伙伴与合影','Friends & photos'),t('手账的外观与成就可以试戴饰品。选表情后合影，拖动取景、缩放、关闭印章或保存图片。切回史莱姆后恢复穿戴。缺粮暂停生产，伙伴仍能同行。','Try accessories in Journal → Looks & achievements. Pick an expression, drag or zoom to frame, toggle the stamp and save. Accessories return in slime form. Friends can follow even when production pauses.')],
  [t('让港口热闹起来','Bring the harbour to life'),t('在手账的家园生活中打开岛上活动，查看本周目标、制作跨季鱼饵、请街坊试吃。建设三处设施可筹备庆典，五处初建后亲手开幕。','Open Island Activities under Home in your journal for weekly goals, special bait and tastings. Prepare the festival with three facilities and open it yourself with five.')],
];
export function installIslandGuide(){
  const update=()=>registerGuideSection({id:'island-life',order:3,icon:'✿',title:t('海岛生活','Island life'),
    subtitle:t('双岛、蓝图、装扮与庆典','Islands, plans, outfits and festivals'),
    cards:help().map(([title,summary],i)=>({title,summary,icon:['✉','⌂','▦','♡','✦'][i]??'✦'}))});
  update();onLocale(update);
}

function draw(canvas:HTMLCanvasElement,plan:Design){
  const c=canvas.getContext('2d')!;
  const cells=plan.kind==='blocks'?plan.blocks.slice().sort((a,b)=>a.y-b.y).map(b=>({
    x:b.x,z:b.z,w:1,d:1,color:b.tint??VOXEL_ITEMS[b.blockId].color
  })):layout(plan.house.design).parts.map(p=>({x:p.x-p.w/2,z:p.z-p.d/2,w:p.w,d:p.d,color:0x658b7d}));
  if(!cells.length)return;
  const x=Math.min(...cells.map(p=>p.x)),z=Math.min(...cells.map(p=>p.z));
  const w=Math.max(...cells.map(p=>p.x+p.w))-x,d=Math.max(...cells.map(p=>p.z+p.d))-z;
  const scale=Math.min(550/w,232/d);
  c.translate(300-(x+w/2)*scale,130-(z+d/2)*scale);
  c.scale(scale,scale);
  for(const cell of cells){
    c.fillStyle='#'+cell.color.toString(16).padStart(6,'0');
    c.fillRect(cell.x,cell.z,cell.w,cell.d);
    c.lineWidth=1.5/scale;c.strokeStyle='#354f4a';c.strokeRect(cell.x,cell.z,cell.w,cell.d);
  }
  if(plan.kind==='house')for(const f of plan.house.items){
    if(f.floor||f.stored)continue;
    c.fillStyle='#fbe5a8';c.fillRect(f.x-.32,f.z-.32,.64,.64);
  }
}

export function openLibrary(save:Save,start:Page,canTravel:boolean,onClose:()=>void){
  const dialog=document.createElement('dialog');
  dialog.className='isle-book';dialog.setAttribute('aria-labelledby','isle-title');
  const tabs:Record<Page,string>={islands:t('双岛','Islands'),plans:t('建筑蓝图','Plans'),awards:t('成就','Awards')};
  dialog.innerHTML=`<header><h2 id="isle-title">${label(current)}</h2><div><button data-help>F1 ${t('帮助','Help')}</button><button data-close aria-label="${t('关闭','Close')}">✕</button></div></header>
    <nav>${Object.entries(tabs).map(([id,name])=>`<button data-tab="${id}">${name}</button>`).join('')}</nav>
    <section></section><aside hidden>${help().map(([k,v])=>`<h3>${k}</h3><p>${v}</p>`).join('')}</aside><p role="status"></p>`;
  const get=<T extends HTMLElement=HTMLButtonElement>(s:string)=>dialog.querySelector<T>(s)!;
  const content=get('section'),aside=get('aside'),msg=get('[role=status]');
  let busy=false;
  function info(s:string){msg.textContent=s;msg.scrollIntoView({block:'nearest'})}
  function close(){if(!busy)dialog.close()}
  function toggle(){aside.hidden=!aside.hidden;content.hidden=!aside.hidden;content.style.display=aside.hidden?'grid':'none';get('nav').style.display=content.style.display==='none'?'none':'flex';dialog.scrollTop=0}
  const key=(e:KeyboardEvent)=>{
    if(!dialog.open)return;
    e.stopImmediatePropagation();
    if(e.code==='F1'||e.code==='Escape'){e.preventDefault();if(!e.repeat)(e.code==='F1'||!aside.hidden)?toggle():close()}
  };
  get('[data-help]').onclick=toggle;
  get('[data-close]').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.onclose=()=>{window.removeEventListener('keydown',key,true);dialog.remove();onClose()};
  window.addEventListener('keydown',key,true);
  document.body.append(dialog);dialog.showModal();
  function islands(){
    let second:SaveData|null,raw:string|null;
    try{raw=islandRaw(other);second=otherIsland()}catch{content.textContent=t('另一座岛暂时无法读取，已保留原档。','Cannot read the other island. Its save is untouched.');return}
    const card=(slot:Island,s:SaveData|null)=>`<article data-tone="${slot}">
      <small>${slot===current?t('正在游玩','Playing'):s?t('独立存档','Separate save'):t('尚未创建','Not created')}</small>
      <h3>${label(slot)}</h3>
      <p>${slot==='studio'?t('免费建造与扩地，独立记录进度。','Free building and land. Separate progress.'):t('经营家园，按解锁条件和价格建造。','Grow your home. Unlock and pay for construction.')}</p>
      <small>${s?`Lv.${s.life.home?.level??1} · ${s.life.coins} ${t('贝壳','shells')} · ${s.life.home?.placed?.length??0} ${t('件设施','objects')}`:'—'}</small>
      ${s?.meta?`<small>${new Date(s.meta.updatedAt).toLocaleString(locale())}</small>`:''}</article>`;
    content.innerHTML=`<div class="is-pair">${card('garden',creative?second:save.data)}${card('studio',creative?save.data:second)}</div>
      <p>${t('复制仅带走此刻的岛屿。此后各自保存，创造岛的物品、贝壳和成绩不会带回养成岛。','Copy the island as it stands today. From then on items, shells and progress stay on each island.')}</p>
      <div class="is-row">${second?`<button class="is-primary" data-travel>${t('前往','Visit')} · ${label(other)}</button>`:''}
      ${creative?'':`<button data-copy class="${second?'':'is-primary'}">${second?t('重新复制…','Replace copy…'):t('复制到创造岛','Copy to Creative Island')}</button>`}</div>
      <small>${canTravel&&!preview?t('切换前会先保存当前岛。','Your current island will be saved before switching.'):t('请先完成当前操作，回到凝露岛后再切换。','Finish the current activity and return to the harbour to switch.')}</small>`;
    if(save.archivedIsland()){
      const link=document.createElement('button');
      link.dataset.archive='';
      link.textContent=creative?t('下载替换前备份','Download previous island'):t('下载升级前备份','Download pre-upgrade backup');
      link.onclick=async()=>{
        try{
          const archive=await archivedPortable(save);
          const a=document.createElement('a');
          a.href=URL.createObjectURL(new Blob([JSON.stringify(archive)],{type:'application/json'}));
          a.download='SlimeFable-'+current+'-backup-'+Date.now()+'.json';
          a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        }catch{info(t('备份导出失败，请检查地图数据。','Could not export the backup. Check the atlas data.'))}
      };
      content.append(link);
    }
    async function go(copy:boolean){
      if(busy||!canTravel||preview)return;
      busy=true;dialog.querySelectorAll('button').forEach(b=>b.disabled=true);
      info(t('正在保存…','Saving…'));
      try{
        if(copy)await copyToStudio(save,raw);
        else if(!save.write().ok||!otherIsland())throw Error();
        travelTo(other);
      }catch{
        busy=false;dialog.querySelectorAll('button').forEach(b=>b.disabled=false);
        info(t('切换失败。请检查存储空间或重新打开岛屿列表，原岛仍在。','Could not switch. Check storage or reopen the list. Your current island is still here.'));
      }
    }
    if(second)get('[data-travel]').onclick=()=>void go(false);
    if(!creative)get('[data-copy]').onclick=()=>{
      if(!second){void go(true);return}
      const row=get('.is-row');
      row.innerHTML=`<p>${t('这将替换当前创造岛。请先导出要保留的作品。','This replaces your Creative Island. Export any projects you want to keep first.')}</p><button data-replace>${t('备份并替换','Back up and replace')}</button><button data-cancel>${t('取消','Cancel')}</button>`;
      get('[data-replace]').onclick=()=>void go(true);
      get('[data-cancel]').onclick=islands;
    };
    if(!canTravel||preview)content.querySelectorAll('button').forEach(b=>b.disabled=true);
  }
  function plans(){
    const life=save.data.life,home=life.home!;
    const entries:[string,Design][]=[];
    life.housePlans?.forEach((house,i)=>entries.push([t('住宅','House')+' '+(i+1),{kind:'house',house}]));
    home.placed.forEach((p,i)=>{if(p.house)entries.push([t('岛上住宅','Built home')+' '+(i+1),{kind:'house',house:p.house}])});
    home.voxelBlueprints?.forEach(bp=>entries.push([bp.name,{kind:'blocks',blocks:bp.blocks}]));
    content.innerHTML=`<article><h3>${t('分享我的设计','Share a design')}</h3>
      ${entries.length?`<select aria-label="${tabs.plans}">${entries.map(([name],i)=>`<option value="${i}">${esc(name)}</option>`).join('')}</select><div class="is-row"><button data-text>${t('复制蓝图','Copy text')}</button><button data-download>${t('保存文件','Save file')}</button></div>`:t('在自由建房中保存蓝图，或在积木页保存选区。','Save a house plan or a selection of blocks first.')}</article>
      <article><h3>${t('接收蓝图','Receive a plan')}</h3><textarea spellcheck="false" placeholder="${t('在这里粘贴 SFH1- 开头的蓝图','Paste an SFH1- plan here')}"></textarea>
      <div class="is-row"><input hidden type="file" accept=".sfhouse,text/plain"><button data-file>${t('选取文件','Choose file')}</button><button data-preview>${t('预览','Preview')}</button></div><div data-design></div></article>`;
    const text=get<HTMLTextAreaElement>('textarea'),box=get('[data-design]'),file=get<HTMLInputElement>('input');
    const fail=()=>{box.replaceChildren();info(t('蓝图损坏、版本不符或超出限制。','Invalid, unsupported or oversized plan.'))};
    const code=()=>encodePlan(entries[+get<HTMLSelectElement>('select').value][1]);
    if(entries.length){
      get('[data-text]').onclick=async()=>{
        try{text.value=code();box.replaceChildren()}catch{fail();return}
        try{await navigator.clipboard.writeText(text.value);info(t('已复制蓝图文字。','Plan copied.'))}
        catch{text.select();info(t('已选中文字，请手动复制。','Text selected. Copy it manually.'))}
      };
      get('[data-download]').onclick=()=>{
        try{
          const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([code()],{type:'text/plain'}));
          a.download='SlimeFable-'+Date.now()+'.sfhouse';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        }catch{fail()}
      };
    }
    text.oninput=()=>{box.replaceChildren();msg.textContent=''};
    get('[data-file]').onclick=()=>file.click();
    file.onchange=async()=>{
      const f=file.files?.[0];if(!f)return;
      try{if(f.size>MAX_PLAN_SIZE)throw Error();text.value=(await f.text()).trim();show()}catch{fail()}finally{file.value=''}
    };
    function show(){
      msg.textContent='';
      try{
        const p=decodePlan(text.value.trim()),q=planQuote(p,life,save.data.souvenirs.length);
        const title=p.kind==='house'?t('住宅','House')+' · '+p.house.design.width+' × '+p.house.design.depth+' · '+p.house.design.floors+t(' 层',' floors'):p.blocks.length+t(' 块积木',' blocks');
        box.innerHTML=`<canvas width="600" height="260"></canvas><p>${title} · ${q.cost} ${t('贝壳','shells')}</p>
        <p>${q.locked?q.locked+t(' 种材料未解锁',' locked materials'):q.cost>life.coins?t('余额不足，仍可收藏。','Insufficient shells. You can still save the plan.'):t('收入蓝图库免费，实际放置时结算。','Save for free. Pay only when placing.')}</p>
        <button data-accept class="is-primary">${t('收入蓝图库','Add to library')}</button>`;
        draw(get<HTMLCanvasElement>('canvas'),p);box.scrollIntoView({block:'nearest'});
        get('[data-accept]').onclick=()=>{
          const home=life.home!;
          if(p.kind==='house')(life.housePlans??=[]).push(p.house);
          else(home.voxelBlueprints??=[]).push({id:'import-'+crypto.randomUUID(),name:t('来信','Post')+' '+(home.voxelBlueprints.length+1),createdAt:Date.now(),blocks:p.blocks});
          if(!save.write().ok){if(p.kind==='house')life.housePlans!.pop();else home.voxelBlueprints!.pop();info(t('未保存，请检查空间。','Not saved. Check storage.'));return}
          plans();info(p.kind==='house'?t('已收藏。到自由建房 → 蓝图载入。','Saved. Load in Design a home → Plans.'):t('已收藏。到建造 → 积木选择。','Saved. Select it under Build → Blocks.'));
        };
      }catch{fail()}
    }
    get('[data-preview]').onclick=show;
  }
  async function awards(){
    content.textContent=t('正在整理印章…','Collecting stamps…');
    try{
      const [{earned},{default:catalog}]=await Promise.all([import('../steam/achievements'),import('../../docs/steam/achievements.json')]);
      if(!dialog.open||page!=='awards')return;
      const s=save.data,done=new Set([...earned(s),...(s.steamAwards??[])]);
      const own=s.journey?.levels??{};
      const bonus=[
        ['PARK',t('伙伴乐园','Companion garden'),t('建成伙伴乐园','Build the companion garden'),own['park']],
        ['FAIR',t('海岛盛会','Festival host'),t('主持一次庆典','Host a festival'),s.journey?.marks.includes('order/fair')],
        ['PLANS',t('小小建筑师','Designer'),t('收藏一套建筑蓝图','Keep a blueprint'),s.life.housePlans?.length||s.life.home?.voxelBlueprints?.length],
        ['SKY',t('把星空带回家','A sky of my own'),t('建成观测台','Build the observatory'),own['sky']]
      ] as const;
      const list:{id:string;title:string;summary:string}[]=bonus.map(([id,title,summary,value])=>{if(value)done.add(id);return {id,title,summary}});
      const history=(id:string)=>Number(/^(GATES?|HISTORY|SOUV|MATCH|SKIRMISH|DEFENSE|RPG)_/.test(id));
      for(const a of [...catalog].sort((a,b)=>history(a.id)-history(b.id)))list.push({id:a.id,title:t(a.zh,a.en),summary:t(a.condition,a.description)});
      const count=list.filter(a=>done.has(a.id)).length;
      content.innerHTML=`<strong>${t('本岛成就','Island awards')} · ${count} / ${list.length}</strong><progress value="${count}" max="${list.length}"></progress>
        <small>${creative?t('仅供创造岛查看，不发放平台成就。','Creative progress only. No platform unlocks.'):t('前四枚为岛上纪念章，其余为游戏内达成记录。','The first four are island stamps. Other badges reflect in-game progress.')}</small>
        <div class="is-awards">${list.map(a=>`<article${done.has(a.id)?' data-tone="garden"':''}><b>${done.has(a.id)?'✓ ':'○ '}${esc(a.title)}</b><small>${esc(a.summary)}</small></article>`).join('')}</div>`;
    }catch{if(page==='awards')content.textContent=t('暂时无法加载，请重新打开。','Could not load. Reopen to retry.')}
  }
  let page=start;
  function open(p:Page){
    page=p;msg.textContent='';dialog.scrollTop=0;
    dialog.querySelectorAll<HTMLElement>('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===page)));
    if(p==='islands')islands();else if(p==='plans')plans();else void awards();
  }
  dialog.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b=>b.onclick=()=>open(b.dataset.tab as Page));
  open(start);
}
