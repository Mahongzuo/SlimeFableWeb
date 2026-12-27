import type {Game} from '../game/game';
import type {Save} from '../game/save';
import {L,tx,onLocale} from '../i18n/locale';
import type {Mood} from '../slime/face';
import {earned,faces,looks,readWear,styles,wear,type Look} from './collection';
import {loanCamera,Orbit,shoot} from './camera';
import './studio.css';

const l=(zh:string,en:string)=>tx(L(zh,en));
export class Studio {
  private dialog=document.createElement('dialog');
  private view=document.createElement('canvas');
  private panel=document.createElement('div');
  private note=document.createElement('output');
  private orbit:Orbit;
  private photo=false;
  private mood?:Mood;
  private selected?:Look;
  private help=false;
  private stamp=true;
  private busy=false;
  private snap=false;
  private lastFrame=performance.now();
  private unlock:()=>void;

  constructor(private g:Game,private save:Save,photo:boolean,private leave:()=>void){
    this.photo=photo;
    const equipped=readWear(save.data);
    this.selected=equipped.hidden?undefined:equipped.id??'clip';
    this.orbit=new Orbit(g);
    const d=this.dialog,s=g.slime,stars=g.stars,locked=s.inputLock;
    d.className='ks-studio';
    d.dataset.i18nSkip='';
    this.panel.className='ks-controls';
    d.append(this.view,this.panel,this.note);
    document.body.append(d);
    d.addEventListener('cancel',e=>{e.preventDefault();this.back();});
    this.bind();
    s.inputLock=true;s.keys.clear();
    s.setMenuPointer('help',true);
    const star=stars.active,look=(stars as any).wantAutoLock;
    if(star){stars.clear();stars.altKeys.add('photo');stars.releasePlanetLook(false);}
    const restore=loanCamera(g,this.orbit,()=>this.mood,canvas=>this.draw(canvas));
    const off=onLocale(()=>this.refresh());
    const watchdog=setInterval(()=>{
      if(performance.now()-this.lastFrame>10000&&!document.hidden)this.fail();
      if(this.g.state!=='play'||this.g.wild?.fighting||this.g.forms.combat.active)this.close();
    },750);
    this.unlock=()=>{
      clearInterval(watchdog);restore();off();
      s.inputLock=locked;
      s.setMenuPointer('help',false);
      if(star){stars.altKeys.delete('photo');(stars as any).wantAutoLock=look;stars.syncPlanetLook();}
    };
    this.refresh();
    d.showModal();
  }
  get preview(){return this.photo?null:this.selected;}
  private get human(){return this.g.stars.active?this.g.stars.field?.fight.human:this.g.slime.humanoid;}
  private draw(canvas:HTMLCanvasElement){
    if(!canvas?.width||!canvas.height)return;
    this.lastFrame=performance.now();
    try{
      if(this.view.width!==canvas.width)this.view.width=canvas.width;
      if(this.view.height!==canvas.height)this.view.height=canvas.height;
      this.view.getContext('2d')!.drawImage(canvas,0,0);
    }catch{this.fail();return;}
    if(this.snap){
      this.snap=false;
      shoot(this.view,this.stamp,ok=>{
        if(!this.dialog.open)return;
        if(ok){this.busy=false;this.refresh();this.note.textContent=l('照片已导出为 PNG。','Photo exported as PNG.');}
        else this.fail();
      });
    }
  }
  private fail(){
    this.close();
    (this.g as any).ui.toast(l('合影导出失败，已返回游戏。','Photo export failed. Back in the game.'),3800);
  }
  private close(){
    if(!this.dialog.open)return;
    this.dialog.close();
    this.dialog.remove();this.unlock();this.leave();
  }
  private back(){
    if(this.help){this.help=false;this.refresh();}
    else if(this.dialog.hasAttribute('data-clean'))this.dialog.removeAttribute('data-clean');
    else this.close();
  }
  key(e:KeyboardEvent){
    if(e.ctrlKey||e.metaKey)return;
    e.stopImmediatePropagation();
    if(e.code==='Tab'||e.target instanceof HTMLButtonElement&&['Enter','Space'].includes(e.code))return;
    e.preventDefault();
    if(e.repeat&&!e.code.startsWith('Arrow'))return;
    if(e.code==='Escape')this.back();
    if(e.code==='F1'){this.dialog.removeAttribute('data-clean');this.help=!this.help;this.refresh();}
    if(this.help)return;
    if(e.code==='ArrowLeft')this.orbit.turn(-12,0);
    if(e.code==='ArrowRight')this.orbit.turn(12,0);
    if(e.code==='ArrowUp')this.orbit.turn(0,10);
    if(e.code==='ArrowDown')this.orbit.turn(0,-10);
  }
  private bind(){
    const view=this.view;
    let x=0,y=0,id=-1;
    view.onpointerdown=e=>{
      if(this.help)return;
      if(this.dialog.hasAttribute('data-clean')){
        this.dialog.removeAttribute('data-clean');return;
      }
      id=e.pointerId;x=e.clientX;y=e.clientY;view.setPointerCapture(id);
    };
    view.onpointermove=e=>{
      if(id!==e.pointerId)return;
      this.orbit.turn(e.clientX-x,e.clientY-y);x=e.clientX;y=e.clientY;
    };
    view.onpointerup=view.onpointercancel=()=>{id=-1;};
    view.onwheel=e=>{e.preventDefault();if(!this.help)this.orbit.zoom(e.deltaY>0?1.12:.89);};
  }
  private refresh(){
    const d=this.dialog,control=this.panel,s=this.save.data;
    control.replaceChildren();this.note.textContent='';
    d.dataset.mode=this.photo?'photo':'style';
    const add=(parent:HTMLElement,tag:string,value='',cls='')=>{
      const el=document.createElement(tag);el.className=cls;el.textContent=value;parent.append(el);return el;
    };
    const button=(parent:HTMLElement,action:string,name:string,run:()=>void,pressed?:boolean)=>{
      const b=document.createElement('button');b.type='button';b.dataset.ks=action;b.textContent=name;
      if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));
      b.onclick=run;parent.append(b);return b;
    };
    const header=add(control,'header');
    const title=this.photo?l('海岛合影','Island photo'):l('史莱姆装扮','Slime wardrobe');
    d.setAttribute('aria-label',title);
    add(header,'strong',title);
    button(header,'help',l('F1 帮助','F1 Help'),()=>{this.help=!this.help;this.refresh();},this.help);
    button(header,'exit',l('退出','Exit'),()=>this.close());
    if(this.help){
      const box=add(control,'section','','ks-help');
      add(box,'strong',l('留下这一刻','Keep this moment'));
      for(const line of [
        l('自由探索时按 O 直接合影，也可以从手账进入装扮。','Press O while exploring to take a photo, or visit the wardrobe in your journal.'),
        l('点饰品试戴，再点「戴上」。尚未获得的饰品只能预览。隐藏会保留选择。','Select an item to preview it. Wear it once earned. Hiding it keeps your choice.'),
        l('换回史莱姆就能展示饰品和表情。想和伙伴合影，先到伙伴面板召来它。','Return to slime form for accessories and expressions. Call a companion from its panel before opening the camera.'),
        l('在画面上拖动转镜，用滚轮或远近按钮调整距离。点表情试一试。','Drag the view to turn. Use the wheel or zoom buttons for distance. Pick an expression.'),
        l('合影时可关闭印章。隐藏界面后轻点画面恢复。保存 PNG 只包含画面和所选印章。','The stamp is optional. Tap the view to restore hidden controls. PNG files contain only the scene and your chosen stamp.'),
        l('按 Esc 逐层返回。导出失败会恢复游戏，可调整机位再试。','Esc goes back one step. If export fails, the game resumes. Reopen the camera to retry.'),
      ])add(box,'p',line);
      button(box,'back',l('返回','Back'),()=>this.back());return;
    }
    const tools=add(control,'nav','','ks-tools');
    button(tools,'near',l('拉近','Closer'),()=>this.orbit.zoom(.8));
    button(tools,'far',l('拉远','Farther'),()=>this.orbit.zoom(1.25));
    button(tools,'raise',l('上移','Up'),()=>this.orbit.lift=Math.min(2.4,this.orbit.lift+.16));
    button(tools,'lower',l('下移','Down'),()=>this.orbit.lift=Math.max(-.28,this.orbit.lift-.16));
    button(tools,'front',l('正面','Front'),()=>this.orbit.front());
    const human=this.human;
    if(human)add(control,'p',l('幻形期间隐藏装扮，切回史莱姆后恢复。','Accessories return when you switch back to slime form.'),'ks-human');
    if(!this.photo){
      const box=add(control,'section','','ks-wardrobe'),row=add(box,'div','','ks-row');
      const equipped=readWear(s);
      const commit=(id:Look|undefined,hide=false)=>{
        if(wear(s,id,hide,()=>this.save.write().ok)){
          this.selected=hide?undefined:id;
          if(id&&!hide)this.g.builder.ranch.celebrate();
          this.refresh();
        }else this.note.textContent=l('保存失败，请稍后重试。','Could not save. Please try again.');
      };
      for(const id of styles){
        const name=tx(looks[id][0]);
        const status=id===equipped.id?equipped.hidden?'◌ ':'✓ ':earned(s,id)?'':'◇ ';
        const b=button(row,id,status+name,()=>{this.selected=id;this.refresh();},this.selected===id);
        b.dataset.item=id;b.dataset.unlocked=String(earned(s,id));
      }
      const id=this.selected;
      add(box,'p',id?(earned(s,id)?l('已获得','Earned'):l('试戴','Preview'))+' · '+tx(looks[id][1]):
        equipped.hidden?l('装扮已隐藏。','Accessories hidden.'):l('点一件饰品试戴。','Choose an item to try it on.'));
      const actions=add(box,'div','','ks-row');
      button(actions,'wear',l('戴上','Wear'),()=>commit(id)).disabled=!id||!earned(s,id)||!!human;
      button(actions,'hide',equipped.hidden?l('显示','Show'):l('隐藏','Hide'),()=>commit(equipped.id,!equipped.hidden)).disabled=!equipped.id;
      button(actions,'remove',l('卸下','Remove'),()=>commit(undefined)).disabled=!equipped.id;
    }
    if(!human){
      const row=add(control,'div','','ks-faces');
      for(const id of Object.keys(faces) as Mood[]){
        const b=button(row,'mood-'+id,tx(faces[id]),()=>{
          this.mood=this.mood===id?undefined:id;
          row.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el===b&&!!this.mood)));
        },id===this.mood);
      }
    }
    const bar=add(control,'footer');
    button(bar,'mode',this.photo?l('装扮','Wardrobe'):l('合影','Photo'),()=>{this.photo=!this.photo;this.refresh();});
    if(this.photo){
      button(bar,'stamp',l('印章','Stamp'),()=>{this.stamp=!this.stamp;this.refresh();},this.stamp);
      button(bar,'clean',l('隐藏界面','Hide UI'),()=>d.setAttribute('data-clean',''));
      button(bar,'save',this.busy?l('保存中','Saving'):l('保存 PNG','Save PNG'),()=>{
        this.busy=this.snap=true;this.refresh();
      }).disabled=this.busy;
    }else add(bar,'small',l('拖动转镜 · 合影只展示已戴饰品','Drag to turn · Only worn items appear in photos'));
  }
}
