import {noteActivity} from '../harvest/calendar';
import type {SaveData} from '../game/save-codec';
import {beijingDay} from './clock';
import {ITEMS} from './catalog';
import {maxDailyDriftBottles} from './daily-history-link';
import {mealState} from './companion-care';
import {requester, today as todayRequests} from './requests';
import {changeShells} from './shell-wallet';
import {trainingToday, sportsLog} from './sports';
import {
  addItem,
  ensureHome,
  type CheckInState,
  type DailyRoutineState,
  type DailyRoutineTask,
  type LifeData,
  type RoutineActionKind,
  type RoutineTrack,
} from './state';
import {addHomeXp, type XpGainResult} from './unlocks';

export const ROUTINE_TRACK_META: Record<RoutineTrack, {label: string; icon: string}> = {
  farm: {label: '田园果园', icon: '🌱'},
  craft: {label: '渔猎工坊', icon: '🎣'},
  companion: {label: '伙伴栖地', icon: '🐾'},
  sport: {label: '运动游乐', icon: '⚽'},
  explore: {label: '群岛生态', icon: '⛵'},
  harbor: {label: '访客风物', icon: '🧭'},
};

type TaskTemplate = Omit<DailyRoutineTask, 'id' | 'progress' | 'done'>;

export const ROUTINE_TASK_POOL: readonly TaskTemplate[] = [
  // Farm & Orchard
  {track: 'farm', kind: 'farm_water', title: '给梯田或农田作物浇水 2 次', hint: '前往西侧梯田或自建农田按 F 浇水', target: 2, rewardCoins: 12, rewardXp: 20, activity: 20},
  {track: 'farm', kind: 'farm_element', title: '用元素培育作物或充能洒水泉 1 次', hint: '切水/火/风/雷/暗/物属性作用于田垄或洒水泉', target: 1, rewardCoins: 12, rewardXp: 20, activity: 20},
  {track: 'farm', kind: 'farm_harvest', title: '在梯田或农田收获 1 块成熟作物', hint: '作物成熟后靠近按 F 采收', target: 1, rewardCoins: 12, rewardXp: 20, activity: 20},
  {track: 'farm', kind: 'orchard_action', title: '栽种 1 株树苗或采摘 1 次果园鲜果', hint: '在西侧果园采苹果，或在 F2 → 种树栽下新树苗', target: 1, rewardCoins: 14, rewardXp: 22, activity: 20},
  // Fishing, Cooking & Artisan
  {track: 'craft', kind: 'fish_catch', title: '垂钓上鱼 2 条', hint: '前往柳岸钓台、南溪浅湾、镜湖或史莱姆号甲板钓鱼', target: 2, rewardCoins: 14, rewardXp: 22, activity: 20},
  {track: 'craft', kind: 'cook_dish', title: '在凝露小厨烹饪 1 道料理', hint: '靠近凝露小厨按 F 或点提示，选菜引火', target: 1, rewardCoins: 14, rewardXp: 22, activity: 20},
  {track: 'craft', kind: 'artisan_work', title: '工坊加工、元素加速或收获制品 1 次', hint: '使用水磨坊/茶坊/酿造桶/窑炉/蜂箱/腌渍缸/织布机', target: 1, rewardCoins: 14, rewardXp: 22, activity: 20},
  // Companions & Habitat
  {track: 'companion', kind: 'pet_care', title: '轻抚、喂食或照料 1 位伙伴', hint: '靠近牧场或寒露小院的宠物按 F 互动，或打开伙伴面板', target: 1, rewardCoins: 14, rewardXp: 22, activity: 20},
  {track: 'companion', kind: 'wildlife_meet', title: '投喂栖地来客或结识 1 只野外动物', hint: '在港区/北部自然区靠近微光小动物赠礼，或投喂栖地访客', target: 1, rewardCoins: 14, rewardXp: 22, activity: 20},
  // Sports & Park
  {track: 'sport', kind: 'sport_match', title: '在东岸运动公园完赛 1 场任意运动', hint: '沿风车公园东侧步道前往足球/篮球/网球/羽毛球/泳池', target: 1, rewardCoins: 16, rewardXp: 25, activity: 20},
  // Archipelago & Ecology
  {track: 'explore', kind: 'ecology_spot', title: '在群岛实地观察登记 1 种生态动物', hint: '在 B 手账「生态观察」中追踪动物，靠近注视片刻即可登记', target: 1, rewardCoins: 16, rewardXp: 25, activity: 20},
  {track: 'explore', kind: 'voyage_sail', title: '驾驶史莱姆号出海或潮燕号起飞 1 次', hint: '从柳岸钓台登船，或在一号门旁外海航图登机', target: 1, rewardCoins: 16, rewardXp: 25, activity: 20},
  {track: 'explore', kind: 'marine_spot', title: '下潜探索并遇见 1 种深海生物', hint: '离岸游入深水后按 C 下潜观察海洋生物', target: 1, rewardCoins: 16, rewardXp: 25, activity: 20},
  {track: 'explore', kind: 'star_explore', title: '登陆任意星球采集 1 份星际物产', hint: '按 M 打开星图前往任意星球散步拾取矿物', target: 1, rewardCoins: 16, rewardXp: 24, activity: 20},
  {track: 'explore', kind: 'atlas_explore', title: '在五卷地图册游览并收集 1 件风物', hint: '按 M 打开世界地图册逛逛任意地区', target: 1, rewardCoins: 16, rewardXp: 24, activity: 20},
  // Visitors & Harbor Life
  {track: 'harbor', kind: 'people_meet', title: '前往外岛结识 1 位历史人物访客', hint: '按 M 选外岛问号追踪，乘船/飞往外岛按 F 交谈', target: 1, rewardCoins: 15, rewardXp: 24, activity: 20},
  {track: 'harbor', kind: 'people_duel', title: '与已结识的历史伙伴切磋 1 场', hint: '在历史人物图鉴中约战任意已结识伙伴', target: 1, rewardCoins: 15, rewardXp: 24, activity: 20},
  {track: 'harbor', kind: 'wild_battle', title: '与 1 处万灵入侵切磋或带战宠同行', hint: '按 M 追踪万灵预警点，随时轻松切磋领奖', target: 1, rewardCoins: 16, rewardXp: 24, activity: 20},
  {track: 'harbor', kind: 'drift_bottle', title: '在灯塔拾取 1 枚潮汐漂流瓶', hint: '靠近海岬灯塔按 F 拾取今日漂流笺与稀物', target: 1, rewardCoins: 14, rewardXp: 22, activity: 20},
  {track: 'harbor', kind: 'stargaze_or_museum', title: '观星台祈愿或向时光博物苑捐献 1 次', hint: '在观星台祈愿，或在手账「时光博物苑」完成 1 项捐献', target: 1, rewardCoins: 15, rewardXp: 24, activity: 20},
  {track: 'harbor', kind: 'home_build', title: '在养成岛摆放或编辑 1 件建筑或积木', hint: '在养成岛按 V 进入建造。创造岛的操作单独保存。', target: 1, rewardCoins: 14, rewardXp: 24, activity: 20},
];

