/**
 * Player-facing language. Chinese stays the source string in game data and logic.
 * English is resolved at display time so save keys and comparisons do not change.
 */
export const LOCALES = ['zh-CN', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export type Copy = {readonly 'zh-CN': string; readonly en: string};

const STORAGE_KEY = 'slimefable.locale.v1';
const phrases = new Map<string, string>();
const listeners = new Set<() => void>();
let current: Locale = 'zh-CN';

export function L(zh: string, en: string): Copy {
  return {'zh-CN': zh, en};
}

export function addPhrases(map: Record<string, string>) {
  for (const [zh, en] of Object.entries(map)) if (en) phrases.set(zh, en);
}

export function phraseEntries() {
  return phrases.entries();
}

export function hasPhrase(zh: string) {
  return phrases.has(zh);
}

export function locale(): Locale {
  return current;
}

export function localeLabel(id: Locale) {
  return id === 'en' ? 'English' : '简体中文';
}

function readStored(): Locale | null {
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (value === 'en' || value === 'zh-CN') return value;
  } catch { /* Storage is optional. */ }
  return null;
}

export function initLocale() {
  const saved = readStored();
  const detected = /^en\b/i.test(globalThis.navigator?.language ?? '') ? 'en' : 'zh-CN';
  applyLocale(saved ?? detected, false);
}

export function setLocale(next: Locale) {
  if (next !== 'zh-CN' && next !== 'en') return;
  applyLocale(next, true);
}

function applyLocale(next: Locale, persist: boolean) {
  current = next;
  if (persist) {
    try { globalThis.localStorage?.setItem(STORAGE_KEY, next); } catch { /* Storage is optional. */ }
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next;
    const page = document.documentElement.dataset.page === 'level' ? 'level' : 'home';
    document.title = tx(page === 'level'
      ? L('史莱姆寓言 · 时光门', 'Slime Fable · Time Gate')
      : L('史莱姆寓言 · 凝露港', 'Slime Fable · Dew Harbor'));
  }
  for (const fn of listeners) fn();
}

