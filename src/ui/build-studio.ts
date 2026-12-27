import {freeYardItem} from '../life/welcome';
import {ZONES} from '../world/map';
import {iconFromLegacy} from './hand-icons';
import {L as houseL,tx as houseTx} from '../i18n/locale';
import {BUILD_CATALOG, BUILD_ITEMS} from '../home/build-catalog';
import {studioCapabilities, studioDimensionLimits, studioItemId, studioSource} from '../home/studio/model-catalog';
import {yardHint,gateLabel} from '../home/studio/yard-labels';
import {fenceType} from '../home/studio/courtyard';
const yardName=(b:{id:string;name:string})=>{
 const en={'courtyard-wall':'Moon gate wall','yard-platform':'Timber platform','yard-table':'Tea table','yard-bowl':'Pet bowl','yard-nest':'Pet nest','yard-cushions':'Cushion'}[b.id];return en?houseTx(houseL(b.name,en)):b.name;
};
import {ALL_BRUSHES as STUDIO_BRUSHES} from '../home/studio/terrain';
import {STUDIO_LAYOUTS, createStudioLayout, studioLayoutCost} from '../home/studio/layouts';
import {landQuote, lockedLayoutItems} from '../home/studio/land';
import {isBuildItemUnlocked} from '../life/unlocks';
import {ensureHome, type LifeData, type PlacedProp} from '../life/state';
import {computeDynamicFrontier, makeExpansionSlot, preserveLayout, resolveExpansionSlot, slotForTile, sportLand, type ExpansionSlot} from '../world/expansion';

export interface StudioUIState {
  selection?: PlacedProp | null;
  pending?: string[];
  layout?: string;
  brush?: string;
  brushWidth?: number;
  strength?: number;
  level?: number;
  bed?: number;
  player?: [number, number];
  creative?: boolean;
  selectedStroke?: {gates?:unknown;type: string; w: number; level?: number; bed?: number; strength?: number; p: [number,number][]} | null;
}

export function escapeStudioText(value: string) {
  return value.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
}

export type BuildHintTab = 'library' | 'voxel' | 'preset' | 'expand' | 'ground' | 'snapshots';

export interface BuildHintState {
  tab: BuildHintTab;
  demolish?: boolean;
  workshop?: boolean;
  touch?: boolean;
  selection?: PlacedProp | null;
  stroke?: boolean;
}

const HINT_MOVE: [string, string][] = [['WASD', '移动镜头'], ['右键', '转动视角'], ['滚轮', '拉近拉远']];

function hintKeys(keys: [string | string[], string][]) {
  return keys.map(([combo, label]) => {
    const parts = typeof combo === 'string' ? combo.split(' ') : combo;
    const caps = parts.map(key => '<span class="key">'+escapeStudioText(key)+'</span>').join('');
    return '<span class="build-hint-chip">'+caps+'<em>'+label+'</em></span>';
  }).join('');
}

