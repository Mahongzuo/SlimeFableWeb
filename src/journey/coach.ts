import type {OnboardingDirector} from './onboarding';
import {handIcon} from '../ui/hand-icons';
import type {Invitation} from './recommend';
import {caption,trails,type Lesson} from './lessons';
import {l} from './projects';
import {arrivalHelp,firstRoutes} from './arrival';
import './coach.css';
import './feedback.css';

const selectors:Record<string,string>={
  wind:'[data-member="1"],[data-el="1"]',water:'[data-member="0"],[data-el="0"]',fire:'[data-member="2"],[data-el="2"]',
  move:'.orchard-stick,.form-stick,.move-pad,.joystick,.joystick-base,#move-pad',jump:'[data-hud-slot="jump"],.form-jump:not(.form-dash):not(.planet-flatten),[data-act="jump"],[data-form-action="jump"]',
  interact:'[data-act="interact"],#game-ui .prompt',switch:'[data-el],[data-member]',
  attack:'[data-hud-slot="attack"],[data-form-action="light"],[data-act="attack"],[data-form-action="attack"],[data-form-action="basic"]',
  dodge:'.form-dash,[data-act="dash"],[data-form-action="dodge"]',map:'.hm-mini',book:'[data-act="quick-menu"]',
  forms:'.form-launch,[data-form-action="wheel"]',skill:'[data-skill="E"],[data-form-action="E"]',build:'[data-act="quick-menu"]'
};
export class Coach {
  readonly root=document.createElement('aside');
  private light='';
  private key='';
  private detail?:boolean;
  private lesson='';
  private alt=new Set<string>();
  private learnedUntil=0;
  private cursorMode='';
  constructor(private a:OnboardingDirector){
    const r=this.root;
    r.className='ad-coach';r.hidden=true;r.dataset.i18nSkip='';
    r.onpointerdown=e=>e.stopPropagation();
    r.onclick=e=>{
      const b=(e.target as HTMLElement).closest('button');if(!b)return;
      e.stopPropagation();
      const op=b.dataset.ad;
      if(op==='adopt'||op==='later'){a.choosePet(op==='later');return;}
      if(op==='close')a.fold();
      if(op==='visit')a.d.acceptOffer(b.dataset.offer!);
      if(op==='pass')a.d.deferOffer(b.dataset.offer!);
      if(b.dataset.route)a.start(b.dataset.route);
      if(op==='skip')a.skip();
      if(op==='hint'){this.detail=this.root.dataset.more!=='true';this.key=''}
      if(op==='review')a.review();
      if(op==='go')a.primary();
      if(op==='journal')a.open();
      if(op==='welcome')a.open('welcome');
      if(op==='next')a.open(a.current?.id==='welcome'?'invites':'adventure');
      if(op==='all')a.hide();
    };
    document.body.append(r);
    new ResizeObserver(()=>{
      if(r.parentElement===document.body&&!r.hidden)
        document.body.style.setProperty('--ad-bottom',r.getBoundingClientRect().bottom+'px');
    }).observe(r);
    // Observe the game's existing Alt gesture without taking control of input.
    window.addEventListener('keydown',e=>{
      if((e.code==='AltLeft'||e.code==='AltRight')&&!e.getModifierState('AltGraph'))this.alt.add(e.code);
    });
    window.addEventListener('keyup',e=>this.alt.delete(e.code));
    window.addEventListener('blur',()=>this.alt.clear());
    document.addEventListener('click',e=>{
      if(!(this.alt.size&&e.altKey||document.body.hasAttribute('data-island-cursor'))||!e.detail||this.root.hidden||this.root.dataset.mode!=='walk'||
        !(e.target instanceof Element)||!e.target.closest('.ad-coach button,#game-ui button,#life-ui button,.mist-action,[data-member],[data-el]')||
        matchMedia('(pointer:coarse)').matches)return;
      if(a.learnCursor())this.learnedUntil=performance.now()+2200;
    },true);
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
  private closeButton(){
    const b=this.button('close','×');b.ariaLabel=l('收起引导','Minimise guide');return b;
  }
  small(current:boolean){
    this.clearLight();
    const q=current?this.a.current:undefined;
    const progress=q?' · '+Math.min(this.a.page+1,q.steps.length)+'/'+q.steps.length:'';
    const label='✦ '+(current?l('继续引导','Resume')+progress:l('冒险手账','Journey'));
    if(this.paint(label,'tiny'))this.root.append(this.button(current?'close':'journal',label));
  }
  returning(){
    const label=l('欢迎回来 · 新冒险与伙伴','Welcome back · New adventures');
    if(this.paint(label,'return'))this.root.append(this.button('welcome',label),this.closeButton());
  }
  private keys(el:HTMLElement,line:string){
    for(const part of line.split(/(WASD|Alt|Space|空格|1–6|(?<![A-Za-z])[EWRF](?![A-Za-z]))/)){
      if(/^(WASD|Alt|Space|空格|1–6|[EWRF])$/.test(part)){
        const cap=document.createElement('kbd');cap.textContent=part;el.append(cap);
      }else el.append(part);
    }
  }
  private mouse(mode:string){
    if(mode!=='walk'||matchMedia('(pointer:coarse)').matches||document.body.hasAttribute('data-island-pad'))return;
    const learned=this.a.cursorLearned;
    const state=document.body.hasAttribute('data-island-cursor')?'toggle':performance.now()<this.learnedUntil?'success':this.alt.size?'held':learned||this.root.querySelector('.jr-offer')?'brief':'intro';
    let el=this.root.querySelector<HTMLElement>('.ad-mouse');
    if(el&&this.cursorMode===state)return;
    this.cursorMode=state;
    if(!el){
      el=document.createElement('section');el.className='ad-mouse';el.setAttribute('aria-live','polite');
      this.root.querySelector('header')?.after(el);
    }
    el.dataset.state=state;el.replaceChildren();
    if(state==='toggle')this.keys(el,l('再按 Alt 转动视角','Tap Alt again to look around'));
    else if(state==='brief')this.keys(el,l('轻按或按住 Alt 点击','Tap or hold Alt to click'));
    else if(state==='held'){
      el.textContent=l('鼠标已显示，可以点击界面按钮','Cursor visible. Click a button.');
      const note=document.createElement('small');
      note.textContent=l('试试下方的按钮','Try a button below');el.append(note);
    }
    else if(state==='success')el.textContent=l('✓ 已学会！松开 Alt 继续转动视角','✓ Got it! Release Alt to look around.');
    else{
      this.keys(el,l('轻按 Alt 切换光标，也可按住','Tap Alt to toggle the cursor, or hold it'));
    }
  }
  private invitation(item:Invitation){
    const strip=document.createElement('section');strip.className='jr-offer';
    const label=document.createElement('span');label.textContent=item.headline;
    const visit=this.button('visit',item.label),pass=this.button('pass',l('稍后','Later'));
    visit.dataset.offer=pass.dataset.offer=item.key;
    strip.append(label,visit,pass);this.root.append(strip);
  }
  offer(item:Invitation){
    this.clearLight();
    if(this.paint(item.key+item.headline,'invite')){
      const head=document.createElement('header');
      const name=document.createElement('b');name.textContent=l('岛上来信','Island invitation');
      head.append(name,this.button('journal',l('手账','Journal')),this.closeButton());
      this.root.append(head);this.invitation(item);
    }
  }
  finish(q:Lesson,mode:string){
    this.clearLight();
    const label='✓ '+caption(q);
    const offer=mode==='walk'&&this.a.j.choices['learn/repeat']?.value!==q.id?this.a.d.offer:undefined;
    const key=label+mode+(offer?.headline??'');
    if(q.id==='arrival'){
      if(this.paint(key,mode)){
        const head=document.createElement('header'),title=document.createElement('b');
        title.textContent=l('本领学会了！接下来去哪里？','Ready! Where to next?');head.append(title,this.closeButton());
        const routes=document.createElement('nav');
        for(const [id,zh,en,icon] of firstRoutes){
          const b=this.button('route',l(zh,en));b.dataset.route=id;
          b.insertAdjacentHTML('afterbegin',handIcon(icon,{size:20}));routes.append(b);
        }
        this.root.append(head);
        if(offer)this.invitation(offer);
        this.root.append(routes);
      }
      this.mouse(mode);return;
    }
    if(!this.paint(key,mode))return;
    const btn=this.button('next',label+'  ›  '+l('下一站','Next'));
    this.root.append(btn,this.closeButton());
    if(offer)this.invitation(offer);
  }
  draw(q:Lesson,i:number,line:string,bearing:string,highlight:string,mode:string,help:number){
    const changed=this.lesson!==q.id+i+'|'+mode;
    if(changed){this.detail=undefined;this.lesson=q.id+i+'|'+mode}
    if(this.light!==highlight){
      this.clearLight();this.light=highlight;
      if(selectors[highlight])document.querySelectorAll(selectors[highlight]).forEach(e=>e.classList.add('ad-light'));
    }
    const touch=matchMedia('(pointer:coarse)').matches;
    const more=this.detail??(help===2),build=mode==='build',arrival=q.id==='arrival';
    const invite=arrival&&mode==='walk'&&this.a.canAdopt;
    const pad=arrival&&document.body.hasAttribute('data-island-pad');
    const key=[line,mode,i,help,more,q.id,touch,this.a.reviewing,invite,pad,document.documentElement.lang].join('|');
    if(this.paint(key,mode)){
      this.root.dataset.step=q.steps[i][0];
      const head=document.createElement('header'),title=document.createElement('b');
      title.innerHTML=handIcon(trails.find(t=>t[0]===q.trail)?.[3]??'scroll',{size:18});
      title.append(caption(q));
      const count=document.createElement('small');count.textContent=(i+1)+'/'+q.steps.length;
      head.append(title,count,this.closeButton());
      const text=document.createElement('p');text.setAttribute('aria-live','polite');
      const loc=document.createElement('strong');text.append(loc);this.keys(text,line);
      if(changed)text.className='ad-new-step';
      const foot=document.createElement('footer');
      foot.append(this.button(build?'close':'go',mode==='activity'||build?l('收起','Fold'):q.id==='orders'?l('选单','Orders'):q.trail==='home'?l('建造','Build'):q.steps[i][3]?.startsWith('site-')?l('设施','Site'):l('手账','Journal')),
        this.button('hint',more?l('简要','Less'):l('解法','Hint')),this.button('skip',l('跳过','Skip')));
      const meter=document.createElement('progress');meter.className='jr-steps';
      meter.max=q.steps.length;meter.value=i;meter.ariaLabel=caption(q);
      this.root.append(head,meter,text);
      if(invite){
        const choices=document.createElement('footer');choices.className='entry-pets';
        const adopt=this.button('adopt',l('选伙伴','Choose pet')),later=this.button('later',l('先玩','Later'));
        if(pad)adopt.prepend('R3 · ');
        adopt.dataset.entryAdopt='';later.dataset.entryLater='';
        choices.append(adopt,later);this.root.append(choices);
      }
      this.root.dataset.more=String(more);
      if(more||help===1){
        const extra=document.createElement('div');
        const tip=pad?l('按方向键上查看手柄帮助。','Press D-pad up for gamepad help.'):q.id==='fish'?this.a.fishingTip:arrival?arrivalHelp(q.steps[i][0],touch,more):more?l(...q.tip):
          l('点解法查看步骤，或打开帮助。','Choose Hint for steps or open Help.');
        this.keys(extra,tip);
        if(more)extra.append(this.button('all',l('关闭全部引导','Turn off tips')));
        this.root.append(extra);
      }
      if(this.a.reviewing)this.root.append(this.button('review',l('已学过 · 查看下一步','Review next step')));
      if(!invite||more||help)this.root.append(foot);
    }
    this.mouse(mode);
    this.root.querySelector('strong')!.textContent=bearing?bearing+'  ':'';
  }
}
