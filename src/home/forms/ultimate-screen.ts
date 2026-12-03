import {shotCues,shotTime,type FormId} from './moves';
import {FLOROLO_MOVES} from './vendor/florolo-combat.js';
import {spells} from './vendor/guardian-combat.js';

export interface UltimateCast {form:FormId;elapsed:number;duration:number}
type Ink=CanvasRenderingContext2D;
const tau=Math.PI*2;
const limit=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(x:number)=>{const u=limit(x);return u*u*(3-2*u);};
const cuts=shotCues.filter(cue=>cue[1]==='cut').map(cue=>cue[0]);
const strikes=[.64,.96,1.36].map(delay=>spells.ultimate.wind+delay);
const notes:number[]=FLOROLO_MOVES.ultimate.beats;

function rim(c:Ink,w:number,h:number,color:string,opacity:number){
  c.save();c.globalAlpha*=opacity;
  const shade=c.createLinearGradient(0,0,w,0);
  shade.addColorStop(0,color);shade.addColorStop(.24,'transparent');
  shade.addColorStop(.76,'transparent');shade.addColorStop(1,color);
  c.fillStyle=shade;c.fillRect(0,0,w,h);c.restore();
}

// A tapered, double-edged stroke makes the four off-axis cuts legible against snow or forest.
function blade(c:Ink,length:number,width:number){
  c.fillStyle='#231b41';c.beginPath();c.moveTo(0,0);c.lineTo(length*.28,-width);
  c.lineTo(length,0);c.lineTo(length*.2,width*.68);c.closePath();c.fill();
  c.fillStyle='#9efdf6';c.beginPath();c.moveTo(0,0);c.lineTo(length*.28,-width*.64);
  c.lineTo(length*.95,0);c.lineTo(length*.29,width*.11);c.fill();
  c.fillStyle='#ffbf68';c.beginPath();c.moveTo(length*.23,width*.57);
  c.lineTo(length*.46,width*.30);c.lineTo(length*.86,width*.12);c.fill();
}

function prism(c:Ink,w:number,h:number,t:number,quiet:boolean){
  const film=shotTime(t),breakout=limit((film-8.5)/2.6);
  rim(c,w,h,'#252345',.56);
  for(let side=0;side<2;side++){
    c.save();if(side){c.translate(w,h);c.rotate(Math.PI);}
    const span=Math.min(w*.28,292),wind=quiet?1:smooth(film/1.5);
    c.translate(-8,h*.11);c.rotate(-.11);
    c.strokeStyle='#bbe8f2';c.lineWidth=1.4;
    for(let i=0;i<3;i++){
      const x=span*(.5+i*.15)*wind;
      c.beginPath();c.moveTo(-5,11+i*5);c.lineTo(x*.56,11+i*5);c.lineTo(x,-12-i*4);c.stroke();
    }
    if(film<5.67){
      c.globalAlpha*=.68*wind;c.translate(-10,63);c.rotate(-.31);
      blade(c,span*(quiet?.85:.50+.50*smooth(film/2.94)),6.5);
    }
    c.restore();
  }
  for(let i=0;i<cuts.length;i++){
    const age=film-cuts[i];
    if(age<0||age>1.5)continue;
    c.save();c.globalAlpha*=quiet?.54:.92*(1-smooth(age/1.5));
    if(i%2){c.translate(w,0);c.scale(-1,1);}
    c.translate(-14,h*(.66-(i%2)*.18+i*.048));
    c.rotate(-.58+i*.045);
    blade(c,Math.min(w*.40,440)*(quiet?1:.72+.28*smooth(age/.15)),8+i*.9);
    c.translate(11,9);blade(c,Math.min(w*.19,210),2);
    c.restore();
  }
  // Five facets assemble into each side of the glass clock rim and pull away at the fracture.
  const seal=smooth((film-2.54)/.54)*(1-smooth((film-9.72)/1.72));
  if(seal>0){
    for(let side=0;side<2;side++)for(let i=0;i<5;i++){
      const gap=quiet?0:breakout,angle=-.76+i*.32;
      c.save();if(side){c.translate(w,0);c.scale(-1,1);}
      c.translate(-w*.19-w*.08*gap,h*.47+(i-2)*gap*15);
      c.scale(Math.min(w*.30,350),Math.min(h*.43,327));c.rotate(angle+(i-2)*gap*.14);
      c.globalAlpha*=seal*.8;c.fillStyle=i%2?'#565e8e':'#406476';
      c.beginPath();c.moveTo(.92,-.14);c.lineTo(1,-.135);c.lineTo(.985,.12);
      c.lineTo(.91,.153);c.lineTo(.94,.037);c.closePath();c.fill();
      c.strokeStyle='#c7f8f2';c.lineWidth=.006;c.stroke();
      c.strokeStyle='#f7bd73';c.lineWidth=.012;c.beginPath();c.moveTo(.92,0);c.lineTo(.966,0);c.stroke();c.restore();
    }
  }
  // Cut-glass fragments first sit in the corners like a cracked bell, then fly apart.
  for(let i=0;i<22;i++){
    const side=i%2,x=((i*37)%97)/97,y=((i*61)%101)/101;
    const spread=quiet?0:breakout,scale=3+(i%5)*1.7;
    c.save();c.globalAlpha*=(.35+.48*(1-breakout))*(quiet?1:smooth(film/.9));
    c.translate(side?w-(.025+x*.105)*w:(.025+x*.105)*w,(.12+y*.71)*h+(y-.5)*spread*135);
    c.rotate(x*2+(side?-1:1)*spread*1.8);
    c.fillStyle=i%3===0?'#ffe1a5':'#b6fafa';c.beginPath();c.moveTo(-scale,-scale*.52);
    c.lineTo(scale*.38,-scale*2.5);c.lineTo(scale,scale*.58);c.lineTo(-scale*.58,scale);c.fill();c.restore();
  }
}

