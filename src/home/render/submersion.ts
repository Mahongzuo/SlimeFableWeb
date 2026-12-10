// Both renderers supply scene depth, the local water plane and lighting in the same space.
export const submergedLight = (transmission = "1.") => /* glsl */ `
  // 4. Underwater HDR Post-Processing: spectral absorption, animated seabed caustics, volumetric sun shafts & plankton bokeh!
  if (uUnderwater > 0.001) {
    float uwDist = min(dist, rd.y > .001 ? max(.1,uCamDepth)/rd.y : dist);
    float depthFrac = clamp(uCamDepth / 14.0, 0.0, 1.0);
    // Spectral water tint transitions smoothly from sunlit turquoise-aqua shallows to luminous abyssal cobalt
    vec3 shallowFog = vec3(0.007, 0.101, 0.118) * (0.20 + 0.80 * uDaylight);
    vec3 deepFog = vec3(0.003, 0.030, 0.061) * (0.22 + 0.78 * uDaylight);
    vec3 uwFogCol = mix(shallowFog, deepFog, smoothstep(0.0, 0.85, depthFrac)) * (.055 + .945*exp(-uCamDepth*.009));

    float cloudSun = ${transmission};
    // Projected animated solar caustics on submerged seabed/reefs/creatures
    if (!isSky && worldPos.y < uSeaLevel - 0.05) {
      vec3 focus = oceanCaustics(worldPos, sunDir, uSeaLevel, uTime, uDaylight, uOvercast);
      vec3 bed = lightSeabed(col, focus * mix(.22,1.,cloudSun), uSeaLevel - worldPos.y, sunDir.y);
      col = mix(bed, col, waterCoverage);
    }

    // Beer-Lambert underwater color absorption (reds attenuate rapidly, cyan/blue carry far)
    vec3 absorb = mix(vec3(0.11, 0.036, 0.018), vec3(0.16, 0.062, 0.032), depthFrac);
    vec3 trans = exp(-uwDist * absorb);
    vec3 uwCol = col * trans * (.08+.92*exp(-uCamDepth*.075)) + uwFogCol * (1.0 - trans);

    // Volumetric underwater god-rays streaming down from the sunlit water surface
    float upBias = smoothstep(-0.25, 0.85, rd.y);
    float sunAlign = pow(max(dot(rd, normalize(vec3(sunDir.x, max(sunDir.y, 0.35), sunDir.z))), 0.0), 4.0);
    int taps=uUseShafts>.5 ? 8 : 2;
    float rayBands=0.;
    for(int j=0;j<8;j++){
      if(j>=taps)break;
      vec3 beam=uCamPos+rd*(float(j)+.5)/float(taps)*min(uwDist,40.);
      vec2 entry=beam.xz+sunDir.xz*(uSeaLevel-beam.y)/max(.18,sunDir.y);
      float lattice=sin(entry.x*.8+sin(entry.y*.47+uTime*.36))+cos(entry.y*.65-uTime*.41);
      rayBands+=exp(-7.*abs(lattice))/float(taps);
    }
    float rayFade = exp(-uCamDepth * 0.12) * uDaylight * smoothstep(-0.04, 0.15, sunDir.y);
    uwCol += vec3(0.18, 0.62, 0.70) * rayBands * cloudSun * (0.24 * upBias + 0.55 * sunAlign) * rayFade * (1.-.9*uOvercast) * (.18+.34*uUseShafts);

    // Gentle floating luminescent underwater plankton motes
    vec2 moteGrid = floor((sampleUv * vec2(18.0, 11.0)) + vec2(sin(uTime * 0.22) * 0.8, -uTime * 0.18));
    vec2 moteF = fract((sampleUv * vec2(18.0, 11.0)) + vec2(sin(uTime * 0.22) * 0.8, -uTime * 0.18));
    float moteHash = fract(sin(dot(moteGrid, vec2(127.1, 311.7))) * 43758.5453);
    float mote = step(0.84, moteHash) * smoothstep(0.16, 0.0, length(moteF - vec2(0.5 + 0.25 * sin(moteHash * 20.0 + uTime))));
    vec3 moteTint = mix(vec3(0.55, 0.92, 0.98), vec3(0.35, 0.85, 1.0), depthFrac);
    uwCol += moteTint * mote * (.012+.012*depthFrac);

    // Soft underwater depth vignette
    float uwVig = smoothstep(0.45, 1.25, length((vUv - 0.5) * 1.45));
    uwCol *= 1.0 - uwVig * (0.18 + 0.16 * depthFrac);

    col = mix(col, uwCol, uUnderwater);
  }
`;
