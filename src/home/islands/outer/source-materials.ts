// Surface equations ported from the two source projects' sh_scene.js (licenses next to each map).
const surfaceMath = `
float siteHash(vec2 g){return fract(sin(dot(g,vec2(127.1,311.7)))*43758.5453);}
float siteLine(float d,float width,float fw){
  return (1.-smoothstep(max(0.,width-fw*.5),width+fw*.5+.00001,d))*min(1.,2.*width/max(.0001,fw));
}
float siteJoint(vec2 p,float spacing){
  vec2 edge=(.5-abs(fract(p/spacing)-.5))*spacing;
  return min(edge.x,edge.y);
}`;

// Shared by the original PAVE faces and the painted paving on GROUND.
const atlantisStone = `
vec4 atlantisMarble(vec2 uv,vec2 off,vec2 dx,vec2 dy,out float vein){
  vec4 a=textureGrad(terrainNoise,(uv+off)*.21,dx*.21,dy*.21);
  vec4 b=textureGrad(terrainNoise,uv*1.9,dx*1.9,dy*1.9);
  vec4 c=textureGrad(terrainNoise,(uv+off.yx)*.047,dx*.047,dy*.047);
  vein=.85*a.b+.15*smoothstep(.5,.75,b.b);
  vec3 rgb=mix(vec3(1.-.07*(c.r-.5)-.05*(a.r-.5)-.03*(b.a-.5)),vec3(.62,.65,.70),vein*.4);
  return vec4(rgb*mix(vec3(1.),vec3(1.03,1.,.95),smoothstep(.4,.65,c.r)),b.a);
}
void atlantisPaving(vec3 p,vec2 uv,vec2 dx,vec2 dy,float fw,out vec3 alb,out float rough,out float metal){
  float r=length(p.xz),th=atan(p.z,p.x),joint=siteJoint(p.xz,2.);
  vec2 cell=floor(p.xz/2.);
  if(r<432.){
    float ri=floor(r*.5),nt=max(6.,floor(3.141593*(2.*ri+1.)+.5)),a=th/6.283185*nt+.5*mod(ri,2.);
    joint=min((.5-abs(fract(r*.5)-.5))*2.,(.5-abs(fract(a)-.5))*6.283185*r/nt);
    cell=vec2(ri,floor(a));
  }
  vec2 seed=vec2(siteHash(cell+3.),siteHash(cell+19.));
  float vein;
  vec4 marble=atlantisMarble(uv,seed*40.,dx,dy,vein);
  float j=siteLine(joint,.005,fw);
  alb=vec3(.79,.76,.705)*marble.rgb*mix(vec3(1.),vec3(.56,.60,.68),vein*.55)*(.93+.14*seed.x)*(1.-.5*j);
  rough=mix(.13+.12*marble.a+.08*seed.y,.7,j);
  float lat=abs(r*sin((fract((th-1.570796)/1.047198+.5)-.5)*1.047198)),inlay=0.;
  if(r>40.5&&r<58.5)inlay=max(siteLine(abs(r*sin((fract(th/.523599+.5)-.5)*.523599)),.07,fw),siteLine(min(abs(r-43.),min(abs(r-50.5),abs(r-56.5))),.09,fw));
  if(r>58.5&&r<86.)inlay=max(inlay,siteLine(min(abs(r-64.2),abs(r-77.7)),.08,fw));
  if(r>60.&&lat<6.9)inlay=max(inlay,siteLine(min(abs(lat-2.4),abs(lat-5.6)),.055,fw));
  alb=mix(alb,vec3(.95,.68,.25),inlay);metal=inlay*.45;rough=mix(rough,.34,inlay);
}`;

