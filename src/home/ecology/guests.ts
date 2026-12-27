import type { EcologySpecies, EcologyMotion, EcologyZone } from './catalog';
import { maps, toWorld } from '../islands/outer/maps';
import cangque from '../islands/cangque/placement.json';

const [tideX, , tideZ] = toWorld(maps[1], 429.25, 0, 59);
const rows: [string, string, string, EcologyZone, EcologyMotion, number, number, number][] = [
  ['barn-swallow', '家燕', 'Barn swallow', 'terrace', 'fly', 0.54, -45, 18],
  ['white-wagtail', '白鹡鸰', 'White wagtail', 'river', 'land', 0.39, -9, 3],
  ['citrus-swallowtail', '柑橘凤蝶', 'Asian swallowtail', 'harbor', 'fly', 0.33, 25, 54],
  ['land-snail', '同型巴蜗牛', 'Asian tramp snail', 'grove', 'land', 0.24, -53, 71],
  ['fiddler-crab', '招潮蟹', 'Fiddler crab', 'mudflat', 'land', 0.39, tideX, tideZ],
  ['little-egret', '小白鹭', 'Little egret', 'lake', 'land', 1.14, 17, 124],
  ['hawk-moth', '长喙天蛾', 'Hummingbird hawk-moth', 'harbor', 'fly', 0.31, 14, 53],
  ['stick-insect', '竹节虫', 'Stick insect', 'grove', 'land', 0.31, -47, 76],
  ['eurasian-jay', '松鸦', 'Eurasian jay', 'grove', 'land', 0.58, -58, 80],
  ['striped-mouse', '黑线姬鼠', 'Striped field mouse', 'terrace', 'land', 0.32, -40, 12],
  ['katydid', '纺织娘', 'Katydid', 'terrace', 'land', 0.25, -43, 21],
  ['greylag-goose', '灰雁', 'Greylag goose', 'lake', 'float', 1.18, 8, 109],
  ['long-tailed-tit', '银喉长尾山雀', 'Long-tailed tit', 'harbor', 'fly', 0.36, 20, 49],
  ['spot-billed-duck', '斑嘴鸭', 'Spot-billed duck', 'lake', 'float', 0.84, -10, 110],
  ['siberian-weasel', '黄鼬', 'Siberian weasel', 'terrace', 'land', 0.64, -39, 12],
  ['mountain-hare', '雪兔', 'Mountain hare', 'cangque', 'hop', 0.84, 163, cangque.z + 391],
];
export const guests: EcologySpecies[] = rows.map(([id, name, english, zone, motion, length, x, z], i) => ({
  id,
  name,
  english,
  zone,
  motion,
  length,
  kind: 'guest',
  legacy: [],
  model: '',
  site: { x, z, depth: 0, heading: i * 2.41, water: motion === 'float' ? 'lake' : null },
  source: { creator: 'SlimeFable', license: '原创', page: 'src/home/ecology/guest-model.ts', generated: true },
}));
