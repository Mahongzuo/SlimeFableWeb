// Reliefs use real reveals, mouldings and undercuts. Near meshes add the small tracery members.
function tracery(b,x,y,z,r){
  for(const k of [.29,.89,1.045]){const pts=[];for(let j=0;j<=48;j++){const t=j*TAU/48;pts.push([x+r*k*cos(t),y+r*k*sin(t),z]);}b.line(pts,r*.034,STONE);}
  for(let i=0;i<12;i++){
    const a=i*TAU/12,pts=[];for(let j=0;j<=20;j++){const v=j*TAU/20,u=r*(.59+.283*cos(v)),w=r*.102*sin(v)*(1+.33*cos(v));
      pts.push([x+u*cos(a)-w*sin(a),y+u*sin(a)+w*cos(a),z+.037]);}b.line(pts,r*.031,CHALK);
  }
}
function lancet(b,x,y,z,w,h){
  const pts=[[x-w/2,y,z],[x-w/2,y+h*.62,z],[x-w*.37,y+h*.80,z],[x,y+h,z],[x+w*.37,y+h*.80,z],[x+w/2,y+h*.62,z],[x+w/2,y,z]];
  b.m.mat=LAPIS;b.m.poly(pts,[0,0,1]);b.line([...pts,pts[0]],.14,CHALK);
  b.rod([x,y,z+.11],[x,y+h*.85,z+.11],.079,STONE);
  for(const s of [-1,1]){
    b.line([[x,y+.58*h,z+.1],[x+s*.18*w,y+.69*h,z+.1],[x+s*.42*w,y+.76*h,z+.1]],.064,STONE);
  }
}
function gothicCarving(b){
  tracery(b,0,16.7,18.94,4.23);
  for(const x of [-14,14]){
    for(const u of [-2.3,0,2.3]){lancet(b,x+u,12,19.97,1.54,7.8);}
    for(const s of [-1,1]){
      const u=x+s*4.02;
      b.box(u,.2,20.4,1.12,8.5,2.7,STONE);
      b.gable(u,8.7,20.4,1.57,.95,3,CHALK);
      b.box(u,9.65,20.13,.86,4.9,2.25,STONE);
      b.gable(u,14.55,20.13,1.29,.86,2.6,CHALK);
    }
    for(const y of [10.1,20.4,35.7])for(let j=-3;j<=3;j++)b.box(x+j*1.33,y,19.88,.69,.68,.97,CHALK,false,.10);
    for(const s of [-1,1])for(let i=0;i<3;i++){const z=10+i*3.4;
      b.pier(x+s*5.1,.3,z,.41,21.9,CHALK);
    }
  }
  
  // Leave the glazing clear above the projecting portal pediment.
  for(const s of [-1,1]){b.rod([0,28.1,18],[s*10,22.02,18],.24,CHALK);}
  for(let j=-3;j<=3;j++){const x=j*1.48;b.pier(x,22.3,19.66,.18,1.85,CHALK);}
  for(const s of [-1,1])for(const z of [-24,-15,-6,3]){
    const x=s*15.2;b.box(x,.13,z,2.15,.72,2.8,STONE);
    b.line([[x,8.9,z],[s*13.1,11.6,z],[s*10.1,13.6,z],[s*8.5,16.9,z]],.24,STONE);
  }
}
function courtMosaic(b){
  for(const s of [-1,1])for(const z of [-26,29]){
    const x=s*20.8;
    for(const [h,r] of [[21.48,2.5],[28.85,1.76]]){
      for(let j=0;j<16;j++){const a=j*TAU/16;
        b.lat(x+r*cos(a),h,z+r*sin(a),[[.12,0],[.1,1.01],[.14,1.16]],STONE,8);
        if(!b.far)b.egg(x+(r-.23)*cos(a),h-.85,z+(r-.23)*sin(a),.26,.46,.26,TILE);
      }
      b.lat(x,h+1.12,z,[[r+.15,0],[r+.15,.19],[r-.12,.19],[r-.12,0]],CHALK,32);
    }
    for(const h of [4.1,12.9,18]){const r=2.01-.023*h;b.lat(x,h,z,[[r+.07,0],[r+.07,.62],[r,.72]],LAPIS,24);}
  }
  for(let i=0;i<32;i++){
    const a=i*TAU/32,x=14.99*cos(a),z=-12+14.99*sin(a);
    b.egg(x,13.15,z,.38,.69,.38,i%2?HONEY:LAPIS);
  }
  // Interior coffer ribs follow the soffit, with an eight-point central lamp.
  for(let i=0;i<12;i++){const a=i*TAU/12,pts=[];for(let j=0;j<13;j++){const t=j*PI/26;pts.push([14.45*cos(t)*cos(a),14.18+18.3*sin(t),-12+14.45*cos(t)*sin(a)]);}b.line(pts,.105,HONEY);}
  for(let i=0;i<8;i++){const a=i*TAU/8;
    b.rod([0,9.8,-12],[2.7*cos(a),7.15,-12+2.7*sin(a)],.035,BRONZE);
    b.egg(2.7*cos(a),6.96,-12+2.7*sin(a),.18,.38,.18,HONEY);}
}
function templeCarving(b){
  const cz=-15;
  for(let i=0;i<8;i++){
    const y=i*3.7,w=24-i*2.4;
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const x=sx*(w/2-.24),z=cz+sz*(w/2-.24);
      b.box(x,y+.12,z,2.05,.43,2.05,GRANITE);b.pier(x,y+.55,z,.48,1.88,STONE);
      b.lat(x,y+2.42,z,[[.83,0],[.92,.23],[.66,.68],[.33,.97],[0,1.09]],SAND,12);
    }
    for(const s of [-1,1]){
      const v=cz+s*(w/2+.70),k=1-i*.055;
      b.box(0,y+.26,v,3.8*k,2.41,1.63,GRANITE,true,.12);
      for(const u of [-1.43,1.43])b.pier(u*k,y+.38,v+s*.8,.22,1.62,STONE);
      b.gable(0,y+2.18,v,4.3*k,1.23,2.24,SAND);
      b.lat(0,y+3.13,v,[[.34,0],[.36,.33],[0,.65]],OLD_GOLD,12);
      if(!b.far)figure(b,0,y+.33,v+s*.89,.50,STONE,'');
      // Faceted eyelid cornices and shadow lines interrupt each tier.
      b.box(s*(w/2+.13),y+2.91,cz,.4,.24,w+.42,GRANITE,false);
    }
  }
  for(let q=0;q<8;q++){
    const a=q*TAU/8;b.line([[4.1*cos(a),30.3,cz+4.1*sin(a)],[3.75*cos(a),31.9,cz+3.75*sin(a)],[1.54*cos(a),33.9,cz+1.54*sin(a)]],.15,STONE);
  }
  for(const x of [-9,9])for(const z of [0,7,14,21]){
    for(const s of [-1,1])b.line([[x,4.1,z],[x+s*.61,5.26,z],[x+s*1.14,5.65,z],[x+s*1.48,6.95,z]],.24,STONE);
    for(const y of [1.46,2.31,4.82])b.lat(x,y,z,[[.62,0],[.72,.12],[.65,.27]],GRANITE,12);
  }
  for(let j=0;j<3;j++){
    const z=1+j*9;b.gable(0,8.52,z,9.1-j*.45,2.67,5.6,GRANITE);
    for(const x of [-4.34,4.34])b.lat(x,8.1,z,[[.55,0],[.7,.52],[.47,1.0],[0,1.47]],STONE,12);
  }
  for(let j=0;j<22;j++){const t=j*TAU/22,x=6.8+2.47*cos(t),y=3.23+2.47*sin(t);
    b.rod([x,y,11.53],[6.8+2.77*cos(t+.04),3.23+2.77*sin(t+.04),11.53],.11,OLD_GOLD,.018);}
}
function elephant(b,x,y,z,s){
  b.egg(x,y+.87*s,z,.77*s,.68*s,1.17*s,GRANITE);b.egg(x,y+1.22*s,z+.85*s,.55*s,.58*s,.62*s,SAND);
  for(const a of [-1,1]){
    b.egg(x+a*.53*s,y+1.30*s,z+.72*s,.30*s,.49*s,.28*s,STONE);
    for(const d of [-.57,.46])b.rod([x+a*.47*s,y+.72*s,z+d*s],[x+a*.47*s,y+.03*s,z+d*s],.19*s,GRANITE);
  }
  b.line([[x,y+1.14*s,z+1.32*s],[x,y+.61*s,z+1.48*s],[x+.13*s,y+.38*s,z+1.64*s],[x+.3*s,y+.6*s,z+1.7*s]],.14*s,SAND);
}
function toranaCarving(b){
  for(const s of [-1,1])for(let j=-3;j<=3;j++){
    const x=j*.69;b.pier(x,17.94,-3+s*2.18,.115,1.23,SAND);
    if(j===0)b.box(0,19.17,-3+s*2.18,5.16,.25,.32,STONE);
  }
  for(let q=0;q<4;q++){
    const c=round(cos(q*PI/2)),s=round(sin(q*PI/2)),at=(u,v)=>[c*u+s*v,-3-s*u+c*v];
    for(const side of [-1,1]){
      const [x,z]=at(side*2.85,22);elephant(b,x,5.5,z,.67);
      for(const h of [1.05,2.85,4.46]){
        const u=at(side*2.85,22.69);b.egg(u[0],h,u[1],.39,.40,.21,STONE);
      }
    }
    for(let k=0;k<3;k++){
      const y=6.62+k*1.05;
      for(let j=-5;j<=5;j++){
        const ff=(j/5)**4,[x,z]=at(j*.94,22);
        b.box(x,y-.20+.47*ff,z,c?.95:.92,.44,c?.92:.95,SAND,false,.06);
        if(j%2===0 && k<2)b.box(x,y+.42+.45*ff,z,.27,.64,.3,STONE);
      }
      for(const d of [-1,1]){const [x,z]=at(d*5.3,22);b.lat(x,y+.29,z,[[.42,0],[.49,.23],[.25,.60],[0,.77]],STONE,12);}
    }
  }
  for(const h of [.37,1.83])b.lat(0,h,-3,[[15.13,0],[15.25,.17],[15.17,.26]],GRANITE,64);
}
