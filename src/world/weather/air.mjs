// Also embedded by the atlas build adapter. Never tied to the camera heading.
export const atmosphereWeather = `
float skyPattern(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 n=vec4(0.,1.,57.,58.)+dot(i,vec2(1.,57.));
  n=fract(n*.1031);n*=n+33.33;n=fract(n*(n+n));
  return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y);
}
float fogBank(vec3 p,float t){
  vec2 q=p.xz*.063-vec2(.027,-.011)*t;
  float n=skyPattern(q)*.71+skyPattern(q*2.42+vec2(.07*t,5.))*.29;
  return .48+.95*smoothstep(.16,.86,n);
}
float cloudDapple(vec3 p,vec3 sun,float t){
  vec2 q=(p.xz-sun.xz*p.y/max(.3,sun.y))*.018-vec2(.021,-.008)*t;
  return smoothstep(.27,.76,skyPattern(q)*.72+skyPattern(q*2.19+9.)*.28);
}
vec3 rainArc(vec3 rd, vec3 sun){
  // Compress solar elevation to keep the top of the bow visible at midday.
  vec3 axis=normalize(vec3(-sun.x,-.25*max(sun.y,.05),-sun.z));
  float x=(dot(rd,axis)-.746)*26.;
  float aa=.035;
  vec3 spectrum=vec3(1.,.26,.08)*exp(-13.*(x+.50)*(x+.50))
      +vec3(.89,.78,.10)*exp(-13.*(x+.19)*(x+.19))
      +vec3(.08,.95,.44)*exp(-13.*(x-.1)*(x-.1))
      +vec3(.055,.39,1.)*exp(-13.*(x-.38)*(x-.38))
      +vec3(.48,.11,.92)*exp(-18.*(x-.62)*(x-.62));
  return spectrum*(1.-smoothstep(.53,.94+aa,abs(x)))*smoothstep(.012,.13,rd.y);
}
`;
