import {harborSegment,HomeRoads} from './map-home-route';
import * as T from 'three';
import type {Vec} from '../../slime/types';
import type {CollisionWorld} from '../../slime/world';
import {centres,fixedMarkers,mapRegion,regions,regionNames,seaLanes,transferMarker,type MapMarker,type OuterId,type MapRegion} from './locations';
import {BakedGround,horizontal,length3,homeRoute,routeLength,sailRoute,towards,walkRoute,type RouteJob} from './map-routing';
import {artworkRevision,drawMap,type MapHit} from './map-draw';
import './map.css';
export type {MapMarker} from './locations';
interface MapHost {
  scene:T.Scene;world:CollisionWorld;player:()=>Vec;heading:()=>number;sailing:()=>boolean;available:()=>boolean;
  homeBerth?:()=>Vec;canSail?:(x:number,z:number)=>boolean;menu:(open:boolean)=>void;markers:()=>MapMarker[];notify:(text:string)=>void;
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
  private dotMaterial=new T.MeshBasicMaterial({color:0xffe7a0,depthWrite:false});
  private dotGeometry=new T.OctahedronGeometry(.18,0);
  private dots=new T.InstancedMesh(this.dotGeometry,this.dotMaterial,36);
  private arrowGeometry=new T.ConeGeometry(.20,.53,4);
  private arrows=new T.InstancedMesh(this.arrowGeometry,this.dotMaterial,12);
  private homeRoads?:Promise<HomeRoads>;
  private bakes=new Map<OuterId,BakedGround>();
  private loading=new Map<OuterId,Promise<BakedGround>>();
  private segments:Vec[]=[];private targetAnchor?:Vec;private area='';private leg='';private cursor=0;
  private job?:RouteJob;private version=0;private solving=false;private retry=0;
  private probeAt=0;private probedCursor=-1;private elapsed=0;private lookup=0;private repaint=0;private listKey='';private dead=false;
  private pan?:{x:number;y:number;drag:boolean;id:number};private help=false;
  private hudCache='';private sizeRevision=0;private resize:ResizeObserver;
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
    help.innerHTML='<h3>地图与路线</h3><p>用 M 或点击小地图展开。在岛名间切换，拖动地图，使用滚轮或 ＋、− 放大缩小。点选标记或使用地点列表，再点「追踪」。</p><p>问号是当天尚未结识的访客，带勾图标是旧识。沿光点经过桥和台阶，抵达后按 F 或点交互提示。跨岛时先前往航门，驾船时跟随航线。在追踪栏或地图中都可取消。</p>';
    help.append(button('返回地图',()=>this.toggleHelp()));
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
      const closest=this.hits.map(hit=>({hit,d:Math.hypot(x-hit.x,y-hit.y)})).filter(h=>h.d<=19).sort((a,b)=>a.d-b.d)[0];
      if(closest)this.select(closest.hit.marker.id,false);
    });
    this.chart.addEventListener('wheel',e=>{e.preventDefault();const r=this.chart.getBoundingClientRect();this.zoom(e.deltaY>0?.8:1.25,e.clientX-r.left,e.clientY-r.top);},{passive:false});
    this.dots.name='历史人物·路线光点';this.arrows.name='历史人物·路线箭头';
    for(const o of [this.dots,this.arrows]){o.layers.set(1);o.count=0;o.frustumCulled=false;o.visible=false;this.host.scene.add(o);}
    this.resize=new ResizeObserver(()=>{this.sizeRevision++;if(this.open)this.drawFull();});this.resize.observe(this.mini);this.resize.observe(this.chart);
    document.body.append(this.hud,this.dialog);window.addEventListener('keydown',this.boundKey,true);
  }
  get open(){return this.dialog.open;}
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
    const span=region==='sea'?6500:region==='home'?490:1170;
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
      this.pinCard.append(info,selected.id===this.tracked?button('取消追踪',()=>{this.cancel();this.redraw();}):button('追踪',()=>{this.track(selected.id);this.close();}));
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
    this.segments=[];this.cursor=0;this.job=undefined;this.solving=true;this.retry=this.elapsed+4;this.area=area;this.probedCursor=-1;this.targetAnchor=[...target.position];
    if(area==='sea'){
      this.solving=false;
      if(goal!=='sea'){this.leg='航行至'+regionNames[goal]+'，靠岸后继续';this.solving=true;this.job=sailRoute(p,goal,this.host.homeBerth?.(),this.host.canSail);}
      else{this.leg='航向目标';this.segments=[p,target.position];}
      return;
    }
    const transfer=area!==goal?transferMarker(area,goal):undefined;
    const leg=transfer??target;this.leg=transfer?(area==='home'?'前往'+transfer.label:'先返回凝露港'):target.label;
    if(horizontal(p,leg.position)<(leg.radius??2)&&Math.abs(p[1]-leg.position[1])<1.8){this.solving=false;this.arrive(!!transfer);return;}
    this.statusText.textContent=this.leg+' · 寻找路线…';
    try{
      const radius=leg.radius??2;
      const job=area==='home'?homeRoute(p,leg.position,radius,this.host.world,await this.homeGround()):walkRoute(p,leg.position,Math.min(radius,2.2),this.host.world,await this.ground(area));
      if(token===this.version&&!this.dead)this.job=job;
    }catch{if(token===this.version){this.solving=false;this.statusText.textContent='航图暂未载入 · 稍后重试';}}
  }
  private arrive(transfer:boolean){
    this.dots.count=this.arrows.count=0;this.dots.visible=this.arrows.visible=false;
    if(transfer){this.statusText.textContent=this.leg+' · 按 F 或点提示';this.retry=this.elapsed+1;}
    else{const name=this.spots.find(m=>m.id===this.tracked)?.label;this.cancel();this.host.notify('已到达 · '+name);}
  }
  private routeFrame(){
    const target=this.spots.find(m=>m.id===this.tracked);if(!target)return;
    const p=this.host.player(),area=this.current(),transfer=area!==target.island&&area!=='sea'?transferMarker(area,target.island??'home'):undefined;
    if(area!==this.area||!this.solving&&this.elapsed>=this.retry&&this.targetAnchor&&horizontal(target.position,this.targetAnchor)>2.3){void this.navigate();return;}
    const leg=transfer??target;
    if(area!=='sea'&&horizontal(p,leg.position)<(leg.radius??2)&&Math.abs(p[1]-leg.position[1])<1.8){this.arrive(!!transfer);return;}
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
    this.statusText.textContent=this.leg+' · '+distanceText(routeLength(remaining));
    let count=0,arrows=0,next=area==='sea'?6:.85;
    const step=area==='sea'?6:1.15;
    for(let i=1;i<remaining.length&&count<36;i++){
      const a=remaining[i-1],b=remaining[i],length=length3(a,b);
      if(length<.001)continue;
      while(next<=length&&count<36){
        const point=towards(a,b,next/length);
        if(area!=='sea'){
          const real=this.host.world.support(point[0],point[2],point[1]+.3,true);
          if(real!==null&&Math.abs(real-point[1])<1.1)point[1]=real;
        }
        dummy.position.set(point[0],point[1]+.16,point[2]);dummy.rotation.set(0,0,0);dummy.scale.set(.70,.42,.70);
        dummy.updateMatrix();this.dots.setMatrixAt(count++,dummy.matrix);
        if(count%5===0&&arrows<12){dummy.rotation.set(Math.PI/2,0,-Math.atan2(b[0]-a[0],b[2]-a[2]));dummy.position.y+=.03;dummy.scale.set(1,1,1);dummy.updateMatrix();this.arrows.setMatrixAt(arrows++,dummy.matrix);}
        next+=step;
      }
      next-=length;
    }
    this.dots.visible=count>0;this.arrows.visible=arrows>0;this.dots.count=count;this.arrows.count=arrows;
    this.dots.instanceMatrix.needsUpdate=this.arrows.instanceMatrix.needsUpdate=true;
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
    this.repaint-=dt;if(this.repaint>0)return;this.repaint=this.open?.16:.24;
    if(this.tracked)this.routeFrame();
    if(this.open){this.drawFull();return;}
    const p=this.host.player(),region=this.current(),scale=region==='sea'?.06:region==='home'?1.65:.65;
    const half=60/scale;
    const visible=this.spots.filter(m=>(m.island===region||region==='sea'&&m.kind==='travel')&&Math.abs(m.position[0]-p[0])<half&&Math.abs(m.position[2]-p[2])<half);
    const cache=[region,Math.round(p[0]*scale),Math.round(p[2]*scale),Math.round(this.host.heading()*36),this.sizeRevision,artworkRevision,this.tracked,this.version,this.segments.length,...visible.map(m=>m.id+m.kind+Math.round((m.position[0]-p[0])*scale)+','+Math.round((m.position[2]-p[2])*scale))].join('/');
    if(this.hudCache===cache)return;this.hudCache=cache;
    drawMap(this.mini,{region,camera:{x:p[0],z:p[2],scale},markers:visible,player:p,heading:this.host.heading(),route:this.remaining(),selected:'',tracked:this.tracked,mini:true});
  }
  dispose(){
    this.dead=true;this.resize.disconnect();this.cancel();this.close();window.removeEventListener('keydown',this.boundKey,true);this.hud.remove();this.dialog.remove();
    this.dots.removeFromParent();this.arrows.removeFromParent();this.dots.dispose();this.arrows.dispose();this.dotGeometry.dispose();this.arrowGeometry.dispose();this.dotMaterial.dispose();this.bakes.clear();
  }
}

