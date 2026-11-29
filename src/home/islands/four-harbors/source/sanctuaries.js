// All four monuments face their own harbour. Heights are relative to the court.
function cathedral(b){
  const stone=STONE;
  function spire(x,y,z,r,h){b.lat(x,y,z,[[r,0],[r,.45],[r*.8,.82],[.12,h],[0,h+.15]],LEAD,8);}
  const bell=(x,y,z,r)=>b.lat(x,y,z,[[r*.87,0],[r,.14*r],[r*.8,.29*r],[r*.55,1.1*r],[r*.3,1.33*r],[0,1.4*r]],BRONZE,22);
  for(const x of [-14,14]){
    b.box(x,9.5,14,10,15.5,11,stone);
    for(const s of [-1,1])b.box(x+s*3.95,0,10,2.1,9.5,3,stone);
    for(const side of [-1,1])b.box(x+side*3.95,0,15.4,2.1,9.5,8.2,stone);
    for(const y of [1,11,22,25])b.box(x,y,14,10.7,.62,11.7,CHALK,false);
    for(const u of [-3.9,3.9])for(const v of [-3.9,3.9])b.pier(x+u,25.6,14+v,.8,11,stone);
    for(const s of [-1,1]){b.arch(x,25.7,14+s*4.1,6.4,5.8,3.6,.8,1.1,stone,true);b.arch(x+s*4.1,25.7,14,6.4,5.8,3.6,.8,1.1,stone,true,true);}
    bell(x,28,14,2.15);
    b.box(x,36.6,14,10.4,.85,10.4,stone);
    for(const u of [-4.45,4.45])for(const v of [-4.45,4.45])spire(x+u,36.8,14+v,1.2,5);
    for(const u of [-3.6,3.6]){b.box(x+u,0,20,1.35,20,2.9,CHALK);spire(x+u,20,20,1,3.9);}
    if(!b.far)for(const u of [-1.9,1.9]){b.box(x+u,12,19.56,1.45,6,.16,LAPIS,false);b.arch(x+u,12,19.74,1.45,4.3,1.6,.23,.32,CHALK,true);}
  }
  for(const z of [-24,-15,-6,3,12]){
    b.arch(0,0,z,15,11.2,8.3,.62,.92,stone,true);
    for(const s of [-1,1]){
      b.pier(s*8,0,z,.78,14,CHALK);b.pier(s*15.2,0,z,1.05,8,stone);
      b.line([[s*8,16.6,z],[s*9.1,14,z],[s*12,10.6,z],[s*15.2,8,z]],.58,CHALK);
      spire(s*15.2,8.2,z,1.18,3.8);
    }
  }
  b.gable(0,16,-5,18.5,7.5,46,LEAD);
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const z=-19.5+i*9;b.arch(s*9.3,0,z,7.5,6,4,.66,1.3,stone,true,true);
    // Clerestory glass and stone divisions above the open side aisles.
    b.box(s*9,11.2,z,.25,4.65,6.9,BLUE,false);
    for(const v of [-2.4,0,2.4])b.box(s*9.18,11.2,z+v,.35,4.65,.20,CHALK,false);
  }
  cathedralAisles(b);
  b.arch(0,0,19,9.8,5.3,5.2,1.5,2,CHALK,true);
  b.arch(0,0,20.2,11.9,5.7,6.1,.64,.8,stone,true);
  for(const s of [-1,1]){b.box(s*7.45,0,18.1,3,13.2,1.8,stone);for(let i=0;i<2;i++){
    const x=s*(5.65+i*1.45);b.box(x,0,21.1,1.15,.8,1.24,stone);figure(b,x,.8,21.1,.96,CHALK,i?'book':'staff');
  }}
  // Open rose between flanking masonry panels; glass also faces the nave.
  const r=4.25,cy=16.7;
  for(let i=0;i<24;i++){
    const x=-9+i*.75,dx=x+.375,gap=sqrt(max(0,r*r-dx*dx));
    const lo=cy-gap,hi=cy+gap;
    b.box(dx,11.5,18.1,.75,lo-11.5,.9,stone,false);
    b.box(dx,hi,18.1,.75,22-hi,.9,stone,false);
  }
  wheel(b,0,cy,18.69,r,16,CHALK,true);
  b.gable(0,22,18,20,6,3,stone);
  for(const s of [-1,1])for(let i=0;i<4;i++)b.box(s*4.7,0,-16+i*5,3,.66,1.05,M.WOOD);
  b.box(-4.12,0,-24.8,3.3,1.15,1.85,CHALK);
}
function mosque(b){
  const rear=-28,cz=-12,R=14.8;
  // Courtyard arcades and the iwan frame the axial threshold; water pavilion sits off the walking line.
  for(const s of [-1,1])for(const z of [5,13,21,29]){
    b.arch(s*18,0,z,6.7,4.1,3,.72,2.2,CHALK,false,true);
    b.box(s*18,8,z,4.1,.52,7.97,TILE);
  }
  for(const x of [-12,0,12])b.arch(x,0,2.8,10.2,6.1,4.45,.9,2.3,CHALK,true);
  for(const s of [-1,1]){
    b.box(s*15.4,0,cz,1,12.8,29,CHALK);
    for(const z of [-25,1])b.pier(s*13.3,0,z,1.15,13,STONE);
    for(const z of [-26,29]){
      const x=s*20.8;
      b.lat(x,0,z,[[2.9,0],[2.9,2],[2,3.3],[1.55,20],[2.65,20.7],[2.65,21.5],[1.45,21.8],[1.2,28],[1.8,28.5],[1.8,29],[.93,29.3],[.72,33],[0,39]],CHALK,20,true);
      for(const h of [3,15,20.9,28.55])b.lat(x,h,z,[[h<5?2.15:1.75,0],[h<5?2.15:1.75,.26]],TILE,24);
      b.egg(x,38.9,z,.4,.52,.4,HONEY);
    }
  }
  b.box(-8.65,0,rear,13,12.8,1.15,CHALK);
  for(const [x,w] of [[3.75,3.2],[12.92,4.48]])b.box(x,0,rear,w,12.8,1.15,CHALK);
  b.arch(8.0,0,rear,5.26,3.45,2.75,.44,1.32,CHALK,true);
  b.box(8.0,6.64,rear,5.78,6.16,1.15,CHALK);
  b.arch(0,0,rear,4.3,3.2,3,.48,1.45,TILE,true);
  b.box(0,0,rear-1.75,5.2,12.8,.65,LAPIS);
  for(const s of [-1,1])b.box(s*2.38,0,rear-.95,.48,12.8,1.45,CHALK);
  for(let i=0;i<9;i++)b.box(5,0,-21-i*.48,1.9,(i+1)*.23,.48,M.SCREEN);
  for(const x of [4.2,5.8])b.pier(x,2.07,-25,.14,2.15,BRONZE);
  b.box(5,4.21,-25,2.4,.33,1.8,TILE);
  b.lat(0,11.3,cz,[[R+.5,0],[R+.5,.7],[R,1.2],[R,3],[R+.35,3.25]],TILE,64);
  b.dome(0,14.55,cz,R,18.7,IZNIK,true);
  for(let i=0;i<24;i++){const a=i*TAU/24,pts=[];for(let j=0;j<13;j++){const t=j*PI/25;pts.push([(R+.07)*cos(t)*cos(a),14.55+18.78*sin(t),cz+(R+.07)*cos(t)*sin(a)]);}b.line(pts,.078,HONEY);}
  b.lat(0,33.21,cz,[[.9,0],[.33,1.2],[.62,1.55],[.28,1.9],[.05,3.5]],HONEY,16);
  for(const x of [-8,0,8]){
    b.rod([x,18.4,cz],[x,8.1,cz],.045,BRONZE);
    b.lat(x,7.1,cz,[[.22,0],[1,.36],[.87,.68],[.18,.9]],HONEY,16);
  }
  const x=-6.8,z=17;
  b.lat(x,0,z,[[3.5,0],[3.55,.47],[3.28,.76],[2.98,.76],[2.91,.44],[0,.44]],STONE,16,true);
  b.disk(x,.47,z,2.88,WATER_TILE,.03);
  for(let i=0;i<8;i++){const a=i*TAU/8,pts=[];for(let j=0;j<9;j++){const t=j/8,r=.61+1.55*t;pts.push([x+r*cos(a),2.55+.44*t-2.46*t*t,z+r*sin(a)]);}b.line(pts,.052,WATER_TILE);}
  b.lat(x,.49,z,[[.72,0],[.37,.7],[1.48,1.08],[1.42,1.26],[.28,1.32],[.19,1.8],[.75,2.12],[.10,2.27]],CHALK,20);
  for(const s of [-1,1])for(const t of [-1,1])b.pier(x+s*2.6,0,z+t*2.6,.26,4.6,CHALK);
  b.dome(x,4.7,z,3.9,2.25,TILE,true);
  for(const side of [-1,1])for(let i=0;i<9;i++){
    const u=side*13.3,v=8+i*2.6;b.rod([u-.8,.15,v],[u+.8,1.7,v],.12,STONE);b.rod([u+.8,.15,v],[u-.8,1.7,v],.12,STONE);
  }
}
function nandi(b,x,z){
  const mat=GRANITE;
  b.box(x,0,z,5,.55,6.4,STONE);
  b.egg(x,1.89,z,1.5,1.28,2.24,mat);b.egg(x,2.95,z-.66,1.13,1.05,.92,mat);
  for(const s of [-1,1]){b.egg(x+s*.94,1,z+.25,.63,.44,1.86,mat);b.egg(x+s*1.06,2.85,z-1.94,.7,.27,.4,mat);}
  b.egg(x,2.86,z-1.85,1.02,.97,.93,mat);b.egg(x,2.44,z-2.58,.79,.53,.56,mat);
  for(const s of [-1,1]){b.rod([x+s*.57,3.42,z-1.87],[x+s*.84,4.37,z-1.68],.27,CHALK,.025);b.egg(x+s*.75,3.05,z-2.40,.14,.13,.1,BRONZE);}
  b.line([[x-1.15,2.5,z-1.21],[x,1.62,z-1.52],[x+1.15,2.5,z-1.21]],.105,HONEY);
}
function dravidian(b){
  const cz=-15;
  for(let i=0;i<8;i++){
    const y=i*3.7,w=24-i*2.4;
    b.box(0,y,cz,w,3.25,w, i%2?SAND:GRANITE);
    b.box(0,y+3.25,cz,w+1.5,.45,w+1.5,STONE);
    const count=max(1,5-floor(i/2));
    for(const s of [-1,1])for(let j=0;j<count;j++){const u=(j+.5-count/2)*w/count;
      b.box(u,y+.4,cz+s*(w/2+.12),1.48,2.0,.68,SAND,false);
      b.gable(u,y+2.4,cz+s*(w/2+.14),2.2,.84,1.05,STONE);
      b.box(s*(w/2+.13),y+.5,cz+u,.68,2.25,1.45,STONE,false);
      if(!b.far)b.lat(u,y+.41,cz+s*(w/2+.55),[[.26,0],[.13,.49],[.25,1.03],[.1,1.14],[.17,1.34],[0,1.53]],GRANITE,8);
    }
  }
  b.lat(0,29.6,cz,[[3.6,0],[4.3,.62],[4.2,1.5],[3.6,3.1],[1.7,4.3],[.9,4.55],[1,5.2],[.12,6.4]],SAND,16);
  for(const x of [-9,-4.6,4.6,9])for(const z of [0,7,14,21]){
    b.box(x,0,z,1.37,.71,1.37,GRANITE);b.pier(x,.71,z,.52,5.5,SAND);
    b.box(x,6.21,z,2.25,.64,1.65,STONE);b.box(x,6.85,z,2.9,.42,2,GRANITE);
  }
  b.box(0,7.27,10.5,21.6,.85,25.1,SAND);
  b.box(0,8.12,10.5,20.8,.38,24.4,STONE);
  nandi(b,-4.8,34);
  for(const x of [-8.6,-1])for(const z of [30.6,37.5])b.pier(x,0,z,.43,5.55,SAND);
  b.gable(-4.8,5.55,34,10,2.25,9.1,GRANITE);
  const x=6.8,z=12;b.box(x,0,z,3.4,.55,3.15,GRANITE);
  wheel(b,x,3.23,z-.45,2.37,16,BRONZE);
  figure(b,x,.56,z,1.28,BRONZE,'');for(const s of [-1,1])b.line([[x+s*.45,2.87,z],[x+s*1.27,2.74,z],[x+s*1.51,3.75,z+.32]],.17,BRONZE);
  b.rod([x+1.51,3.65,z+.3],[x+1.51,4.76,z+.3],.07,BRONZE);
  for(const s of [-1,1])b.rod([x+1.51,4.15,z+.3],[x+1.51+s*.23,4.71,z+.3],.055,BRONZE);
}
function stupa(b){
  const R=14,cz=-3;
  b.lat(0,0,cz,[[R+2,0],[R+2,1.1],[R+1,1.3],[R+1,2.1],[R,2.4]],SAND,64,true);
  b.dome(0,2.4,cz,R,14,CHALK);
  b.box(0,16.4,cz,4.7,1.65,4.7,SAND);
  for(const s of [-1,1]){b.box(0,18.05,cz+s*2.55,5.55,.4,.41,STONE);b.box(s*2.55,18.05,cz,.41,.4,4.69,STONE);}
  b.lat(0,18.05,cz,[[.41,0],[.36,7.55],[0,8.0]],BRONZE,16);
  for(let i=0;i<3;i++)b.lat(0,19.2+2.0*i,cz,[[.34,0],[3.35-.7*i,.31],[3.23-.7*i,.6],[.38,1.0]],SAND,32);
  for(let i=0;i<80;i++){
    const a=i*TAU/80;if(i%20<2 || i%20>18)continue;
    const x=22*cos(a),z=cz+22*sin(a);b.pier(x,0,z,.34,1.8,STONE);
    if(i%20!==18)for(const y of [.65,1.28])b.rod([x,y,z],[22*cos(a+TAU/80),y,cz+22*sin(a+TAU/80)],.17,SAND);
  }
  for(let q=0;q<4;q++){
    const c=round(cos(q*PI/2)),s=round(sin(q*PI/2)),at=(u,v)=>[c*u+s*v,cz-s*u+c*v];
    for(const u of [-2.85,2.85]){const [x,z]=at(u,22);b.box(x,0,z,1.26,5.7,1.26,SAND);b.egg(x,5.98,z,1,.57,.83,STONE);}
    for(let j=0;j<3;j++){const pts=[];for(let i=-6;i<=6;i++){const [x,z]=at(i*.91,22);pts.push([x,6.6+j*1.05+.52*(i/6)**4,z]);}b.line(pts,.46,SAND);
      if(!b.far)for(let i=-4;i<=4;i++){const [x,z]=at(i,22.42);b.egg(x,6.63+j*1.05,z,.27,.25,.17,STONE);}
    }
    const [x,z]=at(0,22);if(!(q%2))wheel(b,x,10.1,z,1.12,8,STONE);
    else {b.lat(x,9.1,z,[[.3,0],[.8,.4],[.49,.85],[0,1.3]],STONE,14);}
  }
  for(let i=0;i<5;i++){const z=-18+i*8;b.pier(-29,0,z,.52,4.6,SAND);b.pier(-35,0,z,.52,4.6,SAND);}
  b.gable(-32,4.6,-2,8,1.65,35,M.SLATE);
  // Narrative panels in the shaded cloister: branching bodhi tree and resting deer.
  for(let i=0;i<4;i++){const z=-14+i*8;b.box(-35.5,0,z,.48,2.65,6.25,SAND);
    b.rod([-35.21,.25,z],[-35.21,1.68,z],.13,GRANITE);
    for(const d of [-1,1]){b.rod([-35.18,1.25,z],[-35.18,1.9,z+d*.79],.09,GRANITE);b.egg(-35.1,1.96,z+d*.73,.18,.45,.7,STONE);}
    b.egg(-35.07,.64,z+1.9,.16,.26,.62,GRANITE);b.egg(-35.04,.96,z+2.32,.15,.33,.21,GRANITE);
  }
}

