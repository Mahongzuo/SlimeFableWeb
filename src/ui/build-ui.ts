import './build-studio.css';
import '../home/houses/living.css';
import {teachingSowing} from '../journey/signals';
import {L,tx} from '../i18n/locale';
import {handIcon, iconFromLegacy} from './hand-icons';
import {brushPanel, buildHintBar, escapeStudioText, expansionPanel, inspector, libraryCategories, libraryResults, paintLayoutPreview, type StudioUIState} from './build-studio';
import {ALL_BRUSHES as STUDIO_BRUSHES} from '../home/studio/terrain';
import type {BuildTool} from '../home/builder';
import {HOME_PRESETS} from '../home/build-catalog';
import {
  BUILTIN_VOXEL_BLUEPRINTS,
  VOXEL_CATALOG,
  VOXEL_DYES,
  VOXEL_GROUPS,
  isVoxelUnlocked,
  voxelUnitPrice,
  type VoxelGroup,
} from '../home/voxel-catalog';
import {ensureHome, type ExpansionThemeId, type LifeData} from '../life/state';
import {isPresetUnlocked} from '../life/unlocks';
import {buySeed, shopSeedList} from '../life/cultivation';
import {CROP_META, CROPS, ITEMS, type CropCategory} from '../life/catalog';
import {TREE_SPECIES, buySapling, type TreeSpecies} from '../life/orchard';
import {buildAssetSummary, MAX_LAYOUT_SNAPSHOTS} from '../life/home-snapshots';
export interface BuildUIHandlers {
  studio?(action:string,value?:any):void;
  openOrchardHelp?(): void;
  setTool(tool: BuildTool): void;
  restore(redo: boolean): void;
  transform(scale: boolean): void;
  selectItem(id: string): void;
  toggleDemolish(): void;
  applyPreset(id: string): void;
  setExpandMode(on: boolean): void;
  selectFrontierSlot(slotId: string): void;
  selectExpansionTheme(theme: ExpansionThemeId): void;
  toggleSandboxFreeExpand(): void;
  confirmExpand(): void;
  setVoxelMode(on: boolean): void;
  selectVoxelBlock(id: string): void;
  setVoxelTint(hex: number | null): void;
  selectVoxelBlueprint(id: string): void;
  saveVoxelBlueprint(): void;
  saveSnapshot?(name: string): void;
  restoreSnapshot?(id: string): void;
  deleteSnapshot?(id: string): void;
  exit(): void;
}

export interface BuildUIState {
  planet?:{items:[string,string][];plans:{id:string;name:string}[];editing?:string;snap:boolean;hint:string};
  studio?:StudioUIState;
  selectedId: string;
  demolish: boolean;
  expandMode: boolean;
  voxelMode?: boolean;
  selectedVoxelId?: string;
  voxelTint?: number | null;
  voxelBlueprintId?: string;
  souvenirCount?: number;
  selectedSlotId: string | null;
  selectedTheme: ExpansionThemeId;
  tool?: BuildTool;
  presetId?: string;
  canUndo?: boolean;
  canRedo?: boolean;
  frontierFocus?: [number, number];
}

type DockTab = 'library' | 'voxel' | 'preset' | 'expand' | 'ground' | 'snapshots';
const CATS: [DockTab,string][] = [
  ['library','素材库'],['expand','扩地'],['ground','地形'],['preset','景组'],['voxel','积木'],['snapshots','快照'],
];

type ShopTab = CropCategory | 'all' | 'trees';
const SHOP_CATS: [ShopTab, string][] = [
  ['all', '全部作物'],
  ['trees', '树苗'],
  ['veg', '蔬果'],
  ['fruit', '瓜果'],
  ['grain', '谷茶'],
  ['flower', '花卉'],
  ['special', '元素特产'],
];

const EL_BADGES = [
  `${handIcon('el-water', {size: 13})}水`,
  `${handIcon('el-wind', {size: 13})}风`,
  `${handIcon('el-fire', {size: 13})}火`,
  `${handIcon('el-electro', {size: 13})}雷`,
  `${handIcon('el-void', {size: 13})}暗`,
  `${handIcon('el-geo', {size: 13})}物`,
] as const;

