export const COUNTRIES = ['北京', '上海', '广州', '南京', '济南', '杭州', '重庆', '深圳'];
export const MAP_META = { id: 'vol3', title: 'World Slices XL · 中国八城' };
export const CAVITIES = COUNTRIES.map((_, w) => ({
  w,
  face: w % 2 ? 'A' : 'B',
  x: [1320, 1340, 1510, 1490, 1440, 1460, 1560, 1580][w],
  y: -32,
  hw: 18,
  hh: 8,
  depth: 18,
  kind: [4, 5, 7].includes(w) ? 1 : 0,
}));
export const UNDER_PALETTE = [
  [0.35, 0.21, 0.12],
  [0.23, 0.2, 0.16],
  [0.42, 0.21, 0.14],
  [0.31, 0.26, 0.22],
  [0.32, 0.36, 0.32],
  [0.34, 0.29, 0.22],
  [0.46, 0.22, 0.12],
  [0.32, 0.31, 0.29],
].map((c) => [c, c.map((x) => x * 0.55), c.map((x) => x * 0.27)]);
export const DIKE_CONFIG = () => [-1e6, -22, 0, 0],
  DRY_LEVELS = Array(8).fill(0);
export const GRASS_BIOMES = COUNTRIES.map((_, i) => ({
  hs: i === 5 ? 0.44 : 0.31,
  ws: 1,
  root: [0.024, 0.061, 0.012],
  tip: [i < 2 ? 0.21 : 0.14, 0.28, 0.049],
}));
export const SKIN_RANGES = COUNTRIES.map(() => [0.08, 0.44]);
export const BOUNCE_GLSL = '';
