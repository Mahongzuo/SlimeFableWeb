// Architectural measures are shared by the mesh and the character's clearance probes.
const STONE=64, GRANITE=65, SAND=66, TILE=67, LAPIS=68, RUBY=69, BLUE=70, HONEY=71, BRONZE=72, CHALK=73, LEAD=74, WATER_TILE=75;
class Masonry {
  constructor(far=false){this.m=new MB();this.shapes=[];this.far=far;}
  box(x,y,z,w,h,d,mat,solid=true,bevel=0){
    this.m.mat=mat;
    const previous=this.m.ea;
    if(mat===M.RED||mat===M.WOOD||mat===M.SCREEN)this.m.ea=h>=w&&h>=d?0:w>=d?1:2;
    this.m.box(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,bevel);
    this.m.ea=previous;
    if(solid)this.shapes.push({x,z,hx:w/2,hz:d/2,bottom:y,top:y+h});
  }
  lat(x,y,z,profile,mat,segments=24,solid=false){
    this.m.mat=mat;this.m.lathe(profile,{cx:x,cy:y,cz:z,seg:this.far?max(6,segments>>1):segments});
    if(solid){const r=max(...profile.map(p=>p[0]));this.shapes.push({x,z,hx:r,hz:r,disc:r,bottom:y+min(...profile.map(p=>p[1])),top:y+max(...profile.map(p=>p[1]))});}
  }
  egg(x,y,z,rx,ry,rz,mat){
    const m=this.m,n=this.far?10:16,k=this.far?6:10;m.mat=mat;let prev;
    for(let j=0;j<=k;j++){const a=PI*j/k-PI/2,row=[];
      for(let i=0;i<=n;i++){const t=i*TAU/n,nx=cos(a)*cos(t),ny=sin(a),nz=cos(a)*sin(t);
        row.push(m.v(x+rx*nx,y+ry*ny,z+rz*nz,nx/rx,ny/ry,nz/rz));}
      if(prev)for(let i=0;i<n;i++)m.quad(prev[i],prev[i+1],row[i+1],row[i]);prev=row;
    }
  }
  rod(a,b,r,mat,rEnd=r){this.m.mat=mat;this.m.tube([[...a,r],[...b,rEnd]],this.far?6:9);}
  line(points,r,mat){this.m.mat=mat;this.m.tube(points.map(p=>[...p,r]),this.far?5:8);}
  disk(x,y,z,r,mat,depth=.18){
    this.lat(x,y,z,[[r,0],[r,depth],[0,depth]],mat,40);
  }
  pier(x,y,z,r,h,mat){
    this.lat(x,y,z,[[r*1.28,0],[r*1.28,.22],[r*1.06,.34],[r,.62],[r*.78,h-.72],[r*1.12,h-.49],[r*1.3,h-.29],[r*1.3,h],[0,h]],mat,14,true);
  }
  // Ring voussoirs over an actual opening. The same sampled intrados limits headroom.
  arch(x,y,z,w,spring,rise,thick,depth,mat,point=false,side=false){
    const at=(u,h,d)=>side?[x+d,y+h,z+u]:[x+u,y+h,z+d];
    const r=w/2,n=this.far?10:20;
    const f=u=>point?rise*(sqrt(max(0,1-((abs(u)/r+.5)/1.5)**2))/.942809):rise*sqrt(max(0,1-(u/r)**2));
    for(const dir of [-1,1]){const a=at(dir*(r+thick/2),0,0);this.box(a[0],a[1],a[2],side?depth:thick,spring,side?thick:depth,mat);}
    for(let i=0;i<n;i++){const u=-r+i*w/n,v=-r+(i+1)*w/n,h=spring+f(u),k=spring+f(v);
      const A=at(u,h,0),B=at(v,k,0);this.m.mat=mat;
      for(const sign of [-1,1]){const d=sign*depth/2;this.m.poly([at(u,h,d),at(v,k,d),at(v*(1+thick/r),k+thick,d),at(u*(1+thick/r),h+thick,d)],side?[sign,0,0]:[0,0,sign]);}
      const nx=k-h,ny=u-v;
      this.m.poly([at(u,h,-depth/2),at(v,k,-depth/2),at(v,k,depth/2),at(u,h,depth/2)],side?[0,ny,nx]:[nx,ny,0]);
      this.m.poly([at(u*(1+thick/r),h+thick,-depth/2),at(v*(1+thick/r),k+thick,-depth/2),at(v*(1+thick/r),k+thick,depth/2),at(u*(1+thick/r),h+thick,depth/2)],side?[0,-ny,-nx]:[-nx,-ny,0]);
      this.shapes.push({x:(A[0]+B[0])/2,z:(A[2]+B[2])/2,hx:side?depth/2:w/n/2,hz:side?w/n/2:depth/2,bottom:y+min(h,k),top:y+max(h,k)+thick});
    }
  }
  // Sloping faces join the two gables. Ceiling stays above the nave.
  gable(x,y,z,w,h,d,mat,ends=true){
    this.m.mat=mat;
    for(const s of [-1,1]){
      const pts=[[x+s*w/2,y,z-d/2],[x+s*w/2,y,z+d/2],[x,y+h,z+d/2],[x,y+h,z-d/2]];
      this.m.poly(pts,[s*h,w/2,0]);this.m.poly(pts.map(v=>[v[0],v[1]-.15,v[2]]),[-s*h,-w/2,0]);
      if(ends)this.m.poly([[x-w/2,y,z+s*d/2],[x+w/2,y,z+s*d/2],[x,y+h,z+s*d/2]],[0,0,s]);
    }
    this.shapes.push({x,z,hx:w/2,hz:d/2,roof:u=>y+h*(1-abs(u)/(w/2)),lip:.15});
  }
  dome(x,y,z,r,h,mat,inside=false){
    const prof=Array.from({length:17},(_,i)=>[max(.001,r*cos(PI*i/32)),h*sin(PI*i/32)]);
    this.lat(x,y,z,prof,mat,64);
    if(inside){this.lat(x,y,z,prof.map(([a,b])=>[a*.985,b-.28]).reverse(),CHALK,48);
      this.shapes.push({x,z,hx:r,hz:r,disc:r,roof:(u,v)=>y+h*sqrt(max(0,1-(u*u+v*v)/(r*r))),lip:.28});}
    else this.shapes.push({x,z,hx:r,hz:r,disc:r,bottom:y,cap:(u,v)=>y+h*sqrt(max(0,1-(u*u+v*v)/(r*r)))});
  }
}
function wheel(b,x,y,z,r,count,stone,glass=false){
  const pts=[];
  for(let i=0;i<=48;i++){const t=TAU*i/48;pts.push([x+r*cos(t),y+r*sin(t),z]);}
  b.line(pts,r*.065,stone);
  for(let i=0;i<count;i++){const a=TAU*i/count,at=(t,k,zz)=>[x+k*r*cos(t),y+k*r*sin(t),zz];
    b.rod([x,y,z],at(a,1,z),r*.035,stone);
    if(glass){const p=[[x,y,z-.08],at(a,.98,z-.08),at(a+PI/count,.98,z-.08),at(a+TAU/count,.98,z-.08)];b.m.mat=[RUBY,BLUE,HONEY,BLUE][i%4];b.m.poly(p,[0,0,1]);b.m.poly(p.map(v=>[v[0],v[1],v[2]-.08]),[0,0,-1]);}
  }
  b.egg(x,y,z,r*.16,r*.16,r*.08,stone);
}
function figure(b,x,y,z,k,mat,attribute){
  const p=(u,h,v)=>[x+u*k,y+h*k,z+v*k],rod=(a,c,r)=>b.rod(p(...a),p(...c),r*k,mat);
  b.lat(x,y,z,[[.53*k,0],[.59*k,.14*k],[.36*k,1.38*k],[.51*k,1.99*k],[.31*k,2.17*k]],mat,16);
  b.egg(...p(0,2.49,.02),.31*k,.42*k,.32*k,mat);
  b.egg(...p(0,2.79,-.03),.34*k,.21*k,.32*k,mat);
  for(const s of [-1,1]){rod([s*.41,1.97,0],[s*.60,1.46,.12],.145);rod([s*.60,1.46,.12],[s*.30,1.69,.44],.13);}
  if(!b.far)for(let i=-2;i<=2;i++)rod([i*.14,.2,.44],[i*.08,1.40,.27],.035);
  if(attribute==='book')b.box(...p(0,1.49,.48),.62*k,.49*k,.13*k,M.SCREEN,false);
  if(attribute==='staff')b.rod(p(.53,.05,.42),p(.53,2.94,.42),.055*k,BRONZE);
}
