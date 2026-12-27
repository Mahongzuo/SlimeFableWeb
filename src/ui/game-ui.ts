import {channels,preferences,setPreference} from '../audio/mix';
import {steamBuild,profile} from '../steam/bridge';
import {promptPlacement} from './prompt-placement';
import {desktopGame, toggleDesktopFullscreen} from './desktop-window';
import {weatherNames,weatherMode,type WeatherMode} from '../home/climate';
import {civilTime, clockMinute, clockOffset, nextRewardTime, offsetLabel, setTimeZone, timeZone} from '../life/clock';
import {timeZoneOptions} from '../life/time-zones';
import {getRenderStyle, setRenderStyle, RENDER_STYLE_NAMES, type RenderStyleMode} from '../home/render/style-pref';
import {historyDetails} from './battle-history';
import './ui.css';
import './watercolor-theme.css';
import {initWatercolorTheme} from './watercolor-assets';
import {handIcon, iconFromLegacy} from './hand-icons';
import {PRESET_NAMES, type QualitySetting} from '../game/graphics';
import {ChapterMeta, DayMeta, statusNames, templateNames} from '../../content/types';
import {days} from '../../content/registry';
import {DayId, dayLabel, month, monthLength, isValidDay} from '../game/calendar';
import {gatesFor,gateTitle,gatePalette,modePalette,pilotChoices,type Gate,type ModeGate} from '../game/mode-gates';
import {dailyModes,progressId,modeNames,type ModeKind} from '../../content/daily-modes';
import {collectedMemories,imprintShapes,historyReady,loadHistory} from './entry-history';
import {elements} from '../slime/elements';
import {observeSkin, selectSkin, skinStatus, skinCopy} from '../slime/skin-pref';
import type {SlimeCharacter} from '../slime/character';
import {mountSlimeHud} from './slime-hud';
import {getGuideSections} from './guide-catalog';
import {languageField} from '../i18n/ui';
import {saveCopy, webQuotaHint} from '../steam/copy';
import {creative as onCreativeIsland} from '../game/island-slot';
import {L, tx, locale, onLocale, setLocale, type Locale} from '../i18n/locale';
export interface SaveManagerSummary {
  version: number;
  bytes: number;
  quotaBytes: number;
  usageRatio: number;
  quotaWarn: boolean;
  updatedAt: number;
  hasBackup: boolean;
  recoveredFromBackup: boolean;
  lastError: string | null;
  coins: number;
  earnedShells: number;
  homeLevel: number;
  completedCount: number;
  codexFound: number;
  codexTotal: number;
  placedCount: number;
  voxelCount: number;
  expansionCount: number;
  checkInDays: number;
}
export interface UIHandlers {
  start(): void; resume(): void; pause(): void; openBook(): void; openGuide?(): void; openDex?(): void; openSave?(): void; closePanel(): void; showDay(id: DayId): void; showToday(): void;
  respawn(): void; quality(q: QualitySetting): void; toTitle(): void; go(id: string): void;
  weather(mode: WeatherMode): void; getWeather(): WeatherMode;
  toggleBuild?: () => void; openSky():void; setTime(minute:number|null):void; getTime():number|null;
  onQuickMenuChange?: (open: boolean, restore?: boolean) => void;
  openOrchard?: () => void;
  interact?: () => void;
  islandBook?: () => void;
  photos?: () => void;
  islandSplit?:(recall:boolean)=>void;
  canSplit?:()=>boolean;
  exportSave?: () => void;
  importSave?: (jsonText: string) => {ok: boolean; error?: string} | Promise<{ok:boolean;error?:string}>;
  restoreBackup?: () => {ok: boolean; error?: string};
  resetSave?: () => void;
}
export interface TitleInfo {ready: boolean; todayId: DayId; year: number; weekday: string; shown: DayMeta; isToday: boolean; quality: QualitySetting; preset?: string}
export interface HudInfo {day: string; sub: string; objective: string; shards: number; total: number; element: number; aiming: boolean; aimReady?: boolean; aimRecoil?: boolean; umbrella?: boolean; building?: boolean}
export interface BookInfo {todayId: DayId; shownId: DayId; souvenirs: string[]; visited: string[]; completed: string[]; imprintOrder?:number}
const slimeMark = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="sm-wc" cx="38%" cy="30%" r="65%"><stop offset="0%" stop-color="#a8e4dc"/><stop offset="62%" stop-color="#58a9a0"/><stop offset="100%" stop-color="#3a7f78"/></radialGradient></defs><path d="M9 50C8 31 18 14 33 14s24 17 24 36c0 4-3 6-7 6H16c-4 0-7-2-7-6z" fill="url(#sm-wc)" opacity=".88"/><path d="M7.5 49.5C7 30 17 12.5 32 12.5s24.5 17.5 24.5 37c0 4-3 6-7 6H14.5c-4 0-7-2-7-6z" fill="none" stroke="#3a2e25" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="24" cy="38" rx="3" ry="4" fill="#3a2e25"/><ellipse cx="40" cy="38" rx="3" ry="4" fill="#3a2e25"/><ellipse cx="18.5" cy="43" rx="3.2" ry="1.8" fill="#d97b68" opacity=".45"/><ellipse cx="45.5" cy="43" rx="3.2" ry="1.8" fill="#d97b68" opacity=".45"/><path d="M27.5 44.5q4.5 3.6 9 0" stroke="#3a2e25" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M17 25.5c2.2-4.8 6-8.4 10.8-9.4" stroke="#fffbf0" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".88"/></svg>`;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]!));
const statusChip = (c: ChapterMeta) => `<span class="chip ${c.status === 'web' ? 'sea' : c.status === 'ue' ? 'stamp' : 'mute'}">${statusNames[c.status]}</span>`;
function depart(id:string,completed:string[]){
  return `<button class="btn depart wax" data-act="go" data-id="${esc(id)}">${completed.includes(progressId(id))?'再去一次':'出发'}<span aria-hidden="true">→</span></button>`;
}
function doorFooter(primary = '') {
  return `<footer class="door-actions"><div class="door-secondary"><button class="btn ghost small" data-act="resume">回到港口</button><button class="btn ghost small" data-act="book">打开史书</button></div>${primary}</footer>`;
}
function imprintMarks(order:number|undefined) {
  const shapes=imprintShapes(order);
  if (!shapes.length) return '';
  return `<div class="imprint-marks" role="img" aria-label="取印顺序：${shapes.join('、')}">${shapes.map(shape=>
    `<i data-shape="${shape}" aria-hidden="true">${shape}</i>`).join('')}</div>`;
}
function pilotList(kind:ModeKind,completed:string[]){
  return `<div class="pilot-list">${pilotChoices(kind).map(m=>`<div><span><strong>${dayLabel(m.day)}</strong> · ${esc(m.title)}</span>${depart(m.id,completed)}</div>`).join('')}</div>`;
}
function extraChallenges(g:ModeGate,completed:string[]){
  if(!g.additional?.length)return '';
  return `<div class="pilot-list">${g.additional.map(m=>`<div><span>额外挑战 · <strong>${esc(m.title)}</strong></span>${depart(m.id,completed)}</div>`).join('')}</div>`;
}
function modeListing(g:ModeGate,completed:string[]){
  const m=g.challenge;
  return `<article class="mode-entry" style="--mode-color:${modePalette[g.kind][0]}">
    <div><small>${modeNames[g.kind]}</small><h4>${m?esc(m.title):'选择试玩日期'}</h4></div>
    ${m?`<p>${esc(m.fact)}</p>${historyDetails(m)}<p>${esc(m.goal)}</p><div class="meta">${completed.includes(m.saveId)?'<span class="chip sea">已通关</span>':''}${depart(m.id,completed)}</div>`:
      `<details><summary>查看开放日期</summary>${pilotList(g.kind,completed)}</details>`}
    ${extraChallenges(g,completed)}
  </article>`;
}
export class GameUI {
  readonly root: HTMLElement; private toastTimer = 0; private bookState = {tab: 'archive', month: 8, selected: '0815' as DayId};
  private skyStatus = '';
  private shownMinute = -1;
  private zoneListPeriod = -1;
  private resetAt = Infinity;
  private showRewardReset() {
    const output = this.root.querySelector('[data-reward-reset]');
    this.resetAt = output ? nextRewardTime() : Infinity;
    if (output) output.textContent = new Date(civilTime(this.resetAt)).toISOString().slice(5,16).replace('T',' ');
  }
  private syncClockFields() {
    const minute = this.h.getTime() ?? clockMinute();
    if (this.shownMinute === minute) return;
    this.shownMinute = minute;
    const hour = this.root.querySelector<HTMLSelectElement>('[data-clock="hour"]');
    if (!hour) return;
    hour.value = String(Math.floor(minute / 60));
    this.root.querySelector<HTMLSelectElement>('[data-clock="minute"]')!.value = String(minute % 60);
  }
  setSkyStatus(date:string, season:string, weather:string) {
    this.syncClockFields();
    if (Date.now() >= this.resetAt) this.showRewardReset();
    // Offset changes can happen off the hour. Refresh the menu if it stays open.
    const period = Math.floor(Date.now() / 900000);
    if (this.zoneListPeriod !== period) {
      this.zoneListPeriod = period;
      if (this.root.querySelector('[data-time-zone]')) this.fillTimeZones();
    }
    const status=`${offsetLabel(clockOffset())} · ${date.slice(5)} · ${season}季 · ${weather}`;
    if(status===this.skyStatus)return;
    this.skyStatus=status;
    this.root.querySelectorAll('[data-sky-status]').forEach(el=>el.textContent=status);
  }
  private weatherSelect(){
    const mode=this.h.getWeather();
    const choices=Object.entries(weatherNames).map(([key,name])=>
      `<option value="${key}" ${key===mode?'selected':''}>${name}</option>`).join('');
    return `<label class="home-weather">天气 <select data-weather>${choices}</select></label>`;
  }
  private styleSelect(){
    const mode=getRenderStyle();
    const choices=(['watercolor','classic'] as RenderStyleMode[]).map(key=>
      `<option value="${key}" ${key===mode?'selected':''}>${RENDER_STYLE_NAMES[key]}</option>`).join('');
    return `<label class="home-style">画风 <select data-render-style>${choices}</select></label>`;
  }
  private skinMessage(){
    const {loading,failed}=skinStatus();
    return loading?tx(skinCopy.loading):failed?tx(skinCopy.failed):'';
  }
  private skinSelect(){
    const palm=skinStatus().wanted==='palm';
    return `<label class="home-style"><span data-skin-label>${tx(skinCopy.label)}</span> <select data-slime-skin class="wc-select">
      <option value="classic" ${!palm?'selected':''}>${tx(skinCopy.classic)}</option>
      <option value="palm" ${palm?'selected':''}>${tx(skinCopy.palm)}</option>
    </select></label><small data-skin-status role="status">${this.skinMessage()}</small>`;
  }
  private guideSectionId = 'quickstart';
  private info: BookInfo | null = null; private hudEl: HTMLElement; private promptEl: HTMLElement; private keysEl: HTMLElement; private keysTimer = 0;
  private keysDismissed = false;
  private helpBtnEl: HTMLElement; private quickMenuBtnEl: HTMLElement; private quickMenuEl: HTMLElement; private immersiveBtnEl: HTMLElement;
  private _quickMenuOpen = false;
  private _immersive = false;
  private nudgeTimer = 0;
  get quickMenuOpen() { return this._quickMenuOpen; }
  get immersive() { return this._immersive; }
  constructor(private h: UIHandlers) {
    initWatercolorTheme();
    const root = this.root = document.createElement('div'); root.id = 'game-ui';
    root.innerHTML = `<div class="layer-title"></div><div class="hud hidden">
      <div class="hud-day"><div class="day-pill card"><div class="mini-stamp" id="stamp-day">4</div><div><strong id="hud-day"></strong><small id="hud-sub"></small></div></div>
        <div class="objective card wc-pinned-note"><span class="diamond">◆</span><span id="hud-objective"></span></div>
        <div class="shards card">${handIcon('star', {size: 16})} 时光碎片 <b id="hud-shards">0</b><span id="hud-total"></span></div></div>
      <div class="hud-buttons">
        <button class="icon-btn" data-act="guide" title="操作速查与玩法教程 (F1)">${handIcon('help', {size: 16})}<span class="key">F1</span>帮助</button>
        <div class="quick-menu-wrap">
          <button class="icon-btn" data-act="quick-menu" aria-haspopup="menu" aria-expanded="false" title="快捷菜单 (F2)">${handIcon('menu', {size: 16})}<span class="key">F2</span>菜单<span class="qm-caret" aria-hidden="true">▾</span></button>
          <div class="quick-menu card grain hidden" role="menu" aria-label="快捷功能菜单">
            <button class="qm-item" role="menuitem" data-act="build"><span class="key">V</span><span class="qm-text"><b>${handIcon('build', {size: 15})} 建造家园</b><small>建筑 · 农田 · 扩建</small></span></button>
            <button class="qm-item" role="menuitem" data-act="orchard"><span class="key">${handIcon('sprout', {size: 14})}</span><span class="qm-text"><b>种树</b><small>栽一株树苗 · 自动造林</small></span></button>
            <button class="qm-item" role="menuitem" data-act="sky"><span class="key">8</span><span class="qm-text"><b>${handIcon('weather', {size: 15})} 天气时间</b><small>天气、时区与时刻</small></span></button>
            <button class="qm-item" role="menuitem" data-act="book"><span class="key">J</span><span class="qm-text"><b>${handIcon('book', {size: 15})} 打开史书</b><small>历史上的今天</small></span></button>
            <button class="qm-item" role="menuitem" data-act="dex"><span class="key">B</span><span class="qm-text"><b>${handIcon('journal', {size: 15})} 家园手账</b><small>日常 · 图鉴 · 账本</small></span></button>
            <button class="qm-item" role="menuitem" data-act="save-mgr"><span class="key">${handIcon('save', {size: 14})}</span><span class="qm-text"><b>存档管理</b><small>${steamBuild?'Steam':tx(saveCopy.tools)}</small></span></button>
            <button class="qm-item" role="menuitem" data-act="island-library"><span class="key">⇄</span><span class="qm-text"><b>${tx(L('双岛与蓝图','Islands & plans'))}</b><small>${onCreativeIsland?tx(L('创造岛','Creative')):tx(L('养成岛','Garden'))}</small></span></button>
            <button class="qm-item" role="menuitem" data-act="island-photo"><span class="key">O</span><span class="qm-text"><b>${tx(L('合影','Photo'))}</b><small>PNG</small></span></button>
            <button class="qm-item" role="menuitem" data-act="island-split" hidden><span class="key">G</span><span class="qm-text"></span></button>
            <button class="qm-item" role="menuitem" data-act="island-recall" hidden><span class="key">X</span><span class="qm-text"></span></button>
            <div class="qm-sep" role="separator"></div>
            <div class="qm-locale">${languageField()}</div>
            ${desktopGame ? '<button class="qm-item" role="menuitem" data-act="desktop-fullscreen"><span class="key">F11</span><span class="qm-text"><b>切换全屏</b><small>全屏 / 窗口</small></span></button>' : ''}
            <button class="qm-item" role="menuitem" data-act="pause"><span class="key">Esc</span><span class="qm-text"><b>${handIcon('gear', {size: 15})} 暂停菜单</b><small>画质 · 复位 · 标题</small></span></button>
          </div>
        </div>
        <button class="icon-btn" data-act="immersive" aria-pressed="false" title="隐藏界面进入沉浸玩法 (F3)">${handIcon('eye', {size: 16})}<span class="key">F3</span>隐藏UI</button>
      </div>
      <div class="keys card"><span class="k"><span class="key">W</span><span class="key">A</span><span class="key">S</span><span class="key">D</span></span><span>移动 · <span class="key">Shift</span> 冲刺</span>
        <span class="k"><span class="key">空格</span></span><span>两段跳 · 空中化伞（风属性长按飞起）</span><span class="k"><span class="key">E</span><span class="key">R</span><span class="key">Q</span></span><span>属性战技 / 连携 / 元素爆发</span>
        <span class="k"><span class="key">F</span></span><span>互动 / 种植 · <span class="key">左键</span> 轻点连击 / 按住元素施法 · <span class="key">右键</span> 向前冲刺</span>
        <span class="k"><span class="key">G</span></span><span>瞄准 + <span class="key">左键</span> 发射分身 · <span class="key">X</span> 收回</span>
        <span class="k"><span class="key">F1</span> / <span class="key">F2</span> / <span class="key">F3</span></span><span>帮助教程 / 快捷菜单 / 隐藏UI</span></div>
      <div class="crosshair hidden"><i></i><i></i><i></i><i></i></div></div>
      <button class="icon-btn immersive-peek" data-act="immersive" title="恢复显示界面 (F3)"><span class="key">F3</span>显示UI</button>
      <button type="button" data-act="interact" class="prompt card hidden"></button><div class="toast card"></div><div class="layer-panel"></div>`;
    document.body.appendChild(root);
    observeSkin(()=>{
      const select=this.root.querySelector<HTMLSelectElement>('[data-slime-skin]');
      if(select)select.value=skinStatus().wanted;
      const status=this.root.querySelector('[data-skin-status]');
      if(status)status.textContent=this.skinMessage();
    });
    onLocale(() => {
      const skin=this.root.querySelector<HTMLSelectElement>('[data-slime-skin]');
      if(skin){
        this.$('[data-skin-label]').textContent=tx(skinCopy.label);
        skin.options[0].text=tx(skinCopy.classic);
        skin.options[1].text=tx(skinCopy.palm);
        this.$('[data-skin-status]').textContent=this.skinMessage();
      }
      this.root.querySelectorAll<HTMLSelectElement>('[data-locale]').forEach(el => { el.value = locale(); });
      if (this.root.querySelector('[data-time-zone]')) this.fillTimeZones();
    });
    this.hudEl = this.$('.hud'); this.promptEl = this.$('.prompt'); this.keysEl = this.$('.keys');
    this.helpBtnEl = this.$('.hud-buttons [data-act="guide"]');
    this.quickMenuBtnEl = this.$('.hud-buttons [data-act="quick-menu"]');
    this.quickMenuEl = this.$('.quick-menu');
    this.immersiveBtnEl = this.$('.hud-buttons [data-act="immersive"]');
    window.addEventListener('pointerdown', e => {
      if (!this._quickMenuOpen) return;
      const t = e.target as HTMLElement | null;
      if (t && t.closest('.quick-menu-wrap')) return;
      this.setQuickMenu(false);
    }, true);
    root.addEventListener('click', e => {
      if ((e.target as HTMLElement).classList.contains('overlay')) {
        this.h.closePanel();
        return;
      }
      const t = (e.target as HTMLElement).closest('[data-act],[data-guide-sec],[data-guide-nav],[data-day],[data-tab],[data-month]') as HTMLElement | null; if (!t) return;
      if (t.dataset.guideSec) { this.guide(t.dataset.guideSec); return; }
      if (t.dataset.guideNav) {
        const secs = getGuideSections();
        const cur = Math.max(0, secs.findIndex(s => s.id === this.guideSectionId));
        const next = (cur + Number(t.dataset.guideNav) + secs.length) % secs.length;
        this.guide(secs[next].id);
        return;
      }
      if (t.dataset.tab) { this.bookState.tab = t.dataset.tab; this.renderBook(); return; }
      if (t.dataset.month) { const next = ((this.bookState.month - 1 + Number(t.dataset.month) + 12) % 12) + 1;
        this.bookState.month = next;
        const date = Math.min(Number(this.bookState.selected.slice(2)), monthLength(next));
        this.bookState.selected = String(next).padStart(2,'0') + String(date).padStart(2,'0');
        this.renderBook(); return; }
      if (t.dataset.day) { this.bookState.selected = t.dataset.day; this.renderBook(); return; }
      const act = t.dataset.act;
      if (act === 'quick-menu') { this.toggleQuickMenu(); return; }
      if (act === 'immersive') { this.toggleImmersive(); return; }
      if (this._quickMenuOpen) this.setQuickMenu(false, false);
      if (act === 'desktop-fullscreen') { void toggleDesktopFullscreen(); return; }
      if (act === 'start') this.h.start(); else if (act === 'resume') this.h.resume(); else if (act === 'book') this.h.openBook();
      else if (act === 'guide') { this.dismissKeysHint(); this.h.openGuide?.(); }
      else if (act === 'dex') this.h.openDex?.();
      else if (act === 'save-mgr') this.h.openSave?.();
      else if (act === 'island-library') this.h.islandBook?.();
      else if (act === 'island-photo') this.h.photos?.();
      else if (act === 'island-split'||act==='island-recall') this.h.islandSplit?.(act==='island-recall');
      else if (steamBuild && act === 'steam-restore-device') {
        if(!confirm(tx(saveCopy.confirm)))return;
        try {if(profile().restoreDevice()) location.reload();}
        catch { this.toast(tx(saveCopy.failed),3500); }
      }
      else if (act === 'save-export') this.h.exportSave?.();
      else if (act === 'save-import-pick') {
        const input = this.root.querySelector<HTMLInputElement>('[data-save-file]');
        input?.click();
      }
      else if (act === 'save-restore-backup') {
        const res = this.h.restoreBackup?.();
        if (res && !res.ok) this.toast(res.error ?? '回滚备份失败', 3000);
      }
      else if (act === 'save-reset-arm') {
        const confirmRow = this.root.querySelector<HTMLElement>('[data-save-reset-confirm]');
        if (confirmRow) confirmRow.hidden = false;
      }
      else if (act === 'save-reset-cancel') {
        const confirmRow = this.root.querySelector<HTMLElement>('[data-save-reset-confirm]');
        if (confirmRow) confirmRow.hidden = true;
      }
      else if (act === 'save-reset-confirm') this.h.resetSave?.();
      else if (act === 'orchard') this.h.openOrchard?.();
      else if (act === 'interact') this.h.interact?.();
      else if (act === 'build') this.h.toggleBuild?.(); else if (act === 'sky') this.h.openSky();
      else if(act==='sync-clock'){this.h.setTime(null);this.skyPanel();}
      else if (act === 'pause') this.h.pause(); else if (act === 'close') this.h.closePanel(); else if (act === 'respawn') this.h.respawn(); else if (act === 'title') this.h.toTitle();
      else if (act === 'show') this.h.showDay(this.bookState.selected); else if (act === 'today') { this.h.showToday(); } else if (act === 'go' && t.dataset.id) this.h.go(t.dataset.id);
    });
    root.addEventListener('input',event=>{
      const input=event.target;
      if(!(input instanceof HTMLInputElement))return;
      if(input.matches('[data-sound-mute]'))setPreference('muted',input.checked);
      const channel=channels.find(c=>c===input.dataset.sound);
      if(channel){
        setPreference(channel,Number(input.value)/100);
        const value=input.parentElement?.querySelector('output');
        if(value)value.textContent=input.value+'%';
      }
    });
    root.addEventListener('change', e => {
      const target = e.target as HTMLInputElement | HTMLSelectElement;
      if (target instanceof HTMLInputElement && target.hasAttribute('data-save-file')) {
        const file = target.files?.[0];
        target.value = '';
        if (!file) return;
        void file.text().then(async text => {
          const res = await this.h.importSave?.(text);
          if (res && !res.ok) this.toast(res.error ?? '导入存档失败', 3600);
        });
        return;
      }
      const t = target as HTMLSelectElement;
      if (t.dataset.locale !== undefined) { setLocale(t.value as Locale); return; }
      if(t.hasAttribute('data-time-zone')){
        if(!setTimeZone(t.value)) t.value=timeZone();
        this.syncClockFields();
        this.showRewardReset();
      }
      else if(t.hasAttribute('data-clock')){
        const hour=this.root.querySelector<HTMLSelectElement>('[data-clock="hour"]')!;
        const minute=this.root.querySelector<HTMLSelectElement>('[data-clock="minute"]')!;
        this.h.setTime(Number(hour.value)*60+Number(minute.value));
        this.$('[data-clock-mode]').textContent='已固定家园时刻';
        this.$('[data-act="sync-clock"]').removeAttribute('disabled');
      }
      else if(t.dataset.renderStyle!==undefined)setRenderStyle(t.value as RenderStyleMode);
      else if(t.dataset.slimeSkin!==undefined)void selectSkin(t.value==='palm'?'palm':'classic');
      else if(t.dataset.weather!==undefined)this.h.weather(weatherMode(t.value)); else if (t.dataset.quality !== undefined) this.h.quality(t.value as QualitySetting); });
  }
  private audioSettings(){
    const labels={music:'音乐',ambient:'环境',effects:'动作音效'};
    return '<details class="audio-settings"><summary>声音设置</summary><div>'+
      channels.map(c=>{
        const value=Math.round(preferences[c]*100);
        return `<label>${labels[c]}<input type="range" aria-label="${labels[c]}音量" min="0" max="100" value="${value}" data-sound="${c}"><output>${value}%</output></label>`;
      }).join('')+`<label class="sound-mute"><input type="checkbox" data-sound-mute ${preferences.muted?'checked':''}>总静音</label></div></details>`;
  }
  private $(s: string) { return this.root.querySelector(s) as HTMLElement; }
  title(info: TitleInfo | null) {
    const layer = this.$('.layer-title');
    if (!info) { layer.innerHTML = ''; return; }
    const [m, d] = [month(info.todayId), Number(info.todayId.slice(2))];
    const shown = info.shown, chapters = shown.chapters.filter(c=>c.status==='web');
    const line = `${dayLabel(shown.day)}展出 <b>${chapters.length}</b> 个历史故事。左侧进故事，右侧选固定玩法。`;
    layer.innerHTML = `<section class="screen-title"><div class="title-col">
      <div class="postmark"><div><small>凝露港</small><b>${String(m).padStart(2, '0')}·${String(d).padStart(2, '0')}</b><small>${info.year} ${info.weekday}</small></div></div>
      <div class="kicker">Slime Fable · 历史上的今天</div>
      <h1>${slimeMark}史莱姆寓言</h1><p class="tagline">一小团果冻，穿过每一个“今天”。</p>
      <div class="today-card card grain"><i class="wc-tape t-tr t-ochre" aria-hidden="true"></i><h3>今天的档案</h3><p>${line}</p><div class="years">${chapters.map(c => `<span class="year-chip"><i style="background:${c.palette[0]}"></i>${c.year}</span>`).join('')}</div></div>
      <div class="title-actions"><button class="btn primary wax" data-act="start" ${info.ready ? '' : 'disabled'}>${info.ready ? '进入家园' : '史莱姆正在醒来…'}<span class="key">Enter</span></button><button class="btn" data-act="guide">${handIcon('book', {size: 17})}玩法教程</button><button class="btn" data-act="book">${handIcon('journal', {size: 17})}打开史书<span class="key">J</span></button><button class="btn" data-act="save-mgr">${handIcon('save', {size: 17})}存档管理</button></div>
      <div class="title-foot"><label>画质 <select data-quality>${(['auto', 'low', 'medium', 'high', 'ultra'] as QualitySetting[]).map(q => `<option value="${q}" ${info.quality === q ? 'selected' : ''}>${PRESET_NAMES[q]}</option>`).join('')}</select></label>${languageField()}${this.styleSelect()}${this.weatherSelect()}<span data-sky-status>${this.skyStatus}</span></div>
      ${this.audioSettings()}
    </div></section>`;
  }
  travelHeading(city:string,section:string,goal:string){
    this.paintHud('#hud-day',city);this.paintHud('#hud-sub',section);this.paintHud('#hud-objective',goal);
  }
  setTravelActions(actions: {label:string; run:()=>void}[]) {
    this.quickMenuEl.querySelectorAll('[data-travel]').forEach(el => el.remove());
    const fragment = document.createDocumentFragment();
    for (const action of actions) {
      const button = document.createElement('button');
      button.className = 'qm-item'; button.dataset.travel = '';
      button.setAttribute('role', 'menuitem'); button.textContent = action.label;
      button.onclick = () => { this.setQuickMenu(false, false); action.run(); };
      fragment.append(button);
    }
    this.quickMenuEl.prepend(fragment);
  }
  setQuickMenu(open: boolean, restore = true) {
    if (open && this._immersive) this.setImmersive(false, false);
    if (this._quickMenuOpen === open) return;
    this._quickMenuOpen = open;
    if(open)for(const id of ['island-split','island-recall']){
      const b=this.$('[data-act="'+id+'"]');
      b.hidden=!this.h.canSplit?.();
      b.style.display=b.hidden?'none':'';
      b.querySelector('.qm-text')!.textContent=tx(id==='island-split'?L('发射分身','Fire split'):L('召回分身','Recall splits'));
    }
    this.quickMenuEl.classList.toggle('hidden', !open);
    this.quickMenuEl.classList.toggle('open', open);
    this.quickMenuBtnEl.classList.toggle('open', open);
    this.quickMenuBtnEl.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('quick-menu-open', open);
    this.h.onQuickMenuChange?.(open, restore);
  }
  toggleQuickMenu(force?: boolean) {
    this.setQuickMenu(force ?? !this._quickMenuOpen);
  }
  setImmersive(on: boolean, notify = true) {
    if (on && this._quickMenuOpen) this.setQuickMenu(false);
    if (this._immersive === on) return;
    this._immersive = on;
    document.body.classList.toggle('ui-immersive', on);
    this.immersiveBtnEl.setAttribute('aria-pressed', String(on));
    if (on) {
      clearTimeout(this.keysTimer);
      if (notify) this.toast('已隐藏界面进入沉浸模式 · 按 F3 恢复显示', 2200);
    } else if (notify) {
      this.toast('已恢复界面显示', 1500);
    }
  }
  toggleImmersive(force?: boolean) {
    this.setImmersive(force ?? !this._immersive, true);
  }
  dismissKeysHint() {
    this.keysDismissed = true;
    clearTimeout(this.keysTimer);
    this.keysEl.classList.add('fade-out');
  }
  resetKeysHint() {
    this.keysDismissed = false;
    clearTimeout(this.keysTimer);
    this.keysEl.classList.remove('fade-out');
  }
  showHud(on: boolean) {
    this.hudEl.classList.toggle('hidden', !on);
    if (on) {
      if (this.keysDismissed) {
        this.keysEl.classList.add('fade-out');
      } else {
        this.keysEl.classList.remove('fade-out');
        clearTimeout(this.keysTimer);
        this.keysTimer = window.setTimeout(() => {
          this.keysDismissed = true;
          this.keysEl.classList.add('fade-out');
          this.helpBtnEl.classList.remove('nudge');
          void this.helpBtnEl.offsetWidth;
          this.helpBtnEl.classList.add('nudge');
          clearTimeout(this.nudgeTimer);
          this.nudgeTimer = window.setTimeout(() => this.helpBtnEl.classList.remove('nudge'), 1000);
        }, 5000);
      }
    } else {
      clearTimeout(this.keysTimer);
      this.setQuickMenu(false);
      this.prompt(null);
    }
  }
  private paintHud(sel: string, text: string) {
    const el = this.$(sel);
    if (el.dataset.zh === text) return;
    el.dataset.zh = text;
    el.textContent = text;
  }
  hud(s: HudInfo) {
    this.paintHud('#hud-day', s.day); this.paintHud('#hud-sub', s.sub); this.paintHud('#hud-objective', s.objective);
    this.$('#hud-shards').textContent = String(s.shards); this.$('#hud-total').textContent = ' / ' + s.total;
    this.root.style.setProperty('--accent', elements[s.element].color);
    this.setCrosshair(s.aiming, s.aimReady !== false, !!s.aimRecoil);
  }
  setCrosshair(aiming: boolean, ready: boolean, recoil: boolean) {
    const ch = this.$('.crosshair');
    ch.classList.toggle('hidden', !aiming);
    ch.classList.toggle('blocked', !ready);
    ch.classList.toggle('recoil', recoil);
  }
  private characterHud?: ReturnType<typeof mountSlimeHud>;
  bindCharacter(actor: SlimeCharacter) { this.characterHud = mountSlimeHud(actor, undefined, this.hudEl); }
  updateCharacterHud() { this.characterHud?.update(true); }
  stampDay(text: string) { this.$('#stamp-day').textContent = text; }
  prompt(p: {x: number; y: number; title: string; sub: string; overhead?: boolean; below?: boolean} | null) {
    if (!p) { this.promptEl.classList.add('hidden'); this.promptEl.dataset.key = ''; return; }
    const key = p.title + p.sub;
    if (this.promptEl.dataset.key !== key) { this.promptEl.innerHTML = `<span class="key">F</span><span><strong>${esc(p.title)}</strong><small>${esc(p.sub)}</small></span>`; this.promptEl.dataset.key = key; this.promptEl.classList.remove('hidden'); }
    this.promptEl.classList.toggle('prompt-overhead', !!p.overhead);
    this.promptEl.classList.toggle('prompt-below', !!p.below);
    const box=promptPlacement(p.x,p.y,this.promptEl.offsetWidth,this.promptEl.offsetHeight,innerWidth,innerHeight);
    this.promptEl.classList.toggle('prompt-cropped', box.cropped);
    this.promptEl.style.left = box.left + 'px';
    this.promptEl.style.top = box.top + 'px';
    this.promptEl.style.setProperty('--tip',box.tip+'px');
  }
  private statusTimer=0;
  /** Low-priority graphics notices can wait until the current result has been read. */
  status(text:string,ms=2600){
    clearTimeout(this.statusTimer);
    const deadline=performance.now()+12000;
    const show=()=>{
      const now=performance.now(),delay=this.toastUntil-now;
      if(now>deadline)return;
      if(delay>0)this.statusTimer=window.setTimeout(show,delay+120);
      else this.toast(text,ms);
    };
    this.statusTimer=window.setTimeout(show,220);
  }
  private gainTimer=0;
  private toastUntil=0;
  private urgentUntil=0;
  private showResult(el:HTMLElement,ms:number){
    el.setAttribute('role','status');
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastUntil=Math.max(this.toastUntil,performance.now()+ms);
    this.toastTimer=window.setTimeout(()=>el.classList.remove('show'),this.toastUntil-performance.now());
  }
  toast(text:string,ms=2600,urgent=false){
    if(steamBuild && text.includes(webQuotaHint))text=tx(saveCopy.quota);
    for(const message of [saveCopy.restored,saveCopy.resetDone])if(text===message['zh-CN'])text=tx(message);
    const el=this.$('.toast'),now=performance.now();
    if(now<this.urgentUntil&&!urgent)return;
    if(urgent)this.urgentUntil=now+ms;
    el.textContent=text;
    this.showResult(el,ms);
  }
  gain(text:string,milestone:boolean){
    const el=this.$('.toast'),now=performance.now();
    if(now<this.urgentUntil)return;
    if(!el.classList.contains('show'))el.replaceChildren();
    el.querySelector('.jr-gain')?.remove();
    if(el.textContent?.includes(text))return;
    const label=document.createElement('strong');
    label.dataset.i18nSkip='';label.className='jr-gain';
    label.dataset.milestone=String(milestone);label.textContent=text;el.append(label);
    const ms=milestone?3600:2000;
    this.showResult(el,ms);
    clearTimeout(this.gainTimer);
    this.gainTimer=window.setTimeout(()=>{label.remove();if(!el.textContent)el.classList.remove('show')},ms);
  }
  panel(html: string | null) {
    this.$('.layer-panel').innerHTML = html ?? '';
    if (html) this.showHud(false);
  }
  private fillTimeZones() {
    const select = this.root.querySelector<HTMLSelectElement>('[data-time-zone]')!;
    const choices = timeZoneOptions(locale() === 'en');
    select.replaceChildren(...choices.map(({id, label}) => new Option(label, id, false, id === timeZone())));
    this.showRewardReset();
  }
  skyPanel(){
    const minute=this.h.getTime();
    const display=minute??clockMinute();
    this.shownMinute=display;
    const options=(count:number,selected:number)=>Array.from({length:count},(_,n)=>
      `<option value="${n}"${n===selected?' selected':''}>${String(n).padStart(2,'0')}</option>`).join('');
    this.panel(`<div class="overlay"><section class="pause card grain sky-settings"><button type="button" class="close" data-act="resume" aria-label="关闭天气与时间">✕</button><h2>天气与时间</h2>
      <p data-sky-status>${this.skyStatus}</p><div class="stack">
      <div class="sky-zone">
        <label class="home-weather"><span>时区</span><select data-time-zone data-i18n-skip></select></label>
        <small>切换时区不会重置每日奖励。<br>下次刷新 <b data-reward-reset></b></small>
      </div>
      ${this.weatherSelect()}
      <div class="home-weather" role="group" aria-label="家园时刻">家园时刻
        <select data-clock="hour" aria-label="小时">${options(24,Math.floor(display/60))}</select> :
        <select data-clock="minute" aria-label="分钟">${options(60,display%60)}</select></div>
      <span data-clock-mode>${minute===null?'正在跟随所选时区':'已固定家园时刻'}</span>
      <button class="btn" data-act="sync-clock" ${minute===null?'disabled':''}>恢复时间同步</button>
      <button class="btn primary" data-act="resume">继续游玩</button></div></section></div>`);
    this.fillTimeZones();
  }
  pause(quality: QualitySetting, preset = '') {
    this.panel(`<div class="overlay"><div class="pause card grain"><i class="wc-tape t-tl" aria-hidden="true"></i><h2>暂停一下</h2><p data-sky-status>${this.skyStatus}</p><div class="stack">
      <button class="btn primary wax" data-act="resume">继续游玩</button><button class="btn" data-act="guide">${handIcon('book', {size: 17})}玩法教程</button><button class="btn" data-act="book">${handIcon('journal', {size: 17})}打开史书<span class="key">J</span></button>
      <button class="btn" data-act="save-mgr">${handIcon('save', {size: 17})}存档管理与备份</button>
      <button class="btn" data-act="respawn">${handIcon('compass', {size: 17})}回到广场</button>
      <div class="row" style="margin:4px 0">画质 <select data-quality class="wc-select">${(['auto', 'low', 'medium', 'high', 'ultra'] as QualitySetting[]).map(q => `<option value="${q}" ${quality === q ? 'selected' : ''}>${PRESET_NAMES[q]}</option>`).join('')}</select>${preset ? `<small style="margin-left:8px;color:var(--ink-3)">当前 ${preset}</small>` : ''}</div>
      <div class="row" style="margin:2px 0">${languageField()}</div>
      <div class="row" style="margin:2px 0;flex-wrap:wrap">${this.styleSelect()}${this.skinSelect()}${this.weatherSelect()}</div>
      ${this.audioSettings()}
      <button class="btn ghost small" data-act="title">返回标题</button></div></div></div>`);
  }
  savePanel(s: SaveManagerSummary) {
    const local=steamBuild?profile().device:null;
    const kb = (s.bytes / 1024).toFixed(1);
    const maxMb = (s.quotaBytes / (1024 * 1024)).toFixed(0);
    const pct = Math.min(100, Math.round(s.usageRatio * 100));
    const updated = new Date(s.updatedAt).toLocaleString(locale());
    const alerts = [
      s.recoveredFromBackup ? `<div class="save-alert warn">${handIcon('warn', {size: 16})} ${tx(saveCopy.recovered)}</div>` : '',
      s.quotaWarn ? `<div class="save-alert warn">${handIcon('warn', {size: 16})} ${steamBuild ? tx(saveCopy.quota) : tx(saveCopy.webQuota,{pct,kb})}</div>` : '',
      s.lastError ? `<div class="save-alert err">${handIcon('close', {size: 15})} ${esc(s.lastError)}</div>` : '',
    ].filter(Boolean).join('');
    this.panel(`<div class="overlay"><section class="pause save-modal card grain"${steamBuild?' style="overflow-x:hidden;overflow-wrap:anywhere"':''}>
      <i class="wc-tape t-tl" aria-hidden="true"></i><i class="wc-tape t-br t-ochre" aria-hidden="true"></i>
      <button type="button" class="close" data-act="close" aria-label="${tx(saveCopy.close)}">✕</button>
      <h2>${handIcon('save', {size: 26})} 存档管理与备份</h2>
      <p>${tx(saveCopy.stamp,{v:s.version,time:esc(updated)})}</p>
      ${alerts}
      <button type="button" class="btn" data-act="island-library">⇄ ${onCreativeIsland?tx(L('创造岛','Creative Island')):tx(L('养成岛','Garden Island'))} · ${tx(L('切换岛屿与蓝图','Switch islands & plans'))}</button>
      <div class="save-summary-grid">
        <div><small>${tx(saveCopy.shells)}</small><b>${handIcon('shell', {size: 16})} ${s.coins} / ${s.earnedShells}</b></div>
        <div><small>${tx(saveCopy.home)}</small><b>Lv.${s.homeLevel} · ${tx(saveCopy.days,{n:s.checkInDays})}</b></div>
        <div><small>${tx(saveCopy.history)}</small><b>${tx(saveCopy.cleared,{n:s.completedCount})}</b></div>
        <div><small>${tx(saveCopy.codex)}</small><b>${s.codexFound} / ${s.codexTotal}</b></div>
        <div><small>${tx(saveCopy.build)}</small><b>${tx(saveCopy.objects,{p:s.placedCount,v:s.voxelCount,e:s.expansionCount})}</b></div>
        <div><small>${tx(saveCopy.size)}</small><b>${kb} KB / ${maxMb} MB (${pct}%)</b></div>
      </div>
      <div class="bar-track" style="margin:8px 0 12px"><i style="width:${Math.max(2, pct)}%"></i></div>
      <div class="stack">
        ${steamBuild ? '<p>'+tx(saveCopy.sync)+'</p>' : `
        <button type="button" class="btn primary" data-act="save-export">${handIcon('download', {size: 17})} ${tx(saveCopy.jsonExport)}</button>
        <button type="button" class="btn" data-act="save-import-pick">${handIcon('upload', {size: 17})} ${tx(saveCopy.jsonImport)}</button>
        <input type="file" accept=".json,application/json" data-save-file hidden>`}
        <button type="button" class="btn" data-act="save-restore-backup" ${s.hasBackup ? '' : 'disabled'}>${handIcon('rewind', {size: 17})} ${tx(saveCopy.rollback)}${s.hasBackup ? '' : tx(saveCopy.none)}</button>
        ${local?`<button type="button" class="btn" data-act="steam-restore-device">${tx(saveCopy.recover,{time:new Date(local.meta?.updatedAt??0).toLocaleString(),n:local.completed.length,m:local.life.home?.placed?.length??0})}</button>`:''}
        <button type="button" class="btn ghost small" data-act="save-reset-arm">${handIcon('trash', {size: 15})} ${tx(saveCopy.reset)}</button>
        <div class="save-reset-box" data-save-reset-confirm hidden>
          <p>${tx(saveCopy.confirmReset)}</p>
          <div class="row">
            <button type="button" class="btn small wax" data-act="save-reset-confirm">${tx(saveCopy.yes)}</button>
            <button type="button" class="btn small" data-act="save-reset-cancel">取消</button>
          </div>
        </div>
        <button type="button" class="btn ghost small" data-act="close">返回</button>
      </div>
    </section></div>`);
  }
  /** Extensible, data-driven tutorial modal rendered directly from `getGuideSections()`. */
  guide(sectionId?: string) {
    const sections = getGuideSections();
    if (!sections.length) return;
    if (sectionId && sections.some(s => s.id === sectionId)) this.guideSectionId = sectionId;
    else if (!sections.some(s => s.id === this.guideSectionId)) this.guideSectionId = sections[0].id;
    const idx = Math.max(0, sections.findIndex(s => s.id === this.guideSectionId));
    const sec = sections[idx];

    const navHtml = sections.map(s => `
      <button class="g-nav-item ${s.id === sec.id ? 'on' : ''}" data-guide-sec="${esc(s.id)}">
        <span class="g-ico">${iconFromLegacy(s.icon, {size: 20})}</span>
        <span class="g-label"><b>${esc(s.title)}</b>${s.badge ? `<small>${esc(s.badge)}</small>` : ''}</span>
      </button>
    `).join('');

    const keysHtml = sec.keybinds?.length
      ? `<div class="g-keys">${sec.keybinds.map(kb =>
          `<div class="g-kb"><span class="g-kbs">${kb.keys.map(k => `<span class="key">${esc(k)}</span>`).join('')}</span><em>${esc(kb.label)}</em></div>`,
        ).join('')}</div>`
      : '';

    const cardsHtml = `<div class="g-cards">${sec.cards.map(c => `
      <article class="g-card">
        <div class="g-card-head">
          <h4><span>${iconFromLegacy(c.icon, {size: 18})}</span>${esc(c.title)}</h4>
          ${c.tag ? `<span class="chip sea">${esc(c.tag)}</span>` : ''}
        </div>
        <p>${esc(c.summary)}</p>
        ${c.bullets?.length ? `<ul>${c.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      </article>
    `).join('')}</div>`;

    const equipped = sec.id === 'quickstart' ? Array.from(this.root.querySelectorAll<HTMLElement>('.skills-dock [data-tip]'), b => esc(b.dataset.tip ?? '')).join('　') : '';
    const tipHtml = sec.tip ? `<div class="g-tip">${handIcon('sparkle', {size: 16})} ${esc(sec.tip)}</div>` : '';

    this.panel(`<div class="overlay"><div class="guide-modal card grain">
      <aside class="g-side">
        <div class="g-side-head">
          <span class="kicker">SLIME FABLE GUIDE</span>
          <h3>${handIcon('book', {size: 20})} 帮助与玩法教程</h3>
          <small>共 ${sections.length} 个章节 · 按 F1 关闭</small>
        </div>
        <nav class="g-nav">${navHtml}</nav>
      </aside>
      <section class="g-main">
        <header class="g-main-head">
          <div>
            <h2><span>${iconFromLegacy(sec.icon, {size: 24})}</span>${esc(sec.title)}</h2>
            <p>${esc(sec.subtitle)}</p>
          </div>
          <button class="close g-close" data-act="close" aria-label="关闭教程">✕</button>
        </header>
        <div class="g-scroll">
          ${equipped ? `<div class="g-tip">${equipped}</div>` : ''}
          ${keysHtml}
          ${cardsHtml}
          ${tipHtml}
        </div>
        <footer class="g-foot">
          <span class="g-page-num">第 ${idx + 1} / ${sections.length} 章</span>
          <div class="g-foot-acts">
            <button class="btn small" data-guide-nav="-1">${handIcon('arrowLeft', {size: 14})} 上一章</button>
            <button class="btn small" data-guide-nav="1">下一章 ${handIcon('arrowRight', {size: 14})}</button>
            <button class="btn small primary" data-act="close">我学会了</button>
          </div>
        </footer>
      </section>
    </div></div>`);
  }
  private awaitHistory(open:()=>void) {
    if(historyReady())return false;
    this.panel(`<div class="overlay"><section class="card door"><div class="door-body"><p role="status" data-history-load>正在翻开史书…</p><button type="button" class="btn" data-retry-history hidden>重试</button><button type="button" class="btn ghost" data-act="close">返回</button></div></section></div>`);
    const status=this.$('[data-history-load]');
    loadHistory(dailyModes).then(()=>{
      if(status.isConnected)open();
    },()=>{
      if(!status.isConnected)return;
      status.textContent=tx('史书载入失败，请重试。');
      const retry=this.$('[data-retry-history]');
      retry.hidden=false;retry.onclick=open;
    });
    return true;
  }
  book(info: BookInfo) {
    if(this.awaitHistory(()=>this.book(info)))return;
    this.info=info;this.bookState.selected=info.shownId;this.bookState.month=month(info.shownId);this.renderBook();
  }
  private renderBook() {
    const info = this.info!, st = this.bookState;
    const bookSwatches = ['teal', 'ochre', 'terra'];
    const tabs = `<div class="tabs">${[['archive', '档案'], ['souvenir', '纪念品'], ['controls', '操作']].map(([k, n], i) => `<button class="tab ${st.tab === k ? 'on' : ''}" data-swatch="${bookSwatches[i]}" data-tab="${k}">${n}</button>`).join('')}</div><button class="close" data-act="close" aria-label="合上史书">✕</button>`;
    let left = '', right = '';
    if (st.tab === 'archive') {
      const m = st.month, len = monthLength(m), mm = String(m).padStart(2, '0');
      const cells = Array.from({length: len}, (_, i) => { const id = mm + String(i + 1).padStart(2, '0'); return `<button data-day="${id}" class="${days[id] ? 'has' : ''} ${id === info.todayId ? 'today' : ''} ${id === st.selected ? 'sel' : ''}">${i + 1}</button>`; }).join('');
      const sel = days[st.selected], shown = st.selected === info.shownId;
      left = `<div class="page"><h2>史书</h2><p class="sub">每一天，都有一扇或几扇门开着。</p>
        <div class="month-head"><button class="arrow" data-month="-1" aria-label="上个月">${handIcon('arrowLeft', {size: 15})}</button><b>${m} 月</b><button class="arrow" data-month="1" aria-label="下个月">${handIcon('arrowRight', {size: 15})}</button></div>
        <div class="cal">${cells}</div>
        <div class="day-summary card"><div><strong>${dayLabel(st.selected)}</strong><small>${sel ? `${sel.chapters.filter(c=>c.status==="web").length} 个可玩故事 · ${sel.theme}` : '档案整理中'}${st.selected === info.todayId ? ' · 今天' : ''}</small></div>
        ${sel ? (shown ? '<span class="chip sea">港口正在展出</span>' : '<button class="btn small primary" data-act="show">在港口展出</button>') : (info.shownId !== info.todayId && st.selected === info.todayId ? '' : '')}</div>
        <div class="row" style="justify-content:flex-start;margin-top:12px"><button class="btn small ghost" data-act="today">回到今天</button></div></div>`;
      const gates=sel?gatesFor(sel):[];
      const archive=gates.flatMap(g=>g?.type==='story'?g.archive:[]);
      const modes = gates.filter((g):g is ModeGate=>g?.type==='mode');
      right = `<div class="page day-entries">${sel ? `<h2>${dayLabel(st.selected)}</h2><h3>历史故事</h3>${sel.chapters.map(c => `<div class="chapter"><div class="yr">${c.year}<small>${templateNames[c.template]}</small></div><div><h4>${esc(c.event)}</h4><p>主线：${esc(c.quest)}</p><div class="meta">${statusChip(c)}<span class="chip">${handIcon('star', {size: 13})} ${esc(c.souvenir)}</span>${info.completed.includes(c.id) ? '<span class="chip sea">已通关</span>' : info.visited.includes(c.id) ? '<span class="chip mute">已拜访</span>' : ''}${c.status==='web'?depart(c.id,info.completed):''}</div></div></div>`).join('')}
        <h3>固定玩法</h3>${modes.map(g=>modeListing(g,info.completed)).join('')}${archive.length?'<h3>往期挑战</h3>'+archive.map(m=>modeListing({type:'mode',kind:m.kind,challenge:m,day:m.day},info.completed)).join(''):''}` : '<div class="empty">这一天的档案还在整理。</div>'}</div>`;
    } else if (st.tab === 'souvenir') {
      const all = Object.values(days).flatMap(d => d.chapters).filter(c=>c.status==='web');
      const memories=collectedMemories(info.souvenirs);
      const storyCount=all.filter(c=>info.souvenirs.includes(c.id)).length;
      left = `<div class="page" style="grid-column:1/3"><h2>纪念品</h2><p class="sub">已收藏 ${storyCount} 件故事纪念品 · ${memories.length} 张历史纪念卡</p>
        ${Array.from(memories.values(), modes => {
          const first = modes[0];
          const marks = modes.some(m=>m.id==='0101-trial') ? imprintMarks(info.imprintOrder) : '';
          const notes = modes.map(m=>`<p><b>${modeNames[m.kind]}</b> · ${esc(m.memory)}</p>`).join('');
          return `<article class="memory-slip"><small>${first.year} 年 ${dayLabel(first.day)}</small><h3>${esc(first.souvenir)}</h3>${marks}${notes}<p>${esc(first.fact)} <a href="${esc(first.source)}" target="_blank" rel="noopener">史料</a></p>${historyDetails(first)}</article>`;
        }).join('')}
        <div class="souvenirs">${all.map(c => { const got = info.souvenirs.includes(c.id); return `<div class="souvenir ${got ? 'got' : ''}"><div class="seal">${got ? handIcon('seal', {size: 24}) : '?'}</div><b>${got ? esc(c.souvenir) : '尚未获得'}</b><small>${dayLabel(c.day)} · ${c.year}</small></div>`; }).join('')}</div></div>`;
    } else {
      const rows: [string, string][] = [['动作栏','圆形图标下的键帽标明按键，鼠标图中填实的一侧是要按的键。悬停可读招式名。入水后点小地图下方的水域名选择航向，C 下潜，空格上浮。'],['<span class="key">F1</span>', '随时打开 / 关闭帮助与主要玩法教程（含完整按键速查）'], ['<span class="key">F2</span>', '展开 / 收起右上角快捷菜单（建造 / 天气时间 / 史书 / 手账 / 暂停）'], ['<span class="key">F3</span>', '隐藏 / 恢复全部界面，进入纯净沉浸玩法'], ['<span class="key">W</span><span class="key">A</span><span class="key">S</span><span class="key">D</span>', '移动；按住 <span class="key">Shift</span> 冲刺'], ['<span class="key">右键</span>', '家园探索向前冲刺突进一小段（自动防穿模、防掉地）'], ['<span class="key">空格</span>', '两段跳与空中开伞；风属性长按唤起上升气流并化伞飞起，松开滑翔，轻点收拢'], ['<span class="key">8</span>', '家园天气与时间'], ['朝墙走', '贴住墙面：推向墙往上爬，拉开往下滑，左右横移；爬到顶自动翻上去'], ['<span class="key">空格</span> / <span class="key">T</span>', '贴墙时：蹬墙跳 / 松手落下'], ['<span class="key">F</span>', '互动：翻开史书、进入时光门、种田、观察/投喂来访小动物'], ['<span class="key">V</span>', '开启 / 完成家园建造；「扩地」在全图选地，「选择编辑」修改已摆物件'], ['<span class="key">J</span>', '打开 / 合上史书'], ['<span class="key">B</span>', '图鉴、背包、栖地来客与家园成长手账'], ['公园门口', '凝露小厨：切火属性（2）用收成做料理；委托板：每天三个委托，交货换贝壳'], ['<span class="key">F</span>（地块 / 码头）', '种田：水属性浇水翻倍、火属性烧草催暖、风属性授粉变异、雷属性充能洒水泉；钓鱼：甩竿收线'], ['<span class="key">1</span>–<span class="key">6</span>', '切换风、火、水、雷、物、暗（同步切换滑翔伞造型与培育效果）'], ['<span class="key">G</span> + <span class="key">左键</span>', '过肩瞄准并炮弹发射分身（40m 射程，最多 5 团）'], ['<span class="key">X</span>', '按住收回分身（高空回程自动撑小伞）'], ['<span class="key">C</span>', '按住摊开身体，钻低矮缝隙'], ['<span class="key">左键</span>', '轻点四段连击，长按使用当前属性的野外能力'], ['<span class="key">滚轮</span>', '镜头远近'], ['<span class="key">T</span>', '卡住时按住 1.2 秒回码头'], ['<span class="key">Esc</span>', '暂停']];
      left = `<div class="page" style="grid-column:1/3"><h2>操作</h2><p class="sub">${desktopGame ? '移动鼠标转向，轻按 Alt 切换光标，也可按住 Alt 临时点击。按 F11 切换全屏。' : '点击画面后移动鼠标转向，轻按 Alt 切换光标，也可按住 Alt 临时点击。可按住中键拖动。'}家园里点右键可向前冲刺突进，10 月 21 日战斗中点右键闪避。</p><div class="controls-list">${rows.map(([k, v]) => `<span class="k">${k}</span><span>${v}</span>`).join('')}</div></div>`;
    }
    this.panel(`<div class="overlay"><div class="book grain"><i class="wc-tape t-tl" aria-hidden="true"></i><i class="wc-tape t-br" aria-hidden="true"></i>${tabs}${left}${right}</div></div>`);
  }
  singleDeparture() {
    const primary = this.root.querySelector<HTMLButtonElement>('.door-actions [data-act="go"]');
    if (primary) return primary;
    const departures = this.root.querySelectorAll<HTMLButtonElement>('.door [data-act="go"]');
    return departures.length === 1 ? departures[0] : null;
  }
  gate(g:Gate, slot:number, completed:string[]){
    if(g.type==='mode'&&this.awaitHistory(()=>this.gate(g,slot,completed)))return;
    if(g.type==='story'&&g.stories.length===1&&!g.archive.length){this.door(g.stories[0],slot,completed.includes(g.stories[0].id));return;}
    if(g.type==='story'&&!g.stories.length&&g.archive.length===1){
      const only=g.archive[0];this.gate({type:'mode',kind:only.kind,day:only.day,challenge:only},slot,completed);return;
    }
    const palette=gatePalette(g);
    const m=g.type==='mode'?g.challenge:undefined;
    let body:string;
    let primary = '';
    if(g.type==='story'){
      body=`<h2>${g.archive.length?'选择故事或往期挑战':'选择故事年份'}</h2><div class="pilot-list">${g.stories.map(c=>`<div><span><strong>${c.year}</strong> · ${esc(c.quest)}</span>${depart(c.id,completed)}</div>`).join('')}${g.archive.map(m=>`<div><span><strong>${m.year}</strong> · ${esc(m.title)}</span>${depart(m.id,completed)}</div>`).join('')}</div>`;
    }else if(m){
      body=`<div class="kicker">${m.year} 年 ${dayLabel(m.day)}</div><h2>${esc(m.title)}</h2><p>${esc(m.fact)}</p>${historyDetails(m)}<div class="quest">${esc(m.goal)}</div><p>${esc(m.choice)}</p><span class="chip">✦ ${esc(m.souvenir)}</span>${extraChallenges(g,completed)}`;
      primary = depart(m.id,completed);
    }else{
      const choices = pilotChoices(g.kind);
      const only = choices.length === 1 ? choices[0] : undefined;
      body=`<h2>选择试玩日期</h2><p>${dayLabel(g.day)}的这项挑战尚未开放。</p>${only?`<div class="quest">${dayLabel(only.day)} · ${esc(only.title)}</div>`:pilotList(g.kind,completed)}`;
      if (only) primary = depart(only.id,completed);
    }
    this.panel(`<div class="overlay"><div class="door card gate-preview" style="--a:${palette[0]};--b:${palette[1]}"><div class="door-band"><small>第 ${slot} 扇门</small><b>${esc(gateTitle(g))}</b></div><div class="door-body"><div class="door-content">${body}</div>${doorFooter(primary)}</div></div></div>`);
    this.singleDeparture()?.focus({preventScroll:true});
  }
  door(c: ChapterMeta, slot: number, completed = false) {
    const playable = c.status === 'web';
    this.panel(`<div class="overlay"><div class="door card" style="--a:${c.palette[0]};--b:${c.palette[1]}"><div class="door-band"><small>第 ${slot} 扇门</small><b>${c.year}</b></div>
      <div class="door-body"><div class="door-content"><div class="kicker">时光门 · ${dayLabel(c.day)} · ${templateNames[c.template]}</div><h2>${esc(c.event)}</h2>
      <div class="quest"><span>◆</span> 主线：${esc(c.quest)}</div><ol>${c.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="meta">${statusChip(c)}<span class="chip">✦ 纪念品：${esc(c.souvenir)}</span></div>
      ${playable ? '' : '<p class="door-note">这扇门后面的关卡还在 Web 版制作中，按日历上架后就能从这里出发。现在可以先在港口里找找时光碎片。</p>'}
      </div>${doorFooter(playable ? depart(c.id,completed ? [c.id] : []) : '')}</div></div></div>`);
    this.singleDeparture()?.focus({preventScroll:true});
  }
}
export {isValidDay};
