// Island coordinates are in metres. In each district, +v looks out to sea.
const LAND=10, WATER=6.8, PULSE=12, SEA_GROW=1.034, CITY_X=340, CITY_Z=340;
const SHELL={spring:36.2,radius:36.2,height:29};
const SUN=vnorm([.38,.48,.80]);
const PORTS=[
  {name:'东 · 钟港',yaw:PI/2,head:478,throat:57,bay:86,market:248,shrine:78,u:0,angle:.16,k:1.08,turn:-16},
  {name:'南 · 拱院港',yaw:0,head:524,throat:93,bay:136,market:270,shrine:74,u:10,angle:1.4,k:1.34,turn:8},
  {name:'西 · 石阶港',yaw:-PI/2,head:475,throat:67,bay:100,market:238,shrine:54,u:-68,angle:0,k:1.43,turn:14},
  {name:'北 · 林湾',yaw:PI,head:492,throat:45,bay:95,market:257,shrine:72,u:-34,angle:-.79,k:1.18,turn:-10}
].map((p,id)=>({...p,id,c:round(cos(p.yaw)),s:round(sin(p.yaw))}));
function toSea(p,u,v){return [p.c*u+p.s*v,-p.s*u+p.c*v];}
function localSea(p,x,z){return [p.c*x-p.s*z,p.s*x+p.c*z];}
const portAt=(x,z)=>abs(x)>abs(z)?PORTS[x<0?2:0]:PORTS[z<0?3:1];
const angd=(a,b)=>atan2(sin(a-b),cos(a-b));
const shelfEdge=t=>CITY_X/max(abs(cos(t)),abs(sin(t)));
const crestRadius=t=>1055+85*cos(3*t+.6)+52*sin(5*t-.8)+32*cos(7*t);
function bed(x,z){
  const r=hypot(x,z);
  if(r<385)return LAND;
  if(r>1780)return -48;
  const p=portAt(x,z),[u,v]=localSea(p,x,z),t=atan2(z,x),crest=crestRadius(t);
  const neck=p.throat+(p.bay-p.throat)*(1-sstep(p.head+90,900,v))+34*sstep(1100,1550,v);
  const bend=p.turn*sin(clamp((v-p.head)/640,0,1)*PI);
  const meander=sstep(p.head+25,p.head+160,v)*(18*sin(v/115+p.id*.9)+9*sin(v/64+p.id));
  const bankShape=9*sin(v/67+p.id*1.7)+4*sin((v+u)/29);
  const beach=p.head-55-8*sin(u/32+p.id)+.0009*u*u;
  const shore=max(beach-v,min(abs(u-bend-meander)-neck-bankShape,abs(u-bend)-48));
  const coast=min(shore,crest+370+40*sin(7*t)-r);
  const hills=sstep(23,135,shore)*sstep(65,205,coast);
  const belt=clamp(1-((r-crest)/355)**2,0,1);
  let h=LAND;
  if(hills*belt>0)h+=hills*belt*belt*(140+120*ridge(x/188+4,z/188-2,4)+78*ridge(x/70,z/70,3)+45*sin(t*7));
  if(r>520)h+=hills*9*(fbm(x/140,z/140,3)-.45);
  return mix(-18-30*sstep(32,230,-coast),h,sstep(-12,17,coast));
}
const terrainH=bed;
const roadU=(p,v)=>p.turn*sstep(p.market+45,p.market+92,v)*(1-sstep(p.head-118,p.head-68,v));
function cityPaved(x,z){
  const p=portAt(x,z),[u,v]=localSea(p,x,z);
  return v<39 || (v<68 && abs(u)<24) || (x*x+z*z<67*67 && abs(u)>v*.49) || abs(u-roadU(p,v))<7 || (abs(u)<[23,24,15,26][p.id] && abs(v-p.shrine)<[33,34,39,28][p.id]) || (abs(abs(u)-32)<2.6 && abs(v-p.shrine)<42) || (abs(u)<38 && abs(abs(v-p.shrine)-39)<2.9) ||
    (abs(u)<83 && abs(v-128)<4) || (abs(abs(u)-46)<3.5 && v>104 && v<p.shrine+40);
}
const viewLocal=(p,u,y,v,U,Y,V)=>{const a=toSea(p,u,v),b=toSea(p,U,V);return [a[0],y,a[1],b[0],Y,b[1]];};
function fromShrine(p,u,v){
  const c=cos(p.angle),s=sin(p.angle);return toSea(p,p.u+p.k*(u*c+v*s),p.shrine+p.k*(-u*s+v*c));
}
const COURT_VIEW=[226,102,3,14,29,0];
const POSES=[...PORTS.map(p=>{const a=fromShrine(p,24,65),t=fromShrine(p,0,0);return [a[0],53,a[1],t[0],38,t[1]];}),COURT_VIEW,[490,510,610,0,24,0]];
const FLY = new Float32Array([0,30,650,0,32,235, 35,70,400,0,25,220, 210,92,265,0,40,0, 350,72,10,220,30,0, 200,93,-270,0,28,-200, -40,64,-375,0,28,-230, -270,88,-170,-200,30,0, -380,54,54,-220,35,0, -180,96,225,0,45,0, 110,210,410,0,37,0]);
