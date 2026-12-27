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

const farmStages: Record<string, string> = {
  播种: 'sown', 萌芽: 'sprout', 幼苗: 'seedling', 生长: 'growing', 孕育: 'bearing', 成熟: 'ripe', 枯萎: 'withered',
};
const cropMarks: Record<string, string> = {
  '💧喜水': '💧 likes water',
  '🍃喜风': '🍃 likes wind',
  '🔥喜火': '🔥 likes fire',
  '⚡喜雷': '⚡ likes volt',
  '🌑喜暗': '🌑 likes dark',
  '🪨喜物': '🪨 likes stone',
  '♨️蒸汽温室': '♨️ steam house',
  '☀️暖阳': '☀️ warm sun',
  '🌑高肥力': '🌑 rich soil',
  '✨金色变异': '✨ gold sport',
  '🌿有杂草': '🌿 weedy',
};

function txCropMark(part: string): string | null {
  const flood = part.endsWith('·怕涝');
  const base = flood ? part.slice(0, -3) : part;
  const en = cropMarks[base];
  if (!en) return null;
  return flood ? `${en} · hates flooding` : en;
}

function txCropMarks(text: string): string | null {
  const parts = text.split(' · ').map(txCropMark);
  if (parts.some(part => !part)) return null;
  return parts.join(' · ');
}

/** Keep a leading emoji and translate the Chinese name that follows. */
function txEmojiName(text: string): string {
  const i = text.search(/[\u4e00-\u9fff]/);
  if (i < 0) return tx(text);
  const body = text.slice(i);
  const en = tx(body);
  return en === body ? text : text.slice(0, i) + en;
}

/** A counted item, emoji optional. Null when the name is still Chinese. */
function txQty(part: string): string | null {
  const bit = /^(.+?)\s*×\s*(\d+)$/.exec(part.trim());
  if (!bit) return null;
  const item = txEmojiName(bit[1].trim());
  if (/[\u4e00-\u9fff]/.test(item)) return null;
  return `${item} × ${bit[2]}`;
}

function txQtyJoin(text: string, sep: string): string | null {
  const parts = text.split(sep).map(txQty);
  if (parts.some(part => !part)) return null;
  return parts.join(sep === ' + ' ? ' + ' : '   ');
}

function txDaily(flag: string | undefined) {
  return flag ? ' · today’s routine complete!' : '';
}

function txRareList(list: string): string | null {
  if (list === '已被你全部结识！') return 'you have already met them all!';
  if (list === '已全部结识！') return 'all of them are met!';
  const bits = list.split('、').map(part => {
    const spot = /^(.+)\(([^)]+)\)$/.exec(part.trim());
    if (!spot) return null;
    const who = txEmojiName(spot[1]);
    const zone = tx(spot[2]);
    if (/[\u4e00-\u9fff]/.test(who) || /[\u4e00-\u9fff]/.test(zone)) return null;
    return `${who} (${zone})`;
  });
  if (bits.some(bit => !bit)) return null;
  return bits.join(', ');
}

/**
 * Toast, banner, and boot lines with a name or a count.
 * Specific shapes first. Runs before the generic middle-dot split.
 */