export const atlantisCityGround = surfaceMath + atlantisStone + `
void atlantisGround(vec3 p,vec4 mask,out vec3 alb,out float rough,out float metal,out float bump){
  vec2 uv=p.xz;
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  float fw=max(length(dFdx(p)),length(dFdy(p)));
  vec4 a=texture2D(terrainNoise,uv*.45),b=texture2D(terrainNoise,uv*2.7);
  float edge=(a.r-.5)*.5+(b.a-.5)*.25;
  if(mask.r+edge*.3>.5){
    atlantisPaving(p,uv,dx,dy,fw,alb,rough,metal);
    bump=(b.r-.5)*.025;
  }else{
    float lowNoise=texture2D(terrainNoise,uv*.06).r;
    alb=mix(vec3(.07,.115,.035),vec3(.15,.18,.06),smoothstep(.3,.7,lowNoise+(a.g-.3)*.4))*(.7+.6*b.a)*(.85+.3*a.a);
    float bed=smoothstep(.42,.58,mask.g+edge);
    alb=mix(alb,mix(vec3(.15,.11,.075),vec3(.07,.11,.04),smoothstep(.4,.6,a.r))*(.6+.8*b.a),bed);
    rough=.85;metal=0.;bump=(b.r-.5)*.08;
    float path=smoothstep(.3,.7,mask.b+edge*1.1);
    if(path>0.){
      float stoneWeight=smoothstep(.035,.09,textureGrad(terrainNoise,uv*.9,dx*.9,dy*.9).g),vein;
      vec3 stone=vec3(.70,.66,.58)*atlantisMarble(uv,vec2(0.),dx,dy,vein).rgb*(.85+.3*a.r);
      alb=mix(alb,mix(alb*.8,stone,stoneWeight),path);
      rough=mix(rough,mix(.9,.5,stoneWeight),path);bump*=1.-.7*path*stoneWeight;
    }
  }
}`;

const header = `
void siteSurface(float id,vec3 p,vec3 local,vec3 n,vec4 attr,vec3 tint,
                 inout vec3 alb,inout float rough,inout float metal,out vec3 relief){
  relief=vec3(0.);
  float fw=max(length(dFdx(p)),length(dFdy(p)));
  vec3 w=pow(abs(n),vec3(5.));w/=max(.001,dot(w,vec3(1.)));
  vec2 uvNoise=w.y>=max(w.x,w.z)?p.xz:w.x>w.z?p.zy:p.xy;
  vec4 A=texture2D(terrainNoise,uvNoise*.54),B=texture2D(terrainNoise,uvNoise*2.2);
  vec2 grad=texture2D(terrainSlopes,uvNoise*1.6).ba-.5;
  vec3 grainSlope=w.y>=max(w.x,w.z)?vec3(grad.x,0.,grad.y):w.x>w.z?vec3(0.,grad.y,grad.x):vec3(grad,0.);
  vec2 uvDx=dFdx(uvNoise),uvDy=dFdy(uvNoise);
  `;

