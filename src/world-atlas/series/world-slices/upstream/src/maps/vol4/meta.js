export const COUNTRIES = ['英国', '西班牙', '摩洛哥', '挪威', '阿联酋', '泰国', '印度尼西亚', '新西兰'];
export const MAP_META = { id: 'vol4', title: 'World Slices XL · 世界八景' };
export const CAVITIES = COUNTRIES.map((_, w) => ({
  w,
  face: w % 2 ? 'A' : 'B',
  x: [1400, 1400, 1510, 1510, 1580, 1580, 1490, 1490][w],
  y: -52,
  hw: 21,
  hh: 10,
  flatW: w === 3 ? 35 : 21,
  flatH: w === 3 ? 18 : 10,
  depth: 22,
  kind: [1, 3, 5, 6, 7].includes(w) ? 1 : 0,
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