/** Shortcut strip for the open build mode. Chinese stays in the markup so the language layer can translate it. */
export function buildHintBar(state: BuildHintState, shown: boolean) {
  if (!shown) return '<button type="button" class="build-hint-show" data-hints="show">显示提示</button>';
  const selected = state.selection;
  const caps = selected ? studioCapabilities(selected.itemId) : undefined;
  let keys: [string | string[], string][] = [['Q E', '旋转'], ['R', '缩放'], ...HINT_MOVE, ['V', '完成']];
  let note = '点一件素材，再轻点地面摆上。想改样式，点「选择编辑」后再点已摆物件，可调比例、朝向、面宽和进深。木屋还能换木材、前廊和烟囱。整栋自建请点「自由建房」，到构件页混搭风格。';
  if (state.workshop) {
    keys = [['Q E', '旋转'], ['金色手柄', '改尺寸'], ...HINT_MOVE];
    note = '拖出地基，或轻点地面定位。金色手柄改面宽、进深和层高。构件页可以混搭风格；改过的数字会锁住，点锁就能放开。装修页先选楼层和家具，再点平面图摆放。';
  } else if (state.demolish) {
    keys = [['左键', '拆除'], ...HINT_MOVE, ['V', '完成']];
    note = '点要拆掉的物件，付过的贝壳会退回。再点一次「拆除」就回到摆放。';
  } else if (state.tab === 'voxel') {
    keys = [['左键', '贴面堆叠'], [['Shift', '左键'], '直线拉墙'], [['Alt', '左键'], '吸取样式'], ['Q E', '旋转'], ...HINT_MOVE];
    note = '左键贴着已有积木堆叠。按住 Shift 再拖，拉出一面直墙。按住 Alt 点一块，吸取它的种类和颜色。色点用来给新积木染色。';
  } else if (state.tab === 'expand') {
    keys = [...HINT_MOVE, ['V', '完成']];
    note = '点地图上的加号，选择和已有土地相连的地块。右侧可以给新地选一套布置，再点确认开垦。';
  } else if (state.stroke) {
    keys = [['Delete', '删除'], ['Ctrl Z', '撤销'], ...HINT_MOVE];
    note = '拖动控制点可以改走向。上方能改笔宽；水面还能改水位和水深。';
  } else if (selected?.house) {
    keys = [['Q E', '旋转'], ['Delete', '删除'], ['Ctrl Z', '撤销'], ...HINT_MOVE];
    note = '这是自建住宅。点「改建与装修」进入自由建房，可以换风格、楼层和家具，也能再复制一栋。';
  } else if (caps?.cabin) {
    keys = [['Q E', '旋转'], ['R', '缩放'], ['Delete', '删除'], ['Ctrl Z', '撤销'], ...HINT_MOVE];
    note = caps.ridge
      ? '拖动地上的手柄，或在上方填写。这栋可以改面宽、进深、木材、前廊和烟囱，雪松木屋还能改屋脊。'
      : '拖动地上的手柄，或在上方填写。这栋可以改面宽、进深、木材、前廊和烟囱。';
  } else if (selected && caps?.dimensions) {
    keys = [['Q E', '旋转'], ['R', '缩放'], ['Delete', '删除'], ['Ctrl Z', '撤销'], ...HINT_MOVE];
    note = '拖动边缘手柄，或在上方改面宽、进深和朝向。有屋脊的建筑也能改屋脊高度。';
  } else if (selected) {
    keys = [['Q E', '旋转'], ['R', '缩放'], ['Delete', '删除'], ['Ctrl Z', '撤销'], ...HINT_MOVE];
    note = '拖动地上的手柄，或在上方把比例和朝向改成任意数值，不必只用 R 的三档。';
  } else if (state.tab === 'ground') {
    keys = [['左键', '拖动画笔'], ...HINT_MOVE];
    note = '在已购土地上按住拖动，松手完成一笔。要改已经画下的，点「选择编辑」再点它。铺路请打开「原有铺地」。';
  } else if (state.tab === 'preset') {
    note = '点一套景组，用 Q、E 转向，用 R 换大小，再点地面把整组摆下。';
  } else if (state.tab === 'snapshots') {
    keys = [['Ctrl Z', '撤销'], ...HINT_MOVE, ['V', '完成']];
    note = '给布局起名再保存，最多三套。恢复时按实付贝壳补差或退还。也可以回到进入建造之前。';
  }
  const touch = state.touch ? '<p class="build-hint-touch">触屏用面板上的旋转和缩放。双指拖动镜头，捏合调整远近。</p>' : '';
  return '<section class="build-hints" aria-label="建造操作提示"><div class="build-hint-row">'+hintKeys(keys)+
    '<button type="button" class="build-hint-hide" data-hints="hide">隐藏提示</button></div><p>'+note+'</p>'+touch+'</section>';
}

export const libraryCategories = [
  ['all','全部'],['house','建筑'],['plant','植物'],['animal','动物'],['decor','景观'],['facility','设施'],['farm','农田'],
] as const;

const searchIndex = new Map(BUILD_CATALOG.map(item => {
  const original = studioSource(item.id);
  const category = libraryCategories.find(([id]) => id === item.category)?.[1];
  const terms = [item.id,item.name,category,item.desc,original?.name,original?.id,original?.detail,...item.tags];
  return [item.id,terms.filter(Boolean).join(' ').toLocaleLowerCase()];
}));

export function libraryItems(query: string, category: string) {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return BUILD_CATALOG.filter(item => words.length
    ? words.every(word => searchIndex.get(item.id)!.includes(word))
    : category === 'all' || item.category === category);
}

