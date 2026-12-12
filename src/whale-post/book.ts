// All characters and events in the whale post are fiction.
import type { Vec } from '../slime/types';
import { ensureHome, type LifeData } from '../life/state';
import { changeShells } from '../life/shell-wallet';
import { beijingDay } from '../life/clock';
import type { OuterId } from '../home/people/locations';
import { L, tx } from '../i18n/locale';
import survey from './sites.json';

export type Pair = [string, string];
export const l = (zh: string, en: string) => tx(L(zh, en));
export const titles = {
  kite: ['万鸢原', 'Meadow of a Thousand Kites'],
  firefly: ['萤火竹谷', 'Firefly Grove'],
  tea: ['烟雨茶乡', 'Rain Tea Terraces'],
  ball: ['百戏草市', 'Silk Ball Fair'],
  ray: ['沉星花园', 'Sunken Stars'],
  chess: ['巨人的棋盘', 'Giant’s Chessboard'],
  bloom: ['水晶温室', 'Prism Conservatory'],
  tide: ['潮汐竞技场', 'Tidal Arena'],
  bell: ['四海嘉年华', 'Four Seas Carnival'],
  dock: ['海风船坞', 'Windward Shipyard'],
  cook: ['香料集市', 'Spice Arcade'],
  flock: ['云帆牧场', 'Cloudsail Ranch'],
  post: ['鲸背邮局', 'Whaleback Post'],
} satisfies Record<string, Pair>;
export type Id = keyof typeof titles;
export interface Site {
  id: Id;
  at: Vec;
  dir: number;
  island: OuterId | 'sea';
  stops: { type: number; at: Vec }[];
}
export const sites = survey as Site[];
export const post: Site = { id: 'post', at: [-646, 1.8, -430], island: 'sea', dir: 0, stops: [] };
export const area = (s: Site) => Math.floor(sites.indexOf(s) / 4);
export const nameOf = (id: Id) => l(...titles[id]);
export const islands: Pair[] = [
  ['沧阙岛', 'Cangque'],
  ['亚特兰蒂斯', 'Atlantis'],
  ['四津岛', 'Four Harbors'],
];
export const relics: Pair[] = [
  ['风之翼', 'Wing of Wind'],
  ['星之歌', 'Song of Stars'],
  ['归航钟', 'Homecoming Bell'],
];
export const stories: Id[] = ['kite', 'ray', 'bell'];
export const games = sites.filter((s) => !stories.includes(s.id));
export function seed(day = beijingDay()) {
  return Math.floor(Date.parse(day) / 86400000);
}
export const daily = (day = beijingDay()) => games[seed(day) % games.length].id;
export const prefix = 'whale/';
export const read = (life: LifeData, key: string) => life.records[prefix + key] || 0;
export function mark(life: LifeData, key: string, value = 1) {
  if (value <= read(life, key)) return false;
  life.records[prefix + key] = value;
  return true;
}
export function unlocked(life: LifeData) {
  return stories.every((id) => read(life, 'paid/' + id) > 0);
}
export const amount = (id: Id) => (id === 'post' ? 60 : stories.includes(id) ? 30 : 8);
export function award(life: LifeData, id: Id) {
  if (!Object.hasOwn(titles, id) || read(life, 'paid/' + id)) return 0;
  const n = amount(id);
  if (!changeShells(life, n, 'earn', 'voyage')) return 0;
  mark(life, 'paid/' + id);
  return n;
}
export function record(life: LifeData, id: Id, seconds: number, score: number, day: string) {
  const ms = Math.max(1, Math.round(seconds * 1000)),
    k = prefix + id + '-ms';
  if (!life.records[k] || life.records[k] > ms) life.records[k] = ms;
  mark(life, 'score/' + id, score);
  const medal = score >= 90 ? 3 : score >= 65 ? 2 : 1;
  mark(life, 'medal/' + id, medal);
  if (id === daily(day)) mark(life, 'daily/' + day, medal);
  return award(life, id);
}
export function collection(life: LifeData, i: number) {
  let count = 0;
  for (const s of sites.slice(i * 4, i * 4 + 4))
    for (let j = 0; j < 3; j++) count += +!!read(life, 'find/' + s.id + '/' + j);
  return count;
}
export function decorations(life: LifeData) {
  const home = ensureHome(life);
  for (let i = 0; i < 5; i++) {
    const key = 'post-decor-' + i;
    if (!home.unlocks.includes(key) && (i < 3 ? collection(life, i) === 12 : !!read(life, 'paid/post')))
      home.unlocks.push(key);
  }
}
export function validRace(ghost: LifeData['whaleRace']) {
  return (
    !!ghost &&
    Number.isFinite(ghost.time) &&
    ghost.time > 0 &&
    Array.isArray(ghost.path) &&
    ghost.path.length <= 1200 &&
    ghost.path.length > 0 &&
    ghost.path.every((v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite))
  );
}
export function mergePost(local: LifeData, incoming: LifeData) {
  const ghost = incoming.whaleRace;
  if (ghost && validRace(ghost) && (!local.whaleRace || local.whaleRace.time > ghost.time))
    local.whaleRace = ghost;
  decorations(local);
}
export const world = (s: Site, x = 0, y = 0, z = 0): Vec => {
  const [a, b, c] = s.at;
  return [a + [x, -z, -x, z][s.dir], b + y, c + [z, x, -z, -x][s.dir]];
};
export function local(s: Site, p: Vec): Vec {
  const x = p[0] - s.at[0],
    z = p[2] - s.at[2];
  return [[x, z, -x, -z][s.dir], p[1] - s.at[1], [z, -x, -z, x][s.dir]];
}
export const dist = (p: Vec, q: Vec) => Math.hypot(p[0] - q[0], p[2] - q[2]);
export function puzzle(n: number) {
  const rows = [
    [0, 1, 2],
    [2, 1, 4, 7],
    [6, 3, 0, 1, 2],
    [8, 5, 4, 3, 6, 7],
    [0, 3, 6, 7, 4, 1, 2],
    [2, 5, 8, 7, 4, 1, 0, 3, 6],
  ];
  return n < 6 ? rows[n] : rows[5].map((i) => (seed() % 2 ? 8 - i : (i % 3) * 3 + Math.floor(i / 3)));
}
export const tile = (i: number): Vec => [((i % 3) - 1) * 3, 0.26, -3 - 3 * Math.floor(i / 3)];
export const notes: Pair[] = [
  ['风大时，把害怕写在纸上，放它去飞。', 'When the wind rises, fold your fear into a kite.'],
  ['海很深，可总有一盏灯肯陪你游。', 'The sea is deep. A little light will swim with you.'],
  ['走多远都可以。我会给你留一盏灯。', 'Go as far as you like. I’ll keep a light on for you.'],
];
