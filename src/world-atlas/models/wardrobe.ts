// The stable seed is the original disc instance seed, independent of camera, clock and array order.
export const mix = (x: number) => {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
};
export function random(seed: number) {
  let x = mix(seed);
  return () => mix((x += 0x9e3779b9)) / 4294967296;
}
export const colors = (s: string) => s.split(' ').map((h) => parseInt(h, 16));
export function blend(a: number, b: number, w: number) {
  const f = (n: number) => Math.round(((a >> n) & 255) * (1 - w) + ((b >> n) & 255) * w);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}
export const skin = colors(
  'ffdfc5 f7d2b8 f7caad eab799 eeb487 d99c79 d5926b c5845c b67451 a56645 975937 83492f 754330 643829 522c25 402720',
);
export const hair = colors(
  '211c24 2d2423 181925 382827 492f26 553c31 6f422e 843d29 895839 976542 b58960 d4ac74 e9cc94 948887 afaaa6 dad8cf 634561 31505a',
);
// Coordinates are garment, trousers, trim, second layer. Keep complementary tones together.
const palettes = [
  '1c384e b5aba0 e6a953 ece8da',
  'e8ded1 304652 924233 70463c',
  'b24a35 25394c f7cf7a efdbc2',
  '1d706d 343341 ffc671 f9eed9',
  'd59537 293949 6c332f faf2d1',
  '708890 e1ccb5 79452c 273542',
  'ece4df 42374a ac465a 766078',
  '514f71 303447 ccb4a5 edd3bc',
  '497055 423735 c08238 e4d6b5',
  'bd6a69 3a4658 ffd79b f5ebdb',
  '3b638b 233b57 eac48a d2e1de',
  '784040 343040 eeb661 f5e5cd',
  'b6c5a5 4a6355 f4eaba 834537',
  'd2b892 64584b 753731 f5efe4',
  '268f9c 164657 f29e4a fbe9c2',
  'd87038 254457 61bab1 f4edc2',
  'f1dfb8 906140 238482 374651',
  '6381ad eae2cc 8a3930 243143',
  '456992 493f50 e4af57 9fc6ca',
  'eaad85 934346 436977 f8ead5',
  '832e46 382d39 edb856 e69e72',
  '423754 712e46 d8b675 e7cfc3',
  'ac503a 4f3b31 ecd48d f5e4cd',
  '24535b 303445 ead290 b2c9af',
].map(colors);
// Twelve collections of ten authored looks. Top / bottom / footwear / accessory / palette.
// Top 36–51 selects a one-piece, including long wraps and period-specific silhouettes.
const collections = [
  // everyday
  '0/0/0/0/5 1/5/1/2/2 3/2/2/6/3 6/7/9/16/4 10/3/0/7/10 12/9/5/10/6 15/4/6/9/12 18/14/3/11/9 22/13/1/18/13 28/8/10/3/16',
  // smart tailoring
  '9/1/4/1/0 10/3/5/8/5 11/6/6/11/7 24/2/4/13/1 25/17/7/16/6 26/7/4/17/0 13/9/5/21/11 14/15/6/24/7 36/13/7/10/10 37/15/5/3/9',
  // summer
  '0/20/12/5/14 2/21/8/12/16 4/11/0/22/15 5/22/9/14/9 6/12/1/20/3 7/18/12/6/12 8/20/13/15/19 38/14/8/23/17 39/16/9/2/16 17/21/13/28/4',
  // field and hiking
  '19/6/10/4/4 20/10/11/5/3 21/8/10/19/15 22/4/10/20/12 23/11/11/30/18 32/10/2/4/14 33/6/3/6/8 34/22/2/19/15 35/20/1/4/3 41/10/11/31/13',
  // waterfront and beach
  '2/21/8/14/14 5/22/9/22/16 8/20/13/12/15 0/22/12/29/19 4/23/8/23/3 17/21/13/15/18 38/12/9/15/19 40/14/12/14/14 39/18/8/6/9 3/20/13/28/16',
  // rainy or cold
  '27/2/10/5/3 28/4/11/18/4 29/5/10/19/2 30/9/15/9/0 31/7/14/26/13 12/16/14/25/9 15/8/10/9/12 16/3/15/28/11 19/10/11/4/15 21/6/11/25/18',
  // street culture
  '16/11/3/7/20 3/6/0/27/2 15/0/1/26/21 18/16/14/10/18 20/23/2/20/3 33/8/3/27/4 34/4/0/6/14 35/20/2/5/15 23/19/15/22/6 42/15/6/28/20',
  // service and crafts
  '6/3/5/8/1 9/7/4/13/0 10/4/5/11/3 24/2/6/1/5 23/8/11/30/8 32/20/11/4/16 43/3/5/20/3 44/10/11/31/4 45/4/4/9/11 46/1/4/17/7',
  // draped formal
  '47/13/8/2/22 48/16/9/16/21 49/12/8/3/20 50/18/9/23/23 51/17/8/0/11 45/13/5/1/21 46/15/5/2/22 47/14/9/16/20 48/15/8/9/23 51/13/5/24/7',
  // cyclists and runners
  '32/20/0/5/14 33/22/1/6/4 34/0/2/12/2 35/23/3/20/15 2/21/0/27/10 4/0/1/22/3 5/22/2/28/18 7/5/3/27/9 15/20/1/5/11 40/0/2/20/14',
  // lake and garden
  '6/9/5/15/12 7/14/6/10/19 8/17/9/11/6 12/12/5/14/10 13/16/6/2/13 14/18/7/23/17 17/13/9/22/16 37/15/6/3/9 39/12/8/15/1 42/14/5/16/11',
  // urban evenings
  '11/5/14/22/21 24/1/4/13/7 25/7/5/24/0 26/19/7/8/9 30/4/14/1/11 31/15/15/26/13 36/12/7/3/18 37/17/7/23/20 42/16/6/24/6 46/1/4/16/0',
];
export const templates = collections.flatMap((row) => row.split(' ').map((v) => v.split('/').map(Number)));
export type PersonAppearance = {
  seed: number;
  kind: string;
  frame: number;
  face: number;
  hair: number;
  dye: number;
  skin: number;
  top: number;
  bottom: number;
  shoe: number;
  accessory: number;
  colors: number[];
  look: number;
  build: number;
  shoulder: number;
  waist: number;
  leg: number;
};
const climates = [
  [0, 2, 5, 4, 3, 2, 4, 3],
  [0, 1, 10, 3, 5, 4, 2, 0],
  [0, 1, 2, 10, 10, 5, 0, 9],
  [5, 2, 2, 5, 1, 2, 4, 3],
  [1, 5, 4, 6, 11, 6, 0, 5],
];
const traditional = ['robe', 'sari', 'sariveil', 'kurta', 'shuka', 'kimono'];
export function dress(seed: number, kind: string, volume = 3, area = 0, action = 0, look?: number): PersonAppearance {
  const r = random(seed),
    pick = (n: number) => Math.floor(r() * n);
  const local = climates[volume - 1]?.[area] ?? 0;
  const group = traditional.includes(kind)
    ? 8
    : kind === 'farmer'
      ? 7
      : kind === 'hiker' || kind === 'photog' || kind === 'rafter'
        ? 3
        : kind.startsWith('beach')
          ? 4
          : action === 2 || action === 15
            ? 9
            : r() < 0.56
              ? local
              : [0, 1, 2, 6, 10, 11, local][pick(7)];
  const index = look ?? group * 10 + pick(10);
  let [top, bottom, shoe, accessory, pal] = templates[index];
  const long = traditional.indexOf(kind);
  if (long >= 0) top = [47, 48, 49, 50, 51, 45][long];
  if (kind === 'photog') accessory = 19;
  if (kind === 'hiker') accessory = 4;
  if (kind === 'farmer') accessory = 15;
  if (kind === 'rafter') accessory = 31;
  if (action === 15) {
    bottom = 20;
    accessory = 30;
  }
  const feminine = kind === 'woman' || kind === 'beach' || kind.startsWith('sari');
  if (!feminine && bottom >= 12 && bottom < 20 && long < 0) {
    bottom = pick(10);
    if (top >= 36) top = [9, 13, 21, 24, 28, 11][pick(6)];
  }
  const frame = pick(8),
    face = pick(12),
    style =
      pick(4) + 4 * (feminine ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 1][pick(11)] : [0, 1, 2, 3, 6, 8, 9, 10][pick(8)]);
  const tone = pick(16),
    dye = hair[pick(r() < 0.94 ? 16 : 18)];
  return {
    seed,
    kind,
    frame,
    face,
    hair: style,
    dye,
    skin: blend(skin[tone], skin[Math.min(15, tone + 1)], r() * 0.8),
    top,
    bottom,
    shoe,
    accessory,
    colors: palettes[pal].map((x) => blend(x, palettes[(pal + 1) % 24][pick(4)], 0.08 * r())),
    look: index,
    build: [0.9, 0.98, 1.06, 1.14, 1.22, 0.92, 1, 1.11][frame] + r() * 0.06,
    shoulder: [0.94, 1, 1.09, 1.05, 1.1, 0.98, 0.93, 1][frame] + r() * 0.05,
    waist: [0.91, 0.95, 1, 1.11, 1.24, 1.02, 0.87, 1.08][frame] + r() * 0.06,
    leg: 0.93 + r() * 0.14,
  };
}
