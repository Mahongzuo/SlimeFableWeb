function monasteryRoof(b,y,width,depth,height,roofTile){
  // Four concave roof planes with rising hips. Each tile rib follows the surface instead of crossing a flat gable.
  const half=[width/2,depth/2],rows=b.far?6:12,cols=b.far?16:36;
  for(let face=0;face<4;face++){
    const ax=face%2,sign=face<2?1:-1,span=half[ax],run=half[1-ax];
    const pt=(u,t,offset=0)=>{
      const scale=1-.87*t,side=u*span*scale,out=sign*run*scale;
      const h=y+height*(.10*t+.90*t*t)+width*.080*(abs(u)**5)*(1-t)**2+offset;
      return ax?[out,h,side]:[side,h,out];
    };
    const m=b.m;let prev=[];
    m.mat=roofTile;
    for(let j=0;j<=rows;j++){
      const t=j/rows,line=[];
      for(let i=0;i<=cols;i++){
        const u=i/cols*2-1,P=pt(u,t),U=pt(u+.001,t),T=pt(u,t+.001);
        const a=U.map((v,k)=>v-P[k]),c=T.map((v,k)=>v-P[k]);
        const n=[a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0]];
        if(n[1]<0)n.forEach((_,k)=>n[k]=-n[k]);
        line.push(m.v(...P,...n));
      }
      if(j)for(let i=0;i<cols;i++)m.quad(prev[i],prev[i+1],line[i+1],line[i]);prev=line;
    }
    for(let i=0;i<cols;i++){
      const u=i/cols*2-1,v=(i+1)/cols*2-1;
      m.mat=M.RED;m.poly([pt(u,0,-.40),pt(v,0,-.40),pt(v,.71,-.36),pt(u,.71,-.36)],[0,-1,0]);
      m.mat=OLD_GOLD;m.poly([pt(u,0),pt(v,0),pt(v,0,-.40),pt(u,0,-.40)],ax?[sign,0,0]:[0,0,sign]);
    }
    const edge=Array.from({length:33},(_,i)=>pt(i/16-1,0,.04));b.line(edge,.16,CAST_GOLD);
    const tileCount=b.far?15:Math.ceil(width/.62);
    for(let i=0;i<tileCount;i++){
      const u=-1+2*i/tileCount,rib=Array.from({length:9},(_,j)=>pt(u,j/8,.05));
      b.line(rib,i===0?.22:.106,i===0?CAST_GOLD:roofTile);
      if(!b.far){
        const P=pt(u,0,-.11),Q=pt(u,.15,-.25);
        b.rod(Q,P,.13,M.WOOD,.165);
        b.egg(P[0],P[1],P[2],.14,.14,.14,OLD_GOLD);
      }
    }
    const tip=pt(1,0);b.line([pt(1,.12,.07),tip,[tip[0]*1.028,tip[1]+.7,tip[2]*1.028],[tip[0]*1.039,tip[1]+1.43,tip[2]*1.039]],.14,CAST_GOLD);
  }
  b.shapes.push({x:0,z:0,hx:half[0],hz:half[1],roof:(u,v)=>{
    const a=abs(u)/half[0],c=abs(v)/half[1],edge=max(a,c,.001),t=clamp((1-edge)/.87,0,1);
    return y+height*(.1*t+.9*t*t)+width*.08*(min(a,c)/edge)**5*(1-t)**2;},lip:.4});
}
function goldenPagoda(b){
  pagodaPlinth(b);
  for(let level=0;level<4;level++){
    const y=[0,12.2,22.3,31.7][level],w=[31,25.5,19.8,14.5][level],h=[8.6,7.4,6.9,6.2][level];
    for(const side of [-1,1]){
      for(const front of [false,true]){
        for(let k=-2;k<=2;k++){
          const u=k*(w-1)/4,v=side*(w/2-.3),x=front?u:v,z=front?v:u;
          if((!front && abs(k)===2) || (level===0 && k===0))continue;
          b.pier(x,y,z,.45,h,M.RED);
          for(const j of [-1,0,1]){
            const span=1.13-abs(j)*.21;
            b.box(x+(front?j*.66:0),y+h-.99+abs(j)*.35,z+(front?0:j*.66),front?span:.72,.37,front?.72:span,OLD_GOLD,false,.09);
          }
        }
        if(front)b.box(0,y+h-.37,side*(w/2-.30),w+.85,.56,.81,M.RED);
      }
      b.box(side*(w/2-.30),y+h-.37,0,.81,.56,w+.85,M.RED);
      // Freestanding ground-floor aisle around a small timber shrine, with a real central door.
      const core=w*.83;
      const sideDoor=level===0?4.8:0;
      if(sideDoor){
        for(const end of [-1,1])b.box(side*(core/2-.17),y,end*(core+sideDoor)/4,.48,h,(core-sideDoor)/2,M.RED);
        b.box(side*(core/2-.17),y+5.5,0,.48,h-5.5,sideDoor,M.RED);
      }else b.box(side*(core/2-.17),y,0,.48,h,core,M.RED);
      for(const zSign of [-1,1]){const gap=level?1.15:2.15,wallWidth=(core-2*gap)/2;
        b.box(side*(gap+wallWidth/2),y,zSign*core/2,wallWidth,h,.37,M.WOOD);
        for(let k=0;k<3;k++){const x=side*(gap+(k+.5)*wallWidth/3);
          b.box(x,y+h*.27,zSign*(core/2+.21),wallWidth*.22,h*.45,.09,PIETRA,false);
          if(!b.far)for(const step of [-.3,0,.3])b.box(x+step*wallWidth*.19,y+h*.27,zSign*(core/2+.28),.056,h*.45,.07,M.WOOD,false);}
      }
    }
    for(const side of [-1,1]){
      const core=w*.83;
      for(let j=-2;j<=2;j++){
        if(!level && j===0)continue;
        const z=j*core*.175,x=side*(core/2+.05);
        b.box(x,y+h*.22,z,.18,h*.49,core*.14,M.WOOD,false,.035);
        for(const v of [-.25,0,.25])b.box(x+side*.12,y+h*.22,z+v*core*.14,.07,h*.49,.065,OLD_GOLD,false);
        for(const t of [.31,.54,.67])b.box(x+side*.13,y+h*t,z,.08,.085,core*.14,OLD_GOLD,false);
      }
      if(level){b.box(0,y+1.05,side*(w*.5+.58),w+1.3,.18,.24,M.RED);
        b.box(side*(w*.5+.58),y+1.05,0,.24,.18,w+1.2,M.RED);
        for(let j=-4;j<=4;j++){
          b.box(j*w/8,y,side*(w*.5+.58),.18,1.13,.19,OLD_GOLD);
          if(abs(j)!==4)b.box(side*(w*.5+.58),y,j*w/8,.19,1.13,.18,OLD_GOLD);
        }
      }
      for(const s2 of [-1,1]){
        const reach=w/2+3.65,x=side*reach,z=s2*reach;
        b.rod([x,y+h+w*.067,z],[x,y+h+.1,z],.045,BRONZE);
        b.lat(x,y+h-.61,z,[[.31,0],[.38,.06],[.29,.25],[.19,.53],[.07,.68]],OLD_GOLD,12);
      }
    }
    pagodaCarpentry(b,y,w,h,level);
    if(level){
      const lowerEave=[0,8.80,19.80,29.40][level],span=w-.6;
      for(const hand of [-1,1]){
        b.box(hand*(span/2-.15),lowerEave,0,.30,y-.53-lowerEave,span,M.WOOD);
        b.box(0,lowerEave,hand*(span/2-.15),span-.60,y-.53-lowerEave,.30,M.WOOD);
      }
      b.box(0,y-.53,0,w+2,.53,w+2,OLD_GOLD);
    }
    monasteryRoof(b,y+h+.20,w+8,w+8,level===3?5.4:5.85,level===3?PAGODA_TILE:SMOKED_TILE);
  }
  const base=43.6;
  // Lotus throne and stepped gilt mouldings below the mast.
  for(let i=0;i<20;i++){
    const a=i*TAU/20,points=[];
    for(let j=0;j<=20;j++){
      const t=j*TAU/20,angle=a+.122*sin(t),rr=4.20-.56*cos(t);
      points.push([rr*cos(angle),base+1.68+1.25*cos(t),rr*sin(angle)]);
    }
    b.line(points,.103,OLD_GOLD);
  }
  for(let j=0;j<5;j++){
    const rr=4.62-j*.40;
    b.lat(0,base+1.84+j*.68,0,[[rr-.42,0],[rr,.12],[rr+.04,.29],[rr-.30,.41]],CAST_GOLD,48);
  }
  b.lat(0,base,0,[[3.7,0],[4.65,.54],[4.55,1.12],[4.72,1.65],[4.31,2.16],[3.9,3.4],[3.05,5.1],[1.81,6.25],[1.42,7.5],[1.13,10.8],[.48,14.3],[0,16.4]],CAST_GOLD,48);
  for(let j=0;j<9;j++){const r=2.81-j*.25;b.lat(0,base+6.1+j*.91,0,[[r*.63,0],[r,.20],[r,.34],[r*.55,.48]],OLD_GOLD,40);}
  b.lat(0,0,-4.2,[[2.1,0],[2.3,.47],[1.87,.78],[1.42,1.06],[1.64,1.55],[1.50,2.15],[1.15,3.0],[.46,3.7],[.30,4.8],[0,5.2]],OLD_GOLD,32,true);
}
function greatGate(b){
  // Broad Dravidian gate tower. A vaulted passage runs under the tower's long transverse ridge.
  const cz=-8;
  for(const s of [-1,1]){b.box(s*10.9,0,cz,13.8,10.1,14.5,GRANITE,true,.23);
    for(const face of [-1,1]){
      for(let k=0;k<3;k++)b.pier(s*(5.5+4.0*k),0,cz+face*8.50,.73,9.15,SAND);
      b.box(s*10.9,9.15,cz+face*8.43,13.8,.95,2.36,STONE,true,.09);
    }}
  b.arch(0,0,cz+6.95,7.75,4.8,3.5,.64,1.35,SAND);
  for(let tier=0;tier<12;tier++){
    const y=10.1+tier*4.40,w=35.2-tier*2.03,d=15.6-tier*.86,h=4.4;
    b.box(0,y,cz,w,h-.73,d,PAINTED_STONE,true,.15);
    b.box(0,y+h-.73,cz,w+.9,.39,d+.89,GRANITE,true,.10);
    b.box(0,y+h-.34,cz,w+1.15,.34,d+1.13,STONE,true,.07);
    const count=max(3,9-floor(tier/3)*2);
    for(const s of [-1,1])for(let j=0;j<count;j++){
      const u=(j+.5-count/2)*w/count,v=cz+s*(d/2+.36),bay=w/count;
      b.box(u,y+.34,v,bay*.83,.29,1.05,STONE,false);
      for(const side of [-1,1])b.pier(u+side*bay*.31,y+.63,v,.15,1.85,SAND);
      b.gable(u,y+2.48,v,bay*.93,.86,1.46,j%3===0?GRANITE:SAND);
      b.lat(u,y+3.08,v,[[.29,0],[.34,.24],[.14,.53],[0,.64]],OLD_GOLD,10);
      if(!b.far){figure(b,u,y+.64,v+s*.46,.53,[STONE,BRONZE,GRANITE][(j+tier)%3],'');}
      else b.egg(u,y+1.45,v+s*.45,.3,.68,.25,STONE);
    }
    for(const s of [-1,1])for(let j=-1;j<=1;j++){
      const x=s*(w/2+1.08),z=cz+j*d*.31;
      // Balconette with a sloping corbel seated against the tower face.
      const pt=(out,h,lane)=>[s*(w/2+out),y+h,z+lane];
      b.m.mat=GRANITE;
      for(const hand of [-1,1])b.m.poly([pt(0,.02,hand*.45),pt(1.49,.49,hand*.45),pt(0,.49,hand*.45)],[0,0,hand]);
      b.m.poly([pt(0,.02,-.45),pt(0,.02,.45),pt(1.49,.49,.45),pt(1.49,.49,-.45)],[s*.47,-1.49,0]);
      b.box(s*(w/2+.88),y+.49,z,1.76,.25,1.30,STONE,false,.045);
      b.pier(x,y+.74,z,.32,2.12,SAND);
      b.lat(x,y+2.86,z,[[.74,0],[.82,.20],[.50,.53],[.17,.72],[0,.82]],STONE,12);
    }
  }
  const ridge=62.9;
  const len=8.25;
  for(let j=0;j<24;j++){const t0=j*PI/24,t1=(j+1)*PI/24;
    b.m.mat=GRANITE;
    const point=(x,t)=>[x,ridge+3.12*sin(t),cz+3.17*cos(t)];
    b.m.poly([point(-len,t0),point(len,t0),point(len,t1),point(-len,t1)],[0,sin((t0+t1)/2),cos((t0+t1)/2)]);
    for(const sign of [-1,1])b.m.poly([[sign*len,ridge,cz],point(sign*len,t0),point(sign*len,t1)],[sign,0,0]);
  }
  for(const x of [-len,-len/2,0,len/2,len])b.line(Array.from({length:19},(_,i)=>[x,ridge+3.19*sin(i*PI/18),cz+3.24*cos(i*PI/18)]),.16,OLD_GOLD);
  for(let j=-4;j<=4;j++)b.lat(j*1.98,ridge+2.76,cz,[[.35,0],[.51,.33],[.46,.71],[.21,1.16],[0,1.65]],CAST_GOLD,12);
  nandi(b,-7,19);
  for(const x of [-11,-3])for(const z of [15.4,22.6])b.pier(x,0,z,.48,5.3,SAND);
  b.gable(-7,5.3,19,10.3,2.45,9.5,GRANITE);
  b.box(12,0,14,3.5,.67,3,GRANITE);
  figure(b,12,.67,14,1.31,BRONZE,'');wheel(b,12,3.46,13.5,2.44,14,BRONZE);
  for(const s of [-1,1])b.line([[12+s*.5,3.12,14],[12+s*1.28,2.93,14],[12+s*1.57,4.05,14.22]],.15,BRONZE);
}
function westernFleche(b){
  const z=6;b.lat(0,20.5,z,[[4.3,0],[4.3,2.1],[3.7,2.65],[3.3,7.8],[3.53,8.3],[3.25,9.1],[2.23,16.3],[.95,26.1],[.12,34.2]],LEAD,16);
  for(let j=0;j<8;j++){const a=j*PI/4;b.line([[3.42*cos(a),28.8,z+3.42*sin(a)],[2.22*cos(a),36.9,z+2.22*sin(a)],[.12*cos(a),54.5,z+.12*sin(a)]],.10,OLD_GOLD);}
  b.rod([0,54.3,z],[0,58.4,z],.145,OLD_GOLD);b.rod([-1.2,56.88,z],[1.2,56.88,z],.145,OLD_GOLD);
  for(const x of [-14,14]){
    for(const s of [-1,1])for(let j=-3;j<=3;j++){
      b.pier(x+j*1.45,37.45,14+s*4.83,.155,1.66,CHALK);
      if(abs(j)<3)b.pier(x+s*4.83,37.45,14+j*1.45,.155,1.66,CHALK);
    }
    for(const s of [-1,1]){b.box(x,38.99,14+s*4.83,10.2,.31,.39,CHALK);b.box(x+s*4.83,38.99,14,.39,.31,9.3,CHALK);}
    for(let i=0;i<3;i++)b.arch(x,0,20.15+i*.32,4.6+i*.9,3.85+i*.13,3.1+i*.36,.34,.52,CHALK,true);
  }
}

