// Master section of the shared waterside court. Heights for buildings are measured from its pavement.
const COURT={floor:18,water:6.8,radius:127,shore:150,steps:40};
const GLAZED_DOME=79,PAGODA_TILE=80,PIETRA=81,PAINTED_STONE=82,IZNIK=83,COURT_STONE=84,IZNIK_BAND=85,SMOKED_TILE=86;
const CAST_GOLD=76,BLACKSTONE=77,OLD_GOLD=78;
function starScreen(b,x,y,z,r,mat){
  for(let j=0;j<2;j++){const pts=[];for(let i=0;i<=4;i++){const a=i*PI/2+j*PI/4;pts.push([x+r*cos(a),y+r*sin(a),z+j*.035]);}b.line(pts,.064*r,mat);}
}
function moulding(b,r,y,profile,material,segments=128){
  b.lat(0,y,0,profile.map(([dr,h])=>[r+dr,h]),material,segments);
}
function courtGround(){
  const m=new MB(),liquid=new MB(),n=192;
  // The moat has a continuous bed beneath the water; inner and outer retaining walls meet the actual terrain.
  for(let i=0;i<n;i++){
    const a=TAU*i/n,t=TAU*(i+1)/n,pt=(r,y,v)=>[r*cos(v),y,r*sin(v)];
    const band=(mesh,r,y,R,Y,mat,normal)=>{mesh.mat=mat;mesh.poly([pt(r,y,a),pt(r,y,t),pt(R,Y,t),pt(R,Y,a)],normal);};
    band(m,COURT.radius,1,COURT.shore,1,M.FLOOR,[0,1,0]);
    band(m,COURT.shore,1,COURT.shore,LAND,M.QUAY,[-cos(a),0,-sin(a)]);
    for(const [radius,side,top] of [[COURT.shore,1,LAND],[COURT.radius,-1,COURT.floor]]){
      const mid=(a+t)/2,depth=2,r=radius*cos((t-a)/2)+side*depth;
      addStructure(r*cos(mid),0,r*sin(mid),-mid-PI/2,1,
        [{x:0,z:0,hx:radius*sin((t-a)/2)+.025,hz:depth,bottom:.8,top}]);
    }
    const edge=v=>CITY_X/max(abs(cos(v)),abs(sin(v)));
    m.mat=M.GROUND;m.poly([pt(COURT.shore,LAND,a),pt(COURT.shore,LAND,t),pt(edge(t),LAND,t),pt(edge(a),LAND,a)],[0,1,0]);
    band(liquid,COURT.radius,COURT.water,COURT.shore,COURT.water,M.FLOOR,[0,1,0]);
  }
  return {ground:m.build(),water:liquid.build()};
}
const WATER_STAIRS=[PI*.31,PI*.69];
// Intersect a transverse strip with the actual 192-sided court, in the local
// frame of a landing. Include every polygon corner along its terminal edge.
function courtRim(radius,yaw,width){
  const step=TAU/192,points=[];
  const along=u=>{
    const sector=floor((yaw+Math.asin(u/radius))/step);
    const mid=(sector+.5)*step-yaw;
    return (radius*cos(step/2)-u*sin(mid))/cos(mid);
  };
  points.push([-width,along(-width)]);
  for(let i=0;i<192;i++){
    const a=angd(i*step,yaw),u=radius*sin(a);
    if(abs(a)<PI/2&&abs(u)<width-1e-6)points.push([u,radius*cos(a)]);
  }
  points.push([width,along(width)]);
  return points.sort((a,b)=>a[0]-b[0]);
}
function platform(b){
  const r=COURT.radius,y=COURT.floor;
  b.lat(0,0,0,[[r-1,0],[r,1],[r,y-1.15],[r+.18,y-.87],[r+.18,y-.50],[r-.15,y-.30],[r-.15,y,COURT_STONE],[0,y]],STONE,192);
  b.shapes.push({x:0,z:0,hx:r,hz:r,disc:r,bottom:0,top:y});
  for(let j=0;j<144;j++){const a=j*TAU/144,t=(j+1)*TAU/144,m=(a+t)/2;
    if(min(abs(cos(m)),abs(sin(m)))*r<8.4)continue;
    if(WATER_STAIRS.some(yaw=>abs(angd(PI/2-m,yaw))*r<8.3))continue;
    const point=(v,h)=>[(r-.92)*cos(v),y+h,(r-.92)*sin(v)];
    b.rod(point(a,.35),point(t,.35),.13,STONE);b.rod(point(a,1.06),point(t,1.06),.15,CHALK);
    for(const v of [a,m])b.pier(...point(v,0),.21,1.21,CHALK);
  }
}
// A complete pier-to-pier bay. Its arch opens on both sides, with wedge-shaped voussoirs and a masonry spandrel.
function cloisterBay(b,width,spring,rise,depth,material,capital=true){
  const w=width*.78,r=w/2,h=spring+rise+1.2;
  b.arch(0,0,0,w,spring,rise,.57,depth,material);
  const divisions=b.far?10:20;
  for(let i=0;i<divisions;i++){
    const u=i/divisions,v=(i+1)/divisions;
    const X=t=>(2*t-1)*(r+.57),Y=t=>spring+rise*sqrt(max(0,1-(2*t-1)**2))+.57;
    for(const s of [-1,1]){b.m.mat=material;b.m.poly([[X(u),Y(u),s*depth/2],[X(v),Y(v),s*depth/2],[X(v),h,s*depth/2],[X(u),h,s*depth/2]],[0,0,s]);}
    if(!b.far && i%2===0){const a=PI*(i+.5)/divisions,pts=[[(r+.05)*cos(a),spring+rise*sin(a),depth*.5+.045],[(r+.55)*cos(a),spring+rise*sin(a)+.50,depth*.5+.045]];
      b.rod(...pts,.032,OLD_GOLD);}
  }
  const side=(width-w)/2;
  for(const s of [-1,1]){
    b.box(s*(width/2-side/2),0,0,side,h,depth-.08,material);
    if(capital){b.pier(s*(r+.42),0,depth*.5+.03,.31,spring,CHALK);b.box(s*(r+.42),spring-.39,depth*.5+.04,1.02,.34,1.0,STONE,true,.055);}
  }
  b.box(0,h,0,width,.50,depth+.50,CHALK);
  b.box(0,h+.50,0,width,.18,depth+.62,OLD_GOLD);
}
function referenceRotunda(b){
  // Six return flights stay inside the drum. The top landing opens into the clerestory.
  observatoryStairs(b);
  for(const [r,y] of [[34,9.7],[35.2,20.5],[36.8,SHELL.spring-1.1]]){
    moulding(b,r,y,[[-1,-.75],[.15,-.48],[.72,-.10],[.75,.24],[.45,.45],[.45,.7],[-1,.7]],STONE);
    moulding(b,r,y+.74,[[-.6,0],[.53,.06],[.53,.23],[-.6,.26]],CAST_GOLD);
  }
  // Broken rings below the dome keep the four ground-level entrances open.
  for(const [r,y,h] of [[34,10.4,1.42],[35.1,20.9,1.20],[36.15,SHELL.spring-1.95,.65]]){
    moulding(b,r,y,[[-1,0],[0,0],[0,h],[-1,h],[-1,0]],CHALK);
  }
  // Carved egg-and-dart frieze beneath the great dome; shadow grooves separate the top mouldings.
  for(let j=0;j<144;j++){
    const a=j*TAU/144,r=36.36;
    b.egg(r*cos(a),SHELL.spring-1.77,r*sin(a),.30,.40,.30,j%2?OLD_GOLD:STONE);
  }
  const {radius:R,spring:base,height:H}=SHELL;
  b.dome(0,base,0,R,H,GLAZED_DOME,true);
  const shell=(a,t,off=0)=>[(R+off)*cos(t)*cos(a),base+(H+off)*sin(t),(R+off)*cos(t)*sin(a)];
  for(let i=0;i<16;i++){const a=i*TAU/16;
    for(const da of [-.012,.012]){const pts=[];for(let j=0;j<=32;j++)pts.push(shell(a+da,j/32*1.435,.11));b.line(pts,.19,CAST_GOLD);}
    if(!b.far){
      // Chased half-palmettes sweep down from each rib onto the enamel field.
      const mid=a+PI/16;
      for(const lat of [.18,.94])for(const sign of [-1,1]){
        const stem=[];for(let j=0;j<=23;j++){
          const t=j/23, curl=t*1.63*PI, spread=.106*(1-t*.72);
          stem.push(shell(mid+sign*(.042+spread*cos(curl)),lat+.12*sin(curl)+t*.085,.16));
        }
        b.line(stem,.072,CAST_GOLD);
      }
    }
    if(i%2===0){
      // Medallions follow the doubly curved shell. All relief sits proud of the field, including the inner petals.
      const mid=a+PI/16,t0=.61;
      for(const radius of [1,.87]){const pts=[];for(let j=0;j<=64;j++){const f=TAU*j/64;pts.push(shell(mid+.16*radius*cos(f),t0+.195*radius*sin(f),.20));}b.line(pts,.13,OLD_GOLD);}
      for(let k=0;k<8;k++){const angle=k*PI/4,pts=[];for(let j=0;j<=16;j++){
        const f=TAU*j/16,A=.45+.38*cos(f),B=.17*sin(f);
        pts.push(shell(mid+.148*(A*cos(angle)-B*sin(angle)),t0+.18*(A*sin(angle)+B*cos(angle)),.24));}
        b.line(pts,.095,CAST_GOLD);}
    }
  }
  moulding(b,5.0,base+H-.34,[[-.63,0],[.42,0],[.44,.27],[.16,.55],[-.65,.54]],CAST_GOLD,64);
  b.lat(0,base+H-.06,0,[[5,0],[4.65,.43],[.95,.58],[.6,1.22],[0,1.31]],OLD_GOLD,64);
  b.box(-5,0,-6,4.5,1.01,2.7,STONE,true,.15);b.box(-5,1.01,-6,4.65,.15,2.86,BRONZE,true,.07);
  for(let j=0;j<6;j++)b.line(Array.from({length:15},(_,i)=>[-7+i*.28,1.18,-6.97+j*.33+.12*sin(i*.65+j)]),.032,CAST_GOLD);
}
function rotundaArcades(prefab,place){
  for(const [r,y,count,spring,rise] of [[34,0,16,4.2,3.8],[34.6,11.82,24,4.3,2.8],[35.75,22.1,32,7.0,3.7]]){
    const width=2*r*Math.tan(PI/count),bay=prefab(b=>cloisterBay(b,width,spring,rise,2.2,STONE),175);
    const closed=prefab(b=>recessedBay(b,width,spring+rise+.5,true),140);
    const open=prefab(b=>recessedBay(b,width,spring+rise+.5,false),140);
    for(let i=0;i<count;i++){
      const a=i*TAU/count;place(bay,r*sin(a),COURT.floor+y,r*cos(a),a);
      if(y && i%(count/4)!==0){
        const backing=y<22 || i%4!==0?closed:open;
        place(backing,r*sin(a),COURT.floor+y,r*cos(a),a);
      }
    }
  }
}
// Indigo enamel flows through shallow, recessed meridians between gilded seams.
function domeEnamel(){
  const m=new MB();m.mat=M.FALL;m.ea=6;
  for(let i=0;i<16;i++)for(let j=0;j<32;j++){
    const point=(s,k)=>{const a=i*TAU/16+s*.0075,t=k/32*1.435;
      m.eb=s<0?0:255;m.ec=round(150*(1-k/32));
      return m.v((SHELL.radius+.11)*cos(t)*cos(a),SHELL.spring+(SHELL.height+.11)*sin(t),(SHELL.radius+.11)*cos(t)*sin(a),cos(t)*cos(a),1.25*sin(t),cos(t)*sin(a));};
    m.quad(point(-1,j),point(1,j),point(1,j+1),point(-1,j+1));
  }
  return m.build();
}

