import {celebrate,warmFairy} from '../../../audio/fairy';
// Fictional residents of the palace. Only story milestones are persisted.
import {tx,L} from '../../../i18n/locale';
import type {LifeData} from '../../../life/state';
import type {Interactable} from '../../../zones/types';
import type {MapMarker} from '../../people/map';
import {palace,localPoint} from './sites';
import {Score,crew,pressure,melody} from './score';
import {cues,type Cues} from './signals';

const cast=[
  L('守灯人 · 诺拉','Nora · Lamplighter'),
  L('水务师 · 梅','May · Fountain engineer'),
  L('指挥 · 费恩','Finn · Conductor'),
];
const instructions=[
  L('花园港下船，找栈桥右手边的金色菱形。按 F 或点互动，向诺拉接灯。白天也能开始。','From Garden Pier, find the gold diamond on the right. Press F or tap Interact to take Nora’s lantern, even by day.'),
  L('沿中路上台阶，右转找喷泉前的梅。点阀门或按 1、2、3 调整各路水压。每次升一档，三档后回一档。调成 2、1、3。','Climb the central steps and turn right to May by the fountain. Tap a valve or press 1, 2 or 3 to raise it. Each wraps from 3 to 1. Set them to 2, 1, 3.'),
  L('回中路穿过大拱门，在管风琴前找费恩。按 2、1、3、2、3 或点琴键，错音从头再弹。最后按回车或点「举棒开演」。','Return to the main path and pass the arch. Find Finn by the organ. Play 2, 1, 3, 2, 3 by key or tap. A wrong note resets the phrase. Press Enter or tap “Conduct” to begin.'),
  L('夜曲是可选支线，首演得 12 贝壳。完成的环节自动保存，关闭后找同一人继续。可向费恩申请复演。','The nocturne is optional. Earn 12 shells on the first show. Completed stages are saved. Talk again to continue, or visit Finn for an encore.'),
];

