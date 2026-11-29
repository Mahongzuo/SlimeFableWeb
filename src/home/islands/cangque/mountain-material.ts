/** GLSL port of the original sh_scene.js terrain: five noise scales, bedded limestone and slopes. */
export const mountainMaterial=`
uniform sampler2D terrainNoise,terrainSlopes;
vec4 cqTri(sampler2D tex,vec3 p,vec3 w,float s){
  return texture2D(tex,p.zy*s)*w.x+texture2D(tex,p.xz*s)*w.y+texture2D(tex,p.xy*s)*w.z;
}
vec3 cqRockSlope(vec3 p,vec3 w,float s){
  vec2 x=texture2D(terrainSlopes,p.zy*s).ba-.5;
  vec2 y=texture2D(terrainSlopes,p.xz*s).ba-.5;
  vec2 z=texture2D(terrainSlopes,p.xy*s).ba-.5;
  return w.x*vec3(0.,x.y,x.x)+w.y*vec3(y.x,0.,y.y)+w.z*vec3(z.x,z.y,0.);
}
vec3 mountain(vec3 p,vec3 face,out float height,out float rough,out vec3 macroNormal){
  vec3 n=normalize(face),w=pow(abs(n),vec3(6.));w/=max(.001,dot(w,vec3(1.)));
  float fw=max(length(dFdx(p)),length(dFdy(p)));
  vec4 R=texture2D(terrainNoise,p.xz*.0031);
  vec4 L=texture2D(terrainNoise,p.xz*.011);
  vec4 M=texture2D(terrainNoise,p.xz*.047);
  vec4 A=cqTri(terrainNoise,p,w,.19),B=cqTri(terrainNoise,p,w,1.6);
  float st=mix(.5,sin(p.y*.23+A.r*5.+L.r*14.)*.5+.5,clamp(1.-fw/2.5,0.,1.)*.7);
  float beds=sin(p.y*.085+L.r*7.+L.g*3.)*.5+.5;
  float bed2=smoothstep(.35,.65,sin(p.y*.31+L.r*11.+A.r*2.)*.5+.5);
  float stain=cqTri(terrainNoise,p*vec3(1.,.13,1.),w,.21).r;
  vec3 rock=mix(vec3(.18,.24,.22),vec3(.39,.38,.32),smoothstep(.30,.63,R.r+.25*L.g))
    *(.72+.08*st+.16*beds+.06*bed2+.2*(A.b-.3))*(.85+.3*B.a);
  rock=mix(rock,vec3(.3,.27,.23),.32*smoothstep(.5,.72,stain+(M.r-.5)*.3)
    *smoothstep(.25,.45,1.-n.y)*smoothstep(.35,.6,L.r+R.g*.4));
  rock=mix(rock,vec3(.5,.4,.29),.14*smoothstep(.5,.8,L.g+R.r*.5));
  rock*=1.-.35*smoothstep(.5,.8,A.b)*clamp(1.-fw/1.5,0.,1.);
  float ledge=p.y*.9+L.r*9.+A.r*1.2,lk=clamp(1.-fw/2.5,0.,1.);
  rock*=1.-.12*smoothstep(.55,.95,sin(ledge)*.5+.5)*lk;
  vec3 rn=cqRockSlope(p,w,.07)*1.7+cqRockSlope(p,w,.33)*1.6+cqRockSlope(p,w,2.1)*.5+vec3(0.,cos(ledge)*.4*lk,0.);
  float dry=clamp(.5+(R.r-.5)*1.8+(L.r-.5)*.9+(M.r-.5)*.35,0.,1.);
  vec3 grass=mix(vec3(.055,.115,.03),vec3(.21,.2,.075),dry);
  grass=mix(grass,vec3(.04,.085,.028),smoothstep(.38,.8,M.r+(L.g-.35)*.6+(A.r-.5)*.4)*.4);
  grass*=(.7+.6*A.a)*(.72+.56*B.a);
  grass=mix(grass,vec3(.26,.25,.13),smoothstep(240.,520.,p.y+L.r*200.)*.7);
  float wood=smoothstep(25.,60.,p.y)*(1.-smoothstep(260.,430.,p.y+L.r*160.))*smoothstep(.3,.5,L.r+A.r*.3);
  grass=mix(grass,vec3(.035,.07,.028)*(.6+.8*B.a),wood*.9);
  float mtn=smoothstep(60.,200.,p.y),edge=mix(.24,.46,mtn);
  float rq=1.-abs(n.y)+(A.r-.5)*.15+(M.r-.5)*.2+(L.r-.5)*.22*mtn+(B.a-.5)*.05;
  float rk=max(smoothstep(edge-.02,edge+.02,rq),smoothstep(470.,690.,p.y+L.r*160.)*.8);
  vec3 terrain=mix(grass,rock,rk);
  terrain=mix(landColor(),terrain,smoothstep(20.,65.,p.y));
  macroNormal=normalize(n-mix(cqRockSlope(p,w,1.4)*.5,rn,rk));
  height=0.;rough=mix(.88,.8,rk);
  vec2 uv=(p.xz+vec2(3072.,4224.))/6144.;
  float stream=texture2D(falls,uv).r*smoothstep(.08,.34,1.-n.y)*smoothstep(20.,78.,p.y);
  rough=mix(rough,.43,stream*.7);
  return mix(terrain,vec3(.49,.52,.52)*(.76+.28*A.r),stream*.68);
}
`;