// Raised terracotta and carved marble are used at the iwan. Its tapered reveal remains open at walking height.
function prayerPortal(b){
  const z=32.65,W=11.3,r=5.8,spring=4.5,rise=9.0,h=15.1;
  for(const s of [-1,1]){
    b.box(s*(W+r)/2,0,z,W-r,h,4.95,STONE,true,.115);
    b.box(s*(W-.52),.42,z+2.58,.48,h-.63,.30,CHALK,false,.08);
    b.box(s*8.35,1.06,z+2.54,2.75,12.61,.23,LAPIS,false,.06);
    for(let j=0;j<4;j++){
      starScreen(b,s*8.35,2.74+3.02*j,z+2.74,1.21,CAST_GOLD);
      const pts=[];for(let k=0;k<=24;k++){const t=k*TAU/24,rr=.55+.20*cos(8*t);pts.push([s*8.35+rr*cos(t),2.74+3.02*j+rr*sin(t),z+2.82]);}
      b.line(pts,.065,TILE);
    }
  }
  for(let i=0;i<24;i++){
    const u=-r+2*r*i/24,v=u+2*r/24,Y=x=>spring+rise*sqrt(max(0,1-((abs(x)/r+.5)/1.5)**2))/.942809;
    for(const s of [-1,1]){b.m.mat=STONE;b.m.poly([[u,Y(u),z+s*2.5],[v,Y(v),z+s*2.5],[v,h,z+s*2.5],[u,h,z+s*2.5]],[0,0,s]);}
    b.m.mat=LAPIS;b.m.poly([[u,Y(u),z-2.5],[v,Y(v),z-2.5],[v,Y(v),z+2.5],[u,Y(u),z+2.5]],[Y(v)-Y(u),u-v,0]);
    if(i%2===0)b.rod([u,Y(u),z+2.55],[u*.94,Y(u)-.40,z+1.54],.12,OLD_GOLD);
  }
  b.arch(0,0,z+2.69,2*r,spring,rise,.46,.52,TILE,true);
  b.box(0,h,z,W*2+.54,.46,5.49,LAPIS);b.box(0,h+.46,z,2*W+1,.33,5.93,CHALK,true,.075);
  for(const s of [-1,1])for(const v of [-26,29]){
    const x=s*20.8;
    b.lat(x,4.45,v,[[1.99,0],[1.83,9.6],[1.65,14.81]],IZNIK_BAND,48);
    for(const off of [0,9.6,14.45])b.lat(x,4.45+off,v,[[2.04-off*.024,0],[2.04-off*.024,.24]],OLD_GOLD,40);
  }
  for(const s of [-1,1])for(const zz of [-22,-14,-6]){
    const x=s*15.95;b.box(x,1.25,zz,.18,8.8,5.7,LAPIS,false);
    for(const d of [-2.62,2.62])b.box(x+s*.11,1.25,zz+d,.17,8.86,.19,STONE,false);
    const a=[];for(let i=0;i<=16;i++){const k=i/16,t=k*PI;a.push([x+s*.2,6.6+3.08*sin(t),zz+2.48*cos(t)]);}b.line(a,.13,TILE);
  }
}
function kingsGallery(b){
  for(let j=-8;j<=8;j++){
    const x=j*2.08;
    b.box(x,9.52,20.07,1.94,.34,.98,STONE,false,.10);
    b.arch(x,9.86,20.20,1.38,1.70,1.03,.20,.75,CHALK,true);
    if(!b.far)figure(b,x,9.92,20.45,.52,STONE,j%2?'book':'staff');
    b.gable(x,12.65,20.13,2.11,.75,1.25,STONE);
  }
  for(const x of [-14,14])for(const v of [9.92,18.08]){
    b.pier(x,25.69,v,.39,8.7,CHALK);
    b.arch(x-1.63,25.69,v,2.58,5.7,2.16,.30,.66,STONE,true);
    b.arch(x+1.63,25.69,v,2.58,5.7,2.16,.30,.66,STONE,true);
  }
}
// Forecourt parterres follow the axes of the four approach bridges. The rim and soil share an outline.
// Place the two low beds in cathedral coordinates so their long edges follow the side aisles.
const churchBeds=[-1,1].map(side=>{
  const p=PORTS[0],[x,z]=fromShrine(p,side*32,19);
  return [x,z,p.yaw+p.angle-PI/2,1.1,true];
});
const BEDS=[...churchBeds,[-80,43,2.55,1.25],[-82,-21,-2.8,1.20],[-25,93,1.77,1.32],[-48,42,.80,1.04],[-5,-97,.88,1.25],[19,105,.18,.76],[-23,-45,-.50,.72],[91,63,.78,1.21],[76,80,.79,1.04],[91,-63,-.78,1.21],[77,-81,-.79,.95]];
function gardenBed(b){
  const ring=[[-7,-3.6],[4.5,-3.6],[8.3,-1.1],[8.3,1.1],[4.5,3.6],[-7,3.6],[-8.3,2.1],[-8.3,-2.1]];
  const pt=(i,k,y)=>[ring[i][0]*k,y,ring[i][1]*k];
  for(let i=0;i<ring.length;i++){const n=(i+1)%ring.length,A=ring[i],B=ring[n],N=[B[1]-A[1],0,A[0]-B[0]];
    b.m.mat=CHALK;b.m.poly([pt(i,1,0),pt(n,1,0),pt(n,1,.47),pt(i,1,.47)],N);
    b.m.poly([pt(i,1,.47),pt(n,1,.47),pt(n,.93,.47),pt(i,.93,.47)],[0,1,0]);
    b.m.poly([pt(i,.93,.47),pt(n,.93,.47),pt(n,.93,.29),pt(i,.93,.29)],N.map(x=>-x));
  }
  b.m.mat=M.SOIL;b.m.poly(ring.map((_,i)=>pt(i,.94,.29)),[0,1,0]);
  b.shapes.push({x:0,z:0,hx:8.3,hz:3.6,bottom:0,top:.47});
}
// Each covered walk has two structural rows, a clear longitudinal aisle and a tiled saddle roof.
function coveredWalk(prefab,place,A,B){
  const dx=B[0]-A[0],dz=B[1]-A[1],length=hypot(dx,dz),count=max(1,round(length/8.7)),bay=length/count;
  const walk=prefab(b=>{
    for(const s of [-1,1]){
      const edge=s*3.63;
      b.arch(0,0,edge,bay-.98,4.5,2.51,.43,.60,STONE);
      b.box(0,7.43,edge,bay,.55,.97,CHALK);
      b.m.mat=LEAD;b.m.poly([[-bay/2,8.04,s*4.10],[bay/2,8.04,s*4.10],[bay/2,9.24,0],[-bay/2,9.24,0]],[0,4.1,s*1.2]);
      b.m.mat=STONE;b.m.poly([[-bay/2,7.96,s*4.10],[bay/2,7.96,s*4.10],[bay/2,9.16,0],[-bay/2,9.16,0]],[0,-4.1,-s*1.2]);
      b.box(0,7.87,s*4.02,bay,.24,.22,OLD_GOLD);
      b.pier(-bay*.50+.24,0,edge,.41,4.54,CHALK);
    }
    b.box(0,9.19,0,bay,.23,.44,OLD_GOLD);
  },155);
  const a=atan2(-dz,dx);
  for(let j=0;j<count;j++){const t=(j+.5)/count;place(walk,mix(A[0],B[0],t),COURT.floor,mix(A[1],B[1],t),a);}
}
const WING_LINKS=[[0,0,-34.9,4],[1,8,-29,14],[2,0,-15.8,9],[3,0,-22,7]];
function connectWings(prefab,place){
  // End at the actual thresholds. The mosque connection uses the door beside the prayer niche.
  for(const [id,u,v,bay] of WING_LINKS){
    const a=bay*TAU/16;
    // Leave an open forecourt before the west gate and the pagoda porch.
    // A diagonal roof carried all the way to either threshold slices into its return wall.
    const end=fromShrine(PORTS[id],u,v-(id===2?6:id===3?3:0));
    coveredWalk(prefab,place,[35.45*sin(a),35.45*cos(a)],end);
  }
  // Longer cross-galleries link the outer courts, framing planted cloister garths.
  for(const [A,B] of [[fromShrine(PORTS[0],-26,-3.6),[42,51]],[fromShrine(PORTS[0],26,-3.6),[46,-48]],[[-74,-32],[-99,-32]]]){
    coveredWalk(prefab,place,A,B);
  }
}

