// Map II (8 Wonders): China, France, Italy, Peru, Switzerland, Greece, Turkey, Mexico.
export const MAP_META = {
  id: 'vol2',
  title: 'World Slices XL — Map II',
  loadLabel: 'shaping eight new worlds',
  switchHref: 'world-slices-xl.html',
  switchLabel: 'Map I · Classic 8',
};

export const COUNTRIES = ['China', 'France', 'Italy', 'Peru', 'Switzerland', 'Greece', 'Turkey', 'Mexico'];

export const CAVITIES = [
  { w: 0, face: 'A', x: 1120, y: -32, hw: 15, hh: 6.2, kind: 0, depth: 13 },      // Terracotta Warrior Pit
  { w: 1, face: 'B', x: 1180, y: -28, hw: 13, hh: 5.5, kind: 0, depth: 12 },      // Paris Catacombs
  { w: 2, face: 'A', x: 1120, y: -30, hw: 13, hh: 6.2, kind: 0, depth: 11 },      // Roman Aqueduct Cistern
  { w: 3, face: 'B', x: 1320, y: -42, hw: 12, hh: 5.8, kind: 0, depth: 11 },      // Inca Gold Vault
  { w: 4, face: 'B', x: 1280, y: -40, hw: 14, hh: 7.5, kind: 1, depth: 13 },      // Alpine Crystal Cavern
  { w: 5, face: 'A', x: 1080, y: -30, hw: 12.5, hh: 6.2, kind: 1, depth: 10 },    // Minoan Sea Grotto
  { w: 6, face: 'B', x: 1140, y: -36, hw: 14, hh: 11.5, kind: 0, depth: 12 },     // Derinkuyu Underground City
  { w: 7, face: 'B', x: 1380, y: -36, hw: 14.5, hh: 11, kind: 1, depth: 13 },     // Subterranean Cenote Cavern
];

export const UNDER_PALETTE = [
  [[0.180, 0.175, 0.165], [0.115, 0.105, 0.095], [0.055, 0.052, 0.050]],          // China: karst limestone
  [[0.360, 0.315, 0.225], [0.220, 0.190, 0.145], [0.095, 0.085, 0.075]],          // France: Lutetian limestone
  [[0.320, 0.265, 0.195], [0.185, 0.145, 0.110], [0.080, 0.068, 0.060]],          // Italy: travertine
  [[0.165, 0.145, 0.130], [0.105, 0.090, 0.085], [0.050, 0.046, 0.048]],          // Peru: Andean granite
  [[0.145, 0.150, 0.160], [0.085, 0.090, 0.098], [0.042, 0.045, 0.052]],          // Switzerland: Alpine gneiss
  [[0.110, 0.075, 0.068], [0.280, 0.260, 0.230], [0.060, 0.052, 0.055]],          // Greece: Santorini basalt & marble
  [[0.440, 0.335, 0.235], [0.290, 0.175, 0.115], [0.095, 0.072, 0.060]],          // Turkey: Cappadocian tuff
  [[0.390, 0.345, 0.250], [0.245, 0.165, 0.100], [0.090, 0.078, 0.068]],          // Mexico: Yucatan karst
];

export const DIKE_CONFIG = () => [-1e6, -22, 0, 0];
export const DRY_LEVELS = [0, 0, 0.1, 0, 0.25, 0.45, 0.65, 0.15];

export const GRASS_BIOMES = [
  { hs: 0.36, ws: 1.0, root: [0.025, 0.068, 0.012], tip: [0.135, 0.255, 0.042] },  // China: lush emerald
  { hs: 0.32, ws: 1.0, root: [0.036, 0.072, 0.014], tip: [0.170, 0.260, 0.050] },  // France: park & meadow
  { hs: 0.38, ws: 0.9, root: [0.072, 0.082, 0.018], tip: [0.290, 0.275, 0.065] },  // Italy: golden Tuscan grass
  { hs: 0.34, ws: 1.1, root: [0.028, 0.074, 0.014], tip: [0.155, 0.275, 0.046] },  // Peru: Andean green
  { hs: 0.30, ws: 1.0, root: [0.026, 0.078, 0.012], tip: [0.140, 0.300, 0.044] },  // Switzerland: vivid alpine meadow
  { hs: 0.28, ws: 0.8, root: [0.105, 0.090, 0.030], tip: [0.380, 0.315, 0.105] },  // Greece: dry Mediterranean scrub
  { hs: 0.32, ws: 0.75, root: [0.135, 0.095, 0.032], tip: [0.460, 0.335, 0.110] }, // Turkey: Anatolian steppe
  { hs: 0.42, ws: 1.35, root: [0.020, 0.064, 0.010], tip: [0.110, 0.245, 0.034] }, // Mexico: tropical undergrowth
];

export const SKIN_RANGES = [
  [0.02, 0.34], // China
  [0.00, 0.55], // France
  [0.06, 0.38], // Italy
  [0.20, 0.44], // Peru
  [0.00, 0.28], // Switzerland
  [0.08, 0.36], // Greece
  [0.12, 0.38], // Turkey
  [0.18, 0.44], // Mexico
];

export const BOUNCE_GLSL = /* glsl */ `
  // warm limestone & tuff bounce in deep valleys and cliff towns
  vec3 Dd = discFromWorld(P);
  float valley = smoothstep(25.0, -55.0, P.y)*smoothstep(180.0, 500.0, length(Dd.xz));
  col += diff*vec3(0.32,0.24,0.16)*valley*(0.45 + 0.55*ao);
`;
