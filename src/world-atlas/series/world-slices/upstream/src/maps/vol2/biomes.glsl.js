// Map II per-country ground shading: 8 rich procedural splat channels per country + custom slope/strata rules.
export const BLOCKY = [0.68, 0.42, 0.48, 0.88, 0.78, 0.68, 0.46, 0.56];
export const WATER = [-9999, -9999, 1.2, -9999, -9999, 1.0, -9999, -9999];
export const rockScale = (w) => (w === 6 ? '0.68' : w === 0 ? '0.85' : w === 3 ? '0.92' : '1.0');
export const wallExtra = (w) => {
  if (w === 0) {
    // Vertical Guilin karst limestone fluting & dark mineral water streaks on sheer towers
    return /* glsl */ `
      float flute = smoothstep(0.35, 0.75, nz(vec2(uv.x*0.08 + uv.y*0.08, vW.y*0.012)));
      float karstStreak = smoothstep(0.50, 0.78, nz2(vec2((uv.x - uv.y)*0.19, vW.y*0.008)));
      side *= (0.78 + 0.36*flute) * (1.0 - karstStreak*0.32);
      sh += flute*0.35;
    `;
  }
  if (w === 5) {
    // Santorini layered volcanic caldera cliff: black basalt, iron-red scoria, white pumice bands
    return /* glsl */ `
      float sy = vW.y + (nz(uv*0.012) - 0.5)*14.0;
      float redBand = smoothstep(18.0, 26.0, sy) * (1.0 - smoothstep(44.0, 56.0, sy));
      float pumiceBand = smoothstep(74.0, 86.0, sy) * (1.0 - smoothstep(94.0, 106.0, sy));
      side = mix(side, vec3(0.26, 0.095, 0.068), redBand*0.72);
      side = mix(side, vec3(0.58, 0.54, 0.48), pumiceBand*0.58);
    `;
  }
  if (w === 6) {
    // Cappadocia Rose/Apricot/Cream stratified volcanic tuff beds
    return /* glsl */ `
      float sy = vW.y + (nz(uv*0.014) - 0.5)*12.0;
      float band = sin(sy*0.18)*0.5 + 0.5;
      float rose = smoothstep(0.55, 0.9, sin(sy*0.09 + 1.1)*0.5 + 0.5);
      side = mix(side, mix(vec3(0.52, 0.39, 0.27), vec3(0.68, 0.58, 0.46), band), 0.58);
      side = mix(side, vec3(0.56, 0.29, 0.21), rose*0.48);
    `;
  }
  return '';
};
export const shadeExtra = () => '';