function recessedBay(b,w,h,screen){
  // Recess the wall rather than painting a shadow onto the outer arch.
  const r=w*.36,k=h*.56,z=-1.64;
  b.box(0,0,z,w-.10,.97,1.0,STONE);
  for(const s of [-1,1])b.box(s*(w/2-.48),.97,z,.88,h-.97,1.0,STONE);
  if(screen){
    b.box(0,1.02,z-.63,w-.8,h-1.02,.32,LAPIS);
    for(const s of [-1,1]){b.pier(s*w*.20,1.03,z+.04,.19,k-1.03,CHALK);b.arch(s*r*.48,k-1.48,z+.1,r*.82,1.5,2.05,.21,.54,CHALK,true);}
    for(let j=-3;j<=3;j++)b.box(j*w*.10,1.1,z-.39,.065,k-.23,.13,OLD_GOLD,false);
  }else{
    for(const s of [-1,1])b.arch(s*r*.5,.97,z,r*.85,k-1.1,2.05,.27,.65,STONE);
  }
  b.box(0,h-.68,z,w-.15,.68,1.0,STONE);
}
function mosqueWings(b){
  for(const s of [-1,1]){
    // The front enclosure returns into the colonnades on either side of the courtyard.
    const x=s*15.25;
    b.box(x,0,31.29,7.7,7.0,3.05,STONE);
    b.box(x,7,31.29,8.15,.43,3.47,CHALK);b.box(x,7.43,31.29,8.46,.23,3.77,TILE);
    for(const u of [-2.35,0,2.35]){b.box(x+u,1.08,32.86,1.62,3.62,.12,LAPIS,false);
      b.arch(x+u,.92,33.01,1.7,2.54,1.64,.21,.33,STONE,true);}
    for(let j=0;j<3;j++){
      const zz=7.6+j*8.2;
      b.box(s*18.66,0,zz,1.20,7.0,8.13,STONE);
      b.box(s*18,7.75,zz,4.45,.44,8.15,CHALK);
      for(const dz of [-2.0,2.0]){
        b.box(s*19.31,1.05,zz+dz,.13,4.16,2.33,LAPIS,false);
        b.arch(s*19.47,.97,zz+dz,2.36,2.64,1.72,.21,.39,CHALK,true,true);
      }
    }
    // Hipped side chambers carry small ribbed domes, so the main dome grows from a roofed volume.
    for(const zz of [-21,-6]){
      b.box(s*15.1,9.86,zz,8.1,.73,12.6,CHALK);
      b.lat(s*15.1,10.59,zz,[[3.68,0],[3.95,.38],[3.64,.68],[3.64,1.55]],STONE,36);
      b.dome(s*15.1,12.14,zz,3.67,3.5,TILE,true);
      b.lat(s*15.1,15.62,zz,[[.30,0],[.22,.35],[.31,.54],[.06,1.03]],CAST_GOLD,12);
    }
  }
}
function trumeau(b){
  // Stagger the mouldings in depth, keep both door leaves open beside the central dividing pier.
  for(const [x,z,w,h] of [[0,18.0,9.1,5.7],[-14,18.8,4.3,4.0],[14,18.8,4.3,4.0]]){
    for(const s of [-1,1]){
      b.pier(x+s*(w*.5-.18),0,z,.25,h,STONE);
      b.box(x+s*(w*.5-.41),.03,z-.58,.54,h-.18,1.5,M.WOOD,true,.07);
    }
    b.box(x,h,z,w,.38,1.40,CHALK);
    for(let i=0;i<14;i++){
      const u=(i/14-.5)*w,v=((i+1)/14-.5)*w,hh=t=>2.75*sqrt(max(0,1-(2*t/w)**2));
      b.m.mat=STONE;b.m.poly([[x+u,h+.38,z+.32],[x+v,h+.38,z+.32],[x+v,h+.38+hh(v),z+.32],[x+u,h+.38+hh(u),z+.32]],[0,0,1]);
    }
    for(let j=-2;j<=2;j++)figure(b,x+j*w*.143,h+.46,z+.40,w*.049,CHALK,'book');
  }
}