import {hotSpringPhoto} from '../home/animal-play/notebook';
export function libraryResults(life: LifeData, selected: string, category: string, query: string, creative: boolean) {
  const list = libraryItems(query,category);
  if(!creative&&!query.trim())list.sort((a,b)=>Number(freeYardItem(life,b.id))-Number(freeYardItem(life,a.id)));
  if (!list.length) return '<p class="studio-empty">没有匹配的素材。试试「木屋」「桥」或「植物」。</p>';
  const home=life.home??ensureHome(life);
  return list.map(item => {
    const unlocked = creative || isBuildItemUnlocked(life,item.id,home);
    const price = !unlocked ? 'Lv.'+item.unlockLevel+' 解锁' : creative ? '免费' : freeYardItem(life,item.id)?houseTx(houseL('迎新赠品','Welcome gift')):item.price+' 贝壳';
    const image=item.id==='poi-hotspring'?hotSpringPhoto:item.thumb;
    const thumb = image ? '<img src="'+escapeStudioText(image)+'" alt="" loading="lazy" decoding="async">' : '<span class="b-emoji">'+iconFromLegacy(item.icon, {size: 32})+'</span>';
    const active = item.id === selected;
    return '<button class="b-card '+(active?'sel ':'')+(unlocked?'':'locked')+'" data-item="'+item.id+'" aria-pressed="'+active+'" title="'+escapeStudioText(item.desc)+'"><span class="b-thumb">'+thumb+'</span><b>'+escapeStudioText(item.name)+'</b><small>'+price+'</small></button>';
  }).join('');
}

type MapRegion = {x0:number; x1:number; z0:number; z1:number; kind:string; label:string; slot?: ExpansionSlot};
const fromSlot = (slot: ExpansionSlot,kind: string,label: string): MapRegion =>
  ({x0:slot.min[0],x1:slot.max[0],z0:slot.min[1],z1:slot.max[1],kind,label,slot});

function landRegions(life:LifeData, pending:string[]) {
  const home=life.home??ensureHome(life), regions:MapRegion[]=[];
  for(let x=-2;x<=0;x++) for(let z=-1;z<=1;z++) regions.push(fromSlot(makeExpansionSlot(x,z),'base',''));
  for(const tile of home.expansions){
    const slot=slotForTile(tile);
    if(slot)regions.push(fromSlot(slot,'owned',slot.name));
  }
  for(const reserve of preserveLayout(home.expansions))regions.push(fromSlot(reserve.slot,'reserve',reserve.name));
  sportLand(home.expansions).forEach((land,i)=>regions.push({x0:land.minX,x1:land.maxX,z0:land.minZ,z1:land.maxZ,kind:'sport',label:i===0?'运动场':''}));
  const selected=pending.map(resolveExpansionSlot).filter((s):s is ExpansionSlot=>!!s);
  const choices=computeDynamicFrontier(home.expansions,[0,50],Infinity,pending);
  for(const slot of choices)regions.push(fromSlot(slot,'open',slot.name));
  for(const slot of selected)regions.push(fromSlot(slot,'selected',slot.name));
  return {regions,selected};
}