export interface ActivityTierDef {
  points: 25 | 50 | 75 | 100;
  name: string;
  coins: number;
  xp: number;
  giftItem?: string;
  giftCount?: number;
  summary: string;
}

export const ACTIVITY_TIERS: readonly ActivityTierDef[] = [
  {points: 25, name: '轻风起步礼', coins: 10, xp: 15, summary: '10🐚 + 15 繁荣'},
  {points: 50, name: '田园丰盈礼', coins: 15, xp: 20, giftItem: 'seed-lotus', giftCount: 1, summary: '15🐚 + 稀缺种子×1'},
  {points: 75, name: '港湾拾趣礼', coins: 20, xp: 25, giftItem: 'bait-element', giftCount: 2, summary: '20🐚 + 元素香饵×2'},
  {points: 100, name: '凝露满盈礼', coins: 30, xp: 35, summary: '30🐚 + 35 繁荣 + 今日打卡'},
];

const TIER_50_SEEDS = ['seed-lotus', 'seed-wisteria', 'seed-ginkgo', 'seed-starlight', 'seed-nightbloom'] as const;

export interface CheckInMilestoneDef {
  days: number;
  title: string;
  coins: number;
  xp: number;
}

export const CHECKIN_MILESTONES: readonly CheckInMilestoneDef[] = [
  {days: 3, title: '初识凝露港', coins: 25, xp: 30},
  {days: 7, title: '七日拾光客', coins: 50, xp: 50},
  {days: 14, title: '半月群岛行', coins: 80, xp: 75},
  {days: 30, title: '满月星航者', coins: 120, xp: 100},
  {days: 60, title: '双月筑梦师', coins: 180, xp: 140},
  {days: 100, title: '百日守灯人', coins: 300, xp: 200},
];

