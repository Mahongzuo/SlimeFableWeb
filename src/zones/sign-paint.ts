import {fitFont,SANS,SERIF} from '../home/paper';

/** Ink, distant ridge, foreground, gilt, roof and roof highlight. */
const paints = {
  river: ['#103848','#326477','#42938f','#ffcc70',0x215861,0x549d9a],
  lake:  ['#153858','#41698b','#5ca19f','#ffd48d',0x284468,0x5f8eb7],
  grove: ['#183d36','#436b54','#759456','#f5d182',0x254838,0x678e68],
  field: ['#652e23','#995335','#d48a3e','#ffdb72',0x86402c,0xcc7244],
  park:  ['#144c4c','#387573','#80aa69','#ffdc86',0x226566,0x65a899],
  court: ['#233557','#465981','#6784a0','#ffc365',0x364c75,0x7491ae],
  town:  ['#492b40','#80434c','#b2674c','#ffd583',0x572d3e,0xab5f51],
} as const;
export type DistrictInk=keyof typeof paints;
export const signPalette=(key:DistrictInk)=>paints[key];
export function districtInk(title:string):DistrictInk {
  if (/球|游泳|运动/.test(title)) return 'court';
  if (/收购|种子|农场/.test(title)) return 'field';
  if (/风车/.test(title)) return 'park';
  if (/镜湖|听水石|枕木湾/.test(title)) return 'lake';
  if (/林|松果/.test(title)) return 'grove';
  return 'river';
}