/** Storybook-styled build workbench (Props + Voxel-Craft + Territory Expansion + Seed Shop & Picker). */
export class BuildUI {
  readonly root: HTMLElement;
  private dock: HTMLElement;
  private shopEl: HTMLElement;
  private tab: DockTab = 'library';
  private libraryCategory = 'all';
  private brushFamily = 'terrain';
  private search = '';
  private mapZoom = 1;
  private voxelGroup: VoxelGroup = 'struct';
  private collapsed = false;
  private open = false;
  private shopOpen = false;
  private shopCat: ShopTab = 'all';
  private lastLife: LifeData | null = null;
  private hintsOn = true;
  private hintSignature = '';
  private hintsEl: HTMLElement;
  private state: BuildUIState = {
    selectedId: '',
    demolish: false,
    expandMode: false,
    voxelMode: false,
    selectedVoxelId: 'vx-plaster',
    voxelTint: null,
    voxelBlueprintId: '',
    souvenirCount: 0,
    selectedSlotId: null,
    selectedTheme: 'farmland',
  };

  /** Use the same dock and shop, restoring the island controller and filters on departure. */
  bindPlanet(actions:Partial<BuildUIHandlers>){
    const old=this.h,state=this.state,category=this.libraryCategory,search=this.search,tab=this.tab;
    this.h={...old,...actions};this.libraryCategory='farm';this.search='';
    this.root.classList.add('planet-tools');
    return ()=>{this.closeSeedShop();this.show(false);this.root.classList.remove('planet-tools');this.h=old;this.state=state;this.libraryCategory=category;this.search=search;this.tab=tab;this.shopEl.onclick=null;};
  }

