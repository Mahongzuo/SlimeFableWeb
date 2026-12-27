import {type Species,type Boss,bosses,residents,regionOf,guestOf,journal,species,essence,xp,raise,feedStarCandyToWild} from './book';
import {petArchetypeDesc,petArchetypeLabel} from './pet-archetypes';
import {stars} from './difficulty';
import {l,name,design,owner,habitats,labels,element,place,trick,guide} from './species';
import {CreatureActor,turntable} from './actor';
import type {LifeData} from '../life/state';
import {beijingDay} from '../life/clock';
export class MonsterJournal{
 current:Species='mantis';
 group='all';
 release?:()=>void;
 close(){this.release?.();this.release=undefined}
 mount(parent:HTMLElement,life:LifeData,save:()=>void,exit:()=>void){
   this.close();
   const root=document.createElement('section');root.className='wild-journal';root.setAttribute('data-i18n-skip','');parent.append(root);
   const id=this.current,b=owner(id,(window as any).__game.wild.arena?.boss),book=journal(life),p=book.pages[id],main=b===id,owned=main&&p?.level;
   const actor=new CreatureActor(id);
   const info=labels[id],region=regionOf(b),guest=guestOf(b);
   const visitor=region!==b;
   const story=visitor?l('远行访客 · 今日先击败 ','Visitor · First defeat ')+name(region):guest?l('首胜后出现 · ','Win to meet · ')+name(guest):'';
   const visitors=bosses.filter(k=>regionOf(k)!==k);
   const groups:[string,string,readonly Species[]][]=[
     ['all',l('全部','All'),species],
     ['local',l('常驻主怪','Local bosses'),residents],
     ['scout',l('生态小怪','Scouts'),species.filter(k=>!bosses.includes(k as Boss))],
     ['visitors',l('远行访客','Visitors'),visitors],
     ...([['mammal',l('哺乳动物','Mammals')],['reptile',l('爬行动物','Reptiles')],['monster',l('异兽','Monsters')],['person',l('类人怪','Humanoids')]]).map(([key,label]):[string,string,Species[]]=>[key,label,visitors.filter(k=>design(k)?.body===key)]),
     ['pets',l('已收服','Tamed'),bosses.filter(k=>book.pages[k]?.level)]
   ];
   const chosen=groups.find(([key,,items])=>key===this.group&&items.includes(id))??groups[0];
   this.group=chosen[0];
   const candies=life.bag['treat-star-candy']??0;
   root.innerHTML='<select aria-label="'+l('万灵图鉴','Bestiary')+'">'+chosen[2].map(k=>'<option value="'+k+'" '+(k===id?'selected':'')+'>'+name(k)+(book.pages[k]?' ✓':'')+'</option>').join('')+'</select>'+
   '<select data-group aria-label="'+l('图鉴分组','Bestiary groups')+'">'+groups.map(([key,text,items],i)=>'<option value="'+key+'" '+(key===this.group?'selected ':'')+(items.length?'':'disabled')+'>'+(i>=4&&i<=7?l('访客 · ','Visitor · '):'')+text+' ('+items.length+')</option>').join('')+'</select>　'+place(b)+' · '+element(id)+(main?' '+stars(b):'')+
   '<h3>'+info[0]+'　'+info[1]+' · '+(main?l('主怪','Boss'):l('生态小怪','Scout'))+'</h3><canvas></canvas><select aria-label="'+l('动作','Motion')+'"></select>'+
   '<button data-pause>Ⅱ</button><button data-step>+1</button><button data-track>'+l('追踪','Track')+'</button>'+
   (book.pages[b]?.days.includes(beijingDay())?l('今日已胜','Cleared today'):l('今日可战','Available'))+
   (story?'<p>'+story+'</p>':'')+'<p>'+l(info[2],info[3])+'</p>'+(main?'<p><b>'+l('战宠流派：','Pet role: ')+petArchetypeLabel(b)+'</b> · '+petArchetypeDesc(b)+'</p><p>'+[4,5,6].map((i)=>'ERQ'[i-4]+' · '+trick(b,i)).join('　')+'</p>':'')+
   '<p>'+(p?l('发现于 ','Seen ')+new Date(p.seen).toISOString().slice(0,10)+'　'+l('胜场 ','Wins ')+p.wins+'　'+l('最佳 ','Best ')+(p.best?(p.best/1000).toFixed(1)+' s':'—'):l('未发现','Undiscovered'))+'</p>'+
   (owned?'<h3>Lv.'+owned+' / 30　'+l('精华 ','Essence ')+essence(p)+'　XP '+xp(book)+'</h3><button data-level '+(essence(p)<1||owned>=30?'disabled':'')+'>'+l('升级 · 1 精华 + 10 经验','Upgrade · 1 essence + 10 XP')+'</button><button data-candy '+(candies<1?'disabled':'')+'>'+l('喂星尘软糖 (+3精华 · 余 '+candies+')','Feed Star Candy (+3 essence · '+candies+')')+'</button><button data-choose>'+(book.chosen===b?l('✓ 已选定','✓ Selected'):l('选为战宠','Select pet'))+'</button><button data-stroll>'+(book.strollHome?l('✓ 凝露港同行漫步','✓ Strolling at harbour'):l('凝露港同行漫步','Stroll at harbour'))+'</button><button data-call>'+l('召唤 / 收回 Y','Call / Recall Y')+'</button><p>'+l('1 级原型协战 · 5 级终技与 E · 10 级 R · 15 级元素协同 · 25 级强化 · 30 级最终形态（重复切磋或喂星尘软糖随时升级）','Lv.1 archetype skill · Lv.5 ultimate & E · Lv.10 R · Lv.15 synergy · Lv.25 resonance · Lv.30 final form (replay or feed Star Candy anytime)')+'</p>':main?l('挑战胜利后按 F 收服','Win and press F to tame'):l('仅供观察','Observation only')+' · '+habitats(id).map(place).join(' / '))+
   '<details><summary>'+l('入侵帮助','Help')+'</summary>'+guide()+'</details>';
   let view:ReturnType<typeof turntable>|undefined,frame=0,pause=false;
   this.release=()=>{cancelAnimationFrame(frame);if(view)view.dispose();else actor.dispose()};
   const redraw=()=>{save();if(root.isConnected){root.remove();this.mount(parent,life,save,exit)}};
   const [list,filter,clips]=Array.from(root.querySelectorAll('select'));
   filter.onchange=()=>{
     const group=groups.find(([key])=>filter.value===key);
     if(!group?.[2].length)return;
     this.group=group[0];
     if(!group[2].includes(id))this.current=group[2][0];
     root.remove();this.mount(parent,life,save,exit);
   };
   list.onchange=()=>{this.current=list.value as Species;root.remove();this.mount(parent,life,save,exit)};
   const game=(window as any).__game;
   root.onclick=e=>{
     const button=(e.target as HTMLElement).closest('button');if(!button)return;
     const d=button.dataset;
     if('pause' in d)pause=!pause;
     if('step' in d){pause=true;actor.tick(1/30)}
     if('level' in d&&raise(book,b))redraw();
     if('candy' in d){
       const r=feedStarCandyToWild(life,b);
       if(r.ok){game.ui.toast(l('喂食星尘软糖成功 · 精华 +3','Fed Star Candy · +3 essence'),2400);redraw();}
     }
     if('stroll' in d){
       book.strollHome=!book.strollHome;
       if(book.strollHome&&!book.chosen)book.chosen=b;
       book.changed=Date.now();
       if(!book.strollHome)game.wild.recall();
       redraw();
     }
     if('choose' in d||'call' in d){
       if(book.chosen!==b)game.wild.recall();
       book.chosen=b;book.changed=Date.now();
       if('choose' in d)redraw();else{save();exit();game.wild.toggle()}
     }
     if('track' in d){
       exit();
       if(game.wild.arena&&regionOf(game.wild.arena.boss)===region)game.wild.switchBoss(b);
       if(visitor&&!book.pages[region]?.days.includes(beijingDay()))game.ui.toast(story,3200);
       const marker=game.wild.markers().find((m:any)=>m.id==='wild-'+(region==='mantis'?'home':region));
       if(!game.atlas.active&&!game.stars.active&&marker)game.historyMap.track(marker.id);
       else if(game.wild.place!==region)game.ui.toast(l('请先前往','Travel first to')+' '+place(b),3500);
       else if(game.atlas.active)game.atlas.tracked=game.atlas.region.id+'/wild';
       else if(game.stars.active)game.stars.atlasUI.tracked='wild-'+region;
     }
   };
   actor.ready.then(()=>{
     if(actor.dead)return;
     actor.growth(p?.level??1);
     view=turntable(root.querySelector('canvas')!,actor);
     for(const n of actor.motions.keys())clips.add(new Option(n,n));clips.value='Idle';
     clips.onchange=()=>{actor.play(clips.value);pause=false};
     let last=performance.now();
     const draw=(t:number)=>{if(!root.isConnected){view?.dispose();return}if(!pause)actor.tick(Math.min(.08,(t-last)/1000));last=t;view!.draw();frame=requestAnimationFrame(draw)};
     draw(last);
   }).catch(()=>{root.querySelector('canvas')?.replaceWith(l('模型加载失败，重选重试','Model unavailable. Select again to retry.'))});
 }
}
