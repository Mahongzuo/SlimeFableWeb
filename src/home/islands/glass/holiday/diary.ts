// All holiday guests, stories and souvenirs are fictional.
import { ensureHome, type LifeData } from '../../../../life/state';
import { changeShells } from '../../../../life/shell-wallet';
import { L, tx } from '../../../../i18n/locale';
import type { Vec } from '../../../../slime/types';
import { cliff, palace, type GlassId } from '../sites';
export type Pair = [string, string];
export const l = (zh: string, en: string) => tx(L(zh, en));
export const label = (pair: Pair) => l(...pair);
export const names: Pair[] = [
  ['花匠 · 伊芙', 'Eve · Florist'],
  ['园丁 · 乔', 'Joe · Gardener'],
  ['画师 · 露西', 'Lucy · Painter'],
  ['守灯人 · 诺拉', 'Nora · Lamplighter'],
  ['水务师 · 梅', 'May · Fountain engineer'],
  ['指挥 · 费恩', 'Finn · Conductor'],
  ['旅行家 · 奥利', 'Ollie · Traveller'],
  ['护海员 · 米娅', 'Mia · Marine keeper'],
  ['守塔人 · 里奥', 'Leo · Lighthouse keeper'],
  ['救生员 · 柯拉', 'Cora · Lifeguard'],
  ['渔人 · 山姆', 'Sam · Angler'],
  ['甜品师 · 莉莉', 'Lily · Confectioner'],
];
export const habits: Pair[] = [
  ['栈桥花车，傍晚送花进厅', 'Pier flower cart, evening hall deliveries'],
  ['西花道，早晨浇花', 'West walk, morning watering'],
  ['东玫瑰园，午后写生', 'East roses, afternoon sketches'],
  ['栈桥右侧，黄昏点灯', 'Pier right, lights at dusk'],
  ['东喷泉，整日看守', 'East fountain, all day'],
  ['管风琴前，黄昏演出', 'Organ, evening recitals'],
  ['海浴港栈桥，早晨看海', 'Bath pier, morning sea views'],
  ['林边，白天巡湾', 'Forest edge, daytime bay patrol'],
  ['红塔露台，夜间值班', 'Red terrace, night watch'],
  ['浴场西边，白天巡池', 'West pool, daytime watch'],
  ['滨海长廊，清晨钓鱼', 'Promenade, dawn fishing'],
  ['右岔路，午后卖甜点', 'Right fork, afternoon treats'],
];
export const species = [
  'squirrel',
  'chipmunk',
  'hare',
  'hedgehog',
  'butterfly',
  'bee',
  'dragonfly',
  'grey-heron',
  'harbour-seal',
  'california-sea-lion',
  'sea-otter',
  'shore-crab',
  'green-sea-turtle',
  'gull',
  'five-arm-starfish',
  'grey-heron',
];
export const animals: Pair[] = [
  ['松鼠', 'Squirrel'],
  ['花栗鼠', 'Chipmunk'],
  ['草甸野兔', 'Meadow hare'],
  ['刺猬', 'Hedgehog'],
  ['蝴蝶', 'Butterfly'],
  ['蜜蜂', 'Bee'],
  ['蜻蜓', 'Dragonfly'],
  ['苍鹭', 'Grey heron'],
  ['港海豹', 'Harbour seal'],
  ['加州海狮', 'Sea lion'],
  ['海獭', 'Sea otter'],
  ['滨海蟹', 'Shore crab'],
  ['绿海龟', 'Green turtle'],
  ['海鸥', 'Gull'],
  ['五臂海星', 'Sea star'],
  ['苍鹭', 'Grey heron'],
];
export const moments: Pair[] = [
  ['松果抱在胸前', 'A cone to keep'],
  ['树洞里探头', 'Peek from the hollow'],
  ['野兔直立', 'Hare on tiptoe'],
  ['蜷成一团', 'Prickly ball'],
  ['停在花瓣上', 'On a petal'],
  ['采蜜', 'Gathering nectar'],
  ['蜻蜓点水', 'Skimming water'],
  ['白羽掠过喷泉', 'Above the fountain'],
  ['送到的花', 'Flowers at last'],
  ['树洞里的新邻居', 'New neighbours'],
  ['画中的春天', 'A painted spring'],
  ['花园开放日', 'Garden open day'],
  ['海豹晒太阳', 'Seal in the sun'],
  ['跃出水面', 'Breach'],
  ['敲贝壳', 'Cracking shells'],
  ['横行的脚印', 'Sideways tracks'],
  ['浮上来换气', 'A breath of air'],
  ['栏杆上的客人', 'On the railing'],
  ['潮下星光', 'Tidal star'],
  ['岸边垂钓', 'Fishing at the shore'],
  ['失而复得', 'Hat returned'],
  ['斑点朋友', 'Spotted friend'],
  ['归港灯', 'Home light'],
  ['海滨晚会', 'Seaside soirée'],
];
export const titles: Pair[] = [
  ['送错的花束', 'Mixed bouquets'],
  ['冬天的储藏室', 'The winter pantry'],
  ['没有颜色的画', 'A painting without colour'],
  ['吹走的帽子', 'A hat on the wind'],
  ['迷路的小海豹', 'The lost seal'],
  ['海上最后一盏灯', 'The last light'],
  ['花车快递', 'Petal express'],
  ['松果保龄球', 'Pinecone bowling'],
  ['蝴蝶摄影师', 'Butterfly camera'],
  ['七池接力', 'Seven-pool relay'],
  ['水上排球', 'Water volleyball'],
  ['潮池探险家', 'Tidepool explorer'],
];
export const stations: Vec[] = [
  [-3.8, 1.1, 86],
  [-49, 2.4, 47],
  [49, 2.4, 47],
  [3, 1.1, 89],
  [-69, 2.4, 20],
  [51, 10.4, 6],
  [-3.6, 2.57, 61],
  [-78, 2.4, 19],
  [38, 2.4, 50],
  [3, 3.9, 20],
  [-22, 3.9, 18],
  [-84, 2.4, 6],
];
export const party: Vec[] = [
  [0, 7.4, 4],
  [65, 10.4, 10],
];
export const islandOf = (id: number): GlassId => (id % 6 < 3 ? palace : cliff);
export const prefix = 'glass-life/';
export const read = (life: LifeData, k: string) => life.records[prefix + k] || 0;
export function note(life: LifeData, k: string, n = 1) {
  if (n <= read(life, k)) return false;
  life.records[prefix + k] = n;
  return true;
}
export const paid = (life: LifeData, i: number) => !!read(life, 'paid/' + i);
export const finished = (life: LifeData, n: number) => [0, 1, 2].every((i) => paid(life, n * 3 + i));
export function reward(life: LifeData, i: number) {
  if (!Number.isInteger(i) || i < 0 || i >= 12 || paid(life, i)) return 0;
  const amount = i < 6 ? 12 : 8;
  if (!changeShells(life, amount, 'earn', 'voyage')) return 0;
  note(life, 'paid/' + i);
  return amount;
}
export const count = (life: LifeData, n: number) =>
  moments.slice(12 * n, 12 * n + 12).filter((_, i) => read(life, 'memory/' + (12 * n + i))).length;
