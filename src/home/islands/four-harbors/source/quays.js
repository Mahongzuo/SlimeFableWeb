// v=0 at the berth face. Stonework is founded below the dredged seabed.
function quay(b,p){
  const w=[75,60,72,46][p.id],stairW=[10,18,32,8][p.id],top=10.12,low=1.75;
  b.box(0,-27,-6.5,w,27+low,13,M.QUAY);
  b.box(0,-27,-68,w,27+top,50,M.QUAY);
  for(let i=0;i<48;i++){
    const d=30/48,topY=low+(i+1)*(top-low)/48;
    b.box(4.3,-27,-13-(i+.5)*d,stairW,27+topY,d,M.ASHLAR);
  }
  for(const s of [-1,1]){
    const x=s*(w/2-3.8);
    b.box(x,-27,-27,5.6,30.2,28,M.QUAY);
    for(const v of [-4,-10]){b.lat(x,low,v,[[.44,0],[.47,.19],[.29,.32],[.32,.83],[.51,.91],[.50,1.02],[0,1.02]],BRONZE,14,true);}
    b.pier(x,top,-49,1.0,6.4,STONE);b.lat(x,top+6.4,-49,[[.94,0],[1.12,.24],[.8,1.56],[.33,1.9],[0,2.4]],p.id===1?TILE:HONEY,8);
  }
  if(p.id===1){for(const x of [-63,63]){b.box(x,-26,-21,13,28.25,55,M.QUAY);b.box(x,-26,-53,13,33,9,M.QUAY);b.box(x/1.37,-25,-60,34,35.12,6,M.QUAY);}}
  if(p.id===0){b.box(-55,-26,-13,35,27.75,26,M.QUAY);for(const x of [-61,-49])b.pier(x,low,-19,.45,4.3,M.WOOD);b.gable(-55,6.08,-19,15,2.1,7,LEAD);}
  if(p.id===3){for(const x of [-18,-12])b.pier(x,low,-7,.36,4.3,M.WOOD);b.gable(-15,6.05,-7,9,1.6,6,M.SLATE);}
}
function wayStation(b,id){
  const stone=[STONE,CHALK,SAND,GRANITE][id];
  b.lat(0,0,0,[[.94,0],[.94,.21],[.6,.4],[.39,.8],[.29,3.5],[.56,3.65],[.56,3.85]],stone,12,true);
  if(id===0)b.lat(0,3.85,0,[[.82,0],[.96,.2],[.54,.5],[.42,1],[0,1.22]],BRONZE,16);
  if(id===1){b.egg(0,4.33,0,.55,.66,.55,HONEY);b.lat(0,4.84,0,[[.67,0],[.15,.53],[0,.8]],TILE,8);}
  if(id===2){for(let i=0;i<8;i++){const a=i*TAU/8;b.egg(.37*cos(a),4.18,.37*sin(a),.24,.48,.24,SAND);}b.egg(0,4.35,0,.29,.65,.29,HONEY);}
  if(id===3)wheel(b,0,4.52,0,.72,8,BRONZE);
  b.box(2,0,0,2.65,.46,.88,stone,true,.1);
}
function buildDistricts(type,put,map){
  const district=dwellingDistrict(map);
  function prefab(gen,lod=145){
    const near=new Masonry(),far=new Masonry(true);gen(near);gen(far);
    return {ty:type([near.m.build(),far.m.build()],K.SOLID,lod,1e9,3200),shapes:near.shapes};
  }
  function place(o,x,y,z,yaw=0,k=1,tint=0xffffffff){put(o.ty,x,y,z,k,qYaw(yaw),tint);if(o.shapes.length)addStructure(x,y,z,yaw,k,o.shapes);}
  for(const a of WATER_STAIRS)place(prefab(b=>watersideStair(b,a)),COURT.radius*sin(a),COURT.floor,COURT.radius*cos(a),a);
  place(prefab(platform,1e5),0,0,0);
  place(prefab(referenceRotunda,270),0,COURT.floor,0);
  rotundaArcades(prefab,place);
  connectWings(prefab,place);
  const bed=prefab(gardenBed);
  for(const [x,z,a,k] of BEDS)place(bed,x,COURT.floor,z,a,k);
  put(type([domeEnamel()],K.CASCADE,1e9,1e9,3200,0,NO_SHADOW),0,COURT.floor,0);
  const smallPavilion=prefab(goldenPagoda,110);
  place(smallPavilion,-76,COURT.floor+PAGODA_PLINTH*.48,74,.18,.48);
  const bridges=new MB(),rails=new Masonry();
  const furniture=prefab(arrivalSeat,150);
  for(const p of PORTS){
    const local=(o,u,y,v,rot=0,k=1)=>{const [x,z]=toSea(p,u,v);place(o,x,y,z,p.yaw+rot,k);};
    const seatDistance=[31,40,23,28][p.id];
    for(const hand of [-1,1]){
      const q=fromShrine(p,hand*[10.4,12.8,13.4,11.9][p.id],seatDistance);
      if(hypot(...q)<COURT.radius-4)place(furniture,q[0],COURT.floor,q[1],p.yaw+p.angle);
    }
    const models=[b=>{cathedral(b);gothicCarving(b);westernFleche(b);kingsGallery(b);trumeau(b);},b=>{mosque(b);courtMosaic(b);prayerPortal(b);mosqueWings(b);},greatGate,goldenPagoda];
    local(prefab(models[p.id],215),p.u,COURT.floor+(p.id===3?PAGODA_PLINTH*p.k:0),p.shrine,p.angle,p.k);
    const ri=COURT.radius-.15,ro=COURT.shore,A=toSea(p,0,ri),B=toSea(p,0,ro);
    const crossing=bridge(bridges,...A,...B,7.85,COURT.floor,LAND,1,2,.6);
    for(const s of [-1,1])for(let j=0;j<9;j++){
      const pt=(i,h)=>{const v=mix(ri,ro,i/9),P=toSea(p,s*7.60,v);return [P[0],crossing.top(v-ri)+h,P[1]];};
      rails.pier(...pt(j,0),.23,1.20,STONE);rails.rod(pt(j,1.03),pt(j+1,1.03),.16,CHALK);
    }
    local(prefab(b=>quay(b,p),230),0,0,p.head);
    buildNeighborhood(p,district,prefab,place);
    const marker=prefab(b=>wayStation(b,p.id));
    for(let v=177.5,i=0;v<p.head-96;v+=27,i++){
      for(const offset of [0,4,-4,8,-8]){
        const V=v+offset,u=roadU(p,V)+(i%2?9.5:-9.5),[x,z]=toSea(p,u,V);
        if(district.frontClear(x,z,4.2)){
          local(marker,u,LAND,V);district.markers.push([x,z]);break;
        }
      }
    }
  }
  put(type([bridges.build()],K.SOLID),0,0,0);
  place({ty:type([rails.m.build()],K.SOLID),shapes:rails.shapes},0,0,0);
  return district;
}
