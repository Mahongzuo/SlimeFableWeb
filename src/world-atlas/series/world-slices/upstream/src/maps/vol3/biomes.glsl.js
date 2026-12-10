import { BIOMES as II } from '../vol2/biomes.glsl.js';
// Shared eight surface channels, with paving and vegetation mixed by each city's field.
export const BIOMES = [
    ['0.21,0.19,0.17', '0.096,0.149,0.043', 0.49],
    ['0.20,0.20,0.19', '0.091,0.159,0.039', 0.46],
    ['0.25,0.22,0.18', '0.054,0.17,0.049', 0.59],
    ['0.145,0.157,0.163', '0.088,0.163,0.033', 0.64],
    ['0.19,0.20,0.19', '0.103,0.18,0.051', 0.66],
    ['0.18,0.17,0.15', '0.054,0.148,0.032', 0.74],
    ['0.158,0.15,0.14', '0.073,0.129,0.039', 0.48],
    ['0.24,0.25,0.25', '0.064,0.185,0.046', 0.63],
  ].map(([paving, grass, slope]) =>
    II[0]
      .replace('0.165,0.172,0.178', paving)
      .replace('0.092,0.172,0.034', grass)
      .replace('0.22, 0.42, slope', '0.31, ' + slope + ', slope'),
  ),
  BLOCKY = [0.4, 0.4, 0.35, 0.55, 0.5, 0.45, 0.82, 0.35],
  WATER = Array(8).fill(0);
export const rockScale = () => '1.0',
  wallExtra = () => '',
  shadeExtra = () => '';
