import type {OnboardingDirector} from './onboarding';
import {handIcon} from '../ui/hand-icons';
import {caption,trails,type Lesson} from './lessons';
import {l} from './projects';
import './coach.css';

const selectors:Record<string,string>={
  wind:'[data-member="1"],[data-el="1"]',water:'[data-member="0"],[data-el="0"]',fire:'[data-member="2"],[data-el="2"]',
  move:'.form-stick,.move-pad,.joystick,.joystick-base,#move-pad',jump:'.form-jump:not(.form-dash):not(.planet-flatten),[data-act="jump"],[data-form-action="jump"]',
  interact:'[data-act="interact"],#game-ui .prompt',switch:'[data-el],[data-member]',
  attack:'[data-hud-slot="attack"],[data-form-action="light"],[data-act="attack"],[data-form-action="attack"],[data-form-action="basic"]',
  dodge:'.form-dash,[data-act="dash"],[data-form-action="dodge"]',map:'.hm-mini',book:'[data-act="quick-menu"]',
  forms:'.form-launch,[data-form-action="wheel"]',skill:'[data-skill="E"],[data-form-action="E"]',build:'[data-act="quick-menu"]'
};
export class Coach {
  readonly root=document.createElement('aside');
  private light='';
  private key='';
  private detail=false;
  private lesson='';
  constructor(private a:OnboardingDirector){
    const r=this.root;
    r.className='ad-coach';r.hidden=true;r.dataset.i18nSkip='';
    r.onpointerdown=e=>e.stopPropagation();
    r.onclick=e=>{
      const b=(e.target as HTMLElement).closest('button');if(!b)return;
      e.stopPropagation();
      const op=b.dataset.ad;
      if(op==='close')a.fold();
      if(op==='skip')a.skip();
      if(op==='hint'){this.detail=!this.detail;this.key=''}
      if(op==='review')a.review();
      if(op==='go')a.primary();
      if(op==='journal')a.open();
      if(op==='welcome')a.open('welcome');
      if(op==='next')a.open(a.current?.id==='welcome'?'invites':'adventure');
      if(op==='all')a.hide();
    };
    document.body.append(r);
  }
  private button(id:string,label:string){
    const b=document.createElement('button');b.type='button';b.dataset.ad=id;b.textContent=label;return b;
  }
  clearLight(){
    if(!this.light)return;
    document.querySelectorAll('.ad-light').forEach(e=>e.classList.remove('ad-light'));
    this.light='';
  }
  clear(){this.root.hidden=true;this.clearLight();this.key=''}
  private paint(key:string,mode:string){
    if(key===this.key)return false;
    this.key=key;
    this.root.replaceChildren();this.root.hidden=false;this.root.dataset.mode=mode;
    return true;
  }
  small(current:boolean){
    this.clearLight();
    const label=current?l('继续引导','Resume'):l('冒险手账','Journey');
    if(this.paint(label,'tiny'))this.root.append(this.button(current?'close':'journal',label));
  }
  returning(){
    const label=l('欢迎回来 · 新冒险与伙伴','Welcome back · New adventures');
    if(this.paint(label,'return'))this.root.append(this.button('welcome',label),this.button('close','×'));
  }
  finish(q:Lesson,mode:string){
    this.clearLight();
    const label='✓ '+caption(q);
    if(!this.paint(label+mode,mode))return;
    const btn=this.button('next',label+'  ›  '+l('下一站','Next'));
    this.root.append(btn,this.button('close','×'));
  }
  draw(q:Lesson,i:number,line:string,bearing:string,highlight:string,mode:string,help:number){
    if(this.lesson!==q.id+i){this.detail=false;this.lesson=q.id+i}
    if(this.light!==highlight){
      this.clearLight();this.light=highlight;
      if(selectors[highlight])document.querySelectorAll(selectors[highlight]).forEach(e=>e.classList.add('ad-light'));
    }
    const more=this.detail||help===2;
    const key=[line,mode,i,help,more,q.id].join('|');
    if(this.paint(key,mode)){
      const head=document.createElement('header'),title=document.createElement('b');
      title.innerHTML=handIcon(trails.find(t=>t[0]===q.trail)?.[3]??'scroll',{size:18});
      title.append(caption(q));
      const count=document.createElement('small');count.textContent=(i+1)+'/'+q.steps.length;
      const close=this.button('close','×');close.ariaLabel=l('收起引导','Minimise guide');
      head.append(title,count,close);
      const text=document.createElement('p');text.textContent=line;text.setAttribute('aria-live','polite');
      const loc=document.createElement('strong');text.prepend(loc);
      const foot=document.createElement('footer');
      foot.append(this.button('go',mode==='activity'||mode==='build'?l('收起','Fold'):q.id==='orders'?l('选单','Orders'):q.trail==='home'?l('建造','Build'):q.steps[i][3]?.startsWith('site-')?l('设施','Site'):l('手账','Journal')),
        this.button('hint',this.detail?l('简要','Less'):l('解法','Hint')),this.button('skip',l('跳过','Skip')));
      this.root.append(head,text);
      if(help||more){
        const extra=document.createElement('div');
        extra.textContent=more?l(...q.tip):matchMedia('(pointer:coarse)').matches?l('点解法查看步骤，可随时跳过。','Tap Hint for steps or skip anytime.'):l('按住 Alt 点按钮 · F1 帮助','Hold Alt to click · F1 for help');
        if(more)extra.append(this.button('all',l('关闭全部引导','Turn off tips')));
        this.root.append(extra);
      }
      if(this.a.reviewing)this.root.append(this.button('review',l('已学过 · 查看下一步','Review next step')));
      this.root.append(foot);
    }
    this.root.querySelector('strong')!.textContent=bearing?bearing+'  ':'';
  }
}
