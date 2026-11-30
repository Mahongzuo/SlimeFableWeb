import {people,loadStory,loadPortrait,type Person} from '../../../content/people';
import {elements} from '../../slime/elements';
import {SKILL_KITS} from '../../slime/skills';
import {followPerson,journal,islandNames,searchPeople} from '../../life/people';
import type {LifeData} from '../../life/state';
import './people.css';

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
  constructor(private host:Host){
    this.dialog.className='people-panel';
    this.dialog.append(this.body,this.help);document.body.append(this.dialog);
    this.help.hidden=true;
    this.help.append(node('h2','寻访与同行'),node('p','按 M 或点小地图，在大地图选择问号后点「追踪」。沿光点走到访客身边，按 F 或点提示认识对方，获得 3 贝壳。'),
      node('p','在手账选择已认识的人邀请同行。到场边挑队友或对手，在钓点开钓，到秋千旁选择谁坐。切磋胜利获得 8 贝壳，可重赛。'),button('返回',()=>this.toggleHelp()));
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
    if(!this.open){this.host.lock(true);this.dialog.showModal();}
    this.body.hidden=false;this.help.hidden=true;
  }
  close(){if(this.open){this.dialog.close();this.host.lock(false);}this.talking=undefined;this.epoch++;}
  toggleHelp(){this.help.hidden=!this.help.hidden;this.body.hidden=!this.help.hidden;}
  private footer(){const foot=node('footer');foot.append(button('F1 帮助',()=>this.toggleHelp()),button('关闭',()=>this.close()));this.body.append(foot);}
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
      list.replaceChildren();counters.textContent='已结识 '+Object.keys(known).length+' / '+people.length;
      if(!rows.length)list.append(node('p',query?'没有符合条件的人物。':'乘船或从主岛一号门旁的外海航图前往外岛，在地图上寻找问号。'));
      for(const p of rows){
        const b=button(p.name,()=>{void this.detail(p);});
        const img=node('img');img.alt='';img.width=44;img.height=48;b.prepend(img);void loadPortrait(p.id).then(url=>{img.src=url;},()=>img.remove());
        b.append(node('small',p.era+' · '+p.field+' · '+islandNames[p.island]));list.append(b);
      }
      if(pages>1){const nav=node('footer');if(this.page)nav.append(button('上一页',()=>{this.page--;render();}));nav.append(node('span',String(this.page+1)+' / '+pages));if(this.page+1<pages)nav.append(button('下一页',()=>{this.page++;render();}));list.append(nav);}
    };
    input.oninput=()=>{this.query=input.value;this.page=0;render();};
    this.body.replaceChildren(this.topClose(),node('h2','历史人物图鉴'),counters,input,list);render();this.footer();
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
