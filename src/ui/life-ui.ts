import {fieldHint,activeAnimal} from '../home/ecology/seasons';
import {mountHarvest} from '../harvest/journal';
import './life-events.css';
import {report as reportLesson} from '../journey/signals';
import {wishes} from '../home/houses/wishes';
import {journal as holidayJournal} from '../home/islands/glass/holiday/journal';
import {journal as ninthJournal,trackLabel} from '../world-atlas/ninth/deck';
import {shadowJournal,journalTitle} from '../world-atlas/china/journal';
import {SpecialtyJournal} from '../world-atlas/goods/journal';
import type {SaveData} from '../game/save-codec';
import {gameDay, rewardDay, clockMinute} from '../life/clock';
import {capacityProgress, changeShells, walletSummary} from '../life/shell-wallet';
import {starterIds} from '../life/companion-catalog';
import {ensureHome, type LifeData} from '../life/state';
import {ITEMS, RECIPES, type ItemKind} from '../life/catalog';
import {nextLevelXp} from '../life/unlocks';
import {
  ACTIVITY_TIERS,
  CHECKIN_MILESTONES,
  claimActivityTier,
  claimCheckInMilestone,
  dailyChecklist,
  recordRoutineAction,
  ROUTINE_TRACK_META,
} from '../life/daily-routine';
import {claimCodexMilestone, codexOverview} from '../life/codex';
import {evaluateHabitats} from '../life/habitat';
import {packThumbUrl} from '../home/model-pack';
import {donateToMuseum, museumSummary, type MuseumHallId} from '../life/museum';
import {RANCH_SPECIES, adoptRanchAnimal, animalHearts, feedStarCandyToRanch, ranchCapacity} from '../life/ranch';
import {ARTISAN_RECIPES, MACHINE_NAMES, sellItem, workshopIncome} from '../life/artisan';
import {FOOD_BUFFS, countPlanetMinerals, countSpecialtyFoods, craftStarCandy, craftWorldBento, eatFood, getActiveBuffs} from '../life/cooking';
import {data as meadowData, pen as settlePen, tend as tendCoop} from '../meadow/life';
import {projects as harbourProjects, readJourney} from '../journey/state';
import {FISH_QUALITY_LABEL, getDailyFishingForecast, speciesById, waterNames} from '../life/fish-species';
import {
  BOBBERS,
  FISH_TABLE,
  ROD_TIERS,
  buyBobber,
  equipBobber,
  equippedBobber,
  lifetimeCatches,
  ownedBobbers,
  trophySize,
  upgradeFishingRod,
} from '../life/fishing';
import {beijingSky} from '../home/climate';
import {getDailyHistoryBlessing,historyGifts} from '../life/daily-history-link';
import {MARINE_SPECIES, MARINE_ZONES} from '../home/ocean-life';
import type {DetectedPasturePen} from '../home/voxel-mesher';
import {ecologyById, ecologyCatalog, ecologyKinds, ecologySeen, ecologyZones, trackEcology, trackedEcology} from '../home/ecology/catalog';
import '../home/ecology/ecology.css';
import {animalNotes} from '../home/animal-play/notebook';
import '../home/animal-play/notebook.css';
import {handIcon, iconFromLegacy} from './hand-icons';

import {starJournal} from '../star/journal';
import {journal as whaleJournal,title as postTitle} from '../whale-post/journal';
import {L,tx as journeyLabel} from '../i18n/locale';
import {MonsterJournal} from '../invasion/journal';
import {wildTitle} from '../invasion/species';
export type JournalTab = 'events' | 'wild' | 'journey' | 'whale' | 'shadows' | 'ninth' | 'specialty' | 'space' | 'aliens' | 'home' | 'museum' | 'ranch' | 'artisan' | 'dex' | 'fish' | 'ecology';
type DexFilter = 'all' | 'found' | 'missing';

export interface LifeUIContext {
  saveData?: SaveData;
  souvenirCount: number;
  mmdd: string;
  voxelPens: DetectedPasturePen[];
  onMutate: () => void;
  toast: (msg: string, ms?: number) => void;
  onRequestClose?: () => void;
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]!));

/** Storybook HUD for Coins, Stardew Fishing Meter, and Multi-Tab Home Journal (Daily/Museum/Ranch/Market/Fish/Ecology/Codex). */
export class LifeUI {
  private root: HTMLElement;
  private coins: HTMLElement;
  private fish: HTMLElement;
  journey?:(el:HTMLElement)=>void;
  openAppearance?:()=>void;
  openAchievements?:()=>void;
  private wildJournal=new MonsterJournal();
  private dexTab: JournalTab = 'home';
  private dexFilter: DexFilter = 'all';
  private dexSearch = '';
  private ecologyFilter = '';
  private specialtyJournal=new SpecialtyJournal();
  private currentLife: LifeData | null = null;
  private currentDayKey = rewardDay();
  private navScrollTop = 0;
  private navScrollLeft = 0;
  private ctxInfo: LifeUIContext = {
    souvenirCount: 0,
    mmdd: this.currentDayKey.slice(5).replace('-', ''),
    voxelPens: [],
    onMutate: () => {},
    toast: () => {},
  };