export function onLocale(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const seasons: Record<string, string> = {春: 'Spring', 夏: 'Summer', 秋: 'Autumn', 冬: 'Winter'};

function hanCount(text: string) {
  return text.match(/[\u4e00-\u9fff]/g)?.length ?? 0;
}

/** Translate a piece that may carry spaces from a larger split line. */
function padTx(part: string) {
  const exact = tx(part);
  const trimmed = part.trim();
  if (!trimmed || trimmed === part) return exact;
  const inner = tx(trimmed);
  if (inner === trimmed || hanCount(inner) >= hanCount(exact)) return exact;
  const start = part.indexOf(trimmed);
  return part.slice(0, start) + inner + part.slice(start + trimmed.length);
}

function patterned(zh: string): string | null {
  let m: RegExpMatchArray | null;
  if ((m = /^(\d{1,2})月(\d{1,2})日展出 $/.exec(zh))) return `${months[+m[1] - 1]} ${+m[2]}: `;
  if (zh === ' 个历史故事。左侧进故事，右侧选固定玩法。') return ' historical stories. Stories are on the left, set modes on the right.';
  if ((m = /^(\d{1,2})月(\d{1,2})日$/.exec(zh))) return `${months[+m[1] - 1]} ${+m[2]}`;
  if ((m = /^(\d{1,2}) 月$/.exec(zh))) return months[+m[1] - 1] ?? zh;
  if ((m = /^第 (\d+) 扇门$/.exec(zh))) return `Gate ${m[1]}`;
  if ((m = /^第 (\d+) \/ (\d+) 章$/.exec(zh))) return `Chapter ${m[1]} / ${m[2]}`;
  if ((m = /^共 (\d+) 个章节 · 按 F1 关闭$/.exec(zh))) return `${m[1]} chapters · press F1 to close`;
  if ((m = /^北京时间 (\S+) · (春|夏|秋|冬)季 · (.+)$/.exec(zh))) return `Beijing time ${m[1]} · ${seasons[m[2]]} · ${tx(m[3])}`;
  if ((m = /^(\d+) 年 (\d{1,2})月(\d{1,2})日$/.exec(zh))) return `${m[1]} · ${months[+m[2] - 1]} ${+m[3]}`;
  if ((m = /^当前 (.+)$/.exec(zh))) return `Now ${tx(m[1])}`;
  if ((m = /^已收藏 (\d+) 件故事纪念品 · (\d+) 张历史纪念卡$/.exec(zh))) return `${m[1]} story souvenirs · ${m[2]} history cards`;
  if ((m = /^(\d+) 个可玩故事 · (.+?)( · 今天)?$/.exec(zh))) return `${m[1]} playable stories · ${tx(m[2])}${m[3] ? ' · today' : ''}`;
  if ((m = /^主线：(.+)$/.exec(zh))) return `Main: ${tx(m[1])}`;
  if ((m = /^(.+)展出 (\d+) 个历史故事。左侧进故事，右侧选固定玩法。$/.exec(zh))) return `${tx(m[1])} is showing ${m[2]} historical stories. Stories are on the left, set modes on the right.`;
  if ((m = /^时光门 · (.+) · (.+)$/.exec(zh))) return `Time gate · ${tx(m[1])} · ${tx(m[2])}`;
  if ((m = /^(\d+) 月 (\d+) 日　·　(\d+) 号门 · (.+)$/.exec(zh))) return `${months[+m[1] - 1]} ${+m[2]} · Gate ${m[3]} · ${tx(m[4])}`;
  if ((m = /^(\d+) 月 (\d+) 日 · (\d+) 年 · ([一二])号门$/.exec(zh))) return `${months[+m[1] - 1]} ${+m[2]} · ${m[3]} · Gate ${m[4] === '一' ? 1 : 2}`;
  if ((m = /^(\d{1,2})月(\d{1,2})日 · (\d+)　(\d+) 号门 · (.+)$/.exec(zh))) return `${months[+m[1] - 1]} ${+m[2]} · ${m[3]} · Gate ${m[4]} · ${tx(m[5])}`;
  if ((m = /^(\d{1,2})月(\d{1,2})日 · (\d+)　\s*第二扇门$/.exec(zh))) return `${months[+m[1] - 1]} ${+m[2]} · ${m[3]} · Gate 2`;
  if ((m = /^(\d{4})　\/　(\d{1,2}) 月 (\d{1,2}) 日$/.exec(zh))) return `${m[1]} / ${months[+m[2] - 1]} ${+m[3]}`;
  if ((m = /^(\d{4})　\/　(\d{2})·(\d{2})　(.+)$/.exec(zh))) return `${m[1]} / ${months[+m[2] - 1]} ${+m[3]} · ${tx(m[4])}`;
  if ((m = /^时光史书　 \/　11 月 (\d+) 日　 ·　(\d+)$/.exec(zh))) return `Chronicle / November ${m[1]} · ${m[2]}`;
  if ((m = /^生命与伤害 \+(\d+)%$/.exec(zh))) return `Health and damage +${m[1]}%`;
  if ((m = /^[✦✓] 支线 · (.+) (\d+) \/ (\d+)$/.exec(zh))) return `${zh.startsWith('✓') ? '✓' : '✦'} Side · ${tx(m[1])} ${m[2]} / ${m[3]}`;
  if ((m = /^[✦✓] 支线 · (.+)$/.exec(zh))) return `${zh.startsWith('✓') ? '✓' : '✦'} Side · ${tx(m[1])}`;
  if ((m = /^收集「(.+)」$/.exec(zh))) return `Collect “${tx(m[1])}”`;
  if ((m = /^寻访「(.+)」（(\d+) \/ (\d+)）$/.exec(zh))) return `Find “${tx(m[1])}” (${m[2]} / ${m[3]})`;
  if ((m = /^前往主台按 F · (.+)$/.exec(zh))) return `Go to the main stand and press F · ${tx(m[1])}`;
  if ((m = /^抵达主台 · (.+)$/.exec(zh))) return `Reach the main stand · ${tx(m[1])}`;
  if ((m = /^登上终点主台按 F · (.+)$/.exec(zh))) return `Climb the last stand and press F · ${tx(m[1])}`;
  if ((m = /^切 (.+) 属性（键 (\d+)）靠近共鸣柱按 F（(\d+)\/2）$/.exec(zh))) return `Switch to ${tx(m[1])} (key ${m[2]}) and press F by the pillar (${m[3]}/2)`;
  if ((m = /^个人最佳 ([0-9.]+) 秒(?: · (铜牌|银牌|金牌))? · 信物 (\d+)\/(\d+)$/.exec(zh))) return `Best ${m[1]}s${m[2] ? ` · ${tx(m[2])}` : ''} · tokens ${m[3]}/${m[4]}`;
  if ((m = /^✦ 纪念品已收进史书：(.+)$/.exec(zh))) return `✦ Souvenir in the chronicle: ${tx(m[1])}`;
  if ((m = /^✦ 这一关还藏着纪念品：(.+)$/.exec(zh))) return `✦ A souvenir is still hidden here: ${tx(m[1])}`;
  if ((m = /^(.+?)（(轻跑酷 · 追光冲线|庭院搜集 · 史物寻踪|分身连线 · 机关共鸣|乘风巡礼 · 滑翔俯瞰)）$/.exec(zh))) return `${tx(m[1])} (${tx(m[2])})`;
  if ((m = /^(\d{4})　·　(\d+) 月 (\d+) 日$/.exec(zh))) return `${m[1]} · ${months[+m[2] - 1]} ${+m[3]}`;
  if ((m = /^(.+)　·　(\d{4}) \/ (\d{2}) \/ (\d{2})$/.exec(zh))) return `${tx(m[1])} · ${m[2]} / ${m[3]} / ${m[4]}`;
  if ((m = /^(.+?)　游戏演绎 · (.+)。点击地面或按 WASD 移动。$/.exec(zh))) return `${tx(m[1])}  Staged for play · ${tx(m[2])}. Click the ground or use WASD to move.`;
  if ((m = /^左 · (.+)　右 · (.+)。到对应光环按 F 装备。$/.exec(zh))) return `Left · ${tx(m[1])}    Right · ${tx(m[2])}. Stand in that ring and press F to equip.`;
  if ((m = /^去([左右])侧光圈。按 J (.+)。$/.exec(zh))) {
    const verb = tx(m[2]);
    const spoken = /^[A-Z][a-z]/.test(verb) ? verb[0].toLowerCase() + verb.slice(1) : verb;
    return `Go to the ${m[1] === '左' ? 'left' : 'right'} ring. Press J to ${spoken}.`;
  }
  if ((m = /^去([左右])侧光圈。避过攻击，等反击窗口。$/.exec(zh))) return `Go to the ${m[1] === '左' ? 'left' : 'right'} ring. Dodge the attack and wait for the counter.`;
  if ((m = /^去([左右])侧光圈。看对手的重心，先换位。$/.exec(zh))) return `Go to the ${m[1] === '左' ? 'left' : 'right'} ring. Watch their balance, then change sides.`;
  if ((m = /^体力 (\d+)\/3　　(\d+) \/ (\d+)$/.exec(zh))) return `Stamina ${m[1]}/3    ${m[2]} / ${m[3]}`;
  if ((m = /^(.+) ([FJGCX])$/.exec(zh))) { const verb = tx(m[1]); if (verb !== m[1]) return `${verb} ${m[2]}`; }
  if ((m = /^第 (\d+) \/ (\d+) 轮　·　(.+)　·　(.+) (\d+) \/ (\d+)$/.exec(zh))) return `Wave ${m[1]} / ${m[2]} · ${tx(m[3])} · ${tx(m[4])} ${m[5]} / ${m[6]}`;
  if ((m = /^开始第 (\d+) 轮$/.exec(zh))) return `Start wave ${m[1]}`;
  if ((m = /^(.+) · (布置首轮|下一轮整备)$/.exec(zh))) return `${tx(m[1])} · ${m[2] === '布置首轮' ? 'Set up the first wave' : 'Prepare the next wave'}`;
  if ((m = /^纪念品：(.+)$/.exec(zh))) return `Souvenir: ${tx(m[1])}`;
  if ((m = /^✦ 纪念品：(.+)$/.exec(zh))) return `✦ Souvenir: ${tx(m[1])}`;
  if ((m = /^与(.+)切磋$/.exec(zh))) return `Spar with ${m[1]}`;
  if ((m = /^(\d+) 生命 · (.+)$/.exec(zh))) return `${m[1]} HP · ${tx(m[2])}`;
  if ((m = /^(.+)幻形生命与伤害 \+(\d+)% → \+(\d+)%。$/.exec(zh))) return `${m[1]} form health and damage +${m[2]}% → +${m[3]}%.`;
  if ((m = /^(.+)系 · (.+)$/.exec(zh))) return `${tx(m[1])} · ${tx(m[2])}`;
  if ((m = /^(.+) 相对原伤害，普攻、E、R、Q 依次为 (.+)。$/.exec(zh))) return `${tx(m[1])} Relative to the base hit, basic attack, E, R, and Q are ${m[2]}.`;
  if ((m = /^发现 (.+) · (.+) · 贝壳 \+(\d+)( · 今日日常完成！)?$/.exec(zh))) return `Found ${tx(m[1])} · ${tx(m[2])} · Shells +${m[3]}${m[4] ? ' · today’s routine complete!' : ''}`;
  if ((m = /^发现(.+) · 已收入农鱼图鉴（B）$/.exec(zh))) return `Found ${tx(m[1])} · added to the farm and fish book (B)`;
  if ((m = /^(.+) · (\d+(?:\.\d+)?) 米$/.exec(zh))) return `${tx(m[1])} · ${m[2]} m`;
  if ((m = /^(.+) · (\d+(?:\.\d+)?) 公里$/.exec(zh))) return `${tx(m[1])} · ${m[2]} km`;
  if ((m = /^正在追踪 · (.+)$/.exec(zh))) return `Tracking · ${tx(m[1])}`;
  if ((m = /^(.+) · 寻找路线…$/.exec(zh))) return `${tx(m[1])} · finding a route…`;
  if ((m = /^(.+) · 按 F 或点提示$/.exec(zh))) return `${tx(m[1])} · press F or tap the prompt`;
  if ((m = /^(.+) · 已进入搜寻范围$/.exec(zh))) return `${tx(m[1])} · inside the search area`;
  if ((m = /^(.+) · 暂未找到可走路线$/.exec(zh))) return `${tx(m[1])} · no walkable route yet`;
  if ((m = /^已到达 · (.+)$/.exec(zh))) return `Arrived · ${tx(m[1])}`;
  if ((m = /^航行至(.+)，靠岸后继续$/.exec(zh))) return `Sail to ${tx(m[1])}, then continue ashore`;
  if ((m = /^前往(.+)$/.exec(zh))) return `Go to ${tx(m[1])}`;
  if ((m = /^(\d{1,2})月(\d{1,2})日 · (星期.)$/.exec(zh))) return `${months[+m[1] - 1]} ${+m[2]} · ${tx(m[3])}`;
  if ((m = /^展出 (\d{1,2})月(\d{1,2})日 · 家园 Lv\.(\d+) · 今日首胜 (\d+)\/6$/.exec(zh))) return `Showing ${months[+m[1] - 1]} ${+m[2]} · Home Lv.${m[3]} · First wins today ${m[4]}/6`;
  if ((m = /^家园 Lv\.(\d+) · 在港口找时光碎片或种田吸引小动物$/.exec(zh))) return `Home Lv.${m[1]} · find time shards at the harbor, or farm to attract animals`;
  if ((m = /^家园 Lv\.(\d+) · 碎片已集齐，继续扩建你的凝露家园$/.exec(zh))) return `Home Lv.${m[1]} · the shards are complete. Keep expanding your harbor home`;
  if ((m = /^每门每日首胜 \+(\d+) 贝壳 · 每枚时光碎片 \+(\d+) 贝壳$/.exec(zh))) return `First win at each gate +${m[1]} shells · each time shard +${m[2]} shells`;
  if (zh.includes('｜')) return zh.split(' ｜ ').map(part => tx(part)).join(' | ');
  if (/[↑↗→↘↓↙←↖]/.test(zh) && zh.includes(' · ')) return zh.split(' · ').map(part => tx(part)).join(' · ');
  if ((m = /^(返港|回船梯|沧阙|亚特兰|四津)\s*([↑↗→↘↓↙←↖])(\d+(?:\.\d+)?)(km|m)$/.exec(zh))) return `${tx(m[1])} ${m[2]}${m[3]}${m[4]}`;
  if ((m = /^(.+?)\s*→$/.exec(zh))) return `${tx(m[1].trim())} →`;
  if ((m = /^←\s*(.+)$/.exec(zh))) return `← ${tx(m[1].trim())}`;
  if ((m = /^(.+) · (东坡|西坡|北行)$/.exec(zh))) return `${tx(m[1])} · ${tx(m[2])}`;
  if ((m = /^(.+)垂钓$/.exec(zh))) return `${tx(m[1])} fishing`;
  if ((m = /^(.+) · 邀请比赛$/.exec(zh))) return `${tx(m[1])} · invite a match`;
  if ((m = /^柳岸钓台 · 史莱姆号 · 弹药 (\d+) 发 · 贝壳 (\d+)$/.exec(zh))) return `Willow-shore pier · Slime ship · ${m[1]} shots · ${m[2]} shells`;
  if ((m = /^今天是 (\d{1,2})月(\d{1,2})日$/.exec(zh))) return `Today is ${months[+m[1] - 1]} ${+m[2]}`;
  if ((m = /^赠送(.+)结识$/.exec(zh))) return `Offer ${tx(m[1])} to meet`;
  if ((m = /^今日活跃度 · (\d+) \/ 100$/.exec(zh))) return `Today's activity · ${m[1]} / 100`;
  if ((m = /^北京时间每日 00:00 刷新 · 累计满勤 (\d+) 天（不断签）$/.exec(zh))) return `Refreshes at 00:00 Beijing time · ${m[1]}-day streak`;
  if ((m = /^(\d+) \/ (\d+) · \+(\d+)$/.exec(zh))) return `${m[1]} / ${m[2]} · +${m[3]}`;
  if ((m = /^ · \+(\d+)活跃$/.exec(zh))) return ` · +${m[1]} activity`;
  if ((m = /^(\d+)天 · (.+)$/.exec(zh))) return `${m[1]} days · ${tx(m[2])}`;
  if ((m = /^背包 (\d+)\/(\d+) · \+(\d+)$/.exec(zh))) return `Bag ${m[1]}/${m[2]} · +${m[3]}`;
  if ((m = /^(.+?)\s*×\s*(\d+)$/.exec(zh))) return `${tx(m[1].trim())} × ${m[2]}`;
  if ((m = /^今日史事风物祝福 · (.+)（(\d+) · (.+)）$/.exec(zh))) return `Today's history blessing · ${tx(m[1])} (${m[2]} · ${tx(m[3])})`;
  if ((m = /^\[(.+)\]$/.exec(zh))) return `[${tx(m[1])}]`;
  if ((m = /^家园繁荣度 · Lv\.(\d+)$/.exec(zh))) return `Home prosperity · Lv.${m[1]}`;
  if ((m = /^距 Lv\.(\d+) 还差 (\d+) 繁荣$/.exec(zh))) return `${m[2]} prosperity to Lv.${m[1]}`;
  if ((m = /^已结识 (\d+) \/ (\d+)$/.exec(zh))) return `Met ${m[1]} / ${m[2]}`;
  if ((m = /^已到访 ×(\d+)(?: · 投喂 (\d+))?$/.exec(zh))) return m[2] ? `Visited ×${m[1]} · fed ${m[2]}` : `Visited ×${m[1]}`;
  if ((m = /^([✓○])\s+(.+)$/.exec(zh))) return `${m[1]} ${tx(m[2])}`;
  if ((m = /^(.+)　(\d+) \/ (\d+)$/.exec(zh))) return `${tx(m[1])}  ${m[2]} / ${m[3]}`;
  if ((m = /^(.+)正与你同行。$/.exec(zh))) return `${tx(m[1])} is walking with you.`;
  if ((m = /^切磋属性　(.+)　｜　初识于 (.+)$/.exec(zh))) return `Spar element: ${tx(m[1])} | Met on ${m[2]}`;
  if ((m = /^(.+)系　(.+)$/.exec(zh))) return `${tx(m[1])} · ${tx(m[2])}`;
  if ((m = /^造型参考 · (.+)$/.exec(zh))) return `Look reference · ${tx(m[1])}`;
  if ((m = /^冷却 (\d+) 秒$/.exec(zh))) return `Cooldown ${m[1]}s`;
  if ((m = /^(.+)（([ERQ])） · 冷却 (\d+) 秒(?: · 能量 (\d+))?$/.exec(zh))) return `${tx(m[1])} (${m[2]}) · cooldown ${m[3]}s${m[4] ? ` · energy ${m[4]}` : ''}`;
  if ((m = /^再赚 (\d+) 贝壳可养第 (\d+) 只$/.exec(zh))) return `Earn ${m[1]} more shells to keep companion ${m[2]}`;
  if ((m = /^（(.+)）$/.exec(zh))) { const inner = tx(m[1]); if (inner !== m[1]) return `${m[1].endsWith('。') ? ' ' : ''}(${inner})`; }
  if ((m = /^(.+) \+(\d+)$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `${name} +${m[2]}`; }
  if ((m = /^(\d{1,2})[–-](\d{1,2})时$/.exec(zh))) return `${m[1]}–${m[2]}h`;
  if (/^[春夏秋冬]{2,4}$/.test(zh)) return [...zh].map(ch => tx(ch)).join(' / ');
  if ((m = /^已修复 (\d+)\/(\d+) 座展厅 · 累计捐献 (\d+)\/(\d+) 项 · 修复展厅永久强化全港玩法$/.exec(zh))) return `Halls restored ${m[1]}/${m[2]} · donated ${m[3]}/${m[4]} · a restored hall permanently strengthens the harbor`;
  if ((m = /^修复奖励：(.+) — (.+)$/.exec(zh))) return `Restoration reward: ${tx(m[1])} — ${tx(m[2])}`;
  if ((m = /^已野外结识 (\d+) \/ (\d+)$/.exec(zh))) return `Met in the wild ${m[1]} / ${m[2]}`;
  if ((m = /^心情 (\d+)% · 每日产出 (.+?)( · 跟随中)?$/.exec(zh))) return `Mood ${m[1]}% · daily ${tx(m[2])}${m[3] ? ' · following' : ''}`;
  if ((m = /^产出：(.+) · 喜食：(.+)$/.exec(zh))) return `Gives: ${tx(m[1])} · likes: ${tx(m[2])}`;
  if ((m = /^野外遭遇解锁（(.+)）$/.exec(zh))) return `Unlock by a wild meeting (${m[1].split('/').map(part => tx(part)).join('/')})`;
  if ((m = /^(\s*)(.+?)(\s*)★传说$/.exec(zh))) return `${m[1]}${tx(m[2])} ★ Legendary`;
  if ((m = /^(\s*)(.+?)(\s*)◆稀有$/.exec(zh))) return `${m[1]}${tx(m[2])} ◆ Rare`;
  if ((m = /^升级 (.+) ·$/.exec(zh))) return `Upgrade ${tx(m[1])} ·`;
  if ((m = /^全卖\((\d+)$/.exec(zh))) return `Sell all (${m[1]}`;
  if ((m = /^共 (\d+) 种工坊加工 \+ (\d+) 道料理$/.exec(zh))) return `${m[1]} workshop recipes + ${m[2]} dishes`;
  if ((m = /^全图鉴总收集度 · (\d+) \/ (\d+)（(\d+)%）$/.exec(zh))) return `Whole journal · ${m[1]} / ${m[2]} (${m[3]}%)`;
  if ((m = /^(\d+) \/ (\d+) · 首次发现 \+(\d+)$/.exec(zh))) return `${m[1]} / ${m[2]} · first find +${m[3]}`;
  if ((m = /^共 (\d+) 项$/.exec(zh))) return `${m[1]} entries`;
  if ((m = /^(\d+) \/ (\d+) · (.+)$/.exec(zh))) {
    const rest = tx(m[3]);
    if (rest !== m[3]) return `${m[1]} / ${m[2]} · ${rest}`;
  }
  if ((m = /^(\d+) 次 · 最大 (.+) cm\s*(.*)$/.exec(zh))) {
    const tail = m[3] ? tx(m[3]) : '';
    return `${m[1]} times · largest ${m[2]} cm${tail && tail !== m[3] ? ' ' + tail : tail ? ' ' + m[3] : ''}`;
  }
  if ((m = /^初获 (.+)$/.exec(zh))) return `First caught ${m[1]}`;
  if ((m = /^遇见 ×(\d+)$/.exec(zh))) return `Met ×${m[1]}`;
  if ((m = /^建设 (\d+)$/.exec(zh))) return `built ${m[1]}`;
  if ((m = /^采集 (\d+) 种$/.exec(zh))) return `${m[1]} gathered`;
  if ((m = /^生物 (\d+)\/(\d+)$/.exec(zh))) return `creatures ${m[1]}/${m[2]}`;
  if ((m = /^拖动航图 · 点击星球查看地表与收藏　✓ 已到访　当前在 ?(.+)$/.exec(zh))) return `Drag the chart · click a star to see its surface and collection   ✓ Visited   Now at ${tx(m[1].trim())}`;
  if ((m = /^(\s*)(.+?)（(.+?)×(\d+)）(\s*)$/.exec(zh))) return `${m[1]}${tx(m[2].trim())} (${tx(m[3].trim())} × ${m[4]})${m[5]}`;
  if ((m = /^→ (.+) ·$/.exec(zh))) return `→ ${tx(m[1])} ·`;
  if ((m = /^全图鉴收录 (\d+) 项$/.exec(zh))) return `Journal entries: ${m[1]}`;
  if ((m = /^深海初探 · 发现 (\d+) 种深海生物$/.exec(zh))) return `First dives · find ${m[1]} deep-sea creatures`;
  if ((m = /^深海博物 · 集齐全部 (\d+) 种深海生物$/.exec(zh))) return `Deep-sea museum · collect all ${m[1]} deep-sea creatures`;
  if ((m = /^港湾小厨 · 烹饪 (\d+) 道料理$/.exec(zh))) return `Harbor cook · cook ${m[1]} dishes`;
  if ((m = /^江南名厨 · 烹饪 (\d+) 道料理$/.exec(zh))) return `Jiangnan chef · cook ${m[1]} dishes`;
  if ((m = /^垂钓入门 · 收集 (\d+) 种鱼谱$/.exec(zh))) return `First casts · collect ${m[1]} fish`;
  if ((m = /^沧溟钓客 · 收集 (\d+) 种鱼谱$/.exec(zh))) return `Sea angler · collect ${m[1]} fish`;
  if ((m = /^群岛行者 · 观察 (\d+) 种生态动物$/.exec(zh))) return `Archipelago walker · watch ${m[1]} ecology animals`;
  if ((m = /^山海博物家 · 观察 (\d+) 种生态动物$/.exec(zh))) return `Field naturalist · watch ${m[1]} ecology animals`;
  if ((m = /^访古寻贤 · 结识 (\d+) 位历史人物$/.exec(zh))) return `Meet the past · meet ${m[1]} historical people`;
  if ((m = /^群星交游 · 结识 (\d+) 位历史人物$/.exec(zh))) return `Among the stars · meet ${m[1]} historical people`;
  if ((m = /^四季丰收 · 收获 (\d+) 种作物与果品$/.exec(zh))) return `Four-season harvest · gather ${m[1]} crops and fruit`;
  if ((m = /^百工巧匠 · 制作 (\d+) 种手工制品$/.exec(zh))) return `Workshop hand · make ${m[1]} crafted goods`;
  if ((m = /^生灵之友 · 结识 (\d+) 种牧场与野外动物$/.exec(zh))) return `Friend of the living · meet ${m[1]} pasture and wild animals`;
  if ((m = /^古港拾遗 · 收集 (\d+) 件历史遗物$/.exec(zh))) return `Harbor finds · collect ${m[1]} relics`;
  if ((m = /^岁月拾光 · 收藏 (\d+) 件历史纪念品$/.exec(zh))) return `Years of light · keep ${m[1]} historical souvenirs`;
  if ((m = /^(.+) \(\+(\d+) 贝壳\)$/.exec(zh))) { const label = tx(m[1]); if (label !== m[1]) return `${label} (+${m[2]} shells)`; }
  if ((m = /^(.+) \((\d+)\/(\d+)\)$/.exec(zh))) { const label = tx(m[1]); if (label !== m[1]) return `${label} (${m[2]}/${m[3]})`; }
  if ((m = /^(.+)种子$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `${name} seed`; }
  if ((m = /^可种在梯田或自建农田中（喜(.+)属性(·怕涝)?）。$/.exec(zh))) return `Plant it on a terrace or your own field (likes ${tx(m[1])}${m[2] ? ' · hates flooding' : ''}).`;
  if ((m = /^家园里培育收获的新鲜(.+)。$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `Fresh ${name} grown at home.`; }
  if ((m = /^(.+)垂钓收藏$/.exec(zh))) { const water = tx(m[1]); if (water !== m[1]) return `${water} catch`; }
  if ((m = /^×(\d+)(?: · (.+))?$/.exec(zh)) && m[2]) {
    const bag = /^背包 (\d+)(?: · (.+))?$/.exec(m[2]);
    if (bag) return `×${m[1]} · bag ${bag[1]}${bag[2] ? ` · ${tx(bag[2])}` : ''}`;
    const extra = tx(m[2]);
    if (extra !== m[2]) return `×${m[1]} · ${extra}`;
  }
  if ((m = /^巨型纪录 (.+) kg · (.+)$/.exec(zh))) return `Giant record ${m[1]} kg · ${m[2]}`;
  if ((m = /^首次发现 (.+?) · (.+)$/.exec(zh))) return `First found ${m[1]} · ${m[2].split('、').map(part => tx(part)).join(', ')}`;
  if ((m = /^观察 (\d+) 次$/.exec(zh))) return `Watched ${m[1]} times`;
  if ((m = /^采集 (\d+) 次 · 背包 (\d+)$/.exec(zh))) return `Gathered ${m[1]} times · bag ${m[2]}`;
  if ((m = /^(.+)的居民。(.+)$/.exec(zh))) {
    const planet = tx(m[1]);
    const rest = tx(m[2]);
    if (planet !== m[1] && rest !== m[2]) return `${planet} resident. ${rest}`;
  }
  if ((m = /^([^。]{2,40})。([^。]{2,40})。$/.exec(zh))) {
    const a = tx(m[1]);
    const b = tx(m[2]);
    if (a !== m[1] && b !== m[2]) return `${a}. ${b}.`;
  }
  if ((m = /^(随机练习|每日三消)　\/　(\d{4}) · (\d+) 月 (\d+) 日$/.exec(zh))) return `${m[1] === '随机练习' ? 'Random practice' : 'Daily match'} / ${m[2]} · ${months[+m[3] - 1]} ${+m[4]}`;
  if ((m = /^余 (\d+) 步$/.exec(zh))) return `${m[1]} moves left`;
  if ((m = /^得分 (\d+)$/.exec(zh))) return `Score ${m[1]}`;
  if ((m = /^(练习|正式)最佳 (\d+) · 通关 (\d+) 次$/.exec(zh))) return `Best ${m[1] === '练习' ? 'practice' : 'ranked'} ${m[2]} · cleared ${m[3]} times`;
  if ((m = /^第 (\d+) 局　(\d+) 分(　· 本局)?$/.exec(zh))) return `Run ${m[1]} · ${m[2]}${m[3] ? ' · this run' : ''}`;
  if ((m = /^本局 (\d+) 分(?: · 最近十局第 (\d+) 名)?$/.exec(zh))) return `This run ${m[1]}${m[2] ? ` · ${m[2]} of the last ten` : ''}`;
  if ((m = /^(.+)达到五次。可以从头整备，再试另一种部署。$/.exec(zh))) return `${tx(m[1])} reached five. Set up again and try another layout.`;
  if ((m = /^下一批(.+)沿(左侧|右侧)标线路过。(.+) 号位靠近本段。$/.exec(zh))) return `The next ${tx(m[1])} follow the ${m[2] === '左侧' ? 'left' : 'right'} marks. Pads ${m[3]} are close to this stretch.`;
  if ((m = /^下一班由(.+)接应。近处服务台每次处理两份换乘需求，远处引导台会让队伍慢下来。$/.exec(zh))) return `${tx(m[1])} meets the next arrival. The near desk handles two transfers at a time, and the far desk slows the line.`;
  if ((m = /^可用设备 (\d+) \/ 3　·　(回收后可立即迁移|波次中仍可调整)$/.exec(zh))) return `Devices ${m[1]} / 3 · ${m[2] === '回收后可立即迁移' ? 'recall one to move it at once' : 'you can still adjust during the wave'}`;
  if ((m = /^(\d+) \/ (\d+) 批已进入　·　累计处理 (\d+)$/.exec(zh))) return `${m[1]} / ${m[2]} batches in · ${m[3]} handled`;
  if ((m = /^已部署在 (\d+) 号位$/.exec(zh))) return `Placed on pad ${m[1]}`;
  if ((m = /^(\d+) 号位置$/.exec(zh))) return `Pad ${m[1]}`;
  if ((m = /^(\d+) 号位 · (.+)$/.exec(zh))) return `Pad ${m[1]} · ${tx(m[2])}`;
  if ((m = /^(.+)已启动$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `${name} is on`; }
  if ((m = /^去([左右])侧光圈。摊开压住制动板，按 J 击打关节。$/.exec(zh))) return `Go to the ${m[1] === '左' ? 'left' : 'right'} ring. Flatten onto the brake and press J to hit the joint.`;
  if ((m = /^去([左右])侧光圈。跳起并按 J 击打悬线关节。$/.exec(zh))) return `Go to the ${m[1] === '左' ? 'left' : 'right'} ring. Jump and press J to hit the hanging joint.`;
  if ((m = /^去([左右])侧光圈。按闪避冲过推进线。$/.exec(zh))) return `Go to the ${m[1] === '左' ? 'left' : 'right'} ring. Dodge across the gain line.`;
  if ((m = /^第 (\d+) 段　·　余力 (\d+) \/ 3$/.exec(zh))) return `Leg ${m[1]} · stamina ${m[2]} / 3`;
  if ((m = /^瞄准 (.+)$/.exec(zh))) { if (/[\u4e00-\u9fff]/.test(m[1])) return `Aim at ${tx(m[1])}`; }
  if ((m = /^查看(.+)$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `View ${name}`; }
  if ((m = /^第(\d+)幅影样$/.exec(zh))) return `Shadow ${m[1]}`;
  if ((m = /^蓝槽 (\d+)\/2　琥珀槽 (\d+)\/1$/.exec(zh))) return `Blue trough ${m[1]}/2 · amber trough ${m[2]}/1`;
  if ((m = /^压动竹匾　(\d+)\/3$/.exec(zh))) return `Press the tray ${m[1]}/3`;
  if ((m = /^陪纸鸽停在第(\d+)扇窗$/.exec(zh))) return `Wait with the paper dove at window ${m[1]}`;
  if ((m = /^沿轨道滚出桥景　(\d+)%$/.exec(zh))) return `Roll the bridge print ${m[1]}%`;
  if ((m = /^对齐(横|纵)向十字规$/.exec(zh))) return `Align the ${m[1] === '横' ? 'horizontal' : 'vertical'} register`;
  if ((m = /^(随机练习完成|已收入史书)　·　(.+)$/.exec(zh))) return `${m[1] === '随机练习完成' ? 'Practice complete' : 'Entered in the chronicle'} · ${tx(m[2])}`;
  if ((m = /^今日首胜 · 贝壳 \+(\d+) · 已通关 (\d+)\/6 扇门$/.exec(zh))) return `First win today · Shells +${m[1]} · ${m[2]}/6 gates cleared`;
  if ((m = /^已瞄准 (.+)$/.exec(zh))) return `Aimed at ${tx(m[1])}`;
  if ((m = /^(.+) 已点亮$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `${name} is lit`; }
  if ((m = /^(.+)已锁定$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `${name} is locked`; }
  if ((m = /^沿 (.+) 或 (.+) 走到岔路中段$/.exec(zh))) return `Follow ${tx(m[1])} or ${tx(m[2])} to the middle of the fork.`;
  if ((m = /^点亮两侧的 (.+)、(.+)$/.exec(zh))) return `Light ${tx(m[1])} and ${tx(m[2])} on both sides.`;
  if ((m = /^目标 (\d+)\/4　体力 (\d+)\/3　分身 (\d+)\/5$/.exec(zh))) return `Targets ${m[1]}/4 · stamina ${m[2]}/3 · clones ${m[3]}/5`;
  if ((m = /^风标 (\d+)\/4　体力 (\d+)\/3$/.exec(zh))) return `Vanes ${m[1]}/4 · stamina ${m[2]}/3`;
  if ((m = /^已接应 (\d+) \/ 4　·　分身 (\d+) \/ 5$/.exec(zh))) return `Linked ${m[1]} / 4 · clones ${m[2]} / 5`;
  if ((m = /^(.+)　·　(.+)$/.exec(zh))) {
    const left = tx(m[1]);
    const right = tx(m[2]);
    if (left !== m[1] || right !== m[2]) return `${left} · ${right}`;
  }
  if (!/[。！？，]/.test(zh)) {
    if (zh.includes(' · ')) {
      const raw = zh.split(' · ');
      if (raw.length <= 6 && raw.every(part => part.length > 0 && part.length <= 40)) {
        const parts = raw.map(part => padTx(part));
        if (parts.some((part, i) => part !== raw[i])) return parts.join(' · ');
      }
    }
    if (zh.includes(' / ')) {
      const raw = zh.split(' / ');
      if (raw.length <= 6 && raw.every(part => part.length > 0 && part.length <= 24)) {
        const parts = raw.map(part => padTx(part));
        if (parts.some((part, i) => part !== raw[i])) return parts.join(' / ');
      }
    }
    if (zh.includes('/')) {
      const raw = zh.split('/');
      if (raw.length > 1 && raw.length <= 4 && raw.every(part => part.length > 0 && part.length <= 8 && /[\u4e00-\u9fff]/.test(part))) {
        const parts = raw.map(part => padTx(part));
        if (parts.every((part, i) => part !== raw[i])) return parts.join('/');
      }
    }
  }
  return null;
}

export function tx(input: Copy | string, vars?: Record<string, string | number>): string {
  const zh = typeof input === 'string' ? input : input['zh-CN'];
  const paired = typeof input === 'string' ? undefined : input.en;
  let raw = zh;
  if (current === 'en') raw = paired || phrases.get(zh) || patterned(zh) || zh;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, key) => vars[key] == null ? `{${key}}` : String(vars[key]));
}

/** Test hook. Production code uses the saved preference. */
export function _resetLocaleForTests() {
  current = 'zh-CN';
}
