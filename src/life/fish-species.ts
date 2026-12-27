import { referenceFish } from './fish-reference';
import type { FishBehavior, FishSpot } from './fishing';
import { L, type Copy } from '../i18n/locale';

export const waterNames = {
  lake: '湖泊',
  canal: '水巷',
  waterfall: '溪涧',
  harbor: '港湾',
  reef: '岛礁',
  offshore: '外海',
};
export const lures = [
  { name: '羽翎基础钩', count: 0, attraction: 1, rare: 1 },
  { name: '柳叶旋片', count: 2, attraction: 1.25, rare: 1.3 },
  { name: '灯笼毛钩', count: 4, attraction: 1.4, rare: 1.85 },
];
export interface Species {
  id: string;
  name: string;
  water: FishSpot;
  min: number;
  max: number;
  trophy: number;
  shape: string;
  color: string;
  accent: string;
  pattern: string;
  rarity: string;
  phases?: string[];
  portrait?: string;
  rainBonus?: boolean;
}
type Real = [string, string, FishSpot, number, number, string, string, string, string];
const real: Real[] = [
  ['black-carp', '青鱼', 'lake', 48, 130, 'carp', '#36525a', '#aababc', 'scales'],
  ['grass-carp', '草鱼', 'canal', 35, 95, 'torpedo', '#72835e', '#d6d3a4', 'scales'],
  ['silver-carp', '鲢', 'lake', 30, 95, 'silver', '#90aab3', '#e3e9e5', 'silver'],
  ['bighead', '鳙', 'lake', 40, 120, 'bighead', '#586674', '#c0b6a1', 'spots'],
  ['topmouth', '翘嘴鲌', 'waterfall', 26, 85, 'jaw', '#728f9b', '#d5e9e3', 'silver'],
  ['blunt-bream', '团头鲂', 'lake', 18, 48, 'disc', '#718787', '#ded5ae', 'scales'],
  ['snakehead', '乌鳢', 'canal', 25, 80, 'longfin', '#4e5e40', '#b1ad75', 'spots'],
  ['yellow-catfish', '黄颡鱼', 'canal', 12, 33, 'cat', '#896c31', '#e5c354', 'bars'],
  ['northern-pike', '北方狗鱼', 'waterfall', 40, 125, 'pike', '#506b4c', '#d8cc8c', 'spots'],
  ['tench', '丁鱥', 'lake', 18, 58, 'tench', '#607042', '#c4aa5d', 'scales'],
  ['highfin', '胭脂鱼', 'waterfall', 22, 95, 'highfin', '#a58b71', '#392f37', 'bars'],
  ['pacu', '淡水白鲳', 'lake', 19, 60, 'pacu', '#8a9a9e', '#dd8b75', 'silver'],
  ['croaker', '大黄鱼', 'harbor', 18, 65, 'croaker', '#a38f51', '#f1c94f', 'gold'],
  ['ribbonfish', '带鱼', 'offshore', 70, 180, 'ribbon', '#a5c3d5', '#eaf6fe', 'silver'],
  ['pomfret', '银鲳', 'harbor', 16, 48, 'diamond', '#95acbd', '#f1f1df', 'silver'],
  ['flounder', '牙鲆', 'reef', 25, 82, 'flounder', '#807456', '#c6b994', 'spots'],
  ['turbot', '大菱鲆', 'reef', 25, 90, 'turbot', '#716752', '#ad9873', 'spots'],
  ['red-grouper', '赤点石斑鱼', 'reef', 22, 62, 'grouper', '#976553', '#f99b65', 'spots'],
  ['yellowfin', '黄鳍金枪鱼', 'offshore', 65, 185, 'tuna', '#355c76', '#edce45', 'gold'],
  ['skipjack', '鲣', 'offshore', 35, 86, 'bonito', '#385a76', '#a1c8cc', 'stripes'],
  ['dorado', '鬼头刀', 'offshore', 48, 165, 'dorado', '#319b91', '#e2ce48', 'spots'],
  ['swordfish', '剑鱼', 'offshore', 90, 250, 'sword', '#354f73', '#aec3da', 'silver'],
  ['lionfish', '蓑鲉', 'reef', 15, 38, 'lion', '#a94837', '#f1d4af', 'bars'],
  ['jack', '竹荚鱼', 'harbor', 14, 45, 'jack', '#417e7d', '#c5c6a7', 'stripe'],
];
const translations = [
  '苇岸鲈',
  '日辉蓝鳃鱼',
  '池塘镖鲈',
  '苔背牛头鲶',
  '溪纹红点鲑',
  '铜纹鳅',
  '湍流鲑',
  '灯笼鲤',
  '琥珀锦鲤',
  '绒夜鲶',
  '月纱玻璃鱼',
  '星河桨鲤',
];
const shapes = [
  'grouper',
  'disc',
  'torpedo',
  'cat',
  'torpedo',
  'longfin',
  'bonito',
  'carp',
  'carp',
  'cat',
  'diamond',
  'ribbon',
];
export const extraFish: Species[] = [
  ...referenceFish.map(
    (r, i): Species => ({
      id: 'fish-cove-' + r.id,
      name: translations[i],
      water: r.habitat === 'shallows' ? 'canal' : r.habitat === 'waterfall' ? 'waterfall' : 'lake',
      min: r.minCm,
      max: r.maxCm,
      trophy: r.trophyCm,
      shape: shapes[i],
      color: r.colorHex,
      accent: r.accentHex,
      pattern: r.pattern,
      rarity: r.rarity,
      rainBonus: !!r.rainBonus,
      phases: r.preferredPhases,
      portrait: 'ocean/fish/' + r.id + '.png',
    }),
  ),
  ...real.map(
    ([id, name, water, min, max, shape, color, accent, pattern]): Species => ({
      id: 'fish-' + id,
      name,
      water,
      min,
      max,
      portrait: 'ocean/fish/' + id + '.png',
      trophy: Math.round(max - (max - min) * 0.13),
      shape,
      color,
      accent,
      pattern,
      rarity: ['sword', 'lion', 'pike', 'highfin', 'tuna'].includes(shape) ? 'rare' : 'common',
    }),
  ),
];
export const speciesById = new Map(extraFish.map((s) => [s.id, s]));

