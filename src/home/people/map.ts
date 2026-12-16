import {harborSegment,HomeRoads} from './map-home-route';
import * as T from 'three';
import type {Vec} from '../../slime/types';
import type {CollisionWorld} from '../../slime/world';
import {isGlass} from '../islands/glass/sites';
import {centres,fixedMarkers,mapRegion,regions,regionNames,seaLanes,transferMarker,type MapMarker,type OuterId,type MapRegion} from './locations';
import {BakedGround,horizontal,length3,homeRoute,routeLength,sailRoute,towards,walkRoute,type RouteJob} from './map-routing';
import {artworkRevision,drawMap,type MapHit} from './map-draw';
import {L,onLocale,tx} from '../../i18n/locale';
import {BEACON_SHELLS} from '../../life/shell-wallet';
import './map.css';
export type {MapMarker} from './locations';
interface MapHost {
  scene:T.Scene;world:CollisionWorld;player:()=>Vec;heading:()=>number;sailing:()=>boolean;available:()=>boolean;
  homeBerth?:()=>Vec;canSail?:(x:number,z:number)=>boolean;menu:(open:boolean)=>void;markers:()=>MapMarker[];notify:(text:string)=>void;
  canTravel?:(id:string)=>boolean;travel?:(id:string)=>void;
}
const sources:Record<OuterId,string>={
  cangque:new URL('./map-cangque.bin.gz',import.meta.url).href,
  atlantis:new URL('./map-atlantis.bin.gz',import.meta.url).href,
  'four-harbors':new URL('./map-four-harbors.bin.gz',import.meta.url).href,
};
const groupOf={unknown:'人物',known:'人物',companion:'人物',animal:'动物',activity:'游乐',travel:'交通',landmark:'地标'};
const distanceText=(n:number)=>n>=1000?(n/1000).toFixed(1)+' 公里':Math.round(n)+' 米';
function button(label:string,action:()=>void){const el=document.createElement('button');el.type='button';el.textContent=label;el.onclick=action;return el;}
function appendOption(select:HTMLSelectElement,text:string,value:string){const option=document.createElement('option');option.textContent=text;option.value=value;select.append(option);}
const dummy=new T.Object3D();
// One textured surface keeps the luminous fill, keyline and halo together on sloping terrain.
function sailingChevron(){
  const tile=document.createElement('canvas');tile.width=tile.height=128;
  const g=tile.getContext('2d')!;
  g.lineJoin='round';
  g.beginPath();g.moveTo(64,10);g.lineTo(116,73);g.lineTo(116,108);
  g.lineTo(64,65);g.lineTo(12,108);g.lineTo(12,73);g.closePath();
  g.shadowColor='#59fff0';g.shadowBlur=7;g.strokeStyle='#103b44';g.lineWidth=11;g.stroke();
  g.shadowBlur=0;
  const fill=g.createLinearGradient(0,15,0,109);
  fill.addColorStop(0,'#ffffe9');fill.addColorStop(.44,'#fff677');fill.addColorStop(1,'#ffbd37');
  g.fillStyle=fill;g.fill();g.strokeStyle='#8bfff1';g.lineWidth=2;g.stroke();
  const texture=new T.CanvasTexture(tile);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}
