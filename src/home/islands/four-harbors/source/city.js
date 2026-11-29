function populate({ type, put, gH, district }) {
  // farmland and wild land draw from their own stream, so changes there move nothing in the city
  const rngA = RNG(20261), rngB = RNG(90210); let rng = rngA; const rr = (a, b) => a + (b - a) * rng();
  // plant types
  // leaf tints are square roots (the shader squares them); alpha seeds the flower colour
  const TINT = { olive: [0.55, 0.59, 0.47], plane: [0.38, 0.49, 0.28], pine: [0.32, 0.42, 0.27], bloom: [0.4, 0.49, 0.3], cypress: [0.26, 0.34, 0.22], shrub: [0.36, 0.47, 0.28] };
  // no two crowns the same green
  const tintOf = (k, seed) => { const c = TINT[k], v = 0.78 + 0.34 * rng(), w = rng(); return rgb(c[0] * v * (0.92 + 0.22 * w), c[1] * v * (0.94 + 0.1 * rng()), c[2] * v * (1.12 - 0.25 * w), (seed & 255) / 255); };
  // trees: two variants per kind, four LODs. CROWN: each variant's crown reach at scale 1, the planting spacing. Fixed,
  // not measured: re-measuring would move every tree; a new kind needs its own entry.
  const CROWN = { olive: [5.091632558262888, 6.610734612997041], plane: [6.196414964566972, 7.050782126253885], pine: [6.66909194238408, 6.577589764967548], bloom: [4.719842778853082, 5.045086544746204], cypress: [1.3475943214130373, 1.3544764400252955] };
  const trees = {}, crowns = {};
  // Low: one level coarser, a fifth level from 250 m, forest thinning to a fifth beyond 750 m. Medium: the fifth level
  // replaces the fourth beyond 330 m. Distances in LODK units.
  const low = LV > 1, TL = QL([0, 1, 2, 3], [0, 1, 2, 4], [1, 2, 3, 4]);
  const treeType = (k, v, gen, ...d) => { const t = type(TL.map(gen), K.LEAF, ...d); crowns[t] = CROWN[k][v]; return t; };
  for (const k of ['olive', 'plane', 'pine', 'bloom']) trees[k] = [0, 1].map((v) => treeType(k, v, (l) => meshTree(k.length * 97 + v * 31 + 5, SPECIES[k], l), ...QL([85, 215, 3400, 0, 0, 330], [110, 280, 3400, 0, 0, 430], [90, 220, 3400, 1500, 0, 500])));
  trees.cypress = [0, 1].map((v) => treeType('cypress', v, (l) => meshCypress(41 + v, l), ...QL([90, 225, 3400, 0, 0, 340], [117, 292, 3400, 0, 0, 442], [95, 230, 3400, 1500, 0, 520])));
  const flowers=[LT.BLOSSOM,LT.LAVENDER].map((tile,i)=>type([meshShrub(109+i,.68,.63,tile,34,.27,{}),meshShrub(109+i,.68,.63,tile,9,.58,{})],K.LEAF,130,1e9,1000));
  for(const [x,z,a,k,lowBed] of BEDS){
    const ca=cos(a),sa=sin(a),at=(u,v)=>[x+k*(u*ca+v*sa),z+k*(-u*sa+v*ca)];
    for(const u of [-4.8,4.25]){const P=at(u,0),seed=floor(rng()*256);
      const tree=u<0?'cypress':'olive';
      const yaw=qYaw(rng()*TAU),tint=tintOf(tree,seed);
      if(lowBed)put(flowers[u<0?0:1],P[0],COURT.floor+.29*k,P[1],1.36,yaw,tint);
      else put(trees[tree][seed&1],P[0],COURT.floor+.29*k,P[1],u<0?.78:.64,yaw,tint);}
    for(let j=0;j<45;j++){const P=at(rr(-6.5,6.5),rr(-2.7,2.7)),seed=j%7?3:7;
      put(flowers[j%2],P[0],COURT.floor+.29*k,P[1],rr(.66,1.1),qYaw(rng()*TAU),tintOf('shrub',seed));}
  }
  // Plant in the spaces left by the houses. Front walkways and shop entrances stay clear.
  const canPlant=(x,z,r)=>!district.isStreet(x,z) &&
    [...district.nearby(x,z,r)].every(h=>district.outset(h,x,z)>r);
  const crownsPlaced=new Map();
  function neighborhoodTree(k,x,z,size,inBed=false){
    const seed=floor(rng()*256),radius=CROWN[k][seed&1]*size;
    if(inBed ? !district.frontClear(x,z,radius+.25) : !canPlant(x,z,radius+.35))return false;
    const i=floor(x/12),j=floor(z/12);
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)
      for(const t of crownsPlaced.get(a*8192+b)||[])if(hypot(x-t[0],z-t[1])<.83*(radius+t[2]))return;
    const key=i*8192+j;if(!crownsPlaced.has(key))crownsPlaced.set(key,[]);
    crownsPlaced.get(key).push([x,z,radius]);
    put(trees[k][seed&1],x,gH(x,z)-.18,z,size,qYaw(rng()*TAU),tintOf(k,seed));
    return true;
  }
  const hedge=type([meshShrub(383,1.08,.66,LT.BROAD,38,.34,{}),meshShrub(383,1.08,.66,LT.BROAD,11,.53,{})],K.LEAF,105,1e9,550);
  const border=new MB();border.mat=STONE;
  border.lathe([[1.49,0],[1.49,.11],[1.45,.19],[1.30,.19],[1.27,.09]],{seg:24});
  const treeRim=type([border.build()],K.SOLID,1e9,1e9,560);
  for(const p of PORTS)for(const hand of [-1,1]){
    // Small groups flank the main carriageway; shop doors and junctions break the rhythm.
    for(let station=168+4*(hand+1),i=0;station<p.head-95;station+=14.7,i++){
      const tree=[['plane','cypress','olive'],['olive','cypress','olive'],['bloom','plane','olive'],['pine','bloom','plane']][p.id][i%3];
      for(const offset of [0,3,-3,6,-6]){
        const v=station+offset,[x,z]=toSea(p,roadU(p,v)+hand*9.9,v);
        if(district.markers.some(([X,Z])=>hypot(X-x,Z-z)<4.2)||abs(v-p.market+35)<4.5||abs(v-p.market-40)<4.5)continue;
        if(!neighborhoodTree(tree,x,z,tree==='cypress'?.83:.66,true))continue;
        district.treeBed(x,z,1.45);put(treeRim,x,LAND,z);
        for(let j=0;j<7;j++){
          const a=j*TAU/7+.21;
          put(j%3===0?flowers[p.id%2]:hedge,x+.82*cos(a),LAND+.025,z+.82*sin(a),.49,qYaw(a),tintOf('shrub',p.id+2));
        }
        break;
      }
    }
  }
  const vines=[0,1].map(i=>type([meshVine(39+i,1.75,1.7,24,i*.42),meshVine(39+i,1.75,1.7,7,i*.42,1.6)],K.LEAF,90,1e9,390));
  const urn=type([meshUrn()],K.SOLID,1e9,1e9,320);
  const stoneBox=type([meshPlanter(0),meshPlanter(1)],K.SOLID,95,1e9,370);
  const hydrangea=type([meshShrub(53,.78,.66,LT.HYDRANGEA,38,.31,{tile2:LT.BROAD,frac2:.44}),
    meshShrub(53,.78,.66,LT.HYDRANGEA,12,.45,{tile2:LT.BROAD,frac2:.44})],K.LEAF,95,1e9,390);
  const planterSolid=[{x:0,z:0,hx:1.26,hz:.48,bottom:0,top:.74}];
  for(const home of district.homes){
    const {id,index,k,bounds,doorX,doorZ}=home,spec=HOME_BOOK[id][index],r=homeRooms(spec)[0];
    const hand=rng()<.5?1:-1, yaw=atan2(home.s,home.c);
    const planter=district.at(home,r.x+hand*r.w*.39,bounds.front+.66);
    if(!district.isStreet(...planter)&&hypot(r.x+hand*r.w*.39-doorX,bounds.front+.66-doorZ)>2.15){
      put(urn,planter[0],LAND,planter[1],k,qYaw(yaw));
      put(flowers[id%2],planter[0],LAND+.91*k,planter[1],.57*k,qYaw(yaw),tintOf('shrub',id+1));
    }
    // Stone flower boxes sit on the opposite side of the entrance to the urn.
    // Check the actual approach segment so asymmetric courtyards keep their through-route.
    const gx=r.x-hand*r.w*.36,gz=bounds.front+1.65;
    const G=district.at(home,gx,gz),sc=min(1.17,r.w*.12)*k;
    if(!district.isStreet(...G) && district.frontClear(...G,1.37*sc+.80,.57*sc+.24) &&
        abs(gx-doorX)*k>1.26*sc+1.22 && h2(round(G[0]),round(G[1]))<.76){
      put(stoneBox,G[0],LAND,G[1],sc,qYaw(yaw));
      addStructure(G[0],LAND,G[1],yaw,sc,planterSolid);
      for(const u of [-.72,0,.72]){
        put(u===0?hedge:hydrangea,G[0]+u*sc*home.c,LAND+.76*sc,G[1]-u*sc*home.s,
          .79*sc,qYaw(yaw+u),tintOf('shrub',[3,1,2,6][id]));
      }
    }
    if(index%3!==1 && rng()<.66){
      const pt=district.at(home,r.x-hand*r.w*.37,doorZ+.27);
      put(vines[id%2],pt[0],LAND+(r.n*3.5-.12)*k,pt[1],k,qYaw(yaw),tintOf('shrub',id+1));
    }
    const garden=district.at(home,bounds.right+2.8,bounds.back+1);
    neighborhoodTree(['cypress','olive','bloom','pine'][id],...garden,rr(.60,.83));
    for(let j=0;j<9;j++){
      const pt=district.at(home,bounds.left-rr(.85,2.5),rr(bounds.back+.6,bounds.front-.4));
      if(!canPlant(...pt,.66))continue;
      district.path(pt,pt,1.0,1);
      put(j%3===0?flowers[id%2]:hedge,pt[0],LAND-.04,pt[1],rr(.72,1.15),qYaw(rng()*TAU),tintOf('shrub',(id+j%2+2)%8));
    }
  }
  // Groups of trees occupy the garden belt between the harbours, with clearings opening onto the lanes.
  for(let x=-328;x<330;x+=11)for(let z=-328;z<330;z+=11){
    const X=x+rr(0,9),Z=z+rr(0,9),r=hypot(X,Z);
    if(r<164||r>335||min(abs(X),abs(Z))<15||fbm(X/42,Z/42,3)<.38||rng()>.68)continue;
    const id=portAt(X,Z).id,k=rng()<.35?'bloom':['plane','olive','plane','pine'][id];
    neighborhoodTree(k,X,Z,rr(.68,1.05));
    if(canPlant(X+2.3,Z+1.2,.85)){
      const pt=[X+2.3,Z+1.2];district.path(pt,pt,1.35,1);
      put(flowers[id%2],pt[0],LAND,pt[1],1.15,qYaw(rng()*TAU),tintOf('shrub',id+2));
    }
  }
  for(let i=0;i<17300;i++){
    const x=rr(-1470,1470),z=rr(-1470,1470),p=portAt(x,z),[u,v]=localSea(p,x,z),h=gH(x,z);
    if(h<5 || h>213 || hypot(x,z)<155 || v<43 || abs(u)<13 || (v<p.head+12 && abs(u)<p.bay+12 && v>p.head-82))continue;
    if(hypot(x,z)<340 || !canPlant(x,z,7) || (v<390 && abs(u)<101 && v>75) || (abs(v-p.shrine)<52 && abs(u)<112))continue;
    if(abs(gH(x+3,z)-h)>2.5 || abs(gH(x,z+3)-h)>2.5)continue;
    const k=h>52?'pine':rng()<.13?'bloom':rng()<.25?'olive':'plane',seed=floor(rng()*256);
    put(trees[k][seed&1],x,h-.35,z,rr(.75,1.4),qYaw(rng()*TAU),tintOf(k,seed));
  }
  for(const p of PORTS)for(let v=55;v<p.head-85;v+=13){
    for(const s of [-1,1]){
      if(abs(v-p.shrine)<51 || v<162)continue;
      const [x,z]=toSea(p,roadU(p,v)+s*(12.4+rng()),v);
      const k=['plane','cypress','bloom','pine'][p.id];
      neighborhoodTree(k,x,z,.72);
    }
  }
}