export type FishQuality = 0 | 1 | 2 | 3;

export const FISH_QUALITY_LABEL: Record<FishQuality, Copy> = {
  0: L('普通', 'Normal'),
  1: L('★ 银星', '★ Silver'),
  2: L('★★ 金星', '★★ Gold'),
  3: L('♛ 铱冠', '♛ Iridium'),
};

export interface FishingForecastItem {
  spot: FishSpot;
  badge: Copy;
  headline: Copy;
  tip: Copy;
}

/**
 * Computes 2–3 live ecological fishing forecasts based on Beijing hour, season, and weather,
 * guiding players across Mirror Lake, Canal, Waterfall, Harbor, Reef, and Offshore.
 */
export function getDailyFishingForecast(env: {
  hour: number;
  season: number;
  raining: boolean;
  snowing: boolean;
  historyDay?: boolean;
}): FishingForecastItem[] {
  const out: FishingForecastItem[] = [];
  if (env.raining) {
    out.push({
      spot: 'waterfall',
      badge: L('雨天鱼汛', 'Rain Run'),
      headline: L('溪涧与镜湖：虹鳟、花鳗活跃', 'Stream & Lake: Rainbow Trout & Eel'),
      tip: L('雨天抛入沸水鱼窝，稀有度显著提高。', 'Cast into bubbling hotspots in rain for rare bites.'),
    });
  } else if (env.snowing) {
    out.push({
      spot: 'waterfall',
      badge: L('瑞雪鱼汛', 'Snow Run'),
      headline: L('溪涧冷泉：雪红点鲑与冬冰鱼出没', 'Cold Stream: Snow Char & Icefish'),
      tip: L('落雪时溪涧与湖心金窝易出极品冬鱼。', 'Snowy gold rings in streams favor rare winter catches.'),
    });
  }
  if (env.hour >= 5 && env.hour < 9) {
    out.push({
      spot: 'lake',
      badge: L('晨雾黄金期', 'Dawn Window'),
      headline: L('镜湖晨光：黄金鳟跃水觅食', 'Mirror Lake: Golden Trout Rising'),
      tip: L('5–8 时限定窗口，精准蓄力抛进金光圈最稳。', '5–8 AM window — aim for golden ripples.'),
    });
  } else if (env.hour >= 19 || env.hour < 5) {
    out.push({
      spot: 'harbor',
      badge: L('星夜潮汛', 'Night Tide'),
      headline: L('港湾与镜湖：灯笼鱼、幽海鱿、月水母浮游', 'Harbor & Lake: Lanternfish, Squid & Moon Jelly'),
      tip: L('夜间会刷出星辉鱼窝，挂发光饵或用暗系引鱼事半功倍。', 'Starlight hotspots appear at night; Glow Bait or Dark lure shines.'),
    });
  } else {
    const seasonal: FishingForecastItem[] = [
      {
        spot: 'canal',
        badge: L('春水鱼王', 'Spring King'),
        headline: L('水巷与镜湖：春绯锦鲤、桃花鳜巡游', 'Canal & Lake: Spring Koi & Mandarin'),
        tip: L('水巷深水区常现沸水鱼窝，适合刷连钓热潮。', 'Bubbling canal rings are ideal for building streaks.'),
      },
      {
        spot: 'offshore',
        badge: L('盛夏远洋', 'Summer Pelagic'),
        headline: L('港湾与外海：飞鱼、夏蓝枪鱼、黄鳍金枪鱼', 'Harbor & Offshore: Marlin & Yellowfin'),
        tip: L('驾船出海寻找远海沸水圈，留好雷系绝技防洗鳃。', 'Sail offshore for big pelagic rings; save Volt Skill for leaps.'),
      },
      {
        spot: 'lake',
        badge: L('秋潮大物', 'Autumn Giant'),
        headline: L('镜湖与溪涧：秋纹巨鲟、洄游鲑、河蟹肥美', 'Lake & Stream: Autumn Sturgeon & Salmon'),
        tip: L('巨鲟力量强劲，洗鳃跃水时记得反制破防。', 'Counter the sturgeon’s splash leaps to stagger it.'),
      },
      {
        spot: 'reef',
        badge: L('冬礁奇珍', 'Winter Reef'),
        headline: L('岛礁与溪涧：赤点石斑、冬冰鱼、银鲱', 'Reef & Stream: Grouper, Icefish & Herring'),
        tip: L('贴底鱼多，换上加重铅坠控底更轻松。', 'Lead Sinker shines against bottom-hugging reef fish.'),
      },
    ];
    out.push(seasonal[((env.season % 4) + 4) % 4]);
  }
  if (env.historyDay) {
    out.push({
      spot: 'lake',
      badge: L('史章共鸣', 'History Day'),
      headline: L('全水域：岁月史书鱼现身！', 'All Waters: Chronicle Fish Sighted!'),
      tip: L('挂上「岁月年轮饵」可令史书鱼咬钩率暴涨 5 倍。', 'Equip Chronicle Bait for 5× Chronicle Fish odds.'),
    });
  } else if (out.length < 2) {
    out.push({
      spot: 'offshore',
      badge: L('外海寻宝', 'Offshore Hunt'),
      headline: L('岛礁与外海：剑鱼、鬼头刀与沉船宝箱', 'Reef & Offshore: Swordfish & Sunken Chests'),
      tip: L('装备寻宝流光浮标或雷系定身，稳稳鱼宝双收。', 'Pair Treasure Bobber or Volt Skill to claim chests safely.'),
    });
  }
  return out.slice(0, 3);
}