function cathedralAisles(b){
  // A roofed Latin-cross plan. A cross aisle connects both exterior doors to the nave.
  const crossing=-3.6, rear=-34;
  for(const s of [-1,1]){
    // Hood moulds over paired lancets give the tower returns the same depth as the front.
    const x=s*19;
    for(const y of [4.0,14.0])for(const z of [11.6,16.55]){
      b.box(x+s*.07,y,z,.18,5.95,2.63,LAPIS,false);
      b.arch(x+s*.21,y-.04,z,2.63,4.1,2.12,.30,.55,CHALK,true,true);
      b.pier(x+s*.36,y,z,.13,4.7,CHALK);
      b.box(x+s*.24,y-.37,z,.61,.37,3.38,CHALK,false,.07);
    }
    for(const z of [-24,-15,-6,3,10.6]){
      b.box(s*8.93,10.68,z,.67,5.58,2.2,STONE);
      b.box(s*8.97,15.76,z,.82,.43,8.99,CHALK);
    }
  }
  for(const side of [-1,1]){
    const inner=side*8.9,outer=side*15.5;
    for(const [start,end] of [[-28,-10.6],[3.4,9.2]]){
      const length=end-start,mid=(start+end)/2;
      b.m.mat=LEAD;
      b.m.poly([[inner,13.9,start],[inner,13.9,end],[outer,8.7,end],[outer,8.7,start]],[side*5.2,6.6,0]);
      b.box(side*15.35,0,mid,.75,8.7,length,STONE);
      b.box(outer,8.45,mid,.87,.36,length+.15,CHALK);
      const count=Math.ceil(length/5.9);
      for(let j=0;j<count;j++){
        const z=start+length*(j+.5)/count;
        b.box(side*15.78,2.45,z,.22,4.35,2.24,LAPIS,false);
        b.arch(side*15.94,2.43,z,2.23,2.93,1.61,.25,.46,CHALK,true,true);
        b.box(side*16.08,2.5,z,.15,3.48,.11,STONE,false);
        b.box(side*15.89,0,z+length/count*.48,1.25,8.71,.91,STONE,true,.11);
      }
    }
    // The transept's pitched roofs run transversely into the nave.
    const end=side*21.8,innerX=side*7.6;
    for(const s of [-1,1]){
      const z=crossing+s*7;
      b.m.mat=LEAD;
      b.m.poly([[innerX,13.1,z],[end,13.1,z],[end,18.9,crossing],[innerX,18.9,crossing]],[0,7,s*5.8]);
      b.box(side*14.95,0,z,13.6,13.1,.82,STONE);
      b.box(side*14.9,12.9,z,14.7,.48,1.09,CHALK);
      b.box(end,0,crossing+s*4.96,.95,13.05,4.15,STONE);
      b.pier(end+side*.36,0,crossing+s*6.58,.64,13.3,CHALK);
    }
    b.arch(end,0,crossing,5.55,4.5,3.9,.60,1.13,CHALK,true,true);
    b.box(end,8.71,crossing,.94,4.42,6.13,STONE);
    b.m.mat=STONE;b.m.poly([[end,13.1,crossing-7],[end,13.1,crossing+7],[end,18.9,crossing]],[side,0,0]);
    for(let j=-1;j<=1;j++){
      b.box(end+side*.54,9.25,crossing+j*1.78,.13,3.11,1.20,BLUE,false);
      b.arch(end+side*.59,9.22,crossing+j*1.78,1.19,2.55,.75,.19,.45,CHALK,true,true);
    }
    // The porch projects forward of the towers, with enriched jambs and a sheltered landing.
    b.box(side*5.63,0,23.08,1.65,6.0,6.45,STONE,true,.14);
    for(const d of [21.88,24.08,26.05])b.pier(side*5.63,0,d,.51,6.2,CHALK);
    b.box(side*5.60,6.18,23.17,2.13,.46,6.86,CHALK);
    b.box(side*5.55,5.61,rear,6.35,9.7,1.28,STONE);
    b.box(side*6.41,0,rear,5.5,5.61,1.28,STONE);
    b.box(side*8.73,0,-31.4,.76,15.35,6.1,STONE);
  }
  b.arch(0,0,26,9.36,5.36,4.9,.70,1.21,CHALK,true);
  // Fill the triangular porch gable above the archivolt, keeping both the arch and its soffit readable.
  for(let i=0;i<28;i++){
    const u=-6.54+13.08*i/28,v=u+13.08/28;
    const crown=x=>11.72-3.62*abs(x)/6.55;
    const soffit=x=>abs(x)>=5.37?6.36:6.36+4.64*sqrt(max(0,1-((abs(x)/5.37+.5)/1.5)**2))/.942809;
    b.m.mat=STONE;b.m.poly([[u,soffit(u),26.42],[v,soffit(v),26.42],[v,crown(v),26.42],[u,crown(u),26.42]],[0,0,1]);
  }
  b.gable(0,8.10,23.06,13.1,3.62,6.84,LEAD);
  b.gable(0,15.35,-30.86,18.4,7.5,7.4,LEAD);
  b.arch(0,0,rear,6.5,3.8,3.48,.57,1.36,CHALK,true);
}