  constructor(private h: BuildUIHandlers) {
    this.root = document.createElement('div');
    this.root.id = 'build-ui';
    this.root.innerHTML = `<div class="build-dock card grain hidden"></div><div class="seed-shop-wrap hidden"></div><div class="build-hint-slot"></div>`;
    document.body.appendChild(this.root);
    this.dock = this.root.querySelector('.build-dock')!;
    this.shopEl = this.root.querySelector('.seed-shop-wrap')!;
    this.hintsEl = this.root.querySelector('.build-hint-slot')!;
    try { this.hintsOn = localStorage.getItem('slimefable.build-hints.v1') !== '0'; } catch { /* Storage is optional. */ }
    this.hintsEl.addEventListener('click', e => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-hints]');
      if (!btn) return;
      this.hintsOn = btn.dataset.hints === 'show';
      try { localStorage.setItem('slimefable.build-hints.v1', this.hintsOn ? '1' : '0'); } catch { /* Storage is optional. */ }
      this.hintSignature = '';
      this.renderHints();
    });
    new MutationObserver(() => this.renderHints()).observe(this.root, {childList: true});

    this.dock.addEventListener('input', e => {
      const target=e.target as HTMLInputElement;
      if(!target.hasAttribute('data-library-search') || !this.lastLife)return;
      this.search=target.value;
      const results=this.dock.querySelector('.studio-results');
      if(results){results.innerHTML=this.libraryCards(); results.scrollTop=0;}
      this.dock.querySelectorAll('[data-library-cat]').forEach(el=>{
        const selected=!this.search.trim() && (el as HTMLElement).dataset.libraryCat===this.libraryCategory;
        el.classList.toggle('on',selected);el.setAttribute('aria-pressed',String(selected));
      });
    });
    this.dock.addEventListener('change', e => {
      const target=e.target as HTMLInputElement|HTMLSelectElement;
      const field=target.dataset.studioField;
      if(!field)return;
      let value:string|number|boolean=target.value;
      if(target instanceof HTMLInputElement && target.type==='number'){
        if(!target.value.trim()|| !target.validity.valid || !Number.isFinite(target.valueAsNumber)){this.render();return;}
        value=target.valueAsNumber;
        if(field==='yaw')value=value*Math.PI/180;
      }else if(target instanceof HTMLInputElement && target.type==='checkbox')value=target.checked;
      const group=target.dataset.group;
      this.h.studio?.(group||field, group?{[field]:value}:value);
    });
    this.dock.addEventListener('keydown', e => {
      const target=e.target as HTMLElement;
      if(target.matches('input,select') && !['F1','Escape','Tab'].includes(e.key)){
        e.stopPropagation();
        if(e.key==='Enter' && !e.isComposing && target.matches('input[type="number"]'))target.blur();
      }
    });
    this.dock.addEventListener('click', e => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act],[data-cat],[data-item],[data-preset],[data-slot],[data-theme],[data-vgroup],[data-vblock],[data-vdye],[data-vbp],[data-studio],[data-library-cat],[data-brush-family],[data-map-zoom],[data-snap-restore],[data-snap-del]');
      if (!btn) return;
      if (btn.dataset.snapRestore) { this.h.restoreSnapshot?.(btn.dataset.snapRestore); return; }
      if (btn.dataset.snapDel) { this.h.deleteSnapshot?.(btn.dataset.snapDel); return; }
      if (btn.dataset.act === 'snap-save') {
        const input = this.dock.querySelector<HTMLInputElement>('[data-snap-name]');
        this.h.saveSnapshot?.(input?.value ?? '');
        if (input) input.value = '';
        return;
      }
      if(btn.dataset.mapZoom){
        this.mapZoom=Math.max(1,Math.min(4,this.mapZoom*(btn.dataset.mapZoom==='in'?2:.5)));
        this.render();return;
      }
      if (btn.dataset.libraryCat) {
        this.libraryCategory=btn.dataset.libraryCat;this.search='';this.render();return;
      }
      if (btn.dataset.brushFamily) {
        this.brushFamily=btn.dataset.brushFamily;
        if(this.brushFamily==='paving')this.h.setTool('stone');
        else {const b=STUDIO_BRUSHES.find(b=>b.category===this.brushFamily);if(b)this.h.studio?.('brush',b.id);}
        this.render();return;
      }
      if (btn.dataset.studio) {
        const action=btn.dataset.studio;
        if(action==='cancelExpand')this.tab='library';
        this.h.studio?.(action,action==='creative'?!this.state.studio?.creative:btn.dataset.value);
        return;
      }
      if (btn.dataset.act === 'collapse') { this.collapsed = !this.collapsed; this.render(); return; }
      if (btn.dataset.act === 'undo' || btn.dataset.act === 'redo') { this.h.restore(btn.dataset.act === 'redo'); return; }
      if (btn.dataset.act === 'rotate' || btn.dataset.act === 'scale') { this.h.transform(btn.dataset.act === 'scale'); return; }
      if (['stone', 'earth', 'border', 'move'].includes(btn.dataset.act ?? '')) { this.h.setTool(btn.dataset.act as BuildTool); return; }
      if (btn.dataset.vgroup) { this.voxelGroup = btn.dataset.vgroup as VoxelGroup; this.render(); return; }
      if (btn.dataset.vblock) { this.h.selectVoxelBlock(btn.dataset.vblock); return; }
      if (btn.dataset.vdye !== undefined) {
        const raw = btn.dataset.vdye;
        this.h.setVoxelTint(raw === 'none' ? null : Number(raw));
        return;
      }
      if (btn.dataset.vbp) { this.h.selectVoxelBlueprint(btn.dataset.vbp); return; }
      if (btn.dataset.act === 'save-vbp') { this.h.saveVoxelBlueprint(); return; }
      if (btn.dataset.cat) {
        const nextTab = btn.dataset.cat as DockTab;
        this.tab = nextTab;
        if (nextTab === 'expand') {this.mapZoom=1;this.h.setExpandMode(true);}
        else if (nextTab === 'voxel') this.h.setVoxelMode(true);
        else if (nextTab === 'ground') {
          const current=STUDIO_BRUSHES.find(b=>b.id===this.state.studio?.brush);
          const brush=current??STUDIO_BRUSHES.find(b=>b.category==='terrain');
          if(brush){this.brushFamily=brush.category;this.h.studio?.('brush',brush.id);}
        }else this.h.setTool('place');
        this.render();
        return;
      }
      if (btn.dataset.item) { this.h.selectItem(btn.dataset.item); return; }
      if (btn.dataset.preset) { this.h.applyPreset(btn.dataset.preset); return; }
      if (btn.dataset.slot) { this.h.selectFrontierSlot(btn.dataset.slot); return; }
      if (btn.dataset.theme) { this.h.selectExpansionTheme(btn.dataset.theme as ExpansionThemeId); return; }
      if (btn.dataset.act === 'demolish') this.h.toggleDemolish();
      else if (btn.dataset.act === 'confirm-expand') this.h.confirmExpand();
      else if (btn.dataset.act === 'sandbox-expand') this.h.toggleSandboxFreeExpand();
      else if (btn.dataset.act === 'exit') this.h.exit();
    });
  }

  get isShopOpen() { return this.shopOpen; }

  show(on: boolean, life?: LifeData, nextState?: Partial<BuildUIState>) {
    if (on && !this.open) {
      this.collapsed = false;
      this.tab = nextState?.voxelMode ? 'voxel' : 'library';
    }
    this.open = on;
    if (life) this.lastLife = life;
    if (nextState) {
      const leftMap=this.state.expandMode && nextState.expandMode===false && this.tab==='expand';
      this.state = {...this.state, ...nextState};
      if(leftMap)this.tab='library';
      if (nextState.expandMode) this.tab = 'expand';
      else if (nextState.voxelMode) this.tab = 'voxel';
    }
    this.dock.classList.toggle('hidden', !on);
    if (on) this.render();
    else this.renderHints();
  }

  get guideSlot(){
    return this.dock.querySelector<HTMLElement>('[data-build-guide]')??undefined;
  }

  private renderHints() {
    const workshop = !!this.root.querySelector('.house-workshop');
    const visible = this.open && !this.shopOpen;
    const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const selected = this.state.studio?.selection;
    const signature = [visible, this.hintsOn, this.tab, !!this.state.demolish, workshop, touch, selected?.id ?? '', selected?.itemId ?? '', selected?.house ? 1 : 0, this.state.studio?.selectedStroke ? 1 : 0].join('|');
    if (signature === this.hintSignature) return;
    this.hintSignature = signature;
    this.hintsEl.innerHTML = visible ? buildHintBar({
      tab: this.tab,
      demolish: this.state.demolish,
      workshop,
      touch,
      selection: selected,
      stroke: !!this.state.studio?.selectedStroke,
    }, this.hintsOn) : '';
  }

  private libraryCards() {
    if(!this.lastLife)return '';
    return libraryResults(this.lastLife,this.state.selectedId,this.libraryCategory,this.search,!!this.state.studio?.creative);
  }

  render() {
    if (!this.open || !this.lastLife) return;
    const life = this.lastLife;
    const studio=this.state.studio??{};
    const hasSelection=!!(studio.selection||studio.selectedStroke);
    this.dock.classList.toggle('studio-map-open', this.tab==='expand'&&!this.collapsed);
    this.dock.classList.add('studio-dock');
    const oldMap=this.dock.querySelector('.studio-map-scroll');
    const mapScroll=oldMap?[oldMap.scrollLeft,oldMap.scrollTop]:null;
    const oldResults=this.dock.querySelector('.studio-results');
    const resultsScroll=oldResults?.scrollTop??0;
    const dockScroll=this.dock.scrollTop;

    const home = ensureHome(life);
    const planet=this.state.planet;
    const tabs = CATS.filter(([k])=>!planet||['library','preset','voxel','snapshots'].includes(k)).map(([k, label]) =>
      `<button class="b-tab ${this.tab === k ? 'on' : ''}" data-cat="${k}">${label}</button>`,
    ).join('');

    let bodyHtml = '';
    this.dock.classList.toggle('folded', this.collapsed);
    if (this.collapsed) {
      this.dock.innerHTML = '<button class="btn" data-act="collapse">展开建造</button><button class="btn small" data-studio="help">帮助</button><button class="btn small" data-act="exit">完成</button>';
      this.renderHints();
      return;
    }

    if (this.tab === 'voxel') {
      const souvCount = this.state.souvenirCount ?? 0;
      const groupTabs = VOXEL_GROUPS.map(([g, name]) =>
        `<button class="b-tab ${this.voxelGroup === g ? 'on' : ''}" data-vgroup="${g}">${name}</button>`,
      ).join('');
      const dyesHtml = VOXEL_DYES.map(d => {
        const sel = (d.hex === null && this.state.voxelTint == null) || (d.hex !== null && this.state.voxelTint === d.hex);
        return `<button class="vx-dye ${sel ? 'sel' : ''}" data-vdye="${d.hex === null ? 'none' : d.hex}" style="background:${d.css}" title="染色：${d.name}"></button>`;
      }).join('');
      const blocks = VOXEL_CATALOG.filter(b => b.group === this.voxelGroup).map(b => {
        const unlocked = isVoxelUnlocked(life, b.id, souvCount);
        const price = voxelUnitPrice(life, b.id);
        const sel = !this.state.demolish && !this.state.voxelBlueprintId && this.state.selectedVoxelId === b.id;
        const hexCss = '#' + b.color.toString(16).padStart(6, '0');
        return `<button class="b-card ${sel ? 'sel' : ''} ${unlocked ? '' : 'locked'}" data-vblock="${b.id}" title="${b.desc}">
          <div class="vx-swatch" style="background:${hexCss}">${b.icon}</div>
          <b>${b.name}</b>
          <small>${unlocked ? (price === 0 ? '免费' : `${handIcon('shell', {size: 13})} ${price}`) : `${handIcon('lock', {size: 13})} 史海解锁`}</small>
        </button>`;
      }).join('');
      const allBps = [...BUILTIN_VOXEL_BLUEPRINTS, ...(home.voxelBlueprints ?? [])];
      const bpsHtml = allBps.map(bp =>
        `<button class="btn small ${this.state.voxelBlueprintId === bp.id ? 'primary' : ''}" data-vbp="${bp.id}">${handIcon('build', {size: 14})} ${escapeStudioText(bp.name)} (${bp.blocks.length})</button>`,
      ).join('');
      bodyHtml = `
        <div class="vx-bar">${groupTabs}</div>
        <div class="vx-dyes"><small>绘本染色：</small>${dyesHtml}</div>
        <div class="b-strip">${blocks}</div>
        <div class="vx-bp-row">
          ${bpsHtml}
          <button class="btn small" data-act="save-vbp" title="把镜头中心6米内的自建积木存为蓝图">${handIcon('save', {size: 14})} 存为蓝图</button>
        </div>`;
    } else if(this.tab==='snapshots'&&planet){
      bodyHtml='<div class="snap-create"><input data-snap-name maxlength="18" placeholder="本星布局名称"><button class="btn" data-act="snap-save">保存当前布局 ('+planet.plans.length+'/3)</button></div>'+planet.plans.map(p=>'<div class="b-actions">'+escapeStudioText(p.name)+' <button class="btn" data-snap-restore="'+escapeStudioText(p.id)+'">恢复</button><button class="btn" data-snap-del="'+escapeStudioText(p.id)+'">删除</button></div>').join('');
    } else if (this.tab === 'snapshots') {
      const assets = buildAssetSummary(life);
      const snaps = home.snapshots ?? [];
      const snapCards = snaps.length
        ? snaps.map(s => `<div class="snap-row">
            <div><b>${handIcon('snapshot', {size: 15})} ${escapeStudioText(s.name)}</b><small>${s.placed.length} 件摆件 · ${s.voxels.length} 积木 · ${s.strokes.length} 地形 · ${new Date(s.savedAt).toLocaleString('zh-CN', {month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'})}</small></div>
            <div class="row">
              <button type="button" class="btn small primary" data-snap-restore="${s.id}">恢复</button>
              <button type="button" class="btn small" data-snap-del="${s.id}">删除</button>
            </div>
          </div>`).join('')
        : '<p class="snap-empty">尚未保存布局方案，最多可存 3 套，随时恢复或切换。</p>';
      bodyHtml = `<div class="snap-panel">
        <div class="snap-assets">
          <span>${handIcon('museum', {size: 14})} 摆件 <b>${assets.placedCount}</b></span>
          <span>${handIcon('voxel', {size: 14})} 积木 <b>${assets.voxelCount}</b></span>
          <span>${handIcon('map', {size: 14})} 扩地 <b>${assets.expansionCount}</b></span>
          <span>${handIcon('tree', {size: 14})} 果树 <b>${assets.treeCount}</b></span>
          <span>${handIcon('furniture', {size: 14})} 小院家具 <b>${assets.furnitureCount}</b></span>
          <span>${handIcon('shell', {size: 14})} 建造总投入 <b>${assets.investedShells}</b></span>
        </div>
        <div class="snap-create">
          <input type="text" data-snap-name maxlength="18" placeholder="输入方案名称（如：江南茶院）" aria-label="布局方案名称">
          <button type="button" class="btn small primary" data-act="snap-save">${handIcon('save', {size: 14})} 保存当前布局 (${snaps.length}/${MAX_LAYOUT_SNAPSHOTS})</button>
          ${home.autoBackup ? `<button type="button" class="btn small" data-snap-restore="auto-backup">${handIcon('rewind', {size: 14})} 回滚进入建造前</button>` : ''}
        </div>
        <div class="snap-list">${snapCards}</div>
      </div>`;
    } else if (this.tab === 'ground') {
      bodyHtml=brushPanel(studio,this.brushFamily);
    } else if (this.tab === 'expand') {
      bodyHtml=expansionPanel(life,studio,this.mapZoom);
    } else if (this.tab === 'preset') {
      bodyHtml = `<div class="b-strip">${HOME_PRESETS.map(p => {
        const unlocked = studio.creative || isPresetUnlocked(life, p.id);
        return `<button class="b-preset ${unlocked ? '' : 'locked'}" data-preset="${p.id}">
          <strong>${p.name}</strong>
          <small>${p.subtitle}</small>
          <span class="b-price">${unlocked ? `${handIcon('shell', {size: 13})} ${studio.creative?0:p.discountPrice} 预览景组` : `${handIcon('lock', {size: 13})} Lv.${p.unlockLevel} 解锁`}</span>
        </button>`;
      }).join('')}</div>`;
    } else {
      bodyHtml = '<label class="studio-search"><span>搜索</span><input type="search" data-library-search autocomplete="off" aria-label="搜索全部素材" placeholder="木屋、石桥、柳树…" value="'+escapeStudioText(this.search)+'"></label>'+
        '<div class="studio-filters">'+libraryCategories.map(([id,name])=>'<button class="b-tab '+(!this.search && this.libraryCategory===id?'on':'')+'" data-library-cat="'+id+'" aria-pressed="'+(!this.search && this.libraryCategory===id)+'">'+name+'</button>').join('')+'</div>'+
        '<div class="b-strip studio-results">'+this.libraryCards()+'</div>';
    }

    if(planet&&this.tab==='library'){
      bodyHtml='<details class="planet-extras"><summary>生活设施与果树</summary>'+planet.items.map(([id,name])=>'<button class="btn small" data-item="'+id+'">'+escapeStudioText(name)+'</button>').join('')+'</details>'+bodyHtml;
    }
    const activePreset = HOME_PRESETS.find(p => p.id === this.state.presetId);
    const footText = this.tab === 'voxel'
      ? '左键贴面堆叠搭建 · <b>Shift+左键</b> 直线拉墙 · <b>Alt+左键</b> 吸取积木 · <b>Q/E</b> 旋转瓦坡阶梯 · 木栅栏围成圈自动成为牧场！'
      : this.tab === 'snapshots'
        ? '可保存最多 3 套家园布局，恢复时自动按实付差额结算或退还贝壳。'
        : this.tab === 'expand'
        ? ''
        : activePreset ? activePreset.name + ' · 点地面确认整组摆放'
          : this.tab === 'ground' ? (this.brushFamily==='paving'?'点地面铺设一块。':'在扩建地拖画，松手完成一笔。')
            : hasSelection?'拖动场景手柄，或输入数值调整。':'点素材后轻点地面摆放。双指移动、缩放视野。';

    const guide=this.guideSlot?.firstElementChild;
    this.dock.innerHTML = `
      <div class="b-head">
        <div class="b-title">
          <strong>${handIcon('build', {size: 18})} 家园建造</strong><button class="b-fold" data-act="collapse" aria-label="收起素材库">收起</button>
          <span class="chip" title="现有贝壳">${handIcon('shell', {size: 14})} ${life.coins}</span>
          <button class="studio-mode" data-studio="creative" aria-pressed="${!!studio.creative}" title="${tx(L('切换岛屿与交换蓝图','Islands & blueprints'))}">${studio.creative?tx(L('创造岛','Creative')):tx(L('养成岛','Garden'))+' · Lv.'+home.level} ⇄</button>
        </div>
        ${this.tab==='expand'||planet?'':'<div data-build-guide="tools"></div>'}
        <div class="b-tabs" aria-label="建造分类">${tabs}</div>
        <div class="b-actions">
          <button class="btn small primary" data-studio="house">${tx(L('自由建房','Design a home'))}</button>
          ${!planet?'<button class="btn small" data-studio="kit">'+tx(L('庭院工具','Yard tools'))+'</button>':''}
          ${planet?'<button class="btn small" data-studio="seeds">种子商店</button><button class="btn small" data-studio="snap">'+(planet.snap?'吸附 ✓':'自由放置')+'</button><button class="btn small" data-studio="center">定位</button>':''}
          ${this.tab !== 'expand' && this.tab !== 'voxel' ? '<button class="btn small" data-studio="selectTool">选择编辑</button>' : ''}
          ${this.tab !== 'expand' ? '<button class="btn small" data-act="rotate">旋转</button>' : ''}
          ${this.tab === 'library'&&!hasSelection ? '<button class="btn small" data-act="scale">缩放</button>' : ''}
          <button class="btn small" data-act="undo" ${this.state.canUndo ? '' : 'disabled'}>撤销</button>
          <button class="btn small" data-act="redo" ${this.state.canRedo ? '' : 'disabled'}>重做</button>
          ${this.tab!=='expand' ? `<button class="btn small ${this.state.demolish ? 'primary' : ''}" data-act="demolish">${this.state.demolish ? '拆除中' : '拆除'}</button>` : ''}
          <button class="btn small" data-studio="help">F1 帮助</button>
          <button class="btn small" data-act="exit">完成 <span class="key">V</span></button>
        </div>
      </div>
      ${this.tab!=='expand' && hasSelection?inspector(studio):''}
      ${bodyHtml}
      <div class="b-foot">${planet?escapeStudioText(planet.hint):footText}</div><output class="b-status"></output>
    `;
    if(guide)this.guideSlot?.append(guide);
    const preview=this.dock.querySelector<HTMLCanvasElement>('[data-preview-layout]');
    if(preview)paintLayoutPreview(preview);
    const map=this.dock.querySelector('.studio-map-scroll');
    if(map && mapScroll){map.scrollLeft=mapScroll[0];map.scrollTop=mapScroll[1];}
    const results=this.dock.querySelector('.studio-results');
    if(results)results.scrollTop=resultsScroll;
    this.dock.scrollTop=dockScroll;
    this.renderHints();
  }

  setStatus(reason: string) {
    const el = this.dock.querySelector<HTMLElement>('output');
    if (!el || el.dataset.zh === reason) return;
    el.dataset.zh = reason;
    el.textContent = reason;
  }

  openSeedShop(life: LifeData, dayKey: string, onBought: (msg: string) => void, onClose: () => void) {
    this.shopOpen = true;
    this.shopEl.classList.remove('hidden');
    const draw = () => {
      const all = shopSeedList(life, dayKey);
      const filtered = this.shopCat === 'all' ? all : all.filter(s => s.category === this.shopCat);
      const catTabs = SHOP_CATS.map(([k, label]) =>
        `<button class="b-tab ${this.shopCat === k ? 'on' : ''}" data-scat="${k}">${label}</button>`,
      ).join('');
      const shellSm = handIcon('shell', {size: 13});
      const treeCards = this.shopCat === 'trees' ? Object.entries(TREE_SPECIES).map(([id, spec]) => {
        const stock = life.bag[spec.saplingId] ?? 0;
        const buttons = [1, 5].map(qty =>
          `<button class="btn small ${qty === 1 ? 'primary' : ''}" data-sapling="${id}" data-qty="${qty}" ${life.coins < qty * spec.price ? 'disabled' : ''}>买 ${qty} 株 · ${shellSm}${spec.price * qty}</button>`
        ).join('');
        return `<div class="seed-item"><div class="s-top"><b>${iconFromLegacy(spec.icon, {size: 15})} ${spec.name}苗</b><span class="chip mute">背包 ${stock}</span></div>
          <small>${spec.fruitId ? '20 分钟可采首果，每 15 分钟再结果' : '15 分钟成树'} · 树冠宽约 ${(spec.crownRadius * 2).toFixed(1)} 米</small>
          <div class="s-buy-row">${buttons}</div></div>`;
      }).join('') : '';
      this.shopEl.innerHTML = `<div class="overlay"><div class="seed-shop card grain">
        <header>
          <div><h2>${handIcon('sprout', {size: 22})} 家园种子铺</h2><small>${this.shopCat === 'trees' ? '带树苗到已购扩建地，选「种树」亲手栽下或让史莱姆逐棵造林。' : '32 种作物 · 收获后可投入水磨坊、茶坊、酿造桶或窑炉加工'}</small></div>
          <div class="row"><span>${shellSm} ${life.coins}</span>${this.shopCat === 'trees' ? '<button class="btn small" data-shop-help>F1 帮助</button>' : ''}<button class="btn small" data-sclose>关上</button></div>
        </header>
        <div class="b-tabs shop-tabs">${catTabs}</div>
        <div class="seed-grid">${treeCards}${filtered.map(s => {
          const owned = life.bag[s.id] ?? 0;
          const elTag = EL_BADGES[s.preferredElement] ?? EL_BADGES[0];
          return `<div class="seed-item ${s.special ? 'special' : ''}">
            <div class="s-top">
              <b>${iconFromLegacy(s.icon, {size: 15})} ${s.name}</b>
              <span class="s-tags">
                <span class="chip mute">${elTag}</span>
                ${s.waterSensitive ? '<span class="chip warn">怕涝</span>' : ''}
                ${s.special ? '<span class="chip stamp">特供</span>' : ''}
              </span>
            </div>
            <small>${s.growMin}分钟成熟 · 售价 ${shellSm}${ITEMS[CROPS[s.id].crop]?.price ?? 0}${owned ? ` · 背包 ${owned}` : ''}</small>
            <div class="s-buy-row">
              <button class="btn small primary" data-buy="${s.id}" data-qty="1" ${life.coins < s.price ? 'disabled' : ''}>买1 · ${shellSm}${s.price}</button>
              <button class="btn small" data-buy="${s.id}" data-qty="5" ${life.coins < s.price * 5 ? 'disabled' : ''}>买5 · ${shellSm}${s.price * 5}</button>
            </div>
          </div>`;
        }).join('')}</div>
      </div></div>`;
    };
    draw();
    this.renderHints();
    this.shopEl.onclick = (e: Event) => {
      if ((e.target as HTMLElement).classList.contains('overlay')) { this.closeSeedShop(); onClose(); return; }
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-buy],[data-sapling],[data-sclose],[data-scat],[data-shop-help]');
      if (!t) return;
      if (t.dataset.shopHelp !== undefined) { this.h.openOrchardHelp?.(); return; }
      if (t.dataset.scat) { this.shopCat = t.dataset.scat as ShopTab; draw(); return; }
      if (t.dataset.sclose !== undefined) { this.closeSeedShop(); onClose(); return; }
      if (t.dataset.sapling) {
        const species = t.dataset.sapling as TreeSpecies, qty = Number(t.dataset.qty);
        if (buySapling(life, species, qty)) { onBought(`购入${TREE_SPECIES[species].name}苗 ×${qty}`); draw(); }
        return;
      }
      if (t.dataset.buy) {
        const qty = Number(t.dataset.qty ?? 1) || 1;
        const res = buySeed(life, t.dataset.buy, qty);
        if (res.ok) { onBought(`购入 ${ITEMS[t.dataset.buy].name} ×${qty}`); draw(); }
      }
    };
  }

  openSeedPicker(life: LifeData, onPick: (seedId: string) => void, onClose: () => void,shop?:()=>void) {
    this.shopOpen = true;
    this.shopEl.classList.remove('hidden');
    const home = ensureHome(life);
    const manual=teachingSowing.get(life)?.();
    const ownedSeeds = Object.keys(life.bag)
      .filter(id => !!CROPS[id] && (life.bag[id] ?? 0) > 0)
      .sort((a, b) => CROPS[a].growMs - CROPS[b].growMs);
    const lastSeed = home.lastSeed && (life.bag[home.lastSeed] ?? 0) > 0 ? home.lastSeed : null;

    this.shopEl.innerHTML = `<div class="overlay"><div class="seed-shop seed-picker card grain">
      <header>
        <div><h2>${handIcon('sprout', {size: 22})} 选择要种下的作物</h2><small>${tx(manual?'试试萝卜种子。播种后切换到水属性，亲手给幼苗浇水。':'点选种子即可播种并浇水。梯田入口或星球商店可以补种。')}</small></div>
        <div class="row">
          ${shop?'<button class="btn small" data-shop>种子商店</button>':''}
          ${lastSeed ? `<button class="btn small primary" data-pick="${lastSeed}">${handIcon('sparkle', {size: 14})} 再种${ITEMS[lastSeed].name}</button>` : ''}
          <button class="btn small" data-sclose>取消</button>
        </div>
      </header>
      <div class="seed-grid">${ownedSeeds.map(id => {
        const def = ITEMS[id];
        const crop = CROPS[id];
        const meta = CROP_META[id];
        const elTag = EL_BADGES[meta?.preferredElement ?? 0];
        return `<button class="seed-item seed-pick-btn${manual&&id==='seed-radish'?' ad-seed':''}" data-pick="${id}">
          <div class="s-top">
            <b>${iconFromLegacy(def.icon, {size: 15})} ${def.name}</b>
            <span class="s-tags">
              <span class="chip mute">${elTag}</span>
              ${meta?.waterSensitive ? '<span class="chip warn">怕涝</span>' : ''}
              <span class="chip sea">×${life.bag[id]}</span>
            </span>
          </div>
          <small>${Math.round(crop.growMs / 60_000)} 分钟成熟 · 收获 ${crop.yield[0]}~${crop.yield[1]} 个</small>
        </button>`;
      }).join('')}</div>
    </div></div>`;

    this.renderHints();
    this.shopEl.onclick = (e: Event) => {
      if ((e.target as HTMLElement).classList.contains('overlay')) { this.closeSeedShop(); onClose(); return; }
      if(shop&&(e.target as HTMLElement).closest('[data-shop]')){this.closeSeedShop();shop();return;}
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-pick],[data-sclose]');
      if (!t) return;
      if (t.dataset.sclose !== undefined) { this.closeSeedShop(); onClose(); return; }
      if (t.dataset.pick) {
        const chosen = t.dataset.pick;
        this.closeSeedShop();
        onPick(chosen);
        onClose();
      }
    };
  }

  setShopHelpOpen(open: boolean) {
    this.shopEl.classList.toggle('hidden', open || !this.shopOpen);
  }

  closeSeedShop() {
    if (!this.shopOpen) return;
    this.shopOpen = false;
    this.shopEl.classList.add('hidden');
    this.shopEl.innerHTML = '';
    this.hintSignature = '';
    this.renderHints();
  }
}
