// Map I (Classic 8): global metadata, cavities, underside palettes, grass, skin ranges, and bounce light.
export const MAP_META = {
  id: 'vol1',
  title: 'World Slices XL',
  loadLabel: 'shaping eight worlds',
  switchHref: 'world-slices-xl-vol2.html',
  switchLabel: 'Map II · 8 Wonders',
};

export const COUNTRIES = ['Japan', 'Egypt', 'Iceland', 'Brazil', 'United States', 'India', 'Australia', 'Kenya'];

export const CAVITIES = [
  { w: 0, face: 'A', x: 880, y: -34, hw: 14, hh: 8.4, kind: 1, depth: 14 },
  { w: 1, face: 'B', x: 1138, y: -26, hw: 12.5, hh: 5.2, kind: 0, depth: 11 },
  { w: 2, face: 'A', x: 1150, y: -36, hw: 14, hh: 6, kind: 1, depth: 10 },
  { w: 4, face: 'B', x: 1262, y: -86, hw: 11, hh: 6.5, kind: 2, depth: 0 },
  { w: 5, face: 'B', x: 1452, y: -15, hw: 14, hh: 13, kind: 0, depth: 12 },
  { w: 7, face: 'B', x: 1004, y: -13.5, hw: 6.6, hh: 3.4, kind: 1, depth: 7, flatW: 9.5, flatH: 5.4 },
];

export const UNDER_PALETTE = [
  [[0.075, 0.058, 0.052], [0.135, 0.100, 0.075], [0.045, 0.040, 0.042]],
  [[0.330, 0.210, 0.115], [0.250, 0.120, 0.065], [0.140, 0.095, 0.080]],
  [[0.045, 0.045, 0.050], [0.090, 0.062, 0.048], [0.035, 0.032, 0.036]],
  [[0.235, 0.185, 0.160], [0.150, 0.115, 0.100], [0.080, 0.065, 0.062]],
  [[0.255, 0.120, 0.060], [0.145, 0.085, 0.055], [0.055, 0.045, 0.048]],
  [[0.250, 0.110, 0.065], [0.185, 0.130, 0.085], [0.095, 0.075, 0.065]],
  [[0.320, 0.130, 0.055], [0.170, 0.095, 0.065], [0.120, 0.070, 0.058]],
  [[0.235, 0.135, 0.080], [0.095, 0.070, 0.060], [0.060, 0.048, 0.046]],
];

export const DIKE_CONFIG = (w) => [w === 2 ? 1420 : -1e6, -22, 1, 0];
export const DRY_LEVELS = [0, 0.65, 0.5, 0, 0.65, 0, 0.65, 0];

export const GRASS_BIOMES = [
  { hs: 0.36, ws: 1.0, root: [0.030, 0.062, 0.008], tip: [0.150, 0.250, 0.040] },
  { hs: 0.40, ws: 1.0, root: [0.045, 0.075, 0.010], tip: [0.220, 0.270, 0.045] },
  { hs: 0.22, ws: 1.1, root: [0.042, 0.062, 0.010], tip: [0.230, 0.230, 0.055] },
  { hs: 0.38, ws: 1.5, root: [0.016, 0.060, 0.007], tip: [0.095, 0.240, 0.028] },
  { hs: 0.30, ws: 0.8, root: [0.085, 0.085, 0.030], tip: [0.360, 0.310, 0.130] },
  { hs: 0.24, ws: 1.0, root: [0.032, 0.070, 0.008], tip: [0.160, 0.280, 0.040] },
  { hs: 0.42, ws: 0.7, root: [0.150, 0.095, 0.028], tip: [0.560, 0.390, 0.130] },
  { hs: 0.66, ws: 0.8, root: [0.150, 0.092, 0.016], tip: [0.640, 0.430, 0.100] },
];

export const SKIN_RANGES = [
  [0.00, 0.38],
  [0.20, 0.40],
  [0.00, 0.22],
  [0.00, 0.90],
  [0.00, 0.90],
  [0.25, 0.42],
  [0.00, 0.55],
  [0.62, 0.38],
];

export const BOUNCE_GLSL = /* glsl */ `
  // inside the Grand Canyon the sunlit walls throw warm light into their own shade
  vec3 Dd = discFromWorld(P);
  float canyon = smoothstep(34.0, -70.0, P.y)*step(abs(Dd.x), Dd.z*0.416)*step(250.0, Dd.z);
  col += diff*vec3(0.58,0.315,0.172)*canyon*(0.45 + 0.55*ao);
  // the Icelandic fall faces away from the sun: its spray and pool throw cool light back up the cliff
  float gorge = smoothstep(1160.0, 1178.0, Dd.x)*(1.0 - smoothstep(1200.0, 1250.0, Dd.x))*(1.0 - smoothstep(90.0, 240.0, abs(Dd.z + 62.0)))*step(P.y, 90.0);
  col += diff*vec3(0.52,0.58,0.70)*gorge*(0.5 + 0.5*ao)*(0.42 + 0.58*max(N.x, 0.0));
`;