const PAGODA_PLINTH=1.26;
function pagodaPlinth(b){
  const half=17.6, rise=PAGODA_PLINTH;
  b.box(0,-rise,0,half*2,.24,half*2,GRANITE);
  b.box(0,-rise+.24,0,half*2-.47,rise-.48,half*2-.47,STONE);
  b.box(0,-.24,0,half*2,.24,half*2,CHALK);
  for(const sign of [-1,1])for(const side of [false,true]){
    const block=(u,y,v,w,h,d,mat)=>b.box(side?v:u,y,side?u:v,side?d:w,h,side?w:d,mat,true,.055);
    for(let i=0;i<8;i++){
      const height=(8-i)*rise/9, v=sign*(half+(i+.5)*.51);
      block(0,-rise,v,8.2,height,.51,STONE);
      for(const u of [-4.45,4.45])block(u,-rise,v,.67,height+.32,.51,CHALK);
    }
    for(const u of [-14,-9.7,9.7,14])block(u,-rise+.23,sign*(half-.12),2.8,.61,.16,PIETRA);
  }
}
// Work in the plane of each facade so the galleries, carved beams and door hoods turn the corner together.
function pagodaCarpentry(b,y,w,h,level){
  for(let face=0;face<4;face++){
    const side=face%2,sign=face<2?1:-1;
    const pt=(u,v,d)=>side?[sign*d,y+v,u]:[u,y+v,sign*d];
    const box=(u,v,d,W,H,D,mat,solid=false)=>b.box(...pt(u,v,d),side?D:W,H,side?W:D,mat,solid);
    const e=w*.50, core=w*.415;
    // Layered bracket arms carry longitudinal purlins out over the column line.
    for(let j=-2;j<=2;j++){
      if(!level && j===0)continue;
      const u=j*(w-1)/4;
      for(let tier=0;tier<3;tier++){
        const reach=.42+tier*.40,base=h-1.55+tier*.43;
        box(u,base,e+.28,1.05+tier*.50,.32,reach+1,M.RED);
        for(const hand of [-1,1]){
          const a=u+hand*(.65+tier*.31);
          box(a,base+.2,e+reach,.42,.36,.56,OLD_GOLD);
          if(!b.far)b.rod(pt(u,base,e+.13),pt(a,base+.32,e+reach),.14,M.RED);
        }
      }
    }
    box(0,h-.72,e+.53,w+.55,.46,.45,M.WOOD);
    box(0,h-.57,e+.79,w+.45,.11,.11,OLD_GOLD);
    // Recessed cream infill, vermilion frames and bronze lattices read from across the water.
    for(const s of [-1,1])for(let j=0;j<2;j++){
      const u=s*core*(.44+.35*j),W=core*.28;
      box(u,1.0,core+.32,W,h-2.62,.31,STONE);
      box(u,1.33,core+.51,W-.22,h-3.32,.13,M.SCREEN);
      for(const v of [1.39,h*.50,h-2.12])box(u,v,core+.64,W,.12,.13,M.RED);
      for(const k of [-.39,0,.39])box(u+k*W,1.25,core+.63,.14,h-3.12,.14,M.RED);
      if(!b.far)for(const k of [-.22,.22]){
        const mid=h*.57,r=W*.17;
        b.line([pt(u+k*W,mid+r,core+.76),pt(u+k*W+r,mid,core+.76),pt(u+k*W,mid-r,core+.76),pt(u+k*W-r,mid,core+.76),pt(u+k*W,mid+r,core+.76)],.053,OLD_GOLD);
      }
    }
    if(level>1)continue;
    // A projecting gabled porch over each processional door, with a lotus medallion in the tympanum.
    const width=level?5.35:7.1,base=level?h-1.55:5.66,peak=level?2.6:4.15;
    const inner=e-2.5,outer=e+(level?2.2:4.0);
    for(const s of [-1,1]){
      if(!level){
        const u=s*(width-.92),d=outer-.65;
        box(u,-PAGODA_PLINTH,d,1.76,.25,1.76,GRANITE,true);
        box(u,-PAGODA_PLINTH+.25,d,1.53,PAGODA_PLINTH-.48,1.53,STONE,true);
        box(u,-.23,d,1.69,.23,1.69,CHALK,true);
        b.pier(...pt(u,0,d),.43,base,M.RED);
      }
      const neg=pt(s*width,base,inner),pos=pt(s*width,base,outer);
      const normal=side?[0,width,s*peak]:[s*peak,width,0];
      b.m.mat=PAGODA_TILE;b.m.poly([neg,pos,pt(0,base+peak,outer),pt(0,base+peak,inner)],normal);
      b.line([pos,pt(s*width*.5,base+peak*.5,outer),pt(0,base+peak,outer)],.20,OLD_GOLD);
    }
    b.m.mat=M.RED;b.m.poly([pt(-width,base,outer-.22),pt(width,base,outer-.22),pt(0,base+peak,outer-.22)],side?[sign,0,0]:[0,0,sign]);
    box(0,base-.35,outer,width*2,.36,.55,OLD_GOLD);
    // Carved cloud scrolls flank the wheel without closing the passage below.
    for(const wing of [-1,1]){
      const curve=[];
      for(let j=0;j<=24;j++){const t=j/24,theta=t*PI*1.72;
        curve.push(pt(wing*width*(.49+.16*cos(theta)*(1-.67*t)),base+peak*(.25+.11*sin(theta)),outer+.03));}
      b.line(curve,.082,OLD_GOLD);
    }
    const rr=peak*.32,cy=base+peak*.42,D=outer+.02;
    b.line(Array.from({length:33},(_,i)=>pt(rr*cos(i*TAU/32),cy+rr*sin(i*TAU/32),D)),.13,CAST_GOLD);
    for(let k=0;k<8;k++){const a=k*PI/4;
      b.rod(pt(.19*cos(a),cy+.19*sin(a),D),pt(rr*.92*cos(a),cy+rr*.92*sin(a),D),.077,CAST_GOLD);}
  }
}

