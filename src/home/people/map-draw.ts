import {drawIsles} from '../islands/glass/chart';
import {isGlass} from '../islands/glass/sites';
import type {Vec} from '../../slime/types';
import {PATHS} from '../../world/map';
import bounds from './map-bounds.json';
import {tx} from '../../i18n/locale';
import {centres,regionNames,type MapRegion,type MapMarker} from './locations';

type Camera={x:number;z:number;scale:number};
export const mapPictures:Record<import('./locations').OuterId|'home',string>={
  home:new URL('./map-home.webp',import.meta.url).href,
  atlantis:new URL('./map-atlantis.webp',import.meta.url).href,
  'four-harbors':new URL('./map-four-harbors.webp',import.meta.url).href,
  cangque:new URL('./map-cangque.webp',import.meta.url).href,
};
const glyph={unknown:'?',known:'✓',companion:'♥',animal:'♧',activity:'★',travel:'⚓',landmark:'◆'};
function symbol(g:CanvasRenderingContext2D,m:MapMarker,x:number,y:number,size:number){
  g.save();g.translate(x,y);g.scale(size,size);g.lineWidth=1.45;g.lineCap='round';g.lineJoin='round';
  g.strokeStyle=g.fillStyle='#fff6dc';g.beginPath();
  if(m.portrait && picture(m.portrait,m.portrait).naturalWidth){
    const image=picture(m.portrait,m.portrait),side=Math.min(image.naturalWidth,image.naturalHeight);
    g.arc(0,0,7,0,Math.PI*2);g.clip();
    g.drawImage(image,(image.naturalWidth-side)/2,0,side,side,-7,-7,14,14);
  }else if(m.kind==='animal'){
    g.ellipse(0,2.4,3,2.2,0,0,Math.PI*2);
    for(const [a,b] of [[-3,-.7],[0,-2.8],[3,-.7]]){g.moveTo(a+1.25,b);g.arc(a,b,1.25,0,Math.PI*2);}g.fill();
  }else if(m.id==='park-swing'){
    g.moveTo(-4.5,-4.5);g.lineTo(4.5,-4.5);g.moveTo(-3,-4.2);g.lineTo(-2,3);g.lineTo(2,3);g.lineTo(3,-4.2);g.stroke();
  }else if(m.id==='park-mushrooms'){
    g.moveTo(-5,0);g.quadraticCurveTo(0,-9.5,5,0);g.closePath();g.fill();g.fillRect(-1,0,2,4.8);
  }else if(m.id.startsWith('fish-')||/钓|垂/.test(m.label)){
    g.moveTo(-2.9,0);g.bezierCurveTo(-1,-4.2,2,-4.2,5,0);g.bezierCurveTo(2,4.2,-1,4.2,-2.9,0);g.lineTo(-5,-2.5);g.lineTo(-5,2.5);g.closePath();g.stroke();
  }else if(m.id==='sports-swim'){
    g.arc(2,-2.8,1.1,0,Math.PI*2);g.fill();g.beginPath();g.moveTo(-4.5,0);g.lineTo(-1.3,-2.5);g.lineTo(2,0);
    g.moveTo(-5,2.8);g.quadraticCurveTo(-3.6,1.2,-2.4,2.8);g.quadraticCurveTo(-1,4,0,2.8);g.quadraticCurveTo(1.4,1.2,2.6,2.8);g.quadraticCurveTo(3.8,4,5,2.8);g.stroke();
  }else if(m.id==='sports-tennis'||m.id==='sports-badminton'){
    g.ellipse(1.4,-1.4,2.8,3.8,.65,0,Math.PI*2);g.moveTo(-.6,1.3);g.lineTo(-4.4,5);g.stroke();
  }else if(m.id==='sports-basketball'||m.id==='sports-football'){
    g.arc(0,0,4.6,0,Math.PI*2);g.stroke();g.beginPath();
    if(m.id==='sports-basketball'){g.moveTo(-4.4,0);g.lineTo(4.4,0);g.moveTo(0,-4.4);g.bezierCurveTo(3,-2,3,2,0,4.4);g.moveTo(-2.2,-4);g.bezierCurveTo(-.5,-2,-.5,2,-2.2,4);}
    else{for(let i=0;i<=5;i++){const angle=(i/5-.25)*Math.PI*2,px=2*Math.cos(angle),py=2*Math.sin(angle);if(i===0)g.moveTo(px,py);else g.lineTo(px,py);}g.fill();}g.stroke();
  }else if(m.warp){
    g.beginPath();g.moveTo(0,-5.4);g.lineTo(3.1,-1.2);g.lineTo(2.2,4.6);g.lineTo(-2.2,4.6);g.lineTo(-3.1,-1.2);g.closePath();
    g.fill();g.lineWidth=1.15;g.stroke();
    g.beginPath();g.arc(0,-0.2,4.7,0.15,Math.PI-0.15);g.stroke();
  }else{g.font='bold 13px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(glyph[m.kind],0,.3);}
  g.restore();
}
const ink={unknown:'#68472c',known:'#23625a',companion:'#a74c53',animal:'#496948',activity:'#87552e',travel:'#35697a',landmark:'#605777'};
export interface MapHit {x:number;y:number;marker:MapMarker}
interface DrawOptions {
  region:MapRegion;camera:Camera;markers:MapMarker[];player:Vec;heading:number;route:Vec[];
  selected:string;tracked:string;mini:boolean;
}
const overviews={cangque:new URL('./map-cangque-coast.webp',import.meta.url).href,atlantis:new URL('./map-atlantis-coast.webp',import.meta.url).href,'four-harbors':new URL('./map-four-harbors-coast.webp',import.meta.url).href};
const pictures=new Map<string,HTMLImageElement>();
export let artworkRevision=0;
function picture(key:string,src:string){
  let image=pictures.get(key);
  if(!image){image=new Image();image.onload=()=>{artworkRevision++;};image.src=src;pictures.set(key,image);}
  return image;
}
export function drawMap(canvas:HTMLCanvasElement,opt:DrawOptions):MapHit[]{
  const g=canvas.getContext('2d');if(!g)return [];
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(w<2||h<2)return [];
  const dpr=Math.min(devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  g.setTransform(dpr,0,0,dpr,0,0);
  const {camera:c,mini,region}=opt;
  const at=(x:number,z:number):[number,number]=>[(x-c.x)*c.scale+w/2,(z-c.z)*c.scale+h/2];
  const path=(ps:Vec[],close=false)=>{g.beginPath();ps.forEach(([x,,z],i)=>{const [u,v]=at(x,z);if(i)g.lineTo(u,v);else g.moveTo(u,v);});if(close)g.closePath();};
  const water=g.createLinearGradient(0,0,w,h);water.addColorStop(0,'#accdc2');water.addColorStop(1,'#799fa5');g.fillStyle=water;g.fillRect(0,0,w,h);
  for(const id of Object.keys(overviews) as (keyof typeof overviews)[]){
    if(region!==id&&region!=='sea')continue;
    const key=id+'-coast';
    const img=picture(key,overviews[id]);if(!img.complete||!img.naturalWidth)continue;
    const [ox,oz,width,height]=bounds[id],centre=centres[id],[u,v]=at(ox+centre[0],oz+centre[1]);
    g.drawImage(img,u,v,width*c.scale,height*c.scale);
  }
  drawIsles(g,region,c.scale,at);
  const ids=region==='sea'?['home'] as const:[region];
  for(const id of ids){

    if(isGlass(id))continue;
    const img=picture(id,mapPictures[id]);if(!img.complete||!img.naturalWidth)continue;
    const centre=centres[id],home=id==='home',[x,z]=home?[-300,-140]:[centre[0]-641,centre[1]-641];
    const [u,v]=at(x,z);const dx=(home?640:1282)*c.scale,dy=(home?660:1282)*c.scale;
    if(region==='sea'&&id==='home'){g.save();g.beginPath();g.ellipse(u+dx*.47,v+dy*.47,dx*.41,dy*.42,0,0,Math.PI*2);g.clip();}
    g.drawImage(img,u,v,dx,dy);if(region==='sea'&&id==='home')g.restore();
  }
  const interval=[5,10,25,50,100,250,500,1000,2000].find(k=>k*c.scale>=75)??5000;
  g.strokeStyle='rgba(64,90,81,.13)';g.lineWidth=1;
  const dx=interval*c.scale,[ox,oz]=at(0,0);
  for(let x=((ox%dx)+dx)%dx;x<w;x+=dx){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}
  for(let y=((oz%dx)+dx)%dx;y<h;y+=dx){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}
  if(region==='home'&&c.scale>1){
    for(const road of PATHS){path(road.map(([x,z])=>[x,0,z]));g.lineWidth=Math.max(1,c.scale*2.1);g.strokeStyle='#ccb795';g.lineJoin='round';g.stroke();}
  }
  if(region==='sea'){
    for(const [id,center] of Object.entries(centres)){
  
      const [u,v]=at(...center);g.font='bold '+(mini?8:14)+'px system-ui';g.textAlign='center';g.fillStyle='#314e48';
      g.fillText(tx(regionNames[id as MapRegion]),u,v+18);
    }
  }
  if(opt.route.length>1){
    path(opt.route);g.lineCap='round';g.lineJoin='round';g.lineWidth=mini?3.5:5;g.strokeStyle='rgba(255,248,211,.84)';g.stroke();
    g.lineWidth=mini?1.6:2.6;g.strokeStyle='#2b756d';g.setLineDash([5,4]);g.stroke();g.setLineDash([]);
  }
  const hits:MapHit[]=[];
  const markers=[...opt.markers].sort((a,b)=>Number(!!a.warp)-Number(!!b.warp));
  for(const m of markers){
    if(region==='sea'&&!['travel','companion'].includes(m.kind)||region!=='sea'&&m.island!==region)continue;
    const [u,v]=at(m.position[0],m.position[2]);if(u< -12||v< -12||u>w+12||v>h+12)continue;
    const selected=opt.selected===m.id||opt.tracked===m.id;
    const r=mini?(selected?6:4.5):(selected?12:9.5);
    if(m.searchArea&&selected){
      g.save();g.beginPath();g.arc(u,v,Math.max(r+5,m.searchArea.radius*c.scale),0,2*Math.PI);
      g.fillStyle='rgba(255,210,92,.24)';g.fill();
      g.strokeStyle='#a37322';g.lineWidth=1.5;g.setLineDash([4,3]);g.stroke();g.restore();
    }
    let x=u,y=v;
    // Nearby entrance pins share a street. Spread ties with a small leader on the full map.
    if(!mini)for(let i=0;i<16&&hits.some(p=>Math.hypot(p.x-x,p.y-y)<19);i++){
      x=u+Math.cos(i*2.39)*(8+2*i);y=v+Math.sin(i*2.39)*(8+2*i);
    }
    if(x!==u||y!==v){g.beginPath();g.moveTo(u,v);g.lineTo(x,y);g.lineWidth=1.4;g.strokeStyle='#6f7662';g.stroke();}
    if(m.warp){
      const halo=mini||region==='sea'?(m.warp==='main'?5:3.5):(m.warp==='main'?9:6);
      g.beginPath();g.arc(x,y,r+halo,0,Math.PI*2);
      g.strokeStyle=m.warpLit===false?'rgba(92,104,102,.62)':m.warp==='main'?'rgba(255,206,84,.96)':'rgba(126,244,220,.92)';
      g.lineWidth=m.warp==='main'?(mini?1.6:2.6):mini?1.2:1.7;
      if(m.warpLit===false)g.setLineDash([3,2.4]);
      g.stroke();g.setLineDash([]);
    }
    const warpFill=m.warpLit===false?'#5d6b68':m.warp==='main'?'#0e6e62':'#176f7c';
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=m.warp?warpFill:ink[m.kind];g.fill();g.lineWidth=selected?3:1.4;
    g.strokeStyle=selected?'#ffdf77':m.warp==='main'?'#f0c14a':m.warp?'#bff8ee':'#f8efda';g.stroke();
    if(!mini||selected||m.warp||m.kind==='unknown'||m.kind==='known'){
      symbol(g,m,x,y,mini?.62:1);
    }
    hits.push({x,y,marker:m});
  }
  const [px,py]=at(opt.player[0],opt.player[2]);
  if(px>=-6&&px<w+6&&py>=-6&&py<h+6){
    g.save();g.translate(px,py);g.rotate(-opt.heading);g.beginPath();g.moveTo(0,mini?-7:-10);g.lineTo(mini?5:7,mini?5:7);g.lineTo(0,mini?3:4);g.lineTo(mini?-5:-7,mini?5:7);g.closePath();g.fillStyle='#083e43';g.lineWidth=2;g.strokeStyle='#fff8db';g.stroke();g.fill();g.restore();
  }
  if(!mini){
    g.save();g.font='bold 12px system-ui';g.textBaseline='middle';g.textAlign='right';
    const scale=interval<1000?interval+' m':(interval/1000)+' km';g.fillStyle='#294843';g.fillText(scale,w-19,h-26);
    g.strokeStyle='#294843';g.lineWidth=1.5;g.beginPath();g.moveTo(w-17-dx,h-20);g.lineTo(w-17-dx,h-16);g.lineTo(w-17,h-16);g.lineTo(w-17,h-20);g.stroke();g.restore();
  }
  return hits;
}