function territoryMap(regions:MapRegion[], player:[number,number], zoom:number) {
  const x0=Math.min(...regions.map(r=>r.x0),player[0])-12, x1=Math.max(...regions.map(r=>r.x1),player[0])+12;
  const z0=Math.min(...regions.map(r=>r.z0),player[1])-12, z1=Math.max(...regions.map(r=>r.z1),player[1])+12;
  const px=(value:number)=>((value-x0)/(x1-x0)*100).toFixed(4)+'%';
  const py=(value:number)=>((z1-value)/(z1-z0)*100).toFixed(4)+'%';
  const spot=(x:number,z:number)=>'left:'+px(x)+';top:'+py(z);
  const cells=regions.map(region=>{
    const {slot,kind,label}=region;
    const style=spot(region.x0,region.z1)+';width:'+(region.x1-region.x0)/(x1-x0)*100+'%;height:'+(region.z1-region.z0)/(z1-z0)*100+'%';
    if(slot && (kind==='open'||kind==='selected')){
      const active=kind==='selected';
      return '<button type="button" data-slot="'+slot.id+'" class="studio-cell '+kind+'" style="'+style+'" aria-label="'+escapeStudioText(label)+'，'+(active?'已选，点此移出':'加入扩建')+'" aria-pressed="'+active+'" title="'+escapeStudioText(label)+'">'+(active?'✓':'+')+'</button>';
    }
    return '<span class="studio-cell '+kind+'" style="'+style+'" title="'+escapeStudioText(label)+'">'+(kind==='sport'?label:'')+'</span>';
  }).join('');
  const landmarks=ZONES.map(zone=>'<span class="studio-map-port" style="'+spot((zone.min[0]+zone.max[0])/2,(zone.min[1]+zone.max[1])/2)+'">'+zone.name+'</span>').join('');
  return '<div class="studio-map-scroll" tabindex="0" aria-label="家园全图，可滚动浏览"><div class="studio-map-plane" style="--map-ratio:'+((x1-x0)/(z1-z0))+';--map-zoom:'+zoom+'">'+cells+landmarks+
    '<span class="studio-map-player" role="img" aria-label="你的位置" title="你的位置" style="'+spot(...player)+'"></span></div></div>';
}

export function expansionPanel(life: LifeData, state:StudioUIState, zoom=1) {
  const home=ensureHome(life), pending=state.pending??[], layout=state.layout??'', creative=!!state.creative;
  const {regions,selected}=landRegions(life,pending);
  const last=selected.at(-1);
  const area=selected.reduce((n,s)=>n+(s.max[0]-s.min[0])*(s.max[1]-s.min[1]),0);
  const total=landQuote(home.expansions,pending,layout,!!home.sandboxFreeExpand,creative);
  const sum='合计 '+area.toLocaleString('zh-CN')+' m² · '+total+' 贝壳';
  const layoutOpts='<option value="">净地</option>'+STUDIO_LAYOUTS.map(l=>'<option value="'+l.id+'" '+(l.id===layout?'selected':'')+'>'+l.name+'</option>').join('');
  const focused=last??makeExpansionSlot(-2,2);
  const layoutPreview=layout ? '<canvas class="studio-layout-preview" width="360" height="190" data-preview-layout="'+layout+'" data-preview-slot="'+focused.id+'" aria-label="所选整景的俯视布置图"></canvas>' : '';
  const needs=total-life.coins;
  const locked=creative||!layout?[]:lockedLayoutItems(life,layout);
  const requiredLevel=locked.reduce((highest,item)=>Math.max(highest,item.unlockLevel),0);
  const neighbour=last ? regions.filter(r=>r.slot && r.slot.id!==last.id && ['owned','base','selected'].includes(r.kind) &&
    Math.abs(r.slot.gx-last.gx)+Math.abs(r.slot.gz-last.gz)===1).map(r=>r.kind==='base'?'主岛':r.label) : [];
  const adjacent=[...new Set(neighbour)].join('、');
  return '<div class="studio-expansion"><div class="studio-map"><div class="studio-map-caption"><b>家园全图</b><div><small>北 ↑</small><button type="button" data-map-zoom="out" aria-label="缩小地图" '+(zoom<=1?'disabled':'')+'>−</button><button type="button" data-map-zoom="in" aria-label="放大地图" '+(zoom>=4?'disabled':'')+'>＋</button></div></div>'+
    territoryMap(regions,state.player??[0,13],zoom)+
    '<div class="studio-map-key"><span>● 我的位置</span><span>■ 已有土地</span><span>＋ 可扩建</span><span>✓ 待确认</span></div></div>'+
    '<div class="studio-order"><div data-build-guide="land" data-reason="'+(!last?'pick':locked.length?'level':needs>0?'cost':'ready')+'" data-level="'+requiredLevel+'" data-missing="'+Math.max(0,needs)+'"></div><h3>'+(last?escapeStudioText(last.name):'选择相邻土地')+'</h3><p>'+(last?'与'+escapeStudioText(adjacent)+'接壤 · '+(last.max[0]-last.min[0])+' × '+(last.max[1]-last.min[1])+' m':'点地图上的加号，可连续选择相邻地块。')+'</p>'+
    '<label class="studio-field">新地布置<select data-studio-field="layout">'+layoutOpts+'</select></label>'+layoutPreview+
    (layout?'<small>整景 '+studioLayoutCost(layout,creative)+' 贝壳，放在最后选中的地块。</small>':'')+
    (home.sandboxFreeExpand&&!creative?'<button class="btn small" data-act="sandbox-expand" title="恢复养成模式的逐块定价">旧档免费扩地已开启 · 关闭</button>':'')+
    '<div class="studio-quote"><b>已选 '+selected.length+' 块</b><span>'+sum+'</span></div>'+
    '<button class="btn primary" data-act="confirm-expand" '+(!last||needs>0||locked.length?'disabled':'')+'>'+(locked.length?'家园 Lv.'+requiredLevel+' 解锁整景':needs>0?'还差 '+needs+' 贝壳':'确认开垦并布置')+'</button>'+
    '<button class="btn small" data-studio="cancelExpand">取消选地</button></div></div>';
}