type Brush=CanvasRenderingContext2D;
function randomSequence(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

/** Paint both the design and the fine inlay in one surface. Coordinates are in design pixels. */
export function paintWaymark(c:Brush,title:string,sub:string,key:DistrictInk,seed=17){
  const [ink,haze,near,gold]=paints[key];
  // Text-only canvas renderers can still show the destination and action.
  if(typeof Path2D==='undefined'){
    const w=c.canvas?.width||1024,h=c.canvas?.height||512;
    c.save();c.fillStyle=ink;c.fillRect(0,0,w,h);
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff4d6';
    fitFont(c,title,h*.36,800,SANS,w*.91);c.fillText(title,w/2,h*(sub?.38:.50));
    if(sub){c.fillStyle=gold;fitFont(c,sub,h*.2,700,SANS,w*.9);c.fillText(sub,w/2,h*.73);}
    c.restore();return;
  }
  const w=1024,h=w*c.canvas.height/c.canvas.width, small=h<375,rand=randomSequence(seed);
  const shape=(path:string,color:string)=>{c.fillStyle=color;c.fill(new Path2D(path))};
  const dot=(x:number,y:number,r:number,color:string)=>{
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  };
  const line=(path:string,color:string,width:number)=>{
    c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path));
  };
  const box=(x:number,y:number,dx:number,dy:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,dx,dy)};
  const gradient=(a:string,b:string)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,a);g.addColorStop(1,b);return g;
  };
  c.save(); c.scale(c.canvas.width/w,c.canvas.width/w);
  c.fillStyle=gradient('#996139','#452718');c.fillRect(0,0,w,h);
  c.lineJoin=c.lineCap='round';
  for(let j=0;j<125;j++){
    const x=rand()*w,y=rand()*h;
    line(`M${x} ${y} q80 ${rand()*8-4} 200 0`,j%3?'#200c0a46':'#ffcb7555',rand()*2+.4);
  }
  const d=small?11:19;
  function frame(p:number,r:number) {
    c.beginPath(); c.moveTo(p+r,p);c.lineTo(w-p-r,p);
    c.arc(w-p,p,r,Math.PI,Math.PI/2,true);c.lineTo(w-p,h-p-r);
    c.arc(w-p,h-p,r,-Math.PI/2,-Math.PI,true);c.lineTo(p+r,h-p);
    c.arc(p,h-p,r,0,-Math.PI/2,true);c.lineTo(p,p+r);
    c.arc(p,p,r,Math.PI/2,0,true);c.closePath();
  }
  c.save();frame(d,small?15:25);c.clip();
  c.fillStyle=gradient(ink,haze);c.fillRect(0,0,w,h);
  const glow=c.createRadialGradient(842,h*.65,0,842,h*.65,380);
  glow.addColorStop(0,'#ffbd5550');glow.addColorStop(1,'#ffda7900');
  c.fillStyle=glow;c.fillRect(0,0,w,h);
  c.save(); c.translate(0,h);c.scale(1,small?.52:1);
  const river=key==='lake'||key==='river';
  dot(849,-154,51,gold);dot(849,-154,42,'#ffe9ad');
  for(const [x,y] of [[757,-218],[692,-202],[920,-243],[914,-173],[116,-168],[175,-151]]){
    line(`M${x} ${y} h54 m9 0 h18`,'#ffe2a684',4);
  }
  for(let i=0;i<3;i++){
    c.beginPath();c.moveTo(0,0);
    for(let x=0;x<=w+8;x+=8) {
      const edge=Math.pow(Math.abs(x-512)/512,2);
      const ridge=27*Math.sin(x*.017+2*i)+12*Math.sin(x*.049+i)+5*rand();
      c.lineTo(x,-110+i*24-edge*(120+ridge-i*38)-ridge*.43);
    }
    c.lineTo(w,0);c.closePath();
    c.fillStyle=[haze,near,ink][i];c.globalAlpha=[.74,.72,.93][i];c.fill();
  }
  c.globalAlpha=1;
  if (river) {
    box(0,-97,w,97,near);
    for(let i=0;i<80;i++){
      const x=rand()*1024,y=-96+rand()*70;
      box(x,y,6+rand()*67,1+rand()*3,Math.abs(x-842)<77?'#ffdb87ae':i%3?'#ffffff49':ink+'85');
    }
    shape('M655 -93 Q707 -78 787 -96 L766 -77 L680 -77 Z',ink);
    line('M719 -86 V-175',ink,5);
    shape('M711 -163 L711 -103 L669 -103 Q701 -137 711 -163 M725 -174 Q760 -140 762 -106 L725 -106Z','#fff1bc');
    for(let i=0;i<28;i++){
      const x=30+rand()*145;
      line(`M${x} -24 q${rand()*55-24} -68 ${rand()*88-42} ${-92-rand()*110}`,i%2?ink:gold,3+rand()*3);
    }
  } else if(key==='field'||key==='park'){
    for(let i=0;i<4;i++)line(`M1020 ${-105+i*20} Q780 ${-118+i*24} 592 ${-33+i*13}`,gold,4);
    shape('M119 -59 L137 -206 L169 -206 L188 -59Z',ink);
    shape('M118 -196 L154 -241 L191 -196Z',gold);
    box(147,-146,14,25,gold);
    c.save();c.translate(154,-193);c.rotate(.43);
    for(let i=0;i<4;i++){shape('M-3 0 L-3 -89 L19 -86 L8 -20 L2 -20 L2 0Z','#ffeaac');c.rotate(Math.PI/2);}
    dot(0,0,9,ink);c.restore();
  } else if(key==='grove'){
    for(const [x,y] of [[56,195],[105,270],[167,172],[211,148],[821,128],[906,203],[971,272]]) {
      c.save();c.translate(x,-45);c.scale(y/205,y/205);
      box(-4,-155,8,156,ink);
      for(let i=0;i<4;i++){
        const k=25+i*10,v=-204+i*34;
        shape(`M0 ${v} Q${k*.58} ${v+46} ${k} ${v+60} Q0 ${v+74} ${-k} ${v+60}Q${-k*.58} ${v+46} 0 ${v}`,ink);
      }
      c.restore();
    }
  } else if(key==='court'){
    for(let i=0;i<3;i++)line(`M15 ${-119+i*21} Q234 ${-22+i*21} 514 ${-69+i*21} T1010 ${-82+i*21}`,gold,5);
    for(const x of [110,166,222]){
      const y=-230+x*.29;line(`M${x} -78 V${y}`,'#ffecd0',4);
      shape(`M${x} ${y}l48 15 -48 16Z`,x===166?'#fd9677':gold);
    }
  } else {
    for(let i=0;i<30;i++){
      const x=i*36,h0=52+rand()*110;
      box(x,-h0,32,h0,ink);for(let j=0;j<4;j++)if(rand()<.65)box(x+7+j%2*12,-h0+8+Math.floor(j/2)*14,6,8,gold);
    }
  }
  c.restore();
  for(let i=0;i<950;i++)dot(20+rand()*984,rand()*h,rand()*1.4,'#ffe9aa25');
  c.restore();
  frame(d,small?15:25);c.strokeStyle='#311f1b';c.lineWidth=10;c.stroke();
  c.strokeStyle=gold;c.lineWidth=4;c.stroke();frame(d+9,small?11:18);c.lineWidth=1.7;c.stroke();
  for(const x of [d,w-d])for(const y of [d,h-d]){
    const r=small?6:10;dot(x,y,r+2,'#492719');dot(x,y,r,'#c9944d');dot(x-2,y-2,r*.67,'#ffe5a1');
  }
  // Reserved quiet area under the title. Keep long English names inside the cartouche.
  c.textAlign='center';c.textBaseline='middle';
  const latin=!/[一-龥]/.test(title);
  const y=small?h*.445:sub?h*.354:h*.408;
  const titleSize=small?100:sub?128:156;
  const spacing=latin?1.6:Math.max(3,Math.min(26,100/title.length));
  c.letterSpacing=spacing+'px';
  fitFont(c,title,titleSize,800,latin?SANS:SERIF,small?832:814);
  c.lineWidth=7;c.strokeStyle=ink;c.strokeText(title,w/2,y+2);
  c.fillStyle='#fff4d6';c.fillText(title,w/2,y);
  if(sub){
    c.letterSpacing='1px';fitFont(c,sub,62,700,SANS,566);
    const half=c.measureText(sub).width/2;
    c.strokeStyle=ink;c.lineWidth=8;c.strokeText(sub,512,h*.61);
    c.fillStyle='#ffe09b';c.fillText(sub,512,h*.61);
    for(const m of [-1,1])dot(512+m*(half+26),h*.61,5,gold);
  }
  c.restore();
}