function toastLine(zh: string): string | null {
  let m: RegExpMatchArray | null;
  if ((m = /^(?:(\S+)\s+)?捉到(.+)！(图鉴新增 · )?轻轻放走了$/.exec(zh))) {
    const name = tx(m[2]);
    if (/[\u4e00-\u9fff]/.test(name)) return null;
    return `${m[1] ? m[1] + ' ' : ''}Caught ${name}!${m[3] ? ' New in the journal ·' : ''} Let go gently`;
  }
  if ((m = /^(观察到|采集到) (.+) · 已记入星球图鉴$/.exec(zh))) {
    const name = tx(m[2]);
    if (/[\u4e00-\u9fff]/.test(name)) return null;
    return `${m[1] === '观察到' ? 'Spotted' : 'Gathered'} ${name} · noted in the planet journal`;
  }
  if ((m = /^🌊 发现(.+)（(.+)）( · 深海图鉴新增 \+3🐚)?( · 今日日常完成！)?$/.exec(zh))) {
    const name = tx(m[1]);
    const zone = tx(m[2]);
    if (/[\u4e00-\u9fff]/.test(name) || /[\u4e00-\u9fff]/.test(zone)) return null;
    return `🌊 Found ${name} (${zone})${m[3] ? ' · new in the deep-sea journal, shells +3' : ''}${txDaily(m[4])}`;
  }
  if ((m = /^初识(.+) · 图鉴已收录 · 贝壳 \+3( · 今日日常完成！)?$/.exec(zh))) {
    return `Met ${tx(m[1])} · added to the journal · shells +3${txDaily(m[2])}`;
  }
  if ((m = /^🎁 从(.+)处收获：(.+)$/.exec(zh))) {
    const who = tx(m[1]);
    const goods = txQtyJoin(m[2], ' + ');
    if (/[\u4e00-\u9fff]/.test(who) || !goods) return null;
    return `🎁 Collected from ${who}: ${goods}`;
  }
  if ((m = /^(.+?)今天已经被照顾得很开心啦（❤️ (\d+)\/5）$/.exec(zh))) {
    const who = txEmojiName(m[1]);
    if (/[\u4e00-\u9fff]/.test(who)) return null;
    return `${who} is already well cared for today (❤️ ${m[2]}/5)`;
  }
  if ((m = /^(.+?)吃掉了(.+)！亲密度 \+(\d+)（❤️ (\d+)\/5）$/.exec(zh))) {
    const who = txEmojiName(m[1]);
    const food = tx(m[2]);
    if (/[\u4e00-\u9fff]/.test(who) || /[\u4e00-\u9fff]/.test(food)) return null;
    return `${who} ate ${food}! Closeness +${m[3]} (❤️ ${m[4]}/5)`;
  }
  if ((m = /^(.+?)享受了你的轻抚！亲密度 \+(\d+)（❤️ (\d+)\/5）$/.exec(zh))) {
    const who = txEmojiName(m[1]);
    if (/[\u4e00-\u9fff]/.test(who)) return null;
    return `${who} enjoyed a pat! Closeness +${m[2]} (❤️ ${m[3]}/5)`;
  }
  if ((m = /^(.+?)需要「(.+)×1」才能互动结识！（获取方式：(.+)）$/.exec(zh))) {
    const who = txEmojiName(m[1]);
    const gift = txEmojiName(m[2]);
    const source = tx(m[3]);
    if (/[\u4e00-\u9fff]/.test(who) || /[\u4e00-\u9fff]/.test(gift) || /[\u4e00-\u9fff]/.test(source)) return null;
    return `${who} needs “${gift} × 1” before you can meet (how to get it: ${source})`;
  }
  if ((m = /^(\S*) 赠送(.+)成功！已结识(.+)并解锁牧场收养，获赠 (.+)！$/.exec(zh))) {
    const gift = txEmojiName(m[2]);
    const who = tx(m[3]);
    const prize = txEmojiName(m[4].trim());
    if (/[\u4e00-\u9fff]/.test(gift) || /[\u4e00-\u9fff]/.test(who) || /[\u4e00-\u9fff]/.test(prize)) return null;
    return `${m[1] ? m[1] + ' ' : ''}Offered ${gift}! You met ${who} and can adopt them. Gift: ${prize}!`;
  }
  if ((m = /^🐾 (.+)开心地跟在你身后散步啦！$/.exec(zh))) {
    const who = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(who)) return null;
    return `🐾 ${who} is happily walking behind you!`;
  }
  if ((m = /^🏡 (.+)回到牧场休息了$/.exec(zh))) {
    const who = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(who)) return null;
    return `🏡 ${who} went back to rest at the pasture`;
  }
  if ((m = /^(.+)找到了铃铛！亲密度 \+8$/.exec(zh))) {
    const who = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(who)) return null;
    return `${who} found the bell! Closeness +8`;
  }
  if ((m = /^🌱 种下了\s+(.+)$/.exec(zh))) {
    const name = txEmojiName(m[1].replace(/\s+/g, ''));
    if (/[\u4e00-\u9fff]/.test(name)) return null;
    return `🌱 Planted ${name}`;
  }
  if ((m = /^(✨ 金色丰收！|收获 )(\S+)\s+(.+?) ×(\d+)( \+(\d+) 🐚)?( · 今日日常完成！)?$/.exec(zh))) {
    const name = tx(m[3]);
    if (/[\u4e00-\u9fff]/.test(name)) return null;
    const head = m[1] === '收获 ' ? 'Harvested' : '✨ Gold harvest!';
    return `${head} ${m[2]} ${name} × ${m[4]}${m[6] ? ` +${m[6]} shells` : ''}${txDaily(m[7])}`;
  }
  if ((m = /^完成！([0-9.]+) 秒( · 新纪录！)?( · 今日日常完成！)?$/.exec(zh))) {
    return `Done! ${m[1]}s${m[2] ? ' · new record!' : ''}${txDaily(m[3])}`;
  }
  if ((m = /^(.+) 能量不足（(\d+)\/(\d+)）$/.exec(zh))) {
    const name = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(name)) return null;
    return `${name} needs more energy (${m[2]}/${m[3]})`;
  }
  if ((m = /^(水|风|火|雷|暗|物)属性 · (.+)$/.exec(zh))) return `${tx(m[1])} · ${tx(m[2])}`;
  if ((m = /^正在准备(.+)，请稍后再试$/.exec(zh))) return `Preparing ${tx(m[1])}. Try again in a moment`;
  if ((m = /^收招后可施放(.+)$/.exec(zh))) {
    const name = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(name)) return null;
    return `You can cast ${name} after the recovery`;
  }
  if ((m = /^(.+)的资源暂时无法读取，请稍后再试$/.exec(zh))) return `${tx(m[1])} could not be read. Try again in a moment`;
  if ((m = /^发现(.+) · 已在地图标记，靠近按 F 邀战$/.exec(zh))) return `Found ${tx(m[1])} · marked on the map. Press F up close to invite a match`;
  if ((m = /^(.+)系已倒下，下场挑战恢复$/.exec(zh))) return `${tx(m[1])} is down. It returns next match`;
  if ((m = /^(.+)系倒下 · (.+)系接力，短暂无敌$/.exec(zh))) return `${tx(m[1])} is down · ${tx(m[2])} takes over, briefly untouchable`;
  if ((m = /^模拟出现异常：([\s\S]*)$/.exec(zh))) return `Simulation error: ${m[1]}`;
  if ((m = /^星际航行 · 前往(.+)$/.exec(zh))) return `Cruising · bound for ${tx(m[1])}`;
  if ((m = /^正在降落 · (.+)$/.exec(zh))) return `Landing · ${tx(m[1])}`;
  if ((m = /^降落 · (.+)$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `Land · ${name}`; }
  if ((m = /^画面有点吃力，已自动调到「(.+)」画质 · 暂停菜单里可以改$/.exec(zh))) return `The picture is struggling, so quality is now “${tx(m[1])}”. You can change it in the pause menu`;
  if ((m = /^✦ 今日碎片 (\d+)\/(\d+) · (.+) · 贝壳 \+(\d+)$/.exec(zh))) return `✦ Today’s shard ${m[1]}/${m[2]} · ${tx(m[3])} · shells +${m[4]}`;
  if ((m = /^⚠️ 存档已占用 (\d+) KB，建议在暂停菜单导出备份$/.exec(zh))) return `⚠️ The save is using ${m[1]} KB. Export a backup from the pause menu`;
  if ((m = /^港口正在展出 (.+)$/.exec(zh))) return `The harbor is showing ${tx(m[1])}`;
  if ((m = /^照片已接收：(.+)$/.exec(zh))) return `Photo received: ${tx(m[1])}`;
  if ((m = /^找到隐藏纪念品：(.+)$/.exec(zh))) return `Hidden souvenir found: ${tx(m[1])}`;
  if ((m = /^发现隐藏纪念品：(.+)$/.exec(zh))) return `Hidden souvenir found: ${tx(m[1])}`;
  if ((m = /^✦ 找到纪念品：(.+)$/.exec(zh))) return `✦ Souvenir found: ${tx(m[1])}`;
  if ((m = /^(.+) 已点亮！$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `${name} is lit!`; }
  if ((m = /^✦ 点亮「(.+)」（(\d+) \/ (\d+)）$/.exec(zh))) return `✦ Lit “${tx(m[1])}” (${m[2]} / ${m[3]})`;
  if ((m = /^✦ (.+)属性契合 · 极速流光加速！$/.exec(zh))) return `✦ ${tx(m[1])} agrees · the light-stream speeds up!`;
  if ((m = /^✦ 流光星尘 (\d+) \/ (\d+)$/.exec(zh))) return `✦ Light-stream motes ${m[1]} / ${m[2]}`;
  if ((m = /^✦ 集齐全部星尘！获得纪念品：(.+)$/.exec(zh))) return `✦ Every mote is in! Souvenir: ${tx(m[1])}`;
  if ((m = /^请先按数字键 (\d+) 切换为「(.+)」属性$/.exec(zh))) return `Press ${m[1]} to switch to ${tx(m[2])}`;
  if ((m = /^(.+)已全部收齐！$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `${name} is all collected!`; }
  if ((m = /^银杏灯 (\d+) \/ (\d+)$/.exec(zh))) return `Ginkgo lamps ${m[1]} / ${m[2]}`;
  if ((m = /^抵达接收平台 · (金牌|银牌|铜牌)$/.exec(zh))) return `Reached the receiving deck · ${tx(m[1])}`;
  if ((m = /^回到中央圣台，按 F 触发「(.+)」$/.exec(zh))) return `Return to the center altar and press F for “${tx(m[1])}”`;
  if ((m = /^科学数据 (\d+) \/ 3$/.exec(zh))) return `Science data ${m[1]} / 3`;
  if ((m = /^(.+)：谢谢你！收到 (\d+) 🐚$/.exec(zh))) return `${tx(m[1])}: thank you! Received ${m[2]} shells`;
  if ((m = /^领取活跃礼盒：\+(\d+) 贝壳( \+(\d+)繁荣)?( · 获赠 (.+)×(\d+))?( · 今日已满勤打卡！)?$/.exec(zh))) {
    const gift = m[5] ? txEmojiName(m[5]) : '';
    if (gift && /[\u4e00-\u9fff]/.test(gift)) return null;
    return `Activity box: +${m[1]} shells${m[3] ? ` +${m[3]} prosperity` : ''}${gift ? ` · gift ${gift} × ${m[6]}` : ''}${m[7] ? ' · today’s full check-in!' : ''}`;
  }
  if ((m = /^解锁港湾称号「(.+)」· \+(\d+) 贝壳 \+(\d+)繁荣$/.exec(zh))) return `Harbor title “${tx(m[1])}” · +${m[2]} shells +${m[3]} prosperity`;
  if ((m = /^达成「(.+)」· \+(\d+) 贝壳 \+(\d+)繁荣$/.exec(zh))) return `Reached “${tx(m[1])}” · +${m[2]} shells +${m[3]} prosperity`;
  if ((m = /^欢迎新伙伴「(.+)」入住牧场！快去牧场找它抚摸收获吧$/.exec(zh))) {
    const who = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(who)) return null;
    return `Welcome, ${who}! Find them at the pasture for a pat and a harvest`;
  }
  if ((m = /^售出 (.+) ×(\d+)，赚得 (\d+) 贝壳$/.exec(zh))) {
    const name = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(name)) return null;
    return `Sold ${name} × ${m[2]}, earned ${m[3]} shells`;
  }
  if ((m = /^享用了美食！获得 15 分钟祝福：(.+)$/.exec(zh))) return `Enjoyed a meal! A 15-minute blessing: ${tx(m[1])}`;
  if ((m = /^钓竿已升级为「(.+)」！$/.exec(zh))) return `The rod is now “${tx(m[1])}”!`;
  if ((m = /^购入 (.+) ×3$/.exec(zh))) {
    const name = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(name)) return null;
    return `Bought ${name} × 3`;
  }
  if ((m = /^正在前往(.+)…$/.exec(zh))) return `Heading to ${tx(m[1])}…`;
  if ((m = /^已回到凝露港传送门广场( · 已同步收回海舟，贝壳 \+(\d+)| · 史莱姆号已同步回港)?$/.exec(zh))) {
    return `Back at the Dew Harbor gate plaza${m[2] ? ` · the boat is back, shells +${m[2]}` : m[1] ? ' · the Slime ship is back in port' : ''}`;
  }
  if ((m = /^敌船降帆！货箱已装船 · 靠港可兑换 (\d+) 贝壳$/.exec(zh))) return `The foe struck sail! Cargo aboard · dock to trade ${m[1]} shells`;
  if ((m = /^船体中弹 · 剩余耐久 (\d+)\/6$/.exec(zh))) return `Hull hit · ${m[1]}/6 left`;
  if ((m = /^积木朝向：(\d+)°$/.exec(zh))) return `Block facing: ${m[1]}°`;
  if ((m = /^积木旋转：(\d+)°$/.exec(zh))) return `Block turn: ${m[1]}°`;
  if ((m = /^缩放档位：(\d+)%$/.exec(zh))) return `Scale step: ${m[1]}%`;
  if ((m = /^🧱 已保存自定义蓝图「(.+)」（共 (\d+) 块积木）！$/.exec(zh))) return `🧱 Saved blueprint “${tx(m[1])}” (${m[2]} blocks)!`;
  if ((m = /^整景含未解锁物件：(.+)$/.exec(zh))) return `The scene still has a locked piece: ${tx(m[1])}`;
  if ((m = /^已开垦 (\d+) 块地，可以开始布置$/.exec(zh))) return `Cleared ${m[1]} plots. You can start placing`;
  if ((m = /^🎨 已吸取积木：(.+)$/.exec(zh))) return `🎨 Picked up block: ${tx(m[1])}`;
  if ((m = /^已拆除积木 · 返还 (\d+) 🐚$/.exec(zh))) return `Block removed · ${m[1]} shells back`;
  if ((m = /^🧱 已搭建蓝图「(.+)」（(\d+) 块 · (\d+)🐚）( · 已识别 (\d+) 座自建围栏牧场！)?$/.exec(zh))) {
    return `🧱 Placed blueprint “${tx(m[1])}” (${m[2]} blocks · ${m[3]} shells)${m[5] ? ` · ${m[5]} fenced pastures found!` : ''}`;
  }
  if ((m = /^🪵 栅栏已连通！当前已识别 (\d+) 座闭合围栏放牧圈$/.exec(zh))) return `🪵 The fence closed! ${m[1]} pasture rings found`;
  if ((m = /^已保存布局快照「(.+)」$/.exec(zh))) return `Saved layout “${tx(m[1])}”`;
  if ((m = /^已恢复布局「(.+)」( · 返还 (\d+)🐚| · 补付 (\d+)🐚)?$/.exec(zh))) {
    return `Restored layout “${tx(m[1])}”${m[3] ? ` · ${m[3]} shells back` : m[4] ? ` · paid ${m[4]} shells more` : ''}`;
  }
  if ((m = /^(✨ 完美元素共鸣！已升级金标品质 · |⚡ 元素加速成功 · )进度 (\d+)%$/.exec(zh))) {
    return `${m[1].startsWith('✨') ? '✨ A perfect element chord! Gold-star quality · ' : '⚡ Element boost · '}progress ${m[2]}%`;
  }
  if ((m = /^🎉 收获 (.+?)×(\d+)(（★金标赏金 \+(\d+)🐚）)?$/.exec(zh))) {
    const item = txEmojiName(m[1]);
    if (/[\u4e00-\u9fff]/.test(item)) return null;
    return `🎉 Collected ${item} × ${m[2]}${m[4] ? ` (★ gold bonus +${m[4]} shells)` : ''}`;
  }
  if ((m = /^🐝 小蜜蜂出动啦！正在采撷(.+)$/.exec(zh))) {
    const honey = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(honey)) return null;
    return `🐝 The bees are out, gathering ${honey}`;
  }
  if ((m = /^(.+)需要对应作物、渔获或牧场原料（可在 B 键「工坊集市」查看配方）$/.exec(zh))) {
    const name = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(name)) return null;
    return `${name} needs a crop, a catch, or a pasture good (recipes are in the journal workshop)`;
  }
  if ((m = /^(\S+) 已开始「(.+)」，再按 F 或挥砍元素可主动提速！$/.exec(zh))) {
    const name = tx(m[2]);
    if (/[\u4e00-\u9fff]/.test(name)) return null;
    return `${m[1]} Started “${name}”. Press F or strike with an element to speed it!`;
  }
  if ((m = /^🔭 观星获赠 (.+?) ×(\d+)！今日野外稀兽：(.+)$/.exec(zh))) {
    const gift = txEmojiName(m[1].trim());
    const list = txRareList(m[3]);
    if (/[\u4e00-\u9fff]/.test(gift) || !list) return null;
    return `🔭 Stargazing gift ${gift} × ${m[2]}! Rare animals still out today: ${list}`;
  }
  if ((m = /^🔭 (.+) · 今日尚未结识的野外稀兽：(.+)$/.exec(zh))) {
    const title = tx(m[1]);
    const list = txRareList(m[2]);
    if (/[\u4e00-\u9fff]/.test(title) || !list) return null;
    return `🔭 ${title} · rare animals not yet met today: ${list}`;
  }
  if ((m = /^🐟 已将「(.+)」放养进鱼塘！它会随时间自动繁育$/.exec(zh))) {
    const fish = tx(m[1]);
    if (/[\u4e00-\u9fff]/.test(fish)) return null;
    return `🐟 Stocked “${fish}” in the pond. It will breed on its own`;
  }
  if ((m = /^🐟 鱼塘大丰收：(.+)！$/.exec(zh))) {
    const goods = txQtyJoin(m[1], ' + ');
    if (!goods) return null;
    return `🐟 A full pond harvest: ${goods}!`;
  }
  if ((m = /^🎉 鱼群很开心！鱼塘已扩容至 (\d+) 条！$/.exec(zh))) return `🎉 The school is glad! The pond now holds ${m[1]}`;
  if ((m = /^【(\d+)年 · 潮汐漂流笺】(.+) — (.+)$/.exec(zh))) {
    const event = tx(m[2]);
    const quest = tx(m[3].replace(/…$/, ''));
    if (/[\u4e00-\u9fff]/.test(event) || /[\u4e00-\u9fff]/.test(quest)) return null;
    return `[${m[1]} · tide note] ${event} — ${quest}${m[3].endsWith('…') ? '…' : ''}`;
  }
  if ((m = /^🍾 获得 (.+)！(.+)$/.exec(zh))) {
    const item = txEmojiName(m[1].trim());
    const note = tx(m[2]);
    if (/[\u4e00-\u9fff]/.test(item) || /[\u4e00-\u9fff]/.test(note)) return null;
    return `🍾 Received ${item}! ${note}`;
  }
  if ((m = /^⚡ 洒水泉已满电！(已自动浇透 (\d+) 块作物，)?12 小时自动保水( · 今日手账完成！)?$/.exec(zh))) {
    return `⚡ The sprinkler is full!${m[2] ? ` Watered ${m[2]} crops, ` : ''}it keeps them wet for 12 hours${m[3] ? ' · today’s journal is done!' : ''}`;
  }
  if ((m = /^✦ 展台已换上：(.+)$/.exec(zh))) return `✦ The pedestal now shows: ${tx(m[1])}`;
  if ((m = /^造林结束，已栽 (\d+) \/ (\d+) 棵$/.exec(zh))) return `Planting finished, ${m[1]} / ${m[2]} trees in`;
  if ((m = /^已停止造林，已栽 (\d+) 棵$/.exec(zh))) return `Stopped planting. ${m[1]} trees in`;
  if (zh.includes('　') && !/[。！？]/.test(zh)) {
    const joined = txQtyJoin(zh, '　');
    if (joined) return joined;
  }
  return null;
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
  if ((m = /^(UTC[+-]\d{2}:\d{2} · \S+) · (春|夏|秋|冬)季 · (.+)$/.exec(zh))) return `${m[1]} · ${seasons[m[2]]} · ${tx(m[3])}`;
  if ((m = /^(\d+) 年 (\d{1,2})月(\d{1,2})日$/.exec(zh))) return `${m[1]} · ${months[+m[2] - 1]} ${+m[3]}`;
  if ((m = /^当前 (\d+)\/(\d+) 条 · 按 F 扩容鱼塘！$/.exec(zh))) return `Now ${m[1]}/${m[2]} · press F to expand the pond`;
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
  if ((m = /^(\d+) 贝壳$/.exec(zh))) return `${m[1]} shells`;
  if ((m = /^还差 (\d+) 贝壳$/.exec(zh))) return `${m[1]} shells short`;
  if ((m = /^Lv\.(\d+) 解锁$/.exec(zh))) return `Unlocks at Lv.${m[1]}`;
  if ((m = /^家园 Lv\.(\d+) 解锁整景$/.exec(zh))) return `Whole scene unlocks at home Lv.${m[1]}`;
  if ((m = /^养成 · Lv\.(\d+) ⇄$/.exec(zh))) return `Nurture · Lv.${m[1]} ⇄`;
  if ((m = /^与已摆放的「(.+)」重叠$/.exec(zh))) return `Overlaps the placed “${tx(m[1])}”`;
  if ((m = /^保存当前布局 \((\d+)\/(\d+)\)$/.exec(zh))) return `Save this layout (${m[1]}/${m[2]})`;
  if ((m = /^已选 (\d+) 块$/.exec(zh))) return `${m[1]} selected`;
  if ((m = /^合计 (.+) m² · (\d+) 贝壳$/.exec(zh))) return `Total ${m[1]} m² · ${m[2]} shells`;
  if ((m = /^整景 (\d+) 贝壳，放在最后选中的地块。$/.exec(zh))) return `The scene costs ${m[1]} shells and sits on the last plot you pick.`;
  if ((m = /^与(.+)接壤 · (\d+) × (\d+) m$/.exec(zh))) return `Borders ${m[1].split('、').map(part => tx(part)).join(', ')} · ${m[2]} × ${m[3]} m`;
  if ((m = /^(.+)，(已选，点此移出|加入扩建)$/.exec(zh))) return `${tx(m[1])}, ${tx(m[2])}`;
  if ((m = /^([\u4e00-\u9fff]+) \((-?\d+),(-?\d+)\)$/.exec(zh))) {
    const name = tx(m[1]);
    if (name !== m[1]) return `${name} (${m[2]},${m[3]})`;
  }
  if ((m = /^染色：(.+)$/.exec(zh))) return `Dye: ${tx(m[1])}`;
  if ((m = /^(.+) \((\d+)\)$/.exec(zh)) && /[\u4e00-\u9fff]/.test(m[1])) {
    const name = tx(m[1]);
    if (name !== m[1]) return `${name} (${m[2]})`;
  }
  if ((m = /^爱吃(.+) · 随身附两份口粮$/.exec(zh))) return `Loves ${tx(m[1])} · two rations come along`;
  if ((m = /^免费领养(.+)$/.exec(zh))) return `Adopt ${tx(m[1])} for free`;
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
  if ((m = /^海豚腿 (\d)\/2$/.exec(zh))) return 'Kick '+m[1]+'/2';
  if ((m = /^(我方|对方)投中(\d+)分$/.exec(zh))) return (m[1]==='我方'?'We':'They')+' scored '+m[2];
  if ((m = /^(我方|对方)发球 · 对角发入发球区$/.exec(zh))) return (m[1]==='我方'?'Our':'Their')+' serve · Aim diagonally';
  if ((m = /^⚡ 完美起跳 ([\d.]+) s$/.exec(zh))) return '⚡ Perfect start '+m[1]+' s';
  if ((m = /^节拍 ×(\d+)!$/.exec(zh))) return 'On beat ×'+m[1]+'!';
  if ((m = /^GREEN! 空心 \+(\d+)$/.exec(zh))) return 'GREEN! Swish +'+m[1];
  if ((m = /^(.+)持球$/.exec(zh))) return tx(m[1])+' on the ball';
  if ((m = /^(角球|球门球|边线球) · (我方|对方)开球$/.exec(zh))) return tx(m[2])+' · '+({'角球':'Corner','球门球':'Goal kick','边线球':'Throw-in'} as Record<string,string>)[m[1]];
  if ((m = /^(.+) · 邀请比赛$/.exec(zh))) return `${tx(m[1])} · invite a match`;
  if ((m = /^柳岸钓台 · 史莱姆号 · 弹药 (\d+) 发 · 贝壳 (\d+)$/.exec(zh))) return `Willow-shore pier · Slime ship · ${m[1]} shots · ${m[2]} shells`;
  if ((m = /^今天是 (\d{1,2})月(\d{1,2})日$/.exec(zh))) return `Today is ${months[+m[1] - 1]} ${+m[2]}`;
  if ((m = /^赠送(.+)结识$/.exec(zh))) return `Offer ${tx(m[1])} to meet`;
  if ((m = /^今日活跃度 · (\d+) \/ 100$/.exec(zh))) return `Today's activity · ${m[1]} / 100`;
  if ((m = /^刷新时间见「天气时间」 · 累计满勤 (\d+) 天（不断签）$/.exec(zh))) return `See Weather and time for the next reset · ${m[1]}-day streak`;
  if ((m = /^(\d+) \/ (\d+) · \+(\d+)$/.exec(zh))) return `${m[1]} / ${m[2]} · +${m[3]}`;
  if ((m = /^ · \+(\d+)活跃$/.exec(zh))) return ` · +${m[1]} activity`;
  if ((m = /^(\d+)天 · (.+)$/.exec(zh))) return `${m[1]} days · ${tx(m[2])}`;
  if ((m = /^背包 (\d+)\/(\d+) · \+(\d+)$/.exec(zh))) return `Bag ${m[1]}/${m[2]} · +${m[3]}`;
  if ((m = /^收取 (.+)×(\d+)( ★金标)?$/.exec(zh))) {
    const item = txEmojiName(m[1]);
    if (item !== m[1]) return `Collect ${item} × ${m[2]}${m[3] ? ' ★ gold' : ''}`;
  }
  if ((m = /^消耗 (.+)×(\d+) → (.+)×(\d+)$/.exec(zh))) {
    const a = txEmojiName(m[1]);
    const b = txEmojiName(m[3]);
    if (a !== m[1] && b !== m[3]) return `Uses ${a} × ${m[2]} → ${b} × ${m[4]}`;
  }
  if ((m = /^(.+?)\s*×\s*(\d+)$/.exec(zh))) {
    const item = txEmojiName(m[1].trim());
    if (hanCount(item) < hanCount(m[1])) return `${item} × ${m[2]}`;
  }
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
  if ((m = /^✨ 满足鱼群心愿扩容（(.+)×(\d+)）$/.exec(zh))) {
    const item = txEmojiName(m[1]);
    if (item !== m[1]) return `✨ Grant the school’s wish (${item} × ${m[2]})`;
  }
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
  if ((m = /^背包有 (\d+) 种种子 · 支持 6 属性刀光交互（火烧\/水冲\/雷催熟）$/.exec(zh))) return `Bag holds ${m[1]} kinds of seed · six element strikes (scorch / soak / volt-ripen)`;
  if ((m = /^背包里还有 (\d+) 包 · 长成要 (\d+(?:\.\d+)?) 分钟$/.exec(zh))) return `${m[1]} packs in the bag · about ${m[2]} min to grow`;
  if ((m = /^种下了(.+)$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `Planted ${name}`; }
  if ((m = /^种下(.+)$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `Plant ${name}`; }
  if ((m = /^给(.+)浇水$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `Water ${name}`; }
  if ((m = /^收获(巨型 )?(?:(\d+(?:\.\d+)?) kg )?(✨ 金色)?(.+)$/.exec(zh))) {
    const name = tx(m[4]);
    if (name !== m[4]) {
      const bits = ['Harvest'];
      if (m[1]) bits.push('giant');
      if (m[2]) bits.push(`${m[2]} kg`);
      if (m[3]) bits.push('✨ gold');
      bits.push(name);
      return bits.join(' ');
    }
  }
  if ((m = /^(风属性授粉|火属性暖阳加速) · (.+)$/.exec(zh))) {
    const name = tx(m[2]);
    if (name !== m[2]) return `${m[1] === '风属性授粉' ? 'Wind pollination' : 'Fire sunlight boost'} · ${name}`;
  }
  if ((m = /^(.+?) · (播种|萌芽|幼苗|生长|孕育|成熟|枯萎) (\d+)%(?: · 第(\d+)茬，互动可拔除)?$/.exec(zh))) {
    const name = tx(m[1]);
    if (name !== m[1]) return `${name} · ${farmStages[m[2]]} ${m[3]}%${m[4] ? ` · cutting ${m[4]}, press to pull` : ''}`;
  }
  if ((m = /^湿润 · 持续供水约 (\d+) 分钟成熟(?: · (.+))?$/.exec(zh))) {
    const tags = m[2] ? txCropMarks(m[2]) : '';
    if (tags !== null) return `Wet · about ${m[1]} min to ripen${tags ? ` · ${tags}` : ''}`;
  }
  if ((m = /^(.+) · 熟透了！（提示：左键火\/水挥砍会烧毁或冲毁非喜属性作物）$/.exec(zh))) {
    const tag = txCropMark(m[1]);
    if (tag) return `${tag} · Ripe! (A fire or water slash burns or washes away a crop that does not like it)`;
  }
  if ((m = /^(.+) · (水属性浇水湿润翻倍|只有土是湿的时候作物才会长)$/.exec(zh))) {
    const tag = txCropMark(m[1]);
    if (tag) return `${tag} · ${m[2] === '水属性浇水湿润翻倍' ? 'Water soaks twice as long' : 'Crops grow only while the soil is wet'}`;
  }
  if ((m = /^在梯田或自建种植床种下「(.+)种子」收获$/.exec(zh))) {
    const name = tx(m[1]);
    if (name !== m[1]) return `Plant “${name} seed” on a terrace or a bed you built, then harvest`;
  }
  if ((m = /^✨ 野外遭遇：(.+?)( \[传说\]| \[稀有\])?$/.exec(zh))) {
    const who = txEmojiName(m[1]);
    if (who !== m[1]) return `✨ Wild meeting: ${who}${m[2] === ' [传说]' ? ' [Legendary]' : m[2] === ' [稀有]' ? ' [Rare]' : ''}`;
  }
  if ((m = /^按 F 赠送「(.+)×1」即可结识并解锁收养！$/.exec(zh))) {
    const gift = txEmojiName(m[1]);
    if (gift !== m[1]) return `Press F to give “${gift} × 1” and unlock adopting`;
  }
  if ((m = /^需收集「(.+)×1」才可互动（(.+)）$/.exec(zh))) {
    const gift = txEmojiName(m[1]);
    const source = tx(m[2]);
    if (gift !== m[1] && source !== m[2]) return `Bring “${gift} × 1” to meet (${source})`;
  }
  if ((m = /^收取 (.+) 的产出（(.+)）$/.exec(zh))) {
    const who = txEmojiName(m[1]);
    const item = txEmojiName(m[2]);
    if (who !== m[1] && item !== m[2]) return `Collect from ${who} (${item})`;
  }
  if ((m = /^照顾 (.+)（投喂(.+)）$/.exec(zh))) {
    const who = txEmojiName(m[1]);
    const food = tx(m[2]);
    if (who !== m[1] && food !== m[2]) return `Care for ${who} (feed ${food})`;
  }
  if ((m = /^照顾 (.+)（轻抚）$/.exec(zh))) { const who = txEmojiName(m[1]); if (who !== m[1]) return `Care for ${who} (a pat)`; }
  if ((m = /^(.+)（正跟随散步中）$/.exec(zh))) { const who = txEmojiName(m[1]); if (who !== m[1]) return `${who} (walking with you)`; }
  if ((m = /^(.+)（牧场悠闲漫步）$/.exec(zh))) { const who = txEmojiName(m[1]); if (who !== m[1]) return `${who} (wandering the pasture)`; }
  if ((m = /^❤️ (\d+)\/5 · 提升亲密度可获双倍与稀有副产品$/.exec(zh))) return `❤️ ${m[1]}/5 · closeness can double the yield and add a rare extra`;
  if ((m = /^❤️ (\d+)\/5 · 心情 (\d+)% · 按 F 收获$/.exec(zh))) return `❤️ ${m[1]}/5 · mood ${m[2]}% · press F to collect`;
  if ((m = /^❤️ (\d+)\/5 · 按 F 切换「(回牧场休息|跟我一起散步)」$/.exec(zh))) return `❤️ ${m[1]}/5 · press F to switch to “${m[2] === '回牧场休息' ? 'rest at the pasture' : 'walk with me'}”`;
  if ((m = /^(.+)已完工！按 F 收取$/.exec(zh))) { const name = tx(m[1]); if (name !== m[1]) return `${name} is finished! Press F to collect`; }
  if ((m = /^(.+)加工中（(\d+)%）$/.exec(zh))) { const name = txEmojiName(m[1]); if (name !== m[1]) return `${name} working (${m[2]}%)`; }
  if ((m = /^正在制作(.+) · 按 F 或挥砍元素加速（(.+)）$/.exec(zh))) {
    const item = tx(m[1]);
    const hint = tx(m[2]);
    if (item !== m[1] && hint !== m[2]) return `Making ${item} · press F or strike with an element to speed it (${hint})`;
  }
  if ((m = /^🐝 启动蜂箱采蜜（预计：(.+)）$/.exec(zh))) {
    const honey = txEmojiName(m[1]);
    if (honey !== m[1]) return `🐝 Start the hive (expect ${honey})`;
  }
  if ((m = /^(.+)（空闲）$/.exec(zh))) { const name = txEmojiName(m[1]); if (name !== m[1]) return `${name} (idle)`; }
  if ((m = /^背包缺少原料 · (.+)$/.exec(zh))) { const hint = tx(m[1]); if (hint !== m[1]) return `Bag is short on ingredients · ${hint}`; }
  if ((m = /^(\S+) 投入加工：(.+)$/.exec(zh))) { const name = tx(m[2]); if (name !== m[2]) return `${m[1]} Start processing: ${name}`; }
  if ((m = /^🐟 投放 (.+) 入池养殖$/.exec(zh))) { const fish = txEmojiName(m[1]); if (fish !== m[1]) return `🐟 Stock ${fish} in the pond`; }
  if ((m = /^🟠 收获鱼塘产出（(.+) (\d+)\/(\d+) 条）$/.exec(zh))) { const fish = tx(m[1]); if (fish !== m[1]) return `🟠 Collect the pond (${fish} ${m[2]}/${m[3]})`; }
  if ((m = /^🐟 (.+)鱼塘（(\d+)\/(\d+) 条）$/.exec(zh))) { const fish = tx(m[1]); if (fish !== m[1]) return `🐟 ${fish} pond (${m[2]}/${m[3]})`; }
  if ((m = /^鱼群心愿：(.+)×(\d+)（集齐可扩容）$/.exec(zh))) { const item = txEmojiName(m[1]); if (item !== m[1]) return `The school wants ${item} × ${m[2]} (that expands the pond)`; }
  if ((m = /^投喂(.+)（(.+)）$/.exec(zh))) {
    const who = txEmojiName(m[1]);
    const food = tx(m[2]);
    if (who !== m[1] && food !== m[2]) return `Feed ${who} (${food})`;
  }
  if ((m = /^观察来客：(.+)$/.exec(zh))) { const who = txEmojiName(m[1]); if (who !== m[1]) return `Watch the visitor: ${who}`; }
  if ((m = /^最爱吃(.+) · 按 F 记入栖地手账$/.exec(zh))) { const food = tx(m[1]); if (food !== m[1]) return `Favorite food: ${food} · press F to note it in the journal`; }
  if ((m = /^(.+) · 按 F 查看今日稀兽出没方位$/.exec(zh))) {
    const title = txEmojiName(m[1]);
    if (title !== m[1]) return `${title} · press F to see where rare animals are today`;
  }
  if ((m = /^🍾 拾取潮汐历史漂流瓶（(\d+)\/(\d+)）$/.exec(zh))) return `🍾 Pick up a tide bottle (${m[1]}/${m[2]})`;
  if ((m = /^已连通 (\d+) 座风铃节点 · 按 F 传送至下一站$/.exec(zh))) return `${m[1]} chimes linked · press F for the next one`;
  if ((m = /^已充能（剩余约 (\d+) 小时），再次充能刷新$/.exec(zh))) return `Charged (about ${m[1]} h left). Charge again to refresh`;
  if ((m = /^元素洒水泉运转中（余 (\d+)h）$/.exec(zh))) return `Sprinkler running (${m[1]} h left)`;
  if ((m = /^正在展出：(.+)$/.exec(zh))) return `Now showing: ${tx(m[1])}`;
  if ((m = /^已收集 (\d+) 件纪念品 · 按 F 轮换展品$/.exec(zh))) return `${m[1]} souvenirs collected · press F to change the piece`;
  if ((m = /^交付：(.+)×(\d+) → (\d+) 🐚$/.exec(zh))) { const item = txEmojiName(m[1]); if (item !== m[1]) return `Deliver: ${item} × ${m[2]} → ${m[3]} shells`; }
  if ((m = /^委托 (\d+)\/3 · (.+)$/.exec(zh))) return `Request ${m[1]}/3 · ${tx(m[2])}`;
  if ((m = /^(.+)的委托$/.exec(zh))) return `${tx(m[1])}'s request`;
  if ((m = /^想要 (.+)×(\d+) · 报酬 (\d+) 🐚（背包里有 (\d+)）$/.exec(zh))) {
    const item = txEmojiName(m[1]);
    if (item !== m[1]) return `Wants ${item} × ${m[2]} · pays ${m[3]} shells (bag has ${m[4]})`;
  }
  if ((m = /^卖掉收获 · (\d+) 🐚$/.exec(zh))) return `Sell the harvest · ${m[1]} shells`;
  if ((m = /^你有 (\d+) 🐚 · 32 种 UE 作物种子自由挑选$/.exec(zh))) return `You have ${m[1]} shells · pick from 32 crop seeds`;
  if ((m = /^按 F 安全回港(?: · 贝壳 \+(\d+))?$/.exec(zh))) return `Press F to dock safely${m[1] ? ` · shells +${m[1]}` : ''}`;
  if ((m = /^和(.+)说话$/.exec(zh))) return `Talk with ${tx(m[1])}`;
  if ((m = /^按数字键 (\d+) 切换(水|风|火|雷|暗|物)属性$/.exec(zh))) return `Press ${m[1]} to switch to ${tx(m[2])}`;
  if ((m = /^(水|风|火|雷|暗|物)韵(共鸣柱|校准台)$/.exec(zh))) return `${tx(m[1])} ${m[2] === '共鸣柱' ? 'resonance pillar' : 'calibration stand'}`;
  if ((m = /^切至 (水|风|火|雷|暗|物) 属性点亮「(.+)」$/.exec(zh))) return `Switch to ${tx(m[1])} and light “${tx(m[2])}”`;
  if ((m = /^按 (\d+) 键或 F 键共振$/.exec(zh))) return `Press ${m[1]} or F to resonate`;
  if ((m = /^F　(.+)$/.exec(zh))) return `F  ${tx(m[1])}`;
  if ((m = /^(.+)　·　(.+)$/.exec(zh))) {
    const left = tx(m[1]);
    const right = tx(m[2]);
    if (left !== m[1] || right !== m[2]) return `${left} · ${right}`;
  }
  const toasted = toastLine(zh);
  if (toasted) return toasted;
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