export function paintLayoutPreview(canvas: HTMLCanvasElement) {
  const slot=resolveExpansionSlot(canvas.dataset.previewSlot??''), ctx=canvas.getContext('2d');
  if(!slot||!ctx)return;
  const id=canvas.dataset.previewLayout??'';
  const preview=createStudioLayout(id,slot,()=>0);
  const dx=slot.max[0]-slot.min[0], dz=slot.max[1]-slot.min[1], scale=Math.min(canvas.width/32,canvas.height/25)*.92;
  const x=(v:number)=>canvas.width/2+(v-(slot.min[0]+dx/2))*scale;
  const z=(v:number)=>canvas.height/2-(v-(slot.min[1]+dz/2))*scale;
  ctx.fillStyle='#d6e3cb';ctx.fillRect(0,0,canvas.width,canvas.height);
  for(const stroke of preview.strokes){
    const tool=STUDIO_BRUSHES.find(b=>b.id===stroke.type);
    if(!tool || !stroke.p.length)continue;
    ctx.strokeStyle=tool.color;ctx.fillStyle=tool.color;ctx.lineWidth=Math.max(1,stroke.w*scale);ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(x(stroke.p[0][0]),z(stroke.p[0][1]));
    for(const pt of stroke.p.slice(1))ctx.lineTo(x(pt[0]),z(pt[1]));
    if(stroke.type.endsWith('-area')){ctx.closePath();ctx.fill();}
    ctx.stroke();
  }
  for(const o of preview.objects){
    const def=BUILD_ITEMS[studioItemId(o.type)];
    if(!def)continue;
    ctx.save();ctx.translate(x(o.x),z(o.z));ctx.rotate(o.yaw);
    ctx.fillStyle=def.category==='house'?'#846952':def.category==='plant'?'#547b50':def.category==='animal'?'#b47853':'#928b78';
    ctx.fillRect(-def.width*o.scale*scale/2,-def.depth*o.scale*scale/2,Math.max(2,def.width*o.scale*scale),Math.max(2,def.depth*o.scale*scale));ctx.restore();
  }
}

function numberField(label:string,key:string,value:number,min:number,max:number,step:number,group='') {
  return '<label class="studio-field">'+label+'<input type="number" inputmode="decimal" data-studio-field="'+key+'" data-group="'+group+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+Number(value.toFixed(2))+'"></label>';
}

