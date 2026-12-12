import {people,loadStory,loadPortrait,type Person} from '../../../content/people';
import {elements} from '../../slime/elements';
import {SKILL_KITS} from '../../slime/skills';
import {followPerson,journal,islandNames,searchPeople} from '../../life/people';
import type {LifeData} from '../../life/state';
import './people.css';
import {workers,activity,featured,type Worker} from '../../../content/workshops';
import {reply} from '../../../content/workshops/voices';
import {workTable} from '../../workshops/table';
import {placeName,portrait,status,workTitle,workHelp,rewardText,streetPhoto,workerNotes,storyContext} from '../../workshops/notebook';
import {finishStep,meetWorker,stageOf} from '../../workshops/progress';
import {atlasById,atlasProfiles,loadAtlasTopics,type AtlasProfile} from '../../../content/people/atlas';
import {regions,shelfVolumes,tr as l,name as regionName} from '../../world-atlas/core/catalog';

function node<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string){
  const el=document.createElement(tag);if(text)el.textContent=text;return el;
}
function button(label:string,act:()=>void){const b=node('button',label);b.type='button';b.onclick=act;return b;}
interface Host{life:LifeData;save():void;lock(open:boolean):void;duel(p:Person,element:number):void;toast(text:string):void}
export class PeoplePanel{
  readonly dialog=node('dialog');
  private body=node('main');
  private help=node('section');
  private query='';private page=0;private epoch=0;
  talking?:string;
  private endTable?:()=>void;
  constructor(private host:Host){
    this.dialog.className='people-panel';
    this.dialog.append(this.body,this.help);document.body.append(this.dialog);
    this.help.hidden=true;
    this.help.append(node('h2','寻访与同行'),node('p','按 M 或点小地图，在大地图选择问号后点「追踪」。沿光点走到访客身边，按 F 或点提示认识对方，获得 3 贝壳。'),
      node('p','在手账选择已认识的人邀请同行。到场边挑队友或对手，在钓点开钓，到秋千旁选择谁坐。切磋胜利获得 8 贝壳，可重赛。'),button('返回',()=>this.toggleHelp()));
    this.help.insertBefore(node('p',l('五卷地图的访客常驻在当地。M 点问号追踪，沿箭头靠近，按 F 或点交谈，点肖像可放大。B 手账 → 历史人物 → 五卷寻访可重读，初识奖励每人一次。','Atlas guests live in their region. Track a question mark with M, follow its bearing and press F or tap to talk. Tap the portrait to enlarge it. Open B → Historical people → World atlas encounters to reread. Each person awards shells once.')),this.help.lastElementChild);
    this.help.insertBefore(node('p',workHelp()),this.help.lastElementChild);
    this.dialog.addEventListener('cancel',e=>{e.preventDefault();if(!this.help.hidden)this.toggleHelp();else this.close();});
    window.addEventListener('keydown',e=>{
      if(!this.open)return;
      e.stopImmediatePropagation();
      if(e.code==='Escape'){e.preventDefault();if(this.help.hidden)this.close();else this.toggleHelp();}
      if(e.code==='F1'){e.preventDefault();if(!e.repeat)this.toggleHelp();}
      if(e.code==='KeyB'&&!(e.target instanceof HTMLInputElement))this.close();
    },true);
  }
  get open(){return this.dialog.open;}
  private show(){
    this.endTable?.();this.endTable=undefined;
    if(!this.open){this.host.lock(true);this.dialog.showModal();}
    this.body.hidden=false;this.help.hidden=true;
  }
  close(){this.endTable?.();this.endTable=undefined;if(this.open){this.dialog.close();this.host.lock(false);}this.talking=undefined;this.epoch++;}
  toggleHelp(){this.help.hidden=!this.help.hidden;this.body.hidden=!this.help.hidden;}
  private footer(){const foot=node('footer');foot.append(button(l('F1 帮助','F1 Help'),()=>this.toggleHelp()),button(l('关闭','Close'),()=>this.close()));this.body.append(foot);}
  private topClose(){const b=button('✕',()=>this.close());b.className='people-close';b.setAttribute('aria-label','关闭');return b;}
  list(){
    this.show();this.talking=undefined;this.epoch++;
    const known=journal(this.host.life).known;
    const input=node('input');input.type='search';input.placeholder='搜索姓名、时代、领域、岛屿或切磋属性';input.ariaLabel=input.placeholder;input.value=this.query;
    const list=node('section');list.className='people-list';
    const counters=node('p');
    const render=()=>{
      const query=input.value.trim().toLowerCase();
      const {rows,pages,current}=searchPeople(journal(this.host.life),query,this.page);this.page=current;
      list.replaceChildren();counters.textContent=l('已结识 ','Met ')+Object.keys(known).length+' / '+(workers.length+people.length+atlasProfiles.filter(p=>!p.old).length);
      if(!rows.length)list.append(node('p',query?'没有符合条件的人物。':'乘船或从主岛一号门旁的外海航图前往外岛，在地图上寻找问号。'));
      for(const p of rows){
        const b=button(p.name,()=>{void this.detail(p);});
        const img=node('img');img.alt='';img.width=44;img.height=48;b.prepend(img);void loadPortrait(p.id,true).then(url=>{img.src=url;},()=>img.remove());
        b.append(node('small',p.era+' · '+p.field+' · '+islandNames[p.island]));list.append(b);
      }
      if(pages>1){const nav=node('footer');if(this.page)nav.append(button('上一页',()=>{this.page--;render();}));nav.append(node('span',String(this.page+1)+' / '+pages));if(this.page+1<pages)nav.append(button('下一页',()=>{this.page++;render();}));list.append(nav);}
    };
    input.oninput=()=>{this.query=input.value;this.page=0;render();};
    this.body.replaceChildren(this.topClose(),node('h2','历史人物图鉴'),counters,input,list);render();this.footer();
    this.body.querySelector('h2')?.after(button(l('五卷寻访','World atlas encounters'),()=>this.atlasList()),button(l('工作手账','Field journal'),()=>this.workList()));
  }
  workList(){
    this.show();this.epoch++;this.talking=undefined;
    const search=node('input'),rows=node('section'),count=node('p');rows.className='people-list';
    search.type='search';search.placeholder=l('搜索人物、职业或地区','Search people, occupations or places');
    const render=()=>{
      const query=search.value.trim().toLowerCase();rows.replaceChildren();
      const subset=workers.filter(p=>[p.zh,p.en,p.role,p.job,placeName(p)].join(' ').toLowerCase().includes(query));
      count.textContent=l('已结识 ','Met ')+subset.filter(p=>this.host.life.people?.known[p.id]).length+' / '+subset.length;
      for(const p of subset){
        const known=this.host.life.people?.known[p.id];
        const b=button(known?l(p.zh,p.en):l('待寻访','Unmet visitor'),()=>this.workDetail(p));
        b.disabled=!known&&!stageOf(this.host.life,p);b.append(node('small',placeName(p)+' · '+l(p.role,p.job)+' · '+status(this.host.life,p)));rows.append(b);
      }
    };
    search.oninput=render;render();
    this.body.replaceChildren(this.topClose(),node('h2',l('工作手账','Field journal')),count,search,rows);this.footer();
  }
  workDetail(p:Worker,slot?:number,preview:(v:number,done:boolean)=>void=()=>{},capture?:()=>string|undefined){
    const life=this.host.life,art=activity(p),hero=featured.has(p.work),stage=stageOf(life,p);
    const photo=['photo','garden'].includes(p.work)&&slot!==undefined&&slot>=0?(capture??streetPhoto)():undefined;
    this.show();this.talking=p.id;const epoch=++this.epoch;
    this.body.dataset.workingId=p.id;this.body.dataset.toolSlot=String(slot??'journal');
    if(slot===-1&&meetWorker(life,p)){this.host.save();this.host.toast(l('初识 '+p.zh+' · 贝壳 +3','Met '+p.en+' · shells +3'));}
    const img=node('img');img.className='studio-portrait';img.alt=l(p.zh,p.en);img.tabIndex=0;img.hidden=true;
    void portrait(p)?.then(url=>{if(epoch===this.epoch){img.src=url;img.hidden=false;}});
    const link=node('a',l('人物史料','Biographical source'));link.href=p.source;link.target='_blank';link.rel='noopener noreferrer';link.className='studio-source';
    const basis=node('small',p.reference?l('手绘陶质肖像 · 附历史图像对照','Painted ceramic likeness · historical image reference'):l('据时代、地区与职业复原形象','Reconstruction from period, region and occupation'));
    if(p.reference){const ref=node('a',l(' · 图像资料',' · Image record'));ref.href=p.reference;ref.target='_blank';ref.rel='noopener noreferrer';basis.append(ref);}
    const bio=node('p',[p.birth,p.death].filter(Boolean).join('–')+' · '+l(p.role,p.job));
    this.body.replaceChildren(this.topClose(),img,node('small',placeName(p)+' · '+status(life,p)),node('h2',l(p.zh,p.en)),bio,basis,link,node('h3',workTitle(p)));
    if(p.work==='photo'&&life.workshopPhotos){for(const key of ['reference','print'] as const){const url=life.workshopPhotos[key];if(url){const pic=node('img');pic.width=156;pic.src=url;pic.alt=key==='print'?l('玩家照片','Your photograph'):l('参考构图','Reference composition');this.body.append(pic);}}}
    if(storyContext[p.work])this.body.append(node('p',l(...storyContext[p.work])));
    const facts=workerNotes[p.id]??[];
    if(facts.length){const history=node('details');history.append(node('summary',l('真实经历','Historical record')));
      for(const [zh,en,source] of facts){const anchor=node('a',l(zh,en));anchor.href=source;anchor.target='_blank';anchor.rel='noopener noreferrer';const para=node('p');para.append(anchor);history.append(para);}
      this.body.append(history);
    }
    const log=node('ol');for(let i=0;i<3;i++)log.append(node('li',(i<stage?'✓ ':'')+l(art.steps[i][0],art.steps[i][1])));this.body.append(log);
    if(slot===-1){
      const speech=node('blockquote',l(...reply(p,stage)));speech.className='atlas-speech';
      speech.append(node('small',l('情景对白 · 游戏创作','Imagined dialogue')));this.body.append(speech);
    }else if(slot!==undefined){
      let current=stage===3?Math.max(0,slot):stage;
      const work=node('section');this.body.append(work);
      const task=()=>{
        this.endTable?.();this.endTable=undefined;work.replaceChildren();
        const taskStep=current;
        if(hero&&stageOf(life,p)<3&&slot!==taskStep){
          work.append(node('p',l('到 M 地图上这件工具旁继续：','Continue at this tool on M: ')+l(art.steps[taskStep][0],art.steps[taskStep][1])));return;
        }
        this.endTable=workTable(work,p,taskStep,preview,print=>{
          const replay=stageOf(life,p)>=3,reward=finishStep(life,p,taskStep);
          if(photo&&p.work==='photo'&&(taskStep===0||taskStep===2))(life.workshopPhotos??={})[taskStep===0?'reference':'print']=print??photo;
          this.host.save();log.children[taskStep].textContent='✓ '+l(art.steps[taskStep][0],art.steps[taskStep][1]);
          if(reward)this.host.toast(l('工作完成 · 贝壳 +'+reward,'Work complete · +'+reward+' shells'));
          if(replay||taskStep===2){work.append(node('p',l('作品已完成，可以回到现场再看。','Finished. Return to the site to see your work.')));return;}
          current++;work.append(hero?node('p',l('下一处工具 · ','Next tool · ')+l(art.steps[current][0],art.steps[current][1])):button(l(art.steps[current][0],art.steps[current][1]),task));
        },photo);
      };task();
    }
    this.body.append(node('small',rewardText(p)),button(l('工作手账','Field journal'),()=>this.workList()));this.footer();
  }
  atlasList(region='',query=''){
    this.show();this.talking=undefined;this.epoch++;
    const book=journal(this.host.life),search=node('input'),select=node('select'),rows=node('section'),count=node('p');
    search.type='search';search.value=query;search.placeholder=l('搜索人物或领域','Search names or fields');
    select.ariaLabel=l('卷与地区','Volume and region');
    select.add(new Option(l('全部地区','All regions'),''));
    for(const vol of shelfVolumes){
      const group=node('optgroup');group.label=regionName(vol);
      for(const r of vol.regions)group.append(new Option(regionName(r),r.id.split('/').pop()));
      select.append(group);
    }
    select.value=region;rows.className='people-list';
    const paint=()=>{
      const list=atlasProfiles.filter(p=>!select.value||p.region===select.value);
      const met=list.filter(p=>book.known[p.id]).length;
      const visits=list.filter(p=>this.host.life.records['atlas-guest-'+p.id]).length;
      count.textContent=l('已结识 ','Met ')+met+' / '+list.length+' · '+l('当地相遇 ','Met here ')+visits+' / '+list.length;
      rows.replaceChildren();
      for(const p of list.filter(p=>[p.zh,p.en,...p.field].join(' ').toLowerCase().includes(search.value.toLowerCase()))){
        const known=!!book.known[p.id];
        const r=regions.find(r=>r.id.endsWith('/'+p.region))!;
        const b=button(known?l(p.zh,p.en):l('未知访客','Unknown visitor'),()=>this.atlasDetail(p,()=>this.atlasList(select.value,search.value)));
        b.disabled=!known;b.append(node('small',regionName(r)+' · '+l(p.field[0],p.field[1])));
        if(known){const img=node('img');img.alt='';img.width=48;img.height=48;b.prepend(img);void loadPortrait(p.id,true).then(url=>img.src=url,()=>img.remove());}
        rows.append(b);
      }
    };
    select.onchange=search.oninput=paint;paint();
    this.body.replaceChildren(this.topClose(),node('h2',l('五卷人物图鉴','World atlas people')),count,select,search,rows);this.footer();
  }
  atlasDetail(p:AtlasProfile,back=()=>this.atlasList(p.region)){
    this.show();this.talking=p.id;const epoch=++this.epoch;
    const title=l(p.zh,p.en),r=regions.find(r=>r.id.endsWith('/'+p.region))!,img=node('img'),hero=button('',()=>{hero.classList.toggle('expanded');hero.setAttribute('aria-expanded',String(hero.classList.contains('expanded')));});
    hero.className='atlas-portrait';hero.ariaLabel=l('放大或缩小肖像','Enlarge or reduce portrait');hero.setAttribute('aria-expanded','false');
    img.alt=title;hero.append(img);void loadPortrait(p.id).then(url=>img.src=url,()=>img.remove());
    const topics=node('section');
    void loadAtlasTopics(p).then(story=>{
      if(this.epoch!==epoch||!this.open)return;
      for(const topic of story){
      const d=node('details'),link=node('a',l('人物资料','Biography'));link.href=topic.source??p.source;link.target='_blank';link.rel='noopener noreferrer';
      d.append(node('summary',l(topic.title[0],topic.title[1])),node('p',l(topic.text[0],topic.text[1])));
      if(topic.source)d.append(link);
      topics.append(d);
      }
    },()=>{if(this.epoch===epoch)topics.append(button(l('重新载入话题','Reload topics'),()=>this.atlasDetail(p,back)));});
    const basis=p.portraitBasis==='reconstruction'?l('时代形象重构','Period reconstruction'):p.portraitBasis==='portrait'?l('传世肖像演绎','Based on historical portraiture'):l('历史照片风格化演绎','Stylised photographic likeness');
    const reference=node('a',basis);reference.href=p.reference??p.source;reference.target='_blank';reference.rel='noopener noreferrer';
    const speech=node('blockquote',l(p.greeting[0],p.greeting[1]));
    speech.className='atlas-speech';speech.append(node('small',l('情景对白 · 游戏创作','Imagined dialogue')));
    this.body.replaceChildren(this.topClose(),node('small',regionName(r)+' · '+l(p.field[0],p.field[1])),node('h2',title),hero,speech,topics,reference,button(l('五卷图鉴','Atlas collection'),back));this.footer();
  }
  async detail(p:Person){
    const book=journal(this.host.life),entry=book.known[p.id];if(!entry)return;
    this.show();this.talking=p.id;const epoch=++this.epoch;
    const intro=node('p','正在翻开人物资料…'),topics=node('section');
    const actions=node('footer');
    actions.append(button(book.following===p.id?'结束同行':'邀请同行',()=>{
      const id=book.following===p.id?undefined:p.id;followPerson(this.host.life,id);this.host.save();this.close();
      this.host.toast(id?p.name+'正与你同行。':'已结束同行。');
    }),button('约一场切磋',()=>{
      const el=elements[entry.element],kit=SKILL_KITS[entry.element];
      this.body.replaceChildren(node('h2',p.name+' · 练习场'),node('p',el.name+'系　'+[kit.E.name,kit.R.name,kit.Q.name].join(' / ')),node('p','一对一切磋，胜利获得 8 贝壳。结束后回到当前地点。'),
        button('进入练习场',()=>{this.close();this.host.duel(p,entry.element);}),button('返回人物',()=>{void this.detail(p);}));this.footer();
    }),button('人物图鉴',()=>this.list()));
    const atlas=atlasById.get(p.id);
    if(atlas)actions.prepend(button(l('五卷寻访 · 查看肖像','Atlas encounter · open portrait'),()=>this.atlasDetail(atlas,()=>{void this.detail(p);})));
    const heading=node('header'),portrait=node('img');portrait.alt=p.name+'的游戏肖像';portrait.width=65;portrait.height=76;
    heading.append(portrait,node('small',islandNames[p.island]+' · '+p.era+' · '+p.field),node('h2',p.name),node('small','造型参考 · '+p.reference));
    void loadPortrait(p.id).then(url=>{portrait.src=url;},()=>portrait.remove());
    this.body.replaceChildren(this.topClose(),heading,intro,topics,
      node('p','切磋属性　'+elements[entry.element].name+'　｜　初识于 '+entry.date),actions);this.footer();
    try{
      const story=await loadStory(p.id);
      if(epoch!==this.epoch||!this.open)return;
      intro.textContent=story.intro;
      for(const topic of story.topics){const d=node('details'),link=node('a','查看史料');link.href=topic.source;link.target='_blank';link.rel='noopener noreferrer';
        d.append(node('summary',topic.title),node('p',topic.text),link);topics.append(d);}
    }catch{if(epoch===this.epoch){intro.textContent='人物资料暂时未能载入。';topics.append(button('重新载入',()=>{void this.detail(p);}));}}
  }
}