const QUIP_BY_BEHAVIOR: Record<FishBehavior, Copy[]> = {
  smooth: [
    L('稳稳当当落进鱼篓，连水花都没溅湿袖口。', 'Smooth as silk — barely splashed a drop!'),
    L('今天的湖面风平浪静，正适合悠闲连钓。', 'Calm waters and a tidy catch.'),
  ],
  sinker: [
    L('它死死抱住水底不肯撒手，还好你的线更沉得住气！', 'Hugged the riverbed to the very end — nice patience!'),
    L('从深水贴底硬生生请上来的大家伙！', 'Coaxed straight up from the deep floor!'),
  ],
  floater: [
    L('一路贴着水皮蹦跶，差点就飞到荷叶上去了。', 'Skimmed the surface like it wanted to take flight!'),
    L('轻盈得像一阵风，却没逃过你的手掌心。', 'Light as a breeze, yet right in your net.'),
  ],
  dart: [
    L('左冲右突快得像闪电，你的反应比它还快半拍！', 'Darted like lightning — and you still read every turn!'),
    L('好家伙，刚才那一下折返差点把水獭吓一跳！', 'That hairpin turn nearly startled the otter!'),
  ],
  legend: [
    L('水波为之静止——凝露群岛的传说鱼王终于折服于你！', 'The waters fall hushed — a true legend of Ninglu yields!'),
    L('这一竿足以写进凝露港的百年渔志！', 'A legendary haul worthy of the Harbor Chronicles!'),
  ],
};

/** Animal-Crossing-inspired lighthearted bilingual catch quip. */
export function fishCatchQuip(
  fishId: string,
  behavior: FishBehavior,
  quality: FishQuality,
  isNew: boolean,
  starlight: boolean,
): Copy {
  if (starlight) {
    return L('鳞片映着星辉微光，连夜空都藏进了这条鱼里！', 'Its scales shimmer with starlight — a piece of the night sky!');
  }
  if (quality === 3) {
    return L('完美控线铸就铱冠极品，凝露港的渔夫见了都要拍手称绝！', 'Flawless angling — an Iridium-crown masterpiece!');
  }
  if (isNew) {
    return L('首次登录凝露鱼谱！水獭拍着肚皮为你鼓掌。', 'First time in the Fish Dex! The otter claps happily.');
  }
  const pool = QUIP_BY_BEHAVIOR[behavior] ?? QUIP_BY_BEHAVIOR.smooth;
  let hash = 0;
  for (const ch of fishId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[hash % pool.length];
}
