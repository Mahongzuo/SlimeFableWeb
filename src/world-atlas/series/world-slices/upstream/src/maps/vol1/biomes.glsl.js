// Map I per-country ground shading definitions.
const CANYON_WALL = /* glsl */ `
    {
      vec2 rd = sectorDir(vDisc);
      float along = dot(vDisc, rd) + 0.55*dot(vDisc, vec2(-rd.y, rd.x));
      float yy = vW.y + (nz(vDisc*0.0021) - 0.5)*5.0 + (nz2(vDisc*0.011) - 0.5)*1.6;
      float rib = nz(vec2(along*0.0043, yy*0.0009 + 0.2)), rib2 = nz2(vec2(along*0.0135 + 0.3, yy*0.0030));
      float fine = lodFade(px, 6.0);
      side *= 1.0 + (rib - 0.5)*0.5 + (rib2 - 0.5)*0.36*fine;
      sh += (rib - 0.5)*4.6 + (rib2 - 0.5)*2.0*fine;
      vec2 led = bedding(vec2(along*0.34, vW.y + 3.0), px, 8.5);
      side *= mix(1.0, led.x, 0.8);
      sh += led.y*0.5;
      float foot = yy > 17.0 ? yy - 17.0 : yy > -11.0 ? yy + 11.0 : yy > -31.0 ? yy + 31.0 : yy > -63.0 ? yy + 63.0
        : yy > -122.0 ? yy + 122.0 : yy > -151.0 ? yy + 151.0 : yy + 190.0;
      float apron = 0.6 + 7.0*smoothstep(0.40, 0.72, nz(vec2(along*0.0062 + 0.6, floor(yy*0.02)*0.17)))
        + (nz2(vec2(along*0.031, yy*0.004)) - 0.5)*3.0;
      float scree = smoothstep(apron, apron*0.25, foot + (nz2(vec2(along, yy)*0.06) - 0.5)*3.4);
      vec2 q = vec2(along, yy*1.5)*0.85 + (vec2(nz(vec2(along, yy)*0.05), nz2(vec2(along, yy)*0.05)) - 0.5)*1.6;
      float block = smoothstep(0.52, 0.22, cellPattern(q).x + (nz2(q*0.37) - 0.5)*0.5);
      float shade = smoothstep(0.52, 0.22, cellPattern(q + vec2(0.0, 0.22)).x + (nz2(q*0.37) - 0.5)*0.5);
      float bf = lodFade(px, 1.1);
      vec3 rubble = mix(rockA, vec3(0.36,0.22,0.13), 0.34)*(0.70 + 0.60*nz2(vec2(along, yy*1.6)*0.09));
      rubble *= 1.0 + ((block - 0.35)*0.34 - max(shade - block, 0.0)*0.55)*bf;
      float bush = smoothstep(0.36, 0.14, cellPattern(vec2(along, yy*1.3)*0.36).x)*smoothstep(0.52, 0.66, nz2(vec2(along, yy)*0.031));
      rubble = mix(rubble, vec3(0.050,0.070,0.030)*(0.6 + 0.8*nz2(vec2(along, yy)*0.9)), bush*lodFade(px, 2.4));
      side = mix(side, rubble, scree*0.8);
      sh = mix(sh, block*0.42*bf + bush*0.3 + foot*0.12, scree*0.7);
      float tongue = smoothstep(0.56, 0.75, nz(vec2(along*0.041 + 0.7, yy*0.0032)))*smoothstep(0.46, 0.68, nz2(vec2(along*0.006, yy*0.004 + 0.9)));
      tongue *= 0.45 + 0.9*nz2(vec2(along*0.16, yy*0.02));
      side = mix(side, side*vec3(0.44,0.36,0.37), clamp(tongue, 0.0, 1.0)*(1.0 - scree)*0.72);
    }`;

export const BLOCKY = [0.55, 0.75, 0.35, 0.0, 1.0, 0.5, 0.0, 0.65];
export const WATER = [-9999, -9999, 2.0, 0.6, -9999, -9999, 0.8, -9999];
export const rockScale = (biome) => (biome === 4 ? '0.35' : '1.0');
export const wallExtra = (biome) => (biome === 4 ? CANYON_WALL : '');
export const shadeExtra = (biome) => (biome === 4
  ? 'col += acc.alb*vec3(0.85,0.40,0.17)*smoothstep(38.0, -90.0, vW.y)*(0.45 + 0.35*max(dot(N0.xz, -uSunDir.xz), 0.0))*0.55;'
  : '');