export class Nocturne {
  private score:Score;
  private signal:Cues;
  private dialog=document.createElement('dialog');
  private help=false;
  private who=0;
  private lastBeat=-1;
  private playing=0;
  private orchestra=false;
  readonly spots:Interactable[];
  constructor(ctx:object,life:LifeData,save:()=>void,private lock:(open:boolean)=>void,
              private bell:(tone:number)=>void,private toast:(text:string)=>void){
    this.signal=cues(ctx);
    this.score=new Score(life,save);
    this.spots=crew.map(([x,y,z],i)=>({
      id:'nocturne-'+i,position:localPoint(palace,x,y,z),radius:3.9,
      prompt:()=>({title:tx(cast[i]),sub:tx(L('F · 交谈  /  花园夜曲','F · Talk  /  Garden Nocturne'))}),
      act:()=>this.talk(i),
    }));
    const d=this.dialog;
    d.className='palace-dialog';
    d.style.cssText='position:fixed;inset:auto 0 max(3vh,12px);margin:0 auto;width:min(490px,92vw);max-height:85dvh;box-sizing:border-box;border:1px solid #c3a261;border-radius:18px;padding:18px 20px;color:#fff3db;background:linear-gradient(135deg,#143341fa,#0d1c2afb);font:15px/1.62 system-ui;box-shadow:0 16px 64px #05172488;text-align:left;overflow:auto';
    d.oncancel=e=>{e.preventDefault();this.close();};
    d.addEventListener('keydown',e=>{
      if(e.code==='Tab')return;
      e.stopPropagation();
      if(e.code==='Space'||e.code==='Enter'&&e.target instanceof HTMLButtonElement)return;
      e.preventDefault();
      if(e.repeat)return;
      if(e.code==='F1')this.toggleHelp();
      else if(e.code==='Escape')this.close();
      else if(!this.help){
        const n=Number(e.key);
        if(n>=1&&n<=3)this.play(n);
        else if(e.key==='Enter')d.querySelector<HTMLButtonElement>('[data-main]')?.click();
      }
    });
  }
  markers():MapMarker[]{
    return this.spots.map((s,i)=>({id:s.id,label:tx(cast[i]),position:s.position,kind:'activity',island:palace,radius:s.radius,
      detail:tx(instructions[i])}));
  }
  get open(){return this.dialog.open;}
  toggleHelp(){this.help=!this.help;this.draw();}
  private talk(i:number){
    warmFairy('nocturne');
    if(this.open)return;
    this.lock(true);this.help=false;this.who=i;
    document.body.append(this.dialog);
    this.dialog.showModal();this.draw();
  }
  private close(){
    this.dialog.close();this.dialog.remove();this.lock(false);
  }
  private play(n:number){
    const s=this.score;
    if(this.who===1&&s.step===1){
      s.turn(n-1);this.bell(s.valves[n-1]);
    }else if(this.who===2&&s.step>=2&&s.notes<melody.length){
      s.play(n);this.bell(n-1);this.signal.hit=s.missed?0:.61;
    }else return;
    this.draw();
  }
  private conduct(){
    const amount=this.score.conduct();
    if(amount===undefined)return;
    this.orchestra=celebrate('nocturne',()=>{this.orchestra=false;});this.playing=9;this.lastBeat=-1;this.close();
    this.toast(amount?tx(L('花园夜曲 · 首演成功  ＋12 贝壳','Garden Nocturne · Debut  +12 shells')):
      tx(L('花园夜曲 · 返场','Garden Nocturne · Encore')));
  }
  private draw(){
    const d=this.dialog,s=this.score,i=this.who;
    d.replaceChildren();
    const row=(parent:HTMLElement=d)=>{
      const el=document.createElement('div');el.style.cssText='display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap';
      parent.append(el);return el;
    };
    const line=(text:string,color='#e6e8df',parent:HTMLElement=d)=>{
      const p=document.createElement('div');p.textContent=text;p.style.cssText='margin:9px 0;color:'+color;
      parent.append(p);return p;
    };
    const button=(el:HTMLElement,name:string,fn:()=>void,main=false)=>{
      const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;
      b.style.cssText='font:600 14px system-ui;cursor:pointer;min-height:42px;padding:8px 12px;border-radius:10px;border:1px solid #e0c18666;'+
        (main?'background:#efcf90;color:#102a37;flex:1':'color:#f9edd8;background:#ffffff0d');
      if(main)b.dataset.main='';
      el.append(b);return b;
    };
    const top=row();
    line('✧  '+tx(L('花园夜曲','Garden Nocturne'))+'   /   '+(i+1)+' · 3','#ffdc96',top).style.fontWeight='700';
    button(top,this.help?tx(L('返回','Back')):tx(L('F1 帮助','F1 Help')),()=>this.toggleHelp());
    button(top,tx(L('离开','Leave')),()=>this.close());
    if(this.help)instructions.forEach(v=>line(tx(v)));
    else{
      line(tx(cast[i]),'#a7dedb').style.fontSize='18px';
      if(i>s.step)line(tx(instructions[s.step]));
      else if(i===0&&s.step===0){
        line(tx(L('风把谱页吹进了池子。你愿意提着这盏灯，帮梅从水声里找回旋律吗？','The wind took our score into the pool. Will you carry this light to May and listen for the lost tune?')));
        button(row(),tx(L('接过提灯','Take the lantern')),()=>{s.accept();this.bell(3);this.draw();},true);
      }else if(i===1&&s.step===1){
        line(tx(L('听，主泉要两拍，回流留一拍，花洒要三拍。试着转一转阀门。','Two beats for the plume, one for the return, three for the spray. Try turning the valves.')));
        const r=row();
        [L('主泉','Plume'),L('回流','Return'),L('花洒','Spray')].forEach((v,k)=>{
          const b=button(r,(k+1)+' · '+tx(v),()=>this.play(k+1));
          b.style.flex='1';line('▮'.repeat(s.valves[k])+'▯'.repeat(3-s.valves[k]),s.valves[k]===pressure[k]?'#7ee8cf':'#ffd094',b);
        });
      }else if(i===2){
        line(s.missed?tx(L('再听一次，从第二键起。','Try again, starting on key two.')):
          tx(L('把池水的三拍弹出来，再补上两声回响。','Play the three fountain beats, then their two echoes.')));
        const r=row();
        melody.forEach((n,k)=>{
          const p=line(String(n),k<s.notes?'#7ce3c7':k===s.notes?'#ffdb92':'#a0abb3',r);
          p.style.cssText+=';font:600 23px Georgia;text-align:center;flex:1;border-bottom:2px solid currentColor';
        });
        if(s.notes===melody.length)button(row(),tx(L('举棒开演','Conduct')),()=>this.conduct(),true);
        else{
          const keys=row();
          for(const n of [1,2,3])button(keys,'♫   '+n,()=>this.play(n)).style.flex='1';
        }
      }else{
        line(i===0?tx(L('提灯会照出下一个金色标记。','Look for the next gold diamond.')):
          tx(L('水压稳了！把这三拍带给费恩吧。','Steady at last! Take the three beats to Finn.')));
        line(tx(instructions[Math.min(s.step,3)]),'#ffe2a9');
      }
    }
    d.scrollTop=0;d.focus({preventScroll:true});
  }
  update(dt:number){
    const s=this.score,q=this.signal;
    if(q.step===s.step&&!q.hit&&!q.show&&this.playing===0&&s.step===0)return;
    q.step=s.step;
    q.hit=Math.max(0,q.hit-dt*1.72);
    this.playing=Math.max(0,this.playing-dt);
    q.show=this.playing;
    if(this.playing>0){
      const beat=Math.floor((9-this.playing)*2);
      if(beat!==this.lastBeat){this.lastBeat=beat;if(!this.orchestra)this.bell([1,0,2,1,2,3,4,2,0][beat%9]);}
    }
    q.music.value=Math.max(q.hit,Math.min(1,this.playing)*(.68+.32*Math.cos(this.playing*12.566)));
    for(let i=0;i<3;i++){
      const target=s.step===1?.27+.37*s.valves[i]:1;
      q.jets.value.setComponent(i,towards(q.jets.value.getComponent(i),target,dt));
    }
  }
}

function towards(v:number,target:number,dt:number){return v+(target-v)*(1-Math.exp(-5*dt));}
