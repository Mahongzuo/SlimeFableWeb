import { BIOMES as B } from '../vol2/biomes.glsl.js';
export const BLOCKY = [0.27, 0.62, 0.34, 0.83, 0.24, 0.59, 0.55, 0.77],
  WATER = Array(8).fill(0);
export const rockScale = () => '1.0',
  wallExtra = () => '',
  shadeExtra = (i) =>
    i === 3 || i === 7
      ? `float snowBand=smoothstep(${i === 7 ? '136.' : '217.'},${i === 7 ? '204.' : '287.'},h+24.*(macroB-.5)+14.*nz(uv*.08))*smoothstep(.13,.56,N0.y);col=mix(col,shadeSurface(vW,N,V,vec3(.81,.87,.97),.72,0.,ao,sh),snowBand);`
      : '';
export const BIOMES = BLOCKY.map((_, i) =>
  B[0]
    .replace(
      /ADD\(wb\.x, soilM[^\n]+/,
      i === 2 || i === 4
        ? 'ADD(wb.x, sandM(uv,px,vec3(.43,.21,.08),vec3(.84,.57,.26),.61,.023,vec2(.85,.42)))'
        : 'ADD(wb.x, sandM(uv,px,vec3(.31,.24,.17),vec3(.57,.46,.31),.62,.018,vec2(.64,.77)))',
    )
    .replace(
      '0.165,0.172,0.178',
      [
        '0.18,0.18,0.19',
        '0.32,0.23,0.15',
        '0.39,0.17,0.08',
        '0.19,0.18,0.16',
        '0.39,0.35,0.29',
        '0.25,0.2,0.14',
        '0.18,0.15,0.12',
        '0.20,0.18,0.16',
      ][i],
    )
    .replace('0.36,0.345,0.305', '1.,1.,1.')
    .replace('0.18,0.175,0.155', '0.78,0.84,0.91')
    .replace('0.14,0.145,0.135', '0.71,0.79,0.91')
    .replace('0.140,0.086,0.044', i === 2 ? '0.46,0.19,0.055' : '0.51,0.35,0.19')
    .replace('0.255,0.170,0.092', i === 2 ? '0.76,0.43,0.14' : '0.78,0.57,0.33')
    .replace('0.22, 0.42, slope', '0.34, 0.72, slope'),
);
