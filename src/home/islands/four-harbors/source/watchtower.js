const STAIR={left:14,right:18.2,z0:5,z1:22,run:17,flights:6,rise:4.8,steps:40,landing:3};
function observatoryStairs(b){
  const a=STAIR;
  for(let f=0;f<a.flights;f++){
    const x=f%2?a.right:a.left,y=f*a.rise,d=a.run/a.steps;
    for(let i=0;i<a.steps;i++){const z=f%2?a.z0+(i+.5)*d:a.z1-(i+.5)*d;
      const top=y+(i+1)*a.rise/a.steps;
      b.box(x,top-.38,z,3.72,.38,d,M.ASHLAR);
    }
    const sign=f%2?1:-1,z=sign>0?a.z1+a.landing/2:a.z0-a.landing/2;
    b.box(16.1,y+a.rise-.53,z,8.0,.53,a.landing,CHALK);
    b.rod([x+1.87,y+1.03,f%2?a.z0:a.z1],[x+1.87,y+a.rise+1.03,f%2?a.z1:a.z0],.095,BRONZE);
    for(const i of [0,10,20,30,39]){
      const zz=f%2?a.z0+(i+.5)*d:a.z1-(i+.5)*d,yy=y+(i+1)*a.rise/a.steps;
      b.rod([x+1.87,yy,zz],[x+1.87,yy+1,zz],.075,BRONZE);
    }
  }
  // Full galleries at both elevations, open to the stair landing on the east.
  for(const y of [a.rise*4,a.rise*a.flights]){
    for(const s of [-1,1]){
      b.box(0,y-1.65,s*27,51,1.65,4,M.ASHLAR);
      b.box(s*23.5,y-1.65,0,4,1.65,50,M.ASHLAR);
      for(let i=-24;i<=24;i+=6){b.pier(i,y,s*28.7,.22,1.35,STONE);b.pier(s*25.14,y,i,.22,1.35,STONE);}
      b.box(0,y+1.13,s*28.7,51,.18,.27,BRONZE);
      b.box(s*25.14,y+1.13,0,.27,.18,56,BRONZE);
    }
    if(y===a.rise*4)continue;
    for(const s of [-1,1]){
      b.arch(0,y,s*25.6,23,4.9,6.1,1,1.15,OLD_GOLD);
      b.arch(s*24.4,y,0,23,4.9,6.1,1,1.15,OLD_GOLD,false,true);
    }
  }
}
function windVane(){
  const b=new Masonry();
  b.lat(0,0,0,[[.46,0],[.38,3.9],[.57,4.2],[.16,4.75]],HONEY,16);
  b.rod([-5.8,2.7,0],[6.5,2.7,0],.17,BRONZE);
  for(const s of [-1,1]){
    const z=s*.1;b.m.mat=HONEY;b.m.poly([[6.7,2.7,z],[3.5,4.05,z],[3.9,2.71,z],[3.5,1.52,z]],[0,0,s]);
    b.m.poly([[-5.4,2.7,z],[-7,4.3,z],[-4.35,4.1,z],[-2.65,2.7,z]],[0,0,s]);
  }
  return b.m.build();
}