export const BIOMES = [
  // 0 China: 0 grass, 1 forest, 2 karstRock, 3 mud, 4 soil, 5 flagstone, 6 gravel, 7 asphalt
  /* glsl */ `
  ADD(wa.x, grassM(uv, px, vec3(0.044,0.118,0.022), vec3(0.092,0.172,0.034), vec3(0.165,0.165,0.052)))
  ADD(wa.y, leafLitterM(uv, px, vec3(0.048,0.048,0.024), vec3(0.138,0.092,0.030), vec3(0.058,0.102,0.022)))
  ADD(wa.z, rockM(uv, px, vec3(0.135,0.140,0.132), vec3(0.295,0.292,0.276), 2.2))
  ADD(wa.w, mudM(uv, px, vec3(0.052,0.046,0.030), vec3(0.102,0.082,0.048), 0.68))
  ADD(wb.x, soilM(uv, px, vec3(0.140,0.086,0.044), vec3(0.255,0.170,0.092)))
  ADD(wb.y, flagstoneM(uv, px, vec3(0.165,0.172,0.178), vec3(0.270,0.275,0.272), vec2(1.05,0.70), 0.016))
  ADD(wb.z, pebbles(uv, px, vec3(0.18,0.175,0.155), vec3(0.14,0.145,0.135), vec3(0.36,0.345,0.305), 0.11, 0.74))
  ADD(wb.w, asphaltM(uv, px))
  vec3 rockA = vec3(0.118,0.125,0.118), rockB = vec3(0.310,0.305,0.285);
  float steepRock = smoothstep(0.22, 0.42, slope);
  `,
  // 1 France: 0 grass, 1 lavender, 2 vineyard, 3 limestone, 4 soil, 5 cobble, 6 gravel (Champ de Mars), 7 asphalt
  /* glsl */ `
  ADD(wa.x, grassM(uv, px, vec3(0.046,0.128,0.022), vec3(0.094,0.178,0.036), vec3(0.175,0.175,0.055)))
  if (wa.y > 0.004) {
    Mat m = fieldM(uv, px, vec3(0.22,0.165,0.105), vec3(0.195,0.064,0.365), normalize(vec2(0.86,0.51)), 1.55, 0.68);
    float f = lodFade(px, 0.5);
    m.alb *= 0.84 + 0.34*nz2(uv*0.95)*f;
    ADD(wa.y, m)
  }
  ADD(wa.z, fieldM(uv, px, vec3(0.21,0.150,0.090), vec3(0.064,0.142,0.022), normalize(vec2(-0.52,0.85)), 2.1, 0.60))
  ADD(wa.w, rockM(uv, px, vec3(0.38,0.34,0.26), vec3(0.54,0.49,0.39), 2.8))
  ADD(wb.x, soilM(uv, px, vec3(0.15,0.105,0.062), vec3(0.28,0.20,0.12)))
  ADD(wb.y, flagstoneM(uv, px, vec3(0.24,0.23,0.21), vec3(0.36,0.345,0.315), vec2(0.58,0.42), 0.018))
  ADD(wb.z, pebbles(uv, px, vec3(0.49,0.44,0.34), vec3(0.42,0.37,0.28), vec3(0.62,0.56,0.45), 0.07, 0.62))
  ADD(wb.w, asphaltM(uv, px))
  vec3 rockA = vec3(0.34,0.30,0.23), rockB = vec3(0.50,0.45,0.36);
  float steepRock = smoothstep(0.28, 0.48, slope);
  `,
  // 2 Italy: 0 grass, 1 tuscanSoil, 2 oliveField, 3 rock, 4 seaSand, 5 plazaStone, 6 gravel, 7 asphalt
  /* glsl */ `
  ADD(wa.x, grassM(uv, px, vec3(0.092,0.138,0.026), vec3(0.190,0.200,0.040), vec3(0.32,0.25,0.072)))
  ADD(wa.y, soilM(uv, px, vec3(0.23,0.125,0.062), vec3(0.38,0.230,0.118)))
  ADD(wa.z, fieldM(uv, px, vec3(0.25,0.160,0.082), vec3(0.128,0.180,0.042), normalize(vec2(0.75,0.66)), 1.85, 0.64))
  ADD(wa.w, rockM(uv, px, vec3(0.28,0.235,0.180), vec3(0.46,0.40,0.315), 2.4))
  ADD(wb.x, sandM(uv, px, vec3(0.32,0.27,0.19), vec3(0.42,0.36,0.25), 0.65, 0.018, vec2(0.4,0.9)))
  if (wb.y > 0.004) {
    Mat m = flagstoneM(uv, px, vec3(0.31,0.295,0.265), vec3(0.46,0.435,0.390), vec2(0.95,0.75), 0.014);
    // subtle Venetian Istrian-stone border stripes in plazas
    float band = smoothstep(0.92, 0.98, abs(sin(uv.x*0.32))) + smoothstep(0.92, 0.98, abs(sin(uv.y*0.32)));
    m.alb = mix(m.alb, vec3(0.58,0.56,0.52), clamp(band, 0.0, 1.0)*0.22);
    ADD(wb.y, m)
  }
  ADD(wb.z, pebbles(uv, px, vec3(0.38,0.33,0.25), vec3(0.30,0.26,0.19), vec3(0.52,0.46,0.36), 0.09, 0.65))
  ADD(wb.w, asphaltM(uv, px))
  vec3 rockA = vec3(0.26,0.22,0.17), rockB = vec3(0.45,0.39,0.31);
  float steepRock = smoothstep(0.28, 0.48, slope);
  `,
  // 3 Peru: 0 highlandGrass, 1 cloudForest, 2 granite, 3 terraceCrop, 4 dirtTrail, 5 incaStone, 6 scree, 7 mud
  /* glsl */ `
  ADD(wa.x, grassM(uv, px, vec3(0.046,0.140,0.020), vec3(0.105,0.198,0.032), vec3(0.19,0.188,0.052)))
  ADD(wa.y, leafLitterM(uv, px, vec3(0.045,0.048,0.020), vec3(0.125,0.085,0.025), vec3(0.045,0.108,0.020)))
  ADD(wa.z, rockM(uv, px, vec3(0.145,0.142,0.138), vec3(0.325,0.315,0.298), 2.4))
  ADD(wa.w, fieldM(uv, px, vec3(0.115,0.082,0.044), vec3(0.088,0.182,0.028), normalize(vec2(0.18,0.98)), 1.05, 0.74))
  ADD(wb.x, dustM(uv, px, vec3(0.24,0.175,0.110), vec3(0.37,0.275,0.175)))
  ADD(wb.y, flagstoneM(uv, px, vec3(0.24,0.235,0.220), vec3(0.36,0.350,0.330), vec2(0.85,0.68), 0.020))
  ADD(wb.z, pebbles(uv, px, vec3(0.18,0.17,0.16), vec3(0.12,0.115,0.11), vec3(0.33,0.31,0.29), 0.24, 0.72))
  ADD(wb.w, mudM(uv, px, vec3(0.095,0.072,0.042), vec3(0.180,0.135,0.080), 0.5))
  vec3 rockA = vec3(0.140,0.136,0.132), rockB = vec3(0.330,0.315,0.295);
  float steepRock = smoothstep(0.22, 0.40, slope);
  `,
  // 4 Switzerland: 0 alpineMeadow, 1 forest, 2 rock, 3 snow, 4 scree, 5 cobble, 6 gravel, 7 asphalt
  /* glsl */ `
  if (wa.x > 0.004) {
    Mat m = grassM(uv, px, vec3(0.042,0.138,0.020), vec3(0.092,0.205,0.032), vec3(0.16,0.19,0.048));
    // subtle alpine wildflower specks in summer meadow
    float fl = smoothstep(0.76, 0.88, nz2(uv*1.9))*lodFade(px, 0.25);
    m.alb = mix(m.alb, vec3(0.45,0.38,0.08), fl*0.35);
    ADD(wa.x, m)
  }
  ADD(wa.y, leafLitterM(uv, px, vec3(0.052,0.042,0.024), vec3(0.122,0.074,0.028), vec3(0.050,0.088,0.020)))
  ADD(wa.z, rockM(uv, px, vec3(0.110,0.115,0.126), vec3(0.275,0.275,0.290), 2.2))
  ADD(wa.w, snowM(uv, px))
  ADD(wb.x, pebbles(uv, px, vec3(0.16,0.16,0.17), vec3(0.10,0.10,0.11), vec3(0.30,0.30,0.31), 0.22, 0.72))
  ADD(wb.y, flagstoneM(uv, px, vec3(0.22,0.22,0.23), vec3(0.35,0.35,0.36), vec2(0.75,0.58), 0.016))
  ADD(wb.z, pebbles(uv, px, vec3(0.20,0.195,0.185), vec3(0.14,0.14,0.14), vec3(0.36,0.35,0.33), 0.10, 0.68))
  ADD(wb.w, asphaltM(uv, px))
  vec3 rockA = vec3(0.100,0.105,0.116), rockB = vec3(0.290,0.288,0.298);
  float steepRock = smoothstep(0.24, 0.44, slope)*(1.0 - wa.w*0.72);
  `,
  // 5 Greece: 0 dryGrass, 1 volcanicRock, 2 whiteStone, 3 beachSand, 4 terracottaSoil, 5 marblePave, 6 gravel, 7 asphalt
  /* glsl */ `
  ADD(wa.x, grassM(uv, px, vec3(0.145,0.145,0.042), vec3(0.255,0.225,0.075), vec3(0.36,0.27,0.11)))
  ADD(wa.y, rockM(uv, px, vec3(0.085,0.056,0.050), vec3(0.235,0.148,0.120), 2.0))
  ADD(wa.z, flagstoneM(uv, px, vec3(0.70,0.68,0.64), vec3(0.84,0.82,0.79), vec2(0.78,0.58), 0.012))
  ADD(wa.w, sandM(uv, px, vec3(0.48,0.40,0.27), vec3(0.58,0.50,0.35), 0.6, 0.016, vec2(0.3,0.95)))
  ADD(wb.x, soilM(uv, px, vec3(0.28,0.155,0.082), vec3(0.42,0.255,0.140)))
  if (wb.y > 0.004) { Mat m = flagstoneM(uv, px, vec3(0.68,0.64,0.56), vec3(0.80,0.76,0.68), vec2(1.15,0.88), 0.010); m.rough = 0.40; ADD(wb.y, m) }
  ADD(wb.z, pebbles(uv, px, vec3(0.28,0.24,0.19), vec3(0.16,0.13,0.11), vec3(0.48,0.43,0.36), 0.14, 0.65))
  ADD(wb.w, asphaltM(uv, px))
  vec3 rockA = vec3(0.100,0.065,0.056), rockB = vec3(0.280,0.190,0.155);
  float steepRock = smoothstep(0.28, 0.48, slope)*(1.0 - wa.z*0.7);
  `,
  // 6 Turkey: 0 steppeGrass, 1 tuff, 2 travertineWhite, 3 redEarth, 4 dustTrack, 5 stonePave, 6 scree, 7 asphalt
  /* glsl */ `
  ADD(wa.x, grassM(uv, px, vec3(0.25,0.200,0.062), vec3(0.39,0.295,0.102), vec3(0.42,0.28,0.11)))
  if (wa.y > 0.004) {
    Mat m = rockM(uv, px, vec3(0.52,0.38,0.26), vec3(0.68,0.55,0.41), 3.2, 0.4);
    float blush = smoothstep(0.42, 0.72, nz(uv*0.018));
    m.alb = mix(m.alb, vec3(0.62,0.36,0.25), blush*0.35);
    ADD(wa.y, m)
  }
  if (wa.z > 0.004) {
    Mat m = rockM(uv, px, vec3(0.79,0.79,0.77), vec3(0.92,0.92,0.90), 2.5, 0.22);
    m.rough = 0.36;
    ADD(wa.z, m)
  }
  ADD(wa.w, dustM(uv, px, vec3(0.36,0.175,0.095), vec3(0.50,0.275,0.155)))
  ADD(wb.x, dustM(uv, px, vec3(0.44,0.34,0.22), vec3(0.56,0.45,0.31)))
  ADD(wb.y, flagstoneM(uv, px, vec3(0.46,0.38,0.28), vec3(0.60,0.51,0.39), vec2(0.95,0.72), 0.014))
  ADD(wb.z, pebbles(uv, px, vec3(0.42,0.32,0.22), vec3(0.28,0.20,0.13), vec3(0.58,0.47,0.35), 0.16, 0.65))
  ADD(wb.w, asphaltM(uv, px))
  vec3 rockA = vec3(0.48,0.34,0.23), rockB = vec3(0.68,0.54,0.40);
  float steepRock = smoothstep(0.26, 0.46, slope)*(1.0 - wa.z*0.85);
  `,
  // 7 Mexico: 0 jungleFloor, 1 grass, 2 limestone, 3 redEarth, 4 agaveField, 5 plazaStone, 6 cenoteSand, 7 asphalt
  /* glsl */ `
  ADD(wa.x, leafLitterM(uv, px, vec3(0.044,0.046,0.018), vec3(0.132,0.082,0.026), vec3(0.040,0.098,0.016)))
  ADD(wa.y, grassM(uv, px, vec3(0.046,0.132,0.020), vec3(0.096,0.184,0.032), vec3(0.20,0.18,0.052)))
  ADD(wa.z, rockM(uv, px, vec3(0.42,0.375,0.285), vec3(0.58,0.525,0.415), 2.8))
  ADD(wa.w, dustM(uv, px, vec3(0.36,0.130,0.052), vec3(0.50,0.215,0.090)))
  ADD(wb.x, fieldM(uv, px, vec3(0.33,0.135,0.058), vec3(0.085,0.185,0.165), normalize(vec2(0.82,0.57)), 2.1, 0.58))
  ADD(wb.y, flagstoneM(uv, px, vec3(0.45,0.39,0.30), vec3(0.60,0.53,0.42), vec2(0.95,0.75), 0.015))
  ADD(wb.z, sandM(uv, px, vec3(0.52,0.46,0.34), vec3(0.64,0.58,0.44), 0.55, 0.015, vec2(0.6,0.8)))
  ADD(wb.w, asphaltM(uv, px))
  vec3 rockA = vec3(0.38,0.34,0.26), rockB = vec3(0.56,0.51,0.40);
  float steepRock = smoothstep(0.26, 0.46, slope);
  `,
];
