export const COUNTRIES = '纽约 芝加哥 迈阿密 新奥尔良 拉斯维加斯 洛杉矶 旧金山 西雅图'.split(' ');
export const MAP_META = { id: 'vol5', title: 'World Slices XL · 美国八城' };
export const CAVITIES = COUNTRIES.map((_, w) => ({
  w,
  face: 'A',
  x: 2510,
  y: -35,
  hw: 26,
  hh: 10,
  flatW: 26,
  flatH: 10,
  depth: 26,
  kind: 0,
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
