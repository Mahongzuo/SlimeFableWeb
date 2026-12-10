import { UNDER_PALETTE } from './meta.js';
export const cutExtra = () => '';
export const STRATA = UNDER_PALETTE.map(
  ([a, b, c], i) =>
    `
 vec2 p=vec2(s,y);
 float h=wavy(y,s,${8 + i}.0)+${i * 2}.0*sin(s*0.015);
 vec3 col=h>-${60 + i * 7}.0?vec3(${a}):h>-230.?vec3(${b}):vec3(${c});
 r=grain(col,p,px,1.1,.5);
 bedding(r,h,px,${(1 + i * 0.45).toFixed(2)},.36);
 cracks(r,p,px,vec2(4.2,3.7),.63);
 if(d<3.) cobbles(r,p,px,.18,.25,vec3(.15,.09,.05),vec3(.32,.22,.13));
`,
);
