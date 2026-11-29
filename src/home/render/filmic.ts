// Source island AgX look. The harbor compositor stores linear display values and
// applies sRGB once at the final blit. The source writes its curve directly to UNORM.
export const ISLAND_FILMIC = `
vec3 islandFilmic(vec3 rgb) {
  const mat3 inset=mat3(.842479,.042328,.042376,.078434,.878469,.078434,.079224,.079166,.879143);
  const mat3 outset=mat3(1.196879,-.052897,-.052972,-.098021,1.151903,-.098043,-.099030,-.098961,1.151074);
  vec3 x=clamp((log2(max(inset*rgb,vec3(1e-10)))+12.47393)/16.5,0.,1.);
  vec3 x2=x*x,x4=x2*x2;
  vec3 c=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
  float l=max(dot(c,vec3(.2126,.7152,.0722)),0.);
  vec3 encoded=clamp(outset*(pow(l,1.14)+1.3*(pow(max(c,vec3(0.)),vec3(1.14))-l)),0.,1.);
  return mix(encoded/12.92,pow((encoded+.055)/1.055,vec3(2.4)),step(vec3(.04045),encoded));
}`;