function bell(c:Ink,width:number,height:number){
  const metal=c.createLinearGradient(0,0,width,0);
  metal.addColorStop(0,'#4a3129');metal.addColorStop(.46,'#bb8844');metal.addColorStop(.75,'#775030');metal.addColorStop(1,'#f7d883');
  c.fillStyle=metal;c.strokeStyle='#ffe6a0';c.lineWidth=2.2;
  c.beginPath();c.moveTo(-8,0);c.bezierCurveTo(width*.62,0,width*.58,height*.18,width*.62,height*.41);
  c.bezierCurveTo(width*.67,height*.65,width*.70,height*.82,width,height*.86);
  c.lineTo(width*1.02,height*.90);c.quadraticCurveTo(width*.83,height*.98,-8,height);c.closePath();c.fill();c.stroke();
  c.lineWidth=1.5;
  for(const v of [.19,.25,.72,.78,.89]){
    const band=v>.8?1:v>.7?.78:.60;
    c.beginPath();c.moveTo(0,height*v);c.quadraticCurveTo(width*band*.48,height*(v+.015),width*band,height*(v-.025));c.stroke();
  }
  c.strokeStyle='#edc880';
  for(let k=0;k<3;k++)for(let j=0;j<2;j++){
    const x=width*(.20+j*.24),y=height*(.35+k*.11),r=Math.max(2,width*.046);
    c.beginPath();c.moveTo(x-r,y);c.lineTo(x,y-r*1.5);c.lineTo(x+r,y);c.lineTo(x,y+r*1.5);c.closePath();c.stroke();
  }
}

function chimes(c:Ink,w:number,h:number,t:number,quiet:boolean){
  const wind=quiet?1:smooth(t/spells.ultimate.wind);
  rim(c,w,h,'#563725',.59);
  for(let side=0;side<2;side++){
    c.save();
    if(side){c.translate(w,0);c.scale(-1,1);}
    const breadth=Math.min(w*.115,115);
    c.translate((-1+wind)*breadth*.72,h*.22);
    c.rotate(quiet?0:-.09*(1-wind));
    c.globalAlpha*=.8;bell(c,breadth,Math.min(h*.52,360));c.restore();
  }
  for(let i=0;i<strikes.length;i++){
    const age=t-strikes[i];if(age<0||age>.64)continue;
    const s=quiet?.28:smooth(age/.64);
    c.save();c.globalAlpha*=(quiet?.48:1-s*.83);
    const rx=w*(.49+s*.11),ry=h*(.34+s*.14);
    for(let side=0;side<2;side++){
      const mid=side*Math.PI;
      c.strokeStyle='#76502d';c.lineWidth=6;
      c.beginPath();c.ellipse(w*.5,h*.49,rx,ry,(i-1)*.05,mid-.86,mid+.86);c.stroke();
      c.strokeStyle='#ffedaa';c.lineWidth=2.8;c.stroke();
      c.strokeStyle='#fff4ce';c.lineWidth=1;c.beginPath();
      c.ellipse(w*.5,h*.49,rx*.986,ry*.975,(i-1)*.05,mid-.83,mid+.83);c.stroke();
    }
    c.restore();
  }
}

function petal(c:Ink,size:number,rotation:number){
  c.save();c.rotate(rotation);c.scale(size,size);
  c.fillStyle='#fd9ab1';c.strokeStyle='#7e284b';c.lineWidth=.11;
  c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-.76,.41,-.75,-.66,-.31,-.96);
  c.quadraticCurveTo(-.14,-.93,0,-.68);c.quadraticCurveTo(.18,-1.04,.42,-.91);
  c.bezierCurveTo(.78,-.43,.55,.45,0,1);c.fill();c.stroke();c.restore();
}