export function inspector(state:StudioUIState) {
  const p=state.selection, str=state.selectedStroke;
  if(!p&&!str)return '';
  let name='',fields='';
  if(p){
    const def=BUILD_ITEMS[p.itemId]; if(!def)return '';
    if(p.house)return '<section class="studio-inspector"><button class="btn" data-studio="remodel">'+houseTx(houseL('改建与装修','Remodel'))+'</button><button class="btn" data-studio="copyHouse">'+houseTx(houseL('复制住宅','Copy house'))+'</button><button class="btn" data-studio="delete">'+houseTx(houseL('拆除','Remove'))+'</button></section>';
    const caps=studioCapabilities(p.itemId);
    name=def.name;
    if(caps?.dimensions){
      const limits=studioDimensionLimits(def,p);
      fields+=numberField('面宽（米）','width',p.width??def.width*p.scale,limits.minWidth,limits.maxWidth,.01,'edit')+
        numberField('进深（米）','depth',p.depth??def.depth*p.scale,limits.minDepth,limits.maxDepth,.01,'edit');
    } else fields+=numberField('整体比例','scale',p.scale,.2,4,.05,'edit');
    fields+=numberField('朝向（°）','yaw',p.yaw*180/Math.PI,-360,360,1,'edit');
    if(caps?.ridge)fields+=numberField('屋脊高度（米）','ridgeRise',p.ridgeRise??Math.min(4,(p.width??def.width*p.scale)*.37),.35,4,.05,'edit');
    if(caps?.cabin){
      fields+='<label class="studio-field">木材<select data-studio-field="wood" data-group="edit">'+[['cedar','暖雪松'],['dark','炭化木'],['pale','浅白橡']].map(([id,label])=>'<option value="'+id+'" '+((p.wood??'cedar')===id?'selected':'')+'>'+label+'</option>').join('')+'</select></label>';
      for(const [key,label] of [['deck','前廊'],['chimney','烟囱']] as const)fields+='<label class="studio-check"><input type="checkbox" data-studio-field="'+key+'" data-group="edit" '+(p[key]!==false?'checked':'')+'>'+label+'</label>';
    }
  }else if(str){
    const b=STUDIO_BRUSHES.find(b=>b.id===str.type);name=b?yardName(b):'地形笔迹';
    if(fenceType(str.type))fields+='<button data-studio="gateLock">'+gateLabel(!!str.gates)+'</button>';
    if(!str.type.startsWith('yard-'))fields+=numberField('笔宽（米）','w',str.w,.55,7,.05,'strokeEdit');
    if(b?.category==='water')fields+=numberField('水面高程（米）','level',str.level??0,-24,24,.01,'strokeEdit')+numberField('水深（米）','bed',str.bed??.8,.2,4,.01,'strokeEdit');
    if(['raise-land','lower-land','level-land'].includes(str.type))fields+=numberField('力度','strength',str.strength??.6,.1,1.5,.1,'strokeEdit');
    if(str.type==='fence')fields+='<small>拖动场景中的控制点可改变栅栏走向。</small>';
  }
  return '<section class="studio-inspector"><div class="studio-section-head"><h3>'+escapeStudioText(name)+'</h3><button class="b-fold" data-studio="deselect">结束编辑</button></div><div class="studio-fields">'+fields+'</div><div class="studio-edit-actions">'+(p?'<button class="btn small" data-studio="duplicate">复制</button>':'')+'<button class="btn small" data-studio="delete">删除</button></div></section>';
}

export function brushPanel(state:StudioUIState, category:string) {
  const current=STUDIO_BRUSHES.find(b=>b.id===state.brush);
  const families=[['terrain','地形'],['water','水系'],['grass','草地'],['decor','道路与栅栏'],['paving','原有铺地']];
  const tabs=families.map(([id,name])=>'<button class="b-tab '+(category===id?'on':'')+'" data-brush-family="'+id+'">'+name+'</button>').join('');
  const brushList=STUDIO_BRUSHES.filter(b=>b.category===category).map(b=>'<button class="studio-brush '+(state.brush===b.id?'on':'')+'" data-studio="brush" data-value="'+b.id+'"><i style="background:'+b.color+'"></i>'+yardName(b)+'</button>').join('');
  let values='';
  if(current && current.category===category){
    if(current.id.startsWith('yard-'))values+='<small>'+yardHint(current.id)+'</small>';
    else values+=numberField('笔宽（米）','brushWidth',state.brushWidth??current.width,.55,7,.05);
    if(['raise-land','lower-land','level-land'].includes(current.id))values+=numberField('力度','strength',state.strength??.6,.1,1.5,.1);
    if(current.category==='water')values+=numberField('水位偏移（米）','level',state.level??0,-3,3,.1)+numberField('水深（米）','bed',state.bed??.8,.2,4,.1);
  }
  return '<div class="studio-filters">'+tabs+'</div>'+(category==='paving'?'<div class="b-finishes">'+[['stone','青石径'],['earth','夯土路'],['border','低矮种植带']].map(([id,name])=>'<button class="b-finish" data-act="'+id+'"><i class="swatch-'+id+'"></i>'+name+'</button>').join('')+'</div>':'<div class="studio-brush-list">'+brushList+'</div><div class="studio-fields">'+values+'</div>');
}