function hashDay(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function seededNext(state: {s: number}) {
  state.s = (Math.imul(state.s, 1664525) + 1013904223) >>> 0;
  return state.s / 4294967296;
}

export function ensureCheckIn(life: LifeData): CheckInState {
  if (!life.checkIn || typeof life.checkIn !== 'object') {
    life.checkIn = {totalDays: 0, claimedMilestones: []};
  }
  if (!Array.isArray(life.checkIn.claimedMilestones)) life.checkIn.claimedMilestones = [];
  if (typeof life.checkIn.totalDays !== 'number' || !Number.isFinite(life.checkIn.totalDays)) life.checkIn.totalDays = 0;
  return life.checkIn;
}

/** Deterministically selects 5 daily non-gate tasks from 5 distinct tracks for the given Beijing day. */
export function ensureDailyRoutine(life: LifeData, day = beijingDay()): DailyRoutineState {
  // An old journal or delayed callback must not replace a newer day's receipts.
  if (life.dailyRoutine && life.dailyRoutine.day > day) day = life.dailyRoutine.day;
  if (life.dailyRoutine && life.dailyRoutine.day === day && Array.isArray(life.dailyRoutine.tasks) && life.dailyRoutine.tasks.length === 5) {
    // Keep the original task ID and reward state when loading today's older save.
    for (const task of life.dailyRoutine.tasks) {
      if (task.kind === 'park_rings') Object.assign(task, ROUTINE_TASK_POOL.find(t => t.kind === 'sport_match'));
      if (task.kind === 'home_build') {
        const {title,hint}=ROUTINE_TASK_POOL.find(t=>t.kind==='home_build')!;
        Object.assign(task,{title,hint});
      }
    }
    life.dailyRoutine.claimedTiers ??= [];
    life.dailyRoutine.requestActivity ??= 0;
    life.dailyRoutine.shardBuckets ??= 0;
    life.dailyRoutine.gateActivity ??= 0;
    return life.dailyRoutine;
  }

  const rng = {s: hashDay(`routine-v2-${day}`) || 1};
  const tracks: RoutineTrack[] = ['farm', 'craft', 'companion', 'sport', 'explore', 'harbor'];
  for (let i = tracks.length - 1; i > 0; i--) {
    const j = Math.floor(seededNext(rng) * (i + 1));
    [tracks[i], tracks[j]] = [tracks[j], tracks[i]];
  }
  const chosenTracks = tracks.slice(0, 5);
  const tasks: DailyRoutineTask[] = chosenTracks.map((track, i) => {
    const candidates = ROUTINE_TASK_POOL.filter(t => t.track === track);
    const tpl = candidates[Math.floor(seededNext(rng) * candidates.length)];
    return {
      ...tpl,
      id: `${day}-${tpl.kind}-${i}`,
      progress: 0,
      done: false,
    };
  });

  life.dailyRoutine = {
    day,
    tasks,
    activity: 0,
    claimedTiers: [],
    requestActivity: 0,
    shardBuckets: 0,
    gateActivity: 0,
    checkedIn: false,
  };
  return life.dailyRoutine;
}

export interface RoutineProgressEvent {
  completedTasks: DailyRoutineTask[];
  activityGained: number;
  totalActivity: number;
  xpResult: XpGainResult;
}

/** Records progress for any non-gate daily routine action. */
// Observe successful gameplay even outside today's random tasks.
export const routineListeners=new WeakMap<LifeData,(kind:RoutineActionKind)=>void>();
export function recordRoutineAction(
  life: LifeData,
  kind: RoutineActionKind,
  amount = 1,
  day = beijingDay(),
): RoutineProgressEvent {
  if(amount>0){noteActivity(life,kind,day);routineListeners.get(life)?.(kind);}
  const routine = ensureDailyRoutine(life, day);
  const completedTasks: DailyRoutineTask[] = [];
  let totalXp = 0;
  let activityGained = 0;
  let matchedTodayTask = false;

  for (const t of routine.tasks) {
    if (t.kind === kind) matchedTodayTask = true;
    if (t.done || t.kind !== kind) continue;
    t.progress = Math.min(t.target, t.progress + Math.max(1, Math.floor(amount)));
    if (t.progress >= t.target) {
      t.done = true;
      changeShells(life, t.rewardCoins, 'earn', 'daily');
      totalXp += t.rewardXp;
      const before = routine.activity;
      routine.activity = Math.min(100, routine.activity + t.activity);
      activityGained += routine.activity - before;
      completedTasks.push(t);
    }
  }

  // Casual free-roam grace: playing anything not on today's 5 suggestions still gently fills activity (up to +40/day).
  if (!matchedTodayTask && amount > 0) {
    const used = routine.freeActivity ?? 0;
    if (used < 40) {
      const grant = Math.min(10, 40 - used);
      routine.freeActivity = used + grant;
      const before = routine.activity;
      routine.activity = Math.min(100, routine.activity + grant);
      activityGained += routine.activity - before;
    }
  }

  const xpResult = totalXp > 0
    ? addHomeXp(life, totalXp)
    : {leveledUp: false, newLevel: ensureHome(life).level, newlyUnlocked: []};
  return {completedTasks, activityGained, totalActivity: routine.activity, xpResult};
}

/**
 * Idempotently syncs activity points earned from harbor requests (+15 each),
 * daily time shards (+10 per 3 shards), and daily time gate wins (+15 each).
 */
export function syncDailyActivity(save: SaveData, day = beijingDay()): number {
  const life = save.life;
  const routine = ensureDailyRoutine(life, day);

  const reqDone = life.requests?.day === day ? life.requests.list.filter(r => r.done).length : 0;
  const reqTarget = Math.min(45, reqDone * 15);
  if (reqTarget > routine.requestActivity) {
    routine.activity = Math.min(100, routine.activity + (reqTarget - routine.requestActivity));
    routine.requestActivity = reqTarget;
  }

  const shardsFound = save.homeDaily?.date === day ? save.homeDaily.shards.length : 0;
  const shardBuckets = Math.floor(shardsFound / 3);
  if (shardBuckets > routine.shardBuckets) {
    routine.activity = Math.min(100, routine.activity + (shardBuckets - routine.shardBuckets) * 10);
    routine.shardBuckets = shardBuckets;
  }

  const gatesWon = save.homeDaily?.date === day ? save.homeDaily.gates.length : 0;
  const gateTarget = Math.min(90, gatesWon * 15);
  if (gateTarget > routine.gateActivity) {
    routine.activity = Math.min(100, routine.activity + (gateTarget - routine.gateActivity));
    routine.gateActivity = gateTarget;
  }

  return routine.activity;
}

export function claimActivityTier(
  life: LifeData,
  points: 25 | 50 | 75 | 100,
  day = beijingDay(),
): {ok: boolean; coins: number; xp: number; giftId?: string; giftCount?: number; checkedIn?: boolean; reason?: string} {
  const routine = ensureDailyRoutine(life, day);
  const tier = ACTIVITY_TIERS.find(t => t.points === points);
  if (routine.day !== day) return {ok: false, coins: 0, xp: 0, reason: '该档位今日已领取'};
  if (!tier) return {ok: false, coins: 0, xp: 0, reason: '无效档位'};
  if (routine.claimedTiers.includes(points)) return {ok: false, coins: 0, xp: 0, reason: '该档位今日已领取'};
  if (routine.activity < points) return {ok: false, coins: 0, xp: 0, reason: `活跃度尚未达到 ${points}`};

  routine.claimedTiers.push(points);
  changeShells(life, tier.coins, 'earn', 'daily');
  if (tier.xp > 0) addHomeXp(life, tier.xp);

  let giftId: string | undefined;
  let giftCount: number | undefined;
  if (points === 50) {
    giftId = TIER_50_SEEDS[hashDay(`seed-${day}`) % TIER_50_SEEDS.length];
    giftCount = 1;
    addItem(life, giftId, giftCount);
  } else if (tier.giftItem && tier.giftCount) {
    giftId = tier.giftItem;
    giftCount = tier.giftCount;
    addItem(life, giftId, giftCount);
  }

  let checkedIn = false;
  if (points === 100 && !routine.checkedIn) {
    routine.checkedIn = true;
    const ci = ensureCheckIn(life);
    if (ci.lastDay !== day) {
      ci.lastDay = day;
      ci.totalDays++;
      checkedIn = true;
    }
  }
  return {ok: true, coins: tier.coins, xp: tier.xp, giftId, giftCount, checkedIn};
}

export function claimCheckInMilestone(
  life: LifeData,
  daysTarget: number,
): {ok: boolean; title?: string; coins: number; xp: number; reason?: string} {
  const ci = ensureCheckIn(life);
  const def = CHECKIN_MILESTONES.find(m => m.days === daysTarget);
  if (!def) return {ok: false, coins: 0, xp: 0, reason: '无效里程碑'};
  if (ci.claimedMilestones.includes(daysTarget)) return {ok: false, coins: 0, xp: 0, reason: '已领取该称号奖励'};
  if (ci.totalDays < daysTarget) return {ok: false, coins: 0, xp: 0, reason: `还需累计满勤 ${daysTarget - ci.totalDays} 天`};
  ci.claimedMilestones.push(daysTarget);
  changeShells(life, def.coins, 'earn', 'daily');
  addHomeXp(life, def.xp);
  return {ok: true, title: def.title, coins: def.coins, xp: def.xp};
}

export interface DailyChecklistItem {
  id: string;
  icon: string;
  label: string;
  progress: string;
  done: boolean;
  hint: string;
}

export function dailyChecklist(save: SaveData, day = beijingDay(), now = Date.now()) {
  const life = save.life;
  const home = ensureHome(life);
  syncDailyActivity(save, day);
  const routine = ensureDailyRoutine(life, day);
  const checkIn = ensureCheckIn(life);

  const reqList = todayRequests(life, day).map(r => {
    const def = ITEMS[r.item];
    const have = life.bag[r.item] ?? 0;
    return {
      ...r,
      who: requester(r),
      itemName: def?.name ?? r.item,
      itemIcon: def?.icon ?? '📦',
      have,
      ready: !r.done && have >= r.count,
    };
  });

  const shardsDone = save.homeDaily?.date === day ? save.homeDaily.shards.length : 0;
  const gatesDone = save.homeDaily?.date === day ? save.homeDaily.gates.length : 0;
  const sportTrained = trainingToday(sportsLog(life), day);
  const bottlesClaimed = home.driftBottles?.day === day ? home.driftBottles.claimed : 0;
  const bottlesMax = maxDailyDriftBottles(life);
  const stargazed = home.lastStargazeDay === day;
  const peopleMetToday = Object.values(life.people?.known ?? {}).filter(e => e.date === day).length;
  const hungryPets = (home.ranch?.animals ?? []).filter(a => mealState(a, now) !== '饱足').length;
  const readyPonds = Object.values(home.fishing?.ponds ?? {}).filter(p => p.count > 0 && p.lastCollectDay !== day).length;

  const activities: DailyChecklistItem[] = [
    {id: 'gates', icon: '⛩️', label: '六扇时光门首胜', progress: `${gatesDone} / 6`, done: gatesDone >= 6, hint: '每扇门首胜 8🐚 + 15 活跃'},
    {id: 'shards', icon: '✦', label: '今日时光碎片', progress: `${shardsDone} / 12`, done: shardsDone >= 12, hint: '每枚 3🐚，每 3 枚 +10 活跃'},
    {id: 'requests', icon: '📋', label: '港湾委托板', progress: `${reqList.filter(r => r.done).length} / ${reqList.length}`, done: reqList.every(r => r.done), hint: '公园门口交付，每单 +15 活跃'},
    {id: 'sports', icon: '⚽', label: '运动公园成长赛', progress: `${sportTrained} / 4`, done: sportTrained >= 4, hint: '每天前 4 场提升运动能力并赚贝壳'},
    {id: 'drift', icon: '🍾', label: '潮汐漂流瓶', progress: `${bottlesClaimed} / ${bottlesMax}`, done: bottlesClaimed >= bottlesMax, hint: '前往海岬灯塔拾取历史笺与稀物'},
    {id: 'stargaze', icon: '🔭', label: '观星台祈愿', progress: stargazed ? '1 / 1' : '0 / 1', done: stargazed, hint: '摆放或前往观星台领取星露馈赠'},
    {id: 'people', icon: '🧭', label: '外岛今日寻访', progress: `今日结识 ${peopleMetToday} 位`, done: peopleMetToday >= 3, hint: '按 M 追踪外岛问号，初识得 3🐚'},
    {id: 'pets', icon: '🐾', label: '伙伴照料提醒', progress: hungryPets > 0 ? `${hungryPets} 位待喂食` : '状态良好', done: hungryPets === 0, hint: hungryPets > 0 ? '请前往寒露小院或伙伴面板喂食' : '全部伙伴饱足开心'},
  ];
  if (readyPonds > 0) {
    activities.push({id: 'ponds', icon: '🐟', label: '生态鱼塘收籽', progress: `${readyPonds} 处待收`, done: false, hint: '前往已放鱼的鱼塘收获每日鱼籽'});
  }

  return {
    day,
    routine,
    checkIn,
    requests: reqList,
    activities,
    claimableTiers: ACTIVITY_TIERS.filter(t => routine.activity >= t.points && !routine.claimedTiers.includes(t.points)),
    claimableMilestones: CHECKIN_MILESTONES.filter(m => checkIn.totalDays >= m.days && !checkIn.claimedMilestones.includes(m.days)),
  };
}