  constructor() {
    this.root = document.createElement('div');
    this.root.id = 'life-ui';
    this.root.innerHTML = `<div class="coins card grain">${handIcon('shell', {size: 20})}<b>0</b><small>贝壳</small></div>
      <div class="dex-overlay hidden"><div class="dex card grain hidden"></div></div>
      <div class="fishing card grain hidden"><div class="fish-title">甩竿…</div><div class="fish-meter"><i class="green"></i><i class="needle"></i><span class="fish-marker hidden">${handIcon('fish', {size: 18})}</span><span class="fish-treasure hidden">${handIcon('gift', {size: 16})}</span></div><div class="fish-progress"><i></i></div><div class="fish-help"></div></div>`;
    document.body.appendChild(this.root);
    this.coins = this.root.querySelector('.coins b')!;
    this.fish = this.root.querySelector('.fishing')!;
    this.root.addEventListener('input', e => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement)) return;
      if (target.matches('[data-ecology-search]')) {
        this.ecologyFilter = target.value;
        this.filterEcology();
      } else if (target.matches('[data-dex-search]')) {
        this.dexSearch = target.value;
        this.filterDexCells();
      }
    });
    this.root.addEventListener('click', e => {
      const target = e.target as HTMLElement;
      if (target.classList.contains('dex-overlay') || target.closest('[data-dex-close]')) {
        if (this.ctxInfo.onRequestClose) this.ctxInfo.onRequestClose();
        else this.dex(null);
        return;
      }
      const t = target.closest<HTMLElement>(
        '[data-appearance],[data-achievements],[data-craft-candy],[data-craft-bento],[data-feed-candy],[data-coop-collect],[data-people],[data-companions],[data-dextab],[data-dex-filter],[data-claim-tier],[data-claim-checkin],[data-claim-codex],[data-donate],[data-adopt],[data-sell],[data-eat],[data-upgraderod],[data-buybobber],[data-equipbobber],[data-buybait],[data-ecology-track]',
      );
      if (!t || !this.currentLife) return;
      const life = this.currentLife;
      if (t.hasAttribute('data-appearance')) { this.openAppearance?.(); return; }
      if (t.hasAttribute('data-achievements')) { this.openAchievements?.(); return; }
      if (t.dataset.ecologyTrack) {
        const species = ecologyById.get(t.dataset.ecologyTrack);
        if (!species) return;
        trackEcology(trackedEcology() === species.id ? null : species.id);
        if (this.ctxInfo.onRequestClose) this.ctxInfo.onRequestClose();
        else this.dex(null);
        return;
      }
      if (t.hasAttribute('data-people')) { window.dispatchEvent(new Event('history-journal')); return; }
      if (t.hasAttribute('data-companions')) { window.dispatchEvent(new Event('home-companions')); return; }
      if (t.dataset.dextab) {
        this.dexTab = t.dataset.dextab as JournalTab;
        this.renderDex();
        return;
      }
      if (t.dataset.dexFilter) {
        this.dexFilter = t.dataset.dexFilter as DexFilter;
        this.renderDex();
        return;
      }
      if (t.dataset.claimTier) {
        if (this.currentDayKey !== rewardDay()) {
          this.currentDayKey = rewardDay();
          this.renderDex();
          return;
        }
        const pts = Number(t.dataset.claimTier) as 25 | 50 | 75 | 100;
        const res = claimActivityTier(life, pts, this.currentDayKey);
        if (res.ok) {
          const gift = res.giftId ? ` · 获赠 ${ITEMS[res.giftId]?.name ?? ''}×${res.giftCount}` : '';
          const ci = res.checkedIn ? ' · 今日已满勤打卡！' : '';
          this.ctxInfo.toast(`领取活跃礼盒：+${res.coins} 贝壳${res.xp ? ` +${res.xp}繁荣` : ''}${gift}${ci}`, 3400);
          this.ctxInfo.onMutate();
          this.refresh(life);
          this.renderDex();
        } else if (res.reason) {
          this.ctxInfo.toast(res.reason, 2200);
        }
        return;
      }
      if (t.dataset.claimCheckin) {
        const res = claimCheckInMilestone(life, Number(t.dataset.claimCheckin));
        if (res.ok) {
          this.ctxInfo.toast(`解锁港湾称号「${res.title}」· +${res.coins} 贝壳 +${res.xp}繁荣`, 3600);
          this.ctxInfo.onMutate();
          this.refresh(life);
          this.renderDex();
        } else if (res.reason) {
          this.ctxInfo.toast(res.reason, 2200);
        }
        return;
      }
      if (t.dataset.claimCodex && this.ctxInfo.saveData) {
        const res = claimCodexMilestone(this.ctxInfo.saveData, t.dataset.claimCodex);
        if (res.ok) {
          this.ctxInfo.toast(`达成「${res.label}」· +${res.coins} 贝壳 +${res.xp}繁荣`, 3600);
          this.ctxInfo.onMutate();
          this.refresh(life);
          this.renderDex();
        } else if (res.reason) {
          this.ctxInfo.toast(res.reason, 2200);
        }
        return;
      }
      if (t.dataset.donate) {
        const [hallId, slotId] = t.dataset.donate.split(':');
        const res = donateToMuseum(life, hallId as MuseumHallId, slotId, {souvenirCount: this.ctxInfo.souvenirCount});
        if (res.ok) {
          reportLesson(life,'museum');
          recordRoutineAction(life, 'stargaze_or_museum', 1, this.currentDayKey);
          this.ctxInfo.toast(res.hallRestored ? `展厅全面修复！获得 ${res.rewardCoins} 贝壳与永久港湾奇迹祝福！` : `捐献成功！获赠 ${res.rewardCoins} 贝壳与繁荣经验`, 3800);
          this.ctxInfo.onMutate();
          this.refresh(life);
          this.renderDex();
        }
        return;
      }
      if (t.dataset.adopt) {
        const res = adoptRanchAnimal(life, t.dataset.adopt, undefined, this.ctxInfo.voxelPens);
        if (res.ok && res.animal) {
          this.ctxInfo.toast(`欢迎新伙伴「${res.animal.name}」入住牧场！快去牧场找它抚摸收获吧`, 3400);
          this.ctxInfo.onMutate();
          this.refresh(life);
          this.renderDex();
        } else if (res.reason) {
          this.ctxInfo.toast(res.reason, 3000);
        }
        return;
      }
      if (t.dataset.sell) {
        const qty = Number(t.dataset.qty ?? 1) || 1;
        const res = sellItem(life, t.dataset.sell, qty);
        if (res.ok) {
          this.ctxInfo.toast(`售出 ${ITEMS[t.dataset.sell]?.name ?? ''} ×${qty}，赚得 ${res.earned} 贝壳`, 2200);
          this.ctxInfo.onMutate();
          this.refresh(life);
          this.renderDex();
        }
        return;
      }
      if (t.dataset.eat) {
        const res = eatFood(life, t.dataset.eat);
        if (res.ok && res.buff) {
          this.ctxInfo.toast(`享用了美食！获得祝福：${res.buff.label}`, 3200);
          this.ctxInfo.onMutate();
          this.renderDex();
        }
        return;
      }
      if (t.dataset.craftCandy !== undefined) {
        const res = craftStarCandy(life);
        if (res.ok) {
          this.ctxInfo.toast('已合成星尘软糖 ×1，可喂给牧场伙伴或万灵战宠', 2600);
          this.ctxInfo.onMutate();
          this.renderDex();
        } else {
          this.ctxInfo.toast('背包里还没有星球矿物', 2000);
        }
        return;
      }
      if (t.dataset.craftBento !== undefined) {
        const res = craftWorldBento(life);
        if (res.ok) {
          this.ctxInfo.toast('已合成环游风物便当 ×1，食用可获轻盈移速与战斗增益', 2800);
          this.ctxInfo.onMutate();
          this.renderDex();
        } else {
          this.ctxInfo.toast('背包里还没有五卷风物美食', 2000);
        }
        return;
      }
      if (t.dataset.feedCandy) {
        const res = feedStarCandyToRanch(life, t.dataset.feedCandy);
        if (res.ok) {
          this.ctxInfo.toast(journeyLabel(L('伙伴心情满格！软糖是零食，需要另喂口粮。','Mood restored! Candy is a snack. Feed a meal separately.')), 2400);
          this.ctxInfo.onMutate();
          this.renderDex();
        }
        return;
      }
      if (t.dataset.coopCollect !== undefined) {
        const m = meadowData(life);
        let collected = 0;
        const now = Date.now();
        for (const key of Object.keys(m.pens)) {
          const msg = tendCoop(life, key, now, 'collect');
          if (msg) collected++;
        }
        this.ctxInfo.toast(collected ? '已收取全部田园鸡舍鲜蛋与羽毛' : '田园鸡舍暂无可收鲜蛋', 2200);
        this.ctxInfo.onMutate();
        this.renderDex();
        return;
      }
      if (t.dataset.upgraderod !== undefined) {
        const res = upgradeFishingRod(life);
        if (res.ok) {
          const rod = ROD_TIERS.find(r => r.tier === res.tier);
          this.ctxInfo.toast(`钓竿已升级为「${rod?.name}」！`, 3200);
          this.ctxInfo.onMutate();
          this.refresh(life);
          this.renderDex();
        } else if (res.reason) {
          this.ctxInfo.toast(res.reason, 2600);
        }
        return;
      }
      if (t.dataset.buybobber) {
        const res = buyBobber(life, t.dataset.buybobber);
        if (res.ok) {
          const def = BOBBERS.find(b => b.id === t.dataset.buybobber);
          this.ctxInfo.toast(`已购入并装备「${def ? journeyLabel(def.name) : ''}」！`, 2800);
          this.ctxInfo.onMutate();
          this.refresh(life);
          this.renderDex();
        } else if (res.reason) {
          this.ctxInfo.toast(res.reason, 2400);
        }
        return;
      }
      if (t.dataset.equipbobber !== undefined) {
        const id = t.dataset.equipbobber || null;
        if (equipBobber(life, id)) {
          const def = id ? BOBBERS.find(b => b.id === id) : null;
          this.ctxInfo.toast(def ? `已换装浮标「${journeyLabel(def.name)}」` : '已换回普通浮标', 2000);
          this.ctxInfo.onMutate();
          this.renderDex();
        }
        return;
      }
      if (t.dataset.buybait) {
        const bait = ITEMS[t.dataset.buybait];
        if (bait && life.coins >= bait.price * 3) {
          changeShells(life, -(bait.price * 3), 'spend', 'shop');
          life.bag[bait.id] = (life.bag[bait.id] ?? 0) + 3;
          this.ctxInfo.toast(`购入 ${bait.name} ×3`, 2000);
          this.ctxInfo.onMutate();
          this.refresh(life);
          this.renderDex();
        } else {
          this.ctxInfo.toast('贝壳不足', 1800);
        }
      }
    });
  }

  show(on: boolean) { this.root.classList.toggle('hidden', !on); if (!on) this.dex(null); }
  get dexOpen() { return !this.root.querySelector('.dex')!.classList.contains('hidden'); }

  openTab(tab: JournalTab, life: LifeData, dayKey?: string, ctx?: Partial<LifeUIContext>) {
    this.dexTab = tab;
    this.dex(life, dayKey, ctx);
  }

  dex(life: LifeData | null, dayKey?: string, ctx?: Partial<LifeUIContext>) {
    this.currentLife = life;
    if (dayKey) this.currentDayKey = dayKey;
    if (ctx) this.ctxInfo = {...this.ctxInfo, ...ctx};
    const overlay = this.root.querySelector('.dex-overlay') as HTMLElement;
    const el = this.root.querySelector('.dex') as HTMLElement;
    overlay.classList.toggle('hidden', !life);
    el.classList.toggle('hidden', !life);
    if (!life){this.wildJournal.close();this.specialtyJournal.close(); return;}
    this.renderDex(true);
  }

  private syntheticSave(life: LifeData): SaveData {
    return this.ctxInfo.saveData ?? {
      v: 2,
      selectedDay: null,
      shards: [],
      souvenirs: Array.from({length: this.ctxInfo.souvenirCount}, (_, i) => `s-${i}`),
      visited: [],
      quality: 'auto',
      seenHints: [],
      completed: [],
      codexClaims: [],
      life,
    };
  }

  private filterEcology() {
    const query = this.ecologyFilter.trim().toLowerCase();
    let count = 0;
    this.root.querySelectorAll<HTMLElement>('[data-ecology-row]').forEach(row => {
      row.hidden = !!query && !row.textContent?.toLowerCase().includes(query);
      if (!row.hidden) count++;
    });
    this.root.querySelectorAll<HTMLElement>('[data-ecology-group]').forEach(group => {
      group.hidden = !group.querySelector('[data-ecology-row]:not([hidden])');
    });
    const empty = this.root.querySelector<HTMLElement>('[data-ecology-empty]');
    if (empty) empty.hidden = count > 0;
  }

  private filterDexCells() {
    const query = this.dexSearch.trim().toLowerCase();
    this.root.querySelectorAll<HTMLElement>('[data-dex-cell]').forEach(cell => {
      const found = cell.dataset.dexFound === '1';
      const passFilter = this.dexFilter === 'all' || (this.dexFilter === 'found' ? found : !found);
      const passSearch = !query || (cell.dataset.dexText ?? '').toLowerCase().includes(query);
      cell.hidden = !(passFilter && passSearch);
    });
    this.root.querySelectorAll<HTMLElement>('[data-dex-sec]').forEach(sec => {
      sec.hidden = !sec.querySelector('[data-dex-cell]:not([hidden])');
    });
  }

  private renderDex(revealActive = false) {
    this.wildJournal.close();this.specialtyJournal.close();
    const life = this.currentLife;
    if (!life) return;
    const el = this.root.querySelector('.dex') as HTMLElement;
    const prevNav = el.querySelector<HTMLElement>('.dex-tabs');
    if (prevNav) {
      this.navScrollTop = prevNav.scrollTop;
      this.navScrollLeft = prevNav.scrollLeft;
    }
    const home = ensureHome(life);
    const nextXp = nextLevelXp(home.level);
    const buffs = getActiveBuffs(life);
    const saveData = this.syntheticSave(life);

    const shellSm = handIcon('shell', {size: 14});
    const tapes = `<i class="wc-tape t-tl" aria-hidden="true"></i><i class="wc-tape t-br t-ochre" aria-hidden="true"></i>`;
    const tabMeta: Record<JournalTab, {title: string; subtitle: string; skipI18n?: boolean}> = {
      events: {title: journeyLabel(L('岛上活动','Island events')), subtitle: journeyLabel(L('本周邀请、街坊试吃、港口装饰和收支','Weekly invitations, tastings, decorations and ledger')),skipI18n:true},
      journey: {title: journeyLabel('我的旅程'), subtitle: '目标追踪、建造灵感、首次体验与港口建设', skipI18n: true},
      home: {title: '今日日常', subtitle: '活跃度礼盒、每日任务、委托板与贝壳账本'},
      museum: {title: '时光博物苑', subtitle: '展厅捐献与全港永久强化祝福'},
      ranch: {title: '稀兽 & 牧场', subtitle: '牧场伙伴、容量扩充与生态收养名录'},
      artisan: {title: '工坊集市', subtitle: '钓具升级、港湾集市、料理增益与配方速查'},
      whale: {title: postTitle(), subtitle: '鲸歌与失落的邮局 · 航点挑战与邮票', skipI18n: true},
      shadows: {title: journalTitle(), subtitle: '八城借影故事、灯纸与藏景进度', skipI18n: true},
      ninth: {title: trackLabel(), subtitle: '八城随身听 · 采音环线与磁带日记', skipI18n: true},
      dex: {title: '全图鉴', subtitle: '总收集度、里程碑奖励与全类别检索'},
      wild: {title: wildTitle(), subtitle: '万灵入侵魔物图鉴、升级与战宠召唤', skipI18n: true},
      fish: {title: '凝露鱼谱', subtitle: '六类水域 64 种鱼类与垂钓线索'},
      ecology: {title: '生态观察', subtitle: '群岛动物分布、原地追踪与观察记录'},
      specialty: {title: '五卷风物', subtitle: '各地特色饮食与小院陈列纪念品'},
      space: {title: '星球采集物', subtitle: '三十颗星球的矿石与奇珍标本'},
      aliens: {title: '星球生物', subtitle: '地栖、巡游与星球居民观察图鉴'},
    };
    const tabBtn = (
      id: JournalTab,
      icon: string,
      label: string,
      opts?: {swatch?: string; skipI18n?: boolean},
    ) => `<button type="button" ${opts?.skipI18n ? 'data-i18n-skip ' : ''}class="d-tab ${this.dexTab === id ? 'on' : ''}"${opts?.swatch ? ` data-swatch="${opts.swatch}"` : ''} data-dextab="${id}"><span class="d-tab-ico" aria-hidden="true">${icon}</span><span class="d-tab-label">${esc(label)}</span></button>`;

    const navHtml = `<aside class="dex-side" aria-label="手账目录">
      <div class="dex-side-head">
        <div class="dex-brand-row">
          <strong class="dex-brand">家园手账</strong>
          <div class="dex-stats">
            <span class="dex-stat-pill">Lv.${home.level}</span>
            <span class="dex-stat-pill">${shellSm} ${life.coins}</span>
          </div>
        </div>
        <button type="button" class="close dex-close dex-close-mobile" data-dex-close aria-label="合上手账">✕</button>
      </div>
      <nav class="dex-tabs" aria-label="手账分页">
        <details class="dex-group" data-group="0" ${['journey', 'home'].includes(this.dexTab)?'open':''}>
          <summary>${journeyLabel(L('今日旅程','Today'))}</summary>
          ${tabBtn('journey', '✦', journeyLabel('我的旅程'), {skipI18n: true})}
          ${tabBtn('home', handIcon('home', {size: 15}), '今日日常', {swatch: 'teal'})}
        </details>
        <details class="dex-group" data-group="1" ${['ranch', 'artisan', 'events'].includes(this.dexTab)?'open':''}>
          <summary>${journeyLabel(L('家园生活','Home life'))}</summary>
          ${tabBtn('events','✿',journeyLabel(L('岛上活动','Island events')), {skipI18n:true})}
          ${tabBtn('ranch', handIcon('ranch', {size: 15}), '稀兽 & 牧场', {swatch: 'sage'})}
          ${tabBtn('artisan', handIcon('artisan', {size: 15}), '工坊集市', {swatch: 'terra'})}
        </details>
        <details class="dex-group" data-group="2" ${['dex', 'museum', 'fish', 'ecology', 'wild'].includes(this.dexTab)?'open':''}>
          <summary>${journeyLabel(L('收藏','Collections'))}</summary>
          ${tabBtn('dex', handIcon('codex', {size: 15}), '全图鉴', {swatch: 'terra'})}
          ${tabBtn('museum', handIcon('museum', {size: 15}), '时光博物苑', {swatch: 'ochre'})}
          ${tabBtn('fish', handIcon('fish', {size: 15}), '凝露鱼谱', {swatch: 'teal'})}
          ${tabBtn('ecology', handIcon('ecology', {size: 15}), '生态观察', {swatch: 'sage'})}
          ${tabBtn('wild', '✧', wildTitle(), {skipI18n: true})}
        </details>
        <details class="dex-group" data-group="3" ${['whale', 'shadows', 'ninth', 'specialty', 'space', 'aliens', 'people'].includes(this.dexTab)?'open':''}>
          <summary>${journeyLabel(L('远行','Travel'))}</summary>
          ${tabBtn('whale', '✧', postTitle(), {skipI18n: true})}
          ${tabBtn('shadows', '◈', journalTitle(), {skipI18n: true})}
          ${tabBtn('ninth', '♫', trackLabel(), {skipI18n: true})}
          ${tabBtn('specialty', '◆', '五卷风物')}
          ${tabBtn('space', '✦', '星球采集物')}
          ${tabBtn('aliens', '✧', '星球生物')}
          <button type="button" class="d-tab d-tab-ext" data-swatch="ochre" data-people><span class="d-tab-ico" aria-hidden="true">${handIcon('people', {size: 15})}</span><span class="d-tab-label">历史人物</span><span class="d-tab-arrow" aria-hidden="true"><svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5L8.5 3.5M4.5 3.5h4v4"/></svg></span></button>
        </details>
        <details class="dex-group" data-group="4" >
          <summary>${journeyLabel(L('外观与成就','Looks & achievements'))}</summary>
          <button type="button" class="d-tab" data-appearance><span class="d-tab-ico">✧</span>${journeyLabel(L('史莱姆外观','Slime wardrobe'))}</button>
          <button type="button" class="d-tab" data-achievements><span class="d-tab-ico">✦</span>${journeyLabel(L('成就墙','Achievements'))}</button>
        </details>
      </nav>
    </aside>`;

    const meta = tabMeta[this.dexTab];
    el.dataset.tab = this.dexTab;
    el.innerHTML = `${tapes}${navHtml}<div class="dex-main">
      <header class="dex-topbar">
        <div class="dex-heading">
          <h2${meta.skipI18n ? ' data-i18n-skip' : ''}>${meta.title}</h2>
          <small>${meta.subtitle}</small>
        </div>
        <div class="dex-meta"><span class="dex-shortcut"><span class="key">B</span> 合上</span><button type="button" class="close dex-close" data-dex-close aria-label="合上手账">✕</button></div>
      </header>
      <div class="dex-body"></div>
    </div>`;

    const nav = el.querySelector<HTMLElement>('.dex-tabs');
    if (nav) {
      for(const group of Array.from(nav.querySelectorAll<HTMLDetailsElement>('details.dex-group'))){
        group.addEventListener('toggle',()=>{
          if(!group.open)return;
          for(const other of Array.from(nav.querySelectorAll<HTMLDetailsElement>('details.dex-group[open]'))){
            if(other!==group)other.open=false;
          }
          group.querySelector('summary')?.scrollIntoView({block:'nearest',inline:'nearest'});
        });
      }
      nav.scrollTop = this.navScrollTop;
      nav.scrollLeft = this.navScrollLeft;
      if (revealActive) {
        nav.querySelector<HTMLElement>('.d-tab.on')?.scrollIntoView({block: 'nearest', inline: 'nearest'});
      }
    }
    const body = el.querySelector('.dex-body') as HTMLElement;
    body.scrollTop = 0;

    if(this.dexTab==='events'){
      mountHarvest(body,saveData,()=>{this.ctxInfo.onMutate();this.refresh(life)},s=>this.ctxInfo.toast(s,3000));
      return;
    }
    if(this.dexTab==='journey'){this.journey?.(body);return;}
    if(this.dexTab==='wild'){this.wildJournal.mount(body,life,()=>this.ctxInfo.onMutate(),()=>this.ctxInfo.onRequestClose?.());return;}
    if(this.dexTab==='ninth'){ninthJournal(body,saveData.worldAtlas,life,()=>this.ctxInfo.onMutate());return;}
    if(this.dexTab==='shadows'){shadowJournal(body,saveData.worldAtlas);return;}
    if(this.dexTab==='whale'){whaleJournal(body,life);return;}
    if(this.dexTab==='specialty'){this.specialtyJournal.mount(body,life,()=>{this.ctxInfo.onMutate();this.refresh(life);});return;}
    if(this.dexTab==='space'||this.dexTab==='aliens'){starJournal(body,life,this.dexTab==='aliens');return}
    if (this.dexTab === 'ecology') {
      const tracked = trackedEcology(), count = ecologyCatalog.filter(s => ecologySeen(life, s)).length;
      const groups = Object.entries(ecologyKinds).map(([kind, label]) => {
        const list = ecologyCatalog.filter(s => s.kind === kind), seen = list.filter(s => ecologySeen(life, s)).length;
        const entries = list.map(s => `<li data-ecology-row="${s.id}">
          <span><strong>${journeyLabel(s.name)}</strong><small>${journeyLabel(ecologyZones[s.zone])} · ${fieldHint(s.id)} · ${journeyLabel(ecologySeen(life,s)?L('已观察','Observed'):L('待观察','Unseen'))}</small></span>
          <button type="button" data-ecology-track="${s.id}" aria-label="${journeyLabel(tracked===s.id?L('取消追踪','Untrack'):L('追踪','Track'))} ${journeyLabel(s.name)}">${tracked === s.id ? '取消' : activeAnimal(s.id)?'追踪':journeyLabel(L('稍后追踪','Track later'))}</button>
        </li>`).join('');
        return `<section data-ecology-group><h3>${label} <small>${seen} / ${list.length}</small></h3><ul>${entries}</ul></section>`;
      }).join('');
      body.innerHTML = `<div class="ecology-list">${holidayJournal(life)}<h3>群岛生态观察 <small>${count} / ${ecologyCatalog.length} · 首次发现 +2 ${shellSm}</small></h3>
        <p>选择追踪，沿方位与距离指引找到动物。靠近并在画面中观察片刻即可记入手账。</p>
        <label>查找动物或栖息地 <input type="search" data-ecology-search></label>
        ${animalNotes(life.records)}
        <p data-ecology-empty hidden>没有找到匹配的动物。</p>${groups}
        <a href="/models/ecology/NOTICE.md" target="_blank" rel="noopener">素材作者与许可</a></div>`;
      body.querySelector<HTMLInputElement>('[data-ecology-search]')!.value = this.ecologyFilter;
      this.filterEcology();
      return;
    }

    if (this.dexTab === 'home') {
      const checklist = dailyChecklist(saveData, this.currentDayKey);
      const {routine, checkIn} = checklist;
      const wallet = walletSummary(life, this.currentDayKey);
      const habitats = evaluateHabitats(life);
      const metCount = habitats.filter(h => !!home.visitors[h.species.id]).length;
      const pct = nextXp ? Math.min(100, Math.round((home.xp / nextXp) * 100)) : 100;
      const blessing = getDailyHistoryBlessing(this.ctxInfo.mmdd);
      const gift=Object.values(historyGifts)[life.records['history-gift/'+this.currentDayKey]-1];
      const buffHtml = buffs.length
        ? `<div class="buff-strip">${buffs.map(b => `<span class="buff-pill">${b.label} · 余 ${Math.max(1, Math.ceil((b.until - Date.now()) / 60_000))}m</span>`).join('')}</div>`
        : '';

      const tierHtml = ACTIVITY_TIERS.map(tier => {
        const claimed = routine.claimedTiers.includes(tier.points);
        const ready = !claimed && routine.activity >= tier.points;
        const iconId = tier.points === 100 ? 'seal' : 'gift';
        const cleanSummary = tier.summary.replace(/🐚/g, '贝壳');
        return `<button type="button" class="act-tier ${claimed ? 'claimed' : ready ? 'ready' : ''}" data-claim-tier="${tier.points}" ${ready ? '' : 'disabled'}>
          <span class="act-ico">${handIcon(iconId, {size: 22})}</span>
          <b>${tier.points}</b>
          <small>${claimed ? '✓ 已领' : ready ? '点击领取' : cleanSummary}</small>
        </button>`;
      }).join('');

      const checkInRow = CHECKIN_MILESTONES.map(m => {
        const claimed = checkIn.claimedMilestones.includes(m.days);
        const ready = !claimed && checkIn.totalDays >= m.days;
        if (!ready && !claimed && m.days > checkIn.totalDays + 30) return '';
        return `<span class="ci-pill ${claimed ? 'done' : ready ? 'ready' : ''}">
          ${claimed ? `✓ ${m.title}` : ready ? `<button type="button" class="btn small wax" data-claim-checkin="${m.days}">${handIcon('seal', {size: 15})} 领「${m.title}」+${m.coins} 贝壳</button>` : `${m.days}天 · ${m.title}`}
        </span>`;
      }).filter(Boolean).join('');

      const tasksHtml = routine.tasks.map(t => {
        const meta = ROUTINE_TRACK_META[t.track];
        const trackIco = t.done ? handIcon('check', {size: 18}) : iconFromLegacy(meta.icon, {size: 19});
        return `<div class="task-row ${t.done ? 'done' : ''}">
          <div class="task-main">
            <span class="task-ico">${trackIco}</span>
            <div>
              <span><b>[${meta.label}]</b> ${esc(t.title)}</span>
              <small class="task-hint">${esc(t.hint)}</small>
            </div>
          </div>
          <b class="task-reward">${t.progress} / ${t.target} · +${t.rewardCoins}${shellSm} · +${t.activity}活跃</b>
        </div>`;
      }).join('');

      const reqHtml = checklist.requests.map(r => `<div class="req-pill ${r.done ? 'done' : r.ready ? 'ready' : ''}">
        <span>${r.done ? handIcon('check', {size: 15}) : iconFromLegacy(r.itemIcon, {size: 16})} ${esc(r.itemName)}×${r.count} <small>(${esc(r.who)})</small></span>
        <b>${r.done ? '已交付' : r.ready ? `可交货 +${r.reward}${shellSm}` : `背包 ${r.have}/${r.count} · +${r.reward}${shellSm}`}</b>
      </div>`).join('');

      const checklistHtml = checklist.activities.map(item => `<div class="daily-card ${item.done ? 'done' : ''}" title="${esc(item.hint)}">
        <div class="dc-top"><b>${iconFromLegacy(item.icon, {size: 15})} ${esc(item.label)}</b><span>${esc(item.progress)}</span></div>
        <small>${esc(item.hint)}</small>
      </div>`).join('');

      const ledgerRecent = wallet.recent.length
        ? wallet.recent.map(r => `<li><span>${r.delta > 0 ? '+' : ''}${r.delta}${shellSm}</span><em>${esc(r.label)}</em><small>${new Date(r.at).toLocaleTimeString('zh-CN', {hour: '2-digit', minute: '2-digit'})}</small></li>`).join('')
        : '<li><small>今日暂无收支记录</small></li>';

      const journal = `<section class="home-journal">${wishes(life)}
        <div class="blessing-card">
          <b>${iconFromLegacy(blessing.icon, {size: 17})} 今日史事风物祝福 · ${blessing.title}${blessing.featuredYear ? `（${blessing.featuredYear} · ${blessing.featuredTitle}）` : ''}</b>
          ${gift ? journeyLabel(L('已领取额外赠礼','Bonus received'))+' · '+esc(journeyLabel(ITEMS[gift].name))+' ×1' : blessing.desc}
        </div>
        ${buffHtml}

        <div class="activity-box">
          <div class="act-head">
            <div><strong>今日活跃度 · ${routine.activity} / 100</strong><small>刷新时间见「天气时间」 · 累计满勤 ${checkIn.totalDays} 天（不断签）</small></div>
            <span class="chip sea">完成日常、委托、碎片或时光门皆可累积</span>
          </div>
          <div class="bar-track wc-ribbon-bar"><i style="width:${Math.min(100, routine.activity)}%"></i></div>
          <div class="act-tiers">${tierHtml}</div>
          ${checkInRow ? `<div class="ci-strip">${checkInRow}</div>` : ''}
        </div>

        <h3>今日精选日常（非 6 门生活玩法）<small>每天从 6 大轨道抽取 5 项，任选喜欢的节奏游玩</small></h3>
        <div class="task-list">${tasksHtml}</div>

        <h3>港湾日常总览 &amp; 委托板 <small>今日委托在公园门口木牌交付 · 背包实时核对</small></h3>
        <div class="req-list">${reqHtml}</div>
        <div class="daily-grid">${checklistHtml}</div>

        <details class="wallet-box">
          <summary>${shellSm} 贝壳账本：余额 <b>${wallet.coins}</b> · 今日赚 <b>+${wallet.todayEarned}</b> / 花 <b>-${wallet.todaySpent}</b> · 累计赚 <b>${wallet.earned}</b>（${wallet.capacity.hint}）</summary>
          <div class="wallet-body">
            ${wallet.topSources.length ? `<div class="wallet-sources">${wallet.topSources.map(s => `<span class="chip mute">${esc(s.label)} +${s.amount}${shellSm}</span>`).join('')}</div>` : ''}
            <ul class="wallet-recent">${ledgerRecent}</ul>
          </div>
        </details>

        <div class="lv-bar">
          <div><strong>家园繁荣度 · Lv.${home.level}${this.ctxInfo.saveData ? ` · 港口设施 ${harbourProjects.filter(p => (readJourney(this.ctxInfo.saveData!.journey).levels[p] ?? 0) > 0).length}/6` : ''}</strong><small>${nextXp ? `距 Lv.${home.level + 1} 还差 ${Math.max(0, nextXp - home.xp)} 繁荣` : journeyLabel(L('已达满级 · 岛上活动可查看展示主题','Max level · See display themes in Island events'))}</small></div>
          <div class="bar-track"><i style="width:${pct}%"></i></div>
        </div>
      </section>`;

      const habSec = `<section>
        <h3>栖地来访小动物 <small>已结识 ${metCount} / ${habitats.length}</small></h3>
        <div class="habitat-grid">${habitats.map(h => {
          const rec = home.visitors[h.species.id];
          const stateText = rec ? `已到访 ×${rec.count}${rec.fed ? ` · 投喂 ${rec.fed}` : ''}` : h.ready ? '正在家园漫步！快去找它按 F' : h.species.requirementText;
          return `<div class="hab-card ${rec ? 'met' : h.ready ? 'ready' : ''}">
            <img src="${packThumbUrl(h.species.asset)}" alt="${h.species.name}" loading="lazy"/>
            <div>
              <b>${iconFromLegacy(h.species.icon, {size: 16})} ${h.species.name}</b>
              <small>${stateText}</small>
              <div class="hab-checks">${h.checks.map(c => `<i class="${c.met ? 'ok' : ''}">${c.met ? '✓' : '○'} ${c.label}</i>`).join('')}</div>
            </div>
          </div>`;
        }).join('')}</div>
      </section>`;

      body.innerHTML = journal + habSec;
      return;
    }

    if (this.dexTab === 'museum') {
      const sum = museumSummary(life, {souvenirCount: this.ctxInfo.souvenirCount});
      body.innerHTML = `<section>
        <h3>凝露港 · 时光博物苑 <small>已修复 ${sum.restoredHalls}/${sum.totalHalls} 座展厅 · 累计捐献 ${sum.donatedSlots}/${sum.totalSlots} 项 · 修复展厅永久强化全港玩法</small></h3>
        <div class="museum-grid">${sum.halls.map(h => `<div class="museum-hall ${h.restored ? 'done' : ''}">
          <header><b>${iconFromLegacy(h.hall.icon, {size: 17})} ${h.hall.name}</b><span class="chip ${h.restored ? 'sea' : 'mute'}">${h.restored ? '✓ 已修复' : `${h.doneCount}/${h.hall.slots.length}`}</span></header>
          <small>${h.hall.subtitle}</small>
          <div class="museum-slots">${h.slots.map(s => `<div class="museum-slot ${s.done ? 'ok' : ''}">
            <span>${s.done ? handIcon('check', {size: 14}) : iconFromLegacy(s.itemIcon, {size: 15})} ${s.slot.label}</span>
            ${s.done ? '<b>已入藏</b>' : s.canDonate
              ? `<button class="btn small primary" data-donate="${h.hall.id}:${s.slot.id}">捐献</button>`
              : `<small>${s.progress}</small>`}
          </div>`).join('')}</div>
          <div class="hall-reward">${handIcon('gift', {size: 15})} 修复奖励：${h.hall.rewardTitle} — ${h.hall.rewardDesc}</div>
        </div>`).join('')}</div>
      </section>`;
      return;
    }

    if (this.dexTab === 'ranch') {
      const ranch = home.ranch!;
      const cap = ranchCapacity(life, this.ctxInfo.voxelPens);
      const candyCount = life.bag['treat-star-candy'] ?? 0;
      const coopEntries = Object.entries(meadowData(life).pens);
      let coopBirds = 0, coopEggs = 0;
      const now = Date.now();
      for (const [k] of coopEntries) {
        const c = settlePen(life, k, now);
        coopBirds += c.birds.length;
        for (const b of c.birds) coopEggs += b.eggs;
      }
      const coopHtml = coopEntries.length
        ? `<div class="ranch-bar">
            <span>家禽小屋（田园鸡舍）：<b>${coopBirds} 只</b> · 待收鲜蛋 <b>${coopEggs}</b></span>
            <button class="btn small primary" data-coop-collect ${coopEggs < 1 ? 'disabled' : ''}>一键收蛋</button>
          </div>`
        : '';
      const ownedHtml = ranch.animals.length
        ? `<div class="market-grid">${ranch.animals.map(a => {
            const sp = RANCH_SPECIES.find(s => s.id === a.speciesId);
            const prod = sp ? ITEMS[sp.productId] : null;
            return `<div class="market-card">
              <div class="m-row"><b>${iconFromLegacy(sp?.icon ?? 'paw', {size: 16})} ${esc(a.name)}</b><span>${handIcon('heart', {size: 14})} ${animalHearts(a)}/5</span></div>
              <small>心情 ${a.mood}% · 每日产出 ${prod?.name ?? ''}${a.following ? ' · 跟随中' : ''}</small>
              ${candyCount > 0 ? `<div class="m-row"><button class="btn small" data-feed-candy="${esc(a.id)}">喂星尘软糖 (${candyCount})</button></div>` : ''}
            </div>`;
          }).join('')}</div>`
        : `<p style="font-size:13px;color:var(--ink-2)">可在小院免费领取第一只幼宠。野外遇到微光时，靠近并赠送喜爱的食物即可结识。</p>`;

      const speciesHtml = `<div class="habitat-grid">${RANCH_SPECIES.map(sp => {
        const unlocked = starterIds.includes(sp.id) || ranch.discovered.includes(sp.id) || (sp.tier === 'common' && Object.keys(home.visitors).some(v => v.includes(sp.id.replace('ranch-', ''))));
        const prod = ITEMS[sp.productId];
        const fav = ITEMS[sp.favoriteItem];
        return `<div class="hab-card ${unlocked ? 'met' : ''}">
          <img src="${packThumbUrl(sp.asset)}" alt="${sp.name}" loading="lazy"/>
          <div>
            <b>${iconFromLegacy(sp.icon, {size: 16})} ${sp.name} ${sp.tier === 'legendary' ? '★传说' : sp.tier === 'rare' ? '◆稀有' : ''}</b>
            <small>产出：${prod?.name ?? ''} · 喜食：${fav?.name ?? ''}</small>
            ${unlocked
              ? `<button class="btn small primary" data-adopt="${sp.id}" ${life.coins < sp.adoptCost || ranch.animals.length >= cap.total ? 'disabled' : ''}>收养入住 · ${shellSm}${sp.adoptCost}</button>`
              : `<small style="color:var(--stamp)">野外遭遇解锁（${sp.zones.join('/') || '北部自然区'}）</small>`}
          </div>
        </div>`;
      }).join('')}</div>`;

      const bonusSlots = cap.buildings + cap.voxelFenceBonus;
      body.innerHTML = `<section>
        <div class="ranch-bar">
          <span>${handIcon('home', {size: 16})} 牧场容量：<b>${ranch.animals.length} / ${cap.total}</b>${bonusSlots > 0 ? `（含畜舍围栏 +${bonusSlots}）` : ''}</span>
          <span>${capacityProgress(life).hint}</span><button class="btn small" data-companions>伙伴照料与召唤</button>
        </div>
        ${coopHtml}
        <h3>我的牧场伙伴 <small>靠近动物按 F 收获产物、轻抚喂食或让它跟随你散步</small></h3>
        ${ownedHtml}
        <h3>生态物种与收养名录 <small>已野外结识 ${ranch.discovered.length} / ${RANCH_SPECIES.length}</small></h3>
        ${speciesHtml}
      </section>`;
      return;
    }

    if (this.dexTab === 'artisan') {
      const rodTier = home.fishing?.rodTier ?? 1;
      const curRod = ROD_TIERS.find(r => r.tier === rodTier) ?? ROD_TIERS[0];
      const nextRod = ROD_TIERS.find(r => r.tier === rodTier + 1);
      const sellable = Object.entries(life.bag)
        .filter(([id, n]) => n > 0 && ITEMS[id] && ITEMS[id].price > 0 && !['seed', 'bait', 'critter'].includes(ITEMS[id].kind))
        .sort((a, b) => ITEMS[b[0]].price - ITEMS[a[0]].price);

      const marketHtml = sellable.length
        ? `<div class="market-grid">${sellable.map(([id, n]) => {
            const it = ITEMS[id];
            const price = (qty: number) => it.kind === 'artisan' ? workshopIncome(life, it.price*qty) : it.price*qty;
            const isFood = it.kind === 'food' && !!FOOD_BUFFS[id];
            return `<div class="market-card">
              <div class="m-row"><b>${iconFromLegacy(it.icon, {size: 16})} ${it.name} ×${n}</b><span>${shellSm}${price(1)}</span></div>
              <div class="m-row">
                <button class="btn small" data-sell="${id}" data-qty="1">卖1</button>
                ${n > 1 ? `<button class="btn small" data-sell="${id}" data-qty="${n}">全卖(${price(n)}${shellSm})</button>` : ''}
                ${isFood ? `<button class="btn small primary" data-eat="${id}">${handIcon('teacup', {size: 14})} 食用</button>` : ''}
              </div>
            </div>`;
          }).join('')}</div>`
        : `<p style="font-size:13px;color:var(--ink-2)">背包暂无可售农产、手工制品或料理。先去收菜、钓鱼或启动工坊 POI 吧！</p>`;

      const recipePreview = ARTISAN_RECIPES.slice(0, 12).map(r =>
        `<div class="task-row"><span>${iconFromLegacy(MACHINE_NAMES[r.machine].icon, {size: 16})} ${r.name}（${ITEMS[r.inputId]?.name}×${r.inputCount}）</span><b>→ ${ITEMS[r.outputId]?.name} · ${shellSm}${workshopIncome(life, ITEMS[r.outputId]?.price??0)}</b></div>`,
      ).join('');

      const mineralCount = countPlanetMinerals(life);
      const specialtyFoodCount = countSpecialtyFoods(life);
      const travelCraftHtml = `<div class="ranch-bar">
        <span>旅途物产手作：星球矿物 <b>${mineralCount}</b> · 五卷美食 <b>${specialtyFoodCount}</b></span>
        <button class="btn small primary" data-craft-candy ${mineralCount < 1 ? 'disabled' : ''}>合成星尘软糖</button>
        <button class="btn small primary" data-craft-bento ${specialtyFoodCount < 1 ? 'disabled' : ''}>合成环游风物便当</button>
      </div>`;

      const ownedB = ownedBobbers(life);
      const curBobber = equippedBobber(life);
      const bobberShopHtml = `<div class="market-grid" style="margin-top:8px">${BOBBERS.map(b => {
        const owned = ownedB.includes(b.id);
        const equipped = curBobber?.id === b.id;
        return `<div class="market-card">
          <div class="m-row"><b>${handIcon('rod', {size: 15})} ${esc(journeyLabel(b.name))}</b><span>${owned ? (equipped ? '已装备' : '已拥有') : `${shellSm}${b.price}`}</span></div>
          <div style="font-size:12px;color:var(--ink-2);margin:2px 0 6px">${esc(journeyLabel(b.desc))}</div>
          <div class="m-row">
            ${owned
              ? `<button class="btn small ${equipped ? '' : 'primary'}" data-equipbobber="${equipped ? '' : b.id}">${equipped ? '卸下' : '装备'}</button>`
              : `<button class="btn small primary" data-buybobber="${b.id}" ${life.coins < b.price ? 'disabled' : ''}>购买 · ${shellSm}${b.price}</button>`}
          </div>
        </div>`;
      }).join('')}</div>`;

      body.innerHTML = `<section>
        <h3>${handIcon('rod', {size: 17})} 钓具升级、浮标专柜与特种鱼饵</h3>
        <div class="ranch-bar">
          <span>当前钓竿：<b>${curRod.name}</b>（${curRod.desc}）</span>
          ${nextRod ? `<button class="btn small primary" data-upgraderod ${life.coins < nextRod.price ? 'disabled' : ''}>升级 ${nextRod.name} · ${shellSm}${nextRod.price}</button>` : '<span class="chip sea">已满级</span>'}
          <button class="btn small" data-buybait="bait-worm">买蚯蚓饵×3 · ${shellSm}3</button>
          <button class="btn small" data-buybait="bait-glow">买发光饵×3 · ${shellSm}18</button>
          <button class="btn small" data-buybait="bait-element">买元素香饵×3 · ${shellSm}24</button>
          <button class="btn small" data-buybait="bait-chronicle">买年轮饵×3 · ${shellSm}36</button>
        </div>
        ${bobberShopHtml}
        ${travelCraftHtml}
        <h3>${handIcon('gift', {size: 17})} 港湾集市 &amp; 享用料理 Buff <small>食用料理可获 15 分钟强力生活祝福；手工制品售价是原产的 2.5~4 倍</small></h3>
        ${marketHtml}
        <h3>${handIcon('artisan', {size: 17})} 手工工坊核心配方速查 <small>共 ${ARTISAN_RECIPES.length} 种工坊加工 + ${RECIPES.length} 道料理</small></h3>
        <div class="task-list">${recipePreview}</div>
      </section>`;
      return;
    }

    const overviewHtml = this.dexTab === 'dex' ? (() => {
      const ov = codexOverview(saveData);
      const catsHtml = ov.categories.map(c => `<div class="codex-cat">${c.id==='wild'||c.id==='space'||c.id==='aliens'||c.id==='specialty'?'<button data-dextab="'+c.id+'">查看图鉴</button>':''}
        <div class="cc-top"><span>${iconFromLegacy(c.icon, {size: 15})} ${c.name}</span><b>${c.found}/${c.total}</b></div>
        <div class="bar-track"><i style="width:${c.percent}%"></i></div>
      </div>`).join('');
      const readyMilestones = ov.milestones.filter(m => m.ready);
      const nextMilestones = ov.milestones.filter(m => !m.done && !m.ready).slice(0, 4);
      const msHtml = [
        ...readyMilestones.map(m => `<button type="button" class="btn small wax" data-claim-codex="${m.id}">${handIcon('seal', {size: 15})} ${esc(m.label)} (+${m.coins} 贝壳)</button>`),
        ...nextMilestones.map(m => `<span class="chip mute">${esc(m.label)} (${m.current}/${m.target})</span>`),
      ].join('');
      return `<section class="codex-overview">
        <div class="lv-bar">
          <div><strong>全图鉴总收集度 · ${ov.totalFound} / ${ov.totalItems}（${ov.totalPercent}%）</strong><small>涵盖史书、历史人物、生态、鱼谱、深海、作物、食谱、工坊、牧场、遗物和星球图鉴</small></div>
          <div class="bar-track wc-ribbon-bar"><i style="width:${ov.totalPercent}%"></i></div>
        </div>
        <div class="codex-cats">${catsHtml}</div>
        ${msHtml ? `<div class="codex-ms">${msHtml}</div>` : ''}
        <div class="codex-toolbar">
          <div class="dex-filter-btns">
            <button type="button" class="btn small ${this.dexFilter === 'all' ? 'primary' : ''}" data-dex-filter="all">全部</button>
            <button type="button" class="btn small ${this.dexFilter === 'found' ? 'primary' : ''}" data-dex-filter="found">已收集</button>
            <button type="button" class="btn small ${this.dexFilter === 'missing' ? 'primary' : ''}" data-dex-filter="missing">未收集</button>
          </div>
          <input type="search" data-dex-search placeholder="搜索图鉴名称或线索…" aria-label="搜索图鉴">
        </div>
      </section>`;
    })() : '';

    const sections: [ItemKind, string, string][] = [
      ['crop', '收成与稀缺花卉', '梯田、果园与自建农田培育（支持元素刀光反应）'],
      ['food', '凝露食谱料理', '靠近凝露小厨选菜引火 · 食用增益 15 分钟，精制 20 分钟'],
      ['artisan', '手工工坊制品', '水磨坊 / 茶坊 / 酿造桶 / 窑炉 / 蜂箱 / 腌渍缸 / 织布机'],
      ['animal_product', '牧场与鱼塘产出', '收养动物每日馈赠与生态鱼塘鱼籽'],
      ['fish', '凝露鱼谱', '六类水域 · 共 64 项'],
      ['relic', '历史打捞遗物', '水底宝箱与灯塔漂流瓶所得，可捐入时光博物苑'],
      ['critter', '野外小动物与稀兽', '摊开潜行（C）或野外遭遇赠礼结识'],
    ];
    const entries = (k: ItemKind) => Object.values(ITEMS).filter(i => i.kind === k && (k !== 'fish' || FISH_TABLE.some(row => row.fish === i.id)));
    const found = (k: ItemKind) => entries(k).filter(i => life.dex[i.id]).length;
    const all = (k: ItemKind) => entries(k).length;

    const fishForecastHtml = this.dexTab === 'fish' ? (() => {
      const now = Date.now();
      const sky = beijingSky(now);
      const hour = Math.floor(clockMinute(now) / 60);
      const forecast = getDailyFishingForecast({
        hour,
        season: sky.season,
        raining: false,
        snowing: false,
        historyDay: true,
      });
      const rod = ROD_TIERS.find(r => r.tier === (home.fishing?.rodTier ?? 1)) ?? ROD_TIERS[0];
      const bobber = equippedBobber(life);
      return `<section class="codex-overview">
        <div class="ranch-bar">
          <span>${handIcon('fish', {size: 15})} 累计钓获 <b>${lifetimeCatches(life)}</b> · 完美捕获 <b>${home.fishing?.perfectCatches ?? 0}</b> · 最高连钓 <b>${home.fishing?.bestStreak ?? 0}</b> · 水底宝箱 <b>${home.fishing?.treasuresFound ?? 0}</b></span>
          <span class="chip">${esc(rod.name)}${bobber ? ` · ${esc(journeyLabel(bobber.name))}` : ''}</span>
        </div>
        <div class="market-grid" style="margin-top:8px">${forecast.map(f => `<div class="market-card">
          <div class="m-row"><b>${handIcon('wave', {size: 15})} ${esc(journeyLabel(f.badge))}</b><span>${esc(waterNames[f.spot])}</span></div>
          <div style="font-size:12.5px;font-weight:600;margin:2px 0">${esc(journeyLabel(f.headline))}</div>
          <div style="font-size:11.5px;color:var(--ink-2)">${esc(journeyLabel(f.tip))}</div>
        </div>`).join('')}</div>
      </section>`;
    })() : '';

    const mainSections = sections.filter(([k]) => this.dexTab !== 'fish' || k === 'fish').map(([k, title, hint]) =>
      `<section data-dex-sec><h3>${title} <small>${found(k)} / ${all(k)} · ${hint}</small></h3><div class="grid">${entries(k).map(i => {
        const e = life.dex[i.id], n = life.bag[i.id] ?? 0;
        const row = k === 'fish' ? FISH_TABLE.find(r => r.fish === i.id) : undefined;
        if (row) {
          const species = speciesById.get(i.id);
          const clue = row.spots.map(w => waterNames[w]).join(' / ') + (row.hours ? ' · ' + row.hours.join('–') + '时' : '') + (row.seasons ? ' · ' + row.seasons.map(s => ['春', '夏', '秋', '冬'][s]).join('') : '') + (row.rain ? ' · 雨天' : '') + (row.snow ? ' · 雪天' : '') + (row.history ? ' · 当日史章开放' : '')
            + (species?.phases ? ' · ' + species.phases.map(p => ({dawn: '清晨', midday: '白昼', golden: '黄昏', starlight: '星夜'})[p] ?? p).join('/') : '')
            + (species?.rainBonus ? ' · 雨天更常见' : '');
          const image = species?.portrait ? `<img alt="" width="48" height="36" style="object-fit:contain;${e ? '' : 'filter:brightness(0)'}" src="${species.portrait}">` : `<b style="${e ? '' : 'filter:brightness(0)'}">${i.icon}</b>`;
          const qual = e?.bestQuality ? ` ${esc(journeyLabel(FISH_QUALITY_LABEL[e.bestQuality]))}` : '';
          return `<div class="cell ${e ? '' : 'unknown'}" data-dex-cell data-dex-found="${e ? '1' : '0'}" data-dex-text="${esc(i.name + ' ' + clue)}" title="${esc(clue)}">${image}<span>${e ? i.name : '？？？'}</span><small>${clue}</small>${e ? `<small>${e.n} 次 · 最大 ${e.best ?? '—'} cm ${(e.best ?? 0) >= trophySize(i.id) ? '♛ 皇冠' : ''}${e.starlight ? ' ✧星光' : ''}${qual}</small><small>初获 ${gameDay(e.first)}</small>` : ''}</div>`;
        }
        const buff = k === 'food' ? FOOD_BUFFS[i.id]?.label : undefined;
        const giantKey='giant-'+i.id.replace(/^crop-/,'seed-');
        const giant=k==='crop'&&life.records[giantKey]?`<small>巨型纪录 ${Number(life.records[giantKey])} kg · ${gameDay(life.records[giantKey+'-first'])}</small>`:'';
        const metaText = buff ? `${i.name} ${buff} ${i.desc}` : `${i.name} ${i.desc}`;
        return e
          ? `<div class="cell" data-dex-cell data-dex-found="1" data-dex-text="${esc(metaText)}" title="${esc(i.desc)}"><b>${i.icon}</b><span>${i.name}</span><small>×${e.n}${n ? ` · 背包 ${n}` : ''}${buff ? ` · ${buff}` : ''}</small>${giant}</div>`
          : `<div class="cell unknown" data-dex-cell data-dex-found="0" data-dex-text="${esc(metaText)}" title="${esc(i.desc)}"><b>？</b><span>？？？</span><small>${buff ? esc(buff) : '&nbsp;'}</small></div>`;
      }).join('')}</div></section>`,
    ).join('');

    const extraSections = this.dexTab === 'dex' ? (() => {
      const marineFound = MARINE_SPECIES.filter(s => !!life.dex[`marine-${s.id}`]).length;
      const marineHtml = `<section data-dex-sec><h3>${handIcon('wave', {size: 17})} 深海潜游生物 <small>${marineFound} / ${MARINE_SPECIES.length} · 离岸按 C 下潜探索，首次发现 +3 ${shellSm}</small></h3><div class="grid">${MARINE_SPECIES.map(s => {
        const e = life.dex[`marine-${s.id}`];
        const zone = MARINE_ZONES[s.zone].label;
        const clue = `${zone} · ${s.minDepth.toFixed(0)}–${s.maxDepth.toFixed(0)}m`;
        return e
          ? `<div class="cell" data-dex-cell data-dex-found="1" data-dex-text="${esc(s.name + ' ' + clue)}"><b>${handIcon('wave', {size: 24})}</b><span>${s.name}</span><small>${clue} · 遇见 ×${e.n}</small></div>`
          : `<div class="cell unknown" data-dex-cell data-dex-found="0" data-dex-text="${esc(s.name + ' ' + clue)}"><b>？</b><span>？？？</span><small>${clue}</small></div>`;
      }).join('')}</div></section>`;

      const wildlife = Object.values(ITEMS).filter(i => i.kind === 'fish' && !FISH_TABLE.some(row => row.fish === i.id));
      const residentHtml = `<section data-dex-sec><h3>水边生态观察 <small>${wildlife.filter(i => !!life.dex[i.id]).length} / ${wildlife.length}</small></h3><div class="grid">${wildlife.map(i => {
        const e = life.dex[i.id];
        return `<div class="cell ${e ? '' : 'unknown'}" data-dex-cell data-dex-found="${e ? '1' : '0'}" data-dex-text="${esc(i.name)}"><b>${e ? iconFromLegacy(i.icon, {size: 24}) : '？'}</b><span>${e ? i.name : '？？？'}</span><small>在家园水边发现</small></div>`;
      }).join('')}</div></section>`;
      return marineHtml + residentHtml;
    })() : '';

    body.innerHTML = overviewHtml + fishForecastHtml + mainSections + extraSections;
    const searchInput = body.querySelector<HTMLInputElement>('[data-dex-search]');
    if (searchInput) {
      searchInput.value = this.dexSearch;
      this.filterDexCells();
    }
  }

  refresh(life: LifeData) {
    const t = String(life.coins);
    if (this.coins.textContent !== t) {
      this.coins.textContent = t;
      this.coins.parentElement!.classList.remove('bump');
      void (this.coins.parentElement as HTMLElement).offsetWidth;
      this.coins.parentElement!.classList.add('bump');
    }
  }

  fishing(state: {
    title: string;
    help: string;
    tension?: number;
    progress?: number;
    green?: [number, number];
    alarm?: boolean;
    stardew?: boolean;
    treasure?: {pos: number; progress: number; claimed: boolean};
  } | null) {
    this.fish.classList.toggle('hidden', !state); if (!state) return;
    (this.fish.querySelector('.fish-title') as HTMLElement).textContent = state.title;
    (this.fish.querySelector('.fish-help') as HTMLElement).innerHTML = state.help;
    const meter = this.fish.querySelector('.fish-meter') as HTMLElement, reel = state.tension !== undefined;
    meter.style.visibility = reel ? 'visible' : 'hidden';
    (this.fish.querySelector('.fish-progress') as HTMLElement).style.visibility = reel ? 'visible' : 'hidden';
    if (!reel) return;
    const g = state.green ?? [.25, .8], green = meter.querySelector('.green') as HTMLElement;
    green.style.left = g[0] * 100 + '%'; green.style.width = (g[1] - g[0]) * 100 + '%';
    const needle = meter.querySelector('.needle') as HTMLElement;
    const fishMark = meter.querySelector('.fish-marker') as HTMLElement;
    const trMark = meter.querySelector('.fish-treasure') as HTMLElement;
    if (state.stardew) {
      needle.style.display = 'none';
      fishMark.classList.remove('hidden');
      fishMark.style.left = Math.min(98, Math.max(2, state.tension! * 100)) + '%';
      if (state.treasure) {
        trMark.classList.remove('hidden');
        trMark.style.left = Math.min(96, Math.max(4, state.treasure.pos * 100)) + '%';
        trMark.classList.toggle('got', state.treasure.claimed);
        trMark.innerHTML = state.treasure.claimed ? handIcon('sparkle', {size: 16}) : handIcon('gift', {size: 16});
      } else {
        trMark.classList.add('hidden');
      }
    } else {
      needle.style.display = '';
      fishMark.classList.add('hidden');
      trMark.classList.add('hidden');
      needle.style.left = Math.min(100, state.tension! * 100) + '%';
    }
    meter.classList.toggle('alarm', !!state.alarm);
    (this.fish.querySelector('.fish-progress i') as HTMLElement).style.width = Math.min(100, (state.progress ?? 0) * 100) + '%';
  }
}