function arrivalSeat(b){
  // A lantern marks the approach at eye level; the seat faces back across the entrance court.
  b.box(0,0,0,4.5,.21,1.40,STONE,true,.09);
  for(const u of [-1.51,1.38])b.box(u,.21,0,.52,.47,.87,GRANITE,true,.10);
  b.box(0,.68,0,4.26,.26,1.06,CHALK,true,.095);
  b.lat(2.74,0,0,[[.70,0],[.70,.26],[.46,.41],[.32,1.91],[.58,2.12],[.64,2.24]],STONE,8,true);
  b.lat(2.74,2.24,0,[[.41,0],[.43,.77],[.83,.82],[.88,.94],[.40,1.30],[.16,1.46],[0,1.72]],OLD_GOLD,8);
  for(let j=0;j<4;j++){const a=j*PI/2;b.pier(2.74+.42*cos(a),2.22,.42*sin(a),.087,.86,BRONZE);}
}


function watersideStair(b,yaw){
  const count=39,run=.46,rise=(COURT.floor-LAND)/(count-1),w=14.8,base=1-COURT.floor;
  // The court pavement ends at the inset lip. The last landing follows the
  // polygon of the opposite bank, at the bank's exact elevation.
  function landing(radius,inner,zEdge,y,half){
    const rim=courtRim(radius,yaw,half);
    for(let j=1;j<rim.length;j++){
      const [a,ra]=rim[j-1],[c,rc]=rim[j],za=ra-COURT.radius,zc=rc-COURT.radius;
      b.m.mat=STONE;
      b.m.poly([[a,y,zEdge],[c,y,zEdge],[c,y,zc],[a,y,za]],[0,1,0]);
      const mid=(za+zc)/2;
      b.shapes.push({x:(a+c)/2,z:(zEdge+mid)/2,hx:(c-a)/2,hz:abs(zEdge-mid)/2+.06,bottom:base,top:y});
    }
    for(const [u,r] of [rim[0],rim[rim.length-1]]){
      const z=r-COURT.radius;
      b.m.poly([[u,base,zEdge],[u,base,z],[u,y,z],[u,y,zEdge]],[Math.sign(u),0,0]);
    }
    if(inner)b.m.poly([[-half,base,zEdge],[half,base,zEdge],[half,y,zEdge],[-half,y,zEdge]],[0,0,1]);
  }
  landing(COURT.radius-.15,true,.6,0,w/2+.68);
  for(let i=1;i<count;i++){
    const z=.6+(i-.5)*run,y=-i*rise;
    b.box(0,base,z,w,y-base,run,i%4===0?CHALK:STONE);
    for(const s of [-1,1]){
      b.box(s*(w/2+.34),base,z,.68,y+.46-base,run,STONE);
      if(i%6===0)b.pier(s*(w/2+.34),y+.46,z,.25,1.05,CHALK);
      if(i+1<count)b.rod([s*(w/2+.34),y+1.38,z],[s*(w/2+.34),y+1.38-rise,z+run],.12,BRONZE);
    }
  }
  const last=LAND-COURT.floor;
  landing(COURT.shore,false,.6+(count-1)*run,last,w/2+.68);
  for(const s of [-1,1])b.lat(s*(w/2-.7),last,count*run+2.8,[[.38,0],[.32,.62],[.47,.7],[.47,.81],[0,.81]],BRONZE,12,true);
}