// A pair of tapered vanes and one cut glass star, baked together so the
// gold edge, highlight and soft halo never compete for depth on a slope.
function trailFeather(){
  const tile=document.createElement('canvas');tile.width=tile.height=256;
  const g=tile.getContext('2d')!;
  const wash=g.createRadialGradient(128,117,4,128,117,116);
  wash.addColorStop(0,'rgba(255,232,147,.23)');wash.addColorStop(1,'rgba(255,220,130,0)');
  g.fillStyle=wash;g.fillRect(0,0,256,256);
  const gold=g.createLinearGradient(0,32,0,159);
  gold.addColorStop(0,'#fffef5');gold.addColorStop(.43,'#ffe379');gold.addColorStop(1,'#ffa953');
  const wing=new Path2D('M128 28 Q162 83 233 152 Q169 127 128 81 Q87 127 23 152 Q94 83 128 28Z');
  const star=new Path2D('M128 112 Q135 154 170 167 Q135 178 128 227 Q121 178 86 167 Q121 154 128 112Z');
  g.lineJoin='round';
  for(const shape of [wing,star]){
    g.shadowColor='rgba(19,45,53,.9)';g.shadowBlur=12;g.shadowOffsetY=5;
    g.lineWidth=14;g.strokeStyle='rgba(30,60,65,.94)';g.stroke(shape);
    g.shadowBlur=g.shadowOffsetY=0;
    g.fillStyle=shape===wing?gold:'#affff5';g.fill(shape);
    g.lineWidth=2;g.strokeStyle='#fffbd8';g.stroke(shape);
  }
  g.fillStyle='#fffef4';
  g.fill(new Path2D('M128 29 L128 68 Q154 102 209 134 Q155 79 128 29 M128 29 L128 68 Q102 102 47 134 Q101 79 128 29'));
  const texture=new T.CanvasTexture(tile);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

// Use instance alpha for the ends of the trail and a travelling glint.
// Animation only updates a handful of colours, never pathfinding or terrain.
const trailStart=.85,trailEnd=15;
class TrailLight {
  private tint=new T.InstancedBufferAttribute(new Float32Array(32*4).fill(1),4);
  private fade=new Float32Array(32);
  private phase=new Float32Array(32);
  constructor(mesh:T.InstancedMesh){
    mesh.geometry.setAttribute('color',this.tint);
  }
  place(index:number,along:number,remaining:number){
    this.fade[index]=T.MathUtils.smoothstep(along,trailStart,1.85)*(1-T.MathUtils.smoothstep(along,7,trailEnd));
    this.phase[index]=remaining*.78;
  }
  update(count:number,time:number,sea:boolean){
    if(!count)return;
    for(let i=0;i<count;i++){
      const glow=.5+.5*Math.cos(this.phase[i]+time*3.1);
      this.tint.setW(i,sea?1:this.fade[i]*(.82+.18*glow*glow*glow));
    }
    this.tint.needsUpdate=true;
  }
}
export class HistoryMap {
  readonly hud=document.createElement('aside');
  readonly dialog=document.createElement('dialog');
  readonly mini=document.createElement('canvas');
  readonly chart=document.createElement('canvas');
  private pinCard=document.createElement('section');
  private status=document.createElement('div');
  private statusText=document.createElement('span');
  private list=document.createElement('select');
  private tabs=document.createElement('nav');
  private scale={x:0,z:0,scale:1};
  private hits:MapHit[]=[];
  private region:MapRegion='home';
  private enabled=new Set(Object.values(groupOf));
  private selected='';private tracked='';private spots:MapMarker[]=[];
  private dotMaterial=new T.MeshBasicMaterial({color:0x83fff0,toneMapped:false,fog:false,depthWrite:false,vertexColors:true,transparent:true});
  private dotGeometry=new T.OctahedronGeometry(1,0);
  private dots=new T.InstancedMesh(this.dotGeometry,this.dotMaterial,32);
  private arrowTexture=trailFeather();
  private seaTexture=sailingChevron();
  private arrowMaterial=new T.MeshBasicMaterial({map:this.arrowTexture,transparent:true,alphaTest:.012,vertexColors:true,
    toneMapped:false,fog:false,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  private arrowGeometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  private arrows=new T.InstancedMesh(this.arrowGeometry,this.arrowMaterial,32);
  private featherLight=new TrailLight(this.arrows);
  private dotLight=new TrailLight(this.dots);
  private still=window.matchMedia('(prefers-reduced-motion: reduce)');
  private homeRoads?:Promise<HomeRoads>;
  private bakes=new Map<OuterId,BakedGround>();
  private loading=new Map<OuterId,Promise<BakedGround>>();
  private segments:Vec[]=[];private targetAnchor?:Vec;private area='';private leg='';private cursor=0;
  private job?:RouteJob;private version=0;private solving=false;private retry=0;
  private probeAt=0;private probedCursor=-1;private elapsed=0;private lookup=0;private repaint=0;private listKey='';private dead=false;
  private pan?:{x:number;y:number;drag:boolean;id:number};private help=false;
  private hudCache='';private sizeRevision=0;private resize:ResizeObserver;
  private helpBody=document.createElement('div');
  private unlocale=()=>{};
  private boundKey=(event:KeyboardEvent)=>{
    if(event.ctrlKey||event.altKey||event.metaKey)return;
    if(this.open){
      if(event.code==='KeyM'||event.code==='Escape'){event.preventDefault();event.stopImmediatePropagation();if(!event.repeat){if(this.help)this.toggleHelp();else this.close();}return;}
      if(event.code==='F1'){event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)this.toggleHelp();return;}
      // Let native buttons and selects handle keyboard navigation.
      if(!['Tab','Enter','Space','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(event.code))event.stopImmediatePropagation();
    }else if(event.code==='KeyM'&&!event.repeat&&this.host.available()&&!document.querySelector('dialog[open]')&&!(event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable="true"]'))){
      event.preventDefault();event.stopImmediatePropagation();this.show();
    }
  };
  constructor(private host:MapHost){
    this.hud.className='history-map-hud';this.hud.hidden=true;
    const miniButton=button('',()=>this.show());miniButton.className='hm-mini';miniButton.title='展开地图（M）';miniButton.setAttribute('aria-label','展开大地图');
    const compass=document.createElement('b');compass.textContent='N';
    const key=document.createElement('span');key.textContent='地图 M';
    miniButton.append(this.mini,compass,key);this.status.className='hm-status';this.status.hidden=true;
    this.status.append(this.statusText,button('取消追踪',()=>this.cancel()));this.hud.append(miniButton,this.status);
    this.dialog.className='history-map-dialog';this.dialog.setAttribute('aria-label','群岛地图');
    const header=document.createElement('header');const title=document.createElement('h2');title.textContent='群岛地图';
    const controls=document.createElement('div');controls.append(button('F1 帮助',()=>this.toggleHelp()),button('关闭 M',()=>this.close()));
    header.append(title,controls);
    this.tabs.setAttribute('aria-label','地图区域');
    for(const region of regions){const b=button(regionNames[region],()=>this.setRegion(region));b.dataset.region=region;this.tabs.append(b);}
    const surface=document.createElement('div');surface.className='hm-sheet';
    this.chart.setAttribute('aria-label','北向地图，可拖动和选择标记');surface.append(this.chart);
    const north=document.createElement('span');north.className='hm-north';north.textContent='▲ N';surface.append(north);
    const zoom=document.createElement('div');zoom.className='hm-zoom';zoom.append(button('＋',()=>this.zoom(1.6)),button('−',()=>this.zoom(1/1.6)),button('定位',()=>this.locate()));
    surface.append(zoom);
    const filters=document.createElement('div');filters.className='hm-filters';
    for(const name of this.enabled){const b=button(name,()=>{this.enabled.has(name)?this.enabled.delete(name):this.enabled.add(name);b.setAttribute('aria-pressed',String(this.enabled.has(name)));if(this.selected&&!this.visible(this.spots.find(p=>p.id===this.selected)))this.selected='';this.redraw();});b.setAttribute('aria-pressed','true');filters.append(b);}
    this.list.setAttribute('aria-label','选择地图标记');this.list.onchange=()=>this.select(this.list.value,true);filters.append(this.list);
    this.pinCard.className='hm-card';this.pinCard.setAttribute('aria-live','polite');
    const help=document.createElement('section');help.className='hm-help';help.hidden=true;
    help.append(this.helpBody,button(tx(L('返回地图','Back to map')),()=>this.toggleHelp()));
    this.paintHelp();
    this.unlocale=onLocale(()=>{this.paintHelp();if(this.open){this.listKey='';this.redraw();}});
    this.dialog.append(header,this.tabs,surface,filters,this.pinCard,help);
    this.dialog.addEventListener('cancel',e=>{e.preventDefault();if(this.help)this.toggleHelp();else this.close();});
    this.chart.addEventListener('pointerdown',e=>{this.pan={x:e.clientX,y:e.clientY,drag:false,id:e.pointerId};this.chart.setPointerCapture(e.pointerId);});
    this.chart.addEventListener('pointermove',e=>{
      const pan=this.pan;if(!pan||e.pointerId!==pan.id)return;
      const dx=e.clientX-pan.x,dy=e.clientY-pan.y;if(!pan.drag&&Math.hypot(dx,dy)<4)return;
      pan.drag=true;this.scale.x-=dx/this.scale.scale;this.scale.z-=dy/this.scale.scale;pan.x=e.clientX;pan.y=e.clientY;this.drawFull();
    });
    this.chart.addEventListener('pointercancel',()=>{this.pan=undefined;});
    this.chart.addEventListener('pointerup',e=>{
      const pan=this.pan;this.pan=undefined;if(!pan||pan.drag)return;
      const rect=this.chart.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
      const closest=this.hits.map(hit=>({hit,d:Math.hypot(x-hit.x,y-hit.y)})).filter(h=>h.d<=(h.hit.marker.warp?26:19)).sort((a,b)=>a.d-b.d)[0];
      if(closest)this.select(closest.hit.marker.id,false);
    });
    this.chart.addEventListener('wheel',e=>{e.preventDefault();const r=this.chart.getBoundingClientRect();this.zoom(e.deltaY>0?.8:1.25,e.clientX-r.left,e.clientY-r.top);},{passive:false});
    this.dots.name='历史人物·路线光点';this.arrows.name='历史人物·路线箭头';
    this.arrows.renderOrder=5;
    for(const o of [this.dots,this.arrows]){o.layers.set(1);o.count=0;o.frustumCulled=false;o.visible=false;this.host.scene.add(o);}
    this.resize=new ResizeObserver(()=>{this.sizeRevision++;if(this.open)this.drawFull();});this.resize.observe(this.mini);this.resize.observe(this.chart);
    document.body.append(this.hud,this.dialog);window.addEventListener('keydown',this.boundKey,true);
  }
  lockAtlas(on:boolean){this.host.menu(on)}
  addAtlas(label:string,open:()=>void){const b=button(label,()=>{this.close();open()});b.dataset.region='world-atlas';this.tabs.append(b);return b}
  addStars(open:()=>void){const b=button('星球',()=>{this.close();open()});b.dataset.region='stars';this.tabs.append(b)}
  get open(){return this.dialog.open;}
  get trackedId(){return this.tracked;}
  get trackedRegion():MapRegion|null{return this.tracked?(this.spots.find(s=>s.id===this.tracked)?.island??null):null;}
  show(){
    if(this.open||!this.host.available()||document.querySelector('dialog[open]'))return;
    this.refreshSpots();this.dialog.showModal();this.host.menu(true);this.locate();
  }
  close(){if(!this.open)return;if(this.help)this.toggleHelp();this.dialog.close();this.host.menu(false);this.pan=undefined;this.repaint=0;this.hud.hidden=!this.host.available();}
  private current(){return this.host.sailing()?'sea':mapRegion(this.host.player());}
  private toggleHelp(){this.help=!this.help;this.dialog.classList.toggle('with-help',this.help);this.dialog.querySelector<HTMLElement>('.hm-help')!.hidden=!this.help;}
  private setRegion(region:MapRegion){
    this.region=region;this.selected='';const [x,z]=centres[region],width=Math.max(200,this.chart.clientWidth),height=Math.max(200,this.chart.clientHeight);
    const span=region==='sea'?6500:region==='home'?490:isGlass(region)?310:1170;
    this.scale={x,z,scale:Math.min(width,height)/span};this.redraw();
  }
  private locate(){this.setRegion(this.current());const p=this.host.player();this.scale.x=p[0];this.scale.z=p[2];this.scale.scale*=this.region==='sea'?1.2:this.region==='home'?2.25:1.6;this.redraw();}
  private zoom(factor:number,u=this.chart.clientWidth/2,v=this.chart.clientHeight/2){
    const scale=this.scale.scale,next=Math.max(.025,Math.min(28,scale*factor));
    this.scale.x+=(u-this.chart.clientWidth/2)*(1/scale-1/next);this.scale.z+=(v-this.chart.clientHeight/2)*(1/scale-1/next);this.scale.scale=next;this.drawFull();
  }
  private select(id:string,center:boolean){this.selected=id;const m=this.spots.find(s=>s.id===id);if(center&&m){this.scale.x=m.position[0];this.scale.z=m.position[2];}this.redraw();}
  private visible(m?:MapMarker){return !!m&&this.enabled.has(groupOf[m.kind])&&(m.island===this.region||this.region==='sea'&&m.kind==='travel');}
  private redraw(){
    const selected=this.spots.find(m=>m.id===this.selected);
    for(const el of Array.from(this.tabs.querySelectorAll('button')))el.setAttribute('aria-pressed',String(el.dataset.region===this.region));
    const choices=this.spots.filter(m=>this.visible(m));
    const key=JSON.stringify(choices.map(m=>[m.id,m.label]));
    if(key!==this.listKey){this.list.replaceChildren();appendOption(this.list,'选择标记…','');for(const m of choices)appendOption(this.list,m.kind==='unknown'&&m.detail?m.label+' · '+m.detail:m.label,m.id);this.listKey=key;}
    this.list.value=this.selected;
    this.pinCard.replaceChildren();
    if(selected){
      const info=document.createElement('div'),name=document.createElement('strong'),detail=document.createElement('small');
      name.textContent=selected.label+' · '+distanceText(horizontal(this.host.player(),selected.position));
      detail.textContent=selected.detail||regionNames[selected.island??'home']+' · '+groupOf[selected.kind];info.append(name,detail);
      this.pinCard.append(info);
      if(selected.warp){
        const id=selected.id;
        if(this.host.canTravel?.(id)){
          const go=button(tx(L('传送至此','Travel here')),()=>{this.close();this.host.travel?.(id);});
          go.className='hm-warp';this.pinCard.append(go);
        }else{
          const locked=button(tx(L('尚未点亮','Not lit yet')),()=>{});
          locked.disabled=true;locked.className='hm-warp hm-warp-locked';this.pinCard.append(locked);
        }
      }else if(this.host.canTravel?.(selected.id)){const id=selected.id;this.pinCard.append(button(tx(L('传送至此','Travel here')),()=>{this.close();this.host.travel?.(id);}));}
      this.pinCard.append(selected.id===this.tracked?button('取消追踪',()=>{this.cancel();this.redraw();}):button('追踪',()=>{this.track(selected.id);this.close();}));
    }else{
      const label=document.createElement('span');label.textContent=this.tracked?'正在追踪 · '+(this.spots.find(s=>s.id===this.tracked)?.label??''):'选中标记可查看详情和追踪路线';
      this.pinCard.append(label);if(this.tracked)this.pinCard.append(button('取消追踪',()=>{this.cancel();this.redraw();}));
    }
    this.drawFull();
  }
  private remaining(){return this.segments.length?[this.host.player(),...this.segments.slice(this.cursor)]:[];}
  private drawFull(){if(this.open&&!this.help)this.hits=drawMap(this.chart,{region:this.region,camera:this.scale,markers:this.spots.filter(m=>this.visible(m)),player:this.host.player(),heading:this.host.heading(),route:this.remaining(),selected:this.selected,tracked:this.tracked,mini:false});}
  private refreshSpots(){
    const merged=new Map(fixedMarkers.map(p=>[p.id,p]));
    for(const p of this.host.markers())merged.set(p.id,p.island?p:{...p,island:mapRegion(p.position)});
    const list=[...merged.values()];
    const prev=this.spots;this.spots=list;
    if(this.tracked&&!merged.has(this.tracked)){this.cancel();this.host.notify('目标已离场，追踪结束');}
    else if(this.tracked&&prev.find(m=>m.id===this.tracked)?.kind!==merged.get(this.tracked)?.kind)void this.navigate();
    if(this.open&&(prev.length!==list.length||list.some((m,i)=>prev[i]?.kind!==m.kind||prev[i]?.id!==m.id)))this.redraw();
  }
  track(id:string){
    this.refreshSpots();if(!this.spots.some(m=>m.id===id))return;
    this.cancel();this.tracked=id;this.status.hidden=false;this.lookup=0;this.repaint=0;this.navigate();
  }
  cancel(){
    this.version++;this.tracked='';this.segments=[];this.job=undefined;this.solving=false;this.area='';this.targetAnchor=undefined;this.leg='';this.retry=0;
    this.dots.count=this.arrows.count=0;this.dots.visible=this.arrows.visible=false;this.status.hidden=true;
  }
  private async ground(region:OuterId){
    const cached=this.bakes.get(region);if(cached)return cached;
    if(!this.loading.has(region))this.loading.set(region,(async()=>{
      const file=await fetch(sources[region]);if(!file.ok||!file.body)throw Error('航图资料暂未载入');
      const data=await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      if(data.byteLength!==641*641*2)throw Error('导航资料尺寸有误');
      const grid=new BakedGround(region,new Int16Array(data));if(!this.dead)this.bakes.set(region,grid);return grid;
    })().finally(()=>this.loading.delete(region)));
    return this.loading.get(region)!;
  }
  private homeGround(){
    return this.homeRoads??=fetch(new URL('./map-home.bin.gz',import.meta.url)).then(async file=>{
      if(!file.ok||!file.body)throw Error('港区航图暂未载入');
      const data=await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      return new HomeRoads(new Int32Array(data));
    }).catch(error=>{this.homeRoads=undefined;throw error;});
  }
  private async navigate(){
    const target=this.spots.find(m=>m.id===this.tracked);if(!target)return;
    const token=++this.version,p=[...this.host.player()] as Vec,area=this.current(),goal=target.island??'home';
    this.segments=[];this.cursor=0;this.job=undefined;this.solving=true;this.retry=this.elapsed+4;this.area=area;this.probedCursor=-1;this.targetAnchor=[...(target.searchArea?.destination??target.position)];
    if(area==='sea'){
      this.solving=false;
      if(goal!=='sea'){this.leg='航行至'+regionNames[goal]+'，靠岸后继续';this.solving=true;this.job=sailRoute(p,goal,this.host.homeBerth?.(),this.host.canSail);}
      else{this.leg='航向目标';this.segments=[p,target.position];}
      return;
    }
    const transfer=area!==goal?transferMarker(area,goal):undefined;
    const leg=transfer??target, destination=leg.searchArea?.destination??leg.position;
    this.leg=transfer?(area==='home'?'前往'+transfer.label:'先返回凝露港'):target.label;
    if(horizontal(p,destination)<(leg.radius??2)&&Math.abs(p[1]-destination[1])<1.8){this.solving=false;this.arrive(!!transfer);return;}
    this.statusText.textContent=this.leg+' · 寻找路线…';
    try{
      const radius=leg.radius??2;
      const job=area==='home'?homeRoute(p,destination,radius,this.host.world,await this.homeGround()):walkRoute(p,destination,Math.min(radius,2.2),this.host.world,isGlass(area)?undefined:await this.ground(area));
      if(token===this.version&&!this.dead)this.job=job;
    }catch{if(token===this.version){this.solving=false;this.statusText.textContent='航图暂未载入 · 稍后重试';}}
  }
  private arrive(transfer:boolean){
    this.dots.count=this.arrows.count=0;this.dots.visible=this.arrows.visible=false;
    if(transfer){this.statusText.textContent=this.leg+' · 按 F 或点提示';this.retry=this.elapsed+1;}
    else{
      const target=this.spots.find(m=>m.id===this.tracked);
      if(target?.searchArea){this.statusText.textContent=target.label+' · 已进入搜寻范围';return;}
      this.cancel();this.host.notify('已到达 · '+target?.label);
    }
  }
  private routeFrame(){
    const target=this.spots.find(m=>m.id===this.tracked);if(!target)return;
    const p=this.host.player(),area=this.current(),transfer=area!==target.island&&area!=='sea'?transferMarker(area,target.island??'home'):undefined;
    if(area!==this.area||!this.solving&&this.elapsed>=this.retry&&this.targetAnchor&&horizontal(target.searchArea?.destination??target.position,this.targetAnchor)>2.3){void this.navigate();return;}
    const leg=transfer??target,destination=leg.searchArea?.destination??leg.position;
    if(area!=='sea'&&horizontal(p,destination)<(leg.radius??2)&&Math.abs(p[1]-destination[1])<1.8){this.arrive(!!transfer);return;}
    if(this.solving){this.statusText.textContent=this.leg+' · 寻找路线…';return;}
    if(!this.segments.length){this.statusText.textContent=this.leg+' · 暂未找到可走路线';if(this.elapsed>=this.retry)void this.navigate();return;}
    let nearest=this.cursor,best=Infinity;
    for(let i=Math.max(1,this.cursor);i<Math.min(this.cursor+8,this.segments.length);i++){
      const a=this.segments[i-1],b=this.segments[i],distance=length3(a,b);
      const along=distance?Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1])+(p[2]-a[2])*(b[2]-a[2]))/(distance*distance))):1;
      const d=length3(p,towards(a,b,along));
      if(d<best){best=d;nearest=i+(along>.985&&i+1<this.segments.length?1:0);}
    }
    if(best>(area==='sea'?100:4)&&this.elapsed>=this.retry){void this.navigate();return;}
    this.cursor=Math.max(this.cursor,nearest);
    if(area==='home'&&this.elapsed>this.probeAt&&this.cursor>0){
      // Recheck the upcoming edge against live building and magic-floor changes.
      const next=this.segments[this.cursor],ahead=this.segments[this.cursor-1];
      this.probeAt=this.elapsed+(this.probedCursor===this.cursor?1.8:.65);this.probedCursor=this.cursor;
      const valid=harborSegment(this.host.world,ahead,next[0],next[2]);
      if(!valid||Math.abs(valid[1]-next[1])>.4){void this.navigate();return;}
    }
    const remaining=[p,...this.segments.slice(this.cursor)];
    const distance=routeLength(remaining),atSea=area==='sea';
    this.statusText.textContent=this.leg+' · '+distanceText(distance);
    this.arrowMaterial.map=atSea?this.seaTexture:this.arrowTexture;
    const step=atSea?3.8:1.48,limit=atSea?Infinity:trailEnd;
    // Space from the destination so the paint stays on the road as the player walks through it.
    let next=distance%(2*step);
    let chevron=true,count=0,arrows=0;
    while(next<(atSea?3.5:trailStart)){next+=step;chevron=!chevron;}
    let travelled=0;
    for(let i=1;i<remaining.length&&arrows<32&&count<32&&travelled+next<limit;i++){
      const a=remaining[i-1],b=remaining[i],length=length3(a,b);
      if(length<.001)continue;
      const dx=b[0]-a[0],dz=b[2]-a[2],span=Math.hypot(dx,dz);
      while(next<=length&&arrows<32&&count<32&&travelled+next<limit){
        const along=travelled+next;
        const point=towards(a,b,next/length);
        if(!atSea){
          const real=this.host.world.support(point[0],point[2],point[1]+.3,true);
          if(real!==null&&Math.abs(real-point[1])<1.1)point[1]=real;
        }
        const grade=Math.atan2(b[1]-a[1],span);
        // Keep the small star above the tall meadow blades at a low camera angle.
        dummy.position.set(point[0],point[1]+(atSea?1.45:chevron?.67:.56),point[2]);
        // Lift the tip toward the traveller's low, behind-the-slime camera.
        dummy.rotation.set(grade+(chevron?(atSea?.55:.44):0),Math.atan2(-dx,-dz),0,'YXZ');
        if(chevron){
          this.featherLight.place(arrows,along,distance-along);
          dummy.scale.set(atSea?3.6:.44,1,atSea?3.8:.56);
          dummy.updateMatrix();this.arrows.setMatrixAt(arrows++,dummy.matrix);
        }else{
          this.dotLight.place(count,along,distance-along);
          dummy.scale.set(atSea?.31:.034,atSea?.15:.035,atSea?.85:.078);
          dummy.updateMatrix();this.dots.setMatrixAt(count++,dummy.matrix);
        }
        chevron=!chevron;
        next+=step;
      }
      next-=length;travelled+=length;
    }
    this.dots.visible=count>0;this.arrows.visible=arrows>0;this.dots.count=count;this.arrows.count=arrows;
    this.dots.instanceMatrix.needsUpdate=this.arrows.instanceMatrix.needsUpdate=true;
    this.lightTrail();
  }
  private lightTrail(){
    const sea=this.area==='sea',time=this.still.matches?0:this.elapsed;
    this.featherLight.update(this.arrows.count,time,sea);
    this.dotLight.update(this.dots.count,time,sea);
  }
  update(dt:number){
    this.elapsed+=dt;
    const available=this.host.available(),hidden=!available||this.open;
    if(this.hud.hidden!==hidden)this.hud.hidden=hidden;
    // An idle map does not inspect layout or gameplay overlays every animation frame.
    if(!this.open&&!this.tracked&&this.repaint>0){this.repaint-=dt;this.lookup-=dt;return;}
    if(!available&&!this.open){this.dots.visible=this.arrows.visible=false;this.repaint=.15;return;}
    if(this.job){
      const deadline=performance.now()+.85;
      do{const res=this.job.next();if(res.done){this.segments=res.value;this.cursor=0;this.job=undefined;this.solving=false;this.retry=this.elapsed+2;break;}}while(performance.now()<deadline);
    }
    this.lookup-=dt;if(this.lookup<=0){this.refreshSpots();this.lookup=.65;}
    this.repaint-=dt;
    if(this.repaint>0){
      if(this.tracked&&this.area!=='sea'&&!this.still.matches)this.lightTrail();
      return;
    }
    this.repaint=this.open?.16:.24;
    if(this.tracked)this.routeFrame();
    if(this.open){this.drawFull();return;}
    const p=this.host.player(),region=this.current(),scale=region==='sea'?.06:region==='home'?1.65:.65;
    const half=60/scale;
    const visible=this.spots.filter(m=>(m.island===region||region==='sea'&&m.kind==='travel')&&Math.abs(m.position[0]-p[0])<half&&Math.abs(m.position[2]-p[2])<half);
    const cache=[region,Math.round(p[0]*scale),Math.round(p[2]*scale),Math.round(this.host.heading()*36),this.sizeRevision,artworkRevision,this.tracked,this.version,this.segments.length,...visible.map(m=>m.id+m.kind+(m.warp??'')+(m.warpLit?1:0)+Math.round((m.position[0]-p[0])*scale)+','+Math.round((m.position[2]-p[2])*scale))].join('/');
    if(this.hudCache===cache)return;this.hudCache=cache;
    drawMap(this.mini,{region,camera:{x:p[0],z:p[2],scale},markers:visible,player:p,heading:this.host.heading(),route:this.remaining(),selected:'',tracked:this.tracked,mini:true});
  }
  private paintHelp(){
    const back=this.helpBody.nextElementSibling;
    if(back)back.textContent=tx(L('返回地图','Back to map'));
    this.helpBody.innerHTML='<h3>'+tx(L('地图与路线','Map and routes'))+'</h3>'
      +'<p>'+tx(L('用 M 或点击小地图展开。在岛名间切换，拖动地图，使用滚轮或 ＋、− 放大缩小。点选标记或使用地点列表，再点「追踪」。','Open with M or the minimap. Switch islands, drag the chart, and zoom with the wheel or + and −. Select a pin or use the place list, then choose Track.'))+'</p>'
      +'<p>'+tx(L('三位挑战者的「今日线索」会标出搜寻圈。沿亮黄色箭头走进空地，走近看见本人后，问号会换成头像。继续走到她身边，按 F 或点交互提示邀战。','Today’s Clue draws a search ring for each of the three challengers. Follow the bright yellow arrows into the open. Once you can see her, the question mark becomes a portrait. Walk up and press F, or use the prompt, to invite a match.'))+'</p>'
      +'<p>'+tx(L(`其他访客用问号标出，带勾图标是旧识。跨岛时先前往航门，驾船时跟随航线。在追踪栏或地图中都可取消。主锚常亮。走近支锚首次点亮可领 ${BEACON_SHELLS} 贝壳。点选已点亮的锚，再点「传送至此」即可直接抵达。`,`Other visitors are question marks, and a check mark is someone you already know. To change islands, go to a harbour gate first and follow the lane at sea. Cancel from the tracker or the map. Main gates stay open. Stand beside a beacon to light it for the first time and earn ${BEACON_SHELLS} shells. Select a lit anchor, then Travel here, to go there directly.`))+'</p>';
  }
  dispose(){
    this.seaTexture.dispose();
    this.dead=true;this.unlocale();this.resize.disconnect();this.cancel();this.close();window.removeEventListener('keydown',this.boundKey,true);this.hud.remove();this.dialog.remove();
    this.dots.removeFromParent();this.arrows.removeFromParent();this.dots.dispose();this.arrows.dispose();this.dotGeometry.dispose();this.arrowGeometry.dispose();this.dotMaterial.dispose();this.arrowMaterial.dispose();this.arrowTexture.dispose();this.bakes.clear();
  }
}

