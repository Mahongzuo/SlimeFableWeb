// Both the last ocean rings and the continuation below the sky dome use the
// same directional airlight, including the current cloud panorama and night.
export const marineHorizon = `
vec3 horizonRadiance(vec2 azimuth, sampler2D skyView, sampler2D clouds, float hasClouds, float day) {
  float u=fract(atan(azimuth.x,azimuth.y)/6.2831853+.5);
  const float v=.044; // square-root latitude encoding, samples at ~0.17 degrees
  vec3 air=texture2D(skyView,vec2(u,.5+.5*v)).rgb;
  if(hasClouds>.5){
    vec4 cloud=texture2D(clouds,vec2(u,v));
    air=air*cloud.a+cloud.rgb;
  }
  return max(air,vec3(0.))+vec3(.015,.030,.058)*(1.-smoothstep(.02,.34,day));
}
vec3 seaAirlight(vec3 air){ return air*vec3(.88,.94,.96); }
`;