// A model can combine several surface families. Compile only the family being drawn.
const families = [
`  #ifdef FOUR_COURT
  if(id==18.||id==19.||id==25.){
    float axis=floor(attr.y*255.+.5);
    vec2 wood=axis==1.?vec2(local.z+.78*local.y,local.x):axis==2.?vec2(local.x+.78*local.y,local.z):vec2(local.x+.78*local.z,local.y);
    vec4 swirl=texture2D(terrainNoise,wood*vec2(.31,.085));
    vec4 fibres=texture2D(terrainNoise,vec2(wood.x*3.1+swirl.r*.8,wood.y*.31));
    float phase=wood.x*82.+sin(wood.y*1.6+swirl.b*4.5)+swirl.r*17.;
    float fine=1.-smoothstep(.55,3.4,fwidth(phase)),line=.5+.5*cos(phase);
    float grain=.43*swirl.a+.57*fibres.r,wear=smoothstep(.52,.79,grain);
    vec3 heart=id==18.?vec3(.21,.019,.008):id==19.?vec3(.115,.048,.019):vec3(.076,.037,.018);
    vec3 light=id==18.?vec3(.47,.065,.025):id==19.?vec3(.29,.137,.052):vec3(.20,.089,.037);
    alb=mix(heart,light,clamp(.11+.78*grain+.11*line*fine,0.,1.));
    alb*=1.-.13*fine*pow(line,4.);
    rough=(id==18.?.33:.49)+.15*swirl.g+.12*wear;
    relief=grainSlope*(id==18.?.15:.28);
  }else
  #endif
  if(id==2.){alb=mix(vec3(.79,.76,.7),sqrt(tint),.55)*(1.-.08*(A.r-.5)-.05*(B.a-.5));rough=.78;}
  else if(id==3.){alb=vec3(.86,.6,.22);metal=1.;rough=.33;}
  else if(id==5.){
    alb=mix(vec3(.66,.64,.57),vec3(.74,.7,.58),A.r)*(.82+.3*B.a);rough=.60;
    #ifdef SITE_ATLANTIS
    alb*=(1.-.16*siteLine(siteJoint(p.xz,1.5),.015,fw))*(.98+.04*siteHash(floor(p.xz/1.5)));
    relief=grainSlope*.35;
    #endif
  }
  else if(id>=22.&&id<=24.){
    float fade=clamp(1.-fw/.72,0.,1.),rib=cos(attr.y*attr.w*255.*6.283185)*fade,seam=smoothstep(.77,.97,fract(attr.z*25.))*fade;
    alb=(id==22.?vec3(.72,.32,.048):id==23.?vec3(.052,.15,.135):vec3(.116,.145,.155))*(1.+.19*rib-.19*seam)*(.92+.14*A.r);rough=(id==22.?.30:.55)+.07*rib;
  }`,
`  if(id>=64.&&id<76.){
    const vec3 palette[12]=vec3[12](vec3(.56,.46,.32),vec3(.26,.107,.052),vec3(.56,.265,.105),vec3(.022,.26,.30),vec3(.022,.068,.19),vec3(.44,.051,.056),vec3(.035,.20,.47),vec3(.80,.39,.055),vec3(.14,.21,.14),vec3(.56,.55,.45),vec3(.10,.14,.18),vec3(.14,.38,.37));
    alb=palette[int(id)-64]*(.83+.26*A.a);
    rough=(id>=67.&&id<=71.||id==75.)?.24:.72;
    if(id==72.){metal=.68;rough=.39;}
    if(id<=66.||id==73.){
      vec3 axis=abs(n.x)>abs(n.z)?vec3(0.,0.,1.):vec3(1.,0.,0.);
      bool top=abs(n.y)>.76;
      vec2 uv=top?p.xz:vec2(dot(p,axis),p.y);
      vec2 course=vec2(1.48,.64),grid=uv/course;grid.x+=.5*mod(floor(grid.y),2.);
      vec2 edge=fract(grid)-.5,dist=(.5-abs(edge))*course;
      float d=min(dist.x,dist.y),mortar=siteLine(d,.018,fw);
      float lip=(1.-smoothstep(.016,.073,d))*(1.-smoothstep(.065,.37,fw));
      vec3 slope=dist.y<dist.x?(top?vec3(0.,0.,1.):vec3(0.,1.,0.))*sign(edge.y):(top?vec3(1.,0.,0.):axis)*sign(edge.x);
      float seed=siteHash(floor(grid)+3.),close=1.-smoothstep(.024,.13,fw);
      float cut=cos(6.28318*(uv.x*(seed>.5?-14.:14.)+uv.y*(9.+4.*seed)+.26*A.b));
      relief=grainSlope*.45+grainSlope*.18-slope*lip*.6+axis*.105*cut*close;
      alb*=(.78+.29*siteHash(floor(grid)))*(1.-.44*mortar)*(1.-close*(.08*smoothstep(.58,.81,B.r)+.036*(1.-cut)));
      rough=.58+.23*A.r+.11*mortar+.09*B.g;
    }else if(id==67.||id==68.){
      vec2 uv=(abs(n.y)>.76?p.xz:vec2(p.x+p.z,p.y))/.53;
      vec2 e=.5-abs(fract(uv)-.5);
      alb=mix(alb*(.76+.31*siteHash(floor(uv))),vec3(.24,.24,.15),.55*siteLine(min(e.x,e.y),.025,fw/.53));
    }else if(id==74.){rough=.49;metal=.31;relief=grainSlope*.33;}}`,
`  if(id==79.||id==83.){
    bool grand=id==79.;float r=grand?36.2:14.8,h=grand?29.:18.7;
    vec3 q=local-vec3(0.,grand?36.2:14.55,grand?0.:-12.);
    float radius=max(length(q.xz),.0001);
    vec2 uv=vec2(atan(q.z,q.x)*5.092958,atan(q.y/h,radius/r)*7.15);
    float fp=fw*max(5.092958/max(radius,2.),7.15/h),fine=1.-smoothstep(.07,.5,fp);
    vec2 facet=uv*vec2(6.,3.),st=fract(facet)-.5;
    float random=siteHash(floor(facet)+1.);
    vec2 diag=abs(abs(fract(vec2(uv.x+uv.y,uv.x-uv.y))-.5)-.26);
    float wire=(1.-smoothstep(.008,.02+fp,min(diag.x,diag.y)))*fine;
    vec2 petal=fract(uv*(grand?vec2(.50,.75):vec2(1.25,1.75)))-.5;
    float theta=atan(petal.y,petal.x);
    float edge=abs(length(petal)-(grand?.24+.074*cos(6.*theta):.28+.095*cos(8.*theta)));
    float gild=max(wire*.26,siteLine(edge,grand?.015:.021,fp)*fine*(grand?.88:1.));
    vec3 enamel=mix(grand?vec3(.097,.10,.173):vec3(.094,.131,.119),grand?vec3(.27,.267,.40):vec3(.29,.274,.178),.16+.64*A.r+.14*random*fine);
    float joint=1.-smoothstep(.012,.065+fp,min(.5-abs(st.x),.5-abs(st.y)));
    alb=mix(enamel*(1.-.48*joint*fine),vec3(.66,.39,.12),gild);
    metal=mix(grand?.51:.13,.88,gild);rough=mix(.26+.16*B.b+.09*(random-.5)*fine,.24,gild)+.17*joint*fine;
    relief=grainSlope*.22;}`,
`  if(id==84.||id==87.){
    bool brick=id==87.;vec2 size=brick?vec2(1./2.7,1./2.9):vec2(2.48,1.24);
    vec2 g=(brick?vec2(local.x+local.z,local.y):p.xz)/size;g.x+=.5*mod(floor(g.y),2.);
    vec2 f=fract(g)-.5,e=(.5-abs(f))*size;float d=min(e.x,e.y);
    float mortar=siteLine(d,brick?.01:.020,fw);
    alb=brick?mix(vec3(.24,.074,.032),vec3(.46,.175,.067),.42*A.r+.43*siteHash(floor(g)))*(.91-.33*mortar):mix(vec3(.33,.287,.215),vec3(.54,.48,.36),A.r)*(.77+.30*siteHash(floor(g)))*(1.-.52*mortar);
    if(!brick){float trim=max(siteLine(abs(min(abs(p.x),abs(p.z))-7.1),.19,fw),siteLine(abs(length(p.xz)-114.),.16,fw));alb=mix(alb,vec3(.18,.145,.096),trim*.8);}
    rough=.58+.20*A.g+.11*mortar;relief=grainSlope*.36-(e.y<e.x?vec3(0.,0.,sign(f.y)):vec3(sign(f.x),0.,0.))*(1.-smoothstep(.02,.074,d))*(1.-smoothstep(.09,.5,fw))*.48;}`,
`  if(id==85.){
    vec2 uv=vec2((p.x+p.z)*.98,p.y*1.32),s=abs(abs(fract(vec2(uv.x+uv.y,uv.x-uv.y))-.5)-.20);
    float k=siteLine(min(s.x,s.y),.047,fw);alb=mix(vec3(.055,.12,.133),vec3(.60,.40,.18),k);rough=.38+.09*(1.-k);metal=.24*k;}`,
`  if(id==80.||id==86.){
    float row=fract(local.y/.32),seam=(1.-smoothstep(.012,.09+fw*1.8,min(row,1.-row)))*(1.-smoothstep(.09,.42,fw));
    alb=(id==80.?mix(vec3(.19,.083,.019),vec3(.56,.31,.071),.17+.64*A.r):mix(vec3(.066,.054,.037),vec3(.24,.172,.091),.28+.55*A.r))*(1.-.37*seam);
    metal=.16;rough=.31+.20*B.r+.18*seam;relief=grainSlope*.23;
  }else if(id==81.||id==82.){
    alb=(id==81.?vec3(.22,.14,.081):mix(vec3(.19,.088,.055),vec3(.37,.275,.19),smoothstep(.23,.73,A.r)))*(.71+.33*B.a);
    rough=.74+.17*B.r;relief=grainSlope*.49;
    if(id==82.){
      vec2 st=uvNoise/vec2(1.34,.60);
      st.x+=.5*mod(floor(st.y),2.);
      vec2 edge=(.5-abs(fract(st)-.5))*vec2(1.34,.60);
      float d=min(edge.x,edge.y),joint=siteLine(d,.016,fw);
      float seed=siteHash(floor(st)),pores=smoothstep(.50,.74,B.r);
      alb=mix(vec3(.26,.151,.097),vec3(.47,.32,.20),.24+.31*A.g+.32*seed)*(.93+.12*B.a-.14*pores)*(1.-.32*joint);
      rough=.65+.18*B.g+.10*joint;relief=grainSlope*.40;
    }
  }else if(id==76.||id==77.||id==78.){
    float tarnish=smoothstep(.32,.65,A.b)*smoothstep(.32,.62,B.r);
    alb=mix((id==78.?vec3(.29,.138,.036):vec3(.64,.295,.048))*(.83+.23*A.a),vec3(.145,.093,.046),tarnish*.48);
    rough=.24+.13*A.r+.055*B.a+.19*tarnish;metal=.86-.22*tarnish;relief=grainSlope*.24;
    if(id==77.){alb=vec3(.049,.041,.066)*(.68+.58*A.b);rough=.33;metal=.29;}}`,
`  if(id==1.||id==14.){
    atlantisPaving(p,uvNoise,uvDx,uvDy,fw,alb,rough,metal);relief=grainSlope*.06;
    #ifdef SITE_ATLANTIS
    if(id==14.&&attr.z>.5){
      alb*=1.-.3*siteLine(siteJoint(vec2(p.y),.18),.014,fw*.6);rough=max(rough,.34);
    }
    #endif
  }else if(id==12.){
    float vein;
    vec3 marble=atlantisMarble(uvNoise,vec2(0.),uvDx,uvDy,vein).rgb;
    float joint=siteLine(siteJoint(p.xz,.9),.006,fw);
    alb=vec3(.76,.72,.64)*marble*(.95+.1*siteHash(floor(p.xz/.9)))*(1.-.4*joint);
    rough=.42;relief=grainSlope*.05;
  }else if(id==0.||id==4.||id==9.||id==27.){
    float vein;
    alb=(id==27.?vec3(.40,.405,.385):vec3(.82,.79,.735))*atlantisMarble(uvNoise,vec2(0.),uvDx,uvDy,vein).rgb;
    rough=id==9.?.3:.47;relief=grainSlope*.06;
    if(id!=9.){
      float row=p.y/.62,along=(w.x>w.z?p.z:p.x)/1.3+siteHash(vec2(floor(row),0.))*7.;
      alb*=1.-.32*(1.-abs(n.y))*max(siteLine((.5-abs(fract(row)-.5))*.62,.004,fw),siteLine((.5-abs(fract(along)-.5))*1.3,.004,fw));
      if(id==4.){float wet=1.-smoothstep(.02,.3+.25*B.r,p.y-(attr.y>.5?0.:6.5));alb*=mix(vec3(1.),vec3(.5,.56,.5),wet);rough=mix(rough,.2,wet);}
    }}`,
];

export function surfaceFamily(id:number,atlantis=false){
  if(id===10||id===13)return 7;
  if(id>=64&&id<76)return 1;
  if(id===79||id===83)return 2;
  if(id===84||id===87)return 3;
  if(id===85)return 4;
  if(id>=76&&id<=86)return 5;
  if([0,1,4,9,14,27].includes(id)||atlantis&&id===12)return 6;
  return 0;
}
export function sourceMaterials(family:number){return surfaceMath+(family===6?atlantisStone:'')+header+families[family]+'\n}\n';}
