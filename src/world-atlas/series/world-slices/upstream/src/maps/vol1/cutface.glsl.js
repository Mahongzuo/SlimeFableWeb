// Map I cut-face geological strata and special cross-section shaders.
export const STRATA = [
  // 0 Japan
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 8.0);
  if (d < 1.4 + nz(vec2(s*0.02, 0.1))*1.2) { r = grain(vec3(0.048,0.032,0.020), p, px, 0.5, 0.7); cobbles(r, p, px, 0.22, 0.3, vec3(0.08,0.06,0.05), vec3(0.16,0.13,0.10)); }
  else if (yy > -26.0) {
    float q = fract(yy*0.19 + nz(vec2(s*0.006, 0.7))*1.4);
    vec3 c = q < 0.22 ? vec3(0.020,0.018,0.018) : q < 0.40 ? vec3(0.26,0.20,0.14) : q < 0.66 ? vec3(0.052,0.040,0.035) : q < 0.78 ? vec3(0.155,0.060,0.035) : vec3(0.080,0.065,0.052);
    r = grain(c, p, px, 0.55, 0.65);
    cobbles(r, p, px, 0.3, q < 0.40 && q > 0.22 ? 0.6 : 0.22, c*1.5, vec3(0.30,0.25,0.18));
    bedding(r, yy, px, 1.15, 0.30);
  } else if (yy > -64.0) {
    float warm = smoothstep(0.38, 0.66, nz(p*0.021 + 0.7));
    r = grain(mix(vec3(0.070,0.064,0.068), vec3(0.120,0.082,0.062), warm), p, px, 1.0, 0.55);
    float col = s/2.1 + (nz2(p*0.05) - 0.5)*1.5 + (nz2(p*0.23) - 0.5)*0.24;
    float j = abs(fract(col) - 0.5)*2.0;
    float fade = lodFade(px, 1.0);
    float joint = smoothstep(0.88, 0.99, j);
    float seg = y/(2.3 + 2.6*hash11(floor(col)*3.1)) + hash11(floor(col))*7.0 + (nz2(p*0.19) - 0.5)*0.5;
    float cj = smoothstep(0.09, 0.0, fract(seg))*lodFade(px, 0.5);
    r.alb *= 1.0 - max(joint, cj)*0.5*fade;
    r.alb *= 1.0 + (hash12(vec2(floor(col), floor(seg))) - 0.5)*0.55*fade;
    r.h += (1.0 - j*j)*0.30*fade - max(joint, cj)*0.16 + (hash12(vec2(floor(col), floor(seg))) - 0.5)*0.22*fade;
    vec2 vc = cellPattern(p*2.4);
    float ves = smoothstep(0.26, 0.12, vc.x)*step(0.74, vc.y)*lodFade(px, 0.22)*smoothstep(0.4, 0.65, nz2(p*0.09));
    r.alb *= 1.0 - ves*0.55; r.h -= ves*0.07;
    float parting = smoothstep(0.05, 0.0, abs(fract(yy/13.0 + nz(vec2(s*0.005, 0.4))*0.3) - 0.5))*smoothstep(0.3, 0.6, nz(vec2(s*0.017, 0.8)));
    r.alb = mix(r.alb, vec3(0.15,0.065,0.04), parting*0.7);
    cracks(r, p*vec2(1.0, 0.55), px, vec2(2.0, 1.6), 0.4);
  } else if (yy > -108.0) { r = grain(vec3(0.20,0.16,0.115), p, px, 1.3, 0.45); bedding(r, yy, px, 3.2, 0.28); cobbles(r, p, px, 0.7, 0.22, vec3(0.09,0.08,0.075), vec3(0.30,0.24,0.17)); }
  else if (yy > -170.0) { float band = fract(yy*0.045 + nz(vec2(s*0.003,0.2))); r = grain(band < 0.5 ? vec3(0.075,0.045,0.040) : vec3(0.040,0.036,0.038), p, px, 1.7, 0.5); cracks(r, p, px, vec2(5.0, 3.2), 0.9); cobbles(r, p, px, 1.4, 0.12, vec3(0.05), vec3(0.12,0.07,0.05)); }
  else { r = grain(vec3(0.050,0.046,0.050), p, px, 2.6, 0.5); cracks(r, p, px, vec2(11.0, 8.0), 1.0); bedding(r, yy, px, 12.0, 0.25); }
  `,
  // 1 Egypt
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 13.0);
  if (d < 2.6 + nz(vec2(s*0.013, 0.4))*3.0) { r = grain(vec3(0.56,0.375,0.180), p, px, 0.4, 0.28); crossBeds(r, p, px, 1.4, 0.16, 0.2); }
  else if (yy > -20.0) { r = grain(vec3(0.47,0.310,0.150), p, px, 0.9, 0.30); crossBeds(r, p, px, 3.4, 0.42, 0.26); bedding(r, yy, px, 4.2, 0.2); }
  else if (yy > -66.0) {
    r = grain(vec3(0.60,0.505,0.340), p, px, 1.1, 0.26); bedding(r, yy, px, 3.1, 0.22); cracks(r, p, px, vec2(4.4, 2.8), 0.55);
    cobbles(r, p, px, 0.16, 0.26, vec3(0.52,0.42,0.28), vec3(0.70,0.62,0.45));
    fossils(r, p, px, 5.0, 0.30, vec3(0.74,0.66,0.48));
  } else if (yy > -86.0) { r = grain(vec3(0.185,0.150,0.105), p, px, 0.8, 0.35); bedding(r, yy, px, 0.55, 0.42); }
  else if (yy > -150.0) { r = grain(vec3(0.41,0.170,0.082), p, px, 1.5, 0.32); crossBeds(r, p, px, 7.0, 0.9, 0.24); bedding(r, yy, px, 9.0, 0.28); cracks(r, p, px, vec2(7.0, 12.0), 0.55); }
  else { r = grain(vec3(0.235,0.130,0.110), p, px, 1.6, 0.85); cracks(r, p, px, vec2(9.0, 7.0), 0.85); cobbles(r, p, px, 0.5, 0.45, vec3(0.05,0.045,0.045), vec3(0.45,0.30,0.25)); }
  `,
  // 2 Iceland
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 10.0);
  if (d < 0.45) { r = grain(vec3(0.10,0.13,0.022), p, px, 0.25, 0.8); }
  else if (d < 3.4 + nz(vec2(s*0.021, 0.9))*2.0) {
    float q = fract(d*0.9 + nz(vec2(s*0.04, 0.2))*0.7);
    r = grain(q < 0.18 ? vec3(0.34,0.29,0.21) : q < 0.55 ? vec3(0.014,0.013,0.014) : vec3(0.085,0.055,0.032), p, px, 0.35, 0.5);
    bedding(r, d, px, 0.24, 0.3);
  } else {
    float flow = floor(yy/19.0);
    float f = fract(yy/19.0);
    vec3 base = mix(vec3(0.040,0.041,0.046), vec3(0.075,0.070,0.068), hash11(flow*5.3));
    r = grain(base, p, px, 1.0, 0.55);
    if (f < 0.12) { r = grain(vec3(0.17,0.060,0.032), p, px, 0.8, 0.6); cobbles(r, p, px, 0.55, 0.65, vec3(0.07,0.03,0.022), vec3(0.24,0.10,0.05)); }
    else if (f < 0.80) {
      float w = mix(1.6, 3.4, hash11(flow*11.0));
      float col = s/w + (nz2(p*0.07) - 0.5)*0.55 + flow*0.37;
      float j = abs(fract(col) - 0.5)*2.0;
      float fade = lodFade(px, w*0.45);
      float joint = smoothstep(0.88, 0.99, j);
      float facet = fract(col) < 0.33 ? 0.72 : fract(col) < 0.67 ? 1.12 : 0.9;
      r.alb *= mix(1.0, facet, fade) * (1.0 - joint*0.65*fade);
      r.alb *= 1.0 + (hash11(floor(col)) - 0.5)*0.28*fade;
      r.h += (1.0 - j*j)*0.75*fade - joint*0.3*fade;
      float cross = fract(y/(w*1.7) + hash11(floor(col))*7.0);
      float cj = smoothstep(0.05, 0.0, cross)*fade;
      r.alb *= 1.0 - cj*0.4; r.h -= cj*0.12;
    } else { cracks(r, p, px, vec2(1.9, 1.4), 0.85); }
  }
  `,
  // 3 Brazil
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 22.0);
  if (vFace.y < -3.0 && d < 15.0 + nz(vec2(s*0.021, 0.2))*9.0) {
    r = grain(vec3(0.35,0.29,0.20), p, px, 0.8, 0.6);
    bedding(r, yy, px, 2.6, 0.16);
    fossils(r, p, px, 1.5, 0.5, vec3(0.66,0.56,0.42));
    fossils(r, p, px, 4.6, 0.32, vec3(0.52,0.30,0.20));
    cracks(r, p, px, vec2(3.2, 2.1), 0.45);
  }
  else if (d < 1.1) { r = grain(vec3(0.052,0.032,0.018), p, px, 0.35, 0.7); }
  else if (d < 9.0 + nz(vec2(s*0.011, 0.6))*7.0) { r = grain(vec3(0.37,0.095,0.030), p, px, 0.6, 0.35); cobbles(r, p, px, 0.18, 0.28, vec3(0.19,0.055,0.025), vec3(0.45,0.18,0.07)); }
  else if (d < 24.0 + nz(vec2(s*0.019, 0.8))*12.0) { r = grain(vec3(0.46,0.240,0.095), p, px, 0.9, 0.35); bedding(r, yy, px, 2.0, 0.2); cobbles(r, p, px, 1.5, 0.28, vec3(0.20,0.17,0.15), vec3(0.34,0.30,0.26)); }
  else if (yy > -190.0) {
    float band = nz(vec2(s*0.0042 + yy*0.0021, yy*0.021 + s*0.0016)) + (nz2(p*0.031)-0.5)*0.35;
    float q = fract(band*7.0);
    r = grain(q < 0.3 ? vec3(0.38,0.30,0.26) : q < 0.55 ? vec3(0.090,0.080,0.078) : vec3(0.245,0.195,0.175), p, px, 1.1, 0.75);
    cracks(r, p, px, vec2(12.0, 8.0), 0.75); cracks(r, p, px, vec2(2.7, 2.2), 0.3);
  } else { r = grain(vec3(0.090,0.072,0.068), p, px, 2.4, 0.65); cracks(r, p, px, vec2(14.0, 10.0), 1.0); }
  `,
  // 4 United States
  /* glsl */ `
  vec2 p = vec2(s, y);
  vec3 c = canyonStrata(y, p, px);
  float yy = y + (nz(p*0.0021) - 0.5)*5.0 + (nz2(p*0.011) - 0.5)*1.6;
  r = grain(c, p, px, 1.0, 0.30);
  if (d < 1.3) { r = grain(vec3(0.27,0.150,0.075), p, px, 0.4, 0.45); cobbles(r, p, px, 0.2, 0.35, vec3(0.30,0.22,0.15), vec3(0.50,0.40,0.28)); }
  else if (yy > 27.0) { bedding(r, yy, px, 1.7, 0.18); cracks(r, p, px, vec2(2.6, 3.4), 0.6); fossils(r, p, px, 3.6, 0.36, vec3(0.68,0.60,0.44)); cobbles(r, p, px, 0.28, 0.12, c*0.7, vec3(0.7,0.62,0.46)); }
  else if (yy > 17.0) { bedding(r, yy, px, 0.9, 0.30); cracks(r, p, px, vec2(2.2, 1.6), 0.45); fossils(r, p, px, 4.6, 0.22, vec3(0.62,0.50,0.32)); }
  else if (yy > -11.0) { crossBeds(r, p, px, 6.5, 0.65, 0.26); cracks(r, p, px, vec2(8.0, 16.0), 0.5);
    float tx = s/1.15; float lane = floor((yy + 4.0)/9.0);
    if (abs(yy + 4.0 - lane*9.0 - 4.5 - (fract(tx*0.5) < 0.5 ? 0.35 : -0.35) - sin(s*0.06)*1.3) < 0.55 && hash11(lane*3.1 + floor(s/40.0)) > 0.4) {
      vec2 q = vec2(fract(tx) - 0.5, (fract((yy - sin(s*0.06)*1.3)*1.35) - 0.5));
      float pad = smoothstep(0.22, 0.14, length(q*vec2(1.0,1.3)));
      float toes = smoothstep(0.07, 0.03, min(min(length(q - vec2(0.28, 0.13)), length(q - vec2(0.31, 0.0))), length(q - vec2(0.28, -0.13))));
      float m = max(pad, toes)*lodFade(px, 0.4); r.alb *= 1.0 - m*0.5; r.h -= m*0.12; } }
  else if (yy > -31.0) { bedding(r, yy, px, 0.5, 0.4); fossils(r, p, px, 6.0, 0.12, vec3(0.45,0.24,0.15)); }
  else if (yy > -63.0) { crossBeds(r, p, px, 4.0, 0.55, 0.18); bedding(r, yy, px, 3.4, 0.4); cracks(r, p, px, vec2(3.0, 4.0), 0.45); }
  else if (yy > -122.0) { cracks(r, p, px, vec2(9.0, 19.0), 0.75); cracks(r, p, px, vec2(2.4, 2.0), 0.25); fossils(r, p, px, 5.4, 0.26, vec3(0.62,0.33,0.22));
    float cave = smoothstep(0.80, 0.86, nz(p*vec2(0.017, 0.027) + 0.3)); r.alb *= 1.0 - cave*0.55; r.h -= cave*0.8; }
  else if (yy > -151.0) { bedding(r, yy, px, 0.62, 0.35); fossils(r, p, px, 4.0, 0.2, vec3(0.34,0.31,0.19)); }
  else if (yy > -178.0) { crossBeds(r, p, px, 3.0, 0.4, 0.24); bedding(r, yy, px, 2.1, 0.3); cobbles(r, p, px, 0.35, 0.25, vec3(0.12,0.07,0.04), vec3(0.33,0.20,0.11)); }
  else {
    float fol = fract((s*0.35 + y)*0.11 + (nz(p*0.014) - 0.5)*4.0);
    r = grain(fol < 0.55 ? vec3(0.036,0.033,0.040) : vec3(0.075,0.062,0.064), p, px, 0.9, 0.8);
    float vein = 1.0 - smoothstep(0.015, 0.05, abs(nz(p*vec2(0.009, 0.013) + vec2(0.0, 0.5)) - 0.5));
    r.alb = mix(r.alb, vec3(0.43,0.23,0.18), vein*0.9); r.h += vein*0.2;
    r.rough = 0.6; cracks(r, p, px, vec2(2.2, 6.0), 0.5);
  }
  `,
  // 5 India
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 8.0);
  if (d < 0.9) { r = grain(vec3(0.095,0.060,0.030), p, px, 0.3, 0.6); }
  else if (yy > -48.0) {
    float k = (yy + 60.0)*0.16 + nz(vec2(s*0.008, 0.3))*1.6;
    float id = hash11(floor(k)*9.1);
    vec3 c = id < 0.28 ? vec3(0.30,0.185,0.090) : id < 0.50 ? vec3(0.44,0.320,0.170) : id < 0.68 ? vec3(0.185,0.105,0.055) : id < 0.84 ? vec3(0.36,0.245,0.140) : vec3(0.22,0.170,0.115);
    r = grain(c, p, px, 0.55, 0.35);
    bedding(r, yy, px, 0.7, 0.24);
    if (id > 0.84) cobbles(r, p, px, 0.5, 0.72, vec3(0.20,0.17,0.13), vec3(0.48,0.38,0.25));
    else cobbles(r, p, px, 0.14, 0.16, vec3(0.52,0.46,0.32), vec3(0.62,0.56,0.42));
    if (id > 0.68 && id <= 0.84) crossBeds(r, p, px, 1.8, 0.22, 0.2);
  } else if (yy > -160.0) { r = grain(vec3(0.34,0.095,0.050), p, px, 1.2, 0.30); crossBeds(r, p, px, 5.0, 0.7, 0.22); bedding(r, yy, px, 7.0, 0.32); cracks(r, p, px, vec2(9.0, 11.0), 0.6); fossils(r, p, px, 9.0, 0.12, vec3(0.52,0.28,0.17)); }
  else { r = grain(vec3(0.11,0.095,0.085), p, px, 2.0, 0.6); cracks(r, p, px, vec2(11.0, 8.0), 0.9); }
  `,
  // 6 Australia
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 12.0);
  if (d < 7.0 + nz(vec2(s*0.01, 0.5))*5.0) { r = grain(vec3(0.43,0.100,0.026), p, px, 0.45, 0.30); cobbles(r, p, px, 0.12, 0.24, vec3(0.12,0.035,0.020), vec3(0.50,0.18,0.06)); }
  else if (d < 17.0 + nz(vec2(s*0.022, 0.1))*8.0) { r = grain(vec3(0.19,0.055,0.028), p, px, 0.7, 0.45); cobbles(r, p, px, 0.55, 0.7, vec3(0.055,0.025,0.022), vec3(0.30,0.095,0.040)); r.rough = 0.62; }
  else if (yy > -92.0) { r = grain(vec3(0.56,0.330,0.130), p, px, 1.2, 0.30); crossBeds(r, p, px, 5.5, 0.5, 0.30); bedding(r, yy, px, 6.0, 0.28); cracks(r, p, px, vec2(8.0, 13.0), 0.55);
    float iron = 1.0 - smoothstep(0.02, 0.08, abs(nz(p*vec2(0.007, 0.034)) - 0.55)); r.alb = mix(r.alb, vec3(0.20,0.050,0.025), iron*0.75); }
  else if (yy > -99.0) { r = grain(vec3(0.012,0.011,0.012), p, px, 0.5, 0.5); cracks(r, p, px, vec2(0.8, 0.5), 0.6); r.rough = 0.45; }
  else if (yy > -160.0) { r = grain(vec3(0.135,0.115,0.100), p, px, 0.8, 0.35); bedding(r, yy, px, 0.8, 0.38); fossils(r, p, px, 7.0, 0.2, vec3(0.30,0.27,0.22)); }
  else { r = grain(vec3(0.17,0.085,0.070), p, px, 2.2, 0.7); cracks(r, p, px, vec2(10.0, 8.0), 0.9); }
  `,
  // 7 Kenya
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 14.0);
  if (d < 0.8) { r = grain(vec3(0.105,0.055,0.024), p, px, 0.3, 0.6); }
  else if (d < 7.5 + nz(vec2(s*0.014, 0.2))*4.0) { r = grain(vec3(0.40,0.100,0.032), p, px, 0.5, 0.34); cobbles(r, p, px, 0.11, 0.3, vec3(0.16,0.045,0.022), vec3(0.48,0.17,0.06)); }
  else if (d < 14.0 + nz(vec2(s*0.019, 0.7))*5.0) { r = grain(vec3(0.30,0.145,0.060), p, px, 0.6, 0.4); cobbles(r, p, px, 0.4, 0.72, vec3(0.13,0.055,0.028), vec3(0.40,0.20,0.09)); }
  else if (yy > -52.0) { r = grain(vec3(0.36,0.265,0.165), p, px, 1.0, 0.35); bedding(r, yy, px, 2.3, 0.28); cobbles(r, p, px, 0.8, 0.25, vec3(0.16,0.12,0.09), vec3(0.50,0.40,0.28)); }
  else if (yy > -150.0) { r = grain(vec3(0.060,0.050,0.048), p, px, 1.2, 0.55);
    float f = lodFade(px, 0.35); vec2 c = cellPattern(p*1.7); float ves = smoothstep(0.24, 0.12, c.x)*step(0.68, c.y)*f; r.alb *= 1.0 - ves*0.6; r.h -= ves*0.09;
    cracks(r, p*vec2(1.0, 0.4), px, vec2(2.6, 2.0), 0.7); bedding(r, yy, px, 17.0, 0.3); }
  else { r = grain(vec3(0.075,0.062,0.060), p, px, 2.5, 0.6); cracks(r, p, px, vec2(11.0, 8.0), 1.0); }
  `,
];

export const cutExtra = (w) => (w === 2 ? /* glsl */ `
  {
    float snow = texture(uSplatB, vec2(vFace.z, vFace.w)/4480.0 + 0.5).r;
    float iceT = smoothstep(0.15, 0.7, snow)*(26.0 + 20.0*nz(vec2(s*0.006, 0.2)));
    if (d < iceT) {
      float layer = fract(y*0.21 + (nz(p*0.011) - 0.5)*5.0);
      vec3 ice = mix(vec3(0.045,0.20,0.36), vec3(0.36,0.62,0.76), smoothstep(iceT*0.85, 0.0, d));
      ice *= 0.82 + 0.34*smoothstep(0.0, 0.5, layer)*smoothstep(1.0, 0.5, layer);
      float dirty = smoothstep(0.93, 0.98, fract(y*0.083 + (nz(p*0.007)-0.5)*3.0));
      ice = mix(ice, vec3(0.05,0.045,0.04), dirty*0.8);
      vec3 cr = cellEdge(p*vec2(0.19, 0.06) + (nz2(p*0.05)-0.5)*1.4);
      ice = mix(ice, vec3(0.012,0.09,0.24), (1.0 - smoothstep(0.01, 0.07, cr.x))*0.8);
      vec2 bub = cellPattern(p*2.2);
      ice += vec3(0.25,0.35,0.4)*smoothstep(0.16, 0.06, bub.x)*step(0.72, bub.y)*lodFade(px, 0.2);
      r.alb = ice; r.rough = 0.12; r.h = (nz2(p*0.2)-0.5)*0.35 - (1.0 - smoothstep(0.01, 0.07, cr.x))*0.3;
      emis += ice*vec3(0.10,0.22,0.34)*0.55;
    }
    float wx = s - uDike.x - (nz(vec2(y*0.0071, 0.4)) - 0.5)*70.0 - (nz2(vec2(y*0.037, 0.9)) - 0.5)*11.0;
    float widthD = mix(0.6, 9.0, smoothstep(uDike.y, uDike.y - 220.0, y));
    float dk = abs(wx) - widthD;
    float sill = abs(y + 96.0 - (s - uDike.x)*0.11 - (nz(vec2(s*0.019, 0.1)) - 0.5)*16.0) - 1.3;
    sill = max(sill, abs(s - uDike.x - 48.0) - 52.0);
    float sill2 = abs(y + 188.0 + (s - uDike.x)*0.18 - (nz(vec2(s*0.013, 0.6)) - 0.5)*22.0) - 2.2;
    sill2 = max(sill2, abs(s - uDike.x + 66.0) - 70.0);
    float all = min(min(dk, sill), sill2);
    float under = step(y, uDike.y);
    float core = (1.0 - smoothstep(-0.6, 0.5, all))*under;
    float halo = exp(-max(all, 0.0)*0.22)*under*smoothstep(uDike.y + 2.0, uDike.y - 14.0, y);
    float flow = texture(uNoise, vec2(s*0.061, y*0.012 - uTime*0.031)).r;
    float crust = texture(uNoise, vec2(s*0.17, y*0.045 - uTime*0.052)).a;
    vec3 magma = mix(vec3(5.2,0.75,0.06), vec3(11.0,4.6,0.7), smoothstep(0.45, 0.75, flow));
    magma *= 0.35 + 0.95*smoothstep(0.1, 0.55, crust);
    emis += magma*core + vec3(1.5,0.22,0.02)*halo*(1.0 - core)*0.55;
    r.alb = mix(r.alb, vec3(0.02), core);
  }` : '');