function aria(c:Ink,w:number,h:number,t:number,quiet:boolean){
  rim(c,w,h,'#401f3b',.56);
  const moon=Math.min(w*.068,66),moonX=w*.121,moonY=h*.19;
  c.save();c.translate(moonX,moonY);c.rotate(-.42);
  c.fillStyle='#dd496e';c.strokeStyle='#ffd5d1';c.lineWidth=1.5;
  c.beginPath();c.moveTo(moon*.48,-moon*.96);
  c.bezierCurveTo(-moon*1.35,-moon*1.15,-moon*1.35,moon*.96,moon*.24,moon);
  c.bezierCurveTo(-moon*.56,moon*.57,-moon*.48,-moon*.71,moon*.48,-moon*.96);c.fill();c.stroke();
  c.strokeStyle='#f6b0b2';c.lineWidth=.9;c.beginPath();c.arc(0,0,moon*1.17,.49,4.72);c.stroke();c.restore();
  for(let side=0;side<2;side++){
    c.save();if(side){c.translate(w,h);c.rotate(Math.PI);}
    const width=Math.min(w*.33,390),top=h*.20;c.translate(0,top);
    c.strokeStyle='#ffe3cc';c.lineWidth=1.25;
    for(let lane=0;lane<5;lane++){
      const y=lane*4.4;c.beginPath();c.moveTo(-6,56+y);
      c.bezierCurveTo(width*.34,59+y,width*.43,-41+y,width,-50+y);c.stroke();
    }
    for(let i=0;i<notes.length;i++){
      const age=t-notes[i];if(age<0)continue;
      const strength=quiet?.62:.48+.5*(1-smooth(age/.43));
      c.save();c.globalAlpha*=strength;
      const x=width*(.13+i*.16),y=53-103*smooth((x/width-.14)/.7)+(i%3)*4.4;
      c.translate(x,y);c.fillStyle='#ffcad0';c.strokeStyle='#882f51';c.lineWidth=1;
      c.beginPath();c.ellipse(0,0,4.9,3,-.38,0,tau);c.fill();c.stroke();
      c.beginPath();c.moveTo(4,-1);c.lineTo(4,-14);c.stroke();c.restore();
    }
    c.restore();
  }
  for(let i=0;i<20;i++){
    const launch=notes[i%notes.length],age=t-launch;
    if(age<0||age>1.05)continue;
    const u=quiet?.34:age,x=(i*31%91)/91,side=i%2;
    c.save();c.globalAlpha*=(quiet?.7:1-smooth(age/1.05));
    const edge=Math.min(w*.24,242)*(.12+.8*x+.13*u);
    c.translate(side?w-edge:edge,h*(.20+(i*13%59)/100)-u*(36+26*x));
    petal(c,3.7+(i%4)*1.2,x*5+(quiet?0:u*2));c.restore();
  }
}

/** Render only on combat samples. Paused/slow simulation, seeking and orientation changes use the same clock. */
export class UltimateScreen {
  private canvas?:HTMLCanvasElement;
  private ctx?:Ink|null;
  private readonly motion=matchMedia('(prefers-reduced-motion:reduce)');
  private sample=-1;
  private form?:FormId;
  constructor(private readonly sceneCanvas:HTMLCanvasElement){}
  update(cast:UltimateCast|null){
    if(!cast||cast.elapsed>=cast.duration){
      if(this.form&&this.canvas){
        this.canvas.hidden=true;
        this.canvas.width=1;this.canvas.height=1;
      }
      this.form=undefined;return;
    }
    if(!this.canvas){
      this.canvas=document.createElement('canvas');this.canvas.className='form-ultimate-screen';
      this.canvas.setAttribute('aria-hidden','true');this.sceneCanvas.after(this.canvas);
      this.ctx=this.canvas.getContext('2d');
    }
    const canvas=this.canvas,c=this.ctx;if(!c)return;
    const cssW=innerWidth,cssH=innerHeight,ratio=Math.min(devicePixelRatio||1,1.5,Math.sqrt(1_040_000/(cssW*cssH)));
    const width=Math.max(1,Math.round(cssW*ratio)),height=Math.max(1,Math.round(cssH*ratio));
    const sample=Math.floor(Math.max(0,cast.elapsed)*48),resized=canvas.width!==width||canvas.height!==height;
    if(!resized&&this.form===cast.form&&this.sample===sample)return;
    if(resized){canvas.width=width;canvas.height=height;}
    this.form=cast.form;this.sample=sample;canvas.hidden=false;
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,width,height);
    const scale=Math.min(width,height)/720,w=width/scale,h=height/scale,t=cast.elapsed;
    c.setTransform(scale,0,0,scale,0,0);
    c.globalAlpha=smooth(t/.22)*smooth((cast.duration-t)/.46);
    if(cast.form==='phoebe')prism(c,w,h,t,this.motion.matches);
    else if(cast.form==='guardian')chimes(c,w,h,t,this.motion.matches);
    else aria(c,w,h,t,this.motion.matches);
  }
  dispose(){this.canvas?.remove();}
}