export function decorate(life: LifeData) {
  const unlocks = ensureHome(life).unlocks;
  for (const n of [0, 1])
    if (count(life, n) === 12 && !unlocks.includes('holiday-' + n)) unlocks.push('holiday-' + n);
  if (count(life, 0) + count(life, 1) === 24) note(life, 'badge');
}
export function validTrace(v: unknown): v is { ms: number; path: Vec[] } {
  const b = v as { ms: number; path: Vec[] };
  return (
    !!b &&
    Number.isSafeInteger(b.ms) &&
    b.ms > 0 &&
    Array.isArray(b.path) &&
    b.path.length > 0 &&
    b.path.length <= 1600 &&
    b.path.every(
      (p) => Array.isArray(p) && p.length === 3 && p.every((x) => Number.isFinite(x) && Math.abs(x) < 180),
    )
  );
}
export function mergeHoliday(life: LifeData, other: LifeData) {
  for (const n of [0, 1]) {
    const trace = other.glassRelay?.[n];
    if (validTrace(trace) && (!validTrace(life.glassRelay?.[n]) || life.glassRelay![n].ms > trace.ms))
      (life.glassRelay ??= {})[n] = trace;
  }
  decorate(life);
}
export function stamp(life: LifeData, i: number) {
  if (!note(life, 'memory/' + i)) return false;
  decorate(life);
  return true;
}
export const medal = (score: number) => (score >= 90 ? '🥇' : score >= 65 ? '🥈' : '🥉');
