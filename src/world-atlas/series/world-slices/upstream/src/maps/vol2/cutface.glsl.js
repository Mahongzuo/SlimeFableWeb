// Map II geological cross-sections for each country's cut faces.
export const STRATA = [
  // 0 China: red clay & loess -> grey Devonian karst limestone -> dark shale -> deep granite
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 11.0);
  if (d < 1.8 + nz(vec2(s*0.02, 0.2))*1.8) { r = grain(vec3(0.26,0.15,0.075), p, px, 0.45, 0.55); cobbles(r, p, px, 0.18, 0.25, vec3(0.18,0.11,0.06), vec3(0.36,0.24,0.14)); }
  else if (yy > -86.0) {
    r = grain(vec3(0.34,0.345,0.330), p, px, 1.1, 0.36);
    bedding(r, yy, px, 2.8, 0.28);
    cracks(r, p*vec2(1.0, 0.55), px, vec2(3.6, 5.2), 0.72);
    float vug = smoothstep(0.78, 0.86, nz(p*vec2(0.022, 0.045) + 0.4));
    r.alb *= 1.0 - vug*0.62; r.h -= vug*0.65;
    fossils(r, p, px, 5.2, 0.22, vec3(0.52,0.50,0.44));
  } else if (yy > -150.0) {
    r = grain(vec3(0.095,0.092,0.098), p, px, 0.85, 0.45);
    bedding(r, yy, px, 0.8, 0.42);
    cracks(r, p, px, vec2(4.2, 2.4), 0.65);
  } else {
    r = grain(vec3(0.14,0.125,0.12), p, px, 2.1, 0.75);
    cracks(r, p, px, vec2(10.0, 8.0), 0.95);
  }
  `,
  // 1 France: loam -> creamy Lutetian limestone quarry courses -> gypsum/marl -> pale chalk
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 9.0);
  if (d < 1.5 + nz(vec2(s*0.02, 0.4))*1.4) { r = grain(vec3(0.14,0.095,0.055), p, px, 0.4, 0.55); }
  else if (yy > -54.0) {
    r = grain(vec3(0.58,0.50,0.35), p, px, 1.0, 0.26);
    bedding(r, yy, px, 2.4, 0.26);
    cracks(r, p, px, vec2(4.5, 2.6), 0.55);
    fossils(r, p, px, 4.4, 0.34, vec3(0.74,0.68,0.54));
  } else if (yy > -98.0) {
    float band = fract(yy*0.14 + nz(vec2(s*0.008, 0.3))*1.2);
    vec3 c = band < 0.35 ? vec3(0.66,0.63,0.55) : band < 0.7 ? vec3(0.38,0.36,0.29) : vec3(0.52,0.46,0.34);
    r = grain(c, p, px, 0.9, 0.32);
    bedding(r, yy, px, 1.4, 0.30);
  } else if (yy > -170.0) {
    r = grain(vec3(0.68,0.66,0.60), p, px, 1.2, 0.22);
    bedding(r, yy, px, 4.0, 0.18);
    cobbles(r, p, px, 0.32, 0.14, vec3(0.06,0.06,0.07), vec3(0.16,0.15,0.14)); // flint nodules
  } else {
    r = grain(vec3(0.15,0.14,0.14), p, px, 2.2, 0.65);
    cracks(r, p, px, vec2(11.0, 8.0), 0.95);
  }
  `,
  // 2 Italy: Venetian lagoon silt + oak foundation pilings -> Adriatic clay -> travertine -> volcanic basement
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 10.0);
  if (vFace.y < 7.0 && d < 8.5) {
    r = grain(vec3(0.15,0.135,0.11), p, px, 0.5, 0.45);
    // Venetian submerged oak pilings driven into the silt
    if (s > 1320.0 && d > 0.6 && d < 7.2) {
      float pile = abs(fract(s/0.65) - 0.5)*2.0;
      float m = (1.0 - smoothstep(0.45, 0.65, pile))*lodFade(px, 0.35);
      r.alb = mix(r.alb, vec3(0.13,0.085,0.048)*(0.75 + 0.5*hash11(floor(s/0.65))), m*0.85);
      r.h += m*0.18;
    }
  } else if (d < 2.0) { r = grain(vec3(0.18,0.105,0.055), p, px, 0.4, 0.55); }
  else if (yy > -42.0) {
    r = grain(vec3(0.44,0.34,0.22), p, px, 0.85, 0.35);
    bedding(r, yy, px, 1.6, 0.28);
    cobbles(r, p, px, 0.35, 0.30, vec3(0.32,0.24,0.16), vec3(0.56,0.46,0.34));
  } else if (yy > -140.0) {
    r = grain(vec3(0.56,0.49,0.37), p, px, 1.2, 0.28);
    bedding(r, yy, px, 3.2, 0.26);
    cracks(r, p, px, vec2(5.5, 3.8), 0.55);
    fossils(r, p, px, 5.5, 0.22, vec3(0.72,0.64,0.50));
  } else {
    r = grain(vec3(0.12,0.105,0.10), p, px, 2.2, 0.7);
    cracks(r, p, px, vec2(10.0, 8.0), 0.95);
  }
  `,
  // 3 Peru: Andean humus -> pale granite batholith -> quartz-gold ore veins -> dark metamorphic core
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 14.0);
  if (d < 1.3) { r = grain(vec3(0.062,0.045,0.024), p, px, 0.35, 0.65); }
  else if (yy > -125.0) {
    r = grain(vec3(0.28,0.27,0.255), p, px, 1.2, 0.72);
    cracks(r, p, px, vec2(6.5, 8.5), 0.78);
    cracks(r, p, px, vec2(2.2, 2.8), 0.32);
    // shimmering quartz & gold-bearing veins
    float v = 1.0 - smoothstep(0.008, 0.036, abs(nz(p*vec2(0.0085, 0.015) + vec2(0.2, 0.5)) - 0.5));
    float gold = smoothstep(0.55, 0.80, nz2(p*0.18));
    r.alb = mix(r.alb, mix(vec3(0.78,0.76,0.70), vec3(0.95,0.68,0.16), gold), v*0.85);
    r.rough = mix(r.rough, 0.22, v*gold*0.85);
    r.h += v*0.16;
  } else {
    r = grain(vec3(0.082,0.078,0.088), p, px, 1.8, 0.75);
    cracks(r, p, px, vec2(9.0, 7.0), 0.95);
    bedding(r, yy + s*0.22, px, 6.0, 0.35);
  }
  `,
  // 4 Switzerland: alpine turf -> glacial moraine cobbles -> folded Alpine gneiss & limestone nappes
  /* glsl */ `
  vec2 p = vec2(s, y);
  float fold = y + sin(s*0.0055)*26.0 + (nz(p*0.004) - 0.5)*18.0;
  if (d < 0.8) { r = grain(vec3(0.06,0.085,0.025), p, px, 0.3, 0.7); }
  else if (d < 6.5 + nz(vec2(s*0.02, 0.5))*4.0) {
    r = grain(vec3(0.24,0.235,0.23), p, px, 0.6, 0.5);
    cobbles(r, p, px, 0.55, 0.72, vec3(0.14,0.145,0.155), vec3(0.42,0.41,0.39));
  } else {
    float band = fract(fold*0.032);
    vec3 c = band < 0.32 ? vec3(0.32,0.325,0.34) : band < 0.65 ? vec3(0.14,0.145,0.165) : vec3(0.22,0.225,0.235);
    r = grain(c, p, px, 1.3, 0.62);
    bedding(r, fold, px, 3.8, 0.34);
    cracks(r, p, px, vec2(6.5, 5.0), 0.82);
  }
  `,
  // 5 Greece: white Thera pumice -> dark crimson-black Santorini scoria -> pale Greek marble
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 9.0);
  if (d < 4.5 + nz(vec2(s*0.015, 0.3))*3.0) {
    r = grain(vec3(0.68,0.65,0.58), p, px, 0.65, 0.35);
    bedding(r, yy, px, 1.1, 0.22);
  } else if (yy > -58.0) {
    float q = fract(yy*0.09 + nz(vec2(s*0.008, 0.6))*1.1);
    vec3 c = q < 0.4 ? vec3(0.19,0.068,0.048) : q < 0.75 ? vec3(0.055,0.048,0.050) : vec3(0.11,0.062,0.052);
    r = grain(c, p, px, 0.9, 0.65);
    cracks(r, p, px, vec2(3.4, 2.8), 0.75);
    cobbles(r, p, px, 0.35, 0.35, vec3(0.04,0.035,0.038), vec3(0.26,0.10,0.06));
  } else if (yy > -155.0) {
    r = grain(vec3(0.62,0.60,0.56), p, px, 1.3, 0.28);
    float vein = 1.0 - smoothstep(0.02, 0.09, abs(nz(p*vec2(0.011, 0.018)) - 0.5));
    r.alb = mix(r.alb, vec3(0.32,0.34,0.38), vein*0.55);
    bedding(r, yy, px, 5.2, 0.2);
    cracks(r, p, px, vec2(8.0, 6.0), 0.55);
  } else {
    r = grain(vec3(0.14,0.13,0.14), p, px, 2.3, 0.65);
    cracks(r, p, px, vec2(11.0, 8.0), 0.95);
  }
  `,
  // 6 Turkey: Cappadocian cream-pink ignimbrite tuff -> pumice -> red claystone -> dark basalt
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 12.0);
  if (d < 1.2) { r = grain(vec3(0.36,0.24,0.14), p, px, 0.4, 0.45); }
  else if (yy > -74.0) {
    float q = fract(yy*0.055 + nz(vec2(s*0.006, 0.2))*0.8);
    vec3 c = q < 0.35 ? vec3(0.68,0.56,0.42) : q < 0.65 ? vec3(0.60,0.42,0.32) : vec3(0.74,0.66,0.54);
    r = grain(c, p, px, 1.0, 0.30);
    bedding(r, yy, px, 3.6, 0.24);
    crossBeds(r, p, px, 6.0, 0.85, 0.18);
  } else if (yy > -135.0) {
    r = grain(vec3(0.38,0.155,0.088), p, px, 1.1, 0.38);
    bedding(r, yy, px, 2.2, 0.34);
    cracks(r, p, px, vec2(5.0, 4.0), 0.6);
  } else {
    r = grain(vec3(0.075,0.068,0.070), p, px, 2.0, 0.65);
    cracks(r, p, px, vec2(9.0, 7.0), 0.95);
  }
  `,
  // 7 Mexico: jungle soil -> porous Yucatan karst limestone with dissolution tubes & fossils -> dark bedrock
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 9.0);
  if (d < 1.4) { r = grain(vec3(0.11,0.065,0.032), p, px, 0.35, 0.65); }
  else if (yy > -96.0) {
    r = grain(vec3(0.58,0.525,0.415), p, px, 0.95, 0.32);
    bedding(r, yy, px, 2.6, 0.26);
    cracks(r, p, px, vec2(4.5, 3.2), 0.55);
    fossils(r, p, px, 4.0, 0.34, vec3(0.76,0.70,0.56));
    // horizontal karst water conduits
    float tube = smoothstep(0.77, 0.85, nz(p*vec2(0.014, 0.055) + 0.7));
    r.alb *= 1.0 - tube*0.58; r.h -= tube*0.7;
  } else if (yy > -160.0) {
    r = grain(vec3(0.36,0.28,0.20), p, px, 1.3, 0.35);
    bedding(r, yy, px, 4.5, 0.28);
    cracks(r, p, px, vec2(7.0, 6.0), 0.7);
  } else {
    r = grain(vec3(0.12,0.105,0.10), p, px, 2.3, 0.7);
    cracks(r, p, px, vec2(11.0, 8.0), 0.95);
  }
  `,
];

export const cutExtra = (w) => (w === 4 ? /* glsl */ `
  // Switzerland: alpine glacier blue ice in section beneath snowfields
  {
    float snow = texture(uSplatA, vec2(vFace.z, vFace.w)/4480.0 + 0.5).a;
    float iceT = smoothstep(0.25, 0.75, snow)*(20.0 + 14.0*nz(vec2(s*0.008, 0.4)));
    if (d < iceT) {
      vec3 ice = mix(vec3(0.06,0.26,0.44), vec3(0.45,0.72,0.86), smoothstep(iceT*0.85, 0.0, d));
      vec3 cr = cellEdge(p*vec2(0.18, 0.07) + (nz2(p*0.05)-0.5)*1.2);
      ice = mix(ice, vec3(0.02,0.12,0.30), (1.0 - smoothstep(0.01, 0.07, cr.x))*0.75);
      r.alb = ice; r.rough = 0.14; r.h = (nz2(p*0.2)-0.5)*0.3;
      emis += ice*vec3(0.08,0.20,0.34)*0.45;
    }
  }` : '');