export const BIOMES = [
  // 0 Japan
  /* glsl */ `
  ADD(wa.x, grassM(uv, px, vec3(0.058,0.115,0.024), vec3(0.100,0.160,0.034), vec3(0.17,0.165,0.060)))
  ADD(wa.y, leafLitterM(uv, px, vec3(0.062,0.052,0.030), vec3(0.17,0.085,0.030), vec3(0.075,0.095,0.026)))
  ADD(wa.z, rockM(uv, px, vec3(0.062,0.050,0.048), vec3(0.150,0.115,0.100), 2.6))
  ADD(wa.w, snowM(uv, px))
  ADD(wb.x, soilM(uv, px, vec3(0.115,0.080,0.048), vec3(0.230,0.170,0.105)))
  ADD(wb.y, mudM(uv, px, vec3(0.052,0.046,0.030), vec3(0.095,0.076,0.044), 0.7))
  ADD(wb.z, pebbles(uv, px, vec3(0.165,0.150,0.130), vec3(0.16,0.15,0.14), vec3(0.34,0.31,0.27), 0.09, 0.75))
  ADD(wb.w, asphaltM(uv, px))
  vec3 rockA = vec3(0.095,0.090,0.082), rockB = vec3(0.215,0.200,0.175);
  float steepRock = smoothstep(0.24, 0.42, slope)*(1.0 - wa.w*0.8);
  `,
  // 1 Egypt
  /* glsl */ `
  ADD(wa.x, sandM(uv, px, vec3(0.56,0.360,0.165), vec3(0.66,0.455,0.230), 0.55, 0.012, vec2(0.82,0.57)))
  if (wa.y > 0.004) {
    Mat m = rockM(uv, px, vec3(0.47,0.318,0.152), vec3(0.59,0.425,0.218), 4.2, 0.3);
    m.h *= 0.6;
    float drift = smoothstep(0.36, 0.60, nz(uv*0.031) + (nz2(uv*0.13)-0.5)*0.3);
    Mat s = sandM(uv, px, vec3(0.55,0.358,0.164), vec3(0.65,0.450,0.228), 0.34, 0.009, vec2(0.82,0.57));
    m.alb = mix(m.alb, s.alb, drift); m.h = mix(m.h*0.5, s.h, drift); m.rough = mix(m.rough, s.rough, drift);
    ADD(wa.y, m)
  }
  ADD(wa.z, soilM(uv, px, vec3(0.072,0.048,0.026), vec3(0.165,0.112,0.062)))
  ADD(wa.w, fieldM(uv, px, vec3(0.085,0.058,0.032), vec3(0.085,0.165,0.022), normalize(vec2(0.9,0.44)), 0.8, 0.72))
  ADD(wb.x, dustM(uv, px, vec3(0.30,0.205,0.115), vec3(0.44,0.320,0.185)))
  ADD(wb.y, mudM(uv, px, vec3(0.085,0.060,0.032), vec3(0.165,0.120,0.062), 0.45))
  ADD(wb.z, grassM(uv, px, vec3(0.078,0.135,0.020), vec3(0.135,0.190,0.032), vec3(0.28,0.22,0.08)))
  ADD(wb.w, flagstoneM(uv, px, vec3(0.38,0.30,0.185), vec3(0.50,0.40,0.26), vec2(1.7,1.1), 0.025))
  vec3 rockA = vec3(0.38,0.270,0.150), rockB = vec3(0.56,0.440,0.270);
  float steepRock = smoothstep(0.26, 0.46, slope);
  `,
  // 2 Iceland
  /* glsl */ `
  if (wa.x > 0.004) {
    Mat m = grassM(uv, px, vec3(0.098,0.128,0.022), vec3(0.175,0.185,0.040), vec3(0.165,0.140,0.058));
    vec2 c = cellPattern(uv*1.35);
    float f = lodFade(px, 0.45);
    float cush = smoothstep(0.75, 0.15, c.x);
    m.alb *= mix(1.0, 0.62 + 0.62*cush + (c.y-0.5)*0.3, f);
    m.h += cush*0.11*f;
    ADD(wa.x, m)
  }
  ADD(wa.y, grassM(uv, px, vec3(0.055,0.105,0.022), vec3(0.115,0.160,0.030), vec3(0.22,0.175,0.070)))
  if (wa.z > 0.004) {
    Mat m = sandM(uv, px, vec3(0.032,0.031,0.034), vec3(0.055,0.052,0.054), 0.5, 0.020, vec2(0.45,0.89));
    Mat p = pebbles(uv, px, m.alb, vec3(0.02,0.02,0.025), vec3(0.11,0.105,0.10), 0.12, 0.2);
    m.alb = p.alb; m.h += p.h*0.5; m.rough = 0.72;
    ADD(wa.z, m)
  }
  ADD(wa.w, rockM(uv, px, vec3(0.062,0.062,0.062), vec3(0.165,0.150,0.128), 1.4))
  ADD(wb.x, snowM(uv, px))
  ADD(wb.y, rockM(uv, px, vec3(0.020,0.018,0.018), vec3(0.070,0.056,0.046), 0.55))
  ADD(wb.z, pebbles(uv, px, vec3(0.10,0.095,0.088), vec3(0.055,0.055,0.058), vec3(0.25,0.235,0.215), 0.10, 0.65))
  ADD(wb.w, soilM(uv, px, vec3(0.070,0.050,0.032), vec3(0.150,0.108,0.068)))
  vec3 rockA = vec3(0.058,0.058,0.058), rockB = vec3(0.172,0.150,0.122);
  float steepRock = smoothstep(0.30, 0.50, slope)*(1.0 - wb.x*0.85);
  `,
  // 3 Brazil
  /* glsl */ `
  ADD(wa.x, leafLitterM(uv, px, vec3(0.050,0.048,0.022), vec3(0.145,0.085,0.030), vec3(0.045,0.095,0.018)))
  ADD(wa.y, grassM(uv, px, vec3(0.052,0.125,0.020), vec3(0.100,0.175,0.028), vec3(0.18,0.165,0.050)))
  if (wa.z > 0.004) {
    Mat m = sandM(uv, px, vec3(0.65,0.50,0.30), vec3(0.74,0.59,0.38), 0.85, 0.014, vec2(0.15,0.99));
    float f = lodFade(px, 0.2);
    vec2 c = cellPattern(uv*2.7);
    float print = smoothstep(0.34, 0.12, c.x)*step(0.62, c.y)*f;
    m.h -= print*0.028; m.alb *= 1.0 - print*0.08;
    ADD(wa.z, m)
  }
  ADD(wa.w, rockM(uv, px, vec3(0.165,0.135,0.118), vec3(0.315,0.265,0.220), 3.6))
  ADD(wb.x, soilM(uv, px, vec3(0.135,0.062,0.028), vec3(0.290,0.145,0.062)))
  ADD(wb.y, flagstoneM(uv, px, vec3(0.27,0.255,0.235), vec3(0.37,0.35,0.32), vec2(0.9,0.9), 0.012))
  if (wb.z > 0.004) {
    Mat m = sandM(uv, px, vec3(0.34,0.30,0.20), vec3(0.46,0.40,0.26), 0.7, 0.03, vec2(0.3,0.95));
    float patchA = smoothstep(0.55, 0.72, nz(uv*0.043));
    float patchB = smoothstep(0.58, 0.74, nz2(uv*0.067 + 0.4));
    vec2 c = cellPattern(uv*1.1);
    m.alb = mix(m.alb, mix(vec3(0.36,0.11,0.10), vec3(0.40,0.27,0.07), c.y)*(0.55+0.9*(1.0-c.x)), patchA*0.9);
    m.alb = mix(m.alb, mix(vec3(0.10,0.18,0.12), vec3(0.20,0.10,0.24), c.y)*(0.6+0.8*(1.0-c.x)), patchB*0.85);
    m.h += (patchA + patchB)*(1.0-c.x)*0.25;
    ADD(wb.z, m)
  }
  ADD(wb.w, asphaltM(uv, px))
  vec3 rockA = vec3(0.135,0.110,0.100), rockB = vec3(0.330,0.275,0.230);
  float steepRock = smoothstep(0.36, 0.60, slope)*(1.0 - wa.x*0.55);
  `,
  // 4 United States
  /* glsl */ `
  vec3 strata = canyonStrata(vW.y, uv, px);
  ADD(wa.x, dustM(uv, px, vec3(0.30,0.165,0.085), vec3(0.44,0.275,0.145)))
  if (wa.y > 0.004) {
    Mat m = dustM(uv, px, vec3(0.28,0.170,0.090), vec3(0.40,0.270,0.140));
    vec2 c = cellPattern(uv*0.9);
    float tuft = smoothstep(0.42, 0.14, c.x + (nz2(uv*1.3)-0.5)*0.35)*step(0.5, c.y);
    float f = lodFade(px, 0.5);
    m.alb = mix(m.alb, vec3(0.115,0.140,0.070)*(0.6+0.8*nz2(uv*2.1)), mix(0.25, tuft, f));
    m.h += tuft*0.09*f;
    ADD(wa.y, m)
  }
  if (wa.z > 0.004) {
    Mat m = rockM(uv, px, strata*0.80, strata*1.16, 1.9);
    m.alb = mix(m.alb, strata*1.1 + 0.015, smoothstep(0.55, 0.72, nz(uv*0.09))*(1.0 - slope));
    ADD(wa.z, m)
  }
  ADD(wa.w, sandM(uv, px, vec3(0.40,0.255,0.140), vec3(0.50,0.340,0.195), 0.45, 0.022, vec2(0.9,0.2)))
  ADD(wb.x, dustM(uv, px, mix(strata, vec3(0.42,0.270,0.150), 0.55)*0.92, mix(strata, vec3(0.52,0.350,0.210), 0.55)*1.04))
  ADD(wb.y, asphaltM(uv, px))
  ADD(wb.z, pebbles(uv, px, strata*0.85, strata*0.62, strata*1.4, 0.62, 0.7))
  ADD(wb.w, rockM(uv, px, strata*0.28, strata*0.52, 1.1))
  vec3 rockA = strata*0.78, rockB = strata*1.18;
  float steepRock = smoothstep(0.17, 0.34, slope);
  vec3 gN = normalize(cross(dFdx(vW), dFdy(vW)));
  gN *= sign(gN.y + 1e-4);
  N0 = normalize(mix(N0, gN, smoothstep(0.06, 0.26, N0.y - gN.y)));
  steepRock = max(steepRock, smoothstep(0.17, 0.34, 1.0 - N0.y));
  `,
  // 5 India
  /* glsl */ `
  if (wa.x > 0.004) {
    Mat m = grassM(uv, px, vec3(0.050,0.130,0.020), vec3(0.078,0.168,0.028), vec3(0.14,0.165,0.040));
    float stripe = step(0.5, fract(uv.x*0.21 + uv.y*0.015));
    m.alb *= 0.93 + 0.14*stripe*lodFade(px, 2.0);
    ADD(wa.x, m)
  }
  ADD(wa.y, dustM(uv, px, vec3(0.255,0.175,0.100), vec3(0.380,0.270,0.155)))
  if (wa.z > 0.004) {
    float idn = hash12(floor((uv + vec2(nz(uv*0.002)*30.0))/vec2(44.0,36.0)));
    vec3 crop = idn < 0.3 ? vec3(0.50,0.38,0.012) : idn < 0.6 ? vec3(0.095,0.175,0.025) : vec3(0.36,0.27,0.085);
    ADD(wa.z, fieldM(uv, px, vec3(0.175,0.105,0.052), crop, idn < 0.5 ? vec2(1.0,0.0) : vec2(0.0,1.0), 0.9, idn < 0.62 ? 0.82 : 0.55))
  }
  ADD(wa.w, mudM(uv, px, vec3(0.105,0.078,0.042), vec3(0.205,0.155,0.085), 0.35))
  ADD(wb.x, flagstoneM(uv, px, vec3(0.44,0.36,0.255), vec3(0.55,0.46,0.34), vec2(1.2,0.8), 0.016))
  ADD(wb.y, flagstoneM(uv, px, vec3(0.31,0.105,0.062), vec3(0.42,0.165,0.095), vec2(1.1,1.1), 0.014))
  if (wb.z > 0.004) { Mat m = flagstoneM(uv, px, vec3(0.66,0.63,0.56), vec3(0.76,0.73,0.67), vec2(0.8,0.8), 0.008); m.rough = 0.35; ADD(wb.z, m) }
  ADD(wb.w, asphaltM(uv, px))
  if (wb.w > 0.004) acc.alb = mix(acc.alb, vec3(0.24,0.17,0.10), wb.w*smoothstep(0.35,0.7,nz(uv*0.11))*0.65);
  vec3 rockA = vec3(0.22,0.155,0.095), rockB = vec3(0.40,0.300,0.190);
  float steepRock = smoothstep(0.30, 0.52, slope);
  `,
  // 6 Australia
  /* glsl */ `
  ADD(wa.x, sandM(uv, px, vec3(0.38,0.092,0.026), vec3(0.50,0.150,0.040), 0.38, 0.018, vec2(0.96,0.28)))
  ADD(wa.y, rockM(uv, px, vec3(0.255,0.065,0.026), vec3(0.450,0.150,0.055), 2.2))
  if (wa.z > 0.004) {
    Mat m = sandM(uv, px, vec3(0.36,0.100,0.030), vec3(0.46,0.150,0.045), 0.38, 0.012, vec2(0.96,0.28));
    float tuft = smoothstep(0.46, 0.66, nz2(uv*0.31) + (texture(uNoise, uv*1.7).b - 0.5)*0.5);
    m.alb = mix(m.alb, vec3(0.34,0.265,0.095)*(0.65+0.7*texture(uNoise, uv*3.1).b), tuft);
    m.h += tuft*0.08;
    ADD(wa.z, m)
  }
  ADD(wa.w, flagstoneM(uv, px, vec3(0.235,0.215,0.195), vec3(0.335,0.305,0.270), vec2(1.1,0.75), 0.012))
  ADD(wb.x, asphaltM(uv, px))
  ADD(wb.y, sandM(uv, px, vec3(0.30,0.235,0.140), vec3(0.40,0.320,0.200), 0.55, 0.02, vec2(0.4,0.9)))
  ADD(wb.z, grassM(uv, px, vec3(0.052,0.118,0.022), vec3(0.092,0.158,0.030), vec3(0.20,0.17,0.060)))
  ADD(wb.w, pebbles(uv, px, vec3(0.30,0.085,0.028), vec3(0.085,0.032,0.022), vec3(0.24,0.08,0.035), 0.15, 0.7))
  vec3 rockA = vec3(0.245,0.060,0.024), rockB = vec3(0.440,0.145,0.052);
  float steepRock = smoothstep(0.30, 0.52, slope);
  `,
  // 7 Kenya
  /* glsl */ `
  if (wa.x > 0.004) {
    Mat m = grassM(uv, px, vec3(0.43,0.270,0.060), vec3(0.54,0.360,0.092), vec3(0.34,0.185,0.048));
    float bare = smoothstep(0.62, 0.80, nz2(uv*0.047));
    Mat s = dustM(uv, px, vec3(0.26,0.135,0.062), vec3(0.36,0.210,0.095));
    m.alb = mix(m.alb, s.alb, bare); m.h = mix(m.h, s.h, bare);
    ADD(wa.x, m)
  }
  ADD(wa.y, dustM(uv, px, vec3(0.34,0.120,0.045), vec3(0.46,0.200,0.075)))
  ADD(wa.z, rockM(uv, px, vec3(0.150,0.105,0.075), vec3(0.330,0.255,0.180), 1.7))
  ADD(wa.w, mudM(uv, px, vec3(0.135,0.072,0.032), vec3(0.265,0.150,0.062), 0.45))
  ADD(wb.x, grassM(uv, px, vec3(0.110,0.150,0.024), vec3(0.220,0.230,0.045), vec3(0.34,0.24,0.07)))
  ADD(wb.y, sandM(uv, px, vec3(0.42,0.26,0.12), vec3(0.52,0.34,0.17), 0.45, 0.018, vec2(0.7,0.7)))
  ADD(wb.z, dustM(uv, px, vec3(0.35,0.180,0.080), vec3(0.50,0.290,0.140)))
  ADD(wb.w, soilM(uv, px, vec3(0.082,0.048,0.026), vec3(0.170,0.100,0.052)))
  vec3 rockA = vec3(0.140,0.098,0.072), rockB = vec3(0.320,0.245,0.175);
  float steepRock = smoothstep(0.34, 0.56, slope);
  `,
];
